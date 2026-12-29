# Paperboy Path: Demo Design and Handoff Plan

This document is the implementation brief for three playable Paperboy-style demo stages. It is written for developers who are new to the codebase. Build placeholder graphics and tune the game loop first; the newspaper projectile now uses a delivered sprite shared by all three stages. The three stages now share residential sky, rooftop, house, and street layers. Character and vehicle sheets are available for Gwen and Gabe. Traffic, rival, music, and delivery sound assets are integrated.

**Scope:** design and task breakdown. Status: Tasks 0–4 shipped the three delivery stages and the Paperboy path (branch `paperboy-demo-path`); Task 5 completed the integration, headless playtests, and documentation. The "Balance Notes (initial headless playtests)" section below records the first observed playtest numbers.

**Character art and roster follow-up:** The shipped stages allow `gwen` and `gabe`. For adding a playable rider, use [PAPERBOY_CHARACTER_TUTORIAL.md](PAPERBOY_CHARACTER_TUTORIAL.md). Anime-inspired AI artwork is welcome, but the current `320×224` Canvas presentation is pixelated; preview a small proof before creating a full set or plan a renderer upgrade.

## Goals

- Add a selectable three-stage path called **Paperboy**.
- Give the stages a delivery loop that is distinct from brawler combat.
- Make the e-bike readable and controllable with keyboard and touch input.
- Use simple geometric placeholder art and data-driven stage layouts.
- Make every stage completable, legible, and tunable before commissioning final assets.
- Keep existing brawler stages and their behavior unchanged.

## Shared Design

### Rider and controls

- All three stages offer `gwen` and `gabe`. In Paper Race the other rider competes at 70% of the selected rider’s speed. Select a rider at the start of the route; progression keeps that rider selected. Gwen’s and Gabe’s sprites include their vehicles.
- Draw a temporary e-bike around the rider using Canvas primitives: two dark wheels, a frame, and a bright delivery bag. Do not require a sprite sheet.
- Keep the current side-view camera and coordinates: `x` is progress along the street and `y` is road depth.
- Left/right moves along the route. Up/down changes road depth to reach the far or near side. Keep diagonal movement normalized like the existing movement code.
- `Z`/`J` and touch `A` throw a paper. Throwing must not stop the bike.
- `X`/`K`/Space and touch `J` perform the existing jump as a short bike hop. It is useful for traffic avoidance in Stage 2 and remains harmless in Stage 1.
- Preserve pause and keyboard/touch parity. Do not add a new action without adding or updating its touch equivalent and the controls docs.

### Delivery rule

- Each target building has an `x` position and a side: `far` or `near`.
- Each side maps to an outer road lane near `playfield.minY` or `playfield.maxY`. The middle lane is safe travel space.
- A throw can target a building when the rider is within that building's horizontal delivery window and in its matching outer lane.
- Select the target at throw time using the rider's `x` and `y`. This keeps a moving target decision deterministic and easy to explain. Throwing creates a visible paper projectile toward that target; record the delivery when the paper reaches it. If there is no eligible target at throw time, show a miss. The demo has unlimited papers.
- Each building can be delivered to once. Show the target state changing immediately on success (for example, an unmarked outline becomes a bright delivered marker).
- Use a short throw cooldown to make individual throws readable. Start at 0.25 seconds and tune it during playtesting.

### Placeholder presentation

- Keep the existing procedural street background and palette fallback.
- Draw buildings as small blocks or signs attached to their target markers. Use different colors/shapes for far and near targets, with a simple letter or arrow if needed.
- Draw target markers, traffic, papers, and riders in the renderer from read-only game state. Keep simulation updates in `src/engine/` and drawing in `src/render/`.
- Add a mode-specific HUD that shows stage name, deliveries (`n / total`), timer or race score where relevant, and clear result text.
- Use stable, high-contrast colors and simple silhouettes; do not block gameplay on missing images or audio.

### Stage/path identity

Add these stage IDs under `src/content/levels/stages/` and order them in a `paperboy` path:

1. `stage-06-paper-route` — timed delivery route.
2. `stage-07-paper-traffic` — delivery route with traffic hazards.
3. `stage-08-paper-race` — delivery race against one rival.

Keep the current default path unchanged. Add the new path as a selectable option. Path progression should use the existing path menu and stage-win flow.

## Stage 1: Timed Paper Route

### Player experience

Ride a short street route and deliver one paper to each marked building before the e-bike timer runs out. Targets alternate between the far and near sides so the player must read the marker, move to the matching road edge, and throw during the delivery window.

### Initial tuning values

These are prototype starting points, not final balance:

- Reuse the current 960-unit stage width.
- Add six target buildings between `x = 160` and `x = 820`, alternating far/near sides.
- Start with a 28-second timer and a 30-unit horizontal delivery window.
- No traffic, damage, lives, or limited paper ammunition.
- The timer reaching zero ends the attempt as a failure. Show **TIME UP**, with Retry and Back choices. Retry restarts this stage with a fresh timer and reset targets; Back returns to level select.
- On the timeout result screen, use the shared menu controls: up/down chooses Retry or Back, confirm starts the highlighted choice, and `C`/`L` or touch `B` returns to level select.
- Delivering all six targets before time expires completes the stage and continues through the existing path flow.

### Acceptance criteria

- Rider movement remains responsive while a paper is being thrown.
- Each target only accepts a throw from its matching side and within its delivery window.
- A successful paper visibly reaches the building and increments the delivery count exactly once.
- Misses do not change the delivery count and do not crash or pause the simulation.
- The timer stops when paused and the stage fails exactly once at zero.
- Retry resets the player, timer, projectiles, and all target states. Back leaves the attempt without affecting other paths.
- A first-time tester can identify target sides and delivery windows without consulting the code.

## Stage 2: Traffic Route

### Player experience

Deliver papers along a similar route while avoiding road traffic. Traffic follows predictable lane and direction conventions. A collision slows or briefly stuns the rider, but does not remove health or end the stage immediately. The player can use the bike hop to clear a traffic obstacle.

### Initial tuning values

- Reuse the Stage 1 target layout and delivery rules so the new challenge is traffic, not a new delivery system.
- Use three road lanes: far, middle, near. Keep traffic inside the road and out of the building target markers.
- Start with six traffic actors placed at fixed, spaced positions. Give each an explicit lane, direction, and speed in stage data.
- Start traffic speeds around 45–60 world units per second, with at least one vehicle moving against the rider and at least one moving with the rider. Tune after measuring collision frequency.
- Use a 0.75-second collision slowdown/stun with a visible flash. Do not subtract player HP.
- Keep at least one safe route through the stage. Avoid traffic overlaps at spawn and avoid unavoidable collisions at the start.
- Stage ends when the player crosses the finish line. Show deliveries completed and whether all targets were reached.

### Acceptance criteria

- Traffic movement is deterministic from stage data and the simulation seed.
- Traffic uses lane-constrained movement and does not chase the rider like a brawler enemy.
- Collision detection only triggers when the rider and traffic overlap in both `x` and lane/depth.
- A collision applies the documented slowdown once, then respects a cooldown so one overlap cannot repeatedly stun the rider every frame.
- The bike hop can avoid at least one traffic pattern and has visible feedback.
- Target delivery behavior remains the same as Stage 1.
- A tester can finish the stage without taking damage, and can explain why a collision happened.

## Stage 3: Delivery Race

### Player experience

Race one rival delivery rider along a route with eight target buildings. Both riders use the same paper delivery rules. A building belongs to the first rider whose paper reaches it. The player can choose a different lane/route to compete for targets instead of simply following the rival.

### Initial tuning values

- Start the rival 36 units behind the player and use the same base travel speed.
- Use one rival with a simple deterministic policy: choose the nearest unclaimed target, steer to its side lane, and throw when in range. Add a short reaction delay so the rival does not make instant decisions.
- Start the rival reaction delay at 0.35 seconds.
- Do not include traffic in this stage's first pass; Stage 2 already tests hazards.
- End the race when the player reaches the finish line. Compare player and rival delivery counts and show **WIN**, **TIE**, or **RIVAL WINS**.
- Resolve same-tick deliveries consistently: if both papers reach the same building on one simulation tick, mark that building contested and award it to neither rider. Never let update order silently favor one rider.

### Acceptance criteria

- Player and rival use the same target ownership rule and target state is visible immediately.
- A target cannot be claimed twice. A contested same-tick result is deterministic and tested.
- Rival movement and throws are deterministic for a fixed seed and do not teleport or change lanes instantly.
- Rival speed, reaction delay, and starting position are stage data so difficulty can be tuned without changing simulation logic. Race stages may also set `deliveryPauseSeconds`; after the pause experiment failed to improve Stage 8, its current value is `0` and both riders keep moving during deliveries.
- The player can win, tie, or lose through normal play. The result screen reports delivery counts.
- Stage completion advances along the Paperboy path regardless of race result; the race result is a score/outcome, not a softlock.

## Recommended Code Shape

The current `LevelDef` and `GameState` assume enemy waves, and `stepSimulation` calls the brawler player update where an attack stops movement. Do not represent traffic as `EnemyDef`, and do not make delivery targets look like health crates.

Before implementing stage content, have one developer write a small architecture proposal and get it reviewed. The preferred direction is a discriminated stage/game mode (`brawler` or `delivery`) with mode-specific state and config. Preserve common stage data (dimensions, start position, background, music, character roster). Keep brawler wave fields and delivery fields in their own typed branches so an invalid stage cannot mix unrelated rules. The engine stays headless and deterministic; the renderer switches on the mode and reads state only.

Suggested delivery state concepts (names may differ after review):

- `DeliveryTarget`: ID, route position, side, and owner/status (`open`, `player`, `rival`, or `contested`).
- `PaperProjectile`: ID, source, destination/target, velocity or travel time, and owner.
- `TrafficActor`: ID, position, lane, direction, speed, and collision cooldown/state.
- `DeliveryModeState`: timer where applicable, finish position, targets, papers, traffic/rivals, delivery totals, and outcome.
- A stage outcome that distinguishes completed, timed out, and race result so rendering and path progression do not infer outcome from enemy-wave fields.

Prefer per-stage YAML (for example `delivery.yaml`) for authored targets, traffic patterns, timer, and rival tuning. Extend `src/content/levels/stageConfig.ts` with validation for that config. Keep movement and the delivery/traffic/race rules in engine code, not YAML scripts.

## Handoff Task Breakdown

Work in this order. Do not have multiple beginners edit `GameState`, `simulation.ts`, or `canvasRenderer.ts` at the same time. Assign one owner to the shared mode foundation; stage tasks can split after that API is merged.

### Task 0 — Mode architecture proposal (one owner, review before coding)

- Read `src/engine/schemas.ts`, `src/engine/types.ts`, `src/engine/simulation.ts`, `src/render/canvasRenderer.ts`, and `src/main.ts`.
- Write a one-page proposal for stage-mode and game-state types, mode dispatch, stage success/failure handling, and how the renderer gets the mode state.
- Confirm existing brawler levels and tests can keep their behavior and that mode-specific fields are narrowed by TypeScript rather than unchecked casts.
- List files expected to change and tests that protect the existing brawler flow.
- **Done when:** proposal is reviewed and the other tasks can use stable type names/APIs. No gameplay code is required in this task.

### Task 1 — Shared delivery-mode foundation (one owner)

- Add typed delivery stage config and validation, with helpful errors for unknown target side, duplicate IDs, out-of-bounds positions, invalid timer, invalid lane, and non-positive speed.
- Add the delivery mode/state branch and create it from level config without changing brawler initialization.
- Add delivery update dispatch in `stepSimulation`. Keep the bike mobile while throwing; pause must freeze all delivery-mode timers and entities.
- Add mode-aware stage outcome/retry data needed by the timed stage. Keep `main.ts` transitions explicit and reset `InputTracker` on restart.
- Add unit tests for stage initialization, pause behavior, deterministic updates, timer expiry, and brawler regression behavior.
- **Done when:** a minimal delivery level can start and update headlessly with no enemies, and existing brawler tests still pass.

### Task 2 — Paper Route vertical slice (one owner after Task 1)

- Add `stage-06-paper-route` with six alternating-side targets and the initial timer values above.
- Implement throw cooldown, paper projectile lifecycle, target selection/window checks, one-time target ownership, delivery count, success completion, and timeout failure.
- Implement the timeout result as a menu/input state (not an active gameplay state) so the touch secondary button correctly presents and emits Back.
- Draw bike, targets, buildings, papers, delivery HUD, and retry/back result screen using placeholder Canvas primitives.
- Wire the `paperboy` path with this stage first. For a short intermediate checkpoint, the path may temporarily contain only Stage 1; add later stages when they are playable.
- Add engine tests for correct/wrong side, inside/outside window, projectile arrival, repeat delivery prevention, timeout, success, retry reset, and movement during throw.
- Add render tests for delivery HUD/result and placeholder entity drawing.
- **Done when:** a tester can start Paper Route, make deliveries, time out, retry or back out, and complete the route without external assets.

### Task 3 — Traffic Route (one owner after shared delivery API stabilizes)

- Add `stage-07-paper-traffic` and a validated traffic config. Keep target layout/rules shared with Stage 1.
- Implement deterministic lane-constrained traffic movement, collision checks, collision cooldown/slowdown, and finish-line completion.
- Render traffic and collision feedback as placeholders. Keep traffic separate from brawler enemies.
- Add engine tests for lane/direction movement, collision only in matching space, single slowdown per overlap, hop avoidance, deterministic replay, and finish completion.
- Add a manual play checklist for a safe route and collision readability.
- **Done when:** traffic adds pressure but a new player can see and avoid it, deliver papers, and reach the finish.

### Stage 2 manual play checklist

Run against the shipped placeholder art (no final assets required). Keyboard and touch both count:

- **Safe route:** ride the middle lane (the lane the rider spawns in) straight from the start to the checkered finish line. No traffic runs in the middle lane, so you should reach the finish with zero collisions and no slowdown.
- **Collision readability:** deliberately clip a vehicle in the far or near lane — the rider blinks red and movement speed drops to a crawl for about 0.75 s, with no HP loss. Amber vehicles ride with the rider, red vehicles ride against it, and the chevron points the direction of travel.
- **Hop avoidance:** hop (`X`/`K`/`Space`; touch `J`) just before contact to clear a car with no slowdown — no collision while airborne above the ground-clearance height.
- **Deliveries:** Stage 1 rules unchanged — `Z`/`J` (touch `A`) throws from the striped lane window on the matching side; the HUD counts `DELIVERIES n / 6`.
- **Finish:** crossing the checkered line ends the stage with `ROUTE COMPLETE!` and the delivery count (`ALL ROUTES HIT` when all six houses are reached), and the paperboy path advances past the stage.
- **Touch:** hold the joystick while tapping `A` to throw mid-run; confirm `J`/jump still hops while the joystick is held; no control stays stuck.

### Task 4 — Delivery Race (one owner after target/projectile API stabilizes)

- Add `stage-08-paper-race`, eight targets, and rival tuning data.
- Implement one deterministic rival using the same throw/target rules as the player. Avoid a second independent delivery implementation.
- Implement first-arrival ownership, same-tick contested result, finish-line scoring, and win/tie/loss display.
- Add engine tests for rival target choice, legal lane transitions, deterministic replay, target ownership, same-tick contest, and each final race result.
- **Done when:** player and rival contest targets fairly and all three results can occur through play.

### Task 5 — Path integration, balance, and docs (can begin after Tasks 2–4)

- Register all three levels and add the Paperboy path in `src/content/paths.ts` or its reviewed equivalent.
- Confirm stage progression order, level selection, one-character fast path, Back behavior, and path-complete reset.
- Update `README.md`, `docs/GDD.md`, `docs/ARCHITECTURE.md`, `docs/CONTRIBUTING.md`, and asset guidance with shipped controls/rules and placeholder asset paths.
- Run `npm run check` and manually play all three stages using keyboard and touch.
- **Done when:** no final art/audio is required; every stage starts, is understandable, ends, and progresses correctly; all checks pass; balance notes include observed completion times, failed deliveries, collisions, and race results.

## Balance and Playtest Checklist

Record the results instead of tuning from one playthrough:

- Stage 1: time to first delivery, total run time, misses, timeout rate, and whether players understood near/far targeting.
- Stage 2: completion time, collision count, time slowed, deliveries completed, and whether the player saw a safe route.
- Stage 3: player/rival deliveries, win/tie/loss rate, and whether the rival's next move was readable.
- Test with keyboard and touch. On touch, confirm movement can be held while tapping Attack and that the secondary button's bike hop works.
- Initial target: a new tester should complete Stage 1 in one or two attempts; after a few attempts, Stage 2 should feel avoidable and Stage 3 should produce varied outcomes rather than a guaranteed winner.
- Change one tuning category at a time (timer/window, traffic speed/density, or rival pace/reaction). Keep a short before/after note so the team knows why values changed.

## Balance Notes (initial headless playtests)

Recorded with a temporary scripted headless harness (a vitest file driving `stepSimulation` with fixed inputs, deleted after recording — the numbers below are the record). The "competent delivery" script always targets the first open target in route order, glides into its side lane, and throws the moment the rider enters the horizontal delivery window (30u). Diagonal movement is normalized exactly as in game (simultaneous X+Y input runs at ~70% of single-axis speed, so scripted approaches are a little slower than pure sprints). Fixed seeds 1 / 42 / 7 were used. The original delivery simulation produced identical results across seeds. Traffic colors now vary deterministically with the seed.

### Stage 1 — Paper Route (28s timer, 6 targets)

- Competent run: **8.65s to complete, 6/6 deliveries, first delivery at 0.88s, 0 misses** (rider ends at x≈802, about 18u short of the last target at x=820 — that paper was delivered from inside the 30u window).
- Idle run: **TIME UP at 28.02s with 0 deliveries** — the timeout failure path works as designed.

First impression: a competent player finishes in roughly a third of the timer (~3.2× headroom). Near/far lane targeting read unambiguously to the script, and the 30u window was easy to hit. 28s is generous for the demo; tighten it only if manual playtests confirm the same headroom.

### Stage 2 — Traffic Route (finish at x=920, 6 targets, 6 cars)

- Safe mid-lane sprint (no throws): **8.88s to complete, 0 collisions, 0 deliveries** — the empty mid lane is a guaranteed clean route, as designed.
- Delivery attempt (all 6 targets): **10.75s to complete, 6/6 deliveries, 0 misses, 1 collision event / 3.00s cumulative slowdown**. Net cost of delivering over the safe route: +1.87s.

Collision detail: the hit came at t≈4.60s from car-4 (near lane, moving right at 48u/s) while the script cruised the near lane toward target 4. While slowed the rider crawls at 30% speed (28.8u/s); car-4 is faster, so it keeps passing through the rider's ±28u collision window — one sustained overlap re-armed the 0.75s slowdown timer three more times, totalling 3.00s. A rider who keeps running straight through a car's lane cannot outrun it; lane changes and the hop (z ≥ 12 clears traffic) are the escapes.

First impression: the collision penalty (slowdown, no damage) is readable, and the safe route is discoverable. All six cars (45–60u/s) outrun a slowed rider, so any near/far-lane collision risks a ~3s crawl unless the player reacts with a hop or lane change. Noted as an observation, not a defect.

### Stage 3 — Delivery Race (finish at x=920, 8 targets, rival speed 96u/s, reaction 0.35s, delivery pause 0s)

| Player script                                  | Result                                                              | Time   | Player / rival deliveries      |
| ---------------------------------------------- | ------------------------------------------------------------------- | ------ | ------------------------------ |
| Full delivery (park and throw at every target) | **RIVAL WINS**                                                      | 10.25s | 2 / 6                          |
| Sprint only (no throws)                        | **RIVAL WINS**                                                      | 8.88s  | 0 / 8                          |
| Mixed (first 4 deliveries, then sprint)        | **RIVAL WINS**                                                      | 10.25s | 2 / 6                          |
| Idle (30s cap)                                 | no outcome (race only ends when the player crosses the finish line) | 30.00s | 0 / 8 (rival clamped at x=944) |

_Caveat — script limitation, not a stage verdict:_ all four rows are scripted park-and-throw or no-throw runs, so the all-RIVAL-WINS results describe those scripts, not a finding that the player cannot win. The natural counter (throwing while passing through instead of parking) is untested headlessly and awaits manual playtest.

The race briefly tried the same post-throw pause for both riders, but it did not improve the competition in playtests. The stage now sets `deliveryPauseSeconds: 0`, keeping both riders moving continuously. The engine still supports stage-configured pauses for future experiments, but the current race design should be tuned through rival pace, reaction delay, starting gap, and target layout.

## Out of Scope for the Demo

- Final character and stage art, animated bike sheets, music, or sound effects. The art pass may use AI-assisted anime-inspired illustration; confirm the renderer's low-resolution output before generating the full set.
- Multiplayer or network play.
- Multiple playable delivery characters.
- Combat enemies mixed into traffic.
- Upgrade shops, paper inventory, fuel pickups, lives, complex routes, or procedural streets.
- Unreviewed changes to the existing brawler controls or stage rules.
