import * as THREE from 'three';
import { rng, tex } from '../../../paint';

type G = CanvasRenderingContext2D;
/** scatter hairline cracks: random walks of short segments */
export function cracks(g: G, R: () => number, n: number, w: number, h: number, alpha = .5, scale = 1) {
  g.strokeStyle = `rgba(20,18,18,${alpha})`; g.lineCap = 'round';
  for (let i = 0; i < n; i++) { let x = R() * w, y = R() * h, a = R() * 6.28; g.lineWidth = (.8 + R() * 1.6) * scale; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 6 + R() * 12; s++) { a += (R() - .5) * 1.2; x += Math.cos(a) * (6 + R() * 16) * scale; y += Math.sin(a) * (6 + R() * 16) * scale; g.lineTo(x, y); } g.stroke(); }
}
/** soft blotches (damp patches, stains, oil) */
export function blots(g: G, R: () => number, n: number, w: number, h: number, rgb: string, a: number, rMin: number, rMax: number, at?: (R: () => number) => [number, number]) {
  for (let i = 0; i < n; i++) { const [x, y] = at ? at(R) : [R() * w, R() * h], r = rMin + R() * (rMax - rMin), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${a * (.5 + R() * .5)})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.save(); g.translate(x, y); g.scale(1, .5 + R() * .7); g.translate(-x, -y); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
}
export function speckle(g: G, R: () => number, n: number, w: number, h: number, col: string, size = 2) { g.fillStyle = col; for (let i = 0; i < n; i++) g.fillRect(R() * w, R() * h, 1 + R() * size, 1 + R() * size); }

/** AFTERGLOW: weathered promenade slabs with a decorative tile band along the seawall. 60 x 26 m, z from -6 (seawall) to 20. */
export function promenadeTex() {
  const R = rng(61), W = 60, D = 26, w = 2048, h = Math.round(w * D / W), k = w / W, Z = (z: number) => (z + 6) * k;
  return tex(w, h, g => {
    g.fillStyle = '#a89e90'; g.fillRect(0, 0, w, h);
    // slabs 2.4 x 1.8, each its own value
    for (let y = 0, row = 0; y < D; y += 1.8, row++) for (let x = -2.4 + (row % 2) * 1.2; x < W; x += 2.4) { const v = 150 + R() * 32, warm = R() * 10; g.fillStyle = `rgb(${v + warm},${v + warm * .4 - 2},${v - 8})`; g.fillRect(x * k + 1.5, y * k + 1.5, 2.4 * k - 3, 1.8 * k - 3); }
    // decorative band: diamonds in terracotta and cream along the wall, and a narrower border row
    const by = Z(-5.9), bh = 1.3 * k, d = bh / 2; g.fillStyle = '#6d5a4c'; g.fillRect(0, by - 4, w, bh + 8);
    for (let x = 0, i = 0; x < w; x += bh, i++) { g.fillStyle = i % 2 ? '#c4745a' : '#d8c6a0'; g.beginPath(); g.moveTo(x, by + d); g.lineTo(x + d, by); g.lineTo(x + bh, by + d); g.lineTo(x + d, by + bh); g.closePath(); g.fill(); g.fillStyle = i % 2 ? '#d8c6a0' : '#a85a46'; g.beginPath(); g.moveTo(x + d * .5, by + d); g.lineTo(x + d, by + d * .5); g.lineTo(x + d * 1.5, by + d); g.lineTo(x + d, by + d * 1.5); g.closePath(); g.fill(); }
    g.fillStyle = '#b8654d'; g.fillRect(0, Z(-4.45), w, .18 * k); g.fillStyle = '#d4c4a0'; g.fillRect(0, Z(-4.2), w, .08 * k); g.fillRect(0, Z(12.5), w, .12 * k);
    // wear: damp patches (darker, bluish), salt bloom near the wall, rust streaks, grime, cracks
    blots(g, R, 34, w, h, '52,60,72', .3, 50, 190, r => [R() * w, Z(-6 + R() * R() * 26)]); blots(g, R, 22, w, h, '236,232,218', .22, 14, 60, r => [R() * w, Z(-6 + R() * 5)]); blots(g, R, 10, w, h, '110,58,36', .22, 8, 28);
    speckle(g, R, 2600, w, h, 'rgba(240,236,226,.25)', 3); speckle(g, R, 2200, w, h, 'rgba(30,28,30,.28)', 3); cracks(g, R, 46, w, h, .45);
    // chewing-gum spots and old chalk lines
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(70,64,60,.55)'; g.beginPath(); g.arc(R() * w, R() * h, 2 + R() * 2.5, 0, 7); g.fill(); }
  });
}
/** MONUMENTO: wet city asphalt with a faded pedestrian crossing, lane lines, painted curbs and drainage covers. 70 x 50 m (z from -26 to 24, plaza flagstones in the middle). */
export function monumentoTex() {
  const R = rng(81), W = 70, D = 52, w = 2048, h = Math.round(w * D / W), k = w / W, X = (x: number) => (x + 35) * k, Z = (z: number) => (z + 28) * k;
  return tex(w, h, g => {
    g.fillStyle = '#31363e'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { g.fillStyle = R() < .55 ? `rgba(14,18,26,${R() * .28})` : `rgba(120,126,136,${R() * .12})`; g.save(); g.translate(R() * w, R() * h); g.rotate(R() * .5 - .25); g.fillRect(0, 0, 12 + R() * 150, 8 + R() * 60); g.restore(); }
    // road bed: ends at the plaza (z > -6 and z < 3 is concrete plaza slabs where the fight is)
    g.fillStyle = '#4a4e52'; g.fillRect(0, Z(-5.2), w, 9.4 * k);
    for (let y = -5.2; y < 4.2; y += 1.6) for (let x = -35 + (((y + 5.2) / 1.6) & 1) * 1.1; x < 35; x += 2.2) { const v = 66 + R() * 22; g.fillStyle = `rgb(${v},${v + 1},${v + 3})`; g.fillRect(X(x) + 1.5, Z(y) + 1.5, 2.2 * k - 3, 1.6 * k - 3); }
    // painted curb along the plaza edge (alternating white / yellow) and kerb stones
    for (const zz of [-5.4, 4.0]) { g.fillStyle = '#2a2d32'; g.fillRect(0, Z(zz), w, .3 * k); for (let x = 0; x < W; x += 1.5) { g.fillStyle = Math.floor(x / 1.5) % 2 ? '#d8d0b8' : '#d8a040'; g.fillRect(X(x - 35), Z(zz) + 2, 1.5 * k, .26 * k - 4); } }
    // zebra crossing (faded) across the nearer road, lane lines, stop line
    g.fillStyle = 'rgba(216,208,184,.78)'; for (let i = -9; i <= 9; i++) g.fillRect(X(i * 1.3 - .45), Z(8.8), .9 * k, 4.6 * k); g.fillRect(0, Z(8.2), w, .3 * k);
    g.fillStyle = 'rgba(242,164,67,.85)'; for (let x = -35; x < 35; x += 4) g.fillRect(X(x), Z(15.5), 2.4 * k, .16 * k); g.fillStyle = 'rgba(216,208,184,.8)'; for (let x = -35; x < 35; x += 5) { g.fillRect(X(x), Z(-18.4), 2.6 * k, .15 * k); g.fillRect(X(x + 1), Z(-12), 2.6 * k, .15 * k); }
    g.fillStyle = 'rgba(40,44,50,.5)'; g.fillRect(0, Z(-10.2), w, .08 * k); g.fillRect(0, Z(-9.8), w, .08 * k);
    // drainage covers
    for (const [x, z] of [[-9, 5.4], [5, 5.4], [14, -6.2], [-18, -6.2], [-3, 7.2]]) { g.fillStyle = '#1c1e22'; g.fillRect(X(x), Z(z), 1.1 * k, .6 * k); g.fillStyle = '#585c62'; for (let i = 0; i < 7; i++) g.fillRect(X(x) + 4 + i * (1.1 * k - 8) / 7, Z(z) + 3, 5, .6 * k - 6); }
    blots(g, R, 30, w, h, '10,14,22', .38, 40, 160); blots(g, R, 14, w, h, '60,70,88', .22, 30, 100); speckle(g, R, 2500, w, h, 'rgba(150,154,160,.22)', 3); cracks(g, R, 50, w, h, .5);
    // oil, tire marks
    g.strokeStyle = 'rgba(8,10,14,.35)'; g.lineWidth = 9; for (const z of [11.2, 13.4, 17.4, 19.4, -15.5, -14.2]) { g.beginPath(); g.moveTo(0, Z(z)); g.bezierCurveTo(w * .3, Z(z) + 8, w * .6, Z(z) - 8, w, Z(z)); g.stroke(); }
  });
}
/** CUBAO EXPO: weathered courtyard asphalt with painted details, stickers and chalk art. 60 x 40 m (z from -22 to 18). */
export function cubaoTex() {
  const R = rng(97), W = 60, D = 40, w = 2048, h = Math.round(w * D / W), k = w / W, X = (x: number) => (x + 30) * k, Z = (z: number) => (z + 22) * k;
  return tex(w, h, g => {
    g.fillStyle = '#343842'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 640; i++) { g.fillStyle = R() < .55 ? `rgba(16,18,28,${R() * .26})` : `rgba(130,128,138,${R() * .13})`; g.save(); g.translate(R() * w, R() * h); g.rotate(R() * .5 - .25); g.fillRect(0, 0, 12 + R() * 140, 8 + R() * 60); g.restore(); }
    // faded parking bays and an old crossing
    g.fillStyle = 'rgba(214,202,170,.55)'; for (let i = -9; i < 10; i++) { g.fillRect(X(i * 3.2), Z(-6.4), .1 * k, 2.6 * k); } g.fillRect(X(-30), Z(-6.4), 60 * k, .1 * k);
    for (let i = -8; i <= 8; i++) g.fillRect(X(i * 1.2 - .3), Z(9.6), .6 * k, 3.6 * k);
    // painted pavement: a big hand-painted mural patch of arcs and dots in the fight area's flank (turquoise, crimson, violet, cream)
    const pal = ['#54C2B0', '#AA4148', '#745579', '#E1CEAB', '#E7A352']; g.globalAlpha = .62; for (let i = 0; i < 9; i++) { g.fillStyle = pal[i % 5]; g.beginPath(); g.arc(X(-6 + i * 1.4), Z(2.6 + Math.sin(i * 1.7) * 1.4), (.35 + R() * .5) * k, 0, 7); g.fill(); }
    g.strokeStyle = '#E1CEAB'; g.lineWidth = .1 * k; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(X(-12 + i * 2.2), Z(-2), (.7 + i * .35) * k, 3.4, 6.1); g.stroke(); } g.globalAlpha = 1;
    // stickers + chalk
    for (let i = 0; i < 60; i++) { g.fillStyle = pal[Math.floor(R() * 5)]; g.globalAlpha = .5; g.save(); g.translate(R() * w, R() * h); g.rotate(R() * 6); g.fillRect(0, 0, 8 + R() * 14, 6 + R() * 10); g.restore(); } g.globalAlpha = 1;
    blots(g, R, 30, w, h, '10,14,24', .36, 40, 150); blots(g, R, 12, w, h, '70,80,100', .2, 30, 90); speckle(g, R, 2600, w, h, 'rgba(160,160,168,.2)', 3); cracks(g, R, 48, w, h, .5);
    blots(g, R, 8, w, h, '40,30,20', .25, 14, 40);
  });
}
