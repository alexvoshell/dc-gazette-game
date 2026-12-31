import type { LevelDef } from '../../engine/schemas';
import { stage01Downtown } from './stages/stage-01-downtown';
import { stage02NightMarket } from './stages/stage-02-night-market';
import { stage03MaduroCompound } from './stages/stage-03-maduro-compound';
import { stage04MaduroChambers } from './stages/stage-04-maduro-chambers';
import { stage05MaduroBathroom } from './stages/stage-05-maduro-bathroom';
import { stage06PaperRoute } from './stages/stage-06-paper-route';
import { stage07PaperTraffic } from './stages/stage-07-paper-traffic';
import { stage08PaperRace } from './stages/stage-08-paper-race';
import { stage09ClawMachine } from './stages/stage-09-claw-machine';
import { stage10DonutKing } from './stages/stage-10-donut-king';
import { stage11KeyChain } from './stages/stage-11-key-chain';

export const LEVEL_REGISTRY: Readonly<Record<string, LevelDef>> = {
  [stage01Downtown.id]: stage01Downtown,
  [stage02NightMarket.id]: stage02NightMarket,
  [stage03MaduroCompound.id]: stage03MaduroCompound,
  [stage04MaduroChambers.id]: stage04MaduroChambers,
  [stage05MaduroBathroom.id]: stage05MaduroBathroom,
  [stage06PaperRoute.id]: stage06PaperRoute,
  [stage07PaperTraffic.id]: stage07PaperTraffic,
  [stage08PaperRace.id]: stage08PaperRace,
  [stage09ClawMachine.id]: stage09ClawMachine,
  [stage10DonutKing.id]: stage10DonutKing,
  [stage11KeyChain.id]: stage11KeyChain,
};

// Path definitions live in ../paths.ts; re-exported here so content
// consumers keep importing stage/path constants from the levels module.
export { DEFAULT_LEVEL_ID, DEFAULT_PATH_ID, PATH_REGISTRY } from '../paths';
