import { describe, expect, it, vi } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { isCharacterAvailableForLevel } from '../../src/engine/registry';
import { createGameState } from '../../src/engine/simulation';
import { renderGame } from '../../src/render/canvasRenderer';

describe('delivery riders', () => {
  it.each(['gwen', 'gabe'])(
    '%s is available on the delivery stages, the demo stage, and the challenge stages',
    (id) => {
      for (const level of Object.values(GAME_CONTENT.levels)) {
        // The Key Chain stage is a brawler puzzle: its roster is
        // intentionally the two street brawlers, not the delivery riders.
        expect(isCharacterAvailableForLevel(GAME_CONTENT, level.id, id)).toBe(
          level.mode === 'delivery' ||
            level.id === 'stage-01-downtown' ||
            (level.mode === 'challenge' && level.id !== 'stage-11-key-chain'),
        );
      }
    },
  );

  it.each(['gwen', 'gabe'])('renders the combined %s rider and vehicle sheet', (id) => {
    const state = createGameState(GAME_CONTENT, {
      levelId: 'stage-06-paper-route',
      characterId: id,
    });
    const sheet = { width: 384 } as HTMLImageElement;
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
      assets: {
        getImage: (url) => (url === `/assets/sprites/characters/${id}/sheet.png` ? sheet : null),
      },
    });
    expect(drawImage).toHaveBeenCalledWith(sheet, 0, 0, 64, 64, -32, -60, 64, 64);
  });
});
