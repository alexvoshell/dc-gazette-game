import { ENEMY_CONFIG, PLAYER_CONFIG } from './constants';
import type { AttackSpec, BodySpec } from './schemas';
import type { Box2D5, Enemy, Player } from './types';

const DEFAULT_PLAYER_BODY: BodySpec = {
  width: PLAYER_CONFIG.bodyWidth,
  height: PLAYER_CONFIG.bodyHeight,
  depth: PLAYER_CONFIG.depth,
};

const DEFAULT_PLAYER_ATTACK: AttackSpec = {
  duration: PLAYER_CONFIG.attackDuration,
  activeStart: PLAYER_CONFIG.attackActiveStart,
  activeEnd: PLAYER_CONFIG.attackActiveEnd,
  cooldown: PLAYER_CONFIG.attackCooldown,
  damage: PLAYER_CONFIG.attackDamage,
  rangeX: PLAYER_CONFIG.attackRangeX,
  hitboxHeight: 18,
  depthTolerance: PLAYER_CONFIG.attackDepthTolerance,
  knockbackX: ENEMY_CONFIG.hurtKnockbackX,
};

const DEFAULT_ENEMY_BODY: BodySpec = {
  width: ENEMY_CONFIG.bodyWidth,
  height: ENEMY_CONFIG.bodyHeight,
  depth: ENEMY_CONFIG.depth,
};

const DEFAULT_ENEMY_ATTACK: AttackSpec = {
  duration: ENEMY_CONFIG.attackDuration,
  activeStart: ENEMY_CONFIG.attackActiveStart,
  activeEnd: ENEMY_CONFIG.attackActiveEnd,
  cooldown: ENEMY_CONFIG.attackCooldown,
  damage: ENEMY_CONFIG.attackDamage,
  rangeX: ENEMY_CONFIG.attackRangeX,
  hitboxHeight: 16,
  depthTolerance: ENEMY_CONFIG.attackDepthTolerance,
  knockbackX: PLAYER_CONFIG.hurtKnockbackX,
};

/**
 * Checks whether two 2.5D belt-scroller boxes overlap on X, Z (height),
 * and Y (ground depth lane).
 */
export function boxesOverlap2D5(a: Box2D5, b: Box2D5): boolean {
  const aLeft = a.x - a.width / 2;
  const aRight = a.x + a.width / 2;
  const bLeft = b.x - b.width / 2;
  const bRight = b.x + b.width / 2;
  const overlapX = aLeft < bRight && aRight > bLeft;

  const aBottom = a.z;
  const aTop = a.z + a.height;
  const bBottom = b.z;
  const bTop = b.z + b.height;
  const overlapZ = aBottom < bTop && aTop > bBottom;

  const depthAllowed = Math.max(a.depth, b.depth);
  const overlapY = Math.abs(a.y - b.y) <= depthAllowed;

  return overlapX && overlapZ && overlapY;
}

export function getPlayerHurtBox(player: Player, body: BodySpec = DEFAULT_PLAYER_BODY): Box2D5 {
  return {
    x: player.x,
    y: player.y,
    z: player.z,
    width: body.width,
    height: body.height,
    depth: body.depth,
  };
}

export function getEnemyHurtBox(enemy: Enemy, body: BodySpec = DEFAULT_ENEMY_BODY): Box2D5 {
  return {
    x: enemy.x,
    y: enemy.y,
    z: enemy.z,
    width: body.width,
    height: body.height,
    depth: body.depth,
  };
}

export function isPlayerAttackActive(
  player: Player,
  attack: AttackSpec = DEFAULT_PLAYER_ATTACK,
): boolean {
  return (
    player.state === 'attack' &&
    player.stateTimer >= attack.activeStart &&
    player.stateTimer <= attack.activeEnd
  );
}

export function getPlayerAttackBox(
  player: Player,
  body: BodySpec = DEFAULT_PLAYER_BODY,
  attack: AttackSpec = DEFAULT_PLAYER_ATTACK,
): Box2D5 | null {
  if (!isPlayerAttackActive(player, attack)) {
    return null;
  }

  return {
    x: player.x + player.facing * (body.width / 2 + attack.rangeX / 2),
    y: player.y,
    z: player.z + 10,
    width: attack.rangeX,
    height: attack.hitboxHeight,
    depth: attack.depthTolerance,
  };
}

export function isEnemyAttackActive(
  enemy: Enemy,
  attack: AttackSpec = DEFAULT_ENEMY_ATTACK,
): boolean {
  return (
    enemy.state === 'attack' &&
    enemy.stateTimer >= attack.activeStart &&
    enemy.stateTimer <= attack.activeEnd
  );
}

export function getEnemyAttackBox(
  enemy: Enemy,
  body: BodySpec = DEFAULT_ENEMY_BODY,
  attack: AttackSpec = DEFAULT_ENEMY_ATTACK,
): Box2D5 | null {
  if (!isEnemyAttackActive(enemy, attack)) {
    return null;
  }

  return {
    x: enemy.x + enemy.facing * (body.width / 2 + attack.rangeX / 2),
    y: enemy.y,
    z: enemy.z + 10,
    width: attack.rangeX,
    height: attack.hitboxHeight,
    depth: attack.depthTolerance,
  };
}
