import { describe, expect, it, vi } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { createGameState } from '../../src/engine/simulation';
import { renderGame } from '../../src/render/canvasRenderer';
import { NEWSPAPER_SPRITE_URL } from '../../src/render/deliveryArt';

describe('delivery newspaper art', () => {
  it.each(['stage-06-paper-route', 'stage-07-paper-traffic', 'stage-08-paper-race'])(
    'draws the newspaper sprite in %s',
    (levelId) => {
      const state = createGameState(GAME_CONTENT, { levelId });
      if (state.mode !== 'delivery') throw new Error('Expected a delivery stage');
      state.delivery.papers.push({
        id: 'test-paper',
        owner: 'player',
        targetId: 'test-target',
        x: 100,
        y: 170,
        z: 10,
        vx: 240,
        vz: 0,
      });
      const sprite = { width: 32 } as HTMLImageElement;
      const drawImage = vi.fn();
      const ctx = new Proxy(
        {
          drawImage,
          createLinearGradient: () => ({ addColorStop: () => {} }),
        } as Record<string, unknown>,
        {
          get(target, key: string) {
            return key in target ? target[key] : () => {};
          },
        },
      ) as unknown as CanvasRenderingContext2D;

      renderGame(ctx, state, {
        showHitboxes: false,
        content: GAME_CONTENT,
        assets: { getImage: (url) => (url === NEWSPAPER_SPRITE_URL ? sprite : null) },
      });
      expect(drawImage).toHaveBeenCalledWith(
        sprite,
        Math.round(100 - state.cameraX) - 8,
        150,
        16,
        13,
      );
    },
  );
});
