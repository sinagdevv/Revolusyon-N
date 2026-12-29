import { describe, expect, it } from 'vitest';
import { CAST } from '@/battle/rules/cast';
import { Bot } from '@/suntukan/bot';
import { COMBOS, gapFor, score, share, stageFor } from '@/suntukan/combos';
import { BOUND, HP, cmdOf, moveList, type Cmd } from '@/suntukan/moves';
import { Pilot, keysOf } from '@/suntukan/pilot';
import { heard, thrown } from '@/suntukan/noise';
import { cuesFor } from '@/battle/feedback/cues';
import { gruntsFor } from '@/voice/grunts';
import { KEY, copy, fresh, step, type Ev, type Sim } from '@/suntukan/sim';

const IDS = CAST.map(c => c.id);
/** both sides hold what `keys` says, frame by frame; returns everything that happened */
const play = (S: Sim, frames: number, keys: (t: number) => [number, number]) => { const ev: Ev[] = []; for (let t = 0; t < frames; t++) step(S, keys(t), ev); return ev; };
const near = (a = 'suga-roll', b = 'marites', gap = 1.2) => { const S = fresh(a, b); S.f[0].x = -gap / 2; S.f[1].x = gap / 2; return S; };
const tap = (k: number, at = 0) => (t: number): number => t === at ? k : 0;

describe('the rules of Suntukan', () => {
  it('plays the same fight twice from the same keys', () => { const run = () => { const S = fresh('marites', 'boy-bakal'), a = new Bot(0, 'hard', 3), b = new Bot(1, 'normal', 9); for (let t = 0; t < 2500; t++) step(S, [a.tick(S), b.tick(S)]); return JSON.stringify(S); }; expect(run()).toBe(run()); });
  it('can be put aside for a demonstration and picked up again', () => { const S = fresh('marites', 'boy-bakal'), a = new Bot(0, 'hard', 3); for (let t = 0; t < 300; t++) step(S, [a.tick(S), 0]); const T = copy(S); for (let t = 0; t < 200; t++) { const k = t % 30 < 3 ? KEY.light : KEY.right; step(S, [k, 0]); step(T, [k, 0]); } expect(JSON.stringify(T)).toBe(JSON.stringify(S)); });
  it('hits someone who stands still, and is stopped by someone who holds back', () => {
    const open = play(near(), 40, t => [tap(KEY.light)(t), 0]); expect(open.some(e => e.k === 'hit' && e.i === 0)).toBe(true);
    const shut = play(near(), 40, t => [tap(KEY.light)(t), KEY.right]); expect(shut.some(e => e.k === 'hit')).toBe(false); expect(shut.some(e => e.k === 'block')).toBe(true);
  });
  it('low beats standing, overhead beats crouching, a grab beats both', () => {
    const go = (c: Cmd, foe: number) => play(near(), 60, t => [t < 1 ? keysOf(c, 1) : 0, foe]).some(e => e.k === 'hit' && e.i === 0), back = KEY.right, low = KEY.right | KEY.down;
    expect([go('2L', back), go('2L', low), go('H', back), go('H', low), go('LH', back), go('LH', low)]).toEqual([true, false, false, true, true, true]);
  });
  it('a grab can be broken, and can be jumped', () => { const S = near(); let held = -1; const ev = play(S, 70, t => { if (S.cine && held < 0) held = t; return [t < 1 ? KEY.light | KEY.heavy : 0, held >= 0 && t === held + 3 ? KEY.light | KEY.heavy : 0]; }); expect(ev.some(e => e.k === 'tech')).toBe(true); expect(ev.some(e => e.k === 'hit')).toBe(false); expect(play(near(), 40, t => [t === 4 ? KEY.light | KEY.heavy : 0, KEY.up]).some(e => e.k === 'cine')).toBe(false); });
  it('a parry leaves the attacker open', () => { const S = near(), ev = play(S, 24, t => [tap(KEY.light, 2)(t), t === 0 ? KEY.heavy | KEY.special : 0]); expect(ev.some(e => e.k === 'parry')).toBe(true); expect(S.f[0].st).toBe('reel'); });
  it('a sidestep slips past a straight throw, and a jump clears a wave', () => {
    const S = near('boy-bakal', 'marites', 2.4), a = play(S, 60, t => [tap(KEY.special)(t), [15, 16, 19, 20].includes(t) ? KEY.down : 0]); expect(a.some(e => e.k === 'side')).toBe(true); expect(a.some(e => e.k === 'hit')).toBe(false);
    const J = near('boy-bakal', 'marites', 3), b = play(J, 60, t => [t < 1 ? KEY.down | KEY.special : 0, t >= 16 && t < 22 ? KEY.up : 0]); expect(b.some(e => e.k === 'spawn')).toBe(true); expect(b.some(e => e.k === 'hit')).toBe(false);
  });
  it('a Special has to wait before it can be used again', () => { const S = near('boy-bakal', 'marites', 5), n = () => play(S, 60, t => [tap(KEY.special)(t), 0]).filter(e => e.k === 'spawn').length; expect([n(), n()]).toEqual([1, 0]); play(S, 260, () => [0, 0]); expect(n()).toBe(1); });
  it('Burst gets you out of a combo', () => { const S = near(); S.f[1].burst = 100; let out = false; const p = new Pilot(0, ['L', 'L', 'L', 'L']); for (let t = 0; t < 90; t++) { const ev = step(S, [p.tick(S), S.f[1].combo === 2 ? KEY.super | KEY.right : 0]); out ||= ev.some(e => e.k === 'burst'); } expect(out).toBe(true); expect(S.f[1].burst).toBeLessThan(30); expect(S.f[0].hp).toBe(HP); });
  it('the round ends when time runs out, for whoever has more health', () => { const S = near('suga-roll', 'marites', 4); S.time = 5; S.f[0].hp = 90; play(S, 12, () => [0, 0]); expect(S.over).toBe(2); });
});

describe.each(IDS)('%s', who => {
  it('can do every one of their moves, and none of them gets stuck', () => {
    for (const { cmd, mv } of moveList(who)) { const S = stageFor(who, 'marites', gapFor(cmd, mv)), p = new Pilot(0, cmd[0] === 'j' ? ['jump', cmd as Cmd] : [cmd], 120), ev: Ev[] = []; S.f[0].cd = {}; for (let t = 0; t < 420; t++) step(S, [p.tick(S), 0], ev); expect(ev.some(e => e.k === 'start' && e.i === 0 && e.mv === mv.id), `${cmd} ${mv.name}`).toBe(true); expect(['idle', 'walk', 'crouch'].includes(S.f[0].st), `${cmd} ends`).toBe(true); expect(S.cine).toBeNull(); if (mv.dmg > 0 && mv.act !== 'gen') expect(ev.some(e => e.k === 'hit' && e.i === 0), `${cmd} lands`).toBe(true); }
  });
  it.each(COMBOS[who].map(c => [c.name, c] as const))('%s really is a combo', (_n, c) => { for (const foe of ['suga-roll', 'lola-volta', who]) { const r = score(who, c.steps, foe); expect(r.clean, `${c.steps.join(' ')} on ${foe}: ${JSON.stringify(r)}`).toBe(true); expect(r.hits).toBeGreaterThanOrEqual(3); expect(share(r.damage)).toBeLessThan(55); } });
  it('finishes fights against everyone, inside the arena and with sane numbers', () => {
    for (const foe of IDS) { const S = fresh(who, foe), a = new Bot(0, 'hard', 5), b = new Bot(1, 'hard', 11); let t = 0; for (; t < 9000 && !S.over; t++) { step(S, [a.tick(S), b.tick(S)]); for (const f of S.f) { if (!(f.hp >= 0 && f.hp <= HP && f.meter >= 0 && f.meter <= 300 && Math.abs(f.x) <= BOUND + .01 && f.y >= 0 && f.y < 5 && f.stack >= 0 && f.stack <= 3)) throw new Error(`${who} vs ${foe} frame ${t}: ${JSON.stringify(f)}`); } } expect(S.over, `${who} vs ${foe}`).toBeGreaterThan(0); }
  });
  it('has a command for every special and super', () => { const ids = moveList(who).map(m => m.mv.id); expect(new Set(ids).size).toBe(17); expect(cmdOf(who, '6U').src.bars).toBe(2); expect(cmdOf(who, '2U').src.bars).toBe(3); });
});

describe('the sound of Suntukan', () => {
  const ids = (e: ReturnType<typeof heard>) => e ? cuesFor(e).sfx.map(c => c.id) : [], mouths = (e: ReturnType<typeof heard>) => e ? gruntsFor(e).map(g => [g.seat, g.kind]) : [];
  it('is one smack and two voices when a punch lands, with no whoosh', () => {
    const S = near(), ev = play(S, 40, t => [tap(KEY.light)(t), 0]), hit = ev.find(e => e.k === 'hit')!, q = moveList('suga-roll')[0].mv, out = thrown(S, 0, q);
    expect(ids(out)).toEqual([]); expect(mouths(out)).toEqual([[0, 'light']]); expect(ids(heard(hit, S))).toEqual([expect.stringMatching(/^hit\.flesh\./)]); expect(mouths(heard(hit, S))).toEqual([[1, 'hurt']]); expect(ev.some(e => e.k === 'whiff')).toBe(false);
  });
  it('is one quiet swing when nobody is there', () => { const S = near('suga-roll', 'marites', 5), ev = play(S, 40, t => [tap(KEY.light)(t), 0]).filter(e => e.k === 'whiff'); expect(ev).toHaveLength(1); expect(ids(heard(ev[0], S))).toEqual(['miss.light']); });
  it('gives the voice to the right fighter', () => {
    const S = near(); for (const i of [0, 1] as const) { for (const k of ['dash', 'jump', 'side', 'parry'] as const) expect(mouths(heard({ k, i }, S)), k).toEqual([[i, 'light']]); expect(mouths(heard({ k: 'burst', i }, S))).toEqual([[i, 'heavy']]); expect(mouths(heard({ k: 'down', i }, S))).toEqual([[i, 'fall']]); expect(mouths(heard({ k: 'ko', i }, S))).toEqual([[i, 'fall']]); }
    S.over = 3; expect([...mouths(heard({ k: 'ko', i: 0 }, S)), ...mouths(heard({ k: 'ko', i: 1 }, S))]).toEqual([[0, 'fall'], [1, 'fall']]);
  });
  it.each(IDS)('%s: no move stacks more than two sounds at once, and a super is announced once', who => {
    const S = near(who); for (const { mv: q } of moveList(who)) {
      const parts = [thrown(S, 0, q), ...(q.cost > 0 ? [heard({ k: 'super', i: 0, mv: q.id }, S)] : []), ...(q.act === 'boost' || q.act === 'taunt' ? [heard({ k: 'boost', i: 0, mv: q.id }, S)] : [])];
      for (const p of parts) expect(ids(p).length, q.id).toBeLessThanOrEqual(2); if (q.lvl === 6) expect(parts.flatMap(ids), q.id).toEqual([`m.${who}.${q.src.id}`]);
    }
  });
});
