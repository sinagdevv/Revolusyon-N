# REVOLUSYON — Combat Flow (commit `45364dd`)

## 1. Battle phase state machine (`battle.ts`, `Phase`)

```mermaid
stateDiagram-v2
  [*] --> intro: Battle.load() done, begin(false)
  intro --> plan: endIntro() (≈5.6 s, or Esc/Enter/Space/click/Skip) VS BOT
  intro --> cover: endIntro() PvP
  cover --> plan: ready() ("I'm Player N")
  plan --> cover: lock() in PvP and foe not locked yet
  plan --> act: lock() — resolve() runs HERE, instantly
  act --> plan: show done, HP above 0
  act --> over: show done, S.over != 0 (after K.O. call + winner poster)
  over --> plan: rematch() — begin(true), NO intro
  over --> replay: replay() — unCrown, re-perform every stored turn
  replay --> over: last turn done, or skipReplay()
  over --> [*]: Change fighter / Main menu (Battle.dispose)
  plan --> [*]: Leave (confirm)
```

## 2. Resolution pipeline (everything that decides an outcome)

```mermaid
flowchart TD
  C[Two Choices: id, aim, dist, flip, DI, IC/WC/FC, pay, spend] --> N[norm: fill defaults,<br/>drop what the state forbids]
  N --> E[effective: Hold becomes last action]
  E --> PRE[Cancels: Whiff Cancel -35 burst,<br/>Instant Cancel -1 bar and +8 frames,<br/>Kickback pay]
  PRE --> MV[Movement first: walk/dash/hop/side/jump/air,<br/>clamp to arena, keep 1.3 apart]
  MV --> TR[Floor traps trigger on the mover's path]
  TR --> SPLIT{What was chosen?}
  SPLIT -- Burst --> BU[Burst beats everything]
  SPLIT -- Attack v Attack --> TWO[Order by startup frames minus carried advantage]
  SPLIT -- Attack v other --> ONE[contact: short / jump / block / parry / dodge / side / hit]
  SPLIT -- no attack --> SET[Traps, boosts, hustle, Hold]
  TWO --> W{Both reach and equal speed?}
  W -- both miss --> WH[whiffs]
  W -- yes --> CL[clash: both -4]
  W -- no --> AR{Super vs faster non-Super?}
  AR -- yes --> ARM[armor: take half, still lands]
  AR -- no --> HIT
  ARM --> HIT[hit: damage, meter, flight style,<br/>wall splat +3, DI, extras]
  ONE --> HIT
  BU --> UP
  CL --> UP
  HIT --> UP[Upkeep: meter +6, burst +5, locks tick,<br/>passive stacks, effects, traps ttl]
  SET --> UP
  UP --> OV{HP 0?}
  OV -- one side --> WIN[over = 1 or 2]
  OV -- both --> DKO[over = 3 Double K.O.]
  OV -- no --> NXT[seed = seed*16807 mod 2^31-1, turn+1]
  WIN --> OUT
  DKO --> OUT
  NXT --> OUT[Turn: new State, Beats list, positions, caption text]
```

`resolve()` is a pure function of `(State, [Choice, Choice])`; its only randomness is the seed stored in the state. Presentation never feeds back into it.

## 3. From Turn to pixels (`show.ts`)

```mermaid
flowchart LR
  T[Turn.beats] --> OP[opening: anticipation poses<br/>and movement skills]
  OP --> B{beat kind}
  B --> H[do_hit: strike/shoot/superIntro<br/>then hit_style]
  B --> D[do_block / parry / dodge / side / jump / short]
  B --> X[clash, burst, whiffs, trap, set, armor, hustle, boost]
  H --> Q[(Timed queue: at/wait/go/pose/fx/shot)]
  D --> Q
  X --> Q
  Q --> TICK["Show.tick dt:<br/>hitstop drops the clock to 2 % speed,<br/>slow-mo, otherwise 1x"]
  TICK --> CB[Callbacks to Battle:<br/>hit, shout, note, clash, trap, jolt, guard, ko, crown, done]
  CB --> UI[HP bar, damage numbers, combo, K.O. shout, winner poster]
  TICK --> FXN[Fx / Post: shake, FOV, zoom blur, lines, impact frame, dim]
  CB --> BAT[Battle.onDone: next plan or over]
```

## 4. Timing facts (verified)

- Resolution happens at `lock()` time in one synchronous call; the following 1.3–5.3 s is playback.
- Hitstop = `hold(.035 + .12·pw)` s for ordinary hits (50–155 ms) with larger holds on special beats (up to ≈260 ms); `slowmo(.35, .3)` after the slam finisher. Both are wall-clock based and are disabled by `reducedMotion`.
- KO sequence: KO callout at +0.12 s, winner poster at +1.15 s (extra 1.4 s wait on Double K.O.).
- Replay plays each stored `Turn` again at 1.1× speed with varied camera swing.
- Plan phase: world runs at 6 % speed, ghosts replay the predicted turn every 0.55 s unless "play prediction once" is set.

## 5. Where a presentation layer may safely hook in (for Phase 1)

| Need | Existing, side-effect-free hook |
|---|---|
| Per confirmed hit | `Calls.hit(a, b, dmg, combo, point, power)` in `Battle.onHit` |
| Block / parry / dodge / side / jump / short | `do_block`, `do_parry`, `do_dodge`, `do_side`, `do_jump`, `do_short` (they already call `incoming(b)`); no `Calls` entry yet, so there is no single event bus |
| Arena reaction | `Calls.jolt(1 or 2)` → **currently ignored** |
| K.O. / victory | `Calls.ko`, `Calls.crown` |
| Sound | direct `sound.*()` calls scattered in `show.ts` (38 call sites in `show.ts`) rather than events |

Today feedback logic lives inside `show.ts` choreography functions (sound, FX, camera and callbacks interleaved). Phase 1's event-driven system should be introduced by emitting a typed event from each `do_*` and moving the `sound.*`/camera/FX calls behind a subscriber, without touching `rules/`.
