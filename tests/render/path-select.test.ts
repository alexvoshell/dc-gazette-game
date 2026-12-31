import { describe, expect, it, vi } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import type { AccessProfile } from '../../src/engine/access';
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

function pathSelectFlow(profile: AccessProfile, pathId?: string): MenuFlow {
  return {
    ...createMenuFlow(GAME_CONTENT, profile),
    screen: 'pathSelect',
    ...(pathId ? { pathId } : {}),
  };
}

/** Same row label the renderer uses for a path's stage count. */
function countLabel(count: number): string {
  return `${count} ${count === 1 ? 'STAGE' : 'STAGES'}`;
}

// Derived from the content at test time so the tests survive later phases
// adding stages (e.g. the demo path grows beyond Downtown).
const campaignCount = GAME_CONTENT.paths['night-market-campaign']!.levelIds.length;
const paperboyCount = GAME_CONTENT.paths['paperboy']!.levelIds.length;
const demoCount = GAME_CONTENT.paths['demo']!.levelIds.length;

describe('path select screen', () => {
  it('previews the first stage of the highlighted path', () => {
    const { context, getImage } = makeContext();
    renderPathSelect(context, pathSelectFlow('dev'), GAME_CONTENT, { getImage });

    const preview = GAME_CONTENT.levels['stage-02-night-market']!;
    for (const url of Object.values(preview.layers)) {
      expect(getImage).toHaveBeenCalledWith(url);
    }
  });

  it('under dev, lists every registered path with its stage count and switches the preview on selection', () => {
    const { context, getImage, text } = makeContext();
    renderPathSelect(context, pathSelectFlow('dev', 'demo'), GAME_CONTENT, { getImage });

    const demoPreview = GAME_CONTENT.levels[GAME_CONTENT.paths['demo']!.levelIds[0]!]!;
    for (const url of Object.values(demoPreview.layers)) {
      expect(getImage).toHaveBeenCalledWith(url);
    }
    expect(text).toContain('SELECT PATH');
    expect(text).toContain('DEMO');
    expect(text).toContain(countLabel(demoCount));
    expect(text).toContain(countLabel(campaignCount));
    // The highlighted path's preview must not be the default path's stage.
    const campaignPreview = GAME_CONTENT.levels['stage-02-night-market']!;
    for (const url of Object.values(campaignPreview.layers)) {
      expect(getImage).not.toHaveBeenCalledWith(url);
    }
  });

  it('under default, hides the demo path and its stage count', () => {
    const { context, getImage, text } = makeContext();
    renderPathSelect(context, pathSelectFlow('default'), GAME_CONTENT, { getImage });

    expect(text).not.toContain('DEMO');
    // The hidden demo row's count label is only detectable in the flat text
    // when it is unique: the demo route now has as many stages as the
    // visible paperboy route, so '3 STAGES' legitimately appears once.
    if (demoCount !== campaignCount && demoCount !== paperboyCount) {
      expect(text).not.toContain(countLabel(demoCount));
    }
    expect(text).toContain(countLabel(campaignCount));
    expect(text).toContain(countLabel(paperboyCount));

    // The hidden path's stages are not previewed; the (visible) default
    // path's first stage is.
    const demoStage = GAME_CONTENT.levels[GAME_CONTENT.paths['demo']!.levelIds[0]!]!;
    for (const url of Object.values(demoStage.layers)) {
      expect(getImage).not.toHaveBeenCalledWith(url);
    }
    const preview = GAME_CONTENT.levels['stage-02-night-market']!;
    for (const url of Object.values(preview.layers)) {
      expect(getImage).toHaveBeenCalledWith(url);
    }
  });

  it('under unlock, lists the same public paths as default', () => {
    const { context, text } = makeContext();
    renderPathSelect(context, pathSelectFlow('unlock'), GAME_CONTENT, {
      getImage: vi.fn(() => ({ width: 640 }) as HTMLImageElement),
    });

    expect(text).not.toContain('DEMO');
    expect(text).toContain(countLabel(campaignCount));
    expect(text).toContain(countLabel(paperboyCount));
  });

  it('draws the DEV marker only under the dev profile', () => {
    const devContext = makeContext();
    renderPathSelect(devContext.context, pathSelectFlow('dev'), GAME_CONTENT, {
      getImage: devContext.getImage,
    });
    expect(devContext.text).toContain('DEV');

    for (const profile of ['default', 'unlock'] as const) {
      const context = makeContext();
      renderPathSelect(context.context, pathSelectFlow(profile), GAME_CONTENT, {
        getImage: context.getImage,
      });
      expect(context.text).not.toContain('DEV');
    }
  });
});
