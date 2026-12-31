import type { DeliverySide, DonutHolder, TrafficActorConfig } from './schemas';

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
    }
  | {
      kind: 'donut-king';
      /** "win" = the player hit the target first; "rival-wins" = the rival did (stage failure). */
      result: 'win' | 'rival-wins';
      /** Total seconds the player held the donut when the stage ended. */
      playerHoldSeconds: number;
      /** Total seconds the rival held the donut when the stage ended. */
      rivalHoldSeconds: number;
    }
  | {
      kind: 'challenge-failed';
      /** Attempts used when the challenge was lost (result-screen text). */
      attemptsUsed: number;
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

/**
 * Readable phases of one claw drop. The object is caught only when the
 * claw's ground position overlaps a prize at the grip moment.
 */
export type ClawPhase = 'ready' | 'lowering' | 'gripping' | 'rising' | 'result';

/** A prize in the cabinet; `caught` flips at the grip moment on a hit. */
export interface ClawPrize {
  id: string;
  x: number;
  y: number;
  caught: boolean;
}

/**
 * Nested per-stage challenge sub-state (mirrors `DeliveryModeState`).
 * `bounds` / `attemptsTotal` / `prizes` are creation-time snapshots of the
 * level config so updates are a pure function of state + input. The player
 * actor IS the carriage: its x/y is the claw's ground position.
 */
export interface ClawMachineState {
  kind: 'claw-machine';
  bounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };
  attemptsTotal: number;
  attemptsUsed: number;
  prizes: ClawPrize[];
  /** Id of the prize the claw is holding, or null when the claw is empty. */
  caughtPrizeId: string | null;
  phase: ClawPhase;
  /** Seconds spent in the current phase (reset on each transition). */
  phaseTimer: number;
  /** Set once, on the terminal tick. */
  outcome: StageOutcome | undefined;
}

/**
 * The Donut King rival rider. Deliberately leaner than `RivalRider`: no
 * targeting, throws, or delivery pause — only the movement/reaction
 * fields the possession policy needs.
 */
export interface DonutKingRival {
  id: string;
  /** Character id used for the sprite; null when none could be resolved. */
  characterId: string | null;
  x: number;
  y: number;
  z: number;
  facing: Facing;
  state: 'idle' | 'walk';
  /** Countdown to the next policy decision (seconds). */
  reactionTimer: number;
  /** Cadence of policy decisions (seconds); snapshot of the config. */
  reactionDelay: number;
  /** Cooldown after a rival steal (seconds). */
  stealCooldown: number;
  /** Configured steal cooldown (seconds). */
  stealCooldownSeconds: number;
  /** Current policy move direction (-1/0/1 per axis). */
  moveX: number;
  moveY: number;
  /** Horizontal walk speed (units/sec), snapshotted at creation. */
  speed: number;
  /** Lane (y-axis) walk speed (units/sec), snapshotted at creation. */
  lateralSpeed: number;
  /** Retreat from the player while holding the donut (stage units). */
  keepOutRadius: number;
  animTime: number;
}

/**
 * Nested per-stage Donut King sub-state (mirrors `ClawMachineState`). All
 * config values are creation-time snapshots so updates are a pure
 * function of state + input. Combat is disabled: the only interaction is
 * the player's attack-edge snatch and the rival's cooldown-gated steal.
 */
export interface DonutKingState {
  kind: 'donut-king';
  /** Seconds of cumulative hold needed to win. */
  targetHoldSeconds: number;
  /** Current holder; the holder accrues its timer, "ground" accrues neither. */
  holder: DonutHolder;
  playerHoldSeconds: number;
  rivalHoldSeconds: number;
  /** Resting position of the donut when the holder is "ground". */
  donut: {
    x: number;
    y: number;
  };
  /** Player snatch cooldown (seconds). */
  snatchCooldown: number;
  /** Configured snatch cooldown (seconds). */
  snatchCooldownSeconds: number;
  /** Inclusive snatch reach snapshot. */
  snatchRange: {
    rangeX: number;
    rangeY: number;
  };
  rival: DonutKingRival;
  /** Set once, on the terminal tick. */
  outcome: StageOutcome | undefined;
}

/** A ground key or a crate-revealed item (key or prize) in play. */
export interface KeyPuzzleItem {
  id: string;
  x: number;
  y: number;
}

/** A locked (or opened) crate in the key chain. */
export interface KeyPuzzleCrate {
  id: string;
  lockId: string;
  requiredKeyId: string;
  contentId: string;
  x: number;
  y: number;
  /** True once the matching key has opened the crate. */
  opened: boolean;
  /** Seconds remaining on the opening reveal effect. */
  revealTimer: number;
}

/**
 * Key chain puzzle sub-state: the ground keys, items revealed from opened
 * crates, the crates themselves, and the key currently carried (at most
 * one; there is no drop action, so it is only released by the matching
 * crate or by collecting the prize).
 */
export interface KeyPuzzleState {
  kind: 'key-puzzle';
  /** Ground keys not yet carried. */
  keys: KeyPuzzleItem[];
  /** Items revealed from opened crates (further keys and the prize). */
  items: KeyPuzzleItem[];
  crates: KeyPuzzleCrate[];
  /** The key in the player's hands, or null when empty. */
  carriedKeyId: string | null;
  /** Collecting an item with this id completes the stage. */
  winItemId: string;
  /** Seconds of wrong-key visual feedback remaining (flash only). */
  wrongKeyTimer: number;
  /** Lock id armed for the wrong-key flash, or null. */
  lastWrongLockId: string | null;
  outcome: StageOutcome | undefined;
}

export interface ChallengeGameState extends StageState {
  mode: 'challenge';
  challenge: ClawMachineState | DonutKingState | KeyPuzzleState;
}

export type GameState = BrawlerGameState | DeliveryGameState | ChallengeGameState;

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

/**
 * Checked narrowing for the challenge branch: throws when the state is not
 * a challenge stage so tests and consumers fail loudly instead of casting.
 */
export function asChallengeState(state: GameState): asserts state is ChallengeGameState {
  if (state.mode !== 'challenge') {
    throw new Error(
      `Expected a challenge game state, found mode "${state.mode}" for level "${state.levelId}".`,
    );
  }
}

/**
 * Checked narrowing for the Donut King branch: throws when the challenge
 * state is not a donut-king stage so tests and consumers fail loudly
 * instead of casting. Returns the narrowed sub-state.
 */
export function asDonutKingState(state: ChallengeGameState): DonutKingState {
  if (state.challenge.kind !== 'donut-king') {
    throw new Error(
      `Expected a donut king challenge state, found kind "${state.challenge.kind}" for level "${state.levelId}".`,
    );
  }
  return state.challenge;
}

/**
 * Checked narrowing for the Claw Machine branch: throws when the challenge
 * state is not a claw-machine stage so tests and consumers fail loudly
 * instead of casting. Returns the narrowed sub-state.
 */
export function asClawMachineState(state: ChallengeGameState): ClawMachineState {
  if (state.challenge.kind !== 'claw-machine') {
    throw new Error(
      `Expected a claw machine challenge state, found kind "${state.challenge.kind}" for level "${state.levelId}".`,
    );
  }
  return state.challenge;
}

/**
 * Checked narrowing for the key chain puzzle branch: throws when the
 * challenge state is not a key-puzzle stage so tests and consumers fail
 * loudly instead of casting. Returns the narrowed sub-state.
 */
export function asKeyPuzzleState(state: ChallengeGameState): KeyPuzzleState {
  if (state.challenge.kind !== 'key-puzzle') {
    throw new Error(
      `Expected a key puzzle challenge state, found kind "${state.challenge.kind}" for level "${state.levelId}".`,
    );
  }
  return state.challenge;
}
