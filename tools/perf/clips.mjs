// Lists every animation clip (name:duration) of each fighter GLB, filtered by an optional regex: node tools/perf/clips.mjs [regex]
import { readdirSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const re = new RegExp(process.argv[2] ?? '.'), dir = 'public/models/fighters', io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
for (const f of readdirSync(dir).filter(f => f.endsWith('.glb'))) {
  const r = (await io.read(`${dir}/${f}`)).getRoot(), nodes = r.listNodes().map(n => n.getName()).filter(n => /prop|fan|bottle|pipe|phone|bag|stamp|horn|can|chair|weapon|hat|coin|receipt|wheel|mic|bill|cart|towel/i.test(n));
  console.log(f, r.listAnimations().filter(a => re.test(a.getName())).map(a => { let d = 0; for (const c of a.listChannels()) d = Math.max(d, c.getSampler().getInput().getMax([0])[0]); return `${a.getName()}:${d.toFixed(1)}`; }).join(' '), '\n  props?', nodes.slice(0, 12).join(','));
}
