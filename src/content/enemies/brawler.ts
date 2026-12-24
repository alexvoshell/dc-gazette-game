import { ENEMY_CONFIG, PLAYER_CONFIG } from '../../engine/constants';
import type { EnemyDef } from '../../engine/schemas';

export const brawlerEnemy: EnemyDef = {
  id: 'brawler',
  displayName: 'Street Brawler',
  description: 'Standard melee grunt that approaches your lane and throws telegraphed punches.',
  maxHp: ENEMY_CONFIG.maxHp,
  walkSpeedX: ENEMY_CONFIG.walkSpeedX,
  walkSpeedY: ENEMY_CONFIG.walkSpeedY,
  engageDistanceX: 260,
  preferredOffsetX: 28,
  hurtDuration: ENEMY_CONFIG.hurtDuration,
  scoreValue: ENEMY_CONFIG.scoreValue,
  body: {
    width: ENEMY_CONFIG.bodyWidth,
    height: ENEMY_CONFIG.bodyHeight,
    depth: ENEMY_CONFIG.depth,
  },
  primaryAttack: {
    duration: ENEMY_CONFIG.attackDuration,
    activeStart: ENEMY_CONFIG.attackActiveStart,
    activeEnd: ENEMY_CONFIG.attackActiveEnd,
    cooldown: ENEMY_CONFIG.attackCooldown,
    damage: ENEMY_CONFIG.attackDamage,
    rangeX: ENEMY_CONFIG.attackRangeX,
    hitboxHeight: 16,
    depthTolerance: ENEMY_CONFIG.attackDepthTolerance,
    knockbackX: PLAYER_CONFIG.hurtKnockbackX,
  },
  sprite: {
    sheetUrl: '/assets/sprites/enemies/brawler/sheet.png',
    animationMap: 'standard64',
    frameWidth: 64,
    frameHeight: 64,
    anchorX: 32,
    anchorY: 60,
  },
  fallbackPalette: {
    torso: '#9b3fbf',
    legs: '#2d2d3a',
    skin: '#d6b097',
    accent: '#141418',
  },
};
