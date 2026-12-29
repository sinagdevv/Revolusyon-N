import type { Match } from '@/state/match';

/**
 * The entry to Suntukan practice for the Opponent step (or anywhere else that picks a match): give the match the player has built so far and
 * load the result with `Suntukan.load(engine, arena, practiceMatch(m))`. The stage then starts in practice: no clock, no K.O., meters full,
 * a dummy (stand / block / bot) on the other side. Inside a fight, `stage.drill(true)` does the same and the pause menu has a Practice button.
 */
export const startPractice = (m: Match): Match => ({ ...m, mode: 'training', game: 'suntukan', drill: undefined, step: 'ready' });
