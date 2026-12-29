import * as THREE from 'three';
import type { Engine } from '@/engine/engine';
import { WetGround } from '@/engine/ground';
import { paint, rng } from '@/engine/paint';
import type { FighterModel } from '../show/model';
import { Bolt, type Flight, glow, Haze, nameplate, panorama, rain, ring, strokes, Swarm } from './parts';
import { at, mix, out, Shoot, soft, V } from './shoot';

/** where each shot begins */
const S = { face: 0, road: 1.25, strike: 2.3, feet: 2.8, rise: 3.4, eye: 4.45, hero: 5.2, end: 7.25 };
/** when each part of the machine locks in, in the clip and in the film */
const LOCK = [2.98, 3.2, 3.72, 3.98, 4.2];

/** Mecha Lola: lightning finds the only e-bike on the road, and the e-bike stands up. */
export class Mecha extends Shoot {
  readonly length = S.end; private ground: WetGround; private sky: THREE.Mesh; private street = new THREE.Group(); private rain = rain(1500); private bolts = [0, 1, 2, 3, 4].map(i => new Bolt(i % 2 ? '#9ad8ff' : '#d8f0ff', i < 2 ? 7 : 5)); private arcs = [0, 1, 2, 3, 4, 5, 6].map(i => new Bolt(i % 3 ? '#6ac8ff' : '#ff9ae0', 5, 9)); private sparks: Swarm; private steam: Haze; private ring = ring('#9ad8ff'); private lamp1 = glow(2.6, 2.6, 'void main(){float r=length(q);gl_FragColor=vec4(vec3(1.5,1.35,1.)*(pow(max(0.,1.-r),3.)*.9+smoothstep(.16,.02,r)*1.6+smoothstep(.03,.0,abs(q.y))*pow(max(0.,1.-abs(q.x)),3.)*.5)*k,1.);}'); private a = new V(); private b = new V();
  static async load(e: Engine) { return new Mecha(e, await Shoot.cast('lola-volta')); }
  private constructor(e: Engine, man: FighterModel) {
    super(e, man, '#070d16', '#122434', .022); const s = this.scene, R = rng(606), r = (a: number, b: number) => a + R() * (b - a);
    this.name = nameplate([{ s: 'MECHA', px: 480, x: 540, y: 290, fill: ['#ffffff', '#c8ecff', '#5ab8f0'], rim: '#12324a', drop: '#04080e' }, { s: 'LOLA', px: 520, x: 1500, y: 280, fill: ['#ffe0ee', '#ff8ab8', '#d8386a'], rim: '#3a0f24', drop: '#04080e', k: .9 }]);
    this.sky = panorama(90, 80, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); [[0, '#070d16'], [.4, '#14283a'], [.75, '#2a4c5e'], [1, '#4a6a70']].forEach(([a, c]) => q.addColorStop(a as number, c as string)); g.fillStyle = q; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) { const x = R() * w, y = h * Math.pow(R(), .8) * .8, a = w * r(.012, .05), b = h * r(.02, .07); g.globalAlpha = r(.12, .4); g.fillStyle = '#0a141e'; g.beginPath(); g.ellipse(x, y + b * .5, a, b, 0, 0, 7); g.fill(); g.fillStyle = R() < .3 ? '#5a7a8c' : '#30505f'; g.beginPath(); g.ellipse(x, y - b * .15, a * .9, b * .55, 0, 0, 7); g.fill(); } g.globalAlpha = 1; strokes(g, w, h, 160, ['#0c1822', '#3a5a6a', '#22384a'], 12, .06, .03);
      for (const [n, c, lo, hi] of [[90, '#1c3444', .8, .93], [64, '#0e1c28', .87, .96]] as const) for (let i = 0; i < n; i++) { const x = i / n * w, t = h * r(lo, hi), W = w / n * r(.7, 1.2); g.fillStyle = c; g.fillRect(x, t, W, h - t); for (let k = 0; k < 9; k++) if (R() < .4) { g.fillStyle = R() < .7 ? '#ffcf7a' : '#ff7ab0'; g.globalAlpha = .75; g.fillRect(x + R() * W * .85, t + 6 + R() * (h - t), 4, 5); g.globalAlpha = 1; } } }); s.add(this.sky);
    this.ground = new WetGround(new THREE.PlaneGeometry(150, 150).rotateX(-Math.PI / 2), null, 2.2, { color: '#30404a' }); s.add(this.ground.mesh);

    // a road with too many wires over it
    const dark = paint({ color: '#5a4a40' }), iron = paint({ color: '#56646a', roughness: .5 }), geo = new THREE.CylinderGeometry(.13, .19, 9.5, 10), lines: number[] = [], posts: [number, number][] = [[-5, 3], [-5.4, -8], [-5.8, -20], [6, -3], [6.4, -14], [6.8, -27]];
    for (const [x, z] of posts) { const g = new THREE.Group(), p = new THREE.Mesh(geo, dark), arm = new THREE.Mesh(new THREE.BoxGeometry(2.5, .15, .15), dark), arm2 = arm.clone(), can = new THREE.Mesh(new THREE.CylinderGeometry(.36, .36, .95, 14), iron); p.position.y = 4.75; arm.position.y = 8.7; arm2.position.y = 7.9; arm2.scale.x = .75; can.position.set(.55, 6.8, 0); g.add(p, arm, arm2, can); g.position.set(x, 0, z); g.rotation.z = r(-.05, .05); g.traverse(o => { o.castShadow = true; }); this.street.add(g); }
    const wire = (a: THREE.Vector3, b: THREE.Vector3, sag: number) => { let p = a; for (let i = 1; i <= 14; i++) { const k = i / 14, q = new V().lerpVectors(a, b, k); q.y -= sag * 4 * k * (1 - k); lines.push(p.x, p.y, p.z, q.x, q.y, q.z); p = q; } };
    for (const [i, j] of [[0, 1], [1, 2], [3, 4], [4, 5], [0, 3], [1, 4], [2, 5]]) for (let k = 0; k < 8; k++) wire(new V(posts[i][0] + r(-1.2, 1.2), r(7.2, 8.8), posts[i][1]), new V(posts[j][0] + r(-1.2, 1.2), r(7.2, 8.8), posts[j][1]), r(.4, 1.7));
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)); this.street.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#05090d' })));
    const kerb = new THREE.Mesh(new THREE.BoxGeometry(.4, .3, 70), paint({ color: '#7a7a70' })); kerb.position.set(-3.9, .1, -15); const kerb2 = kerb.clone(); kerb2.position.x = 4.7; const dash = new THREE.InstancedMesh(new THREE.PlaneGeometry(.16, 2.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#8a8450' }), 10), m = new THREE.Matrix4(); for (let i = 0; i < 10; i++) dash.setMatrixAt(i, m.makeTranslation(.4, .015, 4 - i * 4.4)); this.street.add(kerb, kerb2, dash); s.add(this.street, this.rain, this.ring, this.lamp1);

    const F: Flight[] = []; for (let i = 0; i < 260; i++) { const a = R() * 6.3, v = r(1.5, 8); F.push({ t: 0, p: new V(r(-.4, .4), r(.6, 2.2), r(-.4, .4)), v: new V(Math.cos(a) * v, r(1, 8), Math.sin(a) * v), a: new V(9, 5, 7), s: r(.5, 1.5), w: R() * 6 }); } const sp = new THREE.InstancedMesh(new THREE.BoxGeometry(.018, .08, .018), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.6, 1.6) }), F.length); this.sparks = new Swarm(sp, F, 13, () => .02); s.add(sp);
    this.steam = new Haze(Array.from({ length: 60 }, (_, i) => { const a = i * 2.4; return { p: new V(Math.cos(a) * r(.3, 1.2), r(0, .7), Math.sin(a) * r(.3, 1.2)), v: new V(Math.cos(a) * r(1, 4), r(.4, 2.4), Math.sin(a) * r(1, 4)), t: r(0, .4), s: r(.5, 1.6), life: r(.9, 1.9) }; }), '#a8ccdc', '#2c4a5e', .4); s.add(this.steam.mesh); for (const b of [...this.bolts, ...this.arcs]) s.add(b.mesh); this.ready();
  }
  /** lightning n, from the clouds to a point; dark between flashes */
  private strike(i: number, x: number, y: number, z: number, on: boolean, wide = .16, from = 26) { const m = this.bolts[i].mesh; m.visible = on; if (on) this.bolts[i].set(this.a.set(x + Math.sin(i * 7 + 2) * 6, from, z + Math.cos(i * 5) * 3), this.b.set(x, y, z), Math.floor(this.t * 22) + i * 31, this.e.cam.position, wide, .16); }
  /** small ones, crawling over the body */
  private crawl(n: number, x: number, z: number, lo: number, hi: number, r: number, wide = .02) { const f = Math.floor(this.t * 18); this.arcs.forEach((b, i) => { b.mesh.visible = i < n; if (i >= n) return; const R = rng((f * 15485863 + i * 32452843 + 5) % 2147483646 + 1), g = R() * 6.3, h = g + (R() - .5) * 2.4; b.set(this.a.set(x + Math.cos(g) * r, mix(lo, hi, R()), z + Math.sin(g) * r), this.b.set(x + Math.cos(h) * r * 1.15, mix(lo, hi, R()), z + Math.sin(h) * r * 1.15), f + i * 17, this.e.cam.position, wide, .2); }); }

  protected take(t: number) {
    const u = this.e.post.u, tall = this.tall, k = t - S.hero; this.once('key', .5, () => this.sfx('f.lola-volta.film.engine')); this.once('horn', S.road + .1, () => this.sfx('f.lola-volta.film.horn', .8));
    this.once('strike', S.strike, () => { this.sfx('super.film.boom', .8); this.sfx('f.lola-volta.film.lightning'); this.jolt(.26, .26); }); this.beats('lock', LOCK, i => { this.sfx('f.lola-volta.film.armor', .9, .86 + i * .07); this.jolt(.08 + i * .012, .05); }); this.once('mecha', S.rise, () => this.sfx('f.lola-volta.film.rise')); this.once('hero', S.hero, () => { this.sfx('f.lola-volta.film.stomp'); this.jolt(.2, .16); }); this.once('name', S.hero + .5, () => { this.sfx('super.film.title'); this.jolt(.15, .12); });
    const day = t >= S.road; this.street.visible = this.ground.mesh.visible = this.sky.visible = day; this.rain.visible = day; this.rain.material.uniforms.t.value = t; this.rain.material.uniforms.k.value = .5; this.bolts.forEach(b => { b.mesh.visible = false; }); this.arcs.forEach(b => { b.mesh.visible = false; }); this.ring.visible = false; this.lamp1.visible = false; this.sparks.mesh.visible = t >= S.strike && t < S.feet || t >= S.feet && t < S.eye; this.steam.mesh.visible = t >= S.strike && t < S.rise; this.sparks.mesh.count = t < S.feet ? 260 : 80; this.hide = null; this.impact(S.strike, .9);
    const far = (n: number) => { const q = Math.sin(t * 5.1 + n * 2) + Math.sin(t * 13.7 + n); return Math.max(0, q - 1.1) * 1.4; }, sky = far(1), M = this.sky as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; M.material.color.setScalar(1 + sky * .7);

    if (t < S.road) {                                                                    // she turns the key
      const p = at(t, 0, S.road), on = soft(at(t, .72, .86)); this.hide = /^(Shield|Roof|Post)/; this.pose('Idle', .1, 0, 0, 0, -.62, .12 - .2 * soft(at(t, .8, 1.05)), .42 * soft(at(t, .75, 1.05))); const f = this.eyes, fl = on * (t < .95 ? .6 + .4 * Math.sin(t * 90) : 1);
      this.light({ hemi: [.12, '#3a6a8a', '#141020'], rim: [2.4 + sky * 5, '#7ac8f0', 3, 3, -2.4, 0, 1.5, 0], key: [.35 + sky * 1.4, '#8ab8d8', -3, 3, 3, 0, 1.4, 0], lamp: [1.3 * fl, '#5ae0ff', f.x - .25, f.y - .42, f.z + .5, 2.6] });
      this.shot(f.x + mix(-.3, -.12, soft(p)), f.y + mix(-.16, -.1, p), f.z + mix(1.15, .86, out(p, 2)), f.x + .0, f.y + .02, f.z, 33, mix(-.06, .02, p));
    } else if (t < S.strike) {                                                           // the only thing on the road
      const p = at(t, S.road, S.strike), h = soft(p), z = mix(-4.5, 1.2, out(p, 1.5)); this.pose('Idle', (t * 1.4) % 1.3, 0, 0, z, .12); this.light({ hemi: [.7 + sky, '#5a8aa8', '#1a2430'], key: [.9 + sky * 3, '#a8d0e8', -5, 9, -8, 0, 1, 0], rim: [2.6, '#7ac8f0', 5, 5, -9, 0, 1, 0], front: [3, '#ffe0a0', 0, 1, z + 1.8, 8] });
      this.lamp1.visible = true; this.lamp1.position.set(.12, .96, z + .92); this.lamp1.quaternion.copy(this.e.cam.quaternion); this.lamp1.scale.setScalar(1); this.lamp1.material.uniforms.k.value = .5; this.strike(2, -14, 2, -34, sky > .5, .3); this.crawl(p > .75 ? 3 : 0, 0, z, .6, 2.3, .9, .012);
      this.shot(mix(-1.8, -1.1, h), mix(.34, .5, h), mix(4.6, 3.6, h), mix(.3, .1, h), mix(1.7, 1.9, h), -2, mix(52, 60, h), mix(.06, -.03, h));
    } else if (t < S.feet) {                                                             // it was only a matter of time
      const q = t - S.strike; this.pose('MechaLola', .04 + q * .5, 0, 0, 0, .4); this.light({ hemi: [1, '#8ac8f0', '#2a3a50'], key: [4 * Math.exp(-q * 3) + .8, '#d0ecff', 0, 9, 2, 0, 0, 0], rim: [4, '#7ac8f0', 4, 5, -7, 0, 1, 0] }); this.strike(0, 0, 2.15, 0, q < .1 || q > .16 && q < .3 || q > .38, .3); this.strike(1, .2, 2.1, 0, q < .22, .14); this.crawl(7, 0, 0, .2, 2.3, 1, .022); this.sparks.at(q); this.steam.at(q); this.shake = Math.max(this.shake, .04);
      this.ring.visible = true; this.ring.rotation.x = -Math.PI / 2; this.ring.position.set(0, .05, 0); this.ring.scale.setScalar(.4 + out(at(q, 0, .5)) * 8); this.ring.material.uniforms.k.value = 1.6 * (1 - at(q, 0, .5)); this.ring.material.uniforms.t.value = t; this.shot(mix(-2.6, -2.3, q * 2), .5, 5.6 + q * .8, .2, 2.5, -1, 58, -.05);
    } else if (t < S.rise) {                                                             // wheels turn into feet
      const p = at(t, S.feet, S.rise); this.pose('MechaLola', mix(.42, .72, p), 0, 0, 0, .55); this.light({ hemi: [.75 + sky, '#6a9ab8', '#1a2430'], key: [2.6, '#c8e4f4', -3, 4, 6, 0, .6, 0], rim: [5, '#ff8ab0', 4, 3, -5, 0, .6, 0], lamp: [1.6 + Math.sin(t * 60), '#7ad8ff', .6, .5, 1.4, 5] }); this.crawl(5, 0, 0, .05, 1.2, .95, .014); this.steam.at(t - LOCK[0]); this.sparks.at(t - LOCK[t >= LOCK[1] ? 1 : 0]);
      this.shot(mix(1.7, 1.3, p), mix(.24, .4, p), mix(2.7, 2.3, p), mix(.3, .1, p), mix(.32, .85, soft(p)), 0, 52, mix(.09, -.04, p));
    } else if (t < S.eye) {                                                              // up, and up
      const p = at(t, S.rise, S.eye), n = t < LOCK[2] ? mix(.74, .88, at(t, S.rise, LOCK[2])) : t < LOCK[3] ? mix(.88, 1.06, at(t, LOCK[2], LOCK[3])) : mix(1.06, 1.55, at(t, LOCK[3], S.eye)); this.pose('MechaLola', n, 0, 0, 0, mix(-.45, -.15, p)); this.light({ hemi: [.75 + sky, '#6a9ab8', '#1a2430'], key: [2.4, '#c8e4f4', 4, 5, 6, 0, 1.4, 0], rim: [6, '#6ac8ff', -4, 5, -5, 0, 1.6, 0], front: [6, '#ff7ab0', 3, 2, -3, 14] });
      this.crawl(6, 0, 0, .4, 3.1, 1.25, .018); this.strike(3, -8, 0, -22, sky > .4, .24); const l = t >= LOCK[4] ? 4 : t >= LOCK[3] ? 3 : 2; this.sparks.at(t - LOCK[l]); const h = soft(p); this.shot(mix(-1.5, -.8, h), mix(.7, .3, h), mix(3.5, 4.5, h), 0, mix(1.35, 2.05, h), 0, mix(48, 56, h), mix(-.09, .03, h)); u.lines.value = Math.max(u.lines.value, .05 * this.fx);
    } else if (t < S.hero) {                                                             // she's still doing the driving
      const p = at(t, S.eye, S.hero), on = at(t, S.eye + .1, S.eye + .16); this.pose('MechaIdle', .1, 0, 0, 0, .1, .04 - .16 * soft(p), 0); const f = this.eyes; this.light({ hemi: [.3, '#5a8aa8', '#1a1420'], key: [1.6 * on, '#ffd8a8', 1.4, 2.2, 5, 0, 1.8, 0], rim: [4.4, '#6ac8ff', -4, 4, -3, 0, 1.6, 0], lamp: [1.1 * on, '#5ae0ff', f.x, f.y - .5, f.z + .7, 3] }); this.crawl(3, 0, 0, 1.2, 3, 1.2, .01);
      this.shot(f.x + mix(.22, .06, p), f.y - .16, f.z + mix(1.75, 1.2, out(p, 2)), f.x, f.y + mix(.12, .02, p), f.z, 40, mix(.06, -.02, p));
    } else {                                                                             // Mecha Lola
      const p = at(t, S.hero, S.end), x = tall ? 0 : -1.25, z = 0, o = out(at(k, 0, .9)), f = (i: number) => { const q = (k * 1.9 + i * .37) % 1; return k > i * .12 && (q < .1 || q > .16 && q < .24); }; this.pose('MechaVictory', mix(.05, 1.1, at(k, 0, 1.7)), x, 0, z, .28); const fl = [0, 1, 2, 3, 4].some(f) ? 1 : 0; M.material.color.setScalar(1 + fl * .6);
      this.light({ hemi: [.85 + fl * .35, '#6a9ab8', '#2a2030'], key: [5, '#ffe6cc', 3, 3.4, 8, x, 1.5, z], rim: [7, '#6ac8ff', -4, 5, -5, x, 1.6, z], front: [12, '#ff6aa8', 3, 2.4, -4, 18] }); this.strike(0, x - 5, 0, -10, f(0), .2); this.strike(1, x + 6.5, 0, -12, f(1), .24); this.strike(2, x + 2.4, 0, -20, f(2), .3); this.strike(3, x - 11, 0, -20, f(3), .3); this.strike(4, x + 12, 0, -18, f(4), .26); this.crawl(4, x, z, .5, 3.2, 1.3, .013);
      this.shot(x + mix(.2, 1.3, o) - (tall ? 1.1 : 0), mix(.2, .34, o), z + mix(3.5, 4.4, o) + k * .12, x + mix(.1, 1.2, o) - (tall ? 1.1 : 0), mix(2.3, 1.9, o), z, mix(46, 51, o), mix(.09, -.015, o)); u.lines.value = Math.max(u.lines.value, .04 * this.fx * (1 - p)); u.flash.value = Math.max(u.flash.value, .5 * Math.exp(-k * 10)); this.call(S.hero + .5);
    }
    if (this.ground.mesh.visible) this.ground.reflect(this.e.gl, this.scene, this.e.cam);
  }
  dispose() { this.ground.dispose(); super.dispose(); }
}
