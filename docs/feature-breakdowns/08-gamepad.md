# 08 — Gamepad Support: Development Breakdown

Feature: **Feature 8 — Gamepad Support** from [NEW_FEATURES_PLAN.md](../NEW_FEATURES_PLAN.md) (authoritative design, sections 8.1–8.4 + "Explicitly out of scope").

Design in one line: a standard gamepad works in menus and in-game through the same headless `RawInput → InputFrame` pipeline as keyboard and touch — with an injectable, node-testable adapter core, a documented keyboard/gamepad merge precedence, pad-index→input-slot mapping for future co-op, and HUD control hints that reflect the active input device.

Verified baseline (current tree):

- `src/engine/types.ts` — `RawInput { moveX, moveY, attack, jump, special, pause }`; `InputFrame extends RawInput` adds `attackPressed/jumpPressed/specialPressed/pausePressed`. The `special` slot already exists and today is consumed **only** by the menu as "back" (`src/engine/menu.ts:174`, `backPressed = input.specialPressed`).
- `src/engine/input.ts` — `InputTracker.update(raw): InputFrame` is the single edge-detection point (rising edges vs `prev`); `clampAxis()` clamps axes to `[-1, 1]`; `reset()` exists (main.ts calls it on stage transitions to drop confirm presses).
- `src/engine/constants.ts:4` — `FIXED_DT = 1 / 60`.
- `src/engine/menu.ts` — `advanceMenuFlow(flow, input, content)` drives splash → pathSelect → levelSelect → heroSelect → (start), plus stageWon/stageFailed. Confirm = `input.attackPressed || input.jumpPressed`; back = `input.specialPressed`; navigation = rising edges of `moveY` (`input.moveY > 0 && flow.prevMoveY <= 0`). A gamepad frame produces exactly these flags, so **no menu.ts change is required**.
- `src/engine/simulation.ts:837-838` — `if (input.pausePressed) state.paused = !state.paused;` (Start → pause works through the existing flag).
- `src/input/keyboard.ts` — `KeyboardInputAdapter`: event-driven, `attach(target: Window = window)`, `detach()`, `read(): RawInput` from a `Set<string>` of key codes; optional `onToggleHitboxes` hook.
- `src/input/touch.ts` + `src/input/touchAdapter.ts` — the precedent to mirror: **pure DOM-free core** (`TouchInputCore`, `digitizeJoystick`, `JOYSTICK_DEADZONE_RATIO = 0.2`, `mergeRawInputs(a, b)` = axes sum + `clampAxis`, buttons OR) split from a **thin DOM binding** (`TouchInputAdapter`, `setMenuMode`). The core is unit-tested in plain node (`tests/input/touch.test.ts`).
- `src/main.ts` — the browser boundary: constructs `InputTracker`, `KeyboardInputAdapter`, `TouchInputAdapter`; per fixed step inside the rAF loop: `inputTracker.update(mergeRawInputs(keyboard.read(), touch.read()))` → `stepSimulation(state, inputFrame, FIXED_DT, GAME_CONTENT)` or `advanceMenuFlow(menuFlow, inputFrame, GAME_CONTENT)`; renderers receive plain options (`renderGame(renderCtx, state, { showHitboxes, content, assets })`).
- `src/render/menuRenderer.ts` — control hints: splash blink `PRESS Z OR SPACE TO START` (line 116), splash line `ARROWS MOVE - Z ATTACK - X JUMP - C BACK` (line 121), `drawMenuHint(ctx, flow, text)` (line 50) used by pathSelect (`Z: SELECT   C: BACK`, line 209), levelSelect (`Z: CONFIRM   C: BACK`, line 367), stageFailed (`Z: NEXT   C: BACK`, line 453), heroSelect (`Z: FIGHT   C: BACK`, line 557), stageWon (next-stage hint, line 269).
- `src/render/canvasRenderer.ts` — `drawDeliveryHud` hint `Z: THROW   UP/DOWN: LANE   SPACE: HOP` (line 1111); `drawHud` (brawler) currently has **no** key-hint line; `drawPausedOverlay` draws `PAUSED`.
- `eslint.config.js` — `no-restricted-globals` (window/document/requestAnimationFrame/localStorage) is applied **only** to `src/engine/**` and `src/content/**`; `src/input/**` is the allowed browser boundary (precedent: `touchAdapter.ts` reads `navigator.maxTouchPoints`).
- `tsconfig.json` — `lib: ["ES2022", "DOM", "DOM.Iterable"]`, so the DOM `Gamepad`/`GamepadButton` types exist for `main.ts`; `strict` + `noUncheckedIndexedAccess` (pad `buttons[i]` is `GamepadButton | undefined`).

## 1. Scope & Design Summary

**In scope (v1)**

- New headless adapter `src/input/gamepad.ts`: a pure `GamepadInputCore` taking an **injectable gamepad source** (`() => (snapshot | null)[]`). `src/main.ts` is the only place `navigator.getGamepads` is referenced; tests inject a fake source.
- Standard (W3C standard-gamepad-index) mapping: d-pad/cross → `moveX`/`moveY`; button A (index 0) → `attack`; X (index 2) → `jump`; Y (index 3) → `special`; Start (index 9) → `pause`. Analog left stick (axes 0/1) with a 0.2 deadzone, digitized to `{-1, 0, 1}` per axis (mirroring `JOYSTICK_DEADZONE_RATIO` in `src/input/touch.ts`) — see DECISION N2.
- Edge detection into `InputFrame`: the core emits **held state** `RawInput` (consistent with both existing adapters); the shared `InputTracker` remains the single place that derives `*Pressed` edges. The core additionally tracks previous button state internally so a disconnect can never leave a stuck input.
- Merge of three devices (keyboard + touch + gamepad) with a **documented per-channel "latest edge wins" precedence rule** (plan 8.2), implemented as a pure, unit-tested function.
- Full menu flow (splash, path select, level select, hero select, pause screen) navigable with d-pad + A — achieved with **zero changes** to `src/engine/menu.ts` (verified above).
- Pad index → input slot mapping: pad 0 → slot 0 (the single P1 slot that exists today); the core is parameterized by `padIndex` so Feature 7 (local co-op) inherits gamepad support with a second `GamepadInputCore` instance, no second adapter.
- HUD control-hint lines reflect the active input device (keys vs. gamepad buttons) by passing a read-only `inputDevice` render option from `main.ts` (renderers never mutate `GameState`).

**Out of scope (v1)** — per plan

- Per-game remapping UI, rumble/vibration, more than two pads actually driving separate players (the core supports `padIndex` but only pad 0 is wired).
- No second player: the engine still has one `Player` (`state.player`); pad 1 is simply ignored in v1.

**Architectural rules respected**

- `src/engine/` and `src/content/` untouched by this feature (verified: `menu.ts`, `input.ts`, `types.ts`, `simulation.ts` all already do what the gamepad needs); therefore the ESLint headless rule is trivially satisfied — the only new file outside the boundary is `src/main.ts` wiring, which is exactly where the existing adapters are constructed.
- `navigator.getGamepads` appears only in `src/main.ts` (browser boundary). The adapter core references no DOM values; it is driven in Vitest by a plain object source.
- Fixed 60 Hz tick unchanged: the core is read once per fixed step inside the existing `frame()` loop, exactly like `keyboard.read()` / `touch.read()`.

## 2. Affected Areas

| File/Path                                                                                                                 | Change        | What changes                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/input/gamepad.ts`                                                                                                    | **new**       | `GamepadInputCore` (pure, injectable source, `padIndex` param, read/poll, disconnect-safe reset), W3C mapping constants (`FACE_BUTTONS`, `DPAD_BUTTONS`, `START_BUTTON`, `STICK_DEADZONE = 0.2`), structural `GamepadSnapshot` / `GamepadSource` types, stick digitization helper.                                                                                                                           |
| `src/input/deviceMerge.ts`                                                                                                | **new**       | `DeviceFrame { raw, prev }` + pure `mergeDeviceFrames(frames)`: per-channel latest-edge-wins merge for n devices (keyboard + touch + gamepad now; 4+ later for co-op). `mergeRawInputs` in `src/input/touch.ts` stays untouched.                                                                                                                                                                             |
| `src/main.ts`                                                                                                             | extend        | Construct `GamepadInputCore` with `() => navigator.getGamepads()` (guarded for browsers without the API); replace `mergeRawInputs(keyboard.read(), touch.read())` with `mergeDeviceFrames([...])` over all three devices; track `activeInputDevice` for the renderers; pass `inputDevice` option to `renderGame` and the six menu renderers. Existing `inputTracker.reset()` calls on transitions unchanged. |
| `src/render/menuRenderer.ts`                                                                                              | extend        | Device-aware hint strings: per-screen `inputDevice?: 'keyboard' \| 'gamepad'` option (default `'keyboard'`) on `renderSplash/renderPathSelect/renderLevelSelect/renderHeroSelect/renderStageFailed/renderStageWon`; gamepad variants of `ARROWS MOVE - Z ATTACK - X JUMP - C BACK`, `PRESS Z OR SPACE TO START`, `Z: SELECT/C/FIGHT/NEXT   C: BACK`.                                                         |
| `src/render/canvasRenderer.ts`                                                                                            | extend        | `renderGame` options gain `inputDevice`; `drawDeliveryHud` hint line (line 1111) becomes device-aware. (Optional per DECISION N6: add a brawler HUD hint line, since `drawHud` currently has none.)                                                                                                                                                                                                          |
| `src/engine/menu.ts`, `src/engine/input.ts`, `src/engine/types.ts`, `src/engine/simulation.ts`, `src/engine/constants.ts` | **no change** | Verified: `advanceMenuFlow` already keys off `attackPressed/jumpPressed/specialPressed/moveY` edges and `InputTracker`/`pausePressed` already exist. Gamepad frames flow through unchanged.                                                                                                                                                                                                                  |
| `tests/input/gamepad.test.ts`                                                                                             | **new**       | Pure-core tests (mapping, stick thresholds, d-pad, connect/disconnect, slot index), merge-precedence tests, and the gamepad-only menu-navigation integration test — following `tests/input/touch.test.ts` (plain node, no DOM, `emptyRaw()` helper, `InputTracker` integration block).                                                                                                                       |
| `tests/render/menu-hints.test.ts`                                                                                         | **new**       | Renderer tests (Proxy `fillText`-capture pattern from `tests/render/path-select.test.ts`) asserting each hint line renders the keyboard string vs. the gamepad string based on the `inputDevice` option.                                                                                                                                                                                                     |
| `README.md`                                                                                                               | update        | Controls table gains gamepad rows; "gamepad supported" paragraph; Project Structure `input/` line ("gamepad ready" → shipped) and `tests/input` line.                                                                                                                                                                                                                                                        |
| `docs/ARCHITECTURE.md`                                                                                                    | update        | Input Pipeline section: diagram includes Gamepad; new bullet for the gamepad two-part design, `mergeDeviceFrames` precedence rule, active-device plumbing, pad-index→slot note.                                                                                                                                                                                                                              |
| `docs/GDD.md`                                                                                                             | update        | Input Philosophy: "Gamepad support remains a future adapter" → implemented; M4 note: pad index maps to input slot, co-op inherits it.                                                                                                                                                                                                                                                                        |
| `docs/CONTRIBUTING.md`                                                                                                    | update        | Parity rule (line ~19) extended to gamepad; new "Gamepad: Manual Device Checklist" section next to "Touch Controls: Manual Device Checklist".                                                                                                                                                                                                                                                                |
| `docs/NEW_FEATURES_PLAN.md`, `AGENTS.md`                                                                                  | no change     | Plan already points to this breakdown; no architectural rules change.                                                                                                                                                                                                                                                                                                                                        |

## 3. Sub-features

### SF1 — Injectable adapter core + standard mapping

`GamepadInputCore` in `src/input/gamepad.ts` takes a `GamepadSource = () => readonly (GamepadSnapshot | null)[]` and a `padIndex` (default 0). `read()` polls the source once per call, reads the pad at `padIndex` (null/disconnected → all-zero `RawInput`), and maps W3C standard indices to `RawInput`: buttons 12/13/14/15 → `moveY -1` / `moveY +1` / `moveX -1` / `moveX +1`; left stick axes 0/1 (deadzone 0.2, digitized per axis to `{-1,0,1}`); button 0 → `attack`; button 2 → `jump`; button 3 → `special`; button 9 → `pause`. `GamepadSnapshot` is a minimal structural type (`connected`, `axes: readonly number[]`, `buttons: ReadonlyArray<{ pressed: boolean }>`) so the DOM `Gamepad` satisfies it in `main.ts` without a cast and fakes are trivial in node.

**Acceptance criteria**

- `new GamepadInputCore(() => [fakePad])` (node, no DOM) reads the standard mapping correctly for every mapped control; unmapped buttons (1, 4–8, 10–11) produce nothing.
- `read()` is idempotent for a static pad state (polling twice without a change yields the same `RawInput`).
- Core module passes ESLint headless intent: no `window`/`document`/`navigator`/`Canvas`/`requestAnimationFrame`/`Audio`/`localStorage` anywhere in `src/input/gamepad.ts` (and it lives outside the restricted `src/engine|content` glob anyway).

### SF2 — Edge detection into `InputFrame`

The core emits held state; the shared `InputTracker` (`src/engine/input.ts`) derives `attackPressed/jumpPressed/specialPressed/pausePressed` from the merged `RawInput`. The core keeps per-button previous state so that on **disconnect** (source returns `null` or `connected: false`) it hard-resets its internal held state and reports all false/zero — a pad yanked mid-attack can never leave a stuck or phantom edge, and reconnect works cleanly.

**Acceptance criteria**

- With a fake pad: press A on tick 3, hold through tick 5, release on tick 6 → through `InputTracker.update(core.read())`, `attackPressed` is true **only** on tick 3; false on ticks 2, 4, 5, 6, 7. Same for X/Y/Start.
- Disconnect while holding attack → next `read()` is all false/zero; no `attackPressed` on any later tick; reconnect + press produces one clean edge.

### SF3 — `main.ts` wiring (browser boundary)

`main.ts` constructs `new GamepadInputCore(() => navigator.getGamepads())` (with a guard: if `typeof navigator.getGamepads !== 'function'`, source returns `[]` so the feature no-ops gracefully). Each fixed step, `inputTracker.update(...)` now receives the three-device merge from SF4. No changes to the fixed-timestep math, `inputTracker.reset()` on `startGame()`/stage transitions, or the menu/gameplay dispatch.

**Acceptance criteria**

- `navigator.getGamepads` is referenced exactly once in the codebase (in `src/main.ts`); `rg "getGamepads" src/engine src/content` matches nothing.
- With no pad connected the game is byte-identical to today (all-zero gamepad frame; merge degenerates to the current keyboard+touch result).
- `npm run check` green; manual smoke: connect a pad, press A on splash → path select.

### SF4 — Input merge + documented precedence

New pure `mergeDeviceFrames(frames: DeviceFrame[])` in `src/input/deviceMerge.ts`, where `DeviceFrame = { raw: RawInput; prev: RawInput }` (previous frame supplied by `main.ts` per device). **Documented rule (per plan 8.2 — "whichever produced the latest edge wins"), per input channel independently:**

1. **Edge wins:** if one or more devices produced a change (rising _or_ falling edge on a button; value change on an axis) on that channel this tick, the merged value is taken from the device with the most recent change this tick.
2. **Same-tick tie-break:** if multiple devices changed the same channel on the same tick, the later entry in the merge order wins; the order is `[gamepad, touch, keyboard]` (most-recently-focused arcade input first).
3. **No edge this tick:** if no device changed the channel, the merged value is the value of any device still holding/active on it; if several conflict (e.g., keyboard holds right, gamepad holds left, neither changed), the first holding device in the merge order wins (gamepad-first).
4. **No device active:** `moveX/moveY = 0`, buttons `false`.

For `moveX`/`moveY` the axis "value" is the digitized `{-1,0,1}` output (no clamped sums — a sum would let a stale device bleed through while the other device is actively pushing the opposite way). For buttons, "change" means the pressed flag flipped; "active" means pressed.

**Acceptance criteria**

- Keyboard holds right (`moveX=1`), gamepad presses left (edge to `-1`) → merged `moveX = -1` (rule 1).
- Keyboard holds right, gamepad idle → merged `moveX = 1` (rule 3, single active device).
- Both devices hold conflicting axes with no change this tick → merged value from the gamepad (rule 3 tie-break).
- Both devices flip attack on the same tick → merged `attack = true` (agreement — the tie-break only matters when the _values_ differ, e.g., conflicting axes).
- Two-device behavior (keyboard + touch, gamepad frame all zero) is **identical** to today's `mergeRawInputs` output for every case the existing `tests/input/touch.test.ts` `mergeRawInputs` suite covers — no regressions.

### SF5 — Menu navigation with d-pad + A

`src/engine/menu.ts` is verified unchanged: confirm = `attackPressed || jumpPressed` (A or X), back = `specialPressed` (Y), navigation = rising edges of `moveY` (d-pad up/down; holding a d-pad direction does **not** re-trigger navigation because the menu keys off `prevMoveY` transitions and the core outputs a constant `moveY` while held). The full flow — splash → path select → level select → hero select → start, plus back-edges and the stageFailed retry/back screen — works from a gamepad alone, with frames produced by `InputTracker` over `GamepadInputCore.read()`.

**Acceptance criteria**

- An integration test (gamepad-only frames, no keyboard) walks the entire menu: splash → (A) → pathSelect → (d-pad down) → (A) → levelSelect → (d-pad up) → (A) → heroSelect → (d-pad down) → (A) → `start` request with the expected `{ characterId, levelId, pathId }`; Y (special) steps back one screen at each level.
- Holding d-pad down for many ticks moves exactly one row (edge gating), then pressing again moves again.

### SF6 — HUD hints reflect the active input device

`main.ts` tracks `activeInputDevice: 'keyboard' | 'gamepad'` (sticky rule, DECISION N4: switch to a device when it produces an edge or is the only active device; default `'keyboard'`). It passes it as a read-only render option: `renderGame(ctx, state, { ..., inputDevice })` and `inputDevice` on each menu render call. `menuRenderer.ts` swaps the hint strings per device (e.g., keyboard `ARROWS MOVE - Z ATTACK - X JUMP - C BACK` vs. gamepad `D-PAD MOVE - A ATTACK - X JUMP - Y BACK`; `PRESS Z OR SPACE TO START` vs. `PRESS A TO START`; `Z: SELECT   C: BACK` vs. `A: SELECT   Y: BACK`, etc.); `canvasRenderer.ts` swaps the delivery HUD line (`Z: THROW   UP/DOWN: LANE   SPACE: HOP` vs. `A: THROW   D-PAD: LANE   X: HOP`). Renderers remain read-only (the option is plain data, never `GameState`).

**Acceptance criteria**

- Each hint line renders the keyboard string by default and the gamepad string when `inputDevice: 'gamepad'` (renderer tests, both menu screens and delivery HUD).
- No hint string may exceed the 320 px virtual width at 6–8 px monospace (visually verified; strings chosen to fit).
- No `GameState` field is added; menu flow/state types unchanged.

### SF7 — Slot mapping (pad index → input slot)

`GamepadInputCore` is constructed with an explicit `padIndex` (v1: 0). The core reads **only** `pads[padIndex]`; pads at other indices are ignored. This is the contract Feature 7 (local co-op) will consume: P2 gets `new GamepadInputCore(source, 1)` — no second adapter, no engine changes beyond the future per-player input-slot plumbing. v1 documents pad 0 → slot 0; pad 1 is reserved and inert.

**Acceptance criteria**

- With `padIndex: 1` and a pad present only at index 0, `read()` is all false/zero; with a pad only at index 1, the mapping is identical to index 0's.
- Default constructor argument is `0` (main.ts wiring is explicit either way).
- Docs (ARCHITECTURE + GDD M4) state the pad-index→slot mapping explicitly.

## 4. Ordered Task List

Each task is individually committable; every commit must pass the full `npm run check` (typecheck, lint, format:check, all Vitest, build) per AGENTS.md rule 6.

### T1 — Pure gamepad core with injectable source and standard mapping

- **What:** Add `src/input/gamepad.ts`: `GamepadSnapshot` (structural: `connected`, `axes`, `buttons[].pressed`), `GamepadSource`, mapping constants (`FACE_BUTTONS = { attack: 0, jump: 2, special: 3 }`, `START_BUTTON = 9`, `DPAD_BUTTONS = { up: 12, down: 13, left: 14, right: 15 }`, `STICK_DEADZONE = 0.2`), stick axis digitizer (per-axis threshold, output `{-1, 0, 1}`), and `class GamepadInputCore { constructor(source: GamepadSource, padIndex = 0); read(): RawInput; }` with internal previous-button state and hard reset on null/disconnected pad.
- **Files:** `src/input/gamepad.ts` (new).
- **Tests:** `tests/input/gamepad.test.ts` (new) — SF1/SF2/SF7 criteria: button mapping, unmapped buttons, d-pad + stick digitization incl. deadzone, edge behavior through `InputTracker`, connect/disconnect mid-hold, `padIndex` 0 vs 1, no-DOM fakes.
- **Docs:** none yet (docs land in T6 to keep the feature doc coherent).
- **Size:** M. **Depends on:** none.

### T2 — Pure latest-edge device merge

- **What:** Add `src/input/deviceMerge.ts`: `DeviceFrame { raw: RawInput; prev: RawInput }`, `mergeDeviceFrames(frames: DeviceFrame[]): RawInput` implementing the per-channel rules in SF4 (edge wins → same-tick tie-break by array order → holding-device fallback by array order → default). Keep `mergeRawInputs` in `src/input/touch.ts` untouched.
- **Files:** `src/input/deviceMerge.ts` (new).
- **Tests:** extend `tests/input/gamepad.test.ts` with a `mergeDeviceFrames` describe block: all SF4 acceptance criteria plus a regression battery re-checking that `mergeDeviceFrames([{raw: kb, prev: kbPrev}, {raw: touch, prev: touchPrev}])` (third device all-zero/prev) equals the old two-way merge for the cases already covered in `tests/input/touch.test.ts`.
- **Docs:** none.
- **Size:** S. **Depends on:** none (independent of T1; uses only `RawInput`).

### T3 — Wire `navigator.getGamepads` into the fixed-timestep loop

- **What:** In `src/main.ts`: (a) `const gamepadSource = typeof navigator.getGamepads === 'function' ? () => navigator.getGamepads() : () => [] as (GamepadSnapshot | null)[];` (b) `const gamepad = new GamepadInputCore(gamepadSource, 0);` next to the keyboard/touch adapters; (c) replace `mergeRawInputs(keyboard.read(), touch.read())` with `mergeDeviceFrames([{ raw: keyboard.read(), prev: prevKeyboard }, { raw: touch.read(), prev: prevTouch }, { raw: gamepad.read(), prev: prevGamepad }])` updating the three `prev*` locals each step; (d) track `activeInputDevice` from the same frames (SF6 sticky rule) and pass it to the renderers (forward-looking: default `'keyboard'` until T5 lands, or land the plumbing now with strings still keyboard-only — pick one, keep it minimal); (e) drop the now-unused `mergeRawInputs` import.
- **Files:** `src/main.ts`.
- **Tests:** none unit-testable (browser boundary); covered by T1/T2 core+merge tests and the manual smoke in SF3.
- **Docs:** none.
- **Size:** M. **Depends on:** T1, T2.

### T4 — Gamepad-only menu navigation integration test

- **What:** No engine changes (verified). Add the SF5 integration test: drive `createMenuFlow(GAME_CONTENT)` + `GamepadInputCore` (fake source) + `InputTracker` through `advanceMenuFlow` for the full flow and back-edges, using `GAME_CONTENT` (real registry: Demo/Night Market/Paperboy paths, real rosters).
- **Files:** `tests/input/gamepad.test.ts` (new describe block; imports `advanceMenuFlow`/`createMenuFlow` from `src/engine/menu.ts`).
- **Tests:** is the task.
- **Docs:** none.
- **Size:** S. **Depends on:** T1 (menu.ts itself is untouched).

### T5 — Device-aware HUD control hints

- **What:** `src/render/menuRenderer.ts`: add `inputDevice?: 'keyboard' | 'gamepad'` (default `'keyboard'`) to the six render function signatures; introduce `menuHints(inputDevice)` string constants; swap splash lines (116/121), the `drawMenuHint` callers (209/367/453/557), and keep stageWon's next-stage hint device-neutral. `src/render/canvasRenderer.ts`: `renderGame` options gain `inputDevice`; `drawDeliveryHud` line 1111 becomes device-aware. `src/main.ts`: pass the tracked `activeInputDevice` into every render call. (Per DECISION N6: optionally add a brawler HUD hint line in `drawHud`.)
- **Files:** `src/render/menuRenderer.ts`, `src/render/canvasRenderer.ts`, `src/main.ts`.
- **Tests:** `tests/render/menu-hints.test.ts` (new) — Proxy `fillText`-capture pattern from `tests/render/path-select.test.ts`: for each screen, assert the keyboard hint string at default and the gamepad string with `inputDevice: 'gamepad'`; for the delivery HUD, render a delivery `GameState` following `tests/render/delivery.test.ts` and assert both hint variants.
- **Docs:** none.
- **Size:** M. **Depends on:** T3 (needs the tracked `activeInputDevice`).

### T6 — Documentation sync

- **What:** Update README.md (Controls table + gamepad paragraph + Project Structure lines), docs/ARCHITECTURE.md (Input Pipeline section), docs/GDD.md (Input Philosophy + M4), docs/CONTRIBUTING.md (parity rule + "Gamepad: Manual Device Checklist"). Details in §6.
- **Files:** `README.md`, `docs/ARCHITECTURE.md`, `docs/GDD.md`, `docs/CONTRIBUTING.md`.
- **Tests:** none (docs); full suite still required.
- **Size:** S. **Depends on:** T1–T5 (documents final behavior).

## 5. Test Plan

All tests in Vitest, plain node (no DOM), following the `tests/input/touch.test.ts` conventions. Fake-gamepad harness (shared helper at the top of `tests/input/gamepad.test.ts`):

```ts
function makePad(press: number[] = [], axes: [number, number] = [0, 0], connected = true) {
  const buttons = Array.from({ length: 16 }, (_, i) => ({ pressed: press.includes(i) }));
  return { connected, axes, buttons, id: 'fake-pad' };
}
let pads: Array<ReturnType<typeof makePad> | null> = [makePad()];
const source = () => pads; // mutate `pads` between ticks to simulate changes
```

1. **Button mapping (SF1).** One test per control: button 0 → `attack: true` only; 2 → `jump: true` only; 3 → `special: true` only; 9 → `pause: true` only. A second test asserts buttons 1, 4, 5, 6, 7, 8, 10, 11 produce an all-zero `RawInput`. A third asserts d-pad 12/13/14/15 → `moveY: -1 / moveY: +1 / moveX: -1 / moveX: +1` and that 12+14 held → `{ moveX: -1, moveY: -1 }`.
2. **Edge detection across ticks (SF2).** Fake pad, `InputTracker tracker`; tick sequence: nothing (t1), press A (t2), hold (t3–t4), release (t5), nothing (t6). Assert `attackPressed` true **only** at t2; `attack` true at t2–t4, false at t5–t6. Repeat for X (jumpPressed), Y (specialPressed), Start (pausePressed).
3. **d-pad analog thresholds / stick (SF1).** `axes[0]`/`axes[1]` sweep: `±0.05…±0.19` → 0 (deadzone), `±0.21` → `∓1` (sign: stick right → `moveX: 1`; stick down (positive `axes[1]`, W3C convention) → `moveY: 1`), full deflection `±1.0` → `±1`; diagonal `axes = [0.5, 0.5]` → `{ moveX: 1, moveY: 1 }`; d-pad overrides stick on the same axis when both active (document whichever wins — decision in T1; propose d-pad wins for determinism of intent).
4. **Connect/disconnect mid-game (SF2).** Pad connected holding attack at index 0; set `pads[0] = null` → next `read()` all false/zero; keep null for 10 ticks → all false (no stuck state); restore a fresh pad, press A → exactly one `attackPressed` edge. Also cover `connected: false` with non-empty `buttons` (some browsers report stale button states on disconnect) → still all false/zero.
5. **Keyboard + gamepad simultaneous — precedence (SF4).** `mergeDeviceFrames` cases (keyboard frame vs gamepad frame, previous frames supplied):
   - kb `moveX: 1` held (no change), gp `moveX: 0 → -1` (change) → merged `-1`.
   - kb `moveX: 1` held, gp `moveX: 0` → merged `1`.
   - kb `moveX: 1`, gp `moveX: -1`, **no** changes this tick → merged `-1` (gamepad first in merge order).
   - both flip attack rising same tick → `attack: true`; both flip falling same tick → `attack: false`.
   - kb releases attack (falling edge), gp holds attack (no change) → merged `false` (the edge wins — releasing on either device releases; document this explicitly in the rule text).
   - regression: two-device (kb + touch, gp all zero) equals legacy `mergeRawInputs` for the suite's existing cases.
6. **Menu navigation with gamepad only (SF5).** Real `GAME_CONTENT`, `createMenuFlow`, `GamepadInputCore`, `InputTracker`; sequence the full SF5 acceptance flow; assert screen transitions, wrap-around on d-pad, one-row-per-edge while held, back-edges via Y, and the final `start` request's `characterId/levelId/pathId`.
7. **In-game move/attack/jump/special/pause (SF2/SF3 pipeline).** Build a brawler `GameState` via `createGameState(GAME_CONTENT, { characterId, levelId, randomSeed })` (`src/engine/simulation.ts`) and step with `stepSimulation(state, frame, FIXED_DT, GAME_CONTENT)` using frames produced by the core:
   - `moveX: 1` for N ticks → `state.player.x` increases by roughly `walkSpeedX * N * FIXED_DT` (tolerance for facing/startup).
   - A-edge tick → `state.player.state === 'attack'` on the next read of state (attack startup window).
   - X-edge tick → `state.player.z > 0` within a couple of ticks (jump physics).
   - Y-edge → `specialPressed` observed at the pipeline level (assert via a frame probe, not state — `special` has no in-game effect yet; do not assert gameplay behavior).
   - Start-edge tick → `state.paused === true`; second Start-edge → `state.paused === false` (grounded in `src/engine/simulation.ts:837-838`).
8. **Slot 0 only (SF7).** `new GamepadInputCore(source, 1)` with `pads = [pad, null]` → all false/zero; `pads = [null, pad]` → full mapping works; `new GamepadInputCore(source)` (default) reads `pads[0]` and ignores `pads[1]` even when `pads[1]` has buttons pressed (no P2 behavior exists — asserted, not just documented).

## 6. Doc Updates

| Doc                    | Section                                                                                                                                | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `README.md`            | "Controls (Prototype)" table (~line 61)                                                                                                | Add rows: Move — d-pad or left stick; Attack — `A`; Jump — `X`; Special — `Y`; Pause — `Start`; Menu: move/confirm/back — d-pad / `A` / `Y`. Add a short "Gamepads" paragraph: standard gamepads are auto-detected when connected (no pairing UI), pad 0 controls P1, keyboard and gamepad can be used together (latest-edge-wins merge), control hints on screen reflect the active device.                                                                                                                                                                                                                                                   |
| `README.md`            | "Project Structure" (~line 114)                                                                                                        | `input/` line: "(keyboard and touch; gamepad ready)" → "(keyboard, touch, and gamepad)"; `tests/input` line: mention gamepad core tests.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `docs/ARCHITECTURE.md` | "Input Pipeline" (~lines 66–83)                                                                                                        | Update the diagram line "Keyboard + Touch / (future Gamepad)" → "Keyboard + Touch + Gamepad → RawInput"; add bullets: (a) `src/input/gamepad.ts` pure `GamepadInputCore` with injectable source — `src/main.ts` wires `navigator.getGamepads` (the only `navigator` reference), W3C mapping, stick deadzone 0.2, disconnect-safe; (b) `src/input/deviceMerge.ts` `mergeDeviceFrames` with the verbatim precedence rule (edge wins / same-tick tie-break gamepad→touch→keyboard / holding fallback / default); (c) pad index → input slot (pad 0 → slot 0) for Feature 7 co-op; (d) active-device render option (read-only, never `GameState`). |
| `docs/GDD.md`          | "Input Philosophy" (~line 27)                                                                                                          | Replace "Gamepad support remains a future adapter" with: gamepad adapter shipped (standard mapping, injectable core, latest-edge merge); menus and gameplay fully pad-navigable.                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `docs/GDD.md`          | Milestones → M4 (~line 40)                                                                                                             | Add note: "Gamepad lands before M4: pad index maps to input slot (pad 0 → slot 0), so local co-op inherits per-pad mapping without a second adapter."                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `docs/CONTRIBUTING.md` | Parity rule (~line 19) + new "Gamepad: Manual Device Checklist" section (next to "Touch Controls: Manual Device Checklist", ~line 196) | Parity rule: "provide a touch equivalent" → "provide touch and gamepad equivalents (gamepad uses the standard mapping — a new action needs a mapped button or stick axis)". Checklist: connect a standard pad; navigate the whole menu (splash → path → level → hero, back-edges, pause); play a brawler stage (move/attack/jump) and a delivery stage (throw/hop); hold a keyboard key while pressing the pad (precedence feel); disconnect mid-game and reconnect; verify HUD hint lines switch between key and gamepad wording.                                                                                                             |

No changes to `docs/NEW_FEATURES_PLAN.md` (it is the design authority and already links to this breakdown) or `AGENTS.md` (no rules change).

## 7. Branch & Commit Structure

Branch: `feature/gamepad` off `main` (branch name from the NEW_FEATURES_PLAN build-order table; Feature 8 is independent and may start before Feature 7's branch exists).

Run `npm run check` (typecheck, ESLint, Prettier check, all Vitest tests, production build) **before every commit** and commit only when green (AGENTS.md rule 6). Each commit below maps to one task; every prefix of the history must pass.

| #   | Commit                                                                               | Tasks |
| --- | ------------------------------------------------------------------------------------ | ----- |
| 1   | `feat(input): add headless gamepad core with injectable source and standard mapping` | T1    |
| 2   | `feat(input): add latest-edge device merge for keyboard, touch, and gamepad`         | T2    |
| 3   | `feat(input): wire navigator.getGamepads into the fixed-timestep loop`               | T3    |
| 4   | `test(input): verify gamepad-only menu navigation through the shared pipeline`       | T4    |
| 5   | `feat(render): reflect the active input device in control-hint lines`                | T5    |
| 6   | `docs: document gamepad controls, merge precedence, and device checklists`           | T6    |

Notes: commits 1–2 are engine-adjacent but touch only `src/input/` + tests, so `GameState`, content, and existing suites are unaffected; commit 3 is the only behavioral wiring and is smoke-tested manually (pad not required for the suite to pass); commit 4 is test-only; commit 5 changes render signatures additively (options default to `'keyboard'`, so any caller not yet updated still compiles and renders today's strings — this makes 3→5 individually green); commit 6 is docs.

## 8. Risks & Open Questions

**Risks**

1. **Analog sign convention cannot be unit-verified.** W3C standard gamepads report `axes[1]` positive = down, which matches `RawInput.moveY` positive = down (keyboard down → `+1`, `src/input/keyboard.ts`). If a browser reports a flipped Y axis, vertical movement and menu navigation invert. Unit tests assert the _assumed_ convention; the CONTRIBUTING device checklist must include "stick down moves the lane forward" on a real pad.
2. **Button-index vs. physical-label confusion across pad families.** The mapping is by W3C standard index (A=0, X=2, Y=3, Start=9). On PlayStation pads, physical face labels differ from Xbox letters but the _indices_ are identical, so behavior is correct — documentation must say "button A (index 0)" to avoid player confusion.
3. **Polling cadence vs. 60 Hz tick.** `navigator.getGamepads()` returns the current hardware state; polling once per fixed step (design) means on a 120/144 Hz display the read is sampled at most 60×/s, matching keyboard/touch semantics but adding up to one frame (~16 ms) of latency versus per-rAF polling. Low impact for beat-'em-up inputs; see DECISION N3.
4. **Stale button state on disconnect.** Some browsers/OSes keep reporting `pressed: true` on buttons of a disconnected pad for a moment. Mitigation in the core: `null` from the source **or** `connected: false` → hard reset to all false/zero (covered by test §5.4).
5. **`noUncheckedIndexedAccess`.** `pad.buttons[i]` and `pad.axes[i]` are `T | undefined`; the core must guard every index read (tests include a short-button-array pad).
6. **Active-device flicker (SF6).** A naive "last non-zero wins" rule flips the hint back to keyboard the moment the pad is released while a key is still held. The sticky rule in DECISION N4 avoids this; renderer tests must cover the transition cases.
7. **DOM type availability.** `Gamepad` types come from `lib: ["DOM"]` — fine for `main.ts`. The pure core uses the structural `GamepadSnapshot` instead, so it never depends on the DOM lib (and node tests never import it). If a future build strips the DOM lib from core-compiled targets, `main.ts` already types the source as `GamepadSource`.

**DECISION NEEDED**

- **N1 — Exact precedence rule.** Proposed (SF4): per-channel latest-edge-wins with same-tick tie-break order `[gamepad, touch, keyboard]`, holding-fallback by the same order, and **either device releasing a shared button releases it** (falling edge wins). Alternative: keep today's OR/sum semantics for everything (simplest; both devices always "act"; no documented precedence — contradicts plan 8.2). The plan mandates a documented rule, so confirm the proposed rule + tie-break order.
- **N2 — Analog stick in v1.** Proposed: left stick (axes 0/1) with deadzone 0.2, per-axis digitization to `{-1, 0, 1}` (mirrors `JOYSTICK_DEADZONE_RATIO`), d-pad wins over stick when both drive the same axis. Alternative: d-pad/cross buttons only in v1 (the plan text says "d-pad/cross" and never names the stick). Confirm stick inclusion and the d-pad-over-stick rule.
- **N3 — Polling cadence.** Proposed: poll once per fixed 60 Hz step inside the existing `frame()` loop (consistent with the other two adapters' per-step `read()` calls; deterministic). Alternative: poll every rAF and let the fixed step consume the latest (lower latency, slightly more work, still deterministic since the consumed frame is sampled at step time). Confirm cadence.
- **N4 — "Active device" for HUD hints.** Proposed sticky rule: switch `activeInputDevice` to a device when it produces an edge or becomes the only device with active input; default `'keyboard'`; a release never switches back by itself. Confirm the rule and whether `'touch'` should ever surface in the hint (v1 scope says keys vs. gamepad only — proposed: touch never changes the hint; it has its own visible overlay).
- **N5 — Gamepad type strategy.** Proposed: structural `GamepadSnapshot` in `src/input/gamepad.ts` (DOM `Gamepad` satisfies it in `main.ts` without a cast). Alternative: type the source directly as `() => (Gamepad | null)[]` using the DOM lib. Confirm the structural-interface approach.
- **N6 — Brawler HUD hint.** Proposed: device-aware hints only where hint lines already exist (splash, all `drawMenuHint` screens, delivery HUD). The brawler HUD (`drawHud`) currently has no key-hint line; adding one is optional scope creep — confirm yes/no (if yes, it joins T5).
- **N7 — Merge helper location.** Proposed: new `src/input/deviceMerge.ts`. Alternative: add `mergeDeviceFrames` to `src/input/gamepad.ts` (fewer files) or extend `src/input/touch.ts` (where `mergeRawInputs` lives). Confirm file placement; behavior is identical either way.
