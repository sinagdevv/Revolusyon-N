import * as THREE from 'three';
import type { Engine } from '@/engine/engine';
import { WetGround } from '@/engine/ground';
import { paint, rng } from '@/engine/paint';
import { music } from '@/audio';
import type { FighterModel } from '../show/model';
import { backdrop, beam, type Block, crack, Fall, glow, Haze, nameplate, panorama, type Puff, ring, strokes } from './parts';
import { word } from './props';
import { at, mix, out, Shoot, soft, V } from './shoot';

/** where each shot begins */
const S = { face: 0, site: 1.5, lift: 2.6, hit: 3.22, run: 3.5, fall: 4.2, walk: 5.35, end: 7.35 };
const FLOORS = 9, HIGH = 2.9, BACK = -17;
/** when each beam behind him lands */
const LAND = [.5, .78, 1.02, 1.2];

/** Demolition Day: the last drag of his break, one blow to the ground, and a whole building comes down behind him. */
export class Demolition extends Shoot {
  readonly length = S.end; private ground: WetGround; private site: Fall; private steel: Fall; private spears: Fall; private dust: Haze; private wall: Haze; private smoke: Haze; private crack: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private climb: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private tarp: THREE.Mesh; private sky: THREE.Mesh; private ring = ring('#ffb060'); private ember = glow(.09, .09, 'void main(){float r=length(q);gl_FragColor=vec4(vec3(2.6,.7,.12)*pow(max(0.,1.-r),2.)*k,1.);}');
  static async load(e: Engine) { return new Demolition(e, await Shoot.cast('boy-bakal')); }
  private constructor(e: Engine, man: FighterModel) {
    super(e, man, '#120c10', '#8a4a2c', .011); this.hide = /^(Beam|Smoke|Drink)\d/; const s = this.scene, R = rng(909), r = (a: number, b: number) => a + R() * (b - a);
    this.name = nameplate([{ s: 'DEMOLITION', px: 340, x: 690, y: 290, fill: ['#fff2b0', '#ffce2e', '#f09a12', '#ffd84a'], rim: '#1c1408' }, { s: 'DAY', px: 500, x: 1690, y: 280, fill: ['#ff8a3a', '#f0481a', '#b02408'], rim: '#1c1408', drop: '#f4d28a', k: .9 }]);
    this.sky = panorama(90, 74, (g, w, h) => {
      const q = g.createLinearGradient(0, 0, 0, h); [[0, '#16242e'], [.34, '#3a4048'], [.6, '#a4552e'], [.8, '#f0963a'], [.93, '#ffce74'], [1, '#c8743a']].forEach(([a, c]) => q.addColorStop(a as number, c as string)); g.fillStyle = q; g.fillRect(0, 0, w, h);
      strokes(g, w, h * .55, 260, ['#0f1c26', '#6a4a44', '#d0703a', '#4a5058'], 5, .08, .03); for (let i = 0; i < 90; i++) { g.globalAlpha = .1 + R() * .2; g.fillStyle = R() < .5 ? '#ffd890' : '#b04a20'; g.beginPath(); g.ellipse(R() * w, h * r(.5, .88), w * r(.02, .07), h * r(.004, .014), 0, 0, 7); g.fill(); } g.globalAlpha = 1;
      const z = g.createRadialGradient(w * .535, h * .72, 4, w * .535, h * .72, h * .62); z.addColorStop(0, '#fffbe0'); z.addColorStop(.09, '#fff0b0'); z.addColorStop(.12, 'rgba(255,214,120,.75)'); z.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = z; g.fillRect(0, 0, w, h);
      for (const [n, c, lo, hi] of [[90, '#8a4a34', .8, .92], [70, '#4c2c2a', .85, .95]] as const) { g.fillStyle = c; for (let i = 0; i < n; i++) { const x = i / n * w, t = h * r(lo, hi); g.fillRect(x, t, w / n * r(.7, 1.3), h - t); } }
      g.strokeStyle = g.fillStyle = '#3a2224'; for (const [x, k] of [[.4, 1], [.64, -1], [.16, 1], [.86, -1]]) { const X = x * w; g.lineWidth = 7; g.beginPath(); g.moveTo(X, h); g.lineTo(X, h * .42); g.moveTo(X - 40 * k, h * .46); g.lineTo(X + 190 * k, h * .42); g.stroke(); g.lineWidth = 2; g.beginPath(); g.moveTo(X, h * .36); g.lineTo(X + 180 * k, h * .42); g.moveTo(X, h * .36); g.lineTo(X - 38 * k, h * .46); g.moveTo(X + 150 * k, h * .43); g.lineTo(X + 150 * k, h * .62); g.stroke(); g.fillRect(X - 46 * k - 12, h * .455, 26, 20); }
    }); s.add(this.sky);
    this.ground = new WetGround(new THREE.PlaneGeometry(150, 150).rotateX(-Math.PI / 2), null, .8, { color: '#6a4e3c' }); s.add(this.ground.mesh);

    // the building: slabs, columns, half-laid walls and scaffolding. The bottom goes first and the rest follows it down
    const B: Block[] = [], gone = (f: number) => .1 + f * .075 + R() * .1, rest = (f: number) => .25 + f * .22 + R() * .6, add = (x: number, y: number, z: number, sx: number, sy: number, sz: number, f: number, c: string, wild = 1) => { B.push({ p: new V(x, y, z), s: new V(sx, sy, sz), c, t: gone(f), v: new V(x * r(.1, .55) * wild, 0, r(-.5, 3.4) * wild), a: new V(r(-1, 1) * wild, r(-.5, .5) * wild, r(-1, 1) * wild), low: rest(f) }); };
    for (let f = 0; f < FLOORS; f++) {
      const y = f * HIGH; for (let i = 0; i < 4; i++) add(-6 + i * 4, y + HIGH, BACK, 3.98, .38, 7.6, f, ['#8c8076', '#7c7269', '#968a7e'][i % 3], .6);
      for (let i = 0; i < 5; i++) for (const z of [-3.1, 3.1]) add(-7.5 + i * 3.75, y + HIGH / 2, BACK + z, .55, HIGH - .36, .55, f, '#85796f');
      for (let i = 0; i < 4; i++) if (f < 7 && R() < .72) { const tall = R() < .5 ? .95 : r(.3, .7); add(-5.6 + i * 3.75, y + .1 + HIGH * tall / 2, BACK + 2.5, 3.1, HIGH * tall - .2, .22, f, ['#94604a', '#a06a50', '#83766c'][i % 3]); }
      if (f < 7) for (let i = 0; i < 6; i++) { add(-8 + i * 3.2, y + HIGH / 2, BACK + 4.7, .09, HIGH, .09, f, '#b0884a', 1.6); if (i < 5) { add(-6.4 + i * 3.2, y + HIGH - .2, BACK + 4.7, 3.2, .08, .08, f, '#b0884a', 1.6); if ((i + f) % 2) add(-6.4 + i * 3.2, y + .1, BACK + 4.4, 3, .06, .7, f, '#a8804c', 1.6); } }
    }
    for (let i = 0; i < 22; i++) add(-7.5 + i * .72, FLOORS * HIGH + .9, BACK + (i % 2 ? 3 : -3), .05, r(1, 1.9), .05, FLOORS, '#6a3a22');
    this.site = new Fall(new THREE.BoxGeometry(1, 1, 1), paint({ color: '#ffffff' }), B, 21); s.add(this.site.mesh);
    this.tarp = backdrop(9.4, 3.3, (g, w, h) => { g.fillStyle = '#e8dcc0'; g.fillRect(0, 0, w, h); strokes(g, w, h, 60, ['#fff6dc', '#b8a27c', '#8a7a60']); g.fillStyle = '#c8401e'; g.fillRect(0, 0, w, h * .24); g.fillRect(0, h * .9, w, h); word(g, 'LUXURY CONDO', w * .5, h * .5, h * .4, '#1f3a46', '#e8dcc0', '#c0a888', .4); g.fillStyle = '#c8401e'; g.font = `400 ${h * .16}px "Bebas Neue",sans-serif`; g.fillText('MALAPIT NA! (SIMULA 2011)', w * .5, h * .78); }); this.tarp.material = paint({ map: (this.tarp.material as THREE.MeshBasicMaterial).map, side: THREE.DoubleSide }, { strength: .4 }); s.add(this.tarp);

    // steel that flies at the camera as it goes, and the four that land behind him
    const rust = paint({ color: '#c8602c', roughness: .6 }, { strength: .7 }); const F: Block[] = []; for (let i = 0; i < 34; i++) { const n = i < 9; F.push({ p: new V(r(-7, 7), r(8, 27), BACK + 5), s: new V(1, r(2.6, 5.4), 1), r: new THREE.Euler(r(-.6, .6), r(0, 3), r(-1.4, 1.4)), t: .15 + R() * .75, v: new V(r(-3, 3), r(1, 6), n ? r(9, 15) : r(2, 8)), a: new V(r(-3, 3), r(-1, 1), r(-3, 3)), low: r(.2, .8) }); }
    this.steel = new Fall(beam(.42, .56, .08), rust, F, 17); s.add(this.steel.mesh);
    this.spears = new Fall(beam(.5, .7, .1), rust, [[-2.7, -3.2, .16], [2.5, -4.4, -.14], [-1.35, -6.6, -.1], [4.6, -7.2, .2]].map(([x, z, q], i) => ({ p: new V(x + q * 24, 24, z), s: new V(1.25, 6.4, 1.25), r: new THREE.Euler(q * .4, .5 * i, q), t: LAND[i] - .3, v: new V(-q * 75, -72, 0), low: 2.2 })), 20); s.add(this.spears.mesh);

    const D: Puff[] = []; for (let i = 0; i < 150; i++) { const f = R(); D.push({ p: new V(r(-9, 9), r(0, 4) + f * 16, BACK + r(0, 5)), v: new V(r(-7, 7), r(-1, 6), r(2, 12)), t: .1 + f * .9 + R() * .25, s: r(2, 5), life: r(1.6, 3) }); } this.dust = new Haze(D, '#ffc88a', '#7a4632', .95); s.add(this.dust.mesh);
    const W: Puff[] = []; for (let i = 0; i < 170; i++) W.push({ p: new V(r(-17, 17), r(.2, 7.5) * (.4 + R()), r(-17, -9)), v: new V(r(-2, 2), r(0, 2.4), r(2, 14)), t: r(-1.4, 1), s: r(1.8, 4.6), life: r(2.4, 4) }); this.wall = new Haze(W, '#f2b676', '#7a4230', .95); s.add(this.wall.mesh);
    const C: Puff[] = []; for (let i = 0; i < 26; i++) C.push({ p: new V(r(-.02, .02), 0, .03), v: new V(r(.12, .5), r(.3, .6), r(-.35, -.1)), t: i * .062 - .3, s: r(.05, .15), life: r(.7, 1.3) }); this.smoke = new Haze(C, '#ffcf9a', '#4a5a62', .3); s.add(this.smoke.mesh);
    this.crack = crack(new V(0, .02, .2), new V(.4, .02, BACK + 4), .3, '#ff7a22'); this.climb = crack(new V(0, 0, 0), new V(-2.4, 0, -FLOORS * HIGH), .32, '#ffa040', 11); this.climb.rotation.x = Math.PI / 2; this.climb.position.set(.4, 0, BACK + 4.9); this.ring.rotation.x = -Math.PI / 2; s.add(this.crack, this.climb, this.ring, this.ember); this.ready();
  }

  protected take(t: number) {
    const u = this.e.post.u, tall = this.tall;
    this.once('drag', .3, () => this.sfx('m.boy-bakal.smoke', .8)); this.once('up', 1.0, () => this.sfx('super.charge')); this.beats('step', [S.site + .1, S.site + .55, S.site + 1], () => this.sfx('f.boy-bakal.step')); this.once('lift', S.lift + .05, () => { this.sfx('miss.heavy'); this.jolt(0, 0, .25); });
    this.once('hit', S.hit, () => { this.sfx('m.boy-bakal.pipe'); this.sfx('super.impact'); this.jolt(.22, .22); }); this.once('run', S.run, () => { this.sfx('stage.train_far'); this.sfx('m.boy-bakal.ground'); }); this.once('fall', S.fall, () => { this.sfx('m.boy-bakal.demo'); this.sfx('ground.impact'); this.jolt(.12); }); this.beats('floor', [.35, .62, .85].map(q => S.fall + q), () => { this.sfx('hit.slam', .8); this.jolt(.12); });
    this.beats('spear', LAND.map(q => S.walk + q), i => { this.sfx('hit.wall', .9, .85 + i * .06); this.jolt(.1); }); this.once('name', S.walk + .5, () => { this.sfx('ground.impact'); music.stinger('confirm.boy-bakal'); this.jolt(.15, .12); });
    const day = t >= S.site, down = t - S.fall; this.ground.mesh.visible = this.sky.visible = day; this.site.mesh.visible = day; this.steel.mesh.visible = this.dust.mesh.visible = down > 0; this.spears.mesh.visible = this.wall.mesh.visible = t >= S.walk; this.smoke.mesh.visible = this.ember.visible = !day; this.crack.visible = this.climb.visible = t >= S.hit && t < S.walk; this.ring.visible = t >= S.hit && t < S.fall; this.tarp.visible = day && down < 1.4;
    this.site.at(down); this.steel.at(down); const q = Math.max(0, down - .3); this.tarp.position.set(-1.6 + q, 11.2 - 8 * q * q, BACK + 5 + q * 3); this.tarp.rotation.set(-q * .8, 0, -.02 + q * .5); (this.scene.background as THREE.Color).set(day ? '#16242e' : '#04060a');
    this.impact(S.hit, .6);
    const sun = { hemi: [.75, '#6a8290', '#4a2a1c'], rim: [4.6, '#ffb45a', 4, 5, -18, 0, 1, 0] } as const;

    if (t < S.site) {                                                                    // the end of his break
      const p = at(t, 0, S.site), wake = soft(at(t, .95, 1.2)), pull = soft(at(t, .28, .5)) * (1 - at(t, .72, .95));
      this.pose('Idle', .1, 0, 0, 0, .3, .26 - .34 * wake, -.05 - .1 * wake); const f = this.eyes, tip = this.man.bones.get('Cigarette')!.getWorldPosition(new V()); tip.y -= .07; tip.z += .05; this.ember.position.copy(tip); this.ember.material.uniforms.k.value = .25 + pull;
      this.smoke.mesh.position.copy(tip); this.smoke.at(t); this.light({ hemi: [.1, '#3a6a7a', '#1a0c08'], lamp: [.5 + pull * 1.8, '#ff7a28', tip.x + .06, tip.y + .02, tip.z + .22, 2.6], rim: [2.4 + wake, '#4ac0d0', -3, 2.8, -2.4, 0, 1.5, 0], key: [.25 + wake * .8, '#ff9a4a', 3, 2, 3, 0, 1.5, 0] });
      this.shot(f.x + mix(-.34, -.12, soft(p)), f.y + mix(-.2, -.06, p), f.z + mix(1.25, .92, out(p, 2)), f.x + .02, f.y - mix(.08, .02, wake), f.z, 31, mix(.07, 0, p));
    } else {
      if (t < S.lift) {                                                                  // a man and a building
        const p = at(t, S.site, S.lift), k = t - S.site; this.pose('WalkForward', k * .85 % .8, .75, 0, 2.6 - k * .85, Math.PI - .06); this.light({ ...sun, hemi: [.75, '#6a8290', '#4a2a1c'], rim: [4.6, '#ffb45a', 4, 5, -18, 0, 1, 0], key: [.9, '#7fb0c0', -8, 7, 12, 0, 4, -8] });
        this.shot(mix(2.2, 1.5, soft(p)), mix(.3, .55, p), mix(5.6, 6.4, soft(p)), mix(.2, -.3, p), mix(3.2, 8.4, soft(at(p, .1, .9))), -9, mix(46, 58, p), mix(-.05, .01, p));
      } else if (t < S.hit) {                                                            // up it goes
        const k = t - S.lift, p = at(t, S.lift, S.hit); this.pose('DemolitionDay', k < .4 ? mix(.02, .27, soft(k / .4)) : mix(.27, .4, Math.pow(at(k, .52, .62), 2)), 0, 0, 1, Math.PI, 0); this.light({ hemi: [.6, '#6a8290', '#4a2a1c'], key: [3, '#ffb868', 3, 3.4, -8, 0, 1.4, 1], rim: [3, '#5ac0d0', -4, 4, 6, 0, 1.4, 1] });
        this.shot(mix(-.72, -.5, p), mix(.62, .42, soft(p)), mix(-.85, -.6, out(p, 2)), .02, mix(1.3, 1.42, soft(at(k, 0, .4))), 1, 62, mix(.12, .05, p)); u.lines.value = Math.max(u.lines.value, .08 * this.fx);
      } else if (t < S.run) {                                                            // and down
        const k = t - S.hit; this.pose('DemolitionDay', .42 + k * .06, 0, 0, 1, Math.PI, 0); this.light({ hemi: [.7, '#6a8290', '#4a2a1c'], key: [2.2, '#ffc890', 5, 5, 5, 0, .8, 0], rim: [5, '#ffb45a', 3, 4, -12, 0, 1, 0], lamp: [5 * Math.exp(-k * 6), '#ffa040', 0, .7, .1, 7] });
        this.shot(2.7 - k * .4, .42, 2.5 + k * .3, -.1, .75, -.4, 50, -.06);
      } else if (t < S.fall) {                                                           // along the ground and up the front
        const p = at(t, S.run, S.fall), r = soft(p); this.pose('DemolitionDay', .45, 0, 0, 1, Math.PI, 0); this.light({ hemi: [.75, '#6a8290', '#4a2a1c'], key: [1.6, '#9ac0c8', -8, 8, 12, 0, 6, -14], rim: [4.6, '#ffb45a', 4, 5, -18, 0, 1, 0] }); this.shake = Math.max(this.shake, .02 + p * .03);
        this.shot(mix(1.6, 2.2, r), mix(1.0, 1.4, r), mix(.2, -4.4, r), mix(.2, -1, r), mix(.1, 12.5, Math.pow(p, 1.6)), mix(-6, BACK, r), 58, mix(-.05, .05, p));
      } else if (t < S.walk) {                                                           // it comes down
        const p = at(t, S.fall, S.walk); this.away(); u.inkFar.value = mix(46, 13, at(down, .2, .55)); this.light({ hemi: [.8, '#6a8290', '#5a3220'], key: [2, '#a8c4c8', -9, 9, 12, 0, 6, -14], rim: [5.4, '#ffb45a', 6, 8, -26, 0, 5, -10] }); this.shake = Math.max(this.shake, .05);
        this.shot(mix(-3.4, -4.4, p), mix(.9, 1.2, p), mix(-1.6, 1.4, out(p, 2)), mix(-.2, .4, p), mix(11.5, 5.2, soft(p)), BACK, 64, mix(.06, -.03, p));
      } else {                                                                           // and he doesn't look
        const k = t - S.walk, p = at(t, S.walk, S.end), x = tall ? 0 : -.72, z = 1.4; this.pose('Victory', mix(.02, .5, soft(at(k, .55, .95))), x, 0, z + k * .12, .22, .04 * (1 - at(k, .6, .9)), 0); this.wall.at(k); this.spears.at(k); u.inkFar.value = 13;
        this.light({ hemi: [.8, '#7a98a4', '#5a3220'], key: [3.4, '#ffe0b4', 3, 3, 8, x, 1.3, z], rim: [6, '#ffa850', -3.4, 3.4, -5, x, 1.3, z], front: [7, '#ff8a3a', 1, 3, -4, 26] });
        this.shot(mix(.5, .12, out(p, 2)), mix(.42, .62, p), z + mix(2.5, 3.15, out(p, 2)), mix(.1, 0, p), mix(1.32, 1.42, p), z - 1, 48, mix(.05, -.012, soft(p))); u.lines.value = Math.max(u.lines.value, .03 * this.fx * (1 - p)); u.flash.value = Math.max(u.flash.value, .5 * Math.exp(-k * 10)); this.call(S.walk + .5);
      }
    }
    (this.crack.material.uniforms.k).value = out(at(t, S.hit, S.run + .3), 1.6) * 1.05; this.crack.material.uniforms.heat.value = 1; this.climb.material.uniforms.k.value = at(t, S.run + .2, S.fall) * 1.2; this.climb.visible &&= down < .15;
    this.ring.position.set(0, .06, .2); this.ring.scale.setScalar(.3 + out(at(t, S.hit, S.hit + .5)) * 7); this.ring.material.uniforms.k.value = 1.6 * (1 - at(t, S.hit, S.hit + .5)); this.ring.material.uniforms.t.value = t; this.dust.at(down);
    if (this.ground.mesh.visible) this.ground.reflect(this.e.gl, this.scene, this.e.cam);
  }
  dispose() { this.ground.dispose(); super.dispose(); }
}
