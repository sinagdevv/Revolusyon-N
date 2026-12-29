import * as THREE from 'three';
import type { FighterModel } from './model';

type V = [number, number, number];
/** the bones a seated body lets an animation move */
const UPPER = /^(mixamorig:?)?(Spine|Neck|Head$|(Left|Right)(Shoulder|Arm|ForeArm|Hand))/;
/** Which way each limb points, in the fighter's own space: x to their left, y up, z forward. */
export interface Shape { hips: number; back?: number; lean?: number; thighL: V; shinL: V; thighR: V; shinR: V; armL: V; foreL: V; armR: V; foreR: V }
const v = (a: V) => new THREE.Vector3(...a).normalize();

/** A relaxed body for scenes without a clip for it, such as sitting on a crate. Mixes over whatever clip is playing. */
export class Rest {
  private goal = new Map<THREE.Bone, THREE.Quaternion>(); private hip = new THREE.Vector3(); private hips: THREE.Bone; private chest?: THREE.Bone; private head?: THREE.Bone; private q = new THREE.Quaternion(); private e = new THREE.Euler();
  constructor(private m: FighterModel, s: Shape) {
    const { bones, root } = m, B = (n: string) => bones.get(n)!, keep = new Map<THREE.Bone, [THREE.Quaternion, THREE.Vector3]>(); bones.forEach(b => keep.set(b, [b.quaternion.clone(), b.position.clone()]));
    const pos = root.position.clone(), rot = root.quaternion.clone(); root.position.set(0, 0, 0); root.quaternion.identity(); m.restPose(); root.updateMatrixWorld(true);
    this.hips = B('Hips'); this.chest = bones.get('Spine2'); this.head = bones.get('Head'); const A = new THREE.Vector3(), C = new THREE.Vector3(), pq = new THREE.Quaternion(), wq = new THREE.Quaternion();
    const wp = A.setFromMatrixPosition(this.hips.matrixWorld).clone(); wp.y = s.hips; wp.z += s.back ?? 0; this.hip.copy(this.hips.parent!.worldToLocal(wp)); this.hips.position.copy(this.hip); root.updateMatrixWorld(true);
    const feet = ['Left', 'Right'].map(k => { const f = bones.get(k + 'Foot'), t = bones.get(k + 'ToeBase'); return f && t ? new THREE.Vector3().setFromMatrixPosition(t.matrixWorld).sub(A.setFromMatrixPosition(f.matrixWorld)).normalize() : null; });
    const aim = (bone: string, child: string, d: THREE.Vector3) => { const b = bones.get(bone), c = bones.get(child); if (!b || !c) return; A.setFromMatrixPosition(b.matrixWorld); C.setFromMatrixPosition(c.matrixWorld).sub(A).normalize(); this.q.setFromUnitVectors(C, d); b.getWorldQuaternion(wq); b.parent!.getWorldQuaternion(pq).invert(); b.quaternion.copy(pq.multiply(this.q.multiply(wq))); b.updateMatrixWorld(true); };
    const lean = s.lean ?? 0; aim('Spine', 'Spine1', v([0, 1, lean])); aim('Spine1', 'Spine2', v([0, 1, lean * 1.1])); aim('Spine2', 'Neck', v([0, 1, lean * 1.1])); aim('Neck', 'Head', v([0, 1, lean * .5 + .12])); { const h = this.head, top = bones.get('HeadTop_End'); if (h && top) aim('Head', 'HeadTop_End', v([0, 1, .06])); }
    aim('LeftUpLeg', 'LeftLeg', v(s.thighL)); aim('LeftLeg', 'LeftFoot', v(s.shinL)); aim('RightUpLeg', 'RightLeg', v(s.thighR)); aim('RightLeg', 'RightFoot', v(s.shinR)); feet.forEach((d, i) => { if (d) aim((i ? 'Right' : 'Left') + 'Foot', (i ? 'Right' : 'Left') + 'ToeBase', d); });
    aim('LeftArm', 'LeftForeArm', v(s.armL)); aim('LeftForeArm', 'LeftHand', v(s.foreL)); aim('RightArm', 'RightForeArm', v(s.armR)); aim('RightForeArm', 'RightHand', v(s.foreR));
    m.fixHelpers();
    for (const [n, b] of bones) if (/^(Hips|Spine|Neck|Head$|(Left|Right)(Shoulder|Arm|ForeArm|Hand|UpLeg|Leg|Foot|ToeBase)(Half|Swing)?$)/.test(n)) this.goal.set(b, b.quaternion.clone());
    keep.forEach(([q, p], b) => { b.quaternion.copy(q); b.position.copy(p); }); root.position.copy(pos); root.quaternion.copy(rot);
  }
  /** call after the clip has been applied. w: 0 the clip, 1 this pose. `free` 0..1: how much a deliberate clip (a reaction, a gesture) owns the upper body: the hips and legs stay seated, the spine, head and arms follow the clip */
  apply(w: number, t: number, free = 0) {
    if (w <= 0) return; this.goal.forEach((q, b) => b.quaternion.slerp(q, UPPER.test(b.name) ? w * (1 - free) : w)); this.hips.position.lerp(this.hip, w);
    const br = Math.sin(t * 1.5) * .022 * w; this.chest?.quaternion.multiply(this.q.setFromEuler(this.e.set(br, 0, 0))); this.head?.quaternion.multiply(this.q.setFromEuler(this.e.set(-br + Math.sin(t * .41) * .05 * w, Math.sin(t * .33) * .28 * w, 0)));
  }
}
