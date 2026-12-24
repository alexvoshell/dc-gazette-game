# AGENTS.md

Instructions for AI contributors working in `dc-gazette-game`.

## Project Overview

Early-90s arcade side-scrolling beat-'em-up web game (_The Simpsons_ / _TMNT_ style) written in TypeScript with Vite, Vitest, ESLint, Prettier, and a custom HTML5 Canvas 2D renderer.

## Hard Architectural Rules

1. **Keep `src/engine/` completely headless.** Never reference `window`, `document`, `Canvas`, `requestAnimationFrame`, `Audio`, or `localStorage` inside `src/engine/`.
2. **Coordinate convention:** `x` = horizontal stage axis, `y` = ground depth lane (Y-sorted), `z` = jump height above ground (`z >= 0`).
3. **Read-only renderer:** `src/render/` must never mutate `GameState`.
4. **Input abstraction:** Adapters in `src/input/` must emit `RawInput` rather than mutating game state directly.
5. **Determinism & tests:** Any new gameplay mechanic in `src/engine/` should have Vitest unit tests under `tests/engine/`.
6. **Passing tests before every commit:** Always run `npm test` (and verify the checks below pass) before creating any Git commit. Never commit with failing or skipped unit tests.

## Verification Commands

Run before every commit (and after meaningful code changes):

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```

## Documentation

Keep `README.md`, `docs/GDD.md`, and `docs/ARCHITECTURE.md` up to date when controls, mechanics, or architecture change.
