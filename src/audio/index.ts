import { audio } from './engine';
import { MusicDirector } from './music';

export const music = new MusicDirector(audio);
export { audio };
// in development the audio system can be inspected from the console and by the browser tests
if (process.env.NODE_ENV === 'development' && typeof window !== 'undefined') Object.assign(window, { audio, music });
export type { MusicState } from './logic';
