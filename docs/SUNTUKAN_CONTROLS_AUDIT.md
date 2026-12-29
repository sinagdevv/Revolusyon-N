# Suntukan controls audit

## What the sim actually has (src/suntukan/sim.ts)

Key bits: `left right up down light heavy special super`. There is **no Block key, no Grab key, no Dodge key**.

| Idea | How the sim does it |
| --- | --- |
| Block | Hold the direction away from the opponent when hit (`f.pin & away`); crouching away blocks low. Standing away also walks/hops back. |
| Grab | Light + Heavy within 5 frames (`LH`). Broken by the victim pressing the same chord; jumped over. |
| Parry | Heavy + Special (`HS`). |
| Sidestep | Double-tap Down (<14 frames) - a straight throw misses. |
| Dash / back hop | Double-tap towards / away (<14 frames). |
| Jump | Up (`spring`, 4 frames). |
| Burst | Super while down in `4U` (needs 100 burst). |

Frame data lives in `moves.ts` (`up` startup, `on` active, `off` recovery; 60 fps fixed step). Hits fire on `f.t === up + 1`.
Input buffering: a command is held in `f.buf` for `bufN = 9` frames and retried every frame; cancels are by `lvl` (a connected hit can be followed by a higher level). Two buttons count as a chord within 5 frames.

Architecture: `Keys` (src/suntukan/keys.ts) -> `[bitsP1, bitsP2]` -> `step(S, keys)`. The bot (`bot.ts`) and the training/demo `Pilot` write the same bits, so they use the same rules as a human.

## Old scheme

P1 A/D/W/S + F G R T; P2 arrows + K L I O or numpad 1 2 4 5. Alone vs a bot P1 could use both halves. Auto-repeat ignored; blur cleared keys. Escape was hard-coded to pause.

## Animation and hit timing

There are **no authored animation events** in the models (docs/3D_ASSET_REQUIREMENTS.md section 6 is "proposed, not implemented"). Instead the **sim is authoritative**: `puppet.ts` calls `Fighter.own(clip, { lead, hit, follow })`, which retimes the clip so its contact fraction `hit` (a per-clip number in `looks.ts`, almost all `.5` guesses) lands exactly `lead = (up + 1) / 60` seconds after the attack starts, which is the frame `fire()` runs. So hit timing is never derived from the clip; the clip is squeezed to the hit. The retime function is now `leadOf` in moves.ts so the sim and the puppet share one definition.

Verified by `tests/input.test.ts`: for every fighter, every ground strike (mid/heavy/late/light/quick) hits exactly `up + 1` frames after the attack starts (within 1 frame of `leadOf`). Not covered: specials and supers (projectiles, traps, cinematic hits spawn on their own schedule), grabs (cutscene), air attacks.
Real contact frames per clip (the `hit` fraction) cannot be validated until Vince's clips carry `contact` markers; until then the `.5` values mean a clip whose true contact is at 40% or 60% will show the hit slightly early or late while the sim stays correct.

## New scheme

| Action | P1 | P2 (numpad) | P2 (no numpad) | Pad |
| --- | --- | --- | --- | --- |
| Move | A / D | Left / Right | same | d-pad / left stick |
| Jump / crouch + sidestep | W / S (double-tap S sidesteps) | Up / Down | same | d-pad / stick |
| Light | J | Num 1 | ; | X |
| Heavy | K | Num 2 | ' | Y |
| Special | L | Num 3 | / | B |
| Block | I | Num 5 | . | LB / LT |
| Grab | U | Num 4 | , | A |
| Super | O | Num 6 | ] | RB / RT |
| Pause | Esc | Esc | Esc | Start |

Mapping to the sim (src/input/mapper.ts): **Block = hold away from the opponent** (so it flips when sides switch and, as in the sim, also walks back/hops); **Grab = Light+Heavy sent on the frame it goes down only**; sidestep stays the double-tap-Down the sim defines, W is jump not sidestep (the sim has no vertical sidestep and adding one needs a rebalance). Specials keep their direction modifiers (down+Special etc.), so Special on a button with a held direction picks the variant.
No-numpad P2 set sits in one cluster right of L (; ' / . , ]) so it never shares a row-pair with the arrows or with P1's WASD/JKLIOU block.
Solo vs a bot: P1 accepts every set at once and any pad.

Remap: `useBindings` (src/state/bindings.ts), persisted in localStorage `revolusyon-bindings`; `rebind` moves a key off any other action; `conflicts(code)` lets the UI warn first.

## Robustness
- Keyboard auto-repeat ignored; mashing is safe because the sim only reads press edges.
- Every key and pad state is cleared on window blur, on `visibilitychange` when hidden, on pause, and at the start of each round.
- Pads: `navigator.getGamepads()`, first pad -> P1, second -> P2, deadzone 0.4, Start pauses.

## Known gaps
- Buffer window is the sim's 9 frames (not 6) because changing it moves existing combo and bot timing; documented, not changed.
- Smooth acceleration/deceleration is not added: walk/back speed is a constant in the sim and the frame data and bot tuning assume it.
- A chord (Light then Heavy 1+ frames apart) did not swap the already-started Light into a Grab in a probe; same-frame chords work. Not fixed (needs sim investigation).
- Escape as the pause key is still fixed in src/ui/Suntukan.tsx (not in my ownership to remap there); the `pause` binding and pad Start are wired through the stage.
- The on-screen hint (`CAPS`) shows direction/attack caps; Block and Grab caps are not shown (UI owner).
- Training/tutorial text (src/training) was not re-worded for the new keys.

## Round 2 (Agent C)
- Pause: the `pause` binding is read by Suntukan.tsx (`isPause`, `pauseLabel` in bindings.ts); hint and button labels follow it.
- Chord: Light then Heavy (either order) up to 4 frames apart is a Grab. Cause: `begin()` wiped the button timestamps (`bt`) so the second press never saw the first. The wipe is gone; the existing swap in `act()` now works. Combo and bot tests unchanged.
- Walk: 4 frames to full speed, half speed carried for 2 frames after release (sim.ts). Frame data, dash, hop and bot tuning untouched. Buffer stays 9 frames (no rebalance).
- Contact frames: `tools/suntukan-contact.mjs` measures every GLB clip (frame where the fastest hand or foot slows after its peak) into `src/suntukan/contacts.json`; `puppet.ts` `contactOf` overrides the looks.ts guess (clamped .22 to .9). Heuristic, not authored markers: re-run after new clips. Guarded by tests/suntukan.round2.test.ts.
- Block and Grab caps are in `capsOf` (10 caps) and the Moves page; Grab shows as one key.
- Practice: `stage.drill(true|false)`, `setDummy('stand'|'block'|'bot')`; pause menu has Practice / Leave Practice; a Match with mode 'training' and game 'suntukan' starts in practice (`startPractice(m)` in src/suntukan/practice.ts, for the Opponent step). Moves page demos (Pilot on a dummy, key caps lighting) already existed.
- `?perf=1` exposes `window.__skt` (the stage) for browser tests.
- src/training and src/ui/training belong to the turn-based Hintayan tutorial (wheel keys), not Suntukan, so they were left alone.
