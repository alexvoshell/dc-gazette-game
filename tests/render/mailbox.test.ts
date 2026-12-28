import { describe, expect, it, vi } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { createGameState } from '../../src/engine/simulation';
import { renderGame } from '../../src/render/canvasRenderer';
import { MAILBOX_SPRITE_URLS } from '../../src/render/deliveryArt';

describe('Paperboy mailbox targets', () => {
  it.each(['stage-06-paper-route', 'stage-07-paper-traffic', 'stage-08-paper-race'])(
    'uses the front and back mailbox views in %s',
    (levelId) => {
      const state = createGameState(GAME_CONTENT, { levelId });
      if (state.mode !== 'delivery') throw new Error('Expected a delivery stage');
      const far = { width: 275, height: 691 } as HTMLImageElement;
      const near = { width: 268, height: 677 } as HTMLImageElement;
      const drawImage = vi.fn();
      const ctx = new Proxy(
        { drawImage, createLinearGradient: () => ({ addColorStop() {} }) } as Record<
          string,
          unknown
        >,
        { get: (target, key: string) => (key in target ? target[key] : () => {}) },
      ) as unknown as CanvasRenderingContext2D;
      renderGame(ctx, state, {
        showHitboxes: false,
        content: GAME_CONTENT,
        assets: {
          getImage: (url) =>
            url === MAILBOX_SPRITE_URLS.far ? far : url === MAILBOX_SPRITE_URLS.near ? near : null,
        },
      });
      for (const target of state.delivery.targets) {
        const isFar = target.side === 'far';
        const x = Math.round(target.x - state.cameraX);
        expect(drawImage).toHaveBeenCalledWith(
          isFar ? far : near,
          x - (isFar ? 7 : 8),
          isFar ? Math.round(state.playfield.minY) - 34 : Math.round(state.playfield.maxY) - 38,
          isFar ? 14 : 15,
          isFar ? 34 : 38,
        );
      }
    },
  );
});
