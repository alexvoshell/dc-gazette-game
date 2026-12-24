import type { LevelDef } from '../../engine/schemas';
import { stage01Downtown } from './stage-01-downtown';

export const DEFAULT_LEVEL_ID = stage01Downtown.id;

export const STAGE_ORDER: readonly string[] = [stage01Downtown.id];

export const LEVEL_REGISTRY: Readonly<Record<string, LevelDef>> = {
  [stage01Downtown.id]: stage01Downtown,
};
