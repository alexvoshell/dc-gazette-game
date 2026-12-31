# Level, Parallax & Prop Image Prompts

Technical specs and copy-paste prompts for building side-scrolling `320×224` belt-scroller stages. Aim for a vivid 80s arcade brawler world: clear lanes for combat and delivery, expressive storefronts, dramatic color, and a strong sense of place. Anime-inspired painted backgrounds and AI-assisted source art are welcome; pixel art is not a requirement.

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

> Original anime-inspired 80s arcade beat-'em-up environment illustration. Hand-painted cel-animation background with bold shapes, confident linework, saturated dusk colors, layered storefronts and street landmarks, cinematic but readable composition. Keep the playable belt open and visually distinct. No characters, lettering, logos, or UI. Design an original world rather than copying a specific game or cartoon.

---

## Stage Layer Prompts

Replace **`[THEME]`** with the stage brief below (or a new stage idea).

### `sky.png` (Backdrop — static)

> `[ENV STYLE]` Seamless horizontal tileable sky backdrop for `[THEME]`. Use broad painted color fields, layered evening clouds, and a warm glowing horizon near the bottom edge. No buildings, ground, or characters.

### `far.png` (Far Skyline — `0.25×` scroll)

> `[ENV STYLE]` Seamless horizontal tileable distant skyline for `[THEME]`, viewed straight-on. Use soft painted silhouettes in deep blue, indigo, and violet with sparse warm lit windows along the lower half. Keep the upper sky transparent or on a separate flat magenta (#FF00FF) key area. No foreground props or characters.

### `mid.png` (Midground Wall / Storefronts — `0.65×` scroll)

> `[ENV STYLE]` Seamless horizontal tileable street wall and storefront facade for `[THEME]`, viewed straight-on from slightly above sidewalk level. Give each storefront a distinct awning, window, and sign shape; repeat landmarks cleanly left-to-right and rest the layer flush along the bottom edge. Keep roof area transparent or on a separate flat magenta (#FF00FF) key area. No road or characters.

### `ground.png` (Walkable Street & Sidewalk — `1.0×` scroll)

> `[ENV STYLE]` Seamless horizontal tileable ground plane for `[THEME]`, slight 3/4 belt-scroller top-down perspective: concrete sidewalk and curb along the top 14%, wide clear playable street surface across the middle 74% with restrained wear marks and lane stripes, dark bottom curb edge along the lowest 12%. No characters, no tall props blocking the lane, no baked character shadows.

---

## Background Walkers

Caracas Lead walks along the sidewalk in Night Market only. The character is decorative and never participates in combat. Background sheets live in `public/assets/sprites/background/`.

## Props & Pickups (`public/assets/sprites/props/`)

All five stages contain at most two health crates, appearing after wave two and wave three. Each takes two hits and restores up to 35 HP to the actor who breaks it. The delivered crate poses live in `public/assets/sprites/props/health-crate/`.

Generate props at `32×32` or `48×48` logical px, with transparency where possible (or flat `#FF00FF` for removal) and no baked ground shadow:

### Destructible Prop

> Anime-inspired arcade brawler street prop (`[PROP: dented metal trash can / wooden shipping crate / retro newspaper vending box]`), 3/4 belt-scroller view, confident outline and bright cel shading, solid flat magenta (#FF00FF) background, no baked shadow. Show two evenly spaced states side-by-side: intact and smashed open.

### Health / Score Pickup

> Anime-inspired arcade brawler pickup item (`[ITEM: hot pizza slice / steaming coffee cup / golden rolled newspaper bundle]`), bold readable shape, thick dark outline, cel-shaded color and a crisp arcade shine highlight, solid flat magenta (#FF00FF) background, no text or baked shadow.

---

## Ready-to-Use Stage Briefs

### `stage-01-downtown` — Demo Stage: Downtown Strip

Downtown offers Lars, Street Hero, Commando, Gwen, and Gabe and includes the neighborhood enemy types. Night Market offers Lars and Commando and uses Street Tough, Gang Banger, Rudo, Gordo, and Jeva. The three Maduro stages use only Maduro Guard and Guard Commander. Enemy waves draw from the stage roster before repeating types.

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

- **Assets:** Chambers uses `sky.png` and the supplied, white-keyed `ground.png` (`1108×224`, matching the original horizontal-to-vertical aspect ratio) in `public/assets/stages/stage-04-maduro-chambers/`. Both far and midground layers are omitted. The ground artwork fills the full canvas height (`groundFullHeight: true`), with full-height sky visible behind its transparent window openings. Movement is limited to the bottom fifth of the screen (`minY: 179`).
- **Roster:** Commando only; use Maduro Guard and Guard Commander with wave sizes `2, 3, 4, 4`.
- **Music:** Placeholder copy at `public/assets/stages/stage-04-maduro-chambers/music.mp3`, starting at five seconds.
- **Health crates:** Two crates appear after waves two and three.

### `stage-05-maduro-bathroom` — Stage 5: Maduro Bathroom

- **Assets:** The bathroom is a single full-scene layer: the supplied 1584×672 artwork is prepared by `scripts/build_bathroom_ground.py` into a `1056×224` mirrored tile at `public/assets/stages/stage-05-maduro-bathroom/ground.png`. Sky, far, and midground are all omitted (`groundFullHeight: true`). Movement is limited to the bottom fifth of the screen (`minY: 179`) so actors stay on the tiled floor.
- **Roster:** Commando only; single-wave boss fight (`waves: [1]`) against Maduro (`520` HP, `1.35×` scale, soccer-ball ranged kick) alone.
- **Music:** Placeholder copy at `public/assets/stages/stage-05-maduro-bathroom/music.mp3`, starting at five seconds.
- **Health crates:** None (single-wave boss duel).

### `stage-09-claw-machine` — Demo Challenge: Claw Machine

- **Mode:** `challenge` (claw machine) — the second Demo path stage, after the Downtown brawler. The player slides the claw carriage with the movement keys and drops the claw with Attack; catch any one of the four prizes within three attempts to win, and missing all three opens the retry/back failure screen. There is no brawler combat on this stage.
- **Art status:** Procedural placeholder Canvas art for now (cabinet back panel, four prize shapes, cable and claw) — no parallax layer files are required. If final art is produced, keep the four prize silhouettes (duck, donut, key, cassette) distinct and readable at the low-resolution canvas, and place cabinet chrome outside the playfield.
- **Layout reference:** the cabinet interior spans x 120–840 / y 140–204 of the playfield; prizes sit at (220, 160) duck, (380, 190) donut, (560, 150) key, and (740, 196) cassette.
- **Folder:** `public/assets/stages/stage-09-claw-machine/` — no files required yet.
- **Music:** none (no `musicUrl`).

### `stage-10-donut-king` — Demo Challenge: Donut King

- **Mode:** `challenge` (donut king) — the third Demo path stage, after the claw machine. Possession race: the donut's holder (player, rival, or ground) accrues hold time only while holding it, and the first rider to bank 8 total seconds wins immediately (the target is tunable in `challenge.yaml`). The player's Attack is a snatch — steal from the rival or pick up from the ground within reach — and the rival is one deterministic rider with a keep-out retreat. There is no brawler combat on this stage.
- **Art status:** Reuses the Paperboy parallax layers; the rider, rival, and donut are procedural placeholder Canvas art for now (no extra prop files required). If final art is produced, keep the donut distinct from the claw machine's prize silhouettes and readable at the low-resolution canvas.
- **Layout reference:** the donut rests at (560, 176) until picked up; the player starts at (480, 172) and the rival spawns 36 stage units to the left. The rival keeps a 24-unit Chebyshev distance from the player while holding; the snatch reach is 32 × 24.
- **Folder:** `public/assets/stages/stage-10-donut-king/` — no files required yet.
- **Music:** the third Paperboy track (`paperboyMusicUrls[2]`).

### `stage-11-key-chain` — Demo Challenge: Key Chain

- **Mode:** `challenge` (key puzzle) — the fourth and final Demo path stage, after Donut King. A fetch-and-open chain: pick up a key, carry it (at most one at a time), use it on the matching locked crate, and collect the revealed prize to win. Attack is the context action — pick up / unlock / collect — and a wrong key is never consumed (a brief red flash on the crate). There is no brawler combat on this stage.
- **Art status:** Procedural placeholder Canvas art for now (gold keys, locked and opened crates with `LOCKED · NEEDS KEY` / `OPENED` labels, crown prize) — no parallax layer files are required. If final art is produced, keep the keys, crates, and crown distinct from the claw machine's prize silhouettes and readable at the low-resolution canvas.
- **Layout reference:** Key A rests at (896, 182) on the right side; the player starts at (68, 174) on the left. crate-1 at (160, 156) needs Key A and holds Key B; crate-3 at (480, 190) needs Key B and holds Key C; crate-2 at (320, 170) needs Key C and holds the gazette-crown prize. The interaction window is 28 × 14 stage units around the player.
- **Folder:** `public/assets/stages/stage-11-key-chain/` — no files required yet.
- **Music:** none (no `musicUrl`).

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
- [PAPERBOY_CHARACTER_TUTORIAL.md](PAPERBOY_CHARACTER_TUTORIAL.md) — Add a playable Paperboy rider
- [CONTRIBUTING.md](CONTRIBUTING.md#add-a-level) — Step-by-step guide to wire a new stage into the game
- [public/assets/README.md](../public/assets/README.md) — Drop-in asset folder tree
- [ARCHITECTURE.md](ARCHITECTURE.md) — Playable belt coordinates & parallax loader
