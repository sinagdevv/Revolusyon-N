# Artist Integration Guide (for Vince)

Everything here is measured from the eight GLBs in `public/models/fighters/` and the loader in `src/battle/show/model.ts`. Nothing is a new limit: the current models already pass, so anything at or below these numbers is proven to run.

## What the engine does to your file (and does not)
- The GLB is **never modified**. `FighterModel` clones it (`SkeletonUtils.clone`) and builds runtime materials from your `map`. Your textures, rigs and clips stay as authored.
- Runtime materials are chosen by **material name**: `Ink` (outline shell), `Glass`, `Screen`/`Glow` (emissive), anything else = painted opaque. Keep these names if you use those roles.
- Bones are read with any `mixamorig:` prefix stripped. Hands, held gear and limbs are grouped by **bone-name prefix** (`partOf` in `model.ts`): `Phone, Washboard, Pipe, Chair, Bag, MechArmR, MechForeArmR, MechWheel` (right hand), `Fan, MechArmL, MechForeArmL, MechHandL, MechFingers` (left hand), `BeltBag, Towel, Whip, Bottle, Lanyard, Basket, vegetables` (extra gear). That grouping drives the dim-when-hidden effect. If you rename gear bones, tell us and we extend the pattern; do not rely on it silently.

## Orientation, scale, origin
Faces **+Z**, feet at **y = 0**, origin at the feet, metres, Y up. Gameplay distance is a 1-D number in the rules and is **not** derived from model size, so a bigger silhouette (Mecha Lola) never changes reach.

## Measured budgets of the current models
| Fighter | Triangles | Bones | Clips | GLB size |
|---|---|---|---|---|
| Suga-Roll | 63k | 86 | 15 | 1.9 MB |
| Boy Bakal | 69k | 82 | 29 | 2.4 MB |
| Marites | 63k | 119 | 29 | 3.3 MB |
| Lola Volta | 142k | 119 | 46 | 5.6 MB |
| Promptita | 84k | 150 | 32 | 4.8 MB |
| Tomas Tagay | 171k | 144 | 30 | 5.7 MB |
| Hoardencia | 193k | 121 | 30 | 5.0 MB |
| Mayor Bulsa | 54k | 82 | 29 | 2.1 MB |

Two fighters are on screen in a fight. All eight at once in the lookdev viewer report 1.38 M rendered triangles (about 0.84 M of mesh, plus the shadow pass) and 264 draw calls. The RTX 4060 holds well over 130 fps in a fight, so **up to roughly 200k triangles per fighter is proven**. Texture budgets: keep one 2048 map per material group; small props need no more than 512–1024.

## Skeleton, clips, root motion
Clips are looked up by **name**; the set in use is listed in the lookdev viewer (`/lab`, dev only). Clips common to the current fighters (not every fighter has every one; Suga-Roll has only 15): `Idle, WalkForward, WalkBack, Jump, Hit, Block, Crouch, KnockedOut, Victory, Entrance`, plus one clip per skill, named after the skill. Check the lookdev dropdown for the exact list per fighter before renaming anything. Lola already has the full `Mecha*` set (`MechaIdle … MechaVictory`, `MechaLola` transform) and `Mecha*` bones; keep those names. **No root motion**: the engine moves the fighter; clips must animate in place.

## Textures and materials
sRGB for colour maps, linear for data maps. Hand-painted shading in the albedo is respected: the brush pass is a parameter (`strength` in `paint()`), and the character path keeps your map as the base colour. Avoid baking hard black outlines; the `Ink` shell handles the line.

## Transformation states (Mecha Lola)
Keep both states in one GLB with the existing clip prefixes, or deliver the mech as a second GLB and we add a registry entry. Large bounds are fine: the lookdev "bounds" box shows each model's extent and the camera is framed from the rules distance, not the mesh.

## Validation procedure
1. Drop the GLB in `public/models/fighters/<id>.glb`.
2. Open `http://localhost:3000/lab`: check bounds (feet on the floor, facing the camera), pick each clip, switch the lighting presets (one per arena).
3. Start a fight with that character and compare against the old model.
4. Check the triangle/draw-call line in the lab and the frame-time report.
5. `pnpm test` must stay green: gameplay is independent of the model.

---

## Update: Vince's updated roster is integrated (Revolusyon-U `da718bc`)
**Pipeline (`pnpm fighters --force`, needs Blender 4.5):** FBX from `../Revolusyon-U/Assets/Revolusyon/Art/<Name>/` → Blender (`tools/blender/convert_fighter.py`) → compressed GLB in `public/models/fighters/<id>.glb`. The repo stores art in **Git LFS**: clone with `GIT_LFS_SKIP_SMUDGE=1`, then `git lfs pull --include="Assets/Revolusyon/Art/**"` or the FBX/PNG files are 130-byte pointers.

**What changed in the converter**
- The converter used to import only the colour map and force roughness 1 / metallic 0, dropping Vince's `T_*_N` (bump) and `T_*_Mask` (metal and shine) textures. It now imports both. The Unity mask is **R = metallic, A = smoothness**; it is repacked to glTF's **G = roughness (1 − smoothness), B = metallic**. Bump maps are read as non-colour data. Glass, Glow and Screen keep their colour/alpha only.
- Lossy compression: colour maps webp q86; bump and metal/shine maps q95. Sources are 1024², kept at 1024².
- **Mayor:** the converter no longer substitutes Boy Bakal. The Unity folder `MayorCashiano` maps to the game id `mayor-bulsa` (`GAME_ID` in `tools/convert-fighters.mjs`), so he now has his own model and 30 clips.
- At runtime (`src/battle/show/model.ts`) the painted material now receives the bump, metalness and roughness maps; the colour map and its 30% self-light are unchanged. A character-only rim term (additive, per-arena colour from `src/engine/look.ts`, set in `Battle` via `FighterModel.light(arena)`) separates fighters from the background without adding a stage light.

**Measured, new files** (old values in the table above): Boy Bakal 61.6k tris / 29 clips / 3.9 MB · Hoardencia 109k / 30 / 6.1 MB · Marites 55.6k / 30 / 5.0 MB · Lola Volta 93.6k / 54 / 8.3 MB · Mayor 97.1k / 30 / 7.4 MB · Suga-Roll 57.6k / 27 / 3.7 MB · Promptita 69.0k / 32 / 6.4 MB · Tomas 91.0k / 30 / 6.1 MB. No clip the game used before was lost for the seven existing fighters; Suga-Roll gained 12, Lola 8.
**Open:** the GLBs also contain `Old*` pieces ("effect pieces that still use the first paintings" per Vince's importer); they render nothing odd in the lineup and fights checked so far, but their intended use should be confirmed with Vince. Lola still shows her bike in fights until the Mecha transformation, as before; the Unity README describes the bike appearing only at character select, so the intended web behaviour should be confirmed. Only Lola vs Mayor was checked in a fight; the other pairings are not yet verified in play.
Backup of the previous GLBs: `.cache/old-glb/` (and git history).

**Decisions made while integrating (please confirm):** (1) the per-model size test went from 6 MB to **9 MB**, because three maps per material roughly doubled textures (largest: Lola 8.3 MB; the eight models total about 47 MB, was about 29 MB), so each fight now downloads two models of 4–8 MB; lowering webp quality would shrink them but cost painted detail. (2) A tinted see-through `Glass` (Marites) may be a plain colour with no texture; the game now uses that colour and opacity. (3) Mayor's `looks.ts` entry now points at his own clips (RequestDenied, NoComment, Approved, NewOrdinance, RedTape, Bribe, RibbonCutting, Bodyguard, RingJab, BriefcaseSwing, Shakedown, RubberStamp, UnderReview, Motorcade, OfficialLeave); his `LoaferKick` and `Air` clips have no matching move yet. His animation timing (hit frame `.5`) is a placeholder like the other fighters' and has not been tuned against Vince's clips.

---

## Update (character fidelity pass, deadline day)
- **Source check:** `Revolusyon-U` is still at `da718bc`; `Source/Characters/*` holds the `.blend` sculpts, painted maps and Vince's `previews/COMPARE_*.jpg` / `HEAD_VIEWS.jpg` (pulled through LFS and used as the visual reference). Nothing in Vince's repo was modified and no legacy `export_*.py` was run.
- **Finding 1: textures were being halved.** His skin, cloth, gear and prop paintings and bump maps are 2048², and the converter shrank everything to 1024. Now kept at up to 2048 (`Old*` effect pieces and `Glow` stay 1024). Colour webp q86, bump and metal/shine q93.
- **Finding 2: geometry is not the problem.** `weld()` merged zero vertices (79,309 before and after on Tomas), and Blender renders of the FBX, the raw GLB and the welded GLB show identical smooth shading. Triangle counts are lower than the old models because the new files are leaner, not because of decimation.
- **Finding 3: the game shader was posterising skin.** The character material's light stepping (`steps .45`) turned cheeks and brows into flat planes and the painterly post filter added to it. Characters now use `steps .18, strength .12`, and the post filter radius dropped from .16 to .11 (high) and .13 to .09 (medium). A `FighterModel.authored(on)` switch (dev, `lab.authored(true)` in `/lab`) swaps in the authored materials as plain PBR for comparison.
- **Finding 4: animation was sampled at half rate.** The sources are 60 fps with a key every frame; the converter exported every second frame. Now `export_frame_step=1` (+0.1–0.6 MB per model).
- **Sizes after all this:** Boy Bakal 6.2 MB, Hoardencia 8.9, Marites 7.4, Mayor 10.3, Lola 12.7, Suga-Roll 5.6, Promptita 9.8, Tomas 8.2 (total ≈ 69 MB; was ≈ 47). The test cap is 14 MB. Each fight loads two models; the heaviest pair is about 23 MB.
- Previous builds are kept in `.cache/glb-1024/` (1024 textures, full-frame animation), `.cache/glb-step2/` (half-rate animation) and `.cache/old-glb/` (first import).
