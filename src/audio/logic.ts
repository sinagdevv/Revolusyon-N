/** The decisions the audio system makes, without any Web Audio in them, so they can be tested. */

export type Bus = 'combat' | 'ui' | 'ambience' | 'voice' | 'music';
export interface SoundDef { files: string[]; bus: Exclude<Bus, 'music'>; priority: number; voices: number; cooldownMs: number; gainDb: number; pitchCents: [number, number]; duration: number }
export interface SfxManifest { version: 1; sounds: Record<string, SoundDef & Record<string, unknown>> }
export interface StemDef { file: string; role: string }
export interface TrackDef { bpm: number; beatsPerBar: number; bars: number; key: string; loopSeconds: number; stems: Record<string, StemDef> }
export interface StingerDef { file: string; duration: number; usage?: string }
/** music written for the film of a super; starts with its first frame and rings on a little after its last. `film`: seconds of film it was written for */
export interface ScoreDef extends StingerDef { film: number }
export interface MusicManifest { version: 1; tracks: Record<string, TrackDef>; stingers: Record<string, StingerDef>; scores?: Record<string, ScoreDef> }

/** a random file other than the one played last, so a repeated sound never repeats itself back to back */
export function pickVariant(files: string[], last: number, rnd: () => number): number {
  if (files.length <= 1) return 0;
  const i = Math.floor(rnd() * (files.length - 1)); return i >= last && last >= 0 ? i + 1 : i;
}
export const dbToGain = (db: number) => Math.pow(10, db / 20);
export const centsToRate = (c: number) => Math.pow(2, c / 1200);

export interface Voice { id: string; priority: number; started: number; stop: () => void }
export interface Limits { global: number }
/**
 * Decides whether a new sound may start. One id may only have `voices` instances, and the whole mix `limits.global`.
 * When full, the quietest-priority (then oldest) voice is stolen, but never one that matters more than the newcomer.
 */
export function admit(active: Voice[], id: string, def: Pick<SoundDef, 'priority' | 'voices'>, limits: Limits): { ok: boolean; steal: Voice[] } {
  const steal: Voice[] = [], pool = active.slice(), take = (v: Voice) => { steal.push(v); pool.splice(pool.indexOf(v), 1); };
  const weakest = (list: Voice[]) => list.reduce<Voice | null>((w, v) => !w || v.priority < w.priority || v.priority === w.priority && v.started < w.started ? v : w, null);
  const same = pool.filter(v => v.id === id); if (same.length >= def.voices) { const v = weakest(same)!; if (v.priority > def.priority) return { ok: false, steal: [] }; take(v); }
  if (pool.length >= limits.global) { const v = weakest(pool)!; if (v.priority > def.priority) return { ok: false, steal: [] }; take(v); }
  return { ok: true, steal };
}
/** when a rate-limited id may sound again */
export const cooled = (last: number | undefined, now: number, cooldownMs: number) => last === undefined || now - last >= cooldownMs;

/** the next point on a grid of 1/`per` beats, at or after `now`, for a loop that started at `start` */
export function nextGrid(now: number, start: number, bpm: number, per: number): number {
  const step = 60 / bpm / per, k = Math.ceil((now - start) / step - 1e-6); return start + Math.max(0, k) * step;
}

/** What the music is doing. Each state is a gain per stem role or stem name; missing stems are silent. */
export type MusicState = 'menu' | 'mode' | 'select' | 'plan' | 'locked' | 'act' | 'critical' | 'over';
export type Mix = Record<string, number>;
export const MIXES: Record<string, Partial<Record<MusicState, Mix>>> = {
  menu: { menu: { atmos: 1, bass: .8, drums: .45, hook: .7 }, mode: { atmos: .9, bass: .9, drums: .7, hook: .8, perc: .8, build: .55 }, over: { atmos: .6, bass: .4 } },
  select: { select: { drums: .9, bass: 1, keys: .8, perc: .7, hook: .55, street: .7 }, over: { street: .6, bass: .4 } },
  battle: {
    plan: { groove: 1, pad: .9, bass: .55 },
    locked: { groove: 1, pad: .5, bass: .7, perc: .35 },
    act: { groove: 1, bass: 1, drums: 1, guitar: .8, perc: .7, lead: .45, pad: .25 },
    critical: { groove: 1, bass: 1, drums: .8, drums2: .9, guitar: .7, perc: .8, lead: .35, arp: .8 },
    over: { pad: .5, groove: .4 },
  },
};
/** The planning mix is deliberately sparse, which also makes it quieter (about 10 LU under the clash). This brings it back to a comfortable level without adding any layers. */
export const MAKEUP: Partial<Record<MusicState, number>> = { plan: 1.9, locked: 1.55, over: 1.25 };
/** in the planning phase a critical-health fighter still gets some tension, without the aggressive layers */
export const CRITICAL_PLAN: Mix = { groove: 1, pad: .8, bass: .65, arp: .45 };
export function mixFor(track: string, state: MusicState, critical: boolean): Mix {
  const m = MIXES[track]; if (!m) return {};
  if (track === 'battle' && critical) return state === 'plan' || state === 'locked' ? CRITICAL_PLAN : state === 'act' ? m.critical! : m[state] ?? {};
  return m[state] ?? m.plan ?? {};
}
/** health at or under this share counts as critical */
export const CRITICAL_HP = 25;
