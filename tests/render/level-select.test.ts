import { describe, expect, it, vi } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { createMenuFlow } from '../../src/engine/menu';
import { renderLevelSelect } from '../../src/render/menuRenderer';

describe('level select preview', () => {
  it('draws the highlighted level layers without dimming the entire screen', () => {
    const level = GAME_CONTENT.levels['stage-03-maduro-compound']!;
    const getImage = vi.fn(() => ({ width: 640 }) as HTMLImageElement);
    const fillRects: { style: unknown; args: unknown[] }[] = [];
    const context = new Proxy(
      {
        fillStyle: '',
        fillRect(...args: unknown[]) {
          fillRects.push({ style: this.fillStyle, args });
        },
      } as Record<string, unknown>,
      {
        get(target, key: string) {
          return key in target ? target[key] : () => {};
        },
      },
    ) as unknown as CanvasRenderingContext2D;
    renderLevelSelect(
      context,
      { ...createMenuFlow(GAME_CONTENT), screen: 'levelSelect', levelId: level.id },
      GAME_CONTENT,
      { getImage },
    );
    for (const url of Object.values(level.layers)) expect(getImage).toHaveBeenCalledWith(url);
    expect(
      fillRects.some(
        ({ style, args }) =>
          typeof style === 'string' &&
          style.startsWith('rgba(0, 0, 0,') &&
          args.join(',') === '0,0,320,224',
      ),
    ).toBe(false);
  });
});
