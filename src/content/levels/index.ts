import type { LevelDef } from '../../engine/schemas';
import { stage01Downtown } from './stage-01-downtown';
import { stage02NightMarket } from './stage-02-night-market';
import { stage03MaduroCompound } from './stage-03-maduro-compound';

export const DEFAULT_LEVEL_ID = stage02NightMarket.id;

export const STAGE_ORDER: readonly string[] = [
  stage01Downtown.id,
  stage02NightMarket.id,
  stage03MaduroCompound.id,
];

export const LEVEL_REGISTRY: Readonly<Record<string, LevelDef>> = {
  [stage01Downtown.id]: stage01Downtown,
  [stage02NightMarket.id]: stage02NightMarket,
  [stage03MaduroCompound.id]: stage03MaduroCompound,
};
