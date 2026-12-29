import type { Action } from '@/state/bindings';

/** standard-mapping buttons: X light, Y heavy, B special, A grab, LB/LT block, RB/RT super, Start pause, d-pad or left stick to move */
const BUTTON: [number, Action][] = [[2, 'light'], [3, 'heavy'], [1, 'special'], [0, 'grab'], [4, 'block'], [6, 'block'], [5, 'super'], [7, 'super'], [9, 'pause'], [12, 'up'], [13, 'down'], [14, 'left'], [15, 'right']];
export const DEADZONE = .4;
type Pad = { buttons: ArrayLike<{ pressed: boolean }>; axes: ArrayLike<number> };
/** what a pad holds right now */
export function padActions(p: Pad | null | undefined): Set<Action> {
  const out = new Set<Action>(); if (!p) return out;
  for (const [i, a] of BUTTON) if (p.buttons[i]?.pressed) out.add(a);
  const x = p.axes[0] ?? 0, y = p.axes[1] ?? 0;
  if (x < -DEADZONE) out.add('left'); else if (x > DEADZONE) out.add('right');
  if (y < -DEADZONE) out.add('up'); else if (y > DEADZONE) out.add('down');
  return out;
}
/** the connected pads, in the order the browser lists them: the first is player 1, the second player 2 */
export const pads = (): Pad[] => (typeof navigator !== 'undefined' && navigator.getGamepads ? [...navigator.getGamepads()].filter((p): p is Gamepad => !!p && p.connected) : []);
