import { ENEMY_CONFIG, PLAYER_CONFIG } from '../../engine/constants';
import type { EnemyDef } from '../../engine/schemas';

export const gangBangerEnemy: EnemyDef = {
  id: 'gang-banger',
  displayName: 'Gang Banger',
  description: 'A quick street fighter who closes the gap and throws a fast straight punch.',
  maxHp: 54,
  walkSpeedX: 55,
  walkSpeedY: 38,
  engageDistanceX: 275,
  preferredOffsetX: 26,
  hurtDuration: 0.2,
  scoreValue: 275,
  body: {
    width: ENEMY_CONFIG.bodyWidth,
    height: ENEMY_CONFIG.bodyHeight,
    depth: ENEMY_CONFIG.depth,
  },
  primaryAttack: {
    duration: 0.3,
    activeStart: 0.1,
    activeEnd: 0.22,
    cooldown: 0.9,
    damage: 9,
    rangeX: 24,
    hitboxHeight: 16,
    depthTolerance: ENEMY_CONFIG.attackDepthTolerance,
    knockbackX: PLAYER_CONFIG.hurtKnockbackX,
  },
  sprite: {
    sheetUrl: '/assets/sprites/enemies/gang-banger/sheet.png',
    animationMap: 'standard64',
    frameWidth: 64,
    frameHeight: 64,
    anchorX: 32,
    anchorY: 60,
  },
  fallbackPalette: {
    torso: '#d4c8ad',
    legs: '#354934',
    skin: '#ad795b',
    accent: '#443c30',
  },
};
