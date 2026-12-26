import { load } from 'js-yaml';

export interface StageCombatConfig {
  characters?: readonly string[];
  enemies: readonly string[];
  waves: readonly number[];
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
