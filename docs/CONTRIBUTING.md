# Contributing

## Workflow

1. Create a feature branch from `main`:
   ```bash
   git checkout -b feat/short-description
   ```
2. Keep engine changes (`src/engine/`) headless and accompanied by unit tests in `tests/engine/`.
3. Update `docs/` when changing coordinate rules, controls, architecture, or milestones.
4. Before committing, run:
   ```bash
   npm run typecheck
   npm run lint
   npm run format:check
   npm test
   npm run build
   ```
5. Use clear, concise commit messages (Conventional Commits style preferred: `feat:`, `fix:`, `test:`, `docs:`, `refactor:`, `chore:`).

## Module Boundaries

- `src/engine/` — Pure TypeScript simulation only. No `window`, `document`, `requestAnimationFrame`, or Canvas APIs.
- `src/render/` — Visuals only. Reads `GameState` without mutating simulation state.
- `src/input/` — Browser/device input adapters producing `RawInput`.
- `tests/` — Vitest tests mirroring `src/` structure.

## Adding a Feature

1. Define types/constants in `src/engine/types.ts` and `src/engine/constants.ts`.
2. Implement pure logic in `src/engine/`.
3. Write unit tests in `tests/engine/`.
4. Render visual feedback in `src/render/canvasRenderer.ts`.
5. Keep placeholder art readable — hitbox debug overlay (`H` key) helps verify alignment.
