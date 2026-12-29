import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Engine } from '@/engine/engine';
import { bot } from '@/battle/rules/bot';
import { fresh, KITS, resolve, rng } from '@/battle/rules/rules';
import type { Fighter } from '@/battle/show/fighter';
import type { Fx } from '@/battle/show/fx';
import { LOOKS } from '@/battle/show/looks';
import { showKit } from '@/battle/show/show';

vi.mock('@/engine/sound', () => ({ sound: new Proxy({}, { get: () => () => {} }) }));
type At = { x: number; y: number };
/** a fighter without a body: it only remembers where it is */
const actor = (who: string) => ({ who, look: LOOKS[who], tones: LOOKS[who].tones, x: 0, y: 0, z: 0, face: 1, spin: 0, whirl: 0, white: 0, flash: 0, idle: 0, jit: 0, squash: 0, mecha: false, model: { uid: who }, place(this: At, x: number, y: number) { this.x = x; this.y = y; }, set() {}, snap() {}, own: () => true, free() {}, lasts: () => 1, clip(id: string) { return LOOKS[who].clips[id]; }, update() {}, show() {}, mid(this: At, v: THREE.Vector3) { return v.set(this.x, this.y + 1, 0); }, tip(this: At, _: string, v = new THREE.Vector3()) { return v.set(this.x, this.y + 1, 0); } }) as unknown as Fighter;
/** effects without a screen; whatever is added is moved for a while, as the real ones are */
const effects = (run: (() => void)[]) => { const sprite = () => { const s = new THREE.Sprite(); s.material = new THREE.SpriteMaterial(); return s; }; return { still: false, shake: 0, fov: 0, roll: 0, slashes: {}, wedges: {}, rings: {}, things: { get: () => new THREE.Group() }, put() {}, burst() {}, shard() {}, after() {}, crack() {}, trail() {}, reel: () => new THREE.Group(), bubble: sprite, add(m: THREE.Object3D, fn: (t: number, dt: number, m: THREE.Object3D) => unknown, life: number) { run.push(() => { for (let t = .016; t < life; t += .05) if (fn(t, .05, m) === false) break; if (!Number.isFinite(m.position.lengthSq())) throw Error('a prop flew off to nowhere'); }); } } as unknown as Fx; };
const engine = { cam: new THREE.PerspectiveCamera(), settings: {}, post: { u: { foc: { value: new THREE.Vector2() }, ldir: { value: new THREE.Vector2() }, radial: { value: 0 } } } } as unknown as Engine;

describe('every turn can be performed', () => { for (const a of Object.keys(KITS)) it(`${a} against everyone`, () => {
  const run: (() => void)[] = [], Show = showKit(engine, effects(run));
  for (const b of Object.keys(KITS)) {
    const F = [actor(a), actor(b)], show = new Show(F, false), ghost = new Show([actor(a), actor(b)], true), r = rng(a.length * 7 + b.length); let S = fresh(a, b, 5), n = 0;
    while (!S.over && n++ < 60) {
      if (n % 9 === 5) S.f.forEach(f => { f.meter = 300; f.stack = 3; }); const T = resolve(S, [bot(S, 0, 'easy', r), bot(S, 1, 'easy', r)]), what = `${T.mv.map(m => m.id)}: ${T.beats.map(q => q.k)}`; S = T.S;
      for (const s of [show, ghost]) { try { s.play(T); for (let k = 0; k < 900 && !s.done; k++) s.tick(.05); run.splice(0).forEach(f => f()); } catch (e) { throw Error(`${a} and ${b}, ${what}: ${(e as Error).message}`); } expect(s.done, what).toBe(true); }
      if (!S.over) F.forEach((f, i) => { expect(f.x, `${what}, side ${i}`).toBeCloseTo(T.end[i].x, 1); expect(Number.isFinite(f.y)).toBe(true); });
    }
  }
}); });
