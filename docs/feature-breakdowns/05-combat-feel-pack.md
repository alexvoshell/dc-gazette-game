# 05 — Arcade Combat Feel Pack: Development Breakdown

**Feature:** Feature 5 — Arcade Combat Feel Pack (GDD M1)
**Design source:** [docs/NEW_FEATURES_PLAN.md](../NEW_FEATURES_PLAN.md), section "Feature 5 — Arcade Combat Feel Pack (GDD M1)"
**Working branch:** `feature/combat-feel` (per the NEW_FEATURES_PLAN feature table)
**Canvas/tick:** 320×224 virtual canvas, fixed `FIXED_DT = 1/60` (`src/engine/constants.ts`), deterministic tick-based simulation only.

---

## 1. Scope & Design Summary

Make brawler combat read like an 80s beat-'em-up: a 3-hit jab chain, a one-per-jump aerial kick, a forward dash on the existing `special` input, enemy knockdowns with a new `knocked-down` state, and ~0.5 s player i-frames — while staying fully deterministic and reusing existing animation sheets (no new art in v1).

Current state (verified in this repo):

- Combat is single-attack-with-cooldown: `updatePlayer` (`src/engine/simulation.ts`, ~L435) starts an attack on `input.attackPressed && player.attackCooldown <= 0`; the attack ends at `def.primaryAttack.duration` and sets `attackCooldown`/`attackHasHit=false`.
- Hit detection lives in `src/engine/combat.ts`: `boxesOverlap2D5`, `getPlayerAttackBox`/`getEnemyAttackBox`, `isPlayerAttackActive` (all driven by `state === 'attack'` + `stateTimer` inside `[activeStart, activeEnd]`).
- `resolveCombat` (`src/engine/simulation.ts`, ~L700) applies player damage/knockback once per attack (`player.attackHasHit`), handles enemy→player damage with the existing `player.invulnTimer <= 0` guard, and triggers `hitstopTimer`/`combatHitCount`/shake.
- `special` input already exists end-to-end: `RawInput.special` (`src/engine/types.ts`), rising edge `specialPressed` computed by `InputTracker.update` (`src/engine/input.ts`), keyboard `C`/`L` (`src/input/keyboard.ts`), touch latch (`src/input/touch.ts`). It is **not consumed by the brawler simulation** today (only by `src/engine/menu.ts` back-navigation), so the dash can use it without input changes.
- Player invulnerable blink already exists in the renderer: `drawPlayer` (`src/render/canvasRenderer.ts`, ~L288) skips drawing when `player.invulnTimer > 0 && Math.floor(invulnTimer * 18) % 2 === 0`. `PLAYER_CONFIG.invulnDuration` is currently `0.65` (`src/engine/constants.ts`).
- `AnimationMapDef.clips` is `Record<ActorState, AnimationClip>` (`src/engine/schemas.ts`, ~L305), and `resolveSpriteFrame` (`src/render/spriteSheet.ts`) indexes it by `state` — so widening `ActorState` requires clips for the new states in every map (only `standard64` exists today, `src/render/animationMaps/standard64.ts`).
- `docs/SPRITE_SPEC.md` already reserves rows 6–10 of the standard sheet for M1 (`attack2`, `attack3`, `jump_attack`, `special`, `knockdown`); those rows are **not drawn into any delivered sheet yet**, so v1 visuals must map to existing rows.

Out of scope (v1, per design): grab/throw, air combo cancels/juggling, per-enemy stagger variants, any new sheet art.

Key architectural consequences (decided here, see §8 for open items):

- Add **two new `ActorState` values**: `'dash'` (player) and `'knocked-down'` (enemy). This ripples into `AnimationMapDef.clips` (compile-time enforced) and `resolveSpriteFrame` callers.
- Knockdown is driven by an optional `knockdown` flag on `AttackSpec` (plus optional `launchVz`), so any future attack can opt in without engine changes.
- All new timing lives in `src/engine/constants.ts` as named blocks (not scattered literals), and all windows are measured in `stateTimer`/timers in **seconds** (equivalent to ticks × `FIXED_DT`; see §8 hitstop note).

## 2. Affected Areas

| File/Path                                                                               | Change (new/extend/adjust) | What changes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------------------------------------------------------------------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/engine/types.ts`                                                                   | extend                     | `ActorState` gains `'dash'` and `'knocked-down'`. `Player` gains `comboIndex`, `comboWindowTimer`, `airAttackUsed`, `dashCooldown`. `Enemy` gains `invulnTimer` (get-up invulnerability). `BrawlerGameState` gains `dashHitIds: string[]` (per-dash multi-hit dedupe).                                                                                                                                                                                                                                                                                                                                                                                                  |
| `src/engine/constants.ts`                                                               | extend / adjust            | New blocks: `COMBO` (window seconds, per-hit fallbacks), `AIR_KICK` (aerial spec), `DASH` (speed, duration, i-frame tail, cooldown, rangeX, damage, knockbackX), `KNOCKDOWN` (duration ≈1.2, getUpInvuln ≈0.4). Adjust `PLAYER_CONFIG.invulnDuration` 0.65 → 0.5.                                                                                                                                                                                                                                                                                                                                                                                                       |
| `src/engine/schemas.ts`                                                                 | extend                     | `AttackSpec` gains optional `launchVz?: number` and `knockdown?: boolean`. `CharacterDef` gains optional `combo?: { windowSeconds: number; hits: [AttackSpec, AttackSpec] }` (hit 1 remains `primaryAttack`). `EnemyDef` gains optional `knockdownImmune?: boolean`.                                                                                                                                                                                                                                                                                                                                                                                                    |
| `src/engine/combat.ts`                                                                  | extend                     | New: spec selector `activePlayerAttack(player, def)` (returns the `AttackSpec` for the current `comboIndex`); `getPlayerAerialAttackBox(player, spec)` (down-forward box at current `z`); `getDashAttackBox(player, spec)` (forward box during `'dash'`); invulnerability helper for enemy get-up window. Existing `boxesOverlap2D5`/hurt-box helpers unchanged.                                                                                                                                                                                                                                                                                                        |
| `src/engine/simulation.ts`                                                              | extend                     | `createPlayer`/`createEnemy`: initialize new fields. `updatePlayer` (~L435): combo-chain start, `comboWindowTimer` countdown + reset rules, aerial kick start, `airAttackUsed` reset on landing, landing recovery, dash start/update/end + i-frames. `updateEnemy` (~L595): `'knocked-down'` branch (no action, get-up transition, `invulnTimer` decay). `resolveCombat` (~L700): use `activePlayerAttack` spec (damage/range/knockback/hitstun per hit), aerial + dash boxes, dash multi-hit with `dashHitIds`, knockdown transition on `spec.knockdown && !def.knockdownImmune`, skip player damage when `enemy.invulnTimer > 0`, combo reset when the player is hit. |
| `src/engine/input.ts`                                                                   | none                       | `specialPressed` edge already exists; no change.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `src/content/characters/lars.ts`, `commando.ts`, `gwen.ts`, `gabe.ts`, `street-hero.ts` | extend                     | Author `combo` timing data (window + hit 2/3 `AttackSpec`s) per character; hit 3 carries `knockdown: true` and a small `launchVz`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `src/content/enemies/maduro.ts`                                                         | adjust                     | `knockdownImmune: true` (boss exception, documented).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `src/render/animationMaps/standard64.ts`                                                | extend                     | Add clips for the two new states, mapped onto **existing** rows as placeholders: `dash: { row: 3, ... }` (attack row), `knocked-down: { row: 5, frames: 1, ... }` (defeated/flat row). Reserved rows 6–10 stay documented.                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `src/render/canvasRenderer.ts`                                                          | extend (read-only)         | `drawHud` (~L558) or floating label near the player: combo counter `x2`/`x3` when `player.comboIndex >= 1`. `drawEnemy` (~L382): toppled pose during `'knocked-down'` (rotate toward ground by `stateTimer` progress — mirrors the existing `defeated` rotation at ~L415). `drawPlayer` (~L288): dash visual (reuse attack row; optional procedural motion streak in the fallback path, mirroring `drawPlayerWave` (~L352) precedent) and kick visual (attack row at height). Hitbox overlay (H toggle, ~L1221) picks up the new attack boxes automatically if driven by the combat helpers.                                                                            |
| `tests/engine/combo.test.ts`                                                            | new                        | Combo window edges, chaining, whiff reset, hit-3 launch/knockdown.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `tests/engine/jump-kick.test.ts`                                                        | new                        | Single air attack per jump, landing recovery, aerial box at height.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `tests/engine/dash.test.ts`                                                             | new                        | Dash i-frame window + tail, multi-hit, once-per-enemy-per-dash, cooldown.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `tests/engine/knockdown.test.ts`                                                        | new                        | Knockdown → get-up transition, invulnerability window, maduro immunity.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `tests/engine/simulation.test.ts`                                                       | extend                     | Player i-frame overlap (~0.5 s), existing jump/attack/pause cases still green.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `tests/engine/combat.test.ts`                                                           | extend                     | Aerial and dash attack box geometry/active windows.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `tests/content/content.test.ts`                                                         | extend                     | Validate `combo` windows (`activeStart <= activeEnd <= duration`, window > 0, hit 3 `knockdown`), `knockdownImmune` type, maduro flagged immune.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `docs/GDD.md`, `docs/ARCHITECTURE.md`, `README.md`, `docs/SPRITE_SPEC.md`               | adjust                     | See §6.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

## 3. Sub-features

### SF-1 — Three-hit jab combo (5.1)

**Description:** `Attack` chains hit 1 → hit 2 → hit 3 when the next press lands inside the combo window, measured from the end of the previous hit's active frames. Each hit uses its own `AttackSpec` (hit 1 = existing `primaryAttack`; hits 2–3 from `CharacterDef.combo.hits`). Hit 3 applies long hitstun, a small upward `vz` (`launchVz`), and `knockdown: true`.

**Acceptance criteria**

- Press `Attack` while `state === 'attack'` and `stateTimer` is in `[activeEnd, activeEnd + windowSeconds]` for the current hit, with `comboIndex < 2`: the next hit starts immediately with that hit's spec (no cooldown wait).
- A press after `activeEnd + windowSeconds` (or after the attack fully ended past the window) performs a **new** single attack: `comboIndex` resets to 0.
- Combo resets to 0 on: out-of-range whiff (attack ended with `attackHasHit === false`), the player being hit (`'hurt'`), and window expiry.
- Each hit deals its own damage/range/knockback/hitstun; `state.combatHitCount` increments per landed hit (existing field, reused for SFX).
- Hit 3's spec has `knockdown: true` + `launchVz > 0`; a landed hit 3 on a non-immune enemy transitions it to `'knocked-down'` (see SF-4) after the brief stagger.

### SF-2 — Jump kick (5.2)

**Description:** `Attack` while airborne (`z > 0`, not attacking) performs one aerial kick per jump: a down-forward hitbox at the player's current height. `airAttackUsed` is reset on landing; a short landing recovery follows a used air attack. No air juggling/cancels.

**Acceptance criteria**

- `attackPressed` while `z > 0` and `state !== 'attack'` and `!airAttackUsed`: start the aerial attack (state `'attack'`, spec from `AIR_KICK` config), set `airAttackUsed = true`.
- A second `attackPressed` while airborne and `airAttackUsed === true` is ignored.
- Landing (`z` returns to 0) resets `airAttackUsed`; if the kick was used, landing applies a short recovery (small `attackCooldown`, per `AIR_KICK.landingRecoverySeconds`).
- Aerial attack box is down-forward at current `z` (per `AIR_KICK.rangeX`/`hitboxHeight`/`depthTolerance`) and hits grounded enemies when the player is low enough; enemy hurtbox overlap rules (`boxesOverlap2D5`) are unchanged.

### SF-3 — Dash attack (5.3)

**Description:** `special` performs a forward dash: fixed speed for ≈0.22 s, i-frames for the dash duration plus a short tail, hits every enemy in the path (small knockback, `knockdown` on the dash spec), ≈0.8 s cooldown, direction = facing in v1.

**Acceptance criteria**

- `specialPressed` when grounded (`z === 0`), not attacking/dashing/hurt, and `dashCooldown <= 0`: `state = 'dash'`, `stateTimer = 0`, move at `DASH.speedX * facing`, `dashCooldown = DASH.cooldownSeconds` (≈0.8, starts at dash start).
- Player is invulnerable to enemy attacks (and projectiles, via the same `invulnTimer` guard used in `resolveCombat`/`updateEnemyProjectiles`) while dashing and for `DASH.iFrameTailSeconds` after.
- During `'dash'`, the dash attack box overlaps enemies each tick; each enemy is hit **at most once per dash** (deduped via `BrawlerGameState.dashHitIds`), with `DASH.damage` and small `DASH.knockbackX`, and the dash spec's `knockdown` flag applies (SF-4).
- After `DASH.durationSeconds`, the player returns to `'idle'`/`'walk'`; `special` during cooldown does nothing.

### SF-4 — Enemy knockdown (5.4)

**Description:** Hits flagged `knockdown` put the enemy into a new `'knocked-down'` `ActorState`: toppled ≈1.2 s, invulnerable, cannot act; gets up with ≈0.4 s invulnerability. Bosses (`maduro`) are knockdown-immune in v1 — documented exception via `EnemyDef.knockdownImmune`.

**Acceptance criteria**

- A landed knockdown hit on a non-immune enemy sets `state = 'knocked-down'`, `stateTimer = 0`, horizontal `vx = knockback`, and `vz = launchVz` if specified (brief hop while toppling; z physics unchanged).
- While `'knocked-down'`: `updateEnemy` takes no action (no attack, no movement beyond topple friction), the enemy is excluded from player-hit damage until get-up completes, and `getEnemyAttackBox` returns no active box.
- After `KNOCKDOWN.durationSeconds` (≈1.2): `state = 'idle'`, `stateTimer = 0`, `Enemy.invulnTimer = KNOCKDOWN.getUpInvulnSeconds` (≈0.4); `resolveCombat` deals no damage to the enemy while `invulnTimer > 0`; `invulnTimer` decays in `updateEnemy`.
- `maduro` (and any `knockdownImmune: true` def) stays in the normal `'hurt'` flow on a knockdown hit; behavior documented as a v1 exception.

### SF-5 — Player i-frames (5.5)

**Description:** After being hit, the player is invulnerable ≈0.5 s with a blink, reusing the existing `Player.invulnTimer` field — no state shape change.

**Acceptance criteria**

- `PLAYER_CONFIG.invulnDuration` (and characters using it) changes 0.65 → ≈0.5 s; `resolveCombat`'s existing `player.invulnTimer <= 0` guard is the only mechanic involved.
- The existing blink in `drawPlayer` (frame-skipping at ~18 Hz) is preserved; no renderer state change.
- A second enemy hit within the window deals 0 damage; hits after expiry deal damage normally.

### SF-6 — HUD combo counter

**Description:** Shows `x2`/`x3` near the player while a combo is active, driven by `player.comboIndex` (renderer reads state only).

**Acceptance criteria**

- `x2` appears after hit 2 lands, `x3` after hit 3; counter clears when the combo resets (whiff, window expiry, or player hurt).
- Drawn in `src/render/canvasRenderer.ts` (floating label near the player or HUD block) with zero `GameState` mutation; not shown in delivery mode (brawler-only).
- Readable at 320×224 scale (bold monospace, consistent with `drawHud` styling).

### SF-7 — Per-character combo data (schemas extension)

**Description:** Combo timing lives on `CharacterDef.combo` so characters feel different; validated in content tests.

**Acceptance criteria**

- `CharacterDef.combo?: { windowSeconds: number; hits: [AttackSpec, AttackSpec] }`; each `AttackSpec` has valid windows (`activeStart <= activeEnd <= duration`), positive damage/range, and hit 3 carries `knockdown: true` + small `launchVz`.
- All five characters (`lars`, `commando`, `gwen`, `gabe`, `street-hero`) get authored values with distinct-feel timings.
- `tests/content/content.test.ts` validates the new fields for every character (and `knockdownImmune` for every enemy), extending the existing per-character attack-window checks (~L94–125).

## 4. Ordered Task List

Each task is individually committable with `npm run check` green (typecheck, lint, format, all Vitest suites, build).

### T1 — Actor-state, schema, and constant groundwork (types only, no behavior)

- **What:** Add `'dash'` and `'knocked-down'` to `ActorState` (`src/engine/types.ts`). Add the new `Player` fields (`comboIndex`, `comboWindowTimer`, `airAttackUsed`, `dashCooldown`), `Enemy.invulnTimer`, and `BrawlerGameState.dashHitIds`, initialized in `createPlayer`/`createEnemy` (`src/engine/simulation.ts`). Extend `AttackSpec` (`launchVz?`, `knockdown?`), `CharacterDef` (`combo?`), `EnemyDef` (`knockdownImmune?`) in `src/engine/schemas.ts`. Add `COMBO`, `AIR_KICK`, `DASH`, `KNOCKDOWN` blocks to `src/engine/constants.ts` (values per §8 defaults). Add `dash`/`knocked-down` clips to `standard64` (`src/render/animationMaps/standard64.ts`) mapped to existing rows 3 and 5, keeping the `Record<ActorState, AnimationClip>` exhaustive.
- **Files:** `src/engine/types.ts`, `src/engine/constants.ts`, `src/engine/schemas.ts`, `src/engine/simulation.ts` (initializers only), `src/render/animationMaps/standard64.ts`.
- **Tests:** existing suites pass unchanged; add `tests/content/content.test.ts` checks that the new optional fields, when present, are well-formed.
- **Docs:** none yet (mechanics not active).
- **Size:** M. **Depends on:** —.

### T2 — Enemy knockdown state machine

- **What:** In `updateEnemy` (`src/engine/simulation.ts`), add the `'knocked-down'` branch: no action, friction on `vx`, z physics, get-up at `KNOCKDOWN.durationSeconds` → `'idle'` with `Enemy.invulnTimer = KNOCKDOWN.getUpInvulnSeconds`; decay `invulnTimer` every tick. In `resolveCombat`, (a) skip player damage when `enemy.invulnTimer > 0`, and (b) on a landed player hit with `spec.knockdown === true && !enemyDef.knockdownImmune`, transition to `'knocked-down'` (with `launchVz`) instead of `'hurt'` — the flag exists from T1; first real triggers land in T4/T5.
- **Files:** `src/engine/simulation.ts`.
- **Tests:** new `tests/engine/knockdown.test.ts` (forced-state transition + invuln window, maduro immunity by setting state via a knockdown spec against `maduro`).
- **Size:** M. **Depends on:** T1.

### T3 — Three-hit jab combo

- **What:** In `updatePlayer`, on `attackPressed`: if current attack is in its chainable window (`state === 'attack'`, `stateTimer >= activeEnd`, `stateTimer <= activeEnd + comboWindowSeconds`, `comboIndex < 2`) → start the next combo hit (`comboIndex += 1`); otherwise start a fresh attack (`comboIndex = 0`). When an attack completes, if `comboIndex < 2` and the hit landed or is chainable, arm `comboWindowTimer = windowSeconds - (duration - activeEnd)` (remaining window across recovery); countdown it in non-attack/non-hurt states; reset `comboIndex = 0` on whiff end, on player being hit, and on expiry. Add `activePlayerAttack(player, def)` to `src/engine/combat.ts` and use it in `resolveCombat` for box geometry, damage, knockback, and (new) per-hit hitstun semantics via the hit spec's `duration`/`knockbackX`. Keep `attackHasHit` per-hit (reset on each chain step).
- **Files:** `src/engine/simulation.ts`, `src/engine/combat.ts`.
- **Tests:** new `tests/engine/combo.test.ts` (window open/closed edges in ticks, chain across hits 1→2→3, whiff reset, hurt reset, hit 3 launch + knockdown flag, per-hit damage). Extend `tests/engine/simulation.test.ts` attack case expectations if hit-count semantics shift.
- **Size:** L. **Depends on:** T2.

### T4 — Jump kick

- **What:** In `updatePlayer`, when `attackPressed && z > 0 && state !== 'attack' && !airAttackUsed`: start the aerial attack with the `AIR_KICK` spec and set `airAttackUsed = true`. In the landing branch (existing z-physics section), reset `airAttackUsed`; if the kick was used, apply `AIR_KICK.landingRecoverySeconds` to `attackCooldown`. Add `getPlayerAerialAttackBox(player, spec)` to `src/engine/combat.ts` (down-forward box at current `z`) and have `resolveCombat` use it when the player attack is airborne, falling back to `getPlayerAttackBox` on the ground.
- **Files:** `src/engine/simulation.ts`, `src/engine/combat.ts`, `src/engine/constants.ts` (if values land here).
- **Tests:** new `tests/engine/jump-kick.test.ts` (single air attack per jump, second press ignored, flag reset on landing, recovery, aerial box hits a grounded enemy at low `z` and misses at high `z`). Extend `tests/engine/combat.test.ts` (aerial box geometry/active window).
- **Size:** M. **Depends on:** T3 (attack-start path and spec selection).

### T5 — Dash attack

- **What:** In `updatePlayer`, on `specialPressed` when grounded/idle/walk with `dashCooldown <= 0`: `state = 'dash'`, `stateTimer = 0`, `dashCooldown = DASH.cooldownSeconds`, and set i-frames (see §8 decision: default = `invulnTimer = max(invulnTimer, DASH.durationSeconds + DASH.iFrameTailSeconds)` so the existing blink + guards apply). While `'dash'`: `x += DASH.speedX * facing * dt`, no lane input, end at `DASH.durationSeconds` → `'idle'`/`'walk'`. Add `getDashAttackBox(player, spec)` to `src/engine/combat.ts`; in `resolveCombat`, during `'dash'` check the box against every non-defeated enemy, skipping any id already in `state.dashHitIds` (add hit ids as the dash progresses; reset the list at dash start). Dash hits use `DASH.damage`/`DASH.knockbackX` and carry `knockdown: true` (via T2 transition).
- **Files:** `src/engine/simulation.ts`, `src/engine/combat.ts`.
- **Tests:** new `tests/engine/dash.test.ts` (i-frame window + tail vs an enemy attack, multi-hit on two enemies, once-per-enemy-per-dash, cooldown blocks re-dash, facing direction).
- **Size:** M. **Depends on:** T2, T3 (spec/box patterns).

### T6 — Player i-frame tuning

- **What:** Change `PLAYER_CONFIG.invulnDuration` from `0.65` to `0.5` (`src/engine/constants.ts`); verify characters using the shared constant (e.g., `lars.ts`) inherit it and that `drawPlayer`'s existing blink (no change) still reads. No engine logic change — the guard in `resolveCombat` already uses `player.invulnTimer`.
- **Files:** `src/engine/constants.ts` (and any character def that hard-codes 0.65 — audit `src/content/characters/*.ts`).
- **Tests:** extend `tests/engine/simulation.test.ts`: two enemy hits 0.3 s apart deal one instance of damage; a hit 0.6 s later deals damage.
- **Size:** S. **Depends on:** T1.

### T7 — Per-character combo data + boss exception

- **What:** Author `combo` on all five character defs in `src/content/characters/` (distinct windows/feel per character; hit 3: `knockdown: true`, small `launchVz`, long hitstun via longer `hurtDuration`-equivalent on the hit spec's knockback/damage). Set `knockdownImmune: true` on `src/content/enemies/maduro.ts`.
- **Files:** `src/content/characters/{lars,commando,gwen,gabe,street-hero}.ts`, `src/content/enemies/maduro.ts`.
- **Tests:** extend `tests/content/content.test.ts` (combo window validity per character; hit 3 knockdown; maduro immune; non-boss enemies not flagged).
- **Size:** M. **Depends on:** T3 (fields meaningful).

### T8 — Renderer: combo counter, knockdown, kick, dash visuals (read-only)

- **What:** In `src/render/canvasRenderer.ts`: (a) combo counter — floating `x2`/`x3` label near the player when `player.comboIndex >= 1` (or HUD block), brawler mode only; (b) `drawEnemy` — toppled pose during `'knocked-down'` (progression of a ground rotation keyed on `stateTimer / KNOCKDOWN.durationSeconds`, mirroring the existing `defeated` rotation) and no action visuals while down; (c) `drawPlayer` — dash visual reusing the attack row (sheet path is automatic via the new `dash` clip; add a small procedural motion streak in the fallback path, following the `drawPlayerWave` precedent) and the aerial kick rendered by the standard `'attack'` clip at height; (d) ensure the H hitbox overlay shows aerial/dash boxes via the new combat helpers. Zero `GameState` mutation.
- **Files:** `src/render/canvasRenderer.ts`.
- **Tests:** no new engine tests (renderer is untestable headless); verify via existing build + manual play.
- **Size:** M. **Depends on:** T3, T4, T5.

### T9 — Docs sync

- **What:** Update `docs/GDD.md` (M1 status note), `docs/ARCHITECTURE.md` (combat section), `README.md` (controls), `docs/SPRITE_SPEC.md` (no-new-art note) per §6.
- **Files:** docs only.
- **Tests:** `npm run check` (docs don't break the build; keep cross-links valid).
- **Size:** S. **Depends on:** T1–T8.

## 5. Test Plan

All tests use the existing patterns: `createGameState(GAME_CONTENT, { … })` + `InputTracker` edge frames + `stepSimulation(state, frame, FIXED_DT, GAME_CONTENT)`, or the `dt = 0` freeze trick from `tests/engine/commando-wave.test.ts` to hold a `stateTimer` at an exact moment. New engine tests live under `tests/engine/`; content validation extends `tests/content/content.test.ts`.

**Combo window edges (`tests/engine/combo.test.ts`)**

- Press Attack → hit 1 lands. Re-press exactly at `activeEnd` (tick boundary, frozen with `dt = 0`) → hit 2 starts (window open at edge).
- Re-press at `activeEnd + windowSeconds + FIXED_DT` → no chain; a fresh single attack starts (window closed just past edge).
- Full chain 1→2→3 with per-hit damage assertions (hit 3's distinct `damage`/`knockbackX` visible in enemy `hp`/`vx`), `state.combatHitCount === 3`.
- Combo reset on out-of-range whiff: hit 1 misses (enemy out of range) → `comboIndex === 0` after the attack ends; a later press cannot chain to hit 2.
- Combo reset when the player is hit: chain to hit 2, let an enemy land a hit, then press → single attack only.
- Hit 3 on a non-immune enemy: enemy ends `'knocked-down'` with `vz > 0` on the transition tick.

**Jump kick (`tests/engine/jump-kick.test.ts`)**

- Jump, press Attack mid-air (`z > 0`): state `'attack'`, `airAttackUsed === true`; a second press while airborne is ignored (no state change, no second hit).
- Land → `airAttackUsed === false`; with landing recovery, `attackCooldown > 0` immediately after landing a used kick.
- Aerial box geometry: at low `z`, the down-forward box overlaps a same-lane grounded enemy's hurtbox (damage lands); at high `z` it does not (no damage).
- Air attack while `attackCooldown` logic is irrelevant: air kick is gated by `airAttackUsed`, not the ground cooldown (presses on the same jump never re-fire).

**Dash attack (`tests/engine/dash.test.ts`)**

- Dash start: `specialPressed` grounded with `dashCooldown <= 0` → `state === 'dash'`; player `x` moves `≈ DASH.speedX * duration` over the dash (deterministic delta within 1 tick tolerance).
- I-frames: an enemy attack box overlapping the player mid-dash and within `iFrameTailSeconds` after the dash deals 0 damage; an overlapping hit `iFrameTailSeconds + FIXED_DT` later deals damage.
- Multi-hit: two enemies in the lane/path both take `DASH.damage` in one dash; each enemy is hit exactly once (`hp` drops once, not per tick).
- Cooldown: `specialPressed` 0.4 s after a dash is ignored; after 0.8 s it dashes again.
- Facing: dash with `facing === -1` moves left and the dash box projects left.

**Knockdown (`tests/engine/knockdown.test.ts`)**

- Enemy forced into `'knocked-down'` (or via a knockdown-spec hit): stays down for `KNOCKDOWN.durationSeconds` ticks (±1), cannot start an attack while down, and is invulnerable to player hits during the down phase and the 0.4 s get-up window (`hp` unchanged).
- Get-up: at the end of the down phase, `state === 'idle'`, `invulnTimer ≈ 0.4`; `invulnTimer` decays to 0 over subsequent ticks.
- Immunity: `maduro` hit with a `knockdown: true` spec stays in the normal `'hurt'` flow (state, not `'knocked-down'`), documented v1 exception.

**Player i-frames (`tests/engine/simulation.test.ts` extension)**

- Two enemy attacks landing 0.3 s apart: player `hp` drops once only; a third attack 0.6 s after the first drops `hp` again (0.5 s window boundary).
- Blink is renderer-side — assert only the `invulnTimer` value timeline (≈0.5 s decay), not pixels.

**Regression / determinism**

- All existing suites unchanged and green: `tests/engine/simulation.test.ts` (wave progression, jump physics, attack hit/miss, pause), `tests/engine/combat.test.ts`, `tests/engine/commando-wave.test.ts` (first-in-line targeting unaffected by combo/dash boxes — commando's magic wave is ground-only and still single-target).
- Determinism replay: run the same 600-tick input script (combo chain + jump kick + dash + knockdown) on two fresh states with the same seed; final states (positions, `hp`, `state`, `score`, `tick`) are identical.

## 6. Doc Updates

| Doc                         | Section                                                 | What                                                                                                                                                                                                                                                                                                                                                                                  |
| --------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/GDD.md`               | Milestones, M1 line (~L34)                              | Note the shipped v1 subset: 3-hit jab combo, jump kick, dash attack, enemy knockdowns, player i-frames; mark grab/throw as explicitly deferred (M1 stays unchecked or gains a partial annotation).                                                                                                                                                                                    |
| `docs/ARCHITECTURE.md`      | "Collision Model" (~L60) + new "Combat feel" subsection | Describe: combo window measured from `activeEnd` in seconds/stateTimer, `AttackSpec.knockdown`/`launchVz`, dash as an `ActorState` driven by `special`, `dashHitIds` per-dash dedupe, knockdown/get-up state machine, player i-frame reuse of `invulnTimer`, and that `special` now means dash in brawler stages (menu back-usage unchanged). Update the input pipeline diagram note. |
| `README.md`                 | "Controls (Prototype)" table (~L61)                     | `Special` row: `C` or `L` → "Dash attack (brawler stages) / menu back". Add rows or notes: Attack chains a 3-hit combo when pressed in the combo window; Attack while airborne performs a one-per-jump jump kick.                                                                                                                                                                     |
| `docs/SPRITE_SPEC.md`       | Reserved rows table (~L28)                              | Add a note: the v1 feel pack renders combos/kick/dash/knockdown from **existing** rows 3 (`attack`) and 5 (`defeated`) via `standard64` clip mapping; rows 6–10 remain reserved for M3 art and no new sheet art is required for v1.                                                                                                                                                   |
| `docs/NEW_FEATURES_PLAN.md` | Feature 5 table row                                     | Already links to this breakdown; optionally mark the breakdown as written (no structural change).                                                                                                                                                                                                                                                                                     |

## 7. Branch & Commit Structure

**Branch:** `feature/combat-feel` (off the current main branch; the NEW_FEATURES_PLAN table reserves this name).

Commit sequence (one commit per task; `npm run check` — typecheck, ESLint, Prettier check, full Vitest run, production build — green before and after each commit):

1. T1 → `feat(engine): extend actor states and combat schemas for feel pack`
2. T2 → `feat(engine): add enemy knockdown state with get-up invulnerability`
3. T3 → `feat(engine): implement 3-hit jab combo with per-hit attack specs`
4. T4 → `feat(engine): add single-use jump kick with landing recovery`
5. T5 → `feat(engine): add forward dash attack with i-frames and cooldown`
6. T6 → `feat(engine): tune player post-hit i-frames to 0.5s`
7. T7 → `feat(content): author per-character combo timings and maduro knockdown immunity`
8. T8 → `feat(render): add combo counter and knockdown/kick/dash visuals`
9. T9 → `docs: sync combat feel pack across GDD, architecture, README, and sprite spec`

## 8. Risks & Open Questions

**DECISION NEEDED**

1. **Exact combo window (seconds).** Design says "inside the combo window" without a value. Proposal: `COMBO.windowSeconds = 0.20` (12 ticks) from `activeEnd`; per-character overrides via `CharacterDef.combo.windowSeconds` (e.g., 0.18 for fast characters, 0.24 for lars's heavy punch). Confirm values before T3.
2. **How "heavy hits" are defined.** The design lists knockdown sources as "combo hit 3, dash, and heavy hits" — but the player has no heavy attack (one attack button; `special` is taken by dash). Options: (a) v1 knockdown sources = combo hit 3 + dash only, with `AttackSpec.knockdown` left available for a future heavy attack; (b) treat certain _enemy_ heavy attacks (e.g., gordo, 16 dmg / 0.5 s in `src/content/enemies/gordo.ts`) as knockdowns on the _player_ — but the design sentence says knockdown is an enemy state, so this contradicts. Recommendation: (a). Confirm before T2/T3.
3. **How the renderer picks kick/dash visuals.** Options: (a) map `dash`/`'attack'-while-airborne` to existing sheet row 3 (`attack`) via `standard64` clips — placeholder feel, zero new art (recommended, matches design's "mirror/scale existing attack-row frames"); (b) point at reserved rows 6–10 — unusable today because no delivered sheet draws those rows (frames would be transparent/empty). Confirm (a) for v1; M3 art swaps in rows 6–10 later.
4. **Does the dash hit the same enemy twice in one dash?** Proposal: no — once per enemy per dash, deduped via `BrawlerGameState.dashHitIds` ("hits every enemy in the path" reads as breadth, not repeated damage). Confirm before T5.
5. **Dash i-frame implementation.** Option A (recommended): set `invulnTimer = max(invulnTimer, dashDuration + tail)` at dash start — reuses the existing guard in `resolveCombat`/`updateEnemyProjectiles` and the existing blink, giving readable i-frames during the dash. Option B: a separate `dashTailTimer` field with an explicit invulnerability helper — cleaner separation but more surface. Confirm.

**Risks**

- **Hitstop eats input edges.** `stepSimulation` returns early while `hitstopTimer > 0` (`src/engine/simulation.ts`, ~L831), and `InputTracker` edges live for one frame — an Attack/Special press during the 5-tick hitstop is dropped, which is exactly when arcade players mash combos. Mitigation candidates (decide during T3): buffer the last pressed edge for a few ticks, or accept (matches current single-attack feel). Note: `state.tick` still advances during hitstop while `stateTimer` freezes, so combo windows measured in `stateTimer` (seconds) pause across hitstop — treat "ticks" in the design as "stateTimer seconds × 60" and document it.
- **`ActorState` widening ripples.** `AnimationMapDef.clips: Record<ActorState, AnimationClip>` makes `standard64` (any future map) compile-fail until `dash`/`knocked-down` clips exist — good (enforced), but every new sheet's map must keep them; the `RivalRider` in delivery mode also carries an `ActorState` (new states simply never used there).
- **Existing test expectations.** `tests/engine/simulation.test.ts` ("lands attacks, triggers hitstop…") and `commando-wave.test.ts` assume one hit per attack with `primaryAttack` specs; combo chaining must not change single-press behavior (hit 1 remains `primaryAttack`), or those assertions shift. Verify per-task, not at the end.
- **Knockdown near stage bounds.** Topple `vx` + `clamp()` at `playfield.minX/maxX` can visually pin a downed enemy at a wall; keep topple friction (`vx *= ~0.84`) from the hurt branch to settle fast.
- **Balance regression.** Combo hit 3 damage + knockdown may melt the current `ENEMY_CONFIG.maxHp: 60` enemies faster than wave pacing intends; playtest with the existing stage pools (`combat.yaml` per stage) and tune per-character values in T7 rather than engine constants.
- **Commando interaction.** `primaryAttack.targeting === 'first-in-line'` (magic wave) is a ground single-target attack; confirm dash/aerial/knockdown behavior composes sensibly with it (wave stays ground-only; dash multi-hits in line with `dashHitIds`).
