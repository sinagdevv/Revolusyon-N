import { describe, expect, it } from 'vitest';
import { readdirSync, statSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';

const dir = 'public/models/fighters/', SHARED = ['Idle', 'WalkForward', 'WalkBack', 'Jump', 'Block', 'Hit', 'KnockedOut', 'Victory'];
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

describe.concurrent('fighter models', () => {
  for (const f of readdirSync(dir).filter(f => f.endsWith('.glb'))) it(f, async () => {
    expect(statSync(dir + f).size).toBeLessThan(14e6);   // Vince's 2048 skin, cloth and gear paintings and bump maps are kept at full size (largest: Lola Volta, 54 clips, 12.7 MB; measured, see docs/ARTIST_INTEGRATION_GUIDE.md)
    const r = (await io.read(dir + f)).getRoot();
    const bones = new Set(r.listSkins().flatMap(s => s.listJoints()).map(j => j.getName()).filter(n => n.startsWith('mixamorig')));
    expect(bones.size).toBeGreaterThanOrEqual(52);
    const clips = r.listAnimations().map(a => a.getName()); expect(clips).toEqual(expect.arrayContaining(SHARED)); expect(new Set(clips).size).toBe(clips.length);
    for (const a of r.listAnimations()) expect(a.listChannels().length, a.getName()).toBeGreaterThan(10);
    for (const m of r.listMaterials()) if (m.getName() !== 'Ink' && !(m.getName() === 'Glass' && m.getBaseColorFactor()[3] < 1)) expect(m.getBaseColorTexture(), m.getName()).toBeTruthy();   // a tinted see-through Glass may be a plain colour
    const b = getBounds(r.listScenes()[0]); expect(b.max[1] - b.min[1]).toBeGreaterThan(1); expect(b.max[1] - b.min[1]).toBeLessThan(4);
  });
});
