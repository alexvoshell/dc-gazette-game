import type { EnemyDef } from '../../engine/schemas';
import { brawlerEnemy } from './brawler';
import { sprinterEnemy } from './sprinter';
import { streetToughEnemy } from './street-tough';

export const ENEMY_REGISTRY: Readonly<Record<string, EnemyDef>> = {
  [brawlerEnemy.id]: brawlerEnemy,
  [sprinterEnemy.id]: sprinterEnemy,
  [streetToughEnemy.id]: streetToughEnemy,
};
