import { create } from 'zustand';

export type Mode = 'pvp' | 'bot'; export type Level = 'easy' | 'normal' | 'hard'; export type ArenaId = 'malacanan' | 'datacenter' | 'kanto';
export const ARENAS: { id: ArenaId; name: string }[] = [{ id: 'malacanan', name: 'Malacañan Palace' }, { id: 'datacenter', name: 'The Data Center' }, { id: 'kanto', name: 'Kanto ni Mang Romy' }];
/** The choices in the order they are made. `ready` means everything the battle needs is known. */
export type Step = 'mode' | 'p1' | 'p2' | 'arena' | 'ready';
export interface Match { step: Step; mode: Mode; level: Level; p1: string | null; p2: string | null; arena: ArenaId | null }
export const START: Match = { step: 'mode', mode: 'bot', level: 'normal', p1: null, p2: null, arena: null };

export const next = {
  mode: (m: Match, mode: Mode, level: Level = m.level): Match => ({ ...m, mode, level, step: 'p1' }),
  fighter: (m: Match, id: string): Match => m.step === 'p1' ? { ...m, p1: id, step: 'p2' } : m.step === 'p2' ? { ...m, p2: id, step: 'arena' } : m,
  arena: (m: Match, arena: ArenaId): Match => m.step === 'arena' ? { ...m, arena, step: 'ready' } : m,
  /** one step back, forgetting only what that step chose. Null: leave for the main page */
  back: (m: Match): Match | null => m.step === 'ready' ? { ...m, arena: null, step: 'arena' } : m.step === 'arena' ? { ...m, p2: null, step: 'p2' } : m.step === 'p2' ? { ...m, p1: null, step: 'p1' } : m.step === 'p1' ? { ...m, step: 'mode' } : null,
};
/** both sides picked the same fighter, so the second one wears the other colours */
export const mirrored = (m: Match) => !!m.p1 && m.p1 === m.p2;
export const useMatch = create<Match & { go: (m: Match) => void }>()(set => ({ ...START, go: m => set(m) }));
