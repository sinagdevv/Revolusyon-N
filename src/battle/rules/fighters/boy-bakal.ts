import type { Kit } from '../types';
import { m, shared } from './shared';

const U = shared({ guard: 'Pipe Guard', dodge: 'Duck and Roll', step: 'Heavy Step', dash: 'Bulldoze', back: 'Back Off', side: 'Side Step', jump: 'Boot Stomp Jump' }, { step: [.3, 1.3, .9], dash: [1.8, 3.8, 3] });
export const boyBakal: Kit = {
  id: 'boy-bakal', name: 'Boy Bakal', color: '#ff8a3c', stack: 'Heat', passive: 'temper', boost: 0, win: 'Overtime na naman. Bayad ba ’to?', moves: [...U.def,
    m('parry', 'Hard Hat Parry', 'Defense', 'parry', { lock: 2, info: 'Headbutts an attack away, leaves them reeling and unlocks one of your skills.' }),
    m('bonus', 'Rebar Rise', 'Super', 'strike', { bars: 1, dmg: 15, fr: 8, range: 4.4, dir: 'h', h: 'mid', up: true, style: 'spin', adv: [12, -5, -10], flip: true, info: 'A rising pipe swing that extends combos. Reaches the air.' }),
    m('overtime', 'Overtime', 'Super', 'boost', { bars: 2, fr: 8, gain: 2, fx: ['overtime', 3], info: 'Downs the energy drink (+2 Heat). For 3 turns attacks are 4 frames faster and deal 5 more damage, but you cannot block.' }),
    m('demo', 'Demolition Day', 'Super', 'super', { bars: 3, dmg: 42, fr: 15, range: 9, dir: 'h', h: 'mid', up: true, style: 'drop', prop: 'beams', adv: [2, -12, -14], info: 'Cracks the ground and drops steel beams around them. Armored, full arena.' }), U.ic,
    m('pipe', 'Pipe Toss', 'Special', 'proj', { lock: 3, dmg: 15, fr: 10, range: 9, dir: 'v', h: 'mid', aim: 'shot', style: 'thrown', prop: 'pipe', adv: [4, -3, -6], info: 'Hurls the pipe where you aim, then draws a spare. Can be sidestepped.' }),
    m('splash', 'Energy Splash', 'Special', 'cone', { lock: 3, dmg: 8, fr: 10, range: 4.4, dir: 'h', h: 'mid', up: true, style: 'spray', prop: 'drink', flip: true, fx: ['slow', 1], adv: [5, -3, -6], info: 'A short, wide spray. Catches sidesteps, and their next move is 5 frames slower.' }),
    m('smoke', 'Smoke Break', 'Special', 'boost', { lock: 3, fr: 9, gain: 1, fx: ['smoke', 2], info: 'A thick cloud for 2 turns (+1 Heat). They cannot see which of your skills are locked.' }),
    m('ground', 'Groundbreaker', 'Special', 'cone', { lock: 3, dmg: 12, fr: 13, range: 6.2, dir: 'h', h: 'low', style: 'wave', prop: 'quake', stun: true, adv: [6, -6, -9], info: 'A shockwave along the floor that knocks down. Beats High Block, but can be jumped over.' }),
    m('quick', 'Pipe Jab', 'Attack', 'strike', { dmg: 6, fr: 5, range: 3.7, dir: 'v', h: 'mid', style: 'quick', flip: true, adv: [4, -1, -4], info: 'A poke with the end of the pipe. Slower than most, but reaches farther.' }),
    m('mid', 'Steel Swing', 'Attack', 'strike', { dmg: 10, fr: 11, range: 4.3, dir: 'h', h: 'low', style: 'spin', flip: true, adv: [9, -6, -7], info: 'A low pipe swing that launches. Beats High Block and sidesteps.' }),
    m('grab', 'Site Eviction', 'Attack', 'grab', { dmg: 10, fr: 10, range: 2.9, dir: 'h', h: 'grab', style: 'grab', flip: true, adv: [6, 0, -9], info: 'Throws them across the arena. Beats every block, loses to attacks.' }),
    m('heavy', 'Pile Driver', 'Attack', 'strike', { lock: 2, dmg: 22, fr: 16, range: 4.4, dir: 'v', h: 'over', up: true, style: 'slam', heavy: true, flip: true, adv: [10, -10, -12], info: 'Overhead pipe smash. Very slow. Beats Low Block. At 3 Heat nothing can stop it.' }),
    m('late', 'Late Shift', 'Attack', 'strike', { lock: 2, dmg: 18, fr: 18, range: 4.2, dir: 'h', h: 'mid', up: true, style: 'late', heavy: true, late: true, flip: true, adv: [10, -8, -10], info: 'Drags the pipe, then swings late. Catches dodges. At 3 Heat nothing can stop it.' }),
    ...U.mov, U.hold],
};
