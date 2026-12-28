import type { Kit } from '../types';
import { m, shared } from './shared';

const U = shared({ guard: 'Washboard Guard', dodge: 'Who, Me?', step: 'Slipper Shuffle', dash: 'Rush to the Scene', back: 'Not My Business', side: 'Sidewalk Sidestep', jump: 'Skirt Hop' });
export const marites: Kit = {
  id: 'marites', name: 'Marites', color: '#c79bff', stack: 'Rumor', passive: 'rumor', boost: 15, win: 'Hindi ako tsismosa. Updated lang.', moves: [...U.def,
    m('parry', 'Talk to the Fan', 'Defense', 'parry', { lock: 2, info: 'Slaps an attack aside, leaves them reeling and unlocks one of your skills.' }),
    m('bonus', 'Hot Tea', 'Super', 'strike', { bars: 1, dmg: 11, fr: 8, range: 4.4, dir: 'h', h: 'mid', up: true, style: 'spin', adv: [12, -4, -9], flip: true, info: 'A towel launcher that extends combos. Reaches the air.' }),
    m('town', 'Talk of the Town', 'Super', 'super', { bars: 2, dmg: 27, fr: 16, range: 9, dir: 'h', h: 'mid', up: true, style: 'town', extra: 'lockSpecial', adv: [2, -12, -14], info: 'Giant speech bubbles burst around them and lock one Special. Armored, full arena.' }),
    m('laundry', 'Laundry Day', 'Super', 'super', { bars: 3, dmg: 36, fr: 8, range: 4.4, dir: 'h', h: 'mid', up: true, style: 'rush', adv: [2, -14, -14], info: 'A soapy flurry of washboard and fan. Armored.' }), U.ic,
    m('rumor', 'Spread Rumor', 'Special', 'proj', { lock: 3, dmg: 6, fr: 10, range: 9, dir: 'v', h: 'mid', aim: 'shot', style: 'bubble', extra: 'gossip', adv: [5, -1, -4], info: 'Sends gossip where you aim. On hit, their last skill stays locked 2 more turns.' }),
    m('gust', 'Fan Gust', 'Special', 'cone', { lock: 3, dmg: 8, fr: 11, range: 4.6, dir: 'h', h: 'low', style: 'gust', flip: true, adv: [5, -3, -6], info: 'Wind along the floor that pushes back. Beats High Block and sidesteps.' }),
    m('trap', 'Soap Spill', 'Special', 'trap', { lock: 3, dmg: 5, fr: 12, dist: [.8, 3.4, 1.9], stun: true, style: 'soap', info: 'Leaves slippery soap for 3 turns, as far out as you set it. Stepping in it stuns.' }),
    m('boost', 'Eavesdrop', 'Special', 'boost', { lock: 3, fr: 14, info: 'Gains 1 Rumor and 15 Super Meter. Any hit stops it.' }),
    m('quick', 'Fan Slap', 'Attack', 'strike', { dmg: 4, fr: 3, range: 3.1, dir: 'v', h: 'mid', style: 'quick', flip: true, adv: [2, -1, -3], info: 'Fastest hit in the game.' }),
    m('mid', 'Towel Whip', 'Attack', 'strike', { dmg: 7, fr: 10, range: 4.2, dir: 'h', h: 'low', style: 'spin', flip: true, adv: [9, -5, -6], info: 'Low spinning towel that launches. Beats High Block and sidesteps.' }),
    m('grab', 'Ear Pinch', 'Attack', 'grab', { dmg: 8, fr: 9, range: 2.9, dir: 'h', h: 'grab', style: 'grab', flip: true, adv: [6, 0, -8], info: 'Beats every block, loses to attacks.' }),
    m('heavy', 'Washboard Slam', 'Attack', 'strike', { lock: 2, dmg: 16, fr: 15, range: 4.3, dir: 'v', h: 'over', up: true, style: 'slam', heavy: true, flip: true, adv: [10, -9, -10], info: 'Overhead smash that bounces them into the air. Beats Low Block.' }),
    m('late', 'Wait, There’s More!', 'Attack', 'strike', { lock: 2, dmg: 15, fr: 18, range: 4, dir: 'h', h: 'mid', up: true, style: 'late', heavy: true, late: true, flip: true, adv: [10, -7, -9], info: 'Turns away, then cuts straight through. Catches dodges.' }),
    ...U.mov, U.hold],
};
