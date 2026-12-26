# Sprite & Art Technical Specification

Every sprite and background follows a fixed arcade spec so all characters share one animation system with zero per-character rendering hacks.

## Screen & Scale

- **Virtual canvas:** `320 × 224` px (nearest-neighbor / pixelated scaling in browser)
- **Standard body collision box:** `20 × 36` px, depth tolerance `10` px
- **Walkable ground belt:** `y = 132` (back sidewalk edge) to `y = 212` (foreground curb)
- **Recommended visual height of a standing fighter:** ~`34–42` px tall inside the `64 × 64` cell

## Standard Fighter Sheet (`standard64`)

- **File format:** 32-bit PNG with **transparent background** (no baked drop shadow!)
- **Cell size:** **`64 × 64` px**
- **Facing direction:** **Always facing RIGHT** (the engine flips horizontally when moving left)
- **Foot anchor:** Bottom-center of the fighter's feet at **`(32, 60)`** inside each `64 × 64` cell
- **Layout:** Uniform grid — rows are animation states, columns are frames left-to-right

### Row Layout (`sheet.png`)

MVP requires rows **0–5** (minimum sheet width: `6 × 64 = 384` px, minimum height: `6 × 64 = 384` px).
Rows **6–10** are reserved for Milestone M1 (`11 × 64 = 704` px tall).

| Row | State Key     | Frames | FPS | Loop | Notes                                             | Priority |
| --- | ------------- | ------ | --- | ---- | ------------------------------------------------- | -------- |
| 0   | `idle`        | 4      | 6   | Yes  | Rhythmic fighting-stance bob                      | **MVP**  |
| 1   | `walk`        | 6      | 10  | Yes  | Full belt-scroller stride cycle                   | **MVP**  |
| 2   | `jump`        | 3      | 8   | No   | (1) takeoff, (2) apex tuck, (3) landing prep      | **MVP**  |
| 3   | `attack`      | 3      | 14  | No   | (1) windup, (2) extended punch/strike, (3) recoil | **MVP**  |
| 4   | `hurt`        | 2      | 10  | No   | Sharp hitstun recoil leaning left                 | **MVP**  |
| 5   | `defeated`    | 1      | 1   | No   | Flat KO pose along bottom baseline (`y = 60`)     | **MVP**  |
| 6   | `attack2`     | 3      | 14  | No   | Combo follow-up (cross/hook)                      | M1       |
| 7   | `attack3`     | 4      | 14  | No   | Combo finisher with motion smear                  | M1       |
| 8   | `jump_attack` | 2      | 10  | No   | Flying jump kick                                  | M1       |
| 9   | `special`     | 4      | 12  | No   | Spinning crowd-clear attack                       | M1       |
| 10  | `knockdown`   | 4      | 10  | No   | Air tumble, bounce, push up, recover              | M1       |

### Boss Sprite Option (`96 × 96`)

For oversized stage bosses, use **`96 × 96` px** cells with foot anchor `(48, 90)` and the same row order above. Mention the cell size in the brief so we register a matching animation map.

### Background Walkers

Decorative walkers use the standard64 idle and walk rows. The renderer scales them to their sidewalk depth and never creates hitboxes.

### Health Crate Prop

The three crate poses use transparent 48×40 PNGs with a ground anchor at (24, 38). The renderer briefly shows a green vial when the crate breaks. The crate art has no health marker overlay. See [LEVEL_PROMPTS.md](LEVEL_PROMPTS.md#props--pickups-publicassetsspritesprops).

### HUD Portrait (`portrait.png`)

- **Size:** `32 × 32` px (or deliver `64 × 64` px crisp pixels and we scale cleanly)
- **Format:** Transparent PNG, bust facing slightly right, bold dark outline, no border or text

## Style Rules

1. **Bold dark outline:** `1 px` dark purplish-black outline around characters so silhouettes pop against every street palette.
2. **No baked ground shadows:** The renderer draws dynamic ellipse shadows on `(x, y)` that shrink during jumps.
3. **Hard pixel edges:** Export using **nearest-neighbor** resizing — avoid bilinear/bicubic blur or semi-transparent fringes.
4. **Chroma key workflow:** When using AI generators that cannot output true alpha, generate on flat **`#FF00FF`** magenta, remove the background cleanly, snap pixels to the `64 × 64` grid, and export transparent PNG.
5. **Palette clarity:** Keep player heroes bright/warm and easy to spot at a glance; give enemies distinct silhouettes and contrasting hues (cool purples, teals, dark jackets).

## Related Docs

- [ARTIST_HANDOFF.md](ARTIST_HANDOFF.md) — Delivery checklist & live preview instructions
- [CHARACTER_PROMPTS.md](CHARACTER_PROMPTS.md) — Copy-paste pose prompts matching this grid
- [LEVEL_PROMPTS.md](LEVEL_PROMPTS.md) — Stage layer specs, prop & pickup prompts
- [CONTRIBUTING.md](CONTRIBUTING.md#replace-or-preview-existing-art) — How to preview art & add characters, enemies, or levels
- [public/assets/README.md](../public/assets/README.md) — Asset drop-in folders
- [ARCHITECTURE.md](ARCHITECTURE.md) — How coordinates, depth sorting, and sprite fallback work
