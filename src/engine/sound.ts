import { useSettings, type Settings } from '@/state/settings';

export type Air = 'street' | 'barangay' | 'night' | 'hall';
/** steady noise bands of each place: frequency, sharpness, volume */
const AIR: Record<Air, readonly (readonly [number, number, number])[]> = { street: [[110, .5, .32], [620, .8, .05]], barangay: [[150, .5, .14], [420, 1.2, .03]], night: [[160, .5, .16]], hall: [[240, .7, .16], [1400, .8, .035]] };
/** Synthesised sound: no audio files. Browsers only allow it after the first click or key press, so call wake() from one. */
class Sound {
  private ctx?: AudioContext; private master!: GainNode; private music!: GainNode; private fx!: GainNode; private noise!: AudioBuffer; private street?: GainNode; private timer = 0; private want: Air | null = null; private playing: Air | null = null; private src: AudioScheduledSourceNode[] = [];
  wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    if (typeof AudioContext === 'undefined') return;
    const c = this.ctx = new AudioContext(), g = () => c.createGain(); this.master = g(); this.music = g(); this.fx = g(); this.music.connect(this.master); this.fx.connect(this.master); this.master.connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.apply(useSettings.getState()); useSettings.subscribe(s => this.apply(s)); this.start();
  }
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
  swish() { if (this.ctx) this.knock(700, 3800, .13, .22); }
  dash() { if (this.ctx) this.knock(300, 5200, .2, .3); }
  /** p: how hard, 0 to 1 */
  hit(p: number) { if (!this.ctx) return; this.knock(2600, 220, .09 + p * .09, .34 + p * .24, 'lowpass'); this.tone('sine', 190, 45, .1 + p * .16, .34 + p * .3); }
  boom() { if (!this.ctx) return; this.knock(900, 60, .6, .7, 'lowpass'); this.tone('sine', 110, 28, .55, .7); }
  parry() { if (!this.ctx) return; this.tone('triangle', 1850, 1500, .5, .18); this.tone('triangle', 2790, 2500, .4, .11); this.knock(6000, 3000, .12, .22); }
  charge() { if (this.ctx) this.tone('sawtooth', 90, 620, .45, .13); }
  coin() { if (!this.ctx) return; this.tone('square', 1320, 1310, .06, .07); this.tone('square', 1760, 1750, .18, .06, this.fx, .06); }
  guard() { if (!this.ctx) return; this.knock(1400, 500, .08, .34); this.tone('square', 320, 180, .09, .16); }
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
