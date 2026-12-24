import type { LevelDef } from '../../engine/schemas';
import { stage01Downtown } from './stage-01-downtown';
import { stage02NightMarket } from './stage-02-night-market';

export const DEFAULT_LEVEL_ID = stage02NightMarket.id;

export const STAGE_ORDER: readonly string[] = [stage01Downtown.id, stage02NightMarket.id];

export const LEVEL_REGISTRY: Readonly<Record<string, LevelDef>> = {
  [stage01Downtown.id]: stage01Downtown,
  [stage02NightMarket.id]: stage02NightMarket,
};
