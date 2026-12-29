import * as THREE from 'three';
import type { Engine } from '@/engine/engine';
import { WetGround } from '@/engine/ground';
import { rng } from '@/engine/paint';
import { music } from '@/audio';
import type { FighterModel } from '../show/model';
import { Machine } from './machine';
import { Swarm, type Flight } from './parts';
import { bokeh, coinMesh, glowSheet, rays, title } from './props';
import { at, clamp, mix, out, Shoot, soft, V } from './shoot';

/** where each shot begins */
const S = { face: 0, rise: 1.3, lever: 2.75, spin: 3.4, eyes: 4.3, last: 4.8, win: 5.55, end: 7.2 };
/** when each reel stops */
const STOP = [3.72, 4.05, 5.45];
const COINS = 620, HILL = 520;

/** Jackpot 777: he taps his phone, the machine of the Scatter Gods comes up out of the ground, and it pays out. */
export class Jackpot extends Shoot {
  readonly length = S.end; private machine = new Machine(); private ground: WetGround; private coins: Swarm; private hill = coinMesh(HILL); private rays = rays(); private glow = glowSheet(); private dots = bokeh();
  static async load(e: Engine) { return new Jackpot(e, await Shoot.cast('suga-roll')); }
  private constructor(e: Engine, man: FighterModel) {
    super(e, man, '#03070b', '#071019', .035); this.hide = /^(Reel|Coin)\d/; this.name = title();
    const s = this.scene, R = rng(777), m = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), p = new V(), s3 = new V(), fly: Flight[] = []; s.add(this.machine.root, this.rays, this.glow, this.dots, this.hill);
    this.ground = new WetGround(new THREE.PlaneGeometry(70, 70).rotateX(-Math.PI / 2), null, 1.5, { color: '#26323c' }); s.add(this.ground.mesh);
    // the heap he stands on when it pays out: thick in the middle, thin at the rim
    for (let i = 0; i < HILL; i++) { const r = 3.9 * Math.sqrt((i + .5) / HILL), a = i * 2.39996 + R() * .5, h = this.heap(r) + R() * .05; eu.set((R() - .5) * 1.1 + Math.sin(a) * .3, R() * 6.3, (R() - .5) * 1.1 - Math.cos(a) * .3); this.hill.setMatrixAt(i, m.compose(p.set(Math.cos(a) * r, h, Math.sin(a) * r * .8), q.setFromEuler(eu), s3.setScalar(.75 + R() * .4))); }
    // the payout: every coin's whole flight is known from its start
    for (let i = 0; i < COINS; i++) { const lens = i % 6 === 0, side = R() < .5 ? -1 : 1, t = lens ? 1.02 + R() * .55 : R() * 1.15;
      fly.push({ t, p: lens ? new V(side * (.8 + R() * 2.4), 1 + R() * 2.4, -2.2) : new V(side * (.4 + R() * 2.4), .6 + R() * .8, -2.4), v: lens ? new V(side * (.2 + R() * 1.9), 3.4 + R() * 4.2, 6.5 + R() * 4) : new V(side * (1.3 + R() * 4.6), 7 + R() * 7.5, .6 + R() * 4.4), a: new V(R() * 14 - 7, R() * 8 - 4, R() * 14 - 7), s: (lens ? 1 : .8) + R() * .5, w: R() * 6 }); }
    this.coins = new Swarm(coinMesh(COINS), fly, 13, (x, z) => this.heap(Math.hypot(x, z / .8)) + .06); s.add(this.coins.mesh); this.ready();
  }
  private heap(r: number) { return .95 * Math.pow(Math.max(0, 1 - r / 4.1), 1.35); }

  private lamps(key: number, rim: number, phone: number, front: number, hemi: number) { this.key.intensity = key; this.rim.intensity = rim; this.lamp.intensity = phone; this.front.intensity = front; this.hemi.intensity = hemi; }

  protected take(t: number) {
    const { machine: M, e, tall, fx } = this, u = e.post.u;
    this.once('tap', .5, () => { this.sfx('ui.press'); this.sfx('m.suga-roll.coins', .5); }); this.once('wake', .95, () => this.sfx('super.charge')); this.once('rumble', S.rise, () => { this.sfx('ground.impact'); this.sfx('stage.train_far', .9); this.shake = .05; }); this.once('stand', 2.18, () => { this.sfx('hit.slam'); this.jolt(.16); }); this.once('sign', 2.3, () => this.sfx('ui.spot'));
    this.once('lever', S.lever + .26, () => { this.sfx('miss.heavy'); this.jolt(0, 0, .2); }); this.once('clunk', S.lever + .4, () => { this.sfx('hit.heavy'); this.sfx('m.suga-roll.reel'); this.jolt(.13, .16); });
    this.beats('tick', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => S.spin + i * .09), i => this.sfx('ui.radial_move', .8, 1 + i % 4 * .08)); this.beats('stop', STOP, i => { this.sfx('hit.medium'); this.sfx('ui.radial_confirm', .9, 1 + i * .12); if (i === 2) this.sfx('super.impact'); this.jolt(i === 2 ? .2 : .1, i === 2 ? .2 : .1); });
    this.beats('beat', [0, .25, .5, .72, .9, 1.04].map(q => S.eyes + q), i => this.sfx('ui.radial_move', .9, .8 + i * .1)); this.once('pay', S.win, () => { this.sfx('m.suga-roll.jackpot'); this.shake = .18; }); this.beats('coin', [0, 1, 2, 3, 4].map(i => S.win + .15 + i * .26), i => this.sfx('m.suga-roll.coins', .7, 1 + i * .06)); this.once('name', S.win + .34, () => { this.sfx('ground.impact'); music.stinger('confirm.suga-roll'); this.jolt(.16, .12); });

    // the machine: how far up it is, what is lit, where the lever and the reels are
    const up = at(t, S.rise + .12, 2.18), rise = up < 1 ? 1 - Math.pow(1 - up, 2.2) : 1 + Math.sin(at(t, 2.18, 2.5) * Math.PI * 2) * .006 * (1 - at(t, 2.18, 2.5)); M.root.position.y = mix(-11.4, 0, rise); M.root.visible = t >= S.rise;
    const on = at(t, 2.2, 2.6), won = t >= STOP[2]; M.lights(t, on, won ? 1 : 0, t >= S.lever + .4); M.lever(t < S.lever + .2 ? 0 : t < S.lever + .4 ? Math.pow(at(t, S.lever + .2, S.lever + .4), 2) : 1 - out(at(t, S.lever + .75, S.lever + 1.5), 2)); M.spin(t, S.lever + .4, STOP);
    this.coins.mesh.visible = this.hill.visible = t >= S.win; this.dots.visible = t < S.rise; this.ground.mesh.visible = t >= S.rise; this.rays.visible = t >= 2.2; this.glow.visible = t >= S.rise;
    this.rays.position.set(0, 6.2, -5.4); this.rays.material.uniforms.t.value = t; this.rays.material.uniforms.k.value = won ? .62 : on * .42; this.glow.position.set(0, 2.2, -5.2); this.glow.material.uniforms.k.value = won ? 1.1 : t < 2.2 ? .35 * up : .5;
    this.impact(STOP[2], 0);

    if (t < S.rise) {                                                                    // his face, lit by nothing but the screen
      const p = at(t, 0, S.rise), wake = soft(at(t, .72, 1.08)), pulse = t < .5 ? .8 + .16 * Math.sin(t * 23) * Math.sin(t * 9) : 1.1 + .8 * Math.exp(-(t - .5) * 7);
      this.pose('Idle', .1, 0, 0, 0, .2, .1 - .36 * wake, .1 - .24 * wake); const f = this.eyes; this.lamp.position.set(f.x + .1, f.y - .34, f.z + .4); this.lamp.color.set(t < .5 ? '#7fd8ff' : '#ffa22e'); this.lamp.distance = 3; this.lamps(0, 2.6 + wake, .5 * pulse, 0, .07); this.rim.position.set(-3, 2.6, -2.4); this.rim.target.position.set(0, 1.5, 0); this.rim.color.set('#2fb7d0');
      this.shot(f.x + mix(.26, .1, soft(p)), f.y + mix(-.12, -.05, p), f.z + mix(1.22, .86, out(p, 2)), f.x + mix(-.06, -.03, p), f.y - mix(.05, .015, wake), f.z, 32, mix(-.06, 0, p)); (this.dots.material as THREE.ShaderMaterial).uniforms.t.value = Math.max(0, t - .92);
    } else if (t < S.lever) {                                                            // small in front of something very big
      const p = at(t, S.rise, S.lever), k = t - S.rise; this.pose('Jackpot777', mix(.02, .4, soft(at(k, .05, .34))), .35, 0, .7, Math.PI - .3, 0); this.lamp.position.set(-.35, 2.5, .3); this.lamp.color.set('#ffb03a'); this.lamp.distance = 5;
      this.lamps(2.6, 2.6, 1.6, 7 + on * 13, .4); this.front.position.set(0, 3.4, -.9); this.front.color.set('#ff8428'); this.key.color.set('#46cfe0'); this.key.position.set(-6, 3.4, 2.6); this.key.target.position.set(0, 1, 0); this.rim.position.set(6, 5, -3); this.rim.target.position.set(0, 1, 0); this.rim.color.set('#ff7a30'); if (up > 0 && up < 1) this.shake = Math.max(this.shake, .028);
      this.shot(mix(1.5, 1.0, soft(p)), mix(.36, .62, p), mix(3.4, 4.7, soft(p)), mix(.2, 0, p), mix(1.9, 3.75, soft(at(k, .1, 1.1))), -3, mix(48, 60, p), mix(.05, .015, p));
    } else if (t < S.spin) {                                                             // he pulls, and the lever comes down behind him
      const k = t - S.lever, p = at(t, S.lever, S.spin); this.pose('LeverPull', k < .22 ? mix(.08, .2, soft(k / .22)) : k < .4 ? mix(.2, .4, at(k, .22, .4)) : mix(.4, .47, at(k, .4, .65)), 1.0, 0, 1.75, .78, k < .4 ? .3 * (1 - at(k, .22, .36)) : -.4 * soft(at(k, .4, .55)), k < .4 ? 0 : -.5 * soft(at(k, .4, .55))); this.lamp.position.set(1.9, 1.5, 2.6); this.lamp.color.set('#ffb03a');
      this.lamps(1.8, 2.6, .8, 20, .46); this.key.color.set('#ffd9a0'); this.key.position.set(4, 4, 7); this.key.target.position.set(1.2, 1, 1); this.front.position.set(0, 3.8, -.6); this.rim.position.set(-4, 4, -3); this.rim.target.position.set(1.2, 1, 1.7); this.rim.color.set('#ff8a34');
      this.shot(mix(1.5, 1.62, p), mix(.8, .62, p), mix(4.1, 3.85, out(p)), mix(2.2, 2.05, p) - (tall ? .5 : 0), mix(2.7, 1.75, soft(at(k, .22, .42))), -4, 56, mix(-.1, -.05, p));
    } else if (t < S.eyes) {                                                             // seven, seven
      const p = at(t, S.spin, S.eyes), n = t < STOP[0] ? 0 : t < STOP[1] ? 1 : 2, x = [0, -.55, .35][n], z = [1.5, .75, .35][n], y = [4.0, 4.12, 4.2][n], q = t - [S.spin, ...STOP][n]; this.pose('Idle', .1, 0, 0, 7, Math.PI);
      this.lamps(.9, 1, 0, 5, .5); this.key.color.set('#ffd9a0'); this.key.position.set(-2, 8, 6); this.key.target.position.set(0, 4, -4); this.front.position.set(0, 3.2, 0); this.shot(x * out(clamp(q / .16, 0, 1)) + (p - .5) * .5, y - .5, z - out(clamp(q / .2, 0, 1)) * .25, x * .8, y + .24, -3, 46, [.03, -.035, .03][n]);
    } else if (t < S.last) {                                                             // he can't look away
      const p = at(t, S.eyes, S.last), f = Math.sin(t * 74) > 0 ? 1 : .4; this.pose('Victory', .3, 0, 0, 0, .1, -.08, 0); const y = this.eyes; this.lamp.position.set(y.x + .16, y.y + .1, y.z + .85); this.lamp.color.set(Math.sin(t * 37) > 0 ? '#ffb03a' : '#ff4a30'); this.lamp.distance = 5;
      this.lamps(0, 3.4, 1.7 * f, 3, .12); this.rim.position.set(3, 3, -2); this.rim.target.position.set(0, 1.5, 0); this.rim.color.set('#ff7a2a'); this.front.position.set(0, 3, -2); this.shot(y.x + .07, y.y - .07, y.z + mix(.86, .66, out(p, 2)), y.x + .015, y.y - .005, y.z, 26, .07 - p * .06);
    } else if (t < S.win) {                                                              // the third one takes its time
      const p = at(t, S.last, STOP[2]), q = t - STOP[2]; this.pose('Idle', .1, 0, 0, 7, Math.PI); this.lamps(.9, 1, 0, 5, .5); this.front.position.set(1, 3.2, 0); this.key.color.set('#ffd9a0'); this.key.position.set(-2, 8, 6); this.key.target.position.set(0, 4, -4);
      if (q < 0) this.shot(mix(.7, 1.05, p), mix(3.9, 4.1, p), mix(.35, -.35, soft(p)), mix(1.2, 1.4, p), 4.32, -3, 42, mix(.02, -.03, p)); else this.shot(0, 3.8, 1.25 + q * 1.6, 0, 4.36, -3, 50, 0);
    } else {                                                                             // and it pays out
      const k = t - S.win, p = at(t, S.win, S.end), o = out(at(k, 0, .9)), x = tall ? -.36 : -.86, z = 2.2, y = this.heap(2.88) - .02; this.pose('Jackpot777', k < .3 ? mix(1.1, 1.22, soft(k / .3)) : mix(1.22, 1.5, soft(at(k, .3, .66))), x, y, z, .34, .06, 0); this.lamp.position.set(x + .1, y + 2.2, z + .8); this.lamp.color.set('#ffc060'); this.lamp.distance = 4;
      this.lamps(2.9, 4.2, .9, 8, .52); this.key.color.set('#ffdca8'); this.key.position.set(4, 4, 8); this.key.target.position.set(x, 1.3, z); this.rim.position.set(-6, 3.4, -1.4); this.rim.target.position.set(x, 1.5, z); this.rim.color.set('#38c8dc'); this.front.position.set(0, 5.6, -1);
      this.shot(mix(-.7, .15, o), mix(.55, .85, o), z + mix(1.35, 1.85, o) + k * .16, mix(-.62, -.05, o), mix(2.1, 2.2, o), -2, mix(48, 58, o), mix(-.12, -.015, o)); u.lines.value = Math.max(u.lines.value, .05 * fx * (1 - p)); u.flash.value = .5 * Math.exp(-k * 9);
      this.call(S.win + .34); this.coins.at(k);
    }
    if (this.ground.mesh.visible) this.ground.reflect(e.gl, this.scene, e.cam);
  }
  dispose() { this.machine.dispose(); this.ground.dispose(); super.dispose(); }
}
