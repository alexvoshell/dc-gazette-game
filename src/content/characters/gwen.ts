import { ENEMY_CONFIG, PLAYER_CONFIG } from '../../engine/constants';
import type { CharacterDef } from '../../engine/schemas';

export const gwen: CharacterDef = {
  id: 'gwen',
  displayName: 'Gwen',
  description: 'A street-smart newspaper courier who delivers from her motorbike.',
  maxHp: PLAYER_CONFIG.maxHp,
  walkSpeedX: PLAYER_CONFIG.walkSpeedX,
  walkSpeedY: PLAYER_CONFIG.walkSpeedY,
  jumpVelocity: PLAYER_CONFIG.jumpVelocity,
  hurtDuration: PLAYER_CONFIG.hurtDuration,
  hurtKnockbackX: PLAYER_CONFIG.hurtKnockbackX,
  invulnDuration: PLAYER_CONFIG.invulnDuration,
  body: {
    width: PLAYER_CONFIG.bodyWidth,
    height: PLAYER_CONFIG.bodyHeight,
    depth: PLAYER_CONFIG.depth,
  },
  primaryAttack: {
    duration: PLAYER_CONFIG.attackDuration,
    activeStart: PLAYER_CONFIG.attackActiveStart,
    activeEnd: PLAYER_CONFIG.attackActiveEnd,
    cooldown: PLAYER_CONFIG.attackCooldown,
    damage: PLAYER_CONFIG.attackDamage,
    rangeX: PLAYER_CONFIG.attackRangeX,
    hitboxHeight: 18,
    depthTolerance: PLAYER_CONFIG.attackDepthTolerance,
    knockbackX: ENEMY_CONFIG.hurtKnockbackX,
  },
  includesDeliveryVehicle: true,
  sprite: {
    sheetUrl: '/assets/sprites/characters/gwen/sheet.png',
    portraitUrl: '/assets/sprites/characters/gwen/portrait.png',
    animationMap: 'standard64',
    frameWidth: 64,
    frameHeight: 64,
    anchorX: 32,
    anchorY: 60,
  },
  fallbackPalette: {
    torso: '#343b35',
    legs: '#343637',
    skin: '#f0c29e',
    accent: '#356b4b',
  },
};
