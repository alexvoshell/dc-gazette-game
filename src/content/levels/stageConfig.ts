import { load } from 'js-yaml';
import { CLAW_PRIZE_MIN_SPACING } from '../../engine/clawMachine';
import { TRAFFIC_VEHICLE_LENGTH_X } from '../../engine/delivery';
import { keyChainReachable } from '../../engine/keyChain';
import type {
  ClawMachineConfig,
  DeliverySide,
  DeliveryStageConfig,
  DonutKingConfig,
  KeyPuzzleStageConfig,
  RoadLane,
} from '../../engine/schemas';

export interface StageCombatConfig {
  characters?: readonly string[];
  enemies: readonly string[];
  waves: readonly number[];
}

/** Playfield used to validate out-of-bounds delivery positions. */
export interface DeliveryPlayfield {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readStringList(value: unknown, field: string, stageId: string): string[] {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.some((item) => typeof item !== 'string')
  ) {
    throw new Error(`Stage "${stageId}" must define "${field}" as a list of strings.`);
  }
  return value;
}

function readFiniteNumber(value: unknown, field: string, stageId: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Stage "${stageId}" must define "${field}" as a finite number.`);
  }
  return value;
}

function readRequiredPositiveNumber(value: unknown, field: string, stageId: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new Error(`Stage "${stageId}" must define "${field}" as a positive number.`);
  }
  return value;
}

function readNonNegativeNumber(value: unknown, field: string, stageId: string): number {
  const number = readFiniteNumber(value, field, stageId);
  if (number < 0) {
    throw new Error(`Stage "${stageId}" must define "${field}" as a non-negative number.`);
  }
  return number;
}

function readRoadLane(value: unknown, field: string, stageId: string): RoadLane {
  if (value !== 'far' && value !== 'mid' && value !== 'near') {
    throw new Error(`Stage "${stageId}" must define "${field}" as "far", "mid", or "near".`);
  }
  return value;
}

function readDeliverySide(value: unknown, id: string, stageId: string): DeliverySide {
  if (value !== 'far' && value !== 'near') {
    throw new Error(`Target "${id}" in stage "${stageId}" must use side "far" or "near".`);
  }
  return value;
}

/**
 * Parse the author-facing delivery stage YAML into the engine's delivery
 * config. `playfield` (the stage's own bounds) enables out-of-bounds
 * target validation when provided.
 */
export function parseStageDeliveryConfig(
  source: string,
  stageId: string,
  playfield?: DeliveryPlayfield,
): DeliveryStageConfig {
  let value: unknown;
  try {
    value = load(source);
  } catch (error) {
    throw new Error(`Could not parse delivery YAML for stage "${stageId}".`, { cause: error });
  }

  if (!isRecord(value)) {
    throw new Error(`Delivery YAML for stage "${stageId}" must be a mapping.`);
  }

  const timerSeconds =
    value.timerSeconds === undefined
      ? undefined
      : readRequiredPositiveNumber(value.timerSeconds, 'timerSeconds', stageId);
  const deliveryWindowX = readRequiredPositiveNumber(
    value.deliveryWindowX,
    'deliveryWindowX',
    stageId,
  );
  const throwCooldown = readRequiredPositiveNumber(value.throwCooldown, 'throwCooldown', stageId);
  const finishX =
    value.finishX === undefined
      ? undefined
      : readRequiredPositiveNumber(value.finishX, 'finishX', stageId);
  if (
    playfield &&
    finishX !== undefined &&
    (finishX < playfield.minX || finishX > playfield.maxX)
  ) {
    throw new Error(
      `Finish line in stage "${stageId}" has x ${finishX} outside the playfield ` +
        `(${playfield.minX}..${playfield.maxX}).`,
    );
  }

  if (!Array.isArray(value.targets) || value.targets.length === 0) {
    throw new Error(`Stage "${stageId}" must define "targets" as a non-empty list.`);
  }
  const seenTargetIds = new Set<string>();
  const targets = value.targets.map((item: unknown) => {
    if (!isRecord(item)) {
      throw new Error(`Targets for stage "${stageId}" must be mappings.`);
    }
    const id = item.id;
    if (typeof id !== 'string' || id.length === 0) {
      throw new Error(`Targets for stage "${stageId}" need non-empty string ids.`);
    }
    if (seenTargetIds.has(id)) {
      throw new Error(`Duplicate target id "${id}" in stage "${stageId}".`);
    }
    seenTargetIds.add(id);
    const x = readFiniteNumber(item.x, `targets "${id}" x`, stageId);
    if (playfield && (x < playfield.minX || x > playfield.maxX)) {
      throw new Error(
        `Target "${id}" in stage "${stageId}" has x ${x} outside the playfield ` +
          `(${playfield.minX}..${playfield.maxX}).`,
      );
    }
    const side = readDeliverySide(item.side, id, stageId);
    return { id, x, side };
  });

  let traffic: DeliveryStageConfig['traffic'];
  if (value.traffic !== undefined) {
    if (!Array.isArray(value.traffic) || value.traffic.length === 0) {
      throw new Error(`Stage "${stageId}" must define "traffic" as a non-empty list.`);
    }
    traffic = value.traffic.map((item: unknown) => {
      if (!isRecord(item)) {
        throw new Error(`Traffic actors for stage "${stageId}" must be mappings.`);
      }
      const id = item.id;
      if (typeof id !== 'string' || id.length === 0) {
        throw new Error(`Traffic actors for stage "${stageId}" need non-empty string ids.`);
      }
      if (seenTargetIds.has(id)) {
        throw new Error(`Duplicate actor id "${id}" in stage "${stageId}".`);
      }
      seenTargetIds.add(id);
      const x = readFiniteNumber(item.x, `traffic "${id}" x`, stageId);
      if (playfield && (x < playfield.minX || x > playfield.maxX)) {
        throw new Error(
          `Traffic "${id}" in stage "${stageId}" has x ${x} outside the playfield ` +
            `(${playfield.minX}..${playfield.maxX}).`,
        );
      }
      const lane = readRoadLane(item.lane, `traffic "${id}" lane`, stageId);
      if (item.direction !== 1 && item.direction !== -1) {
        throw new Error(`Traffic "${id}" in stage "${stageId}" must use direction 1 or -1.`);
      }
      const speed = readRequiredPositiveNumber(item.speed, `traffic "${id}" speed`, stageId);
      return { id, x, lane, direction: item.direction, speed };
    });
    // Spawn overlap: two actors in the same lane closer than the vehicle
    // length would start as one overlapping blob (no lane is deep enough
    // to separate them in y), which the collision rule would treat as an
    // unavoidable contact.
    for (let i = 0; i < traffic.length; i += 1) {
      for (let j = i + 1; j < traffic.length; j += 1) {
        const a = traffic[i]!;
        const b = traffic[j]!;
        if (a.lane !== b.lane) continue;
        if (Math.abs(a.x - b.x) < TRAFFIC_VEHICLE_LENGTH_X) {
          throw new Error(
            `Traffic "${a.id}" and "${b.id}" in stage "${stageId}" spawn overlapping in the ` +
              `${a.lane} lane (x ${a.x} vs x ${b.x}).`,
          );
        }
      }
    }
  }

  let rival: DeliveryStageConfig['rival'];
  if (value.rival !== undefined) {
    if (!isRecord(value.rival)) {
      throw new Error(`Stage "${stageId}" must define "rival" as a mapping.`);
    }
    if (value.rival.speed !== undefined && value.rival.speedMultiplier !== undefined) {
      throw new Error(
        `Stage "${stageId}" must define only one of "rival.speed" and "rival.speedMultiplier".`,
      );
    }
    const speed =
      value.rival.speedMultiplier === undefined
        ? { speed: readRequiredPositiveNumber(value.rival.speed, 'rival.speed', stageId) }
        : {
            speedMultiplier: readRequiredPositiveNumber(
              value.rival.speedMultiplier,
              'rival.speedMultiplier',
              stageId,
            ),
          };
    rival = {
      startOffsetX: readFiniteNumber(value.rival.startOffsetX, 'rival.startOffsetX', stageId),
      ...speed,
      reactionDelay: readNonNegativeNumber(
        value.rival.reactionDelay,
        'rival.reactionDelay',
        stageId,
      ),
    };
  }

  const deliveryPauseSeconds =
    value.deliveryPauseSeconds === undefined
      ? undefined
      : readNonNegativeNumber(value.deliveryPauseSeconds, 'deliveryPauseSeconds', stageId);

  return {
    ...(timerSeconds === undefined ? {} : { timerSeconds }),
    deliveryWindowX,
    throwCooldown,
    ...(deliveryPauseSeconds === undefined ? {} : { deliveryPauseSeconds }),
    ...(finishX === undefined ? {} : { finishX }),
    targets,
    ...(traffic === undefined ? {} : { traffic }),
    ...(rival === undefined ? {} : { rival }),
  };
}

/**
 * Parse the author-facing challenge (claw machine) stage YAML into the
 * engine's claw-machine config. `playfield` (the stage's own bounds)
 * enables bounds-vs-playfield validation when provided.
 */
export function parseStageClawMachineConfig(
  source: string,
  stageId: string,
  playfield?: DeliveryPlayfield,
): ClawMachineConfig {
  let value: unknown;
  try {
    value = load(source);
  } catch (error) {
    throw new Error(`Could not parse challenge YAML for stage "${stageId}".`, { cause: error });
  }

  if (!isRecord(value)) {
    throw new Error(`Challenge YAML for stage "${stageId}" must be a mapping.`);
  }

  if (!isRecord(value.bounds)) {
    throw new Error(`Stage "${stageId}" must define "bounds" as a mapping.`);
  }
  const bounds = {
    minX: readFiniteNumber(value.bounds.minX, 'bounds.minX', stageId),
    maxX: readFiniteNumber(value.bounds.maxX, 'bounds.maxX', stageId),
    minY: readFiniteNumber(value.bounds.minY, 'bounds.minY', stageId),
    maxY: readFiniteNumber(value.bounds.maxY, 'bounds.maxY', stageId),
  };
  if (bounds.minX >= bounds.maxX) {
    throw new Error(`Stage "${stageId}" bounds require minX < maxX.`);
  }
  if (bounds.minY >= bounds.maxY) {
    throw new Error(`Stage "${stageId}" bounds require minY < maxY.`);
  }
  if (playfield) {
    if (bounds.minX < playfield.minX || bounds.maxX > playfield.maxX) {
      throw new Error(
        `Stage "${stageId}" bounds (x ${bounds.minX}..${bounds.maxX}) are outside the ` +
          `playfield (${playfield.minX}..${playfield.maxX}).`,
      );
    }
    if (bounds.minY < playfield.minY || bounds.maxY > playfield.maxY) {
      throw new Error(
        `Stage "${stageId}" bounds (y ${bounds.minY}..${bounds.maxY}) are outside the ` +
          `playfield (${playfield.minY}..${playfield.maxY}).`,
      );
    }
  }

  if (!Array.isArray(value.prizes) || value.prizes.length === 0) {
    throw new Error(`Stage "${stageId}" must define "prizes" as a non-empty list.`);
  }
  const seenPrizeIds = new Set<string>();
  const prizes = value.prizes.map((item: unknown) => {
    if (!isRecord(item)) {
      throw new Error(`Prizes for stage "${stageId}" must be mappings.`);
    }
    const id = item.id;
    if (typeof id !== 'string' || id.length === 0) {
      throw new Error(`Prizes for stage "${stageId}" need non-empty string ids.`);
    }
    if (seenPrizeIds.has(id)) {
      throw new Error(`Duplicate prize id "${id}" in stage "${stageId}".`);
    }
    seenPrizeIds.add(id);
    const x = readFiniteNumber(item.x, `prize "${id}" x`, stageId);
    if (x < bounds.minX || x > bounds.maxX) {
      throw new Error(
        `Prize "${id}" in stage "${stageId}" has x ${x} outside the machine bounds ` +
          `(${bounds.minX}..${bounds.maxX}).`,
      );
    }
    const y = readFiniteNumber(item.y, `prize "${id}" y`, stageId);
    if (y < bounds.minY || y > bounds.maxY) {
      throw new Error(
        `Prize "${id}" in stage "${stageId}" has y ${y} outside the machine bounds ` +
          `(${bounds.minY}..${bounds.maxY}).`,
      );
    }
    return { id, x, y };
  });

  // Grip separation: prizes closer than a single claw footprint along
  // either axis could both fit under one grip, making the catch ambiguous
  // (mirrors the traffic spawn-overlap check above).
  for (let i = 0; i < prizes.length; i += 1) {
    for (let j = i + 1; j < prizes.length; j += 1) {
      const a = prizes[i]!;
      const b = prizes[j]!;
      const distance = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
      if (distance < CLAW_PRIZE_MIN_SPACING) {
        throw new Error(
          `Prizes "${a.id}" and "${b.id}" in stage "${stageId}" are closer than the ` +
            `claw footprint (distance ${distance} < ${CLAW_PRIZE_MIN_SPACING}).`,
        );
      }
    }
  }

  const attempts = value.attempts;
  if (typeof attempts !== 'number' || !Number.isInteger(attempts) || attempts < 1) {
    throw new Error(`Stage "${stageId}" must define "attempts" as a positive integer.`);
  }

  return { bounds, prizes, attempts };
}

/**
 * Parse the Donut King challenge YAML into the engine's Donut King config.
 * `playfield` (optional) bounds-checks the donut start position.
 */
export function parseStageDonutKingConfig(
  source: string,
  stageId: string,
  playfield?: DeliveryPlayfield,
): DonutKingConfig {
  let value: unknown;
  try {
    value = load(source);
  } catch (error) {
    throw new Error(`Could not parse challenge YAML for stage "${stageId}".`, { cause: error });
  }
  if (!isRecord(value)) {
    throw new Error(`Challenge YAML for stage "${stageId}" must be a mapping.`);
  }

  const targetHoldSeconds = readRequiredPositiveNumber(
    value.targetHoldSeconds,
    'targetHoldSeconds',
    stageId,
  );

  const snatch = value.snatch;
  if (!isRecord(snatch)) {
    throw new Error(`Stage "${stageId}" must define "snatch" as a mapping.`);
  }
  const rangeX = readRequiredPositiveNumber(snatch.rangeX, 'snatch.rangeX', stageId);
  const rangeY = readRequiredPositiveNumber(snatch.rangeY, 'snatch.rangeY', stageId);
  const cooldown = readRequiredPositiveNumber(snatch.cooldown, 'snatch.cooldown', stageId);

  const initialHolder = value.initialHolder;
  if (initialHolder !== 'player' && initialHolder !== 'rival' && initialHolder !== 'ground') {
    throw new Error(
      `Stage "${stageId}" must define "initialHolder" as "player", "rival", or "ground".`,
    );
  }

  const donutStart = value.donutStart;
  if (!isRecord(donutStart)) {
    throw new Error(`Stage "${stageId}" must define "donutStart" as a mapping.`);
  }
  const donutX = readFiniteNumber(donutStart.x, 'donutStart.x', stageId);
  const donutY = readFiniteNumber(donutStart.y, 'donutStart.y', stageId);
  if (
    playfield &&
    (donutX < playfield.minX ||
      donutX > playfield.maxX ||
      donutY < playfield.minY ||
      donutY > playfield.maxY)
  ) {
    throw new Error(
      `Stage "${stageId}" donutStart (${donutX}, ${donutY}) is outside the playfield ` +
        `(${playfield.minX}..${playfield.maxX}, ${playfield.minY}..${playfield.maxY}).`,
    );
  }

  const rival = value.rival;
  if (!isRecord(rival)) {
    throw new Error(`Stage "${stageId}" must define "rival" as a mapping.`);
  }
  const startOffsetX = readFiniteNumber(rival.startOffsetX, 'rival.startOffsetX', stageId);
  const reactionDelay = readNonNegativeNumber(rival.reactionDelay, 'rival.reactionDelay', stageId);
  const stealCooldown = readRequiredPositiveNumber(
    rival.stealCooldown,
    'rival.stealCooldown',
    stageId,
  );
  const keepOutRadius = readNonNegativeNumber(rival.keepOutRadius, 'rival.keepOutRadius', stageId);

  let speed: number | undefined;
  let speedMultiplier: number | undefined;
  if (rival.speed !== undefined && rival.speedMultiplier !== undefined) {
    throw new Error(
      `Stage "${stageId}" must define only one of "rival.speed" and "rival.speedMultiplier".`,
    );
  } else if (rival.speed !== undefined) {
    speed = readRequiredPositiveNumber(rival.speed, 'rival.speed', stageId);
  } else if (rival.speedMultiplier !== undefined) {
    speedMultiplier = readRequiredPositiveNumber(
      rival.speedMultiplier,
      'rival.speedMultiplier',
      stageId,
    );
  } else {
    throw new Error(`Stage "${stageId}" must define "rival.speed" or "rival.speedMultiplier".`);
  }

  return {
    targetHoldSeconds,
    snatch: { rangeX, rangeY, cooldown },
    initialHolder,
    donutStart: { x: donutX, y: donutY },
    rival: {
      startOffsetX,
      ...(speed !== undefined ? { speed } : {}),
      ...(speedMultiplier !== undefined ? { speedMultiplier } : {}),
      reactionDelay,
      stealCooldown,
      keepOutRadius,
    },
  };
}

/**
 * Parse the author-facing key chain puzzle YAML into the engine's
 * key-puzzle config. One shared ID namespace spans ground keys, crate
 * ids, lock ids, crate contents, and the prize. `playfield` (the stage's
 * own bounds) enables out-of-bounds position validation when provided.
 *
 * Validation: non-empty keys/crates; every crate entry limited to one
 * content definition; every `requiredKeyId` provided by a ground key or
 * crate content; at most one crate per required key and exactly one
 * producer per content id (the prize included); the prize id matches
 * `winItemId` and is produced by exactly one crate; positions inside the
 * playfield; and the chain must reach the prize (`keyChainReachable`).
 */
export function parseStageKeyPuzzleConfig(
  source: string,
  stageId: string,
  playfield?: DeliveryPlayfield,
): KeyPuzzleStageConfig {
  let value: unknown;
  try {
    value = load(source);
  } catch (error) {
    throw new Error(`Could not parse challenge YAML for stage "${stageId}".`, { cause: error });
  }
  if (!isRecord(value)) {
    throw new Error(`Challenge YAML for stage "${stageId}" must be a mapping.`);
  }

  const seenIds = new Set<string>();
  const claimId = (id: string, field: string): void => {
    if (seenIds.has(id)) {
      throw new Error(
        `Stage "${stageId}" defines id "${id}" more than once (in "${field}"); ` +
          `keys, crate ids, lock ids, crate contents, and the prize share one ID namespace.`,
      );
    }
    seenIds.add(id);
  };

  // Claim the prize id first: the crate that produces the prize shares its
  // content id with the prize, so the crate content claim below skips ids
  // that equal the prize id (the producer map still enforces a single
  // producer for it).
  const prize = value.prize;
  if (!isRecord(prize)) {
    throw new Error(`Stage "${stageId}" must define "prize" as a mapping.`);
  }
  const prizeId = prize.id;
  if (typeof prizeId !== 'string' || prizeId.length === 0) {
    throw new Error(`Stage "${stageId}" must define "prize.id" as a string.`);
  }
  claimId(prizeId, 'prize.id');

  const claimPosition = (x: number, y: number, field: string): void => {
    if (
      playfield &&
      (x < playfield.minX || x > playfield.maxX || y < playfield.minY || y > playfield.maxY)
    ) {
      throw new Error(
        `Stage "${stageId}" ${field} (${x}, ${y}) is outside the playfield ` +
          `(${playfield.minX}..${playfield.maxX}, ${playfield.minY}..${playfield.maxY}).`,
      );
    }
  };

  const keysRaw = value.keys;
  if (!Array.isArray(keysRaw) || keysRaw.length === 0) {
    throw new Error(`Stage "${stageId}" must define "keys" as a non-empty list.`);
  }
  const keys = keysRaw.map((entry, index) => {
    if (!isRecord(entry)) {
      throw new Error(`Stage "${stageId}" "keys" entries must be mappings.`);
    }
    const id = entry.id;
    if (typeof id !== 'string' || id.length === 0) {
      throw new Error(`Stage "${stageId}" must define "keys[${index}].id" as a string.`);
    }
    claimId(id, `keys[${index}].id`);
    const x = readFiniteNumber(entry.x, `keys[${index}].x`, stageId);
    const y = readFiniteNumber(entry.y, `keys[${index}].y`, stageId);
    claimPosition(x, y, `keys[${index}]`);
    return { id, x, y };
  });

  const cratesRaw = value.crates;
  if (!Array.isArray(cratesRaw) || cratesRaw.length === 0) {
    throw new Error(`Stage "${stageId}" must define "crates" as a non-empty list.`);
  }
  const crateKnownFields = ['contentId', 'id', 'lockId', 'requiredKeyId', 'x', 'y'];
  const crates = cratesRaw.map((entry, index) => {
    if (!isRecord(entry)) {
      throw new Error(`Stage "${stageId}" "crates" entries must be mappings.`);
    }
    const unknownFields = Object.keys(entry).filter((field) => !crateKnownFields.includes(field));
    if (unknownFields.length > 0) {
      throw new Error(
        `Stage "${stageId}" crates[${index}] must define only ${crateKnownFields.join(', ')} ` +
          `(one content item per container).`,
      );
    }
    const id = entry.id;
    if (typeof id !== 'string' || id.length === 0) {
      throw new Error(`Stage "${stageId}" must define "crates[${index}].id" as a string.`);
    }
    claimId(id, `crates[${index}].id`);
    const lockId = entry.lockId;
    if (typeof lockId !== 'string' || lockId.length === 0) {
      throw new Error(`Stage "${stageId}" must define "crates[${index}].lockId" as a string.`);
    }
    claimId(lockId, `crates[${index}].lockId`);
    const requiredKeyId = entry.requiredKeyId;
    if (typeof requiredKeyId !== 'string' || requiredKeyId.length === 0) {
      throw new Error(
        `Stage "${stageId}" must define "crates[${index}].requiredKeyId" as a string.`,
      );
    }
    const contentId = entry.contentId;
    if (typeof contentId !== 'string' || contentId.length === 0) {
      throw new Error(`Stage "${stageId}" must define "crates[${index}].contentId" as a string.`);
    }
    if (contentId !== prizeId) {
      claimId(contentId, `crates[${index}].contentId`);
    }
    const x = readFiniteNumber(entry.x, `crates[${index}].x`, stageId);
    const y = readFiniteNumber(entry.y, `crates[${index}].y`, stageId);
    claimPosition(x, y, `crates[${index}]`);
    return { id, lockId, requiredKeyId, contentId, x, y };
  });

  // Every required key must exist: a ground key or the content of some crate.
  const keyNamespace = new Set<string>([
    ...keys.map((key) => key.id),
    ...crates.map((crate) => crate.contentId),
  ]);
  for (const crate of crates) {
    if (!keyNamespace.has(crate.requiredKeyId)) {
      throw new Error(
        `Stage "${stageId}" crate "${crate.id}" requires key "${crate.requiredKeyId}", ` +
          `which no ground key or crate content provides.`,
      );
    }
  }

  // At most one crate per required key (strict single-path chains).
  const requirers = new Map<string, string>();
  for (const crate of crates) {
    const existing = requirers.get(crate.requiredKeyId);
    if (existing !== undefined) {
      throw new Error(
        `Stage "${stageId}" key "${crate.requiredKeyId}" is required by both crate "${existing}" ` +
          `and crate "${crate.id}"; at most one crate may require a key.`,
      );
    }
    requirers.set(crate.requiredKeyId, crate.id);
  }

  // Exactly one producer per content id (crates are the only producers).
  const producers = new Map<string, string>();
  for (const crate of crates) {
    const existing = producers.get(crate.contentId);
    if (existing !== undefined) {
      throw new Error(
        `Stage "${stageId}" content "${crate.contentId}" is produced by both crate "${existing}" ` +
          `and crate "${crate.id}"; each content item has exactly one producer.`,
      );
    }
    producers.set(crate.contentId, crate.id);
  }

  const winItemId = value.winItemId;
  if (typeof winItemId !== 'string' || winItemId.length === 0) {
    throw new Error(`Stage "${stageId}" must define "winItemId" as a string.`);
  }
  if (prizeId !== winItemId) {
    throw new Error(
      `Stage "${stageId}" winItemId "${winItemId}" must match prize.id "${prizeId}".`,
    );
  }
  if (!producers.has(prizeId)) {
    throw new Error(`Stage "${stageId}" prize "${prizeId}" must be produced by exactly one crate.`);
  }

  const config: KeyPuzzleStageConfig = {
    keys,
    crates,
    prize: { id: prizeId },
    winItemId,
  };
  if (!keyChainReachable(config)) {
    throw new Error(
      `Stage "${stageId}" key chain is unreachable: the prize "${winItemId}" ` +
        `cannot be opened from the ground keys.`,
    );
  }
  return config;
}

/** Parse the author-facing stage YAML into the engine's combat content fields. */
export function parseStageCombatConfig(source: string, stageId: string): StageCombatConfig {
  let value: unknown;
  try {
    value = load(source);
  } catch (error) {
    throw new Error(`Could not parse combat YAML for stage "${stageId}".`, { cause: error });
  }

  if (!isRecord(value)) {
    throw new Error(`Combat YAML for stage "${stageId}" must be a mapping.`);
  }

  const enemies = readStringList(value.enemies, 'enemies', stageId);
  const characters =
    value.characters === undefined
      ? undefined
      : readStringList(value.characters, 'characters', stageId);
  const waves = value.waves;
  if (
    !Array.isArray(waves) ||
    waves.length === 0 ||
    waves.some((count) => !Number.isInteger(count) || count <= 0)
  ) {
    throw new Error(`Stage "${stageId}" must define "waves" as positive integer enemy counts.`);
  }

  return {
    ...(characters ? { characters } : {}),
    enemies,
    waves,
  };
}
