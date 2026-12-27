# Game Design Document (GDD)

## Vision

A punchy, brightly colored early-90s arcade belt-scroller set in a stylized street world — inspired by Konami classics (_The Simpsons_, _TMNT: Turtles in Time_). Easy to pick up in seconds, responsive to play, and built on a clean deterministic engine.

## Core Loop

1. Scroll along a 2.5D street stage from left to right.
2. Fight waves of enemies using positioning (X/Y lane alignment), jumping (Z height), and primary attacks. Commando’s magic wave hits the first eligible enemy ahead within range.
3. Defeat each enemy wave, move forward to bring on the next wave, and choose a hero for the next stage after victory. Stages are grouped into selectable paths; the next stage is always the following stage of the selected path, and completing a path's final stage returns to the title screen with the default path selected.
4. Break health crates in two hits to restore up to 35 HP to the actor who breaks them.
5. Rack up score and survive with limited HP (and future lives/continues).

Night Market is Lars-only and plays a cutscene after its final wave. Maduro Compound, Maduro Chambers, and Maduro Bathroom are Commando-only stages with larger waves, night backdrops, and two health crates after waves two and three. Maduro Guard and Guard Commander are exclusive to the Maduro stages, which exclude the Night Market roster.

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
- [x] **M2.7 — Paperboy Demo Path:** Three delivery-mode stages on a discriminated brawler/delivery stage union: stage-06 Paper Route (timed — throw paper at far/near buildings), stage-07 Paper Traffic (lane traffic plus a finish line; the hop clears traffic), and stage-08 Paper Race (deterministic rival rider with WIN/TIE/RIVAL WINS on the stage-won screen). Per-stage `delivery.yaml` validated at load, a headless `updateDelivery` pipeline, a `stageFailed` retry/back screen for timeouts, and procedural placeholder Canvas art — the delivery loop is distinct from brawler combat and no brawler stages changed. Final art and audio remain out of scope for the demo. See [PAPERBOY_PATH_PLAN.md](PAPERBOY_PATH_PLAN.md) for the detailed design, handoff tasks, and initial headless playtest balance notes.
- [ ] **M3 — Art & Audio:** Final pixel art characters/tiles delivered into `public/assets/`, Web Audio retro SFX & music hooks.
- [ ] **M4 — Multiplayer:** Local 2–4 player input slots (the mobile touch overlay shipped in M2.6).

## Related Docs

- [README.md](../README.md) — Quick start & controls
- [ARCHITECTURE.md](ARCHITECTURE.md) — Headless engine & data-driven content design
- [TODO.md](TODO.md) — Path progression and mobile control implementation notes with device checks
- [PAPERBOY_PATH_PLAN.md](PAPERBOY_PATH_PLAN.md) — Paperboy stage designs and beginner-dev implementation handoffs
- [CONTRIBUTING.md](CONTRIBUTING.md) — Step-by-step guides to add characters, enemies, levels, and art
- [ARTIST_HANDOFF.md](ARTIST_HANDOFF.md) — Start-here artist checklist
- [SPRITE_SPEC.md](SPRITE_SPEC.md) — Sprite sheet & resolution specs
- [CHARACTER_PROMPTS.md](CHARACTER_PROMPTS.md) & [LEVEL_PROMPTS.md](LEVEL_PROMPTS.md) — Ready-to-use image prompts
