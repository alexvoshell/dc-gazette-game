import type { ActorState } from './types';

export interface BodySpec {
  width: number;
  height: number;
  depth: number;
}

export interface AttackSpec {
  /** Defaults to the existing melee collision behavior. */
  targeting?: 'first-in-line';
  duration: number;
  activeStart: number;
  activeEnd: number;
  cooldown: number;
  damage: number;
  rangeX: number;
  hitboxHeight: number;
  depthTolerance: number;
  knockbackX: number;
}

export interface FallbackPalette {
  torso: string;
  legs: string;
  skin: string;
  accent: string;
  weapon?: string;
}

export interface SpriteAssetSpec {
  /** Path served from public/ (e.g. /assets/sprites/characters/street-hero/sheet.png) */
  sheetUrl: string;
  /** Optional HUD / character-select portrait path */
  portraitUrl?: string;
  /** Animation map ID registered in src/render/animationMaps/ */
  animationMap: string;
  /** Frame cell size in pixels */
  frameWidth: number;
  frameHeight: number;
  /** Foot anchor inside each frame cell (from top-left) */
  anchorX: number;
  anchorY: number;
  /** Optional uniform display scale multiplier anchored at the feet (default 1). */
  renderScale?: number;
}

export interface CharacterDef {
  id: string;
  displayName: string;
  description: string;
  maxHp: number;
  walkSpeedX: number;
  walkSpeedY: number;
  jumpVelocity: number;
  hurtDuration: number;
  hurtKnockbackX: number;
  invulnDuration: number;
  body: BodySpec;
  primaryAttack: AttackSpec;
  sprite: SpriteAssetSpec;
  /** The character sheet includes the delivery vehicle. */
  includesDeliveryVehicle?: boolean;
  fallbackPalette: FallbackPalette;
}

export interface ProjectileSpec {
  kind: 'soccer-ball';
  /** Minimum horizontal distance from the player before using the ranged kick. */
  minRangeX: number;
  /** Maximum horizontal distance from the player to fire. */
  maxRangeX: number;
  /** Lane tolerance (Y axis) required to line up the kick. */
  depthTolerance: number;
  /** Horizontal projectile speed in px/s. */
  speedX: number;
  /** Damage dealt to the player on hit. */
  damage: number;
  /** Horizontal knockback applied to the player on hit. */
  knockbackX: number;
  /** Seconds between ranged kicks. */
  cooldown: number;
  /** Hitbox and visual radius in px. */
  radius: number;
  /** Initial height above ground (z axis). */
  launchZ: number;
  /** Initial upward velocity for a kicked arc/bounce. */
  launchVz: number;
}

export interface EnemyDef {
  id: string;
  displayName: string;
  description: string;
  maxHp: number;
  walkSpeedX: number;
  walkSpeedY: number;
  engageDistanceX: number;
  preferredOffsetX: number;
  hurtDuration: number;
  scoreValue: number;
  body: BodySpec;
  primaryAttack: AttackSpec;
  rangedAttack?: ProjectileSpec;
  sprite: SpriteAssetSpec;
  fallbackPalette: FallbackPalette;
}

export interface LevelPalette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  farSkyline: string;
  midBuilding: string;
  midTrim: string;
  midWindow: string;
  midAwning: string;
  midDoor: string;
  sidewalk: string;
  curb: string;
  street: string;
  laneStripe: string;
  foregroundCurb: string;
}

export interface StageLayersSpec {
  skyUrl?: string;
  /** `null` suppresses the image and procedural skyline. */
  farUrl?: string | null;
  /** `null` suppresses both the image and procedural fallback midground. */
  midUrl?: string | null;
  groundUrl?: string;
  /**
   * Draw ground artwork across the full canvas height and extend sky/far
   * backdrop layers behind any transparent openings in the ground art.
   */
  groundFullHeight?: boolean;
}

/**
 * Common stage data shared by every mode: identity, dimensions, start
 * position, presentation layers, music, and character roster. Mode-specific
 * rules live in the `BrawlerLevelDef` / `DeliveryLevelDef` branches.
 */
export interface StageDef {
  id: string;
  displayName: string;
  description: string;
  stageWidth: number;
  playfield: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };
  playerStart: {
    x: number;
    y: number;
  };
  /** Decorative walkers on the sidewalk, separate from combat actors. */
  backgroundWalkers?: readonly BackgroundWalkerDef[];
  /**
   * Character IDs playable in this level. When omitted, every character in
   * the game is available. When present, the list must be non-empty and must
   * reference known characters (validated in tests/content).
   */
  availableCharacterIds?: readonly string[];
  layers: StageLayersSpec;
  musicUrl?: string;
  musicStartSeconds?: number;
  /** Optional video played after the final wave of this level. */
  completionCutsceneUrl?: string;
  fallbackPalette: LevelPalette;
}

export interface BrawlerLevelDef extends StageDef {
  mode: 'brawler';
  /** Crates appear near the player after the specified number of waves. */
  healthCrates?: readonly { id: string; afterWave: number; offsetX: number; y: number }[];
  /** Enemy IDs selected randomly for each wave. */
  enemyPool: readonly string[];
  /** Number of enemies in each wave. */
  waveSizes: readonly number[];
}

export type DeliverySide = 'far' | 'near';
export type RoadLane = 'far' | 'mid' | 'near';

export interface DeliveryTargetConfig {
  id: string;
  x: number;
  side: DeliverySide;
}

export interface TrafficActorConfig {
  id: string;
  x: number;
  lane: RoadLane;
  direction: 1 | -1;
  speed: number;
}

export interface RivalConfig {
  startOffsetX: number;
  /** Absolute speed used when no multiplier is supplied. */
  speed?: number;
  /** Fraction of the selected rider's horizontal speed. */
  speedMultiplier?: number;
  reactionDelay: number;
}

/**
 * Authored per-stage delivery rules (parsed from delivery.yaml in
 * src/content/levels/stageConfig.ts). Stage variants (timed / traffic /
 * race) are data, not sub-modes: the presence of `timerSeconds`, `traffic`,
 * and `rival` selects the active rules.
 */
export interface DeliveryStageConfig {
  /** Countdown in seconds; when present the stage fails at zero. */
  timerSeconds?: number;
  /** Horizontal distance from a target within which a throw can reach it. */
  deliveryWindowX: number;
  /** Seconds between consecutive throws. */
  throwCooldown: number;
  /** Seconds a rider pauses after throwing a paper to an open target. */
  deliveryPauseSeconds?: number;
  /** Finish-line position for traffic/race stages; undefined for timed. */
  finishX?: number;
  targets: readonly DeliveryTargetConfig[];
  traffic?: readonly TrafficActorConfig[];
  rival?: RivalConfig;
}

export interface DeliveryLevelDef extends StageDef {
  mode: 'delivery';
  delivery: DeliveryStageConfig;
}

/**
 * Challenge sub-kind. The claw machine, Donut King, and key chain puzzle
 * are the first three; further sub-kinds are expected to be added in later
 * phases without a new stage mode.
 */
export type ChallengeKind = 'claw-machine' | 'donut-king' | 'key-puzzle';

/** One authored prize in a claw machine cabinet. */
export interface ClawPrizeConfig {
  id: string;
  x: number;
  y: number;
}

/**
 * Authored claw-machine rules (parsed from challenge.yaml in
 * src/content/levels/stageConfig.ts): the cabinet bounds (a sub-region of
 * the playfield the carriage is clamped to), the authored prize set, and
 * the attempt count. Catching any prize wins; exhausting the attempts
 * fails.
 */
export interface ClawMachineConfig {
  bounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };
  prizes: readonly ClawPrizeConfig[];
  attempts: number;
}

/** Who holds the donut: the player, the rival, or neither (resting on the ground). */
export type DonutHolder = 'player' | 'rival' | 'ground';

/**
 * Player snatch reach: the inclusive |dx| / |dy| window (stage units) in
 * which a snatch lands, plus the cooldown between snatch attempts.
 */
export interface DonutKingSnatchConfig {
  rangeX: number;
  rangeY: number;
  cooldown: number;
}

/**
 * Authored rival tuning. Exactly one of `speed` / `speedMultiplier` is set
 * by the parser (both or neither are rejected); `speedMultiplier` scales
 * the selected character's walk speeds, `speed` is an absolute walk speed.
 */
export interface DonutKingRivalConfig {
  startOffsetX: number;
  speed?: number;
  speedMultiplier?: number;
  reactionDelay: number;
  stealCooldown: number;
  keepOutRadius: number;
}

/**
 * Authored Donut King rules (parsed from challenge.yaml in
 * src/content/levels/stageConfig.ts): the cumulative hold target, the
 * player's snatch window, the initial holder, the donut's resting
 * position, and the rival tuning.
 */
export interface DonutKingConfig {
  targetHoldSeconds: number;
  snatch: DonutKingSnatchConfig;
  initialHolder: DonutHolder;
  donutStart: {
    x: number;
    y: number;
  };
  rival: DonutKingRivalConfig;
}

/** One ground key authored on a key chain puzzle stage. */
export interface KeyPuzzleKeyDef {
  id: string;
  x: number;
  y: number;
}

/** One locked crate authored on a key chain puzzle stage. */
export interface KeyPuzzleCrateDef {
  id: string;
  /** Unique lock id (separate namespace entry; drives the wrong-key flash). */
  lockId: string;
  /**
   * Key id required to open this crate. Must be a ground key or the
   * content of another crate (the authored chain).
   */
  requiredKeyId: string;
  /**
   * The single content revealed when the crate opens (a further key or
   * the prize). Validation guarantees exactly one producer per content id.
   */
  contentId: string;
  x: number;
  y: number;
}

/**
 * Authored key chain puzzle rules (parsed from keychain.yaml in
 * src/content/levels/stageConfig.ts): the ground keys, the locked crates
 * and what each reveals, the single prize, and the winning item id, which
 * must equal the prize id. The chain must be solvable from the ground
 * keys (keyChainReachable in src/engine/keyChain.ts).
 */
export interface KeyPuzzleStageConfig {
  keys: readonly KeyPuzzleKeyDef[];
  crates: readonly KeyPuzzleCrateDef[];
  prize: {
    id: string;
  };
  winItemId: string;
}

/**
 * Authored per-stage challenge rules, discriminated by `kind` so later
 * challenge stages add sub-kinds to the union instead of a new mode.
 */
export type ChallengeStageConfig =
  | {
      kind: 'claw-machine';
      clawMachine: ClawMachineConfig;
    }
  | {
      kind: 'donut-king';
      donutKing: DonutKingConfig;
    }
  | {
      kind: 'key-puzzle';
      keyPuzzle: KeyPuzzleStageConfig;
    };

export interface ChallengeLevelDef extends StageDef {
  mode: 'challenge';
  challenge: ChallengeStageConfig;
}

export type LevelDef = BrawlerLevelDef | DeliveryLevelDef | ChallengeLevelDef;

/**
 * Checked narrowing for the brawler branch: throws when the level is not a
 * brawler stage so tests and consumers fail loudly instead of casting.
 */
export function asBrawlerLevel(level: LevelDef): asserts level is BrawlerLevelDef {
  if (level.mode !== 'brawler') {
    throw new Error(
      `Expected a brawler level, found mode "${level.mode}" for level "${level.id}".`,
    );
  }
}

/**
 * Checked narrowing for the challenge branch: throws when the level is not
 * a challenge stage so tests and consumers fail loudly instead of casting.
 */
export function asChallengeLevel(level: LevelDef): asserts level is ChallengeLevelDef {
  if (level.mode !== 'challenge') {
    throw new Error(
      `Expected a challenge level, found mode "${level.mode}" for level "${level.id}".`,
    );
  }
}

export interface BackgroundWalkerDef {
  id: string;
  sheetUrl: string;
  minX: number;
  maxX: number;
  y: number;
  speed: number;
  scale: number;
  phaseSeconds: number;
}

/**
 * A route through one or more stages. A stage may appear in several paths,
 * but only once within a single path (validated in tests/content).
 */
export interface PathDef {
  id: string;
  displayName: string;
  description: string;
  /** Stage IDs in the exact order the path is played. */
  levelIds: readonly string[];
}

export interface GameContent {
  defaultCharacterId: string;
  /**
   * First stage of `defaultPathId`. Kept as the `createGameState()` fallback
   * for callers that start a game without naming a level.
   */
  defaultLevelId: string;
  /**
   * Path shown selected when the menu opens (splash preview, first stage,
   * and the selection reset after a path is completed).
   */
  defaultPathId: string;
  paths: Readonly<Record<string, PathDef>>;
  characters: Readonly<Record<string, CharacterDef>>;
  enemies: Readonly<Record<string, EnemyDef>>;
  levels: Readonly<Record<string, LevelDef>>;
}

export interface AnimationClip {
  row: number;
  frames: number;
  fps: number;
  loop: boolean;
}

export interface AnimationMapDef {
  id: string;
  frameWidth: number;
  frameHeight: number;
  clips: Record<ActorState, AnimationClip>;
}
