// Per-fighter byte split (geometry / textures / animation / skin) + clip & attachment manifest.
// node tools/perf/analyze-fighters.mjs [dir] [--manifest out.json]
import { readdirSync, writeFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const dir = process.argv[2]?.startsWith('--') ? 'public/models/fighters' : process.argv[2] ?? 'public/models/fighters', mi = process.argv.indexOf('--manifest');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const out = {};
for (const f of readdirSync(dir).filter(f => f.endsWith('.glb'))) {
  const d = await io.read(path.join(dir, f)), r = d.getRoot();
  const acc = a => a.getArray()?.byteLength ?? 0;
  let geo = 0; const seen = new Set();
  for (const m of r.listMeshes()) for (const p of m.listPrimitives()) for (const a of [p.getIndices(), ...p.listAttributes(), ...p.listTargets().flatMap(t => t.listAttributes())]) if (a && !seen.has(a)) { seen.add(a); geo += acc(a); }
  const tex = r.listTextures().reduce((s, t) => s + (t.getImage()?.byteLength ?? 0), 0);
  const anim = new Set(); let tracks = 0, keys = 0;
  for (const a of r.listAnimations()) { tracks += a.listChannels().length; for (const s of a.listSamplers()) for (const x of [s.getInput(), s.getOutput()]) if (x && !anim.has(x)) { anim.add(x); keys += acc(x); } }
  const skin = r.listSkins().reduce((s, k) => s + (k.getInverseBindMatrices()?.getArray()?.byteLength ?? 0), 0);
  const clips = Object.fromEntries(r.listAnimations().map(a => [a.getName(), a.listChannels().length]));
  const joints = new Set(r.listSkins().flatMap(s => s.listJoints().map(j => j.getName())));
  const attach = r.listNodes().filter(n => n.getMesh() && n.getParentNode() && joints.has(n.getParentNode().getName())).map(n => n.getParentNode().getName() + '>' + n.getName()).sort();
  const meshNodes = r.listNodes().filter(n => n.getMesh()).map(n => n.getName()).sort();
  let tris = 0; for (const m of r.listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? 0) / 3;
  out[f] = { fileMB: +(statSync(path.join(dir, f)).size / 1e6).toFixed(2), geoMB: +(geo / 1e6).toFixed(2), texMB: +(tex / 1e6).toFixed(2), animMB: +(keys / 1e6).toFixed(2), skinMB: +(skin / 1e6).toFixed(3), tris: tris | 0, meshes: r.listMeshes().length, joints: joints.size, tracks, clips, attach, meshNodes, textures: r.listTextures().map(t => `${(t.getSize() ?? []).join('x')}:${t.getMimeType().split('/')[1]}:${((t.getImage()?.byteLength ?? 0) / 1e3) | 0}k`) };
  const o = out[f]; console.log(f, `file ${o.fileMB} geo ${o.geoMB} tex ${o.texMB} anim ${o.animMB} skin ${o.skinMB} MB | tris ${o.tris} meshes ${o.meshes} joints ${o.joints} clips ${Object.keys(clips).length} tracks ${tracks} attach ${attach.length} tex ${o.textures.length}`);
}
if (mi > 0) writeFileSync(process.argv[mi + 1], JSON.stringify(out, null, 1));
