# TODO: Paths and Mobile Controls

Design notes and implementation breakdowns for the two structural changes below.

**Status (2026-12-26): path progression and the first touch-control pass are implemented** in commit `cf30bbb`. A third path — the Paperboy demo route with three delivery stages — was added later on the `paperboy-demo-path` branch; see [PAPERBOY_PATH_PLAN.md](PAPERBOY_PATH_PLAN.md). The responsive 10:7 viewport layout and touch Back control are now implemented as follow-up changes. Feature A's acceptance criteria are covered by unit tests (`tests/engine/menu.test.ts`, `tests/content/content.test.ts`, `tests/render/path-select.test.ts`); touch input mapping is covered by `tests/input/touch.test.ts`. Real-device verification of the updated responsive layout remains outstanding; see the [manual device checklist](CONTRIBUTING.md#touch-controls-manual-device-checklist).

## A. Replace the global stage order with paths

### Goal

Let the game offer multiple selectable paths, each with its own ordered stages and progression rules. A stage remains one playable location; a path is a route through one or more stages.

### Proposed content model

Replace `GameContent.stageOrder` with path definitions. Keep the model data-only and headless:

```ts
interface PathDef {
  id: string;
  displayName: string;
  description: string;
  levelIds: readonly string[];
}

interface GameContent {
  defaultPathId: string;
  paths: Readonly<Record<string, PathDef>>;
  // characters, enemies, and levels remain registered as they are today
}
```

Initial paths:

| Path                  | Ordered stages                                                     |
| --------------------- | ------------------------------------------------------------------ |
| Demo                  | Downtown Strip                                                     |
| Night Market campaign | Night Market → Maduro Compound → Maduro Chambers → Maduro Bathroom |

(A third path, **Paperboy** = Paper Route → Paper Traffic → Paper Race, shipped later on the `paperboy-demo-path` branch; see [PAPERBOY_PATH_PLAN.md](PAPERBOY_PATH_PLAN.md).)

The same stage may be included in more than one path if a future design needs it. A stage may appear only once within an individual path.

### Menu and progression design

1. Start at the existing splash screen, using the first stage in `defaultPathId` for its preview.
2. Confirm opens path select. Up/down wraps through registered paths.
3. Confirm opens stage select scoped to the chosen path. Only that path's stages are shown; the existing live stage preview remains.
4. Confirm follows the existing hero selection or direct-start behavior. Carry both `pathId` and `levelId` through menu state and the start request.
5. On stage clear, advance to the next `levelId` in the selected path. Completing the final stage returns to the title and resets selection to the configured default path. Starting from a selected stage continues forward from that stage.
6. Back returns from stage select to path select, and from path select to the splash screen.

The reducer remains the source of progression behavior. Rendering only reads the current path and stage. Music, asset loading, and simulation continue to use the selected stage ID.

### Task breakdown

- [x] Add `PathDef`, `paths`, and `defaultPathId` to the content schema; remove global `stageOrder`.
- [x] Define Demo and Night Market paths and add registry helpers to list paths and stages in a path.
- [x] Validate the default path, non-empty ordered stage lists, known stage references, and no duplicate stage IDs within a path.
- [x] Add `pathId` to `MenuFlow` and `MenuStartRequest`; scope stage navigation, back navigation, and stage-win progression to that path.
- [x] Add a path-select screen and filter stage select to the active path; update the victory interstitial for next-stage and path-complete states.
- [x] Keep `main.ts` asset/music/simulation wiring stage-based while passing path identity through menu starts.
- [x] Update reducer, registry/content, and renderer tests for multiple paths, stage boundaries, one-stage Demo completion, and path-specific hero changes.
- [x] Update GDD, architecture, contributor, and level prompt docs; remove global-order and global-wraparound wording.

### Acceptance criteria

- Selecting Demo can only start Downtown and completion returns to the title.
- Selecting the Night Market path can only start its four configured stages, in their configured order.
- No engine, renderer, or menu behavior depends on a global stage sequence.
- Content validation reports unknown paths/stages and invalid per-path ordering clearly.

## B. Make the game comfortable to play on touch screens

### Context and design confidence

The prior design notes are now available. They establish the control layout and responsive behavior below. A few interaction details remain open and are listed after the task breakdown.

### Design

- Keep the canvas responsive and preserve the 320×224 playfield proportions.
- Put a touch-controls toggle along the bottom edge.
- Use a virtual joystick on the left for movement and Attack and Jump buttons on the right.
- Anchor controls to screen edges. On wide phones, place them mostly outside the playfield. On squarer screens, let them overlap the playfield edges while keeping the center visible.
- Let a tap on the game canvas confirm the currently highlighted path, level, or character. Use the joystick or keyboard to move the highlight. Keep the existing behavior that skips character select when a stage has one playable character.
- Send touch input through the existing input abstraction so gameplay remains independent from UI controls.

### Task breakdown

- [x] Define responsive overlay geometry from canvas bounds and viewport shape, including the transition between wide-phone and squarer layouts.
- [x] Implement the bottom-edge touch-controls toggle and decide its initial visibility and whether the setting persists.
- [x] Implement a virtual joystick and Attack/Jump buttons using Pointer Events; allow movement and an action to be held together.
- [x] Switch the secondary action button between Jump in gameplay and Back in menus, with its meaning latched for the duration of a press.
- [x] Map pointer states to `RawInput` and handle release, pointer cancellation, lost focus, and multiple simultaneous pointers.
- [x] Add tap-to-confirm on the highlighted path, level, or character while preserving the one-playable-character fast path.
- [x] Preserve keyboard input and route touch through the same input abstraction without direct game-state mutation.
- [x] Keep central playfield content visible and account for mobile browser safe areas and page gestures around the canvas.
- [x] Compare viewport and game aspect ratios: reserve a control row below the width-fitted game on taller screens, and side columns around the height-fitted game on wider screens.
- [x] Add unit tests for touch-to-`RawInput` mapping and a manual device checklist for viewport shapes, multi-touch, and interruption cases.
- [x] Update README controls, GDD milestone status, architecture input notes, and contributor docs.

### Remaining questions for the design owner

These did not block implementation. The build below shipped with documented defaults — ratify or override them at your convenience; every one lives behind the pure `TouchInputCore` and the overlay CSS, not the engine:

- **Joystick digital/analog, fixed/floating** → fixed-position digital 8-way, bottom-left (20% dead zone, ±22.5° diagonal sectors, output in `{-1, 0, 1}`).
- **Toggle default & persistence** → auto-detected on load: starts **on** in touch-capable browsers (coarse pointer or reported touch points) and **off** elsewhere; state intentionally not persisted.
- **Viewport layout** → CSS compares the viewport to the game’s 10:7 aspect ratio. Taller screens put controls below the width-fitted game; wider screens put controls at the sides of the height-fitted game.
- **Tap select vs tap activate** → one tap immediately confirms the currently highlighted row (no two-tap select-then-activate).
- **Press vs hold-repeat** → single trigger per press (latched until lifted); no auto-repeat.

### Acceptance criteria

- A player can move and press an action at the same time on a touch device.
- Lifting, canceling, or interrupting a touch never leaves a control stuck on.
- The highlighted path, stage, or hero can be confirmed by tapping the game canvas; joystick and keyboard navigation remain available.
- Stages with a single playable hero still skip character select.
- The game remains playable with a keyboard, and touch input reaches the engine through `RawInput`.
- The game canvas stays legible and correctly proportioned across supported screen sizes.

## Suggested order

1. Run the manual device checklist on iOS Safari and Android Chrome, covering both sides of the 10:7 breakpoint, safe areas, multi-touch, menu Back, and interruption handling.
2. Review the documented defaults for joystick feel, toggle persistence, responsive breakpoint, tap-to-confirm, and press behavior; adjust only if device testing or player feedback calls for it.
3. Keep `npm run check` green as future path and touch-control changes are made.
