import type { Kit } from '../types';
import { m, shared } from './shared';

const U = shared({ guard: 'Cake Dome Guard', dodge: 'Aisle Dodge', step: 'Browse', dash: 'Doors Open', back: 'Wrong Aisle', side: 'Cut in Line', jump: 'Top Shelf' });
export const hoardencia: Kit = {
  id: 'hoardencia', name: 'Hoardencia', color: '#e8a45c', stack: 'Stock', passive: 'stock', boost: 0, win: 'Buy one, take all. Akin lahat ’to.', moves: [...U.def,
    m('parry', 'Members Only', 'Defense', 'parry', { lock: 2, info: 'Flashes the card and swats an attack away, leaves them reeling and unlocks one of your skills.' }),
    m('bonus', 'Bulk Discount', 'Super', 'strike', { bars: 1, dmg: 14, fr: 7, range: 4.3, dir: 'h', h: 'mid', up: true, style: 'spin', adv: [12, -4, -9], flip: true, info: 'A full bag swung upward. Extends combos and reaches the air.' }),
    m('panic', 'Panic Buying', 'Super', 'super', { bars: 2, dmg: 34, fr: 8, range: 5.6, dir: 'v', h: 'mid', up: true, style: 'rush', gain: 2, adv: [2, -14, -14], info: 'Rams them with a shopping cart, again and again. +2 Stock on hit. Armored, straight ahead only.' }),
    m('avalanche', 'Warehouse Avalanche', 'Super', 'super', { bars: 3, dmg: 39, fr: 14, range: 9, dir: 'h', h: 'mid', up: true, style: 'drop', prop: 'boxes', adv: [2, -12, -14], info: 'Shelves tip over and bury them in boxes and enormous cakes. Armored, full arena.' }), U.ic,
    m('cake', 'Bundt Bomb', 'Special', 'proj', { lock: 3, dmg: 12, fr: 10, range: 9, dir: 'v', h: 'mid', aim: 'shot', style: 'thrown', prop: 'cake', arc: true, adv: [4, -3, -5], info: 'A cake thrown high where you aim. Goes over walls and bodyguards.' }),
    m('choco', 'Choco Roller', 'Special', 'cone', { lock: 3, dmg: 14, fr: 11, range: 7, dir: 'h', h: 'mid', style: 'wave', prop: 'choco', push: .4, adv: [5, -4, -6], info: 'A chocolate cake that rolls out and back: 2 hits of 7. Can be jumped over.' }),
    m('cart', 'Cart Shove', 'Special', 'cone', { lock: 3, dmg: 14, fr: 10, range: 5.6, dir: 'v', h: 'mid', style: 'wave', prop: 'cart', push: 2.2, adv: [4, -4, -7], info: 'A loaded cart that knocks them far back. Can be sidestepped.' }),
    m('taste', 'Free Taste', 'Special', 'boost', { lock: 3, fr: 11, gain: 1, heal: 7, info: 'A slice of cake: +7 health and +1 Stock. Any hit stops it.' }),
    m('quick', 'Elbow Out', 'Attack', 'strike', { dmg: 5, fr: 4, range: 3.1, dir: 'v', h: 'mid', style: 'quick', flip: true, adv: [4, -1, -3], info: 'An elbow for the last item on the shelf. Interrupts slower moves.' }),
    m('mid', 'Bag Swing', 'Attack', 'strike', { dmg: 9, fr: 10, range: 4.2, dir: 'h', h: 'low', style: 'spin', flip: true, adv: [9, -5, -7], info: 'A low cooler bag swing that launches. Beats High Block and sidesteps.' }),
    m('grab', 'That’s Mine!', 'Attack', 'grab', { dmg: 8, fr: 9, range: 2.9, dir: 'h', h: 'grab', style: 'grab', gain: 1, flip: true, adv: [6, 0, -8], info: 'Wrestles them round and shoves them away. +1 Stock on hit. Beats every block, loses to attacks.' }),
    m('heavy', 'Family Size', 'Attack', 'strike', { lock: 2, dmg: 18, fr: 14, range: 4.3, dir: 'v', h: 'over', up: true, style: 'slam', heavy: true, flip: true, adv: [10, -9, -10], info: 'A huge cake, straight down. Beats Low Block. At 3 Stock it deals 4 more.' }),
    m('late', 'Checking the Label', 'Attack', 'strike', { lock: 2, dmg: 15, fr: 17, range: 4, dir: 'h', h: 'mid', up: true, style: 'late', heavy: true, late: true, flip: true, adv: [10, -7, -9], info: 'Reads a price tag, then spins into a kick. Catches dodges. At 3 Stock it deals 4 more.' }),
    ...U.mov, U.hold],
};
