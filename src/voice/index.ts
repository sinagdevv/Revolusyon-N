import { create } from 'zustand';
import { audio } from '@/audio';
import { kit } from '@/battle/rules/rules';
import type { FeedbackEvent } from '@/battle/feedback/events';
import { useSettings } from '@/state/settings';
import { Director, type Ask } from './director';
import { gruntsFor, RANK, type GruntKind } from './grunts';
import { CLIPS, MATCHUPS, POOLS, SKILL_CHANCE, SLOT, poolKey } from './lines';
import type { Clip, Slot, Take, VoiceManifest } from './types';

/** one line on screen. Subtitles start when a voice starts and end when it ends: never before. */
export interface Sub { id: string; who: string; name: string; text: string; en?: string; effort: boolean }
export const useSubs = create<{ lines: Sub[]; push: (s: Sub) => void; drop: (id: string) => void; clear: () => void }>(set => ({
  lines: [], push: s => set(x => ({ lines: [...x.lines.filter(l => l.id !== s.id && l.who !== s.who), s].slice(-2) })), drop: id => set(x => ({ lines: x.lines.filter(l => l.id !== id) })), clear: () => set({ lines: [] }),
}));

const MANIFEST = '/audio/voices/voices.manifest.json';
const nameOf = (who: string) => who === 'announcer' ? 'Announcer' : kit(who)?.name ?? who;

/**
 * Plays prerecorded dialogue for the fighters and the announcer. Nothing is generated while playing: a line exists only if a recording
 * is listed in the manifest and already decoded, so a missing recording is simply a quiet moment, never an error or a wait.
 * It listens to the same confirmed-event stream as the sound effects, so nothing is said before it is public.
 * `dry` (development only) treats every scripted line as if it had been recorded, with no sound, to check triggers and subtitles.
 */
export class VoiceSystem {
  manifest: VoiceManifest | null = null; dry = false;
  private dir = new Director(c => this.has(c)); private h = new Map<string, { stop: () => void }>(); private timers = new Set<number>(); private ready?: Promise<void>;
  private hoverT = 0; private idleT = 0; private banks = new Map<string, string[]>(); private seen = new Set<string>();
  private mouth: ({ kind: GruntKind; at: number } | null)[] = [null, null]; private fell = '';
  /** ids of every line said, newest last: used by tests and the audition page */
  readonly log: { id: string; t: number }[] = [];

  load() { return this.ready ??= fetch(MANIFEST).then(r => r.ok ? r.json() : null).then(m => { this.manifest = m; }).catch(() => { /* optional */ }); }
  take(c: Clip): Take | undefined { return this.manifest?.clips[c.id]; }
  private has(c: Clip) { if (this.dry) return true; const t = this.take(c); return !!t && audio.loaded(t.file); }
  /** how many scripted lines have a recording listed, by status */
  tally() { const out: Record<string, number> = { SCRIPTED: 0, TEMPORARY: 0, RECORDED: 0, REVIEWED: 0, APPROVED: 0 }; for (const c of CLIPS) out[this.take(c)?.status ?? 'SCRIPTED']++; return out; }

  /** -- loading: only the fighters in play, a few clips at a time, never during a hit -- */
  async prepare(who: string[], scope: 'select' | 'match' = 'match') {
    await this.load(); await audio.whenReady();
    for (const w of who) {
      const want = CLIPS.filter(c => c.who === w && this.take(c) && (scope === 'match' || c.slot === 'hover' || c.slot === 'pick')).sort((a, b) => b.priority - a.priority);
      const files = this.banks.get(w) ?? []; this.banks.set(w, files);
      for (const c of want) { const f = this.take(c)!.file; if (files.includes(f)) continue; files.push(f); await audio.load(f); await new Promise(r => setTimeout(r, 24)); }
    }
  }
  /** forgets decoded voices for these fighters (rematch keeps them; leaving a fight or switching fighters frees them) */
  release(who?: string[]) { for (const w of who ?? [...this.banks.keys()]) { audio.drop(this.banks.get(w) ?? []); this.banks.delete(w); } }

  /** -- speaking -- */
  say(a: Ask, delayMs = 0): boolean {
    if (delayMs > 0) { const t = window.setTimeout(() => { this.timers.delete(t); this.say(a); }, delayMs); this.timers.add(t); return true; }
    const r = this.dir.choose(a, performance.now()); if (!r) return false;
    for (const l of r.steal) this.stop(l.clip.id);
    if (!this.play(r.clip)) { this.dir.settle(r.clip.id, 0); return false; }
    return true;
  }
  /** a line of a film: said when its moment comes, over whatever was being said. Without a recording it is still shown, for as long as it would take to say. */
  tell(c: Clip) { for (const id of [...this.h.keys()]) this.stop(id); this.play(c, true); }
  private play(c: Clip, film = false): boolean {
    const s = useSettings.getState(), t = this.take(c); let dur = c.dur;
    const hnd = t && (!film || audio.loaded(t.file)) ? audio.speak(t.file, { gainDb: (t.gainDb ?? c.gainDb ?? 0) + (film ? 2.5 : 0), announcer: c.who === 'announcer', onEnd: () => this.done(c.id) }) : null;
    if (t && !hnd && !film) return false;
    if (hnd) {
      this.h.set(c.id, hnd); dur = hnd.dur; this.dir.settle(c.id, performance.now() + dur * 1000);
    } else if (this.dry || film) { const tm = window.setTimeout(() => { this.timers.delete(tm); this.done(c.id); }, dur * 1000); this.timers.add(tm); this.h.set(c.id, { stop: () => { clearTimeout(tm); this.timers.delete(tm); this.done(c.id); } }); }
    else return false;
    this.log.push({ id: c.id, t: performance.now() }); if (this.log.length > 300) this.log.splice(0, 150);
    if (c.priority >= 6 && !c.effort && (hnd || !film)) film ? audio.duck(8, dur, .5) : audio.duck(4, Math.min(dur, 2.5), .5);
    if (s.subtitles && (film || !muted(s)) && (!c.effort || s.subtitleEfforts)) useSubs.getState().push({ id: c.id, who: c.who, name: nameOf(c.who), text: c.text, en: c.en, effort: c.effort });
    return true;
  }
  private done(id: string) { this.h.delete(id); useSubs.getState().drop(id); }
  private stop(id: string) { const h = this.h.get(id); h?.stop(); this.done(id); }
  /** cuts everything: leaving a fight, skipping an intro, returning to a menu */
  stopAll() { for (const id of [...this.h.keys()]) this.stop(id); this.timers.forEach(t => clearTimeout(t)); this.timers.clear(); clearTimeout(this.hoverT); clearTimeout(this.idleT); this.dir.reset(); this.mouth = [null, null]; this.fell = ''; useSubs.getState().clear(); }

  /** -- character selection -- */
  hover(who: string) {
    clearTimeout(this.hoverT); if (!who) return;
    this.hoverT = window.setTimeout(() => { void this.prepare([who], 'select').then(() => this.say({ who, slot: 'hover' })); }, 450);   // quick browsing stays silent
  }
  hoverEnd() { clearTimeout(this.hoverT); }
  pick(who: string) { clearTimeout(this.hoverT); void this.prepare([who], 'select').then(() => this.say({ who, slot: 'pick' })); }
  announce(cue: string, chance = 1, cooldownMs = 0) { return this.say({ who: 'announcer', slot: 'announcer', key: cue, chance, cooldownMs }); }

  /** -- a match -- */
  /** waits for whoever is talking to finish (briefly), so spoken lines follow each other instead of piling up */
  private after(a: Ask) { const now = performance.now(), wait = Math.min(1500, Math.max(0, ...this.dir.live.map(l => l.until - now))); this.say(a, wait + 120); }
  /** a fighter introduces themself under their own spotlight */
  introLine(who: string) { this.after({ who, slot: 'intro' }); }
  /** with both fighters lit: sometimes an exchange only these two have. Skipping the intro cuts it. */
  banter(a: string, b: string) {
    const pair = MATCHUPS.find(m => m.pair.includes(a) && m.pair.includes(b)); if (!pair || Math.random() > .4) return;
    for (const [who] of pair.lines) this.after({ who, slot: 'matchup', key: who === a ? b : a });
  }
  /** sets the room the voices sound in: open air, a street, a hall */
  room(stage: string) { audio.setRoom(stage); }
  /** the confirmed-event stream: everything here is already public */
  onEvent(e: FeedbackEvent, /** a film is on and has lines of its own */ film = false) { this.lines(e, film); this.efforts(e, film); }
  /** breath, yells and pain. They come after the lines, so somebody who has just started a sentence does not also grunt. */
  private efforts(e: FeedbackEvent, film: boolean) {
    const now = performance.now(), twin = e.fighters[0] === e.fighters[1];
    for (const g of gruntsFor(e, film)) {
      const who = e.fighters[g.seat], last = this.mouth[g.seat], since = last ? now - last.at : 1e9; if (!who || this.dir.live.some(l => l.clip.who === who && l.until > now)) continue;
      if (last && (since < g.rest || since < 420 && RANK[g.kind] < RANK[last.kind])) continue;
      if (g.kind === 'fall') { const once = `${e.turn}:${g.seat}`; if (this.fell === once) continue; this.fell = once; }   // knocked out and landing are one cry
      const id = `f.${who}.grunt.${g.kind}`, o = { gain: g.gain, rate: twin && g.seat ? .92 : 1, solo: twin ? undefined : `f.${who}.grunt.` };
      if (audio.play(audio.has(id) ? id : `f.${who}.hurt`, o)) this.mouth[g.seat] = { kind: g.kind, at: now };
    }
  }
  private lines(e: FeedbackEvent, film: boolean) {
    const A = e.fighters[e.a], B = e.fighters[e.b], m = e.move, k = e.kind;
    switch (k) {
      case 'planStart': clearTimeout(this.idleT); this.idleT = window.setTimeout(() => { this.say({ who: e.fighters[Math.random() < .5 ? 0 : 1], slot: 'idle' }); }, 20000); break;
      case 'revealed': clearTimeout(this.idleT); break;
      case 'swing': case 'release': case 'boost': case 'superStart': case 'dash': {
        if (!A || !m) break; if (k === 'dash' && m.id !== 'dash') break;
        const once = `${e.turn}:${e.beat}:${e.a}`; if (this.seen.has(once) && k !== 'superStart') break; this.seen.add(once); if (this.seen.size > 80) this.seen.clear(); if (film) break;
        const cat = String(m.cat).toLowerCase(), big = m.kind === 'super' || POOLS.has(poolKey(A, 'super', m.id));
        if (big) { if (this.say({ who: A, slot: 'super', key: m.id })) break; }
        else if (POOLS.has(poolKey(A, 'skill', m.id))) { const ch = k === 'dash' ? .35 : cat === 'special' ? SKILL_CHANCE.special : m.heavy ? SKILL_CHANCE.heavy : cat === 'attack' ? SKILL_CHANCE.attack : SKILL_CHANCE.other; if (this.say({ who: A, slot: 'skill', key: m.id, chance: ch })) break; }
        if ((k !== 'dash' && cat === 'attack') || cat === 'special') this.say({ who: A, slot: m.heavy ? 'heavy' : 'atk' });
        break;
      }
      case 'hit': if (B && e.combo <= 1 && e.dmg > 0) { this.say({ who: B, slot: e.power >= .6 || e.heavy ? 'hurt' : 'hit' }); if (e.power >= .6) this.announce('hit', .08, 15000); } else if (e.combo >= 3) this.announce('hit', .12, 15000); break;
      case 'block': if (B) this.say({ who: B, slot: 'guard' }); break;
      case 'parry': if (B) this.say({ who: B, slot: 'parry' }); break;
      case 'dodge': if (B) this.say({ who: B, slot: 'dodge' }); break;
      case 'passive': if (A && (e.level === 'gain' || e.level === 'max')) this.say({ who: A, slot: 'passive', chance: e.level === 'max' ? 1 : .5 }); break;
      case 'critical': if (A) this.say({ who: A, slot: 'low' }, 500); break;
      case 'ko': if (B) { this.say({ who: B, slot: 'hurt', chance: 1 }); this.announce('ko', 1, 0); } break;
      case 'doubleKo': this.announce('doubleKo', 1, 0); break;
      case 'finished': {
        const w = e.winner ?? -1; if (w < 0) break; const L = e.fighters[1 - w];
        this.say({ who: e.fighters[w], slot: 'win' }, 1100); if (L) this.say({ who: L, slot: 'lose' }, 3400);
        this.announce('win', 1, 0); break;
      }
    }
  }
}
const muted = (s: { muted: boolean; voice: number }) => s.muted || s.voice <= 0;
export const voice = new VoiceSystem();
export const SLOTS = Object.keys(SLOT) as Slot[];
if (process.env.NODE_ENV === 'development' && typeof window !== 'undefined') { try { voice.dry = localStorage.getItem('rev-voice-dry') === '1'; } catch { /* optional */ } Object.assign(window, { voice }); }
