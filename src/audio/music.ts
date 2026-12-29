import type { AudioEngine } from './engine';
import { CRITICAL_HP, MAKEUP, mixFor, nextGrid, type MusicState, type StingerDef, type TrackDef } from './logic';

interface Playing { track: string; def: TrackDef; start: number; out: GainNode; stems: Record<string, { src: AudioBufferSourceNode; gain: GainNode }> }

/**
 * Plays the soundtrack as stems that start together and loop on the same grid, so the arrangement can change with the game
 * (plan, both locked, act, critical health) by fading stems, never by restarting. Changing track crossfades.
 * It only ever follows public game state: nothing a player has chosen but not yet revealed reaches it.
 */
export class MusicDirector {
  private cur: Playing | null = null; private token = 0; private state: MusicState = 'menu'; private critical = false; private wanted: { track: string; state: MusicState; fade: number } | null = null; private timers: number[] = [];
  /** the track that is likely to be wanted next, decoded quietly while the current one plays */
  private static NEXT: Record<string, string> = { menu: 'select', select: 'battle', battle: 'select' };
  constructor(private a: AudioEngine) { a.onReady = () => { void this.preloadStingers(Object.keys(a.musicDef?.stingers ?? {})); if (this.wanted) { const w = this.wanted; void this.play(w.track, w.state, w.fade); } }; }

  get track() { return this.cur?.track ?? null; }
  get mood() { return this.state; }
  /** has recorded music for this track */
  has(track: string) { return !!this.a.musicDef?.tracks[track]; }

  /** start a track (or, if it is already playing, just move to `state`). Remembered if audio is not awake yet. */
  async play(track: string, state: MusicState, fade = 1.4) {
    this.wanted = { track, state, fade }; const a = this.a, c = a.ctx; if (!c || !a.musicDef) return;
    this.state = state; if (this.cur?.track === track) { this.set(state); return; }
    const def = a.musicDef.tracks[track]; if (!def) return; const me = ++this.token;
    const bufs = await Promise.all(Object.entries(def.stems).map(async ([name, s]) => [name, await a.load(s.file)] as const));
    if (me !== this.token || a.ctx !== c) return;   // a newer request replaced this one while it was loading
    const t0 = c.currentTime + .1, out = c.createGain(); out.gain.value = 0; out.gain.setTargetAtTime(1, t0, fade / 3); out.connect(a.node('music'));
    const stems: Playing['stems'] = {}; for (const [name, b] of bufs) { if (!b) continue; const src = c.createBufferSource(), gain = c.createGain(); src.buffer = b; src.loop = true; src.loopStart = 0; src.loopEnd = def.loopSeconds; gain.gain.value = 0; src.connect(gain).connect(out); src.start(t0); stems[name] = { src, gain }; }
    const old = this.cur; this.cur = { track, def, start: t0, out, stems };
    if (old) { old.out.gain.cancelScheduledValues(c.currentTime); old.out.gain.setTargetAtTime(0, c.currentTime, fade / 3); this.timers.push(window.setTimeout(() => { this.kill(old); this.a.drop(Object.values(old.def.stems).map(s => s.file)); }, (fade + .6) * 1000)); }
    this.set(state, .05);
    const next = MusicDirector.NEXT[track]; if (next) this.timers.push(window.setTimeout(() => { if (this.cur?.track === track) void this.preload(next, true); }, 25000));   // well after the fight has settled
  }
  private kill(p: Playing) { for (const s of Object.values(p.stems)) { try { s.src.stop(); } catch { /* ended */ } s.src.disconnect(); s.gain.disconnect(); } p.out.disconnect(); }

  /** fade the stems to this state's mix */
  set(state: MusicState, ramp = .4) {
    this.state = state; if (this.wanted) this.wanted.state = state; const p = this.cur, c = this.a.ctx; if (!p || !c) return;
    const mix = mixFor(p.track, state, this.critical), t = c.currentTime, mk = p.track === 'battle' ? MAKEUP[state] ?? 1 : 1;
    for (const [name, s] of Object.entries(p.stems)) { const g = s.gain.gain; g.cancelScheduledValues(t); g.setTargetAtTime((mix[name] ?? 0) * mk, t, ramp / 3); }
    // the menu builds energy the longer the player lingers
    if (p.track === 'menu' && state === 'menu' && p.stems.build) { const g = p.stems.build.gain.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(.5, t + 70); }
  }
  /** the fight is close to its end: extra layers come in, the loudness does not */
  setHealth(lowestShare: number) {
    const on = lowestShare * 100 <= CRITICAL_HP; if (on === this.critical) return; this.critical = on; this.set(this.state, .8);
  }
  resetHealth() { if (this.critical) { this.critical = false; this.set(this.state, .6); } }

  /** one-shot musical accents and stingers; `grid` waits for the next 1/grid beat of the loop so it lands in time */
  stinger(name: string, o: { grid?: number; duck?: number; gain?: number } = {}): boolean {
    const a = this.a, c = a.ctx, d: StingerDef | undefined = a.musicDef?.stingers[name]; if (!c || !d) return false;
    const b = a.ctx && this.bufferOf(d.file); if (!b) { void a.load(d.file); return false; }
    let at = c.currentTime + .005; if (o.grid && this.cur) at = Math.min(nextGrid(at, this.cur.start, this.cur.def.bpm, o.grid), at + .25);
    const src = c.createBufferSource(), g = c.createGain(); src.buffer = b; g.gain.value = o.gain ?? 1; src.connect(g).connect(a.node('music')); src.start(at); src.onended = () => { src.disconnect(); g.disconnect(); };
    return true;
  }
  private bufferOf(path: string) { return (this.a as unknown as { buffers: Map<string, AudioBuffer> }).buffers.get(path); }
  /** decode the stems and stingers a track needs before it is wanted */
  /** `gently`: one stem at a time with a pause between, so decoding never lands as one long stall in the middle of a fight */
  async preload(track: string, gently = false) {
    const d = this.a.musicDef?.tracks[track]; if (!d) return;
    if (!gently) { await Promise.all(Object.values(d.stems).map(s => this.a.load(s.file))); return; }
    for (const s of Object.values(d.stems)) { await this.a.load(s.file); await new Promise(r => setTimeout(r, 600)); }
  }
  async preloadStingers(names: string[]) { await Promise.all(names.map(n => { const d = this.a.musicDef?.stingers[n]; return d ? this.a.load(d.file) : null; })); }

  /** fade out and stop */
  stop(fade = .8) {
    this.token++; this.wanted = null; const c = this.a.ctx, p = this.cur; this.cur = null; if (!c || !p) return;
    p.out.gain.cancelScheduledValues(c.currentTime); p.out.gain.setTargetAtTime(0, c.currentTime, fade / 3); this.timers.push(window.setTimeout(() => this.kill(p), (fade + .5) * 1000));
  }
  dispose() { this.stop(.05); this.timers.forEach(clearTimeout); this.timers = []; }
}

