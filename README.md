# DC Gazette Game

An arcade belt-scroller web game built around the fast lane movement, readable hits, big reactions, and colorful street-world energy of 80s beat-'em-ups. The TypeScript 2.5D engine is headless and unit-tested, with a custom HTML5 Canvas renderer. Visual art can lean into expressive anime-inspired illustration and AI-assisted production; pixel art is not a requirement. The current low-resolution renderer still gives imported art a pixelated presentation, so smooth anime rendering is a separate visual-engine task. Gameplay starts from an arcade-style flow: **splash → path select → level select → hero select → fight**, with per-stage hero rosters and stages grouped into selectable paths — the four-stage **Demo** route (a Downtown brawler, a claw-machine challenge, a Donut King possession race, and a key-chain puzzle), the four-stage **Night Market campaign**, and the three-stage **Paperboy** delivery route (timed paper route, traffic route, and a rival delivery race; delivery stages offer Gwen and Gabe and use a throw-papers loop).

## Quick Start

Requires Node.js `>=20`.

**Install dependencies (first time only):**

```bash
npm install
```

**Start the dev server (play locally):**

```bash
npm run dev
```

Then open the local URL printed in the terminal (by default `http://localhost:5173`).

## Live Demo

After GitHub Pages is enabled for the repository, the game is published at
[alexvoshell.github.io/dc-gazette-game](https://alexvoshell.github.io/dc-gazette-game/).
Pushes to `main` build and deploy the site through [`.github/workflows/pages.yml`](.github/workflows/pages.yml).

**Run unit tests (fast):**

```bash
npm test
```

_(Use `npm run test:watch` to re-run tests automatically while editing.)_

**Run all checks (typecheck, lint, format check, unit tests, and build):**

```bash
make test
```

_(Equivalently: `make check` or `npm run check`.)_

## Scripts

| Command                    | Description                                      |
| -------------------------- | ------------------------------------------------ |
| `npm run dev`              | Start the Vite dev server                        |
| `npm run build`            | Typecheck and build production bundle to `dist/` |
| `npm run preview`          | Preview the production build locally             |
| `npm test`                 | Run Vitest unit tests once                       |
| `npm run test:watch`       | Run Vitest in watch mode                         |
| `npm run typecheck`        | Run TypeScript compiler checks (`tsc --noEmit`)  |
| `npm run lint`             | Lint source and tests with ESLint                |
| `npm run format`           | Format files with Prettier                       |
| `npm run format:check`     | Check formatting without modifying files         |
| `npm run check`            | Run typecheck, lint, format check, tests & build |
| `make test` / `make check` | Same full check suite via `Makefile`             |

## Controls (Prototype)

| Action                                       | Keys                                    |
| -------------------------------------------- | --------------------------------------- |
| Move                                         | Arrow keys or `WASD`                    |
| Attack                                       | `Z` or `J`                              |
| Jump                                         | `X`, `K`, or `Space`                    |
| Throw paper (delivery stages)                | `Z` or `J` (attack repurposed)          |
| Bike hop (delivery stages)                   | `X`, `K`, or `Space` (jump repurposed)  |
| Drop claw (claw machine stage)               | `Z` or `J` (attack repurposed)          |
| Snatch donut (Donut King stage)              | `Z` or `J` (attack repurposed)          |
| Pick up / unlock / collect (key-chain stage) | `Z` or `J` (attack repurposed)          |
| Special                                      | `C` or `L` (placeholder hook)           |
| Pause                                        | `P` or `Enter`                          |
| Toggle hitboxes and enemy labels             | `H`                                     |
| Menu: move                                   | Arrow keys or `WASD`                    |
| Menu: confirm                                | `Z`, `J`, `X`, `K`, `Space`, or `Enter` |
| Menu: back                                   | `C` or `L`                              |
| Touch: show/hide overlay                     | “Touch” pill along the bottom edge      |
| Touch: move                                  | Virtual joystick (left side)            |
| Touch: attack                                | `A` button (right side)                 |
| Touch: jump                                  | `J` button during gameplay              |
| Touch: menu confirm                          | Tap the game canvas                     |
| Touch: menu back                             | `B` button (secondary action button)    |

The touch overlay auto-detects on load: it starts **on** in touch-capable browsers (phones, tablets, touchscreen laptops) and **off** in keyboard-only ones, and the choice does not persist between visits. Flip it either way with the bottom-edge pill. Taller screens place the controls below the width-fitted game; wider screens fit the game to available height and place the joystick and stacked action buttons at its sides. The secondary button is Jump during gameplay and Back (`B`) in menus. Tapping the canvas confirms the highlighted menu choice. Every keyboard control should have a touch equivalent as controls and menus evolve. Keyboard input always works, with or without the overlay.

The Paperboy delivery stages use the same input pipeline: `Z`/`J` (touch `A`) throws paper at the nearest eligible building and `X`/`K`/`Space` (touch `J`) is the bike hop — the existing attack and jump bindings repurposed in delivery stages, so the touch overlay works unchanged and pause stays `P`/`Enter`. These stages currently ship with procedural placeholder Canvas art rather than final sprite assets. The Demo challenge stages repurpose Attack the same way: `Z`/`J` (touch `A`) drops the claw on the claw machine stage, snatches the donut on the Donut King stage (steal from the rival or pick it up from the ground when in range), and on the key-chain stage is the context action — pick up a nearby key, use the carried key on a locked crate, or collect the revealed prize (the player carries at most one key at a time). `X`/`K`/`Space` (touch `J`) remains the hop.

Night Market music starts on the first key press or a click on the game screen. It starts and loops from 5 seconds into the track. Use **Start music** or **Mute music** below the screen to control playback. Music pauses with the game and when the tab is hidden. Punch effects play when a hit lands. Two health crates appear per stage, after waves two and three. They take two hits and heal the actor who breaks them, with a sound when HP is restored. Stage clear appears only after the final wave. Commando’s magic-wave sound plays on every attack, including misses.

## Access Profiles (URL)

Append a `profile` query parameter to the game URL to change what the menu exposes. A missing, empty, or unrecognized value behaves as `default`.

| Profile   | Paths & stages                                             | Characters                                    |
| --------- | ---------------------------------------------------------- | --------------------------------------------- |
| `default` | Night Market campaign and Paperboy                         | Each stage's authored roster                  |
| `unlock`  | Night Market campaign and Paperboy                         | Lars, Gwen, Gabe, and Commando on every stage |
| `dev`     | Every registered path, including the four-stage Demo route | Every registered character on every stage     |

In `dev` the menu screens show a small green `DEV` marker in the top-right corner. Profiles are convenience access modes for playtesting and review, not secure authorization — they hide menu rows rather than gating content, and the content registries are never mutated to simulate an unlock. The URL is parsed once in `src/main.ts`; the headless engine only ever sees the resolved profile value.

## Documentation

| Doc                                                                        | What's Inside                                                                                                                                                                                                                                       |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [docs/ARTIST_HANDOFF.md](docs/ARTIST_HANDOFF.md)                           | Start-here guide & delivery checklist for artists                                                                                                                                                                                                   |
| [docs/SPRITE_SPEC.md](docs/SPRITE_SPEC.md)                                 | Character animation sheet layout, anchors, and current renderer limits                                                                                                                                                                              |
| [docs/CHARACTER_PROMPTS.md](docs/CHARACTER_PROMPTS.md)                     | Reusable image prompts for heroes, enemies, and poses                                                                                                                                                                                               |
| [docs/LEVEL_PROMPTS.md](docs/LEVEL_PROMPTS.md)                             | Parallax stage layer specs, prop/pickup prompts, and stage briefs                                                                                                                                                                                   |
| [docs/PAPERBOY_CHARACTER_TUTORIAL.md](docs/PAPERBOY_CHARACTER_TUTORIAL.md) | Add a playable Paperboy rider or plan a rival's character visuals                                                                                                                                                                                   |
| [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md)                               | Workflow + guides: [Add a Character](docs/CONTRIBUTING.md#add-a-character), [Add an Enemy](docs/CONTRIBUTING.md#add-an-enemy), [Add a Level](docs/CONTRIBUTING.md#add-a-level), [Preview Art](docs/CONTRIBUTING.md#replace-or-preview-existing-art) |
| [docs/GDD.md](docs/GDD.md)                                                 | Game design document (concept, core loop, mechanics, roadmap)                                                                                                                                                                                       |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)                               | Engine architecture, content registry, 2.5D coordinates, input abstraction                                                                                                                                                                          |
| [docs/TODO.md](docs/TODO.md)                                               | Path progression and mobile control design notes, task breakdowns, and acceptance criteria                                                                                                                                                          |
| [docs/NEXT_ROUND_PLAN.md](docs/NEXT_ROUND_PLAN.md)                         | Access profiles and staged plans for the Claw Machine, Donut King, and key-chain Demo stages                                                                                                                                                        |
| [docs/NEW_FEATURES_PLAN.md](docs/NEW_FEATURES_PLAN.md)                     | Design for four new features: combat feel pack, wave director, local 2P co-op, and gamepad support                                                                                                                                                  |
| [docs/ROUND_DEV_PLAN.md](docs/ROUND_DEV_PLAN.md)                           | Round development index: build order, cross-feature dependencies, and per-feature task breakdowns in `docs/feature-breakdowns/`                                                                                                                     |
| [docs/PAPERBOY_PATH_PLAN.md](docs/PAPERBOY_PATH_PLAN.md)                   | Paperboy demo stages: gameplay designs, implementation handoffs, balance checklist, and initial headless playtest notes                                                                                                                             |
| [public/assets/README.md](public/assets/README.md)                         | Drop-in PNG asset folder tree                                                                                                                                                                                                                       |
| [AGENTS.md](AGENTS.md)                                                     | Repo conventions, doc checklist, and verification gates for AI contributors                                                                                                                                                                         |

## Project Structure

```text
public/assets/   Drop-in character/enemy sheets, portraits, stage layers, and audio
src/
  engine/        Headless 2.5D simulation (brawler, delivery, and challenge stage modes), schemas, registry, and menu flow (zero DOM/browser deps)
  content/       Data-only characters, enemies, levels (incl. per-stage delivery.yaml, challenge.yaml, and keychain.yaml), and paths (validated by unit tests)
  input/         Browser input adapters (keyboard and touch; gamepad ready)
  render/        Thin HTML5 Canvas 2D renderer, menu screens, sprite slicer, and fallback asset loader
  main.ts        Wires the fixed-timestep loop across the menu flow and simulation, content, and renderer
tests/
  engine/        Fast deterministic Vitest engine tests (simulation, combat, menu flow)
  content/       Schema, bounds, and spawn validation tests
  input/         Touch-to-RawInput mapping tests (pure core, no DOM)
  render/        Menu screen and sprite-frame indexing tests
docs/            Design, architecture, contributor, and artist handoff documentation
```

## License

The project is available under the [MIT License](LICENSE). Third-party names, artwork, and other material remain subject to their respective rights.
