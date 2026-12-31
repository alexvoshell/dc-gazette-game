# Game Design Document (GDD)

## Vision

A punchy arcade belt-scroller grounded in the 80s brawler play approach: quick lane reads, responsive movement, distinct enemy tells, impactful hits, and lively street stages. The visual direction favors expressive anime-inspired character illustration and cinematic, colorful backgrounds. AI-assisted art is welcome when designs stay consistent and readable. Pixel art is one possible treatment, not a project requirement. The current low-resolution renderer will still pixelate artwork in game; smooth anime presentation needs a separate renderer and resolution upgrade.

## Core Loop

1. Scroll along a 2.5D street stage from left to right.
2. Fight waves of enemies using positioning (X/Y lane alignment), jumping (Z height), and primary attacks. Commando’s magic wave hits the first eligible enemy ahead within range.
3. Defeat each enemy wave, move forward to bring on the next wave, and choose a hero for the next stage after victory. Stages are grouped into selectable paths; the next stage is always the following stage of the selected path, and completing a path's final stage returns to the title screen with the default path selected.
4. Break health crates in two hits to restore up to 35 HP to the actor who breaks them.
5. Rack up score and survive with limited HP (and future lives/continues).

Night Market offers Lars and Commando and plays a cutscene after its final wave. Maduro Compound and Maduro Chambers are Commando-only stages with larger waves, night backdrops, and two health crates after waves two and three, featuring Maduro Guard and Guard Commander. Maduro Bathroom is a single-wave Commando-only boss fight against Maduro (`520` HP, enlarged `1.35×` silhouette, and a ranged soccer-ball kick attack). All three Maduro enemies are exclusive to the Maduro stages and excluded from the Night Market and Downtown rosters.

## Coordinate Feel & Arcade Juice

- **2.5D Belt-Scroller Lanes:** Depth alignment matters (`|a.y - b.y| <= tolerance`).
- **Hitstop:** Brief 3-frame freeze on landing attacks for tactile arcade impact.
- **Knockback & Flash:** Clear visual feedback on hit without needing complex animations yet.
- **Ground Shadows:** Shadows stay grounded at `(x, y)` and shrink with jump height `z` so players can always read depth in midair.

## Input Philosophy

- Simple web interface with keyboard and touch controls kept in parity.
- Clean input abstraction (`RawInput`) so new input sources never touch engine code: keyboard and the on-screen touch overlay (virtual joystick, Attack, context-sensitive Jump/Back, tap-to-confirm) merge into the same pipeline, and Gamepad support remains a future adapter. When a control is added or changed, provide a touch equivalent.
- Pre-game menus reuse the same input pipeline: confirm = attack/jump edge, back = special edge, navigation = rising edges of `moveY`. The menu flow itself is a pure headless reducer (`src/engine/menu.ts`).

## Milestones

- [x] **M0 — Foundation:** Local Git repo, headless 2.5D engine skeleton, Canvas 2D placeholder renderer, unit tests, docs, CI workflow.
- [x] **M0.5 — Extensible Content & Artist Pipeline:** Data-driven characters/enemies/levels (`src/content/`), sprite sheet slicer + fallback loader, artist handoff specs and prompts.
- [ ] **M1 — Combat Feel:** 3-hit jab combo, jump kick, dash attack, grab/throw, enemy knockdowns and invulnerability frames.
- [ ] **M2 — Stage Flow:** Camera-lock wave zones ("GO!" arrow prompt), destructible street props, health pickups, boss encounter.
- [x] **M2.5 — Pre-game Flow:** Splash screen (reuses Night Market parallax), path select, level select, and hero select driven by a headless, unit-tested menu state machine; per-stage hero rosters via `LevelDef.availableCharacterIds`.
- [x] **M2.6 — Paths & Touch Controls:** Stages grouped into selectable paths (Demo; Night Market campaign — the third, Paperboy, path shipped in M2.7) with path-scoped progression and reset to the default path on completion; responsive touch overlay (fixed digital joystick, Attack, context-sensitive Jump/Back, tap-to-confirm, safe-area aware) feeding the shared `RawInput` pipeline. Layout compares viewport to the 10:7 playfield: controls sit below on taller screens and beside it on wider screens.
- [x] **M2.7 — Paperboy Demo Path:** Three delivery-mode stages on a discriminated brawler/delivery stage union: stage-06 Paper Route (timed — throw paper at far/near buildings), stage-07 Paper Traffic (lane traffic plus a finish line; the hop clears traffic), and stage-08 Paper Race (deterministic rival rider with WIN/TIE/RIVAL WINS on the stage-won screen; both riders keep moving during delivery for the current balance). Per-stage `delivery.yaml` validated at load, a headless `updateDelivery` pipeline, a `stageFailed` retry/back screen for timeouts, and procedural placeholder Canvas art — the delivery loop is distinct from brawler combat and no brawler stages changed. Final art and audio remain out of scope for the demo. See [PAPERBOY_PATH_PLAN.md](PAPERBOY_PATH_PLAN.md) for the detailed design, handoff tasks, and balance notes.
- [x] **M2.8 — Access Profiles:** URL-selected access profiles (`?profile=default|unlock|dev`, read once at the browser entry point) enforced by a pure headless policy (`src/engine/access.ts`) as read-only views over paths, stages, and characters. The same policy gates path select, level select, hero select, stage-start validation, and progression, so a hidden stage or unavailable character is unreachable even from stale menu state; `dev` menu screens show a green `DEV` marker. Content registries are never mutated.
- [x] **M2.9 — Challenge Stage Foundation & Claw Machine:** third stage mode `challenge` with discriminated per-kind configs, established by stage-09-claw-machine: the player actor is the claw carriage (walk speeds, clamped to the cabinet bounds), Attack drops the claw through a deterministic ready→lowering→gripping→rising→result phase machine, and the grip is evaluated once at the lowering→gripping transition — overlap catches the prize (stage win) while three misses fail the stage (`challenge-failed` → retry/back screen). Placeholder procedural Canvas cabinet art, challenge HUD with attempts counter, a new `StageOutcome` variant, and the Demo path now runs Downtown → claw machine. The key-chain puzzle (Phase 4) builds on the same foundation.
- [x] **M2.10 — Donut King (challenge Phase 3):** stage-10-donut-king, the second challenge sub-kind on the M2.9 foundation: cumulative possession — the donut's holder (`player` / `rival` / `ground`) accrues time only while holding, and the first to bank `targetHoldSeconds` (8 s, tunable in `challenge.yaml`) wins immediately. The player's Attack is a ranged snatch (steal from the rival or pick up from the ground; edge- and cooldown-gated) — no damage in this mode. One deterministic rival rider (reaction cadence, keep-out retreat, steal cooldown; no RNG). The `donut-king` `StageOutcome` (win / rival-wins plus both cumulative totals) routes win → stage-won and rival-wins → stage-failed. The Demo path now runs Downtown → claw machine → Donut King, and the menu keeps the selected rider across rideable routes.
- [x] **M2.11 — Key Chain (challenge Phase 4):** stage-11-key-chain, the third challenge sub-kind on the M2.9 foundation: a data-described key/lock/crate chain authored in a sibling `keychain.yaml` (ground keys, crates with `lockId` / `requiredKeyId` / `contentId`, a prize, and `winItemId`), where Attack is the context action — pick up a nearby key, use the carried key on a locked crate, or collect the revealed prize. The player carries at most one key; a wrong key is never consumed (a 0.3 s red flash on the crate); opening a crate consumes the matching key and reveals its contents for 0.8 s; collecting the configured prize ends the stage as `completed` and routes to stage-won (no failure path in the Demo). Load-time validation includes the fixed-point `keyChainReachable` check that the chain can reach the prize. Procedural placeholder Canvas art (gold keys, locked/opened crates, crown prize) with a CARRYING / HANDS EMPTY HUD chip, and the Demo path now runs Downtown → claw machine → Donut King → key chain, ending at PATH COMPLETE.
- [ ] **M3 — Art & Audio:** Final character, enemy, and stage art delivered into `public/assets/`; settle the renderer path for anime-inspired source art (current low-resolution output versus a smoother presentation); Web Audio arcade SFX and music hooks.
- [ ] **M4 — Multiplayer:** Local 2–4 player input slots (the mobile touch overlay shipped in M2.6).

## Related Docs

- [README.md](../README.md) — Quick start & controls
- [ARCHITECTURE.md](ARCHITECTURE.md) — Headless engine & data-driven content design
- [TODO.md](TODO.md) — Path progression and mobile control implementation notes with device checks
- [PAPERBOY_PATH_PLAN.md](PAPERBOY_PATH_PLAN.md) — Paperboy stage designs and beginner-dev implementation handoffs
- [CONTRIBUTING.md](CONTRIBUTING.md) — Step-by-step guides to add characters, enemies, levels, and art
- [ARTIST_HANDOFF.md](ARTIST_HANDOFF.md) — Start-here artist checklist
- [SPRITE_SPEC.md](SPRITE_SPEC.md) — Animation sheet layout and current rendering limits
- [PAPERBOY_CHARACTER_TUTORIAL.md](PAPERBOY_CHARACTER_TUTORIAL.md) — Add a playable Paperboy rider or plan a race rival visual
- [NEXT_ROUND_PLAN.md](NEXT_ROUND_PLAN.md) — Access profiles and the staged Demo challenge plan (claw machine, donut king, key-chain)
- [NEW_FEATURES_PLAN.md](NEW_FEATURES_PLAN.md) — Design for four follow-on features: combat feel pack, wave director, local 2P co-op, and gamepad
- [ROUND_DEV_PLAN.md](ROUND_DEV_PLAN.md) — Round build order, cross-feature dependencies, and per-feature task breakdowns
- [CHARACTER_PROMPTS.md](CHARACTER_PROMPTS.md) & [LEVEL_PROMPTS.md](LEVEL_PROMPTS.md) — Ready-to-use image prompts
