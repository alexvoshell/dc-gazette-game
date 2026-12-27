import { GRAVITY, PLAYER_CONFIG } from './constants';
import { getCharacterDef, getLevelDef } from './registry';
import type { DeliverySide, GameContent, RoadLane } from './schemas';
import type {
  DeliveryGameState,
  DeliveryTarget,
  InputFrame,
  PaperProjectile,
  Player,
  StageOutcome,
  StageState,
} from './types';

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

/** Horizontal throw reach when updating without a content registry. */
const FALLBACK_DELIVERY_WINDOW_X = 30;
/** Seconds between consecutive throws when updating without content. */
const FALLBACK_THROW_COOLDOWN = 0.25;
/** Paper horizontal flight speed in world units per second. */
const PAPER_SPEED = 240;
/** Initial z-axis hop velocity of a thrown paper. */
const PAPER_VZ = 120;
/** How far a miss paper may travel past the stage before it expires. */
const PAPER_EXPIRE_MARGIN = 8;

/** Placeholder length of a traffic vehicle along the x axis (world units). */
export const TRAFFIC_VEHICLE_LENGTH_X = 36;
/** Placeholder depth of a traffic vehicle along the y axis (world units). */
export const TRAFFIC_VEHICLE_DEPTH_Y = 14;
/**
 * Seconds the rider crawls after a traffic collision at
 * `SLOWDOWN_SPEED_FACTOR` of normal speed. The same value doubles as the
 * collision cooldown: while `slowdownTimer` is active no further
 * collision can trigger (see `updateTraffic`).
 */
export const SLOWDOWN_DURATION = 0.75;
/** Rider speed multiplier while the traffic slowdown is active (tunable). */
export const SLOWDOWN_SPEED_FACTOR = 0.3;
/**
 * Hop ground clearance: no traffic collision while the rider's z is at or
 * above this height. A full hop peaks near 39u, so the rider clears
 * traffic for most of the jump arc.
 */
export const HOP_CLEARANCE_Z = 12;
/**
 * Horizontal rider/vehicle overlap distance: half the rider body plus half
 * the vehicle length ((20 + 36) / 2 = 28 world units).
 */
export const TRAFFIC_HIT_RANGE_X = (PLAYER_CONFIG.bodyWidth + TRAFFIC_VEHICLE_LENGTH_X) / 2;

/**
 * `targetId` value for a throw with no eligible building: the paper is
 * still spawned so the miss is visible (it flies off or expires), but no
 * delivery is ever recorded for it.
 */
export const MISS_TARGET_ID = 'miss';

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
  /** Speed multiplier while a traffic slowdown is active (default full speed). */
  speedFactor = 1,
): void {
  player.animTime += dt;
  player.stateTimer += dt;
  player.invulnTimer = Math.max(0, player.invulnTimer - dt);

  const moveMagnitude = Math.hypot(input.moveX, input.moveY);
  const normX = moveMagnitude > 1 ? input.moveX / moveMagnitude : input.moveX;
  const normY = moveMagnitude > 1 ? input.moveY / moveMagnitude : input.moveY;

  player.vx = normX * movement.walkSpeedX * speedFactor;
  player.vy = normY * movement.walkSpeedY * speedFactor;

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
 * The road depth [minY, maxY] splits into three equal bands: the outer
 * third near `minY` is the far lane, the outer third near `maxY` is the
 * near lane, and the middle third is the mid lane (safe travel space).
 * Target sides map to their matching outer lane (`far` ↔ near minY,
 * `near` ↔ near maxY).
 */
export function laneBandForLane(
  playfield: StageState['playfield'],
  lane: RoadLane,
): { min: number; max: number } {
  const span = playfield.maxY - playfield.minY;
  if (lane === 'far') {
    return { min: playfield.minY, max: playfield.minY + span / 3 };
  }
  if (lane === 'near') {
    return { min: playfield.maxY - span / 3, max: playfield.maxY };
  }
  return { min: playfield.minY + span / 3, max: playfield.maxY - span / 3 };
}

/** Center y of a lane: where traffic actors hold their lane. */
export function laneCenterForLane(playfield: StageState['playfield'], lane: RoadLane): number {
  const band = laneBandForLane(playfield, lane);
  return (band.min + band.max) / 2;
}

export function laneBandForSide(
  playfield: StageState['playfield'],
  side: DeliverySide,
): { min: number; max: number } {
  return laneBandForLane(playfield, side);
}

/** Whether `y` lies in the outer lane band matching `side`. */
export function inSideLane(
  playfield: StageState['playfield'],
  side: DeliverySide,
  y: number,
): boolean {
  const band = laneBandForSide(playfield, side);
  return y >= band.min && y <= band.max;
}

/**
 * Deterministic target selection at throw time, from the rider's x/y:
 *
 * - A building is eligible while the rider is within its horizontal
 *   delivery window (`|playerX - target.x| <= windowX`) AND in its
 *   matching outer lane (far/near band per `inSideLane`; the middle band
 *   is safe travel and never eligible).
 * - Only `open` buildings are eligible; delivered buildings never are.
 * - When more than one target is eligible, the nearest by horizontal
 *   distance wins; exact ties break toward the smaller x.
 */
export function selectDeliveryTarget(
  targets: readonly DeliveryTarget[],
  playfield: StageState['playfield'],
  windowX: number,
  playerX: number,
  playerY: number,
): DeliveryTarget | null {
  let best: DeliveryTarget | null = null;
  let bestDistance = Infinity;
  for (const target of targets) {
    if (target.owner !== 'open') continue;
    const distance = Math.abs(playerX - target.x);
    if (distance > windowX) continue;
    if (!inSideLane(playfield, target.side, playerY)) continue;
    if (
      distance < bestDistance ||
      (best !== null && distance === bestDistance && target.x < best.x)
    ) {
      best = target;
      bestDistance = distance;
    }
  }
  return best;
}

/** Stage delivery rules from the content registry (headless-safe). */
function deliveryRules(state: DeliveryGameState, content: GameContent | undefined) {
  const level = content ? getLevelDef(content, state.levelId) : undefined;
  const config = level?.mode === 'delivery' ? level.delivery : undefined;
  return {
    windowX: config?.deliveryWindowX ?? FALLBACK_DELIVERY_WINDOW_X,
    throwCooldown: config?.throwCooldown ?? FALLBACK_THROW_COOLDOWN,
  };
}

/**
 * Throw attempt (held attack, gated by the throw cooldown). The target is
 * chosen at throw time from the rider's position; a throw with no eligible
 * building still spawns a paper so the miss is visible. Throwing never
 * stops the bike.
 */
function attemptThrow(
  state: DeliveryGameState,
  input: InputFrame,
  content: GameContent | undefined,
): void {
  const delivery = state.delivery;
  if (delivery.outcome !== undefined) return;
  if (!input.attack) return;
  if (delivery.throwCooldown > 0) return;

  const { windowX, throwCooldown } = deliveryRules(state, content);
  const target = selectDeliveryTarget(
    delivery.targets,
    state.playfield,
    windowX,
    state.player.x,
    state.player.y,
  );
  const direction = target ? (target.x >= state.player.x ? 1 : -1) : state.player.facing;

  delivery.papers.push({
    id: `paper-${state.tick}-${delivery.papers.length}`,
    owner: 'player',
    targetId: target?.id ?? MISS_TARGET_ID,
    x: state.player.x,
    y: state.player.y,
    z: 0,
    vx: direction * PAPER_SPEED,
    vz: PAPER_VZ,
  });
  delivery.throwCooldown = throwCooldown;
}

/**
 * Advances every paper by one tick: horizontal flight at a constant speed
 * plus the z-axis toss arc. A paper records its delivery exactly when it
 * reaches its building (owner flips `open` -> `player`, the delivery
 * count increments once); a paper whose target was already claimed
 * vanishes without a second delivery. Miss papers expire once they leave
 * the stage or their toss arc settles.
 */
function updatePapers(state: DeliveryGameState, dt: number): void {
  const delivery = state.delivery;
  if (delivery.papers.length === 0) return;

  const surviving: PaperProjectile[] = [];
  for (const paper of delivery.papers) {
    paper.x += paper.vx * dt;
    paper.z += paper.vz * dt;
    paper.vz -= GRAVITY * dt;
    if (paper.z <= 0) {
      paper.z = 0;
      paper.vz = Math.max(0, paper.vz);
    }

    const target =
      paper.targetId === MISS_TARGET_ID
        ? undefined
        : delivery.targets.find((item) => item.id === paper.targetId);

    if (target) {
      const arrived = paper.vx > 0 ? paper.x >= target.x : paper.x <= target.x;
      if (arrived) {
        if (target.owner === 'open' && paper.owner === 'player') {
          target.owner = 'player';
          delivery.playerDeliveries += 1;
        }
        continue; // absorbed into the building
      }
      // Landed short of the building (window larger than the toss range):
      // the paper settles on the street, no delivery.
      if (paper.z === 0 && paper.vz === 0) continue;
    } else if (
      paper.x < state.playfield.minX - PAPER_EXPIRE_MARGIN ||
      paper.x > state.playfield.maxX + PAPER_EXPIRE_MARGIN ||
      (paper.z === 0 && paper.vz === 0)
    ) {
      continue; // miss: flew off the stage or settled
    }

    surviving.push(paper);
  }
  delivery.papers = surviving;
}

/**
 * Deterministic lane-constrained traffic update.
 *
 * - Movement: each actor advances `x += direction * speed * dt` and holds
 *   its lane's center y (set at state creation). Traffic never chases the
 *   rider — pure lane movement, no brawler enemy behavior.
 * - Wrap: when an actor's center crosses a stage edge (measured with a
 *   half-vehicle margin so the visible body stays on the road), it
 *   re-enters on the opposite edge with the same overshoot distance. The
 *   run is continuous and deterministic; at the teleport instant the
 *   whole vehicle is off-road, so there is no visible pop.
 * - Collision: the rider overlaps a vehicle only when BOTH its x (within
 *   `TRAFFIC_HIT_RANGE_X` of the vehicle center) and its y (inside the
 *   vehicle's lane band) match. Hopping clears traffic while the rider's
 *   z is at or above `HOP_CLEARANCE_Z`. The first hit (actors are checked
 *   in list order, so it is deterministic) sets `slowdownTimer` — the
 *   visible rider slowdown — and the actor's `collisionCooldown`, both to
 *   `SLOWDOWN_DURATION`. They decay together, so one sustained overlap
 *   stuns exactly once and re-arms only after the full cooldown. No HP is
 *   lost.
 */
export function updateTraffic(state: DeliveryGameState, dt: number): void {
  const delivery = state.delivery;
  if (delivery.traffic.length === 0) return;

  const player = state.player;
  const playfield = state.playfield;
  const halfLength = TRAFFIC_VEHICLE_LENGTH_X / 2;
  const leftEdge = playfield.minX - halfLength;
  const rightEdge = playfield.maxX + halfLength;

  for (const actor of delivery.traffic) {
    actor.collisionCooldown = Math.max(0, actor.collisionCooldown - dt);
    actor.x += actor.direction * actor.speed * dt;
    if (actor.x > rightEdge) {
      actor.x = leftEdge - (actor.x - rightEdge);
    } else if (actor.x < leftEdge) {
      actor.x = rightEdge + (leftEdge - actor.x);
    }
  }

  if (player.z >= HOP_CLEARANCE_Z) return;
  if (delivery.slowdownTimer > 0) return;

  for (const actor of delivery.traffic) {
    if (actor.collisionCooldown > 0) continue;
    if (Math.abs(player.x - actor.x) >= TRAFFIC_HIT_RANGE_X) continue;
    const band = laneBandForLane(playfield, actor.lane);
    if (player.y < band.min || player.y > band.max) continue;
    delivery.slowdownTimer = SLOWDOWN_DURATION;
    actor.collisionCooldown = SLOWDOWN_DURATION;
    break; // one collision per tick: the first matching actor in list order
  }
}

/** Completes the route exactly once when every building is delivered. */
function checkRouteComplete(state: DeliveryGameState): void {
  const delivery = state.delivery;
  if (delivery.outcome !== undefined) return;
  if (delivery.targets.length === 0) return;
  if (delivery.targets.every((target) => target.owner !== 'open')) {
    setTerminalOutcome(state, { kind: 'completed', playerDeliveries: delivery.playerDeliveries });
  }
}

/**
 * Completes the stage exactly once when the rider crosses the finish
 * line, carrying the delivery count so the result screen can show
 * deliveries completed and whether every target was reached.
 */
function checkFinishComplete(state: DeliveryGameState): void {
  const delivery = state.delivery;
  if (delivery.outcome !== undefined) return;
  const finishX = delivery.finishX;
  if (finishX === undefined) return;
  if (state.player.x >= finishX) {
    setTerminalOutcome(state, { kind: 'completed', playerDeliveries: delivery.playerDeliveries });
  }
}

/**
 * Advances one delivery-mode tick: rider control (at reduced speed while a
 * traffic slowdown is active), throw cooldown decay, throw attempt, paper
 * flight/delivery, traffic movement and collision, route/finish
 * completion checks, and the shared timer decay (the stage timer fails
 * the attempt at zero, carrying the deliveries made). Rival races fill in
 * here in a later task.
 *
 * Pausing is handled upstream: `stepSimulation` returns before dispatching,
 * so every delivery timer and entity is frozen while paused. Once a
 * terminal outcome is set, the timer and entity updates are skipped (the
 * menu takes over on the same tick in the game).
 */
export function updateDelivery(
  state: DeliveryGameState,
  input: InputFrame,
  dt: number,
  content?: GameContent,
): void {
  const delivery = state.delivery;
  const movement: RiderMovement = content
    ? getCharacterDef(content, state.player.characterId)
    : FALLBACK_RIDER_MOVEMENT;
  // Read before the per-tick decay below so the final tick of an active
  // slowdown still moves the rider at the reduced speed. A new slowdown is
  // triggered later in this same tick, by `updateTraffic`, and takes
  // effect from the next tick.
  const speedFactor = delivery.slowdownTimer > 0 ? SLOWDOWN_SPEED_FACTOR : 1;
  updateRider(state.player, movement, state.playfield, input, dt, speedFactor);

  delivery.throwCooldown = Math.max(0, delivery.throwCooldown - dt);
  delivery.slowdownTimer = Math.max(0, delivery.slowdownTimer - dt);

  if (delivery.outcome !== undefined) return;

  attemptThrow(state, input, content);
  updatePapers(state, dt);
  updateTraffic(state, dt);
  checkRouteComplete(state);
  if (delivery.outcome !== undefined) return;
  checkFinishComplete(state);
  if (delivery.outcome !== undefined) return;

  if (delivery.timerSeconds !== undefined) {
    delivery.timerSeconds = Math.max(0, delivery.timerSeconds - dt);
    if (delivery.timerSeconds <= 0) {
      setTerminalOutcome(state, {
        kind: 'timed-out',
        playerDeliveries: delivery.playerDeliveries,
      });
    }
  }
}
