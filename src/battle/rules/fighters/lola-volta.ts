import type { Kit } from '../types';
import { m, shared } from './shared';

const U = shared({ guard: 'Roof Guard', dodge: 'Sudden U-Turn', step: 'Slow Roll', dash: 'Full Throttle', back: 'Reverse', side: 'Lane Change', jump: 'Speed Bump' }, { dash: [3.4, 4.6, 4.6], back: [1.2, 2.8, 2] });
export const lolaVolta: Kit = {
  id: 'lola-volta', name: 'Lola Volta', color: '#ff8fb0', stack: 'Charge', passive: 'charge', boost: 0, win: 'Fully charged, apo. Ikaw, low batt.', moves: [...U.def,
    m('parry', 'Horn Blast', 'Defense', 'parry', { lock: 2, info: 'A honk that knocks an attack away, leaves them reeling and unlocks one of your skills.' }),
    m('bonus', 'Wheelie', 'Super', 'strike', { bars: 1, dmg: 13, fr: 8, range: 4.4, dir: 'h', h: 'mid', up: true, style: 'spin', adv: [12, -4, -9], flip: true, info: 'Rears up into a launcher that extends combos. Reaches the air.' }),
    m('wheel', 'High Voltage Wheel', 'Super', 'super', { bars: 2, dmg: 34, fr: 17, range: 9, dir: 'h', h: 'mid', up: true, style: 'drop', prop: 'wheel', adv: [2, -12, -14], info: 'A robot arm launches an electrified wheel that grinds into them. Armored, full arena.' }),
    m('mecha', 'Mecha Lola', 'Super', 'boost', { bars: 3, fr: 7, fx: ['mecha', 3], info: 'The e-bike becomes a robot for 3 turns: 6 more damage, and basic attacks cannot interrupt you (half damage on armor trades). No dodge or sidestep.' }), U.ic,
    m('market', 'Market Day', 'Special', 'cone', { lock: 3, dmg: 9, fr: 11, range: 4.8, dir: 'h', h: 'mid', up: true, style: 'spray', prop: 'veg', flip: true, adv: [4, -4, -6], info: 'A wide spread of vegetables. Catches sidesteps and jumps.' }),
    m('beam', 'High Beam', 'Special', 'proj', { lock: 3, dmg: 4, fr: 7, range: 9, dir: 'v', h: 'mid', aim: 'shot', style: 'thrown', prop: 'light', push: .3, fx: ['blind', 1], adv: [6, -1, -4], info: 'Flashes the headlight. On hit they get no move preview next turn.' }),
    m('trap', 'Live Wire', 'Special', 'trap', { lock: 3, dmg: 8, fr: 12, dist: [.8, 3.4, 1.6], neg: true, stun: true, style: 'wire', info: 'Leaves an electric trail behind you for 3 turns. Touching it stuns.' }),
    m('charge', 'Quick Charge', 'Special', 'boost', { lock: 3, fr: 14, gain: 2, info: 'Plugs in for 2 Charge. Any hit stops it.' }),
    m('quick', 'Bumper Tap', 'Attack', 'strike', { dmg: 5, fr: 4, range: 3.2, dir: 'v', h: 'mid', style: 'quick', flip: true, adv: [4, -1, -3], info: 'A nudge with the front wheel. Interrupts slower moves.' }),
    m('mid', 'Tail Swing', 'Attack', 'strike', { dmg: 9, fr: 11, range: 4, dir: 'h', h: 'low', style: 'spin', flip: true, adv: [9, -5, -7], info: 'A low drift that launches. Beats High Block and sidesteps.' }),
    m('grab', 'Free Ride', 'Attack', 'grab', { dmg: 9, fr: 10, range: 2.9, dir: 'h', h: 'grab', style: 'grab', flip: true, adv: [6, 0, -8], info: 'Pulls them into the back seat, then brakes hard. Beats every block, loses to attacks.' }),
    m('heavy', 'Robo Slam', 'Attack', 'strike', { lock: 2, dmg: 19, fr: 15, range: 4.3, dir: 'v', h: 'over', up: true, style: 'slam', heavy: true, flip: true, adv: [10, -9, -10], info: 'A robot arm smashes straight down. Beats Low Block.' }),
    m('late', 'Left Signal, Right Turn', 'Attack', 'strike', { lock: 2, dmg: 16, fr: 18, range: 4.1, dir: 'h', h: 'mid', up: true, style: 'late', heavy: true, late: true, flip: true, adv: [10, -7, -9], info: 'Signals one way, pauses, then swerves in from the other. Catches dodges.' }),
    ...U.mov, U.hold],
};
