import {
  boxesOverlap2D5,
  getEnemyAttackBox,
  getEnemyHurtBox,
  getPlayerAttackBox,
  getPlayerHurtBox,
} from './combat';
import { updateClawMachine } from './clawMachine';
import { createDonutKingState, updateDonutKing } from './donutKing';
import { createKeyPuzzleState, updateKeyPuzzle } from './keyChain';
import {
  COMBAT_FEEL,
  ENEMY_CONFIG,
  GRAVITY,
  PLAYER_CONFIG,
  PLAYFIELD,
  STAGE_WIDTH,
  VIRTUAL_WIDTH,
} from './constants';
import { laneCenterForLane, RIVAL_MAX_LATERAL_SPEED, updateDelivery } from './delivery';
import { getHealthCrateBox, HEALTH_CRATE_HITS, hitHealthCrate } from './healthCrates';
import { getCharacterDef, getEnemyDef, getLevelDef } from './registry';
import { asBrawlerLevel } from './schemas';
import type { BrawlerLevelDef, CharacterDef, EnemyDef, GameContent, LevelDef } from './schemas';
import type {
  BrawlerGameState,
  ChallengeGameState,
  DeliveryGameState,
  Enemy,
  EnemyProjectile,
  GameState,
  InputFrame,
  Player,
  TrafficColor,
} from './types';

const WAVE_ADVANCE_DISTANCE = 32;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

const DEFAULT_FALLBACK_CHARACTER: CharacterDef = {
  id: 'default-hero',
  displayName: 'Hero',
  description: 'Default fallback hero definition.',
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
  sprite: {
    sheetUrl: '',
    animationMap: 'standard64',
    frameWidth: 64,
    frameHeight: 64,
    anchorX: 32,
    anchorY: 60,
  },
  fallbackPalette: {
    torso: '#f2c12e',
    legs: '#294e87',
    skin: '#f0c29e',
    accent: '#e63946',
  },
};

const DEFAULT_FALLBACK_ENEMY: EnemyDef = {
  id: 'brawler',
  displayName: 'Brawler',
  description: 'Default fallback enemy definition.',
  maxHp: ENEMY_CONFIG.maxHp,
  walkSpeedX: ENEMY_CONFIG.walkSpeedX,
  walkSpeedY: ENEMY_CONFIG.walkSpeedY,
  engageDistanceX: 260,
  preferredOffsetX: 28,
  hurtDuration: ENEMY_CONFIG.hurtDuration,
  scoreValue: ENEMY_CONFIG.scoreValue,
  body: {
    width: ENEMY_CONFIG.bodyWidth,
    height: ENEMY_CONFIG.bodyHeight,
    depth: ENEMY_CONFIG.depth,
  },
  primaryAttack: {
    duration: ENEMY_CONFIG.attackDuration,
    activeStart: ENEMY_CONFIG.attackActiveStart,
    activeEnd: ENEMY_CONFIG.attackActiveEnd,
    cooldown: ENEMY_CONFIG.attackCooldown,
    damage: ENEMY_CONFIG.attackDamage,
    rangeX: ENEMY_CONFIG.attackRangeX,
    hitboxHeight: 16,
    depthTolerance: ENEMY_CONFIG.attackDepthTolerance,
    knockbackX: PLAYER_CONFIG.hurtKnockbackX,
  },
  sprite: {
    sheetUrl: '',
    animationMap: 'standard64',
    frameWidth: 64,
    frameHeight: 64,
    anchorX: 32,
    anchorY: 60,
  },
  fallbackPalette: {
    torso: '#9b3fbf',
    legs: '#2d2d3a',
    skin: '#d6b097',
    accent: '#141418',
  },
};

const DEFAULT_FALLBACK_LEVEL: BrawlerLevelDef = {
  id: 'default-stage',
  displayName: 'Default Street',
  description: 'Default fallback level.',
  mode: 'brawler',
  stageWidth: STAGE_WIDTH,
  playfield: { ...PLAYFIELD },
  playerStart: { x: 68, y: 174 },
  enemyPool: ['brawler'],
  waveSizes: [2],
  layers: {},
  fallbackPalette: {
    skyTop: '#1c1842',
    skyMid: '#47285d',
    skyBottom: '#c85a3b',
    farSkyline: '#261e4b',
    midBuilding: '#6f3e3b',
    midTrim: '#4e292b',
    midWindow: '#f2c96b',
    midAwning: '#d94d42',
    midDoor: '#2b5f8e',
    sidewalk: '#9aa0a6',
    curb: '#676d74',
    street: '#3b3f47',
    laneStripe: '#e7c64d',
    foregroundCurb: '#24272c',
  },
};

export interface CreateGameStateOptions {
  characterId?: string;
  levelId?: string;
  randomSeed?: number;
}

function createPlayer(def: CharacterDef, x: number, y: number): Player {
  return {
    id: 'player-1',
    characterId: def.id,
    x,
    y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    facing: 1,
    hp: def.maxHp,
    maxHp: def.maxHp,
    state: 'idle',
    stateTimer: 0,
    attackCooldown: 0,
    attackHasHit: false,
    invulnTimer: 0,
    animTime: 0,
  };
}

function createEnemy(id: string, def: EnemyDef, waveIndex: number, x: number, y: number): Enemy {
  return {
    id,
    kind: def.id,
    waveIndex,
    x,
    y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    facing: -1,
    hp: def.maxHp,
    maxHp: def.maxHp,
    state: 'idle',
    stateTimer: 0,
    attackCooldown: 0.4,
    rangedAttackCooldown: def.rangedAttack ? def.rangedAttack.cooldown * 0.6 : 0,
    attackHasHit: false,
    animTime: 0,
  };
}

function resolveCharacter(content: GameContent | undefined, characterId: string): CharacterDef {
  return content ? getCharacterDef(content, characterId) : DEFAULT_FALLBACK_CHARACTER;
}

function resolveEnemy(content: GameContent | undefined, enemyId: string): EnemyDef {
  return content ? getEnemyDef(content, enemyId) : DEFAULT_FALLBACK_ENEMY;
}

function resolveLevel(content: GameContent | undefined, levelId: string): LevelDef {
  return content ? getLevelDef(content, levelId) : DEFAULT_FALLBACK_LEVEL;
}

export function createGameState(
  content?: GameContent,
  options: CreateGameStateOptions = {},
): GameState {
  const level = content
    ? resolveLevel(content, options.levelId ?? content.defaultLevelId)
    : DEFAULT_FALLBACK_LEVEL;
  const character = content
    ? resolveCharacter(content, options.characterId ?? content.defaultCharacterId)
    : DEFAULT_FALLBACK_CHARACTER;

  const seed = (options.randomSeed ?? 1) >>> 0;

  if (level.mode === 'brawler') {
    const state: BrawlerGameState = {
      tick: 0,
      elapsed: 0,
      paused: false,
      levelId: level.id,
      stageWidth: level.stageWidth,
      playfield: { ...level.playfield },
      cameraX: 0,
      score: 0,
      mode: 'brawler',
      combatHitCount: 0,
      healthPickupCount: 0,
      waveIndex: 0,
      waveCount: level.waveSizes.length,
      randomState: seed === 0 ? 0x6d2b79f5 : seed,
      remainingEnemyIds: [],
      awaitingWaveAdvance: false,
      waveAdvanceX: 0,
      stageCleared: false,
      hitstopTimer: 0,
      shakeTimer: 0,
      shakeIntensity: 0,
      player: createPlayer(character, level.playerStart.x, level.playerStart.y),
      enemies: [],
      projectiles: [],
      nextProjectileId: 1,
      healthCrates: [],
    };

    spawnHealthCrates(state, level, 0);
    state.enemies = createWaveEnemies(state, level, content, 0);
    return state;
  }

  if (level.mode === 'challenge') {
    const kind = level.challenge.kind;
    if (kind === 'donut-king') {
      const state: ChallengeGameState = {
        tick: 0,
        elapsed: 0,
        paused: false,
        levelId: level.id,
        stageWidth: level.stageWidth,
        playfield: { ...level.playfield },
        cameraX: 0,
        score: 0,
        mode: 'challenge',
        randomState: seed === 0 ? 0x6d2b79f5 : seed,
        hitstopTimer: 0,
        shakeTimer: 0,
        shakeIntensity: 0,
        player: createPlayer(character, level.playerStart.x, level.playerStart.y),
        challenge: createDonutKingState(content, level, character),
      };
      return state;
    }
    if (kind === 'key-puzzle') {
      const state: ChallengeGameState = {
        tick: 0,
        elapsed: 0,
        paused: false,
        levelId: level.id,
        stageWidth: level.stageWidth,
        playfield: { ...level.playfield },
        cameraX: 0,
        score: 0,
        mode: 'challenge',
        randomState: seed === 0 ? 0x6d2b79f5 : seed,
        hitstopTimer: 0,
        shakeTimer: 0,
        shakeIntensity: 0,
        player: createPlayer(character, level.playerStart.x, level.playerStart.y),
        challenge: createKeyPuzzleState(level.challenge.keyPuzzle),
      };
      return state;
    }
    if (kind !== 'claw-machine') {
      throw new Error(`Unsupported challenge kind "${kind}" in level "${level.id}".`);
    }
    const config = level.challenge.clawMachine;
    const state: ChallengeGameState = {
      tick: 0,
      elapsed: 0,
      paused: false,
      levelId: level.id,
      stageWidth: level.stageWidth,
      playfield: { ...level.playfield },
      cameraX: 0,
      score: 0,
      mode: 'challenge',
      randomState: seed === 0 ? 0x6d2b79f5 : seed,
      hitstopTimer: 0,
      shakeTimer: 0,
      shakeIntensity: 0,
      player: createPlayer(character, level.playerStart.x, level.playerStart.y),
      challenge: {
        kind: level.challenge.kind,
        bounds: { ...config.bounds },
        attemptsTotal: config.attempts,
        attemptsUsed: 0,
        prizes: config.prizes.map((prize) => ({
          id: prize.id,
          x: prize.x,
          y: prize.y,
          caught: false,
        })),
        caughtPrizeId: null,
        phase: 'ready',
        phaseTimer: 0,
        outcome: undefined,
      },
    };
    return state;
  }

  const state: DeliveryGameState = {
    tick: 0,
    elapsed: 0,
    paused: false,
    levelId: level.id,
    stageWidth: level.stageWidth,
    playfield: { ...level.playfield },
    cameraX: 0,
    score: 0,
    mode: 'delivery',
    randomState: seed === 0 ? 0x6d2b79f5 : seed,
    hitstopTimer: 0,
    shakeTimer: 0,
    shakeIntensity: 0,
    player: createPlayer(character, level.playerStart.x, level.playerStart.y),
    delivery: {
      timerSeconds: level.delivery.timerSeconds,
      finishX: level.delivery.finishX,
      targets: level.delivery.targets.map((target) => ({
        id: target.id,
        x: target.x,
        side: target.side,
        owner: 'open' as const,
      })),
      papers: [],
      traffic: (level.delivery.traffic ?? []).map((actor, index) => {
        // Mix the run seed and actor index without consuming gameplay randomness.
        let value = (seed ^ Math.imul(index + 1, 0x9e3779b9)) >>> 0;
        value = Math.imul(value ^ (value >>> 16), 0x85ebca6b) >>> 0;
        value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35) >>> 0;
        value = (value ^ (value >>> 16)) >>> 0;
        const colors: readonly TrafficColor[] = ['red', 'blue', 'white'];
        return {
          ...actor,
          color: colors[value % colors.length]!,
          y: laneCenterForLane(level.playfield, actor.lane),
          collisionCooldown: 0,
        };
      }),
      // Race stages: one rival spawns `startOffsetX` behind (or ahead of)
      // the player, in the player's starting lane, with the stage's rival
      // tuning snapshotted on the state. `reactionTimer` starts at the
      // full delay, so the rival's first decision is not instant.
      rivals: level.delivery.rival
        ? [
            {
              id: 'rival',
              characterId:
                level.availableCharacterIds?.find(
                  (id) => id !== character.id && !!content?.characters[id],
                ) ?? null,
              x: clamp(
                level.playerStart.x + level.delivery.rival.startOffsetX,
                level.playfield.minX,
                level.playfield.maxX,
              ),
              y: level.playerStart.y,
              z: 0,
              facing: 1,
              state: 'idle',
              targetId: null,
              reactionTimer: level.delivery.rival.reactionDelay,
              throwCooldown: 0,
              animTime: 0,
              speed:
                level.delivery.rival.speedMultiplier !== undefined
                  ? character.walkSpeedX * level.delivery.rival.speedMultiplier
                  : (level.delivery.rival.speed ?? character.walkSpeedX),
              lateralSpeed:
                level.delivery.rival.speedMultiplier !== undefined
                  ? character.walkSpeedY * level.delivery.rival.speedMultiplier
                  : RIVAL_MAX_LATERAL_SPEED,
              reactionDelay: level.delivery.rival.reactionDelay,
              deliveryPauseTimer: 0,
            },
          ]
        : [],
      playerDeliveries: 0,
      rivalDeliveries: 0,
      throwCooldown: 0,
      deliveryPauseTimer: 0,
      slowdownTimer: 0,
      outcome: undefined,
    },
  };
  return state;
}

function spawnHealthCrates(
  state: BrawlerGameState,
  level: BrawlerLevelDef,
  completedWaves: number,
): void {
  for (const crate of level.healthCrates ?? []) {
    if (crate.afterWave !== completedWaves) continue;
    state.healthCrates.push({
      id: crate.id,
      x: clamp(state.player.x + crate.offsetX, state.playfield.minX, state.playfield.maxX),
      y: clamp(crate.y, state.playfield.minY, state.playfield.maxY),
      hitsRemaining: HEALTH_CRATE_HITS,
      revealTimer: 0,
    });
  }
}

function damageHealthCrate(
  state: BrawlerGameState,
  crate: BrawlerGameState['healthCrates'][number],
  recipient: { hp: number; maxHp: number },
): void {
  const previousHp = recipient.hp;
  if (hitHealthCrate(crate, recipient) && recipient.hp > previousHp) {
    state.healthPickupCount += 1;
  }
}

function nextRandom(state: GameState): number {
  let value = state.randomState;
  value ^= value << 13;
  value ^= value >>> 17;
  value ^= value << 5;
  state.randomState = value >>> 0;
  return state.randomState / 0x1_0000_0000;
}

/** Draw each enemy type once per shuffled pool before repeating it. */
function nextEnemyId(state: BrawlerGameState, pool: readonly string[]): string {
  if (state.remainingEnemyIds.length === 0) {
    state.remainingEnemyIds = [...pool];
    for (let i = state.remainingEnemyIds.length - 1; i > 0; i -= 1) {
      const j = Math.floor(nextRandom(state) * (i + 1));
      const current = state.remainingEnemyIds[i]!;
      state.remainingEnemyIds[i] = state.remainingEnemyIds[j]!;
      state.remainingEnemyIds[j] = current;
    }
  }
  return state.remainingEnemyIds.pop()!;
}

function createWaveEnemies(
  state: BrawlerGameState,
  level: BrawlerLevelDef,
  content: GameContent | undefined,
  waveIndex: number,
): Enemy[] {
  const count = level.waveSizes[waveIndex] ?? 0;
  const span = Math.min(
    Math.max(0, count - 1) * 48,
    level.playfield.maxX - level.playfield.minX - 40,
  );
  const minCenter = level.playfield.minX + 20 + span / 2;
  const maxCenter = level.playfield.maxX - 20 - span / 2;
  const centerX = clamp(state.player.x + 170, minCenter, maxCenter);
  const startX = centerX - span / 2;
  const laneRange = level.playfield.maxY - level.playfield.minY;

  return Array.from({ length: count }, (_, index) => {
    const enemyId = nextEnemyId(state, level.enemyPool);
    const x = count === 1 ? centerX : startX + (span * index) / (count - 1);
    const y = level.playfield.minY + nextRandom(state) * laneRange;
    const id = `${level.id}-wave-${waveIndex + 1}-enemy-${index + 1}`;
    return createEnemy(id, resolveEnemy(content, enemyId), waveIndex, x, y);
  });
}

function triggerShake(state: BrawlerGameState, intensity: number): void {
  state.shakeIntensity = Math.max(state.shakeIntensity, intensity);
  state.shakeTimer = Math.max(state.shakeTimer, 0.14);
}

function updatePlayer(
  player: Player,
  def: CharacterDef,
  playfield: GameState['playfield'],
  input: InputFrame,
  dt: number,
): void {
  player.animTime += dt;
  player.attackCooldown = Math.max(0, player.attackCooldown - dt);
  player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  player.stateTimer += dt;

  if (player.state === 'defeated') {
    player.vx = 0;
    player.vy = 0;
    return;
  }

  if (player.state === 'hurt') {
    player.x += player.vx * dt;
    player.vx *= 0.85;
    if (player.stateTimer >= def.hurtDuration) {
      player.state = player.z > 0 ? 'jump' : 'idle';
      player.stateTimer = 0;
      player.vx = 0;
    }
  } else if (player.state === 'attack') {
    player.vx = 0;
    player.vy = 0;
    if (player.stateTimer >= def.primaryAttack.duration) {
      player.state = player.z > 0 ? 'jump' : 'idle';
      player.stateTimer = 0;
      player.attackCooldown = def.primaryAttack.cooldown;
      player.attackHasHit = false;
    }
  } else {
    const moveMagnitude = Math.hypot(input.moveX, input.moveY);
    const normX = moveMagnitude > 1 ? input.moveX / moveMagnitude : input.moveX;
    const normY = moveMagnitude > 1 ? input.moveY / moveMagnitude : input.moveY;

    player.vx = normX * def.walkSpeedX;
    player.vy = normY * def.walkSpeedY;

    if (normX > 0.05) player.facing = 1;
    if (normX < -0.05) player.facing = -1;

    player.x += player.vx * dt;
    player.y += player.vy * dt;

    if (input.attackPressed && player.attackCooldown <= 0) {
      player.state = 'attack';
      player.stateTimer = 0;
      player.attackHasHit = false;
      player.vx = 0;
      player.vy = 0;
    } else if (input.jumpPressed && player.z === 0) {
      player.vz = def.jumpVelocity;
      player.state = 'jump';
      player.stateTimer = 0;
    } else if (player.z === 0) {
      player.state = moveMagnitude > 0.05 ? 'walk' : 'idle';
    }
  }

  // Vertical jump physics (z axis)
  if (player.z > 0 || player.vz > 0) {
    player.z += player.vz * dt;
    player.vz -= GRAVITY * dt;
    if (player.z <= 0) {
      player.z = 0;
      player.vz = 0;
      if (player.state === 'jump') {
        player.state = 'idle';
        player.stateTimer = 0;
      }
    }
  }

  player.x = clamp(player.x, playfield.minX, playfield.maxX);
  player.y = clamp(player.y, playfield.minY, playfield.maxY);
}

function spawnEnemyProjectile(
  state: BrawlerGameState,
  enemy: Enemy,
  spec: NonNullable<EnemyDef['rangedAttack']>,
): void {
  const projectile: EnemyProjectile = {
    id: `proj-${state.nextProjectileId}`,
    kind: spec.kind,
    x: enemy.x + enemy.facing * 16,
    y: enemy.y,
    z: spec.launchZ,
    vx: enemy.facing * spec.speedX,
    vz: spec.launchVz,
    radius: spec.radius,
    damage: spec.damage,
    knockbackX: spec.knockbackX,
    spin: 0,
  };
  state.nextProjectileId += 1;
  state.projectiles.push(projectile);
}

function updateEnemyProjectiles(
  state: BrawlerGameState,
  playerDef: CharacterDef,
  dt: number,
): void {
  const { player } = state;
  const playerHurtBox = getPlayerHurtBox(player, playerDef.body);
  const kept: EnemyProjectile[] = [];

  for (const proj of state.projectiles) {
    proj.x += proj.vx * dt;
    proj.spin += Math.sign(proj.vx || 1) * dt * 10;

    proj.z += proj.vz * dt;
    proj.vz -= GRAVITY * dt;
    if (proj.z <= 0) {
      proj.z = 0;
      proj.vz = Math.abs(proj.vz) > 40 ? Math.abs(proj.vz) * 0.55 : 0;
    }

    if (proj.x < -proj.radius || proj.x > state.stageWidth + proj.radius) {
      continue;
    }

    const projBox = {
      x: proj.x,
      y: proj.y,
      z: proj.z,
      width: proj.radius * 2,
      height: proj.radius * 2,
      depth: proj.radius + 4,
    };

    if (
      player.state !== 'defeated' &&
      player.invulnTimer <= 0 &&
      boxesOverlap2D5(projBox, playerHurtBox)
    ) {
      player.hp = Math.max(0, player.hp - proj.damage);
      player.stateTimer = 0;
      player.invulnTimer = playerDef.invulnDuration;
      player.vx = Math.sign(proj.vx || 1) * proj.knockbackX;
      player.state = player.hp <= 0 ? 'defeated' : 'hurt';

      state.combatHitCount += 1;
      state.hitstopTimer = COMBAT_FEEL.hitstopDuration;
      triggerShake(state, COMBAT_FEEL.hitShakeIntensity);
      continue;
    }

    kept.push(proj);
  }

  state.projectiles = kept;
}

function updateEnemy(
  state: BrawlerGameState,
  enemy: Enemy,
  def: EnemyDef,
  player: Player,
  playfield: GameState['playfield'],
  dt: number,
): void {
  enemy.animTime += dt;
  enemy.attackCooldown = Math.max(0, enemy.attackCooldown - dt);
  enemy.rangedAttackCooldown = Math.max(0, enemy.rangedAttackCooldown - dt);
  enemy.stateTimer += dt;

  if (enemy.state === 'defeated') {
    return;
  }

  if (enemy.state === 'hurt') {
    enemy.x += enemy.vx * dt;
    enemy.vx *= 0.84;
    if (enemy.stateTimer >= def.hurtDuration) {
      enemy.state = 'idle';
      enemy.stateTimer = 0;
      enemy.vx = 0;
    }
    enemy.x = clamp(enemy.x, playfield.minX, playfield.maxX);
    enemy.y = clamp(enemy.y, playfield.minY, playfield.maxY);
    return;
  }

  if (enemy.state === 'attack') {
    enemy.vx = 0;
    enemy.vy = 0;
    if (enemy.stateTimer >= def.primaryAttack.duration) {
      enemy.state = 'idle';
      enemy.stateTimer = 0;
      enemy.attackCooldown = def.primaryAttack.cooldown;
      enemy.attackHasHit = false;
    }
    return;
  }

  if (player.state === 'defeated') {
    enemy.state = 'idle';
    return;
  }

  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  if (absX > def.engageDistanceX) {
    enemy.state = 'idle';
    return;
  }

  enemy.facing = dx >= 0 ? 1 : -1;

  const targetOffsetX = enemy.facing * -def.preferredOffsetX;
  const desiredDx = player.x + targetOffsetX - enemy.x;
  const inStrikeRange =
    absX <= def.primaryAttack.rangeX + def.body.width && absY <= def.primaryAttack.depthTolerance;

  if (inStrikeRange && enemy.attackCooldown <= 0) {
    enemy.state = 'attack';
    enemy.stateTimer = 0;
    enemy.attackHasHit = false;
    return;
  }

  const ranged = def.rangedAttack;
  if (
    ranged &&
    enemy.rangedAttackCooldown <= 0 &&
    absX >= ranged.minRangeX &&
    absX <= ranged.maxRangeX &&
    absY <= ranged.depthTolerance
  ) {
    enemy.state = 'attack';
    enemy.stateTimer = 0;
    enemy.attackHasHit = true;
    enemy.rangedAttackCooldown = ranged.cooldown;
    spawnEnemyProjectile(state, enemy, ranged);
    return;
  }

  let moveX = 0;
  let moveY = 0;

  if (Math.abs(desiredDx) > 4) {
    moveX = Math.sign(desiredDx) * def.walkSpeedX;
  }
  if (absY > 4) {
    moveY = Math.sign(dy) * def.walkSpeedY;
  }

  enemy.x += moveX * dt;
  enemy.y += moveY * dt;
  enemy.state = moveX !== 0 || moveY !== 0 ? 'walk' : 'idle';

  enemy.x = clamp(enemy.x, playfield.minX, playfield.maxX);
  enemy.y = clamp(enemy.y, playfield.minY, playfield.maxY);
}

function resolveCombat(
  state: BrawlerGameState,
  playerDef: CharacterDef,
  content: GameContent | undefined,
): void {
  const { player, enemies } = state;

  const playerAttackBox = getPlayerAttackBox(player, playerDef.body, playerDef.primaryAttack);
  if (playerAttackBox && !player.attackHasHit) {
    const crate = state.healthCrates
      .filter(
        (item) =>
          item.hitsRemaining > 0 && boxesOverlap2D5(playerAttackBox, getHealthCrateBox(item)),
      )
      .sort((a, b) => Math.abs(a.x - player.x) - Math.abs(b.x - player.x))[0];
    const targets =
      playerDef.primaryAttack.targeting === 'first-in-line'
        ? enemies
            .filter((enemy) => (enemy.x - player.x) * player.facing > 0)
            .sort((a, b) => (a.x - b.x) * player.facing)
        : enemies;
    for (const enemy of targets) {
      if (enemy.state === 'defeated') continue;
      const enemyDef = resolveEnemy(content, enemy.kind);
      if (boxesOverlap2D5(playerAttackBox, getEnemyHurtBox(enemy, enemyDef.body))) {
        if (crate && Math.abs(crate.x - player.x) < Math.abs(enemy.x - player.x)) break;
        enemy.hp = Math.max(0, enemy.hp - playerDef.primaryAttack.damage);
        enemy.attackHasHit = false;
        enemy.stateTimer = 0;
        enemy.vx = player.facing * playerDef.primaryAttack.knockbackX;

        if (enemy.hp <= 0) {
          enemy.state = 'defeated';
          state.score += enemyDef.scoreValue;
        } else {
          enemy.state = 'hurt';
        }

        player.attackHasHit = true;
        state.combatHitCount += 1;
        state.hitstopTimer = COMBAT_FEEL.hitstopDuration;
        triggerShake(state, COMBAT_FEEL.hitShakeIntensity);
        break;
      }
    }
    if (crate && !player.attackHasHit) {
      damageHealthCrate(state, crate, player);
      player.attackHasHit = true;
      state.combatHitCount += 1;
      state.hitstopTimer = COMBAT_FEEL.hitstopDuration;
      triggerShake(state, COMBAT_FEEL.hitShakeIntensity);
    }
  }

  const playerHurtBox = getPlayerHurtBox(player, playerDef.body);
  for (const enemy of enemies) {
    if (enemy.state === 'defeated' || enemy.attackHasHit) continue;
    const enemyDef = resolveEnemy(content, enemy.kind);
    const attackBox = getEnemyAttackBox(enemy, enemyDef.body, enemyDef.primaryAttack);
    if (
      attackBox &&
      player.state !== 'defeated' &&
      player.invulnTimer <= 0 &&
      boxesOverlap2D5(attackBox, playerHurtBox)
    ) {
      player.hp = Math.max(0, player.hp - enemyDef.primaryAttack.damage);
      player.stateTimer = 0;
      player.invulnTimer = playerDef.invulnDuration;
      player.vx = enemy.facing * enemyDef.primaryAttack.knockbackX;
      player.state = player.hp <= 0 ? 'defeated' : 'hurt';

      enemy.attackHasHit = true;
      state.combatHitCount += 1;
      state.hitstopTimer = COMBAT_FEEL.hitstopDuration;
      triggerShake(state, COMBAT_FEEL.hitShakeIntensity);
      continue;
    }
    if (attackBox) {
      const crate = state.healthCrates.find(
        (item) => item.hitsRemaining > 0 && boxesOverlap2D5(attackBox, getHealthCrateBox(item)),
      );
      if (crate) {
        damageHealthCrate(state, crate, enemy);
        enemy.attackHasHit = true;
        state.combatHitCount += 1;
        state.hitstopTimer = COMBAT_FEEL.hitstopDuration;
        triggerShake(state, COMBAT_FEEL.hitShakeIntensity);
      }
    }
  }
}

function updateCamera(state: GameState): void {
  const targetCameraX = state.player.x - VIRTUAL_WIDTH * 0.38;
  const maxCameraX = Math.max(0, state.stageWidth - VIRTUAL_WIDTH);
  const clamped = clamp(targetCameraX, 0, maxCameraX);
  state.cameraX += (clamped - state.cameraX) * 0.14;
}

function advanceWaveIfCleared(state: BrawlerGameState, content: GameContent | undefined): void {
  if (state.stageCleared) return;

  const currentWaveEnemies = state.enemies.filter((enemy) => enemy.waveIndex === state.waveIndex);
  if (!state.awaitingWaveAdvance) {
    if (
      currentWaveEnemies.length === 0 ||
      currentWaveEnemies.some((enemy) => enemy.state !== 'defeated')
    ) {
      return;
    }

    state.awaitingWaveAdvance = true;
    state.waveAdvanceX = Math.min(state.player.x + WAVE_ADVANCE_DISTANCE, state.playfield.maxX);
  }

  if (state.player.x < state.waveAdvanceX) return;

  const nextWaveIndex = state.waveIndex + 1;
  if (nextWaveIndex >= state.waveCount) {
    state.stageCleared = true;
    return;
  }

  state.waveIndex = nextWaveIndex;
  state.awaitingWaveAdvance = false;
  const level = resolveLevel(content, state.levelId);
  asBrawlerLevel(level);
  spawnHealthCrates(state, level, nextWaveIndex);
  state.enemies.push(...createWaveEnemies(state, level, content, nextWaveIndex));
}

export function stepSimulation(
  state: GameState,
  input: InputFrame,
  dt: number,
  content?: GameContent,
): void {
  if (input.pausePressed) {
    state.paused = !state.paused;
  }

  if (state.paused) {
    return;
  }

  state.tick += 1;
  state.elapsed += dt;
  if (state.mode === 'brawler') {
    for (const crate of state.healthCrates) {
      crate.revealTimer = Math.max(0, crate.revealTimer - dt);
    }
  }

  if (state.shakeTimer > 0) {
    state.shakeTimer = Math.max(0, state.shakeTimer - dt);
    state.shakeIntensity = Math.max(0, state.shakeIntensity - COMBAT_FEEL.shakeDecay * dt);
  }

  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return;
  }

  if (state.mode === 'brawler') {
    const playerDef = resolveCharacter(content, state.player.characterId);
    updatePlayer(state.player, playerDef, state.playfield, input, dt);

    for (const enemy of state.enemies) {
      updateEnemy(
        state,
        enemy,
        resolveEnemy(content, enemy.kind),
        state.player,
        state.playfield,
        dt,
      );
    }

    resolveCombat(state, playerDef, content);
    updateEnemyProjectiles(state, playerDef, dt);
    advanceWaveIfCleared(state, content);
  } else if (state.mode === 'delivery') {
    updateDelivery(state, input, dt, content);
  } else if (state.challenge.kind === 'donut-king') {
    updateDonutKing(state, input, dt, content);
  } else if (state.challenge.kind === 'key-puzzle') {
    if (state.challenge.outcome === undefined) {
      const playerDef = resolveCharacter(content, state.player.characterId);
      updatePlayer(state.player, playerDef, state.playfield, input, dt);
    }
    updateKeyPuzzle(state, input, dt);
  } else {
    updateClawMachine(state, input, dt, content);
  }
  updateCamera(state);
}
