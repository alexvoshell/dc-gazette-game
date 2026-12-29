import type { DeliverySide, TrafficActorConfig } from './schemas';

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
  rangedAttackCooldown: number;
  attackHasHit: boolean;
  animTime: number;
}

export interface EnemyProjectile {
  id: string;
  kind: 'soccer-ball';
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  damage: number;
  knockbackX: number;
  spin: number;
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

/**
 * Terminal result of a stage. Rendering and path progression read this
 * instead of inferring the outcome from mode-specific fields.
 */
export type StageOutcome =
  | {
      kind: 'completed';
      /**
       * Player deliveries made on delivery stages (route completed or
       * finish line crossed); omitted by brawler completions.
       */
      playerDeliveries?: number;
    }
  | { kind: 'defeated' }
  | {
      kind: 'timed-out';
      /** Player deliveries made before the timer ran out (result-screen text). */
      playerDeliveries: number;
    }
  | {
      kind: 'race';
      result: 'win' | 'tie' | 'rival-wins';
      playerDeliveries: number;
      rivalDeliveries: number;
    };

/** Common per-tick state shared by every stage mode. */
export interface StageState {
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
  randomState: number;
  hitstopTimer: number;
  shakeTimer: number;
  shakeIntensity: number;
  player: Player;
}

export interface BrawlerGameState extends StageState {
  mode: 'brawler';
  combatHitCount: number;
  healthPickupCount: number;
  waveIndex: number;
  waveCount: number;
  remainingEnemyIds: string[];
  awaitingWaveAdvance: boolean;
  waveAdvanceX: number;
  stageCleared: boolean;
  enemies: Enemy[];
  projectiles: EnemyProjectile[];
  nextProjectileId: number;
  healthCrates: HealthCrate[];
}

export type DeliveryTargetOwner = 'open' | 'player' | 'rival' | 'contested';

export interface DeliveryTarget {
  id: string;
  x: number;
  side: DeliverySide;
  owner: DeliveryTargetOwner;
}

export interface PaperProjectile {
  id: string;
  owner: 'player' | 'rival';
  /** Target building id, or `MISS_TARGET_ID` for a visible miss (no building). */
  targetId: string;
  x: number;
  y: number;
  /** Height above ground (z-axis hop of the toss). */
  z: number;
  vx: number;
  /** Vertical velocity for the z-axis toss arc. */
  vz: number;
}

export type TrafficColor = 'red' | 'blue' | 'white';

export interface TrafficActor extends TrafficActorConfig {
  color: TrafficColor;
  y: number;
  collisionCooldown: number;
}

export interface RivalRider {
  id: string;
  /** Opposing playable rider, or null for a procedural fallback. */
  characterId: string | null;
  x: number;
  y: number;
  z: number;
  facing: Facing;
  state: ActorState;
  targetId: string | null;
  reactionTimer: number;
  throwCooldown: number;
  animTime: number;
  /**
   * Spawn-time snapshot of the stage's rival tuning (mirrors how
   * `TrafficActor` carries its config fields on the state). Kept on the
   * state so the rival is a pure function of state alone — deterministic
   * even when `updateDelivery` runs without a content registry.
   */
  speed: number;
  /** Maximum lateral steering speed. */
  lateralSpeed: number;
  /** Seconds between the rival's target decisions (stage `reactionDelay`). */
  reactionDelay: number;
  /** Remaining delivery pause after throwing to an open target. */
  deliveryPauseTimer: number;
}

export interface DeliveryModeState {
  /** Stage countdown; undefined for stages without a timer. */
  timerSeconds: number | undefined;
  /** Finish-line position; undefined for timed stages. */
  finishX: number | undefined;
  targets: DeliveryTarget[];
  papers: PaperProjectile[];
  traffic: TrafficActor[];
  rivals: RivalRider[];
  playerDeliveries: number;
  rivalDeliveries: number;
  throwCooldown: number;
  /** Remaining delivery pause for the player after throwing to an open target. */
  deliveryPauseTimer: number;
  slowdownTimer: number;
  /** Set once, on the terminal tick. */
  outcome: StageOutcome | undefined;
}

export interface DeliveryGameState extends StageState {
  mode: 'delivery';
  delivery: DeliveryModeState;
}

export type GameState = BrawlerGameState | DeliveryGameState;

/**
 * Checked narrowing for the brawler branch: throws when the state is not a
 * brawler stage so tests and consumers fail loudly instead of casting.
 */
export function asBrawlerState(state: GameState): asserts state is BrawlerGameState {
  if (state.mode !== 'brawler') {
    throw new Error(
      `Expected a brawler game state, found mode "${state.mode}" for level "${state.levelId}".`,
    );
  }
}
