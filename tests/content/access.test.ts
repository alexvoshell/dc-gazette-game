import { describe, expect, it } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import {
  PUBLIC_PATH_IDS,
  UNLOCK_CHARACTER_IDS,
  charactersAvailableForProfile,
  defaultHeroForProfileLevel,
  visiblePathsForProfile,
  visibleStagesForPath,
  type AccessProfile,
} from '../../src/engine/access';
import { advanceMenuFlow, createMenuFlow, type MenuFlow } from '../../src/engine/menu';
import {
  availableCharactersFor,
  listCharacters,
  listLevels,
  listPaths,
} from '../../src/engine/registry';
import type { InputFrame } from '../../src/engine/types';

const PROFILES: AccessProfile[] = ['default', 'unlock', 'dev'];

function frame(partial: Partial<InputFrame> = {}): InputFrame {
  return {
    moveX: 0,
    moveY: 0,
    attack: false,
    jump: false,
    special: false,
    pause: false,
    attackPressed: false,
    jumpPressed: false,
    specialPressed: false,
    pausePressed: false,
    ...partial,
  };
}

/** One full key press (held frame + released frame) for rising-edge navigation. */
function tap(flow: MenuFlow, partial: Partial<InputFrame>): MenuFlow {
  return advanceMenuFlow(
    advanceMenuFlow(flow, frame(partial), GAME_CONTENT).flow,
    frame(),
    GAME_CONTENT,
  ).flow;
}

/**
 * A scripted menu walk that exercises path/level/hero navigation, confirm,
 * and back under the flow's profile. Everything is derived from the content
 * at test time (no hard-coded stage or character lists) so the walk keeps
 * working when new stages are added to the paths.
 */
function walkMenu(profile: AccessProfile): MenuFlow {
  let flow = createMenuFlow(GAME_CONTENT, profile);
  const visiblePaths = visiblePathsForProfile(GAME_CONTENT, profile);
  flow = tap(flow, { attackPressed: true, attack: true }); // splash -> pathSelect
  for (const path of visiblePaths.slice(1)) {
    flow = tap(flow, { moveY: 1 });
    void path; // exact rotation asserted in tests/engine/menu.test.ts
    expect(GAME_CONTENT.paths[flow.pathId]).toBeDefined();
  }
  flow = tap(flow, { attackPressed: true, attack: true }); // -> levelSelect
  const stages = visibleStagesForPath(GAME_CONTENT, profile, flow.pathId);
  for (const stage of stages.slice(1)) {
    flow = tap(flow, { moveY: 1 });
    void stage; // exact rotation asserted in tests/engine/menu.test.ts
    expect(GAME_CONTENT.paths[flow.pathId]!.levelIds).toContain(flow.levelId);
  }
  flow = tap(flow, { attackPressed: true, attack: true }); // -> heroSelect or a start request
  if (flow.screen === 'heroSelect') {
    const available = charactersAvailableForProfile(GAME_CONTENT, profile, flow.levelId);
    if (available.length > 1) {
      flow = tap(flow, { moveY: 1 });
      expect(available.some((character) => character.id === flow.characterId)).toBe(true);
    }
    flow = tap(flow, { specialPressed: true, special: true }); // back to levelSelect
  }
  flow = tap(flow, { specialPressed: true, special: true }); // levelSelect -> pathSelect
  flow = tap(flow, { specialPressed: true, special: true }); // pathSelect -> splash
  expect(flow.screen).toBe('splash');
  return flow;
}

/** A comparable snapshot of the registries the policy must never touch. */
function snapshotOf() {
  return {
    defaultCharacterId: GAME_CONTENT.defaultCharacterId,
    defaultPathId: GAME_CONTENT.defaultPathId,
    defaultLevelId: GAME_CONTENT.defaultLevelId,
    paths: listPaths(GAME_CONTENT).map((path) => ({
      id: path.id,
      levelIds: [...path.levelIds],
    })),
    levels: listLevels(GAME_CONTENT).map((level) => ({
      id: level.id,
      availableCharacterIds: level.availableCharacterIds
        ? [...level.availableCharacterIds]
        : undefined,
    })),
    characters: listCharacters(GAME_CONTENT).map((character) => character.id),
  };
}

describe('access profile integrity', () => {
  it('policy IDs reference only registered content', () => {
    for (const pathId of PUBLIC_PATH_IDS) {
      expect(GAME_CONTENT.paths[pathId]).toBeDefined();
    }
    for (const characterId of UNLOCK_CHARACTER_IDS) {
      expect(GAME_CONTENT.characters[characterId]).toBeDefined();
    }
    // The public paths are real, non-empty routes.
    for (const path of visiblePathsForProfile(GAME_CONTENT, 'default')) {
      expect(path.levelIds.length).toBeGreaterThan(0);
    }
  });

  it('the default profile reports exactly the authored roster for every stage', () => {
    for (const level of listLevels(GAME_CONTENT)) {
      expect(charactersAvailableForProfile(GAME_CONTENT, 'default', level.id)).toEqual(
        availableCharactersFor(GAME_CONTENT, level.id),
      );
    }
  });

  it('the dev profile reports every registered character for every stage', () => {
    const all = listCharacters(GAME_CONTENT);
    for (const level of listLevels(GAME_CONTENT)) {
      expect(charactersAvailableForProfile(GAME_CONTENT, 'dev', level.id)).toEqual(all);
    }
  });

  it('the unlock profile reports exactly the unlock heroes on every public-path stage', () => {
    const expected = listCharacters(GAME_CONTENT).filter((character) =>
      UNLOCK_CHARACTER_IDS.includes(character.id),
    );
    for (const path of visiblePathsForProfile(GAME_CONTENT, 'unlock')) {
      for (const level of visibleStagesForPath(GAME_CONTENT, 'unlock', path.id)) {
        expect(charactersAvailableForProfile(GAME_CONTENT, 'unlock', level.id)).toEqual(expected);
      }
    }
  });

  it('the registries remain unchanged after the full policy matrix and menu walks in every profile', () => {
    const before = snapshotOf();
    for (const profile of PROFILES) {
      // Full policy matrix.
      for (const path of visiblePathsForProfile(GAME_CONTENT, profile)) {
        for (const level of visibleStagesForPath(GAME_CONTENT, profile, path.id)) {
          charactersAvailableForProfile(GAME_CONTENT, profile, level.id);
          defaultHeroForProfileLevel(GAME_CONTENT, profile, level.id);
        }
      }
      // Scripted menu walk (navigation, confirm, back) under the profile.
      walkMenu(profile);
    }
    expect(snapshotOf()).toEqual(before);
  });
});
