// Finds the real contact moment of every attack clip: node tools/suntukan-contact.mjs > src/suntukan/contacts.json
// Contact = the moment an end effector (hand, foot) is farthest in front of the hips (peak extension), as a fraction 0..1 of the clip.
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { Matrix4, Quaternion, Vector3 } from 'three';
await MeshoptDecoder.ready;
const dir = 'public/models/fighters', io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const EFF = ['LeftHand', 'RightHand', 'LeftToeBase', 'RightToeBase'], out = {}, extOut = {};
const sample = (times, vals, w, t) => { let i = 0; while (i < times.length - 2 && times[i + 1] <= t) i++; const j = Math.min(i + 1, times.length - 1), k = times[j] > times[i] ? Math.min(1, Math.max(0, (t - times[i]) / (times[j] - times[i]))) : 0; if (w === 4) { const a = new Quaternion().fromArray(vals, i * 4), b = new Quaternion().fromArray(vals, j * 4); return a.slerp(b, k); } const a = new Vector3().fromArray(vals, i * 3), b = new Vector3().fromArray(vals, j * 3); return a.lerp(b, k); };
for (const f of readdirSync(dir).filter(f => f.endsWith('.glb'))) {
  const doc = await io.read(path.join(dir, f)), root = doc.getRoot(), nodes = root.listNodes(), parent = new Map();
  for (const n of nodes) for (const c of n.listChildren()) parent.set(c, n);
  const by = n => nodes.find(x => x.getName() === 'mixamorig:' + n), hips = by('Hips'), eff = EFF.map(by).filter(Boolean);
  if (!hips || eff.length < 4) { console.error(f, 'missing bones', nodes.map(n => n.getName()).filter(n => /hand|toe|hips/i.test(n)).join(',')); continue; }
  const world = (n, pose) => { const m = new Matrix4(), chain = []; for (let x = n; x; x = parent.get(x)) chain.unshift(x); for (const x of chain) { const p = pose.get(x) ?? {}; m.multiply(new Matrix4().compose(p.t ?? new Vector3().fromArray(x.getTranslation()), p.r ?? new Quaternion().fromArray(x.getRotation()), new Vector3().fromArray(x.getScale()))); } return m; };
  for (const a of root.listAnimations()) {
    const ch = a.listChannels().map(c => ({ n: c.getTargetNode(), p: c.getTargetPath(), t: c.getSampler().getInput().getArray(), v: c.getSampler().getOutput().getArray() })), dur = Math.max(...ch.map(c => c.t[c.t.length - 1])), N = 60, ext = [], spd = [];
    let prev = null;
    for (let s = 0; s <= N; s++) {
      const t = dur * s / N, pose = new Map(); for (const c of ch) { const o = pose.get(c.n) ?? {}; if (c.p === 'translation') o.t = sample(c.t, c.v, 3, t); else if (c.p === 'rotation') o.r = sample(c.t, c.v, 4, t); pose.set(c.n, o); }
      const hm = world(hips, pose), hp = new Vector3().setFromMatrixPosition(hm), inv = hm.clone().invert(); let best = -9, cur = [];
      for (const e of eff) { const p = new Vector3().setFromMatrixPosition(world(e, pose)); cur.push(p); const l = p.clone().applyMatrix4(inv); best = Math.max(best, Math.hypot(l.x, l.z) * 1 + 0 * hp.y); }
      ext.push(best); spd.push(prev ? Math.max(...cur.map((p, i) => p.distanceTo(prev[i]))) : 0); prev = cur;
    }
    // the swing ends where the fastest end effector slows down again: first frame after the speed peak below half of it
    const mx = Math.max(...spd), pk = spd.indexOf(mx); let at = pk; while (at < N && spd[at] > mx * .5) at++;
    const peak = ext.indexOf(Math.max(...ext)), name = a.getName();
    out[`${path.basename(f, '.glb')}/${name}`] = +(at / N).toFixed(2); extOut[`${path.basename(f, '.glb')}/${name}`] = +(peak / N).toFixed(2);
  }
}
if (process.argv[2]) console.error(JSON.stringify(extOut)); console.log(JSON.stringify(out, null, 1));
