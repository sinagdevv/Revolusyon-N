import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Action = 'left' | 'right' | 'up' | 'down' | 'light' | 'heavy' | 'special' | 'block' | 'grab' | 'super' | 'pause';
export const ACTIONS: Action[] = ['left', 'right', 'up', 'down', 'light', 'heavy', 'special', 'block', 'grab', 'super', 'pause'];
type Map = Record<Action, string[]>;
/** KeyboardEvent.code values; the first of each list is the primary key (the one shown on screen). Gamepads are handled in src/input/pad.ts. */
export const DEFAULT_BINDINGS: Record<0 | 1, Map> = {
  0: { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], light: ['KeyJ'], heavy: ['KeyK'], special: ['KeyL'], block: ['KeyI'], grab: ['KeyU'], super: ['KeyO'], pause: ['Escape'] },
  // the second key of each is the no-numpad set, all in one block at the right of the home row, apart from the arrows
  1: { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], light: ['Numpad1', 'Semicolon'], heavy: ['Numpad2', 'Quote'], special: ['Numpad3', 'Slash'], block: ['Numpad5', 'Period'], grab: ['Numpad4', 'Comma'], super: ['Numpad6', 'BracketRight'], pause: ['Escape'] },
};
const copy = (b: Record<0 | 1, Map>) => JSON.parse(JSON.stringify(b)) as Record<0 | 1, Map>;
export interface Conflict { player: 0 | 1; action: Action }
interface Store {
  bindings: Record<0 | 1, Map>;
  /** puts `code` first on the action; wherever else it was used (either player) it is taken off, so no key does two things */
  rebind(player: 0 | 1, action: Action, code: string): void;
  reset(player?: 0 | 1): void;
  /** everything `code` is bound to now */
  conflicts(code: string): Conflict[];
}
export const useBindings = create<Store>()(persist((set, get) => ({
  bindings: copy(DEFAULT_BINDINGS),
  rebind: (player, action, code) => set(s => {
    const b = copy(s.bindings);
    for (const p of [0, 1] as const) for (const a of ACTIONS) b[p][a] = b[p][a].filter(c => c !== code);
    // the old primary goes too (else both keys keep acting); Pause keeps Esc as a spare so a bad remap can't lock the player out
    b[player][action] = [code, ...(action === 'pause' ? b[player][action] : b[player][action].filter(c => c !== s.bindings[player][action][0]))];
    return { bindings: b };
  }),
  reset: player => set(s => ({ bindings: player === undefined ? copy(DEFAULT_BINDINGS) : { ...s.bindings, [player]: copy(DEFAULT_BINDINGS)[player] } })),
  conflicts: code => { const out: Conflict[] = [], b = get().bindings; for (const p of [0, 1] as const) for (const a of ACTIONS) if (b[p][a].includes(code)) out.push({ player: p, action: a }); return out; },
}), { name: 'revolusyon-bindings', version: 1 }));

const NAMED: Record<string, string> = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Semicolon: ';', Quote: "'", Slash: '/', Period: '.', Comma: ',', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backquote: '`', Minus: '-', Equal: '=', Space: 'Space', Escape: 'Esc', ShiftLeft: 'L-Shift', ShiftRight: 'R-Shift', ControlLeft: 'L-Ctrl', ControlRight: 'R-Ctrl', Enter: 'Enter', NumpadEnter: 'Num Enter', NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .' };
/** what to print on a key cap */
export function labelFor(code: string): string {
  if (NAMED[code]) return NAMED[code];
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad\d$/.test(code)) return `Num ${code.slice(6)}`;
  return code;
}
/** is this key (a KeyboardEvent.code) bound to Pause by either player? */
export const isPause = (code: string): boolean => ([0, 1] as const).some(p => useBindings.getState().bindings[p].pause.includes(code));
/** what to print for the Pause key */
export const pauseLabel = (): string => labelFor(useBindings.getState().bindings[0].pause[0] ?? 'Escape');
/** the pad button each action sits on (standard mapping; see src/input/pad.ts) */
const PAD: Record<Action, string> = { left: 'D-pad ←', right: 'D-pad →', up: 'D-pad ↑', down: 'D-pad ↓', light: 'X', heavy: 'Y', special: 'B', block: 'LB', grab: 'A', super: 'RB', pause: 'Start' };
export const gamepadLabelFor = (action: Action): string => PAD[action];
