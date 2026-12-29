import { create } from 'zustand';
import { TUTORIAL, type Drill } from '@/training/scenario';

export type Mode = 'pvp' | 'bot' | 'training'; /** what is played in the arena: Hintayan takes turns, Suntukan is real time */
export type Game = 'hintayan' | 'suntukan'; export type Level = 'easy' | 'normal' | 'hard'; export type ArenaId = 'malacanan' | 'datacenter' | 'kanto' | 'manila-bay' | 'monumento' | 'cubao-expo';
/** the places to fight, in selection order. Text is what the stage-select screen shows; the 3D side lives in src/engine/scenes/stages */
export interface ArenaInfo { id: ArenaId; name: string; location: string; time: string; weather?: string }
export const ARENAS: ArenaInfo[] = [
  { id: 'malacanan', name: 'Malacañan Palace', location: 'Malacañan Palace, Manila', time: 'Night', weather: 'Still and warm' },
  { id: 'datacenter', name: 'The Data Center', location: 'Server hall, Quezon City', time: 'Always on', weather: 'Cold aisle, humming' },
  { id: 'kanto', name: 'Kanto ni Mang Romy', location: 'Kanto ni Mang Romy, Sampaloc', time: 'Evening', weather: 'Warm, smoke on the air' },
  { id: 'manila-bay', name: 'AFTERGLOW', location: 'Manila Bay, Manila', time: '5:47 PM', weather: 'Clear after light rainfall' },
  { id: 'monumento', name: 'MONUMENTO OVERDRIVE', location: 'Monumento, Caloocan City', time: '8:26 PM', weather: 'After heavy rain' },
  { id: 'cubao-expo', name: 'AFTER HOURS', location: 'Cubao Expo, Quezon City', time: '11:43 PM', weather: 'Cool, humid evening' },
];
/** The choices in the order they are made. `ready` means everything the battle needs is known. */
export type Step = 'mode' | 'game' | 'p1' | 'p2' | 'arena' | 'ready';
export interface Match { step: Step; mode: Mode; game: Game; level: Level; p1: string | null; p2: string | null; arena: ArenaId | null; /** Training only: the guided lessons or Free Practice */ drill?: Drill }
export const START: Match = { step: 'mode', mode: 'bot', game: 'hintayan', level: 'normal', p1: null, p2: null, arena: null };

export const next = {
  mode: (m: Match, mode: Mode, level: Level = m.level): Match => ({ ...m, mode, level, drill: undefined, step: 'game' }),
  /** the café: which of the two games */
  game: (m: Match, game: Game): Match => m.step === 'game' ? { ...m, game, step: 'p1' } : m,
  /** TRAINING: the tutorial goes straight to its fixed fight; Free Practice picks fighters and a stage like any match */
  drill: (m: Match, drill: Drill): Match => drill === 'tutorial' ? { ...m, mode: 'training', game: 'hintayan', drill, step: 'ready', p1: TUTORIAL.p1, p2: TUTORIAL.p2, arena: TUTORIAL.arena } : { ...m, mode: 'training', game: 'hintayan', drill, step: 'p1', p1: null, p2: null, arena: null },
  fighter: (m: Match, id: string): Match => m.step === 'p1' ? { ...m, p1: id, step: 'p2' } : m.step === 'p2' ? { ...m, p2: id, step: 'arena' } : m,
  arena: (m: Match, arena: ArenaId): Match => m.step === 'arena' ? { ...m, arena, step: 'ready' } : m,
  /** one step back, forgetting only what that step chose. Null: leave for the main page */
  back: (m: Match): Match | null => m.step === 'ready' ? { ...m, arena: null, step: 'arena' } : m.step === 'arena' ? { ...m, p2: null, step: 'p2' } : m.step === 'p2' ? { ...m, p1: null, step: 'p1' } : m.step === 'p1' ? { ...m, step: m.mode === 'training' ? 'mode' : 'game' } : m.step === 'game' ? { ...m, step: 'mode' } : null,
};
/** both sides picked the same fighter, so the second one wears the other colours */
export const mirrored = (m: Match) => !!m.p1 && m.p1 === m.p2;
export const useMatch = create<Match & { go: (m: Match) => void }>()(set => ({ ...START, go: m => set(m) }));
