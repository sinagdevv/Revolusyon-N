import * as THREE from 'three';
import type { Fighter } from './fighter';

const WORDS = ['PAK!', 'BLAG!', 'SAPAK!', 'BOOGSH!', 'TOINK!', 'LAGAPAK!'], clamp = THREE.MathUtils.clamp;
interface Mark { b: HTMLElement; x: number; y: number; t: number; l: number; tilt: number; rise: number }
/** Hit numbers, comic hit words, shouted move names and the lock icons over a head: page elements that follow the 3D picture. Kept out of React because they change every frame. */
export class Marks {
  private all: Mark[] = []; private v = new THREE.Vector3(); private comboT = 0; private shoutT = 0; private last = 0;
  constructor(private box: HTMLElement, private hits: HTMLElement, private call: HTMLElement, private locks: HTMLElement[], private still: () => boolean) {}
  /** Plays every kind of lettering once in black, while the screen is still black: the first time, the browser needs a few frames to prepare each kind of layer, and that must not land on a big hit. */
  warm() {
    const { call, hits, box } = this, ink = '#04050a'; for (const el of [call, hits, box]) el.style.clipPath = 'inset(100%)';   // laid out and animated, but not seen: a mode with no black lead-in would otherwise show the test lettering
    call.style.color = hits.style.color = ink; this.shout('ABCDEFGHIJKLM NOPQRSTUVWXYZ', ink, .3); this.combo(88, 'hits', 0); this.comboT = .3;
    const all = [...WORDS, '0123456789'].map((w, i) => { const b = document.createElement('b'), word = i < WORDS.length; b.textContent = w; b.className = word ? 'big word' : 'big'; b.style.color = ink; box.append(b); const at = (k: number, r: number) => `translate(${240 + i * 110}px,320px) translate(-50%,-50%) rotate(${r}deg) scale(${k})`; b.animate([{ transform: at(1.8, word ? 9 : 0), opacity: 1 }, { transform: at(1, word ? 9 : 0), opacity: 1, offset: .5 }, { transform: at(1, word ? 9 : 0), opacity: 0 }], 320); return b; });
    setTimeout(() => { all.forEach(b => b.remove()); call.style.color = hits.style.color = ''; for (const el of [call, hits, box]) el.style.clipPath = ''; call.style.opacity = hits.style.opacity = '0'; }, 330);
  }
  private pop(b: HTMLElement, k: Keyframe[], duration: number) { if (!this.still()) b.animate(k, { duration, easing: 'cubic-bezier(.2,1.5,.4,1)' }); }
  float(text: string, x: number, y: number, { big = false, color = '', tilt = 0, cls = '' } = {}) { const b = document.createElement('b'); b.textContent = text; b.className = (big ? 'big ' : '') + cls; if (color) b.style.color = color; this.box.append(b); this.all.push({ b, x: x + (tilt ? 0 : (Math.random() - .5) * .5), y, t: 0, l: big ? .95 : .7, tilt, rise: tilt ? .15 : .7 }); }
  word(x: number, y: number, color: string) { if (this.all.some(m => m.tilt && m.t < .3)) return; let i = Math.floor(Math.random() * WORDS.length); if (i === this.last) i = (i + 1) % WORDS.length; this.last = i; this.float(WORDS[i], x, y, { big: true, color, tilt: (Math.random() < .5 ? -1 : 1) * (6 + Math.random() * 8), cls: 'word' }); }
  combo(n: number, what: string, side: number) { if (n < 2) return; const c = this.hits, s = document.createElement('small'); c.dataset.side = String(side); s.textContent = what; c.replaceChildren(String(n), s); c.style.opacity = '1'; this.comboT = 1; this.pop(c, [{ scale: 1.5 }, { scale: 1 }], 140); }
  shout(text: string, color: string, t: number) { const s = this.call; s.textContent = text; s.style.setProperty('--c', color); s.style.opacity = '1'; this.shoutT = t; this.pop(s, [{ transform: 'translateX(-30%) skewX(-24deg) scale(1.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], 200); }
  clear() { this.all.splice(0).forEach(m => m.b.remove()); this.hits.style.opacity = this.call.style.opacity = '0'; this.comboT = this.shoutT = 0; }
  private at(cam: THREE.Camera, x: number, y: number) { this.v.set(x, y, 0).project(cam); return [(this.v.x * .5 + .5) * innerWidth, (.5 - this.v.y * .5) * innerHeight]; }
  tick(dt: number, cam: THREE.Camera, F: Fighter[], planning: boolean) {
    cam.updateMatrixWorld();
    for (let i = this.all.length - 1; i >= 0; i--) { const q = this.all[i]; q.t += dt; if (q.t > q.l) { q.b.remove(); this.all.splice(i, 1); continue; } const [x, y] = this.at(cam, q.x, q.y + q.t * q.rise), k = this.still() ? 1 : 1 + Math.max(0, .09 - q.t) * 9; q.b.style.transform = `translate(${clamp(x, 70, innerWidth - 70)}px,${Math.max(130 + (q.tilt ? 40 : 0), y)}px) translate(-50%,-50%) rotate(${q.tilt}deg) scale(${k})`; q.b.style.opacity = String(clamp((q.l - q.t) * 4, 0, 1)); }
    if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.hits.style.opacity = '0'; if (this.shoutT > 0 && (this.shoutT -= dt) <= 0) this.call.style.opacity = '0';
    if (planning) this.locks.forEach((b, i) => { const [x, y] = this.at(cam, F[i].x, F[i].y + 2.45); b.style.transform = `translate(${clamp(x, 90, innerWidth - 90)}px,${Math.max(150, y)}px) translate(-50%,-100%)`; });
  }
}
