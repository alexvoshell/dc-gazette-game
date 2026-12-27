import { GRAVITY, PLAYER_CONFIG } from './constants';
import { getCharacterDef } from './registry';
import type { GameContent } from './schemas';
import type { DeliveryGameState, InputFrame, Player, StageOutcome, StageState } from './types';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Movement stats a rider needs; `CharacterDef` satisfies this shape. */
export interface RiderMovement {
  walkSpeedX: number;
  walkSpeedY: number;
  jumpVelocity: number;
}

const FALLBACK_RIDER_MOVEMENT: RiderMovement = {
  walkSpeedX: PLAYER_CONFIG.walkSpeedX,
  walkSpeedY: PLAYER_CONFIG.walkSpeedY,
  jumpVelocity: PLAYER_CONFIG.jumpVelocity,
};

/**
 * Shared rider control for delivery stages. Unlike `updatePlayer`, the
 * rider never enters an attack, hurt, or defeated state: a throw does not
 * stop the bike (there is no brawler attack-stop behavior) and jump is a
 * short bike hop on the z axis using the same physics as brawler jumps.
 */
export function updateRider(
  player: Player,
  movement: RiderMovement,
  playfield: StageState['playfield'],
  input: InputFrame,
  dt: number,
): void {
  player.animTime += dt;
  player.stateTimer += dt;
  player.invulnTimer = Math.max(0, player.invulnTimer - dt);

  const moveMagnitude = Math.hypot(input.moveX, input.moveY);
  const normX = moveMagnitude > 1 ? input.moveX / moveMagnitude : input.moveX;
  const normY = moveMagnitude > 1 ? input.moveY / moveMagnitude : input.moveY;

  player.vx = normX * movement.walkSpeedX;
  player.vy = normY * movement.walkSpeedY;

  if (normX > 0.05) player.facing = 1;
  if (normX < -0.05) player.facing = -1;

  player.x += player.vx * dt;
  player.y += player.vy * dt;

  if (input.jumpPressed && player.z === 0) {
    player.vz = movement.jumpVelocity;
    player.state = 'jump';
    player.stateTimer = 0;
  } else if (player.z === 0) {
    player.state = moveMagnitude > 0.05 ? 'walk' : 'idle';
  }

  // Vertical hop physics (z axis), same convention as the brawler jump.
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

/**
 * Terminal-outcome hook: sets the stage outcome exactly once. Later calls
 * are no-ops so the result can never flip mid-attempt.
 */
export function setTerminalOutcome(state: DeliveryGameState, outcome: StageOutcome): void {
  if (state.delivery.outcome !== undefined) return;
  state.delivery.outcome = outcome;
}

/**
 * Advances one delivery-mode tick: rider control, shared timer decay, and
 * the terminal outcome check (the stage timer fails the attempt at zero;
 * targets, papers, traffic, and rivals fill in here in later tasks).
 *
 * Pausing is handled upstream: `stepSimulation` returns before dispatching,
 * so every delivery timer and entity is frozen while paused.
 */
export function updateDelivery(
  state: DeliveryGameState,
  input: InputFrame,
  dt: number,
  content?: GameContent,
): void {
  const movement: RiderMovement = content
    ? getCharacterDef(content, state.player.characterId)
    : FALLBACK_RIDER_MOVEMENT;
  updateRider(state.player, movement, state.playfield, input, dt);

  const delivery = state.delivery;
  delivery.throwCooldown = Math.max(0, delivery.throwCooldown - dt);
  delivery.slowdownTimer = Math.max(0, delivery.slowdownTimer - dt);

  if (delivery.outcome !== undefined) return;

  if (delivery.timerSeconds !== undefined) {
    delivery.timerSeconds = Math.max(0, delivery.timerSeconds - dt);
    if (delivery.timerSeconds <= 0) {
      setTerminalOutcome(state, { kind: 'timed-out' });
    }
  }
}
