import type { Kit } from '../types';
import { m, shared } from './shared';

const U = shared({ guard: 'Bag Guard', dodge: 'Lucky Slip', step: 'Shuffle', dash: 'Chase the Loss', back: 'Cash Out', side: 'Side Bet', jump: 'Lucky Leap' });
export const sugaRoll: Kit = {
  id: 'suga-roll', name: 'Suga-Roll', color: '#ffc23c', stack: 'Scatter', passive: 'scatter', boost: 25, win: 'Isang spin pa, uuwi na ako.', moves: [...U.def,
    m('parry', 'Double or Nothing', 'Defense', 'parry', { lock: 2, info: 'Bats an attack away, leaves them reeling and unlocks one of your skills.' }),
    m('bonus', 'Bonus Round', 'Super', 'strike', { bars: 1, dmg: 13, fr: 7, range: 4.2, dir: 'h', h: 'mid', up: true, style: 'spin', adv: [12, -4, -9], flip: true, info: 'A flashy launcher that extends combos. Reaches the air.' }),
    m('jackpot', 'Jackpot 777', 'Super', 'super', { bars: 2, dmg: 30, fr: 16, range: 9, dir: 'h', h: 'mid', up: true, style: 'jackpot', adv: [2, -12, -14], info: 'Three giant reels crash down and pay out. Armored, full arena.' }),
    m('allin', 'All In', 'Super', 'super', { bars: 3, dmg: 45, fr: 8, range: 4.4, dir: 'h', h: 'mid', up: true, style: 'rush', cost: 15, adv: [2, -14, -14], info: 'Bets 15 of your health on a glowing flurry. Armored.' }), U.ic,
    m('reel', 'Reel Shot', 'Special', 'proj', { lock: 3, dmg: 10, fr: 10, range: 9, dir: 'v', h: 'mid', aim: 'shot', style: 'reel', extra: 'symbol', adv: [4, -3, -5], info: 'Fires a spinning reel where you aim. The symbol on your reel decides the bonus.' }),
    m('coins', 'Coin Scatter', 'Special', 'cone', { lock: 3, dmg: 10, fr: 11, range: 4.6, dir: 'h', h: 'mid', up: true, style: 'coins', flip: true, adv: [4, -4, -6], info: 'A wide fan of coins. Catches sidesteps and jumps.' }),
    m('trap', 'Bonus Trap', 'Special', 'trap', { lock: 3, dmg: 8, fr: 12, dist: [.8, 3.4, 1.9], style: 'coin', info: 'Leaves a glowing coin on the floor for 3 turns, as far out as you set it.' }),
    m('boost', 'Power Bank Boost', 'Special', 'boost', { lock: 3, fr: 14, info: 'Gains 25 Super Meter and 1 Scatter. Any hit stops it.' }),
    m('quick', 'Quick Tap', 'Attack', 'strike', { dmg: 5, fr: 4, range: 3.1, dir: 'v', h: 'mid', style: 'quick', flip: true, adv: [4, -1, -3], info: 'Fastest hit. Interrupts slower moves.' }),
    m('mid', 'Slipper Kick', 'Attack', 'strike', { dmg: 8, fr: 10, range: 3.8, dir: 'h', h: 'low', style: 'spin', flip: true, adv: [9, -5, -6], info: 'Low spinning kicks that launch. Beats High Block and sidesteps.' }),
    m('grab', 'Borrow Money', 'Attack', 'grab', { dmg: 7, fr: 9, range: 2.9, dir: 'h', h: 'grab', style: 'grab', extra: 'steal', flip: true, adv: [6, 0, -8], info: 'Beats every block, loses to attacks. Steals 25 meter.' }),
    m('heavy', 'Lever Pull', 'Attack', 'strike', { lock: 2, dmg: 17, fr: 14, range: 4.3, dir: 'v', h: 'over', up: true, style: 'slam', heavy: true, flip: true, adv: [10, -9, -10], info: 'Overhead smash that bounces them into the air. Beats Low Block.' }),
    m('late', 'Slow Spin', 'Attack', 'strike', { lock: 2, dmg: 15, fr: 18, range: 4, dir: 'h', h: 'mid', up: true, style: 'late', heavy: true, late: true, flip: true, adv: [10, -7, -9], info: 'Pauses, then cuts straight through. Catches dodges.' }),
    ...U.mov, U.hold],
};
