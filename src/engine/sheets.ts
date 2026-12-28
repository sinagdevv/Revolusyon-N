import * as THREE from 'three';
import { rng } from './paint';

/** The two sign sheets every street set shares. Cell order matches cellH / cellV in tools/blender/street.py. */
const H: [string, string?][] = [
  ['BULSA PARA SA BAYAN', 'Mayor na, mayaman pa!'], ['ALING NENA STORE', 'Load · Yelo · Itlog'], ['LUGAWAN', 'Bukas 24 oras'], ['SANGLA TAYO', 'Pawnshop'],
  ['TAPSILOGAN', 'May extra rice'], ['PISO WIFI', '5 minuto, piso lang'], ['VULCANIZING', 'Tubeless · Hangin'], ['BARBERONG POGI', 'Gupit 60'],
  ['UKAY-UKAY', 'Bagong bukas na bale!'], ['BIGASAN NI KA TONYO', 'Dinorado · Sinandomeng'], ['BOTIKA NI ATE', 'Gamot at chika'], ['VIDEOKE', '5 pesos per song'],
  ['SCATTER GODS', 'Isang spin pa!'], ['VOLTA E-BIKE', 'Charge mo, Lola'], ['PROMPTITA', 'Type mo, gawa niya'], ['MARITES NEWS', 'Mas mabilis sa balita'],
  ['ISAW KING', 'Bente, tatlo'], ['HALO-HALO', 'Malamig dito'], ['KANTO NI MANG ROMY', 'BBQ · Banana cue · Gulaman'], ['PANADERIA', 'Mainit na pandesal'],
  ['BAKAL HARDWARE', 'Tubo · Semento · Yero'], ['TAGAY TAYO', 'Isang bote pa'], ['BULK TAYO', 'Hoard now, eat later'], ['COMPUTER SHOP', '15 per hour'],
  ['LABADA EXPRESS', 'Wash · Dry · Fold'], ['KARINDERYA', 'Ulam 50, kanin 15'], ['LOTTO', 'Baka ikaw na'], ['ROOM FOR RENT', 'Lady bedspacer'],
  ['DENTAL CLINIC', 'Bunot, pasta, jacket'], ['CELLPHONE REPAIR', 'Basag? Kaya pa yan'], ['FIESTA NA!', 'Barangay Revolusyon'], ['BAWAL UMIHI DITO', 'Multa: 500'],
];
const V = ['KARAOKE', 'HOTEL', 'BILYARAN', 'KAPIHAN', 'SALON', 'PAWNSHOP', 'INUMAN', 'BOTIKA', 'KAINAN', 'BINGO', 'APARTELLE', 'ACCESORYA', 'IHAWAN', 'LOADING', 'SUGAL', 'MASAHE'];
const INKS = [['#c8281e', '#ffe9a8'], ['#f2b32c', '#7a1410'], ['#12477a', '#ffffff'], ['#f4ecd8', '#c8281e'], ['#1d7a58', '#fff3c4'], ['#7a2a6a', '#ffd9ec'], ['#e8642c', '#fff6e0'], ['#0f1520', '#5fe4ff'], ['#0f1520', '#ff6a50'], ['#ffd23c', '#12306a']];

/** The game's typefaces, by the names next/font gave them. */
export function face(v: '--ui' | '--pixel' = '--ui') { return getComputedStyle(document.documentElement).getPropertyValue(v).split(',')[0].trim() || 'Arial Narrow'; }
export async function fontsReady() { const f = face(); await document.fonts.load(`400 40px ${f}`).catch(() => {}); }
export function fit(g: CanvasRenderingContext2D, text: string, font: (px: number) => string, px: number, width: number) { do g.font = font(px); while (g.measureText(text).width > width && (px -= 2) > 8); return px; }

function finish(c: HTMLCanvasElement) { const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function grime(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, R: () => number) {
  for (let i = 0; i < 26; i++) { g.fillStyle = R() < .6 ? `rgba(20,14,20,${R() * .13})` : `rgba(255,240,210,${R() * .1})`; g.fillRect(x + R() * w, y + R() * h, R() * w * .3, 2 + R() * h * .12); }
  const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, 'rgba(255,240,210,.12)'); q.addColorStop(1, 'rgba(10,10,30,.32)'); g.fillStyle = q; g.fillRect(x, y, w, h);
}
let made: { h: THREE.Texture; v: THREE.Texture } | null = null;
export function signSheets() {
  if (made) return made; const f = face(), R = rng(99);
  const a = document.createElement('canvas'); a.width = 2048; a.height = 2048; let g = a.getContext('2d')!;
  H.forEach(([t, s], i) => {
    const x = i % 4 * 512, y = (i >> 2) * 256, [bg, fg] = INKS[(i * 7 + (i >> 2)) % INKS.length]; g.save(); g.beginPath(); g.rect(x, y, 512, 256); g.clip(); g.fillStyle = bg; g.fillRect(x, y, 512, 256);
    g.globalAlpha = .2; g.fillStyle = fg; if (i % 3 === 0) for (let k = 0; k < 14; k++) { g.beginPath(); g.moveTo(x + 256, y + 128); g.arc(x + 256, y + 128, 400, k * .449, k * .449 + .22); g.fill(); } else if (i % 3 === 1) { g.beginPath(); g.moveTo(x, y + 200); g.lineTo(x + 512, y + 120); g.lineTo(x + 512, y + 256); g.lineTo(x, y + 256); g.fill(); }
    g.globalAlpha = 1; g.strokeStyle = fg; g.lineWidth = 7; g.strokeRect(x + 12, y + 12, 488, 232); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    fit(g, t, p => `400 ${p}px ${f}`, 140, 440); g.fillText(t, x + 256, y + (s ? 104 : 132)); if (s) { fit(g, s, p => `400 ${p}px ${f}`, 50, 420); g.fillText(s, x + 256, y + 194); }
    grime(g, x, y, 512, 256, R); g.restore();
  });
  const b = document.createElement('canvas'); b.width = 2048; b.height = 2048; g = b.getContext('2d')!;
  V.forEach((t, i) => {
    const x = i % 8 * 256, y = (i >> 3) * 1024, [bg, fg] = INKS[(i * 3 + 7) % INKS.length]; g.fillStyle = bg; g.fillRect(x, y, 256, 1024); g.strokeStyle = fg; g.lineWidth = 9; g.strokeRect(x + 14, y + 14, 228, 996);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const n = t.length, s = Math.min(170, 950 / n); g.font = `400 ${s * 1.2}px ${f}`; [...t].forEach((c, k) => g.fillText(c, x + 128, y + 512 + (k - (n - 1) / 2) * s)); grime(g, x, y, 256, 1024, R);
  });
  return made = { h: finish(a), v: finish(b) };
}
