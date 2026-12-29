import { expect, it } from 'vitest';
import { statSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const NEED: Record<string, string[]> = { alley: ['sign_bot', 'sign_pvp', 'lv_easy', 'lv_normal', 'lv_hard'], cafe: ['sign_hintayan', 'sign_suntukan'], barangay: [], malacanan: [], datacenter: [], kanto: [] };
for (const [name, parts] of Object.entries(NEED)) it.concurrent(`${name} scene`, async () => {
  const f = `public/models/scenes/${name}.glb`; expect(statSync(f).size).toBeLessThan(3e6); const nodes = (await io.read(f)).getRoot().listNodes().map(n => n.getName()); expect(nodes.length).toBeGreaterThan(0); expect(nodes).toEqual(expect.arrayContaining(parts));
});
