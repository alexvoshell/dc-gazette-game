# 04 — Key-Chain Puzzle: Development Breakdown

Feature: **Phase 4 — stage-11-key-chain**, the Demo challenge with `challenge.kind: 'key-puzzle'` (design authority: [NEXT_ROUND_PLAN.md](../NEXT_ROUND_PLAN.md) "Phase 4 — Key-Chain Puzzle" + shared review checklist).

Authored chain (data-driven, no hard-coded crate/key references in the renderer):

```text
Pick up Key A (placed RIGHT side, player carries it back)
  → unlock Crate 1 → get Key B
Key B → unlock Crate 3 → get Key C
Key C → unlock Crate 2 → get the prize → win
```

Rules: `Attack` is the single context action (pick up a nearby key, use the carried key on a nearby locked crate, or collect the prize); carry at most one key; a wrong key is **not** consumed and gives simple feedback; opening a crate consumes the matching key and reveals its configured content; winning happens only when the player collects the configured `winItemId`.

## 1. Scope & Design Summary

**In scope**

- A `key-puzzle` variant of the `challenge` stage mode: engine schema, YAML authoring + load-time validation, deterministic headless rules, placeholder Canvas art with readable hints, stage registration in the Demo path, full test coverage, docs sync.
- New headless engine module `src/engine/keyChain.ts` mirroring `src/engine/healthCrates.ts` (small module constants + pure-ish rule helpers + per-tick update), driven from `src/engine/simulation.ts` per-mode dispatch.

**Out of scope**

- Final key/crate/prize art (placeholder Canvas primitives only, per the plan's "playable with placeholder art first").
- Any failure/defeat path: the stage has no HP, no enemies, no timer, and the chain is validated solvable at load — the only terminal outcome is a win (`{ kind: 'completed' }`), which reuses the existing challenge result handling (`enterStageWon`, stage-won screen, path progression).
- Multi-key carrying, key swapping, or player-initiated drop (see DECISION D2/D3 in §8).

**Assumed Phase 2–3 foundation (integration points).** This breakdown assumes the Phase 2 "challenge" mode foundation from `NEXT_ROUND_PLAN.md` (Claw Machine) and the Phase 3 Donut King stage exist. In the current tree, `src/engine/types.ts` defines `GameState = BrawlerGameState | DeliveryGameState` only, `src/engine/schemas.ts` defines `LevelDef = BrawlerLevelDef | DeliveryLevelDef` only, and `demoPath.levelIds` in `src/content/paths.ts` is still `[stage01Downtown.id]` (verified: no `challenge` mode exists yet — `grep -rn "challenge" src/ tests/` matches nothing). The integration points this feature hangs off are:

1. `src/engine/schemas.ts` — the `ChallengeLevelDef extends StageDef { mode: 'challenge'; challenge: ChallengeStageConfig }` branch of `LevelDef`, where `ChallengeStageConfig` is discriminated by `kind` (`'claw-machine' | 'donut-king'` so far). This feature adds the `'key-puzzle'` variant.
2. `src/engine/types.ts` — the challenge game-state branch (a `StageState`-based `mode: 'challenge'` state carrying kind-specific substate, analogous to how `DeliveryModeState` hangs off `DeliveryGameState.delivery` and owns `outcome: StageOutcome | undefined`).
3. `src/content/levels/stageConfig.ts` — the Phase 2 challenge YAML parse/validate entry point (same `load()` + per-field reader + stage-id error-message pattern as `parseStageDeliveryConfig`); this feature adds the key-puzzle branch.
4. `src/engine/simulation.ts` — the `challenge` branch of `createGameState` (line ~230, currently `if (level.mode === 'brawler') … else delivery`) and the mode dispatch in `stepSimulation` (line ~847, currently brawler pipeline vs `updateDelivery`).
5. `src/render/canvasRenderer.ts` — the `renderGame` challenge branch (line ~1169, currently `state.mode === 'brawler'` vs delivery) and the challenge HUD (Phase 2's counterpart to `drawHud`/`drawDeliveryHud`).
6. `src/main.ts` — the terminal-outcome routing block (lines ~170–196: brawler `stageCleared` → `enterStageWon`; delivery `state.delivery.outcome` → `enterStageFailed`/`enterStageWon`) gains/keeps the challenge branch; key-puzzle wins route through `enterStageWon` only.
7. `tests/content/content.test.ts` — the "validates level bounds…" loop (currently `if (level.mode === 'delivery') { … continue; } asBrawlerLevel(level); …`) must already handle `mode === 'challenge'` via the Phase 2 branch; this feature extends it with key-puzzle specifics.
8. `stage-09-claw-machine` and `stage-10-donut-king` registered in `LEVEL_REGISTRY` (`src/content/levels/index.ts`) with `demoPath.levelIds` ending at `stage-10-donut-king`; this feature appends `stage-11-key-chain` after it.

If the actual Phase 2 implementation named these differently, the task names below still hold — re-map the integration points before starting T1.

## 2. Affected Areas

| File/Path                                                                                                                                                                           | Change         | What changes                                                                                                                                                                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/engine/schemas.ts`                                                                                                                                                             | extend         | `KeyPuzzleStageConfig` (keys, crates with `lockId`/`requiredKeyId`/`contentId`, prize, `winItemId`); `ChallengeStageConfig` union gains `kind: 'key-puzzle'`                                                                                                                           |
| `src/engine/types.ts`                                                                                                                                                               | extend         | `KeyPuzzleItem`, `KeyPuzzleCrate`, `KeyPuzzleState` (keys, revealed items, crates, `carriedKeyId`, `winItemId`, `outcome`, wrong-key feedback fields); attached to the challenge mode state                                                                                            |
| `src/engine/keyChain.ts`                                                                                                                                                            | **new**        | Headless rule module (mirrors `src/engine/healthCrates.ts`): interact range/depth constants, `createKeyPuzzleState`, `resolveKeyPuzzleInteraction`, `updateKeyPuzzle`, pure `keyChainReachable(config)` validator helper                                                               |
| `src/engine/simulation.ts`                                                                                                                                                          | extend         | `createGameState` challenge branch initializes `keyPuzzle` substate; `stepSimulation` challenge dispatch runs `updateKeyPuzzle` + resolves the Attack edge (the edge is already detected in `updatePlayer` at line ~484: `input.attackPressed && player.attackCooldown <= 0`)          |
| `src/content/levels/stageConfig.ts`                                                                                                                                                 | extend         | Key-puzzle branch of the challenge YAML parser: `parseStageKeyPuzzleConfig(source, stageId, playfield?)` — unique IDs, playfield bounds, lock/key references, one content per container, chain reachability (calls `keyChainReachable`)                                                |
| `src/content/levels/stages/stage-11-key-chain/index.ts`                                                                                                                             | **new**        | Stage module (mirrors `stage-01-downtown/index.ts`): `mode: 'challenge'`, roster, `playfield: { ...PLAYFIELD }`, `playerStart` left side, layers/palette, loads sibling YAML via `?raw`                                                                                                |
| `src/content/levels/stages/stage-11-key-chain/keychain.yaml`                                                                                                                        | **new**        | Authored chain: `key-a` on the right (x ≈ 896); crates 1/3/2 (x ≈ 160/480/320) with locks and contents; prize + `winItemId`                                                                                                                                                            |
| `src/content/levels/index.ts`                                                                                                                                                       | extend         | `LEVEL_REGISTRY` gains `[stage11KeyChain.id]: stage11KeyChain`                                                                                                                                                                                                                         |
| `src/content/paths.ts`                                                                                                                                                              | extend         | `demoPath.levelIds` appends `stage11KeyChain.id` after `stage10DonutKing.id` (last Demo stage)                                                                                                                                                                                         |
| `src/render/canvasRenderer.ts`                                                                                                                                                      | extend         | Challenge/key-puzzle branch of `renderGame`: Y-sorted actors (`RenderActor[]` pattern at line ~1191) with key/crate/item kinds; `drawKeyChainItem`, `drawKeyCrate` (locked/opened + reveal), carried-key chip, "NEEDS KEY"/"OPENED" labels, wrong-key flash — all read-only from state |
| `src/engine/menu.ts` / `src/render/menuRenderer.ts`                                                                                                                                 | verify/adjust  | Win reuses `enterStageWon(flow, { kind: 'completed' })` (line 132) and the stage-won screen; verify the non-`race` outcome text path and `nextStageInPath` → "PATH COMPLETE" for the final Demo stage                                                                                  |
| `src/main.ts`                                                                                                                                                                       | verify/adjust  | Challenge terminal routing (lines ~170–196) handles the key-puzzle win → `enterStageWon`, state reset, input-tracker reset; no `enterStageFailed` path for this stage                                                                                                                  |
| `tests/engine/key-chain.test.ts`                                                                                                                                                    | **new**        | Rule unit tests, the exact A→1→B→3→C→2→prize route via `stepSimulation`, wrong-key/consume/drop/unopened/win-uniqueness, deterministic replay, keyboard/touch parity frames                                                                                                            |
| `tests/content/stage-config.test.ts`                                                                                                                                                | extend         | `parseStageKeyPuzzleConfig` happy path + every validation-failure case (mirrors the `parseStageDeliveryConfig validation errors` describe block)                                                                                                                                       |
| `tests/content/content.test.ts`                                                                                                                                                     | extend         | Design-values case for `stage-11-key-chain` (mode/kind, roster, start, every YAML value, chain references) + Demo path ordering assertion                                                                                                                                              |
| `tests/render/key-chain.test.ts`                                                                                                                                                    | **new**        | Proxy/mock-ctx rendering test (pattern from `tests/render/delivery.test.ts` `makeContext()`): hint text per phase, no hard-coded IDs, render does not mutate state                                                                                                                     |
| `tests/engine/menu.test.ts`                                                                                                                                                         | extend         | Key-puzzle win routes to `stageWon`; final Demo stage → "PATH COMPLETE" behavior                                                                                                                                                                                                       |
| `tests/input/touch.test.ts`                                                                                                                                                         | extend (small) | Attack button tap emits `attack: true` in `RawInput` (keyboard side already mapped: `KeyZ \|\| KeyJ` in `src/input/keyboard.ts` line 64)                                                                                                                                               |
| `README.md`, `docs/GDD.md`, `docs/ARCHITECTURE.md`, `docs/CONTRIBUTING.md`, `docs/NEXT_ROUND_PLAN.md`, `docs/ARTIST_HANDOFF.md`, `docs/LEVEL_PROMPTS.md`, `public/assets/README.md` | extend         | See §6                                                                                                                                                                                                                                                                                 |

## 3. Sub-features

**SF1 — Data model + YAML validation.** Authored chain described in `keychain.yaml` and parsed into `KeyPuzzleStageConfig` on load, with hard load-time validation: all item IDs (keys, crate contents, prize) unique in one namespace; crate/lock IDs unique; every `requiredKeyId` references an existing key; exactly one content item per container; `winItemId` references the prize; prize produced by exactly one crate and not placed as a ground key; every crate position inside the provided playfield; the configured chain can reach the prize (BFS from ground keys through "key opens crate → crate reveals content"). _Acceptance:_ `parseStageKeyPuzzleConfig` throws stage-ID-named errors for each violation above; the authored `stage-11-key-chain` YAML parses and passes; `keyChainReachable` is unit-tested on reachable/unreachable/cyclic configs.

**SF2 — Key pickup & carry rule.** On an Attack edge (`attackPressed && attackCooldown <= 0`, the same edge `updatePlayer` already uses for punches) the player interacts with the **nearest** eligible object in range (horizontal + lane range mirroring the brawler attack box, tie-broken by ID for determinism). If a ground key is nearest and the player carries nothing, the key is picked up. At most one key is ever carried (`carriedKeyId: string | null`). _Acceptance:_ picking up the only ground key sets `carriedKeyId` and removes it from `keys`; attacking a ground key while carrying changes nothing; the carried key is the one picked up, tracked by ID, and never duplicated.

**SF3 — Crate open/consume logic.** If a locked crate is nearest: with the matching carried key, the crate opens, the key is consumed, and the crate's configured content item appears at the crate's position (with a short reveal timer, mirroring `HEALTH_CRATE_REVEAL_SECONDS` usage). With a non-matching key, nothing is consumed and a wrong-key feedback window starts (renderer-visible flash; no HP/score impact). Opening an already-opened crate does nothing. _Acceptance:_ the matching-key open consumes exactly one key and reveals exactly the configured `contentId` once; wrong-key attempts leave `carriedKeyId`, crate `opened`, and item lists unchanged while setting the feedback field; re-attacking an opened crate is a no-op.

**SF4 — Win condition.** Collecting the revealed `winItemId` item is the only terminal event: it sets `outcome = { kind: 'completed' }` on the key-puzzle substate (the "set once on the terminal tick" pattern of `DeliveryModeState.outcome`). Picking up any key, opening any crate — including the last crate — does not set the outcome. _Acceptance:_ in the exact route, `outcome` is `undefined` through Crate 2 opening and becomes `{ kind: 'completed' }` only on the prize-collect tick; the menu routes the win to `stageWon` and the Demo path completes ("PATH COMPLETE" as the final Demo stage).

**SF5 — Hints/feedback rendering (read-only).** Placeholder Canvas art: distinct key vs prize item sprites, locked crate (lock mark + "NEEDS KEY"), opened crate (open box + reveal sparkle + "OPENED"), carried-key indicator (HUD chip and/or over-head icon showing the carried key ID from state), wrong-key flash driven by `wrongKeyTimer`/`lastWrongLockId`. No renderer code references `crate-1`, `key-b`, or any other concrete ID — all visuals derive from generic state (`opened`, `carriedKeyId`, timers, IDs displayed as data). _Acceptance:_ render tests show phase-appropriate hint text; changing an authored ID changes the rendered label (data-driven proof); `renderGame` on a key-puzzle state deep-equals the pre-render state snapshot (read-only rule).

**SF6 — Stage registration & Demo path.** `stage-11-key-chain` registered in `LEVEL_REGISTRY` and appended to `demoPath.levelIds` after `stage-10-donut-king`; content tests validate the stage's design values and the path order. _Acceptance:_ `stagesForPath(GAME_CONTENT, 'demo')` ends with `stage-11-key-chain`; `createGameState(GAME_CONTENT, { levelId: 'stage-11-key-chain' })` boots and steps cleanly (the "boots and steps simulation cleanly" content test pattern).

## 4. Ordered Task List

Each task leaves `npm run check` green and is individually committable (commit subjects in §7).

**T1 — Key-puzzle schema, state types, reachability helper (S, depends: —)**

- What: add `KeyPuzzleStageConfig` to `src/engine/schemas.ts` and the `'key-puzzle'` variant of `ChallengeStageConfig`; add `KeyPuzzleItem`, `KeyPuzzleCrate`, `KeyPuzzleState` to `src/engine/types.ts` and attach `keyPuzzle` to the challenge mode state; create `src/engine/keyChain.ts` with module constants (`KEY_CHAIN_INTERACT_RANGE_X = 28`, `KEY_CHAIN_DEPTH_TOLERANCE = 14`, `KEY_CHAIN_WRONG_KEY_FEEDBACK_SECONDS = 0.3`, `KEY_CHAIN_REVEAL_SECONDS = 0.8` — values mirroring `PLAYER_CONFIG.attackRangeX`/`attackDepthTolerance` and `healthCrates.ts`'s reveal pattern, pending DECISION D1/D5) plus the pure `keyChainReachable(config): boolean` (BFS from ground keys: a ground key is reachable; a crate is openable iff its `requiredKeyId` is reachable; its `contentId` becomes reachable when opened).
- Files: `src/engine/schemas.ts`, `src/engine/types.ts`, `src/engine/keyChain.ts`.
- Tests: create `tests/engine/key-chain.test.ts` with `keyChainReachable` cases (authored-style reachable chain; unreachable prize; cycle that never yields the prize; prize produced by zero crates → false).
- Docs: none yet (architecture note lands in T9).

**T2 — YAML parsing + load-time validation (M, depends: T1)**

- What: extend `src/content/levels/stageConfig.ts` with the key-puzzle branch of the challenge parser — `parseStageKeyPuzzleConfig(source: string, stageId: string, playfield?: DeliveryPlayfield): KeyPuzzleStageConfig` following `parseStageDeliveryConfig`'s exact pattern (js-yaml `load`, `isRecord` mapping check, `readFiniteNumber` readers, one shared `seenIds` Set across keys/crates/locks/content, playfield bounds checks, stage-ID-named error messages). Validate: non-empty `keys`; non-empty `crates`; each crate has `id` + `lockId` (locks unique) + `requiredKeyId` referencing an existing key + exactly one `contentId`; `prize.id === winItemId`; the prize is produced by exactly one crate and is not a ground key; no content ID produced by two crates (DECISION D7: enforce one producer per content ID); every `x`/`y` inside the provided playfield; `keyChainReachable(config) === true` (error names the unreachable stage ID).
- Files: `src/content/levels/stageConfig.ts` (imports `keyChainReachable` from `src/engine/keyChain.ts`).
- Tests: `tests/content/stage-config.test.ts` — happy path (authored chain parses to the expected config) plus one rejection case per validation in §5.7.
- Docs: none yet.

**T3 — Engine rules: carry, interact, open, consume, win (M, depends: T1)**

- What: in `src/engine/keyChain.ts` add `createKeyPuzzleState(config: KeyPuzzleStageConfig): KeyPuzzleState` (keys from config on the ground; crates locked; no items; `carriedKeyId: null`; `outcome: undefined`); `resolveKeyPuzzleInteraction(state: KeyPuzzleState, player: Player, input: InputFrame): void` implementing the single-nearest-object rule (candidates: ground keys when `carriedKeyId === null`, locked crates when carrying, revealed items always; in range = `|dx| <= KEY_CHAIN_INTERACT_RANGE_X && |dy| <= KEY_CHAIN_DEPTH_TOLERANCE`; nearest by `Math.hypot(dx, dy)`, tie-break by ID; effects per SF2–SF4: pickup / wrong-key feedback / matching-key open + consume + reveal + spawn / prize collect → `outcome = { kind: 'completed' }`); `updateKeyPuzzle(state: KeyPuzzleState, dt: number): void` (decay `wrongKeyTimer` and crate `revealTimer`, clamp at 0; no-op after `outcome` is set).
- Files: `src/engine/keyChain.ts`.
- Tests: `tests/engine/key-chain.test.ts` — hand-built-state rule tests (setup pattern from `tests/engine/health-crates.test.ts`): pickup, no pickup while carrying, matching-key open + consume + reveal, wrong-key not consumed + feedback set, re-attack on opened crate no-op, prize collect sets outcome, non-prize item collect does not, `updateKeyPuzzle` timer decay and terminal no-op.
- Docs: none yet.

**T4 — Simulation wiring (M, depends: T3)**

- What: in `src/engine/simulation.ts`, extend the challenge branch of `createGameState` to call `createKeyPuzzleState(level.challenge …)` for `kind: 'key-puzzle'` (keys spawn at authored absolute positions, clamped to the playfield the way `spawnHealthCrates` clamps at line ~353), and extend `stepSimulation`'s challenge dispatch to run `updateKeyPuzzle(state, dt)` plus `resolveKeyPuzzleInteraction` on the Attack edge — the edge is available because `updatePlayer` (line ~484) already starts the attack animation when `input.attackPressed && player.attackCooldown <= 0`; the key-puzzle resolution reuses that edge on the same tick (player still plays the punch animation for readability; no damage, no enemies exist in this stage).
- Files: `src/engine/simulation.ts` (imports from `./keyChain`).
- Tests: `tests/engine/key-chain.test.ts` — the **exact route test** through `createGameState(GAME_CONTENT, { levelId: 'stage-11-key-chain' })` + `stepSimulation(state, input, FIXED_DT, GAME_CONTENT)` (see §5.1) and the **deterministic replay** test (§5.9).
- Docs: none yet.

**T5 — Stage-11 content, registry, Demo path (S/M, depends: T2)**

- What: create `src/content/levels/stages/stage-11-key-chain/`: `index.ts` (mirrors `stage-01-downtown/index.ts`: `mode: 'challenge'` with the key-puzzle config, `playfield: { ...PLAYFIELD }`, `playerStart: { x: 68, y: 174 }` on the left, `availableCharacterIds` per DECISION D8, layers + `fallbackPalette` — procedural placeholder per DECISION D8) and `keychain.yaml` (authored chain, §1). Register in `LEVEL_REGISTRY` (`src/content/levels/index.ts`) and append to `demoPath.levelIds` after `stage10DonutKing.id` in `src/content/paths.ts` (do not touch `DEFAULT_LEVEL_ID`/`DEFAULT_PATH_ID` — Demo is not the default path).
- Files: the two stage files, `src/content/levels/index.ts`, `src/content/paths.ts`.
- Tests: `tests/content/content.test.ts` — new "configures the Key-Chain stage per the Phase 4 design" case (mode, kind, roster, player start left / key-a right, every crate/lock/key/content value, `winItemId`, positions inside playfield, reachability true) and extend the initial-paths case to assert Demo order `… → stage-10-donut-king → stage-11-key-chain`.
- Docs: none yet (docs land in T9 so the stage ships with its documentation).

**T6 — Renderer: placeholder art + hints (M, depends: T4)**

- What: in `src/render/canvasRenderer.ts`, add the key-puzzle branch to `renderGame` (alongside the brawler/delivery branches): build the Y-sorted `RenderActor[]` (player + `keys` + revealed `items` + `crates`) and draw with new `drawKeyCrate(ctx, crate, cameraX)` (locked: box + lock mark + "LOCKED" label; opened: open box + "OPENED" label, reveal sparkle while `revealTimer > 0`; wrong-key flash overlay when `state.keyPuzzle.lastWrongLockId === crate.lockId && wrongKeyTimer > 0`) and `drawKeyChainItem(ctx, item, cameraX, isPrize)` (small ring-and-bit key vs distinct star/crown prize — Canvas primitives, `imageSmoothingEnabled` pixel style); extend the challenge HUD with a carried-key chip (`CARRYING <id>` or `HANDS EMPTY`) — every string derived from state fields, zero literal crate/key IDs.
- Files: `src/render/canvasRenderer.ts`.
- Tests: `tests/render/key-chain.test.ts` — `makeContext()` mock-canvas pattern from `tests/render/delivery.test.ts`: render fresh state (locked label present, no "OPENED"), mid-route state (chip shows carried ID; opened crate labeled), wrong-key state (flash color present), win state; assert the rendered label contains the carried ID string when the config uses a different ID (data-driven, not hard-coded); snapshot state before/after `renderGame` and deep-equal it (read-only rule).
- Docs: none yet.

**T7 — Win routing: main.ts + menu (S, depends: T4)**

- What: verify/extend the terminal-outcome block in `src/main.ts` (lines ~170–196) so the challenge state's key-puzzle `outcome` routes to `enterStageWon(menuFlow, outcome)` with state null + `inputTracker.reset()` (key-puzzle has no `timed-out`/defeat variant, so no `enterStageFailed` path); verify `src/render/menuRenderer.ts`'s stage-won text for the non-`race` `completed` outcome and `nextStageInPath`-driven "next stage" vs "PATH COMPLETE" (stage-11 is the final Demo stage → "PATH COMPLETE - RETURNING TO TITLE").
- Files: `src/main.ts` (adjust only if the Phase 2 challenge routing doesn't already cover `key-puzzle`), `src/engine/menu.ts` only if text changes.
- Tests: `tests/engine/menu.test.ts` — `enterStageWon(flow, { kind: 'completed' })` from stage-11 lands on `stageWon`; `advanceMenuFlow` after `STAGE_WON_TICKS` returns to title with the default path (final-stage behavior); `nextStageInPath(GAME_CONTENT, 'demo', 'stage-11-key-chain')` is `undefined`.
- Docs: none yet.

**T8 — Keyboard/touch parity (S, depends: T4)**

- What: no engine change — both adapters emit `RawInput.attack`, which `InputTracker` (src/engine/input.ts) turns into the `attackPressed` edge the key-puzzle rule consumes. Add/verify coverage that the touch Attack button produces the same `RawInput` as keyboard `KeyZ`/`KeyJ` (`src/input/keyboard.ts` line 64) so the context action behaves identically.
- Files: `tests/input/touch.test.ts` (extend).
- Tests: touch-core case: pressing the Attack rect → `read()` yields `attack: true`; paired engine case: the same `InputFrame` (built from `createEmptyRawInput()` via `InputTracker`) triggers the identical pickup as the keyboard-mapped frame in the route test.
- Docs: add the manual keyboard+touch playtest line to the T9 doc pass (shared checklist: "Manually play each Demo stage with keyboard and touch").

**T9 — Documentation sync (S, depends: T5–T8)**

- What: update the docs in §6 in one pass so every changed behavior/workflow is reflected and cross-links stay accurate (AGENTS.md rule 7).
- Files: `README.md`, `docs/GDD.md`, `docs/ARCHITECTURE.md`, `docs/CONTRIBUTING.md`, `docs/NEXT_ROUND_PLAN.md`, `docs/ARTIST_HANDOFF.md`, `docs/LEVEL_PROMPTS.md`, `public/assets/README.md`.
- Tests: n/a (covered by `npm run check`).

## 5. Test Plan

All new engine tests live under `tests/engine/` (`tests/engine/key-chain.test.ts`), content tests extend `tests/content/stage-config.test.ts` and `tests/content/content.test.ts`, render tests follow the `tests/render/` mock-ctx pattern, and menu tests extend `tests/engine/menu.test.ts`. Use the established fixtures: `createGameState(GAME_CONTENT, { levelId })`, `asBrawlerState`-style narrowing guards, `new InputTracker().update(createEmptyRawInput())`, and `stepSimulation(state, input, FIXED_DT, GAME_CONTENT)` (`FIXED_DT = 1/60` from `src/engine/constants.ts`). Direct position sets (`state.player.x = …`) are the established test pattern (see `tests/engine/health-crates.test.ts` setup).

### 5.1 The exact route test (mandatory)

Fresh start → A → crate 1 → B → crate 3 → C → crate 2 → prize → win, via `createGameState` + `stepSimulation` on `stage-11-key-chain` (note the crate order is 1 → 3 → 2, **not** numeric):

1. `const state = createGameState(GAME_CONTENT, { levelId: 'stage-11-key-chain' })`; assert: `keyPuzzle.keys` = `[key-a]` at the right-side authored position (x > player start x), `keyPuzzle.items` = `[]`, all three crates `opened: false`, `carriedKeyId === null`, `outcome === undefined`, `winItemId === 'gazette-crown'`.
2. Place the player at key-a; one `attackPressed` frame → `carriedKeyId === 'key-a'`, `keys` = `[]`, `outcome === undefined`.
3. Place the player at crate-1; one `attackPressed` frame → `crate-1.opened === true`, `revealTimer > 0`, `carriedKeyId === null`, `items` contains exactly `key-b` at crate-1's x/y.
4. One more `attackPressed` frame (key-b revealed at the player's feet) → `carriedKeyId === 'key-b'`.
5. Place the player at crate-3; attack frame → crate-3 opens, `key-c` revealed; next attack frame → `carriedKeyId === 'key-c'`.
6. Place the player at crate-2; attack frame → crate-2 opens, `gazette-crown` revealed; `outcome` still `undefined`.
7. One final `attackPressed` frame → `outcome` deep-equals `{ kind: 'completed' }`; the prize item is removed from `items`.
8. Assert post-terminal: further `stepSimulation` frames do not mutate key-puzzle state (outcome stable, no double-collect), and the route took exactly the expected number of attack frames (no wasted frames).

### 5.2 Pickup / carry behavior

- Picking up the only ground key sets `carriedKeyId` and removes the item from `keys` (covered by 5.1 step 2).
- **Carry limit:** hand-build two ground keys, pick up key-a, then attack key-b's position → `keys` still contains key-b, `carriedKeyId` remains `'key-a'` (no swap, no pickup).
- Attacking empty ground (no interactable in range) leaves the key-puzzle substate byte-identical.

### 5.3 Crate open / consume behavior

- Matching-key open consumes exactly the matching key (carried → null) and reveals exactly one item, the configured `contentId`, at the crate's position (5.1 steps 3/5/6).
- Re-attacking an opened crate is a no-op: `opened` stays true, no second item is revealed, no key is consumed, `revealTimer` is not reset.
- Opening a crate with the matching key while another crate is also in range opens only the **nearest** one (distance rule; tie-break by ID).

### 5.4 Wrong-key feedback (key NOT consumed)

- Carry key-b, attack crate-1 (requires key-a): crate-1 stays `opened: false`, `carriedKeyId` is still `'key-b'` (not consumed), `wrongKeyTimer === KEY_CHAIN_WRONG_KEY_FEEDBACK_SECONDS`, `lastWrongLockId === crate-1.lockId`.
- `updateKeyPuzzle(state, dt)` decays `wrongKeyTimer` to 0 (and clears the flash); no HP, score, or item change occurs from a wrong-key attempt.
- A second wrong-key attempt re-arms the timer (feedback is per-attempt, not latched).

### 5.5 Unopened crates

- A crate the player never interacts with stays `opened: false` and its `contentId` never appears in `items` (assert after a full route that skips a crate — e.g., a variant run where the player never visits crate-3: `key-c` and everything downstream absent, `outcome` undefined).
- Renderer side: locked crates render the "LOCKED"/"NEEDS KEY" hint from `opened === false` alone (5.11).

### 5.6 Win condition uniqueness

- Collecting key-b or key-c (5.1 steps 4/5) never sets `outcome`.
- Opening crate-2 (the final crate) does not win — only collecting the revealed `winItemId` does (5.1 step 7).
- After the terminal tick, `outcome` remains `{ kind: 'completed' }` and no further interaction mutates state (5.1 step 8).
- Menu: the win routes to `stageWon` (T7 test); stage-11 as final Demo stage → "PATH COMPLETE".

### 5.7 Chain-reachability validation failures (`parseStageKeyPuzzleConfig`)

One rejection case each (each error message must include the stage ID, mirroring `parseStageDeliveryConfig`'s errors):

1. Crate `requiredKeyId` references a key that exists nowhere.
2. `winItemId` / prize produced by **zero** crates (prize nowhere in any `contentId`).
3. Prize also listed as a ground entry in `keys:`.
4. Duplicate IDs across the shared namespace (a crate reusing a key ID; two crates with the same ID; two locks with the same `lockId`).
5. A crate entry carrying two content definitions (extra/second content field → "one content item per container" error).
6. Chain unreachable from any ground key (e.g., the only ground key opens a crate revealing a key needed by… a crate that reveals nothing useful — prize locked behind a key that is only ever revealed by a crate requiring that same key: cycle).
7. A key required by **two** crates (if DECISION D7 lands on "at most one lock per key").
8. Any key/crate `x`/`y` outside the provided playfield (`PLAYFIELD` bounds).
9. `prize.id !== winItemId`.
10. Empty `keys:` or empty `crates:` lists; unparseable YAML; non-mapping YAML (baseline parse errors).

### 5.8 Content registry tests (`tests/content/content.test.ts`)

- Stage design-values case: `stage-11-key-chain` in `GAME_CONTENT` has `mode: 'challenge'`, `kind: 'key-puzzle'`, authored roster, `playerStart` inside the playfield and **left** of key-a's position (the "carry it back" layout), every key/crate/prize value matching `keychain.yaml`, all positions inside `playfield`, `keyChainReachable(config) === true`.
- Path order: `demoPath.levelIds` equals `[stage-01-downtown, stage-09-claw-machine, stage-10-donut-king, stage-11-key-chain]`; `stagesForPath(GAME_CONTENT, 'demo')` resolves all four; no duplicate stage in the path (existing invariant test).
- `createGameState(GAME_CONTENT, { levelId: 'stage-11-key-chain' })` boots; stepping 600 ticks with empty input leaves the state stable (no drift, no random consumption — the key chain must not use `nextRandom`).

### 5.9 Deterministic replay

- Run the §5.1 route script twice from two fresh `createGameState` calls with the same `randomSeed`; deep-equal the full `keyPuzzle` substate after each corresponding tick (crate `opened` flags, item positions, `carriedKeyId`, timers, `outcome` tick number) — identical.
- Run the same script with `content` omitted from `stepSimulation` vs provided: identical result (the substate must be self-contained, mirroring the `RivalRider` "pure function of state alone" design note in `src/engine/types.ts`).
- Interact tie-break: two interactables at equal distance resolve to the lexicographically smaller ID on every run (no array-order dependence).

### 5.10 Keyboard/touch parity

- Engine level: the route test consumes `RawInput` only, so it is adapter-agnostic by construction; add an explicit paired assertion that an `InputFrame` built from `{ attack: true }` (keyboard `KeyZ`/`KeyJ` mapping, `src/input/keyboard.ts` line 64) and from a touch Attack-button tap (core state machine, `src/input/touch.ts`) produce the same pickup outcome on the same state.
- Extend `tests/input/touch.test.ts`: Attack rect tap → `attack: true` in the emitted `RawInput` (and the edge is a single rising edge via `InputTracker`, so a held button does not re-trigger the context action).
- Manual (recorded in T9 docs): play stage-11 with keyboard and with the touch overlay; both perform pickup/unlock/collect; note results in the doc's playtest note per repo convention.

### 5.11 Renderer tests (`tests/render/key-chain.test.ts`)

- Fresh state: locked-crate hint text ("LOCKED" / "NEEDS KEY") recorded by the mock ctx; no "OPENED" text; carried chip shows the empty-carry string.
- Mid-route: chip text contains the carried key ID from state; opened crate shows "OPENED"; revealed item rendered at the crate position.
- Wrong-key frame: flash color/rect present only while `wrongKeyTimer > 0`.
- Data-driven proof: build two configs differing only in an ID and assert the rendered label follows the ID (catches any hard-coded `crate-1`/`key-b` string).
- Read-only rule: `JSON`-deep snapshot of `GameState` before `renderGame` equals it after.
- Existing suite regression: `tests/engine/simulation.test.ts`, `tests/engine/health-crates.test.ts`, `tests/engine/menu.test.ts`, `tests/content/content.test.ts`, and brawler/delivery render tests all pass unchanged (the brawler and delivery branches are untouched).

## 6. Doc Updates

| Doc                       | Section                                                                                                    | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `README.md`               | "Controls (Prototype)" + the mode-specific paragraphs below the table                                      | New row: "Pick up / unlock / collect (key-chain Demo stage) — `Z` or `J` (touch `A`), context action nearest the player"; short paragraph: the key-chain Demo stage uses Attack as the context action (pick up key / open crate / collect prize), carry at most one key, wrong key not consumed; note Demo path order now ends with the key-chain stage                                                                                                                         |
| `docs/GDD.md`             | "Milestones"                                                                                               | Extend the milestone covering the Demo challenge stages (Phase 2–4; add `M2.8` if Phases 2–3 introduced it) to list `stage-11-key-chain`: data-described key/lock/crate chain, Attack-as-context-action, single carried key, prize-only win condition, load-time chain-reachability validation, placeholder art + hints                                                                                                                                                         |
| `docs/ARCHITECTURE.md`    | "Stage Modes: Brawler and Delivery" (rename to cover challenge) and "Data-Driven Content & Asset Fallback" | Challenge-mode paragraph: `ChallengeStageConfig` discriminant incl. `kind: 'key-puzzle'`; `KeyPuzzleState` shape; `stepSimulation` dispatch to `updateKeyPuzzle` + Attack-edge resolution (nearest-object rule, range constants in `src/engine/keyChain.ts`, carry limit, wrong-key feedback, consumption, reveal, terminal `outcome`); content bullet: `keychain.yaml` fields, `parseStageKeyPuzzleConfig` validation list, and `keyChainReachable` reachability check at load |
| `docs/CONTRIBUTING.md`    | Challenge-stage guide (Phase 2's "Add a Challenge Stage" section, alongside "Add a Delivery Stage")        | Key-puzzle variant: `keychain.yaml` reference (keys/crates/lockId/requiredKeyId/contentId/prize/winItemId), required validations (unique IDs, lock/key references, one content per container, exactly-one prize producer, chain reachability), authored-chain tips (place the first key on the far side so the player carries it back), and the test checklist (exact-route test §5.1, wrong-key, determinism, render hint, menu win routing)                                   |
| `docs/NEXT_ROUND_PLAN.md` | "Phase 4 — Key-Chain Puzzle"                                                                               | Mark the phase implemented: status line with branch name, note any deviations from the task breakdown (e.g., adopted interact radius, DECISION outcomes)                                                                                                                                                                                                                                                                                                                        |
| `docs/ARTIST_HANDOFF.md`  | Levels table                                                                                               | `stage-11-key-chain` row: placeholder Canvas art in use; final-art slots (key sprite, crate locked/opened, prize) when commissioned                                                                                                                                                                                                                                                                                                                                             |
| `docs/LEVEL_PROMPTS.md`   | Stage briefs                                                                                               | Key-chain stage brief (reuse or new parallax per DECISION D8; prop/pickup prompts for key/crate/prize)                                                                                                                                                                                                                                                                                                                                                                          |
| `public/assets/README.md` | Stage folder layout                                                                                        | `stages/stage-11-key-chain/` entry (or note that the stage ships procedural-only with optional layer drop-in)                                                                                                                                                                                                                                                                                                                                                                   |

Keep every cross-link above accurate per AGENTS.md rule 7; `docs/SPRITE_SPEC.md` and `docs/CHARACTER_PROMPTS.md` need no change (no new character, no sheet-based art yet).

## 7. Branch & Commit Structure

Branch: `feat/key-chain-puzzle` off `main` (after the Phase 3 branch is merged, per the shared checklist's "keep each phase in a separate branch/PR").

Run the full suite (`npm run check` — typecheck, ESLint, Prettier check, all Vitest tests, production build) **before every commit below** and commit only when it is green with zero errors and no skipped tests (AGENTS.md rule 6).

| #   | Commit                                                                            | Tasks |
| --- | --------------------------------------------------------------------------------- | ----- |
| 1   | `feat(engine): define key-puzzle challenge schema and state types`                | T1    |
| 2   | `feat(content): parse and validate key-puzzle stage YAML with chain reachability` | T2    |
| 3   | `feat(engine): add key carry, crate unlock, and prize collection rules`           | T3    |
| 4   | `feat(engine): wire key-puzzle into game creation and simulation dispatch`        | T4    |
| 5   | `feat(content): register stage-11-key-chain in the Demo path`                     | T5    |
| 6   | `feat(render): draw key-chain placeholder art and state-driven hints`             | T6    |
| 7   | `feat(menu): route key-puzzle wins through the stage-won flow`                    | T7    |
| 8   | `test(input): verify attack-edge keyboard/touch parity for context actions`       | T8    |
| 9   | `docs: document the key-chain stage, challenge mode, and contributor guide`       | T9    |

Ordering guarantees: commits 1–4 touch engine/content only (no stage registered yet, so `GAME_CONTENT` is unchanged and all existing tests pass); commit 5 registers the stage while the renderer branch (commit 6) already exists in the working branch only if T6 lands first — to keep commit 5 independently green on its own, T6 must either be included in commit 5's branch state or T5 must register the stage after T6. **Resolution:** land T6 before T5 in practice (swap 5 and 6), or combine T5+T6 into one commit; the table order is the authoring order, the branch history must satisfy "each prefix of the history passes `npm run check`".

## 8. Risks & Open Questions

**Risks**

1. **Phase 2–3 foundation is assumed, not verified.** The current tree has no `challenge` mode (`GameState` is brawler/delivery only; `demoPath` still holds just `stage-01-downtown`). Every integration point in §1 must be confirmed against the merged Phase 2/3 code before T1 starts; naming/shape drift there re-maps T1/T4/T5/T7 (mitigation: all key-puzzle logic is isolated in `src/engine/keyChain.ts` + the key-puzzle config variant, so drift is localized to wiring).
2. **Existing content-test fall-through.** `tests/content/content.test.ts`'s "validates level bounds…" loop calls `asBrawlerLevel(level)` for any non-delivery level; if the Phase 2 challenge branch wasn't added there, registering stage-11 breaks it. Verify as part of T5 (the assumed-world claim in §1.7).
3. **Attack double-duty feel.** The context action reuses the brawler punch: `attackDuration 0.22s` + `attackCooldown 0.12s` (`PLAYER_CONFIG`) throttles pickup→walk→unlock chains and the punch animation may read as "hitting" crates. Playtest; see DECISION D5.
4. **Nearest-object ambiguity.** A revealed item spawns at the opening crate's position, exactly where the player stands to open it — the next interact must resolve to the new item deterministically (nearest-by-distance + ID tie-break handles it, but the radius values must make "nearest" unambiguous at 28u/14u).
5. **No failure path at all.** The stage cannot be lost (validated-solvable chain, no HP/timer). Confirm this is intended for a Demo challenge (the Phase 2 `challenge-failed` outcome path stays unused by this stage); if a soft fail (e.g., timer) is wanted later, the `StageOutcome` + `enterStageFailed` plumbing already exists.

**DECISION NEEDED**

- **D1 — Interact radius & trigger window:** proposed `KEY_CHAIN_INTERACT_RANGE_X = 28` / `KEY_CHAIN_DEPTH_TOLERANCE = 14` (mirroring `PLAYER_CONFIG.attackRangeX`/`attackDepthTolerance`) with resolution on the `attackPressed` edge + `attackCooldown <= 0` (reusing `updatePlayer`'s edge). Alternative: resolve during the attack's active window (`attackActiveStart..attackActiveEnd`) like brawler hits. Confirm before T1.
- **D2 — Priority when several interactables are in range:** proposed single nearest by `hypot(dx, dy)`, tie-break by lexicographic ID; no "hands full" swap (attacking a ground key while carrying is a no-op — optionally show a "hands full" hint, wording per D4). Confirm.
- **D3 — Player-initiated drop:** the plan's "pickup/drop/consume" tests read as "drop" = content item dropping out of an opened crate; there is no authored drop **action**. Proposed: no drop action (the carried key is consumed only by its matching crate). Reserve `special` (`C`/`L`) as a future drop hook. Confirm.
- **D4 — Hint text wording:** proposed HUD chip `CARRYING <keyId>` / `HANDS EMPTY`; crate labels `LOCKED · NEEDS KEY` → `OPENED`; wrong-key flash only (no text). Strings must fit the 320×224 HUD at 7–8px monospace. Confirm wording.
- **D5 — Attack cooldown for key-puzzle:** keep the character's `attackCooldown` (0.12s) or shorten it (e.g., 0.08s) for snappier puzzle pacing, and whether the punch animation is required for readability or a shorter "interact" pose is wanted. Confirm after playtest.
- **D6 — Uncollected keys/crates at win:** proposed — nothing special: the terminal tick ends the stage, `main.ts` nulls the state, and a fresh retry re-spawns everything from YAML (the "solvable from a fresh start" acceptance criterion). No persistence, no cleanup beyond state disposal. Confirm.
- **D7 — Validation strictness:** proposed — enforce (a) at most one crate per `requiredKeyId`, and (b) exactly one producer per content ID (including the prize), making every valid chain a strict single path. Relaxing (b) would allow branch chains the reachability test must then generalize. Confirm.
- **D8 — Stage art & roster:** proposed — procedural placeholder Canvas art only (no parallax files, like the delivery stages' empty-layers approach) with `availableCharacterIds` limited to the brawler heroes (e.g., `['lars', 'street-hero']`) for the Demo. Alternative: reuse the Downtown parallax layer URLs for a cheap finished look. Confirm.
