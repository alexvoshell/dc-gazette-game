import { GRAVITY, PLAYER_CONFIG } from './constants';
import { getCharacterDef, getLevelDef } from './registry';
import type { DeliverySide, GameContent } from './schemas';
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
 * The road depth [minY, maxY] splits into three equal bands: the outer
 * third near `minY` is the far lane, the outer third near `maxY` is the
 * near lane, and the middle third is safe travel space. Target sides map
 * to their matching outer lane (`far` ↔ near minY, `near` ↔ near maxY).
 */
export function laneBandForSide(
  playfield: StageState['playfield'],
  side: DeliverySide,
): { min: number; max: number } {
  const span = playfield.maxY - playfield.minY;
  return side === 'far'
    ? { min: playfield.minY, max: playfield.minY + span / 3 }
    : { min: playfield.maxY - span / 3, max: playfield.maxY };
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

/** Completes the route exactly once when every building is delivered. */
function checkRouteComplete(state: DeliveryGameState): void {
  const delivery = state.delivery;
  if (delivery.outcome !== undefined) return;
  if (delivery.targets.length === 0) return;
  if (delivery.targets.every((target) => target.owner !== 'open')) {
    setTerminalOutcome(state, { kind: 'completed' });
  }
}

/**
 * Advances one delivery-mode tick: rider control, throw cooldown decay,
 * throw attempt, paper flight/delivery, completion check, and the shared
 * timer decay (the stage timer fails the attempt at zero, carrying the
 * deliveries made). Targets, traffic, and rivals fill in here in later
 * tasks.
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
  const movement: RiderMovement = content
    ? getCharacterDef(content, state.player.characterId)
    : FALLBACK_RIDER_MOVEMENT;
  updateRider(state.player, movement, state.playfield, input, dt);

  const delivery = state.delivery;
  delivery.throwCooldown = Math.max(0, delivery.throwCooldown - dt);
  delivery.slowdownTimer = Math.max(0, delivery.slowdownTimer - dt);

  if (delivery.outcome !== undefined) return;

  attemptThrow(state, input, content);
  updatePapers(state, dt);
  checkRouteComplete(state);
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
