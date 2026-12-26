# Level, Parallax & Prop Image Prompts

Technical specs and copy-paste prompts for building side-scrolling `320×224` belt-scroller stages.

---

## Stage Layer Stack & Parallax Speeds

Every stage renders four horizontal seamlessly tiling PNG layers back-to-front:

| File         | Scroll Rate     | Drawn Y Region | Target Height | Transparency               |
| ------------ | --------------- | -------------- | ------------- | -------------------------- |
| `sky.png`    | `0.0×` (static) | `0 .. 132`     | `132` px      | Opaque OK                  |
| `far.png`    | `0.25×`         | `0 .. 132`     | `132` px      | Transparent above skyline  |
| `mid.png`    | `0.65×`         | `0 .. 132`     | `132` px      | Transparent above roofline |
| `ground.png` | `1.0×`          | `124 .. 224`   | `100` px      | Opaque street + sidewalk   |

- **Width:** Any clean tileable width works (recommended **`320` px** or **`512` px** wide, repeating seamlessly horizontally!).
- **Walkable street lane:** Players and enemies walk between **`y = 132`** (sidewalk curb) and **`y = 212`** (bottom lip of asphalt). Leave the middle clear of giant obstacles so combat stays readable.
- **Contrast tip:** Keep background saturation slightly calmer than character outlines so fighters always pop clearly off the street!

---

## Master Environment Style Prefix

> Early-1990s Konami arcade beat-'em-up pixel art environment, inspired by The Simpsons Arcade and TMNT: Turtles in Time. Crisp 16-bit chunky pixels, bold dark outlines, lively stylized retro color palette, hand-pixeled look, no characters, no text watermarks, no blur, no anti-aliasing.

---

## Stage Layer Prompts

Replace **`[THEME]`** with the stage brief below (or a new stage idea).

### `sky.png` (Backdrop — static)

> `[ENV STYLE]` Seamless horizontal tileable sky backdrop for `[THEME]`. Stylized flat pixel color bands and chunky retro clouds, warm glowing horizon near the bottom edge. No buildings, no ground, no characters.

### `far.png` (Far Skyline — `0.25×` scroll)

> `[ENV STYLE]` Seamless horizontal tileable distant silhouette layer for `[THEME]`, viewed straight-on. Muted deep blue/indigo/violet shapes with sparse warm lit window clusters along the lower half. Solid flat magenta (#FF00FF) above the skyline for easy cutout. No foreground props, no characters.

### `mid.png` (Midground Wall / Storefronts — `0.65×` scroll)

> `[ENV STYLE]` Seamless horizontal tileable street wall / storefront facade for `[THEME]`, viewed straight-on from slightly above sidewalk level. Bold recognizable landmarks repeating cleanly left-to-right, resting flush along the bottom edge. Solid flat magenta (#FF00FF) above the roofline for easy cutout. No road, no characters.

### `ground.png` (Walkable Street & Sidewalk — `1.0×` scroll)

> `[ENV STYLE]` Seamless horizontal tileable ground plane for `[THEME]`, slight 3/4 belt-scroller top-down perspective: concrete sidewalk and curb along the top 14%, wide flat playable street surface across the middle 74% with subtle wear marks/stripes, dark bottom curb edge along the lowest 12%. No characters, no tall props blocking the lane, no drop shadows.

---

## Background Walkers

Caracas Lead walks along the sidewalk in Night Market only. The character is decorative and never participates in combat. Background sheets live in `public/assets/sprites/background/`.

## Props & Pickups (`public/assets/sprites/props/`)

All five stages contain at most two health crates, appearing after wave two and wave three. Each takes two hits and restores up to 35 HP to the actor who breaks it. The delivered crate poses live in `public/assets/sprites/props/health-crate/`.

Generate props at `32×32` or `48×48` px on flat `#FF00FF` magenta with no baked ground shadow:

### Destructible Prop

> Early-1990s Konami arcade pixel art street prop (`[PROP: dented metal trash can / wooden shipping crate / retro newspaper vending box]`), 3/4 belt-scroller view, bold dark outline, bright cel shading, solid flat magenta (#FF00FF) background, no shadow. Show two evenly spaced states side-by-side: intact and smashed open.

### Health / Score Pickup

> Early-1990s arcade beat-'em-up pixel art pickup item (`[ITEM: hot pizza slice / steaming coffee cup / golden rolled newspaper bundle]`), chunky vibrant 16-bit pixels, thick dark outline, crisp arcade shine highlight, solid flat magenta (#FF00FF) background, no text, no shadow.

---

## Ready-to-Use Stage Briefs

### `stage-01-downtown` — Demo Stage: Downtown Strip

Downtown includes the neighborhood enemy types. Night Market is Lars-only and uses Street Tough, Gang Banger, Rudo, Gordo, and Jeva. The three Maduro stages use only Maduro Guard and Guard Commander. Enemy waves draw from the stage roster before repeating types.

- **Folder:** `public/assets/stages/stage-01-downtown/`
- **`[THEME]`:** Vibrant dusk 1990s city avenue — purple-to-amber sunset sky (`#1C1842` → `#47285D` → `#C85A3B`), indigo city skyline, red-brick storefronts with glowing yellow windows, red awnings, blue doors, a corner newsstand and diner sign, concrete sidewalk, dark slate asphalt with dashed golden center lane line (`#E7C64D`).
- **Stage width:** `960` px (repeats tiles smoothly 3× at `320` px wide).
- **Music:** Placeholder copy of the current track at `public/assets/stages/stage-01-downtown/music.mp3`, starting at five seconds.
- **Recommended props:** newspaper vending box, metal trash can, wooden crate; pickups: pizza slice, coffee cup.

### `stage-02-night-market` — Stage 2: Night Market

- **Cutscene:** `public/assets/cutscenes/night-market-complete.mp4` plays after the final wave. Players can skip it.
- **Folder:** `public/assets/stages/stage-02-night-market/`
- **`[THEME]`:** Dense neighborhood market street below a violet dusk skyline, with a distant indigo city silhouette, small storefronts and kiosko, and a calm dark asphalt lane.
- **Stage width:** `960` px. The supplied wide paintings are reduced into parallax layers; the street source is cropped below the storefronts so buildings stay in the mid layer and the fight lane remains clear.
- **Status:** Wired as the default stage. Source images can be reprocessed with `scripts/build_stage_layers.py` using the four source PNGs.
- **Music:** `public/assets/stages/stage-02-night-market/music.mp3` starts and loops from the five-second position during play.
- **Recommended props:** kiosk papers, trash cans, and street crates; pickups: coffee cup or wrapped snack.

### `stage-03-maduro-compound` — Stage 3: Maduro Compound

- **Assets:** Delivered `sky.png`, `far.png`, `mid.png`, and `ground.png` in `public/assets/stages/stage-03-maduro-compound/`. The layers show a rainy mountain skyline, compound buildings, the perimeter gate, and the wet roadway. The ground uses the dedicated street painting, cropped to remove the wall above the sidewalk and tiled horizontally. To replace only the street, run `python3 scripts/build_maduro_layers.py --ground path/to/street.png --out-dir public/assets/stages/stage-03-maduro-compound`.
- **Mood:** Rainy night with a dark mountain skyline, fortified buildings and a reflective roadway.
- **Roster:** Commando is the only selectable hero. Use Maduro Guard and Guard Commander, with wave sizes `2, 3, 4, 4`.
- **Music:** Placeholder copy of the current track at `public/assets/stages/stage-03-maduro-compound/music.mp3`, starting at five seconds. Replace this file when the Compound song is ready.
- **Health crates:** Two crates appear after waves two and three, matching the Night Market schedule.

### `stage-04-maduro-chambers` — Stage 4: Maduro Chambers

- **Assets:** Placeholder copies of `sky.png`, `far.png`, and `ground.png` are in `public/assets/stages/stage-04-maduro-chambers/`; replace each with Chambers artwork. Keep the midground omitted for the open compound look.
- **Roster:** Commando only; use Maduro Guard and Guard Commander with wave sizes `2, 3, 4, 4`.
- **Music:** Placeholder copy at `public/assets/stages/stage-04-maduro-chambers/music.mp3`, starting at five seconds.
- **Health crates:** Two crates appear after waves two and three.

### `stage-05-maduro-bathroom` — Stage 5: Maduro Bathroom

- **Assets:** Placeholder copies of `sky.png`, `far.png`, and `ground.png` are in `public/assets/stages/stage-05-maduro-bathroom/`; replace each with Bathroom artwork. Keep the midground omitted for the open compound look.
- **Roster:** Commando only; use Maduro Guard and Guard Commander with wave sizes `2, 3, 4, 4`.
- **Music:** Placeholder copy at `public/assets/stages/stage-05-maduro-bathroom/music.mp3`, starting at five seconds.
- **Health crates:** Two crates appear after waves two and three.

### Ideas for Next Stages (Copy Template Below)

- `stage-02-newsroom` — Late-night print shop & buzzing newsroom floor (fluorescent greens/ambers, rolling paper drums, desks in midground).
- `stage-06-subway` — Gritty tiled underground Metro platform (teal/slate tiles, arched beams, train tracks along bottom edge, warning stripe curb).
- `stage-07-rooftop` — Windy midnight rooftop showdown above the glowing city skyline (neon billboards, AC units, water towers).

---

## New Stage Proposal Template

When handing off a new stage concept, share:

- **Stage ID:** `stage-XX-short-name`
- **Mood / Palette:** 3–5 main colors (keep ground calm so fighters stand out)
- **Key Landmarks:** What shows up in `far.png` and `mid.png`?
- **Stage Width:** Multiple of `320` px (e.g. `960`, `1280`, `1600`)
- **Suggested Enemy Mix:** Grunts, sprinters, bruisers, boss

## Related Docs

- [ARTIST_HANDOFF.md](ARTIST_HANDOFF.md) — Delivery checklist & folder paths
- [SPRITE_SPEC.md](SPRITE_SPEC.md) — Fighter & prop scale rules
- [CHARACTER_PROMPTS.md](CHARACTER_PROMPTS.md) — Hero & enemy prompts
- [CONTRIBUTING.md](CONTRIBUTING.md#add-a-level) — Step-by-step guide to wire a new stage into the game
- [public/assets/README.md](../public/assets/README.md) — Drop-in asset folder tree
- [ARCHITECTURE.md](ARCHITECTURE.md) — Playable belt coordinates & parallax loader
