import type { Kit } from '../types';
import { m, shared } from './shared';

const U = shared({ guard: 'Firewall', dodge: 'Glitch Out', step: 'Runway Step', dash: 'Fast Forward', back: 'Backspace', side: 'Swipe', jump: 'Upload' }, { back: [1.2, 3, 2.2] });
const GEN = 'Generated: typed now, appears next turn beside your next move. Being hit while typing breaks it. ';
export const promptita: Kit = {
  id: 'promptita', name: 'Promptita', color: '#6fe0c8', stack: 'Token', passive: 'token', boost: 0, win: 'Regenerate? Hindi na kailangan.', moves: [...U.def,
    m('parry', 'Access Denied', 'Defense', 'parry', { lock: 2, info: 'Swats an attack away with a stiff sleeve, leaves them reeling and unlocks one of your skills.' }),
    m('bonus', 'Upscale', 'Super', 'strike', { bars: 1, dmg: 13, fr: 8, range: 4.3, dir: 'h', h: 'mid', up: true, style: 'spin', adv: [12, -4, -9], flip: true, info: 'A pixel launcher that extends combos. Reaches the air.' }),
    m('twin', 'Duplicate', 'Super', 'boost', { bars: 2, fr: 8, fx: ['twin', 3], info: 'A pixel copy for 3 turns. It repeats each non-Super attack that lands for half damage.' }),
    m('master', 'Masterpiece', 'Super', 'super', { bars: 3, dmg: 36, fr: 14, range: 9, dir: 'h', h: 'mid', up: true, style: 'drop', prop: 'bigcat', adv: [2, -12, -14], info: 'The winged cat grows gigantic and dives across the arena. Armored, full arena.' }), U.ic,
    m('cat', 'Winged Cat', 'Special', 'cone', { lock: 3, dmg: 11, fr: 12, range: 9, dir: 'h', h: 'mid', up: true, style: 'thrown', prop: 'cat', push: .5, typed: true, adv: [5, -3, -5], info: GEN + 'The cat follows them. It can be blocked, parried, or dodged.' }),
    m('wall', 'Golden Wall', 'Special', 'trap', { lock: 3, fr: 12, style: 'wall', typed: true, info: GEN + 'A wall for 2 turns. Stops projectiles and dashes. One heavy attack breaks it.' }),
    m('copy', 'Copy-Paste', 'Special', 'cone', { lock: 3, fr: 12, range: 9, dir: 'h', h: 'mid', up: true, style: 'thrown', prop: 'ghost', push: .5, typed: true, copy: .6, adv: [5, -3, -5], info: GEN + 'A pixel ghost repeats their last damaging attack or Special at 60% damage.' }),
    m('undo', 'Undo', 'Special', 'move', { lock: 3, dist: [0, 0, 0], warp: true, info: 'Returns you to where you stood at the start of last turn.' }),
    m('quick', 'Phone Flash', 'Attack', 'strike', { dmg: 4, fr: 4, range: 3.1, dir: 'v', h: 'mid', style: 'quick', flip: true, adv: [4, 0, -3], info: 'A burst of light up close. Interrupts slower moves.' }),
    m('mid', 'Sleeve Slash', 'Attack', 'strike', { dmg: 8, fr: 11, range: 4, dir: 'h', h: 'low', style: 'spin', flip: true, adv: [9, -5, -6], info: 'A low spin with sharp sleeves that launches. Beats High Block and sidesteps.' }),
    m('grab', 'Forced Selfie', 'Attack', 'grab', { dmg: 7, fr: 10, range: 2.9, dir: 'h', h: 'grab', style: 'grab', flip: true, adv: [6, 0, -8], info: 'Pulls them in for a photo, then the flash. Beats every block, loses to attacks.' }),
    m('heavy', 'Heel Drop', 'Attack', 'strike', { lock: 2, dmg: 17, fr: 16, range: 4.2, dir: 'v', h: 'over', up: true, style: 'slam', heavy: true, flip: true, adv: [10, -9, -10], info: 'An axe kick that bounces them into the air. Beats Low Block.' }),
    m('late', 'Loading...', 'Attack', 'strike', { lock: 2, dmg: 15, fr: 19, range: 4, dir: 'h', h: 'mid', up: true, style: 'late', heavy: true, late: true, flip: true, adv: [10, -7, -9], info: 'Freezes under a loading icon, then snaps into a spinning kick. Catches dodges.' }),
    ...U.mov, U.hold],
};
