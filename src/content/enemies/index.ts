import type { EnemyDef } from '../../engine/schemas';
import { brawlerEnemy } from './brawler';
import { gangBangerEnemy } from './gang-banger';
import { rudoEnemy } from './rudo';
import { sprinterEnemy } from './sprinter';
import { streetToughEnemy } from './street-tough';

export const ENEMY_REGISTRY: Readonly<Record<string, EnemyDef>> = {
  [brawlerEnemy.id]: brawlerEnemy,
  [gangBangerEnemy.id]: gangBangerEnemy,
  [rudoEnemy.id]: rudoEnemy,
  [sprinterEnemy.id]: sprinterEnemy,
  [streetToughEnemy.id]: streetToughEnemy,
};
