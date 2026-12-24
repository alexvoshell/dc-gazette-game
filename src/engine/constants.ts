export const VIRTUAL_WIDTH = 320;
export const VIRTUAL_HEIGHT = 224;

export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DELTA = 0.1;

export const STAGE_WIDTH = 960;

export const PLAYFIELD = {
  minX: 16,
  maxX: STAGE_WIDTH - 16,
  minY: 132,
  maxY: 212,
} as const;

export const GRAVITY = 560;

export const PLAYER_CONFIG = {
  maxHp: 100,
  walkSpeedX: 96,
  walkSpeedY: 64,
  jumpVelocity: 210,
  attackDuration: 0.22,
  attackActiveStart: 0.05,
  attackActiveEnd: 0.16,
  attackCooldown: 0.12,
  attackDamage: 20,
  attackRangeX: 28,
  attackDepthTolerance: 14,
  hurtDuration: 0.24,
  hurtKnockbackX: 52,
  invulnDuration: 0.65,
  bodyWidth: 20,
  bodyHeight: 36,
  depth: 10,
} as const;

export const ENEMY_CONFIG = {
  maxHp: 60,
  walkSpeedX: 42,
  walkSpeedY: 32,
  attackRangeX: 24,
  attackDepthTolerance: 12,
  attackDuration: 0.34,
  attackActiveStart: 0.14,
  attackActiveEnd: 0.26,
  attackCooldown: 1.0,
  attackDamage: 10,
  hurtDuration: 0.22,
  hurtKnockbackX: 60,
  scoreValue: 250,
  bodyWidth: 20,
  bodyHeight: 36,
  depth: 10,
} as const;

export const COMBAT_FEEL = {
  hitstopDuration: 0.05,
  shakeDecay: 28,
  hitShakeIntensity: 3.5,
} as const;
