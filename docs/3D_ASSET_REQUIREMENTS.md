# REVOLUSYON — 3D Asset Requirements (for the final fighter and stage models)

What the engine **actually** expects today, so artists can deliver models that drop in. Anything marked *(proposed)* is not implemented yet and is part of the Phase 2 foundation. Nothing in the current game was replaced; the existing GLBs keep working.

## 1. Pipeline and files
FBX (Mixamo-style rig, from `Revolusyon-U`) → Blender (headless) → GLB → `gltf-transform` (dedup, prune, weld, resample, meshopt compression, WebP textures) → `public/models/fighters/<fighter-id>.glb`. Re-run with `pnpm fighters [Name…] [--force]` (`tools/convert-fighters.mjs`). Fighter ids: `suga-roll boy-bakal marites lola-volta promptita tomas-tagay hoardencia mayor-bulsa`. Loaded by `FighterModel.load('/models/fighters/<id>.glb')`; the file is shared and cloned per fighter (bones, painted materials and clips are re-created per instance).

Current files (measured): 2.0–6.0 MB, 82–150 joints, 53–193 k triangles, 5–9 materials, 15–46 clips. **Mayor Bulsa is still a Boy Bakal stand-in** (same clip list). Promptita, Tomas, Hoardencia are proxies per the design spec.

## 2. Budgets (recommended; the current worst cases exceed them)
| | target | today's worst |
|---|---|---|
| triangles per fighter (all LODs-free) | ≤ 70 k, 40–60 k typical | 193 k (Hoardencia), 171 k (Tomas) |
| joints | ≤ 120 (4 weights/vertex) | 150 (Promptita) |
| materials | ≤ 7 | 9 |
| textures | ≤ 2048², ≤ 4 per fighter, WebP via the converter | — |
| GLB size | ≤ 6 MB | 6.0 MB |
| clips | the set in §5, 30 fps baked, no scale tracks | 15–46 |
Two fighters plus two preview "ghost" clones are alive in a fight (4 skinned meshes), so budgets are ×4 at runtime.

## 3. Scale, orientation, pivots
- Rig and mesh authored in metres, **feet on Y = 0 in the rest pose**, character facing **+Z**, Y up (the game turns the model 90° itself: `inner.rotation.y = π/2`, and `Fighter` scales the root by `SIZE = 1.1`). Human height ≈ 1.7–1.8 m before scaling; hips ≈ 1 m. Origin at the feet between the soles.
- The game measures `hipH` from the rest pose and stands the fighter on whichever of feet/hands/head/hips is lowest (`FLOOR` list in `fighter.ts`), so a clean T-pose/A-pose rest pose matters. No root motion: clips must stay in place (the choreography moves the fighter).
- Lola Volta rides her e-bike: character and bike are one skinned model; her poses are *moments of clips* (`look.ride`), not code poses.

## 4. Skeleton conventions
- Mixamo names, with or without the `mixamorig:` prefix (the prefix is stripped on load): `Hips, Spine, Spine1, Spine2, Neck, Head, HeadTop_End, Left/RightShoulder, Left/RightArm, Left/RightForeArm, Left/RightHand, Left/RightUpLeg, Left/RightLeg, Left/RightFoot, Left/RightToeBase`. These 22 drive the code-driven poses and the floor contact test (`RIG` in `fighter.ts`). Finger bones are optional.
- **Helper joints** named `<Bone>Half` and `<Bone>Swing` ride halfway between a limb's bones to keep volume; clips carry them baked, and `FighterModel.fixHelpers()` recomputes them for code-driven poses. Keep the naming.
- **Skirt/cloth panels**: `Skirt<N>_0` → `Skirt<N>_1` pairs in a ring around the hips (Marites) are swung by `Fighter` from leg motion and speed.
- Prop/attachment bones used by the choreography and the material "locked part" greying (`partOf` in `model.ts`, regex on bone names): right hand `Phone|Washboard|Pipe|Chair|Bag|MechArmR|MechWheel`, left hand `Fan|MechArmL|…`, `extra` (loose gear) `BeltBag|Towel|Whip|Bottle|…`, head `Head|Neck`, limbs `Right/Left(Arm|Fore|Hand)`, legs `Leg|Foot|Toe`. A new prop needs a bone whose name matches the right group so locked skills dim the right part.
- Throwable/cut-out props are **separate bones/meshes inside the fighter GLB** and are cloned by `Props` (`src/battle/show/props.ts`): `Pipe`, `MechWheel`, `Cat*`, `Ghost*`, `Chair`, `CakeA`, `Cart`, `Wall<N>`, `Note2` (others are built procedurally). Keep these names and a sensible local origin (the prop is placed by its own origin/bounds and turned so it faces the throw).
- `tip(joint)` (weapon tip for slashes/trails) uses the hand/forearm or foot/toe bones plus a per-fighter `look.reach` offset (metres past the hand: Marites .42, Boy Bakal .7, Tomas .4…). **(proposed)** replace with explicit sockets below.

## 5. Animation clips
Names are matched exactly from `LOOKS` in `src/battle/show/looks.ts` (`tests/looks.test.ts` fails if a referenced clip is missing from a GLB). Every fighter needs: `Idle, Hit, KnockedOut, Victory, Block, BlockCrouch, Crouch, Jump, Air, WalkForward, WalkBack` (+ `Light/Heavy/Special` for Suga-Roll, `SideStepLeft/Right` for most) and **one clip per signature move**, named after the move (examples: Tomas `LazyBackhand, ChairSwing, ComeHere, BellyFlop, FakeNap, BottomsUp, BeerSpray, FlyingChair, DrinkingBuddy, KaraokeNight, LastRound, TowelSnap, DrunkenSway`; Mayor `RubberStamp, UnderReview, Approved…`). The authoritative list per fighter is the `clips` table in `looks.ts`; the current GLB clip lists are in `tools/audio/inventory.json` neighbours and `docs/CURRENT_GAME_MECHANICS.md` §10.
Timing: the engine **retimes** each clip so that the moment `hit` (0–1 of the clip's length, default .5) lands when the choreography says. So: put the contact frame at 40–60 % of the clip, keep anticipation before it and recovery after it, 30 fps, in place, no root motion, first/last pose near idle for blending. Clips for signature moves of the 3D phase additionally: `Intro`, `Hover` (and 1–2 idle variations), `SelectAnticipation`, `SelectConfirm`, `Defeat` (see `docs/PHASE_2_VISUAL_ROADMAP.md`).

## 6. Events, sockets and contact points *(proposed, not implemented)*
Today the contact moment is a fraction of the clip and attachment is by bone-name regex. For the final models please also provide:
- **Animation event markers** at least: `windup_start`, `contact` (one per hit of a multi-hit move), `release` (projectile/prop leaves the hand), `footstep_L/R`, `land`, `prop_show/prop_hide`, `voice` (optional). Embed as named empty-bone keyframes (`EV_contact`) or glTF animation extras; the engine's feedback layer will read them instead of constant fractions so sound and VFX sit on the exact frame.
- **Sockets** (empty bones/nodes parented to the skeleton) with fixed names: `socket_handR`, `socket_handL`, `socket_weaponTip` (the striking point, replacing `look.reach`), `socket_weaponBase`, `socket_head`, `socket_chest`, `socket_footL`, `socket_footR`, `socket_back` (bag/aura), `socket_prop_<name>` per signature prop.
- **Contact positions**: the hit point is currently computed from the opponent's mid body (`mid()`); keep a `socket_chest` on every fighter so impact VFX never depend on mesh dimensions.

## 7. Materials and look
- Material **names matter** (the painted pipeline keys on them): `Skin`, `Hair`, `Cloth|Shirt|Barong|Slacks|Leggings|Bike|Mech` (these are the ones tinted blue for the second player in a mirror match; keep skin and metal out of that group), `Props`, `Glass` (transparent, double-sided), `Screen` and `Glow` (emissive, unlit, `Glow` alpha-tested), and **`Ink`** for the black outline shell (a separate inverted-hull mesh per body part; it is drawn with a basic unlit material and faded with the fighter). Base-colour map only is used (the engine paints its own lighting, roughness is fixed); emissive comes from the same map.
- Painterly rendering is a post effect (Kuwahara-style strokes, edge ink, bloom) so fine texture detail under 2 px is lost: prefer clean value structure, readable silhouettes, strong colour blocks over micro-detail. Keep the fighter's signature colours (`cast.ts` colours) dominant against all stages.
- No more than one skinned mesh per material group; avoid transparent hair cards (sorting); eyes/face on the body mesh (no separate floating parts) so `shade`/`white` flashes affect everything.
- Fighters are lit by the scene; no baked lighting on characters.

## 8. Stages (see `docs/STAGE_ART_DIRECTION.md`, `docs/ENVIRONMENT_ASSET_INVENTORY.md`)
Fight runs along **x at z = 0**, half-width 4.6 m, ≥ 1.3 m between fighters, camera never inside geometry. Static scene GLB ≤ 2.5 MB, instancing for repeated props, nodes named for the reaction system *(proposed)*: `react_light_*`, `react_sway_*`, `react_crowd_*`, `react_sign_*`, `react_water_*` so the arena can drive them without code per stage.

## 9. Checklist for every delivered fighter
1. GLB passes `pnpm test` (`looks.test.ts`, `cast.test.ts`, icons/feedback tests).
2. Appears correctly in `/lab` (the model lab route) at 1:1, idle on the floor, both colourways (P1/P2 tint).
3. All clips play in place; the contact frame sits near 50 %.
4. Prop bones/meshes named per §4; materials named per §7.
5. Triangles/joints/size within §2, or a written exception.
6. (proposed) events and sockets per §6.
