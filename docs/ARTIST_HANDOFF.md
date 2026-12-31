# Artist Handoff Guide

Welcome! This folder contains the visual direction and integration steps for **DC Gazette Game**: an arcade belt-scroller shaped around the pace, lane play, hit reactions, and colorful street settings of 80s brawlers. Anime-inspired illustration and AI-assisted art are welcome; pixel art is not required. The current `320×224` renderer does produce a pixelated in-game result, so review a small in-game proof before producing a full cast.

## Start Here

1. Read [SPRITE_SPEC.md](SPRITE_SPEC.md) for animation-sheet cells, anchors, row layout, and renderer limits.
2. Copy prompts from [CHARACTER_PROMPTS.md](CHARACTER_PROMPTS.md) to generate heroes and enemies.
3. Copy prompts from [LEVEL_PROMPTS.md](LEVEL_PROMPTS.md) to generate stage parallax layers, props, and pickups.
4. For a Paperboy rider, follow [PAPERBOY_CHARACTER_TUTORIAL.md](PAPERBOY_CHARACTER_TUTORIAL.md) before adding art or stage roster entries.
5. Drop finished PNGs into [`public/assets/`](../public/assets/README.md) using the exact filenames below.

## Art Direction: Make the Action Read

The target is the feel of an arcade brawler: a player should read who is attacking, where the lanes are, and what a hit did in a quick glance. Art should help the play:

- Give each fighter a strong silhouette and clear windup, strike, hurt, and recovery poses.
- Keep the walkable street and delivery targets readable; busy backgrounds belong behind the action.
- Use expressive anime-inspired faces, bold outlines, cel-shaded light, and memorable color blocking while keeping cast designs original.
- AI-assisted illustration is welcome. Keep a reference image, palette, camera angle, and costume details consistent across every frame and portrait.
- Pixel art is an option, not a requirement. The current renderer is low resolution and pixelated, so make a small proof in game before generating a full cast or stage set.

## Delivery Checklist (Drop-In Paths)

### Characters & Enemies

| ID                | Role                     | Required Files                                                                                                            | Status                                                                                                               |
| ----------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `gabe`            | Paperboy delivery rider  | `public/assets/sprites/characters/gabe/sheet.png`<br>`public/assets/sprites/characters/gabe/portrait.png`                 | **Delivered** (generated idle/pedaling-walk/newspaper-swing rows, prev-frame conditioned; jump/hurt/KO original)     |
| `gwen`            | Paperboy delivery rider  | `public/assets/sprites/characters/gwen/sheet.png`<br>`public/assets/sprites/characters/gwen/portrait.png`                 | **Delivered** (generated idle/ride-bob/newspaper-swing rows on moped, prev-frame conditioned; jump/hurt/KO original) |
| `lars`            | Playable default hero    | `public/assets/sprites/characters/lars/sheet.png`<br>`public/assets/sprites/characters/lars/portrait.png`                 | **Delivered** (generated idle/walk/punch rows; jump/hurt/KO original)                                                |
| `street-hero`     | Playable starter hero    | `public/assets/sprites/characters/street-hero/sheet.png`<br>`public/assets/sprites/characters/street-hero/portrait.png`   | Needed (fallback active)                                                                                             |
| `brawler`         | Standard melee enemy     | `public/assets/sprites/enemies/brawler/sheet.png`                                                                         | Needed (fallback active)                                                                                             |
| `sprinter`        | Fast flanker enemy       | `public/assets/sprites/enemies/sprinter/sheet.png`                                                                        | Needed (fallback active)                                                                                             |
| `street-tough`    | Heavy neighborhood grunt | `public/assets/sprites/enemies/street-tough/sheet.png`<br>`public/assets/sprites/enemies/street-tough/portrait.png`       | **Delivered** (generated heavy-punch rows; jump/hurt/KO original; Night Market spawn)                                |
| `gang-banger`     | Mobile melee fighter     | `public/assets/sprites/enemies/gang-banger/sheet.png`<br>`public/assets/sprites/enemies/gang-banger/portrait.png`         | **Delivered** (generated punch rows; jump/hurt/KO original; Night Market spawn)                                      |
| `rudo`            | Agile kick fighter       | `public/assets/sprites/enemies/rudo/sheet.png`<br>`public/assets/sprites/enemies/rudo/portrait.png`                       | **Delivered** (generated front-kick rows; jump/hurt/KO original; Night Market spawn)                                 |
| `gordo`           | Heavy kick fighter       | `public/assets/sprites/enemies/gordo/sheet.png`<br>`public/assets/sprites/enemies/gordo/portrait.png`                     | **Delivered** (generated front-kick rows; jump/hurt/KO original; Night Market spawn)                                 |
| `maduro`          | Bathroom wing boss       | `public/assets/sprites/enemies/maduro/sheet.png`<br>`public/assets/sprites/enemies/maduro/portrait.png`                   | **Delivered** (generated punch rows; jump/hurt/KO original; Stage 5 boss)                                            |
| `guard-commander` | Senior compound guard    | `public/assets/sprites/enemies/guard-commander/sheet.png`<br>`public/assets/sprites/enemies/guard-commander/portrait.png` | **Delivered** (generated tazer rows; jump/hurt/KO original; Maduro stages)                                           |
| `maduro-guard`    | Compound guard           | `public/assets/sprites/enemies/maduro-guard/sheet.png`<br>`public/assets/sprites/enemies/maduro-guard/portrait.png`       | **Delivered** (generated baton rows; jump/hurt/KO original; Maduro stages)                                           |
| `jeva`            | Mobile melee fighter     | `public/assets/sprites/enemies/jeva/sheet.png`<br>`public/assets/sprites/enemies/jeva/portrait.png`                       | **Delivered** (generated pipe-swing rows; jump/hurt/KO original; Night Market spawn)                                 |
| `commando`        | Magic-wave hero          | `public/assets/sprites/characters/commando/sheet.png`<br>`public/assets/sprites/characters/commando/portrait.png`         | **Delivered** (generated idle/walk/signal-box attack rows, slung rifle jostle; jump/hurt/KO original)                |

### Levels

| ID                         | Stage                        | Optional / Recommended Layer Files                                                                                                                                                                                                          | Status                                                                                    |
| -------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `stage-01-downtown`        | Demo Stage: Downtown Strip   | `public/assets/stages/stage-01-downtown/sky.png`<br>`public/assets/stages/stage-01-downtown/far.png`<br>`public/assets/stages/stage-01-downtown/mid.png`<br>`public/assets/stages/stage-01-downtown/ground.png`                             | Needed (fallback active)                                                                  |
| `stage-02-night-market`    | Stage 2: Night Market        | `public/assets/stages/stage-02-night-market/sky.png`<br>`public/assets/stages/stage-02-night-market/far.png`<br>`public/assets/stages/stage-02-night-market/mid.png`<br>`public/assets/stages/stage-02-night-market/ground.png`             | **Delivered** (default stage)                                                             |
| `stage-03-maduro-compound` | Stage 3: Maduro Compound     | `public/assets/stages/stage-03-maduro-compound/sky.png`<br>`public/assets/stages/stage-03-maduro-compound/far.png`<br>`public/assets/stages/stage-03-maduro-compound/mid.png`<br>`public/assets/stages/stage-03-maduro-compound/ground.png` | Delivered                                                                                 |
| `stage-04-maduro-chambers` | Stage 4: Maduro Chambers     | `public/assets/stages/stage-04-maduro-chambers/sky.png`<br>`public/assets/stages/stage-04-maduro-chambers/ground.png`                                                                                                                       | Full-height ground (`1108×224`); far & mid omitted                                        |
| `stage-05-maduro-bathroom` | Stage 5: Maduro Bathroom     | `public/assets/stages/stage-05-maduro-bathroom/ground.png`                                                                                                                                                                                  | Single full-height ground (`1056×224`); sky & far omitted                                 |
| `stage-09-claw-machine`    | Demo Challenge: Claw Machine | (none — procedural placeholder Canvas art; optional layer drop-in later)                                                                                                                                                                    | Placeholder art in use (cabinet, four prizes, claw)                                       |
| `stage-10-donut-king`      | Demo Challenge: Donut King   | `public/assets/stages/paperboy-neighborhood/sky.png`<br>`public/assets/stages/paperboy-neighborhood/far.png`<br>`public/assets/stages/paperboy-neighborhood/mid.png`<br>`public/assets/stages/paperboy-neighborhood/ground.png`             | **Reuses** the Paperboy parallax layers; rider, rival & donut are procedural placeholders |
| `stage-11-key-chain`       | Stage 11: Key Chain          | (none — procedural placeholder Canvas art; optional layer drop-in later)                                                                                                                                                                    | Placeholder art in use (keys, locked/opened crates, crown)                                |

Each stage folder also contains its own `music.mp3` placeholder copy of the current song. Replace that file independently as each new stage track is delivered.

### Shared Extras

- `public/assets/sprites/background/caracas-lead/sheet.png` — Delivered decorative sidewalk walker, using idle and walk rows of the standard64 sheet.
- `public/assets/sprites/props/health-crate/` — Delivered `intact.png`, `damaged.png`, `broken.png` at 48×40 with ground anchor (24, 38).
- `public/assets/sprites/props/` — Other destructible street props and pickups
- `public/assets/sprites/ui/` — Flashing `"GO!"` arrow, HUD icons, title logo

## How to Preview Your Art Live

The game automatically loads any PNG placed at the paths above and seamlessly falls back to colored placeholder silhouettes for anything not yet delivered.

```bash
npm run dev
```

Open `http://localhost:5173` and refresh after replacing a PNG:

- Press **`H`** to toggle hitbox/hurtbox debug boxes so you can check foot alignment and punch reach.
- Walk left and right to verify horizontal flipping (`facing = -1`) and parallax scrolling rates.

## Adding a Brand-New Character, Enemy, or Level

You don't need to touch engine code to propose new roster entries:

1. Pick a short lowercase kebab-case ID (e.g., `reporter-max`, `stage-02-subway`).
2. Deliver the PNGs into `public/assets/sprites/characters/<id>/` (or `enemies/<id>/`, `stages/<id>/`).
3. Share a short brief (name, speed/HP feel, color palette, attack description) or follow the step-by-step developer guides in [CONTRIBUTING.md](CONTRIBUTING.md):
   - [Replace or Preview Existing Art](CONTRIBUTING.md#replace-or-preview-existing-art)
   - [Add a Character](CONTRIBUTING.md#add-a-character)
   - [Add an Enemy](CONTRIBUTING.md#add-an-enemy)
   - [Add a Level](CONTRIBUTING.md#add-a-level)

## Related Docs

- [SPRITE_SPEC.md](SPRITE_SPEC.md) — Animation sheet layout, anchors, and current renderer limits
- [CHARACTER_PROMPTS.md](CHARACTER_PROMPTS.md) — Reusable prompts & cast briefs
- [LEVEL_PROMPTS.md](LEVEL_PROMPTS.md) — Parallax stage layer prompts & briefs
- [PAPERBOY_CHARACTER_TUTORIAL.md](PAPERBOY_CHARACTER_TUTORIAL.md) — Add a Paperboy rider or plan a rival visual
- [public/assets/README.md](../public/assets/README.md) — Drop-in folder tree
- [GDD.md](GDD.md) — Game vision & milestones
- [ARCHITECTURE.md](ARCHITECTURE.md) — How fallback rendering & content work
- [README.md](../README.md) — Quick start commands & controls
