import type { State } from '@/battle/rules/types';

/** What a lesson step waits for in the menu. `cat` and `skill` are about what the player has opened or picked, `denied` is a press on a skill that is locked, `lock` is the Lock In button, `next` is the panel's Continue button. */
export type Until = { cat: string } | { skill: string } | { denied: string } | { lock: true } | { next: true };
export interface Step { text: string; until: Until }
/** What the lesson learns about a turn once the real engine has resolved it. `events` are the confirmed results (hit, block, parry, dodge, ...); a is who did it, b who it was done to. */
export interface TurnInfo { mine: string; foe: string; events: { k: string; a: number; b: number }[]; S: State }
/** one turn of a lesson */
export interface Round {
  /** what to highlight, one at a time. Empty: nothing is highlighted and `text` is the instruction */
  steps: Step[]; text?: string;
  /** the only skills that may be picked (null: any) */ only: string[] | null;
  /** the opponent's move this turn, chosen privately when the player locks in (null: the bot decides) */ foe: string | null;
  /** put back before this turn (the first turn of a lesson uses the lesson's own) */ setup?: Setup;
  /** did the turn show what it was meant to show? Without one, any turn passes */ check?: (t: TurnInfo) => boolean; retry?: string;
}
/** what to put back before the lesson starts */
export interface Setup { hp?: boolean; meter?: boolean; locks?: boolean; positions?: boolean }
export interface Lesson { id: string; title: string; goal: string; setup: Setup; rounds: Round[]; success: string }
/** the highlight a lesson asks the wheel for; the same shape Battle.coach takes */
export interface Hint { cat?: string; skill?: string; lock?: boolean; text?: string }
