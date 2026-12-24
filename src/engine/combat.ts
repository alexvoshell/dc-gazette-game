import { ENEMY_CONFIG, PLAYER_CONFIG } from './constants';
import type { Box2D5, Enemy, Player } from './types';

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

export function getPlayerHurtBox(player: Player): Box2D5 {
  return {
    x: player.x,
    y: player.y,
    z: player.z,
    width: PLAYER_CONFIG.bodyWidth,
    height: PLAYER_CONFIG.bodyHeight,
    depth: PLAYER_CONFIG.depth,
  };
}

export function getEnemyHurtBox(enemy: Enemy): Box2D5 {
  return {
    x: enemy.x,
    y: enemy.y,
    z: enemy.z,
    width: ENEMY_CONFIG.bodyWidth,
    height: ENEMY_CONFIG.bodyHeight,
    depth: ENEMY_CONFIG.depth,
  };
}

export function isPlayerAttackActive(player: Player): boolean {
  return (
    player.state === 'attack' &&
    player.stateTimer >= PLAYER_CONFIG.attackActiveStart &&
    player.stateTimer <= PLAYER_CONFIG.attackActiveEnd
  );
}

export function getPlayerAttackBox(player: Player): Box2D5 | null {
  if (!isPlayerAttackActive(player)) {
    return null;
  }

  return {
    x: player.x + player.facing * (PLAYER_CONFIG.bodyWidth / 2 + PLAYER_CONFIG.attackRangeX / 2),
    y: player.y,
    z: player.z + 10,
    width: PLAYER_CONFIG.attackRangeX,
    height: 18,
    depth: PLAYER_CONFIG.attackDepthTolerance,
  };
}

export function isEnemyAttackActive(enemy: Enemy): boolean {
  return (
    enemy.state === 'attack' &&
    enemy.stateTimer >= ENEMY_CONFIG.attackActiveStart &&
    enemy.stateTimer <= ENEMY_CONFIG.attackActiveEnd
  );
}

export function getEnemyAttackBox(enemy: Enemy): Box2D5 | null {
  if (!isEnemyAttackActive(enemy)) {
    return null;
  }

  return {
    x: enemy.x + enemy.facing * (ENEMY_CONFIG.bodyWidth / 2 + ENEMY_CONFIG.attackRangeX / 2),
    y: enemy.y,
    z: enemy.z + 10,
    width: ENEMY_CONFIG.attackRangeX,
    height: 16,
    depth: ENEMY_CONFIG.attackDepthTolerance,
  };
}
