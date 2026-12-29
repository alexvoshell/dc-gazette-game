import type { CharacterDef, EnemyDef, GameContent, LevelDef, PathDef } from './schemas';

export function getCharacterDef(content: GameContent, id: string): CharacterDef {
  const def = content.characters[id];
  if (!def) {
    throw new Error(`Unknown character id: "${id}"`);
  }
  return def;
}

export function getEnemyDef(content: GameContent, id: string): EnemyDef {
  const def = content.enemies[id];
  if (!def) {
    throw new Error(`Unknown enemy id: "${id}"`);
  }
  return def;
}

export function getLevelDef(content: GameContent, id: string): LevelDef {
  const def = content.levels[id];
  if (!def) {
    throw new Error(`Unknown level id: "${id}"`);
  }
  return def;
}

export function listCharacters(content: GameContent): CharacterDef[] {
  return Object.values(content.characters);
}

export function listEnemies(content: GameContent): EnemyDef[] {
  return Object.values(content.enemies);
}

export function listPaths(content: GameContent): PathDef[] {
  return Object.values(content.paths);
}

/**
 * Stages of a path in the path's configured order. Throws for an unknown
 * path or an unknown stage reference, like `getLevelDef`.
 */
export function stagesForPath(content: GameContent, pathId: string): LevelDef[] {
  const path = content.paths[pathId];
  if (!path) {
    throw new Error(`Unknown path id: "${pathId}"`);
  }
  return path.levelIds.map((id) => getLevelDef(content, id));
}

export function listLevels(content: GameContent): LevelDef[] {
  return Object.values(content.levels);
}

/**
 * Whether a character can be played in a level. Levels without an
 * `availableCharacterIds` whitelist allow every character in the game.
 */
export function isCharacterAvailableForLevel(
  content: GameContent,
  levelId: string,
  characterId: string,
): boolean {
  // "Every character in the game" means every *known* character.
  if (!content.characters[characterId]) return false;
  const level = content.levels[levelId];
  if (!level) return false;
  if (!level.availableCharacterIds) return true;
  return level.availableCharacterIds.includes(characterId);
}

/**
 * Characters playable in a level, in registry order. May be empty for
 * invalid content (an empty whitelist); content tests prevent that.
 */
export function availableCharactersFor(content: GameContent, levelId: string): CharacterDef[] {
  return listCharacters(content).filter((character) =>
    isCharacterAvailableForLevel(content, levelId, character.id),
  );
}

/** Keep the roster stable within each group, with playable heroes first. */
export function charactersForSelection(content: GameContent, levelId: string): CharacterDef[] {
  const playable = availableCharactersFor(content, levelId);
  const ids = new Set(playable.map((character) => character.id));
  return [...playable, ...listCharacters(content).filter((character) => !ids.has(character.id))];
}
