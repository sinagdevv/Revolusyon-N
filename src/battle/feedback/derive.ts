import { kit } from '../rules/rules';
import type { Effect, State } from '../rules/types';
import { CRITICAL_HP } from '@/audio/logic';

export interface PassiveChange { i: number; level: 'gain' | 'max' | 'spend'; stack: number }
/** what changed in each fighter's passive, lasting effects and health between the state before a turn and the state after it */
export function changes(from: State, to: State) {
  const passives: PassiveChange[] = [], effects: { i: number; effect: Effect }[] = [], heals: number[] = [], critical: number[] = [];
  for (let i = 0; i < 2; i++) {
    const a = from.f[i], b = to.f[i], p = kit(b.who).passive;
    if (b.stack > a.stack) { passives.push({ i, level: 'gain', stack: b.stack }); if (b.stack >= 3 && a.stack < 3) passives.push({ i, level: 'max', stack: 3 }); }
    else if (b.stack < a.stack && p !== 'tipsy') passives.push({ i, level: 'spend', stack: b.stack });
    for (const k of Object.keys(b.fx ?? {}) as Effect[]) if (!a.fx?.[k]) effects.push({ i, effect: k });
    if (b.hp > a.hp) heals.push(i);
    if (b.hp > 0 && b.hp <= CRITICAL_HP && a.hp > CRITICAL_HP) critical.push(i);
  }
  return { passives, effects, heals, critical };
}
