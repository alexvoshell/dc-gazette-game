export type Facing = 1 | -1;

export type ActorState = 'idle' | 'walk' | 'jump' | 'attack' | 'hurt' | 'defeated';

export interface Box2D5 {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depth: number;
}

export interface Player {
  id: string;
  characterId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facing: Facing;
  hp: number;
  maxHp: number;
  state: ActorState;
  stateTimer: number;
  attackCooldown: number;
  attackHasHit: boolean;
  invulnTimer: number;
  animTime: number;
}

export interface Enemy {
  id: string;
  kind: string;
  waveIndex: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facing: Facing;
  hp: number;
  maxHp: number;
  state: ActorState;
  stateTimer: number;
  attackCooldown: number;
  attackHasHit: boolean;
  animTime: number;
}

export interface HealthCrate {
  id: string;
  x: number;
  y: number;
  hitsRemaining: number;
  revealTimer: number;
}

export interface RawInput {
  moveX: number;
  moveY: number;
  attack: boolean;
  jump: boolean;
  special: boolean;
  pause: boolean;
}

export interface InputFrame extends RawInput {
  attackPressed: boolean;
  jumpPressed: boolean;
  specialPressed: boolean;
  pausePressed: boolean;
}

export interface GameState {
  tick: number;
  elapsed: number;
  paused: boolean;
  levelId: string;
  stageWidth: number;
  playfield: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };
  cameraX: number;
  score: number;
  combatHitCount: number;
  healthPickupCount: number;
  waveIndex: number;
  waveCount: number;
  randomState: number;
  remainingEnemyIds: string[];
  awaitingWaveAdvance: boolean;
  waveAdvanceX: number;
  stageCleared: boolean;
  hitstopTimer: number;
  shakeTimer: number;
  shakeIntensity: number;
  player: Player;
  enemies: Enemy[];
  healthCrates: HealthCrate[];
}
