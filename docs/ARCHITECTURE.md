# Architecture

## Design Principle: Headless Core

Everything inside `src/engine/` is pure TypeScript with **no DOM, Canvas, audio, or browser globals**. ESLint enforces this rule (`no-restricted-globals`).

Benefits:

- Unit tests run in Node via Vitest in milliseconds.
- Simulation is deterministic and easy to replay/debug.
- Rendering (`src/render/`) and input (`src/input/`) can evolve independently without breaking gameplay logic.

## 2.5D Coordinate System

Belt-scrollers simulate 3D space on a 2D plane:

```text
      +z (up / jump height)
       |
       |   +y (into foreground / curb)
       |  /
       | /
       +---------> +x (stage progression, left -> right)
```

- `x`: Horizontal position along the stage (`0 .. level.stageWidth`).
- `y`: Depth lane on the walkable ground belt (`level.playfield.minY .. level.playfield.maxY`, default `132 .. 212`).
- `z`: Altitude above the ground (`z >= 0`). Grounded entities have `z = 0`.
- `facing`: `1` (right) or `-1` (left).

### Screen Projection

For the thin Canvas 2D renderer:

```ts
screenX = Math.round(entity.x - cameraX);
screenY = Math.round(entity.y - entity.z);
```

Shadows draw at `(entity.x - cameraX, entity.y)` and scale down as `entity.z` increases. All actors are sorted by `entity.y` ascending before drawing so closer characters naturally overlap those behind them.

## Fixed-Timestep Loop

`src/engine/loop.ts` implements a fixed `60 Hz` accumulator (`FIXED_DT = 1 / 60`). Frame deltas are clamped to `0.1s` so backgrounded tabs never cause huge physics jumps.

## Stage Modes: Brawler and Delivery

Stages come in two modes, discriminated by `mode: 'brawler' | 'delivery'`:

- **Schemas:** `LevelDef = BrawlerLevelDef | DeliveryLevelDef` (`src/engine/schemas.ts`). Brawler levels carry `availableCharacterIds`, `enemyPool`, and `waveSizes` parsed from `combat.yaml`; delivery levels carry a `DeliveryStageConfig` parsed from a sibling `delivery.yaml` via `parseStageDeliveryConfig` (`src/content/levels/stageConfig.ts`) — timer or finish line, throw window and cooldown, building targets (id, x, far/near side), lane-locked traffic actors, and an optional rival rider. `asBrawlerLevel` is the type guard for brawler-only fields.
- **Game state:** `GameState = BrawlerGameState | DeliveryGameState` (`src/engine/types.ts`) share a common `StageState` base (player, playfield, camera, tick/elapsed, outcome, shake/hitstop); `asBrawlerState` guards the brawler-only fields (enemies, waves, health crates). `DeliveryModeState` holds the building targets, papers in flight, traffic actors, rival rider(s), and delivery counters; `StageOutcome` is the shared terminal payload: `completed` (optional player deliveries), `defeated`, `timed-out` (player deliveries), or `race` (result win/tie/rival-wins plus both riders' delivery counts).
- **Mode dispatch:** `createGameState` builds the mode-appropriate state from the level def, and `stepSimulation` runs the shared pause/tick/camera handling, then either the brawler pipeline (player, enemies, combat, waves) or `updateDelivery`.
- **`updateDelivery` pipeline** (`src/engine/delivery.ts`, in order): `updateRider` (bike movement — character walk speeds with diagonal input normalized, `jump` becomes a hop on the z axis, and speed drops to `SLOWDOWN_SPEED_FACTOR` while a traffic slowdown is active; an optional `deliveryPauseSeconds` can stop either rider after a valid mailbox throw, but Stage 8 currently sets it to `0`) → throw cooldown decay → player throw (nearest eligible target within `deliveryWindowX` on the rider's current lane side; a throw with no eligible target flies out tagged `MISS_TARGET_ID` so it renders and expires) → `updateRival` (fully deterministic: advances in x at configured speed except during an enabled delivery pause, re-selects the nearest open target every `reactionDelay`, lateral movement capped at the player's speed, throws under the same window/cooldown rules, and never misses) → `updatePapers` (constant horizontal speed plus a z-axis toss arc; arrivals are grouped per target after every paper has moved, so two papers from different owners reaching the same building on the same tick mark it `contested` and award it to neither — the result is independent of update order and paper list order) → `updateTraffic` (lane-locked `x += direction * speed * dt` with stage-edge wrap; a collision needs x within `TRAFFIC_HIT_RANGE_X` of a vehicle, y inside that vehicle's lane band, and z below `HOP_CLEARANCE_Z`; one collision per tick in list order sets `slowdownTimer` and the actor's `collisionCooldown` to `SLOWDOWN_DURATION`, sustained overlaps re-arm them, and no HP is lost) → terminal checks (route completion only when no rival exists; crossing `finishX` compares delivery counts for a race or completes otherwise; timer expiry ends as `timed-out`). `setTerminalOutcome` is idempotent — the first terminal outcome wins.
- **Menu integration:** a `timed-out` delivery outcome routes to the `stageFailed` menu screen (retry the same stage, or back to level select); every other delivery outcome routes to `stageWon`, which renders the race title (YOU WIN! / TIE! / RIVAL WINS!) plus both riders' delivery counts. `enterStageWon` / `enterStageFailed` carry the `StageOutcome` into the menu flow.
- **Renderer:** `canvasRenderer.ts` branches on `state.mode` and remains read-only with respect to `GameState`. Delivery stages use parallax layers, rider, mailbox, newspaper and traffic sprites with procedural fallbacks. The `320×224` logical canvas uses `imageSmoothingEnabled = false`, so imported art is presented with hard pixelated scaling.
- **Determinism:** delivery behavior is determined by stage data, player input and the run seed. Traffic colors are derived from the seed and actor index without consuming gameplay randomness. Contested same-tick arrivals settle identically regardless of update order.

## Collision Model

`src/engine/combat.ts` uses 2.5D AABB overlap checks:

- Horizontal (`x`) intervals overlap
- Vertical (`z`) intervals overlap
- Depth lane distance satisfies `|a.y - b.y| <= max(a.depth, b.depth)` (or explicit `depthTolerance`)

## Input Pipeline

```text
Keyboard + Touch / (future Gamepad)
  -> RawInput (src/engine/input.ts)
  -> mergeRawInputs (src/input/touch.ts): axes sum + clamp, buttons OR
  -> InputTracker (computes justPressed edges)
  -> stepSimulation(state, inputFrame, FIXED_DT)
```

All adapters emit the same `RawInput` structure so adding a new input source (Gamepad, extra player) only requires a new adapter. Delivery stages reuse the pipeline unchanged: the Attack button throws paper and the Jump button is the bike hop (see [README.md](../README.md) Controls).

**Touch adapter (two-part design):**

- `src/input/touch.ts` — `TouchInputCore`, a **pure, DOM-free state machine** (unit-testable in plain Node, no jsdom). It maps synthetic pointer events to `RawInput`: a fixed digital 8-way joystick (20% dead zone, ±22.5° diagonal sectors, output strictly in `{-1, 0, 1}`) with a clamped knob, Attack and a context-sensitive secondary button (Jump in gameplay, Back/`special` in menus), and a one-cycle pending-tap flag for menu confirmation. The secondary action is latched when pressed so a menu transition cannot change an action already held. `setEnabled(false)` (toggle off) fully resets it; the toggle auto-detects on load — ON in touch-capable browsers, OFF elsewhere — and does not persist.
- `src/input/touchAdapter.ts` — thin DOM binding: Pointer Events on the canvas (menu taps), the joystick base (`setPointerCapture`), the two action buttons, the bottom-edge toggle (whose load-time state comes from `matchMedia('(any-pointer: coarse)')` with a `navigator.maxTouchPoints` fallback, decided by the pure `initialTouchEnabled` in `touch.ts`), plus `blur`/`pagehide`/`visibilitychange` → full release so no control can stay stuck. The secondary button label changes between `J`/Jump and `B`/Back with menu mode.
- `src/style.css` compares viewport and playfield proportions (320×224, or 10:7). Taller viewports fit the cabinet to available width and put controls below it; wider viewports fit the cabinet to available height and put the joystick and vertically stacked action buttons at the sides. The split follows viewport rotation without changing the headless input or game systems.
- `src/main.ts` merges `mergeRawInputs(keyboard.read(), touch.read())` before the single shared `InputTracker`, and gates tap-to-confirm with `touch.setMenuMode(!state && !cutscene.active)` so taps only confirm while menus are showing.

## Pre-game Menu Flow

The app starts on a menu flow (not directly in combat):

```text
splash -> pathSelect -> levelSelect -> heroSelect -> play -> stageWon
   ^          ^             ^                               |
   +---(back)---+       (back)                  next stage of the same path
                                                    |
                                                    +-> stageFailed -> (retry) play
                                                                        -> (back) levelSelect
```

(For delivery stages `heroSelect` is skipped when the level has a single hero, and `stageFailed` is reached on a `timed-out` outcome; brawler stages only reach `stageWon`.)

- **`src/engine/menu.ts`** — pure, deterministic reducer: `advanceMenuFlow(flow, inputFrame, content)` returns the next `MenuFlow` plus an optional `start` request `{ characterId, levelId, pathId }`. `MenuFlow` carries `pathId`; navigation uses rising edges of `moveY` (wrap-around); confirm = attack/jump edge; back = special edge. Path select wraps through all registered paths; level select wraps **only within the selected path's stages**, and back from level select returns to path select. After a stage win, its timer leads to the next stage of the **same path** (no wrap-around); completing the final stage returns to the splash and resets the selection to the default path (its first stage and default hero). `enterStageWon(flow, outcome)` and `enterStageFailed(flow, outcome)` carry a `StageOutcome` into their screens: stage won shows the race title/delivery counts on delivery stages, and stage failed (delivery timeout) offers **retry the same stage** or **back to level select** (confirm on back, or a back/special press anywhere, also returns to level select).
- **Paths:** `GameContent.paths: Readonly<Record<string, PathDef>>` + `defaultPathId` (`src/engine/schemas.ts`) replace the former global stage order. `src/content/paths.ts` defines `PATH_REGISTRY` (Demo = Downtown Strip only; Night Market campaign = Night Market → Maduro Compound → Maduro Chambers → Maduro Bathroom; Paperboy = Paper Route → Paper Traffic → Paper Race), `DEFAULT_PATH_ID`, and `DEFAULT_LEVEL_ID`. `listPaths` / `stagesForPath` in `src/engine/registry.ts` are the lookup helpers and throw on unknown path/stage references; `tests/content/content.test.ts` validates path shape (non-empty, known stages, no duplicates within a path, default-path invariants). A stage may appear in multiple paths but only once per path.
- **Per-stage hero rosters:** `LevelDef.availableCharacterIds` whitelists which heroes are playable on a level (omitted = all heroes). Night Market offers Lars and Commando; the Maduro stages are Commando-only. `isCharacterAvailableForLevel` / `availableCharactersFor` in `src/engine/registry.ts` are the single source of truth (unknown levels or character IDs always report unavailable); levels with one available hero start directly without showing hero select. Hero select lists available characters before locked characters.
- **`src/render/menuRenderer.ts`** — read-only Canvas renderers for splash, path select, level select, hero select, and stage-win screens. The screens reuse `drawStageLayers` with a slowly drifting `cameraX` derived from `flow.tick`; path select and level select place the list beside the highlighted row’s live stage preview (path select shows stage counts, level select shows per-stage hero counts), and hero select renders vertical roster rows with portraits, idle frames, or palette silhouettes. The stage-win interstitial announces the next stage of the current path or `PATH COMPLETE`.
- **`src/main.ts`** — orchestrates fixed-timestep menu and gameplay updates. It dispatches each menu screen to its renderer explicitly, starts the seeded simulation from the selected hero and level (music and asset wiring stay stage-based; the path identity travels through the menu start request and flow state), and handles terminal outcomes by mode: a cleared brawler stage enters the stage-win flow (plus its optional cutscene), while a delivery outcome routes `timed-out` to `stageFailed` and everything else to `stageWon`, resetting the gameplay state and input tracker on the transition. Successful delivery completions may also play a cutscene.

## Data-Driven Content & Asset Fallback

Characters, enemies, and stage definitions live in `src/content/` and conform to interfaces in `src/engine/schemas.ts`. Per-stage data is authored in YAML — brawler stages author combat rosters and wave counts in `combat.yaml`, delivery stages author their route in `delivery.yaml`:

- **Engine schemas & registry:** `src/engine/schemas.ts` and `src/engine/registry.ts` define `CharacterDef`, `EnemyDef`, `LevelDef`, and `GameContent`.
- **Cutscenes:** `src/cutscene/cutscenePlayer.ts` plays optional level completion videos over the cabinet. The menu timer waits for playback, skipping, or a load error before continuing.
- **Content modules:** `src/content/characters/` and `src/content/enemies/` remain data-only TypeScript. Each brawler stage has a TypeScript module and sibling `combat.yaml` under `src/content/levels/stages/<stage-id>/`; delivery stages carry a sibling `delivery.yaml` instead. The headless content layer parses YAML with `js-yaml` — brawler stages into `availableCharacterIds`, `enemyPool`, and `waveSizes`, delivery stages through `parseStageDeliveryConfig` into the `DeliveryStageConfig` (throw window/cooldown, timer or `finishX`, targets, traffic, rival) — and `tests/content/content.test.ts` validates references and values in Node.
- **Enemy waves:** Each stage's `combat.yaml` lists eligible `enemies`, optional `characters`, and per-wave enemy counts in `waves`. Downtown excludes the Maduro-exclusive roster (`maduro`, `maduro-guard`, `guard-commander`); Night Market uses its neighborhood pool; Maduro Compound and Chambers use `maduro-guard` and `guard-commander`; Maduro Bathroom is a single-wave boss fight against `maduro` alone (`waves: [1]`, `520` HP, `1.35×` `renderScale`, plus data-driven `rangedAttack` soccer-ball projectile). The headless simulation draws from a seeded, shuffled pool without repeating a type until the pool is exhausted, and selects lanes from the same random stream. Defeated enemies remain on the stage, and the next wave waits until the player moves right. Completion cutscenes run after Night Market's final wave and after a successful Paper Route; progression always follows the selected path, and completing a path's final stage returns to the title screen with the default path selected.
- **Delivery stages:** The three Paperboy stages (`stage-06-paper-route`, `stage-07-paper-traffic`, `stage-08-paper-race`) are `mode: 'delivery'` levels offering `gwen` and `gabe`, with shared parallax layers from `stages/paperboy-neighborhood/` and a stage-specific third of the Paperboy track. Their `delivery.yaml` files author the route: stage-06 uses `timerSeconds`, stage-07 uses `finishX` plus six lane-locked traffic actors, and stage-08 uses `finishX` plus a single deterministic rival. `preloadContent` skips missing layers safely, so missing parallax layers are safe. Gwen’s and Gabe’s sheets include their vehicles, so the renderer omits the procedural bike when either sheet is loaded. The upper and lower delivery targets use the front and back mailbox views from `sprites/props/mailbox/`, with an ownership marker after delivery. The shared newspaper sprite at `sprites/props/newspaper/paper.png` is preloaded for delivery stages, with a primitive fallback if unavailable. Paper Traffic preloads red, blue, and white sedan sprites under `sprites/props/traffic/`. Colors are selected deterministically from the run seed, and sprites are mirrored for oncoming traffic. Traffic collision bands exclude the sidewalk strips. Press H to show the rider and traffic collision bands.
- **Asset drop-in (`public/assets/`):** `BrowserAssetLoader` (`src/render/assetLoader.ts`) preloads PNG sprite sheets and stage parallax layers. If a file is missing, it returns `null` and `canvasRenderer.ts` automatically falls back to palette silhouettes and procedural parallax so gameplay never blocks on art. A `null` far or mid layer suppresses its procedural fallback. Maduro Chambers uses only full-height sky and aspect-matched full-height ground (`1108×224`, `groundFullHeight: true`) with both far and midground omitted, and restricts vertical movement to the bottom fifth of the screen (`minY: 179`); Maduro Bathroom is a single aspect-matched full-height ground (`1056×224` mirrored tile, `groundFullHeight: true`) with sky, far, and midground all omitted, and the same bottom-fifth movement restriction.
- **Health crates:** Downtown, Night Market, Maduro Compound, and Maduro Chambers each schedule two health crates after waves two and three (Maduro Bathroom is a single-wave boss duel and schedules none). The simulation tracks two hits per crate and heals the breaking actor by up to 35 HP; the renderer shows the crate and its persistent debris.
- **Level music:** Brawler levels point `musicUrl` at their own `stages/<stage-id>/music.mp3`; Paperboy levels use `audio/paperboy-part-{1,2,3}.m4a` in stage order, each containing one third of the supplied track. `musicStartSeconds` is optional stage data. The browser player in `src/audio/gameAudio.ts` loops that track from the configured start point and follows game pause and tab visibility state.
- **Background walkers:** Levels may define `backgroundWalkers` with a sidewalk range, speed, scale and phase. The renderer samples their looping motion from elapsed game time and draws them behind combat actors. They have no collision or combat state.
- **Combat sound:** The simulation increments `combatHitCount` when a hit lands. `GameAudio` plays the punch effect when that count changes and mixes it with the music through a shared output compressor. Commando’s attack sound starts when the attack animation begins, lasts for its duration, and replaces the generic impact sound for that hit. The simulation increments `healthPickupCount` when a crate restores HP, triggering the health sound in the browser.
- **Adding content:** See the step-by-step guides in [CONTRIBUTING.md](CONTRIBUTING.md) ([Add a Character](CONTRIBUTING.md#add-a-character), [Add an Enemy](CONTRIBUTING.md#add-an-enemy), [Add a Level](CONTRIBUTING.md#add-a-level) (brawler stages), [Add a Delivery Stage](CONTRIBUTING.md#add-a-delivery-stage)).

## Static Hosting

Production builds use the `/dc-gazette-game/` base path for the GitHub Pages project site. Browser asset URLs are resolved with Vite's `BASE_URL`, while local development remains served from the origin root. The Pages workflow builds `dist/` and deploys it from pushes to `main`; repository Pages settings must use **GitHub Actions** as the publishing source.

## Related Docs

- [README.md](../README.md) — Quick start commands, scripts, and controls
- [GDD.md](GDD.md) — Design vision and milestones
- [PAPERBOY_PATH_PLAN.md](PAPERBOY_PATH_PLAN.md) — Paperboy delivery stages: design, handoff tasks, and balance notes
- [CONTRIBUTING.md](CONTRIBUTING.md) — Workflow, module boundaries, and content guides
- [ARTIST_HANDOFF.md](ARTIST_HANDOFF.md) — Artist checklist & preview instructions
- [SPRITE_SPEC.md](SPRITE_SPEC.md) — Animation-sheet layout, anchors, and current renderer limits
- [PAPERBOY_CHARACTER_TUTORIAL.md](PAPERBOY_CHARACTER_TUTORIAL.md) — Add a playable Paperboy rider or plan a rival visual
- [CHARACTER_PROMPTS.md](CHARACTER_PROMPTS.md) & [LEVEL_PROMPTS.md](LEVEL_PROMPTS.md) — Image generation prompts
- [public/assets/README.md](../public/assets/README.md) — Asset drop-in folder layout
- [AGENTS.md](../AGENTS.md) — AI contributor rules & verification gates

## Ranged hero attacks

The `first-in-line` targeting option selects the nearest overlapping enemy ahead of the player. Range, lane depth, height and active timing use the existing attack box. The canvas renderer draws Commando’s magic wave independently of the sprite art.

Paperboy delivery audio plays when the combined player and rival delivery count increases. Misses and contested targets do not trigger the sound.

Paperboy delivery highlights are centered on each mailbox, extending `deliveryWindowX` in either direction. Throws target the nearest open mailbox in the matching lane. The paper delivery sound uses a separate gain from combat effects.

Paper Race selects the other available rider as the competitor and displays that rider’s sprite. Its `speedMultiplier` sets rival speed as a fraction of the selected character’s horizontal speed.
