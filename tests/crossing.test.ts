import { expect, test } from 'vitest';
import { statSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

const open = async (n: string) => { await MeshoptDecoder.ready; return new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(`public/models/scenes/${n}.glb`); };
test('the crossing has every sign and moving part the menu needs, and no exit sign', async () => {
  const names = (await open('crossing')).getRoot().listNodes().map(n => n.getName());
  for (const n of ['city', 'glow', 'signsH', 'signsV', 'wires', 'shutter', 'title', 'screen', 'train', 'sign_start', 'sign_options']) expect(names).toContain(n);
  expect(names).not.toContain('sign_exit'); expect(statSync('public/models/scenes/crossing.glb').size).toBeLessThan(4e6);
});
test('instanced models carry no hidden node transform, which instancing would ignore', async () => {
  const nodes = (await open('traffic')).getRoot().listNodes(); expect(nodes.length).toBeGreaterThan(10);
  for (const n of nodes) { expect(n.getScale(), n.getName()).toEqual([1, 1, 1]); expect(n.getTranslation(), n.getName()).toEqual([0, 0, 0]); }
});
