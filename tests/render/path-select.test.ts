import { describe, expect, it, vi } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { createMenuFlow } from '../../src/engine/menu';
import type { MenuFlow } from '../../src/engine/menu';
import { renderPathSelect } from '../../src/render/menuRenderer';

function makeContext(): {
  context: CanvasRenderingContext2D;
  getImage: ReturnType<typeof vi.fn>;
  text: string[];
} {
  const getImage = vi.fn(() => ({ width: 640 }) as HTMLImageElement);
  const text: string[] = [];
  const target = {
    fillText(value: unknown) {
      text.push(String(value));
    },
  } as Record<string, unknown>;
  const context = new Proxy(target, {
    get(target, key: string) {
      return key in target ? target[key] : () => {};
    },
  }) as unknown as CanvasRenderingContext2D;
  return { context, getImage, text };
}

function pathSelectFlow(pathId?: string): MenuFlow {
  return {
    ...createMenuFlow(GAME_CONTENT),
    screen: 'pathSelect',
    ...(pathId ? { pathId } : {}),
  };
}

describe('path select screen', () => {
  it('previews the first stage of the highlighted path', () => {
    const { context, getImage } = makeContext();
    renderPathSelect(context, pathSelectFlow(), GAME_CONTENT, { getImage });

    const preview = GAME_CONTENT.levels['stage-02-night-market']!;
    for (const url of Object.values(preview.layers)) {
      expect(getImage).toHaveBeenCalledWith(url);
    }
  });

  it('lists every registered path with its stage count and switches the preview on selection', () => {
    const { context, getImage, text } = makeContext();
    renderPathSelect(context, pathSelectFlow('demo'), GAME_CONTENT, { getImage });

    const demoPreview = GAME_CONTENT.levels['stage-01-downtown']!;
    for (const url of Object.values(demoPreview.layers)) {
      expect(getImage).toHaveBeenCalledWith(url);
    }
    expect(text).toContain('SELECT PATH');
    expect(text).toContain('DEMO');
    expect(text).toContain('1 STAGE');
    expect(text).toContain('4 STAGES');
    // The highlighted path's preview must not be the default path's stage.
    const campaignPreview = GAME_CONTENT.levels['stage-02-night-market']!;
    for (const url of Object.values(campaignPreview.layers)) {
      expect(getImage).not.toHaveBeenCalledWith(url);
    }
  });
});
