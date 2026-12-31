/**
 * Donut King of the Hill: a damage-free possession challenge. The player
 * and the rival compete for cumulative hold of a donut; whoever reaches
 * the target first wins. The only interactions are the player's
 * attack-edge snatch (steal from the rival or pick up from the ground)
 * and the rival's cooldown-gated steal. The player actor reuses the
 * delivery rider movement (updateRider); the rival runs a leaner
 * deterministic policy with no combat states.
 */
import { PLAYER_CONFIG } from './constants';
import { RIVAL_MAX_LATERAL_SPEED, updateRider } from './delivery';
import type { RiderMovement } from './delivery';
import { getCharacterDef } from './registry';
import type { ChallengeLevelDef, CharacterDef, GameContent } from './schemas';
import type {
  ChallengeGameState,
  DonutKingRival,
  DonutKingState,
  InputFrame,
  StageOutcome,
} from './types';

/**
 * Tick-aligned float accumulation falls a hair under integer seconds, so
 * the terminal check uses the same epsilon convention as the claw
 * machine's PHASE_EPSILON.
 */
const HOLD_EPSILON = 1e-9;

/** Movement fallback when no content registry is available. */
const FALLBACK_RIDER_MOVEMENT: RiderMovement = {
  walkSpeedX: PLAYER_CONFIG.walkSpeedX,
  walkSpeedY: PLAYER_CONFIG.walkSpeedY,
  jumpVelocity: PLAYER_CONFIG.jumpVelocity,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Create the Donut King sub-state for a donut-king challenge level. All
 * config values are snapshotted onto the state so updates are a pure
 * function of state + input (works even without a content registry).
 * `content` (optional) resolves the rival's character from the level's
 * authored roster; `undefined` yields a sprite-less rival.
 */
export function createDonutKingState(
  content: GameContent | undefined,
  level: ChallengeLevelDef,
  character: CharacterDef,
): DonutKingState {
  if (level.challenge.kind !== 'donut-king') {
    throw new Error(
      `Expected a donut king challenge level, found kind "${level.challenge.kind}" for level "${level.id}".`,
    );
  }
  const config = level.challenge.donutKing;
  const rivalCharacterId =
    level.availableCharacterIds?.find((id) => id !== character.id && !!content?.characters[id]) ??
    null;
  const rivalX = clamp(
    level.playerStart.x + config.rival.startOffsetX,
    level.playfield.minX,
    level.playfield.maxX,
  );
  const rival: DonutKingRival = {
    id: 'rival',
    characterId: rivalCharacterId,
    x: rivalX,
    y: level.playerStart.y,
    z: 0,
    // Face the player at spawn.
    facing: level.playerStart.x >= rivalX ? 1 : -1,
    state: 'idle',
    // Seeded to the full delay so the rival's first decision is not instant
    // (mirrors the delivery rival spawn).
    reactionTimer: config.rival.reactionDelay,
    reactionDelay: config.rival.reactionDelay,
    stealCooldown: 0,
    stealCooldownSeconds: config.rival.stealCooldown,
    moveX: 0,
    moveY: 0,
    speed:
      config.rival.speedMultiplier !== undefined
        ? character.walkSpeedX * config.rival.speedMultiplier
        : (config.rival.speed ?? character.walkSpeedX),
    lateralSpeed:
      config.rival.speedMultiplier !== undefined
        ? character.walkSpeedY * config.rival.speedMultiplier
        : RIVAL_MAX_LATERAL_SPEED,
    keepOutRadius: config.rival.keepOutRadius,
    animTime: 0,
  };
  return {
    kind: 'donut-king',
    targetHoldSeconds: config.targetHoldSeconds,
    holder: config.initialHolder,
    playerHoldSeconds: 0,
    rivalHoldSeconds: 0,
    donut: { x: config.donutStart.x, y: config.donutStart.y },
    snatchCooldown: 0,
    snatchCooldownSeconds: config.snatch.cooldown,
    snatchRange: { rangeX: config.snatch.rangeX, rangeY: config.snatch.rangeY },
    rival,
    outcome: undefined,
  };
}

/**
 * Idempotent terminal setter (mirrors setChallengeOutcome): the first
 * outcome wins, later calls are no-ops.
 */
export function setDonutKingOutcome(state: ChallengeGameState, outcome: StageOutcome): void {
  if (state.challenge.kind !== 'donut-king') {
    throw new Error(
      `Expected a donut king challenge state, found kind "${state.challenge.kind}" for level "${state.levelId}".`,
    );
  }
  if (state.challenge.outcome !== undefined) {
    return;
  }
  state.challenge.outcome = outcome;
}

/** Inclusive reach check on both axes (snatch AND steal use the same window). */
function inSnatchRange(
  range: DonutKingState['snatchRange'],
  sx: number,
  sy: number,
  tx: number,
  ty: number,
): boolean {
  return Math.abs(sx - tx) <= range.rangeX && Math.abs(sy - ty) <= range.rangeY;
}

/**
 * Player snatch: on the attack rising edge (when the cooldown allows),
 * steal the donut from the rival or pick it up from the ground when in
 * range. Out of range, the attempt still arms the cooldown. No damage is
 * dealt and no combat state is ever written.
 */
export function attemptPlayerSnatch(state: ChallengeGameState, input: InputFrame): void {
  const challenge = state.challenge;
  if (challenge.kind !== 'donut-king') {
    throw new Error(
      `Expected a donut king challenge state, found kind "${challenge.kind}" for level "${state.levelId}".`,
    );
  }
  if (challenge.outcome !== undefined) {
    return;
  }
  if (!input.attackPressed) {
    return;
  }
  if (challenge.snatchCooldown > 0) {
    return;
  }
  // The attempt arms the cooldown even when it misses.
  challenge.snatchCooldown = challenge.snatchCooldownSeconds;
  if (challenge.holder === 'rival') {
    const rival = challenge.rival;
    if (inSnatchRange(challenge.snatchRange, state.player.x, state.player.y, rival.x, rival.y)) {
      challenge.holder = 'player';
    }
  } else if (challenge.holder === 'ground') {
    const donut = challenge.donut;
    if (inSnatchRange(challenge.snatchRange, state.player.x, state.player.y, donut.x, donut.y)) {
      challenge.holder = 'player';
    }
  }
}

/**
 * Deterministic rival policy (no RNG): re-decides on a reaction cadence
 * and moves toward the target (ground donut or the player) with bounded
 * lane steering, or retreats while holding the donut (keep-distance).
 * Steals (from the player or the ground) are gated by the steal cooldown
 * and use the same inclusive reach as the player's snatch.
 */
function updateDonutRival(state: ChallengeGameState, dt: number): void {
  const challenge = state.challenge;
  if (challenge.kind !== 'donut-king') {
    throw new Error(
      `Expected a donut king challenge state, found kind "${challenge.kind}" for level "${state.levelId}".`,
    );
  }
  const rival = challenge.rival;
  const player = state.player;
  rival.animTime += dt;
  rival.stealCooldown = Math.max(0, rival.stealCooldown - dt);

  // Reaction cadence (mirrors updateRival): decide, then re-seed.
  if (rival.reactionTimer > 0) {
    rival.reactionTimer = Math.max(0, rival.reactionTimer - dt);
  }
  if (rival.reactionTimer <= 0) {
    rival.reactionTimer = rival.reactionDelay;
    if (challenge.holder === 'rival') {
      // Keep distance: retreat while the player is within the keep-out
      // radius, otherwise hold position.
      const distance = Math.max(Math.abs(player.x - rival.x), Math.abs(player.y - rival.y));
      if (distance > 0 && distance <= rival.keepOutRadius) {
        rival.moveX = Math.sign(rival.x - player.x);
        rival.moveY = Math.sign(rival.y - player.y);
      } else {
        rival.moveX = 0;
        rival.moveY = 0;
      }
    } else {
      // Approach the target: the donut's resting spot or the player.
      const targetX = challenge.holder === 'ground' ? challenge.donut.x : player.x;
      const targetY = challenge.holder === 'ground' ? challenge.donut.y : player.y;
      rival.moveX = Math.sign(targetX - rival.x);
      rival.moveY = Math.sign(targetY - rival.y);
    }
  }

  // Per-tick movement along the last decision (diagonal-normalized, with
  // bounded lane speed), mirroring updateRider's advance semantics.
  if (rival.moveX !== 0 || rival.moveY !== 0) {
    const magnitude = Math.hypot(rival.moveX, rival.moveY);
    rival.x += (rival.moveX / magnitude) * rival.speed * dt;
    rival.y += (rival.moveY / magnitude) * rival.lateralSpeed * dt;
  }
  if (rival.moveX > 0.05) {
    rival.facing = 1;
  } else if (rival.moveX < -0.05) {
    rival.facing = -1;
  }
  rival.state = rival.moveX !== 0 || rival.moveY !== 0 ? 'walk' : 'idle';
  rival.x = clamp(rival.x, state.playfield.minX, state.playfield.maxX);
  rival.y = clamp(rival.y, state.playfield.minY, state.playfield.maxY);

  // Steal: same inclusive reach as the player's snatch, cooldown-gated.
  if (challenge.outcome !== undefined || rival.stealCooldown > 0) {
    return;
  }
  if (challenge.holder === 'player') {
    if (inSnatchRange(challenge.snatchRange, rival.x, rival.y, player.x, player.y)) {
      challenge.holder = 'rival';
      rival.stealCooldown = rival.stealCooldownSeconds;
    }
  } else if (challenge.holder === 'ground') {
    const donut = challenge.donut;
    if (inSnatchRange(challenge.snatchRange, rival.x, rival.y, donut.x, donut.y)) {
      challenge.holder = 'rival';
      rival.stealCooldown = rival.stealCooldownSeconds;
    }
  }
}

/**
 * Advance the Donut King stage one tick: player rider movement, snatch
 * cooldown decay + snatch attempt, rival policy, cumulative hold
 * accrual, and the immediate terminal outcome on the target tick.
 * Returns early (no state change) once the outcome is set.
 */
export function updateDonutKing(
  state: ChallengeGameState,
  input: InputFrame,
  dt: number,
  content?: GameContent,
): void {
  const challenge = state.challenge;
  if (challenge.kind !== 'donut-king') {
    throw new Error(
      `Expected a donut king challenge state, found kind "${challenge.kind}" for level "${state.levelId}".`,
    );
  }
  if (challenge.outcome !== undefined) {
    return;
  }

  const movement: RiderMovement = content
    ? getCharacterDef(content, state.player.characterId)
    : FALLBACK_RIDER_MOVEMENT;
  updateRider(state.player, movement, state.playfield, input, dt);

  challenge.snatchCooldown = Math.max(0, challenge.snatchCooldown - dt);
  attemptPlayerSnatch(state, input);
  updateDonutRival(state, dt);

  // Cumulative possession: only the current holder accrues its own timer;
  // the ground accrues to neither.
  if (challenge.holder === 'player') {
    challenge.playerHoldSeconds += dt;
  } else if (challenge.holder === 'rival') {
    challenge.rivalHoldSeconds += dt;
  }

  if (challenge.playerHoldSeconds >= challenge.targetHoldSeconds - HOLD_EPSILON) {
    setDonutKingOutcome(state, {
      kind: 'donut-king',
      result: 'win',
      playerHoldSeconds: challenge.playerHoldSeconds,
      rivalHoldSeconds: challenge.rivalHoldSeconds,
    });
    return;
  }
  if (challenge.rivalHoldSeconds >= challenge.targetHoldSeconds - HOLD_EPSILON) {
    setDonutKingOutcome(state, {
      kind: 'donut-king',
      result: 'rival-wins',
      playerHoldSeconds: challenge.playerHoldSeconds,
      rivalHoldSeconds: challenge.rivalHoldSeconds,
    });
  }
}
