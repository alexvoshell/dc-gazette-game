import type { GameContent } from '../engine/schemas';
import { CHARACTER_REGISTRY, DEFAULT_CHARACTER_ID } from './characters';
import { ENEMY_REGISTRY } from './enemies';
import { DEFAULT_LEVEL_ID, DEFAULT_PATH_ID, LEVEL_REGISTRY, PATH_REGISTRY } from './levels';

export const GAME_CONTENT: GameContent = {
  defaultCharacterId: DEFAULT_CHARACTER_ID,
  defaultLevelId: DEFAULT_LEVEL_ID,
  defaultPathId: DEFAULT_PATH_ID,
  paths: PATH_REGISTRY,
  characters: CHARACTER_REGISTRY,
  enemies: ENEMY_REGISTRY,
  levels: LEVEL_REGISTRY,
};

export { CHARACTER_REGISTRY, DEFAULT_CHARACTER_ID } from './characters';
export { ENEMY_REGISTRY } from './enemies';
export { DEFAULT_LEVEL_ID, DEFAULT_PATH_ID, LEVEL_REGISTRY, PATH_REGISTRY } from './levels';
