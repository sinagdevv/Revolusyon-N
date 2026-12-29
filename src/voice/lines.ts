import { TOMAS, PROMPTITA, HOARDENCIA, MAYOR } from './script/a';
import { MARITES, SUGA, BOY, LOLA } from './script/b';
import { FILM } from './script/film';
import type { Clip, PoolSlot, Script, Slot } from './types';

export const SCRIPTS: Record<string, Script> = { 'tomas-tagay': TOMAS, promptita: PROMPTITA, hoardencia: HOARDENCIA, 'mayor-bulsa': MAYOR, marites: MARITES, 'suga-roll': SUGA, 'boy-bakal': BOY, 'lola-volta': LOLA };

/** how each kind of line behaves. priority: higher wins a clash (ending 8, super 7, intro/pick 6, signature 5, damage 4, defence 3, effort 2, idle 1). chance: how often an eligible moment speaks. */
export const SLOT: Record<Slot, { priority: number; chance: number; cooldownMs: number; emotion: string; dir: string }> = {
  hover: { priority: 1, chance: 1, cooldownMs: 2500, emotion: 'curious', dir: 'Short, relaxed acknowledgement; like being noticed across a store.' },
  pick: { priority: 6, chance: 1, cooldownMs: 0, emotion: 'confident', dir: 'Signature line: this is how the player first meets the character. Full personality.' },
  intro: { priority: 6, chance: 1, cooldownMs: 0, emotion: 'sizing-up', dir: 'Face to face with the opponent, before the fight. Natural, not shouted.' },
  atk: { priority: 2, chance: .5, cooldownMs: 1400, emotion: 'effort', dir: 'Physical exertion with a little personality. Short, breathy, imperfect.' },
  heavy: { priority: 2, chance: .75, cooldownMs: 1800, emotion: 'big effort', dir: 'Committed full-body effort. Louder, longer exhale.' },
  skill: { priority: 5, chance: .7, cooldownMs: 2500, emotion: 'signature', dir: 'The character\'s own move: say it the way they would in life, with the attitude of the skill.' },
  super: { priority: 7, chance: 1, cooldownMs: 0, emotion: 'triumphant', dir: 'Peak of the character. Big, but still a person: no anime shouting.' },
  film: { priority: 7, chance: 1, cooldownMs: 0, emotion: 'on stage', dir: 'Said to the picture, in the film of the super. Close to the microphone, acted, unhurried: the shot is timed to it.' },
  guard: { priority: 3, chance: .6, cooldownMs: 1500, emotion: 'defensive', dir: 'Quick reaction while bracing. Clipped.' },
  parry: { priority: 3, chance: .9, cooldownMs: 1500, emotion: 'smug', dir: 'Confident, almost smug: they saw it coming.' },
  dodge: { priority: 3, chance: .7, cooldownMs: 1500, emotion: 'cheeky', dir: 'Light and quick; a half-laugh is fine.' },
  hit: { priority: 2, chance: .45, cooldownMs: 1200, emotion: 'pain', dir: 'A short, honest reaction to a blow. No dialogue.' },
  hurt: { priority: 4, chance: .8, cooldownMs: 2500, emotion: 'hurt', dir: 'Heavy damage. Complaint or shock; stays in character, not melodramatic.' },
  passive: { priority: 3, chance: 1, cooldownMs: 3000, emotion: 'pleased', dir: 'A quiet "it is working" remark.' },
  low: { priority: 4, chance: .9, cooldownMs: 20000, emotion: 'strained', dir: 'Out of breath. Add real breathing; confidence slipping but not gone.' },
  win: { priority: 8, chance: 1, cooldownMs: 0, emotion: 'victorious', dir: 'Winner presentation line. Warm, characterful, with room to breathe at the tail.' },
  lose: { priority: 8, chance: 1, cooldownMs: 0, emotion: 'defeated', dir: 'Comic or tired defeat. Not bitter.' },
  rematch: { priority: 5, chance: 1, cooldownMs: 0, emotion: 'eager', dir: 'Wanting another go.' },
  idle: { priority: 1, chance: 1, cooldownMs: 20000, emotion: 'idle', dir: 'Muttering to themselves while waiting. Quiet.' },
  matchup: { priority: 6, chance: 1, cooldownMs: 0, emotion: 'banter', dir: 'Two neighbours bumping into each other. Short, natural, no overlap.' },
  announcer: { priority: 6, chance: 1, cooldownMs: 0, emotion: 'hype', dir: 'Arena announcer: confident, cinematic, never over-shouted.' },
};
/** how often a signature skill speaks, by how big the move is */
export const SKILL_CHANCE = { special: .75, heavy: .55, attack: .3, other: .45 };

const split = (s: string) => { const i = s.indexOf(' | '); return i < 0 ? { text: s, en: undefined } : { text: s.slice(0, i), en: s.slice(i + 3) }; };
const dur = (t: string, effort: boolean) => +(effort ? .4 + t.length * .03 : .45 + t.length * .062).toFixed(2);
const LICENSE = 'none yet: nothing recorded';

function make(who: string, slot: Slot, key: string | undefined, raw: string, n: number): Clip {
  const { text, en } = split(raw), effort = en === undefined, base = SLOT[slot];
  const id = [who, slot, key, n].filter(x => x !== undefined).join('.'), name = [slot, key, n].filter(x => x !== undefined).join('.');
  return { id, who, slot, key, text, en, effort, emotion: base.emotion, dir: base.dir, dur: dur(text, effort), priority: base.priority, cooldownMs: base.cooldownMs, gainDb: 0, file: `voices/${who}/${name}.ogg`, license: LICENSE, status: 'SCRIPTED' };
}

/** announcer cues (an original, separate voice identity) */
export const ANNOUNCER: Record<string, string[]> = {
  title: ['REVOLUSYON! | REVOLUTION!'], select: ['Piliin ang iyong manlalaban! | Choose your fighter!'], ready: ['Handa na ba kayo? | Are you ready?'], start: ['LABAN! | FIGHT!'],
  hit: ['TUMAMA! | IT LANDED!', 'SAPUL! | DIRECT HIT!'], ko: ['K.O.!'], doubleKo: ['DOUBLE K.O.!'], win: ['PANALO! | WINNER!'], end: ['TAPOS ANG LABAN! | THE FIGHT IS OVER!'], rematch: ['ISA PA? | ONE MORE?'],
};

/** the same matchup in either seat order; lines speak in the order given */
export const MATCHUPS: { pair: [string, string]; lines: [string, string][] }[] = [
  { pair: ['tomas-tagay', 'marites'], lines: [['marites', 'Balita ko, pinauwi ka na ng asawa mo. | I heard your wife sent you home.'], ['tomas-tagay', 'Ba\'t pati ikaw alam mo? | Why do even you know that?']] },
  { pair: ['promptita', 'marites'], lines: [['promptita', 'Legit \'to, may video! | This is legit, there\'s a video!'], ['marites', 'Ay, fake news \'yan, mare. | Oh, that\'s fake news, mare.']] },
  { pair: ['mayor-bulsa', 'boy-bakal'], lines: [['boy-bakal', 'Boss, kailan \'yung sahod? | Boss, when is payday?'], ['mayor-bulsa', 'Pinoproseso pa natin. | We\'re still processing it.']] },
  { pair: ['lola-volta', 'hoardencia'], lines: [['lola-volta', 'Mag-iwan ka naman, hija. | Leave some for others, hija.'], ['hoardencia', 'Nauna ako, \'La. | I was first, \'La.']] },
  { pair: ['tomas-tagay', 'mayor-bulsa'], lines: [['tomas-tagay', 'Mayor, nasaan \'yung covered court? | Mayor, where\'s the covered court?'], ['mayor-bulsa', 'Nasa plano na, pare. | It\'s in the plan, pare.']] },
  { pair: ['suga-roll', 'mayor-bulsa'], lines: [['suga-roll', 'Mayor, pautang naman. | Mayor, lend me some.'], ['mayor-bulsa', 'Bakit, may resibo ka ba? | Why, do you have a receipt?']] },
  { pair: ['promptita', 'mayor-bulsa'], lines: [['promptita', 'Mayor, napanood ko \'yung speech mo! | Mayor, I watched your speech!'], ['mayor-bulsa', 'Salamat po, pero hindi \'yun ako. | Thank you, but that wasn\'t me.']] },
  { pair: ['boy-bakal', 'hoardencia'], lines: [['hoardencia', 'Kuya, pakiabot \'yung nasa itaas. | Kuya, please reach the one on top.'], ['boy-bakal', 'Sige po, ma\'am. Teka lang. | Sure, ma\'am. One moment.']] },
  { pair: ['lola-volta', 'mayor-bulsa'], lines: [['lola-volta', 'Hijo, saan na \'yung ayuda ko? | Hijo, where\'s my aid?'], ['mayor-bulsa', 'Nasa proseso po, Lola. | It\'s being processed, Lola.']] },
  { pair: ['suga-roll', 'promptita'], lines: [['suga-roll', 'Tita, may sure win ba \'yan? | Tita, is that a sure win?'], ['promptita', 'May napanood akong ganyan, anak! | I watched a video about that, dear!']] },
];

const POOL_SLOTS: PoolSlot[] = ['hover', 'pick', 'intro', 'atk', 'heavy', 'guard', 'parry', 'dodge', 'hit', 'hurt', 'passive', 'low', 'win', 'lose', 'rematch', 'idle'];
function build(): Clip[] {
  const out: Clip[] = [];
  for (const [who, s] of Object.entries(SCRIPTS)) {
    for (const slot of POOL_SLOTS) s[slot].forEach((r, i) => out.push(make(who, slot, undefined, r, i + 1)));
    for (const [k, v] of Object.entries(s.skill)) v.forEach((r, i) => out.push(make(who, 'skill', k, r, i + 1)));
    for (const [k, v] of Object.entries(s.super)) v.forEach((r, i) => out.push(make(who, 'super', k, r, i + 1)));
  }
  MATCHUPS.forEach(m => m.lines.forEach(([who, r], i) => { const other = m.pair.find(p => p !== who)!; out.push(make(who, 'matchup', other, r, i + 1)); }));
  for (const [k, v] of Object.entries(ANNOUNCER)) v.forEach((r, i) => out.push(make('announcer', 'announcer', k, r, i + 1)));
  return out;
}
/** the lines of each super's film, in order, with the second each one starts */
export const FILM_LINES = new Map(Object.entries(FILM).map(([k, l]) => { const [who, move] = k.split('/'); return [k, l.map(([at, raw], i) => ({ at, clip: make(who, 'film', move, raw, i + 1) }))] as const; }));
export const CLIPS: Clip[] = [...build(), ...[...FILM_LINES.values()].flatMap(l => l.map(x => x.clip))];
export const BY_ID = new Map(CLIPS.map(c => [c.id, c]));
export const poolKey = (who: string, slot: Slot, key?: string) => `${who}|${slot}|${key ?? ''}`;
export const POOLS = new Map<string, Clip[]>();
for (const c of CLIPS) { const k = poolKey(c.who, c.slot, c.key); const l = POOLS.get(k); if (l) l.push(c); else POOLS.set(k, [c]); }
