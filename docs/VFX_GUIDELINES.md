# VFX Guidelines

Status: guidelines only. The illustrated particle library and per-fighter particle sets from the brief are **not implemented in this pass**. Existing effects live in `src/battle/show/fx.ts` and the feedback layer (`src/battle/feedback/`) and are unchanged.

## Principles to build to
- Painted silhouettes (shards, crumbs, coins, bills, slot symbols, sparks), not glowing circles.
- Directional velocity, gravity, drag, short life; pooled/instanced; ground-aware.
- Intensity follows the existing reaction levels (light, heavy, special, super, KO). Strongest effects only for decisive moments.
- Tie to confirmed events from the feedback bus; never invent abilities or change outcomes.
- Respect `reducedMotion`, `reducedFlash`, `shake`.

## Per-fighter palette to implement
Tomas: amber droplets, foam, turquoise plastic shards. Promptita: pixel fragments, cyan/magenta split. Hoardencia: crumbs, chocolate, caramel streaks. Mayor: peso bills, coins, crimson ink. Marites: speech fragments, fan streaks, bubbles. Suga-Roll: coins, slot symbols, sparks. Boy Bakal: hot sparks, concrete, dust. Lola: arcs, battery discharge, tire dust.
