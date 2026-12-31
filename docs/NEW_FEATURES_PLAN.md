# Next Round: New Feature Designs (Features 5–8)

**Status:** design only, nothing implemented yet. This document is the design companion to [NEXT_ROUND_PLAN.md](NEXT_ROUND_PLAN.md) (Phases 1–4: URL access profiles + the three Demo challenge stages — Claw Machine, Donut King, Key-Chain). It adds four features drawn from the open GDD milestones: M1 Combat Feel, M2 Stage Flow, M4 Multiplayer, and the planned gamepad input adapter.

Each feature has a detailed, code-grounded task breakdown in `docs/feature-breakdowns/`:

| #   | Feature                 | Breakdown                                   |
| --- | ----------------------- | ------------------------------------------- |
| 5   | Arcade Combat Feel Pack | `feature-breakdowns/05-combat-feel-pack.md` |
| 6   | Wave Director & Chaos   | `feature-breakdowns/06-wave-director.md`    |
| 7   | Local 2P Co-op Brawler  | `feature-breakdowns/07-local-coop.md`       |
| 8   | Gamepad Support         | `feature-breakdowns/08-gamepad.md`          |

## Why these four

NEXT_ROUND_PLAN makes the Demo path testable (access profiles) and adds three small self-contained challenges. The features below deepen the core brawler loop instead of adding more stages:

- **Feature 5** attacks the weakest feel layer today: single-attack-with-cooldown combat with no chains, air attacks, or stagger.
- **Feature 6** adds pacing (camera-lock wave zones with a "GO!" prompt) and street chaos (destructible props, health coins) that the GDD lists as M2.
- **Feature 8** is small and de-risks input early; it also sets up per-slot gamepad mapping for Feature 7.
- **Feature 7** is the biggest new system (local co-op) and lands last, on top of stable combat and input slots.

---

## Feature 5 — Arcade Combat Feel Pack (GDD M1)

Goal: make brawler combat read like an 80s arcade beat-'em-up — chains, an air attack, a dash, and stagger — while staying fully deterministic and reusing the existing animation sheets.

### 5.1 Three-hit jab combo

- Pressing Attack chains hit 1 → hit 2 → hit 3 when the next Attack press lands inside the combo window (measured in ticks from the end of the previous hit's active frames).
- Each hit has its own `AttackSpec` (damage, range, active window, knockback, hitstun). Hit 3 applies a long hitstun and a small launch (upward `vz`) so it can trigger a knockdown.
- Per-character combo timing data lives on the character definition (schemas extension), so characters can feel different.
- HUD shows a combo counter (x2, x3) near the player; hits land with the existing hit-flash/hurt reaction.

### 5.2 Jump kick

- Pressing Attack while airborne (`z > 0`, not already attacking) performs one aerial kick per jump: a down-forward hitbox at the player's current height.
- One air attack per jump (`airAttackUsed` flag, reset on landing). No air juggling or air cancels in v1.
- Short landing recovery so the jump-kick-land is readable.

### 5.3 Dash attack

- Uses the existing `special` input (already in `RawInput`).
- A forward dash: fixed speed for ~0.22 s, dash duration plus a short tail of invulnerability frames, hits every enemy in the path, small knockback, ~0.8 s cooldown.
- Dash direction = facing in v1 (no held-direction variant).

### 5.4 Enemy knockdown and stagger

- Specific hits (combo hit 3, dash, and heavy hits) put the enemy into a new `knocked-down` actor state: toppled for ~1.2 s, invulnerable, cannot act; gets back up with ~0.4 s of invulnerability.
- Bosses (maduro) are knockdown-immune in v1 — document the exception.

### 5.5 Player i-frames

- After being hit, the player is invulnerable for ~0.5 s with a blink, reusing the existing `Player.invulnTimer` field so no state shape change is required.

### Explicitly out of scope (v1)

- Grab/throw (needs per-character throws animation and target locking — deferred).
- Air combo cancels, per-enemy stagger variants, and any new sheet art (the renderer may mirror/scale existing attack-row frames for kick/dash; placeholder feel is acceptable until M3 art).

### Determinism and tests

All windows are tick-based. Required coverage: combo window open/closed edges, combo reset on out-of-range whiff, single air attack per jump, dash i-frame window, knockdown → get-up transition, knockdown immunity, player i-frame overlap, and brawler tests still passing.

---

## Feature 6 — Wave Director & Street Chaos (GDD M2)

Goal: give brawler stages staged pacing (camera-lock wave zones with a "GO!" arrow) and interactive street furniture (destructible props with health-coin drops).

### 6.1 Camera-lock wave zones

- Optional per-stage authored data: `waveZones: [{ triggerX, lockSpan or cameraX, spawnX, telegraphSeconds }]`.
- When an armed zone's `triggerX` is crossed: the camera locks to the zone span, the wave's enemies spawn at `spawnX` (off-screen right) after a ~0.4 s "!" telegraph, and the renderer draws a large "GO!" arrow prompt while locked (renderer reads zone state; no renderer-owned logic).
- When the zone's enemies are all defeated: the camera unlocks and a forward "GO!" arrow guides the player to the next trigger.
- Stages without `waveZones` keep today's wave behavior exactly — backward compatible. Demo and Night Market stages opt in; the Maduro boss stage keeps its current flow in v1.

### 6.2 Destructible street props

- Authored data: `props: [{ id, kind, x, y, hp, drop? }]` with placeholder kinds `vending-cart`, `hydrant`, `fruit-crate`.
- Props are attackable using the existing overlap checks; on destruction they burst into 3–4 procedural shard pieces with deterministic velocities and a ~0.5 s fade, emit a short knockback pulse on nearby actors, and optionally drop a pickup.
- Props do not block enemy pathing in v1 (enemies walk past them).

### 6.3 Health coin pickups

- A new pickup entity (bounces on the ground, ~6 s lifetime, +10 HP, benefits the collector) dropped by configured props.
- Extends the existing health-crate economy (crates reveal after authored waves) rather than replacing it.

### Explicitly out of scope (v1)

Boss encounter changes, prop-based blocking or enemy pathing, and final prop art.

### Determinism and tests

Zone lock/unlock and camera clamping, spawn timing, telegraph, prop destruction + drop, coin pickup/expiry, and a no-zone stage behaving exactly as before.

---

## Feature 7 — Local 2-Player Co-op Brawler (GDD M4, first step)

Goal: two players on one keyboard/device beat the waves together on brawler stages. This is the first step of the M4 milestone; versus and 3–4 players are explicitly later.

### 7.1 Slot-aware input

- The input tracker becomes slot-aware: slot 0 keeps today's keyboard + touch bindings; slot 1 adds a P2 keyboard layout (arrow keys plus two letters for attack/jump — exact keys chosen during breakdown with no conflicts with P1) and, on touch devices, a P2 overlay on the right half of the screen.
- Every tick produces one `InputFrame` per active slot, all flowing through the same `RawInput` pipeline.

### 7.2 Mode select

- A SOLO / CO-OP toggle on the hero-select screen (menu reducer extension, still a pure headless reducer).
- In co-op, P2 picks their own character after P1 (second selection pass), and the stage starts only when both players confirm.

### 7.3 Two-player simulation

- Brawler stage state carries `players: Player[]` (one or two) instead of a single player.
- Waves are shared; the stage completes when waves are clear regardless of how many players survive; the stage fails only when **all** players are down.
- v1: a downed player stays down (no revive, no assist). Pickups benefit the collector. Score is shared and both players' kills count.

### 7.4 Rendering and HUD

- Both players draw through the existing `drawPlayer`; a small P1/P2 tag over each head; per-player HP bars (P1 top-left, P2 top-right); P2 touch controls render only when a touch device and co-op are both active.

### Explicitly out of scope (v1)

Versus mode, 3–4 players, co-op on delivery or challenge stages (brawler stages only), and any networked play.

### Determinism and tests

Per-slot input framing, both characters selectable, stage fail only when all players down, shared waves, per-collector pickups, and solo stages behaving exactly as before.

---

## Feature 8 — Gamepad Support

Goal: standard gamepads work in menus and in-game, through the same headless input pipeline as keyboard and touch.

### 8.1 Headless adapter

- New `src/input/gamepad.ts` module. It takes an **injectable** gamepad source (`() => (Gamepad | null)[]`): `src/main.ts` wires `navigator.getGamepads`, and tests inject a fake. The engine and content layers never see `navigator`.
- Poll each input tick. Standard mapping: d-pad/cross → `moveX`/`moveY`, button A → `attack`, X → `jump`, Y → `special`, Start → `pause`. Edge-detect presses into `InputFrame`.

### 8.2 Menus and in-game

- Gamepad frames flow through the same `RawInput` pipeline; keyboard and gamepad inputs are merged with a documented precedence rule (whichever produced the latest edge wins).
- The full menu flow (path select, level select, hero select, pause) is navigable with d-pad + A.

### 8.3 Slot readiness

- Pad index maps to input slot (pad 0 → slot 0), so Feature 7's co-op inherits gamepad support without a second adapter.

### 8.4 HUD hints

- The on-screen control-hint line reflects the active input device (keys vs. gamepad buttons).

### Explicitly out of scope (v1)

Per-game remapping UI, rumble, and more than two pads.

### Tests

Fake-gamepad polling, edge detection, button mapping, connect/disconnect, keyboard+gamepad merge precedence, and menu navigation with a gamepad.

---

## Combined build order (Phases 1–4 + Features 5–8)

| Order | Feature                           | Suggested branch          | Why this order                                                                    |
| ----- | --------------------------------- | ------------------------- | --------------------------------------------------------------------------------- |
| 1     | Phase 1 — URL access profiles     | `feature/access-profiles` | Foundation for testing every Demo feature; URL dev profiles first.                |
| 2     | Phase 2 — Challenge mode + Claw   | `feature/challenge-claw`  | Establishes the third stage mode; gates stages 10–11.                             |
| 3     | Phase 3 — Donut King              | `feature/donut-king`      | Second small challenge on the new foundation.                                     |
| 4     | Phase 4 — Key-Chain Puzzle        | `feature/key-chain`       | Third challenge; completes the Demo path.                                         |
| 5     | Feature 5 — Combat Feel Pack      | `feature/combat-feel`     | Deepens brawler combat; sequential with Feature 6 to avoid `simulation.ts` churn. |
| 6     | Feature 6 — Wave Director & Chaos | `feature/wave-director`   | Camera/wave/prop systems on top of stable combat.                                 |
| 7     | Feature 8 — Gamepad Support       | `feature/gamepad`         | Small, independent; before co-op so co-op can be tested on pads.                  |
| 8     | Feature 7 — Local 2P Co-op        | `feature/local-coop`      | Largest system; builds on stable combat, wave flow, and input slots.              |

## Shared review checklist (applies to every feature)

- One branch per feature; finish the previous feature's playtests before starting the next (except Feature 8, which is independent).
- Update `README.md`, `docs/GDD.md`, `docs/ARCHITECTURE.md`, and `docs/CONTRIBUTING.md` only where behavior or workflows changed; keep cross-links accurate.
- Add engine, content, menu, and renderer tests with each change; run `npm run check` (typecheck, lint, format:check, test, build) before every commit.
- Manually play affected stages with **both** keyboard and touch. Use placeholder art to tune fun and difficulty before final visuals.
- Preserve the hard rules: renderers only read state; engine/content never touch browser globals; all gameplay is deterministic tick-based logic.
