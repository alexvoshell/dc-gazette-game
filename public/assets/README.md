# Assets Drop-In Folder

Drop finished art PNGs into the folders below. Files here are served directly by Vite under `/assets/...`.

```text
public/assets/
  sprites/
    characters/
      street-hero/      sheet.png (64x64 grid), portrait.png (32x32)
    enemies/
      brawler/          sheet.png (64x64 grid)
      sprinter/         sheet.png (64x64 grid)
    props/              destructible props & pickups
    ui/                 GO! arrow, HUD icons, title emblem
  stages/
    stage-01-downtown/  sky.png, far.png, mid.png, ground.png
```

Until a PNG is placed here, the game automatically renders colored placeholder silhouettes and procedural parallax backgrounds so development and testing never block on art.

See [docs/ARTIST_HANDOFF.md](../../docs/ARTIST_HANDOFF.md) for full specs and prompts.
