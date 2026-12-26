import { ENEMY_CONFIG, PLAYER_CONFIG } from '../../engine/constants';
import type { EnemyDef } from '../../engine/schemas';

export const rudoEnemy: EnemyDef = {
  id: 'rudo',
  displayName: 'Rudo',
  description: 'An agile fighter who keeps his distance and lands a long front kick.',
  maxHp: 62,
  walkSpeedX: 49,
  walkSpeedY: 36,
  engageDistanceX: 275,
  preferredOffsetX: 32,
  hurtDuration: 0.21,
  scoreValue: 325,
  body: {
    width: ENEMY_CONFIG.bodyWidth,
    height: ENEMY_CONFIG.bodyHeight,
    depth: ENEMY_CONFIG.depth,
  },
  primaryAttack: {
    duration: 0.38,
    activeStart: 0.16,
    activeEnd: 0.27,
    cooldown: 1.05,
    damage: 11,
    rangeX: 34,
    hitboxHeight: 20,
    depthTolerance: ENEMY_CONFIG.attackDepthTolerance,
    knockbackX: PLAYER_CONFIG.hurtKnockbackX + 4,
  },
  sprite: {
    sheetUrl: '/assets/sprites/enemies/rudo/sheet.png',
    animationMap: 'standard64',
    frameWidth: 64,
    frameHeight: 64,
    anchorX: 32,
    anchorY: 60,
  },
  fallbackPalette: {
    torso: '#263f40',
    legs: '#203638',
    skin: '#c28e6d',
    accent: '#a39a78',
  },
};
