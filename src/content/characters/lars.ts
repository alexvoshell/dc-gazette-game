import { ENEMY_CONFIG, PLAYER_CONFIG } from '../../engine/constants';
import type { CharacterDef } from '../../engine/schemas';

export const lars: CharacterDef = {
  id: 'lars',
  displayName: 'Lars',
  description: 'Veteran trench-coat investigator with steady fists and heavy punch knockback.',
  maxHp: 110,
  walkSpeedX: 90,
  walkSpeedY: 60,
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
    duration: 0.24,
    activeStart: 0.05,
    activeEnd: 0.17,
    cooldown: 0.12,
    damage: 24,
    rangeX: 30,
    hitboxHeight: 18,
    depthTolerance: PLAYER_CONFIG.attackDepthTolerance,
    knockbackX: ENEMY_CONFIG.hurtKnockbackX + 10,
  },
  sprite: {
    sheetUrl: '/assets/sprites/characters/lars/sheet.png',
    portraitUrl: '/assets/sprites/characters/lars/portrait.png',
    animationMap: 'standard64',
    frameWidth: 64,
    frameHeight: 64,
    anchorX: 32,
    anchorY: 60,
  },
  fallbackPalette: {
    torso: '#9e885d',
    legs: '#3b4646',
    skin: '#dfb599',
    accent: '#c8cfd0',
  },
};
