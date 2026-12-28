import type { Kit } from '../types';
import { m, shared } from './shared';

const U = shared({ guard: 'Chair Guard', dodge: 'Drunken Sway', step: 'Stroll', dash: 'Chair Slide', back: 'Not Today', side: 'Stumble', jump: 'Heavy Hop' });
export const tomasTagay: Kit = {
  id: 'tomas-tagay', name: 'Tomas Tagay', color: '#ff6a7c', stack: 'Tipsy', passive: 'tipsy', boost: 0, win: 'Isa pa! Last na talaga ’to.', moves: [...U.def,
    m('parry', 'Towel Snap', 'Defense', 'parry', { lock: 2, info: 'Whips an attack aside, leaves them reeling and unlocks one of your skills.' }),
    m('bonus', 'One for the Road', 'Super', 'strike', { bars: 1, dmg: 14, fr: 8, range: 4.2, dir: 'h', h: 'mid', up: true, style: 'spin', adv: [12, -4, -9], flip: true, info: 'A swinging chair launcher that extends combos. Reaches the air.' }),
    m('karaoke', 'Karaoke Night', 'Super', 'super', { bars: 2, dmg: 34, fr: 16, range: 9, dir: 'h', h: 'mid', up: true, style: 'drop', prop: 'notes', adv: [2, -12, -14], info: 'A terrible high note in huge sound waves. Armored, full arena.' }),
    m('lastround', 'Last Round', 'Super', 'super', { bars: 3, dmg: 44, fr: 8, range: 4.4, dir: 'h', h: 'grab', style: 'rush', adv: [2, -14, -14], info: 'A running grab through a stack of plastic chairs. Beats every block. Short, and can be dodged or jumped.' }), U.ic,
    m('drink', 'Bottoms Up', 'Special', 'boost', { lock: 3, fr: 12, gain: 1, heal: 6, info: 'A long drink: +1 Tipsy and 6 health. Any hit stops it.' }),
    m('spray', 'Beer Spray', 'Special', 'cone', { lock: 3, dmg: 9, fr: 10, range: 4.4, dir: 'h', h: 'mid', up: true, style: 'spray', prop: 'foam', flip: true, fx: ['slow', 1], adv: [5, -3, -6], info: 'A short, wide arc of foam. Catches sidesteps, and their next move is 5 frames slower.' }),
    m('chair', 'Flying Chair', 'Special', 'proj', { lock: 3, dmg: 13, fr: 11, range: 9, dir: 'v', h: 'mid', aim: 'shot', style: 'thrown', prop: 'chair', adv: [4, -3, -6], info: 'Throws the chair where you aim, then finds another. Can be sidestepped.' }),
    m('buddy', 'Drinking Buddy', 'Special', 'grab', { lock: 3, dmg: 15, fr: 11, range: 3.3, dir: 'h', h: 'grab', style: 'grab', gain: 1, adv: [6, 0, -10], info: 'An arm round the shoulder, a drink, a headbutt. Beats every block, loses to attacks. +1 Tipsy on hit.' }),
    m('quick', 'Lazy Backhand', 'Attack', 'strike', { dmg: 5, fr: 5, range: 3.2, dir: 'v', h: 'mid', style: 'quick', flip: true, adv: [4, -1, -3], info: 'A careless slap. Interrupts slower moves.' }),
    m('mid', 'Chair Swing', 'Attack', 'strike', { dmg: 9, fr: 11, range: 4.3, dir: 'h', h: 'low', style: 'spin', flip: true, adv: [9, -5, -7], info: 'A low chair swing that launches. Beats High Block and sidesteps.' }),
    m('grab', 'Come Here', 'Attack', 'grab', { dmg: 10, fr: 9, range: 3, dir: 'h', h: 'grab', style: 'grab', flip: true, adv: [6, 0, -8], info: 'Yanks them in and tosses them behind. Beats every block, loses to attacks. At 3 Tipsy it beats attacks that don’t lock.' }),
    m('heavy', 'Belly Flop', 'Attack', 'strike', { lock: 2, dmg: 20, fr: 16, range: 4.2, dir: 'v', h: 'over', up: true, style: 'slam', heavy: true, flip: true, adv: [10, -10, -12], info: 'His full weight from above. Beats Low Block.' }),
    m('late', 'Fake Nap', 'Attack', 'strike', { lock: 2, dmg: 17, fr: 19, range: 4.1, dir: 'h', h: 'mid', up: true, style: 'late', heavy: true, late: true, flip: true, adv: [10, -7, -9], info: 'Nods off standing up, then swings the chair. Catches dodges.' }),
    ...U.mov, U.hold],
};
