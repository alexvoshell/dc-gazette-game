import { load } from 'js-yaml';
import { TRAFFIC_VEHICLE_LENGTH_X } from '../../engine/delivery';
import type { DeliverySide, DeliveryStageConfig, RoadLane } from '../../engine/schemas';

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
