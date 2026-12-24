import type { CharacterDef, EnemyDef, GameContent, LevelDef } from './schemas';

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

export function listLevels(content: GameContent): LevelDef[] {
  return content.stageOrder.map((id) => getLevelDef(content, id));
}
