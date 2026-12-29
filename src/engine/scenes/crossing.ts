import * as THREE from 'three';
import type { Engine, Stage } from '../engine';
import { loadModel } from '../assets';
import { paint, tex, rng } from '../paint';
import { GLOW, WetGround } from '../ground';
import { Shards } from './shards';
import { signSheets, fontsReady, face, fit } from '../sheets';
import { Crowd } from './crowd';
import { Lights } from './roads';
import { glowMat, Traffic } from './traffic';

export type SignId = 'options' | 'start';
const H = .8660254, clamp = THREE.MathUtils.clamp, smooth = (t: number) => t * t * (3 - 2 * t);
const ADS: [string, string, string, string][] = [
  ['SUGA-ROLL', 'Isang spin pa, uuwi na ako.', '#c8281e', '#ffd76a'], ['MARITES', 'Hindi ako tsismosa. Updated lang.', '#5a2f8a', '#ffc0e0'], ['BOY BAKAL', 'Overtime na naman.', '#d8641e', '#fff0c0'],
  ['LOLA VOLTA', 'Kaliwa ang signal, kanan ang liko.', '#c2476a', '#fff3d6'], ['MAYOR BULSA', 'APPROVED!', '#12407a', '#ffd23c'], ['HUSS!', 'Sabay ang suntok.', '#0f1520', '#ff5a47'],
];

/** The main page: a crowded crossing at dusk whose signs are the menu. */
export class Crossing implements Stage {
  readonly scene = new THREE.Scene(); private ground!: WetGround; private traffic!: Traffic; private crowd!: Crowd; private signs = {} as Record<SignId, THREE.Mesh>; private lvl = { options: 0, start: 0 }; private box = {} as Record<SignId, THREE.Vector3[]>;
  private shutter!: THREE.Object3D; private shards!: Shards; private door = new THREE.Vector3(); private train!: THREE.Object3D; private title!: THREE.Mesh; private ad!: { t: THREE.CanvasTexture; g: CanvasRenderingContext2D; i: number }; private neonLight = new THREE.PointLight('#ff3a2c', 60, 22, 1.6); private own: { dispose(): void }[] = [];
  private smoke!: THREE.InstancedMesh; private puffs: { x: number; z: number; a: number; s: number }[] = [];
  hover: SignId | null = null; private pointer = new THREE.Vector2(); private lean = new THREE.Vector2(); private clock = 0; private intro = 0; private diveT = -1; private diveEnd?: () => void; private path!: THREE.CatmullRomCurve3; private look = new THREE.Vector3(0, 6.4, -10); private from = new THREE.Vector3(); private fromLook = new THREE.Vector3(); private dead = false;

  static async load(e: Engine) { const [city, traf, folk] = await Promise.all([loadModel('/models/scenes/crossing.glb'), loadModel('/models/scenes/traffic.glb'), loadModel('/models/scenes/people.glb'), fontsReady()]); return new Crossing(e, city.scene, traf.scene, folk.scene); }
  private constructor(private e: Engine, city: THREE.Group, traf: THREE.Group, folk: THREE.Group) {
    const s = this.scene; s.background = new THREE.Color('#43696b'); s.fog = new THREE.FogExp2('#35545c', .0078); const sky = paintedSky(); this.own.push(sky.geometry, sky.material as THREE.Material, (sky.material as THREE.MeshBasicMaterial).map!); s.add(sky);
    const { h, v } = signSheets(), wall = paint({ vertexColors: true }), root = city.clone(), G = (k: number, o = {}) => { const m = glowMat(k, o); this.own.push(m); return m; }; this.own.push(wall);
    const lit: Record<string, () => THREE.Material> = { glow: () => G(1.5), signsH: () => G(1.05, { map: h }), signsV: () => G(1.35, { map: v }), title: () => G(1.5), sign_options: () => G(1.2), sign_start: () => G(1), train: () => G(.62), screen: () => { const g = document.createElement('canvas'); g.width = 1024; g.height = 512; const t = new THREE.CanvasTexture(g); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; this.ad = { t, g: g.getContext('2d')!, i: -1 }; this.own.push(t); return G(1.25, { map: t }); } };
    root.traverse(o => {
      const m = o as THREE.Mesh; if (!m.isMesh) return; o.userData.shared = true; const l = lit[m.name];
      if (l) { m.material = l(); m.layers.enable(GLOW); } else { m.material = wall; m.receiveShadow = true; m.castShadow = m.name !== 'wires'; }
    });
    s.add(root); const get = (n: string) => root.getObjectByName(n) as THREE.Mesh; this.signs = { options: get('sign_options'), start: get('sign_start') }; this.title = get('title'); this.train = get('train');
    const sh = get('shutter'), b = new THREE.Box3().setFromObject(sh); this.shutter = sh; this.shards = new Shards(b); this.own.push(this.shards); s.add(this.shards.mesh); b.getCenter(this.door);
    for (const k of Object.keys(this.signs) as SignId[]) { const q = new THREE.Box3().setFromObject(this.signs[k]); this.box[k] = [0, 1, 2, 3, 4, 5, 6, 7].map(i => new THREE.Vector3(i & 1 ? q.max.x : q.min.x, i & 2 ? q.max.y : q.min.y, i & 4 ? q.max.z : q.min.z)); }

    this.ground = new WetGround(new THREE.PlaneGeometry(190, 150).rotateX(-Math.PI / 2).translate(0, 0, -25), asphalt()); s.add(this.ground.mesh);
    // light: cold sky, last warm sun from the left, shops and neon
    s.add(new THREE.HemisphereLight('#86aebc', '#4a2c30', .8)); const sun = new THREE.DirectionalLight('#ffa87c', 2.9); sun.position.set(-46, 38, 30); sun.target.position.set(0, 0, -14); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 42, bottom: -42, near: 5, far: 150 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .12; s.add(sun, sun.target);
    this.neonLight.position.set(0, 5, -11); s.add(this.neonLight); for (const [c, i, x, y, z] of [['#ffb060', 60, -22, 3.4, -5], ['#ffb060', 60, 23, 3.4, -5], ['#ff8a4a', 50, -16, 5, -24], ['#ff8a4a', 50, 16, 5, -24], ['#6fc8ff', 45, 0, 15, -9]] as const) { const p = new THREE.PointLight(c, i, 24, 1.5); p.position.set(x, y, z); s.add(p); }

    const parts = new Map<string, THREE.Mesh>(); traf.traverse(o => { if ((o as THREE.Mesh).isMesh) parts.set(o.name, o as THREE.Mesh); });
    this.traffic = new Traffic(parts); s.add(this.traffic.group);
    const q = e.settings.quality; this.crowd = new Crowd(folk, q === 'low' ? 130 : q === 'medium' ? 240 : 360); s.add(this.crowd.group);

    // barbecue smoke over the stalls
    const st = tex(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,225,200,.5)'); r.addColorStop(.5, 'rgba(230,200,200,.18)'); r.addColorStop(1, 'rgba(220,200,210,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }), sm = new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false }); this.own.push(st, sm);
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) for (let k = 0; k < 7; k++) this.puffs.push({ x: sx * (23 + i * 9.5), z: -7.6, a: (k + i * .3) / 7, s: .7 + k % 3 * .25 }); this.smoke = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), sm, this.puffs.length); this.smoke.frustumCulled = false; this.smoke.renderOrder = 5; s.add(this.smoke);

    // the far part runs down the middle of the right-hand road, between its two lanes
    this.path = new THREE.CatmullRomCurve3([[0, 20.5, 31], [1, 15, 17], [6.5, 8, 2], [12.75, 4.8, -9.25], [18.75, 3, -19.64], [26.25, 2.3, -32.63], [34.75, 2, -47.35], [39.25, 1.8, -55.15]].map(p => new THREE.Vector3(...p)));
    addEventListener('pointermove', this.onMove, { passive: true }); e.post.reset(.3, 320, 110, e.cam); this.intro = e.settings.reducedMotion ? 1 : 0; this.drawAd(0);
  }
  private onMove = (e: PointerEvent) => { this.pointer.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); };
  private drawAd(i: number) {
    const { g, t } = this.ad, [a, b, bg, fg] = ADS[i], f = face(), w = 1024, h = 512; this.ad.i = i; g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.globalAlpha = .16; for (let k = 0; k < 18; k++) { g.beginPath(); g.moveTo(w * .5, h * .46); g.arc(w * .5, h * .46, 800, k * .349, k * .349 + .17); g.fill(); }
    g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, a, p => `400 ${p}px ${f}`, 290, 900); g.fillStyle = '#0a0f1c'; g.fillText(a, w / 2 + 10, h * .44 + 10); g.fillStyle = fg; g.fillText(a, w / 2, h * .44); fit(g, b, p => `400 ${p}px ${f}`, 84, 880); g.fillText(b, w / 2, h * .82);
    g.fillStyle = 'rgba(0,0,0,.2)'; for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2); t.needsUpdate = true;
  }
  readonly lights = new Lights();
  /** Screen rectangle of a sign in CSS pixels, or null when it is behind the camera. */
  rect(id: SignId, w: number, h: number) {
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9; const v = new THREE.Vector3(); for (const p of this.box[id]) { v.copy(p).project(this.e.cam); if (v.z > 1) return null; const x = (v.x * .5 + .5) * w, y = (.5 - v.y * .5) * h; a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y); } return { x: a, y: b, w: c - a, h: d - b };
  }
  private opt = 0; private optV = 0; private optAt = 0; private optOn = false; private optPos = new THREE.Vector3(); private optLook = new THREE.Vector3();
  /** 0 at the menu, 1 at the OPTIONS sign. The options panel rides on this same number, so the two can't drift apart */
  get optionsView() { return this.opt; }
  /** glide to the OPTIONS sign, or back to the menu view; may be reversed halfway */
  focusOptions(on: boolean) { this.optOn = on; this.hover = on ? 'options' : null; if (this.e.settings.reducedMotion) { this.opt = on ? 1 : 0; this.optV = 0; } }
  /** false while the next scene is still loading: the dive then glides on down the street instead of fading out */
  nextReady = true;
  get diving() { return this.diveT >= 0; }
  /** The shutter shatters, then the camera drops out of the blast and follows the jeepneys down the side street. */
  dive(done: () => void) { if (this.diving) return; this.diveT = 0; this.diveEnd = done; this.from.copy(this.e.cam.position); this.fromLook.copy(this.look); this.hover = 'start'; if (this.e.settings.reducedMotion) this.diveT = 5.2; }
  update(dt: number, t: number) {
    const { e } = this, cam = e.cam, set = e.settings, still = set.reducedMotion; this.clock += dt; this.intro = Math.min(1, this.intro + dt / 3.4);
    // lights: cars, side streets, then everyone walks
    const go = this.lights.step(dt, this.traffic.busy, this.crowd.people.onRoad); this.traffic.update(dt, go); this.crowd.update(dt, this.lights.mayStart, typeof e.settings.crowd === 'number' ? e.settings.crowd : 1);
    this.train.position.x = ((this.clock * 15 + 60) % 420) - 210; const ai = Math.floor(this.clock / 4.2) % ADS.length; if (ai !== this.ad.i) this.drawAd(ai);
    for (const k of Object.keys(this.signs) as SignId[]) { const L = this.lvl[k] += ((this.hover === k ? 1 : 0) - this.lvl[k]) * Math.min(1, dt * 9), m = this.signs[k].material as THREE.MeshBasicMaterial; if (k === 'start') { const f = still ? 1 : Math.sin(t * 23) * Math.sin(t * 3.1) > .93 ? .5 : 1; m.color.setRGB(4.6, .5, .36).multiplyScalar((.8 + L * .7) * f); this.neonLight.intensity = (60 + 60 * L) * f; } else m.color.setScalar((1.05 + L * .9) * (still ? 1 : Math.sin(t * 29 + 2) * Math.sin(t * 2.3 + 1) > .94 ? .72 : 1 + Math.sin(t * 1.9) * .03)); }
    (this.title.material as THREE.MeshBasicMaterial).color.setScalar(still ? 1.5 : 1.45 + .08 * Math.sin(t * 1.7));
    const o = new THREE.Object3D(); this.smoke.visible = set.particles > .05; this.smoke.count = Math.ceil(this.puffs.length * set.particles); this.puffs.forEach((p, i) => { p.a = (p.a + dt * .16) % 1; o.position.set(p.x + p.a * 1.6 + Math.sin(p.a * 7 + i) * .25, 1.6 + p.a * 5, p.z); o.quaternion.copy(cam.quaternion); o.scale.setScalar(p.s * (.7 + p.a * 3.2) * Math.sin(p.a * Math.PI)); o.updateMatrix(); this.smoke.setMatrixAt(i, o.matrix); }); this.smoke.instanceMatrix.needsUpdate = true;

    // camera: keep every sign in frame on any shape of window, pan slowly, lean with the mouse
    cam.fov = clamp(2 * Math.atan(.88 / cam.aspect) * 57.2958, 48, 82); this.lean.lerp(still ? new THREE.Vector2() : this.pointer, Math.min(1, dt * 2.2)); const m = still ? 0 : 1, i = 1 - Math.pow(1 - this.intro, 3);
    if (this.diveT < 0) {
      cam.position.set((Math.sin(t * .13) * 3.6 + this.lean.x * 1.3) * m, 19.5 + (Math.sin(t * .19 + 1) * .7 - this.lean.y * .7) * m + (1 - i) * 17, 31 + (1 - i) * 12); this.look.set(Math.sin(t * .13 + .5) * 1.5 * m + this.lean.x * .7 * m, 6.6 - (1 - i) * 3, -10); e.post.u.fade.value = still ? 0 : Math.max(0, 1 - this.intro * 4);
      // a critically damped spring: eases in and out, and keeps its speed when reversed
      { const now = performance.now(), dt = Math.min(.2, (now - this.optAt) / 1000); this.optAt = now;   // real time, so a slow frame rate never turns it into slow motion
        const to = this.optOn ? 1 : 0, w = 2 / (this.optOn ? .3 : .25), a = w * dt, f = 1 / (1 + a + .48 * a * a + .235 * a * a * a), d = this.opt - to, q = (this.optV + w * d) * dt; this.optV = (this.optV - w * q) * f; this.opt = clamp(to + (d + q) * f, 0, 1); if (Math.abs(this.opt - to) < .0006) { this.opt = to; this.optV = 0; } }
      if (this.opt > 0) {
        // the sign ends up in the left half of a wide window, or across the top of a tall one, leaving room for the controls
        const b = this.box.options, x = (b[0].x + b[7].x) / 2, y = (b[0].y + b[7].y) / 2, z = b[7].z, tall = cam.aspect < 1, D = tall ? 7.4 / (Math.tan(cam.fov / 114.59) * cam.aspect) : 19, k = this.opt, half = Math.tan(cam.fov / 114.59) * D;
        this.optPos.set(tall ? x : x + half * cam.aspect * .5, tall ? y - half * .76 : y - half * .32, z + D); this.optLook.copy(this.optPos).setZ(z); this.optPos.y += 1.2; this.optPos.x += this.lean.x * .35 * m; this.optPos.y -= this.lean.y * .2 * m;
        cam.position.lerp(this.optPos, k); this.look.lerp(this.optLook, k);
      }
    } else {
      this.diveT += dt; if (!this.nextReady && this.diveT > 4.3) this.diveT -= dt * (1 - .5 * Math.exp((4.3 - this.diveT) * 9)); const T = this.diveT, wait = .5, p = clamp((this.diveT - wait) / 4.6, 0, 1), k = p < .4 ? p * p / .64 : (p - .2) / .8; this.shutter.visible = T < .05; this.shards.at(still ? -1 : T - .05); this.neonLight.color.set('#fff4e4'); this.neonLight.intensity = 90 + 900 * Math.exp(-T * 4);
      const q = this.path.getPointAt(k), n = this.path.getPointAt(Math.min(1, k + .14)), b = smooth(clamp(p / .22, 0, 1)); cam.position.lerpVectors(this.from, q, b); n.y = n.y * .55 + (1 - k) * 1.2; if (k > .86) n.addScaledVector(this.path.getTangentAt(1), (k - .86) * 60); this.look.lerpVectors(this.fromLook, n, smooth(clamp((p - .04) / .3, 0, 1)));
      // the kick: a short shove towards the door and a shake that dies away
      if (!still) { const kick = Math.exp(-T * 5), sh = set.screenFx ? kick : kick * .3; cam.position.x += Math.sin(T * 71) * .5 * sh; cam.position.y += Math.sin(T * 93 + 1) * .4 * sh; cam.position.z -= Math.sin(clamp(T / .5, 0, 1) * Math.PI) * 1.6; }
      e.post.u.zoom.value = set.screenFx ? Math.sin(Math.min(p, .6) * Math.PI) * .07 : 0; e.post.u.fade.value = 0; if (p >= 1 && this.diveEnd) { const f = this.diveEnd; this.diveEnd = undefined; f(); }
    }
    cam.lookAt(this.look); cam.updateProjectionMatrix();
    { const u = e.post.u, on = this.diveT >= 0 && this.diveT < 1.5 && set.screenFx && !still; u.burst.value = on ? this.diveT : -1; if (on) { cam.updateMatrixWorld(); const v = this.look.clone().copy(this.door).project(cam); u.bc.value.set(v.x * .5 + .5, v.y * .5 + .5); } } this.ground.on = set.quality !== 'low'; this.ground.reflect(e.gl, this.scene, cam);
  }
  /** back to the start of the menu, for returning from another screen */
  reset() { this.diveT = -1; this.opt = this.optV = 0; this.optOn = false; this.diveEnd = undefined; this.shutter.visible = true; this.shards.at(-1); this.neonLight.color.set('#ff3a2c'); this.e.post.reset(.3, 320, 110, this.e.cam); this.hover = null; this.intro = this.e.settings.reducedMotion ? 1 : .25; }
  dispose() { if (this.dead) return; this.dead = true; removeEventListener('pointermove', this.onMove); this.traffic.dispose(); this.crowd.dispose(); this.ground.dispose(); this.own.forEach(o => o.dispose()); this.smoke.geometry.dispose(); this.smoke.dispose(); }
}

/** A teal evening sky laid down in long sweeping strokes that curl round one point. */
export function paintedSky() {
  const R = rng(77), w = 2048, h = 1024, cols = ['#2b4b52', '#355b60', '#43696b', '#547a79', '#6a8d88', '#86a49b', '#243f47'];
  const t = tex(w, h, g => {
    const b = g.createLinearGradient(0, 0, 0, h); b.addColorStop(0, '#233f47'); b.addColorStop(.55, '#43696b'); b.addColorStop(1, '#7d9a92'); g.fillStyle = b; g.fillRect(0, 0, w, h); g.lineCap = 'butt';
    const flow = (x: number, y: number) => { const dx = x - w * .42, dy = (y - h * .3) * 1.6, d = Math.hypot(dx, dy); return Math.atan2(dy, dx) + Math.PI / 2 + (1 - Math.exp(-d / 420)) * 1.1 + Math.sin(x * .006 + y * .004) * .35; };
    for (let i = 0; i < 1500; i++) {
      let x = R() * w, y = R() * h; const big = i < 500, n = big ? 26 : 34, k = Math.min(6, Math.max(0, Math.floor(y / h * 4 + R() * 3 - .6))); g.strokeStyle = cols[R() < .12 ? 6 : k]; g.globalAlpha = big ? .55 : .7; g.lineWidth = big ? 14 + R() * 26 : 1.5 + R() * 6;
      g.beginPath(); g.moveTo(x, y); for (let s = 0; s < n; s++) { const a = flow(x, y); x += Math.cos(a) * 11; y += Math.sin(a) * 7; g.lineTo(x, y); } g.stroke();
    }
  });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(230, 230, 200, 48, 1, true, Math.PI * .5, Math.PI), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false })); m.position.set(0, 68, -20); m.renderOrder = -1; return m;
}
/** Road markings, worn paint and patches, drawn from above. */
function asphalt() {
  const X0 = -95, Z0 = -100, W = 190, D = 150, R = rng(31), w = 4096, h = Math.round(w * D / W), k = w / W;
  return tex(w, h, g => {
    g.fillStyle = '#4c5863'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.fillStyle = R() < .5 ? `rgba(20,24,40,${R() * .3})` : `rgba(130,136,150,${R() * .14})`; g.save(); g.translate(R() * w, R() * h); g.rotate(R() * .4 - .2); g.fillRect(0, 0, 30 + R() * 260, 20 + R() * 120); g.restore(); }
    g.setTransform(k, 0, 0, k, -X0 * k, -Z0 * k); const white = 'rgba(236,230,214,.92)', yellow = '#d9a53a';
    const zebra = (cx: number, cz: number, a: number, across: number, len: number) => { g.save(); g.translate(cx, cz); g.rotate(a); g.fillStyle = white; for (let x = -across / 2; x < across / 2; x += 1.25) g.fillRect(x, -len / 2, .68, len); g.restore(); };
    // people walk along the bars: near kerb to the wedge, both side roads, both ends of the main road
    zebra(0, 11.2, 0, 34, 5); zebra(0, -8.2, 0, 15, 4.6); for (const s of [-1, 1]) { zebra(s * 24.5, 4.2, Math.PI / 2, 20.5, 6); zebra(s * 13.6, -10.8, s * Math.PI / 6, 11, 4.6); }
    g.strokeStyle = white; g.lineWidth = .18; g.setLineDash([2.4, 2.4]); for (const z of [-.6, 9.6]) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 30, z); g.lineTo(s * 95, z); g.stroke(); } g.setLineDash([]);
    g.strokeStyle = yellow; g.lineWidth = .22; for (const s of [-1, 1]) { for (const o of [-.18, .18]) { g.beginPath(); g.moveTo(s * 30, 4.4 + o); g.lineTo(s * 95, 4.4 + o); g.stroke(); g.beginPath(); g.moveTo(s * (12.75 + 4) + o, -9.25 - 8 * H); g.lineTo(s * (12.75 + 45) + o, -9.25 - 90 * H); g.stroke(); } g.fillStyle = white; g.fillRect(s * 29 - .3, s < 0 ? 4.8 : -6, .6, 10); }
    g.setTransform(1, 0, 0, 1, 0, 0); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(52,58,74,${.2 + R() * .5})`; g.fillRect(R() * w, R() * h, 2 + R() * 26, 1 + R() * 7); }
  });
}
