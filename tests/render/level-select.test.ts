import { describe, expect, it, vi } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { createMenuFlow } from '../../src/engine/menu';
import { renderLevelSelect } from '../../src/render/menuRenderer';

function makeContext(): {
  context: CanvasRenderingContext2D;
  getImage: ReturnType<typeof vi.fn>;
  text: string[];
  fillRects: { style: unknown; args: unknown[] }[];
} {
  const getImage = vi.fn(() => ({ width: 640 }) as HTMLImageElement);
  const text: string[] = [];
  const fillRects: { style: unknown; args: unknown[] }[] = [];
  const target = {
    fillStyle: '',
    fillText(value: unknown) {
      text.push(String(value));
    },
    fillRect(...args: unknown[]) {
      fillRects.push({ style: this.fillStyle, args });
    },
  } as Record<string, unknown>;
  const context = new Proxy(target, {
    get(target, key: string) {
      return key in target ? target[key] : () => {};
    },
  }) as unknown as CanvasRenderingContext2D;
  return { context, getImage, text, fillRects };
}

describe('level select preview', () => {
  it('draws the highlighted level layers without dimming the entire screen', () => {
    const level = GAME_CONTENT.levels['stage-03-maduro-compound']!;
    const { context, getImage, fillRects } = makeContext();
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

  it('lists demo path stage rows only under the dev profile', () => {
    // Derived from the content at test time (the demo path may grow later).
    const demoStage = GAME_CONTENT.levels[GAME_CONTENT.paths['demo']!.levelIds[0]!]!;
    // The renderer truncates row labels to 20 chars; mirror that here.
    const demoLabel = demoStage.displayName.toUpperCase();
    const rowLabel = demoLabel.length > 20 ? `${demoLabel.slice(0, 19)}…` : demoLabel;

    const devContext = makeContext();
    renderLevelSelect(
      devContext.context,
      {
        ...createMenuFlow(GAME_CONTENT, 'dev'),
        screen: 'levelSelect',
        pathId: 'demo',
        levelId: demoStage.id,
      },
      GAME_CONTENT,
      { getImage: devContext.getImage },
    );
    expect(devContext.text).toContain('SELECT STAGE');
    expect(devContext.text).toContain(rowLabel);

    // Same (corrupted) selection under the default profile: the demo path
    // is hidden, so no demo stage rows are listed.
    const defaultContext = makeContext();
    renderLevelSelect(
      defaultContext.context,
      {
        ...createMenuFlow(GAME_CONTENT),
        screen: 'levelSelect',
        pathId: 'demo',
        levelId: demoStage.id,
      },
      GAME_CONTENT,
      { getImage: defaultContext.getImage },
    );
    expect(defaultContext.text).toContain('SELECT STAGE');
    expect(defaultContext.text).not.toContain(rowLabel);
  });

  it('shows profile-aware hero counts on the stage rows', () => {
    // unlock offers exactly four heroes on every public-path stage.
    const { context, getImage, text } = makeContext();
    renderLevelSelect(
      context,
      {
        ...createMenuFlow(GAME_CONTENT, 'unlock'),
        screen: 'levelSelect',
        pathId: 'night-market-campaign',
      },
      GAME_CONTENT,
      { getImage },
    );
    expect(text.filter((line) => line === '4 HEROES')).toHaveLength(
      GAME_CONTENT.paths['night-market-campaign']!.levelIds.length,
    );
  });
});
