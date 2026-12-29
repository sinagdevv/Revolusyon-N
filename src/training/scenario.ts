/** Training has two ways in: the guided lessons, and Free Practice with any fighters and any stage */
export type Drill = 'tutorial' | 'free';
/** the lessons are always Tomas Tagay against a dummy, in this arena (a stage that already exists) */
export const TUTORIAL = { p1: 'tomas-tagay', p2: 'marites', arena: 'malacanan' } as const;
