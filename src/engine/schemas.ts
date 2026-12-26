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
  fallbackPalette: FallbackPalette;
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
  farUrl?: string;
  /** `null` suppresses both the image and procedural fallback midground. */
  midUrl?: string | null;
  groundUrl?: string;
}

export interface LevelDef {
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
  /** Crates appear near the player after the specified number of waves. */
  healthCrates?: readonly { id: string; afterWave: number; offsetX: number; y: number }[];
  /** Decorative walkers on the sidewalk, separate from combat actors. */
  backgroundWalkers?: readonly BackgroundWalkerDef[];
  /** Enemy IDs selected randomly for each wave. */
  enemyPool: readonly string[];
  /** Number of enemies in each wave. */
  waveSizes: readonly number[];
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

export interface GameContent {
  defaultCharacterId: string;
  defaultLevelId: string;
  stageOrder: readonly string[];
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
