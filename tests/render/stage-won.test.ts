import { describe, expect, it, vi } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { createMenuFlow, STAGE_WON_TICKS } from '../../src/engine/menu';
import type { MenuFlow } from '../../src/engine/menu';
import type { GameContent } from '../../src/engine/schemas';
import { renderStageWon } from '../../src/render/menuRenderer';

function makeContext(): { context: CanvasRenderingContext2D; text: string[] } {
  const text: string[] = [];
  const target = {
    fillText(value: unknown) {
      text.push(String(value));
    },
    createLinearGradient() {
      return { addColorStop() {} };
    },
  } as Record<string, unknown>;
  const context = new Proxy(target, {
    get(target, key: string) {
      return key in target ? target[key] : () => {};
    },
  }) as unknown as CanvasRenderingContext2D;
  return { context, text };
}

/**
 * A stage-won flow just past the interstitial timer, on the given path.
 * The tick lands inside a blink-on window so the hint line renders.
 */
function stageWonFlow(levelId: string, pathId: string): MenuFlow {
  return {
    ...createMenuFlow(GAME_CONTENT),
    screen: 'stageWon',
    levelId,
    pathId,
    tick: STAGE_WON_TICKS + 1,
  };
}

describe('stage won interstitial', () => {
  it('announces the next stage of the same path (single-hero fast path)', () => {
    const { context, text } = makeContext();
    renderStageWon(
      context,
      stageWonFlow('stage-02-night-market', 'night-market-campaign'),
      GAME_CONTENT,
      { getImage: vi.fn(() => null) },
    );
    expect(text).toContain('YOU WON!');
    expect(text).toContain('NEXT: STAGE 3: MADURO COMPOUND');
  });

  it('adds the hero-prompt suffix when the next stage has several playable heroes', () => {
    const content: GameContent = {
      ...GAME_CONTENT,
      levels: {
        ...GAME_CONTENT.levels,
        'stage-03-maduro-compound': {
          ...GAME_CONTENT.levels['stage-03-maduro-compound']!,
          availableCharacterIds: ['lars', 'street-hero'],
        },
      },
    };
    const { context, text } = makeContext();
    renderStageWon(
      context,
      stageWonFlow('stage-02-night-market', 'night-market-campaign'),
      content,
      { getImage: vi.fn(() => null) },
    );
    expect(text).toContain('NEXT: STAGE 3: MADURO COMPOUND - CHOOSE YOUR HERO');
  });

  it('announces path completion on the final stage of the path', () => {
    const { context, text } = makeContext();
    renderStageWon(
      context,
      stageWonFlow('stage-05-maduro-bathroom', 'night-market-campaign'),
      GAME_CONTENT,
      { getImage: vi.fn(() => null) },
    );
    expect(text).toContain('YOU WON!');
    expect(text).toContain('PATH COMPLETE - RETURNING TO TITLE');
    expect(text.some((line) => line.startsWith('NEXT:'))).toBe(false);
  });
});
