# Round Development Plan: Feature Breakdowns Index

**Status:** Features 1–4 from [NEXT_ROUND_PLAN.md](NEXT_ROUND_PLAN.md) are implemented in the current main working tree and covered by tests. Features 5–8 from [NEW_FEATURES_PLAN.md](NEW_FEATURES_PLAN.md) remain design and handoff documents only. This index keeps the completed work and future proposals together; the numbered breakdowns remain useful as implementation/design records.

## Feature list

| #   | Feature                       | Design source                | Breakdown                                                                                          | Branch                    | Size feel    |
| --- | ----------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------- | ------------ |
| 1   | URL access profiles           | NEXT_ROUND_PLAN, Phase 1     | [feature-breakdowns/01-access-profiles.md](feature-breakdowns/01-access-profiles.md)               | `feature/access-profiles` | Small        |
| 2   | Challenge mode + Claw Machine | NEXT_ROUND_PLAN, Phase 2     | [feature-breakdowns/02-challenge-claw-machine.md](feature-breakdowns/02-challenge-claw-machine.md) | `feature/challenge-claw`  | Medium       |
| 3   | Donut King of the Hill        | NEXT_ROUND_PLAN, Phase 3     | [feature-breakdowns/03-donut-king.md](feature-breakdowns/03-donut-king.md)                         | `feature/donut-king`      | Medium       |
| 4   | Key-Chain Puzzle              | NEXT_ROUND_PLAN, Phase 4     | [feature-breakdowns/04-key-chain.md](feature-breakdowns/04-key-chain.md)                           | `feature/key-chain`       | Medium       |
| 5   | Arcade Combat Feel Pack       | NEW_FEATURES_PLAN, Feature 5 | [feature-breakdowns/05-combat-feel-pack.md](feature-breakdowns/05-combat-feel-pack.md)             | `feature/combat-feel`     | Medium-Large |
| 6   | Wave Director & Street Chaos  | NEW_FEATURES_PLAN, Feature 6 | [feature-breakdowns/06-wave-director.md](feature-breakdowns/06-wave-director.md)                   | `feature/wave-director`   | Medium-Large |
| 7   | Local 2P Co-op Brawler        | NEW_FEATURES_PLAN, Feature 7 | [feature-breakdowns/07-local-coop.md](feature-breakdowns/07-local-coop.md)                         | `feature/local-coop`      | Large        |
| 8   | Gamepad Support               | NEW_FEATURES_PLAN, Feature 8 | [feature-breakdowns/08-gamepad.md](feature-breakdowns/08-gamepad.md)                               | `feature/gamepad`         | Small-Medium |

## Recommended build order

| Order | Feature (branch)                  | Why this order                                                                                      |
| ----- | --------------------------------- | --------------------------------------------------------------------------------------------------- |
| 1     | 1 — access profiles               | Foundation: `?profile=dev` makes every later Demo feature testable without shipping it publicly.    |
| 2     | 2 — challenge mode + Claw Machine | Establishes the third stage mode (types, dispatch, config pattern, result flow) that gates 3 and 4. |
| 3     | 3 — Donut King                    | First small stage on the new foundation.                                                            |
| 4     | 4 — Key-Chain Puzzle              | Second small stage on the new foundation; completes the Demo path.                                  |
| 5     | 5 — Combat Feel Pack              | Deepens brawler combat; sequential with 6 to keep `simulation.ts` churn in one feature at a time.   |
| 6     | 6 — Wave Director & Street Chaos  | Camera/wave/prop systems on top of stable combat.                                                   |
| 7     | 8 — Gamepad Support               | Small and independent; lands before co-op so co-op can be tested on pads.                           |
| 8     | 7 — Local 2P Co-op                | Largest system; builds on stable combat, wave flow, and the input-slot groundwork from 8.           |

Feature 8 is the only one freely reorderable — it touches no gameplay state.

## Cross-feature dependencies and integration notes

- **Phase 2 gates Phases 3–4.** The Donut King and Key-Chain breakdowns assume the `challenge` mode foundation (mode discriminant, `ChallengeGameState`, `parseStage*Config` pattern, challenge-failed `StageOutcome` variant, renderer dispatch). If Phase 2's shape decisions (§8 of [02](feature-breakdowns/02-challenge-claw-machine.md)) change, re-map the integration points in [03](feature-breakdowns/03-donut-king.md) and [04](feature-breakdowns/04-key-chain.md).
- **Demo-path regression landmine (all four Demo features).** `tests/content/content.test.ts` asserts the Demo path is exactly `[stage-01-downtown]` and has brawler-only loops; stages 09–11 must update those assertions atomically with registration (flagged in 02, 03, 04).
- **Feature 5 → Feature 6 ordering.** Both rework `src/engine/simulation.ts` (attack flow vs. wave flow). Doing Feature 5 first gives Feature 6 a stable, tested combat base; Feature 6's breakdown pins a no-zone regression baseline first for this reason.
- **Feature 8 → Feature 7.** Gamepad's pad-index → slot mapping (08, SF7) is what lets co-op inherit gamepad support; co-op's slot-aware input (07, SF1) is the slot model it plugs into. If co-op lands first, gamepad still works for solo (slot 0).
- **Type widening ripples.** Feature 5 adds `ActorState` values (`knocked-down`, dash) which force updates to every `animationMaps/standard64.ts` clip record; Feature 7 migrates the single `player` to `players[]` on brawler state. Both breakdowns phase these so `npm run check` stays green at every commit.
- **Shared rules unchanged.** Headless engine/content, read-only renderers, `RawInput` pipeline, tick-based determinism, `npm run check` before every commit, and manual keyboard **and** touch playtests per stage — see the shared checklist in [NEW_FEATURES_PLAN.md](NEW_FEATURES_PLAN.md).

## Top decisions to confirm before building (shortlist)

Each breakdown's §8 lists its full open-decision list. These are the cross-cutting ones worth confirming up front:

1. **Access-profile API shape (01):** make the profile a _required_ `createMenuFlow(content, profile)` parameter so no call site can silently run `default` (~30 test call sites updated), or optional with default.
2. **Challenge state shape + failed outcome (02/03/04):** nested `ChallengeGameState` mirroring `DeliveryModeState` (recommended) vs. flat `StageState` fields; plus the exact `StageOutcome` variant for challenge-fail.
3. **P2 keyboard layout (07):** arrows + `N`/`M` proposed; arrow keys are P1's today, so the plan makes them P2-exclusive in co-op mode (proven safe by a merge-equivalence test). Confirm preferred P2 letters.
4. **Knockdown sources (05):** no "heavy attack" exists in v1 — knockdowns come from combo hit 3 + dash, via a new `AttackSpec.knockdown` flag. Confirm.
5. **Wave-zone data shape + opt-in stages (06):** 1:1 zone↔wave mapping vs. free zone list; `cameraX` vs. `lockSpan` per zone; stage-01 + stage-02 opt in first, boss stage untouched.
6. **Gamepad merge precedence (08):** "latest edge wins" with `[gamepad, touch, keyboard]` tie-break; analog sticks in v1 or d-pad/cross only.
7. **Demo visibility assumption (01, from NEXT_ROUND_PLAN):** Demo stays hidden in `default`/`unlock`, visible in `dev` — the plan's stated assumption, still to confirm.

## How to use these docs

1. Start at order 1. Each breakdown is self-contained: scope → affected files → sub-features → ordered tasks (each with files, tests, docs, size, dependencies) → test plan → doc updates → branch/commit structure → risks.
2. One branch per feature; one conventional commit per task (or small task group); full `npm run check` green before every commit.
3. Manually play each affected stage with keyboard **and** touch before closing the branch; placeholder art is expected until M3.
4. As each phase's acceptance criteria (NEXT_ROUND_PLAN) are met, flip its status line in `NEXT_ROUND_PLAN.md` and update the GDD milestone status.

## Current Scope Note

The URL profiles and three Demo challenges are implemented. The later combat, wave-director, local co-op, and gamepad items are proposals only and should be picked up as separate work after review of this round.
