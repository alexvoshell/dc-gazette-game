import {
  boxesOverlap2D5,
  getEnemyAttackBox,
  getEnemyHurtBox,
  getPlayerAttackBox,
  getPlayerHurtBox,
} from './combat';
import {
  COMBAT_FEEL,
  ENEMY_CONFIG,
  GRAVITY,
  PLAYER_CONFIG,
  PLAYFIELD,
  STAGE_WIDTH,
  VIRTUAL_WIDTH,
} from './constants';
import type { Enemy, GameState, InputFrame, Player } from './types';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function createPlayer(): Player {
  return {
    id: 'player-1',
    x: 68,
    y: 174,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    facing: 1,
    hp: PLAYER_CONFIG.maxHp,
    maxHp: PLAYER_CONFIG.maxHp,
    state: 'idle',
    stateTimer: 0,
    attackCooldown: 0,
    attackHasHit: false,
    invulnTimer: 0,
    animTime: 0,
  };
}

function createEnemy(id: string, x: number, y: number): Enemy {
  return {
    id,
    kind: 'brawler',
    x,
    y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    facing: -1,
    hp: ENEMY_CONFIG.maxHp,
    maxHp: ENEMY_CONFIG.maxHp,
    state: 'idle',
    stateTimer: 0,
    attackCooldown: 0.4,
    attackHasHit: false,
    animTime: 0,
  };
}

export function createGameState(): GameState {
  return {
    tick: 0,
    elapsed: 0,
    paused: false,
    stageWidth: STAGE_WIDTH,
    cameraX: 0,
    score: 0,
    hitstopTimer: 0,
    shakeTimer: 0,
    shakeIntensity: 0,
    player: createPlayer(),
    enemies: [
      createEnemy('enemy-1', 210, 166),
      createEnemy('enemy-2', 265, 192),
      createEnemy('enemy-3', 420, 160),
      createEnemy('enemy-4', 520, 186),
    ],
  };
}

function triggerShake(state: GameState, intensity: number): void {
  state.shakeIntensity = Math.max(state.shakeIntensity, intensity);
  state.shakeTimer = Math.max(state.shakeTimer, 0.14);
}

function updatePlayer(player: Player, input: InputFrame, dt: number): void {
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
    if (player.stateTimer >= PLAYER_CONFIG.hurtDuration) {
      player.state = player.z > 0 ? 'jump' : 'idle';
      player.stateTimer = 0;
      player.vx = 0;
    }
  } else if (player.state === 'attack') {
    player.vx = 0;
    player.vy = 0;
    if (player.stateTimer >= PLAYER_CONFIG.attackDuration) {
      player.state = player.z > 0 ? 'jump' : 'idle';
      player.stateTimer = 0;
      player.attackCooldown = PLAYER_CONFIG.attackCooldown;
      player.attackHasHit = false;
    }
  } else {
    const moveMagnitude = Math.hypot(input.moveX, input.moveY);
    const normX = moveMagnitude > 1 ? input.moveX / moveMagnitude : input.moveX;
    const normY = moveMagnitude > 1 ? input.moveY / moveMagnitude : input.moveY;

    player.vx = normX * PLAYER_CONFIG.walkSpeedX;
    player.vy = normY * PLAYER_CONFIG.walkSpeedY;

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
      player.vz = PLAYER_CONFIG.jumpVelocity;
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

  player.x = clamp(player.x, PLAYFIELD.minX, PLAYFIELD.maxX);
  player.y = clamp(player.y, PLAYFIELD.minY, PLAYFIELD.maxY);
}

function updateEnemy(enemy: Enemy, player: Player, dt: number): void {
  enemy.animTime += dt;
  enemy.attackCooldown = Math.max(0, enemy.attackCooldown - dt);
  enemy.stateTimer += dt;

  if (enemy.state === 'defeated') {
    return;
  }

  if (enemy.state === 'hurt') {
    enemy.x += enemy.vx * dt;
    enemy.vx *= 0.84;
    if (enemy.stateTimer >= ENEMY_CONFIG.hurtDuration) {
      enemy.state = 'idle';
      enemy.stateTimer = 0;
      enemy.vx = 0;
    }
    enemy.x = clamp(enemy.x, PLAYFIELD.minX, PLAYFIELD.maxX);
    enemy.y = clamp(enemy.y, PLAYFIELD.minY, PLAYFIELD.maxY);
    return;
  }

  if (enemy.state === 'attack') {
    enemy.vx = 0;
    enemy.vy = 0;
    if (enemy.stateTimer >= ENEMY_CONFIG.attackDuration) {
      enemy.state = 'idle';
      enemy.stateTimer = 0;
      enemy.attackCooldown = ENEMY_CONFIG.attackCooldown;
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

  // Only engage once the enemy is reasonably close to the player
  if (absX > 260) {
    enemy.state = 'idle';
    return;
  }

  enemy.facing = dx >= 0 ? 1 : -1;

  const targetOffsetX = enemy.facing * -28;
  const desiredDx = player.x + targetOffsetX - enemy.x;
  const inStrikeRange =
    absX <= ENEMY_CONFIG.attackRangeX + ENEMY_CONFIG.bodyWidth &&
    absY <= ENEMY_CONFIG.attackDepthTolerance;

  if (inStrikeRange && enemy.attackCooldown <= 0) {
    enemy.state = 'attack';
    enemy.stateTimer = 0;
    enemy.attackHasHit = false;
    return;
  }

  let moveX = 0;
  let moveY = 0;

  if (Math.abs(desiredDx) > 4) {
    moveX = Math.sign(desiredDx) * ENEMY_CONFIG.walkSpeedX;
  }
  if (absY > 4) {
    moveY = Math.sign(dy) * ENEMY_CONFIG.walkSpeedY;
  }

  enemy.x += moveX * dt;
  enemy.y += moveY * dt;
  enemy.state = moveX !== 0 || moveY !== 0 ? 'walk' : 'idle';

  enemy.x = clamp(enemy.x, PLAYFIELD.minX, PLAYFIELD.maxX);
  enemy.y = clamp(enemy.y, PLAYFIELD.minY, PLAYFIELD.maxY);
}

function resolveCombat(state: GameState): void {
  const { player, enemies } = state;

  // Player attacks enemies
  const playerAttackBox = getPlayerAttackBox(player);
  if (playerAttackBox && !player.attackHasHit) {
    for (const enemy of enemies) {
      if (enemy.state === 'defeated') continue;
      if (boxesOverlap2D5(playerAttackBox, getEnemyHurtBox(enemy))) {
        enemy.hp = Math.max(0, enemy.hp - PLAYER_CONFIG.attackDamage);
        enemy.attackHasHit = false;
        enemy.stateTimer = 0;
        enemy.vx = player.facing * ENEMY_CONFIG.hurtKnockbackX;

        if (enemy.hp <= 0) {
          enemy.state = 'defeated';
          state.score += ENEMY_CONFIG.scoreValue;
        } else {
          enemy.state = 'hurt';
        }

        player.attackHasHit = true;
        state.hitstopTimer = COMBAT_FEEL.hitstopDuration;
        triggerShake(state, COMBAT_FEEL.hitShakeIntensity);
        break;
      }
    }
  }

  // Enemies attack player
  if (player.state === 'defeated' || player.invulnTimer > 0) {
    return;
  }

  const playerHurtBox = getPlayerHurtBox(player);
  for (const enemy of enemies) {
    if (enemy.state === 'defeated' || enemy.attackHasHit) continue;
    const attackBox = getEnemyAttackBox(enemy);
    if (attackBox && boxesOverlap2D5(attackBox, playerHurtBox)) {
      player.hp = Math.max(0, player.hp - ENEMY_CONFIG.attackDamage);
      player.stateTimer = 0;
      player.invulnTimer = PLAYER_CONFIG.invulnDuration;
      player.vx = enemy.facing * PLAYER_CONFIG.hurtKnockbackX;
      player.state = player.hp <= 0 ? 'defeated' : 'hurt';

      enemy.attackHasHit = true;
      state.hitstopTimer = COMBAT_FEEL.hitstopDuration;
      triggerShake(state, COMBAT_FEEL.hitShakeIntensity);
      break;
    }
  }
}

function updateCamera(state: GameState): void {
  const targetCameraX = state.player.x - VIRTUAL_WIDTH * 0.38;
  const maxCameraX = Math.max(0, state.stageWidth - VIRTUAL_WIDTH);
  const clamped = clamp(targetCameraX, 0, maxCameraX);
  // Classic belt-scroller bias: smoothly follow player along stage
  state.cameraX += (clamped - state.cameraX) * 0.14;
}

export function stepSimulation(state: GameState, input: InputFrame, dt: number): void {
  if (input.pausePressed) {
    state.paused = !state.paused;
  }

  if (state.paused) {
    return;
  }

  state.tick += 1;
  state.elapsed += dt;

  if (state.shakeTimer > 0) {
    state.shakeTimer = Math.max(0, state.shakeTimer - dt);
    state.shakeIntensity = Math.max(0, state.shakeIntensity - COMBAT_FEEL.shakeDecay * dt);
  }

  // Hitstop freezes motion briefly while preserving screen shake
  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return;
  }

  updatePlayer(state.player, input, dt);

  for (const enemy of state.enemies) {
    updateEnemy(enemy, state.player, dt);
  }

  resolveCombat(state);
  updateCamera(state);
}
