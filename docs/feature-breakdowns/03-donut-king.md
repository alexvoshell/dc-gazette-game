# 03 — Donut King of the Hill: Development Breakdown

**Feature:** Phase 3 of `docs/NEXT_ROUND_PLAN.md` — `stage-10-donut-king` (`challenge.kind: 'donut-king'`).
**Status:** breakdown only. No code in this document is implemented yet.
**Assumption:** the Phase 2 `challenge` mode foundation (mode discriminant, simulation dispatch, renderer dispatch, challenge-failed result flow) already exists. Integration points it must expose are listed in §4 (T3/T4) and §8.

---

## 1. Scope & Design Summary

A 1v1 "king of the hill" stage on two riders, placed after the Claw Machine in the Demo path:

- **Win condition (per the plan's recommendation):** _cumulative possession_. The first rider to hold the donut for a **total of 8 seconds** wins (`targetHoldSeconds`, tunable in stage YAML). Progress **persists when the donut is stolen** — the losing rider's accumulated seconds are kept, so a close match is decided by who banks possession next, not by one last-second grab.
- **Holder tracking:** exactly one of `player` / `rival` / `ground`. Separate cumulative timers per rider; a `ground` holder accrues to neither. The stage ends **immediately** on the tick either timer reaches the target (no match timer in v1, so no ties are possible).
- **Combat is disabled completely:** no damage, no HP changes, no hurt/defeated states. The player's existing `Attack` action is a **snatch** only when the player is near the current holder (rival, or the donut on the ground). It transfers the donut and **never starts a punch** — the rider never enters the brawler `attack` state.
- **One rival** with a simple **deterministic approach/steal policy** (no RNG): chase the donut (ground or player-held), steal when in range and the rival's own steal cooldown has expired, on a `reactionDelay` cadence that mirrors the race rival in `src/engine/delivery.ts` (`updateRival`: seeded `reactionTimer`, bounded lateral steering, per-action cooldowns).
- **HUD:** both cumulative meters are exposed (player + rival), plus a holder cue and terminal result text.
- **Placeholder art:** Canvas-primitive donut and rival bike (mirroring `drawRivalBike` in `src/render/canvasRenderer.ts`). Manual keyboard **and** touch Attack verification (both adapters already emit the same `RawInput.attack`; `InputTracker` derives the `attackPressed` edge in `src/engine/input.ts`).

Out of scope: multiple rivals, match time cap / tie rules, donut drop/throw actions, final anime art, damage in any form.

---

## 2. Affected Areas

| File/Path                                                                                             | Change  | What changes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------------------------------------------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/engine/types.ts`                                                                                 | extend  | New `DonutHolder` type, `DonutKingState` / `DonutKingRival` interfaces, new `StageOutcome` branch for the donut result (see DECISION D1), new challenge `GameState` member (or extend Phase 2's `ChallengeGameState`) with a `donutKing` field.                                                                                                                                                                                                                                                           |
| `src/engine/schemas.ts`                                                                               | extend  | New `DonutKingStageConfig` (target hold seconds, snatch ranges/cooldown, initial holder, donut start position, rival tuning) and a `challenge` branch on `LevelDef` (or extend Phase 2's `ChallengeLevelDef`) so `stage-10-donut-king` type-checks.                                                                                                                                                                                                                                                       |
| `src/engine/donutKing.ts`                                                                             | **new** | Headless mechanic module, mirroring `src/engine/delivery.ts`: possession state, cumulative timers, player snatch rule, deterministic rival approach/steal policy, terminal-outcome check via a `setTerminalOutcome`-style idempotent setter. Reuses `updateRider` from `delivery.ts` for both riders (rider control with no attack/hurt states — exactly the control shape this stage needs).                                                                                                             |
| `src/engine/simulation.ts`                                                                            | extend  | `createGameState` — challenge branch for `kind: 'donut-king'`: spawn the one rival (rival `characterId` chosen the same way as in the delivery branch: first `level.availableCharacterIds` entry that differs from the player's and exists in `content.characters`, else `null`), snapshot rival tuning onto state, place the donut per config. `stepSimulation` — dispatch the challenge kind to `updateDonutKing(state, input, dt, content)` alongside the existing `brawler` / `delivery` branches.    |
| `src/engine/menu.ts`                                                                                  | extend  | `advanceMenuFlow` stage-won progression currently keeps the chosen rider only when **both** stages are `mode === 'delivery'` (see the `nextStage.mode === 'delivery' && ...` check in the `stageWon` branch). Extend the "rideable" test to challenge stages so the rider carries from Claw Machine → Donut King (and keep the existing delivery-only behavior for the Paperboy path untouched).                                                                                                          |
| `src/main.ts`                                                                                         | extend  | Terminal-result routing after `stepSimulation`: today `state.delivery.outcome` routes `timed-out → enterStageFailed`, everything else → `enterStageWon`. Donut-king outcomes route by `result`: `win → enterStageWon`, `rival-wins → enterStageFailed` (retry/back). (Phase 2's challenge-failed flow already establishes the retry/back screen; reuse it.)                                                                                                                                               |
| `src/render/canvasRenderer.ts`                                                                        | extend  | `renderGame` challenge dispatch → `drawDonutKingStage` (donut drawn at holder position or rest position, rival bike Y-sorted against the player like `drawRivalBike` + traffic are today) and a `drawDonutKingHud` with the two possession meters (the existing `drawDeliveryHud` shows the layout pattern: top-left stage box at `(8, 8, 156, 22)`, score line at y=26, optional top-right timer box, centered terminal text at y=52/64 — the donut stage has no timer, so that top-right area is free). |
| `src/render/menuRenderer.ts`                                                                          | extend  | `renderStageWon` — new outcome branch: title `YOU WIN!`/`RIVAL WINS!` + a `HOLD — YOU 4.2s / RIVAL 1.8s (of 8s)` detail line, mirroring the existing `race` branch (lines ~239–262). `renderStageFailed` — detail line for a `rival-wins` donut outcome (today `stageFailedDetail` only special-cases `timed-out`).                                                                                                                                                                                       |
| `src/content/levels/stageConfig.ts`                                                                   | extend  | Parse + validate the donut-king YAML (or extend the challenge parser from Phase 2): positive finite `targetHoldSeconds`, positive `snatchRangeX/Y` and cooldowns, `initialHolder` in `{player, rival, ground}`, `donutStart` inside the playfield, rival block validated like `RivalConfig` (exactly one of `speed`/`speedMultiplier`, `reactionDelay >= 0`, finite `startOffsetX`) plus `stealCooldown > 0`.                                                                                             |
| `src/content/levels/stages/stage-10-donut-king/`                                                      | **new** | `index.ts` + `donut.yaml` (or `challenge.yaml`, matching Phase 2's naming). `index.ts` mirrors `stage-08-paper-race/index.ts`: imports `PLAYFIELD`/`STAGE_WIDTH` from `src/engine/constants.ts`, `?raw` YAML import, config parse with playfield bounds, `paperboyLayers`, `paperboyMusicUrls` entry, `availableCharacterIds`, `playerStart`, `fallbackPalette`.                                                                                                                                          |
| `src/content/levels/index.ts`                                                                         | extend  | Import `stage10DonutKing` and add it to `LEVEL_REGISTRY`.                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `src/content/paths.ts`                                                                                | extend  | `demoPath.levelIds` becomes `[stage01Downtown.id, stage09ClawMachine.id, stage10DonutKing.id]` (stage-09 added by Phase 2); update the path's `description` if the Demo is no longer "one quick stage".                                                                                                                                                                                                                                                                                                   |
| `tests/engine/donut-king.test.ts`                                                                     | **new** | Deterministic mechanic tests (patterns copied from `tests/engine/delivery.test.ts` — see §5).                                                                                                                                                                                                                                                                                                                                                                                                             |
| `tests/engine/menu.test.ts`                                                                           | extend  | Progression: donut-king win advances within the Demo path; rider kept between the two challenge stages; `rival-wins` → `enterStageFailed` retry/back.                                                                                                                                                                                                                                                                                                                                                     |
| `tests/content/content.test.ts`                                                                       | extend  | Demo path order now includes `stage-10-donut-king`; generic level validation covers the donut config (positive target hold seconds, donut start in playfield, rival speed positive, `stealCooldown > 0`); stage-specific assertions on the authored YAML.                                                                                                                                                                                                                                                 |
| `tests/content/stage-config.test.ts`                                                                  | extend  | Parser error cases for the donut YAML (bad holder, out-of-bounds donut start, both rival speed fields, non-positive `targetHoldSeconds`).                                                                                                                                                                                                                                                                                                                                                                 |
| `tests/render/donut-king.test.ts`                                                                     | **new** | Renderer tests (placeholder donut/rival draw, meter values track state, terminal text, read-only guarantee) following the existing `tests/render/delivery.test.ts` patterns.                                                                                                                                                                                                                                                                                                                              |
| `README.md`, `docs/GDD.md`, `docs/ARCHITECTURE.md`, `docs/CONTRIBUTING.md`, `docs/NEXT_ROUND_PLAN.md` | adjust  | Doc sync — see §6.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

---

## 3. Sub-features

### 3.1 Donut possession state + cumulative timers

One `DonutKingState` on the challenge game state: `holder: 'player' | 'rival' | 'ground'`, `playerHoldSeconds`, `rivalHoldSeconds`, plus the donut's rest position when on the ground. Each tick the holder's timer accrues `dt` and the other is frozen; `ground` accrues to neither. Timers clamp at the target once terminal.

**Acceptance criteria**

- Exactly one holder at all times; a transfer never leaves the donut with two (or zero) holders.
- While the player holds, `playerHoldSeconds` advances at exactly `dt` per tick (60 Hz, `FIXED_DT = 1/60`) and `rivalHoldSeconds` is frozen, and vice versa.
- While the donut is on the ground, both timers are frozen.
- Pause freezes all timers (inherits `stepSimulation`'s early return — verified: `stepSimulation` returns before any dispatch while `state.paused`).

### 3.2 Snatch mechanic (player, damage-free)

Player `attackPressed` (rising edge from `InputTracker`) is a snatch attempt, gated by a short `snatchCooldown`:

- Near the **rival** (who holds the donut): transfers the donut to the player (`holder: rival → player`), no damage, no punch state, no `attack` `ActorState`.
- Near the **ground donut**: picks it up (`ground → player`).
- Out of range: no state change (optional whiff feedback — no punch).

**Acceptance criteria**

- No attack in this stage ever changes `player.hp`, `player.state` (beyond the neutral rider states `idle`/`walk`/`jump`), or `invulnTimer` — the player stays at `maxHp` for the whole match.
- Snatch succeeds exactly when `|player.x - holder.x| <= snatchRangeX && |player.y - holder.y| <= snatchRangeY` (config-driven); out of range it does nothing.
- A snatch consumes the `attackPressed` edge and arms `snatchCooldown`; held attack does not machine-gun transfers.
- No RNG, no content lookup beyond the character def for movement stats (rider movement is `updateRider` with the character's `walkSpeedX/Y/jumpVelocity`, same as the delivery rider).

### 3.3 Deterministic rival approach/steal policy

The rival is a rider (no paper/target fields — a leaner copy of `RivalRider` from `src/engine/types.ts`, with a `stealCooldown` replacing `throwCooldown`). No RNG; `reactionTimer` seeded to the full `reactionDelay` at spawn (same pattern as `updateRival`).

**Acceptance criteria**

- Ground donut: the rival approaches the donut (`x` at its configured speed toward the donut, `y` lane-steered at a bounded `lateralSpeed * dt`, never a teleport) and picks it up when in snatch range with `stealCooldown` expired.
- Player-held donut: the rival approaches the player and snatches on the same range/cooldown rule.
- Rival-held donut: defined, deterministic "holding" behavior (see DECISION D3 — default: hold position / keep distance, no chasing).
- Every decision happens on the rival's `reactionDelay` cadence; two runs with the same seed + inputs replay identically (no `Math.random`, no time-based logic).

### 3.4 Terminal outcome & result flow

When `playerHoldSeconds >= targetHoldSeconds` or `rivalHoldSeconds >= targetHoldSeconds`, set the terminal outcome **immediately** on that tick via the idempotent setter (mirrors `setTerminalOutcome` in `delivery.ts`: "the first outcome wins", later calls are no-ops).

**Acceptance criteria**

- The outcome is set exactly once, on the reaching tick; later ticks no-op.
- Player win: `main.ts` routes to `enterStageWon`; the stage-won screen shows the result and both hold totals (mirrors the `race` outcome branch in `renderStageWon`); path progression then advances to the next Demo stage / splash when the Demo path ends (the donut stage is the Demo path's final stage → return to splash, per `advanceMenuFlow`'s `stageWon` logic).
- Rival win: routes to `enterStageFailed` (retry/back), consistent with Phase 2's challenge-failed flow; **unlike** the delivery race, where every finish-line result wins the stage, losing Donut King is a stage failure.
- No tie outcome in v1 (only one holder accrues per tick; the reaching tick is single-winner by construction).

### 3.5 HUD meters + placeholder visuals

**Acceptance criteria**

- Both cumulative meters are visible at all times (e.g., two bars with `n / 8s` fill), clearly distinguishable (player color vs rival color, mirroring the `YOU n / RIVAL m` race HUD line in `drawDeliveryHud`).
- A holder cue shows who has the donut (or that it is on the ground).
- Terminal text on the final tick (`YOU WIN!` / `RIVAL WINS!`) before the menu screen takes over, mirroring the existing one-tick summary text.
- Donut drawn at the holder's position (held) or its rest position (ground) as a simple placeholder; rival drawn as a Y-sorted placeholder bike exactly like `drawRivalBike`.
- Renderer stays read-only: it reads `DonutKingState` and never mutates `GameState`.

### 3.6 Stage registration (content)

**Acceptance criteria**

- `stage-10-donut-king` parses via the stage-config parser, registers in `LEVEL_REGISTRY`, and sits **after** `stage-09-claw-machine` in `demoPath.levelIds`.
- Roster is a compatible rideable subset (recommended: `['gwen', 'gabe']`, the paperboy riders used by `stage-08-paper-race` — DECISION D6); rival `characterId` resolves via the existing "first available non-player rider" rule.
- `tests/content/content.test.ts` passes: path order, config validation, and stage-specific YAML assertions.
- Stage is reachable in `dev` (Demo path visibility per Phase 1 access profiles) and playable end-to-end from the menu.

---

## 4. Ordered Task List

All tasks are individually committable; run `npm run check` (typecheck, lint, format:check, test, build) before each commit. T1–T8 in order.

### T1 — Types, config schema, and YAML validation — **S** — depends on: Phase 2 foundation

- `src/engine/types.ts`: add `DonutHolder`, `DonutKingState`, `DonutKingRival`, and the donut `StageOutcome` branch (D1).
- `src/engine/schemas.ts`: add `DonutKingStageConfig` (+ rival sub-config with `startOffsetX`, `speed`/`speedMultiplier`, `reactionDelay`, `stealCooldown`) and the `donut-king` level branch.
- `src/content/levels/stageConfig.ts`: parse/validate the donut YAML (positive `targetHoldSeconds`, ranges, cooldowns, `initialHolder` enum, `donutStart` in playfield, rival rules like `RivalConfig`).
- Tests: `tests/content/stage-config.test.ts` (valid parse + each error case).
- Docs: none yet (pure types; no behavior change).

### T2 — `src/engine/donutKing.ts` mechanic module — **M** — depends on: T1

- New headless module (no browser globals; ESLint-enforced):
  - `createDonutKingState(...)`-style init helpers (holder, timers, rival snapshot, donut position).
  - `attemptPlayerSnatch(state, input, content)` — range check, transfer/pickup, `snatchCooldown`, **no** `attack` state, no HP writes.
  - `updateDonutRival(state, dt)` — the deterministic approach/steal policy (reuse `updateRider` with a synthetic `InputFrame`; `reactionTimer` cadence; bounded lane steering like `RIVAL_MAX_LATERAL_SPEED` in `delivery.ts`).
  - `updateDonutKing(state, input, dt, content)` — orchestration: player rider update, timers, rival update, terminal check via an idempotent `setTerminalOutcome` (pattern from `delivery.ts`).
- Tests: `tests/engine/donut-king.test.ts` — the full §5 scenario set (determinism included; copy the replay harness shape from `tests/engine/delivery.test.ts` "determinism" and "replays a full race identically" tests).

### T3 — State creation + simulation dispatch — **M** — depends on: T2

- `src/engine/simulation.ts` `createGameState`: challenge `donut-king` branch — rival spawn position from `startOffsetX` (clamped to playfield, exactly like the delivery rival spawn at x = playerStart.x + startOffsetX), rival `characterId` via the existing available-roster rule, movement speeds from `speed`/`speedMultiplier` (fallback: player character's speeds, mirroring the delivery branch), `reactionTimer` seeded to the full delay, donut placed per `donutStart`/`initialHolder`.
- `stepSimulation`: route `donut-king` to `updateDonutKing` (the Phase 2 challenge dispatch point); keep `brawler`/`delivery` branches byte-identical.
- Tests: extend `tests/engine/donut-king.test.ts` — state init from real `GAME_CONTENT`-shaped content (rival snapshot, characterId selection, no-content fallback like `updateDelivery` without a registry), and one stepSimulation-driven end-to-end micro-run.
- Integration note: verify the Phase 2 dispatch (mode discriminant + `stepSimulation`) actually accepts the new kind; if Phase 2 dispatches by `challenge.kind` already, this is a one-line addition.

### T4 — Result flow (outcome routing, menu, stage screens) — **M** — depends on: T3

- `src/main.ts`: `donut-king` terminal outcome → `win: enterStageWon` / `rival-wins: enterStageFailed`; reset `inputTracker` like the delivery branch. (Optional: a snatch SFX on holder change via the existing audio diff pattern — SFX can ship in T5 or be cut.)
- `src/render/menuRenderer.ts`: `renderStageWon` donut branch (title + `HOLD — YOU x.xs / RIVAL y.ys`); `renderStageFailed` detail for the donut outcome.
- `src/engine/menu.ts`: extend the stage-won rider-keep check so the chosen rider carries between the two Demo challenge stages (currently gated on `nextStage.mode === 'delivery' && content.levels[flow.levelId]?.mode === 'delivery'`); guard so Paperboy delivery-only progression is unchanged.
- Tests: `tests/engine/menu.test.ts` (progression after a donut win; rider kept; rival-wins retry/back); `tests/render/stage-won.test.ts`/`stage-clear.test.ts`-style assertions for the new screen text if that pattern fits; regression: existing delivery-race menu tests untouched and green.

### T5 — Stage rendering (placeholder donut + rival) — **M** — depends on: T3 (can start after T2; render reads the state shape)

- `src/render/canvasRenderer.ts`: challenge dispatch in `renderGame` → `drawDonutKingStage`: ground art via the stage's `layers`/`fallbackPalette` (paperboy layers), donut placeholder at holder/rest position (simple torus: two canvas arcs or a ring + hole, camera-relative like other delivery art), rider Y-sort with the rival exactly as delivery does (`rival.y <= player.y` → rival behind; `> player.y` → in front).
- Read-only: no `GameState` mutation (architectural rule; add a render test asserting state immutability after a draw, if the existing delivery render tests do the same).
- Tests: `tests/render/donut-king.test.ts` (donut drawn at holder position; rest position when `ground`; rival drawn behind/ahead per lane).

### T6 — HUD meters + terminal text — **S** — depends on: T5

- `drawDonutKingHud`: two possession meters (bar + `n / target` label, player vs rival colors — reuse `DELIVERY_DONE_COLOR`/rival red conventions), holder cue, bottom control hint (`Z: SNATCH …` instead of `Z: THROW …`), terminal `YOU WIN!` / `RIVAL WINS!` one-tick text. Layout: top-left stage box as today; no timer box (no timer), so meters can use the top strip and/or the free top-right area (DECISION D4 for final layout).
- Tests: extend `tests/render/donut-king.test.ts` (meter fill fractions track `playerHoldSeconds`/`rivalHoldSeconds`; terminal text appears only when `outcome` is set).

### T7 — Stage content, registration, and Demo path — **S** — depends on: T1

- New `src/content/levels/stages/stage-10-donut-king/{donut.yaml,index.ts}` mirroring `stage-08-paper-race`: `playerStart`, `availableCharacterIds: ['gwen', 'gabe']` (recommended; DECISION D6), `paperboyLayers`, a `paperboyMusicUrls` entry, donut config (`targetHoldSeconds: 8`, snatch ranges/cooldown, `initialHolder: ground` recommended — DECISION D2, `donutStart` mid-route, rival `startOffsetX`/`speedMultiplier`/`reactionDelay`/`stealCooldown` starting near the race values: offset −36, ×0.7, 0.35s, steal cooldown ~0.8s — all tunable).
- `src/content/levels/index.ts`: register in `LEVEL_REGISTRY`.
- `src/content/paths.ts`: `demoPath.levelIds` = Downtown → Claw Machine → Donut King (stage-09 reference comes from Phase 2); update `description`.
- Tests: `tests/content/content.test.ts` — Demo path order assertion, donut config validation, stage-specific YAML assertions (target 8s, donut start in playfield, rival speed positive).

### T8 — Manual keyboard + touch parity, playtest tuning, docs — **M** — depends on: T4, T6, T7

- Manual: play the stage with **keyboard** (`KeyZ`/`KeyJ` Attack) **and** **touch** (Attack button — `src/input/touch.ts` / `touchAdapter.ts`): both must perform the snatch identically (same `RawInput.attack` → same `attackPressed` edge; also sanity-check in `tests/input/touch.test.ts` conventions if a new adapter-level assertion is warranted).
- Playtest the 8-second target and rival tuning per the plan ("Tune the 8-second target after playtests") — tune in YAML only, no engine constants.
- Docs: §6 updates; add a shared-checklist pass (`npm run check` already green from T7 — re-run after doc edits).

**Total:** 8 tasks (4 M, 3 S, 1 M-docs).

---

## 5. Test Plan

New: `tests/engine/donut-king.test.ts` (primary), plus additions to `tests/content/content.test.ts`, `tests/content/stage-config.test.ts`, `tests/engine/menu.test.ts`, and `tests/render/donut-king.test.ts`. All engine tests run at `FIXED_DT` (1/60) like `tests/engine/delivery.test.ts`.

**Steal range**

- Snatch succeeds at exactly `snatchRangeX` horizontal distance (boundary inclusive) with the rival holding; fails at `snatchRangeX + 1` — same for `snatchRangeY` on the lane axis.
- Ground pickup uses the identical range rule against `donutStart`/rest position.

**No-damage guarantee**

- Run a scripted match where the player spams Attack while overlapping the rival: `player.hp === player.maxHp` throughout, `player.state` never becomes `'attack' | 'hurt' | 'defeated'`, `player.invulnTimer` stays 0, and no brawler counters (`combatHitCount` etc.) are touched.
- Assert the challenge state carries no enemy/projectile arrays and `stepSimulation` on it never mutates `player.hp` (state-shape test: the `donut-king` state type has no damage fields).

**Ownership transfer**

- `holder` transitions `ground → player`, `rival → player`, `player → rival` each set exactly the holder and leave the donut position consistent (held = holder position; ground = rest position).
- Transfers are one-shot per `attackPressed` edge: holding attack across multiple ticks does not re-transfer or spam.
- Out-of-range Attack changes nothing (holder, timers, cooldown aside from arming).

**Timer accumulation**

- 480 ticks (8 s) of player holding accrues `playerHoldSeconds` to the target (±1 tick) and `rivalHoldSeconds` stays 0.
- `ground` holding accrues to neither; switching holders mid-run leaves the previous rider's total unchanged.

**Persistence after losing the donut**

- Player holds 4 s, rival steals, player steals back and holds another 4 s → player total is 8 s (4 + 4, not 4) and the stage ends in a player win on the 8th accumulated second — the exact scenario the plan chose cumulative time to reward.
- Rival win mirror: rival banks 8 s across two holdings while the player never reaches the target.

**Deterministic rival behavior**

- Rival does nothing for its first `reactionDelay` seconds after spawn (seeded `reactionTimer`, mirroring `updateRival`).
- Rival approaches the ground donut: `x` closes at `speed * dt`, lane steering bounded by `lateralSpeed * dt` per tick (no teleport — same assertion style as "steers toward the committed lane at a bounded rate").
- Rival steal respects `stealCooldown`: two snatches can't occur closer than `stealCooldown` even when in range continuously.
- No RNG anywhere: identical seed + input sequence → identical state after N ticks (deep-equal snapshot, same harness as the delivery determinism tests).

**Both-rider-wins paths**

- Player-win run (above) ends with `outcome.result === 'win'` exactly at the reaching tick; one extra tick after terminal is a no-op (idempotent terminal).
- Rival-win run (above) ends with `result === 'rival-wins'`; `main.ts`-level routing test asserts `enterStageFailed` for it and `enterStageWon` for the win.
- Terminal is set **immediately**: with the player at 7.9999 s, one more held tick wins — the stage never waits for anything else (no finish line, no route completion).

**Deterministic replay**

- Full match (e.g., 3 steals, player win) replayed twice from fresh states with the same seed + inputs → identical `holder`, timers, positions, and outcome tick-by-tick.

**Keyboard/touch parity**

- Engine-level: feeding an `InputFrame` with `attackPressed: true` (which both adapters produce — keyboard `KeyZ`/`KeyJ` in `src/input/keyboard.ts`, touch Attack button in `src/input/touch.ts` — through the shared `InputTracker`) performs the snatch identically; add a small test that two `RawInput` sequences differing only in source produce the same `attackPressed` edges and the same transfer.
- Manual (T8): verify on both inputs in the running game.

**Regression**

- All existing `tests/engine/delivery.test.ts`, `tests/engine/simulation.test.ts`, `tests/engine/menu.test.ts`, `tests/content/content.test.ts` remain green (no brawler/delivery behavior change; the menu rider-keep extension must not alter Paperboy progression).

---

## 6. Doc Updates

| Doc                       | Section                                   | What                                                                                                                                                                                                                                                                                      |
| ------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `README.md`               | Stage list / quick start (and doc index)  | Add `stage-10-donut-king` to the stage inventory; note the Demo path is now Downtown → Claw Machine → Donut King; confirm controls table still accurate (Attack = throw/snatch is mode-contextual — add a line if the table says "Attack = punch").                                       |
| `docs/GDD.md`             | Milestone / Demo challenges status        | Mark Phase 3 (Donut King) implemented; record the cumulative-possession win rule and the "8 s tunable" note.                                                                                                                                                                              |
| `docs/ARCHITECTURE.md`    | Challenge mode / headless engine section  | Describe `challenge.kind: 'donut-king'`: holder model, cumulative timers, snatch rule, rival policy module (`src/engine/donutKing.ts`), outcome routing (win → stage-won, rival-wins → stage-failed), and that `updateRider` is the shared rider control for delivery _and_ donut riders. |
| `docs/CONTRIBUTING.md`    | Step-by-step "add a stage" guide          | Add/extend a challenge-stage example using `stage-10-donut-king` (YAML fields, config parse, state creation branch, dispatch, HUD, tests to copy, `npm run check`).                                                                                                                       |
| `docs/NEXT_ROUND_PLAN.md` | Phase 3 section                           | Update status to implemented (or "in progress" until T8); keep the design rationale text as the source of truth.                                                                                                                                                                          |
| `docs/LEVEL_PROMPTS.md`   | Stage briefs (if per-stage entries exist) | Add the Donut King stage brief: plaza layout, donut + rival visual intent, placeholder → final art direction.                                                                                                                                                                             |
| `docs/ARTIST_HANDOFF.md`  | Delivery / asset checklist                | Note the placeholder donut + rival bike and where final art drops in (sheet spec unchanged; no new asset folders required for the placeholder — skip `public/assets/README.md` unless art folders are added).                                                                             |

Per the shared review checklist in `docs/NEXT_ROUND_PLAN.md`: update `README.md`, `docs/GDD.md`, `docs/ARCHITECTURE.md`, and the contributor map **only where behavior or workflows changed** — the four primary docs above are all touched; the rest are conditional on final art/layout decisions.

---

## 7. Branch & Commit Structure

Branch: `feature/phase3-donut-king` (off the branch where Phase 2 landed).

| #   | Commit                                                                                   | Task                                                         |
| --- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| 1   | `feat(engine): add donut-king types, stage config, and YAML validation`                  | T1                                                           |
| 2   | `feat(engine): implement donut-king possession, snatch, and rival policy`                | T2                                                           |
| 3   | `feat(engine): wire donut-king into state creation and simulation dispatch`              | T3                                                           |
| 4   | `feat(engine): route donut-king outcomes through the menu flow`                          | T4                                                           |
| 5   | `feat(render): draw donut-king stage with placeholder donut and rival`                   | T5                                                           |
| 6   | `feat(render): add donut-king possession meters and result HUD`                          | T6                                                           |
| 7   | `feat(content): register stage-10-donut-king after the claw machine in the Demo path`    | T7                                                           |
| 8   | `docs: sync README, GDD, ARCHITECTURE, CONTRIBUTING, and NEXT_ROUND_PLAN for Donut King` | T8 (manual parity verified in T8 before the final check run) |

- `npm run check` is run to green **before each commit** (AGENTS.md hard rule #6 — typecheck, lint, Prettier, all Vitest suites, production build; no skipped tests).
- Each commit compiles and passes the suite on its own: T1–T4 add engine code + tests without a registered stage (tests use synthetic/fixture content, same style as `tests/engine/delivery.test.ts`); T5–T6 render against the new state type; T7 is the first fully playable integration; T8 is docs-only.
- Manual keyboard/touch play happens in T8, after gameplay is complete — matching the plan's "Manually play each Demo stage with keyboard and touch."

---

## 8. Risks & Open Questions

**DECISION D1 — `StageOutcome` shape for donut results.**
Options: (a) dedicated `kind: 'donut-king'` with `{ result: 'win' | 'rival-wins', playerHoldSeconds, rivalHoldSeconds }`; (b) a generic Phase-2 `kind: 'challenge'` wrapper carrying a `challenge.kind` + payload. (a) is simpler and mirrors how `kind: 'race'` is a concrete member today; (b) scales to Phase 4 (key-puzzle). Recommendation: **(a)** now (consistent with the existing concrete `race` precedent and with `renderStageWon`'s `race` branch), revisit for Phase 4. Affects `types.ts`, `main.ts`, `menuRenderer.ts`, `menu.ts`.

**DECISION D2 — Rival's starting possession.**
Recommended: **donut starts on the ground** at a mid-route position (`initialHolder: ground`) — fair opening race to the donut, exercises the pickup path, and keeps the rival's first job simple. Alternative: rival starts holding (player must earn the first steal). The config field `initialHolder` should exist either way so it's a data change, not a code change.

**DECISION D3 — Rival behavior while holding the donut.**
Options: (a) idle in place (simplest; player must cross to it); (b) keep distance from the player (retreat when within a keep-out band); (c) keep riding down-route at its speed (mirror the race rival; creates natural chases). Recommendation: **(b)** minimal keep-distance with a configured keep-out radius, falling back to idle at the playfield edge — deterministic and creates readable pressure without a pathing system.

**DECISION D4 — HUD layout for two meters.**
Constraints: 320×224 canvas; `drawDeliveryHud`'s top-left stage box occupies `(8, 8, 156, 22)` with the score line at y=26; the top-right timer box `(VIRTUAL_WIDTH-96, 8, 88, 18)` is free because the donut stage has no timer. Recommendation: two horizontal meter bars in the top strip (player left, rival right, each ~90px wide with `n / 8s` labels) sharing the y≈20–28 band, holder cue as a small icon next to the active bar. Final layout confirmed in T6 after a quick canvas mock; keep the bottom control hint slot (`Z: SNATCH …`).

**DECISION D5 — Snatch input edge vs held.**
Recommended: **rising edge** (`attackPressed`) + short `snatchCooldown` — one press, one attempt, consistent with brawler attack-press feel and with "never starts a punch." The delivery throw is held-with-cooldown, but a held auto-snatch would machine-gun transfers against a standing rival and feel unfair; edge + cooldown keeps both inputs (keyboard tap, touch tap) clean.

**DECISION D6 — Donut stage roster.**
Recommended `availableCharacterIds: ['gwen', 'gabe']` (the paperboy riders, matching `stage-08-paper-race`). The rival is auto-selected from the same roster via the existing non-player rule. If `lars`/`commando` should ride Demo stages (Phase 1's `unlock` profile already unlocks them everywhere), the roster could be left off (default = all characters) — decide during T7; content tests will pin whatever is chosen.

**DECISION D7 — Tie handling if a future time cap is added.**
v1 has no match timer, so ties are impossible (single accrual per tick). If a cap is added later: recommend the leader by cumulative hold wins at the cap; an exact tie → new `result: 'tie'` value routed to stage-failed (retry/back) with a `TIE!` screen — mirroring the `race` tie precedent. Keep the outcome union forward-compatible now by storing both raw totals in the outcome.

**Risks**

1. **Phase 2 coupling (highest risk).** This breakdown assumes the challenge foundation's exact shapes (mode discriminant name, `ChallengeGameState` field names, dispatch location in `createGameState`/`stepSimulation`, the challenge-failed routing in `main.ts`). If Phase 2 shipped with different names, T1/T3/T4 rework — keep T1's type additions a thin superset and re-verify against the actual Phase 2 diff before starting.
2. **Rival difficulty balance.** An 8 s cumulative target vs a ×0.7-speed rival with a 0.35 s reaction may be too easy (repeated steals bank up fast) or too hard (rival never catches). All knobs are stage YAML data (`targetHoldSeconds`, rival `speedMultiplier`, `reactionDelay`, `stealCooldown`, snatch ranges) so T8 tuning is config-only — but the first playable version should be bias-lean (slightly easy) and tuned after real playtests, per the plan.
3. **Demo path order change ripples.** Inserting `stage-10` (and depending on Phase 2's `stage-09`) changes `demoPath` — `content.test.ts` asserts the exact path order, and the donut stage becomes the Demo path's **final** stage (completion returns to splash via `advanceMenuFlow`). Verify the Phase 2 commit that adds `stage-09` has already updated those assertions so this task doesn't conflict.
4. **Menu rider-keep regression.** The stage-won rider-keep logic keys on `mode === 'delivery'`; broadening it to challenge stages risks changing Paperboy (delivery-only) behavior. T4 must add a regression test that Paperboy progression keeps/doesn't-keep riders exactly as before.
5. **HP/disable-in-combat assurance.** "Damage completely disabled" is guaranteed structurally only if the donut state never contains enemies/projectiles and `updateDonutKing` is the only updater for the stage — enforced by the state type + the no-damage test in §5. If a future mechanic reuses `resolveCombat`, the guarantee breaks silently; the engine test asserting `player.hp === maxHp` after an overlap-spam match is the guardrail.
