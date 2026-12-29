import * as THREE from 'three';
import { paint, rng, tex } from '../../paint';
import { Batch } from './parts/batch';
import { blots, cracks, speckle } from './parts/ground';
import { chair, table } from './parts/props';
import type { StageHost } from './types';

/**
 * Kanto's street, painted by hand instead of scattered: tonal asphalt blocks, wheel-path wear, repaired patches with seams, worn markings,
 * a drain grate and a manhole, cracks that follow the patch edges, and dirt where the road meets the shopfronts.
 * 70 x 60 m; x(v) and z(v) convert world metres to canvas pixels (the texture's top edge is z = -44).
 */
export function kantoRoad() {
  const R = rng(29), w = 2048, h = Math.round(w * 60 / 70), k = w / 70, x = (v: number) => (v + 35) * k, z = (v: number) => (v + 44) * k;
  return tex(w, h, g => {
    g.fillStyle = '#4a5560'; g.fillRect(0, 0, w, h);
    // big tonal blocks, as if the road had been resurfaced a lane at a time
    for (let i = 0; i < 150; i++) { const light = R() < .5; g.fillStyle = light ? `rgba(150,154,160,${.04 + R() * .08})` : `rgba(18,22,34,${.05 + R() * .14})`; g.fillRect(R() * w, R() * h, 120 + R() * 420, 60 + R() * 200); }
    // brushwork along the direction of travel
    for (let i = 0; i < 700; i++) { g.fillStyle = R() < .5 ? `rgba(16,20,30,${R() * .1})` : `rgba(170,172,180,${R() * .06})`; g.fillRect(R() * w, R() * h, 60 + R() * 260, 1.5 + R() * 4); }
    speckle(g, R, 16000, w, h, 'rgba(188,190,196,.30)', 2); speckle(g, R, 14000, w, h, 'rgba(12,14,22,.40)', 2);
    // wheel paths: two darker bands per lane with a polished centre
    for (const zz of [-7.4, -5.6, -1.4, 3.2]) { const grd = g.createLinearGradient(0, z(zz - .5), 0, z(zz + .5)); grd.addColorStop(0, 'rgba(10,12,18,0)'); grd.addColorStop(.5, 'rgba(10,12,18,.22)'); grd.addColorStop(1, 'rgba(10,12,18,0)'); g.fillStyle = grd; g.fillRect(0, z(zz - .5), w, k); }
    // repaired sections: fresh darker asphalt with a seam, and a couple of pale concrete patches
    const patch = (cx: number, cz: number, pw: number, ph: number, col: string, a: number) => { g.fillStyle = col.replace('A', String(a)); g.fillRect(x(cx - pw / 2), z(cz - ph / 2), pw * k, ph * k); g.strokeStyle = 'rgba(8,10,16,.55)'; g.lineWidth = 2; g.strokeRect(x(cx - pw / 2), z(cz - ph / 2), pw * k, ph * k); g.strokeStyle = 'rgba(190,190,196,.16)'; g.lineWidth = 1; g.strokeRect(x(cx - pw / 2) + 3, z(cz - ph / 2) + 3, pw * k - 6, ph * k - 6); };
    patch(-8.8, -2.3, 3.4, 1.7, 'rgba(24,28,36,A)', .8); patch(-1.5, 2.4, 2.2, 3.4, 'rgba(22,26,34,A)', .75); patch(6.4, -3.2, 4.2, 1.2, 'rgba(26,30,38,A)', .8); patch(10.8, 1.2, 1.6, 2.6, 'rgba(120,122,124,A)', .55); patch(-12.5, 3.6, 2.6, 1.3, 'rgba(24,28,36,A)', .78);
    // cracks: a general scatter plus clusters hugging the patch edges
    cracks(g, R, 90, w, h, .4, 1); for (const [cx, cz] of [[-8.8, -2.3], [-1.5, 2.4], [6.4, -3.2]]) for (let i = 0; i < 5; i++) { const px = x(cx) + (R() - .5) * 3.6 * k, pz = z(cz) + (R() - .5) * 2 * k; g.strokeStyle = 'rgba(14,14,16,.6)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(px, pz); let ax = px, az = pz, a = R() * 6.28; for (let s = 0; s < 7; s++) { a += (R() - .5); ax += Math.cos(a) * (6 + R() * 12); az += Math.sin(a) * (6 + R() * 12); g.lineTo(ax, az); } g.stroke(); }
    // markings, then worn: the crosswalk, the dashed lane line and the double yellow all lose paint in chips
    g.fillStyle = 'rgba(226,220,204,.8)'; for (let i = -5; i < 6; i++) g.fillRect(x(i * 1.05 - .1), z(-8.6), .55 * k, 3 * k); for (let i = -14; i < 14; i++) g.fillRect(x(i * 2.6), z(4.6), 1.5 * k, .14 * k);
    g.fillStyle = '#d4a03a'; g.fillRect(x(.42), z(-44), .1 * k, 34 * k); g.fillRect(x(.68), z(-44), .1 * k, 34 * k);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(60,68,76,${.45 + R() * .45})`; g.fillRect(x(-6) + R() * 12 * k, z(-8.7) + R() * 3.2 * k, 2 + R() * 9, 2 + R() * 6); g.fillRect(x(-35) + R() * 70 * k, z(4.58) + R() * .2 * k, 2 + R() * 14, 2 + R() * 3); }
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(60,68,76,${.5 + R() * .4})`; g.fillRect(x(.3) + R() * .5 * k, z(-44) + R() * 34 * k, 2 + R() * 3, 3 + R() * 12); }
    // a drain grate, a manhole and oil stains
    const gx = x(-4.4), gz = z(3.5); g.fillStyle = '#1c2026'; g.fillRect(gx, gz, 1.5 * k, .5 * k); g.strokeStyle = '#7a7e84'; g.lineWidth = 3; g.strokeRect(gx, gz, 1.5 * k, .5 * k); g.strokeStyle = '#0a0c10'; g.lineWidth = 3; for (let i = 1; i < 9; i++) { g.beginPath(); g.moveTo(gx + i * 1.5 * k / 9, gz + 3); g.lineTo(gx + i * 1.5 * k / 9, gz + .5 * k - 3); g.stroke(); }
    const mx = x(4.2), mz = z(-1.1); g.fillStyle = '#2a2e34'; g.beginPath(); g.arc(mx, mz, .34 * k, 0, 6.3); g.fill(); g.strokeStyle = '#8a8f94'; g.lineWidth = 3; g.stroke(); g.strokeStyle = '#14171b'; g.lineWidth = 2; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(mx - .26 * k, mz + i * .1 * k); g.lineTo(mx + .26 * k, mz + i * .1 * k); g.stroke(); }
    blots(g, R, 22, w, h, '8,8,14', .35, 14, 46, rr => [x(-13 + rr() * 26), z(-8 + rr() * 14)]);
    // dirt where the road meets the shopfronts, and along the kerb below them
    const dirt = g.createLinearGradient(0, z(-6.4), 0, z(-3.2)); dirt.addColorStop(0, 'rgba(34,26,18,.62)'); dirt.addColorStop(1, 'rgba(34,26,18,0)'); g.fillStyle = dirt; g.fillRect(0, z(-6.4), w, 3.2 * k);
    blots(g, R, 70, w, h, '40,30,20', .28, 12, 36, rr => [x(-30 + rr() * 60), z(-6 + rr() * 2.4)]);
  });
}

const SACHET = ['#e23b3b', '#f0b000', '#2fa14a', '#2d6fd0', '#d8d8d8', '#9b3fd0', '#ee7a1a'];
/**
 * What makes the row of shops a place: hanging sachets, beverage crates with bottles, monoblock chairs, potted plants, a laundry line that sways.
 * (Wall hardware such as drainpipes and air-conditioning units needs the true wall depth of the GLB buildings, which is not known here: not placed.) Everything sits behind z = -3 so the fighting plane stays clear.
 */
export function kantoDetail(h: StageHost) {
  const s = h.scene, R = rng(41), b = new Batch(41), pick = <T,>(a: T[]) => a[Math.floor(R() * a.length)];
  // sachet curtains hung from the shop awnings: strings of foil packets, a different brand colour per strip
  for (const [x0, x1] of [[-11.6, -3.2], [3.4, 11.4]]) for (let x = x0; x <= x1; x += .2 + R() * .06) {
    const n = 3 + Math.floor(R() * 3), top = 2.62 - R() * .08; b.box(x, top - n * .075, -4.42, .008, n * .15, .008, '#1a1410', { ao: 0 });
    for (let i = 0; i < n; i++) b.box(x, top - .06 - i * .15, -4.42, .1, .13, .012, pick(SACHET), { ao: 0, rz: (R() - .5) * .15 });
  }
  // beverage crates with bottles, stacked where the stalls end
  const crates = (cx: number, cz: number, rows: number, ry: number) => { for (let r = 0; r < rows; r++) for (let c = 0; c < 2; c++) { const x = cx + c * .43 + (r % 2) * .03, y = .15 + r * .3, col = pick(['#c0392b', '#d9971c', '#2a6aa8', '#c0392b']); b.box(x, y, cz, .4, .28, .3, col, { ry, r: .02, jit: .01 }); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) if (r === rows - 1) b.cyl(x - .14 + i * .07, y + .24, cz - .09 + j * .09, .022, .022, .2, pick(['#6a3a12', '#3a6a2a', '#d8d4c0']), { seg: 5, ao: 0 }); } };
  crates(-9.6, -3.9, 3, 0); crates(8.4, -4.0, 2, 0); crates(-3.6, -4.1, 2, 0);
  // monoblock chairs and a plastic table on the pavement in front of the stalls
  for (const [tx, ry] of [[-5.9, 0], [6.2, .3]] as const) { table(b, tx, -3.7, '#e8e2d2'); chair(b, tx - .7, -3.6, 1.4 + ry, '#dedacc'); chair(b, tx + .7, -3.8, -1.5 + ry, '#cf3a2a'); b.cyl(tx, .79, -3.7, .06, .05, .1, '#d8a020', { seg: 6 }); }
  // potted plants on the kerb
  for (const [px, pz] of [[-2.0, -3.4], [3.1, -3.5], [-11.0, -3.6]]) { b.cyl(px, .17, pz, .17, .12, .34, '#b8561e', { seg: 8 }); for (let i = 0; i < 5; i++) b.ball(px + (R() - .5) * .16, .5 + R() * .2, pz + (R() - .5) * .16, .12 + R() * .06, pick(['#2f7a3a', '#3f9248', '#276a34']), { seg: 6, sy: 1.2 }); }
  s.add(b.mesh(h));

  // laundry on a line between two upper windows: a rope that sags, and garments that swing a little, each on its own phase
  const rope = new Batch(42); rope.tube([[-11.6, 4.7, -3.7], [-9.5, 4.52, -3.7], [-7.4, 4.5, -3.7], [-5.6, 4.66, -3.7]], .012, '#c8c0aa', { ao: 0 }); s.add(rope.mesh(h, { shadow: false }));
  const garments: THREE.Group[] = [], mat = paint({ vertexColors: false, roughness: .95, side: THREE.DoubleSide, color: '#ffffff' }, { strength: .4, steps: .5 }); h.own.push(mat);
  const cols = ['#e8e0d0', '#d6463a', '#2f78c0', '#f0c030', '#7ab648', '#e8e0d0'], geo = new THREE.BoxGeometry(.34, .5, .015); h.own.push(geo);
  cols.forEach((c, i) => { const g = new THREE.Group(), m = new THREE.Mesh(geo, mat.clone()); (m.material as THREE.MeshStandardMaterial).color.set(c); h.own.push(m.material as THREE.Material); m.position.y = -.25; m.scale.set(.8 + R() * .5, .7 + R() * .6, 1); g.add(m); g.position.set(-11.1 + i * 1.0, 4.6 - Math.sin((i + .5) / 6 * Math.PI) * .12 + .18, -3.7); g.userData.ph = R() * 6.3; g.userData.amp = .05 + R() * .06; garments.push(g); s.add(g); });
  h.tick((t, still) => { for (const g of garments) g.rotation.z = still ? 0 : Math.sin(t * 1.4 + g.userData.ph) * g.userData.amp * (1 + Math.min(1.4, h.hit) * 3) + Math.sin(t * .37 + g.userData.ph * 2) * .04; });
}
