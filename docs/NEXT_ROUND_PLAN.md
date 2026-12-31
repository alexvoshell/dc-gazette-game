# Next Round: Access Profiles and Demo Challenges

**Status:** All four phases — 1 (access profiles), 2 (challenge foundation + claw machine), 3 (Donut King), and 4 (key-chain) — are implemented and verified in the main working tree. See the M2.8, M2.9, M2.10, and M2.11 milestones in [GDD.md](GDD.md).

**Companion docs:** [NEW_FEATURES_PLAN.md](NEW_FEATURES_PLAN.md) designs four additional features on top of this plan; [ROUND_DEV_PLAN.md](ROUND_DEV_PLAN.md) indexes the combined build order and the per-feature task breakdowns in `feature-breakdowns/`.

Build the work in order: access profiles first, then the three Demo challenge stages one at a time. The first challenge should establish the new stage-mode pattern; keep each later stage small and independently playable.

## Project Rules to Keep

- Keep `src/engine/` and `src/content/` headless. Read URL parameters in the browser entry point and pass a plain profile value into pure menu/access logic.
- Put authored stage layouts in data files and gameplay rules in deterministic engine code.
- Keep the renderer read-only and send inputs through `RawInput`.
- Add focused engine/content/menu/render tests and update the docs map when each phase ships.
- Make the challenge stages playable with placeholder art before starting final anime-inspired art.

## Phase 1 — URL-Selected Access Profiles

**Status: implemented.** `src/engine/access.ts` (pure headless policy), `createMenuFlow(content, profile)` menu enforcement, DEV marker on dev-profile menu screens, and the URL parsed once in `src/main.ts`. Tests: `tests/engine/access.test.ts`, `tests/content/access.test.ts`, plus the profile cases in `tests/engine/menu.test.ts` and the path/level-select render tests.

### Recommended URL

Use one query parameter: `?profile=default`, `?profile=unlock`, or `?profile=dev`. No parameter means `default`; unknown values also fall back to `default`. Keep the choice in the URL only for now, with no local-storage setting or account state.

### Recommended access rules

| Profile   | Paths and stages                                     | Characters                                                              |
| --------- | ---------------------------------------------------- | ----------------------------------------------------------------------- |
| `default` | Night Market and Paperboy paths                      | Respect each stage's existing `availableCharacterIds` roster            |
| `unlock`  | Night Market and Paperboy paths                      | Lars, Gwen, Gabe, and Commando can be selected on every available stage |
| `dev`     | Every registered path and its stages, including Demo | Every registered character                                              |

**Assumption to confirm during review:** Demo stays hidden in `default` and `unlock`, and is available in `dev`. This matches the request's two named public paths while reserving the Demo route for testing. If Demo should remain a public teaser, change the profile matrix before coding.

### Beginner task breakdown

1. **Define the pure policy.** Add a small access-profile module with a string union and functions that return visible paths, visible levels for a path, and available characters for a level. Use stable IDs (`night-market-campaign`, `paperboy`, `demo`; `lars`, `gwen`, `gabe`, `commando`), not display-name comparisons.
2. **Keep source content unchanged.** Apply the policy as a read-only view or explicit menu query. Do not mutate `GAME_CONTENT`, `PATH_REGISTRY`, or a stage's authored roster to simulate unlocking.
3. **Read the URL at startup.** Parse `URLSearchParams` at the browser boundary in `src/main.ts`; pass the resolved profile to menu initialization and transitions. The engine must not read `window` or `location`.
4. **Use the same policy everywhere.** Path select, level select, hero select, stage start validation, and progression must agree. A hidden stage or character must not be selectable by stale menu state.
5. **Show a lightweight dev cue.** In `dev`, show a small `DEV` marker on the menu so testers know the URL override worked. No profile picker is needed in this phase.
6. **Cover the matrix.** Add pure tests for missing/invalid URL values and profile rules; menu tests for visible paths, stage lists, all four unlocked characters, and normal single-character select skipping; content tests proving the registries remain unchanged.
7. **Document test URLs.** Add examples to the README and contributor docs. Include a note that URL profiles are convenience access modes, not secure authorization.

### Phase 1 acceptance

- `?profile=default` shows Night Market and Paperboy with their authored rosters.
- `?profile=unlock` shows those same paths and allows exactly Lars, Gwen, Gabe, or Commando on every stage in them.
- `?profile=dev` exposes Demo too, including all Demo stages added later, plus every registered character.
- Invalid profile values safely use `default`; menu flow and stage progression cannot escape the resolved profile.

## Phase 2 — Demo Challenge Stage Foundation and Claw Machine

**Status: implemented.** Third stage mode `challenge` (kind `claw-machine`) with `ChallengeLevelDef` / `ClawMachineConfig` schemas, `parseStageClawMachineConfig` load-time validation, the deterministic `updateClawMachine` phase machine (`src/engine/clawMachine.ts`), stage-09-claw-machine in the Demo path after Downtown, the challenge HUD and procedural cabinet art, the `challenge-failed` `StageOutcome` routed to the retry/back screen, and the menu-flow progression tests. Tests: `tests/engine/claw-machine.test.ts`, `tests/render/claw-machine.test.ts`, `tests/content/stage-config.test.ts`, plus the simulation, content, and menu-flow cases.

The current engine supports `brawler` and `delivery` stages. These challenges have their own objectives and should not be faked as enemy waves or paper delivery. Establish a small third `challenge` mode with a discriminated `challenge.kind`; put the reusable state, input dispatch, and result flow in place while implementing the Claw Machine. Avoid adding donut or key-puzzle rules until their own phases.

### Claw Machine design

- Add `stage-09-claw-machine` after Downtown in the Demo path.
- The player moves the claw carriage across the cabinet with the existing directional input (`moveX` / `moveY`). `Attack` starts one drop attempt; it does not damage anyone.
- Make the action readable: `ready → lowering → gripping → rising → result`. The object is caught only when the claw's ground position overlaps it at the grip moment.
- Use a small authored set of prize positions and three attempts. Catch any one prize to win; use all attempts without a catch to fail. No random win check, HP, enemies, or combat waves.
- Draw a simple cabinet interior, claw, and a few distinct placeholder objects. Keep x/y motion visibly related to the existing belt-scroller controls.

### Beginner task breakdown

1. Add the `challenge` level/state discriminant and update game creation, simulation dispatch, renderer dispatch, and menu result handling. Add a challenge-failed outcome that routes to the existing retry/back screen. Keep existing brawler and delivery types unchanged.
2. Add a `ClawMachineConfig` with bounds, prize IDs/positions, and attempt count. Parse and validate the config using the existing content-config pattern.
3. Implement a deterministic claw phase/timer and overlap check in a headless engine module. Clamp carriage movement to the machine bounds and consume exactly one attempt per attack edge.
4. Add HUD feedback for attempts and current claw phase, and terminal win/fail feedback that reuses the established menu flow.
5. Add the stage to the registry and Demo path in progression order; add validation for the config and stage roster.
6. Test bounds, input edge behavior, every phase transition, hit/miss, attempt exhaustion, deterministic replay, result screen, and that brawler/delivery tests still pass.

### Phase 2 acceptance

A player can line up the claw, choose when to drop, catch an object or miss, and finish within three attempts. Outcomes are deterministic for the same inputs. A miss-limit result offers retry/back. The stage is selectable in `dev` and follows Downtown in the Demo path.

## Phase 3 — Donut King of the Hill

**Status: implemented.** Second challenge sub-kind (`donut-king`) on the same foundation: `DonutKingConfig` schemas plus `parseStageDonutKingConfig` load-time validation, the deterministic `updateDonutKing` cumulative-possession module (`src/engine/donutKing.ts`) — holder tracking (`player` / `rival` / `ground`), edge- and cooldown-gated player snatch, no damage, one deterministic rival rider reusing `updateRider`, and immediate terminal on the target hold — stage-10-donut-king in the Demo path after the claw machine, the holder cue + dual hold-meter HUD, the `donut-king` `StageOutcome` (win → stage-won, rival-wins → retry/back screen), and the menu-flow rider-keep rule across rideable (delivery or challenge) routes. Tests: `tests/engine/donut-king.test.ts`, `tests/render/donut-king.test.ts`, plus the stage-config, content, simulation, and menu-flow cases.

### Recommendation on the win condition

Use **cumulative possession time**: the first rider to hold the donut for a total of **8 seconds** wins. Keep a rider's progress when the donut is stolen. This gives a clear objective, rewards repeated steals, and avoids a single last-second grab deciding the whole match. Tune the 8-second target after playtests.

An “whoever has it when the match timer ends” rule is marginally simpler, but it can reward running away or create a frustrating last-second swing. Continuous possession with a reset timer is also easy to implement, but repeated resets can make close matches drag. Cumulative time is the better first playable test.

### Design and tasks

1. Add `stage-10-donut-king` after the Claw Machine in the Demo path, using `challenge.kind: 'donut-king'`.
2. Start with one rival. Disable damage and health changes completely. Use the existing `Attack` action as a **snatch** only when the player is near the current carrier; it transfers the donut and never starts a punch. Give the rival a simple deterministic approach/steal policy.
3. Track holder (`player`, `rival`, or `ground`) and separate cumulative hold timers. End immediately when either timer reaches the target; expose both meters in the HUD.
4. Add tests for steal range, no-damage guarantee, ownership transfer, timer accumulation, persistence after losing the donut, ties only if a future time cap is added, and deterministic rival behavior.
5. Add placeholder donut/rival visuals and verify keyboard and touch Attack both perform the snatch.

### Phase 3 acceptance

The player can steal and defend the donut, no attack changes HP or causes defeat, possession meters tell the story clearly, and either rider can win through normal play.

## Phase 4 — Key-Chain Puzzle

**Status: implemented.** Third challenge sub-kind (`key-puzzle`) on the same foundation: the `KeyPuzzleStageConfig` schema plus `parseStageKeyPuzzleConfig` load-time validation (one shared ID namespace across keys, crate contents, locks, and the prize; one producer per content ID; the fixed-point `keyChainReachable` check that the chain reaches the prize), and the headless `updateKeyPuzzle` module (`src/engine/keyChain.ts`) — Attack as the same-tick context action (pick up a nearby key, use the carried key on a locked crate, or collect the revealed prize), the nearest eligible target in a 28 × 14 window by distance with a lexicographic ID tie-break, one carried key, a wrong key that is never consumed (0.3 s red flash), and crate opening that consumes the key and reveals its content for 0.8 s. stage-11-key-chain is the final Demo stage (the path is now four stages) with a sibling `keychain.yaml`; the player is a normal walking character reusing `updatePlayer`, the art is procedural (gold keys, locked/opened crates, crown prize) with a CARRYING / HANDS EMPTY HUD chip, and collecting the configured prize ends the stage as `completed` → stage-won (no failure path for this Demo stage). Breakdown decisions D1–D8 were adopted as proposed. Tests: `tests/engine/key-chain.test.ts` (including the exact A → crate 1 → B → crate 3 → C → crate 2 → prize route and deterministic replay), `tests/render/key-chain.test.ts`, plus the stage-config, content, simulation, menu-flow, and touch cases.

### Puzzle layout

Use data to describe keys, locked crates, contents, and the winning prize. The first authored chain is:

```text
Pick up Key A → unlock Crate 1 → get Key B
Key B → unlock Crate 3 → get Key C
Key C → unlock Crate 2 → get the prize → win
```

Place Key A on the right side of the stage so the player must carry it back to the crate sequence. Do not hard-code “crate 1” or “key B” checks in the renderer.

### Beginner task breakdown

1. Add `stage-11-key-chain` after Donut King in the Demo path, using `challenge.kind: 'key-puzzle'`.
2. Define YAML fields for key/object IDs, positions, required key IDs, lock IDs, container contents, and `winItemId`.
3. Reuse `Attack` as the context action: pick up a nearby key, use the carried key on a nearby locked crate, or collect the prize. Carry at most one key. A wrong key does not get consumed and gives simple feedback.
4. Opening a crate consumes the matching key and reveals its configured content. Winning happens when the player collects the configured prize item.
5. Validate unique IDs, valid lock/key references, one content item per container, and that the configured chain can reach the prize. Add a test for the exact A → crate 1 → B → crate 3 → C → crate 2 → prize route.
6. Add tests for pickup/drop/consume behavior, wrong-key feedback, unopened crates, win condition, deterministic replay, and keyboard/touch parity.
7. Use placeholder key/crate/prize art and clear on-screen hints for “carrying,” “needs key,” and “opened.”

### Phase 4 acceptance

The chain is solvable from a fresh start, each key is required by the intended lock, the prize is the only win condition, and a new beginner can understand the needed action from feedback without reading the YAML.

## Shared review checklist

- Keep each phase in a separate branch/PR or commit series; finish the profile phase before starting the stage-mode foundation.
- For each phase, update `README.md`, `docs/GDD.md`, `docs/ARCHITECTURE.md`, and the contributor map only where behavior or workflows changed.
- Add engine, content, menu, and renderer tests with each change; run `npm run check` before commit.
- Manually play each Demo stage with keyboard and touch. Use placeholder art to tune fun and difficulty before commissioning final visuals.
- Preserve the rule that renderers only read state and content/engine modules never access browser globals.
