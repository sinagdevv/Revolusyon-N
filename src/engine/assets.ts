import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { useSettings } from '@/state/settings';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map<string, Promise<GLTF>>();
let lite: boolean | undefined, select = false;
/** Runs `start` (it must call FighterModel.load / loadModel synchronously, before its first await) with fighter URLs pointing at the light character-select tier. Scoped and synchronous, so no other load sees it. */
export function inSelectTier<T>(start: () => T): T { select = true; try { return start(); } finally { select = false; } }
// the Low preset uses 1024 px fighter textures (a quarter of the video memory); chosen once per session, when the first fighter is asked for
function resolve(url: string) {
  if (select && url.startsWith('/models/fighters/')) return url.replace('/fighters/', '/fighters-select/');
  if (url.startsWith('/models/fighters/')) { lite ??= (useSettings.getState() as { preset?: string }).preset === 'low'; if (lite) url = url.replace('/fighters/', '/fighters-1k/'); }
  return url;
}
/** Loads a model once and shares it. A failed download is forgotten so it can be tried again. `onProgress(loaded, total)` follows the download only for the caller that actually starts it; later callers share the same promise. */
export function loadModel(url: string, onProgress?: (loaded: number, total: number) => void): Promise<GLTF> {
  url = resolve(url);
  let p = cache.get(url);
  if (!p) { p = loader.loadAsync(url, e => onProgress?.(e.loaded, e.total || e.loaded)); p.catch(() => cache.delete(url)); cache.set(url, p); }
  return p;
}
/** Drops a cached model and frees its GPU data. Only when nothing still renders from it (clones share its geometry and textures). */
export async function forgetModel(url: string) {
  url = resolve(url); const p = cache.get(url); cache.delete(url); if (!p) return;
  const g = await p.catch(() => null); if (!g) return;
  g.scene.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); for (const q of Array.isArray(m.material) ? m.material : [m.material]) { for (const v of Object.values(q)) if ((v as THREE.Texture)?.isTexture) (v as THREE.Texture).dispose(); q.dispose(); } });
}
/** Frees everything a scene owns. Things marked `userData.shared` belong to the cache and stay. */
export function disposeScene(root: THREE.Object3D) {
  root.traverse(o => {
    const m = o as THREE.Mesh; if (!m.isMesh || o.userData.shared) return;
    m.geometry.dispose(); for (const q of Array.isArray(m.material) ? m.material : [m.material]) q.dispose();
  });
}
