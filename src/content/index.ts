import type { GameContent } from '../engine/schemas';
import { CHARACTER_REGISTRY, DEFAULT_CHARACTER_ID } from './characters';
import { ENEMY_REGISTRY } from './enemies';
import { DEFAULT_LEVEL_ID, LEVEL_REGISTRY, STAGE_ORDER } from './levels';

export const GAME_CONTENT: GameContent = {
  defaultCharacterId: DEFAULT_CHARACTER_ID,
  defaultLevelId: DEFAULT_LEVEL_ID,
  stageOrder: STAGE_ORDER,
  characters: CHARACTER_REGISTRY,
  enemies: ENEMY_REGISTRY,
  levels: LEVEL_REGISTRY,
};

export { CHARACTER_REGISTRY, DEFAULT_CHARACTER_ID } from './characters';
export { ENEMY_REGISTRY } from './enemies';
export { DEFAULT_LEVEL_ID, LEVEL_REGISTRY, STAGE_ORDER } from './levels';
