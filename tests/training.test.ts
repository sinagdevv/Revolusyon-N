import { describe, expect, it } from 'vitest';
import { bot } from '@/battle/rules/bot';
import { by, fresh, legal, norm, resolve, why } from '@/battle/rules/rules';
import type { Choice, State } from '@/battle/rules/types';
import { CAST } from '@/battle/rules/cast';
import { LESSONS, lessonCount } from '@/training/lessons';
import { makeScript, PRESETS, type PresetId } from '@/training/presets';
import { Tutorial } from '@/training/tutorial';
import type { Setup } from '@/training/types';

/** what Battle.resetPractice does to the state, so the tutorial can be played without a screen */
function setup(S: State, o: Setup): State {
  const T: State = JSON.parse(JSON.stringify(S)), z = fresh(T.f[0].who, T.f[1].who, T.seed);
  T.f.forEach((f, i) => { if (o.hp) f.hp = 100; if (o.meter) { f.meter = 50; f.burst = 50; f.stack = 0; f.fc = 2; f.air = 2; } if (o.locks) { f.locks = {}; f.reel = 0; f.fx = {}; f.last = null; f.typing = undefined; } if (o.positions) { f.x = z.f[i].x; f.y = 0; } });
  if (o.locks) T.traps = []; T.over = 0; if (o.locks || o.positions) T.adv = 0; return T;
}
const KINDS = new Set(['hit', 'block', 'parry', 'dodge']);
/** plays one turn through the real rules, as Battle.lock() does */
function play(t: Tutorial, S: State, mine: Choice): State {
  t.ui({ kind: 'locked', id: mine.id }); const foe = t.foe(S, S.turn) ?? bot(S, 1, 'normal', Math.random, null), T = resolve(S, [norm(S, 0, mine), norm(S, 1, foe)]);
  t.turn({ S: T.S, mine: mine.id, events: T.beats.filter(b => KINDS.has(b.k)).map(b => ({ k: b.k, a: b.a, b: b.b })) }); return T.S;
}
/** presses what the highlighted step asks for, then locks in the move the lesson is about */
function follow(t: Tutorial, S: State, log: string[]): State {
  for (let g = 0; g < 20; g++) {
    const r = t.current!, i = t.step;
    if (i >= 0 && !('lock' in r.steps[i].until)) {
      const u = r.steps[i].until;
      if ('cat' in u) t.ui({ kind: 'category', cat: u.cat });
      else if ('skill' in u) { expect(why(S, 0, u.skill), `${u.skill} must be pickable`).toBe(''); t.ui({ kind: 'skill', id: u.skill }); }
      else if ('denied' in u) { expect(why(S, 0, u.denied), `${u.denied} must be locked`).not.toBe(''); t.ui({ kind: 'denied', id: u.denied }); }
      else t.next();
      log.push(JSON.stringify(u)); if (!t.current || t.current !== r) return S; continue;
    }
    const picks = r.steps.filter(s => 'skill' in s.until).map(s => (s.until as { skill: string }).skill), id = picks.length ? picks[picks.length - 1] : (legal(S, 0).map(q => q.id).filter(q => !r.only || r.only.includes(q)).sort()[0] ?? 'wait');
    if (r.only) expect(r.only, 'the move must be allowed').toContain(id); expect(why(S, 0, id), `${id} must be legal in the lesson turn`).toBe(''); return play(t, S, { id });
  }
  throw new Error('stuck ' + t.lesson + ' ' + t.round + ' ' + t.step + ' ' + log.slice(-8).join(' '));
}

describe('the tutorial', () => {
  it('has the nine lessons of the brief, each with a goal and a success line', () => { expect(lessonCount).toBe(9); for (const L of LESSONS) { expect(L.goal && L.title && L.success).toBeTruthy(); expect(L.rounds.length).toBeGreaterThan(0); } });
  it('plays through to the end with the real rules: it terminates, the opponent never needs a fallback, every lesson passes cleanly', () => {
    const t = new Tutorial(); let S = fresh('tomas-tagay', 'marites', 7), turns = 0; const log: string[] = [], ok: string[] = [];
    for (let guard = 0; !t.done && guard < 200; guard++) {
      const now = t.takeSetup(); if (now) S = setup(S, now);
      const l = t.lesson, before = t.view().toast?.id; S = follow(t, S, log); turns++; if (S.over) break;
      const v = t.view(); if (v.toast && v.toast.id !== before && v.toast.ok && t.lesson !== l) ok.push(LESSONS[l].id);
    }
    expect(t.done).toBe(true); expect(t.fallbacks).toBe(0); expect(turns).toBeLessThan(40); expect(ok).toEqual(LESSONS.slice(0, -1).map(l => l.id));
  });
  it('can be skipped lesson by lesson and all at once, from any point, without the player doing anything', () => {
    const t = new Tutorial(); for (let i = 0; i < lessonCount * 2 && !t.done; i++) { t.ui({ kind: 'category', cat: 'Attack' }); t.skipLesson(); } expect(t.done).toBe(true);
    const u = new Tutorial(); u.skipAll(); expect(u.done).toBe(true); expect(u.coaching()).toEqual({ hint: null, only: null, hold: null });
    const w = new Tutorial(); w.takeSetup(); w.skipLesson(); expect(w.lesson).toBe(1); expect(w.takeSetup()).toEqual(LESSONS[1].setup);
  });
  it('never gets stuck when the engine does not show what a lesson wanted: it retries once, then moves on', () => {
    const t = new Tutorial(); let S = fresh('tomas-tagay', 'marites', 3); S = setup(S, t.takeSetup() ?? {}); t.next(); t.next(); S = setup(S, t.takeSetup() ?? {});
    expect(t.lesson).toBe(1);
    for (let k = 0; k < 2; k++) { t.ui({ kind: 'locked', id: 'wait' }); t.foe(S, S.turn); S = resolve(S, [norm(S, 0, { id: 'wait' }), norm(S, 1, { id: 'wait' })]).S; t.turn({ S, mine: 'wait', events: [] }); }
    expect(t.lesson).toBe(2);
  });
  it('keeps the opponent move inside the runner until lock-in, and it is always legal', () => {
    const t = new Tutorial(); let S = fresh('tomas-tagay', 'marites', 5); t.takeSetup(); t.next(); t.next(); S = setup(S, t.takeSetup() ?? {});
    const dump = () => JSON.stringify([t.view(), t.coaching(), t.lesson, t.round]);
    for (let g = 0; g < 30 && !t.done; g++) { const r = t.current!; if (r.foe && !['wait', 'guard'].includes(r.foe) && !r.only?.includes(r.foe)) expect(dump(), 'not readable before lock-in').not.toContain(`"${r.foe}"`); S = follow(t, S, []); const s = t.takeSetup(); if (s) S = setup(S, s); }
  });
  it('highlights what the step asks for and refuses lock-in until the last step', () => {
    const t = new Tutorial(); t.next(); t.next(); const c0 = t.coaching(); expect(c0.hint).toEqual({ cat: 'Attack', text: 'Choose Attack.' }); expect(c0.hold).toBeTruthy(); expect(c0.only).toEqual(['mid']);
    t.ui({ kind: 'category', cat: 'Attack' }); expect(t.coaching().hint).toMatchObject({ skill: 'mid' }); t.ui({ kind: 'skill', id: 'mid' }); expect(t.coaching().hint).toMatchObject({ lock: true }); expect(t.coaching().hold).toBeNull();
    t.ui({ kind: 'cancel' }); expect(t.coaching().hint).toMatchObject({ lock: true }); t.ui({ kind: 'cancel' }); expect(t.coaching().hint).toMatchObject({ cat: 'Attack' });
  });
});

describe('Free Practice opponents', () => {
  const pairs: [string, string][] = CAST.flatMap(a => CAST.map(b => [a.id, b.id] as [string, string])).filter((_, i) => i % 7 === 0);
  it('only ever choose legal skills, for every preset against many fighter pairs', () => {
    for (const p of PRESETS) for (const [a, b] of pairs) {
      let S = fresh(a, b, 11); const mine = ['quick', 'mid'], s = makeScript(p.id, () => mine[S.turn % 2]);
      for (let n = 0; n < 12 && !S.over; n++) {
        const foe = s.foe!(S, S.turn)!; expect(foe, `${p.id} ${a} vs ${b}`).toBeTruthy(); expect(by(b)[foe.id], `${p.id}: ${foe.id} exists for ${b}`).toBeTruthy(); expect(why(S, 1, foe.id, foe), `${p.id} ${b} turn ${n} ${foe.id}`).toBe('');
        const L = legal(S, 0).filter(q => q.id !== 'hold'); S = resolve(S, [norm(S, 0, { id: L[(n * 5) % L.length].id }), norm(S, 1, foe)]).S;
      }
    }
  });
  it('dummy waits, guards guard, attack attacks, mix-up cycles, mimic follows the category', () => {
    const S = fresh('tomas-tagay', 'marites', 2), ids = (p: PresetId, mine: string | null = null, n = 3) => { const s = makeScript(p, () => mine); return Array.from({ length: n }, () => s.foe!(S, 1)!.id); };
    expect(ids('dummy')).toEqual(['wait', 'wait', 'wait']); expect(ids('high')).toEqual(['guard', 'guard', 'guard']); expect(ids('low')).toEqual(['guardlo', 'guardlo', 'guardlo']); expect(ids('attack')).toEqual(['mid', 'mid', 'mid']);
    expect(ids('mixup')).toEqual(['quick', 'grab', 'heavy']); expect(ids('mimic', 'guard', 1)).toEqual(['guard']); expect(ids('mimic', 'mid', 1)).toEqual(['mid']); expect(ids('mimic', null, 1)).toEqual(['wait']);
  });
});
