# Game Design Document (GDD)

## Vision

A punchy, brightly colored early-90s arcade belt-scroller set in a stylized street world — inspired by Konami classics (_The Simpsons_, _TMNT: Turtles in Time_). Easy to pick up in seconds, responsive to play, and built on a clean deterministic engine.

## Core Loop

1. Scroll along a 2.5D street stage from left to right.
2. Fight waves of enemies using positioning (X/Y lane alignment), jumping (Z height), and melee strikes.
3. Defeat active waves to unlock camera progression and advance toward stage encounters/bosses.
4. Rack up score and survive with limited HP (and future lives/continues/pickups).

## Coordinate Feel & Arcade Juice

- **2.5D Belt-Scroller Lanes:** Depth alignment matters (`|a.y - b.y| <= tolerance`).
- **Hitstop:** Brief 3-frame freeze on landing attacks for tactile arcade impact.
- **Knockback & Flash:** Clear visual feedback on hit without needing complex animations yet.
- **Ground Shadows:** Shadows stay grounded at `(x, y)` and shrink with jump height `z` so players can always read depth in midair.

## Input Philosophy

- Simple web interface with keyboard controls first.
- Clean input abstraction (`RawInput`) so on-screen mobile touch controls and Gamepad support can plug in later without touching engine code.

## Milestones

- [x] **M0 — Foundation:** Local Git repo, headless 2.5D engine skeleton, Canvas 2D placeholder renderer, unit tests, docs, CI workflow.
- [ ] **M1 — Combat Feel:** 3-hit jab combo, jump kick, dash attack, grab/throw, enemy knockdowns and invulnerability frames.
- [ ] **M2 — Stage Flow:** Camera-lock wave zones ("GO!" arrow prompt), destructible street props, health pickups, boss encounter.
- [ ] **M3 — Art & Audio:** Sprite sheet animation pipeline, pixel art characters/tiles, Web Audio retro SFX & music hooks.
- [ ] **M4 — Multiplayer & Mobile:** Local 2–4 player input slots, optional responsive touch controls overlay.
