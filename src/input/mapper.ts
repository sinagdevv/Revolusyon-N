import { KEY } from '@/suntukan/sim';
import type { Action } from '@/state/bindings';

const BIT: Partial<Record<Action, number>> = { left: KEY.left, right: KEY.right, up: KEY.up, down: KEY.down, light: KEY.light, heavy: KEY.heavy, special: KEY.special, super: KEY.super };
/**
 * Actions to the sim's key bits for one fighter looking `face` (1 right, -1 left).
 * The sim has no Block or Grab key: blocking is holding away from the opponent, so `block` becomes the away bit and flips when the sides switch;
 * a grab is Light+Heavy together, so `grab` is sent on the frame it goes down only (held, it would mash the chord).
 */
export function toBits(held: ReadonlySet<Action>, tapped: ReadonlySet<Action>, face: number): number {
  let k = 0; const back = face > 0 ? KEY.left : KEY.right;
  for (const a of held) k |= BIT[a] ?? (a === 'block' ? back : 0);
  for (const a of tapped) k |= BIT[a] ?? (a === 'block' ? back : a === 'grab' ? KEY.light | KEY.heavy : 0);
  return k;
}
