/** The one place the loading bar's numbers come from. Today: how many of the background scenes are ready.
 *  SWAP POINT: when the fighter loader exposes a `progress` subscription, return its 0..1 ratio and label from here. */
export interface LoadState { ratio: number | null; label: string }
const NAMES = ['the alley', 'the café', 'the barangay', 'the arenas'];
export const sceneLoad = (ready: number): LoadState => ({ ratio: Math.min(1, Math.max(0, ready / NAMES.length)), label: ready >= NAMES.length ? 'Ready' : `Loading ${NAMES[Math.max(0, ready)]}` });
/** the fight itself is being built: no honest ratio exists, so the bar says so by being indeterminate */
export const fightLoad: LoadState = { ratio: null, label: 'Getting the arena ready' };
