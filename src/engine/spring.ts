import * as THREE from 'three';
/** Critically damped follow: eases in and out and never overshoots. `time` is roughly how long it takes to arrive. */
export class Spring {
  v = 0; constructor(public x = 0) {}
  to(goal: number, time: number, dt: number) { const w = 2 / Math.max(1e-4, time / 2.6), a = w * dt, f = 1 / (1 + a + .48 * a * a + .235 * a * a * a), d = this.x - goal, q = (this.v + w * d) * dt; this.v = (this.v - w * q) * f; return this.x = goal + (d + q) * f; }
  set(x: number) { this.x = x; this.v = 0; }
}
export class Spring3 {
  readonly speed = new THREE.Vector3();
  private s = [new Spring(), new Spring(), new Spring()]; readonly at = new THREE.Vector3();
  set(p: THREE.Vector3) { p.toArray().forEach((x, i) => this.s[i].set(x)); this.at.copy(p); }
  /** sets it moving, in metres a second */
  push(x: number, y: number, z: number) { this.s[0].v = x; this.s[1].v = y; this.s[2].v = z; }
  to(p: THREE.Vector3, time: number, dt: number) { this.at.set(this.s[0].to(p.x, time, dt), this.s[1].to(p.y, time, dt), this.s[2].to(p.z, time, dt)); this.speed.set(this.s[0].v, this.s[1].v, this.s[2].v); return this.at; }
}
