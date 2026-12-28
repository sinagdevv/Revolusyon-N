import { describe, expect, it } from 'vitest';
import { CAST } from '@/battle/rules/cast';
import { fresh, KITS, resolve, tuned, why, move } from '@/battle/rules/rules';
import type { Body, Choice, State } from '@/battle/rules/types';

/** a fight at arm's length with full meters; a and b change either side */
const at = (who: string, foe = 'suga-roll', a: Partial<Body> = {}, b: Partial<Body> = {}, x = 1.3): State => { const S = fresh(who, foe); S.f[0].x = -x; S.f[1].x = x; S.f.forEach(q => { q.meter = 300; }); Object.assign(S.f[0], a); Object.assign(S.f[1], b); return S; };
const turn = (S: State, a: string | Choice, b: string | Choice = 'wait') => resolve(S, [a, b].map(c => typeof c === 'string' ? { id: c } : c)), me = (S: State) => S.f[0], foe = (S: State) => S.f[1], kinds = (T: ReturnType<typeof turn>) => T.beats.map(q => q.k);

describe('the design sheet', () => { const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, ''); for (const F of CAST) it(`${F.name} has every skill on it, with its damage and lock`, () => {
  const K = KITS[F.id]; expect(K, F.id).toBeTruthy(); for (const q of F.moves) { const m = K.moves.find(z => plain(z.name) === plain(q.name) || plain(z.own ?? '') === plain(q.name)); if (q.name === 'Hold' || q.name === 'Hold (Tambay)') continue; expect(m, q.name).toBeTruthy(); expect(m!.dmg, q.name).toBe(q.dmg * (q.hits ?? 1)); expect(m!.lock, q.name).toBe(q.lock); }
}); });
describe('Boy Bakal', () => {
  it('gains Heat from blocking and from being hurt', () => { expect(me(turn(at('boy-bakal'), 'guard', 'quick').S).stack).toBe(1); expect(me(turn(at('boy-bakal'), 'wait', 'quick').S).stack).toBe(1); expect(me(turn(at('boy-bakal'), 'wait').S).stack).toBe(0); });
  it('cannot be stopped in a heavy attack at 3 Heat, but takes the damage', () => { const cold = turn(at('boy-bakal'), 'heavy', 'quick'); expect(me(cold.S).hp).toBeLessThan(100); expect(foe(cold.S).hp).toBe(100); const T = turn(at('boy-bakal', 'suga-roll', { stack: 3 }), 'heavy', 'quick'); expect(kinds(T)).toEqual(['armor', 'hit']); expect(me(T.S).hp).toBe(95); expect(foe(T.S).hp).toBe(78); expect(me(T.S).stack).toBe(0); });
  it('works Overtime for 3 turns: faster, stronger, no blocking', () => { let S = turn(at('boy-bakal'), 'overtime').S; expect(why(S, 0, 'guard')).toBe('On Overtime'); const q = move(S, 0, 'quick'); expect(tuned(S, 0, q)).toMatchObject({ dmg: 11, fr: 2 }); for (let i = 0; i < 3; i++) S = turn(S, 'wait').S; expect(why(S, 0, 'guard')).toBe(''); });
  it('slows the next move with Energy Splash', () => { const S = turn(at('boy-bakal'), 'splash').S; expect(tuned(S, 1, move(S, 1, 'mid')).fr).toBe(15); expect(turn(S, 'wait').S.f[1].fx).toBeUndefined(); });
  it('knocks down on Groundbreaker', () => { expect(foe(turn(at('boy-bakal'), 'ground').S).reel).toBe(1); });
});
describe('Marites', () => {
  it('stuns on Soap Spill and keeps Rumor stacks through heavy hits', () => {
    const S = turn(at('marites'), 'trap').S; S.traps[0].x = .6; expect(foe(turn(S, 'wait', 'dash').S).reel).toBe(1);
    expect(me(turn(at('marites', 'suga-roll', { stack: 1 }), 'wait', 'heavy').S).stack).toBe(2);
    expect(me(turn(at('marites', 'suga-roll', { stack: 2 }), 'wait', 'heavy').S).know).toBe(1);
  });
});
describe('Lola Volta', () => {
  it('charges by moving, then hits harder and stuns', () => { expect(me(turn(at('lola-volta'), 'back').S).stack).toBe(1); expect(me(turn(at('lola-volta'), 'wait').S).stack).toBe(0); const T = turn(at('lola-volta', 'suga-roll', { stack: 3 }), 'quick'); expect(foe(T.S).hp).toBe(90); expect(foe(T.S).reel).toBe(1); expect(me(T.S).stack).toBe(0); });
  it('loses all Charge when grabbed', () => { expect(me(turn(at('lola-volta', 'suga-roll', { stack: 2 }), 'guard', 'grab').S).stack).toBe(0); });
  it('becomes a robot that basic attacks cannot stop', () => { const S = turn(at('lola-volta'), 'mecha').S; expect(why(S, 0, 'dodge')).toBe('Too big'); S.f[0].x = -1.3; S.f[1].x = 1.3; S.adv = 0; const T = turn(S, 'mid', 'quick'); expect(kinds(T)).toEqual(['armor', 'hit']); expect(foe(T.S).hp).toBe(85); });
  it('leaves the wire behind her, and it stuns', () => { const S = turn(at('lola-volta'), 'trap').S; expect(S.traps[0].x).toBeLessThan(S.f[0].x); S.traps[0].x = .6; const T = turn(S, 'wait', 'dash'); expect(kinds(T)).toContain('trap'); expect(foe(T.S).reel).toBe(1); });
  it('blinds with High Beam for one turn', () => { const S = turn(at('lola-volta'), 'beam').S; expect(foe(S).fx).toEqual({ blind: 1 }); expect(foe(turn(S, 'wait').S).fx).toBeUndefined(); });
});
describe('Promptita', () => {
  it('types a skill that appears next turn beside her move', () => { const A = turn(at('promptita'), 'cat'); expect(kinds(A)).toContain('type'); expect(foe(A.S).hp).toBe(100); expect(me(A.S).typing).toEqual({ id: 'cat' }); const B = turn(A.S, 'wait'); expect(kinds(B)).toContain('gen'); expect(foe(B.S).hp).toBe(89); expect(me(B.S).typing).toBeUndefined(); });
  it('fails to type when hit', () => { const T = turn(at('promptita'), 'cat', 'quick'); expect(T.beats.at(-1)).toMatchObject({ k: 'type', by: 'fail' }); expect(me(T.S).typing).toBeUndefined(); });
  it('appears at once with 3 Tokens, 3 stronger', () => { const T = turn(at('promptita', 'suga-roll', { stack: 3 }), 'cat'); expect(foe(T.S).hp).toBe(86); expect(me(T.S).stack).toBe(0); });
  it('allows parry to negate a Generated skill for 0 chip', () => { const A = turn(at('promptita'), 'cat'); const B = turn(A.S, 'wait', 'parry'); expect(foe(B.S).hp).toBe(100); });
  it('gains a Token on a clean turn and loses one when hurt', () => { expect(me(turn(at('promptita', 'suga-roll', { stack: 1 }), 'wait').S).stack).toBe(2); expect(me(turn(at('promptita', 'suga-roll', { stack: 2 }), 'wait', 'quick').S).stack).toBe(1); });
  it('stops projectiles and dashes with a wall until a heavy attack breaks it', () => { const S = turn(at('promptita', 'suga-roll', { stack: 3 }, {}, 1.9), 'wall').S; expect(S.traps[0]).toMatchObject({ wall: true, own: 0 }); const shot = turn(S, 'wait', 'reel'); expect(kinds(shot)).toEqual(['shield']); expect(me(shot.S).hp).toBe(100); expect(turn(S, 'wait', 'dash').moved[1].x).toBeGreaterThan(S.traps[0].x); expect(turn(S, 'wait', 'heavy').S.traps).toHaveLength(0); expect(turn(turn(S, 'wait').S, 'wait').S.traps).toHaveLength(0); });
  it('copies the last thing that hurt, at 60%', () => { const S = at('promptita'); expect(why(S, 0, 'copy')).toBe('Nothing to copy'); let N = turn(S, 'wait', 'heavy').S; N.f[0].reel = 0; N.f[0].y = 0; expect(foe(N).dealt).toBe('heavy'); N = turn(N, 'copy').S; const hp = foe(N).hp; expect(hp - foe(turn(N, 'wait').S).hp).toBe(10); });
  it('goes back to where the last turn started', () => { const S = at('promptita', 'suga-roll', {}, {}, 2.4); expect(why(S, 0, 'undo')).toBe('Nothing to undo'); const N = turn(S, 'dash').S; expect(N.f[0].x).toBeGreaterThan(-1); expect(turn(N, 'undo').S.f[0].x).toBeCloseTo(-2.4); });
  it('repeats her non-Super hits with a copy at half damage', () => { const S = turn(at('promptita'), 'twin').S; S.f[0].x = -1.3; S.f[1].x = 1.3; const T = turn(S, 'heavy'); expect(kinds(T)).toEqual(['hit', 'echo']); expect(foe(T.S).hp).toBe(74); const U = turn(S, 'master'); expect(kinds(U)).toEqual(['hit']); });
});
describe('Tomas Tagay', () => {
  it('drinks for Tipsy and health, and sobers up on Hold', () => { const S = turn(at('tomas-tagay', 'suga-roll', { hp: 50 }), 'drink').S; expect(me(S)).toMatchObject({ hp: 56, stack: 1 }); expect(me(turn(S, 'wait').S).stack).toBe(0); });
  it('deals 2 more per level and takes 1 more per level', () => { const S = at('tomas-tagay', 'suga-roll', { stack: 2 }); expect(foe(turn(S, 'quick').S).hp).toBe(91); expect(me(turn(S, 'wait', 'quick').S).hp).toBe(93); });
  it('grabs through attacks that do not lock at level 3', () => { const S = at('tomas-tagay', 'suga-roll', { stack: 3 }), T = turn(S, 'grab', 'quick'); expect(kinds(T)).toEqual(['hit']); expect(me(T.S).hp).toBe(100); expect(me(turn(S, 'grab', 'heavy').S).hp).toBeLessThan(100); });
  it('beats every block with Last Round, but not a dodge', () => { expect(foe(turn(at('tomas-tagay'), 'lastround', 'guard').S).hp).toBe(56); expect(foe(turn(at('tomas-tagay'), 'lastround', 'dodge').S).hp).toBe(100); });
});
describe('Hoardencia', () => {
  it('stocks up on Hold and on grabs, and drops one to a heavy', () => { expect(me(turn(at('hoardencia'), 'wait').S).stack).toBe(1); expect(me(turn(at('hoardencia'), 'grab').S).stack).toBe(1); expect(me(turn(at('hoardencia', 'suga-roll', { stack: 2 }), 'quick', { id: 'heavy' }).S).stack).toBe(2); expect(me(turn(at('hoardencia', 'suga-roll', { stack: 2 }), 'guardlo', 'heavy').S).stack).toBe(1); });
  it('spends one for a Special that does not lock', () => { const S = at('hoardencia', 'suga-roll', { stack: 2 }), T = turn(S, { id: 'cart', spend: true }); expect(me(T.S).locks.cart).toBeUndefined(); expect(me(T.S).stack).toBe(1); expect(me(turn(S, 'cart').S).locks.cart).toBe(3); });
  it('hits harder but dashes shorter at 3', () => { const S = at('hoardencia', 'suga-roll', { stack: 3 }, {}, 3); expect(tuned(S, 0, move(S, 0, 'heavy')).dmg).toBe(22); expect(turn(S, 'dash').moved[0].x).toBeLessThan(turn(at('hoardencia', 'suga-roll', {}, {}, 3), 'dash').moved[0].x); });
  it('throws cake over walls and bodyguards', () => { const S = at('hoardencia', 'mayor-bulsa', {}, { fx: { guard: 2 } }); expect(foe(turn(S, 'cart').S).hp).toBe(100); expect(foe(turn(S, 'cake').S).hp).toBe(88); });
});
describe('Mayor Cashiano Bulsa', () => {
  it('earns Funds from hits and blocks, and loses one when grabbed', () => { expect(me(turn(at('mayor-bulsa'), 'quick').S).stack).toBe(1); expect(me(turn(at('mayor-bulsa'), 'quick', 'guard').S).stack).toBe(1); expect(me(turn(at('mayor-bulsa', 'suga-roll', { stack: 2 }), 'guard', 'grab').S).stack).toBe(1); });
  it('pays 1 to shorten a lock and 2 to clear it', () => { const one = at('mayor-bulsa', 'suga-roll', { stack: 1, locks: { heavy: 2 } }), T = turn(one, { id: 'wait', pay: 'heavy' }); expect(me(T.S).locks.heavy).toBeUndefined(); expect(me(T.S).stack).toBe(0); expect(why(one, 0, 'heavy', { pay: 'heavy' })).toBe('2 turns'); const two = at('mayor-bulsa', 'suga-roll', { stack: 2, locks: { heavy: 2 } }); expect(why(two, 0, 'heavy', { pay: 'heavy' })).toBe(''); expect(foe(turn(two, { id: 'heavy', pay: 'heavy' }).S).hp).toBe(79); });
  it('makes their locks last longer with New Ordinance without locking his Specials', () => { const S = turn(at('mayor-bulsa'), 'law').S; expect(foe(S).fx).toEqual({ law: 3 }); expect(me(S).locks.allsp).toBeUndefined(); S.f[1].x = 1.3; S.f[0].x = -1.3; expect(foe(turn(S, 'wait', 'reel').S).locks.reel).toBe(4); });
  it('ties them up with Red Tape', () => { const S = turn(at('mayor-bulsa'), 'tape').S; expect(why(S, 1, 'dash')).toBe('Red Tape'); expect(why(S, 1, 'back')).toBe('Red Tape'); expect(why(S, 1, 'jump')).toBe('Red Tape'); expect(why(S, 1, 'step')).toBe(''); });
  it('has a bodyguard who takes one hit, but not a grab', () => { const S = turn(at('mayor-bulsa'), 'bodyguard').S; S.f[0].x = -1.3; S.f[1].x = 1.3; const T = turn(S, 'wait', 'quick'); expect(kinds(T)).toEqual(['shield']); expect(me(T.S).hp).toBe(100); expect(me(turn(T.S, 'wait', 'quick').S).hp).toBeLessThan(100); expect(me(turn(S, 'wait', 'grab').S).hp).toBeLessThan(100); });
  it('takes a passive step and steals meter with a Bribe', () => { const S = turn(at('mayor-bulsa', 'suga-roll', { meter: 100 }, { stack: 2, meter: 100 }), 'bribe').S; expect(foe(S).stack).toBe(1); expect(me(S).meter).toBeGreaterThan(115); });
});
