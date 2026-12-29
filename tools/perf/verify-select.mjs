// Diffs the select variant against the originals: kept clips must exist with identical channel counts (and duration),
// joints, skins, mesh-node names, their parents and materials must match. Exits 1 on any difference. node tools/perf/verify-select.mjs
import { readdirSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const info = async p => {
  const r = (await io.read(p)).getRoot(), dur = a => Math.max(0, ...a.listSamplers().map(s => s.getInput().getMax([])[0] ?? 0));
  return {
    clips: Object.fromEntries(r.listAnimations().map(a => [a.getName(), [a.listChannels().length, +dur(a).toFixed(3)]])),
    joints: r.listSkins().flatMap(s => s.listJoints().map(j => j.getName())).sort().join(),
    meshNodes: r.listNodes().filter(n => n.getMesh()).map(n => `${n.getParentNode()?.getName() ?? ''}>${n.getName()}:${n.getMesh().listPrimitives().map(p => p.getMaterial()?.getName()).join('+')}`).sort().join(),
    skins: r.listSkins().length,
  };
};
let bad = 0;
for (const f of readdirSync('public/models/fighters-select').filter(f => f.endsWith('.glb'))) {
  const a = await info('public/models/fighters/' + f), b = await info('public/models/fighters-select/' + f), err = [];
  for (const [n, v] of Object.entries(b.clips)) if (!a.clips[n]) err.push('extra clip ' + n); else if (a.clips[n][0] !== v[0] || Math.abs(a.clips[n][1] - v[1]) > .02) err.push(`clip ${n} differs ${a.clips[n]} vs ${v}`);
  for (const k of ['joints', 'meshNodes', 'skins']) if (a[k] !== b[k]) err.push(k + ' differ');
  bad += err.length;
  console.log(f, `${Object.keys(b.clips).length}/${Object.keys(a.clips).length} clips`, err.length ? err : 'OK', '| dropped:', Object.keys(a.clips).filter(n => !b.clips[n]).join(','));
}
process.exit(bad ? 1 : 0);
