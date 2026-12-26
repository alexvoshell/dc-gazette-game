import { ENEMY_CONFIG, PLAYER_CONFIG } from '../../engine/constants';
import type { EnemyDef } from '../../engine/schemas';

export const jevaEnemy: EnemyDef = {
  id: 'jeva',
  displayName: 'Jeva',
  description: 'A quick street fighter with a short, direct melee attack.',
  maxHp: 60,
  walkSpeedX: 48,
  walkSpeedY: 35,
  engageDistanceX: 260,
  preferredOffsetX: 24,
  hurtDuration: 0.21,
  scoreValue: 300,
  body: {
    width: ENEMY_CONFIG.bodyWidth,
    height: ENEMY_CONFIG.bodyHeight,
    depth: ENEMY_CONFIG.depth,
  },
  primaryAttack: {
    duration: 0.36,
    activeStart: 0.14,
    activeEnd: 0.25,
    cooldown: 1.0,
    damage: 10,
    rangeX: 25,
    hitboxHeight: 20,
    depthTolerance: ENEMY_CONFIG.attackDepthTolerance,
    knockbackX: PLAYER_CONFIG.hurtKnockbackX,
  },
  sprite: {
    sheetUrl: '/assets/sprites/enemies/jeva/sheet.png',
    animationMap: 'standard64',
    frameWidth: 64,
    frameHeight: 64,
    anchorX: 32,
    anchorY: 60,
  },
  fallbackPalette: {
    torso: '#384838',
    legs: '#484a34',
    skin: '#bb896b',
    accent: '#272923',
  },
};
