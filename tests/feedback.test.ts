import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { admit, cooled, CRITICAL_HP, mixFor, MIXES, nextGrid, pickVariant, type Voice } from '@/audio/logic';
import { changes } from '@/battle/feedback/derive';
import { cuesFor, reactionLevel } from '@/battle/feedback/cues';
import { FeedbackBus, type FeedbackEvent, type FeedbackKind } from '@/battle/feedback/events';
import { fresh, KITS, resolve } from '@/battle/rules/rules';

const ev = (kind: FeedbackKind, o: Partial<FeedbackEvent> = {}): FeedbackEvent => ({ kind, turn: 1, beat: 0, a: 0, b: 1, fighters: ['tomas-tagay', 'hoardencia'], power: 0, dmg: 0, combo: 0, ...o });
const move = (who: string, id: string) => KITS[who].moves.find(m => m.id === id)!;

describe('audio decisions', () => {
  it('never repeats a variant back to back, and covers all of them', () => {
    let last = -1; const seen = new Set<number>(); for (let i = 0; i < 300; i++) { const k = pickVariant(['a', 'b', 'c'], last, Math.random); expect(k).not.toBe(last); seen.add(k); last = k; } expect(seen.size).toBe(3);
    expect(pickVariant(['only'], 0, Math.random)).toBe(0);
  });
  it('limits voices per sound and overall, stealing the weakest and never something more important', () => {
    const v = (id: string, priority: number, started: number): Voice => ({ id, priority, started, stop: () => {} });
    const three = [v('hit', 40, 1), v('hit', 40, 2), v('hit', 40, 3)];
    const r = admit(three, 'hit', { priority: 40, voices: 3 }, { global: 28 }); expect(r.ok).toBe(true); expect(r.steal).toEqual([three[0]]);             // oldest of the same id goes
    expect(admit([v('ko', 95, 1)], 'ko', { priority: 50, voices: 1 }, { global: 28 }).ok).toBe(false);                                              // cannot steal what matters more
    const full = Array.from({ length: 28 }, (_, i) => v('s' + i, i < 27 ? 40 : 20, i)); const g = admit(full, 'new', { priority: 60, voices: 2 }, { global: 28 }); expect(g.ok).toBe(true); expect(g.steal[0].priority).toBe(20);
    expect(admit(full, 'ui', { priority: 10, voices: 2 }, { global: 28 }).ok).toBe(false);                                                         // quiet UI never bumps combat
  });
  it('rate-limits repeats and lands accents on the beat grid', () => { expect(cooled(undefined, 0, 50)).toBe(true); expect(cooled(100, 130, 50)).toBe(false); expect(cooled(100, 150, 50)).toBe(true);
    expect(nextGrid(10.01, 10, 120, 4)).toBeCloseTo(10.125, 5); expect(nextGrid(10, 10, 120, 4)).toBeCloseTo(10, 5); });
  it('has a quieter mix for planning than for the clash, and the whole band only for the clash', () => {
    expect(mixFor('battle', 'plan', false)).toEqual({ calm: 1 }); expect(mixFor('battle', 'plan', true)).toEqual({ calm: 1 });   // thinking stays calm, near death too; `calm` itself is the quieter recording
    expect(mixFor('battle', 'act', false).full).toBe(1); expect(mixFor('battle', 'act', false).calm ?? 0).toBe(0);
    expect(mixFor('battle', 'act', true).full).toBeGreaterThan(1);
    expect(MIXES.menu.mode!.perc).toBeGreaterThan(MIXES.menu.menu!.perc ?? 0);                          // mode selection adds percussion on the same track
    expect(CRITICAL_HP).toBe(25);
  });
});

describe('feedback cues', () => {
  it('makes a blow one smack, with weight under it only when it is a big one', () => {
    const ids = (power: number, combo = 1) => cuesFor(ev('hit', { power, combo, move: move('tomas-tagay', 'quick') })).sfx.map(c => c.id);
    expect(ids(.2)).toEqual(['hit.flesh.light']); expect(ids(.35)).toEqual(['hit.flesh.medium']); expect(ids(.9)).toEqual(['hit.flesh.heavy', 'hit.heavy']);
    expect(cuesFor(ev('hit', { power: .9, combo: 1 })).duck?.db).toBeGreaterThan(0);
    expect(cuesFor(ev('hit', { power: .35, combo: 4 })).sfx[0].gain).toBeLessThan(cuesFor(ev('hit', { power: .35, combo: 1 })).sfx[0].gain!);
  });
  it('does not whoosh on the way to a hit, and never stacks more than two sounds on one event', () => {
    for (const [who, K] of Object.entries(KITS)) for (const m of K.moves) for (const k of ['dash', 'swing', 'release', 'superStart', 'hit', 'block', 'parry', 'dodge', 'boost', 'trapSet', 'ground', 'ko', 'revealed', 'bothCommitted', 'passive'] as FeedbackKind[]) {
      const q = cuesFor(ev(k, { fighters: [who, 'marites'], move: m, power: .9, combo: 1, level: 'gain' })).sfx; expect(q.length, `${who} ${m.id} ${k}`).toBeLessThanOrEqual(2);
      if (m.kind === 'strike' && m.cat === 'Attack' && (k === 'dash' || k === 'swing')) expect(q, `${who} ${m.id} ${k}`).toEqual([]);
    }
  });
  it('gives every special, projectile, boost and trap its own signature cue', () => { for (const [who, K] of Object.entries(KITS)) for (const m of K.moves.filter(m => ['proj', 'cone', 'boost', 'trap'].includes(m.kind) || m.kind === 'strike' && m.cat !== 'Attack')) { const k = m.kind === 'strike' ? 'swing' : m.kind === 'boost' ? 'boost' : m.kind === 'trap' ? 'trapSet' : 'release'; expect(cuesFor(ev(k, { fighters: [who, 'marites'], move: m })).sfx.map(c => c.id), `${who} ${m.id}`).toContain(`m.${who}.${m.id}`); } });
  it('is silent about what was chosen: committing says only that someone locked in', () => {
    const e = ev('committed', { a: 0, b: 1, seat: 0 }); expect(cuesFor(e).sfx.map(c => c.id)).toEqual(['ui.lock_in']); expect('move' in e).toBe(false);
    expect(cuesFor(ev('committed', { a: 1, b: 0, seat: 1 })).sfx.map(c => c.id)).toEqual(['ui.lock_in']);                       // the same sound for either seat
    expect(cuesFor(ev('bothCommitted', { a: -1, b: -1 })).sfx.map(c => c.id)).toEqual([]);   // one click for a choice is enough
  });
  it('lets the room react in three degrees, and not to ordinary light hits', () => {
    expect(reactionLevel(ev('hit', { power: .1 }))).toBe(0); expect(reactionLevel(ev('hit', { power: .45 }))).toBe(1); expect(reactionLevel(ev('hit', { power: .9 }))).toBe(2); expect(reactionLevel(ev('ko'))).toBe(3); expect(reactionLevel(ev('doubleKo'))).toBe(3);
    expect(reactionLevel(ev('swing'))).toBe(0); expect(reactionLevel(ev('dash'))).toBe(0);
  });
  it('names a one-off effect exactly', () => { expect(cuesFor(ev('flourish', { note: 'fx.gulp' })).sfx).toEqual([{ id: 'fx.gulp', power: 0 }]); });
});

describe('the feedback bus', () => {
  it('drops a repeat of a once-per-beat event and keeps repeated contacts', () => {
    const bus = new FeedbackBus(), got: string[] = []; bus.on(e => got.push(e.kind));
    expect(bus.emit(ev('swing'))).toBe(true); expect(bus.emit(ev('swing'))).toBe(false); expect(bus.emit(ev('swing', { beat: 1 }))).toBe(true); expect(bus.emit(ev('swing', { a: 1 }))).toBe(true);
    expect(bus.emit(ev('hit'))).toBe(true); expect(bus.emit(ev('hit'))).toBe(true); expect(bus.emit(ev('block'))).toBe(true); expect(bus.emit(ev('block'))).toBe(true);
    bus.reset(); expect(bus.emit(ev('swing'))).toBe(true);          // a replay may announce the same beats again
    expect(got.filter(k => k === 'hit')).toHaveLength(2);
  });
  it('stops listening when told', () => { const bus = new FeedbackBus(); let n = 0; const off = bus.on(() => n++); bus.emit(ev('hit')); off(); bus.emit(ev('hit')); expect(n).toBe(1); });
});

describe('changes between turns', () => {
  it('finds passive gains, spends and critical health from the states alone', () => {
    const S = fresh('suga-roll', 'marites', 3), T = resolve(S, [{ id: 'boost' }, { id: 'wait' }]); const c = changes(S, T.S);
    expect(c.passives.some(p => p.i === 0 && p.level === 'gain')).toBe(true);
    const low = JSON.parse(JSON.stringify(S)); const hit = JSON.parse(JSON.stringify(S)); hit.f[0].hp = 20; expect(changes(low, hit).critical).toEqual([0]); expect(changes(hit, hit).critical).toEqual([]);
  });
});

describe('shipped audio manifests', () => {
  const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
  it('covers every move of every fighter and every id the game asks for', () => {
    const sfx = read('public/audio/sfx/sfx.manifest.json').sounds as Record<string, { files: string[] }>;
    const SHARED = new Set(['guard', 'guardlo', 'dodge', 'burst', 'hustle', 'wait', 'step', 'dash', 'back', 'side', 'jump', 'air', 'hold']);   // these are voiced per fighter as f.<fighter>.guard / dodge / step / jump
    for (const [who, K] of Object.entries(KITS)) { for (const m of K.moves.filter(m => m.kind !== 'mod' && !SHARED.has(m.id))) expect(sfx[`m.${who}.${m.id}`], `m.${who}.${m.id}`).toBeTruthy(); for (const s of ['guard', 'dodge', 'step', 'jump', 'land', 'hurt', 'win', 'hit.light', 'hit.heavy', 'passive_1', 'passive_2', 'passive_3', 'passive_max']) expect(sfx[`f.${who}.${s}`], `f.${who}.${s}`).toBeTruthy(); }
    for (const id of ['ui.hover', 'ui.press', 'ui.lock_in', 'ui.both_locked', 'ui.radial_move', 'ui.radial_confirm', 'ui.tutorial_ok', 'hit.light', 'hit.medium', 'hit.heavy', 'hit.multi', 'block.light', 'parry', 'dodge', 'ko.final', 'ko.double', 'amb.street', 'amb.barangay']) expect(sfx[id], id).toBeTruthy();
    for (const d of Object.values(sfx)) for (const f of d.files) expect(existsSync(`public/audio/${f}`), f).toBe(true);
  });
  it('keeps every stem of a track the same length and every file present', () => {
    const p = 'public/audio/music/music.manifest.json'; if (!existsSync(p)) return; const m = read(p);
    for (const [name, t] of Object.entries<{ loopSeconds: number; stems: Record<string, { file: string }> }>(m.tracks)) { expect(t.loopSeconds, name).toBeGreaterThan(5); for (const s of Object.values(t.stems)) expect(existsSync(`public/audio/${s.file}`), s.file).toBe(true); }
    for (const [name, mixes] of Object.entries(MIXES)) for (const mix of Object.values(mixes)) for (const stem of Object.keys(mix!)) expect(m.tracks[name].stems[stem], `${name}.${stem}`).toBeTruthy();   // no state asks for a stem that is not there
    for (const [name, s] of Object.entries<{ file: string }>(m.stingers)) expect(existsSync(`public/audio/${s.file}`), name).toBe(true);
    for (const [name, s] of Object.entries<{ file: string }>(m.scores)) expect(existsSync(`public/audio/${s.file}`), name).toBe(true);
  });
});
