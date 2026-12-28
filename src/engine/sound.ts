import { useSettings, type Settings } from '@/state/settings';

export type Air = 'street' | 'barangay' | 'night' | 'hall';
/** steady noise bands of each place: frequency, sharpness, volume */
const AIR: Record<Air, readonly (readonly [number, number, number])[]> = { street: [[110, .5, .32], [620, .8, .05]], barangay: [[150, .5, .14], [420, 1.2, .03]], night: [[160, .5, .16]], hall: [[240, .7, .16], [1400, .8, .035]] };
/** Synthesised sound: no audio files. Browsers only allow it after the first click or key press, so call wake() from one. */
class Sound {
  private ctx?: AudioContext; private master!: GainNode; private music!: GainNode; private fx!: GainNode; private low!: GainNode; private noise!: AudioBuffer; private street?: GainNode; private timer = 0; private want: Air | null = null; private playing: Air | null = null; private src: AudioScheduledSourceNode[] = [];
  wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    if (typeof AudioContext === 'undefined') return;
    const c = this.ctx = new AudioContext(), g = () => c.createGain(); this.master = g(); this.music = g(); this.fx = g(); this.low = g(); this.music.connect(this.low).connect(this.master); this.fx.connect(this.master); this.wire(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.apply(useSettings.getState()); useSettings.subscribe(s => this.apply(s)); this.start();
  }
  /** a limiter at the end: ten blows in a second pile up, and must not crackle */
  private wire(out: AudioNode) { const q = this.ctx!.createDynamicsCompressor(); q.threshold.value = -12; q.knee.value = 10; q.ratio.value = 10; q.attack.value = .002; q.release.value = .16; const top = this.ctx!.createGain(); top.gain.value = .82; this.master.connect(q).connect(top).connect(out); }
  /** the street goes quiet for a super */
  duck(t: number) { if (!this.ctx) return; const g = this.low.gain, n = this.ctx.currentTime; g.cancelScheduledValues(n); g.setTargetAtTime(.25, n, .05); g.setTargetAtTime(1, n + t, .4); }
  private apply(s: Settings) { const t = this.ctx!.currentTime; this.master.gain.setTargetAtTime(s.master, t, .03); this.music.gain.setTargetAtTime(s.music, t, .03); this.fx.gain.setTargetAtTime(s.effects, t, .03); }
  private tone(type: OscillatorType, f0: number, f1: number, len: number, vol: number, to: AudioNode = this.fx, at = 0) {
    const c = this.ctx!, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(to); o.start(t); o.stop(t + len + .02);
  }
  private hiss(len: number, f0: number, f1: number, vol: number, to: AudioNode = this.fx) {
    const c = this.ctx!, t = c.currentTime, n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.noise; n.loop = true; b.type = 'bandpass'; b.Q.value = 1.2; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(.0008, t); g.gain.exponentialRampToValueAtTime(vol, t + len * .3); g.gain.exponentialRampToValueAtTime(.0008, t + len); n.connect(b).connect(g).connect(to); n.start(t); n.stop(t + len);
  }
  hover() { if (this.ctx) this.tone('square', 95, 80, .07, .05); }
  press() { if (!this.ctx) return; this.tone('triangle', 190, 60, .16, .4); this.hiss(.09, 2400, 700, .12); }
  /** glass breaks: crack, thud, falling pieces, then the rush of the dive */
  dive() { if (!this.ctx) return; this.hiss(.35, 5200, 900, .9); this.tone('sine', 130, 45, .22, .5); this.tone('sawtooth', 420, 55, .16, .25); for (let i = 0; i < 24; i++) this.tone('triangle', 1500 + Math.random() * 3200, 1100, .07 + Math.random() * .1, .035, this.fx, .12 + Math.random() * .9); this.hiss(4.8, 160, 1900, .3); }
  /** a sideways rush between arenas */
  whip() { if (this.ctx) this.hiss(.6, 300, 2600, .35); }
  /** a hit of noise that starts loud and dies away */
  private knock(f0: number, f1: number, len: number, vol: number, type: BiquadFilterType = 'bandpass') { const c = this.ctx!, t = c.currentTime, n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.noise; b.type = type; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); n.connect(b).connect(g).connect(this.fx); n.start(t, Math.random() * 2, len); }
  swish() { if (this.ctx) this.knock(700, 3800, .13, 1.5); }
  dash() { if (this.ctx) this.knock(300, 5200, .2, 1.7); }
  /** p: how hard, 0 to 1 */
  hit(p: number) { if (!this.ctx) return; const k = .88 + Math.random() * .24; this.knock(2600 * k, 220, .09 + p * .09, .34 + p * .24, 'lowpass'); this.tone('sine', 190 * k, 45, .1 + p * .16, .34 + p * .3); }
  boom() { if (!this.ctx) return; this.knock(900, 60, .6, .7, 'lowpass'); this.tone('sine', 110, 28, .55, .7); }
  parry() { if (!this.ctx) return; this.tone('triangle', 1850, 1500, .5, .3); this.tone('triangle', 2790, 2500, .4, .18); this.knock(6000, 3000, .12, .22); }
  charge() { if (this.ctx) this.tone('sawtooth', 90, 620, .45, .2); }
  coin() { if (!this.ctx) return; this.tone('square', 1320, 1310, .06, .12); this.tone('square', 1760, 1750, .18, .1, this.fx, .06); }
  guard() { if (!this.ctx) return; this.knock(1400, 500, .1, 1.5); this.tone('square', 320, 170, .12, .3); }
  /** a spray of drink or foam */
  splash() { if (!this.ctx) return; this.knock(5200, 1500, .34, .3, 'highpass'); this.knock(1100, 400, .16, .22); }
  /** wheels and floors rumbling past */
  roll() { if (!this.ctx) return; this.hiss(.4, 190, 420, 1.3); this.tone('sawtooth', 62, 48, .36, .24); }
  /** an e-bike's horn */
  horn() { if (!this.ctx) return; for (const f of [466, 587]) this.tone('square', f, f * .99, .26, .15); }
  /** keys tapping on a phone */
  type() { if (!this.ctx) return; for (let i = 0; i < 5; i++) this.tone('square', 1500 + Math.random() * 900, 1400, .03, .05, this.fx, i * .055); this.tone('triangle', 660, 1320, .2, .12, this.fx, .28); }
  /** and what they made falling apart */
  glitch() { if (!this.ctx) return; for (let i = 0; i < 6; i++) this.tone('sawtooth', 120 + Math.random() * 1400, 90, .045, .13, this.fx, i * .045); }
  /** one bad karaoke note, higher each time */
  wail(n: number) { if (!this.ctx) return; const f = [392, 440, 466, 523, 587, 698][n % 6]; this.tone('sawtooth', f, f * 1.07, .18, .24); this.tone('triangle', f * 1.5, f * 1.62, .18, .2); }
  /** a drink going down */
  gulp() { if (!this.ctx) return; for (let i = 0; i < 3; i++) this.tone('sine', 210, 420, .09, .26, this.fx, i * .14); }
  /** a stage light snapping on */
  spot() { if (!this.ctx) return; this.knock(3200, 400, .06, .5); this.tone('sine', 70, 40, .5, .5); this.tone('sawtooth', 100, 99, .7, .02); }
  private start() {
    if (!this.want || this.street) return; const kind = this.playing = this.want, c = this.ctx!, g = this.street = c.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(1, c.currentTime, 1.5); g.connect(this.music);
    const src: AudioScheduledSourceNode[] = this.src = []; for (const [f, q, v] of AIR[kind]) { const n = c.createBufferSource(), b = c.createBiquadFilter(), k = c.createGain(); n.buffer = this.noise; n.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; k.gain.value = v; n.connect(b).connect(k).connect(g); n.start(); src.push(n); }
    if (kind === 'hall') { for (const f of [100, 200]) { const o = c.createOscillator(), k = c.createGain(); o.frequency.value = f; k.gain.value = .02; o.connect(k).connect(g); o.start(); src.push(o); } return; }
    if (kind !== 'street') {
      // crickets, and at the ihawan the coals crackling
      let n = 0; const bug = () => { if (this.street !== g) return; if (kind === 'barangay') for (let i = Math.floor(Math.random() * 4); i-- > 0;) this.pop(g, Math.random() * .3); if (n++ % 4 === 0) for (let i = 0; i < 5; i++) this.tone('sine', 4300, 4250, .035, .007, g, i * .055); this.timer = window.setTimeout(bug, 220 + Math.random() * 160); }; bug(); return;
    }
    const horn = () => { if (this.street !== g) return; const f = [392, 440, 349][Math.floor(Math.random() * 3)], n = 1 + Math.floor(Math.random() * 2); for (let i = 0; i < n; i++) for (const k of [1, 1.26]) this.tone('sawtooth', f * k, f * k * .985, .17, .013, g, i * .23); this.timer = window.setTimeout(horn, 2600 + Math.random() * 6000); }; this.timer = window.setTimeout(horn, 1500);
  }
  private pop(to: AudioNode, at: number) { const c = this.ctx!, t = c.currentTime + at, n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), len = .012 + Math.random() * .03; n.buffer = this.noise; b.type = 'highpass'; b.frequency.value = 900 + Math.random() * 2500; g.gain.setValueAtTime(.05 + Math.random() * .16, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); n.connect(b).connect(g).connect(to); n.start(t, Math.random() * 2); n.stop(t + len); }
  /** the background of a place: the crossing's horns, the ihawan's coals, a quiet night, a server hall */
  ambience(kind: Air | null) {
    this.want = kind; if (!this.ctx || (this.street && kind === this.playing)) return; const g = this.street, old = this.src;
    if (g) { this.street = undefined; this.playing = null; clearTimeout(this.timer); g.gain.setTargetAtTime(0, this.ctx.currentTime, .5); setTimeout(() => { old.forEach(n => n.stop()); g.disconnect(); }, 2500); }
    this.start();
  }
}
export const sound = new Sound();
