# 02 — Challenge Mode + Claw Machine: Development Breakdown

**Feature:** Phase 2 of [docs/NEXT_ROUND_PLAN.md](../NEXT_ROUND_PLAN.md) — "Demo Challenge Stage Foundation and Claw Machine".
**Authoritative design:** the Phase 2 section of `docs/NEXT_ROUND_PLAN.md` (claw machine design, beginner task breakdown, acceptance criteria, shared review checklist).
**Branch:** `feature/challenge-claw` (matches the phase table in [docs/NEW_FEATURES_PLAN.md](../NEW_FEATURES_PLAN.md)).

Every file path, function, and test suite cited below was verified against the repository at the time of writing.

## 1. Scope & Design Summary

Establish the **third stage mode `challenge`** (discriminated by `challenge.kind`) and ship the first challenge, **`stage-09-claw-machine`**, placed **after `stage-01-downtown`** in the Demo path. Per the plan, the challenge must not be faked as brawler waves or paper delivery; Phase 2 lays the reusable foundation (mode discriminant through game creation, simulation dispatch, renderer dispatch, menu result handling) **without** adding donut-king or key-puzzle rules yet (those are Phases 3–4) and before/after the Phase 1 access-profile work as coordinated by the shared review checklist.

Claw Machine rules (from the plan):

- The player moves the claw carriage across the cabinet with the existing directional input (`moveX` / `moveY`); `Attack` starts one drop attempt; it does not damage anyone.
- Readable phases: `ready → lowering → gripping → rising → result`. The object is caught only when the claw's ground position overlaps it at the grip moment.
- A small authored set of prize positions and **three attempts**. Catch any one prize to win; use all attempts without a catch to fail. No random win check, no HP, no enemies, no combat waves.
- Draw a simple cabinet interior, claw, and a few distinct placeholder objects (procedural Canvas art, like the delivery stages). Keep x/y motion visibly related to the existing belt-scroller controls.
- A challenge-failed outcome routes to the **existing** retry/back screen (`stageFailed` in `src/engine/menu.ts`).

**Current-state grounding (verified):**

- `src/engine/types.ts` — `StageState` (shared base: `tick`, `playfield`, `player`, `cameraX`, …), `BrawlerGameState` / `DeliveryGameState` with literal `mode` discriminants, `DeliveryModeState` (the nested per-mode sub-state pattern with `outcome: StageOutcome | undefined`), `StageOutcome` union (`completed`, `defeated`, `timed-out`, `race`), `asBrawlerState` guard, `InputFrame.attackPressed` (just-pressed edge from `InputTracker`).
- `src/engine/simulation.ts` — `createGameState(content?, { characterId, levelId, randomSeed })` branches `if (level.mode === 'brawler') { … }` then falls through to a `const state: DeliveryGameState = { … }` (the else **assumes** delivery); `stepSimulation(state, input, dt, content?)` runs shared pause/tick/hitstop/shake/camera handling, then `if (state.mode === 'brawler') { … } else { updateDelivery(state, input, dt, content); }`.
- `src/engine/schemas.ts` — `StageDef` (shared level fields incl. `playerStart`, `availableCharacterIds`, `layers`), `BrawlerLevelDef`, `DeliveryLevelDef` with `delivery: DeliveryStageConfig`, `LevelDef = BrawlerLevelDef | DeliveryLevelDef`, `asBrawlerLevel` guard.
- `src/content/levels/stageConfig.ts` — `parseStageDeliveryConfig(source, stageId, playfield?)` and `parseStageCombatConfig(source, stageId)` (js-yaml `load`, `isRecord`, `readFiniteNumber`, `readRequiredPositiveNumber`, `readNonNegativeNumber`, playfield bounds checks, duplicate-id checks) — the content-config pattern to copy.
- `src/content/levels/index.ts` — `LEVEL_REGISTRY` (stage-01 … stage-08); `src/content/paths.ts` — `demoPath.levelIds = [stage01Downtown.id]` only, `PATH_REGISTRY`, `DEFAULT_PATH_ID`, `DEFAULT_LEVEL_ID`.
- `src/content/levels/stages/stage-01-downtown/` — `index.ts` (loads `./combat.yaml?raw`, calls `parseStageCombatConfig`, builds `BrawlerLevelDef`) + `combat.yaml` (`characters`, `enemies`, `waves`).
- `src/engine/menu.ts` — `MenuScreen` includes `stageWon` / `stageFailed`; `enterStageWon(flow, outcome)` / `enterStageFailed(flow, outcome)` carry the `StageOutcome`; `advanceMenuFlow` already offers Retry (same-stage restart) and Back (level select) on `stageFailed`; `STAGE_WON_TICKS = 180`. The `stageWon` branch has a delivery-only rider-retention special case (`nextStage.mode === 'delivery' && …`).
- `src/main.ts` (browser boundary) — terminal outcome handling per mode: brawler `state.stageCleared` → `enterStageWon`; delivery `state.delivery.outcome` → `timed-out` → `enterStageFailed`, else `enterStageWon`.
- `src/render/canvasRenderer.ts` — `renderGame(ctx, state, options)` branches `if (state.mode === 'brawler') { … } else { …delivery… }` for both the stage draw and the HUD (`drawHud` vs `drawDeliveryHud`); read-only.
- `src/render/menuRenderer.ts` — `renderStageWon` (title `YOU WON!` for non-race outcomes), `renderStageFailed` (`stageFailedTitle`: `TIME UP!` for `timed-out`, else `STAGE FAILED`; `stageFailedDetail` only for `timed-out`).
- `src/engine/delivery.ts` — `updateDelivery`, idempotent `setTerminalOutcome(state, outcome)`, `updateRider` (movement pattern to mirror). `src/engine/combat.ts` — `boxesOverlap2D5` / `Box2D5` (overlap helper to reuse).
- Tests: `tests/engine/simulation.test.ts` (`makeFrame`, `InputTracker` patterns), `tests/content/stage-config.test.ts` (`expectError` pattern), `tests/content/content.test.ts` (path assertions incl. `configures the initial paths per the design` which currently asserts Demo = `[stage-01-downtown]`, and per-stage "design values" cases), `tests/engine/menu.test.ts` (`stageFailed` describe, paperboy progression tests), `tests/render/stage-clear.test.ts` / `stage-won.test.ts` (proxy `ctx` + `fillText` capture pattern).
- `src/engine/index.ts` — barrel re-exports (a new module must be added).

**Out of scope:** Phase 1 access profiles (separate branch), donut-king and key-puzzle rules, final anime art, new audio, new asset folders (delivery stages shipped with procedural art and no `public/assets/stages/` folders — same approach here), changes to brawler/delivery behavior.

## 2. Affected Areas

| File / Path                                                                                                                   | Change                         | What changes                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/engine/types.ts`                                                                                                         | extend                         | New `ClawPhase` union, `ClawMachineState` (nested challenge sub-state: kind, phase, phaseTimer, attempts, prizes, outcome), `ChallengeGameState`, `GameState` union gains the third member; `StageOutcome` gains `challenge-failed`; `asChallengeState` guard (mirrors `asBrawlerState`).                                                                                                             |
| `src/engine/schemas.ts`                                                                                                       | extend                         | New `ClawMachineConfig` (bounds, prize id/positions, attempt count), `ChallengeStageConfig` (discriminated by `kind: 'claw-machine'`, extensible to `'donut-king'` / `'key-puzzle'` later), `ChallengeLevelDef` (`mode: 'challenge'`, `challenge: ChallengeStageConfig`); `LevelDef` union gains the third member; optional `asChallengeLevel` guard.                                                 |
| `src/engine/clawMachine.ts`                                                                                                   | **new**                        | Headless claw module: exported phase-duration constants, `updateClawMachine(state, input, dt)` (carriage movement clamped to machine bounds, attack-edge attempt consumption, phase machine, grip-moment overlap via `boxesOverlap2D5`, terminal win/fail), idempotent `setChallengeOutcome` (mirrors `setTerminalOutcome` in `delivery.ts`). No DOM/browser globals (ESLint-enforced headless rule). |
| `src/engine/simulation.ts`                                                                                                    | extend                         | Third branch in `createGameState` for `level.mode === 'challenge'` (build `ChallengeGameState`, snapshot bounds/attempts/prizes into the sub-state, carriage starts at `playerStart`); `stepSimulation` dispatch becomes three explicit branches, challenge branch calls `updateClawMachine`. The current else-branch that assumes delivery must become explicit.                                     |
| `src/engine/index.ts`                                                                                                         | extend                         | `export * from './clawMachine'`.                                                                                                                                                                                                                                                                                                                                                                      |
| `src/engine/menu.ts`                                                                                                          | verify only (expect no change) | `enterStageFailed`/`enterStageWon` are outcome-agnostic; `stageFailed` already offers Retry/Back. Confirm the `stageWon` rider-retention special case (`mode === 'delivery'`) does not need a challenge counterpart (recommended: no — challenge stages use `defaultHeroForLevel`).                                                                                                                   |
| `src/main.ts`                                                                                                                 | extend                         | Terminal-result chain in the fixed-timestep loop: after the brawler and delivery branches, handle `state.mode === 'challenge' && state.challenge.outcome` → `completed` → `enterStageWon`, `challenge-failed` → `enterStageFailed`; reset `state`/`inputTracker` on transition (no cutscene, no new audio hooks).                                                                                     |
| `src/content/levels/stageConfig.ts`                                                                                           | extend                         | `parseStageClawMachineConfig(source, stageId, playfield?)` following the `parseStageDeliveryConfig` pattern: mapping check, bounds (`minX < maxX`, `minY < maxY`, inside playfield when provided), non-empty prize list with non-empty unique string ids and in-bounds positions, positive integer `attempts`.                                                                                        |
| `src/content/levels/stages/stage-09-claw-machine/index.ts`                                                                    | **new**                        | `stage09ClawMachine: ChallengeLevelDef` — `mode: 'challenge'`, loads sibling `challenge.yaml?raw`, validated by `parseStageClawMachineConfig(…, { ...PLAYFIELD })`; `playerStart` inside the machine bounds; placeholder `layers: {}` and palette (no parallax files, like the delivery stages).                                                                                                      |
| `src/content/levels/stages/stage-09-claw-machine/challenge.yaml`                                                              | **new**                        | Authored data: `attempts: 3`, `bounds` (sub-region of `PLAYFIELD`), 3–4 `prizes` with distinct ids/positions.                                                                                                                                                                                                                                                                                         |
| `src/content/levels/index.ts`                                                                                                 | extend                         | Import `stage09ClawMachine` and add it to `LEVEL_REGISTRY`.                                                                                                                                                                                                                                                                                                                                           |
| `src/content/paths.ts`                                                                                                        | extend                         | `demoPath.levelIds` becomes `[stage01Downtown.id, stage09ClawMachine.id]` (challenge follows Downtown; description updated). `DEFAULT_PATH_ID` / `DEFAULT_LEVEL_ID` unchanged.                                                                                                                                                                                                                        |
| `src/render/canvasRenderer.ts`                                                                                                | extend                         | `renderGame` gains a third branch: `drawChallengeStage` (placeholder cabinet interior, prizes, claw drawn at the carriage position with phase-driven z, caught-prize cue in `result`) + `drawChallengeHud` (attempts, current phase, terminal `PRIZE CAUGHT!` / `OUT OF ATTEMPTS!`). Stays read-only.                                                                                                 |
| `src/render/menuRenderer.ts`                                                                                                  | extend (small)                 | `stageFailedDetail` gains a `challenge-failed` line (e.g. `OUT OF ATTEMPTS — 3/3 MISSED`); titles can stay `YOU WON!` / `STAGE FAILED`.                                                                                                                                                                                                                                                               |
| `tests/engine/claw-machine.test.ts`                                                                                           | **new**                        | Claw simulation suite (see §5).                                                                                                                                                                                                                                                                                                                                                                       |
| `tests/engine/simulation.test.ts`                                                                                             | extend                         | Challenge creation/dispatch cases; existing brawler cases untouched.                                                                                                                                                                                                                                                                                                                                  |
| `tests/engine/menu.test.ts`                                                                                                   | extend                         | Demo path level-select order; `challenge-failed` retry/back; Downtown → stage-09 progression; stage-09 win → path complete → splash.                                                                                                                                                                                                                                                                  |
| `tests/content/stage-config.test.ts`                                                                                          | extend                         | `parseStageClawMachineConfig` describe block (see §5).                                                                                                                                                                                                                                                                                                                                                |
| `tests/content/content.test.ts`                                                                                               | extend                         | Update `configures the initial paths per the design` (Demo now has two stages); add stage-09 design-values case; ensure generic level loops handle the third mode.                                                                                                                                                                                                                                    |
| `tests/render/claw-machine.test.ts`                                                                                           | **new**                        | Challenge HUD/terminal text + renderer read-only check (proxy-`ctx` pattern from `stage-clear.test.ts`).                                                                                                                                                                                                                                                                                              |
| `README.md`, `docs/GDD.md`, `docs/ARCHITECTURE.md`, `docs/CONTRIBUTING.md`, `docs/LEVEL_PROMPTS.md`, `docs/ARTIST_HANDOFF.md` | extend                         | See §6.                                                                                                                                                                                                                                                                                                                                                                                               |

## 3. Sub-features

### S1 — Challenge mode foundation (types, schemas, dispatch, result routing)

Add the third mode end-to-end as a discriminated union so Phases 3–4 only add sub-kinds.

- `ChallengeLevelDef { mode: 'challenge'; challenge: ChallengeStageConfig }` where `ChallengeStageConfig` is discriminated by `kind: 'claw-machine'` (a `ChallengeKind` string union); `LevelDef` gains the member; `asChallengeLevel` guard mirrors `asBrawlerLevel`.
- `ChallengeGameState { mode: 'challenge'; challenge: ClawMachineState }` with `GameState` union extended; `asChallengeState` guard mirrors `asBrawlerState`.
- `createGameState` (simulation.ts) builds the challenge state from the level def; `stepSimulation` dispatches to `updateClawMachine`; the else-branch that currently assumes delivery becomes explicit.
- `StageOutcome` gains `{ kind: 'challenge-failed'; attemptsUsed: number }`; wins reuse `{ kind: 'completed' }`.
- `main.ts` routes `challenge` terminal outcomes to the existing `stageWon` / `stageFailed` screens (no new menu screens).
- Acceptance criteria:
  - `createGameState(GAME_CONTENT, { levelId: 'stage-09-claw-machine' })` returns `mode === 'challenge'`; brawler/delivery creation is byte-for-byte unchanged behavior.
  - `stepSimulation` on a challenge state advances tick/elapsed and pauses correctly; no mode leaks (typecheck enforces the union).
  - A challenge failure reaches `stageFailed` with working Retry (same-stage restart) and Back (level select); a challenge win reaches `stageWon` and progresses to the next Demo stage or path completion.
  - `src/engine/` and `src/content/` remain headless (ESLint); renderer never mutates state.

### S2 — `ClawMachineConfig` parsing & validation (challenge.yaml)

- `ClawMachineConfig` in `src/engine/schemas.ts`: `bounds: { minX, maxX, minY, maxY }`, `prizes: readonly { id, x, y }[]`, `attempts: number`.
- `parseStageClawMachineConfig(source, stageId, playfield?)` in `src/content/levels/stageConfig.ts` using the existing helpers (`isRecord`, `readFiniteNumber`, `readRequiredPositiveNumber`): non-mapping/unparseable YAML → error; bounds require `minX < maxX`, `minY < maxY`, and (when `playfield` is provided) all bounds inside the playfield; prizes must be a non-empty list of mappings with non-empty, **unique** string ids and positions inside the bounds; `attempts` must be a positive integer.
- Stage-09 authors `challenge.yaml` and its `index.ts` validates at module load (same `?raw` + parse pattern as `combat.yaml` / `delivery.yaml`).
- Acceptance criteria:
  - Valid YAML parses to the exact config shape; invalid inputs throw stage-specific errors consistent in style with `parseStageDeliveryConfig` messages.
  - Importing `stage-09-claw-machine/index.ts` fails loudly (build/test) on a broken config.
  - No gameplay logic lives in the parser; data stays in YAML.

### S3 — Deterministic claw simulation (headless engine module)

- New `src/engine/clawMachine.ts` exporting: phase constants (defaults: lowering `0.5s`, gripping `0.25s`, rising `0.5s` — tick-exact at `FIXED_DT = 1/60`), claw ground footprint, and `updateClawMachine(state, input, dt)` + idempotent `setChallengeOutcome`.
- Phase machine: `ready` (carriage moves with `moveX`/`moveY`, diagonal-normalized like `updateRider`, clamped to the machine bounds from config — stricter than the playfield) → `lowering` (on `input.attackPressed` edge, consumes exactly one attempt) → `gripping` (overlap evaluated once at the grip moment: claw ground footprint vs each uncaptured prize via `boxesOverlap2D5`) → `rising` → `result` (caught → terminal win; missed → back to `ready`, or terminal fail when attempts are exhausted). Attack is ignored outside `ready`; `jump` is a no-op; `player.hp` is never touched; no enemies, no waves, no random numbers consumed.
- State lives in the nested `challenge` sub-state (mirrors `DeliveryModeState`), with bounds/attempts/prizes snapshot at creation so updates are a pure function of state + input.
- Acceptance criteria:
  - Same input script + same seed ⇒ identical sub-state on every tick (deterministic replay).
  - Exactly one attempt per attack edge; held attack or attack during other phases never consumes an extra attempt.
  - Carriage can never leave the machine bounds; catch happens iff the claw's ground position overlaps a prize at the grip moment.
  - Win ends the stage on any attempt; three misses end the stage with `challenge-failed`; both outcomes set exactly once and freeze further simulation.

### S4 — HUD, placeholder rendering, and result flow

- `renderGame` (canvasRenderer.ts) third branch: `drawChallengeStage` — simple cabinet interior, distinct placeholder prize objects (a few Canvas primitives, e.g. donut/key/duck/cassette shapes), claw drawn at the carriage position with phase-driven z (dangling in `ready`, descending in `lowering`, closed in `gripping`, ascending in `rising`, prize cue in `result`); motion visually matches the existing moveX/moveY belt-scroller controls.
- `drawChallengeHud`: attempts (`ATTEMPTS 2/3`), current phase label, terminal one-line result (`PRIZE CAUGHT!` / `OUT OF ATTEMPTS!`).
- `renderStageFailed` detail line for `challenge-failed` in menuRenderer.ts.
- `main.ts` result routing (see S1) so win → `stageWon` (existing `YOU WON!` title, next-stage/`PATH COMPLETE` hint) and fail → `stageFailed` (existing Retry/Back rows).
- Acceptance criteria:
  - All feedback is derived from state only (read-only renderer); a `showHitboxes`-style debug overlay is optional, not required.
  - The miss-limit result offers retry/back; no new screen states are introduced.
  - Keyboard and touch both work unchanged (Attack = drop attempt via the shared `RawInput` pipeline).

### S5 — Stage + path registration

- `stage-09-claw-machine` added to `LEVEL_REGISTRY` and to `demoPath.levelIds` immediately after `stage-01-downtown`.
- Content tests updated: Demo path order assertion, stage-09 design-values case (mode, kind, attempts, bounds vs playfield, prize uniqueness/positions, `playerStart` inside bounds).
- Acceptance criteria:
  - Demo path is `[stage-01-downtown, stage-09-claw-machine]`; completing Downtown leads to the Claw Machine; completing the Claw Machine completes the Demo path (splash + default-path reset).
  - `tests/content/content.test.ts` validation (bounds, rosters, registration, path shape) passes with the third mode present.

## 4. Ordered Task List

Each task is individually committable in order and leaves `npm run check` green (typecheck, lint, format:check, all Vitest suites, build).

**T1 — Challenge mode types and level schema** _(size M, depends on: nothing)_

- Add to `src/engine/types.ts`: `ClawPhase` (`'ready' | 'lowering' | 'gripping' | 'rising' | 'result'`), `ClawMachineState` (nested challenge sub-state incl. `outcome: StageOutcome | undefined`, snapshot fields `bounds`, `attemptsTotal`, `prizes`, `caughtPrizeId`), `ChallengeGameState`, extended `GameState`, `asChallengeState` guard; `StageOutcome` gains `challenge-failed`.
- Add to `src/engine/schemas.ts`: `ChallengeKind`, `ClawMachineConfig`, `ChallengeStageConfig` (discriminated by `kind`), `ChallengeLevelDef`, extended `LevelDef`, `asChallengeLevel` guard.
- Files: `src/engine/types.ts`, `src/engine/schemas.ts`. Tests: none new (type-level; existing suites must still pass). Docs: none yet (T7).

**T2 — `parseStageClawMachineConfig` and config tests** _(size M, depends on: T1)_

- Implement `parseStageClawMachineConfig(source, stageId, playfield?)` in `src/content/levels/stageConfig.ts` copying the `parseStageDeliveryConfig` structure (js-yaml `load` with error wrapping, `isRecord`, bounds/ids/attempts validation, playfield checks, duplicate prize ids).
- Files: `src/content/levels/stageConfig.ts`, `tests/content/stage-config.test.ts` (new `describe('parseStageClawMachineConfig')` block, reusing the `expectError` helper). Docs: none.

**T3 — Deterministic claw simulation and dispatch wiring** _(size L, depends on: T1)_

- New `src/engine/clawMachine.ts`: phase constants (exported so tests can compute tick counts), `updateClawMachine(state, input, dt)` implementing the phase machine, bounds clamping, attack-edge attempt consumption, grip-moment overlap (reuse `boxesOverlap2D5` / `Box2D5` from `src/engine/combat.ts`), terminal win/fail via idempotent `setChallengeOutcome` (mirroring `setTerminalOutcome` in `delivery.ts`).
- Wire dispatch: `createGameState` third branch and `stepSimulation` explicit three-way branch in `src/engine/simulation.ts`; `export * from './clawMachine'` in `src/engine/index.ts`.
- Tests: new `tests/engine/claw-machine.test.ts` (full §5 claw suite, runnable on a synthetic challenge `GameContent` before stage-09 exists) + additions to `tests/engine/simulation.test.ts` (challenge creation/dispatch, pause, `asChallengeState` guard). Docs: none.

**T4 — Result routing and menu-flow tests** _(size M, depends on: T3)_

- `src/main.ts`: add the challenge terminal-outcome branch (win → `enterStageWon`, `challenge-failed` → `enterStageFailed`) in the fixed-timestep loop, resetting state/input tracker.
- `src/render/menuRenderer.ts`: `stageFailedDetail` line for `challenge-failed`.
- Verify `src/engine/menu.ts` needs no change (rider-retention special case stays delivery-only); prove it with tests: `tests/engine/menu.test.ts` additions — `challenge-failed` → `stageFailed` → Retry starts same stage / Back returns to level select; Downtown `completed` → advances to `stage-09-claw-machine`; stage-09 `completed` → `PATH COMPLETE` → splash with default path. Docs: none.

**T5 — stage-09 content, registry, and Demo path** _(size M, depends on: T2, T3)_

- New `src/content/levels/stages/stage-09-claw-machine/challenge.yaml` (authored bounds, 3–4 prizes, `attempts: 3`) and `index.ts` (`stage09ClawMachine: ChallengeLevelDef`, validated at load with `{ ...PLAYFIELD }`; `playerStart` inside bounds; placeholder `layers` + palette, no parallax files).
- Register in `LEVEL_REGISTRY` (`src/content/levels/index.ts`); append after `stage01Downtown.id` in `demoPath.levelIds` (`src/content/paths.ts`) and update the path description.
- Tests: `tests/content/content.test.ts` — update `configures the initial paths per the design` (Demo = `[stage-01-downtown, stage-09-claw-machine]`), add a "configures the Claw Machine stage per the challenge design" design-values case (mode, kind, attempts, bounds⊆playfield, unique in-bounds prizes, playerStart inside bounds), confirm generic level loops handle the third mode. Docs: none.

**T6 — Challenge renderer (cabinet, claw, HUD)** _(size L, depends on: T3, T5)_

- `src/render/canvasRenderer.ts`: third `renderGame` branch — `drawChallengeStage` (placeholder cabinet interior, distinct prize shapes, phase-driven claw z, result cue) and `drawChallengeHud` (attempts, phase, terminal text), following the `drawDeliveryStage` / `drawDeliveryHud` read-only patterns.
- Tests: new `tests/render/claw-machine.test.ts` — HUD text present in each phase, terminal texts after win/fail, renderer leaves state unchanged (deep-equal snapshot before/after), plus the existing brawler/delivery render tests (`tests/render/stage-clear.test.ts`, `tests/render/delivery.test.ts`) still pass. Docs: none.

**T7 — Documentation pass** _(size S, depends on: T6)_

- Update the docs listed in §6 in one commit so the repo is coherent at merge.

## 5. Test Plan

All suites run via `npm test` inside `npm run check`. Concrete scenarios:

**`tests/content/stage-config.test.ts` — new `describe('parseStageClawMachineConfig')`**

- Parses a valid config (bounds + 3 prizes + `attempts: 3`) to the exact expected shape.
- Rejects: non-mapping YAML; unparseable YAML; `bounds.minX >= bounds.maxX` or `minY >= maxY`; bound values outside the provided playfield; empty prize list; prize entry without a non-empty string id; **duplicate** prize ids; prize position outside the bounds; `attempts` zero / negative / non-integer / missing.
- Playfield omitted → positions accepted without bounds-vs-playfield checks (mirrors delivery's optional-playfield behavior).

**`tests/engine/claw-machine.test.ts` — new (core suite)**

- Initialization: challenge state starts in `ready`, `attemptsUsed = 0`, prizes match the config, carriage at `playerStart`; `mode === 'challenge'`.
- Bounds: holding `moveX: 1` for enough ticks parks the carriage at `bounds.maxX` (and `minX` / `maxY` / `minY` symmetrically); diagonal input is normalized (no corner overshoot); the carriage never leaves the machine bounds even with sustained input.
- Input edge behavior: one `attackPressed` edge in `ready` starts exactly one drop; holding attack through `lowering`/`gripping`/`rising`/`result` consumes **no further** attempts; attack pressed during non-`ready` phases is ignored; `jump` is ignored and `player.z` stays 0.
- Phase transitions (exact tick counts from exported constants): `ready → lowering` on attack edge; `lowering → gripping` after the lowering duration; `gripping → rising` after the gripping duration; `rising → result` after the rising duration; miss in `result` returns to `ready` on the next tick with movement re-enabled; win/fail in `result` sets the terminal outcome and freezes the state (subsequent `stepSimulation` calls change nothing).
- Hit: aligning the carriage over a prize and completing one attempt marks that prize caught, sets `caughtPrizeId`, and produces the `completed` outcome exactly once on a later attempt as well (idempotent).
- Miss: an attempt with no overlap leaves `caughtPrizeId` null, increments `attemptsUsed`, and returns to `ready`.
- Attempt exhaustion: three consecutive misses (3rd attempt completes) → `challenge-failed` outcome with `attemptsUsed = 3`; no 4th attempt possible.
- Win on attempt 1 and on attempt 2 both yield `completed`.
- No-damage guarantee: `player.hp` equals `maxHp` throughout every scenario; no enemy/projectile fields exist on the challenge state.
- Deterministic replay: two states with the same seed + identical scripted inputs (including the exact tick the attack edge fires) produce identical `challenge` sub-states tick-for-tick through to the terminal outcome.
- Pause: pausing mid-`lowering` freezes `phaseTimer` until unpaused (shared logic, asserted for this mode).

**`tests/engine/simulation.test.ts` — additions**

- `createGameState(GAME_CONTENT, { levelId: 'stage-09-claw-machine' })` returns `mode === 'challenge'`; 60 no-input `stepSimulation` ticks run cleanly; tick/elapsed advance.
- `asChallengeState` throws on a brawler state and passes on a challenge state.
- Existing brawler cases untouched and green.

**`tests/engine/menu.test.ts` — additions**

- Demo path level select lists `[stage-01-downtown, stage-09-claw-machine]` in order and back navigates to path select.
- `enterStageFailed(flow, { kind: 'challenge-failed', attemptsUsed: 3 })` → `stageFailed`; confirm on `retry` emits `start` for the same stage; confirm on `back` (or special press) returns to `levelSelect`.
- Stage won on `stage-01-downtown` (`completed`) progresses to `stage-09-claw-machine` with `defaultHeroForLevel`; stage won on `stage-09-claw-machine` completes the path (splash, default path/level/hero reset) — mirrors the paperboy progression test pattern.

**`tests/content/content.test.ts` — additions/updates**

- `configures the initial paths per the design`: Demo path now `[stage-01-downtown, stage-09-claw-machine]`; other paths unchanged.
- New "configures the Claw Machine stage per the challenge design": `mode === 'challenge'`, `challenge.kind === 'claw-machine'`, `attempts === 3`, bounds inside the playfield, prizes unique and inside the bounds, `playerStart` inside the bounds, `availableCharacterIds` (if set) reference known characters.
- Generic loops (level bounds, roster resolution, "boots and steps simulation") handle the third mode without crashing; brawler-only loops (enemy pools, waves) explicitly skip challenge stages.

**`tests/render/claw-machine.test.ts` — new** (proxy-`ctx`/`fillText` capture pattern from `tests/render/stage-clear.test.ts`)

- `renderGame` on a `ready` challenge state draws the attempts and phase HUD text; after a win draws `PRIZE CAUGHT!`; after `challenge-failed` draws `OUT OF ATTEMPTS!`.
- Rendering is read-only: state deep-equal before/after a render in each phase.

**Regression (must stay green):** all existing suites, especially `tests/engine/simulation.test.ts`, `tests/engine/delivery.test.ts`, `tests/engine/menu.test.ts`, `tests/content/content.test.ts`, `tests/render/stage-clear.test.ts`, `tests/render/stage-won.test.ts`, `tests/render/delivery.test.ts`, `tests/render/level-select.test.ts`, `tests/render/path-select.test.ts`. Manual: play the Demo path (Downtown → Claw Machine) with keyboard and with the touch overlay, per the shared review checklist.

## 6. Doc Updates

| Doc                      | Section                                                                                         | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------ | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `README.md`              | Intro paragraph (gameplay flow / path list)                                                     | Demo route now two stages: Downtown Strip + Claw Machine challenge; mention the third stage mode.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `README.md`              | `## Controls (Prototype)` table + following paragraph                                           | Add row: Attack (`Z`/`J`, touch `A`) starts one claw drop on challenge stages (no damage); note Jump is a no-op there; note placeholder Canvas art like the delivery stages.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `docs/GDD.md`            | `## Milestones`                                                                                 | New completed-milestone note (e.g. `M2.8 — Challenge Mode & Claw Machine`): third discriminated stage mode `challenge` with `challenge.kind`, stage-09 in the Demo path after Downtown, deterministic claw phase machine, retry/back on miss-limit, procedural placeholder art, no brawler/delivery changes; link to `NEXT_ROUND_PLAN.md` Phase 2.                                                                                                                                                                                                                                                                                                             |
| `docs/ARCHITECTURE.md`   | `## Stage Modes: Brawler and Delivery`                                                          | Rename to `…: Brawler, Delivery, and Challenge`; extend each bullet: schemas (`ChallengeLevelDef`, `ChallengeStageConfig` with `kind` discriminator, `ClawMachineConfig`), game state (`ChallengeGameState` nested sub-state, `StageOutcome + challenge-failed`, `asChallengeState`), mode dispatch (three-way in `createGameState`/`stepSimulation`), new `updateClawMachine` pipeline bullet (phase machine, bounds clamping, attack-edge attempts, grip-moment overlap, terminal freeze), menu integration bullet (`challenge-failed` → `stageFailed`, win → `stageWon`), renderer bullet (third branch), determinism bullet (no randomness in challenges). |
| `docs/ARCHITECTURE.md`   | `## Pre-game Menu Flow`                                                                         | Note that `stageFailed` is also reached on challenge miss-limit (retry/back unchanged); `## Data-Driven Content & Asset Fallback` bullet mentions `challenge.yaml`; the `src/main.ts` paragraph mentions the third outcome branch.                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `docs/CONTRIBUTING.md`   | Intro "Jump to" line + new `## Add a Challenge Stage` section (after `## Add a Delivery Stage`) | Step-by-step guide mirroring the delivery-stage guide: pick `stage-NN-…` id; stage dir with `index.ts` + `challenge.yaml`; `parseStageChallenge…` validation list; register in `LEVEL_REGISTRY` + path append; tests to add (design-values case in `content.test.ts`, engine claw tests, menu progression tests, render HUD tests); doc updates (`LEVEL_PROMPTS.md` brief, `ARTIST_HANDOFF.md` row).                                                                                                                                                                                                                                                           |
| `docs/LEVEL_PROMPTS.md`  | Stage briefs (alongside the `stage-01-downtown` … `stage-05-maduro-bathroom` entries)           | Add a `stage-09-claw-machine` brief: arcade prize-cabinet interior scene, mood/palette, cabinet + claw + distinct prize shapes as placeholder Canvas art first, no parallax files required for now.                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `docs/ARTIST_HANDOFF.md` | `### Levels` table                                                                              | Add `stage-09-claw-machine` row: no drop-in art required yet (procedural placeholder); final cabinet/claw/prize art is a future M3 deliverable.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

## 7. Branch & Commit Structure

**Branch:** `feature/challenge-claw` (from `main`), matching the phase table in `docs/NEW_FEATURES_PLAN.md`. Run the full `npm run check` (typecheck, lint, format:check, all Vitest tests, production build) after **every** commit; commit only when it is fully green.

| #   | Conventional subject                                                             | Task |
| --- | -------------------------------------------------------------------------------- | ---- |
| 1   | `feat(engine): add challenge mode types and level schema`                        | T1   |
| 2   | `feat(content): parse and validate challenge claw-machine YAML config`           | T2   |
| 3   | `feat(engine): add deterministic claw machine simulation for challenge stages`   | T3   |
| 4   | `feat(engine): route challenge win/fail outcomes through the existing menu flow` | T4   |
| 5   | `feat(content): add stage-09 claw machine stage after Downtown in the Demo path` | T5   |
| 6   | `feat(render): draw challenge cabinet, claw, and HUD placeholder art`            | T6   |
| 7   | `docs: document challenge mode, claw machine stage, and contributor guide`       | T7   |

Notes: commit 4 touches `src/main.ts` (browser boundary) but only to forward outcomes to the already-verified headless menu functions. If a later task needs to adjust an earlier task (e.g. T6 nudges HUD copy), amend or follow with a small fixup commit rather than rebasing the series after the branch has been shared. Do not force-push without explicit authorization (AGENTS.md integration rules).

## 8. Risks & Open Questions

**DECISION NEEDED — where challenge state lives:** recommendation is a nested `challenge: ClawMachineState` sub-state on `ChallengeGameState` (exact mirror of `delivery: DeliveryModeState` in `src/engine/types.ts`), keeping `StageState` untouched and making Phases 3–4 sub-kinds additive. Alternative (flat fields on `StageState`) was rejected: it pollutes every mode and breaks the existing `asBrawlerState`/`DeliveryModeState` pattern.

**DECISION NEEDED — claw phase enum + timing home:** recommendation is `ClawPhase` in `src/engine/types.ts` (state-facing type) and the phase-duration constants exported from the new `src/engine/clawMachine.ts` (precedent: `delivery.ts` exports tuning constants like `TRAFFIC_VEHICLE_LENGTH_X`). Alternative: constants in `src/engine/constants.ts` — rejected to keep the global constants file from growing per-feature.

**DECISION NEEDED — carriage identity:** recommendation is that the **player actor's x/y is the carriage position** (reuse character walk speeds, diagonal normalization, camera, input pipeline; the claw is drawn at the carriage position with phase-driven z, like the delivery rider's vehicle). This keeps movement "visibly related to the existing belt-scroller controls" with zero new movement code. Alternative: a separate carriage entity with the player hidden — more state, more renderer code, no design benefit; reject unless art direction later requires an off-stage operator.

**DECISION NEEDED — fail outcome shape:** recommendation is a new `StageOutcome` variant `{ kind: 'challenge-failed'; attemptsUsed: number }` (the plan explicitly asks for a "challenge-failed outcome"); wins reuse `{ kind: 'completed' }` so `renderStageWon`/`stageWon` work unchanged. Consequence: `menuRenderer.stageFailedTitle` shows `STAGE FAILED` and the new `stageFailedDetail` line carries the attempts info.

**DECISION NEEDED — prize spacing validation:** the plan only requires bounds/prize-positions/attempt-count validation. Recommend adding a minimum inter-prize spacing check (so a single grip can never overlap two prizes — mirrors the traffic spawn-overlap check in `parseStageDeliveryConfig`). Open: spacing constant value (proposed: 1.5× the claw footprint).

**DECISION NEEDED — challenge roster:** stage-09 `availableCharacterIds` — options: omit (all registered characters, hero select shown) or fix a list (e.g. the five Downtown heroes from `combat.yaml`). Recommendation: mirror Downtown's five so the Demo path feels like one consistent cast; needs a one-line confirmation before T5.

**Risks:**

- `stepSimulation`/`createGameState` in `src/engine/simulation.ts` currently encode an if/else that _assumes_ the non-brawler branch is delivery; the union change forces explicit narrowing everywhere (including `main.ts`'s audio hooks that check `state.mode === 'brawler'`). Missing one site is a typecheck failure, which the per-commit `npm run check` catches — but plan for a short red window during T3/T4.
- `tests/content/content.test.ts` asserts the Demo path is exactly `[stage-01-downtown]` (`configures the initial paths per the design`) and several loops iterate brawler levels; T5 must update both in the same commit or the suite goes red.
- Menu's `stageWon` rider-retention logic is delivery-specific; challenge stages fall through to `defaultHeroForLevel` — fine, but the T4 menu tests must assert the actual hero chosen so this isn't silently "wrong" later.
- Phase timing is dt-based; tests must derive tick counts from the exported constants (not hard-coded numbers) so tuning constants can't silently break the suite.
- Placeholder art scope creep: the plan wants "a simple cabinet interior, claw, and a few distinct placeholder objects." Keep it Canvas primitives in `canvasRenderer.ts` (no new asset folders, no `public/assets/stages/stage-09-*/` directory — same as the delivery stages), or T6 balloons.
- Open: should `jump` do anything in challenge mode (cosmetic hop vs no-op)? Recommendation: no-op, documented in README controls; revisit in playtests.
- Open: whether the claw's "result" phase should visually drop the prize into a slot (nice-to-have, renderer-only) — keep optional; the win is already terminal at `result` entry.
