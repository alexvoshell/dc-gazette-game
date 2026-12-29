import { describe, expect, it, vi } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { drawStageLayers } from '../../src/render/canvasRenderer';

function createMockCtx() {
  const drawImage = vi.fn();
  const fillRect = vi.fn();
  const ctx = new Proxy({ drawImage, fillRect } as Record<string, unknown>, {
    get: (target, key: string) => (key in target ? target[key] : () => {}),
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, drawImage, fillRect };
}

describe('Maduro Chambers layers', () => {
  it('draws only sky and full-height aspect-matched ground without far or midground', () => {
    const level = GAME_CONTENT.levels['stage-04-maduro-chambers']!;
    const sky = { width: 640, height: 288 } as HTMLImageElement;
    const far = { width: 640, height: 176 } as HTMLImageElement;
    const ground = { width: 1108, height: 224 } as HTMLImageElement;
    const { ctx, drawImage, fillRect } = createMockCtx();

    drawStageLayers(ctx, {
      level,
      cameraX: 0,
      playfield: level.playfield,
      assets: {
        getImage: (url) =>
          url === level.layers.skyUrl
            ? sky
            : url === level.layers.groundUrl
              ? ground
              : url?.endsWith('/far.png')
                ? far
                : null,
      },
    });

    expect(drawImage.mock.calls.every(([image]) => image === sky || image === ground)).toBe(true);
    expect(drawImage).toHaveBeenCalledWith(sky, expect.any(Number), 0, 640, 224);
    expect(drawImage).toHaveBeenCalledWith(ground, expect.any(Number), 0, 1108, 224);
    // Only the base street fill remains when both optional layers are disabled.
    expect(fillRect).toHaveBeenCalledTimes(1);
  });

  it('extends far backdrop behind full-height ground when a stage enables farUrl', () => {
    const base = GAME_CONTENT.levels['stage-04-maduro-chambers']!;
    const farUrl = '/assets/stages/stage-04-maduro-chambers/far.png';
    const level = { ...base, layers: { ...base.layers, farUrl } };
    const sky = { width: 640, height: 288 } as HTMLImageElement;
    const far = { width: 640, height: 176 } as HTMLImageElement;
    const ground = { width: 1108, height: 224 } as HTMLImageElement;
    const { ctx, drawImage, fillRect } = createMockCtx();

    drawStageLayers(ctx, {
      level,
      cameraX: 0,
      playfield: level.playfield,
      assets: {
        getImage: (url) =>
          url === level.layers.skyUrl
            ? sky
            : url === farUrl
              ? far
              : url === level.layers.groundUrl
                ? ground
                : null,
      },
    });

    expect(drawImage).toHaveBeenCalledWith(sky, expect.any(Number), 0, 640, 224);
    expect(drawImage).toHaveBeenCalledWith(far, expect.any(Number), 0, 640, 179);
    expect(drawImage).toHaveBeenCalledWith(ground, expect.any(Number), 0, 1108, 224);
    expect(fillRect).toHaveBeenCalledTimes(1);
  });
});
