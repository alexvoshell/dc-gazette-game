import { ENEMY_CONFIG, PLAYER_CONFIG } from '../../engine/constants';
import type { EnemyDef } from '../../engine/schemas';

export const sprinterEnemy: EnemyDef = {
  id: 'sprinter',
  displayName: 'Alley Sprinter',
  description: 'Fast flanker with lower HP that closes lane distance quickly.',
  maxHp: 40,
  walkSpeedX: 62,
  walkSpeedY: 46,
  engageDistanceX: 290,
  preferredOffsetX: 24,
  hurtDuration: 0.18,
  scoreValue: 300,
  body: {
    width: ENEMY_CONFIG.bodyWidth,
    height: ENEMY_CONFIG.bodyHeight,
    depth: ENEMY_CONFIG.depth,
  },
  primaryAttack: {
    duration: 0.28,
    activeStart: 0.1,
    activeEnd: 0.2,
    cooldown: 0.85,
    damage: 8,
    rangeX: 22,
    hitboxHeight: 16,
    depthTolerance: 11,
    knockbackX: PLAYER_CONFIG.hurtKnockbackX,
  },
  sprite: {
    sheetUrl: '/assets/sprites/enemies/sprinter/sheet.png',
    animationMap: 'standard64',
    frameWidth: 64,
    frameHeight: 64,
    anchorX: 32,
    anchorY: 60,
  },
  fallbackPalette: {
    torso: '#1b9aaa',
    legs: '#1f2933',
    skin: '#e2b89a',
    accent: '#f4d35e',
  },
};
