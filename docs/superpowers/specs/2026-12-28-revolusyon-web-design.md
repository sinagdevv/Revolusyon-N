# Revolusyon: main page, character select, battle

## Context

Gab wants a 3D, turn-based, simultaneous-choice fighting game with a Filipino satirical cast, built as three connected parts: **Main Page -> Character + Arena Select -> Battle**. It should feel like one continuous cinematic world, not three web pages. The look comes from `theme.jpg`: painterly, dark, teal/ember lighting for the world, and loud comic impact frames for fights.

**What already exists**
- `Revolusyon-U` (Unity, a collaborator is actively pushing): rigged FBX for **Suga-Roll, Boy Bakal, Marites, Lola Volta**. All use the same 53 `mixamorig` bones. Clips: 17 / 31 / 31 / 39. Its fight rules are real-time, so they are *not* reused.
- **FilPit: Graveyard Shift** artifact (Gab's): a working version of this exact battle. Simultaneous-turn resolver, bot, skill deck, ghosts, replay, choreography and effects, for 2 fighters made of simple shapes.
- `GameJam.pdf`: full move lists and passives for 8 fighters. **Promptita, Tomas Tagay, Hoardencia, Mayor Cashiano Bulsa** have no model yet.
- `Revolusyon-N`: empty repo. Blender 4.5.10, Node 24 and pnpm 11 are installed.

**Decided with Gab**
| Topic | Choice |
|---|---|
| Engine | Three.js inside Next.js. Unity repo is the character source only |
| PvP | Same device, with a "pass the device" cover between secret picks |
| Roster | All 8 playable; 4 use proxy models |
| Main page | Filipino crossing, framed like `mainscreen.jpg` |

## Approach

One persistent full-screen Three.js canvas lives for the whole session. Screens are camera positions and scene sets inside it; React draws only the UI on top. This is what makes the moves between screens seamless.

Plain Three.js rather than React Three Fiber, because the FilPit code is already plain Three.js and drives everything per frame.

```
Revolusyon-N/
  src/app/            layout, single page, error screen
  src/ui/             MainMenu, Options, CharacterSelect, ArenaSelect, PassDevice, BattleHud, SkillDeck, Results
  src/state/          game flow state machine + saved settings
  src/engine/         renderer, post effects, camera director, asset loader, quality levels
  src/engine/scenes/  crossing, barangay, arenas/{malacanan,datacenter,kanto}
  src/battle/rules/   resolver, bot, fighters/<id>.ts        (no drawing, no Three.js import)
  src/battle/show/    Fighter, choreography, effects, sound  (from show.js)
  tools/blender/      headless scripts: convert fighters, build proxies, build scenes
  public/models/      generated GLB files
  docs/superpowers/specs/  this design, saved in the repo
```

## 1. Asset pipeline (Blender)

- **Fighters:** `convert_fighter.py` reads each FBX from `Revolusyon-U` (read-only), cleans clip names (`Rig|Idle` -> `Idle`), keeps the ink-outline meshes and exports GLB. `gltf-transform` then compresses it. Target: 35 MB FBX -> about 6 MB or less. One command re-runs it when the collaborator updates a model.
- **Proxies:** `build_proxy.py` makes the 4 missing fighters on the *same 53-bone skeleton*, with recognisable silhouettes, colours and props from the PDF art (winged-cat phone, plastic chair, cake bag, giant stamp). Swapping in a real model later means replacing one file.
- **Environments:** Blender scripts, with baked light where it helps and instancing for repeated items. Poly Haven (CC0) textures only. No real brand names on signs.
- Chrome is used to look at references (jeepneys, Bahay na Bato details, sari-sari stores), not to copy images into the game.
- Blender runs headless, so nothing is blocked by the Blender add-on, which is currently disconnected and outdated. If Gab opens Blender and updates the add-on, I can also show scenes live. No paid AI generation.

## 2. Main Page

- High-angle dusk crossing: crosswalks, instanced crowd streams, jeepneys, tricycles, buses, tangled wires, tarpaulins, lit signs, wet-road reflections.
- Slow looping camera pan plus slight mouse parallax.
- Buttons are **physical signs in the scene**, placed as in `section-placement.webp`, with real focusable HTML buttons over them for keyboard and screen readers:
  - **Options**, left: lit letter boxes
  - **Huss it out**, centre: red neon over a roll-up shutter, under the REVOLUSYON title
- **Options:** particle amount; master / music / effects volume; animation and render (quality level, resolution scale, shadows, screen effects, reduced motion). Saved in the browser and applied live.
- **No Exit button** (removed by Gab, 2026-12-28).
- **Transition:** the camera dives off the crossing, follows a jeepney down a side street and arrives in the barangay at night. The next scene loads during the dive; if it isn't ready, the shot holds on the street rather than showing a loading screen.

## 3. Character and Arena Select

- **Barangay at night**, composed like the campfire reference: all 8 fighters sit and stand around a street-side inuman/ihaw-ihaw grill, warm light against dark blue houses, smoke, string lights, sari-sari store, tin roofs.
- Hover or focus lights a fighter; choosing one **zooms the camera to them**, plays a pose and opens their panel: name, title, passive, move list, Select.
- A **roster strip** along the bottom shows 8 portraits for quick picking by mouse, keyboard or touch.
- Flow: mode (vs Player / vs Bot + difficulty) -> P1 -> P2 or bot -> arena -> battle. Mirror matches allowed, with a second colour tint.
- **Arena select:** three large live views the camera glides between: **Malacañan Palace** (white-and-mint facade, arches, fountain, flags), **The Data Center** (rack aisles, yellow cable trays, red floor lines), **Kanto ni Mang Romy** (jeepney, tricycles, awnings, wires).

## 4. Battle

**Rules.** Port `rules.js` to typed, tested code, keeping its behaviour for the existing two fighters first. Then make it data-driven so each fighter is one file, and add what the PDF needs:
- Passives: Scatter, Heat, Rumor, Charge, Token, Tipsy, Stock, Funds
- Lasting effects: Overtime, Mecha Lola, Duplicate, New Ordinance, walls, bodyguard, smoke, soap / coin / wire on the floor
- Turn effects: slowed, no dash or jump, no preview, hidden locks, delayed (Generated) skills, Undo, Copy-Paste, healing
- Randomness comes only from a stored seed, so replays are exact and online play can be added later.

*My call:* where the PDF and FilPit differ, **FilPit's turn system wins** (3-bar meter, Burst, cancels) and **the PDF wins on fighters** (moves, damage, locks, passives). An extra 1 turn of lock still applies when a skill misses, is blocked or is interrupted.

**Turn flow**
1. **Spotlight intro:** arena goes dark, a spotlight hits each fighter in turn with name card and signature pose, both light up, "HUSS!". Same for both modes, skippable.
2. **Choosing:** time frozen, camera behind and above your shoulder, orbit allowed. Ghosts act out your move against your guess; floor markers show range and end position.
3. **PvP secrecy:** P1 locks in -> cover screen "Pass to Player 2" -> P2 picks. P1's choice and prediction are never shown. When a passive makes someone lock in first (Rumor), the order swaps.
4. **Clash:** camera swings to the side; slow motion on hits, parries and dodges.
5. **Results:** rematch, full replay with cinematic angles, change fighter, main menu.

**Skill deck** follows `skill selection.jpg` and FilPit: black panel, pixel type and icons, Defense / Super / Special / Attack / Movement, DI wheel, Lock In, Hold, Flip, prediction toggles. Locked skills are grey with turns left. Opponent locks float as icons above their head, and the matching weapon or body part dims.

**Real fighters in the choreography.** `show.js` drives everything through a small `Fighter` interface (`set pose`, `tip`, `mid`, `update`...). I write a new `Fighter` with that interface, backed by the GLB models:
- Signature moves play the model's own clip, retimed to the strike moment.
- Juggles, reactions and moves without a clip (most of Suga-Roll's and all proxies') use FilPit's pose library, retargeted to the shared skeleton.
- Lola Volta stays on her e-bike, so she uses her clips plus whole-body motion instead of the pose library.

**Impact look:** slash arcs, wedge bursts, afterimages, speed lines, black/white/red impact frames, floor cracks and hit-stop from FilPit, plus per-fighter colours and comic hit words. Arenas react too: lights flicker, water jumps, racks spark, crowd flinches. Flashes are toned down by reduced motion.

## Build order

Each phase ends playable, and I show Gab screenshots before going on.

1. **Foundation:** Next.js app, engine, quality settings, fighter conversion. *Proof: all 4 real fighters animate correctly in the browser.* The riskiest part, so it goes first.
2. **Main Page:** crossing, signs, options.
3. **Select:** barangay, 4 proxies, zoom, roster strip, arena select, dive transition.
4. **Battle core:** rules port, new `Fighter`, deck, cameras, ghosts, spotlight intro, bot and PvP, with Suga-Roll and Marites in Kanto.
5. **Full cast and arenas:** other 6 move sets and passives, Malacañan and Data Center, replay.
6. **Polish:** sound mix, performance, bot balance, touch and small screens.

## Reuse

- FilPit artifact `rules.js`, `show.js`, `fight.js`, `controls.js` (pixel icons, wheels), `stage.js` (post effects), `fighters.js` (`POSE` library)
- `Revolusyon-U/Assets/Revolusyon/Art/*/*.fbx` and `Textures/`
- `Revolusyon-U/Tools/Blender/*_moves.py` for clip names and timing (attacks land at 40-60% of a clip)

## Limits and working rules

- **No git commits**; Gab commits. **No edits to `Revolusyon-U`.** The FilPit artifact stays unchanged.
- Not in this build: online play, story mode, final models for the 4 proxies.
- Target 60 fps at 1080p on Gab's RTX 2050; first screen under about 15 MB, later scenes loaded in the background.
- UI taste: no pill backgrounds behind status text, no filler subtitles.

## Verification

- **Rules (automated):** ported resolver matches the original `rules.js` over thousands of seeded turns for Suga-Roll and Marites. Tests for every fighter's moves, locks and passives. Bot-vs-bot matches for all 64 pairings must finish without illegal states; win rates flag balance problems.
- **Assets (automated):** every GLB has the 53 bones, expected clips, and is within its size limit.
- **In the browser:** drive the full path in Chrome: menu -> options saved after reload -> select -> arena -> intro -> turns -> KO -> replay -> rematch, in bot and PvP modes. Check no console errors, and that P1's pick can't be found on screen or in the page during P2's turn.
- **Visual:** screenshots of each screen side by side with its reference image.
- **Performance:** frame rate per arena during a super; memory stable over repeated rematches.
- Type check, lint, production build. Independent checks run in parallel, and rule tests are split per fighter so they stay fast.
- At the end: a project hub note in the Obsidian vault and a memory pointer.
