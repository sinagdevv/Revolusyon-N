export type IconState = 'available' | 'hover' | 'selected' | 'locked' | 'unavailable' | 'confirmed';
export interface IconDef {
  /** inner SVG markup for a 64x64 viewBox, using only these CSS variables for colour: var(--ink) dark outline/shadow, var(--c1) main fill, var(--c2) secondary/highlight, var(--paper) cream light, var(--hot) accent. */
  body: string;
}
