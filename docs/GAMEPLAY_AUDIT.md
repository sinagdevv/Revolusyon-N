# REVOLUSYON — Gameplay Audit (Phase 0)

| | |
|---|---|
| Audit start | `c7d379c` "added fight parts" |
| Audit now | **`45364dd`** "added skills for other fighters" (fast-forwarded with `git pull --ff-only`, branch `main`, remote `origin` = `sinagdevv/Revolusyon-N`) |
| Working tree | untouched source; only untracked `docs/baseline/` (this audit) and `.serena/` (created by a tooling MCP, not by the audit) |
| Hardware | Windows 11, RTX 4060 Laptop GPU + Intel UHD, Chrome (headed), 1080p / 900p |
| Nothing was committed, pushed, merged or deployed |

## 1. Teammate changes pulled in (3 commits, all by Gab, 2026-12-28)

| Commit | What it did |
|---|---|
| `c8389a2` fighter transition | New `Aura`, `Poster`, `props` systems; `fighter.ts`/`model.ts` changes; auras follow passive stacks |
| `f9168ea` updated winner screen | KO call → 1.15 s → **winner poster** (shattered-glass colour poster, winner alone, stats table `tally.ts`), camera "cut" instead of sweep, new `Result` component |
| `45364dd` added skills for other fighters | **Six new battle kits** (Boy Bakal, Lola Volta, Promptita, Tomas Tagay, Hoardencia, Mayor Bulsa), 8 passives, 9 lasting `Effect`s, `bail()` (Kickback), Generated skills (`typing`), bot value for effects, `tests/cast.test.ts`, `tests/pairs/*` (64-pairing tests) |

41 files, +765 / −126. Rules engine +144 lines, choreography +87, no audio changes, no GLB changes.
**Removed:** one stray `__pycache__` file. **Mechanics affected:** roster, passives, lasting effects, bot evaluation, result flow. Combat resolution for Suga-Roll and Marites is unchanged (reference-equivalence test still passes).

## 2. "It ended before it even started." — investigation

A teammate's remark. I could not ask what they saw, so every plausible meaning was tested instead of assumed.

| Hypothesis | Test | Result |
|---|---|---|
| Match is already over / wrong HP at start | `fresh()` for all 64 pairings × 25 seeds (1,600 games) | **No.** 0 bad initial states. All start 100/100, `over = 0`. |
| Turn-1 K.O. / premature win condition | Same 1,600 random-play games | **No.** 0 first-turn K.O.s; shortest game 17 turns, no game failed to finish in 80. |
| Bot acts or resolves on its own at match start | Live: 4 VS BOT combos with new fighters (Tomas/Marites, Hoardencia/Promptita, Mayor/Lola, Boy/Tomas) logged phase timeline | **No.** `intro (≈5.6 s) → plan`, HP 100/100, `past = 0`, no auto-resolution. |
| Invalid / missing battle kit | `canFight` for all 8; load error screen | **No.** All 8 load; no console errors or warnings in any run. |
| Asset-loading race | Rapid-input run (below) + normal runs | No crash/error. See next row. |
| **Intro skipped instantly by an early input** | Press Space, Enter and click the canvas the moment `.fight` mounts (2 combos) | **YES, reproduced 2/2.** The timeline has no `intro` entry at all: the fight jumps straight to turn 1 `plan`. |
| PvP start | Hoardencia v Mayor, PvP (and Marites mirror on the previous HEAD) | Intro → "Pass to Player 1" cover → pick → "Pass to Player 2". Opponent's pick never exposed in `view.draft`. No early end. |
| State leaking between matches | Full 15-turn match → **Rematch** → inspect state | **No leak.** Turn 1, HP 100/100, meter 50/50, burst 50/50, stacks 0, locks 0, effects 0, traps 0, `past` empty, poster off. |
| Rematch "starts" instantly | Same run | **By design / worth knowing:** Rematch goes straight to *plan*, skipping the spotlight intro, no "HUSS!". Could feel like the fight had no start. |
| Leave to menu | Deck → Leave → confirm | Returns to the main menu cleanly. |
| Countdown/timer | Code read | None exists (no timers anywhere). |

**Conclusion.** No evidence of an engine-level premature match end. The two reproducible explanations are: **(a)** the spotlight intro (the only "start" ceremony) is skipped by any stray Space / Enter / click, and the same keys also activate the "Fight here" button that precedes it; **(b)** Rematch has no start sequence. Recommend asking the teammate which screen they were on. Confirmed-but-unrelated bug found on the way: see P1-1.

## 3. Confirmed bugs

Severity: **P0** game-breaking · **P1** combat/responsiveness · **P2** audio/impact/animation/visual · **P3** optional.

| ID | Sev | Bug | Reproduction | Evidence |
|---|---|---|---|---|
| P1-1 | P1 | **Fighters can end a turn standing inside each other after a Jump.** 8 of 64 new pair tests fail on `main`. | `npx vitest run` with the alias fixed: `hoardencia v suga-roll`, `mayor-bulsa v marites`, `mayor-bulsa v lola-volta`, `lola-volta v promptita`, `boy-bakal v mayor-bulsa`, `promptita v hoardencia`, `marites v lola-volta`, `marites v mayor-bulsa`. Error `standing inside each other after jump,…` (also `parry,jump`, `dodge,jump`, `bodyguard,jump`). Assertion is `|x₀ − x₁| < 0.3`. | Test run, 8 failed / 151 passed |
| P1-2 | P1 | Stray input skips the whole intro (see §2) | Press Space/Enter/click as soon as the fight screen appears | `docs/baseline/data/start-bot-rapid.json` |
| P1-3 | P1 | Tests cannot run on this machine's path: `vitest.config.ts` builds the `@` alias from `import.meta.url`, which URL-encodes the space in `John Ray`. **5 of 8 files fail to import** (now 6 of 18). Not a game bug. | `npm test` / `pnpm test` in this folder | Fixed only in my scratch config |
| P1-4 | P1 | `main` ships red tests (the 8 above) | as P1-1 | |
| P2-1 | P2 | Result table reads **"16 turns" for a 15-turn match** (uses `S.turn`, which is already incremented). Also the HUD says "Turn 20" on a 19-turn game. | Finish any match | `docs/baseline/19-winner-screen-new.png`, `14-result.png` |
| P2-2 | P2 | Blocking a light attack reports **"holds. 0 chip damage."** (`round(4×0.12) = 0`). Fine rule, awkward feedback. | Block Fan Slap / Quick Tap | Turn log in `match-normal.json` |
| P2-3 | P2 | Intro first spotlight overlaps the scene-swap brush wipe (arena half-covered with black strokes, fighters tiny) | Screenshot at ≈1.2 s after "Fight here" | `09-intro-spot0.png` (old HEAD; **not revalidated** at `45364dd`) |
| P2-4 | P2 | Arena "jolt" signal is never consumed (see §4) | grep | |

No P0 (game-breaking) defect was found at `45364dd`.

## 4. Revalidation of earlier findings against `45364dd`

| Earlier finding | Status | Detail |
|---|---|---|
| Arena `jolt` signal has no consumer | **Still valid** | `show.ts` calls `cb.jolt(1|2)`; `battle.ts` stores it in `this.jolt` and zeroes it each frame; `arena.update(e, clock)` is never given it and nothing in `src/engine` reads it. The spec promise "arenas react" is not implemented. |
| Only 2 of 8 fighters have battle kits | **Obsolete — fixed** | All 8 now fight. 1,600-game headless sweep and 4 live matches with new fighters pass. |
| Missing audio/visual feedback for outcomes | **Partly valid** | Visual: block/parry/dodge/side/jump/short all have dedicated choreography + callouts ("Sidestep!"). New: `K.O.!` call, winner poster, auras. Audio: **unchanged** (`sound.ts` 60 lines): no music, one global `hit(p)`, no per-fighter/material sounds, no dedicated block/counter/KO/victory/footstep/miss sounds, 3 gain nodes only. |
| Act-phase frame spikes up to 126 ms | **Still valid, slightly smaller** | Production, RTX 4060, 1080p: old max 126 ms → new **97 ms**; frames >33 ms: 4 / 1,998 → **5 / 2,321** (≈0.2 %). p99 20.9 → 13.9 ms. Cause not yet identified (first use of an FX/prop/shader is the leading suspect; `warm()` was extended for props). |
| Integrated GPU vs RTX 4060 | **Still valid** | Plain Chrome selects **Intel UHD** (`powerPreference:'high-performance'` is ignored on this laptop). `--force_high_performance_gpu` selects the RTX. Intel (old HEAD): barangay p95 41.7 ms, act p99 55.6 ms, 61 / 921 frames >33 ms. Not re-measured on the iGPU at the new HEAD. |
| GLB/animation compatibility | **Valid and now enforced** | `tests/looks.test.ts` fails if any clip named in `looks.ts` is missing from the GLB; passes for all 8. Mayor Bulsa is still a Boy Bakal stand-in (identical clip list). GLBs unchanged by the update. |
| Port equals FilPit rules | **Still valid** | `tests/rules.test.ts` passes. |

## 5. Playtest observations (grounded in the runs)

**Live matches played:** 3 full matches (19 turns vs the normal bot, a loss; one vs the easy bot with replay/rematch; 15 turns vs the easy bot with Tomas Tagay v Hoardencia, a loss), PvP start, replay, rematch, leave. All screens and transitions worked; zero console errors/warnings in every run.

- **What works:** the turn rhythm is readable. The ghost preview + floor reach markers + "guess" half of the deck make the mind game legible. Cinematic feedback on big hits is already strong (juggle, comic word, hit counter, slam crack). The new winner poster is a high point.
- **Turn pacing:** acting phase 1.3–5.3 s per turn (mean ≈ 2.5 s over 19 turns); a match is 15–27 turns, so roughly 1.5–3 min of watching plus planning.
- **Confusing:** the deck is dense (5 categories × 2 halves, DI wheels, Flip/Free Cancel/Whiff Cancel toggles); "advantage" numbers and frame counts appear without explanation; no tutorial. The turn-counter off-by-one adds doubt about what happened.
- **Weak feedback:** blocks of light attacks (0 chip), "short"/whiff outcomes rely on captions; audio does not distinguish fighters, materials or outcome class.
- **Understanding win/loss:** the result screen now helps (health left, damage dealt, best hit). A per-turn log of *why* a turn resolved the way it did exists only as the one-line caption.
- **Bot:** clearly stronger than random (random loses 40/40 to normal and hard). It happily mixes in low/overhead/grab mix-ups against a High-Block-only player (observed live: Towel Whip beat High Block twice).
- **Exploits:** no single-move spam beats the hard bot (30 "always X" runs × 16 games: spamming lost 88–100 %). The one stall pattern is always-High-Block: 2 / 16 games hit the 80-turn cap, because the game has no timer.

## 6. Balance snapshot (preliminary — small samples)

| Run | Result |
|---|---|
| Suga-Roll v Marites, easy/normal/hard bots, 24 games per cell | Suga-Roll 50–71 % at easy/normal; at hard, **P1 won 75 % in both seat orders** (possible first-seat advantage at hard; n=24, ±20 %) |
| All 8 fighters, normal bot vs normal bot, 224 games | Promptita 61 %, Suga-Roll 59 %, Lola Volta 59 %, Marites 54 %, Boy Bakal 48 %, Mayor Bulsa 43 %, Tomas Tagay 39 %, Hoardencia 38 %. P1 41 % / P2 59 %, 0 draws, avg 24.4 turns |

These are indicative only (4 seeds per pairing). They do not justify balance changes; Phase 1 keeps balance as-is.

## 7. Performance baseline

Production build (`next build && next start`), Chrome headed, RTX 4060 forced, 1920×1080, frame interval measured with `requestAnimationFrame` (display ran ≈144 Hz; the engine renders at most every 11.5 ms).

| Phase | Old HEAD `c7d379c` mean / p99 / max (ms) | New HEAD `45364dd` mean / p99 / max (ms) |
|---|---|---|
| Menu (street) | 8.4 / 27.8 / 69 | invalid sample (window throttled, 5 frames) |
| Alley signs | 7.0 / 7.5 / 21 | 7.0 / 13.2 / 14 |
| Barangay select | 15.8 / 21.1 / 21 | 16.1 / 21.0 / 27.6 |
| Arena select | 7.0 / 8.2 / 14 | 7.0 / 7.2 / 13.9 |
| Fight intro | 7.1 / 13.6 / 14 | 7.0 / 13.7 / 20.8 |
| Plan (ghosts on) | 7.1 / 13.8 / 14 | 7.2 / 14.0 / **41.7** (3 frames >33 ms) |
| Act (8 turns pooled) | 8.1 / 20.9 / **125.8** | 7.2 / 13.9 / **97.3** |
| JS heap | 221 MB | 191 MB |

Reading: the 60 fps goal is met on the RTX in every phase except for rare hitches. The barangay select scene is the heaviest steady scene (≈14 ms cadence p50 vs 7 elsewhere). Dev build (`next dev`) engine frame time was 15–36 ms, so judge speed from production only.

## 8. Not tested (be aware)

Audio *listening* quality and A/V sync (no ears; only the call sites were audited) · touch/phone layouts · resolutions other than 1600×900 and 1920×1080 · browser tab switching · Reduced-motion on/off A/B · Low/Medium quality · Firefox/Safari/Edge · the `/lab` developer route · deterministic *before/after presentation* comparison (no presentation changes exist yet, so there is nothing to compare; the rules-level determinism is covered by the reference test) · iGPU numbers at the new HEAD · the Phase-0 "hitstop at 60 fps" values come from a dev build.

## 9. Evidence index

`docs/baseline/*.png` screenshots · `docs/baseline/data/` raw numbers: `perf-*.json`, `hitstop.json`, `start-*.json`, `life.json`, `bot-sim-*.txt`, `headless-sweep-64pairs-45364dd.txt`, `match-normal.json`.
