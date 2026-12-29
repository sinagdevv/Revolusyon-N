import { useSettings, type Settings } from '@/state/settings';
import { admit, centsToRate, cooled, dbToGain, pickVariant, type Bus, type MusicManifest, type SfxManifest, type Voice } from './logic';
import { Legacy, type Air } from './legacy';

const BASE = '/audio/', GLOBAL_VOICES = 28;
const BUSES: Bus[] = ['music', 'combat', 'ui', 'ambience', 'voice'];
/** sounds that the old synthesiser can stand in for while a recording is missing or still loading */
const FALLBACK: Record<string, (l: Legacy, p: number) => void> = {
  'ui.hover': l => l.hover(), 'ui.press': l => l.press(), 'ui.confirm': l => l.press(), 'ui.dive': l => l.dive(), 'ui.whip': l => l.whip(), 'ui.spot': l => l.spot(), 'ui.huss': l => { l.boom(); l.parry(); },
  'hit.light': (l, p) => l.hit(p || .2), 'hit.medium': (l, p) => l.hit(p || .5), 'hit.heavy': (l, p) => l.hit(p || .9), 'hit.slam': l => l.boom(), 'hit.wall': l => l.boom(), 'ground.impact': l => l.boom(), 'ko.final': l => l.boom(),
  'block.light': l => l.guard(), 'block.heavy': l => l.guard(), parry: l => l.parry(), clash: l => l.parry(), burst: l => { l.boom(); l.parry(); }, armor: l => l.guard(), cancel: l => l.parry(),
  'fx.spot': l => l.spot(), 'fx.splash': l => l.splash(), 'fx.roll': l => l.roll(), 'fx.horn': l => l.horn(), 'fx.gulp': l => l.gulp(), 'fx.wail': (l, p) => l.wail(p), 'f.promptita.typing': l => l.type(), 'f.promptita.glitch_fail': l => l.glitch(), 'f.tomas-tagay.drink': l => l.gulp(),
  'miss.light': l => l.swish(), 'miss.heavy': l => l.swish(), 'move.dash': l => l.dash(), 'air.dash': l => l.dash(), 'super.charge': l => l.charge(), hustle: l => l.coin(), 'trap.set': l => l.coin(),
};
/** voice rooms: open air barely reflects; halls and shopfronts add a short tail */
const ROOMS: Record<string, { len: number; wet: number; decay: number }> = {
  none: { len: .1, wet: 0, decay: 2 }, kanto: { len: .5, wet: .1, decay: 3 }, 'manila-bay': { len: .2, wet: .03, decay: 4 }, monumento: { len: .5, wet: .08, decay: 3 },
  'cubao-expo': { len: .6, wet: .1, decay: 2.6 }, datacenter: { len: .35, wet: .1, decay: 2.2 }, malacanan: { len: .9, wet: .12, decay: 2.4 },
};
export interface PlayOpts { gain?: number; rate?: number; delay?: number; pan?: number; power?: number; /** cut off whatever is sounding whose id starts with this: one mouth, one sound */ solo?: string }

/**
 * The game's one audio system. Five buses (music, combat, ui, ambience, voice) behind a master and a limiter, recorded sounds
 * chosen from a manifest (variation, pitch jitter, cooldowns, priority and voice limits), music ducking, tab handling and cleanup.
 * Nothing sounds before the first click or key press (browser autoplay rules); calls made earlier are ignored.
 */
export class AudioEngine {
  ctx?: AudioContext; readonly legacy = new Legacy();
  sfx: SfxManifest | null = null; musicDef: MusicManifest | null = null;
  private ann!: GainNode; private cry!: GainNode; private roomSend!: GainNode; private room!: ConvolverNode;
  private master!: GainNode; private limiter!: DynamicsCompressorNode; private duckNode!: GainNode; private bus = {} as Record<Bus, GainNode>;
  private buffers = new Map<string, AudioBuffer>(); private pending = new Map<string, Promise<AudioBuffer | null>>(); private active: Voice[] = []; private lastAt = new Map<string, number>(); private lastVar = new Map<string, number>();
  private unsub?: () => void; private vis?: () => void; private ready?: Promise<void>; private amb: { key: string; src: AudioBufferSourceNode; gain: GainNode } | null = null; private ambWant: Air | null = null; private gone = false;
  /** every played sound id, newest last (kept short): used by the in-game test hooks */
  readonly log: { id: string; t: number }[] = [];

  get running() { return !!this.ctx && this.ctx.state === 'running'; }
  /** call from a click or key press */
  wake() {
    if (this.gone) return;
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume(); return; }
    if (typeof AudioContext === 'undefined') return;
    const c = this.ctx = new AudioContext({ latencyHint: 'interactive', sampleRate: 48000 })   /* the shipped files are 48 kHz: no resampling while decoding */, g = () => c.createGain();
    this.master = g(); this.limiter = c.createDynamicsCompressor(); this.limiter.threshold.value = -4; this.limiter.knee.value = 6; this.limiter.ratio.value = 14; this.limiter.attack.value = .003; this.limiter.release.value = .12;
    this.master.connect(this.limiter).connect(c.destination);
    this.duckNode = g(); this.duckNode.connect(this.master);
    for (const b of BUSES) { this.bus[b] = g(); this.bus[b].connect(b === 'music' ? this.duckNode : this.master); }
    // speech: gentle compression keeps lines at an even level; a short room tail places the voices in the arena; the announcer has its own level
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -22; comp.knee.value = 18; comp.ratio.value = 2.5; comp.attack.value = .008; comp.release.value = .2;
    this.bus.voice.disconnect(); this.bus.voice.connect(comp); comp.connect(this.master);
    this.room = c.createConvolver(); this.roomSend = g(); this.roomSend.gain.value = 0; comp.connect(this.roomSend); this.roomSend.connect(this.room); this.room.connect(this.master);
    this.ann = g(); this.ann.connect(this.bus.voice);
    this.cry = g(); this.cry.connect(this.master); this.cry.connect(this.roomSend);   // grunts and yells: already levelled, and meant to jump out, so not through the speech compressor
    this.apply(useSettings.getState()); this.unsub = useSettings.subscribe(s => this.apply(s));
    this.legacy.attach(c, this.bus.combat, this.bus.ambience); this.legacy.ambience(this.ambWant);
    this.vis = () => { if (!this.ctx) return; if (document.hidden) void this.ctx.suspend(); else void this.ctx.resume(); }; document.addEventListener('visibilitychange', this.vis);
    this.ready = this.init();
  }
  private async init() {
    try {
      const [s, m] = await Promise.all([fetch(BASE + 'sfx/sfx.manifest.json').then(r => r.ok ? r.json() : null).catch(() => null), fetch(BASE + 'music/music.manifest.json').then(r => r.ok ? r.json() : null).catch(() => null)]);
      this.sfx = s; this.musicDef = m;
    } catch { /* manifests are optional: the synthesised fallback covers everything */ }
    await this.preload(id => /^(ui|hit|block|parry|dodge|sidestep|armor|clash|burst|miss|jump|air|move|trap|projectile|super|resource|heal|effect|hustle|cancel|critical|passive|ground|ko)\b/.test(id));
    this.onReady?.();
  }
  /** set by the music director: runs when manifests are in */
  onReady?: () => void;
  whenReady() { return this.ready ?? Promise.resolve(); }
  private apply(s: Settings) {
    const c = this.ctx; if (!c) return; const t = c.currentTime, on = s.muted ? 0 : 1;
    this.master.gain.setTargetAtTime(s.master * on, t, .03);
    for (const b of BUSES) this.bus[b].gain.setTargetAtTime(s[b], t, .03);
    this.cry.gain.setTargetAtTime(s.voice * .85, t, .03);
    this.ann.gain.setTargetAtTime(s.announcer, t, .03);
  }
  node(b: Bus): GainNode { return this.bus[b]; }

  /** -- loading -- */
  async load(path: string): Promise<AudioBuffer | null> {
    const c = this.ctx; if (!c) return null; const have = this.buffers.get(path); if (have) return have;
    let p = this.pending.get(path);
    if (!p) { p = fetch(BASE + path).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then(b => c.decodeAudioData(b)).then(b => { this.buffers.set(path, b); this.pending.delete(path); return b; }).catch(() => { this.pending.delete(path); return null; }); this.pending.set(path, p); }
    return p;
  }
  /** decodes every file of the sounds whose id passes `want` */
  async preload(want: (id: string) => boolean) {
    const s = this.sfx; if (!s) return; const jobs: Promise<unknown>[] = [];
    for (const [id, d] of Object.entries(s.sounds)) if (want(id)) for (const f of d.files) jobs.push(this.load(f));
    await Promise.all(jobs);
  }
  /** forgets decoded files (long music stems are the heavy ones) */
  drop(paths: string[]) { for (const p of paths) this.buffers.delete(p); }
  /** a fighter's own sounds, decoded before the fight so the first blow is not silent */
  async preloadFighter(who: string) { await this.whenReady(); await this.preload(id => id.startsWith(`m.${who}.`) || id.startsWith(`f.${who}.`)); }

  /** -- one-shots -- */
  has(id: string) { return !!this.sfx?.sounds[id]; }
  /** plays `id`; falls back to the synthesised sound when there is no recording. Returns whether anything started. */
  play(id: string, o: PlayOpts = {}): boolean {
    const c = this.ctx; if (!c || this.gone || c.state !== 'running') return false;
    const def = this.sfx?.sounds[id], now = performance.now();
    if (!def) { const f = FALLBACK[id]; if (f && cooled(this.lastAt.get(id), now, 30)) { this.lastAt.set(id, now); f(this.legacy, o.power ?? 0); this.note(id); return true; } return false; }
    if (!cooled(this.lastAt.get(id), now, def.cooldownMs)) return false;
    const k = pickVariant(def.files, this.lastVar.get(id) ?? -1, Math.random), file = def.files[k], buf = this.buffers.get(file);
    if (!buf) { void this.load(file); const f = FALLBACK[id]; if (f) f(this.legacy, o.power ?? 0); return !!f; }
    const dec = admit(this.active, id, def, { global: GLOBAL_VOICES }); if (!dec.ok) return false;
    for (const v of dec.steal) v.stop();
    if (o.solo) for (const v of [...this.active]) if (v.id.startsWith(o.solo)) v.stop();
    this.lastAt.set(id, now); this.lastVar.set(id, k);
    const src = c.createBufferSource(), gain = c.createGain(), t = c.currentTime + (o.delay ?? 0), cents = def.pitchCents[0] + Math.random() * (def.pitchCents[1] - def.pitchCents[0]);
    src.buffer = buf; src.playbackRate.value = centsToRate(cents) * (o.rate ?? 1); gain.gain.value = dbToGain(def.gainDb) * (o.gain ?? 1);
    let out: AudioNode = gain; if (o.pan) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); gain.connect(p); out = p; }
    src.connect(gain); out.connect(def.bus === 'voice' ? this.cry : this.bus[def.bus]);
    const v: Voice = { id, priority: def.priority, started: now, stop: () => { try { gain.gain.cancelScheduledValues(c.currentTime); gain.gain.setTargetAtTime(0, c.currentTime, .008); src.stop(c.currentTime + .04); } catch { /* already ended */ } } };
    this.active.push(v); src.onended = () => { const i = this.active.indexOf(v); if (i >= 0) this.active.splice(i, 1); src.disconnect(); gain.disconnect(); if (o.pan) out.disconnect(); };
    src.start(t); this.note(id); return true;
  }
  private note(id: string) { this.log.push({ id, t: performance.now() }); if (this.log.length > 200) this.log.splice(0, 100); }
  /** stops every effect whose id contains `part`: a skipped film takes its sounds with it */
  hush(part: string) { for (const v of [...this.active]) if (v.id.includes(part)) v.stop(); }
  /** how many voices are sounding right now */
  get voices() { return this.active.length; }

  /** has this file been decoded and is ready to play without waiting? */
  loaded(path: string) { return this.buffers.has(path); }
  /** plays an already-decoded voice recording on the voice bus (or the announcer's level). Never loads or waits: returns null if it is not ready. */
  speak(path: string, o: { gainDb?: number; announcer?: boolean; onEnd?: () => void } = {}): { stop: () => void; dur: number } | null {
    const c = this.ctx, buf = this.buffers.get(path); if (!c || this.gone || c.state !== 'running' || !buf) return null;
    const src = c.createBufferSource(), g = c.createGain(); src.buffer = buf; g.gain.value = dbToGain(o.gainDb ?? 0); src.connect(g); g.connect(o.announcer ? this.ann : this.bus.voice);
    src.onended = () => { src.disconnect(); g.disconnect(); o.onEnd?.(); }; src.start(); this.note(`voice:${path}`);
    return { dur: buf.duration, stop: () => { try { g.gain.setTargetAtTime(0, c.currentTime, .01); src.stop(c.currentTime + .05); } catch { /* already ended */ } } };
  }
  /** the place voices sound in: how long the tail is and how much of it is heard, per arena */
  setRoom(stage: string) {
    const c = this.ctx; if (!c) return; const r = ROOMS[stage] ?? ROOMS.none; this.roomSend.gain.setTargetAtTime(r.wet, c.currentTime, .1);
    if (!r.wet) return; const n = Math.floor(c.sampleRate * r.len), ir = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, r.decay); }
    this.room.buffer = ir;
  }

  /** -- music ducking: the bed dips under an important hit and comes back, the rhythm keeps running underneath -- */
  duck(db: number, hold = .12, release = .4) {
    const c = this.ctx; if (!c) return; const g = this.duckNode.gain, t = c.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(dbToGain(-db), t, .006); g.setTargetAtTime(1, t + hold, release / 3);
  }

  /** -- ambience: recorded beds crossfade; without one the synthesised bed plays -- */
  ambience(kind: Air | null) {
    this.ambWant = kind; if (!this.ctx) return;
    const c = this.ctx, key = kind ? `amb.${kind}` : '', def = key ? this.sfx?.sounds[key] : null;
    if (this.amb && this.amb.key === key) return;
    if (this.amb) { const o = this.amb; this.amb = null; o.gain.gain.setTargetAtTime(0, c.currentTime, .7); setTimeout(() => { try { o.src.stop(); } catch { /* ended */ } o.src.disconnect(); o.gain.disconnect(); }, 3500); }
    if (!kind || !def) { this.legacy.ambience(kind); return; }
    this.legacy.ambience(null);
    void this.load(def.files[0]).then(b => {
      if (!b || this.ambWant !== kind || this.gone) { if (!b && this.ambWant === kind) this.legacy.ambience(kind); return; }
      const src = c.createBufferSource(), g = c.createGain(); src.buffer = b; src.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(dbToGain(def.gainDb), c.currentTime, .9); src.connect(g).connect(this.bus.ambience); src.start(); this.amb = { key, src, gain: g };
    });
  }

  /** stops everything and releases the context */
  dispose() {
    this.gone = true; this.unsub?.(); if (this.vis) document.removeEventListener('visibilitychange', this.vis);
    for (const v of this.active.slice()) v.stop(); this.active = []; this.legacy.stopAll(); this.amb?.src.stop?.();
    this.buffers.clear(); this.pending.clear(); void this.ctx?.close(); this.ctx = undefined;
  }
}
export const audio = new AudioEngine();
