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

- `x`: Horizontal position along the stage (`0 .. STAGE_WIDTH`).
- `y`: Depth lane on the walkable ground belt (`PLAYFIELD.minY .. PLAYFIELD.maxY`).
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
