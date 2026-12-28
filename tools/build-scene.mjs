// Runs a Blender set builder and compresses the result. Usage: node tools/build-scene.mjs crossing traffic
import { spawnSync } from 'node:child_process';
import { statSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { NodeIO, Logger } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
const root = path.resolve(import.meta.dirname, '..'), blender = process.env.BLENDER ?? 'C:/Program Files/Blender Foundation/Blender 4.5/blender.exe';
mkdirSync(path.join(root, '.cache'), { recursive: true }); await MeshoptEncoder.ready;
for (const n of process.argv.slice(2)) {
  const raw = path.join(root, '.cache', n + '.glb'), dst = path.join(root, 'public/models/scenes', n + '.glb');
  const r = spawnSync(blender, ['-b', '--factory-startup', '-P', path.join(root, `tools/blender/build_${n}.py`), '--', raw], { encoding: 'utf8' }), log = r.stdout + r.stderr;
  if (!/^OK /m.test(log)) { console.error(log.slice(-2500)); process.exit(1); }
  const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.WARN)).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }), doc = await io.read(raw);
  // instanced models stay unquantised: quantising hides a scale in the node, which instancing ignores
  await doc.transform(weld()); if (n !== 'traffic' && n !== 'people') await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16 })); await io.write(dst, doc);
  console.log(log.match(/^OK .*$/m)[0].replace(raw, n), '->', (statSync(dst).size / 1e6).toFixed(2), 'MB');
}
