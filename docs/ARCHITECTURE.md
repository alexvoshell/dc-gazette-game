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
Keyboard / (future Touch or Gamepad)
  -> RawInput (src/engine/input.ts)
  -> InputTracker (computes justPressed edges)
  -> stepSimulation(state, inputFrame, FIXED_DT)
```

All adapters emit the same `RawInput` structure so adding mobile controls or multiple local players only requires new adapters.

## Pre-game Menu Flow

The app starts on a menu flow (not directly in combat):

```text
splash -> levelSelect -> heroSelect -> (start)
   ^          ^              |
   +---(back)--+---(back)----+
```

- **`src/engine/menu.ts`** — pure, deterministic reducer: `advanceMenuFlow(flow, inputFrame, content)` returns the next `MenuFlow` plus an optional `start` request `{ characterId, levelId }`. Navigation uses rising edges of `moveY` (wrap-around); confirm = attack/jump edge; back = special edge. `MenuFlow.tick` advances each step and drives deterministic render effects (blink, parallax drift).
- **Per-stage hero rosters:** `LevelDef.availableCharacterIds` whitelists which heroes are playable on a level (omitted = all heroes). `isCharacterAvailableForLevel` / `availableCharactersFor` in `src/engine/registry.ts` are the single source of truth (unknown levels or character IDs always report unavailable); the reducer never emits a hero that is locked out of the selected level, and confirming a level defaults to the game-wide default hero if available, else the first available hero.
- **`src/render/menuRenderer.ts`** — read-only Canvas renderers for the three screens. The splash and select screens reuse `drawStageLayers` (extracted from the game renderer) with a slowly drifting `cameraX` derived from `flow.tick`; hero select renders the roster as vertical rows (matching the up/down navigation), each with the delivered portrait, an idle sheet frame, or a palette silhouette; locked heroes are dimmed + tagged, and the list scrolls to keep the selection visible.
- **`src/main.ts`** — orchestrates: fixed-timestep ticks advance the menu flow while `state === null`, and the first `start` request builds the gameplay `GameState` (via `createGameState(content, { characterId, levelId })`), preloads the selected content, and resets the input tracker so the confirm keypress does not leak into gameplay.

## Data-Driven Content & Asset Fallback

Characters, enemies, and levels are defined as pure TypeScript objects in `src/content/` conforming to interfaces in `src/engine/schemas.ts`:

- **Engine schemas & registry:** `src/engine/schemas.ts` and `src/engine/registry.ts` define `CharacterDef`, `EnemyDef`, `LevelDef`, and `GameContent`.
- **Content modules:** `src/content/characters/`, `src/content/enemies/`, and `src/content/levels/` remain completely headless so `tests/content/content.test.ts` validates stats, attack windows, spawn bounds, unique IDs, and per-level hero whitelists (`availableCharacterIds`) in Node.
- **Asset drop-in (`public/assets/`):** `BrowserAssetLoader` (`src/render/assetLoader.ts`) preloads PNG sprite sheets and stage parallax layers. If a file is missing, it returns `null` and `canvasRenderer.ts` automatically falls back to palette silhouettes and procedural parallax so gameplay never blocks on art.
- **Level music:** A level can provide a `musicUrl` and `musicStartSeconds`. The browser player in `src/audio/gameAudio.ts` loops the music from that position and follows the game pause and tab visibility state.
- **Combat sound:** The simulation increments `combatHitCount` when a hit lands. `GameAudio` plays the punch effect when that count changes and mixes it with the music through a shared output compressor.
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
