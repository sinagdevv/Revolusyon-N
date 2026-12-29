import { bot } from '@/battle/rules/bot';
import { by, why } from '@/battle/rules/rules';
import type { Choice, State } from '@/battle/rules/types';
import type { Script } from '@/battle/battle';

/** how the opponent behaves in Free Practice */
export type PresetId = 'dummy' | 'high' | 'low' | 'attack' | 'mixup' | 'mimic' | 'easy' | 'normal' | 'hard';
export const PRESETS: { id: PresetId; label: string; help: string }[] = [
  { id: 'dummy', label: 'Dummy', help: 'Waits.' },
  { id: 'high', label: 'Guard high', help: 'Always blocks high.' },
  { id: 'low', label: 'Guard low', help: 'Always blocks low.' },
  { id: 'attack', label: 'Attack', help: 'Always a mid attack.' },
  { id: 'mixup', label: 'Mix-up', help: 'Cycles quick, grab and heavy.' },
  { id: 'mimic', label: 'Mimic', help: 'Repeats the category of your last move.' },
  { id: 'easy', label: 'Bot easy', help: 'The real bot, easy.' },
  { id: 'normal', label: 'Bot normal', help: 'The real bot, normal.' },
  { id: 'hard', label: 'Bot hard', help: 'The real bot, hard.' },
];
/** the first of these the opponent may use right now; waiting is always allowed */
export const firstLegal = (S: State, ids: string[]): Choice => ({ id: ids.find(id => by(S.f[1].who)[id] && !why(S, 1, id)) ?? 'wait' });
const OF: Record<string, string[]> = { Attack: ['mid', 'quick'], Special: ['spray', 'chair', 'drink', 'buddy', 'quick'], Super: ['bonus', 'karaoke', 'mid'], Defense: ['guard', 'guardlo'], Movement: ['step', 'dash'] };

/** `lastMine` is the id of the skill the player locked in last turn; only Mimic reads it. Every pick is checked against the rules, so a preset can never choose something illegal. */
export function makeScript(id: PresetId, lastMine: () => string | null = () => null): Script {
  let n = 0;
  return { foe(S) {
    switch (id) {
      case 'dummy': return { id: 'wait' };
      case 'high': return { id: 'guard' };
      case 'low': return { id: 'guardlo' };
      case 'attack': return firstLegal(S, ['mid', 'quick']);
      case 'mixup': { const c = ['quick', 'grab', 'heavy'], o = c[n++ % 3], rest = c.filter(x => x !== o); return firstLegal(S, [o, ...rest, 'mid']); }
      case 'mimic': { const m = lastMine() ? by(S.f[0].who)[lastMine()!] : null; return m ? firstLegal(S, OF[m.cat === 'Control' ? 'Movement' : m.cat] ?? ['wait']) : { id: 'wait' }; }
      default: return bot(S, 1, id, Math.random, null);
    }
  } };
}
