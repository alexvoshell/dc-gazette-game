import { describe, expect, it, vi } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { createGameState } from '../../src/engine/simulation';
import { renderGame } from '../../src/render/canvasRenderer';
import { TRAFFIC_COLOR_URLS } from '../../src/render/deliveryArt';

describe('Paper Traffic sedan art', () => {
  it('draws the sedan in both travel directions', () => {
    const state = createGameState(GAME_CONTENT, { levelId: 'stage-07-paper-traffic' });
    if (state.mode !== 'delivery') throw new Error('Expected a delivery stage');
    const sedan = { width: 682, height: 202 } as HTMLImageElement;
    const drawImage = vi.fn();
    const scale = vi.fn();
    const ctx = new Proxy(
      {
        drawImage,
        scale,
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
      assets: {
        getImage: (url) =>
          Object.values(TRAFFIC_COLOR_URLS).some((value) => value === url) ? sedan : null,
      },
    });
    expect(drawImage).toHaveBeenCalledWith(sedan, -38, -23, 76, 23);
    expect(scale).toHaveBeenCalledWith(1, 1);
    expect(scale).toHaveBeenCalledWith(-1, 1);
  });
  it('shows rider and traffic collision bands when hitboxes are enabled', () => {
    const state = createGameState(GAME_CONTENT, { levelId: 'stage-07-paper-traffic' });
    if (state.mode !== 'delivery') throw new Error('Expected a delivery stage');
    const strokeRect = vi.fn();
    const ctx = new Proxy(
      { strokeRect, createLinearGradient: () => ({ addColorStop() {} }) } as Record<
        string,
        unknown
      >,
      { get: (target, key: string) => (key in target ? target[key] : () => {}) },
    ) as unknown as CanvasRenderingContext2D;
    renderGame(ctx, state, { showHitboxes: true, content: GAME_CONTENT });
    expect(strokeRect).toHaveBeenCalledWith(
      Math.round(state.player.x - state.cameraX) - 10,
      Math.round(state.player.y) - 5,
      20,
      10,
    );
    expect(strokeRect).toHaveBeenCalledWith(
      Math.round(state.delivery.traffic[0]!.x - state.cameraX - 18),
      expect.any(Number),
      36,
      expect.any(Number),
    );
  });

  it('assigns repeatable colors from the run seed', () => {
    const colorsForSeed = (randomSeed: number) => {
      const state = createGameState(GAME_CONTENT, {
        levelId: 'stage-07-paper-traffic',
        randomSeed,
      });
      if (state.mode !== 'delivery') throw new Error('Expected a delivery stage');
      return state.delivery.traffic.map((actor) => actor.color);
    };
    expect(colorsForSeed(12)).toEqual(colorsForSeed(12));
    expect(new Set(Array.from({ length: 12 }, (_, i) => colorsForSeed(i + 1)).flat())).toEqual(
      new Set(['red', 'blue', 'white']),
    );
  });
});
