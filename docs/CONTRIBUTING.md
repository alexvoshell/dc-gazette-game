# Contributing

Guide for developers and artists contributing to **DC Gazette Game**.

- Just dropping in art or previewing sprites? Jump to [Replace or Preview Existing Art](#replace-or-preview-existing-art).
- Adding new game content? Jump to [Add a Character](#add-a-character), [Add an Enemy](#add-an-enemy), [Add a Level](#add-a-level), [Add a Delivery Stage](#add-a-delivery-stage), or [Add a Path](#add-a-path).
- Building the Paperboy demo path? Start with [Paperboy Path: Demo Design and Handoff Plan](PAPERBOY_PATH_PLAN.md).

---

## Workflow

1. Create a feature branch from `main`:
   ```bash
   git checkout -b feat/short-description
   ```
2. Keep engine (`src/engine/`) and content (`src/content/`) code completely headless and covered by Vitest tests under `tests/`.
3. Update the relevant docs listed in the [Documentation Map](#documentation-map) whenever controls, mechanics, asset paths, or content change.
4. Keep touch controls in parity with keyboard controls: when adding or changing a player or menu action, provide an on-screen touch equivalent and document its context-sensitive behavior.
5. Before every commit, run **all** checks and verify zero failures:
   ```bash
   make test
   # or equivalently: npm run check
   ```
   _(Runs `typecheck`, `lint`, `format:check`, `test`, and `build`. Run `npm run format` first if `format:check` reports style diffs.)_
6. Use clear, concise commit messages (Conventional Commits style: `feat:`, `fix:`, `test:`, `docs:`, `refactor:`, `chore:`).

## Module Boundaries

- `src/engine/` — Pure TypeScript simulation, schemas, and registry. **No** `window`, `document`, `requestAnimationFrame`, or Canvas APIs.
- `src/content/` — Data-only character, enemy, and level definitions. **No** browser globals; validated by `tests/content/content.test.ts`.
- `src/render/` — Visuals only. Reads `GameState` without mutating simulation state; falls back cleanly when PNGs are missing.
- `src/input/` — Browser/device input adapters producing `RawInput`.
- `public/assets/` — Static PNG art served directly under `/assets/...`.
- `tests/` — Vitest tests mirroring `src/` structure.

---

## Replace or Preview Existing Art

No TypeScript edits needed!

1. Check the exact filename and dimensions in [ARTIST_HANDOFF.md](ARTIST_HANDOFF.md#delivery-checklist-drop-in-paths) and [SPRITE_SPEC.md](SPRITE_SPEC.md).
2. Drop the PNG into its folder under `public/assets/` (for example, `public/assets/sprites/characters/street-hero/sheet.png`).
3. Start the dev server:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:5173` and refresh after replacing a file:
   - Press **`H`** to toggle hitbox/hurtbox debug boxes to verify foot anchoring `(32, 60)` and attack reach.
   - Move left and right to check horizontal flipping (`facing = -1`) and parallax scroll speeds.
5. Run `make test` (or `npm run check`) before committing.

---

## Add a Character

1. **Pick a lowercase kebab-case ID** (e.g., `reporter-max`).
2. **Prepare art (optional during prototyping):**
   - Follow [SPRITE_SPEC.md](SPRITE_SPEC.md) for the current `64×64` animation cells, foot anchor `(32, 60)`, facing direction, and renderer limits. This is a technical layout; anime-inspired or other illustration styles are welcome.
   - Use the prompts in [CHARACTER_PROMPTS.md](CHARACTER_PROMPTS.md).
   - Place `sheet.png` (and optional `portrait.png`) in `public/assets/sprites/characters/<id>/`.
3. **Create the character definition** in `src/content/characters/<id>.ts` (copy [street-hero.ts](../src/content/characters/street-hero.ts) as a template):
   - Set unique `id`, `displayName`, `description`, `maxHp`, movement speeds, `jumpVelocity`, `body`, `primaryAttack`, `sprite` URLs, and `fallbackPalette`.
   - Ensure `activeStart <= activeEnd <= duration` and `sheetUrl` starts with `/assets/`.
4. **Register it** in [src/content/characters/index.ts](../src/content/characters/index.ts):
   - Import the new character and add `[newHero.id]: newHero` to `CHARACTER_REGISTRY`.
   - Optionally update `DEFAULT_CHARACTER_ID` if you want it active by default.
   - The hero appears in the hero-select roster on every level **without** an `availableCharacterIds` whitelist. For levels that do have a whitelist, add the new ID to that level's `availableCharacterIds` to unlock it there.
5. **Update docs:**
   - Add the new character row to the delivery checklist in [ARTIST_HANDOFF.md](ARTIST_HANDOFF.md#characters--enemies).
   - Add its character brief and palette to [CHARACTER_PROMPTS.md](CHARACTER_PROMPTS.md#ready-to-use-cast-briefs).
   - Add its folder path to [public/assets/README.md](../public/assets/README.md).
6. **Verify:**
   - `tests/content/content.test.ts` automatically validates the new entry when you run `npm test`.
   - Run all 5 verification commands listed in [Workflow](#workflow).

For a delivery-mode rider, also follow the [Paperboy Character Addition Tutorial](PAPERBOY_CHARACTER_TUTORIAL.md), which covers delivery movement tuning and the per-stage character rosters.

---

## Add an Enemy

1. **Pick a lowercase kebab-case ID** (e.g., `heavy-bruiser` or `syndicate-boss`).
2. **Prepare art (optional during prototyping):**
   - Follow [SPRITE_SPEC.md](SPRITE_SPEC.md) (`64×64` standard, or `96×96` with anchor `(48, 90)` for oversized bosses).
   - Use the pose prompts and archetype templates in [CHARACTER_PROMPTS.md](CHARACTER_PROMPTS.md#enemies).
   - Place `sheet.png` in `public/assets/sprites/enemies/<id>/`.
   - _(If using a non-`64×64` cell size, add a matching animation map under `src/render/animationMaps/` and register it in `src/render/animationMaps/index.ts`.)_
3. **Create the enemy definition** in `src/content/enemies/<id>.ts` (copy [brawler.ts](../src/content/enemies/brawler.ts) or [sprinter.ts](../src/content/enemies/sprinter.ts) as a template):
   - Tune `maxHp`, `walkSpeedX`/`walkSpeedY`, `engageDistanceX`, `preferredOffsetX`, `scoreValue`, `body`, `primaryAttack`, `sprite`, and `fallbackPalette`.
4. **Register it** in [src/content/enemies/index.ts](../src/content/enemies/index.ts) inside `ENEMY_REGISTRY`.
5. **Spawn it in a level** by adding its ID to the intended stage's `enemies` list in `src/content/levels/stages/<stage-id>/combat.yaml`. Check other stage pools before adding an exclusive enemy.
6. **Update docs:**
   - Add the new enemy row to [ARTIST_HANDOFF.md](ARTIST_HANDOFF.md#characters--enemies).
   - Add its brief and palette to [CHARACTER_PROMPTS.md](CHARACTER_PROMPTS.md#enemies).
   - Add its folder path to [public/assets/README.md](../public/assets/README.md).
7. **Verify:**
   - `tests/content/content.test.ts` automatically validates stats, attack timings, and sprite URLs.
   - Run all 5 verification commands listed in [Workflow](#workflow).

---

## Add a Level

_Brawler stages only — delivery stages follow the [Add a Delivery Stage](#add-a-delivery-stage) guide below. Challenge stages (the claw machine, Donut King, and key chain are the references) follow the same per-stage config pattern with a sibling YAML file — `challenge.yaml` parsed by `parseStageClawMachineConfig` or `parseStageDonutKingConfig`, or `keychain.yaml` for the key chain parsed by `parseStageKeyPuzzleConfig` (which also runs the fixed-point `keyChainReachable` validation) — in `src/content/levels/stageConfig.ts`; see [NEXT_ROUND_PLAN.md](NEXT_ROUND_PLAN.md) for the challenge designs._

1. **Pick a numbered lowercase kebab-case ID** (e.g., `stage-02-newsroom`).
2. **Prepare parallax layer art (optional during prototyping):**
   - Follow the layer table and prompts in [LEVEL_PROMPTS.md](LEVEL_PROMPTS.md#stage-layer-stack--parallax-speeds).
   - Place seamless horizontal PNGs in `public/assets/stages/<id>/`: `sky.png`, `far.png`, `mid.png`, and `ground.png`. Set `layers.midUrl` to `null` when the stage should intentionally have no midground or procedural storefront fallback.
   - Keep the walkable street belt (`y = 132 .. 212`) readable so fighters pop against the ground.
3. **Create the level definition** in `src/content/levels/stages/<id>/index.ts` (copy an existing stage module as a template). Keep layout, assets, music, crates, walkers, and palette data in TypeScript.
4. **Create `combat.yaml` beside the stage module** to tune its roster and waves:
   ```yaml
   characters: [lars] # optional; omit to allow every registered hero
   enemies: [gang-banger, gordo, jeva, rudo, street-tough]
   waves: [1, 2, 3, 3] # enemy count for each wave
   ```
   `enemies` is the eligible enemy pool; each wave draws from it using the deterministic simulation. `waves` entries must be positive integers. Character and enemy IDs must match registered content.
5. Keep the player start inside `playfield.minX..maxX` and `playfield.minY..maxY`. Enemies spawn in the playfield during each wave.
6. **Register it:**
   - Add `[newLevel.id]: newLevel` to `LEVEL_REGISTRY` in [src/content/levels/index.ts](../src/content/levels/index.ts).
   - Add `newLevel.id` to a path's `levelIds` in [src/content/paths.ts](../src/content/paths.ts) (or create a new path first — see [Add a Path](#add-a-path)). Its position within `levelIds` defines the progression order.
   - `DEFAULT_LEVEL_ID` in `src/content/paths.ts` must stay the first stage of the default path (enforced by `tests/content/content.test.ts`); change it only when the default path's first stage changes.
7. **Update docs:**
   - Add the new stage row to [ARTIST_HANDOFF.md](ARTIST_HANDOFF.md#levels).
   - Add its brief and palette to [LEVEL_PROMPTS.md](LEVEL_PROMPTS.md#ready-to-use-stage-briefs).
   - Add its folder path to [public/assets/README.md](../public/assets/README.md).
8. **Verify:**
   - `tests/content/content.test.ts` checks bounds, wave sizes, enemy pool references, hero whitelists, and stage registration.
   - Run all 5 verification commands listed in [Workflow](#workflow).

---

## Add a Delivery Stage

Delivery stages (the Paperboy path's three stages are the reference) use `mode: 'delivery'` and run on the shared throw-paper / lane-traffic / rival pipeline documented in [ARCHITECTURE.md](ARCHITECTURE.md#stage-modes-brawler-and-delivery). This guide mirrors [Add a Level](#add-a-level), which still applies to anything not repeated here (playfield bounds, registration, path append, doc updates).

1. **Pick a numbered lowercase kebab-case ID** (e.g., `stage-09-late-edition`).
2. **Create the stage directory** `src/content/levels/stages/<id>/` with:
   - `index.ts` — copy [stage-06-paper-route/index.ts](../src/content/levels/stages/stage-06-paper-route/index.ts): set `mode: 'delivery'`, `availableCharacterIds` (shipped delivery stages allow `['gwen', 'gabe']`), a `playerStart` inside the playfield, empty `layers` (placeholder Canvas art — no parallax files), and no `musicUrl`. The module loads its sibling YAML via `?raw` and validates it with `parseStageDeliveryConfig(..., {...PLAYFIELD})`.
   - `delivery.yaml` — copy [stage-06-paper-route/delivery.yaml](../src/content/levels/stages/stage-06-paper-route/delivery.yaml) and tune. The behavior variants are selected by which fields are present:
     - `timerSeconds` — timed route; expiring the timer fails the stage (`timed-out`).
     - `finishX` — the stage ends when the player crosses the line; with a rival, the delivery counts are compared (WIN / TIE / RIVAL WINS).
     - `deliveryWindowX` and `throwCooldown` — required: horizontal throw window and per-throw cooldown.
     - `targets:` — non-empty list in route order; each entry needs a unique `id`, an `x`, and `side: far | near`.
     - `traffic:` (optional) — lane-locked vehicles: `id`, `x`, `lane: far | mid | near`, `direction: 1 | -1`, `speed`.
     - `rival:` (optional, single) — `startOffsetX`, `speed`, `reactionDelay` (the deterministic benchmark rider; difficulty tunes here, not in the simulation).
     - `deliveryPauseSeconds:` (optional) — how long either rider stops after throwing to an open target. Stage 8 currently sets this to `0`; change it only for a deliberate balance experiment.
     - A stage with neither `timerSeconds` nor `finishX` completes when every target is claimed.
   - `parseStageDeliveryConfig` (`src/content/levels/stageConfig.ts`) validates at load and throws stage-specific errors for: unparseable or non-mapping YAML; missing/non-positive `deliveryWindowX`, `throwCooldown`, `timerSeconds`, `finishX`; a `finishX` or target/traffic `x` outside the playfield; empty target lists; empty, non-string, or **duplicate** ids (target and traffic actor ids share one namespace); a target `side` other than `far|near`; a traffic `lane` other than `far|mid|near`; traffic `direction` other than ±1; non-positive traffic speed; and two same-lane traffic actors spawning closer than the vehicle length (36u), which the collision rule would treat as an unavoidable contact.
3. **Register it:**
   - Add `[newLevel.id]: newLevel` to `LEVEL_REGISTRY` in [src/content/levels/index.ts](../src/content/levels/index.ts).
   - Append the id to the owning path's `levelIds` in [src/content/paths.ts](../src/content/paths.ts) (or create a new path first — see [Add a Path](#add-a-path)). Its position defines progression order; a single-hero level skips hero select.
4. **Update docs:**
   - If the stage belongs to the Paperboy path, add its brief and tuning to [PAPERBOY_PATH_PLAN.md](PAPERBOY_PATH_PLAN.md).
   - If it will eventually need final art, note the slots in [public/assets/README.md](../public/assets/README.md) (sheets follow [SPRITE_SPEC.md](SPRITE_SPEC.md)).
5. **Test checklist:**
   - **Design-values test:** add a case to `tests/content/content.test.ts` mirroring the paperboy cases — create the stage from `GAME_CONTENT`, assert `mode`, roster, player start, and every `delivery.yaml` value.
   - **Engine tests:** cover the new stage's terminal behavior under `tests/engine/` (reuse `tests/engine/delivery.test.ts` patterns: initialization, terminal outcomes, determinism).
   - **Render test:** if the renderer changes, extend the `createGameState` + Proxy-canvas pattern in `tests/render/delivery.test.ts`.
   - **Menu flow:** if the stage joins a path, verify progression and back navigation in `tests/engine/menu.test.ts`.
   - **Balance-notes discipline:** when you playtest the stage headlessly, record observed numbers in the balance notes in [PAPERBOY_PATH_PLAN.md](PAPERBOY_PATH_PLAN.md) — record results, don't tune from one playthrough.
6. **Verify:** run all 5 verification commands listed in [Workflow](#workflow).

---

## Add a Path

A path is an ordered route through one or more stages (`PathDef` in `src/engine/schemas.ts`). Stages keep their own definitions; paths only reference stage IDs.

1. **Pick a lowercase kebab-case ID** (e.g., `maduro-gauntlet`).
2. **Define the path** in [src/content/paths.ts](../src/content/paths.ts):
   ```ts
   export const maduroGauntlet: PathDef = {
     id: 'maduro-gauntlet',
     displayName: 'Maduro Gauntlet',
     description: 'One hero, three rooms.',
     levelIds: [maduroCompound.id, maduroChambers.id, maduroBathroom.id],
   };
   ```
   - Each stage ID must be registered; a stage may appear in several paths but only once per path.
   - Add it to `PATH_REGISTRY` (order there is the menu order on the path-select screen).
3. **Optionally change the default** by setting `DEFAULT_PATH_ID` (splash preview, and where completion returns after the final stage of any path). Keep `DEFAULT_LEVEL_ID` equal to the default path's first stage.
4. **Update docs:**
   - Describe the route in [GDD.md](GDD.md) (core loop / stage notes).
   - Add the path's stage list to [ARCHITECTURE.md](ARCHITECTURE.md) (paths bullet) if the shipped paths change.
5. **Verify:**
   - Add a case to `tests/content/content.test.ts` (known stages, no duplicates, expected order).
   - Add a menu-flow test to `tests/engine/menu.test.ts` for progression and final-stage reset on the new path.
   - Run all 5 verification commands listed in [Workflow](#workflow).

---

## Touch Controls: Manual Device Checklist

Touch logic is unit-tested through the pure core (`tests/input/touch.test.ts`), but the DOM binding (`src/input/touchAdapter.ts`) and responsive CSS need a real device before release. The layout compares the viewport with the game’s 10:7 aspect ratio. Verify on at least one iOS Safari and one Android Chrome device:

- **Viewport shapes:** taller than 10:7 — game fits screen width and controls sit below it; wider than 10:7 — game fits available height with joystick at the left and vertically stacked buttons at the right. Rotate across the breakpoint and confirm there is no clipping or unexpected scroll.
- **Multi-touch:** hold the joystick in one direction while pressing `A` (and then `J`) with another finger — movement and actions work at the same time.
- **Interruptions:** no control stays stuck after: lifting a finger, `pointercancel` (e.g. an incoming call), switching tabs / minimizing (blur), rotating the device, or closing and reopening the browser.
- **Safe areas:** on a notched device the joystick, buttons, and the toggle pill are not hidden behind the notch or home indicator.
- **Toggle:** on a fresh load the “Touch” pill auto-detects capability — it starts **on** in touch-capable browsers and **off** in keyboard-only ones (state is intentionally not persisted); toggling on/off shows/hides all controls and a toggle-off while playing releases everything.
- **Menus:** use the joystick or keyboard to highlight a path/level/hero, tap the game canvas to confirm, and press the secondary touch button (`B`/Back) to navigate back; during gameplay that same button is labelled `J`/Jump. The one-hero fast path still skips hero select (e.g. choose Night Market → straight to gameplay as Lars).
- **Keyboard coexistence:** with the overlay on, keyboard play and menu navigation still work normally.

---

## Adding an Engine Feature

1. Define types/constants in `src/engine/types.ts`, `src/engine/schemas.ts`, and `src/engine/constants.ts`.
2. Implement pure headless logic in `src/engine/`.
3. Write Vitest unit tests in `tests/engine/`.
4. Render visual feedback in `src/render/canvasRenderer.ts` (read-only on `GameState`).
5. Update [GDD.md](GDD.md), [ARCHITECTURE.md](ARCHITECTURE.md), and [README.md](../README.md) as needed.
6. Run all 5 verification commands listed in [Workflow](#workflow).

---

## Documentation Map

| Doc                                                              | Purpose                                                                                  |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| [README.md](../README.md)                                        | Quick start commands, controls, repo overview                                            |
| [AGENTS.md](../AGENTS.md)                                        | Rules & verification checklist for AI contributors                                       |
| [GDD.md](GDD.md)                                                 | Vision, core loop, mechanics, milestones                                                 |
| [ARCHITECTURE.md](ARCHITECTURE.md)                               | Headless engine, `(x, y, z)` coordinates, data-driven content                            |
| [ARTIST_HANDOFF.md](ARTIST_HANDOFF.md)                           | Start-here guide & delivery checklist for artists                                        |
| [SPRITE_SPEC.md](SPRITE_SPEC.md)                                 | Animation-sheet dimensions, anchors, and current renderer limits                         |
| [CHARACTER_PROMPTS.md](CHARACTER_PROMPTS.md)                     | Pose prompts and hero/enemy cast briefs                                                  |
| [LEVEL_PROMPTS.md](LEVEL_PROMPTS.md)                             | Stage layer specs, prop/pickup prompts, stage briefs                                     |
| [PAPERBOY_CHARACTER_TUTORIAL.md](PAPERBOY_CHARACTER_TUTORIAL.md) | Add a playable Paperboy rider or plan a rival visual                                     |
| [NEXT_ROUND_PLAN.md](NEXT_ROUND_PLAN.md)                         | Beginner handoff for access profiles and upcoming Demo stages                            |
| [ROUND_DEV_PLAN.md](ROUND_DEV_PLAN.md)                           | Round build order, cross-feature dependencies, and per-feature task breakdowns           |
| [NEW_FEATURES_PLAN.md](NEW_FEATURES_PLAN.md)                     | Design for the combat feel, wave director, local 2P co-op, and gamepad features          |
| [TODO.md](TODO.md)                                               | Path & touch control design notes, task breakdowns                                       |
| [PAPERBOY_PATH_PLAN.md](PAPERBOY_PATH_PLAN.md)                   | Paperboy demo stage designs, implementation tasks, balance checklist, and playtest notes |
| [public/assets/README.md](../public/assets/README.md)            | Drop-in folder tree for PNG assets                                                       |
