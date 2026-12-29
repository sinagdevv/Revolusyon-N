import { describe, expect, it } from 'vitest';
import { fresh, KITS, LAND, legal, OVERLAP, resolve, rng, unit, X } from '@/battle/rules/rules';
import { turnsPlayed } from '@/battle/rules/tally';

/** Regression tests for the Phase 1.1 fixes. */
describe('a leaper never ends the turn inside the other fighter', () => {
  it('sets a jumper that would land on the foe down beside them (the case found in the audit)', () => {
    const S = fresh('marites', 'mayor-bulsa'); S.f[0].x = .68; S.f[1].x = -1.72;   // Mayor jumps 2.4 to the right, onto Marites, who only dodges
    const T = resolve(S, [{ id: 'dodge' }, { id: 'jump', aim: unit(1, .5) }]), [a, b] = T.S.f;
    expect(b.y).toBeGreaterThan(0.9);                                       // still in the air: the jump itself is unchanged
    expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(LAND - 1e-9);
    expect(a.x).toBe(.68);                                                  // the grounded fighter is not moved
    expect(b.x).toBeLessThan(a.x);                                          // set down on the side it came from
  });
  it('flips to the other side rather than leaving the arena', () => {
    const S = fresh('marites', 'mayor-bulsa'); S.f[0].x = X - .2; S.f[1].x = X - 2.6;   // the foe stands by the wall; coming back from the left would be fine, so push the leaper's side into the wall
    S.f[0].x = -X + .2; S.f[1].x = -X + 2.6;
    const T = resolve(S, [{ id: 'dodge' }, { id: 'jump', aim: unit(-1, .5) }]);
    for (const f of T.S.f) expect(Math.abs(f.x)).toBeLessThanOrEqual(X + 1e-9);
    expect(Math.abs(T.S.f[0].x - T.S.f[1].x)).toBeGreaterThanOrEqual(OVERLAP);
  });
  it('holds for every one of the 64 pairings under random play', () => {
    let turns = 0;
    for (const a of Object.keys(KITS)) for (const b of Object.keys(KITS)) for (let g = 0; g < 6; g++) {
      const seed = a.length * 131 + b.length * 17 + g * 7 + 1, r = rng(seed); let S = fresh(a, b, seed), n = 0;
      while (!S.over && n++ < 60) { const pick = (i: number) => { const L = legal(S, i); return { id: L[Math.floor(r() * L.length)].id, aim: unit(r() * 2 - 1, r() * 2 - 1) }; }; S = resolve(S, [pick(0), pick(1)]).S; turns++; expect(Math.abs(S.f[0].x - S.f[1].x), `${a} v ${b} turn ${n}`).toBeGreaterThanOrEqual(OVERLAP); }
    }
    expect(turns).toBeGreaterThan(1500);
  });
});

describe('result and caption fixes', () => {
  it('counts the turns that were fought, not the one that would have been next', () => {
    let S = fresh('suga-roll', 'marites', 5); expect(turnsPlayed(S)).toBe(0);
    for (let n = 1; n <= 4; n++) { S = resolve(S, [{ id: 'wait' }, { id: 'wait' }]).S; expect(turnsPlayed(S)).toBe(n); }
  });
  it('does not announce a block that did no damage as "0 chip damage"', () => {
    const S = fresh('suga-roll', 'marites'); S.f[0].x = -.9; S.f[1].x = .9;
    const T = resolve(S, [{ id: 'quick' }, { id: 'guard' }]);   // Quick Tap does 5 x 0.12, which rounds to nothing
    expect(T.text).toMatch(/holds/); expect(T.text).not.toMatch(/\b0 chip damage/);
  });
});
