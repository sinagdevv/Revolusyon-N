import type { Cat, Kind, Move } from '../types';

export const m = (id: string, name: string, cat: Cat, kind: Kind, o: Partial<Move> = {}): Move => ({ id, name, cat, kind, lock: 0, dmg: 0, fr: 99, range: 0, bars: 0, info: '', ...o });
/** Skills every fighter has. `al` holds the fighter's own names for them, `far` how far they move if it isn't the usual distance. */
export const shared = (al: Record<'guard' | 'dodge' | 'step' | 'dash' | 'back' | 'side' | 'jump', string>, far: Partial<Record<'step' | 'dash' | 'back', [number, number, number]>> = {}) => ({
  def: [
    m('guard', 'High Block', 'Defense', 'block', { h: 'over', own: al.guard, info: 'Stops mid and overhead attacks. Loses to lows and grabs.' }),
    m('guardlo', 'Low Block', 'Defense', 'block', { h: 'low', own: al.guard, info: 'Stops mid and low attacks. Loses to overheads and grabs.' }),
    m('dodge', 'Spot Dodge', 'Defense', 'dodge', { lock: 3, own: al.dodge, info: 'Slips behind one attack. Delayed and flipped attacks catch it.' }),
    m('burst', 'Burst', 'Defense', 'burst', { info: 'Spends the full Burst meter. Invincible, and blasts the opponent away. Works while reeling.' }),
    m('hustle', 'Hustle', 'Defense', 'hustle', { info: 'A taunt that builds 70 Super Meter. Any hit stops it.' })],
  mov: [
    m('wait', 'Wait', 'Movement', 'hold', { info: 'Resets you to neutral. If they swing and miss, you gain extra frames.' }),
    m('step', 'Walk', 'Movement', 'move', { dist: far.step ?? [.4, 1.6, 1.1], flip: true, own: al.step, info: 'A careful step. Flip to walk back.' }),
    m('dash', 'Dash', 'Movement', 'move', { dist: far.dash ?? [1.6, 3.6, 2.8], flip: true, own: al.dash, info: 'A burst dash. Flip to dash away.' }),
    m('back', 'Back Hop', 'Movement', 'move', { dist: far.back ?? [1, 2.4, 1.7], neg: true, own: al.back, info: 'Hops out of short range.' }),
    m('side', 'Sidestep', 'Movement', 'side', { own: al.side, info: 'Slides around straight and vertical attacks.' }),
    m('jump', 'Jump', 'Movement', 'jump', { aim: 'up', own: al.jump, info: 'Leaves the ground. Clears lows, grabs and quick hits. In the air it costs 1 Air Option.' }),
    m('air', 'Air Dash', 'Movement', 'air', { aim: 'any', info: 'Bursts in any direction while airborne. Costs 1 Air Option. Can cross over them.' })],
  ic: m('ic', 'Instant Cancel', 'Super', 'mod', { bars: 1, info: 'After landing a hit: ends your attack at once for +8 frames and unlocks the skill you just used. Combine it with any move.' }),
  hold: m('hold', 'Hold', 'Control', 'hold', { info: 'Keeps doing what you did last turn: carries a dash or jump onward, or keeps blocking.' }),
});
