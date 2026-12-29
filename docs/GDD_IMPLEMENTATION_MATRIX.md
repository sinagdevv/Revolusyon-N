# REVOLUSYON - GDD vs Implementation Matrix

Source of truth for what exists: repo at `45364dd` + uncommitted fixes. Intended design: `docs/baseline/data/gdd-tab2-text.txt` (working title "FilPit"). Reuses `CURRENT_GAME_MECHANICS.md`, `GAMEPLAY_AUDIT.md`, `COMBAT_FLOW.md`; Phase 0 is not repeated.

**Method.** (1) A throwaway vitest diffed every `KITS` move (`rules/fighters/*.ts`) against the design sheet `CAST` (`rules/cast.ts`) by name: damage, lock, category. All 8 fighters match on damage and lock except Choco Roller (12 as one hit vs 6 per hit) and the `Hold` category label (Control vs Movement). (2) About 150 `resolve()` experiments plus a 15,750-turn random fuzz (all 64 matchups) verified behaviour. Fuzz result: 0 cases of a no-lock skill ending up locked; 59 turns where both fighters used a Super on the same turn. Scratch scripts are under the session scratchpad (`exp.test.ts`, `exp2.test.ts`, `fuzz.test.ts`, `inv2.test.ts`, `cov.test.ts`).

**Classes:** Fully implemented / Partially implemented / Missing / Implemented differently / Requires final 3D assets / Requires design clarification.
Super rows classify the *effect*; the cost/restriction deviation is in G-07/G-08.

## 1. Global systems

| ID | GDD | Code (evidence) | Class |
|---|---|---|---|
| G-01 | Secret simultaneous choice, time frozen while choosing | `Battle.#locked` is a private field and never reaches `view`. `view.draft` = own pick + own guess only. PvP uses a cover screen (`cover()`). The bot picks after the player locks and never sees the pick, except the category when Rumor is active (`battle.ts` L72-101). The planning world is slowed to 6% (idle anim at 0.35), not hard-frozen. | Fully implemented |
| G-02 | Both moves clash at the same moment | `resolve(S, [c0,c1])` is pure and deterministic, with a frame-based priority/trade model (`rules.ts` L110+). Equal-speed same-type attacks clash for 4 each. Both Supers on one turn also clash (verified). | Fully implemented |
| G-03 | Lock rule: lockable skill that misses, is blocked or is interrupted stays locked 1 extra turn | Verified: heavy hit 2, blocked 3, interrupted 3, out of range 3. Special hit 3, dodged 4. Unused dodge 4, successful dodge 3. Parry whiff 3. Interrupted Generated skill 4. | Fully implemented |
| G-04 | Lock lengths: Special 3, heavy 2, parry 2, dodge 3; Attack, Movement, Guard, Hold none | Matches `CAST` for all 8. Fuzz: 0 bad locks in 15,750 turns. | Fully implemented |
| G-05 | Super locks all Specials 2 turns | `allsp:2` set after `kind==='super'` and after Super `boost` kinds. Verified: Specials are unavailable for the next two turns. The undocumented `bonus` Super does not apply it. | Fully implemented |
| G-06 | Locks count down every turn | Every lock ticks each turn (`rules.ts` L287). Any non-attack, including Wait or Hold, also ticks it. | Fully implemented |
| G-07 | Supers "cost full meter" | Meter is 0-300 (3 bars), starting at 50. The first-listed Super costs 2 bars (200) and the second 3 bars (300). Undocumented 1-bar `bonus` Super and 1-bar Instant Cancel. Meter gains: +6 per turn, damage x2.4 dealt and x1.5 taken. | Implemented differently |
| G-08 | "Only one Super per round" | There is no round system: one life bar, first KO ends the match. Nothing limits Supers except meter. After Jackpot at 300 meter, Bonus Round (1 bar) is legal the next turn. All In was legal with meter forced to 300. The Super lock covers only Specials. | Requires design clarification |
| G-09 | Rounds (implied by "per round") | None. `S.over` is set on KO. `turnsPlayed` is the only counter. | Requires design clarification |
| G-10 | Guard: "greatly reduces damage, loses to grabs, no lock" | Two stances, High and Low Block (`guard`, `guardlo`, both carry the fighter's guard name). Chip damage is 12% (30% for Supers). Grabs go through. Height system (mid/low/overhead) is undocumented: lows beat High Block, overheads beat Low Block. | Implemented differently |
| G-11 | Parry: stuns, unlocks one skill; bad timing leaves you open | Success: attacker reels, +30 meter, defender's longest lock is deleted automatically (no player choice, `allsp` excluded; verified pipe 3 deleted, ground 2 kept). Loses to grabs. Against a projectile it is "denied" with no stun. Works on Supers (verified). "Open" is modelled only as +1 lock and negative advantage. | Partially implemented |
| G-12 | Dodge: avoids one attack, loses to delayed ones | Beats non-late attacks. Late attacks hit (verified 18). A flipped attack also beats it (undocumented). | Fully implemented |
| G-13 | Block vs grab | Block loses to grabs (verified 10 dmg). | Fully implemented |
| G-14 | Movement set (step/side/dash/back/jump) | Present for all fighters under the GDD names. Side avoids `dir:'v'` only (verified). No movement skill has startup frames (`fr:99`). Jump dodges every non-`up` strike, not only low attacks. | Partially implemented |
| G-15 | Hold = wait; locks count down | `hold` id repeats the previous block or movement (`effective()`). `wait` is the real idle. Passive hooks (Tipsy-1, Stock+1) fire on both. Hold carrying a dash still counts as idle, so no Charge. | Implemented differently |
| G-16 | Hidden info: Smoke hides locks | `eyes()` blanks the foe's locks in the Deck, the overhead icons and the `dull()` dimming. The bot honours it (`bot.ts` `hidden()`). Smoke lasts 2 turns (verified). | Fully implemented |
| G-17 | Rumor: sees category, foe locks first | PvP seat order is flipped (`toPick`). PvE precomputes the bot pick. Only the category is exposed (`view.rumor`). At 3 Rumor `know=1` next turn and the stack resets. | Fully implemented |
| G-18 | High Beam: no move preview next turn | `blind` fx. `preview()` returns early so there are no ghosts or floor markers. | Fully implemented |
| G-19 | Prediction uses the player's own guess | `full(foe)` = `draft[foe]` guess. The default guess uses only the foe's last public move. The preview never reads `#locked` or `#foe`. | Fully implemented |
| G-20 | Marites balance: never locks no-lock skills | Fuzz of all 64 matchups plus targeted runs: Spread Rumor only extends `B.last`, which is only set by lockable skills. Talk of the Town picks a Special. No-lock target gives no effect (verified). | Fully implemented |
| G-21 | Reel symbol shown to both players | `S.sym` appears in the Deck stat line of any Suga half (`Deck.tsx` L64). | Fully implemented |
| G-22 | Multi-turn durations | Overtime/Mecha/Duplicate/New Ordinance each 3 turns after the cast turn (verified 3,2,1,gone). Smoke 2, Bodyguard 2, Golden Wall 2 after it appears. Traps active for 3 turns (ttl 3,2,1). One trap per owner (a new one replaces the old). | Fully implemented |
| G-23 | Undocumented systems present | Burst meter and Burst, Hustle, Whiff Cancel (35 burst), Free Cancel (x2), DI, Air Dash and Air Options, flip/aim/distance inputs, reeling/combo advantage frames, wall splat +3, clash 4, trap hit gives owner +20 meter, Wait skill. Flagged without judgement. | Implemented differently |
| G-24 | Win condition / match structure | Single KO match, no timer, no rounds. | Requires design clarification |

## 2. Shared skill archetypes (verified identical across fighters unless the fighter section says otherwise)

| Archetype | GDD number | Code | Class |
|---|---|---|---|
| Quick attack (interrupter) | 4-6 dmg, no lock | Fan Slap/Phone Flash fr3, Quick Tap/Bumper Tap/Elbow Out fr4, Lazy Backhand/Ring Jab fr5, Pipe Jab fr6 (reach 3.7, "slower, farther" holds). | Fully implemented |
| Horizontal attack | 7-10 dmg, catches sidesteps, medium | `dir:'h'`, fr10-12, all match. Height `low` (beats High Block) is undocumented. | Fully implemented |
| Grab | 7-10 dmg, beats block, loses to attacks | `kind:'grab'`, fr9-10, range about 2.9; loses to faster attacks (verified). | Fully implemented |
| Heavy overhead | 17-22 dmg, lock 2, sidestep-able | `dir:'v'`, fr14-17, lock 2 (+1 on miss/block/interrupt). Sidestepped (verified). | Fully implemented |
| Delayed heavy | 15-18 dmg, lock 2, catches dodges, fast attacks interrupt | `late:true`, fr18-19. Hits a dodge (verified), loses to quicks. | Fully implemented |
| Projectile Special | straight line, sidestep-able | `proj`, aim dial. Sidestep avoids it (verified). | Fully implemented |

## 3. Per-fighter matrices

Notation: dmg/lock are GDD = code (equal unless a mismatch is shown). `fr` = startup frames, `rng` = range.

### 3.1 Suga-Roll (passive Scatter, resource Scatter 0-3)

| Mechanic | GDD | Code (verified) | Class |
|---|---|---|---|
| Passive Scatter | +1 per attack/Special that hits, max 3, Free Spin at 3 (next Special no lock, reset), heavy hit -1 | Verified: +1 on quick and coin hits, none on a Super hit. Heavy hit takes 1. At 3 the Special has no lock even on a miss and the stack resets to 0. Power Bank gives +1. HUD shows "Free Spin ready". | Fully implemented |
| Scatter symbols beside him | floating symbols | `Aura` generic pixel sprites, not a final prop. | Requires final 3D assets |
| Bag Guard | block, no lock | `guard`/`guardlo` (see G-10) | Implemented differently |
| Double or Nothing | parry, lock 2 | `parry` lock 2, G-11 | Partially implemented |
| Lucky Slip | dodge, lock 3 | `dodge` lock 3 | Fully implemented |
| Jackpot 777 (Super) | 35, slow, wide | 35, fr16, rng9, bars 2, armored | Fully implemented |
| All In (Super) | 45, pay 15 HP even on miss, short range, fast | 45, fr8, rng4.4, bars 3, cost 15. Miss verified HP 100 to 85. Cannot be used at HP <= 15. | Fully implemented |
| Reel Shot | 12 (Cherry 16), Bell stun, 7 knockdown | 12/16 verified. Bell reels. 7 launches (y 1.4, reel). Lock 3. | Fully implemented |
| Coin Scatter | 10, catches sidesteps, weak at long range | 10, fr11, rng4.6. Damage identical at 1.5 and 4.2 (no falloff); it simply misses beyond rng. | Partially implemented |
| Bonus Trap | 8, 3 turns, bursts and slows | Trap 8 dmg, ttl 3. No slow effect (Bonus Trap has no `fx`). Jump avoids it. | Partially implemented |
| Power Bank Boost | gain meter + 1 Scatter, hit interrupts | +50 meter +1 Scatter, lock 3, interrupted when an attack hits | Fully implemented |
| Quick Tap / Slipper Kick / Borrow Money / Lever Pull / Slow Spin | 5 / 8 / 7 / 18 / 16, locks 0/0/0/2/2 | Match. Borrow Money steals 25 meter. | Fully implemented |
| Movement x6 | Shuffle, Side Bet, Chase the Loss, Cash Out, Lucky Leap, Hold | All present. No startup, G-14/G-15. | Partially implemented |
| Code-only | - | `bonus` Bonus Round (Super 1 bar, 14 dmg, fr7, launcher), `ic` Instant Cancel (1 bar, +8 frames, unlocks last skill), `burst`, `hustle`, `wait`, `air` | Implemented differently |

### 3.2 Boy Bakal (Tempered, Heat 0-3)

| Mechanic | GDD | Code (verified) | Class |
|---|---|---|---|
| Passive Tempered | +1 Heat on block or damage, max 3; at 3 next heavy uninterruptible, then reset; still takes damage | Block +1, damage +1 (chip and block count once). At 3, heavy and late "power through" a Pipe Jab and take 5. Reset happens after use even on a miss. | Fully implemented |
| Pipe glowing redder | visual | Generic aura sprites | Requires final 3D assets |
| Pipe Guard / Hard Hat Parry / Duck and Roll | guard / parry 2 / dodge 3 | as G-10/11/12 | Implemented differently (guard), Partially implemented (parry), Fully implemented (dodge) |
| Demolition Day (Super) | 40, slow, wide | 40, fr17, rng9, bars 3 | Fully implemented |
| Overtime (Super) | 3 turns, faster, +5 dmg, no block | 3 turns, fr-4 (min 2), +5 dmg on attacks and Specials, Block disabled. Parry and dodge still allowed. A quick hit interrupts the cast (Super boosts are only protected if faster). | Fully implemented |
| Pipe Toss | 14, straight, sidestep-able | 14, fr12, proj, locked 3 | Fully implemented |
| Energy Splash | 8, catches sidesteps, slows next move | 8, +5 frames to the foe's next move (verified `slow`) | Fully implemented |
| Smoke Break | 2 turns, foe can't see locks | smoke 2 (G-16) | Fully implemented |
| Groundbreaker | 12, knocks down, jumpable | 12, jump avoids (verified). No knockdown (reel 0, y 0 on hit). | Partially implemented |
| Pipe Jab / Steel Swing / Site Eviction / Pile Driver / Late Shift | 6/10/10/22/18 | Match | Fully implemented |
| Movement x6 | Heavy Step shorter than Shuffle, Bulldoze "slow to start, covers a lot" | Step [.3,1.3] vs [.4,1.6] correct. Bulldoze dist [1.8,3.8] but no slow start. | Partially implemented |
| Code-only | - | `bonus` Rebar Rise (15 dmg, 1 bar), `ic`, `burst`, `hustle`, `wait`, `air` | Implemented differently |

### 3.3 Marites (Fresh Gossip, Rumor 0-3)

| Mechanic | GDD | Code (verified) | Class |
|---|---|---|---|
| Passive Fresh Gossip | +1 Rumor when foe uses a locking skill, max 3, at 3 foe locks in first and she sees the category, reset | +1 on any lockable skill (dodge yes, quick no). At 3: `know=1`, stack 0. | Fully implemented |
| Rumor lost on heavy hit | not documented | `hurt(...big)` removes a stack for scatter/rumor/stock. Applies to Rumor. | Implemented differently |
| Balance rule | never locks no-lock skills | verified (G-20) | Fully implemented |
| Washboard Guard / Talk to the Fan / Who, Me? | as G-10/11/12 | | Implemented differently (guard), Partially implemented (parry), Fully implemented (dodge) |
| Talk of the Town (Super) | 28, locks a Special 2 turns on hit | 28, fr16, bars 2. Locks the first unlocked Special for 2 turns (verified `reel:2`). Player has no choice of which. | Fully implemented |
| Laundry Day (Super) | 38, fast, short | 38, fr8, rng4.4, bars 3 | Fully implemented |
| Spread Rumor | 6, last used lockable skill stays locked 2 more turns | verified: heavy lock 1 became 2 after tick (+2). No effect if the last skill had no lock. | Fully implemented |
| Fan Gust | 8, wide, pushes back | 8, pushes (x 3.45), `h:low` | Fully implemented |
| Soap Spill | 5, 3 turns, foe slips and falls | 5 dmg, ttl 3. No slip/fall state (no `stun`). | Partially implemented |
| Eavesdrop | +1 Rumor, hit interrupts | +1 Rumor, +25 meter (undocumented), interrupted by a hit | Fully implemented |
| Fan Slap / Towel Whip / Ear Pinch / Washboard Slam / Wait, There's More! | 4/7/8/17/15 | Match | Fully implemented |
| Movement x6 | "Rush to the Scene: fast dash" | present, no startup | Partially implemented |
| Code-only | - | `bonus` Hot Tea (12), `ic`, `burst`, `hustle`, `wait`, `air` | Implemented differently |

### 3.4 Lola Volta (Full Charge, Charge 0-3)

| Mechanic | GDD | Code (verified) | Class |
|---|---|---|---|
| Passive Full Charge | each Movement except Hold +1, max 3; at 3 next attack or Special that hits +5 and stun, reset; grabbed drains all | step/dash/back/side/jump/air +1; wait and hold +0. At 3: Tail Swing 9 became 14 with reel, Market Day 9 became 14, Super not boosted and no reset, grabbed to 0. | Fully implemented |
| Blue sparks on wheels | visual | Generic sprites | Requires final 3D assets |
| Roof Guard / Horn Blast / Sudden U-Turn | | as G-10/11/12 | Implemented differently (guard), Partially implemented (parry), Fully implemented (dodge) |
| Mecha Lola (Super) | 3 turns, +6, basic attacks can't interrupt, no dodge/sidestep | +6 on attacks and Specials. Foe's Attack-category moves don't interrupt (verified powers through). Dodge/Side disabled ("Too big"). "Basic attacks" interpreted as category Attack. | Fully implemented |
| High Voltage Wheel (Super) | 36, slow, long | 36, fr17, rng9, bars 2 | Fully implemented |
| Market Day | 9, wide, weak at long range | 9, no falloff (like Coin Scatter) | Partially implemented |
| High Beam | 4, no preview next turn | `blind` (G-18) | Fully implemented |
| Live Wire | 8, trail behind, 3 turns, stun | placed behind (`neg`), stun verified (reel 1) | Fully implemented |
| Quick Charge | +2 Charge, hit interrupts | +2, lock 3 | Fully implemented |
| Bumper Tap / Tail Swing / Free Ride / Robo Slam / Left Signal, Right Turn | 5/9/9/19/16 | Match | Fully implemented |
| Movement x6 | Full Throttle longest, can't stop early | dash dist [3.4,4.6] (min 3.4 = can't stop short) | Fully implemented |
| Run-away balance risk | if seen, only forward and sideways movement gives Charge | Not applied: back and Reverse give Charge (verified). | Requires design clarification |
| Code-only | - | `bonus` Wheelie (13), `ic`, `burst`, `hustle`, `wait`, `air` | Implemented differently |

### 3.5 Promptita (Generating + Refined Prompt, Token 0-3)

| Mechanic | GDD | Code (verified) | Class |
|---|---|---|---|
| Unique rule Generating | Generated skill typed this turn, appears next turn with her next move; foe sees glowing outline; hit while typing glitches | Turn 1: "types Winged Cat" with `typing` set. Turn 2: it appears as a `gen` beat after her move (verified 12). Hit while typing: "glitches and fails", lock +1 (4). Outline: `Aura.omen`. Trap damage does not glitch it (only attacks do). | Partially implemented |
| Passive Refined Prompt | +1 Token per damage-free turn, -1 per damage, max 3; at 3 next Generated appears instantly, +5 if attack, reset | +1/-1 verified. At 3: Winged Cat 17 (12+5), reset. "Instant" is fr 4 (a fr3 Fan Slap or Phone Flash still interrupts it). | Fully implemented |
| Gold pixels around phone | visual | Generic sprites | Requires final 3D assets |
| Firewall / Access Denied / Glitch Out | | as G-10/11/12 | Implemented differently (guard), Partially implemented (parry), Fully implemented (dodge) |
| Masterpiece (Super) | 36, slow, wide | 36, fr14, bars 3 | Fully implemented |
| Duplicate (Super) | 3 turns, copy repeats her attacks at half damage | 3 turns, echo = half of the move's dmg on a landed hit. Also echoes Supers (Masterpiece +18) and Specials. | Fully implemented |
| Winged Cat (Generated) | 12, follows, catches sidesteps, blockable | 12. Sidestep and jump don't avoid it. Block (chip) and dodge do. Dodge is undocumented. | Fully implemented |
| Golden Wall (Generated) | 2 turns, stops projectiles and dashes, heavy breaks it | ttl 3 then 2w, 1w, gone, i.e. 2 active turns. Stops projectile, stops dash (and walks), heavy breaks and lands (verified 18). Supers also break it. | Fully implemented |
| Copy-Paste (Generated) | 60% of the opponent's last damaging attack/Special, not Supers | `dealt` set only on a landed Attack or Special. Heavy 18 gave 11 (round(.6x)). "Nothing to copy" if none. A blocked move is not "dealt" (ambiguity). | Fully implemented |
| Undo | back to start of previous turn, HP kept | `was`; "Nothing to undo" before turn 1 | Fully implemented |
| Phone Flash / Sleeve Slash / Forced Selfie / Heel Drop / Loading... | 4/8/7/17/15 | Match | Fully implemented |
| Movement x6 | Fast Forward, Backspace long hop | Backspace [1.2,3] longest | Partially implemented |
| Code-only | - | `bonus` Upscale (13), `ic`, `burst`, `hustle`, `wait`, `air` | Implemented differently |

### 3.6 Tomas Tagay (Tipsy 0-3)

| Mechanic | GDD | Code (verified) | Class |
|---|---|---|---|
| Passive Tipsy | drinking skills raise level; +2 dmg per level on attacks and grabs; +2 taken per level on every hit; L3 grabs beat no-lock attacks; Hold -1; never resets | Chair Swing 9 became 13 at L2. Taken Quick Tap 5 became 9. L3 Come Here beats Quick Tap but loses to a heavy (verified). Hold and Wait -1. Gaps: trap, chip and armor damage don't get the +2/level; Super grab Last Round gets +2/level (46) while Karaoke does not. | Partially implemented |
| Red face / sway | visual | Generic sprites | Requires final 3D assets |
| Chair Guard / Towel Snap / Drunken Sway | | as G-10/11/12 | Implemented differently (guard), Partially implemented (parry), Fully implemented (dodge) |
| Karaoke Night (Super) | 34, slow, wide | 34, fr16, bars 2 | Fully implemented |
| Last Round (Super) | 42, running grab, beats block, short, dodgeable | 42, fr9, rng4, `h:grab` | Fully implemented |
| Bottoms Up | +1 Tipsy, +5 HP, hit interrupts | verified (80 to 85, stack 1) | Fully implemented |
| Beer Spray | 8, wide, slows next move | 8, slow | Fully implemented |
| Flying Chair | 13, straight, sidestep-able | 13 | Fully implemented |
| Drinking Buddy | 15 grab, +1 Tipsy on hit | 15, +1 (verified) | Fully implemented |
| Lazy Backhand / Chair Swing / Come Here / Belly Flop / Fake Nap | 5/9/10/20/17 | Match | Fully implemented |
| Movement x6 | Hold (Tambay): sits and loses 1 Tipsy | `hold` and `wait` both -1 (G-15) | Partially implemented |
| Code-only | - | `bonus` One for the Road (14), `ic`, `burst`, `hustle`, `wait`, `air` | Implemented differently |

### 3.7 Hoardencia (Stock Up, Stock 0-3)

| Mechanic | GDD | Code (verified) | Class |
|---|---|---|---|
| Passive Stock Up | +1 on Hold or grab hit (max 3); spend 1 so a Special doesn't lock even on a miss; at 3 heavies +4 and dash shorter; heavy hit -1; Stock can't stop the Super lock | Hold, Wait and grab +1. Spend on a missed Cart Shove: no lock, stack -1 (control run: lock 4). Heavy 18 became 22 at 3. Dash 2.8 became 1.82. `spend` only for Specials. Heavy hit -1. | Fully implemented |
| Cakes piling in bag | visual | Generic sprites | Requires final 3D assets |
| Cake Dome Guard / Members Only / Aisle Dodge | | as G-10/11/12 | Implemented differently (guard), Partially implemented (parry), Fully implemented (dodge) |
| Warehouse Avalanche (Super) | 37 | 37, fr15, bars 3 | Fully implemented |
| Panic Buying (Super) | 32, fast, straight only, +2 Stock on hit | 32, fr9, `dir:'v'`, gain 2 (verified). One 32 hit, not multiple rams. | Fully implemented |
| Bundt Bomb | 11, high arc, over walls and guards | `arc`; hit through a Golden Wall (verified) | Fully implemented |
| Choco Roller | 6 per hit, hits twice, returns, jumpable | one 12 hit (dmg 12), jump avoids it. No 2-hit model. | Partially implemented |
| Cart Shove | 13, knocks back, sidestep-able | 13, push 2.2, sidestep verified | Fully implemented |
| Cart Shove spam risk | each repeat -3 dmg if testing shows | Not applied: 13, 13, 13 (verified) | Requires design clarification |
| Free Taste | +6 HP, hit interrupts | `heal:6`, lock 3 | Fully implemented |
| Elbow Out / Bag Swing / That's Mine! / Family Size / Checking the Label | 5/9/7/18/15 | Match. That's Mine gives Stock +1. | Fully implemented |
| Movement x6 | Hold (Restock) +1 Stock | `hold` and `wait` (G-15) | Partially implemented |
| Code-only | - | `bonus` Bulk Discount (14), `ic`, `burst`, `hustle`, `wait`, `air` | Implemented differently |

### 3.8 Mayor Cashiano Bulsa (Kickback, Fund 0-3)

| Mechanic | GDD | Code (verified) | Class |
|---|---|---|---|
| Passive Kickback | +1 Fund when attack or Special hits or is blocked (max 3); once per turn spend: 1 Fund shortens 1 turn, 3 unlock; not Supers; grabbed -1 | Quick hit +1, blocked +1, Ribbon hit +1, Super no. Grabbed 2 became 1. `bail`: stack >= 3 and n > 1 gives cost 3, left 0; else cost 1, left n-1. Supers return null. Pay heavy at 3 Funds: used at once (20 dmg). Pay 1 on Ribbon (3): lock 3 became 1 after tick. UI: press the locked tile, press again to refund. | Fully implemented |
| Rubber Stamp spam risk | if seen, limit Funds to Specials only | Not applied: `bail` also allows heavies (verified). The bot uses it. | Requires design clarification |
| Briefcase Guard / Request Denied / No Comment | | as G-10/11/12 | Implemented differently (guard), Partially implemented (parry), Fully implemented (dodge) |
| APPROVED! (Super) | 40 | 40, fr17, bars 3 | Fully implemented |
| New Ordinance (Super) | 3 turns, foe's lockable skills +1 lock | verified: heavy 3 (was 2), dodge 5 (was 4), no-lock quick unchanged. Free Spin (n=0) unchanged. | Fully implemented |
| Red Tape | 8, no dash/jump next turn | `bound`; dash and jump blocked, step and side allowed | Fully implemented |
| Ribbon Cutting | 12, wide | 12 | Fully implemented |
| Bodyguard | 2 turns, absorbs one hit, grabs go past | verified (absorbs a quick, grab goes through). Supers also go past. A hit interrupts the cast (undocumented). | Fully implemented |
| Bribe | 5, removes one passive stack | verified (removes Tipsy 2 to 1; works on any passive) | Fully implemented |
| Ring Jab / Briefcase Swing / Shakedown / Rubber Stamp / Under Review | 5/9/8/20/16 | Match. Shakedown steals 25 meter. | Fully implemented |
| Movement x6 | Motorcade slow-starting | no startup | Partially implemented |
| Animation, clips | - | Reuses Boy Bakal clips (`looks.ts` comment); Bodyguard has no clip and no dim part | Requires final 3D assets |
| Code-only | - | `bonus` Landslide Win (14), `ic`, `burst`, `hustle`, `wait`, `air` | Implemented differently |

## 4. Presentation features

| Feature | Status | Evidence | Recommendation (no scope creep) |
|---|---|---|---|
| A. Planning camera: over-the-shoulder | Functional | `aimAt()` behind and above (a ~0.92 rad behind, y 2.35, r 3.6-7.6); look-at is the pair midpoint, not strictly the foe | Optionally bias `t` toward the foe |
| A. Orbit while planning | Partial | `turn()` drag, a clamped to +/-1.2 rad, y -1.6..2.6. Pointer drag only (`Fight.tsx` `.catch`). Mouse wheel zoom `zoom()` .6-1.35 (wheel only, no pinch or keys) | Add pinch and keyboard bindings. Widen the clamp if a full orbit is wanted |
| A. Inspect distance | Functional | wheel zoom. HUD shows distance in the sliders | none |
| B. Clash camera, side view, both visible | Functional | `update()` a = swing +/-(.12-.34), r from the gap | none |
| B. Selective slow motion | Partial | `slowmo` on selected hits (L231/275/281/296), dodge (L327), jump (L332). Hit-stop only on parry (L316). | Add a short slowmo in `do_parry` and scale it by the beat type |
| C. Replay, continuous | Functional | `perform(..,'replay')` chains via `onDone`. Skip is available. | none |
| C. Replay, cinematic angles | Partial | 5 preset swings and y by `ri%3`, `rate 1.1`, `close .86`; no per-beat framing | Use `Shot` presets per beat kind |
| D. Transparent ghosts | Functional | `Fighter` ghost materials (`ghostMat`), `gshow.play(T)`, toggles in Deck | none |
| D. Predicted opponent action | Functional (player's guess) | guess default from the foe's last public move; editable in the "Your guess" half | none |
| D. Range indicator, projected end positions | Functional | `markers()`: reach bar, trap dot, end rings for both | none |
| E. Remaining turns on tiles, greyed | Functional | `Tile`: `<em>` count, `aria-disabled`; `lk` includes `allsp` | none |
| E. Opponent lock icons above head | Functional | `Fight.tsx` `.overhead` icons with counts, hidden under smoke and outside planning | none |
| E. Dimmed body parts or weapons | Partial | `model.dull()` via `look.parts`. Lola: 4 of 8 lockable skills have no part (dodge, parry, trap, charge). Mayor: Bodyguard. Others 8/8. Parts are shared between skills, so one lock can dim a part used by another. Weapon-prop dimming is not separate. | Add missing part keys, then final art for weapons |

## 5. Discrepancies needing a design decision

1. **Rounds and "one Super per round":** no round system. The code limits Supers only by meter (2 or 3 bars of 3, plus 1-bar bonus). Decide: add rounds, make it per match, or drop the sentence. Not changed.
2. **Super cost wording:** "full meter" vs 2/3 bars. The doc and code disagree on which Super costs which.
3. **Undocumented kit:** `bonus` Super and Instant Cancel for every fighter, Burst, Hustle, Whiff and Free Cancel, High/Low Block, Air Dash, Wait vs Hold, DI.
4. **Balance-risk mitigations:**
   - Lola Charge farming by retreating: not applied.
   - Repeated Cart Shove -3 dmg: not applied (13/13/13).
   - Mayor Rubber Stamp spam, Funds limited to Specials: not applied.
5. **Parry unlock auto-picks the longest lock.** The GDD says "unlocks one of his skills".
6. **Smaller gaps:** Bonus Trap slow, Soap Spill fall, Groundbreaker knockdown, Choco Roller double hit, long-range falloff for Coin Scatter and Market Day. The Rumor/Stock loss on heavy hit applies to Rumor too. Tipsy bonus applies to a Super grab but not to trap, chip or armor damage.

## 6. Supers (16 documented + 8 undocumented)

Rule: hit-only cinematics play only from `do_hit` (beat `k==='hit'`). `superIntro` and the wind-up run in `incoming()` for block, parry, dodge and miss (`show.ts` L284, 304-327), so a miss or block never plays a finisher.

| Fighter / Super | Type | Cinematic plan (anticipation / expression / prop / framing / impact / environment / recovery) |
|---|---|---|
| Suga Jackpot 777 | damaging | Coin spin-up, grin; giant reels; wide low shot; coin storm on a hit; floor cracks and coins; lean on the phone |
| Suga All In | damaging | Pocket the phone, fist clench; glowing gloves; tight follow cam; flurry impact frames; dust trail; pant, HP flash |
| Boy Demolition Day | damaging | Raise the pipe; set jaw; steel beams; high wide shot; beam crash; cracked ground; wheeze |
| Boy Overtime | transformation | Raise the can; chug; energy drink; hero close-up; red aura; steam; shaky stance |
| Marites Talk of the Town | damaging + status | Hand to mouth; smirk; speech bubbles; orbit around the foe; bubbles pop; whispers; fan flick |
| Marites Laundry Day | damaging | Roll sleeves; wash tools; soapy trail; side track; suds hits; bubbles; shake off water |
| Lola Mecha Lola | transformation | Rev; fist pump; e-bike to robot; low hero angle; sparks; ground rumble; settle |
| Lola High Voltage Wheel | damaging | Arm unfolds; visor flash; wheel; long side shot; grind and return; electric arcs; arm retracts |
| Promptita Masterpiece | damaging | Finger types in the air; closed eyes; winged cat grows; wide; golden burst; golden dust; cat shrinks |
| Promptita Duplicate | summoning | Phone scan; wink; pixel copy; two-shot; pixelate in; scanlines; copies sync |
| Tomas Karaoke Night | damaging | Mic grab; drunken pose; mic; push in; sound waves; windows shake; hiccup |
| Tomas Last Round | damaging | Stumble back; slur; chair stack; chase cam; crash; chairs scatter; tip over |
| Hoardencia Warehouse Avalanche | damaging | Look up; evil grin; shelves, cakes; high wide shot; box burial; boxes and icing; dust off |
| Hoardencia Panic Buying | damaging | Grab the cart; shopper face; cart; follow cam; ram impacts; items fly; skid |
| Mayor APPROVED! | damaging | Raise a hand; smile; giant stamp; tall low shot; "APPROVED" print; the street shakes; wave |
| Mayor New Ordinance | status | Clear throat; scroll; speech; decree text; legal glyphs on the foe; seals; bow |
| Bonus (x8): Bonus Round, Rebar Rise, Hot Tea, Wheelie, Upscale, One for the Road, Bulk Discount, Landslide Win | damaging (launcher), undocumented | Fighter-specific quick launcher; reuse each fighter's strike clip; one impact frame; no unique camera |

## 7. Selection animation requirements (future 3D phase)

For each of the 8 fighters: idle, hover, anticipation, confirm showcase, prop interaction, victory, defeat. Every item is currently unchecked ([ ]) except where noted.

- [ ] Suga-Roll: idle (phone flick), hover (coin flip), anticipation (shifty eyes), confirm showcase (slot spin), prop (phone, belt bag, slipper), victory (existing `Victory` clip), defeat.
- [ ] Boy Bakal: idle (pipe on shoulder), hover (tap helmet), anticipation, confirm (pipe spin), prop (pipe, drink can), victory (`Victory`), defeat.
- [ ] Marites: idle (fan), hover (gossip lean), anticipation, confirm (fan snap), prop (fan, washboard, towel), victory, defeat. The `TalkToTheFan` clip exists as the intro pose.
- [ ] Lola Volta: idle (revving), hover, anticipation, confirm (wheelie), prop (e-bike, horn, basket), victory, defeat. `Entrance` and `Victory` clips exist.
- [ ] Promptita: idle (scrolling), hover, anticipation, confirm (type and generate), prop (phone, winged cat, sleeve), victory, defeat.
- [ ] Tomas Tagay: idle (relaxing), hover (sip), anticipation, confirm (`BottomsUp` is used as intro), prop (chair, straw drink, towel), victory, defeat.
- [ ] Hoardencia: idle (peeking at the bag), hover, anticipation, confirm (cart), prop (cake dome, cart, cooler bag), victory, defeat.
- [ ] Mayor Bulsa: idle (counting money), hover, anticipation, confirm (stamp), prop (briefcase, stamp, watch), victory, defeat. Uses Boy Bakal stand-in animation until final.

## 8. Counts

(Row classifications are counted by `grep` over this file; see the summary returned with this document.)
