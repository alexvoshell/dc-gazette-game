import { ENEMY_CONFIG, PLAYER_CONFIG } from '../../engine/constants';
import type { EnemyDef } from '../../engine/schemas';

export const gordoEnemy: EnemyDef = {
  id: 'gordo',
  displayName: 'Gordo',
  description: 'A heavy street fighter who advances slowly and delivers a powerful front kick.',
  maxHp: 110,
  walkSpeedX: 28,
  walkSpeedY: 22,
  engageDistanceX: 240,
  preferredOffsetX: 32,
  hurtDuration: 0.27,
  scoreValue: 500,
  body: {
    width: 24,
    height: 38,
    depth: ENEMY_CONFIG.depth + 2,
  },
  primaryAttack: {
    duration: 0.5,
    activeStart: 0.2,
    activeEnd: 0.36,
    cooldown: 1.3,
    damage: 16,
    rangeX: 30,
    hitboxHeight: 20,
    depthTolerance: ENEMY_CONFIG.attackDepthTolerance,
    knockbackX: PLAYER_CONFIG.hurtKnockbackX + 12,
  },
  sprite: {
    sheetUrl: '/assets/sprites/enemies/gordo/sheet.png',
    animationMap: 'standard64',
    frameWidth: 64,
    frameHeight: 64,
    anchorX: 32,
    anchorY: 60,
  },
  fallbackPalette: {
    torso: '#29333b',
    legs: '#60553b',
    skin: '#b48260',
    accent: '#827351',
  },
};
