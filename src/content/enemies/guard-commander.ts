import { ENEMY_CONFIG, PLAYER_CONFIG } from '../../engine/constants';
import type { EnemyDef } from '../../engine/schemas';

export const guardCommanderEnemy: EnemyDef = {
  id: 'guard-commander',
  displayName: 'Guard Commander',
  description: 'A senior compound guard with a steady advance and a strong close-range attack.',
  maxHp: 95,
  walkSpeedX: 30,
  walkSpeedY: 27,
  engageDistanceX: 255,
  preferredOffsetX: 30,
  hurtDuration: 0.24,
  scoreValue: 450,
  body: {
    width: ENEMY_CONFIG.bodyWidth,
    height: ENEMY_CONFIG.bodyHeight,
    depth: ENEMY_CONFIG.depth,
  },
  primaryAttack: {
    duration: 0.4,
    activeStart: 0.17,
    activeEnd: 0.31,
    cooldown: 1.15,
    damage: 14,
    rangeX: 27,
    hitboxHeight: 18,
    depthTolerance: ENEMY_CONFIG.attackDepthTolerance,
    knockbackX: PLAYER_CONFIG.hurtKnockbackX + 8,
  },
  sprite: {
    sheetUrl: '/assets/sprites/enemies/guard-commander/sheet.png',
    animationMap: 'standard64',
    frameWidth: 64,
    frameHeight: 64,
    anchorX: 32,
    anchorY: 60,
  },
  fallbackPalette: {
    torso: '#455338',
    legs: '#343d2a',
    skin: '#bb835f',
    accent: '#66734a',
  },
};
