// Unity FBX -> compressed web GLB. Usage: pnpm fighters [SugaRoll Marites ...] [--force]
// Fighters whose source has not changed since the last run are skipped.
import { spawn } from 'node:child_process';
import { mkdirSync, statSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { NodeIO, Logger } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, resample, weld, textureCompress, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

const root = path.resolve(import.meta.dirname, '..');
const art = process.env.REVOLUSYON_ART ?? path.resolve(root, '../Revolusyon-U/Assets/Revolusyon/Art');
const blender = process.env.BLENDER ?? 'C:/Program Files/Blender Foundation/Blender 4.5/blender.exe';
const cache = path.join(root, '.cache'), out = path.join(root, 'public/models/fighters');
mkdirSync(cache, { recursive: true }); mkdirSync(out, { recursive: true });
const slug = n => GAME_ID[n] ?? n.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
const all = readdirSync(art).filter(n => existsSync(path.join(art, n, n + '.fbx')));
// Revolusyon-U names the folders after the artist's files; the game's fighter ids differ for the Mayor
const GAME_ID = { MayorCashiano: 'mayor-bulsa' };
const force = process.argv.includes('--force'), asked = process.argv.slice(2).filter(a => !a.startsWith('--')), names = asked.length ? asked : all;
const newest = (...f) => Math.max(...f.map(q => statSync(q).mtimeMs));

const run = args => new Promise((ok, no) => {
  let log = ''; const p = spawn(blender, args); p.stdout.on('data', d => log += d); p.stderr.on('data', d => log += d);
  p.on('error', no); p.on('close', c => c || !/^OK /m.test(log) ? no(new Error(log.slice(-3000))) : ok(log));
});
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.WARN)).registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

async function convert(n) {
  const raw = path.join(cache, n + '.glb'), dst = path.join(out, slug(n) + '.glb');
  const tex = path.join(art, n, 'Textures');
  const src = newest(path.join(art, n, n + '.fbx'), ...readdirSync(tex).map(f => path.join(tex, f)), path.join(root, 'tools/blender/convert_fighter.py'));
  if (!force && existsSync(dst) && newest(dst) > src) return console.log(`${slug(n)}: up to date`);
  const log = await run(['-b', '--factory-startup', '-P', path.join(root, 'tools/blender/convert_fighter.py'), '--', path.join(art, n, n + '.fbx'), tex, raw]);
  for (const m of log.match(/^MISSING.*$/gm) ?? []) console.warn(n, m);
  const doc = await io.read(raw);
  // painted colour at 86; bump and metal/shine maps keep more precision (lossy artefacts show up as lighting noise); sources are 1024 already
  await doc.transform(dedup(), resample({ tolerance: 5e-4 }), weld(), prune({ keepAttributes: false }),
    // Vince's skin, cloth, gear and prop paintings and bump maps are 2048: they keep that size. Effect pieces (Old*) and glow stay at 1024.
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 85, pattern: /Old|Glow/ }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [2048, 2048], quality: 86, slots: /^(?!normalTexture|metallicRoughnessTexture)/, pattern: /^(?!.*(Old|Glow))/ }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [2048, 2048], quality: 93, slots: /^(normalTexture|metallicRoughnessTexture)/, pattern: /^(?!.*(Old|Glow))/ }), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  await io.write(dst, doc);
  console.log(`${slug(n)}: ${(statSync(raw).size / 1e6).toFixed(1)} -> ${(statSync(dst).size / 1e6).toFixed(1)} MB, ${doc.getRoot().listAnimations().length} clips, ${doc.getRoot().listMeshes().length} meshes`);
}
// two at a time: Blender is memory hungry
const queue = [...names]; let failed = 0;
await Promise.all([0, 1].map(async () => { for (let n; (n = queue.shift());) await convert(n).catch(e => { failed++; console.error(n, e.message); }); }));
process.exit(failed ? 1 : 0);
