import { describe, expect, it } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import type { CharacterDef, EnemyDef, GameContent, LevelDef } from '../../src/engine/schemas';
import type { InputFrame } from '../../src/engine/types';
import {
  advanceMenuFlow,
  createMenuFlow,
  defaultHeroForLevel,
  enterStageWon,
  STAGE_WON_TICKS,
  type MenuFlow,
} from '../../src/engine/menu';
import { availableCharactersFor, isCharacterAvailableForLevel } from '../../src/engine/registry';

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

/**
 * Roster used by the menu tests:
 * - stage-a: all three heroes (no whitelist)
 * - stage-b: alpha + charlie only (default bravo is LOCKED here)
 * - stage-c: bravo only
 */
const CONTENT: GameContent = {
  defaultCharacterId: 'bravo',
  defaultLevelId: 'stage-a',
  stageOrder: ['stage-a', 'stage-b', 'stage-c'],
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
function tap(flow: MenuFlow, partial: Partial<InputFrame>): MenuFlow {
  return advance(advance(flow, frame(partial)).flow, frame()).flow;
}

function tapDown(flow: MenuFlow): MenuFlow {
  return tap(flow, { moveY: 1 });
}

function tapUp(flow: MenuFlow): MenuFlow {
  return tap(flow, { moveY: -1 });
}

function tapConfirm(flow: MenuFlow): MenuFlow {
  return tap(flow, { attackPressed: true, attack: true });
}

function toLevelSelect(flow: MenuFlow): MenuFlow {
  return tapConfirm(flow);
}

function toHeroSelect(levelId: string): MenuFlow {
  let flow = toLevelSelect(createMenuFlow(CONTENT));
  let guard = 0;
  while (flow.levelId !== levelId) {
    flow = tapDown(flow);
    // guard: navigation must wrap around and reach the target level
    expect(guard++).toBeLessThan(CONTENT.stageOrder.length);
  }
  return tapConfirm(flow);
}

describe('createMenuFlow', () => {
  it('starts on splash with the first stage and the default hero', () => {
    const flow = createMenuFlow(CONTENT);
    expect(flow.screen).toBe('splash');
    expect(flow.tick).toBe(0);
    expect(flow.levelId).toBe('stage-a');
    expect(flow.characterId).toBe('bravo');
    expect(flow.prevMoveY).toBe(0);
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
});

describe('splash', () => {
  it('confirms into level select with attack or jump', () => {
    const byAttack = advance(createMenuFlow(CONTENT), frame({ attackPressed: true, attack: true }));
    const byJump = advance(createMenuFlow(CONTENT), frame({ jumpPressed: true, jump: true }));
    expect(byAttack.flow.screen).toBe('levelSelect');
    expect(byJump.flow.screen).toBe('levelSelect');
  });

  it('ignores back and navigation on the splash screen', () => {
    const result = advance(createMenuFlow(CONTENT), frame({ specialPressed: true, special: true }));
    expect(result.flow.screen).toBe('splash');
    expect(result.flow.levelId).toBe('stage-a');
    expect(result.start).toBeUndefined();
  });
});

describe('levelSelect navigation', () => {
  it('moves down and up, wrapping around the stage order', () => {
    let flow = toLevelSelect(createMenuFlow(CONTENT));
    expect(flow.levelId).toBe('stage-a');

    flow = tapDown(flow);
    expect(flow.levelId).toBe('stage-b');

    flow = tapDown(flow);
    expect(flow.levelId).toBe('stage-c');

    flow = tapDown(flow);
    expect(flow.levelId).toBe('stage-a');

    flow = tapUp(flow);
    expect(flow.levelId).toBe('stage-c');
  });

  it('does not advance while the key is held (rising-edge only)', () => {
    const flow = toLevelSelect(createMenuFlow(CONTENT));
    const held = advance(flow, frame({ moveY: 1 })).flow;
    expect(held.levelId).toBe('stage-b');
    const stillHeld = advance(held, frame({ moveY: 1 })).flow;
    expect(stillHeld.levelId).toBe('stage-b');
  });

  it('returns to splash on back', () => {
    const flow = toLevelSelect(createMenuFlow(CONTENT));
    const result = advance(flow, frame({ specialPressed: true, special: true }));
    expect(result.flow.screen).toBe('splash');
    expect(result.start).toBeUndefined();
  });

  it('keeps the highlighted level after returning from splash', () => {
    let flow = toLevelSelect(createMenuFlow(CONTENT));
    flow = tapDown(flow); // stage-a -> stage-b
    expect(flow.levelId).toBe('stage-b');

    flow = advance(flow, frame({ specialPressed: true, special: true })).flow; // -> splash
    expect(flow.screen).toBe('splash');

    const resumed = advance(flow, frame({ attackPressed: true, attack: true })).flow;
    expect(resumed.screen).toBe('levelSelect');
    expect(resumed.levelId).toBe('stage-b');
  });

  it('confirms into hero select with the default hero for that level', () => {
    const flow = toLevelSelect(createMenuFlow(CONTENT));
    const inStageB = tapDown(flow);
    expect(inStageB.levelId).toBe('stage-b');
    const result = advance(inStageB, frame({ attackPressed: true, attack: true }));
    expect(result.flow.screen).toBe('heroSelect');
    expect(result.flow.levelId).toBe('stage-b');
    // bravo (global default) is locked on stage-b, so fall back to first available.
    expect(result.flow.characterId).toBe('alpha');
    expect(result.start).toBeUndefined();
  });

  it('prefers the global default hero when it is available for the level', () => {
    const flow = toLevelSelect(createMenuFlow(CONTENT));
    const result = advance(flow, frame({ attackPressed: true, attack: true }));
    expect(result.flow.characterId).toBe('bravo');
  });

  it('starts a one-hero level directly without opening hero select', () => {
    const flow = tapDown(tapDown(toLevelSelect(createMenuFlow(CONTENT))));
    expect(flow.levelId).toBe('stage-c');

    const result = advance(flow, frame({ attackPressed: true, attack: true }));
    expect(result.flow.screen).toBe('levelSelect');
    expect(result.start).toEqual({ characterId: 'bravo', levelId: 'stage-c' });
  });

  it('starts a one-hero next level directly after the stage-win pause', () => {
    let flow = enterStageWon({
      ...createMenuFlow(CONTENT),
      screen: 'heroSelect',
      levelId: 'stage-b',
    });

    for (let tick = 0; tick < STAGE_WON_TICKS - 1; tick += 1) {
      flow = advance(flow, frame()).flow;
    }

    const result = advance(flow, frame(), CONTENT);
    expect(result.flow.screen).toBe('heroSelect');
    expect(result.flow.levelId).toBe('stage-c');
    expect(result.start).toEqual({ characterId: 'bravo', levelId: 'stage-c' });
  });

  it('starts the real Night Market directly with Lars', () => {
    let flow = advance(
      createMenuFlow(GAME_CONTENT),
      frame({ attackPressed: true, attack: true }),
      GAME_CONTENT,
    ).flow;
    flow = advance(flow, frame({ moveY: 1 }), GAME_CONTENT).flow;
    flow = advance(flow, frame(), GAME_CONTENT).flow;
    expect(flow.levelId).toBe('stage-02-night-market');

    const result = advance(flow, frame({ attackPressed: true, attack: true }), GAME_CONTENT);
    expect(result.start).toEqual({ characterId: 'lars', levelId: 'stage-02-night-market' });
  });
});

describe('heroSelect navigation', () => {
  it('wraps within the available roster and never selects a locked hero', () => {
    const flow = toHeroSelect('stage-b'); // alpha, charlie
    expect(flow.characterId).toBe('alpha');

    expect(tapDown(flow).characterId).toBe('charlie');
    expect(tapDown(tapDown(flow)).characterId).toBe('alpha');
    expect(tapUp(flow).characterId).toBe('charlie');
  });

  it('handles single-hero levels without moving', () => {
    const flow = toHeroSelect('stage-c'); // bravo only
    expect(flow.characterId).toBe('bravo');
    expect(tapDown(flow).characterId).toBe('bravo');
    expect(tapUp(flow).characterId).toBe('bravo');
  });

  it('returns to level select on back, preserving the selected level', () => {
    const flow = toHeroSelect('stage-b');
    const result = advance(flow, frame({ specialPressed: true, special: true }));
    expect(result.flow.screen).toBe('levelSelect');
    expect(result.flow.levelId).toBe('stage-b');
  });

  it('emits a start request with the selected character and level on confirm', () => {
    let flow = toHeroSelect('stage-a'); // defaults to bravo
    expect(flow.characterId).toBe('bravo');

    flow = tapUp(flow); // bravo -> alpha
    expect(flow.characterId).toBe('alpha');

    const result = advance(flow, frame({ jumpPressed: true, jump: true }));
    expect(result.start).toEqual({ characterId: 'alpha', levelId: 'stage-a' });
    expect(result.flow.characterId).toBe('alpha');
    expect(result.flow.levelId).toBe('stage-a');
  });
});

describe('stageWon progression', () => {
  it('waits on the victory screen before opening hero select for the next stage', () => {
    let flow = enterStageWon({
      ...createMenuFlow(CONTENT),
      screen: 'heroSelect',
      levelId: 'stage-a',
      characterId: 'bravo',
    });

    for (let tick = 0; tick < STAGE_WON_TICKS - 1; tick += 1) {
      flow = advance(flow, frame()).flow;
    }
    expect(flow.screen).toBe('stageWon');

    flow = advance(flow, frame()).flow;
    expect(flow.screen).toBe('heroSelect');
    expect(flow.levelId).toBe('stage-b');
    expect(flow.characterId).toBe('alpha');
  });

  it('loops to the first stage after the final stage victory screen', () => {
    const contentWithDifferentDefault = { ...CONTENT, defaultLevelId: 'stage-b' };
    let flow = enterStageWon({
      ...createMenuFlow(contentWithDifferentDefault),
      screen: 'heroSelect',
      levelId: 'stage-c',
    });

    for (let tick = 0; tick < STAGE_WON_TICKS; tick += 1) {
      flow = advance(flow, frame(), contentWithDifferentDefault).flow;
    }

    expect(flow.screen).toBe('heroSelect');
    expect(flow.levelId).toBe('stage-a');
    expect(flow.characterId).toBe('bravo');
  });
});

describe('defensive edges', () => {
  it('never emits a start request for a locked character', () => {
    const flow = toHeroSelect('stage-b'); // alpha + charlie, bravo locked
    // Force an invalid selection (bravo is locked on stage-b).
    const corrupted: MenuFlow = { ...flow, characterId: 'bravo' };
    const result = advance(corrupted, frame({ attackPressed: true, attack: true }));
    expect(result.start).toBeUndefined();
    expect(result.flow.screen).toBe('heroSelect');
  });

  it('does not move selection when the roster is empty (invalid content guard)', () => {
    // A level whose whitelist references no known character -> zero available heroes.
    const guarded: GameContent = {
      ...CONTENT,
      stageOrder: ['stage-a'],
      levels: { 'stage-a': makeLevel('stage-a', ['ghost']) },
    };
    let flow = createMenuFlow(guarded);
    // No available hero: initial selection falls back to the global default.
    expect(flow.characterId).toBe(CONTENT.defaultCharacterId);

    flow = advance(flow, frame({ attackPressed: true, attack: true }), guarded).flow; // -> levelSelect
    flow = advance(flow, frame({ attackPressed: true, attack: true }), guarded).flow; // -> heroSelect
    expect(flow.screen).toBe('heroSelect');
    expect(flow.characterId).toBe(CONTENT.defaultCharacterId);

    const held = advance(flow, frame({ moveY: 1 }), guarded).flow; // no roster -> no movement
    const released = advance(held, frame(), guarded).flow;
    expect(released.characterId).toBe(CONTENT.defaultCharacterId);
  });

  it('levelSelect does nothing with a single stage', () => {
    const single: GameContent = {
      ...CONTENT,
      stageOrder: ['stage-a'],
      levels: { 'stage-a': CONTENT.levels['stage-a']! },
    };
    const flow = advance(
      createMenuFlow(single),
      frame({ attackPressed: true, attack: true }),
      single,
    ).flow;
    const held = advance(flow, frame({ moveY: 1 }), single).flow;
    const released = advance(held, frame(), single).flow;
    expect(released.levelId).toBe('stage-a');
  });
});

describe('bookkeeping', () => {
  it('increments tick and records prevMoveY every step', () => {
    const flow = createMenuFlow(CONTENT);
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

describe('invariants', () => {
  it('keeps characterId available for levelId across a scripted run', () => {
    const script: Partial<InputFrame>[] = [
      { attackPressed: true, attack: true }, // splash -> levelSelect
      { moveY: 1 }, // stage-a -> stage-b
      { moveY: 0 }, // release
      { attackPressed: true, attack: true }, // levelSelect -> heroSelect
      { moveY: 1 }, // alpha -> charlie
      { moveY: 0 }, // release
      { moveY: 1 }, // charlie -> alpha (wrap)
      { moveY: 0 }, // release
      { specialPressed: true, special: true }, // back to levelSelect
      { moveY: 1 }, // stage-b -> stage-c
      { moveY: 0 }, // release
      { moveY: 1 }, // stage-c -> stage-a (wrap)
      { moveY: 0 }, // release
      { attackPressed: true, attack: true }, // levelSelect -> heroSelect (defaults to bravo)
      { moveY: -1 }, // bravo -> alpha
      { moveY: 0 }, // release
      { jumpPressed: true, jump: true }, // confirm -> start
    ];

    let flow = createMenuFlow(CONTENT);
    for (const partial of script) {
      const result = advance(flow, frame(partial));
      flow = result.flow;

      if (flow.screen === 'heroSelect') {
        expect(isCharacterAvailableForLevel(CONTENT, flow.levelId, flow.characterId)).toBe(true);
      }
      if (result.start) {
        expect(
          isCharacterAvailableForLevel(CONTENT, result.start.levelId, result.start.characterId),
        ).toBe(true);
      }
    }

    expect(flow.tick).toBe(script.length);
    expect(flow.screen).toBe('heroSelect');
    expect(flow.characterId).toBe('alpha');
    expect(flow.levelId).toBe('stage-a');
  });

  it('every real level in GAME_CONTENT has at least one available hero', () => {
    // Sanity on the shipped roster (also enforced by content tests).
    for (const levelId of GAME_CONTENT.stageOrder) {
      expect(availableCharactersFor(GAME_CONTENT, levelId).length).toBeGreaterThan(0);
    }
  });
});
