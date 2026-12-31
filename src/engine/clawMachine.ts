import { boxesOverlap2D5 } from './combat';
import { PLAYER_CONFIG } from './constants';
import { getCharacterDef } from './registry';
import type { GameContent } from './schemas';
import { asClawMachineState } from './types';
import type { Box2D5, ChallengeGameState, InputFrame, StageOutcome } from './types';

/** Seconds the claw lowers from the top bar to the cabinet floor. */
export const CLAW_LOWERING_DURATION = 0.5;
/** Seconds the claw grips (closes) at the cabinet floor. */
export const CLAW_GRIPPING_DURATION = 0.25;
/** Seconds the claw rises back to the top bar. */
export const CLAW_RISING_DURATION = 0.5;

/** Width of the claw's ground footprint along the stage axis (world units). */
export const CLAW_FOOTPRINT_WIDTH_X = 16;
/** Depth of the claw's ground footprint along the lane axis (world units). */
export const CLAW_FOOTPRINT_DEPTH_Y = 16;
/** Height of the claw's ground footprint (used by `boxesOverlap2D5`). */
export const CLAW_FOOTPRINT_HEIGHT_Z = 24;
/** Width of a prize box along the stage axis (world units). */
export const CLAW_PRIZE_WIDTH_X = 20;
/** Depth of a prize box along the lane axis (world units). */
export const CLAW_PRIZE_DEPTH_Y = 14;
/** Height of a prize box (world units). */
export const CLAW_PRIZE_HEIGHT_Z = 20;

/**
 * Minimum inter-prize spacing enforced by config validation (world units,
 * Chebyshev): two prizes closer than a claw footprint plus one prize
 * dimension along either axis could both fit under a single grip. Mirrors
 * the traffic spawn-overlap check in `parseStageDeliveryConfig`.
 */
export const CLAW_PRIZE_MIN_SPACING = Math.max(
  CLAW_FOOTPRINT_WIDTH_X + CLAW_PRIZE_WIDTH_X,
  CLAW_FOOTPRINT_DEPTH_Y + CLAW_PRIZE_DEPTH_Y,
);

/**
 * Epsilon for tick-aligned phase comparisons: at FIXED_DT = 1/60, 30
 * accumulated steps yield 0.49999999999999994 (< 0.5), so phase timers are
 * compared against `duration - PHASE_EPSILON` to fire on the exact tick.
 */
const PHASE_EPSILON = 1e-9;

/** Fallback carriage movement when updating without a content registry. */
const FALLBACK_MOVEMENT = {
  walkSpeedX: PLAYER_CONFIG.walkSpeedX,
  walkSpeedY: PLAYER_CONFIG.walkSpeedY,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Terminal-outcome hook: sets the challenge outcome exactly once. Later
 * calls are no-ops so the result can never flip mid-attempt (mirrors
 * `setTerminalOutcome` in delivery.ts).
 */
export function setChallengeOutcome(state: ChallengeGameState, outcome: StageOutcome): void {
  if (state.challenge.outcome !== undefined) return;
  state.challenge.outcome = outcome;
}

/**
 * Carriage movement in the `ready` phase: the player actor IS the
 * carriage. Reuses the rider's diagonal-normalized movement (walk speeds
 * from the character def, same input pipeline) but clamps to the MACHINE
 * bounds — stricter than the playfield — and never leaves the cabinet
 * floor (jump is a no-op, `player.z` stays 0). No damage, no combat state.
 */
function updateCarriage(
  state: ChallengeGameState,
  content: GameContent | undefined,
  input: InputFrame,
  dt: number,
): void {
  const player = state.player;
  const bounds = asClawMachineState(state).bounds;
  const movement = content ? getCharacterDef(content, player.characterId) : FALLBACK_MOVEMENT;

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

  // The carriage glides on the cabinet floor: jump is a no-op in
  // challenge mode, so player.z / player.vz never leave 0.
  player.state = moveMagnitude > 0.05 ? 'walk' : 'idle';

  player.x = clamp(player.x, bounds.minX, bounds.maxX);
  player.y = clamp(player.y, bounds.minY, bounds.maxY);
}

/**
 * Grip-moment overlap, evaluated exactly once per drop: the claw's ground
 * footprint (at the carriage position, z = 0) vs every uncaught prize via
 * `boxesOverlap2D5`. The first overlapping prize in list order is caught
 * (authoring validation keeps prizes a full footprint apart, so at most
 * one prize can ever overlap).
 */
function evaluateGrip(state: ChallengeGameState): void {
  const challenge = asClawMachineState(state);
  const player = state.player;
  const clawBox: Box2D5 = {
    x: player.x,
    y: player.y,
    z: 0,
    width: CLAW_FOOTPRINT_WIDTH_X,
    height: CLAW_FOOTPRINT_HEIGHT_Z,
    depth: CLAW_FOOTPRINT_DEPTH_Y,
  };
  for (const prize of challenge.prizes) {
    if (prize.caught) continue;
    const prizeBox: Box2D5 = {
      x: prize.x,
      y: prize.y,
      z: 0,
      width: CLAW_PRIZE_WIDTH_X,
      height: CLAW_PRIZE_HEIGHT_Z,
      depth: CLAW_PRIZE_DEPTH_Y,
    };
    if (boxesOverlap2D5(clawBox, prizeBox)) {
      prize.caught = true;
      challenge.caughtPrizeId = prize.id;
      return;
    }
  }
}

/**
 * Terminal decision at `result` entry: a caught prize wins the stage (the
 * `completed` outcome); with no catch, exhausting the attempt budget fails
 * it. A non-terminal result (miss with attempts left) simply returns the
 * carriage to `ready` on the next tick.
 */
function resolveResult(state: ChallengeGameState): void {
  const challenge = asClawMachineState(state);
  if (challenge.caughtPrizeId !== null) {
    setChallengeOutcome(state, { kind: 'completed' });
    return;
  }
  if (challenge.attemptsUsed >= challenge.attemptsTotal) {
    setChallengeOutcome(state, {
      kind: 'challenge-failed',
      attemptsUsed: challenge.attemptsUsed,
    });
  }
}

/**
 * Advances one challenge-mode tick. Phase machine:
 *
 * - `ready`: the carriage moves with moveX/moveY (clamped to the machine
 *   bounds). An `attackPressed` edge with attempts remaining consumes
 *   EXACTLY one attempt and starts the drop (`lowering`). Attack is
 *   ignored in every other phase; jump is a no-op; HP is never touched.
 * - `lowering` -> `gripping`: after `CLAW_LOWERING_DURATION` seconds the
 *   grip is evaluated once (overlap at the grip moment).
 * - `gripping` -> `rising`: after `CLAW_GRIPPING_DURATION` seconds.
 * - `rising` -> `result`: after `CLAW_RISING_DURATION` seconds; the
 *   terminal win/fail decision happens here.
 * - `result`: a miss lasts exactly one tick, then the carriage is usable
 *   again (`ready`).
 *
 * Once the terminal outcome is set the sub-state is frozen: every update
 * early-returns (the shared tick/elapsed/camera still advance upstream in
 * `stepSimulation`, same as delivery).
 */
export function updateClawMachine(
  state: ChallengeGameState,
  input: InputFrame,
  dt: number,
  content?: GameContent,
): void {
  const challenge = asClawMachineState(state);
  if (challenge.outcome !== undefined) return;

  if (challenge.phase === 'ready') {
    updateCarriage(state, content, input, dt);
    if (input.attackPressed && challenge.attemptsUsed < challenge.attemptsTotal) {
      challenge.attemptsUsed += 1;
      challenge.phase = 'lowering';
      challenge.phaseTimer = 0;
    }
    return;
  }

  challenge.phaseTimer += dt;

  if (challenge.phase === 'lowering') {
    if (challenge.phaseTimer >= CLAW_LOWERING_DURATION - PHASE_EPSILON) {
      challenge.phase = 'gripping';
      challenge.phaseTimer = 0;
      evaluateGrip(state);
    }
    return;
  }

  if (challenge.phase === 'gripping') {
    if (challenge.phaseTimer >= CLAW_GRIPPING_DURATION - PHASE_EPSILON) {
      challenge.phase = 'rising';
      challenge.phaseTimer = 0;
    }
    return;
  }

  if (challenge.phase === 'rising') {
    if (challenge.phaseTimer >= CLAW_RISING_DURATION - PHASE_EPSILON) {
      challenge.phase = 'result';
      challenge.phaseTimer = 0;
      resolveResult(state);
    }
    return;
  }

  // `result` with no terminal outcome: one readable tick, then ready.
  challenge.phase = 'ready';
  challenge.phaseTimer = 0;
}
