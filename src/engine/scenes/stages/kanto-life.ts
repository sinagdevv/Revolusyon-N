import * as THREE from 'three';
import { rng } from '../../paint';
import { Batch } from './parts/batch';
import { chair, looks, person, trike } from './parts/props';
import type { StageHost } from './types';

type Actor = { g: THREE.Group; x: number; y: number; ph: number; w: number; stand: boolean; p: number; v: number };

/**
 * People and traffic of Kanto's neighbourhood, all behind z = -4 (the fighting plane stays clear): tambays on monoblock chairs, vendors, a customer at the
 * sari-sari store, a phone recorder, a vendor pushing a cart, a street cat and a tricycle looping along the background lane.
 * People are one small mesh each (~10 draw calls) so they can sway; they update every 3rd frame. Heavy hits (level >= 2) make them lean back on a spring.
 */
export function kantoLife(h: StageHost) {
  const s = h.scene, R = rng(97), acts: Actor[] = [];
  const stat = new Batch(97); // static chairs
  const add = (x: number, z: number, pose: number, o: { stand?: boolean; ry?: number; w?: number } = {}) => {
    const b = new Batch(R() * 999 | 0), l = looks(R); person(b, 0, 0, 0, l, pose, .95 + R() * .1);
    const g = new THREE.Group(); g.add(b.mesh(h)); g.position.set(x, 0, z); g.rotation.y = o.ry ?? (R() - .5) * .6; s.add(g);
    acts.push({ g, x, y: 0, ph: R() * 6.3, w: o.w ?? 1, stand: o.stand ?? pose === 0, p: 0, v: 0 }); return { b, g };
  };
  // tambays: jerseys, slippers, monoblock chairs near the stalls
  for (const [x, z] of [[-9.2, -5.0], [-8.4, -5.5], [-4.6, -5.1], [4.4, -5.2], [9.0, -5.0], [9.7, -5.6]]) { chair(stat, x, z, 0, R() < .5 ? '#dedacc' : '#2f6fa8'); add(x, z - .02, 1, { w: .8 }); }
  // standing: a vendor at each stall, the customer at the sari-sari store, a tambay leaning by the crates
  add(-6.2, -4.9, 0); add(6.0, -4.9, 0); add(3.8, -4.7, 0, { ry: -.5 }); add(-2.4, -5.3, 0);
  // the phone recorder: an arm-length bright quad in front of the face, shown while the place is shaken
  const rec = add(7.4, -4.6, 0, { ry: .1 }), phone = new THREE.Mesh(new THREE.PlaneGeometry(.1, .17), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 2.2, 2.6), side: THREE.DoubleSide }));
  h.own.push(phone.geometry, phone.material as THREE.Material); phone.position.set(.12, 1.42, .32); phone.visible = false; rec.g.add(phone);
  s.add(stat.mesh(h));

  // a vendor pushing a cart along the sidewalk, +x forward
  const vend = new THREE.Group(), vb = new Batch(98); person(vb, 0, 0, 0, looks(R), 0);
  vb.box(0, .8, .95, .9, .1, .6, '#8a5a2a', { r: .02 }); vb.box(0, .55, .95, .8, .3, .5, '#d8a020'); vb.cyl(.4, .45, .5, .2, .2, .1, '#14161a', { rx: Math.PI / 2, seg: 8 }); vb.cyl(-.4, .45, .5, .2, .2, .1, '#14161a', { rx: Math.PI / 2, seg: 8 }); vb.box(0, 1.5, .95, 1.1, .05, .8, '#cf3a2a', { r: .02 }); vb.box(.5, 1.15, .6, .04, .7, .04, '#2a2e34');
  vend.add(vb.mesh(h)); s.add(vend);
  // a street cat on the kerb
  const cat = new THREE.Group(), cb = new Batch(99), fur = '#b0763a';
  cb.box(0, .2, 0, .34, .14, .14, fur, { r: .04 }); cb.box(.2, .27, 0, .13, .12, .12, fur, { r: .03 }); cb.box(-.22, .3, 0, .3, .04, .04, fur); for (const lx of [-.12, .12]) for (const lz of [-.05, .05]) cb.box(lx, .07, lz, .04, .14, .04, '#8a5a2a');
  cat.add(cb.mesh(h, { shadow: false })); s.add(cat);
  // the tricycle, with spinning wheels (spokes on a hub so the rotation reads)
  const tr = new THREE.Group(), tb = new Batch(100); trike(tb, 0, 0, 0, '#2f6fa8'); tr.add(tb.mesh(h)); s.add(tr);
  const wheels: THREE.Mesh[] = [], wg = new THREE.BoxGeometry(.5, .05, .14), wm = new THREE.MeshStandardMaterial({ color: '#c8c8cc', roughness: .6 }); h.own.push(wg, wm);
  for (const [wx, wz] of [[1.1, -.1], [-.7, 0], [-.7, 1.3]]) { const w = new THREE.Mesh(wg, wm); w.position.set(wx, .3, wz); tr.add(w); wheels.push(w); }

  const place = () => { vend.position.set(-28, 0, -5.5); vend.rotation.y = Math.PI / 2; cat.position.set(-8, 0, -4.2); tr.position.set(-30, 0, -12); };
  place();
  let tx = -30, wd = 0, vx = -28, cx = -8, cd = 1, last = -1, fr = 0, lacc = 0, prev = 0, rec_t = 0;
  h.tick((t, still) => {
    const dt = last < 0 ? 0 : Math.min(.1, t - last); last = t;
    if (still) { for (const a of acts) { a.g.rotation.set(0, a.g.rotation.y, 0); a.g.position.y = 0; } phone.visible = false; return; }
    // tricycle: slows as it passes the centre of the stage
    const v = 2.4 + 5.5 * Math.min(1, Math.abs(tx) / 14); tx += v * dt; if (tx > 30) { tx = -30; } wd += v * dt / .3;
    tr.position.x = tx; tr.position.y = Math.sin(t * 24) * .008; for (const w of wheels) w.rotation.z = -wd;
    // cart vendor and cat
    vx += .5 * dt; if (vx > 28) vx = -28; vend.position.x = vx; vend.position.y = Math.abs(Math.sin(t * 3.2)) * .03;
    cx += cd * .35 * dt; if (cx > 12 || cx < -12) cd = -cd; cat.position.x = cx; cat.rotation.y = cd > 0 ? 0 : Math.PI; cat.position.y = Math.abs(Math.sin(t * 6)) * .015;
    // people: every 3rd frame, spring reacts to heavy hits
    lacc += dt; if (++fr % 3) return; const d = lacc; lacc = 0;
    if (h.level >= 2 && prev < 2) { rec_t = 3.5; for (const a of acts) a.v += 3.2 * a.w / (1 + Math.abs(a.x) / 7); }
    prev = h.level; rec_t = Math.max(0, rec_t - d); phone.visible = rec_t > 0;
    for (const a of acts) {
      a.v += (-70 * a.p - 8 * a.v) * d; a.p += a.v * d;
      a.g.rotation.x = -a.p * .3; a.g.rotation.z = Math.sin(t * .9 + a.ph) * .02; a.g.position.y = a.stand ? Math.max(0, a.p) * .1 + Math.max(0, Math.sin(t * 1.3 + a.ph) - .8) * .02 : 0;
    }
  });
}
