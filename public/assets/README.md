# Assets Drop-In Folder

Drop finished art PNGs into the folders below. Files here are served directly by Vite under `/assets/...`.

```text
public/assets/
  audio/
    night-market.mp3    supplied Night Market music
    punch-impact.wav    trimmed combat impact effect
    commando-attack.wav Commando magic-wave attack effect (0.4 seconds)
    health-pickup.wav   supplied health sound at 1.5× speed
  cutscenes/
    night-market-complete.mp4  Night Market completion video
  sprites/
    characters/
      lars/             sheet.png (64x64 grid, delivered), portrait.png (64x64)
      commando/         sheet.png (64x64 grid), portrait.png (64x64, magic-box poses)
      street-hero/      sheet.png (64x64 grid), portrait.png (32x32)
    enemies/
      guard-commander/  sheet.png (64x64 grid), portrait.png (64x64)
      maduro-guard/     sheet.png (64x64 grid), portrait.png (64x64)
      brawler/          sheet.png (64x64 grid)
      sprinter/         sheet.png (64x64 grid)
      street-tough/     sheet.png (64x64 grid), portrait.png (64x64)
      gang-banger/      sheet.png (64x64 grid), portrait.png (64x64)
      rudo/             sheet.png (64x64 grid), portrait.png (64x64)
      gordo/            sheet.png (64x64 grid), portrait.png (64x64)
      jeva/             sheet.png (64x64 grid), portrait.png (64x64)
    background/         decorative walkers
      caracas-lead/     sheet.png (64x64 grid, idle and walk rows)
    props/              destructible props & pickups
      health-crate/     intact.png, damaged.png, broken.png (48x40)
    ui/                 GO! arrow, HUD icons, title emblem
  stages/
    stage-01-downtown/  sky.png, far.png, mid.png, ground.png, music.mp3
    stage-02-night-market/ sky.png, far.png, mid.png, ground.png, music.mp3 (default stage)
    stage-03-maduro-compound/ sky.png, far.png, mid.png, ground.png, music.mp3
    stage-04-maduro-chambers/ sky.png, far.png, ground.png, music.mp3 (placeholder copies; no midground)
    stage-05-maduro-bathroom/ sky.png, far.png, ground.png, music.mp3 (placeholder copies; no midground)
```

Until a PNG is placed here, the game automatically renders colored placeholder silhouettes and procedural parallax backgrounds so development and testing never block on art.

Every stage definition points `musicUrl` at its own `stages/<stage-id>/music.mp3`. The current files are copies of `audio/night-market.mp3`; replace each stage copy independently as its new song is delivered. The browser loops the selected track during play and pauses it when the game is paused or the tab is hidden.

Stage combat tuning lives in `src/content/levels/stages/<stage-id>/combat.yaml`; it is source content rather than a served art asset. See [Add a Level](../../docs/CONTRIBUTING.md#add-a-level) for the roster, enemy pool, and wave format.

The Paperboy delivery stages (`stage-06-paper-route`, `stage-07-paper-traffic`, `stage-08-paper-race`) use procedural placeholder Canvas art **by design** — there are no asset slots or `stages/<stage-id>/` folders for them, and their route tuning lives in each stage's `delivery.yaml` (source content, like `combat.yaml`). Art may use expressive anime-inspired illustration and AI-assisted generation; pixel art is not required. The current low-resolution Canvas output will pixelate any imported art, so confirm that look with a small proof before producing a full set. Character sheets use the technical `64×64` row layout in [SPRITE_SPEC.md](../../docs/SPRITE_SPEC.md). For a playable rider, add `sprites/characters/<id>/sheet.png` and `portrait.png`; see the [Paperboy character tutorial](../../docs/PAPERBOY_CHARACTER_TUTORIAL.md). A rival still uses procedural bike art and needs a renderer/content change before a separate rival sheet can be selected. Future parallax layers can slot into `stages/<stage-id>/` like the other stages. See [Add a Delivery Stage](../../docs/CONTRIBUTING.md#add-a-delivery-stage).

The browser plays `audio/punch-impact.wav` when a hit lands. The effect is a mono clip trimmed from the supplied recording, beginning near the impact at 1.52 seconds. Commando’s attack uses `audio/commando-attack.wav`, a 0.4-second excerpt from the supplied clip. Music and effects share the output mixer in `src/audio/gameAudio.ts`.

Caracas Lead uses the standing and walking poses from the supplied references. Rebuild the sheet with `scripts/build_sprite_sheet.py`, using the standing reference for both idle and attack. Only the idle and walk rows are rendered.

The browser plays `audio/health-pickup.wav` when an actor actually gains health from a crate.

Health crate poses can be rebuilt with `scripts/build_health_crates.py` using the supplied intact, damaged and broken PNGs. The renderer briefly shows a green vial when a crate breaks.

Use `scripts/build_maduro_layers.py` to key and prepare the four supplied Compound paintings. It mirrors each tile for continuous scrolling.

Use `scripts/build_stage_layers.py` to crop and key the supplied source paintings into the four Night Market layers. Use `scripts/build_sprite_sheet.py` to rebuild character or enemy sheets from idle, move, and attack pose images; add `--move-checkerboard` when the move pose uses a gray checkerboard and `--clear-white-pockets` when flat white background gaps are enclosed by the pose.

Use `--flip-idle`, `--flip-move` or `--flip-attack` when the corresponding source pose faces left.

## Guides & Specs

- [docs/ARTIST_HANDOFF.md](../../docs/ARTIST_HANDOFF.md) — Start-here guide & delivery checklist
- [docs/SPRITE_SPEC.md](../../docs/SPRITE_SPEC.md) — Animation sheet dimensions, anchors, and current renderer limits
- [docs/PAPERBOY_CHARACTER_TUTORIAL.md](../../docs/PAPERBOY_CHARACTER_TUTORIAL.md) — Add a Paperboy rider or plan a rival visual
- [docs/CHARACTER_PROMPTS.md](../../docs/CHARACTER_PROMPTS.md) — Copy-paste pose prompts & cast briefs
- [docs/LEVEL_PROMPTS.md](../../docs/LEVEL_PROMPTS.md) — Stage layer specs, prop/pickup prompts, and stage briefs
- [docs/CONTRIBUTING.md](../../docs/CONTRIBUTING.md#replace-or-preview-existing-art) — [Preview Art](../../docs/CONTRIBUTING.md#replace-or-preview-existing-art), [Add a Character](../../docs/CONTRIBUTING.md#add-a-character), [Add an Enemy](../../docs/CONTRIBUTING.md#add-an-enemy), [Add a Level](../../docs/CONTRIBUTING.md#add-a-level), [Add a Delivery Stage](../../docs/CONTRIBUTING.md#add-a-delivery-stage)
- [README.md](../../README.md) — Quick start commands (`npm run dev`, `npm test`)
