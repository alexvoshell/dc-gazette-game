import { describe, expect, it } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import type { AccessProfile } from '../../src/engine/access';
import { charactersAvailableForProfile } from '../../src/engine/access';
import type {
  CharacterDef,
  EnemyDef,
  GameContent,
  LevelDef,
  PathDef,
} from '../../src/engine/schemas';
import type { InputFrame } from '../../src/engine/types';
import {
  advanceMenuFlow,
  createMenuFlow,
  defaultHeroForLevel,
  enterStageFailed,
  enterStageWon,
  nextStageInPath,
  STAGE_WON_TICKS,
  type MenuFlow,
} from '../../src/engine/menu';
import {
  availableCharactersFor,
  isCharacterAvailableForLevel,
  listLevels,
  listPaths,
  stagesForPath,
} from '../../src/engine/registry';

function makeCharacter(id: string): CharacterDef {
  return {
    id,
    displayName: id.toUpperCase(),
    description: `Test hero ${id}.`,
    maxHp: 100,
    walkSpeedX: 90,
    walkSpeedY: 60,
    jumpVelocity: 200,
    hurtDuration: 0.24,
    hurtKnockbackX: 50,
    invulnDuration: 0.6,
    body: { width: 20, height: 36, depth: 10 },
    primaryAttack: {
      duration: 0.22,
      activeStart: 0.05,
      activeEnd: 0.16,
      cooldown: 0.12,
      damage: 20,
      rangeX: 28,
      hitboxHeight: 18,
      depthTolerance: 14,
      knockbackX: 52,
    },
    sprite: {
      sheetUrl: `/assets/sprites/characters/${id}/sheet.png`,
      animationMap: 'standard64',
      frameWidth: 64,
      frameHeight: 64,
      anchorX: 32,
      anchorY: 60,
    },
    fallbackPalette: { torso: '#c33', legs: '#336', skin: '#fc6', accent: '#fc0' },
  };
}

function makeEnemy(id: string): EnemyDef {
  return {
    id,
    displayName: id.toUpperCase(),
    description: `Test enemy ${id}.`,
    maxHp: 60,
    walkSpeedX: 40,
    walkSpeedY: 30,
    engageDistanceX: 90,
    preferredOffsetX: 20,
    hurtDuration: 0.22,
    scoreValue: 250,
    body: { width: 20, height: 36, depth: 10 },
    primaryAttack: {
      duration: 0.34,
      activeStart: 0.14,
      activeEnd: 0.26,
      cooldown: 1.0,
      damage: 10,
      rangeX: 24,
      hitboxHeight: 18,
      depthTolerance: 12,
      knockbackX: 60,
    },
    sprite: {
      sheetUrl: `/assets/sprites/enemies/${id}/sheet.png`,
      animationMap: 'standard64',
      frameWidth: 64,
      frameHeight: 64,
      anchorX: 32,
      anchorY: 60,
    },
    fallbackPalette: { torso: '#363', legs: '#333', skin: '#ca6', accent: '#f66' },
  };
}

function makeLevel(id: string, availableCharacterIds?: readonly string[]): LevelDef {
  return {
    id,
    displayName: id.toUpperCase(),
    description: `Test level ${id}.`,
    mode: 'brawler',
    stageWidth: 960,
    playfield: { minX: 16, maxX: 944, minY: 132, maxY: 212 },
    playerStart: { x: 68, y: 174 },
    enemyPool: ['grunt'],
    waveSizes: [2],
    ...(availableCharacterIds ? { availableCharacterIds } : {}),
    layers: {},
    fallbackPalette: {
      skyTop: '#000000',
      skyMid: '#111111',
      skyBottom: '#222222',
      farSkyline: '#333333',
      midBuilding: '#444444',
      midTrim: '#555555',
      midWindow: '#666666',
      midAwning: '#777777',
      midDoor: '#888888',
      sidewalk: '#999999',
      curb: '#aaaaaa',
      street: '#bbbbbb',
      laneStripe: '#cccccc',
      foregroundCurb: '#dddddd',
    },
  };
}

function makePath(id: string, levelIds: readonly string[]): PathDef {
  return {
    id,
    displayName: id.toUpperCase(),
    description: `Test path ${id}.`,
    levelIds: [...levelIds],
  };
}

/**
 * Roster used by the menu tests:
 * - stage-a: all three heroes (no whitelist)
 * - stage-b: alpha + charlie only (default bravo is LOCKED here)
 * - stage-c: bravo only
 *
 * Paths:
 * - path-demo: one stage (stage-a) — the single-stage "Demo" route
 * - path-campaign: stage-a -> stage-c -> stage-b, deliberately NOT in
 *   level-registry order (stage-a, stage-b, stage-c) so tests can tell
 *   path order from registry order apart
 *
 * Neither fixture path ID is a public ID, so the `default` and `unlock`
 * profiles hide both (PUBLIC_PATH_IDS only match real content). Pure
 * navigation mechanics therefore run under `dev` (full visibility), while
 * roster/visibility tests use PUBLIC_CONTENT or GAME_CONTENT.
 */
const CONTENT: GameContent = {
  defaultCharacterId: 'bravo',
  defaultLevelId: 'stage-a',
  defaultPathId: 'path-campaign',
  paths: {
    'path-demo': makePath('path-demo', ['stage-a']),
    'path-campaign': makePath('path-campaign', ['stage-a', 'stage-c', 'stage-b']),
  },
  characters: {
    alpha: makeCharacter('alpha'),
    bravo: makeCharacter('bravo'),
    charlie: makeCharacter('charlie'),
  },
  enemies: { grunt: makeEnemy('grunt') },
  levels: {
    'stage-a': makeLevel('stage-a'),
    'stage-b': makeLevel('stage-b', ['alpha', 'charlie']),
    'stage-c': makeLevel('stage-c', ['bravo']),
  },
};

/**
 * Same fixture but with a public path ID, so the `default` profile can walk
 * the menu: the authored rosters (stage-b locks bravo, stage-c is single
 * hero) are what these tests exercise.
 */
const PUBLIC_CONTENT: GameContent = {
  ...CONTENT,
  defaultPathId: 'night-market-campaign',
  paths: {
    'night-market-campaign': makePath('night-market-campaign', ['stage-a', 'stage-c', 'stage-b']),
  },
};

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

function advance(flow: MenuFlow, input: InputFrame, content: GameContent = CONTENT) {
  return advanceMenuFlow(flow, input, content);
}

/**
 * The reducer triggers navigation on rising edges, so helper taps simulate a
 * full key press: one frame with the key held, then one frame released.
 */
function tap(
  flow: MenuFlow,
  partial: Partial<InputFrame>,
  content: GameContent = CONTENT,
): MenuFlow {
  return advance(advance(flow, frame(partial), content).flow, frame(), content).flow;
}

function tapDown(flow: MenuFlow, content: GameContent = CONTENT): MenuFlow {
  return tap(flow, { moveY: 1 }, content);
}

function tapUp(flow: MenuFlow, content: GameContent = CONTENT): MenuFlow {
  return tap(flow, { moveY: -1 }, content);
}

function tapConfirm(flow: MenuFlow, content: GameContent = CONTENT): MenuFlow {
  return tap(flow, { attackPressed: true, attack: true }, content);
}

function tapBack(flow: MenuFlow, content: GameContent = CONTENT): MenuFlow {
  return tap(flow, { specialPressed: true, special: true }, content);
}

function toPathSelect(flow: MenuFlow, content: GameContent = CONTENT): MenuFlow {
  return tapConfirm(flow, content);
}

/** Walks to the given path/stage via the menu itself (wrapping navigation). */
function toLevelSelectAt(
  pathId: string,
  levelId: string,
  content: GameContent = CONTENT,
  profile: AccessProfile = 'dev',
): MenuFlow {
  let flow = toPathSelect(createMenuFlow(content, profile), content);
  let guard = 0;
  while (flow.pathId !== pathId) {
    flow = tapDown(flow, content);
    // guard: navigation must wrap around and reach the target path
    expect(guard++).toBeLessThan(listPaths(content).length);
  }
  flow = tapConfirm(flow, content);
  guard = 0;
  while (flow.levelId !== levelId) {
    flow = tapDown(flow, content);
    // guard: navigation must wrap around the path and reach the target stage
    expect(guard++).toBeLessThan(stagesForPath(content, pathId).length);
  }
  return flow;
}

function toHeroSelect(
  pathId: string,
  levelId: string,
  content: GameContent = CONTENT,
  profile: AccessProfile = 'dev',
): MenuFlow {
  return tapConfirm(toLevelSelectAt(pathId, levelId, content, profile), content);
}

describe('createMenuFlow', () => {
  it('starts on splash with the default path, its first stage, and the default hero', () => {
    const flow = createMenuFlow(CONTENT, 'dev');
    expect(flow.profile).toBe('dev');
    expect(flow.screen).toBe('splash');
    expect(flow.tick).toBe(0);
    expect(flow.pathId).toBe('path-campaign');
    expect(flow.levelId).toBe('stage-a');
    expect(flow.characterId).toBe('bravo');
    expect(flow.prevMoveY).toBe(0);
  });

  it('defaults the profile to default when omitted', () => {
    const flow = createMenuFlow(CONTENT);
    expect(flow.profile).toBe('default');
    // The fixture has no public paths, so the default profile falls back to
    // the configured default path and level (invalid-content degradation).
    expect(flow.pathId).toBe('path-campaign');
    expect(flow.levelId).toBe('stage-a');
    expect(flow.characterId).toBe('bravo');
  });

  it('defaultHeroForLevel prefers the global default and falls back to first available', () => {
    expect(defaultHeroForLevel(CONTENT, 'stage-a')).toBe('bravo'); // default available
    expect(defaultHeroForLevel(CONTENT, 'stage-b')).toBe('alpha'); // default locked, first available
    expect(defaultHeroForLevel(CONTENT, 'stage-c')).toBe('bravo'); // single hero
  });

  it('defaultHeroForLevel falls back to the global default when the roster is empty', () => {
    // Invalid-content guard: whitelist references no known character.
    const guarded: GameContent = {
      ...CONTENT,
      levels: { 'stage-b': makeLevel('stage-b', ['ghost']) },
    };
    expect(availableCharactersFor(guarded, 'stage-b')).toHaveLength(0);
    expect(defaultHeroForLevel(guarded, 'stage-b')).toBe(CONTENT.defaultCharacterId);
  });

  it('falls back to defaultLevelId when the default path is unknown', () => {
    // Invalid-content guard: the default path references nothing.
    const guarded: GameContent = { ...CONTENT, defaultPathId: 'nope' };
    const flow = createMenuFlow(guarded, 'default');
    expect(flow.pathId).toBe('nope');
    expect(flow.levelId).toBe(CONTENT.defaultLevelId);
    expect(flow.characterId).toBe(defaultHeroForLevel(CONTENT, CONTENT.defaultLevelId));
  });

  it('opens on the first visible path when the default path is not visible', () => {
    // dev sees both fixture paths; the unknown configured default falls
    // back to the first visible (registry-order) path.
    const guarded: GameContent = { ...CONTENT, defaultPathId: 'nope' };
    const flow = createMenuFlow(guarded, 'dev');
    expect(flow.pathId).toBe('path-demo');
    expect(flow.levelId).toBe('stage-a');
    expect(flow.characterId).toBe('bravo');
  });
});

describe('splash', () => {
  it('confirms into path select with attack or jump', () => {
    const byAttack = advance(
      createMenuFlow(CONTENT, 'dev'),
      frame({ attackPressed: true, attack: true }),
    );
    const byJump = advance(
      createMenuFlow(CONTENT, 'dev'),
      frame({ jumpPressed: true, jump: true }),
    );
    expect(byAttack.flow.screen).toBe('pathSelect');
    expect(byJump.flow.screen).toBe('pathSelect');
  });

  it('ignores back and navigation on the splash screen', () => {
    const result = advance(
      createMenuFlow(CONTENT, 'dev'),
      frame({ specialPressed: true, special: true }),
    );
    expect(result.flow.screen).toBe('splash');
    expect(result.flow.pathId).toBe('path-campaign');
    expect(result.flow.levelId).toBe('stage-a');
    expect(result.start).toBeUndefined();
  });
});

describe('pathSelect navigation', () => {
  it('moves down and up, wrapping around the registered paths', () => {
    // Registry order: path-demo, path-campaign (default is the campaign).
    let flow = toPathSelect(createMenuFlow(CONTENT, 'dev'));
    expect(flow.pathId).toBe('path-campaign');

    flow = tapDown(flow);
    expect(flow.pathId).toBe('path-demo'); // wraps to the first path

    flow = tapDown(flow);
    expect(flow.pathId).toBe('path-campaign');

    flow = tapUp(flow);
    expect(flow.pathId).toBe('path-demo');
  });

  it('does not move with a single registered path', () => {
    const single: GameContent = {
      ...CONTENT,
      defaultPathId: 'path-demo',
      paths: { 'path-demo': CONTENT.paths['path-demo']! },
    };
    const flow = toPathSelect(createMenuFlow(single, 'dev'), single);
    expect(flow.pathId).toBe('path-demo');
    expect(tapDown(flow, single).pathId).toBe('path-demo');
    expect(tapUp(flow, single).pathId).toBe('path-demo');
  });

  it('returns to splash on back', () => {
    const flow = toPathSelect(createMenuFlow(CONTENT, 'dev'));
    const result = advance(flow, frame({ specialPressed: true, special: true }));
    expect(result.flow.screen).toBe('splash');
    expect(result.start).toBeUndefined();
  });

  it('keeps the current stage when the confirmed path contains it', () => {
    let flow = toLevelSelectAt('path-campaign', 'stage-c', CONTENT, 'dev');
    flow = tapBack(flow); // levelSelect -> pathSelect
    expect(flow.screen).toBe('pathSelect');
    flow = tapConfirm(flow); // confirm the same path
    expect(flow.screen).toBe('levelSelect');
    expect(flow.pathId).toBe('path-campaign');
    expect(flow.levelId).toBe('stage-c');
    expect(flow.characterId).toBe('bravo'); // default hero re-resolved
  });

  it('selects the first stage of the highlighted path when the current stage is not in it', () => {
    let flow = toLevelSelectAt('path-campaign', 'stage-b', CONTENT, 'dev'); // stage-b is not in path-demo
    flow = tapBack(flow);
    flow = tapDown(flow); // path-campaign -> path-demo
    expect(flow.pathId).toBe('path-demo');
    flow = tapConfirm(flow);
    expect(flow.screen).toBe('levelSelect');
    expect(flow.levelId).toBe('stage-a'); // demo's only stage
    expect(flow.characterId).toBe('bravo');
  });

  it('does not advance while the key is held (rising-edge only)', () => {
    const flow = toPathSelect(createMenuFlow(CONTENT, 'dev'));
    const held = advance(flow, frame({ moveY: 1 })).flow;
    expect(held.pathId).toBe('path-demo');
    const stillHeld = advance(held, frame({ moveY: 1 })).flow;
    expect(stillHeld.pathId).toBe('path-demo');
  });
});

describe('levelSelect navigation', () => {
  it('moves down and up, wrapping within the selected path only', () => {
    // Campaign order is stage-a -> stage-c -> stage-b (NOT registry order).
    let flow = toLevelSelectAt('path-campaign', 'stage-a', CONTENT, 'dev');
    expect(flow.pathId).toBe('path-campaign');

    flow = tapDown(flow);
    expect(flow.levelId).toBe('stage-c'); // path order, not registry order

    flow = tapDown(flow);
    expect(flow.levelId).toBe('stage-b');

    flow = tapDown(flow);
    expect(flow.levelId).toBe('stage-a'); // wraps within the path

    flow = tapUp(flow);
    expect(flow.levelId).toBe('stage-b');
  });

  it('does not advance while the key is held (rising-edge only)', () => {
    const flow = toLevelSelectAt('path-campaign', 'stage-a', CONTENT, 'dev');
    const held = advance(flow, frame({ moveY: 1 })).flow;
    expect(held.levelId).toBe('stage-c');
    const stillHeld = advance(held, frame({ moveY: 1 })).flow;
    expect(stillHeld.levelId).toBe('stage-c');
  });

  it('returns to path select on back, and only to splash on the second back', () => {
    const flow = toLevelSelectAt('path-campaign', 'stage-a', CONTENT, 'dev');
    const back = advance(flow, frame({ specialPressed: true, special: true })).flow;
    expect(back.screen).toBe('pathSelect');
    const backAgain = advance(back, frame({ specialPressed: true, special: true })).flow;
    expect(backAgain.screen).toBe('splash');
  });

  it('keeps the highlighted stage after a full round trip through splash', () => {
    let flow = toLevelSelectAt('path-campaign', 'stage-c', CONTENT, 'dev');
    flow = tapBack(flow); // -> pathSelect
    flow = tapBack(flow); // -> splash
    expect(flow.screen).toBe('splash');

    flow = tapConfirm(flow); // splash -> pathSelect
    expect(flow.screen).toBe('pathSelect');
    flow = tapConfirm(flow); // pathSelect -> levelSelect (same path)
    expect(flow.screen).toBe('levelSelect');
    expect(flow.levelId).toBe('stage-c');
  });

  it('confirms into hero select with the default hero for that level', () => {
    const flow = toLevelSelectAt('night-market-campaign', 'stage-b', PUBLIC_CONTENT, 'default');
    const result = advance(flow, frame({ attackPressed: true, attack: true }), PUBLIC_CONTENT);
    expect(result.flow.screen).toBe('heroSelect');
    expect(result.flow.pathId).toBe('night-market-campaign');
    expect(result.flow.levelId).toBe('stage-b');
    // bravo (global default) is locked on stage-b, so fall back to first available.
    expect(result.flow.characterId).toBe('alpha');
    expect(result.start).toBeUndefined();
  });

  it('prefers the global default hero when it is available for the level', () => {
    const flow = toLevelSelectAt('night-market-campaign', 'stage-a', PUBLIC_CONTENT, 'default');
    const result = advance(flow, frame({ attackPressed: true, attack: true }), PUBLIC_CONTENT);
    expect(result.flow.screen).toBe('heroSelect');
    expect(result.flow.characterId).toBe('bravo');
  });

  it('starts a one-hero stage directly without opening hero select', () => {
    const flow = toLevelSelectAt('night-market-campaign', 'stage-c', PUBLIC_CONTENT, 'default');
    const result = advance(flow, frame({ attackPressed: true, attack: true }), PUBLIC_CONTENT);
    expect(result.flow.screen).toBe('levelSelect');
    expect(result.start).toEqual({
      characterId: 'bravo',
      levelId: 'stage-c',
      pathId: 'night-market-campaign',
    });
  });

  it('does nothing with a single-stage path', () => {
    const flow = toLevelSelectAt('path-demo', 'stage-a', CONTENT, 'dev');
    const held = advance(flow, frame({ moveY: 1 })).flow;
    const released = advance(held, frame()).flow;
    expect(released.levelId).toBe('stage-a');
  });

  it('starts a one-hero next level directly after the stage-win pause', () => {
    // stage-a is first in the campaign; its next stage is stage-c (bravo only).
    let flow = enterStageWon(
      {
        ...createMenuFlow(PUBLIC_CONTENT, 'default'),
        screen: 'heroSelect',
        levelId: 'stage-a',
      },
      { kind: 'completed' },
    );

    for (let tick = 0; tick < STAGE_WON_TICKS - 1; tick += 1) {
      flow = advance(flow, frame(), PUBLIC_CONTENT).flow;
    }

    const result = advance(flow, frame(), PUBLIC_CONTENT);
    expect(result.flow.screen).toBe('heroSelect');
    expect(result.flow.pathId).toBe('night-market-campaign');
    expect(result.flow.levelId).toBe('stage-c');
    expect(result.start).toEqual({
      characterId: 'bravo',
      levelId: 'stage-c',
      pathId: 'night-market-campaign',
    });
  });

  it('offers Lars and Commando in the real Night Market', () => {
    let flow = advance(
      createMenuFlow(GAME_CONTENT, 'default'),
      frame({ attackPressed: true, attack: true }),
      GAME_CONTENT,
    ).flow; // splash -> pathSelect
    expect(flow.screen).toBe('pathSelect');
    flow = advance(flow, frame({ attackPressed: true, attack: true }), GAME_CONTENT).flow; // -> levelSelect
    expect(flow.screen).toBe('levelSelect');
    expect(flow.levelId).toBe('stage-02-night-market');

    flow = tapConfirm(flow, GAME_CONTENT);
    expect(flow.screen).toBe('heroSelect');
    expect(flow.characterId).toBe('lars');
    flow = tapDown(flow, GAME_CONTENT);
    expect(flow.characterId).toBe('commando');
    expect(advance(flow, frame({ attackPressed: true, attack: true }), GAME_CONTENT).start).toEqual(
      {
        characterId: 'commando',
        levelId: 'stage-02-night-market',
        pathId: 'night-market-campaign',
      },
    );
  });

  it('offers the delivery riders on the Paper Route', () => {
    let flow = advance(
      createMenuFlow(GAME_CONTENT, 'default'),
      frame({ attackPressed: true, attack: true }),
      GAME_CONTENT,
    ).flow; // splash -> pathSelect (opens on the default campaign path)
    flow = tapDown(flow, GAME_CONTENT); // night-market-campaign -> paperboy
    expect(flow.pathId).toBe('paperboy');
    flow = tapConfirm(flow, GAME_CONTENT);
    expect(flow.screen).toBe('levelSelect');
    expect(flow.levelId).toBe('stage-06-paper-route');

    flow = tapConfirm(flow, GAME_CONTENT);
    expect(flow.screen).toBe('heroSelect');
    expect(flow.characterId).toBe('gwen');
    const result = advance(flow, frame({ attackPressed: true, attack: true }), GAME_CONTENT);
    expect(result.start).toEqual({
      characterId: 'gwen',
      levelId: 'stage-06-paper-route',
      pathId: 'paperboy',
    });
    flow = tapDown(flow, GAME_CONTENT);
    expect(flow.characterId).toBe('gabe');
    expect(advance(flow, frame({ attackPressed: true, attack: true }), GAME_CONTENT).start).toEqual(
      {
        characterId: 'gabe',
        levelId: 'stage-06-paper-route',
        pathId: 'paperboy',
      },
    );
  });
});

describe('heroSelect navigation', () => {
  it('wraps within the available roster and never selects a locked hero', () => {
    const flow = toHeroSelect('night-market-campaign', 'stage-b', PUBLIC_CONTENT, 'default'); // alpha, charlie
    expect(flow.characterId).toBe('alpha');

    expect(tapDown(flow, PUBLIC_CONTENT).characterId).toBe('charlie');
    expect(tapDown(tapDown(flow, PUBLIC_CONTENT), PUBLIC_CONTENT).characterId).toBe('alpha');
    expect(tapUp(flow, PUBLIC_CONTENT).characterId).toBe('charlie');
  });

  it('handles single-hero levels without moving', () => {
    const flow = {
      ...createMenuFlow(PUBLIC_CONTENT, 'default'),
      screen: 'heroSelect' as const,
      levelId: 'stage-c',
      characterId: 'bravo',
    };
    expect(tapDown(flow, PUBLIC_CONTENT).characterId).toBe('bravo');
    expect(tapUp(flow, PUBLIC_CONTENT).characterId).toBe('bravo');
  });

  it('returns to level select on back, preserving the selected level', () => {
    const flow = toHeroSelect('night-market-campaign', 'stage-b', PUBLIC_CONTENT, 'default');
    const result = advance(flow, frame({ specialPressed: true, special: true }), PUBLIC_CONTENT);
    expect(result.flow.screen).toBe('levelSelect');
    expect(result.flow.pathId).toBe('night-market-campaign');
    expect(result.flow.levelId).toBe('stage-b');
  });

  it('emits a start request with the selected character, level, and path on confirm', () => {
    let flow = toHeroSelect('night-market-campaign', 'stage-a', PUBLIC_CONTENT, 'default'); // defaults to bravo
    expect(flow.characterId).toBe('bravo');

    flow = tapUp(flow, PUBLIC_CONTENT); // bravo -> alpha
    expect(flow.characterId).toBe('alpha');

    const result = advance(flow, frame({ jumpPressed: true, jump: true }), PUBLIC_CONTENT);
    expect(result.start).toEqual({
      characterId: 'alpha',
      levelId: 'stage-a',
      pathId: 'night-market-campaign',
    });
    expect(result.flow.characterId).toBe('alpha');
    expect(result.flow.levelId).toBe('stage-a');
  });
});

describe('stageWon progression', () => {
  it('waits on the victory screen before opening hero select for the next stage', () => {
    // stage-c is the middle campaign stage; its successor is stage-b.
    let flow = enterStageWon(
      {
        ...createMenuFlow(PUBLIC_CONTENT, 'default'),
        screen: 'heroSelect',
        levelId: 'stage-c',
        characterId: 'bravo',
      },
      { kind: 'completed' },
    );

    for (let tick = 0; tick < STAGE_WON_TICKS - 1; tick += 1) {
      flow = advance(flow, frame(), PUBLIC_CONTENT).flow;
    }
    expect(flow.screen).toBe('stageWon');

    flow = advance(flow, frame(), PUBLIC_CONTENT).flow;
    expect(flow.screen).toBe('heroSelect');
    expect(flow.pathId).toBe('night-market-campaign');
    expect(flow.levelId).toBe('stage-b');
    expect(flow.characterId).toBe('alpha');
  });

  it('advances in PATH order, not level-registry order', () => {
    // Registry order is stage-a, stage-b, stage-c; the campaign is
    // stage-a -> stage-c -> stage-b.
    let flow = enterStageWon(
      {
        ...createMenuFlow(CONTENT, 'dev'),
        screen: 'heroSelect',
        levelId: 'stage-a',
        characterId: 'bravo',
      },
      { kind: 'completed' },
    );

    for (let tick = 0; tick < STAGE_WON_TICKS; tick += 1) {
      flow = advance(flow, frame()).flow;
    }

    expect(flow.levelId).toBe('stage-c');
  });

  it('returns to splash reset to the default path after the final stage', () => {
    // stage-b is the campaign's final stage.
    let flow = enterStageWon(
      {
        ...createMenuFlow(CONTENT, 'dev'),
        screen: 'heroSelect',
        levelId: 'stage-b',
        characterId: 'alpha',
      },
      { kind: 'completed' },
    );

    for (let tick = 0; tick < STAGE_WON_TICKS; tick += 1) {
      flow = advance(flow, frame()).flow;
    }

    // No wrap-around: the title screen comes back, not heroSelect on stage-a.
    expect(flow.screen).toBe('splash');
    expect(flow.pathId).toBe('path-campaign'); // default path
    expect(flow.levelId).toBe('stage-a'); // default path's first stage
    expect(flow.characterId).toBe('bravo');
    expect(flow.tick).toBe(0);
    expect(flow.prevMoveY).toBe(0);
  });

  it('a one-stage path completes back to the title, reset to the default path', () => {
    // Demo acceptance: clearing the only demo stage returns to the splash
    // screen and reselects the default (campaign) path.
    let flow = enterStageWon(
      {
        ...createMenuFlow(CONTENT, 'dev'),
        screen: 'heroSelect',
        levelId: 'stage-a',
        characterId: 'bravo',
        pathId: 'path-demo',
      },
      { kind: 'completed' },
    );

    for (let tick = 0; tick < STAGE_WON_TICKS; tick += 1) {
      flow = advance(flow, frame()).flow;
    }

    expect(flow.screen).toBe('splash');
    expect(flow.pathId).toBe('path-campaign');
    expect(flow.levelId).toBe('stage-a');
    expect(flow.characterId).toBe('bravo');
  });
});

describe('stageFailed', () => {
  function failedFlow(outcome: Parameters<typeof enterStageFailed>[1]): MenuFlow {
    return enterStageFailed(
      {
        ...createMenuFlow(CONTENT, 'dev'),
        screen: 'heroSelect',
        levelId: 'stage-a',
        characterId: 'bravo',
      },
      outcome,
    );
  }

  it('enters with the outcome payload, tick reset, and retry preselected', () => {
    const flow = failedFlow({ kind: 'timed-out', playerDeliveries: 0 });
    expect(flow.screen).toBe('stageFailed');
    expect(flow.outcome).toEqual({ kind: 'timed-out', playerDeliveries: 0 });
    expect(flow.tick).toBe(0);
    expect(flow.prevMoveY).toBe(0);
    expect(flow.failedSelection).toBe('retry');
  });

  it('up and down toggle between retry and back (wrapping)', () => {
    let flow = failedFlow({ kind: 'timed-out', playerDeliveries: 0 });
    flow = tapDown(flow);
    expect(flow.failedSelection).toBe('back');
    flow = tapDown(flow);
    expect(flow.failedSelection).toBe('retry'); // wraps back to the top row
    flow = tapUp(flow);
    expect(flow.failedSelection).toBe('back');
    flow = tapUp(flow);
    expect(flow.failedSelection).toBe('retry');
  });

  it('confirm on retry re-enters the same stage with the same hero and path', () => {
    const flow = failedFlow({ kind: 'timed-out', playerDeliveries: 0 });
    const result = advance(flow, frame({ attackPressed: true, attack: true }));
    expect(result.start).toEqual({
      characterId: 'bravo',
      levelId: 'stage-a',
      pathId: 'path-campaign',
    });
    // The menu stays put until main.ts consumes the start request.
    expect(result.flow.screen).toBe('stageFailed');
  });

  it('confirm on back returns to level select without starting', () => {
    let flow = failedFlow({ kind: 'timed-out', playerDeliveries: 0 });
    flow = tapDown(flow); // highlight Back
    const result = advance(flow, frame({ attackPressed: true, attack: true }));
    expect(result.flow.screen).toBe('levelSelect');
    expect(result.flow.levelId).toBe('stage-a');
    expect(result.start).toBeUndefined();
  });

  it('the back button always returns to level select, even with retry highlighted', () => {
    const flow = failedFlow({ kind: 'timed-out', playerDeliveries: 0 });
    const result = advance(flow, frame({ specialPressed: true, special: true }));
    expect(result.flow.screen).toBe('levelSelect');
    expect(result.start).toBeUndefined();
  });

  it('carries a race outcome on the failure screen', () => {
    const flow = failedFlow({
      kind: 'race',
      result: 'rival-wins',
      playerDeliveries: 2,
      rivalDeliveries: 5,
    });
    expect(flow.outcome).toEqual({
      kind: 'race',
      result: 'rival-wins',
      playerDeliveries: 2,
      rivalDeliveries: 5,
    });
  });
});

describe('invalid-path guards', () => {
  it('never emits an unknown path id from pathSelect navigation', () => {
    const known = new Set(listPaths(CONTENT).map((path) => path.id));
    const corrupted: MenuFlow = {
      ...createMenuFlow(CONTENT, 'dev'),
      screen: 'pathSelect',
      pathId: 'nope',
    };

    const down = advance(corrupted, frame({ moveY: 1 })).flow;
    const downAgain = advance(advance(down, frame()).flow, frame({ moveY: 1 })).flow;
    const up = advance(corrupted, frame({ moveY: -1 })).flow;
    for (const flow of [down, downAgain, up]) {
      expect(known.has(flow.pathId)).toBe(true);
    }
  });

  it('degrades gracefully on a corrupted pathId in levelSelect and stageWon', () => {
    // levelSelect: the unknown path is not visible, so it has no stages:
    // no navigation and confirm is a no-op (stale-state guard).
    const corruptedLevel: MenuFlow = {
      ...createMenuFlow(CONTENT, 'dev'),
      screen: 'levelSelect',
      pathId: 'nope',
      levelId: 'stage-a',
    };
    const held = advance(corruptedLevel, frame({ moveY: 1 })).flow;
    const released = advance(held, frame()).flow;
    expect(released.levelId).toBe('stage-a');
    const confirmed = advance(released, frame({ attackPressed: true, attack: true }));
    expect(confirmed.start).toBeUndefined(); // hidden path: confirm cannot advance
    expect(confirmed.flow.screen).toBe('levelSelect');

    // stageWon: the stage is not in the (unknown) path -> path complete.
    const corruptedWon: MenuFlow = {
      ...createMenuFlow(CONTENT, 'dev'),
      screen: 'stageWon',
      pathId: 'nope',
      levelId: 'stage-a',
    };
    let flow = corruptedWon;
    for (let tick = 0; tick < STAGE_WON_TICKS; tick += 1) {
      flow = advance(flow, frame()).flow;
    }
    expect(flow.screen).toBe('splash');
    expect(flow.pathId).toBe('path-campaign');
  });
});

describe('nextStageInPath', () => {
  it('returns the successor in path order and undefined at path ends', () => {
    expect(nextStageInPath(CONTENT, 'path-campaign', 'stage-a')).toBe('stage-c');
    expect(nextStageInPath(CONTENT, 'path-campaign', 'stage-c')).toBe('stage-b');
    expect(nextStageInPath(CONTENT, 'path-campaign', 'stage-b')).toBeUndefined();
    expect(nextStageInPath(CONTENT, 'path-demo', 'stage-a')).toBeUndefined();
    expect(nextStageInPath(CONTENT, 'nope', 'stage-a')).toBeUndefined();
    expect(nextStageInPath(CONTENT, 'path-campaign', 'ghost')).toBeUndefined();
  });
});

describe('registry path helpers', () => {
  it('listPaths returns paths in registry order', () => {
    expect(listPaths(CONTENT).map((path) => path.id)).toEqual(['path-demo', 'path-campaign']);
  });

  it('stagesForPath returns the path stages in path order', () => {
    expect(stagesForPath(CONTENT, 'path-campaign').map((stage) => stage.id)).toEqual([
      'stage-a',
      'stage-c',
      'stage-b',
    ]);
    expect(stagesForPath(CONTENT, 'path-demo')).toHaveLength(1);
  });

  it('stagesForPath throws for unknown paths and unknown stage references', () => {
    expect(() => stagesForPath(CONTENT, 'nope')).toThrow('Unknown path id: "nope"');
    const badStage: GameContent = {
      ...CONTENT,
      paths: { 'path-demo': makePath('path-demo', ['ghost']) },
    };
    expect(() => stagesForPath(badStage, 'path-demo')).toThrow('Unknown level id: "ghost"');
  });

  it('listLevels returns every registered level in registry order', () => {
    expect(listLevels(CONTENT).map((stage) => stage.id)).toEqual(['stage-a', 'stage-b', 'stage-c']);
  });
});

describe('real content (GAME_CONTENT)', () => {
  it('opens on the default (campaign) path at its first stage with its hero', () => {
    const flow = createMenuFlow(GAME_CONTENT, 'default');
    expect(flow.screen).toBe('splash');
    expect(flow.pathId).toBe('night-market-campaign');
    expect(flow.levelId).toBe('stage-02-night-market');
    expect(flow.characterId).toBe('lars');
  });

  it('pathSelect lists all three paths in registry order and wraps navigation', () => {
    expect(listPaths(GAME_CONTENT).map((path) => path.id)).toEqual([
      'demo',
      'night-market-campaign',
      'paperboy',
    ]);

    let flow = toPathSelect(createMenuFlow(GAME_CONTENT, 'dev'), GAME_CONTENT);
    expect(flow.pathId).toBe('night-market-campaign'); // default opens the campaign
    flow = tapDown(flow, GAME_CONTENT);
    expect(flow.pathId).toBe('paperboy');
    flow = tapDown(flow, GAME_CONTENT);
    expect(flow.pathId).toBe('demo'); // wraps around
    flow = tapDown(flow, GAME_CONTENT);
    expect(flow.pathId).toBe('night-market-campaign');
    flow = tapUp(flow, GAME_CONTENT);
    expect(flow.pathId).toBe('demo'); // wraps up to the first path
    flow = tapUp(flow, GAME_CONTENT);
    expect(flow.pathId).toBe('paperboy');
  });

  it('the paperboy level select lists the three delivery stages in order and backs to path select', () => {
    let flow = toLevelSelectAt('paperboy', 'stage-06-paper-route', GAME_CONTENT, 'default');
    expect(flow.pathId).toBe('paperboy');
    expect(flow.levelId).toBe('stage-06-paper-route');

    const expected = ['stage-06-paper-route', 'stage-07-paper-traffic', 'stage-08-paper-race'];
    const visited: string[] = [];
    for (let i = 0; i < expected.length; i += 1) {
      visited.push(flow.levelId);
      flow = tapDown(flow, GAME_CONTENT);
    }
    expect(visited).toEqual(expected);
    expect(flow.levelId).toBe(expected[0]); // wraps within the paperboy path

    // Back from level select returns to path select with paperboy highlighted.
    const back = tapBack(flow, GAME_CONTENT);
    expect(back.screen).toBe('pathSelect');
    expect(back.pathId).toBe('paperboy');
  });

  it('the Demo path (dev only) starts on its first stage and completion returns to the title', () => {
    // The demo path grows over time (later phases add stages), so every
    // assertion derives the stage list from the content at test time.
    const demoStages = GAME_CONTENT.paths['demo']!.levelIds;
    const firstDemoStageId = demoStages[0]!;
    const lastDemoStageId = demoStages[demoStages.length - 1]!;

    let flow = toPathSelect(createMenuFlow(GAME_CONTENT, 'dev'), GAME_CONTENT);
    flow = tapUp(flow, GAME_CONTENT); // night-market-campaign -> demo (wraps)
    expect(flow.pathId).toBe('demo');
    flow = tapConfirm(flow, GAME_CONTENT);
    expect(flow.screen).toBe('levelSelect');
    expect(flow.levelId).toBe(firstDemoStageId);

    // Navigation stays within the path's stages (a no-op on a single stage).
    expect(demoStages).toContain(tapDown(flow, GAME_CONTENT).levelId);
    expect(demoStages).toContain(tapUp(flow, GAME_CONTENT).levelId);

    // Downtown allows every hero (dev), so the start request follows hero select.
    const hero = advance(flow, frame({ attackPressed: true, attack: true }), GAME_CONTENT);
    expect(hero.flow.screen).toBe('heroSelect');
    expect(hero.flow.characterId).toBe(GAME_CONTENT.defaultCharacterId); // game default hero
    const result = advance(hero.flow, frame({ attackPressed: true, attack: true }), GAME_CONTENT);
    expect(result.start).toEqual({
      characterId: GAME_CONTENT.defaultCharacterId,
      levelId: firstDemoStageId,
      pathId: 'demo',
    });

    // Clearing the demo path's final stage returns to the splash screen
    // reset to the default path.
    let won = enterStageWon(
      {
        ...result.flow,
        screen: 'heroSelect',
        levelId: lastDemoStageId,
        pathId: 'demo',
      },
      { kind: 'completed' },
    );
    for (let tick = 0; tick < STAGE_WON_TICKS; tick += 1) {
      won = advance(won, frame(), GAME_CONTENT).flow;
    }
    expect(won.screen).toBe('splash');
    expect(won.pathId).toBe('night-market-campaign');
    expect(won.levelId).toBe('stage-02-night-market');
    expect(won.characterId).toBe('lars');
  });

  it('winning the Key Chain stage completes the Demo path', () => {
    // The Donut King hands off to the Key Chain, which ends the path.
    expect(nextStageInPath(GAME_CONTENT, 'demo', 'stage-10-donut-king')).toBe('stage-11-key-chain');
    expect(nextStageInPath(GAME_CONTENT, 'demo', 'stage-11-key-chain')).toBeUndefined();

    // Clearing the Donut King stage opens the Key Chain for the chosen hero.
    let flow = enterStageWon(
      {
        ...createMenuFlow(GAME_CONTENT, 'dev'),
        screen: 'heroSelect',
        levelId: 'stage-10-donut-king',
        characterId: 'lars',
        pathId: 'demo',
      },
      { kind: 'completed' },
    );
    for (let tick = 0; tick < STAGE_WON_TICKS; tick += 1) {
      flow = advance(flow, frame(), GAME_CONTENT).flow;
    }
    expect(flow.screen).toBe('heroSelect');
    expect(flow.pathId).toBe('demo');
    expect(flow.levelId).toBe('stage-11-key-chain');
    expect(flow.characterId).toBe('lars');

    // Clearing the final Demo stage returns to the splash reset to the
    // default path (PATH COMPLETE).
    let won = enterStageWon(
      {
        ...flow,
        screen: 'heroSelect',
        levelId: 'stage-11-key-chain',
        pathId: 'demo',
      },
      { kind: 'completed' },
    );
    for (let tick = 0; tick < STAGE_WON_TICKS; tick += 1) {
      won = advance(won, frame(), GAME_CONTENT).flow;
    }
    expect(won.screen).toBe('splash');
    expect(won.pathId).toBe('night-market-campaign');
  });

  it('the campaign path can only start its four configured stages in order', () => {
    let flow = toLevelSelectAt(
      'night-market-campaign',
      'stage-02-night-market',
      GAME_CONTENT,
      'default',
    );
    const expected = [
      'stage-02-night-market',
      'stage-03-maduro-compound',
      'stage-04-maduro-chambers',
      'stage-05-maduro-bathroom',
    ];
    const visited: string[] = [];
    for (let i = 0; i < expected.length; i += 1) {
      expect(flow.levelId).toBe(expected[i]);
      visited.push(flow.levelId);
      flow = tapDown(flow, GAME_CONTENT);
    }
    expect(flow.levelId).toBe(expected[0]); // wraps within the path
    expect(visited).toEqual(expected);

    // The demo-only Downtown stage is unreachable from this path.
    expect(visited).not.toContain('stage-01-downtown');
  });

  it('advances campaign stages in configured order and exits after the last one', () => {
    let flow = enterStageWon(
      {
        ...createMenuFlow(GAME_CONTENT, 'default'),
        screen: 'heroSelect',
        levelId: 'stage-02-night-market',
        characterId: 'lars',
      },
      { kind: 'completed' },
    );
    for (let tick = 0; tick < STAGE_WON_TICKS; tick += 1) {
      flow = advance(flow, frame(), GAME_CONTENT).flow;
    }
    expect(flow.pathId).toBe('night-market-campaign');
    expect(flow.levelId).toBe('stage-03-maduro-compound');
    expect(flow.characterId).toBe('commando');

    flow = enterStageWon(
      {
        ...flow,
        screen: 'stageWon',
        levelId: 'stage-05-maduro-bathroom',
        characterId: 'commando',
      },
      { kind: 'completed' },
    );
    for (let tick = 0; tick < STAGE_WON_TICKS; tick += 1) {
      flow = advance(flow, frame(), GAME_CONTENT).flow;
    }
    expect(flow.screen).toBe('splash');
    expect(flow.pathId).toBe('night-market-campaign');
    expect(flow.levelId).toBe('stage-02-night-market');
  });

  it('completing the Paper Route advances to the Paper Traffic stage', () => {
    let flow = enterStageWon(
      {
        ...createMenuFlow(GAME_CONTENT, 'default'),
        screen: 'heroSelect',
        levelId: 'stage-06-paper-route',
        characterId: 'gwen',
        pathId: 'paperboy',
      },
      { kind: 'completed', playerDeliveries: 6 },
    );
    for (let tick = 0; tick < STAGE_WON_TICKS - 1; tick += 1) {
      flow = advance(flow, frame(), GAME_CONTENT).flow;
    }
    // The closing tick starts the next delivery stage with the chosen rider.
    const result = advance(flow, frame(), GAME_CONTENT);
    expect(result.flow.pathId).toBe('paperboy');
    expect(result.flow.levelId).toBe('stage-07-paper-traffic');
    expect(result.flow.characterId).toBe('gwen');
    expect(result.start).toEqual({
      characterId: 'gwen',
      levelId: 'stage-07-paper-traffic',
      pathId: 'paperboy',
    });
  });

  it('completing Paper Traffic advances to the Paper Race stage', () => {
    let flow = enterStageWon(
      {
        ...createMenuFlow(GAME_CONTENT, 'default'),
        screen: 'heroSelect',
        levelId: 'stage-07-paper-traffic',
        characterId: 'gwen',
        pathId: 'paperboy',
      },
      { kind: 'completed', playerDeliveries: 6 },
    );
    for (let tick = 0; tick < STAGE_WON_TICKS - 1; tick += 1) {
      flow = advance(flow, frame(), GAME_CONTENT).flow;
    }
    // The closing tick moves on to the Delivery Race with the chosen rider.
    const result = advance(flow, frame(), GAME_CONTENT);
    expect(result.flow.pathId).toBe('paperboy');
    expect(result.flow.levelId).toBe('stage-08-paper-race');
    expect(result.flow.characterId).toBe('gwen');
    expect(result.start).toEqual({
      characterId: 'gwen',
      levelId: 'stage-08-paper-race',
      pathId: 'paperboy',
    });
  });

  it('keeps Gwen selected when advancing along the Paperboy path', () => {
    let flow = enterStageWon(
      {
        ...createMenuFlow(GAME_CONTENT, 'default'),
        screen: 'heroSelect',
        levelId: 'stage-06-paper-route',
        characterId: 'gwen',
        pathId: 'paperboy',
      },
      { kind: 'completed', playerDeliveries: 6 },
    );
    for (let tick = 0; tick < STAGE_WON_TICKS - 1; tick += 1) {
      flow = advance(flow, frame(), GAME_CONTENT).flow;
    }
    const result = advance(flow, frame(), GAME_CONTENT);
    expect(result.start).toEqual({
      characterId: 'gwen',
      levelId: 'stage-07-paper-traffic',
      pathId: 'paperboy',
    });
  });

  it('completing Paper Race (the last paperboy stage) returns to the title screen', () => {
    let flow = enterStageWon(
      {
        ...createMenuFlow(GAME_CONTENT, 'default'),
        screen: 'heroSelect',
        levelId: 'stage-08-paper-race',
        characterId: 'street-hero',
        pathId: 'paperboy',
      },
      { kind: 'race', result: 'win', playerDeliveries: 5, rivalDeliveries: 2 },
    );
    for (let tick = 0; tick < STAGE_WON_TICKS; tick += 1) {
      flow = advance(flow, frame(), GAME_CONTENT).flow;
    }
    // Paper Race is the final stage of the paperboy path: any race result
    // (the race is a score, not a softlock) returns to the splash screen
    // reset to the default campaign path.
    expect(flow.screen).toBe('splash');
    expect(flow.pathId).toBe('night-market-campaign');
    expect(flow.levelId).toBe('stage-02-night-market');
    expect(flow.characterId).toBe('lars');
  });

  it('every real level has at least one available hero', () => {
    // Sanity on the shipped roster (also enforced by content tests).
    for (const level of listLevels(GAME_CONTENT)) {
      expect(availableCharactersFor(GAME_CONTENT, level.id).length).toBeGreaterThan(0);
    }
  });
});

describe('defensive edges', () => {
  it('never emits a start request for a locked character', () => {
    const flow = toHeroSelect('night-market-campaign', 'stage-b', PUBLIC_CONTENT, 'default'); // alpha + charlie, bravo locked
    // Force an invalid selection (bravo is locked on stage-b).
    const corrupted: MenuFlow = { ...flow, characterId: 'bravo' };
    const result = advance(corrupted, frame({ attackPressed: true, attack: true }), PUBLIC_CONTENT);
    expect(result.start).toBeUndefined();
    expect(result.flow.screen).toBe('heroSelect');
  });

  it('does not move selection when the roster is empty (invalid content guard)', () => {
    // A level whose whitelist references no known character -> zero available heroes.
    const guarded: GameContent = {
      ...CONTENT,
      paths: { 'night-market-campaign': makePath('night-market-campaign', ['stage-a']) },
      defaultPathId: 'night-market-campaign',
      levels: { 'stage-a': makeLevel('stage-a', ['ghost']) },
    };
    let flow = createMenuFlow(guarded, 'default');
    // No available hero: initial selection falls back to the global default.
    expect(flow.characterId).toBe(CONTENT.defaultCharacterId);

    flow = advance(flow, frame({ attackPressed: true, attack: true }), guarded).flow; // -> pathSelect
    flow = advance(flow, frame({ attackPressed: true, attack: true }), guarded).flow; // -> levelSelect
    flow = advance(flow, frame({ attackPressed: true, attack: true }), guarded).flow; // -> heroSelect
    expect(flow.screen).toBe('heroSelect');
    expect(flow.characterId).toBe(CONTENT.defaultCharacterId);

    const held = advance(flow, frame({ moveY: 1 }), guarded).flow; // no roster -> no movement
    const released = advance(held, frame(), guarded).flow;
    expect(released.characterId).toBe(CONTENT.defaultCharacterId);
  });
});

describe('bookkeeping', () => {
  it('increments tick and records prevMoveY every step', () => {
    const flow = createMenuFlow(CONTENT, 'dev');
    const first = advance(flow, frame({ moveY: 1 })).flow;
    expect(first.tick).toBe(1);
    expect(first.prevMoveY).toBe(1);
    const second = advance(first, frame({ moveY: 0 })).flow;
    expect(second.tick).toBe(2);
    expect(second.prevMoveY).toBe(0);
  });
});

describe('registry availability helpers', () => {
  it('isCharacterAvailableForLevel honors the whitelist and the all-characters default', () => {
    expect(isCharacterAvailableForLevel(CONTENT, 'stage-a', 'alpha')).toBe(true);
    expect(isCharacterAvailableForLevel(CONTENT, 'stage-b', 'alpha')).toBe(true);
    expect(isCharacterAvailableForLevel(CONTENT, 'stage-b', 'bravo')).toBe(false);
    expect(isCharacterAvailableForLevel(CONTENT, 'stage-c', 'bravo')).toBe(true);
    expect(isCharacterAvailableForLevel(CONTENT, 'stage-c', 'alpha')).toBe(false);
  });

  it('isCharacterAvailableForLevel returns false for unknown level or character', () => {
    expect(isCharacterAvailableForLevel(CONTENT, 'nope', 'alpha')).toBe(false);
    expect(isCharacterAvailableForLevel(CONTENT, 'stage-a', 'ghost')).toBe(false);
  });

  it('availableCharactersFor preserves roster order and filters by level', () => {
    expect(availableCharactersFor(CONTENT, 'stage-a').map((c) => c.id)).toEqual([
      'alpha',
      'bravo',
      'charlie',
    ]);
    expect(availableCharactersFor(CONTENT, 'stage-b').map((c) => c.id)).toEqual([
      'alpha',
      'charlie',
    ]);
    expect(availableCharactersFor(CONTENT, 'stage-c').map((c) => c.id)).toEqual(['bravo']);
  });
});

describe('access profiles', () => {
  it('default and unlock hide the demo path from path select navigation', () => {
    for (const profile of ['default', 'unlock'] as const) {
      let flow = toPathSelect(createMenuFlow(GAME_CONTENT, profile), GAME_CONTENT);
      const seen: string[] = [flow.pathId];
      for (let i = 0; i < 4; i += 1) {
        flow = tapDown(flow, GAME_CONTENT);
        seen.push(flow.pathId);
      }
      expect(seen).not.toContain('demo');
      expect(new Set(seen).size).toBe(2); // only the two public paths
    }
  });

  it('dev exposes the demo path in path select navigation', () => {
    const order = listPaths(GAME_CONTENT).map((path) => path.id);
    let flow = toPathSelect(createMenuFlow(GAME_CONTENT, 'dev'), GAME_CONTENT);
    expect(flow.pathId).toBe('night-market-campaign'); // default opens the campaign
    const seen: string[] = [flow.pathId];
    for (let i = 0; i < order.length; i += 1) {
      flow = tapDown(flow, GAME_CONTENT);
      seen.push(flow.pathId);
    }
    // Every registered path is visited, in registry order rotated to start
    // from the default (campaign) path.
    const start = order.indexOf('night-market-campaign');
    const expected = [
      order[start]!,
      ...Array.from({ length: order.length }, (_, i) => order[(start + 1 + i) % order.length]!),
    ];
    expect(seen).toEqual(expected);
  });

  it('unlock: a roster-restricted stage offers exactly the four unlock heroes', () => {
    // stage-03's authored roster is commando only; unlock ignores rosters.
    const flow = toLevelSelectAt(
      'night-market-campaign',
      'stage-03-maduro-compound',
      GAME_CONTENT,
      'unlock',
    );
    const hero = tapConfirm(flow, GAME_CONTENT);
    expect(hero.screen).toBe('heroSelect');
    expect(hero.characterId).toBe('lars'); // global default is part of the unlock set
    const seen: string[] = [hero.characterId];
    let cursor = hero;
    for (let i = 0; i < 3; i += 1) {
      cursor = tapDown(cursor, GAME_CONTENT);
      seen.push(cursor.characterId);
    }
    expect(seen).toEqual(['lars', 'gwen', 'gabe', 'commando']);
    expect(tapDown(cursor, GAME_CONTENT).characterId).toBe('lars'); // wraps
  });

  it('default: a one-hero stage skips hero select and starts directly', () => {
    const flow = toLevelSelectAt(
      'night-market-campaign',
      'stage-03-maduro-compound',
      GAME_CONTENT,
      'default',
    );
    const result = advance(flow, frame({ attackPressed: true, attack: true }), GAME_CONTENT);
    expect(result.flow.screen).toBe('levelSelect');
    expect(result.start).toEqual({
      characterId: 'commando',
      levelId: 'stage-03-maduro-compound',
      pathId: 'night-market-campaign',
    });
  });

  it('dev: the same stage opens hero select with every registered hero', () => {
    const flow = toLevelSelectAt(
      'night-market-campaign',
      'stage-03-maduro-compound',
      GAME_CONTENT,
      'dev',
    );
    const result = advance(flow, frame({ attackPressed: true, attack: true }), GAME_CONTENT);
    expect(result.flow.screen).toBe('heroSelect');
    expect(result.flow.characterId).toBe(GAME_CONTENT.defaultCharacterId);
    expect(result.start).toBeUndefined();
  });

  it('default: a stale hidden character never produces a start request', () => {
    const flow = toHeroSelect(
      'night-market-campaign',
      'stage-02-night-market',
      GAME_CONTENT,
      'default',
    );
    expect(flow.characterId).toBe('lars');
    // Force an invalid selection (gabe is not on this stage's roster).
    const corrupted: MenuFlow = { ...flow, characterId: 'gabe' };
    const result = advance(corrupted, frame({ attackPressed: true, attack: true }), GAME_CONTENT);
    expect(result.start).toBeUndefined();
    expect(result.flow.screen).toBe('heroSelect');
  });

  it('default: a corrupted flow on the hidden demo path cannot emit a start request', () => {
    const demoStages = GAME_CONTENT.paths['demo']!.levelIds;
    const flow: MenuFlow = {
      ...createMenuFlow(GAME_CONTENT, 'default'),
      screen: 'levelSelect',
      pathId: 'demo',
      levelId: demoStages[0]!,
    };
    // The demo path is hidden under the default profile: navigation is inert...
    const inert = tapDown(flow, GAME_CONTENT);
    expect(inert.levelId).toBe(demoStages[0]!);
    // ...and confirming a stage on a hidden path is a no-op.
    const result = advance(inert, frame({ attackPressed: true, attack: true }), GAME_CONTENT);
    expect(result.start).toBeUndefined();
    expect(result.flow.screen).toBe('levelSelect');
  });

  it('unlock: a stale street-hero selection never produces a start request', () => {
    const flow = toLevelSelectAt(
      'night-market-campaign',
      'stage-02-night-market',
      GAME_CONTENT,
      'unlock',
    );
    const hero = tapConfirm(flow, GAME_CONTENT);
    expect(hero.screen).toBe('heroSelect');
    expect(hero.characterId).toBe('lars');
    // street-hero is not part of the unlock roster, even where authored.
    const corrupted: MenuFlow = { ...hero, characterId: 'street-hero' };
    const result = advance(corrupted, frame({ attackPressed: true, attack: true }), GAME_CONTENT);
    expect(result.start).toBeUndefined();
    expect(result.flow.screen).toBe('heroSelect');
  });

  it('unlock: completing the final campaign stage resets to a visible path', () => {
    let flow = enterStageWon(
      {
        ...createMenuFlow(GAME_CONTENT, 'unlock'),
        screen: 'heroSelect',
        levelId: 'stage-05-maduro-bathroom',
        characterId: 'lars',
        pathId: 'night-market-campaign',
      },
      { kind: 'completed' },
    );
    for (let tick = 0; tick < STAGE_WON_TICKS; tick += 1) {
      flow = advance(flow, frame(), GAME_CONTENT).flow;
    }
    expect(flow.screen).toBe('splash');
    expect(flow.pathId).toBe('night-market-campaign');
    expect(flow.levelId).toBe('stage-02-night-market');
    expect(flow.characterId).toBe('lars');
  });

  it('unlock: keeps the chosen (non-roster) rider across the delivery route', () => {
    let flow = enterStageWon(
      {
        ...createMenuFlow(GAME_CONTENT, 'unlock'),
        screen: 'heroSelect',
        levelId: 'stage-06-paper-route',
        characterId: 'lars', // roster is gwen/gabe; lars is only selectable via unlock
        pathId: 'paperboy',
      },
      { kind: 'completed', playerDeliveries: 6 },
    );
    for (let tick = 0; tick < STAGE_WON_TICKS - 1; tick += 1) {
      flow = advance(flow, frame(), GAME_CONTENT).flow;
    }
    // The closing tick starts the next delivery stage with the chosen rider.
    const result = advance(flow, frame(), GAME_CONTENT);
    expect(result.start).toEqual({
      characterId: 'lars',
      levelId: 'stage-07-paper-traffic',
      pathId: 'paperboy',
    });
  });
});

describe('challenge stage menu flow (GAME_CONTENT, dev profile)', () => {
  function devFlowAt(levelId: string, characterId: string): MenuFlow {
    return {
      ...createMenuFlow(GAME_CONTENT, 'dev'),
      screen: 'heroSelect',
      levelId,
      characterId,
      pathId: 'demo',
    };
  }

  it('clearing Downtown (stage-01) advances to the claw machine (stage-09)', () => {
    let flow = enterStageWon(devFlowAt('stage-01-downtown', 'lars'), { kind: 'completed' });

    for (let tick = 0; tick < STAGE_WON_TICKS; tick += 1) {
      flow = advance(flow, frame(), GAME_CONTENT).flow;
    }

    expect(flow.screen).toBe('heroSelect');
    expect(flow.levelId).toBe('stage-09-claw-machine');
    expect(flow.pathId).toBe('demo');
    expect(flow.characterId).toBe('lars'); // hero carries across the mode change
  });

  it('clearing the claw machine advances to Donut King (stage-10)', () => {
    let flow = enterStageWon(devFlowAt('stage-09-claw-machine', 'lars'), { kind: 'completed' });

    for (let tick = 0; tick < STAGE_WON_TICKS - 1; tick += 1) {
      flow = advance(flow, frame(), GAME_CONTENT).flow;
    }
    const result = advance(flow, frame(), GAME_CONTENT);
    // The dev roster keeps the chosen rider across the rideable (challenge)
    // route, so the stage auto-starts on the won-tick.
    expect(result.start).toEqual({
      characterId: 'lars',
      levelId: 'stage-10-donut-king',
      pathId: 'demo',
    });
  });

  it('clearing Donut King advances to Key Chain (stage-11)', () => {
    let flow = enterStageWon(devFlowAt('stage-10-donut-king', 'lars'), {
      kind: 'donut-king',
      result: 'win',
      playerHoldSeconds: 8,
      rivalHoldSeconds: 4,
    });

    for (let tick = 0; tick < STAGE_WON_TICKS - 1; tick += 1) {
      flow = advance(flow, frame(), GAME_CONTENT).flow;
    }
    const result = advance(flow, frame(), GAME_CONTENT);
    // The dev roster keeps the chosen rider across the rideable (challenge)
    // route, so the stage auto-starts on the won-tick.
    expect(result.start).toEqual({
      characterId: 'lars',
      levelId: 'stage-11-key-chain',
      pathId: 'demo',
    });
    expect(result.flow.screen).toBe('heroSelect');
    expect(result.flow.levelId).toBe('stage-11-key-chain');
    expect(result.flow.characterId).toBe('lars');
  });

  it('clearing Key Chain completes the demo path back to the title', () => {
    let flow = enterStageWon(devFlowAt('stage-11-key-chain', 'lars'), {
      kind: 'completed',
    });

    for (let tick = 0; tick < STAGE_WON_TICKS; tick += 1) {
      flow = advance(flow, frame(), GAME_CONTENT).flow;
    }

    expect(flow.screen).toBe('splash');
    expect(flow.pathId).toBe('night-market-campaign'); // reset to the default path
    expect(flow.levelId).toBe('stage-02-night-market');
    expect(flow.characterId).toBe('lars');
  });

  it('keeps the chosen rider from the claw machine to Donut King', () => {
    let flow = enterStageWon(devFlowAt('stage-09-claw-machine', 'gwen'), { kind: 'completed' });

    for (let tick = 0; tick < STAGE_WON_TICKS - 1; tick += 1) {
      flow = advance(flow, frame(), GAME_CONTENT).flow;
    }
    const result = advance(flow, frame(), GAME_CONTENT);
    expect(result.start).toEqual({
      characterId: 'gwen',
      levelId: 'stage-10-donut-king',
      pathId: 'demo',
    });
  });

  it('a donut rival-wins outcome opens the failure screen with retry preselected', () => {
    const flow = enterStageFailed(devFlowAt('stage-10-donut-king', 'gwen'), {
      kind: 'donut-king',
      result: 'rival-wins',
      playerHoldSeconds: 4,
      rivalHoldSeconds: 8,
    });

    expect(flow.screen).toBe('stageFailed');
    expect(flow.outcome).toEqual({
      kind: 'donut-king',
      result: 'rival-wins',
      playerHoldSeconds: 4,
      rivalHoldSeconds: 8,
    });
    expect(flow.failedSelection).toBe('retry');
    expect(flow.tick).toBe(0);
  });

  it('confirming retry re-enters Donut King with the same hero and path', () => {
    const flow = enterStageFailed(devFlowAt('stage-10-donut-king', 'gwen'), {
      kind: 'donut-king',
      result: 'rival-wins',
      playerHoldSeconds: 4,
      rivalHoldSeconds: 8,
    });

    const result = advance(flow, frame({ attackPressed: true, attack: true }), GAME_CONTENT);
    expect(result.start).toEqual({
      characterId: 'gwen',
      levelId: 'stage-10-donut-king',
      pathId: 'demo',
    });
    expect(result.flow.screen).toBe('stageFailed');
  });

  it('confirming back returns to level select with Donut King still selected', () => {
    const flow = enterStageFailed(devFlowAt('stage-10-donut-king', 'gwen'), {
      kind: 'donut-king',
      result: 'rival-wins',
      playerHoldSeconds: 4,
      rivalHoldSeconds: 8,
    });

    const down = tapDown(flow, GAME_CONTENT);
    expect(down.failedSelection).toBe('back');
    const result = advance(down, frame({ attackPressed: true, attack: true }), GAME_CONTENT);
    expect(result.flow.screen).toBe('levelSelect');
    expect(result.flow.levelId).toBe('stage-10-donut-king');
    expect(result.start).toBeUndefined();
  });

  it('a challenge-failed outcome opens the failure screen with retry preselected', () => {
    const flow = enterStageFailed(devFlowAt('stage-09-claw-machine', 'lars'), {
      kind: 'challenge-failed',
      attemptsUsed: 3,
    });

    expect(flow.screen).toBe('stageFailed');
    expect(flow.outcome).toEqual({ kind: 'challenge-failed', attemptsUsed: 3 });
    expect(flow.failedSelection).toBe('retry');
    expect(flow.tick).toBe(0);
  });

  it('confirming retry re-enters the claw machine with the same hero and path', () => {
    const flow = enterStageFailed(devFlowAt('stage-09-claw-machine', 'gabe'), {
      kind: 'challenge-failed',
      attemptsUsed: 3,
    });

    const result = advance(flow, frame({ attackPressed: true, attack: true }), GAME_CONTENT);
    expect(result.start).toEqual({
      characterId: 'gabe',
      levelId: 'stage-09-claw-machine',
      pathId: 'demo',
    });
    expect(result.flow.screen).toBe('stageFailed');
  });

  it('confirming back returns to level select with the claw machine still selected', () => {
    const flow = enterStageFailed(devFlowAt('stage-09-claw-machine', 'lars'), {
      kind: 'challenge-failed',
      attemptsUsed: 2,
    });

    const down = tapDown(flow, GAME_CONTENT);
    expect(down.failedSelection).toBe('back');
    const result = advance(down, frame({ attackPressed: true, attack: true }), GAME_CONTENT);
    expect(result.flow.screen).toBe('levelSelect');
    expect(result.flow.levelId).toBe('stage-09-claw-machine');
    expect(result.start).toBeUndefined();
  });
});

describe('invariants', () => {
  it('keeps characterId available for levelId across a scripted run', () => {
    const script: Partial<InputFrame>[] = [
      { attackPressed: true, attack: true }, // splash -> pathSelect
      { attackPressed: true, attack: true }, // pathSelect -> levelSelect (campaign, stage-a)
      { moveY: 1 }, // stage-a -> stage-c (path order)
      { moveY: 0 }, // release
      { moveY: 1 }, // stage-c -> stage-b
      { moveY: 0 }, // release
      { attackPressed: true, attack: true }, // levelSelect -> heroSelect
      { moveY: -1 }, // up within the dev roster (wraps)
      { moveY: 0 }, // release
      { moveY: -1 }, // up within the dev roster (wraps)
      { moveY: 0 }, // release
      { specialPressed: true, special: true }, // back to levelSelect
      { moveY: 1 }, // stage-b -> stage-a (wrap within path)
      { moveY: 0 }, // release
      { specialPressed: true, special: true }, // levelSelect -> pathSelect
      { moveY: 1 }, // campaign -> demo
      { moveY: 0 }, // release
      { specialPressed: true, special: true }, // pathSelect -> splash
    ];

    let flow = createMenuFlow(CONTENT, 'dev');
    for (const partial of script) {
      const result = advance(flow, frame(partial));
      flow = result.flow;

      expect(listPaths(CONTENT).some((path) => path.id === flow.pathId)).toBe(true);
      expect(CONTENT.levels[flow.levelId]).toBeDefined();
      if (flow.screen === 'heroSelect') {
        // Profile-aware availability (dev sees the full roster on every stage).
        expect(
          charactersAvailableForProfile(CONTENT, flow.profile, flow.levelId).some(
            (character) => character.id === flow.characterId,
          ),
        ).toBe(true);
      }
      if (result.start) {
        const start = result.start;
        expect(CONTENT.paths[start.pathId]).toBeDefined();
        expect(
          charactersAvailableForProfile(CONTENT, flow.profile, start.levelId).some(
            (character) => character.id === start.characterId,
          ),
        ).toBe(true);
      }
    }

    expect(flow.tick).toBe(script.length);
    expect(flow.screen).toBe('splash');
    expect(flow.pathId).toBe('path-demo');
    expect(flow.levelId).toBe('stage-a'); // stage selection survived the trip
  });
});
