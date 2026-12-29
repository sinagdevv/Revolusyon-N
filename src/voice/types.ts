/** Every voiced moment. Lines are written per slot; skills and supers add a key (the move id). */
export type PoolSlot = 'hover' | 'pick' | 'intro' | 'atk' | 'heavy' | 'guard' | 'parry' | 'dodge' | 'hit' | 'hurt' | 'passive' | 'low' | 'win' | 'lose' | 'rematch' | 'idle';
export type Slot = PoolSlot | 'skill' | 'super' | 'film' | 'matchup' | 'announcer';
export type Script = Record<PoolSlot, string[]> & { skill: Record<string, string[]>; super: Record<string, string[]> };
/** SCRIPTED: written only. TEMPORARY: placeholder audio. RECORDED: a take exists. REVIEWED: a Filipino speaker has listened. APPROVED: signed off for release. */
export type Status = 'SCRIPTED' | 'TEMPORARY' | 'RECORDED' | 'REVIEWED' | 'APPROVED';

export interface Clip {
  id: string; who: string; slot: Slot; /** skill id, opponent id (matchup) or announcer cue */ key?: string;
  /** Filipino line, and an optional English gloss for subtitles */ text: string; en?: string;
  /** a short vocal effort or one-word remark ("Hah!", "Eto!") with nothing to translate: not subtitled unless the player asks for every sound */ effort: boolean;
  emotion: string; dir: string; /** expected seconds until a recording says otherwise */ dur: number;
  priority: number; cooldownMs: number; gainDb: number; file: string; license: string; status: Status;
}
/** what a delivered recording says about itself (public/audio/voices/voices.manifest.json) */
export interface Take { file: string; dur: number; gainDb?: number; status?: Status; license?: string; by?: string }
export interface VoiceManifest { clips: Record<string, Take> }
