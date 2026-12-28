# Paperboy Character Addition Tutorial

This guide adds a new **playable rider** to the Paperboy path. It covers the data, art, stage roster, and checks needed for a beginner-friendly first character. Paperboy stages currently use the selected character's movement speeds and draw its character sheet on the rider; attack values are not used by delivery gameplay.

> Current presentation note: the game uses a `320 × 224` logical canvas and disables image smoothing. Anime-inspired AI artwork is welcome as source art, but the current in-game result is reduced to that low-resolution canvas. Review the in-game preview before producing a full animation set. See [Character Art & Animation Integration](SPRITE_SPEC.md).

## Tutorial A — Add a Playable Delivery Rider

### 1. Decide the character's job and feel

Write a one-sentence brief before making art or tuning values. Example: “A nimble neighborhood paper carrier who changes lanes quickly but gives up a little straight-line speed.”

Choose a distinct silhouette and palette that stay readable while the rider is small on screen. Keep the Paperboy path's arcade feel: forward momentum, fast lane decisions, responsive hops, and visible delivery actions. AI-generated anime-inspired art is fine; make the design original and maintain one consistent reference for all poses.

For delivery gameplay, tune these values first:

| `CharacterDef` field | Paperboy effect                                      |
| -------------------- | ---------------------------------------------------- |
| `walkSpeedX`         | Road speed and time to reach the next delivery site  |
| `walkSpeedY`         | Time to change between far and near delivery lanes   |
| `jumpVelocity`       | Height and duration of the bike hop                  |
| `fallbackPalette`    | Procedural fallback colors when the sheet is missing |

The `primaryAttack`, health, and hurt values remain required by `CharacterDef`, but they do not control the throw-paper action in delivery stages.

### 2. Create the art folder and sheet

Create:

```text
public/assets/sprites/characters/<id>/
  sheet.png
  portrait.png
```

Use a lowercase kebab-case ID such as `paperboy-rider`. The standard animation map uses six active rows, six `64 × 64` cells across, and a foot anchor at `(32, 60)`. Required rows are idle, walk, jump, attack, hurt, and defeated; a delivery rider especially needs a readable idle, walk, and jump. Attack is not the paper throw animation yet, so do not assume the delivery throw will play that row.

For AI-assisted anime art:

1. Generate a clean right-facing standing design reference with the intended outfit, hair/helmet, delivery bag, and palette.
2. Keep that reference visible while generating the walk and hop poses. Ask for the same character, camera angle, clothing details, and lighting in every pose.
3. Generate transparent or flat-background pose images. Remove the background cleanly. The current `scripts/build_sprite_sheet.py` accepts idle, move, and attack reference poses and synthesizes the six standard rows; it does not take a custom bike-hop pose. For the first roster proof that is fine, but a polished rider should either use a manually assembled sheet or extend the builder with a dedicated jump input so the bike-hop pose reads correctly.
4. Preserve the foot anchor and body scale across frames. Do not paint a ground shadow into the sheet; the renderer supplies it.
5. Make a simple bust portrait for menus. It will be shown at small size, so favor a clear face and silhouette.

Use [CHARACTER_PROMPTS.md](CHARACTER_PROMPTS.md) for the shared style prefix and pose prompts. See [SPRITE_SPEC.md](SPRITE_SPEC.md) for the full frame layout and the current renderer limitation.

### 3. Define and register the character

Copy [`street-hero.ts`](../src/content/characters/street-hero.ts) to `src/content/characters/<id>.ts`. Keep the standard data shape, then set the new ID, display name, description, movement values, palette, and asset URLs. For a first pass, inherit the baseline combat-only values and change only delivery movement values:

```ts
import type { CharacterDef } from '../../engine/schemas';
import { streetHero } from './street-hero';

export const paperboyRider: CharacterDef = {
  ...streetHero,
  id: 'paperboy-rider',
  displayName: 'Paperboy',
  description: 'Quick lane changes and a steady delivery pace.',
  walkSpeedX: 92,
  walkSpeedY: 72,
  sprite: {
    ...streetHero.sprite,
    sheetUrl: '/assets/sprites/characters/paperboy-rider/sheet.png',
    portraitUrl: '/assets/sprites/characters/paperboy-rider/portrait.png',
  },
  fallbackPalette: {
    torso: '#e5a52f',
    legs: '#31536f',
    skin: '#d79b78',
    accent: '#e35d42',
  },
};
```

Add the import and `[paperboyRider.id]: paperboyRider` entry in [`src/content/characters/index.ts`](../src/content/characters/index.ts). Check existing roster naming and stats before choosing exact values; the sample numbers are only a starting point.

### 4. Put the rider on the Paperboy stages

Each stage has its own roster. Add `'paperboy-rider'` to `availableCharacterIds` in all three files if the new character should be selectable throughout the path:

- [`stage-06-paper-route/index.ts`](../src/content/levels/stages/stage-06-paper-route/index.ts)
- [`stage-07-paper-traffic/index.ts`](../src/content/levels/stages/stage-07-paper-traffic/index.ts)
- [`stage-08-paper-race/index.ts`](../src/content/levels/stages/stage-08-paper-race/index.ts)

Keep `'street-hero'` in each list if both characters should be choices. A stage with one available character skips character select; two or more show the character-select screen. No path or stage-order change is needed.

The player sprite is already used on delivery stages. The stage draws a simple bicycle under the selected character; adding a new rider does not require changing delivery simulation or renderer code.

### 5. Update the tests and docs

Extend [`tests/content/content.test.ts`](../tests/content/content.test.ts) to assert that the character is registered and included in the expected Paperboy stage rosters. That test also runs content validation. Add or update a menu test in [`tests/engine/menu.test.ts`](../tests/engine/menu.test.ts) if the roster change needs explicit character-select coverage.

Add the character and asset paths to [ARTIST_HANDOFF.md](ARTIST_HANDOFF.md), its cast brief to [CHARACTER_PROMPTS.md](CHARACTER_PROMPTS.md), and the folder entry to [public/assets/README.md](../public/assets/README.md). Update Paperboy balance notes in [PAPERBOY_PATH_PLAN.md](PAPERBOY_PATH_PLAN.md) if the movement values change race difficulty.

### 6. Preview and tune

Run `npm run dev`, open the Paperboy path, and check:

- Character select shows the expected riders and starts the chosen one.
- The art faces right by default and flips cleanly while moving left.
- Feet stay aligned to the road depth and the bike; no animation frame jumps vertically.
- Lane changes feel responsive, hops clear traffic, and the race remains fair with this rider's speed. Stage 8 currently has delivery pauses disabled (`deliveryPauseSeconds: 0`).
- Fallback colors remain readable with `sheet.png` temporarily unavailable.

Run `npm run check` after changes and before committing. Tune movement values through short repeated playtests, changing one value at a time.

## Tutorial B — Give the Race Rival a Character Look

The current race rival is not a `CharacterDef`. It is a `RivalRider` created from the race stage's `rival:` YAML and rendered by the procedural `drawRivalBike` function. It has no character ID, portrait, or sprite-sheet field today.

For a distinct anime-style rival, first decide whether the rival is only a visual change or a selectable/unique gameplay character:

- **Visual-only rival:** add an optional rival appearance ID or sprite reference to the stage config, load it through the asset loader, and update `drawRivalBike` to use the sheet with a procedural fallback. Keep movement and delivery behavior unchanged.
- **Selectable rival character:** add an explicit character ID to rival configuration and define which `CharacterDef` movement fields the AI uses. Add content validation, deterministic rival tests, rendering tests, and documentation. Avoid assuming the player roster field automatically controls the AI rival.

Use the same character-reference and frame-consistency workflow from Tutorial A. Before building the sprite loader changes, make a short proposal for the rival schema and renderer path; that work is larger than adding another player character.

## Related Docs

- [CONTRIBUTING.md](CONTRIBUTING.md#add-a-character) — General character implementation guide
- [PAPERBOY_PATH_PLAN.md](PAPERBOY_PATH_PLAN.md) — Delivery stage designs and balance notes
- [SPRITE_SPEC.md](SPRITE_SPEC.md) — Animation sheet layout and renderer limits
- [CHARACTER_PROMPTS.md](CHARACTER_PROMPTS.md) — Shared character prompt templates
