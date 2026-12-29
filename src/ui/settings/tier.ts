import { create } from 'zustand';

/** What the Auto governor is currently delivering. Game.tsx publishes it from the engine's resolution factor.
 *  SWAP POINT: when Agent 1's perf module exposes its effective tier, publish that here instead. */
export const useTier = create<{ label: string; set: (label: string) => void }>()(set => ({ label: 'measuring...', set: label => set({ label }) }));
/** engine resolution factor (.5..1) and frame time to a readable tier */
export const tierLabel = (auto: number, ms: number) => `${auto >= .95 ? 'High' : auto >= .75 ? 'Medium' : 'Low'} (${Math.round(1000 / Math.max(ms, 1))} fps)`;
