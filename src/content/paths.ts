import type { PathDef } from '../engine/schemas';
import { stage01Downtown } from './levels/stages/stage-01-downtown';
import { stage02NightMarket } from './levels/stages/stage-02-night-market';
import { stage03MaduroCompound } from './levels/stages/stage-03-maduro-compound';
import { stage04MaduroChambers } from './levels/stages/stage-04-maduro-chambers';
import { stage05MaduroBathroom } from './levels/stages/stage-05-maduro-bathroom';
import { stage06PaperRoute } from './levels/stages/stage-06-paper-route';
import { stage07PaperTraffic } from './levels/stages/stage-07-paper-traffic';
import { stage08PaperRace } from './levels/stages/stage-08-paper-race';
import { stage09ClawMachine } from './levels/stages/stage-09-claw-machine';
import { stage10DonutKing } from './levels/stages/stage-10-donut-king';
import { stage11KeyChain } from './levels/stages/stage-11-key-chain';

/**
 * Trial run on the Downtown Strip, then the three Demo challenge stages:
 * the Claw Machine, Donut King of the Hill, and the Key Chain puzzle.
 */
export const demoPath: PathDef = {
  id: 'demo',
  displayName: 'Demo',
  description:
    'One quick stage on the Downtown Strip, then three challenge stages: the claw machine, Donut King, then the key chain puzzle.',
  levelIds: [stage01Downtown.id, stage09ClawMachine.id, stage10DonutKing.id, stage11KeyChain.id],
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

/**
 * Paperboy demo path: the timed Paper Route, the Traffic Route, then the
 * Delivery Race (the path's final stage; completing it returns to the
 * title screen).
 */
export const paperboyPath: PathDef = {
  id: 'paperboy',
  displayName: 'Paperboy',
  description: 'Deliver the papers on time — a paperboy route run.',
  levelIds: [stage06PaperRoute.id, stage07PaperTraffic.id, stage08PaperRace.id],
};

export const PATH_REGISTRY: Readonly<Record<string, PathDef>> = {
  [demoPath.id]: demoPath,
  [nightMarketCampaign.id]: nightMarketCampaign,
  [paperboyPath.id]: paperboyPath,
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
