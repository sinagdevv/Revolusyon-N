import * as THREE from 'three';

/** How a body keeps its weight. A spring that is solved exactly, so a slow frame never makes it explode. `time` is roughly how long it takes to arrive; damping under 1 swings a little past and settles. */
export interface Pull { xx: number; xv: number; vx: number; vv: number }
export function pull(time: number, damping: number, dt: number, out: Pull = { xx: 1, xv: 0, vx: 0, vv: 1 }): Pull {
  const w = 5.2 / Math.max(1e-3, time), z = Math.min(1, damping), E = Math.exp(-z * w * dt);
  if (z > .999) { out.xx = E * (1 + w * dt); out.xv = E * dt; out.vx = -E * w * w * dt; out.vv = E * (1 - w * dt); return out; }
  const d = w * Math.sqrt(1 - z * z), c = Math.cos(d * dt), s = Math.sin(d * dt) / d; out.xx = E * (c + z * w * s); out.xv = E * s; out.vx = -E * w * w * s; out.vv = E * (c - z * w * s); return out;
}
/** one number with weight */
export class Weight {
  v = 0; private p: Pull = { xx: 1, xv: 0, vx: 0, vv: 1 }; constructor(public x = 0) {}
  to(goal: number, time: number, dt: number, damping = 1) { const p = pull(time, damping, dt, this.p), d = this.x - goal; this.x = goal + d * p.xx + this.v * p.xv; this.v = d * p.vx + this.v * p.vv; return this.x; }
  set(x: number) { this.x = x; this.v = 0; return x; }
}
const E = new THREE.Quaternion(), D = new THREE.Vector3();
/** one joint with weight: follows a rotation and keeps its speed when the goal suddenly changes */
export class Swing {
  readonly q = new THREE.Quaternion(); private v = new THREE.Vector3();
  set(q: THREE.Quaternion) { this.q.copy(q); this.v.set(0, 0, 0); }
  to(goal: THREE.Quaternion, p: Pull) {
    E.copy(goal).invert().premultiply(this.q); if (E.w < 0) E.set(-E.x, -E.y, -E.z, -E.w); const s = Math.hypot(E.x, E.y, E.z), k = s < 1e-7 ? 2 : 2 * Math.atan2(s, E.w) / s; D.set(E.x * k, E.y * k, E.z * k);
    const { v } = this, x = D.x * p.xx + v.x * p.xv, y = D.y * p.xx + v.y * p.xv, z = D.z * p.xx + v.z * p.xv; v.set(D.x * p.vx + v.x * p.vv, D.y * p.vx + v.y * p.vv, D.z * p.vx + v.z * p.vv);
    const a = Math.hypot(x, y, z), h = a < 1e-7 ? .5 : Math.sin(a / 2) / a; E.set(x * h, y * h, z * h, Math.cos(a / 2)); return this.q.copy(goal).premultiply(E).normalize();
  }
}

/** Something a body has been told to do, placed on the show's clock. `time` and `lead` are filled in by `flow`. */
export interface Cue { i: number; kind: 'pose' | 'hurt' | 'own'; /** how sharp the pose is */ k?: number; /** the most it may start ahead, in seconds */ early?: number; time?: number; lead?: number; follow?: number; from?: number; /** how long the clip itself takes to reach its blow */ natural?: number }
export type Timed = [at: number, fn: () => void, cue?: Cue];
/** the moment a pose of sharpness k reads as reached, counted from when it was asked for */
export const reach = (k: number) => 2.3 / k;
/** Gives every pose its in-between frames. The moments that matter (when a pose is reached, when a blow lands) stay where they are; a body only starts moving towards them sooner, at the earliest halfway through the pose before. Nobody sees a hit coming: whatever follows one starts after it. */
export function flow(q: Timed[]) {
  for (const i of [0, 1]) {
    const mine = q.map((e, n) => [e, n] as const).filter(([e]) => e[2]?.i === i).sort((a, b) => a[0][0] - b[0][0] || a[1] - b[1]).map(([e]) => e); let there = 0, free = 0;
    for (const e of mine) {
      const c = e[2]!, t = e[0];
      if (c.kind === 'hurt') { there = t + .07; free = t + .05; }
      else if (c.kind === 'pose') { const k = c.k!, at = Math.max(t, t + reach(k) - .012), want = c.early ?? (k >= 60 ? .17 : k > 20 ? .21 : .3), s = Math.min(t, Math.max(at - want, (there + t) / 2)); c.time = Math.max(.07, (at - s) / .75); e[0] = Math.max(0, s); there = t + reach(k); }
      else { const hit = t + c.lead!, want = Math.max(c.lead!, Math.min(.42, (c.natural ?? 0) * .85)), s = Math.min(t, Math.max(free, hit - want, 0)); c.from = (c.from ?? 0) * c.lead! / (hit - s); c.lead = hit - s; e[0] = s; free = hit + (c.follow ?? 0); }
    }
  }
  return q;
}

const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3(), at = new THREE.Vector3(), ax = new THREE.Vector3(), P = new THREE.Quaternion(), W = new THREE.Quaternion(), R = new THREE.Quaternion(), F = new THREE.Quaternion(), N = new THREE.Quaternion();
const turn = (o: THREE.Object3D, r: THREE.Quaternion) => { o.parent!.getWorldQuaternion(P); o.getWorldQuaternion(W); o.quaternion.copy(P.invert().multiply(N.copy(r).multiply(W))); o.updateMatrixWorld(true); };
/** Bends a leg so its foot stands at `to`, without turning the foot. `side` is where the knee's hinge points when the leg is straight. */
export function stand(thigh: THREE.Object3D, shin: THREE.Object3D, foot: THREE.Object3D, to: THREE.Vector3, side: THREE.Vector3) {
  foot.getWorldQuaternion(F); a.setFromMatrixPosition(thigh.matrixWorld); b.setFromMatrixPosition(shin.matrixWorld); c.setFromMatrixPosition(foot.matrixWorld); ab.subVectors(b, a); ac.subVectors(c, a); at.subVectors(to, a);
  const u = ab.length(), l = c.distanceTo(b), d = Math.min((u + l) * .998, Math.max(Math.abs(u - l) + .02, at.length())), acos = (x: number) => Math.acos(Math.max(-1, Math.min(1, x)));
  const h0 = ab.angleTo(ac), k0 = acos((u * u + l * l - ac.lengthSq()) / (2 * u * l)), h1 = acos((u * u + d * d - l * l) / (2 * u * d)), k1 = acos((u * u + l * l - d * d) / (2 * u * l));
  ax.crossVectors(ac, ab); if (ax.lengthSq() < 1e-6 * u * u * u * u) ax.copy(side); ax.normalize(); turn(thigh, R.setFromAxisAngle(ax, h1 - h0)); turn(shin, R.setFromAxisAngle(ax, k1 - k0));
  c.setFromMatrixPosition(foot.matrixWorld).sub(a).normalize(); turn(thigh, R.setFromUnitVectors(c, at.normalize())); shin.getWorldQuaternion(P); foot.quaternion.copy(P.invert().multiply(F)); foot.updateMatrixWorld(true);
}
