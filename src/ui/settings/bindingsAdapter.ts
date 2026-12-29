// ADAPTER: swap this file's body for a re-export of Agent 2's `useBindings`, `ACTIONS`, `labelFor`, `Action` from '@/state/bindings'
// once it is merged. The controls panel and quick-start overlay import bindings only from here.
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Action = 'left' | 'right' | 'up' | 'down' | 'light' | 'heavy' | 'special' | 'block' | 'grab' | 'super' | 'pause';
export type Player = 0 | 1;
export const ACTIONS: Action[] = ['left', 'right', 'up', 'down', 'light', 'heavy', 'special', 'block', 'grab', 'super', 'pause'];
const D: Record<Player, Record<Action, string>> = {
  0: { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', light: 'KeyJ', heavy: 'KeyK', special: 'KeyL', block: 'KeyU', grab: 'KeyI', super: 'KeyO', pause: 'Escape' },
  1: { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', light: 'Numpad1', heavy: 'Numpad2', special: 'Numpad3', block: 'Numpad4', grab: 'Numpad5', super: 'Numpad6', pause: 'Escape' },
};
type B = Record<Player, Record<Action, string>>;
interface Store { bindings: B; rebind: (p: Player, a: Action, code: string) => void; reset: (p?: Player) => void; conflicts: (code: string) => { player: Player; action: Action }[] }
const clone = (): B => ({ 0: { ...D[0] }, 1: { ...D[1] } });
export const useBindings = create<Store>()(persist((set, get) => ({
  bindings: clone(),
  rebind: (p, a, code) => set(s => ({ bindings: { ...s.bindings, [p]: { ...s.bindings[p], [a]: code } } })),
  reset: p => set(s => p === undefined ? { bindings: clone() } : { bindings: { ...s.bindings, [p]: { ...D[p] } } }),
  conflicts: code => ([0, 1] as Player[]).flatMap(player => ACTIONS.filter(a => get().bindings[player][a] === code).map(action => ({ player, action }))),
}), { name: 'revolusyon-bindings-stub', skipHydration: true }));
export const labelFor = (code: string) => code.replace(/^Key|^Digit/, '').replace(/^Arrow/, 'Arrow ').replace(/^Numpad/, 'Num ');
