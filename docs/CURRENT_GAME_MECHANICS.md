# REVOLUSYON — Current Game Mechanics

Audit of commit **`45364dd`** (was `c7d379c` when Phase 0 started; three teammate commits were fast-forwarded in, see `GAMEPLAY_AUDIT.md`).
Everything below was read from the source or measured in the running game. Anything not verified says so.

## 1. What the game is

**A simultaneous, hidden-choice, turn-based 3D fighter.** It is not real time. There is no timer, no round system and no hit-box collision.

1. Both fighters secretly pick one skill per turn (time is frozen while picking, there is no countdown).
2. Both choices go into a pure function, `resolve()`, which returns the whole next turn at once.
3. The screen then *performs* that already-decided turn as choreography (1.3 to 5.3 s measured), and back to picking.
4. First fighter to 0 HP loses. If both hit 0 on the same turn it is a **Double K.O.**

It is a port of the *FilPit: Graveyard Shift* prototype. `tests/rules.test.ts` runs the original `tools/reference/filpit/rules.js` side by side with `rules.ts` over thousands of seeded turns per pairing and requires identical state, beats and damage (Laundry Day set to 38 per the design sheet). That test passes at `45364dd`.

## 2. Architecture

| Layer | Files | Notes |
|---|---|---|
| Framework | Next.js 16.5 (Turbopack), React 19, Three.js 0.188, zustand 5 | Plain Three.js, not R3F. One `<canvas>` for the whole session. |
| Rules (no drawing) | `src/battle/rules/{rules,types,bot,tally,cast}.ts`, `fighters/*.ts` | `resolve(state, [choiceA, choiceB]) → Turn`. Pure, seeded (`S.seed`), no `Math.random`. |
| Battle controller | `src/battle/battle.ts` | Phases `intro → cover? → plan → act → over → replay`. Owns camera, secrecy of choices, bot call. |
| Choreography | `src/battle/show/show.ts` (+ `fx.ts`, `fighter.ts`, `aura.ts`, `props.ts`, `poster.ts`) | Turns a `Turn` into a timed queue of poses, tweens, FX, camera shots. |
| Engine | `src/engine/engine.ts`, `post.ts`, `scenes/*`, `assets.ts`, `sound.ts` | One WebGL renderer, painterly post-process, scene swapping with brush-stroke wipe. |
| UI | `src/ui/{Game,Select,Fight,Deck,Options}.tsx` | HTML over the canvas; the main menu and mode selection are 3D signs with real buttons laid on top. |
| State | `src/state/match.ts` (flow step, mode, level, picks), `settings.ts` (persisted to `localStorage` key `revolusyon-settings`) | |

**Game loop.** `Engine.frame()` runs from `gl.setAnimationLoop`. It skips a frame if less than 11.5 ms has passed (render cap ≈ 75 fps on a high-refresh display), clamps `dt` to 0.1 s, then calls `stage.update(dt)` and the post pipeline. There is **no fixed simulation tick**, and none is needed because simulation is turn-based and instantaneous.

**Simulation time vs presentation time.** This separation already exists, structurally:
`lock()` → `resolve()` computes the final state immediately → `show.play(turn)` only animates it. Hitstop, slow-mo, shake and camera cannot change damage, priority, locks, cooldowns or outcomes. (Only the *displayed* HP bar is stepped by hit callbacks, then snapped to the resolved value at the end of the turn.)

**Collision.** None in the 3D sense. Reach is 1-D: `|x₁ − x₂| ≤ move.range`, plus facing, a height class (mid/low/overhead/grab), direction (`v` straight/vertical, `h` horizontal) and an aim vector for projectiles. Arena half-width `X = 4.6`; minimum separation 1.3.

**Adaptive quality.** `Engine.adapt()` drops internal resolution (down to 0.5×) when smoothed frame time exceeds 25 ms and tries to recover later.

## 3. Player journey

```mermaid
flowchart TD
  L[Loading street scene] --> M[Main menu: 3D crossing<br/>signs: OPTIONS, HUSS IT OUT]
  M -- OPTIONS --> O[Options dialog beside the sign]
  O --> M
  M -- HUSS IT OUT --> D[Camera dive through glass,<br/>follows a jeepney]
  D --> A[Alley: signs VS BOT / PVP]
  A -- VS BOT --> LV[3 difficulty signs: easy / normal / hard]
  LV --> B
  A -- PVP --> B[Barangay at night, Aling Nena Store.<br/>Pick P1, then P2 / bot opponent]
  B --> AR[Arena carousel: Malacañan, Data Center, Kanto]
  AR --> LD[Load fight]
  LD --> I[Spotlight intro ≈5.6 s, skippable]
  I --> P
  P[PLAN: secret pick<br/>PvP: cover screen between seats] --> ACT[ACT: choreography 1.3–5.3 s]
  ACT -- HP above 0 --> P
  ACT -- HP 0 --> K[K.O. call, 1.15 s, winner poster]
  K --> R[Result: stats table]
  R -- Rematch --> P
  R -- Watch replay --> RP[Replay of every turn] --> R
  R -- Change fighter --> B
  R -- Main menu --> M
```

Implemented: everything above. Placeholders: none visible. Absent: online play, story mode, rounds, a pause menu, a controls/tutorial screen.
Back/Escape steps one screen back everywhere in Select.

## 4. Match rules (exact values from `rules.ts` / `shared.ts`)

### Starting state (`fresh()`)
HP 100 · Super Meter 50 (max 300 = 3 bars, `BAR = 100`) · Burst 50 (max 100) · Air Options 2 · Free Cancels 2 · positions −1.95 / +1.95.

### Per-turn upkeep
Meter +6 (+6 more if the move was *Wait*) · Burst +5 · every lock ticks down 1 · traps tick down (lifetime 4).

### Damage and resources
- `dmg` is the move's listed value; Reeling targets take ×0.8 (min 1).
- On a hit: attacker meter `+dmg×2.4`, victim meter `+dmg×1.5`, victim burst `+dmg×1.1`.
- Wall splat (pushed beyond ±4.6): +3 damage.
- Block: **chip = round(dmg × 0.12)** (supers ×0.3), blocker +10 meter. For light attacks this rounds to **0** ("0 chip damage" appears in the caption).
- Parry: attacker reels (not for projectiles), parrier +30 meter, one of the parrier's locks is removed, frame advantage −14.
- Dodge: +8 meter. Sidestep: +6. Jump-over: +10.
- Clash (both reach, startup frames differ by < 2, both physical or same kind): both take 4 (never below 1 HP), both +30 meter.
- Armor: a Super hit by a faster non-Super takes half of that move's damage (min 1 HP) and still lands.
- Trap: damage + owner +20 meter, 4-turn lifetime.
- Burst (full 100 Burst): invincible, beats every attack incl. another Burst (both → pushed apart).
- Hustle: taunt, +70 meter, any hit stops it.
- Locks: heavies lock 2 turns, Specials 3, Dodge 3, Parry 2; +1 extra turn if the move missed, was blocked or interrupted; supers lock all Specials 2.
- Frame advantage: tracked per turn; Instant Cancel (1 bar, +8 frames, unlocks last move), Free Cancel (2 per streak), Whiff Cancel (35 Burst, erases disadvantage, no Movement/Defense next turn).

### Attack priority
`fr` (startup frames) decides who lands first (lower wins), adjusted by carried frame advantage. A Super beats a non-Super regardless of speed unless the opponent is faster (armor rule). A grab loses to a strike that reaches. Height triangle: low beats High Block, overhead beats Low Block, grab beats every block, Dodge loses to late and flipped attacks, Sidestep beats only straight/vertical moves.

### Win / draw
`S.over`: 0 fighting, 1 or 2 that side won, 3 Double K.O. Checked at the end of every `resolve()` (and after costs paid before the clash, e.g. All In's 15 HP). **No timer, no turn cap**: a stalemate is possible (always-High-Block against hard bot hit an 80-turn cap in 2 of 16 simulated games).

## 5. Roster status (changed in this update)

All eight fighters now have a complete battle kit (`canFight` is true for every id; before `45364dd` only Suga-Roll and Marites did). Each has 6 Defense, 3–4 Super, 4 Special, 5 Attack, 7 Movement and Hold.

> Verification level: Suga-Roll and Marites were checked line by line against `rules.ts`. For the six new kits, the passive/ability text below is taken from the design sheet (`cast.ts`) and the kit ids/effects in `fighters/*.ts`; their behaviour was exercised by the 64-pairing headless sweep and the new pair tests, **not** individually reverse-engineered rule by rule.

| Fighter | Passive (kit id) | Notable kit pieces |
|---|---|---|
| Suga-Roll | Scatter (`scatter`) | Reel symbol Cherry +4 dmg / Bell reel / 7 launch; Free Spin at 3 stacks |
| Marites | Fresh Gossip (`rumor`) | At 3 Rumor sees the foe's move category; gossip locks their last skill |
| Boy Bakal | Tempered (`temper`) | Heat → unstoppable heavy; Overtime (+5 dmg, no block) |
| Lola Volta | Full Charge (`charge`) | Mecha Lola effect; Live Wire trail |
| Promptita | Refined Prompt (`token`) | Generated skills appear next turn (`typing`); Duplicate twin |
| Tomas Tagay | Tipsy (`tipsy`) | +2 dmg dealt/taken per level; Bottoms Up heals 5 |
| Hoardencia | Stock Up (`stock`) | Spend stock → Special doesn't lock; Free Taste heals 6 |
| Mayor Bulsa | Kickback (`fund`) | Pay funds to shorten locks (`bail()`); Bodyguard, New Ordinance |

Lasting effects (`Effect`): `overtime, mecha, twin, smoke, guard` (on self) and `slow, bound, blind, law` (on the foe).

## 6. Bot (`bot.ts`)

Per decision it plays **every legal move of its own against every legal move of the player** through the real `resolve()` and averages a score weighted by how likely each player category is (Attack 3, Super 4, Special 2, Defense/Movement 1.2, Control 0.4). It never sees the player's real choice, except Marites' Rumor (category only).
Score: HP swing + reel×6 + meter×0.025 + frame advantage×0.18 + burst×0.03, ±60 for a K.O.; since `45364dd` it also values passive stacks and lasting effects (`worth()`).
- easy: 50 % of turns it just picks a random move, judgement noise 4.5
- normal: 18 % random, noise 4.5
- hard: never random, noise 1.6
It randomises DI (directional influence) and uses IC/WC with 80 % / 70 % probability. In the live game it uses `Math.random`, so live bot behaviour is not replayable even though `resolve()` is. Cost ≈ 5 ms per decision (estimated from 98 s for ≈19 k decisions); no visible hitch.

## 7. Presentation timing (current, verified live)

Hitstop is *time based*, in `Show.hold(t)`; while it runs the choreography clock moves at 2 % speed.
Measured by polling `show.stop` in the running game (dev build, 1080p):

| Event | Scheduled | Measured | At 60 fps |
|---|---|---|---|
| Light hit (`smack` pw ≈ 0.18) | 50 ms | 55 ms | ≈3 frames |
| Medium hit (pw ≈ 0.35–0.45) | 61–77 ms | 69–83 ms | 4–5 frames |
| Heavy / finisher hit (pw ≈ 0.85–0.9) | 137–155 ms | 139–167 ms | 8–10 frames |
| Wall splat | 120 ms | – | 7 frames |
| Burst | 220 ms | – | 13 frames |
| Super intro / wall / K.O. moments | up to 260 ms | 264–271 ms | ≈16 frames |

Measured is 3–12 ms longer than scheduled (frame quantisation). **These are already close to the Phase 1 targets** (light 2–3 f, heavy 4–6 f; ours run slightly longer on heavies).
Other existing feedback: damage numbers, comic hit words (power > 0.55), hit-combo counter, screen shake (`0.015 + 0.1·pw`), FOV punch, radial zoom blur, speed lines, impact frame (black/cream/red, only when pw > 0.85, rate-limited to 1 per 1.1 s), afterimages, slash/wedge/ring FX, slow-mo (0.35× for 0.3 s on the slam finisher), glass-crack screen burst, camera shots per move, `K.O.!` shout, winner poster.
`reducedMotion` (also read from the OS on first visit) disables hitstop, slow-mo, shots, lines, impact frame and shake.

## 8. Audio (unchanged by the update)

100 % synthesised Web Audio in `src/engine/sound.ts` (60 lines). **No audio files, no music tracks.**
- Buses: `master → { music (the "Ambience" slider), fx }`. No separate UI / combat / ambience / voice buses.
- Effects (global, same for every fighter): `hover, press, dive, whip, swish, dash, hit(p), boom, parry, charge, coin, guard, spot`.
- Ambience: noise-based beds `street, barangay, night, hall` (+ procedural horns, crickets, coal pops).
- One `hit(p)` sound (noise + sine thud scaled by power). No block/counter/KO/footstep/victory sounds of their own: `boom`/`parry`/`guard` are re-used.
- `wake()` is called on the first pointer/key event (autoplay-safe). Volumes persist.

## 9. Settings (persisted)

Particles 0–1 · Master · Ambience · Effects · Quality (low/medium/high: pixel ratio 1/1.25/1.5, brush 0/.13/.16, MSAA 0/2/4) · Resolution scale .5–1 · Shadows · Screen effects · Reduced motion · in-fight toggles: prediction ghosts, afterimages, play prediction once, slow prediction.
**Missing:** separate reduced-flash and camera-shake settings (only the all-or-nothing `reducedMotion` and `screenFx`).

## 10. Assets

- 8 fighter GLBs (`public/models/fighters`, 2.0–6.0 MB, 82–150 joints, 53–193 k tris), 29–46 clips each. `tests/looks.test.ts` verifies that every clip name referenced by `looks.ts` exists in each GLB (passes for all 8).
- Mayor Bulsa's GLB has the same clip list as Boy Bakal (tooling comment: `STANDINS = { MayorBulsa: 'BoyBakal' }`), so it is still a stand-in. Promptita, Tomas Tagay and Hoardencia are proxies per the design spec.
- 8 scene GLBs (crossing, alley, barangay, malacanan, datacenter, kanto, people, traffic) 6.7 MB.
- Poses for code-driven animation: `poses.ts` (FilPit library) retargeted to the shared Mixamo-style skeleton in `fighter.ts`; model's own clips are laid over them for signature moves.

## 11. Systems explicitly absent

Real-time input, rounds/best-of, match timer, online multiplayer (PvP is same-device "pass the device"), traditional combos (juggles exist only through frame advantage + Instant Cancel), hit/hurt boxes, guard-meter, a dedicated "perfect guard" (Parry is the closest), ultimates beyond the 2–3 Supers, music, voice acting, per-character SFX, tutorial.
