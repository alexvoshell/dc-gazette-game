import { describe, expect, it } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import {
  UNLOCK_CHARACTER_IDS,
  charactersAvailableForProfile,
  charactersForSelectionForProfile,
  defaultHeroForProfileLevel,
  parseProfileFromSearch,
  visiblePathsForProfile,
  visibleStagesForPath,
  type AccessProfile,
} from '../../src/engine/access';
import {
  availableCharactersFor,
  listCharacters,
  listLevels,
  listPaths,
} from '../../src/engine/registry';
import type {
  CharacterDef,
  EnemyDef,
  GameContent,
  LevelDef,
  PathDef,
} from '../../src/engine/schemas';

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
 * Fixture content whose path/character IDs match none of the stable policy
 * IDs, so the public-path filter and the unlock roster have nothing to act
 * on here.
 */
const FIXTURE: GameContent = {
  defaultCharacterId: 'hero-a',
  defaultLevelId: 'alpha-stage',
  defaultPathId: 'alpha-route',
  paths: {
    'alpha-route': makePath('alpha-route', ['alpha-stage', 'beta-stage']),
    'beta-route': makePath('beta-route', ['beta-stage']),
  },
  characters: {
    'hero-a': makeCharacter('hero-a'),
    'hero-b': makeCharacter('hero-b'),
    'hero-c': makeCharacter('hero-c'),
  },
  enemies: { grunt: makeEnemy('grunt') },
  levels: {
    'alpha-stage': makeLevel('alpha-stage'),
    'beta-stage': makeLevel('beta-stage', ['hero-b']),
  },
};

describe('parseProfileFromSearch', () => {
  it('resolves the exact profile values', () => {
    expect(parseProfileFromSearch('?profile=default')).toBe('default');
    expect(parseProfileFromSearch('?profile=unlock')).toBe('unlock');
    expect(parseProfileFromSearch('?profile=dev')).toBe('dev');
  });

  it('falls back to default for missing, empty, or unknown values', () => {
    expect(parseProfileFromSearch('')).toBe('default');
    expect(parseProfileFromSearch('?other=1')).toBe('default');
    expect(parseProfileFromSearch('?profile=')).toBe('default');
    expect(parseProfileFromSearch('?profile=admin')).toBe('default');
    expect(parseProfileFromSearch('?profile=Dev')).toBe('default'); // case-sensitive
    expect(parseProfileFromSearch('?profile=DEFAULT')).toBe('default');
  });

  it('reads the profile among other parameters', () => {
    expect(parseProfileFromSearch('profile=dev')).toBe('dev');
    expect(parseProfileFromSearch('?x=1&profile=dev')).toBe('dev');
    expect(parseProfileFromSearch('?profile=dev&other=1')).toBe('dev');
    // The first value wins when the parameter is repeated.
    expect(parseProfileFromSearch('?profile=dev&profile=unlock')).toBe('dev');
  });
});

describe('visiblePathsForProfile', () => {
  it('default and unlock show exactly the public paths in registry order', () => {
    for (const profile of ['default', 'unlock'] as const) {
      expect(visiblePathsForProfile(GAME_CONTENT, profile).map((path) => path.id)).toEqual([
        'night-market-campaign',
        'paperboy',
      ]);
    }
  });

  it('dev shows every registered path in registry order', () => {
    expect(visiblePathsForProfile(GAME_CONTENT, 'dev').map((path) => path.id)).toEqual(
      listPaths(GAME_CONTENT).map((path) => path.id),
    );
  });

  it('yields no public paths when the content lacks them, while dev still lists everything', () => {
    expect(visiblePathsForProfile(FIXTURE, 'default')).toEqual([]);
    expect(visiblePathsForProfile(FIXTURE, 'unlock')).toEqual([]);
    expect(visiblePathsForProfile(FIXTURE, 'dev').map((path) => path.id)).toEqual([
      'alpha-route',
      'beta-route',
    ]);
  });
});

describe('visibleStagesForPath', () => {
  it('dev lists the demo path stages in path order; default and unlock hide them', () => {
    const demoStageIds = GAME_CONTENT.paths['demo']!.levelIds;
    expect(visibleStagesForPath(GAME_CONTENT, 'dev', 'demo').map((stage) => stage.id)).toEqual(
      demoStageIds,
    );
    expect(visibleStagesForPath(GAME_CONTENT, 'default', 'demo')).toEqual([]);
    expect(visibleStagesForPath(GAME_CONTENT, 'unlock', 'demo')).toEqual([]);
  });

  it('a visible path lists its stages in path order for every profile', () => {
    const campaignIds = GAME_CONTENT.paths['night-market-campaign']!.levelIds;
    expect(
      visibleStagesForPath(GAME_CONTENT, 'default', 'night-market-campaign').map(
        (stage) => stage.id,
      ),
    ).toEqual(campaignIds);
    expect(visibleStagesForPath(GAME_CONTENT, 'dev', 'paperboy').map((stage) => stage.id)).toEqual(
      GAME_CONTENT.paths['paperboy']!.levelIds,
    );
  });

  it('an unknown path yields no stages for any profile', () => {
    for (const profile of ['default', 'unlock', 'dev'] as const) {
      expect(visibleStagesForPath(GAME_CONTENT, profile, 'nope')).toEqual([]);
    }
  });

  it('skips unknown stage references instead of throwing', () => {
    const broken: GameContent = {
      ...FIXTURE,
      paths: {
        'alpha-route': { ...FIXTURE.paths['alpha-route']!, levelIds: ['alpha-stage', 'ghost'] },
      },
    };
    expect(visibleStagesForPath(broken, 'dev', 'alpha-route').map((stage) => stage.id)).toEqual([
      'alpha-stage',
    ]);
  });
});

describe('charactersAvailableForProfile', () => {
  it('default honors each stage authored roster, matching the raw registry', () => {
    expect(
      charactersAvailableForProfile(GAME_CONTENT, 'default', 'stage-02-night-market').map(
        (character) => character.id,
      ),
    ).toEqual(['lars', 'commando']);
    expect(
      charactersAvailableForProfile(GAME_CONTENT, 'default', 'stage-06-paper-route').map(
        (character) => character.id,
      ),
    ).toEqual(['gwen', 'gabe']);
    for (const level of listLevels(GAME_CONTENT)) {
      expect(charactersAvailableForProfile(GAME_CONTENT, 'default', level.id)).toEqual(
        availableCharactersFor(GAME_CONTENT, level.id),
      );
    }
  });

  it('unlock offers exactly the four unlock heroes on every public-path stage, in registry order', () => {
    const expected = listCharacters(GAME_CONTENT)
      .filter((character) => UNLOCK_CHARACTER_IDS.includes(character.id))
      .map((character) => character.id);
    expect(expected).toEqual(['lars', 'gwen', 'gabe', 'commando']); // stable IDs, registry order
    for (const path of visiblePathsForProfile(GAME_CONTENT, 'unlock')) {
      for (const level of visibleStagesForPath(GAME_CONTENT, 'unlock', path.id)) {
        expect(
          charactersAvailableForProfile(GAME_CONTENT, 'unlock', level.id).map(
            (character) => character.id,
          ),
        ).toEqual(expected);
      }
    }
  });

  it('unlock offers nothing on hidden stages', () => {
    for (const levelId of GAME_CONTENT.paths['demo']!.levelIds) {
      expect(charactersAvailableForProfile(GAME_CONTENT, 'unlock', levelId)).toEqual([]);
    }
  });

  it('dev offers every registered character on every stage, ignoring rosters', () => {
    const all = listCharacters(GAME_CONTENT).map((character) => character.id);
    for (const level of listLevels(GAME_CONTENT)) {
      expect(
        charactersAvailableForProfile(GAME_CONTENT, 'dev', level.id).map(
          (character) => character.id,
        ),
      ).toEqual(all);
    }
  });

  it('unknown levels yield no characters for any profile', () => {
    for (const profile of ['default', 'unlock', 'dev'] as const) {
      expect(charactersAvailableForProfile(GAME_CONTENT, profile, 'nope')).toEqual([]);
    }
  });
});

describe('defaultHeroForProfileLevel', () => {
  it('unlock picks the global default (which is in the unlock set) on roster-restricted stages', () => {
    // Authored rosters: stage-03..05 are commando-only, stage-06 is gwen/gabe.
    expect(defaultHeroForProfileLevel(GAME_CONTENT, 'unlock', 'stage-03-maduro-compound')).toBe(
      'lars',
    );
    expect(defaultHeroForProfileLevel(GAME_CONTENT, 'unlock', 'stage-06-paper-route')).toBe('lars');
  });

  it('default honors rosters', () => {
    expect(defaultHeroForProfileLevel(GAME_CONTENT, 'default', 'stage-03-maduro-compound')).toBe(
      'commando',
    );
    expect(defaultHeroForProfileLevel(GAME_CONTENT, 'default', 'stage-06-paper-route')).toBe(
      'gwen',
    );
  });

  it('dev picks the global default', () => {
    expect(defaultHeroForProfileLevel(GAME_CONTENT, 'dev', 'stage-06-paper-route')).toBe(
      GAME_CONTENT.defaultCharacterId,
    );
  });

  it('falls back to the global default when the roster is empty', () => {
    const guarded: GameContent = {
      ...FIXTURE,
      levels: { 'alpha-stage': makeLevel('alpha-stage', ['ghost']) },
    };
    expect(charactersAvailableForProfile(guarded, 'default', 'alpha-stage')).toEqual([]);
    expect(defaultHeroForProfileLevel(guarded, 'default', 'alpha-stage')).toBe(
      FIXTURE.defaultCharacterId,
    );
  });
});

describe('charactersForSelectionForProfile', () => {
  it('keeps the playable heroes first, then the locked rest in registry order', () => {
    // default on beta-stage (roster [hero-b]): hero-b playable, the rest locked.
    expect(
      charactersForSelectionForProfile(FIXTURE, 'default', 'beta-stage').map(
        (character) => character.id,
      ),
    ).toEqual(['hero-b', 'hero-a', 'hero-c']);
    // dev on beta-stage: every hero is playable, so pure registry order.
    expect(
      charactersForSelectionForProfile(FIXTURE, 'dev', 'beta-stage').map(
        (character) => character.id,
      ),
    ).toEqual(['hero-a', 'hero-b', 'hero-c']);
  });
});

describe('policy purity', () => {
  it('never mutates the content across the full profile matrix', () => {
    const snapshot = structuredClone(GAME_CONTENT);
    const profiles: AccessProfile[] = ['default', 'unlock', 'dev'];
    for (const profile of profiles) {
      for (const path of visiblePathsForProfile(GAME_CONTENT, profile)) {
        for (const level of visibleStagesForPath(GAME_CONTENT, profile, path.id)) {
          charactersAvailableForProfile(GAME_CONTENT, profile, level.id);
          defaultHeroForProfileLevel(GAME_CONTENT, profile, level.id);
          charactersForSelectionForProfile(GAME_CONTENT, profile, level.id);
        }
      }
      // Probe hidden and unknown entries too.
      for (const level of listLevels(GAME_CONTENT)) {
        charactersAvailableForProfile(GAME_CONTENT, profile, level.id);
      }
      charactersAvailableForProfile(GAME_CONTENT, profile, 'nope');
      visibleStagesForPath(GAME_CONTENT, profile, 'nope');
    }
    expect(GAME_CONTENT).toEqual(snapshot);
  });
});
