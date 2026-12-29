import { describe, expect, it, vi } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { drawStageLayers } from '../../src/render/canvasRenderer';

describe('Maduro Chambers layers', () => {
  it('draws only sky and ground without procedural skyline or storefronts', () => {
    const level = GAME_CONTENT.levels['stage-04-maduro-chambers']!;
    const sky = { width: 640 } as HTMLImageElement;
    const ground = { width: 640 } as HTMLImageElement;
    const drawImage = vi.fn();
    const fillRect = vi.fn();
    const ctx = new Proxy({ drawImage, fillRect } as Record<string, unknown>, {
      get: (target, key: string) => (key in target ? target[key] : () => {}),
    }) as unknown as CanvasRenderingContext2D;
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
    expect(drawImage).toHaveBeenCalledWith(sky, expect.any(Number), 0, 640, level.playfield.minY);
    expect(drawImage).toHaveBeenCalledWith(ground, expect.any(Number), 0, 640, 224);
    // Only the base street fill remains when both optional layers are disabled.
    expect(fillRect).toHaveBeenCalledTimes(1);
  });
});
