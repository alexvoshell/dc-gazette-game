import { ENEMY_CONFIG, PLAYER_CONFIG } from '../../engine/constants';
import type { CharacterDef } from '../../engine/schemas';

export const commando: CharacterDef = {
  id: 'commando',
  displayName: 'Commando',
  description: 'A mobile hero who sends a magical wave toward the first foe in line.',
  maxHp: 95,
  walkSpeedX: 88,
  walkSpeedY: 58,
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
    targeting: 'first-in-line',
    duration: 0.4,
    activeStart: 0.12,
    activeEnd: 0.2,
    cooldown: 0.35,
    damage: 18,
    rangeX: 110,
    hitboxHeight: 18,
    depthTolerance: PLAYER_CONFIG.attackDepthTolerance,
    knockbackX: ENEMY_CONFIG.hurtKnockbackX,
  },
  sprite: {
    sheetUrl: '/assets/sprites/characters/commando/sheet.png',
    portraitUrl: '/assets/sprites/characters/commando/portrait.png',
    animationMap: 'standard64',
    frameWidth: 64,
    frameHeight: 64,
    anchorX: 32,
    anchorY: 60,
  },
  fallbackPalette: {
    torso: '#526147',
    legs: '#414734',
    skin: '#c39b79',
    accent: '#65d9eb',
  },
};
