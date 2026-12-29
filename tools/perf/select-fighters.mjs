// Builds public/models/fighters-select/*.glb: the light variant the character-select screen loads first.
//  - textures capped at 512 px WebP (normal maps too)
//  - triangles simplified (meshopt, ratio SIMPLIFY, borders locked)
//  - animation clips the select screen can never play are dropped; the rest are resampled (lossless tolerance)
// Originals (public/models/fighters) are never touched. Regenerate: node tools/perf/select-fighters.mjs
// Verify (clips + attachments vs originals): node tools/perf/verify-select.mjs
import { mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { NodeIO, Logger } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { textureCompress, meshopt, simplify, resample, prune, dedup } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const SIMPLIFY = +(process.env.SIMPLIFY ?? 0.5), TEX = +(process.env.TEX ?? 512);
const root = path.resolve(import.meta.dirname, '../..'), src = path.join(root, 'public/models/fighters'), out = path.join(root, 'public/models/fighters-select');
mkdirSync(out, { recursive: true });
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
// keep only what the select screen plays: idle/hold, hover reaction, pick pose, idle gestures, win. Move-demo clips (looks.ts) wait for the combat tier
const words = new Set(['Idle', 'Hold', 'Victory', 'MechaVictory', 'Duplicate']);   // + each look's 'win' clip (looks.ts)
for (const f of ['src/engine/scenes/gestures.ts', 'src/engine/scenes/barangay.ts', 'src/engine/scenes/rest.ts'])
  try { for (const m of readFileSync(path.join(root, f), 'utf8').matchAll(/['"`]([A-Za-z0-9]{3,})['"`]/g)) words.add(m[1]); } catch { /* optional */ }
const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.WARN)).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
for (const f of readdirSync(src).filter(f => f.endsWith('.glb'))) {
  const doc = await io.read(path.join(src, f));
  let dropped = 0; for (const a of doc.getRoot().listAnimations()) if (!words.has(a.getName())) { a.dispose(); dropped++; }
  await doc.transform(
    simplify({ simplifier: MeshoptSimplifier, ratio: SIMPLIFY, error: 0.01, lockBorder: true }),
    resample(), dedup(), prune(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [TEX, TEX], quality: 80 }),
    meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  await io.write(path.join(out, f), doc);
  console.log(f, (statSync(path.join(src, f)).size / 1e6).toFixed(1), '->', (statSync(path.join(out, f)).size / 1e6).toFixed(2), 'MB, dropped clips', dropped);
}
