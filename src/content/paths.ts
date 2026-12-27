import type { PathDef } from '../engine/schemas';
import { stage01Downtown } from './levels/stages/stage-01-downtown';
import { stage02NightMarket } from './levels/stages/stage-02-night-market';
import { stage03MaduroCompound } from './levels/stages/stage-03-maduro-compound';
import { stage04MaduroChambers } from './levels/stages/stage-04-maduro-chambers';
import { stage05MaduroBathroom } from './levels/stages/stage-05-maduro-bathroom';

/** Quick single-stage trial run on the Downtown Strip. */
export const demoPath: PathDef = {
  id: 'demo',
  displayName: 'Demo',
  description: 'One quick stage on the Downtown Strip.',
  levelIds: [stage01Downtown.id],
};

/** The full current route from the Night Market into the Maduro household. */
export const nightMarketCampaign: PathDef = {
  id: 'night-market-campaign',
  displayName: 'Night Market Campaign',
  description: 'Night Market, then into the Maduro household.',
  levelIds: [
    stage02NightMarket.id,
    stage03MaduroCompound.id,
    stage04MaduroChambers.id,
    stage05MaduroBathroom.id,
  ],
};

export const PATH_REGISTRY: Readonly<Record<string, PathDef>> = {
  [demoPath.id]: demoPath,
  [nightMarketCampaign.id]: nightMarketCampaign,
};

/**
 * The campaign is the default path so the splash screen keeps showcasing
 * the Night Market (the campaign's first stage) and the menu opens on the
 * full route, matching the pre-path behavior.
 */
export const DEFAULT_PATH_ID = nightMarketCampaign.id;

/**
 * First stage of the default path. Kept because `createGameState()` in
 * src/engine/simulation.ts falls back to `content.defaultLevelId` when a
 * game starts without naming a level.
 */
export const DEFAULT_LEVEL_ID = stage02NightMarket.id;
