import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** what Training remembers in this browser: whether the tutorial was offered, finished or skipped, and how the Free Practice panel was left */
interface Progress { seen: boolean; done: boolean; panel: boolean; mark: (p: Partial<Pick<Progress, 'seen' | 'done' | 'panel'>>) => void }
export const useProgress = create<Progress>()(persist(set => ({ seen: false, done: false, panel: true, mark: p => set(p) }), { name: 'revolusyon-training', version: 1, skipHydration: true, partialize: s => ({ seen: s.seen, done: s.done, panel: s.panel }) }));
