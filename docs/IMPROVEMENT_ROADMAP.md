# REVOLUSYON — Improvement Roadmap

Based on commit `45364dd`. Nothing here is implemented. Each item needs your approval, and gameplay rules/balance stay frozen unless you approve a specific change.
Severity: **P0** game-breaking · **P1** combat & responsiveness · **P2** audio, impact frames, animation, visual polish · **P3** optional.

## What the audit means for your Phase plan

Your brief assumed hitstop, impact frames and shake still had to be built. They largely **exist already** (see `CURRENT_GAME_MECHANICS.md` §7). The real gaps are: **audio (almost entirely absent), the architecture of the feedback code (scattered, no event layer), arena reactions (wired but dead), accessibility granularity, and a few correctness bugs**. So Phase 1 is mostly *refactor + tune*, and Phase 3 (audio) is the largest piece of new work.

## P0 — Game-breaking

None found at `45364dd`. (Reported "ended before it even started" was not reproducible as a match-ending bug; see `GAMEPLAY_AUDIT.md` §2.)

## P1 — Combat and responsiveness (do first, small, high value)

| # | Item | Why | Effort | Needs 3D assets? |
|---|---|---|---|---|
| 1 | **Fix fighter overlap after Jump** (8 failing pair tests on `main`) | Real rules/choreography defect: two bodies can share a position. Needs a decision: fix in `resolve()` (`settle()` after airborne landing) — this *is* a rules change, so it needs your OK. The reference-equivalence test must keep passing for Suga-Roll / Marites. | S–M | No |
| 2 | **Guard the intro against accidental input** (ignore skip keys for ~0.4 s after mount; don't use Space/Enter as skip while the button that launched the fight is still focused) | Likely what "ended before it started" felt like | XS | No |
| 3 | **Give Rematch a start beat** ("HUSS!" or a short spotlight) instead of dropping straight into planning | Same complaint, by design today | S | No |
| 4 | **Fix the vitest alias for paths with spaces** (`fileURLToPath`) and **use `pnpm`** (repo is pnpm, local `node_modules` was installed with npm) | 5–6 test files cannot run on this machine; CI-style trust | XS | No |
| 5 | Keep `main` green: fix #1 then require `npm test` before push | Process | XS | No |

## P2 — Audio, impact frames, animation, visual polish

| # | Item | Phase | Effort | Needs 3D assets? |
|---|---|---|---|---|
| 6 | **Event-driven combat feedback layer.** Emit one typed event per confirmed outcome (`hit/block/parry/dodge/side/jump/short/clash/burst/armor/ko/…` with attacker, defender, move, power, point). `show.ts` stops calling `sound.*`/camera/FX inline; subscribers do. No change to `rules/`. | 1 | M | No |
| 7 | **Wire the arena `jolt` signal** into `Arena.update` (lights flicker, water jump, racks spark, crowd flinch, per the original spec) | 1/4 | S–M | Needs scene objects named for reactions (artists) for the richest version; a light-flicker/camera-parallax fallback needs none |
| 8 | **Tune hitstop to the target table** (light 2–3 f, heavy 4–6 f, block 2 f, perfect guard 1+2 f, finisher 6–10 f). Today light ≈3 f is on target; heavy ≈8–10 f is *longer* than target; block/parry have no dedicated hold. Make the values data (`feedback.config.ts`) | 1 | S | No |
| 9 | **Separate settings:** `reducedFlash`, `cameraShake` (0–1), keep `reducedMotion` as master. Today only all-or-nothing | 2 | S | No |
| 10 | **Selective impact frames:** keep the existing black/cream/red frame for pw>0.85 only; add painted variants (ink silhouette, brush streaks, localized colour separation, selective desaturation) in `Post`. Budget: one per turn max (already rate-limited to 1/1.1 s) | 2 | M | No (screen-space) |
| 11 | **Audio architecture:** buses `music / combat / ui / ambience / voice` + master, mute, persisted, preloaded sample support, per-sound variation and voice limiting (replace today's 3 gain nodes) | 3 | M | No |
| 12 | **Audio content:** original music (menu, mode select, select, combat layers, critical-health layer, victory sting), per-outcome SFX, per-fighter sound identity (Tomas chair/bottle, Promptita phone/glitch, Hoardencia cake bag, Mayor stamp/coins), environment beds. **Currently zero music and one global hit sound.** Must be original or licensed, so this needs a source decision from you (composer, library, or synthesis) | 3 | L | Per-fighter sounds are hung on animation events — see §Dependencies |
| 13 | Fix result-screen **turn count off by one** (`S.turn` → `past.length`) and HUD "Turn 20" on a 19-turn game | 1 | XS | No |
| 14 | Block feedback: "0 chip damage" caption → "Blocked"; always show a block spark/sound | 1 | XS | No |
| 15 | Camera: framing already adapts to separation (`3.5 + gap·0.6`); add directional impulse on hits and controlled finisher recovery; revalidate P2-3 (first spotlight half-hidden by the scene-swap wipe) | 4 | S–M | No |
| 16 | Menu atmosphere (sign reacts to selection, flicker, hanging decorations, fighter steps forward on lock-in) without adding panels | 4 | M | Background-character reactions need NPC animation clips (`people.glb`) |

## P3 — Optional

| # | Item | Note |
|---|---|---|
| 17 | Frame-hitch hunt (0.2 % of act frames >33 ms, worst 97 ms): capture with the Chrome profiler, likely first-use FX/prop/texture upload; extend `warm()` | Phase 6 |
| 18 | Surface Windows "use RTX" guidance (Chrome ignores `powerPreference` on this laptop; flag `--force_high_performance_gpu` or Windows Graphics Settings) and optionally a startup GPU-name log in dev | Dev experience |
| 19 | Per-turn "why" log in the result screen; light tutorial/controls overlay | |
| 20 | Rounds / timer / stalemate rule (always-High-Block can run forever) | **Rules change — only with approval** |
| 21 | Balance pass (preliminary spread 38–61 % across fighters; hard bot may favour first seat) | **Rules change — only with approval** |
| 22 | Pause / settings from inside a fight | |

## Dependencies on unfinished 3D assets

| Need | Current state | Impact |
|---|---|---|
| Final fighter models/rigs | All 8 GLBs exist; **Mayor Bulsa = Boy Bakal stand-in**; Promptita, Tomas, Hoardencia are proxies per spec. All share the Mixamo-style skeleton the `RIG` table in `fighter.ts` expects (82–150 joints) | Any new rig must keep bone names (`Hips, Spine…, RightForeArm…`) or `RIG` needs per-fighter maps (Phase 5) |
| Animation clip names | `looks.ts` maps move id → clip name + hit time; `tests/looks.test.ts` guards it | Renaming clips breaks the map; new clips need a `looks` entry |
| Animation event markers | **None.** The hit moment is a fraction of clip length (`hit: .5`) | Per-fighter foley and contact VFX should move to authored events (Phase 5) |
| Weapon / attachment points | Props are placed by bone-name regex (`/^(Phone\|Washboard)/` etc.) and `tip()` offsets (magic 0.42 for Marites' fan) | Must become explicit sockets before assets are replaced |
| Contact positions | Computed from bones (`mid()`, `tip()`) and arena x | Fine for placeholders; add anchors per fighter |
| Stage anchors / reaction nodes | Arenas are single baked GLBs; `jolt` has no node to drive | Artists name reactive objects (lights, water, racks, crowd) |
| Scale/pivots | `SIZE = 1.1`, feet-at-0, +Z forward, model rotated 90° in `Fighter` | Document and enforce in `3D_ASSET_INTEGRATION.md` (Phase 5) |

## Suggested order

1. **Approve & do P1 #2–#5 first** (tiny, safe), then decide on #1 (rules change).
2. Phase 1: #6 event layer + #8 config + #13/#14; Phase 2: #9/#10.
3. Phase 3: #11 then #12 (needs your audio-source decision).
4. Phase 4: #7/#15/#16. Phase 5: asset conventions. Phase 6: #17 and the full test matrix.

## Questions for you

1. Is the jump-overlap fix (touches `resolve()`) approved, given it must still match the FilPit reference?
2. For the music: original synthesis in-engine, a composer, or a licensed pack?
3. What did your teammate see when they said "It ended before it even started"? (intro skipped? rematch? a match that really ended on turn 1?)
