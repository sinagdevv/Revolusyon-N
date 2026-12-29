// Builds public/models/fighters-1k/*.glb: the same fighters with every texture capped at 1024 px (about a quarter of the video memory).
// The originals in public/models/fighters are never touched. Used by the Low preset (see src/engine/assets.ts). Regenerate: node tools/perf/lite-fighters.mjs
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { NodeIO, Logger } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { textureCompress, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

const root = path.resolve(import.meta.dirname, '../..'), src = path.join(root, 'public/models/fighters'), out = path.join(root, 'public/models/fighters-1k');
mkdirSync(out, { recursive: true });
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.WARN)).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
for (const f of readdirSync(src).filter(f => f.endsWith('.glb'))) {
  const doc = await io.read(path.join(src, f));
  await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 85 }), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  await io.write(path.join(out, f), doc);
  console.log(f, (statSync(path.join(src, f)).size / 1e6).toFixed(1), '->', (statSync(path.join(out, f)).size / 1e6).toFixed(1), 'MB');
}
