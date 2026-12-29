import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { useSettings } from '@/state/settings';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map<string, Promise<GLTF>>();
let lite: boolean | undefined;
/** Loads a model once and shares it. A failed download is forgotten so it can be tried again. */
export function loadModel(url: string): Promise<GLTF> {
  // the Low preset uses 1024 px fighter textures (a quarter of the video memory); chosen once per session, when the first fighter is asked for
  if (url.startsWith('/models/fighters/')) { lite ??= (useSettings.getState() as { preset?: string }).preset === 'low'; if (lite) url = url.replace('/fighters/', '/fighters-1k/'); }
  let p = cache.get(url);
  if (!p) { p = loader.loadAsync(url); p.catch(() => cache.delete(url)); cache.set(url, p); }
  return p;
}
/** Frees everything a scene owns. Things marked `userData.shared` belong to the cache and stay. */
export function disposeScene(root: THREE.Object3D) {
  root.traverse(o => {
    const m = o as THREE.Mesh; if (!m.isMesh || o.userData.shared) return;
    m.geometry.dispose(); for (const q of Array.isArray(m.material) ? m.material : [m.material]) q.dispose();
  });
}
