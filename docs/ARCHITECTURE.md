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

All adapters emit the same `RawInput` structure so adding a new input source (Gamepad, extra player) only requires a new adapter.

**Touch adapter (two-part design):**

- `src/input/touch.ts` — `TouchInputCore`, a **pure, DOM-free state machine** (unit-testable in plain Node, no jsdom). It maps synthetic pointer events to `RawInput`: a fixed digital 8-way joystick (20% dead zone, ±22.5° diagonal sectors, output strictly in `{-1, 0, 1}`) with a clamped knob, Attack and a context-sensitive secondary button (Jump in gameplay, Back/`special` in menus), and a one-cycle pending-tap flag for menu confirmation. The secondary action is latched when pressed so a menu transition cannot change an action already held. `setEnabled(false)` (toggle off) fully resets it; the toggle defaults off and does not persist.
- `src/input/touchAdapter.ts` — thin DOM binding: Pointer Events on the canvas (menu taps), the joystick base (`setPointerCapture`), the two action buttons, the bottom-edge toggle, plus `blur`/`pagehide`/`visibilitychange` → full release so no control can stay stuck. The secondary button label changes between `J`/Jump and `B`/Back with menu mode.
- `src/style.css` compares viewport and playfield proportions (320×224, or 10:7). Taller viewports fit the cabinet to available width and put controls below it; wider viewports fit the cabinet to available height and put the joystick and vertically stacked action buttons at the sides. The split follows viewport rotation without changing the headless input or game systems.
- `src/main.ts` merges `mergeRawInputs(keyboard.read(), touch.read())` before the single shared `InputTracker`, and gates tap-to-confirm with `touch.setMenuMode(!state && !cutscene.active)` so taps only confirm while menus are showing.

## Pre-game Menu Flow

The app starts on a menu flow (not directly in combat):

```text
splash -> pathSelect -> levelSelect -> heroSelect -> play -> stageWon
   ^          ^             ^                               |
   +---(back)---+       (back)                  next stage of the same path
```

- **`src/engine/menu.ts`** — pure, deterministic reducer: `advanceMenuFlow(flow, inputFrame, content)` returns the next `MenuFlow` plus an optional `start` request `{ characterId, levelId, pathId }`. `MenuFlow` carries `pathId`; navigation uses rising edges of `moveY` (wrap-around); confirm = attack/jump edge; back = special edge. Path select wraps through all registered paths; level select wraps **only within the selected path's stages**, and back from level select returns to path select. After a stage win, its timer leads to the next stage of the **same path** (no wrap-around); completing the final stage returns to the splash and resets the selection to the default path (its first stage and default hero).
- **Paths:** `GameContent.paths: Readonly<Record<string, PathDef>>` + `defaultPathId` (`src/engine/schemas.ts`) replace the former global stage order. `src/content/paths.ts` defines `PATH_REGISTRY` (Demo = Downtown Strip only; Night Market campaign = Night Market → Maduro Compound → Maduro Chambers → Maduro Bathroom), `DEFAULT_PATH_ID`, and `DEFAULT_LEVEL_ID`. `listPaths` / `stagesForPath` in `src/engine/registry.ts` are the lookup helpers and throw on unknown path/stage references; `tests/content/content.test.ts` validates path shape (non-empty, known stages, no duplicates within a path, default-path invariants). A stage may appear in multiple paths but only once per path.
- **Per-stage hero rosters:** `LevelDef.availableCharacterIds` whitelists which heroes are playable on a level (omitted = all heroes). Night Market is Lars-only; the Maduro stages are Commando-only. `isCharacterAvailableForLevel` / `availableCharactersFor` in `src/engine/registry.ts` are the single source of truth (unknown levels or character IDs always report unavailable); levels with one available hero start directly without showing hero select.
- **`src/render/menuRenderer.ts`** — read-only Canvas renderers for splash, path select, level select, hero select, and stage-win screens. The screens reuse `drawStageLayers` with a slowly drifting `cameraX` derived from `flow.tick`; path select and level select place the list beside the highlighted row’s live stage preview (path select shows stage counts, level select shows per-stage hero counts), and hero select renders vertical roster rows with portraits, idle frames, or palette silhouettes. The stage-win interstitial announces the next stage of the current path or `PATH COMPLETE`.
- **`src/main.ts`** — orchestrates fixed-timestep menu and gameplay updates. It dispatches each menu screen to its renderer explicitly, starts the seeded wave simulation from the selected hero and level (music and asset wiring stay stage-based; the path identity travels through the menu start request and flow state), and moves to the stage-win flow when the final wave is cleared.

## Data-Driven Content & Asset Fallback

Characters, enemies, and stage definitions live in `src/content/` and conform to interfaces in `src/engine/schemas.ts`. Per-stage combat rosters and wave counts are authored in YAML:

- **Engine schemas & registry:** `src/engine/schemas.ts` and `src/engine/registry.ts` define `CharacterDef`, `EnemyDef`, `LevelDef`, and `GameContent`.
- **Cutscenes:** `src/cutscene/cutscenePlayer.ts` plays optional level completion videos over the cabinet. The menu timer waits for playback, skipping, or a load error before continuing.
- **Content modules:** `src/content/characters/` and `src/content/enemies/` remain data-only TypeScript. Each stage has a TypeScript module and sibling `combat.yaml` under `src/content/levels/stages/<stage-id>/`. The headless content layer parses YAML with `js-yaml` into engine `availableCharacterIds`, `enemyPool`, and `waveSizes` fields; `tests/content/content.test.ts` validates references and values in Node.
- **Enemy waves:** Each stage's `combat.yaml` lists eligible `enemies`, optional `characters`, and per-wave enemy counts in `waves`. Downtown excludes the two Maduro-exclusive guards; Night Market uses its neighborhood pool; all three Maduro stages use `maduro-guard` and `guard-commander`. The headless simulation draws from a seeded, shuffled pool without repeating a type until the pool is exhausted, and selects lanes from the same random stream. Defeated enemies remain on the stage, and the next wave waits until the player moves right. The completion cutscene runs after Night Market's final wave; progression always follows the selected path, and completing a path's final stage returns to the title screen with the default path selected.
- **Asset drop-in (`public/assets/`):** `BrowserAssetLoader` (`src/render/assetLoader.ts`) preloads PNG sprite sheets and stage parallax layers. If a file is missing, it returns `null` and `canvasRenderer.ts` automatically falls back to palette silhouettes and procedural parallax so gameplay never blocks on art. A `null` mid-layer explicitly leaves the skyline open without the procedural storefront fallback, as on Maduro Chambers and Maduro Bathroom.
- **Health crates:** Downtown, Night Market, and all three Maduro stages each schedule two health crates after waves two and three. The simulation tracks two hits per crate and heals the breaking actor by up to 35 HP; the renderer shows the crate and its persistent debris.
- **Level music:** Every shipped level points `musicUrl` at its own `stages/<stage-id>/music.mp3`; `musicStartSeconds` is stage data too. The browser player in `src/audio/gameAudio.ts` loops that track from the configured start point and follows game pause and tab visibility state.
- **Background walkers:** Levels may define `backgroundWalkers` with a sidewalk range, speed, scale and phase. The renderer samples their looping motion from elapsed game time and draws them behind combat actors. They have no collision or combat state.
- **Combat sound:** The simulation increments `combatHitCount` when a hit lands. `GameAudio` plays the punch effect when that count changes and mixes it with the music through a shared output compressor. Commando’s attack sound starts when the attack animation begins, lasts for its duration, and replaces the generic impact sound for that hit. The simulation increments `healthPickupCount` when a crate restores HP, triggering the health sound in the browser.
- **Adding content:** See the step-by-step guides in [CONTRIBUTING.md](CONTRIBUTING.md) ([Add a Character](CONTRIBUTING.md#add-a-character), [Add an Enemy](CONTRIBUTING.md#add-an-enemy), [Add a Level](CONTRIBUTING.md#add-a-level)).

## Static Hosting

Production builds use the `/dc-gazette-game/` base path for the GitHub Pages project site. Browser asset URLs are resolved with Vite's `BASE_URL`, while local development remains served from the origin root. The Pages workflow builds `dist/` and deploys it from pushes to `main`; repository Pages settings must use **GitHub Actions** as the publishing source.

## Related Docs

- [README.md](../README.md) — Quick start commands, scripts, and controls
- [GDD.md](GDD.md) — Design vision and milestones
- [CONTRIBUTING.md](CONTRIBUTING.md) — Workflow, module boundaries, and content guides
- [ARTIST_HANDOFF.md](ARTIST_HANDOFF.md) — Artist checklist & preview instructions
- [SPRITE_SPEC.md](SPRITE_SPEC.md) — `64×64` sheet rows, anchors, and style spec
- [CHARACTER_PROMPTS.md](CHARACTER_PROMPTS.md) & [LEVEL_PROMPTS.md](LEVEL_PROMPTS.md) — Image generation prompts
- [public/assets/README.md](../public/assets/README.md) — Asset drop-in folder layout
- [AGENTS.md](../AGENTS.md) — AI contributor rules & verification gates

## Ranged hero attacks

The `first-in-line` targeting option selects the nearest overlapping enemy ahead of the player. Range, lane depth, height and active timing use the existing attack box. The canvas renderer draws Commando’s magic wave independently of the sprite art.
