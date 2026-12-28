import { useSettings, type Settings } from '@/state/settings';

/** Synthesised sound: no audio files. Browsers only allow it after the first click or key press, so call wake() from one. */
class Sound {
  private ctx?: AudioContext; private master!: GainNode; private music!: GainNode; private fx!: GainNode; private noise!: AudioBuffer; private street?: GainNode; private timer = 0; private want = false;
  wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    if (typeof AudioContext === 'undefined') return;
    const c = this.ctx = new AudioContext(), g = () => c.createGain(); this.master = g(); this.music = g(); this.fx = g(); this.music.connect(this.master); this.fx.connect(this.master); this.master.connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.apply(useSettings.getState()); useSettings.subscribe(s => this.apply(s)); if (this.want) this.startStreet();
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
  private startStreet() {
    if (this.street) return; const c = this.ctx!, g = this.street = c.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(1, c.currentTime, 1.5); g.connect(this.music);
    for (const [f, q, v] of [[110, .5, .32], [620, .8, .05]] as const) { const n = c.createBufferSource(), b = c.createBiquadFilter(), k = c.createGain(); n.buffer = this.noise; n.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; k.gain.value = v; n.connect(b).connect(k).connect(g); n.start(); }
    const horn = () => { if (!this.street) return; const f = [392, 440, 349][Math.floor(Math.random() * 3)], n = 1 + Math.floor(Math.random() * 2); for (let i = 0; i < n; i++) for (const k of [1, 1.26]) this.tone('sawtooth', f * k, f * k * .985, .17, .013, g, i * .23); this.timer = window.setTimeout(horn, 2600 + Math.random() * 6000); }; this.timer = window.setTimeout(horn, 1500);
  }
  /** the crossing's hum and horns */
  ambience(on: boolean) { this.want = on; if (!this.ctx) return; if (on) return this.startStreet(); const g = this.street; if (!g) return; this.street = undefined; clearTimeout(this.timer); g.gain.setTargetAtTime(0, this.ctx.currentTime, .5); setTimeout(() => g.disconnect(), 2500); }
}
export const sound = new Sound();
