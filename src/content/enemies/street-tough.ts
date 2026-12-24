import { ENEMY_CONFIG, PLAYER_CONFIG } from '../../engine/constants';
import type { EnemyDef } from '../../engine/schemas';

export const streetToughEnemy: EnemyDef = {
  id: 'street-tough',
  displayName: 'Street Tough',
  description: 'A sturdy neighborhood bruiser with a slower, heavier straight punch.',
  maxHp: 76,
  walkSpeedX: 34,
  walkSpeedY: 27,
  engageDistanceX: 255,
  preferredOffsetX: 30,
  hurtDuration: 0.24,
  scoreValue: 350,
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
    damage: 12,
    rangeX: 27,
    hitboxHeight: 18,
    depthTolerance: ENEMY_CONFIG.attackDepthTolerance,
    knockbackX: PLAYER_CONFIG.hurtKnockbackX + 8,
  },
  sprite: {
    sheetUrl: '/assets/sprites/enemies/street-tough/sheet.png',
    animationMap: 'standard64',
    frameWidth: 64,
    frameHeight: 64,
    anchorX: 32,
    anchorY: 60,
  },
  fallbackPalette: {
    torso: '#963d4a',
    legs: '#27313c',
    skin: '#bb835f',
    accent: '#dca953',
  },
};
