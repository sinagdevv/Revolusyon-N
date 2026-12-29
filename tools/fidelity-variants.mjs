// Writes geometry-only variants of a raw converted fighter (.cache/<Name>.glb), without meshopt or texture work, so Blender can read them:
// node tools/fidelity-variants.mjs TomasTagay   ->  .cache/var/TomasTagay-{weld,noweld}.glb and a vertex/normal report
import { NodeIO, Logger } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, resample, weld } from '@gltf-transform/functions';
import { mkdirSync } from 'node:fs';

const n = process.argv[2], io = new NodeIO().setLogger(new Logger(Logger.Verbosity.ERROR)).registerExtensions(ALL_EXTENSIONS);
mkdirSync('.cache/var', { recursive: true });
const stats = d => { let v = 0, t = 0; for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) { v += p.getAttribute('POSITION').getCount(); t += (p.getIndices()?.getCount() ?? 0) / 3; } return { verts: v, tris: Math.round(t) }; };
const raw = await io.read(`.cache/${n}.glb`); console.log(n, 'raw', JSON.stringify(stats(raw)));
for (const [name, steps] of [['weld', [dedup(), resample({ tolerance: 5e-4 }), weld(), prune({ keepAttributes: false })]], ['noweld', [dedup(), resample({ tolerance: 5e-4 }), prune({ keepAttributes: false })]]]) {
  const d = await io.read(`.cache/${n}.glb`); await d.transform(...steps); console.log(n, name, JSON.stringify(stats(d))); await io.write(`.cache/var/${n}-${name}.glb`, d);
}
