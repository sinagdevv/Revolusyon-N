import { by, kit } from '@/battle/rules/rules';
import type { Height, Move } from '@/battle/rules/types';

/** What the buttons mean once the direction is known. L light, H heavy, S special, U super; 6 towards the opponent, 4 away, 2 down, j in the air. */
export type Cmd = 'L' | '2L' | 'H' | '6H' | 'LH' | 'HS' | 'LS' | 'S' | '6S' | '2S' | '4S' | 'U' | '6U' | '2U' | '4U' | 'jL' | 'jH';
export type Act = 'strike' | 'grab' | 'parry' | 'proj' | 'cone' | 'wave' | 'trap' | 'boost' | 'warp' | 'gen' | 'super' | 'burst' | 'taunt';
/** One attack in real time. Times are in frames, 60 a second; distances are in metres between the two bodies. */
export interface Mv {
  id: string; /** the skill of the turn mode it is */ src: Move; name: string; act: Act;
  /** frames before it hits, while it hits, and after */ up: number; on: number; off: number;
  reach: number; /** how high above the attacker's feet it still finds somebody */ top: number; dmg: number; h: Height; /** straight: a sidestep avoids it */ straight: boolean;
  /** cancel level: a hit can be followed at once by anything with a higher one */ lvl: number; stun: number; guard: number; push: number; lunge: number;
  /** throws them up: sideways and upward speed */ launch?: [number, number]; /** drives someone in the air into the ground */ slam?: boolean; cost: number; /** frames before it can be used again */ cd: number; armor?: boolean;
}
export const HP = 180, BOUND = 6.2, WIDE = 6.4, TURN = 150;
const SPECIALS: Record<string, [neutral: string, forward: string, down: string, back: string]> = {
  'suga-roll': ['reel', 'coins', 'trap', 'boost'], marites: ['rumor', 'gust', 'trap', 'boost'], 'boy-bakal': ['pipe', 'splash', 'ground', 'smoke'], 'lola-volta': ['beam', 'market', 'trap', 'charge'],
  promptita: ['cat', 'copy', 'wall', 'undo'], 'tomas-tagay': ['chair', 'spray', 'buddy', 'drink'], hoardencia: ['cake', 'cart', 'choco', 'taste'], 'mayor-bulsa': ['tape', 'ribbon', 'bribe', 'bodyguard'],
};
/** measured with bots fighting each other: what evens the fighters out */
const POWER: Record<string, number> = { promptita: 1.18, marites: 1.1, 'boy-bakal': .92, 'lola-volta': .92 };
/** the follow-ups of a light attack, pressed again and again */
export const STRING = ['quick', 'quick2', 'quick3', 'quick4'];
export const isQuick = (id: string | null) => !!id && id.startsWith('quick');

const base = (id: string, src: Move, act: Act, o: Partial<Mv>): Mv => ({ id, src, name: src.name, act, up: 12, on: 3, off: 18, reach: 1.6, top: 1.5, dmg: src.dmg, h: src.h ?? 'mid', straight: src.dir === 'v', lvl: 1, stun: 20, guard: 13, push: .06, lunge: 0, cost: src.bars * 100, cd: 0, ...o });
function build(who: string) {
  const T = by(who), out: Record<string, Mv> = {}, map = {} as Record<Cmd, string>, put = (cmd: Cmd | null, m: Mv) => { out[m.id] = m; if (cmd) map[cmd] = m.id; };
  // someone who reaches farther or starts slower in the turn mode does so here
  const far = (id: string, usual: number) => (T[id].range - usual) * .32, late = (id: string, usual: number) => Math.round((T[id].fr - usual) * 1.2), q = T.quick;
  put('L', base('quick', q, 'strike', { up: 8 + late('quick', 4), on: 3, off: 13, reach: 1.42 + far('quick', 3.1), top: 1.9, lvl: 1, stun: 21, guard: 15, push: .05, lunge: .05 }));
  put(null, base('quick2', q, 'strike', { up: 8, off: 14, reach: 1.5 + far('quick', 3.1), top: 1.9, dmg: q.dmg * .9, lvl: 1.1, stun: 22, guard: 15, push: .05, lunge: .06 }));
  put(null, base('quick3', q, 'strike', { up: 9, off: 16, reach: 1.55 + far('quick', 3.1), top: 1.9, dmg: q.dmg, lvl: 1.2, stun: 24, guard: 16, push: .05, lunge: .07 }));
  put(null, base('quick4', q, 'strike', { up: 13, off: 22, reach: 1.7 + far('quick', 3.1), top: 2, dmg: q.dmg * 1.7, lvl: 1.3, stun: 26, guard: 16, push: .12, lunge: .08, launch: [.115, .1] }));
  put('2L', base('mid', T.mid, 'strike', { up: 15 + late('mid', 10), on: 4, off: 20, reach: 1.72 + far('mid', 4), top: 1.3, lvl: 2, guard: 12, lunge: .04, launch: [.018, .2] }));
  put('H', base('heavy', T.heavy, 'strike', { up: 21 + late('heavy', 14), on: 4, off: 20, reach: 1.75 + far('heavy', 4.3), top: 2.4, lvl: 3, guard: 18, push: .09, lunge: .045, launch: [.024, .17], slam: true }));
  put('6H', base('late', T.late, 'strike', { up: 27 + late('late', 18), on: 4, off: 26, reach: 1.9 + far('late', 4), top: 2.1, lvl: 3, guard: 20, push: .13, lunge: .07, launch: [.17, .12] }));
  put('LH', base('grab', T.grab, 'grab', { up: 13 + late('grab', 9), on: 3, off: 28, reach: 1.25 + far('grab', 2.9), lvl: 9, lunge: .04 }));
  put('HS', base('parry', T.parry, 'parry', { up: 3, on: 20, off: 20, lvl: 9 }));
  put('LS', base('hustle', T.hustle, 'taunt', { up: 52, on: 1, off: 8, lvl: 9 }));
  put('jL', base('airlight', q, 'strike', { name: q.name + ', in the air', up: 6, on: 10, off: 10, reach: 1.4, top: 1.9, dmg: q.dmg * 1.2, h: 'over', lvl: 1, stun: 22, guard: 14, push: .04 }));
  put('jH', base('airheavy', T.heavy, 'strike', { name: T.heavy.name + ', in the air', up: 11, on: 9, off: 14, reach: 1.6, top: 2, dmg: T.heavy.dmg * .7, h: 'over', lvl: 3, stun: 27, guard: 17, push: .06, slam: true }));
  // the four specials keep their kind, reach and damage; a lock of 3 turns becomes 4 seconds
  SPECIALS[who].forEach((id, i) => {
    const s = T[id], cmd = (['S', '6S', '2S', '4S'] as Cmd[])[i], st = s.style, o: Partial<Mv> = { lvl: 4, cd: s.lock * 80, up: 14 + late(id, 11), on: 2, off: 20, stun: 26, guard: 17, push: .07 };
    const act: Act = s.typed ? 'gen' : s.warp ? 'warp' : s.kind === 'trap' ? 'trap' : s.kind === 'boost' ? 'boost' : s.kind === 'grab' ? 'grab' : st === 'wave' ? 'wave' : s.kind === 'proj' ? 'proj' : 'cone';
    if (act === 'cone') Object.assign(o, { reach: 2.6 + far(id, 4.6), top: 2.4, on: 6, launch: [.075, .13] }); if (act === 'wave') Object.assign(o, { off: 24, launch: [.05, .15] }); if (act === 'proj') Object.assign(o, { off: 19 });
    if (act === 'grab') Object.assign(o, { up: 17, off: 28, reach: 1.4 }); if (act === 'gen') Object.assign(o, { up: 14, off: 6 }); if (act === 'warp') Object.assign(o, { up: 5, off: 12 }); if (act === 'trap') Object.assign(o, { up: 14, off: 14 }); if (act === 'boost') Object.assign(o, { up: s.id === 'bodyguard' || s.id === 'smoke' ? 20 : 34, off: 10 });
    put(cmd, base(id, s, act, o));
  });
  const S = kit(who).moves.filter(m => m.cat === 'Super' && m.bars > 1);
  put('U', base('bonus', T.bonus, 'strike', { up: 9 + late('bonus', 7), on: 6, off: 17, reach: 1.95, top: 2.8, lvl: 5, guard: 18, lunge: .08, launch: [.018, .215] }));
  for (const s of S) { const rush = s.style === 'rush', boost = s.kind === 'boost'; put(s.bars === 2 ? '6U' : '2U', base(s.id, s, boost ? 'boost' : 'super', { up: boost ? 8 : rush ? 8 : 15, on: rush ? 9 : 5, off: boost ? 10 : 38, reach: rush ? 2.1 : 9, top: 3.2, lvl: 6, guard: 26, push: .1, lunge: rush ? .17 : 0, armor: true })); }
  put('4U', base('burst', T.burst, 'burst', { up: 4, on: 4, off: 22, reach: 2.4, top: 3, dmg: 0, lvl: 9, launch: [.15, .12] }));
  for (const m of Object.values(out)) m.dmg = Math.round(m.dmg * (POWER[who] ?? 1) * 10) / 10;
  return { moves: out, map };
}
const made = new Map<string, ReturnType<typeof build>>();
const get = (who: string) => { let b = made.get(who); if (!b) made.set(who, b = build(who)); return b; };
export const mv = (who: string, id: string) => get(who).moves[id];
export const cmdOf = (who: string, c: Cmd) => get(who).moves[get(who).map[c]];
export const moveList = (who: string) => (['L', '2L', 'H', '6H', 'LH', 'jL', 'jH', 'S', '6S', '2S', '4S', 'U', '6U', '2U', 'HS', 'LS', '4U'] as Cmd[]).map(c => ({ cmd: c, mv: cmdOf(who, c) }));
/** each fighter's passive, as it works in real time */
export const PASSIVE: Record<string, [name: string, text: string]> = {
  'suga-roll': ['Scatter', 'Every move that lands adds a symbol. At 3, the next Special has no wait.'],
  marites: ['Rumor', 'Every Special they use adds one. At 3, your next hit counts as a counter hit.'],
  'boy-bakal': ['Heat', 'Blocking and being hit add one. At 3, nothing can stop your next Heavy.'],
  'lola-volta': ['Charge', 'Every dash, hop, jump and sidestep adds one. At 3, your next hit deals 5 more and stuns longer.'],
  promptita: ['Token', 'Every 3 seconds without being hit adds one. At 3, your next Generated skill appears at once and deals 5 more.'],
  'tomas-tagay': ['Tipsy', 'Drinks add one. Each level deals 2 more and takes 2 more per hit. At 3, hits cannot stop your grab.'],
  hoardencia: ['Stock', 'Grabs and taunts add one. Use a Special that is still waiting to spend one. At 3, Heavies deal 4 more.'],
  'mayor-bulsa': ['Fund', 'Every move that lands or is blocked adds one. Spend 3 to use a Special that is still waiting.'],
};
/** seconds from the start of a move to the frame it connects (the sim fires on t = up + 1); the puppet retimes the clip so its contact lands here */
export const leadOf = (q: Pick<Mv, 'up'>) => Math.max(.05, (q.up + 1) / 60);
