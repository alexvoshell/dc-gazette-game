# Character Art & Animation Integration

This document describes how artwork connects to the current game renderer. It is a technical handoff, not a pixel-art style mandate. The visual direction is expressive 80s arcade brawler action: strong silhouettes, animated posing, bold color, readable hit reactions, and lively urban settings. Anime-inspired illustration and AI-assisted art are welcome; see [ARTIST_HANDOFF.md](ARTIST_HANDOFF.md) for the style brief.

## Current Renderer Limits

- **Logical canvas:** `320 × 224` game units.
- **Canvas scaling:** the renderer currently disables image smoothing and scales the logical canvas with hard edges. Smooth anime linework, gradients, and small facial details will be reduced to a pixelated presentation in game.
- **Character output size:** the standard animation map draws each frame into a `64 × 64` logical area. Artwork can be created larger for clean editing, but the visible result still passes through the current low-resolution canvas.
- **Gameplay body:** standard collision box is `20 × 36` units; visual art does not define collision or attack reach.
- **Ground belt:** `y = 132` (back sidewalk edge) to `y = 212` (foreground curb).

For an anime presentation with smooth edges at runtime, the renderer and virtual-resolution approach need a separate upgrade. Until then, AI-generated anime-inspired art can still establish character identity and pose, but preview the actual in-game reduction before finalizing the full cast.

## Standard Character Sheet (`standard64`)

- **File:** transparent PNG; do not bake in the ground shadow because the renderer draws it dynamically.
- **Source cell:** `64 × 64` px for `standard64`.
- **Facing:** draw each pose facing right; the renderer flips it when the actor faces left.
- **Foot anchor:** bottom center of the feet at `(32, 60)` in the cell.
- **Layout:** rows are animation states; columns are frames from left to right.
- **Silhouette:** keep hands, feet, props, and hair inside the cell and away from neighboring frames. Leave enough contrast between the figure and both bright and dark stage art.

| Row | State key     | Frames | FPS | Loop | Action brief                                      | Priority |
| --- | ------------- | -----: | --: | :--: | ------------------------------------------------- | :------: |
| 0   | `idle`        |      4 |   6 | Yes  | Relaxed fighting stance or delivery-ready pose    |   MVP    |
| 1   | `walk`        |      6 |  10 | Yes  | Clear belt-scroller stride; keep feet on baseline |   MVP    |
| 2   | `jump`        |      3 |   8 |  No  | Takeoff, tucked apex, landing preparation         |   MVP    |
| 3   | `attack`      |      3 |  14 |  No  | Windup, readable strike, recovery                 |   MVP    |
| 4   | `hurt`        |      2 |  10 |  No  | Sharp recoil with a clear direction of impact     |   MVP    |
| 5   | `defeated`    |      1 |   1 |  No  | Knocked-out pose on the ground baseline           |   MVP    |
| 6   | `attack2`     |      3 |  14 |  No  | Combo follow-up                                   |    M1    |
| 7   | `attack3`     |      4 |  14 |  No  | Combo finisher with a strong action pose          |    M1    |
| 8   | `jump_attack` |      2 |  10 |  No  | Flying jump kick                                  |    M1    |
| 9   | `special`     |      4 |  12 |  No  | Crowd-clear special                               |    M1    |
| 10  | `knockdown`   |      4 |  10 |  No  | Tumble, bounce, push up, recover                  |    M1    |

MVP sheets use at least six columns (`384` px wide) and six rows (`384` px high). Reserve rows 6–10 when building the complete M1 sheet (`704` px high).

## Other Art Assets

- **Oversized boss:** `96 × 96` source cells with foot anchor `(48, 90)` need a matching animation map. Confirm the game-space draw size with the developer before delivery.
- **HUD portrait:** `32 × 32` logical pixels, bust facing slightly toward screen center. A larger source image is fine; the current canvas still scales it to the small HUD size.
- **Background walkers:** use the standard idle and walk rows. They are decorative and have no combat hitboxes.
- **Health crate:** transparent `48 × 40` PNGs with ground anchor `(24, 38)`.
- **Stage art:** deliver separate sky, far, mid, and ground layers as described in [LEVEL_PROMPTS.md](LEVEL_PROMPTS.md).

## Visual Direction

- Favor dynamic, readable poses and expressive character acting over tiny surface detail.
- Use anime-inspired faces, confident ink-like outlines, cel-shaded light, and distinctive silhouettes as a starting point; keep designs original.
- Separate heroes, rivals, and enemies through shape language, clothing, and color so the action reads quickly on a moving stage.
- Avoid baked ground shadows, text, UI, scenery behind character frames, and effects that obscure the body silhouette.
- AI-generated art can supply pose references or production frames. Keep one approved design reference and palette for every frame so the character remains consistent across animation states.

## Related Docs

- [ARTIST_HANDOFF.md](ARTIST_HANDOFF.md) — Visual direction, AI-assisted art workflow, and delivery checklist
- [CHARACTER_PROMPTS.md](CHARACTER_PROMPTS.md) — Character pose prompts and cast briefs
- [LEVEL_PROMPTS.md](LEVEL_PROMPTS.md) — Stage, prop, and pickup prompts
- [PAPERBOY_CHARACTER_TUTORIAL.md](PAPERBOY_CHARACTER_TUTORIAL.md) — Add a Paperboy player character or plan a rival visual
- [CONTRIBUTING.md](CONTRIBUTING.md#replace-or-preview-existing-art) — Preview art and add content
- [public/assets/README.md](../public/assets/README.md) — Asset folder layout
- [ARCHITECTURE.md](ARCHITECTURE.md) — Coordinates, sprite loading, and fallback rendering
