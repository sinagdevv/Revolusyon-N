/**
 * Character lighting per arena: the fighter's key, fill and rim colours, so the same model sits in every location.
 * Presentation only. The lookdev viewer applies these today; the fight scenes keep their own lights until final models arrive.
 */
export type Look = { sky: string; ground: string; fill: number; key: string; keyI: number; keyAt: [number, number, number]; rim: string; rimI: number; bg: string };

export const LOOKS: Record<string, Look> = {
  studio:       { sky: '#a8b4c0', ground: '#58524e', fill: 1.0, key: '#fff2dc', keyI: 2.2, keyAt: [3, 6, 5],  rim: '#9fb8d8', rimI: 1.0, bg: '#2a2e34' },
  malacanan:    { sky: '#b6aa8c', ground: '#4a3c2e', fill: .9,  key: '#ffd49a', keyI: 2.2, keyAt: [-4, 6, 5], rim: '#e8c070', rimI: 1.2, bg: '#1c1812' },
  datacenter:   { sky: '#8cb4d8', ground: '#2a3040', fill: .9,  key: '#cfe4ff', keyI: 1.9, keyAt: [0, 7, 3],  rim: '#5fd0e0', rimI: 1.6, bg: '#0c1420' },
  kanto:        { sky: '#7fb0bc', ground: '#50302c', fill: .85, key: '#ff9d6a', keyI: 2.1, keyAt: [-5, 5, 5], rim: '#5fd0e0', rimI: 1.3, bg: '#12303a' },
  'manila-bay': { sky: '#f0b080', ground: '#2c4660', fill: .95, key: '#ffb060', keyI: 2.4, keyAt: [6, 4, 3],  rim: '#6aa4d8', rimI: 1.3, bg: '#3a2c40' },
  monumento:    { sky: '#86a6cc', ground: '#4a3c30', fill: .8,  key: '#ffb050', keyI: 1.9, keyAt: [-4, 6, 4], rim: '#a8c4e0', rimI: 1.4, bg: '#0e1624' },
  'cubao-expo': { sky: '#7a98c4', ground: '#5a4638', fill: .85, key: '#ffc27a', keyI: 2.0, keyAt: [4, 5, 5],  rim: '#e0504a', rimI: 1.2, bg: '#10162a' },
};
