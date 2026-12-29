# Lighting Guidelines

Each stage: one **key** (directional, colour-matched to the story), one **hemisphere fill** (sky/ground colours, never flat white), **practical** point lights (lamps, signs, screens), and a **rim** from the opposite side for separation. Shadows lean cool.

Current character presets (`src/engine/look.ts`): studio, malacanan (warm cream/gold), datacenter (cold cyan rim), kanto (orange key, teal rim), manila-bay (sunset key, cool sea rim), monumento (sodium key, cool headlight rim), cubao-expo (tungsten key, red neon rim).

Rules: keep fill ≥ .8 so fighters read against dark backdrops; keep real-time lights to a handful (each costs every fragment); characters should pick up the stage's colour, not a fixed studio colour; never raise exposure to fix a dark stage, raise the hemisphere (this is how Monumento and Cubao Expo were brightened).

Not yet wired: presets are used by the lookdev viewer; in fights each stage keeps its own lights.
