import type { EnemyDef } from '../../engine/schemas';
import { brawlerEnemy } from './brawler';
import { gangBangerEnemy } from './gang-banger';
import { gordoEnemy } from './gordo';
import { jevaEnemy } from './jeva';
import { rudoEnemy } from './rudo';
import { sprinterEnemy } from './sprinter';
import { streetToughEnemy } from './street-tough';

export const ENEMY_REGISTRY: Readonly<Record<string, EnemyDef>> = {
  [brawlerEnemy.id]: brawlerEnemy,
  [gangBangerEnemy.id]: gangBangerEnemy,
  [gordoEnemy.id]: gordoEnemy,
  [jevaEnemy.id]: jevaEnemy,
  [rudoEnemy.id]: rudoEnemy,
  [sprinterEnemy.id]: sprinterEnemy,
  [streetToughEnemy.id]: streetToughEnemy,
};
