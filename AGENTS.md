# AGENTS.md

Instructions for AI contributors working in `dc-gazette-game`.

## Project Overview

Arcade side-scrolling beat-'em-up web game centered on 80s brawler pace and play: lane positioning, readable attacks, punchy hit reactions, and colorful street stages. Expressive anime-inspired and AI-assisted art are welcome; the current low-resolution Canvas presentation still pixelates imported art. Written in TypeScript with Vite, Vitest, ESLint, and Prettier.

## Hard Architectural Rules

1. **Keep `src/engine/` and `src/content/` completely headless.** Never reference `window`, `document`, `Canvas`, `requestAnimationFrame`, `Audio`, or `localStorage` inside `src/engine/` or `src/content/` (enforced by ESLint).
2. **Coordinate convention:** `x` = horizontal stage axis, `y` = ground depth lane (Y-sorted), `z` = jump height above ground (`z >= 0`).
3. **Read-only renderer:** `src/render/` must never mutate `GameState`.
4. **Input abstraction:** Adapters in `src/input/` must emit `RawInput` rather than mutating game state directly.
5. **Determinism & tests:** Any new gameplay mechanic in `src/engine/` should have Vitest unit tests under `tests/engine/`. Any new character, enemy, or level in `src/content/` must pass validation in `tests/content/content.test.ts`.
6. **Complete the full check suite before every commit:** Always try to run `npm run check` (or `make check` / `make test`) and wait for it to finish before committing. This must include typecheck, ESLint, Prettier check, all Vitest unit tests, and the production build. Commit only after the full suite completes with zero errors and no skipped tests; if it cannot be completed, resolve the blocker or report it instead of treating a partial run as passing.
7. **Keep all documentation & cross-links up to date:** Whenever controls, mechanics, asset paths, sprite specs, characters, enemies, levels, or architecture change, update every affected doc and keep cross-links accurate.

## Integrating Shared Updates

When asked to pull another developer's changes and put ours on top, preserve the intent of both sets of changes.

1. Inspect the working tree, branch history, and incoming diff before updating. Fetch first so the comparison uses the latest remote state.
2. Preserve uncommitted and untracked work before rebasing or fast-forwarding. Replay local commits on top of the updated branch when appropriate.
3. Review conflicts in the context of both features. Read the relevant code, tests, and docs to understand each change's purpose, then combine compatible behavior. Avoid blanket “ours” or “theirs” resolutions.
4. If the intended behaviors genuinely conflict and cannot both work, explain the tradeoff and ask for a decision. Otherwise resolve routine conflicts and continue.
5. Verify both features with the full check suite and focused tests for their interaction. Review the final diff and report any intentional compromises. Do not force-push or discard work without explicit authorization.

## Keeping the Repository Ready

Keep changes focused and the working tree clean as work progresses. Review `git status` and the diff at natural stopping points, update affected documentation, and run the full checks after meaningful changes. Aim to leave a coherent, verified set of changes ready to commit whenever possible. Commit when requested or authorized.

When actively debugging with other developers, humans, or agents, preserve the shared working state and coordinate before committing. Leave necessary work in progress intact, explain what remains, and return to a clean, verified state when the investigation permits.

## Verification Commands

Run after meaningful code changes and complete it before every commit:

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
- [docs/SPRITE_SPEC.md](docs/SPRITE_SPEC.md) — Animation-sheet dimensions, anchors, and current renderer limits
- [docs/CHARACTER_PROMPTS.md](docs/CHARACTER_PROMPTS.md) — Pose prompts and cast briefs
- [docs/LEVEL_PROMPTS.md](docs/LEVEL_PROMPTS.md) — Parallax stage specs, props, pickups, and stage briefs
- [docs/PAPERBOY_CHARACTER_TUTORIAL.md](docs/PAPERBOY_CHARACTER_TUTORIAL.md) — Add a playable Paperboy rider or plan a rival visual
- [docs/NEXT_ROUND_PLAN.md](docs/NEXT_ROUND_PLAN.md) — Beginner handoff for access profiles and upcoming Demo stages
- [docs/NEW_FEATURES_PLAN.md](docs/NEW_FEATURES_PLAN.md) — Design for four new features (combat feel, wave director, local co-op, gamepad)
- [docs/ROUND_DEV_PLAN.md](docs/ROUND_DEV_PLAN.md) — Round build order and per-feature task breakdowns (`docs/feature-breakdowns/`)
- [public/assets/README.md](public/assets/README.md) — Asset drop-in folder layout
