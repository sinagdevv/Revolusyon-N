// Prints texture sizes / formats / bytes and mesh counts per fighter GLB: node tools/perf/inspect-glb.mjs [dir]
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const dir = process.argv[2] ?? 'public/models/fighters', io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
for (const f of readdirSync(dir).filter(f => f.endsWith('.glb'))) {
  const d = await io.read(path.join(dir, f)), r = d.getRoot(), tex = r.listTextures();
  let tb = 0, px = 0; const rows = tex.map(t => { const s = t.getSize() ?? [0, 0], b = t.getImage()?.byteLength ?? 0; tb += b; px += s[0] * s[1]; return `${t.getName().slice(0, 24)}:${s.join('x')}:${t.getMimeType().split('/')[1]}:${(b / 1e3) | 0}k`; });
  let tris = 0; for (const m of r.listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? 0) / 3;
  console.log(`${f}: ${tex.length} tex, ${(tb / 1e6).toFixed(1)} MB tex, ${(px * 4 * 1.33 / 1e6).toFixed(0)} MB VRAM, ${r.listMeshes().length} meshes, ${tris | 0} tris, ${r.listAnimations().length} clips`);
  if (process.argv[3]) console.log('  ' + rows.join('\n  '));
}
