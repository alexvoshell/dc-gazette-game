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

## Data-Driven Content & Asset Fallback

Characters, enemies, and levels are defined as pure TypeScript objects in `src/content/` conforming to interfaces in `src/engine/schemas.ts`:

- **Engine schemas & registry:** `src/engine/schemas.ts` and `src/engine/registry.ts` define `CharacterDef`, `EnemyDef`, `LevelDef`, and `GameContent`.
- **Content modules:** `src/content/characters/`, `src/content/enemies/`, and `src/content/levels/` remain completely headless so `tests/content/content.test.ts` validates stats, attack windows, spawn bounds, and unique IDs in Node.
- **Asset drop-in (`public/assets/`):** `BrowserAssetLoader` (`src/render/assetLoader.ts`) preloads PNG sprite sheets and stage parallax layers. If a file is missing, it returns `null` and `canvasRenderer.ts` automatically falls back to palette silhouettes and procedural parallax so gameplay never blocks on art.
- **Adding content:** See the step-by-step guides in [CONTRIBUTING.md](CONTRIBUTING.md) ([Add a Character](CONTRIBUTING.md#add-a-character), [Add an Enemy](CONTRIBUTING.md#add-an-enemy), [Add a Level](CONTRIBUTING.md#add-a-level)).

## Related Docs

- [README.md](../README.md) — Quick start commands, scripts, and controls
- [GDD.md](GDD.md) — Design vision and milestones
- [CONTRIBUTING.md](CONTRIBUTING.md) — Workflow, module boundaries, and content guides
- [ARTIST_HANDOFF.md](ARTIST_HANDOFF.md) — Artist checklist & preview instructions
- [SPRITE_SPEC.md](SPRITE_SPEC.md) — `64×64` sheet rows, anchors, and style spec
- [CHARACTER_PROMPTS.md](CHARACTER_PROMPTS.md) & [LEVEL_PROMPTS.md](LEVEL_PROMPTS.md) — Image generation prompts
- [public/assets/README.md](../public/assets/README.md) — Asset drop-in folder layout
- [AGENTS.md](../AGENTS.md) — AI contributor rules & verification gates
