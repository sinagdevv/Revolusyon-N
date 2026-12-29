import * as THREE from 'three';
import { paint, tex } from '@/engine/paint';
import type { Prop, Style } from '../rules/types';
import type { Fighter } from './fighter';
import { HOT } from './looks';

/** things cut out of the fighter's own model: which bones, how big, and how to turn them so they face right */
const CUT: Partial<Record<Prop | 'wall' | 'note', [bones: RegExp, size: number, turn?: [number, number, number]]>> = {
  pipe: [/^Pipe$/, 1.1], wheel: [/^MechWheel$/, 1], cat: [/^Cat/, 1.1, [0, Math.PI, 0]], bigcat: [/^Cat/, 4.2, [0, Math.PI, 0]], ghost: [/^Ghost/, 1.7], chair: [/^Chair$/, .95], cake: [/^CakeA$/, .75], choco: [/^CakeA$/, .85], cart: [/^Cart$/, 1.35], wall: [/^Wall\d/, 2.1], note: [/^Note2$/, .6], cash: [/^Env$/, .6], tape: [/^Roll$/, .62],
};
const FONT = '"Bebas Neue","Arial Narrow",Arial', box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
/** Builds the things that get thrown, rolled and dropped, once each per fighter, and hands out copies. */
export class Props {
  private made = new Map<string, THREE.Object3D>(); private mats = new Map<string, THREE.Material>(); private own: { dispose(): void }[] = [];
  private flat(c: string, o: THREE.MeshBasicMaterialParameters = {}) { const k = c + JSON.stringify(o); let m = this.mats.get(k); if (!m) this.mats.set(k, m = new THREE.MeshBasicMaterial({ color: c, fog: false, transparent: true, ...o })); return m; }
  /** painted and lit like everything else in the scene */
  private solid(c: string) { let m = this.mats.get(c); if (!m) this.mats.set(c, m = paint({ color: c, emissive: c, emissiveIntensity: .4, roughness: .7, transparent: true }, { strength: .5, steps: .5 })); return m; }
  private glow(c: THREE.Color, opacity = 1) { return this.flat('#ffffff', { color: c, opacity } as THREE.MeshBasicMaterialParameters); }
  /** the bodyguard's own materials: all of him fades while you pick, so he doesn't hide your fighter */
  private him = new Map<string, THREE.MeshStandardMaterial>();
  private cloth(c: string) { let m = this.him.get(c); if (!m) this.him.set(c, m = paint({ color: c, emissive: c, emissiveIntensity: .45, roughness: .7, transparent: true }, { strength: .5, steps: .5 })); return m; }
  fade(o: number) { for (const m of this.him.values()) { m.opacity = o; m.depthWrite = true; } }
  /** a copy of a prop. `n` picks one of several (vegetables, boxes) */
  get(f: Fighter, kind: Prop | 'wall' | 'note' | 'guard' | 'wire', n = 0): THREE.Object3D {
    const key = `${f.model.uid}${kind}${['veg', 'boxes'].includes(kind) ? n % 6 : ''}`; let o = this.made.get(key);
    if (!o) {
      const cut = CUT[kind as Prop] ?? (kind === 'veg' ? [[/^BokChoy$/, /^Eggplant$/, /^Pumpkin$/, /^Cabbage$/, /^Carrot$/, /^Squash$/][n % 6], .42] as const : kind === 'boxes' ? [new RegExp(`^Box${n % 6 + 1}$`), 1] as const : null), body = cut && f.model.piece(cut[0], cut[1]);
      o = new THREE.Group(); o.add(body ?? this.draw(kind)); if (cut?.[2]) o.children[0].rotation.set(...cut[2]); o.traverse(q => { q.renderOrder = 12; const g = (q as THREE.Mesh).geometry; if (g) this.own.push(g); }); this.made.set(key, o);
    }
    return o.clone();
  }
  /** what no model has, built from simple shapes */
  private draw(kind: string): THREE.Object3D {
    const g = new THREE.Group(), add = (...o: THREE.Object3D[]) => { g.add(...o); return g; };
    if (kind === 'beams') { const a = this.solid('#c4512c'), b = this.solid('#7d2f1d'); return add(box(.34, 2.6, .05, a, 0, 0, .15), box(.34, 2.6, .05, a, 0, 0, -.15), box(.06, 2.6, .28, b)); }
    if (kind === 'tape') { const m = new THREE.Mesh(new THREE.TorusGeometry(.2, .1, 8, 20), this.glow(HOT.red)); return add(m, box(.9, .16, .02, this.glow(HOT.red), -.5, -.2)); }
    if (kind === 'cash') return add(box(.46, .28, .06, this.solid('#e8d2a0')), box(.36, .2, .02, this.glow(HOT.green), .05, .14), box(.02, .2, .08, this.solid('#8d6b3a'), -.05));
    if (kind === 'stamp') { const w = this.solid('#6a3a1e'), t = tex(512, 512, (c, s) => { c.fillStyle = '#f2ead8'; c.fillRect(0, 0, s, s); c.strokeStyle = c.fillStyle = '#c8241c'; c.lineWidth = 22; c.strokeRect(36, 156, 440, 200); c.font = `150px ${FONT}`; c.textAlign = 'center'; c.fillText('APPROVED', 256, 310); }); this.own.push(t); return add(new THREE.Mesh(new THREE.CylinderGeometry(.26, .38, 1.5, 16), w).translateY(1.4), new THREE.Mesh(new THREE.SphereGeometry(.5, 18, 12), w).translateY(2.3), box(2.6, .6, 1.5, this.solid('#8c4a26'), 0, .35), new THREE.Mesh(new THREE.BoxGeometry(2.5, .22, 1.4), this.flat('#ffffff', { map: t }))); }
    if (kind === 'light') { const m = new THREE.Mesh(new THREE.CylinderGeometry(.12, .55, 1, 20, 1, true).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.45, 1), transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })); this.own.push(m.material); return add(m); }
    if (kind === 'wire') { const c = this.glow(HOT.cyan); for (let i = 0; i < 7; i++) { const m = box(.36, .035, .05, c, (i - 3) * .24, .06, 0); m.rotation.y = i % 2 ? .9 : -.9; g.add(m); } return g; }
    if (kind === 'guard') { // dark suit, darker glasses
      const suit = this.cloth('#4a5878'), skin = this.cloth('#a8714d'), body = new THREE.Mesh(new THREE.CapsuleGeometry(.25, .62, 6, 14), suit); body.scale.z = .72; body.position.y = 1.18; const head = new THREE.Mesh(new THREE.SphereGeometry(.18, 16, 12), skin); head.position.y = 1.92; head.scale.y = 1.15; const hair = new THREE.Mesh(new THREE.SphereGeometry(.19, 16, 8, 0, 6.3, 0, 1.3), this.cloth('#08090c')); hair.position.y = 1.95;
      const arm = (y: number, r: number) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(.095, .5, 4, 10), suit); m.position.set(.27, y, 0); m.rotation.set(Math.PI / 2, 0, r); return m; }; return add(body, head, hair, box(.06, .07, .3, this.cloth('#050507'), .165, 1.95), box(.03, .3, .16, this.cloth('#efe9dc'), .24, 1.5), box(.035, .28, .05, this.cloth('#d0241c'), .25, 1.48), arm(1.3, .25), arm(1.17, -.25), ...[-.15, .15].map(z => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(.12, .6, 4, 10), suit); m.position.set(0, .42, z); return m; }), ...[-.15, .15].map(z => box(.3, .1, .16, this.cloth('#050507'), .05, .05, z)));
    }
    return g;
  }
  /** what lies or stands on the floor for a trap skill, when it isn't coins or soap */
  floor(f: Fighter, style: Style) { const o = new THREE.Group(), m = this.get(f, style === 'wall' ? 'wall' : 'wire'); if (style === 'wall') { m.position.y = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()).y / 2; m.rotation.y = Math.PI / 2; } o.add(m); return o; }
  dispose() { this.him.forEach(m => m.dispose()); this.own.forEach(o => o.dispose()); this.mats.forEach(m => m.dispose()); this.made.clear(); }
}
