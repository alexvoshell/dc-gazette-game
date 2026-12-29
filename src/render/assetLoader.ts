import type { GameContent } from '../engine/schemas';
import { MAILBOX_SPRITE_URLS, NEWSPAPER_SPRITE_URL, TRAFFIC_COLOR_URLS } from './deliveryArt';

export interface AssetStore {
  getImage(url: string | undefined): HTMLImageElement | null;
}

/**
 * Loads optional PNG sprite sheets and stage layers.
 * Missing or failed assets gracefully resolve to null so the renderer
 * falls back to silhouette art without blocking gameplay.
 */
export class BrowserAssetLoader implements AssetStore {
  private readonly images = new Map<string, HTMLImageElement>();
  private readonly pending = new Set<string>();
  private readonly failed = new Set<string>();

  getImage(url: string | undefined): HTMLImageElement | null {
    if (!url) return null;
    const loaded = this.images.get(url);
    return loaded ?? null;
  }

  preload(url: string | null | undefined): void {
    if (!url || this.images.has(url) || this.pending.has(url) || this.failed.has(url)) {
      return;
    }

    this.pending.add(url);
    const img = new Image();
    img.onload = () => {
      this.pending.delete(url);
      this.images.set(url, img);
    };
    img.onerror = () => {
      this.pending.delete(url);
      this.failed.add(url);
    };
    const assetPath = url.replace(/^\/+/, '');
    img.src = `${import.meta.env.BASE_URL}${assetPath}`;
  }

  preloadContent(content: GameContent, levelId: string, characterId: string): void {
    const character = content.characters[characterId];
    if (character) {
      this.preload(character.sprite.sheetUrl);
      this.preload(character.sprite.portraitUrl);
    }

    for (const enemy of Object.values(content.enemies)) {
      this.preload(enemy.sprite.sheetUrl);
    }

    const level = content.levels[levelId];
    if (level) {
      if (level.mode === 'delivery') {
        this.preload(NEWSPAPER_SPRITE_URL);
        for (const url of Object.values(MAILBOX_SPRITE_URLS)) this.preload(url);
        if (level.delivery.rival) {
          for (const id of level.availableCharacterIds ?? []) {
            this.preload(content.characters[id]?.sprite.sheetUrl);
          }
        }
        if (level.delivery.traffic?.length) {
          for (const url of Object.values(TRAFFIC_COLOR_URLS)) this.preload(url);
        }
      }
      this.preload(level.layers.skyUrl);
      this.preload(level.layers.farUrl);
      this.preload(level.layers.midUrl);
      this.preload(level.layers.groundUrl);
      for (const walker of level.backgroundWalkers ?? []) this.preload(walker.sheetUrl);
      if (level.mode === 'brawler' && level.healthCrates?.length) {
        for (const pose of ['intact', 'damaged', 'broken']) {
          this.preload(`/assets/sprites/props/health-crate/${pose}.png`);
        }
      }
    }
  }
}
