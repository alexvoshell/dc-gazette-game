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
      gabe/             sheet.png (64x64 grid, bicycle included), portrait.png (64x64)
      gwen/             sheet.png (64x64 grid, moped included), portrait.png (64x64)
      lars/             sheet.png (64x64 grid, delivered), portrait.png (64x64)
      commando/         sheet.png (64x64 grid), portrait.png (64x64, magic-box poses)
      street-hero/      sheet.png (64x64 grid), portrait.png (32x32)
    enemies/
      maduro/           sheet.png (64x64 grid), portrait.png (64x64, Stage 5 boss)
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
    props/              destructible props, pickups and delivery art
      newspaper/        paper.png (32x26 transparent sprite)
      health-crate/     intact.png, damaged.png, broken.png (48x40)
    ui/                 GO! arrow, HUD icons, title emblem
  stages/
    stage-01-downtown/  sky.png, far.png, mid.png, ground.png, music.mp3
    stage-02-night-market/ sky.png, far.png, mid.png, ground.png, music.mp3 (default stage)
    stage-03-maduro-compound/ sky.png, far.png, mid.png, ground.png, music.mp3
    stage-04-maduro-chambers/ sky.png, ground.png (1108x224), music.mp3 (full-height ground; far and midground omitted)
    stage-05-maduro-bathroom/ ground.png (1056x224), music.mp3 (single full-height layer; sky, far, and midground omitted)
    stage-09-claw-machine/ (no files yet — procedural placeholder art)
    stage-10-donut-king/ (no files yet — reuses the paperboy-neighborhood layers)
    stage-11-key-chain/ (no files yet — procedural placeholder art)
```

Until a PNG is placed here, the game automatically renders colored placeholder silhouettes and procedural parallax backgrounds so development and testing never block on art. The claw-machine and key-chain challenge stages ship with procedural placeholder art only (no layer files required); the Donut King stage reuses the Paperboy parallax layers.

Brawler stage definitions point `musicUrl` at their own `stages/<stage-id>/music.mp3`. The Paperboy stages use `audio/paperboy-part-{1,2,3}.m4a` in stage order. These are equal-duration thirds of `audio/paperboy.mp3`, supplied as Episode1_AdScenes_Rev_11.3_Music.mp3. The current files are copies of `audio/night-market.mp3`; replace each stage copy independently as its new song is delivered. The browser loops the selected track during play and pauses it when the game is paused or the tab is hidden.

Stage combat tuning lives in `src/content/levels/stages/<stage-id>/combat.yaml`; it is source content rather than a served art asset. See [Add a Level](../../docs/CONTRIBUTING.md#add-a-level) for the roster, enemy pool, and wave format.

The three Paperboy delivery stages share `stages/paperboy-neighborhood/{sky,far,mid,ground}.png`. Rebuild these layers with `python3 scripts/build_paperboy_layers.py --sky sky.png --far far.png --mid mid.png --ground ground.png --out-dir public/assets/stages/paperboy-neighborhood`. Route tuning lives in each stage's `delivery.yaml`. Rider sheets follow [SPRITE_SPEC.md](../../docs/SPRITE_SPEC.md); see the [Paperboy character tutorial](../../docs/PAPERBOY_CHARACTER_TUTORIAL.md). Traffic and rival actors retain procedural fallbacks. See [Add a Delivery Stage](../../docs/CONTRIBUTING.md#add-a-delivery-stage).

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

The Paperboy projectile uses `sprites/props/newspaper/paper.png`. Rebuild it with `python3 scripts/build_newspaper.py --source path/to/newspaper.png --output public/assets/sprites/props/newspaper/paper.png`.

Rider sheets remove enclosed light neutral background pixels around wheels and between rider and vehicle. Gwen’s rider sheet can be rebuilt with `python3 scripts/build_delivery_rider.py --side path/to/side.png --portrait path/to/rear.png --out-dir public/assets/sprites/characters/gwen`.

Gabe’s rider sheet uses `scripts/build_delivery_rider.py` with `--side-crop 0.30 0.10 0.77 0.98 --portrait-crop 0.45 0.12 0.59 0.35` for the supplied references.

Paper Traffic uses `sprites/props/traffic/sedan-{red,blue,white}.png` for moving cars. Rebuild it from the original 1028×564 screenshot with `python3 scripts/build_traffic_car.py --source screenshot.png --output public/assets/sprites/props/traffic/sedan.png`. The renderer mirrors the sprite for oncoming traffic and uses the procedural vehicle if the image is unavailable.

Paperboy delivery targets use `sprites/props/mailbox/far.png` (front view) and `near.png` (third view, back). Rebuild with `python3 scripts/build_mailboxes.py --source mailbox-sheet.png --out-dir public/assets/sprites/props/mailbox`.

The browser plays `audio/paper-delivery.wav` when a paper claims a mailbox. It contains the first second of the supplied Gwen video’s audio.

The Paper Route completion video is `cutscenes/paper-route-complete.mp4`, converted from the supplied Video Game cut scene paper boy.mov.

Rebuild the Chambers ground with `python3 scripts/build_chambers_ground.py --source chambers.png --output public/assets/stages/stage-04-maduro-chambers/ground.png`. The script removes the white backdrop and sheet borders.
