import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map<string, Promise<GLTF>>();
/** Loads a model once and shares it. A failed download is forgotten so it can be tried again. */
export function loadModel(url: string): Promise<GLTF> {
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
