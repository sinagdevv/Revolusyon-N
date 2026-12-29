import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { flow, reach, stand, Swing, Weight, pull, type Timed } from '@/battle/show/flow';

const go = () => {};
describe('a body with weight', () => {
  it('starts gently, arrives in time and never explodes on a slow frame', () => { const w = new Weight(0), at: number[] = []; for (let i = 0; i < 12; i++) at.push(w.to(1, .15, 1 / 60)); expect(at[0]).toBeLessThan(.25); expect(at[11]).toBeGreaterThan(.95); expect(Math.max(...at)).toBeLessThanOrEqual(1.0001); expect(new Weight(0).to(1, .05, .5)).toBeCloseTo(1, 3); });
  it('keeps its speed when the goal changes half way', () => { const w = new Weight(0); for (let i = 0; i < 4; i++) w.to(1, .15, 1 / 60); const v = w.v, x = w.x; w.to(-1, .15, 1 / 600); expect(w.v).toBeGreaterThan(0); expect(w.v).toBeLessThan(v); expect(w.x).toBeGreaterThan(x); });
  it('gives the same answer in one step or many', () => { const a = new Weight(0), b = new Weight(0); a.to(1, .2, .1, .8); for (let i = 0; i < 10; i++) b.to(1, .2, .01, .8); expect(a.x).toBeCloseTo(b.x, 6); });
  it('turns the short way and settles on the goal', () => { const s = new Swing(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 3), n = new THREE.Quaternion(-q.x, -q.y, -q.z, -q.w); for (let i = 0; i < 60; i++) s.to(n, pull(.1, .8, 1 / 60)); expect(s.q.angleTo(q)).toBeLessThan(1e-3); expect(s.q.length()).toBeCloseTo(1, 6); });
});
describe('in-between frames', () => {
  const pose = (t: number, k: number, i = 0): Timed => [t, go, { i, kind: 'pose', k }];
  it('starts a pose early and reaches it when it always did', () => { const [a, b] = flow([pose(.1, 40), pose(.6, 90)]); expect(b[0]).toBeLessThan(.6); expect(b[0]).toBeGreaterThan(a[0]); expect(b[0] + b[2]!.time! * .75).toBeCloseTo(.6 + reach(90) - .012, 5); });
  it('leaves room for the pose before', () => { const [a, b] = flow([pose(.5, 110), pose(.6, 110)]); expect(b[0]).toBeGreaterThan(.5 + reach(110)); expect(a[0]).toBeLessThan(b[0]); });
  it('never sees a hit coming', () => { const q: Timed[] = [[.5, go, { i: 0, kind: 'hurt' }], pose(.54, 40)]; flow(q); expect(q[0][0]).toBe(.5); expect(q[1][0]).toBeGreaterThanOrEqual(.5); });
  it('gives a clip more time to wind up, and its blow still lands on the same moment', () => { const q: Timed[] = [[.4, go, { i: 1, kind: 'own', lead: .1, follow: .1, natural: .3 }], [.6, go, { i: 1, kind: 'own', lead: .1, follow: .1, natural: .9 }]]; flow(q); expect(q[0][0] + q[0][2]!.lead!).toBeCloseTo(.5, 6); expect(q[0][2]!.lead!).toBeGreaterThan(.2); expect(q[1][0]).toBeGreaterThanOrEqual(.6 - 1e-9); expect(q[1][0] + q[1][2]!.lead!).toBeCloseTo(.7, 6); });
});
describe('a leg', () => {
  const leg = (bend: number) => { const root = new THREE.Group(), a = new THREE.Bone(), b = new THREE.Bone(), c = new THREE.Bone(); root.position.set(.3, 1, .1); root.rotation.y = .7; root.scale.setScalar(1.1); root.add(a); a.add(b); b.add(c); b.position.y = -.45; c.position.y = -.45; a.rotation.z = bend; b.rotation.z = -bend * 2; root.updateMatrixWorld(true); return { a, b, c }; };
  const at = (o: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
  for (const bend of [0, .4, 1]) it(`reaches where it is told, bent ${bend}`, () => { const { a, b, c } = leg(bend), was = c.getWorldQuaternion(new THREE.Quaternion()), side = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), .7); for (const d of [[.2, .1, 0], [-.15, .2, .1], [0, .3, -.1]]) { const to = at(a).add(new THREE.Vector3(d[0], -.85 + d[1], d[2])), l = at(b).distanceTo(at(a)); stand(a, b, c, to, side); expect(at(c).distanceTo(to)).toBeLessThan(1e-3); expect(at(b).distanceTo(at(a))).toBeCloseTo(l, 5); expect(c.getWorldQuaternion(new THREE.Quaternion()).angleTo(was)).toBeLessThan(1e-3); } });
  it('stretches no further than it is long', () => { const { a, b, c } = leg(.4); stand(a, b, c, at(a).add(new THREE.Vector3(3, 0, 0)), new THREE.Vector3(0, 0, 1)); expect(at(c).distanceTo(at(a))).toBeLessThan(.99 + 1e-3); });
});
