import * as THREE from 'three';
import type { FeedbackBus, FeedbackEvent } from './events';

/** The slice of Fx this needs, so a test can stand in for it. */
export interface PassiveFxHost { still: boolean; burst(p: THREE.Vector3, n: number, o?: { col?: THREE.Color | THREE.Color[]; size?: number; life?: number; g?: number; drag?: number; v?: number; up?: number }): void; put(pool: unknown, p: THREE.Vector3, o: { size?: number; col?: THREE.Color; life?: number; thick?: number }): void; rings: unknown }
const HEAL = [new THREE.Color('#6dff9a').multiplyScalar(2), new THREE.Color(2, 2, 2)], RED = new THREE.Color('#ff3a3a').multiplyScalar(2), _p = new THREE.Vector3();

/** Passive and status feedback in the fighter's own colours, from the confirmed event stream only (the rules have already decided; this just shows it).
 *  Stacks gained, full and spent; healing; the critical-health crossing. Draws through the shared pooled Fx, so there is no allocation per event and its budget is Fx's.
 *  `at(i)` is the fighter's world position, `tones(i)` their two colours (already glow-bright). Returns the unsubscribe. */
export function passiveFx(bus: FeedbackBus, fx: PassiveFxHost, at: (i: number) => THREE.Vector3, tones: (i: number) => THREE.Color[]) {
  return bus.on((e: FeedbackEvent) => {
    if (e.a < 0 || fx.still) return;   // reduced motion: the HUD and aura symbols already say it
    const p = _p.copy(e.point ? _p.set(e.point.x, e.point.y, e.point.z) : at(e.a)); if (!e.point) p.y += 1.1; const c = tones(e.a);
    switch (e.kind) {
      case 'passive':
        if (e.level === 'gain') { fx.burst(p, 7, { col: c, size: .06, life: .45, g: -1, v: 3, up: 1.5 }); fx.put(fx.rings, p, { size: .9, col: c[0], life: .3, thick: .3 }); }
        else if (e.level === 'max') { fx.burst(p, 16, { col: [...c, new THREE.Color(2, 2, 2)], size: .08, life: .7, g: 1, v: 6, up: 2 }); fx.put(fx.rings, p, { size: 1.6, col: c[0], life: .4, thick: .35 }); fx.put(fx.rings, p, { size: 1, col: c[1] ?? c[0], life: .3, thick: .5 }); }
        else if (e.level === 'spend') fx.burst(p, 14, { col: c, size: .07, life: .5, g: 3, v: 9, drag: 1.5 });
        break;
      case 'heal': fx.burst(p, 9, { col: HEAL, size: .06, life: .8, g: -1.5, v: 2.2, up: 1.8 }); break;
      case 'critical': fx.put(fx.rings, p, { size: 2, col: RED, life: .6, thick: .25 }); break;
    }
  });
}
