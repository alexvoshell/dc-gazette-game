import { describe, expect, it, vi } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { asBrawlerState } from '../../src/engine/types';
import { createGameState } from '../../src/engine/simulation';
import { renderGame } from '../../src/render/canvasRenderer';

function captureText() {
  const fillText = vi.fn();
  const context = new Proxy(
    {
      fillText,
      createLinearGradient: () => ({ addColorStop: () => {} }),
      createRadialGradient: () => ({ addColorStop: () => {} }),
      measureText: () => ({ width: 10 }),
    } as Record<string, unknown>,
    {
      get(target, key: string) {
        return key in target ? target[key] : () => {};
      },
    },
  );
  return { ctx: context as unknown as CanvasRenderingContext2D, fillText };
}

describe('stage clear HUD', () => {
  it('shows stage clear only after the final wave is defeated', () => {
    const state = createGameState(GAME_CONTENT);
    asBrawlerState(state);
    for (const enemy of state.enemies) enemy.state = 'defeated';
    const { ctx, fillText } = captureText();
    renderGame(ctx, state, { showHitboxes: false, content: GAME_CONTENT });
    expect(fillText.mock.calls.some(([text]) => text === 'STAGE CLEAR!')).toBe(false);

    state.waveIndex = state.waveCount - 1;
    fillText.mockClear();
    renderGame(ctx, state, { showHitboxes: false, content: GAME_CONTENT });
    expect(fillText.mock.calls.some(([text]) => text === 'STAGE CLEAR!')).toBe(true);
  });
});
