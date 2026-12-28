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
  stage: Stage | null = null; t = 0;
  /** measured frame time in ms, smoothed */
  ms = 16; private last = 0; private auto = 1; private calm = 0; private wait = 12e3; private trying = false; private odd = false; private unsub: () => void; private ro: ResizeObserver;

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
    this.gl.shadowMap.enabled = s.shadows && s.quality !== 'low'; this.post.brush = s.quality === 'low' ? 0 : s.quality === 'medium' ? .13 : .16; this.post.samples = s.quality === 'low' || matchMedia('(pointer:coarse)').matches ? 0 : s.quality === 'medium' ? 2 : 4; this.auto = 1; this.size();
  }
  size() {
    const w = Math.max(1, this.canvas.clientWidth), h = Math.max(1, this.canvas.clientHeight), s = this.settings;
    const d = Math.min(devicePixelRatio || 1, PIXELS[s.quality]) * s.scale * this.auto;
    this.gl.setPixelRatio(d); this.gl.setSize(w, h, false); this.post.size(Math.max(2, w * d | 0), Math.max(2, h * d | 0));
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }
  private frame(ts: number) {
    const raw = ts - this.last, dt = Math.min(.1, Math.max(0, raw / 1000)); this.last = ts; this.t += dt;
    if (!this.stage) return;
    this.gl.info.reset(); this.gl.shadowMap.autoUpdate = false; this.gl.shadowMap.needsUpdate = this.odd = !this.odd;   // shadows every other frame
    this.stage.update(dt, this.t); this.post.u.tm.value = this.t % 60; this.post.render(this.stage.scene, this.cam);
    if (raw < 1000) this.adapt(raw);
  }
  /** Trades resolution for smoothness within a second when the machine can't keep up, and now and then tries to go back. */
  private adapt(raw: number) {
    const k = Math.min(1, raw / 350); this.ms += (raw - this.ms) * k; this.calm += raw;
    if (this.ms > 25 && this.auto > .5 && this.calm > 700) {
      if (this.trying) this.wait = Math.min(120e3, this.wait * 2);
      this.trying = false; this.auto = Math.max(.5, this.auto * Math.max(.65, Math.sqrt(18 / this.ms))); this.size(); this.calm = 0; this.ms = 17;
    } else if (this.auto < 1 && this.ms < 18.5 && this.calm > this.wait) { this.trying = true; this.auto = Math.min(1, this.auto * 1.2); this.size(); this.calm = 0; }
  }
  dispose() { this.gl.setAnimationLoop(null); this.unsub(); this.ro.disconnect(); this.stage?.dispose(); this.post.dispose(); this.gl.dispose(); }
}
