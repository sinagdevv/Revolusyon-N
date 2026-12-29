import * as THREE from 'three';
import { Post } from './post';
import { useSettings, type Settings } from '@/state/settings';

/** One screen's 3D world. The engine keeps several alive so the camera can travel between them. */
export interface Stage {
  scene: THREE.Scene;
  update(dt: number, t: number): void;
  dispose(): void;
}
const PIXELS = { low: 1, medium: 1.25, high: 1.5 } as const;

/** Owns the single canvas, camera and frame loop for the whole session. */
export class Engine {
  readonly gl: THREE.WebGLRenderer; readonly cam = new THREE.PerspectiveCamera(44, 1, .1, 200); readonly post: Post;
  /** draws nothing while set, to leave the graphics chip to what covers the canvas */
  paused = false;
  stage: Stage | null = null; t = 0; private wipe = 1; private wipeFor = 1;
  /** measured frame time in ms, smoothed */
  ms = 16; /** scenes are still loading, so slow frames say nothing about this machine */ loading = false; private last = 0; private auto = 1; private calm = 0; private wait = 2e4; private trying = false; private odd = false; private spare = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType }); private unsub: () => void; private ro: ResizeObserver;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.gl.shadowMap.type = THREE.PCFShadowMap; this.gl.info.autoReset = false;
    this.post = new Post(this.gl, 0);
    this.apply(useSettings.getState()); this.unsub = useSettings.subscribe(s => this.apply(s));
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(canvas);
    this.gl.setAnimationLoop(ts => this.frame(ts));
  }
  get settings() { return useSettings.getState(); }
  private apply(s: Settings) {
    this.gl.shadowMap.enabled = s.shadows && s.quality !== 'low'; this.post.brush = s.quality === 'low' ? 0 : s.quality === 'medium' ? .09 : .11; this.post.samples = s.quality === 'low' || matchMedia('(pointer:coarse)').matches ? 0 : s.quality === 'medium' ? 2 : 4; this.auto = 1; this.size();
  }
  /** Hands the screen to another scene: the old picture dissolves in brush strokes while the new one is already moving. `plain`: a bare fade, for two pictures that match */
  swap(to: Stage, seconds = 1, plain = false) { if (this.stage && this.stage !== to) this.brush(seconds, plain); this.stage = to; }
  /** the same brush-stroke wipe without changing stage: call right before changing what a stage shows */
  brush(seconds = 1, plain = false) { const s = this.settings.reducedMotion; this.post.hold(s || plain); this.wipe = 0; this.wipeFor = s ? .3 : seconds; }
  /** draws these parts of a scene once where nobody sees it, so the driver has them ready */
  rehearse(scene: THREE.Scene, parts: THREE.Object3D[]) { const was: [THREE.Object3D, boolean, boolean][] = []; scene.children.forEach(o => { if (!(o as THREE.Light).isLight) { was.push([o, o.visible, o.frustumCulled]); o.visible = parts.includes(o); o.frustumCulled = false; } }); this.post.aim(); this.gl.render(scene, this.cam); this.gl.setRenderTarget(null); was.forEach(([o, v, f]) => { o.visible = v; o.frustumCulled = f; }); }
  /** builds a scene's shaders ahead of time, so its first frame doesn't stutter */
  async warm(scene: THREE.Scene) {
    this.post.aim(); const p = this.gl.compileAsync(scene, this.cam); this.gl.setRenderTarget(null); await p; const seen = new Set<THREE.Texture>(), rest = () => new Promise(r => setTimeout(r, 12));
    scene.traverse(o => { const m = (o as THREE.Mesh).material; for (const q of m ? (Array.isArray(m) ? m : [m]) : []) for (const v of Object.values(q)) if (v instanceof THREE.Texture) seen.add(v); });
    for (const t of seen) { this.gl.initTexture(t); await rest(); }   // one at a time, so the screen that is showing stays smooth
    // then the meshes: drawn once, a few at a time, into a picture nobody sees
    const list: THREE.Object3D[] = [], culled: THREE.Object3D[] = []; scene.traverseVisible(o => { if ((o as THREE.Mesh).isMesh) list.push(o); }); const bg = scene.background; scene.background = null;
    for (const o of list) { o.visible = false; if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } }
    for (let i = 0; i < list.length; i += 4) { const some = list.slice(i, i + 4), up: THREE.Object3D[] = [];   /* `up`: a part that hangs on another mesh only draws while that one is on */ some.forEach(o => { for (let p: THREE.Object3D | null = o; p && p !== scene; p = p.parent) if (!p.visible) { p.visible = true; if (!some.includes(p)) up.push(p); } }); const map = this.gl.shadowMap, was = map.needsUpdate; map.needsUpdate = true; this.post.aim(); this.gl.render(scene, this.cam); this.gl.setRenderTarget(null); map.needsUpdate = was; [...some, ...up].forEach(o => { o.visible = false; }); await rest(); }
    list.forEach(o => { o.visible = true; }); { const map = this.gl.shadowMap, was = map.needsUpdate; map.needsUpdate = true; this.post.aim(); this.gl.render(scene, this.cam); this.gl.setRenderTarget(null); map.needsUpdate = was; }   // once all together: which shadow shaders are needed depends on the order things are drawn in
    culled.forEach(o => { o.frustumCulled = true; }); scene.background = bg;
  }
  /** draws the stage once, screen effects and all, even while paused */
  once() { if (this.stage) { this.gl.shadowMap.needsUpdate = true; this.stage.update(.001, this.t); this.post.render(this.stage.scene, this.cam); } }
  size() {
    const w = Math.max(1, this.canvas.clientWidth), h = Math.max(1, this.canvas.clientHeight), s = this.settings;
    const d = Math.min(devicePixelRatio || 1, PIXELS[s.quality]) * s.scale * this.auto;
    this.gl.setPixelRatio(d); this.gl.setSize(w, h, false); this.post.size(Math.max(2, w * d | 0), Math.max(2, h * d | 0));
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }
  private frame(ts: number) {
    if (ts - this.last < 11.5) return;   // 60 to 75 frames a second is plenty; a 144 Hz screen would otherwise keep the graphics chip flat out
    const raw = ts - this.last, dt = Math.min(.1, Math.max(0, raw / 1000)); this.last = ts; this.t += dt;
    if (!this.stage || this.paused) return;
    this.gl.info.reset(); this.gl.shadowMap.autoUpdate = false; this.gl.shadowMap.needsUpdate = this.odd = !this.odd;   // shadows every other frame
    if (this.wipe < 1) this.wipe = Math.min(1, this.wipe + Math.min(dt, .04) / this.wipeFor); this.post.u.wipe.value = this.wipe; this.stage.update(dt, this.t); this.post.u.tm.value = this.t % 60; this.post.render(this.stage.scene, this.cam);
    if (raw < 1000 && !(this.loading && raw > 45) && this.wipe >= 1) this.adapt(Math.min(raw, 33));   /* a hitch (first-use costs, a tab switch) is not a slow machine: each resize is itself a ~250 ms stall, so only sustained slowness may trigger one */
  }
  /** Trades resolution for smoothness within a second when the machine can't keep up, and now and then tries to go back. */
  private adapt(raw: number) {
    const k = Math.min(1, raw / 350); this.ms += (raw - this.ms) * k; this.calm += raw;
    if (this.ms > 25 && this.auto > .5 && this.calm > 1500) {
      if (this.trying) this.wait = Math.min(120e3, this.wait * 2);
      this.trying = false; this.auto = Math.max(.5, this.auto * Math.max(.65, Math.sqrt(18 / this.ms))); this.size(); this.calm = 0; this.ms = 17;
    } else if (this.auto < 1 && this.ms < 18.5 && this.calm > this.wait) { this.trying = true; this.auto = Math.min(1, this.auto * 1.2); this.size(); this.calm = 0; }
  }
  dispose() { this.gl.setAnimationLoop(null); this.unsub(); this.ro.disconnect(); this.stage?.dispose(); this.post.dispose(); this.spare.dispose(); this.gl.dispose(); }
}
