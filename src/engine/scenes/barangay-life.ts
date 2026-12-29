import * as THREE from 'three';

/** Extra life for the barangay: a slow warm breathing on the fire light (only ever dims it, so fighters are never over-lit) and a sway on hanging things.
 *  The scene already owns flames, embers and smoke; this adds no particles. Call tick AFTER the scene sets the light's intensity. */
export function barangayLife(_scene: THREE.Scene, opts: { fire: THREE.Vector3; still: () => boolean; own: { dispose(): void }[]; light?: THREE.PointLight; sway?: THREE.Object3D[] }): { tick(t: number, dt: number): void } {
  const base = opts.sway?.map(o => o.rotation.z) ?? [], warm = new THREE.Color('#ff7a30'), hot = new THREE.Color('#ffa24a');
  return {
    tick(t) {
      if (opts.still()) return;
      const L = opts.light;
      if (L) {   // 3 incommensurate sines, factor in [.84, 1]: only dims, so the scene's own cap holds
        const f = .92 + .05 * Math.sin(t * 13.1) + .02 * Math.sin(t * 5.3 + 1.7) + .01 * Math.sin(t * 29.7);
        L.intensity *= f; L.color.copy(warm).lerp(hot, .5 + .5 * Math.sin(t * 3.1));
      }
      opts.sway?.forEach((o, i) => { o.rotation.z = base[i] + Math.sin(t * .9 + i * 1.3) * .025 + Math.sin(t * 2.3 + i) * .008; });
    },
  };
}
