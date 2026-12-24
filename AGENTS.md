# AGENTS.md

Instructions for AI contributors working in `dc-gazette-game`.

## Project Overview

Early-90s arcade side-scrolling beat-'em-up web game (_The Simpsons_ / _TMNT_ style) written in TypeScript with Vite, Vitest, ESLint, Prettier, and a custom HTML5 Canvas 2D renderer.

## Hard Architectural Rules

1. **Keep `src/engine/` and `src/content/` completely headless.** Never reference `window`, `document`, `Canvas`, `requestAnimationFrame`, `Audio`, or `localStorage` inside `src/engine/` or `src/content/` (enforced by ESLint).
2. **Coordinate convention:** `x` = horizontal stage axis, `y` = ground depth lane (Y-sorted), `z` = jump height above ground (`z >= 0`).
3. **Read-only renderer:** `src/render/` must never mutate `GameState`.
4. **Input abstraction:** Adapters in `src/input/` must emit `RawInput` rather than mutating game state directly.
5. **Determinism & tests:** Any new gameplay mechanic in `src/engine/` should have Vitest unit tests under `tests/engine/`. Any new character, enemy, or level in `src/content/` must pass validation in `tests/content/content.test.ts`.
6. **All checks green before every commit:** Always run **every** verification command below (typecheck, ESLint, Prettier check, Vitest unit tests, and production build) and confirm zero errors or skipped tests before creating any Git commit.
7. **Keep all documentation & cross-links up to date:** Whenever controls, mechanics, asset paths, sprite specs, characters, enemies, levels, or architecture change, update every affected doc and keep cross-links accurate.

## Verification Commands

Run before every commit (and after meaningful code changes):

```bash
make test
# or equivalently:
npm run check
# (runs: typecheck, lint, format:check, test, build)
```

## Documentation Checklist

Keep these files consistent and cross-linked whenever relevant changes happen:

- [README.md](README.md) — Quick start commands, scripts table, controls, doc index
- [AGENTS.md](AGENTS.md) — AI contributor rules & verification gates
- [docs/GDD.md](docs/GDD.md) — Design vision, core loop, milestone status
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Headless engine, coordinates, content/asset pipeline
- [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) — Workflow plus step-by-step guides to add characters, enemies, levels, and art
- [docs/ARTIST_HANDOFF.md](docs/ARTIST_HANDOFF.md) — Artist start-here guide and delivery checklist
- [docs/SPRITE_SPEC.md](docs/SPRITE_SPEC.md) — Pixel dimensions, `64×64` sheet rows, anchors, style rules
- [docs/CHARACTER_PROMPTS.md](docs/CHARACTER_PROMPTS.md) — Pose prompts and cast briefs
- [docs/LEVEL_PROMPTS.md](docs/LEVEL_PROMPTS.md) — Parallax stage specs, props, pickups, and stage briefs
- [public/assets/README.md](public/assets/README.md) — Asset drop-in folder layout
