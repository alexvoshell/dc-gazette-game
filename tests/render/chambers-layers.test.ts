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
  it('draws sky and far behind full-height ground without procedural midground', () => {
    const level = GAME_CONTENT.levels['stage-04-maduro-chambers']!;
    const sky = { width: 640, height: 288 } as HTMLImageElement;
    const far = { width: 640, height: 176 } as HTMLImageElement;
    const ground = { width: 640, height: 224 } as HTMLImageElement;
    const { ctx, drawImage, fillRect } = createMockCtx();

    drawStageLayers(ctx, {
      level,
      cameraX: 0,
      playfield: level.playfield,
      assets: {
        getImage: (url) =>
          url === level.layers.skyUrl
            ? sky
            : url === level.layers.farUrl
              ? far
              : url === level.layers.groundUrl
                ? ground
                : null,
      },
    });

    expect(
      drawImage.mock.calls.every(([image]) => image === sky || image === far || image === ground),
    ).toBe(true);
    expect(drawImage).toHaveBeenCalledWith(sky, expect.any(Number), 0, 640, 224);
    expect(drawImage).toHaveBeenCalledWith(far, expect.any(Number), 0, 640, 176);
    expect(drawImage).toHaveBeenCalledWith(ground, expect.any(Number), 0, 640, 224);
    // Only the base street fill remains when the midground is disabled.
    expect(fillRect).toHaveBeenCalledTimes(1);
  });

  it('suppresses both far image and procedural skyline when farUrl is null', () => {
    const base = GAME_CONTENT.levels['stage-04-maduro-chambers']!;
    const level = { ...base, layers: { ...base.layers, farUrl: null } };
    const sky = { width: 640, height: 288 } as HTMLImageElement;
    const ground = { width: 640, height: 224 } as HTMLImageElement;
    const { ctx, drawImage, fillRect } = createMockCtx();

    drawStageLayers(ctx, {
      level,
      cameraX: 0,
      playfield: level.playfield,
      assets: {
        getImage: (url) =>
          url === level.layers.skyUrl ? sky : url === level.layers.groundUrl ? ground : null,
      },
    });

    expect(drawImage.mock.calls.every(([image]) => image === sky || image === ground)).toBe(true);
    expect(fillRect).toHaveBeenCalledTimes(1);
  });
});
