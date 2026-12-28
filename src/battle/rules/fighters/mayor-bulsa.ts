import type { Kit } from '../types';
import { m, shared } from './shared';

const U = shared({ guard: 'Briefcase Guard', dodge: 'No Comment', step: 'Campaign Walk', dash: 'Motorcade', back: 'Official Leave', side: 'Sidestep the Issue', jump: 'Belly Bounce' });
export const mayorBulsa: Kit = {
  id: 'mayor-bulsa', name: 'Mayor Cashiano Bulsa', color: '#8fd06a', stack: 'Fund', passive: 'fund', boost: 0, win: 'Para sa bayan. Ang resibo? Nasa bulsa.', moves: [...U.def,
    m('parry', 'Request Denied', 'Defense', 'parry', { lock: 2, info: 'Stamps an attack away, leaves them reeling and unlocks one of your skills.' }),
    m('bonus', 'Landslide Win', 'Super', 'strike', { bars: 1, dmg: 15, fr: 7, range: 4.2, dir: 'h', h: 'mid', up: true, style: 'spin', adv: [12, -4, -9], flip: true, info: 'A rising swing that extends combos. Reaches the air.' }),
    m('law', 'New Ordinance', 'Super', 'boost', { bars: 2, fr: 8, gain: 2, fx: ['law', 3], info: '+2 Funds. For 3 turns, every lockable skill they use stays locked for 1 extra turn.' }),
    m('approved', 'APPROVED!', 'Super', 'super', { bars: 3, dmg: 42, fr: 14, range: 9, dir: 'h', h: 'mid', up: true, style: 'drop', prop: 'stamp', adv: [2, -12, -14], info: 'A building-sized stamp from the sky. Armored, full arena.' }), U.ic,
    m('tape', 'Red Tape', 'Special', 'proj', { lock: 3, dmg: 11, fr: 9, range: 9, dir: 'v', h: 'mid', aim: 'shot', style: 'thrown', prop: 'tape', push: .5, fx: ['bound', 1], adv: [5, -2, -5], info: 'A roll of red tape where you aim. On hit they cannot dash, back hop, or jump next turn.' }),
    m('ribbon', 'Ribbon Cutting', 'Special', 'cone', { lock: 3, dmg: 15, fr: 10, range: 4.8, dir: 'h', h: 'mid', up: true, style: 'spray', prop: 'scissors', flip: true, adv: [5, -3, -6], info: 'Giant ceremonial scissors in a wide arc. Catches sidesteps and jumps.' }),
    m('bodyguard', 'Bodyguard', 'Special', 'boost', { lock: 3, fr: 8, gain: 1, fx: ['guard', 3], info: '+1 Fund. A guard stands in front of you for 3 turns and takes one hit. Grabs and Supers go past.' }),
    m('bribe', 'Bribe', 'Special', 'proj', { lock: 3, dmg: 9, fr: 8, range: 9, dir: 'v', h: 'mid', aim: 'shot', style: 'thrown', prop: 'cash', push: .3, extra: 'bribe', adv: [5, -1, -4], info: 'A thick envelope where you aim. On hit it takes 1 step off their passive and steals 15 meter.' }),
    m('quick', 'Ring Jab', 'Attack', 'strike', { dmg: 5, fr: 4, range: 3.3, dir: 'v', h: 'mid', style: 'quick', flip: true, adv: [4, -1, -3], info: 'A short punch with a gold ring. Interrupts slower moves.' }),
    m('mid', 'Briefcase Swing', 'Attack', 'strike', { dmg: 10, fr: 10, range: 4.2, dir: 'h', h: 'low', style: 'spin', flip: true, adv: [9, -5, -7], info: 'A low swing that launches. Beats High Block and sidesteps.' }),
    m('grab', 'Shakedown', 'Attack', 'grab', { dmg: 10, fr: 9, range: 3.1, dir: 'h', h: 'grab', style: 'grab', extra: 'steal', flip: true, adv: [6, 0, -8], info: 'Shakes the money out of them. Steals 25 meter. Beats every block, loses to attacks.' }),
    m('heavy', 'Rubber Stamp', 'Attack', 'strike', { lock: 2, dmg: 21, fr: 14, range: 4.2, dir: 'v', h: 'over', up: true, style: 'slam', heavy: true, flip: true, adv: [10, -8, -10], info: 'An overhead slam with the stamp. Beats Low Block.' }),
    m('late', 'Under Review', 'Attack', 'strike', { lock: 2, dmg: 16, fr: 17, range: 4, dir: 'h', h: 'mid', up: true, style: 'late', heavy: true, late: true, flip: true, adv: [10, -7, -9], info: 'Inspects a document, then swings the stamp. Catches dodges.' }),
    ...U.mov, U.hold],
};
