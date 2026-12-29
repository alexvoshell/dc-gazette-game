import type { EnemyDef } from '../../engine/schemas';
import { brawlerEnemy } from './brawler';
import { gangBangerEnemy } from './gang-banger';
import { gordoEnemy } from './gordo';
import { guardCommanderEnemy } from './guard-commander';
import { maduroEnemy } from './maduro';
import { maduroGuardEnemy } from './maduro-guard';
import { jevaEnemy } from './jeva';
import { rudoEnemy } from './rudo';
import { sprinterEnemy } from './sprinter';
import { streetToughEnemy } from './street-tough';

export const ENEMY_REGISTRY: Readonly<Record<string, EnemyDef>> = {
  [brawlerEnemy.id]: brawlerEnemy,
  [gangBangerEnemy.id]: gangBangerEnemy,
  [gordoEnemy.id]: gordoEnemy,
  [guardCommanderEnemy.id]: guardCommanderEnemy,
  [maduroEnemy.id]: maduroEnemy,
  [maduroGuardEnemy.id]: maduroGuardEnemy,
  [jevaEnemy.id]: jevaEnemy,
  [rudoEnemy.id]: rudoEnemy,
  [sprinterEnemy.id]: sprinterEnemy,
  [streetToughEnemy.id]: streetToughEnemy,
};
