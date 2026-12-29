import type { BrawlerLevelDef } from '../../../../engine/schemas';
import combatYaml from './combat.yaml?raw';
import { parseStageCombatConfig } from '../../stageConfig';
import { stage03MaduroCompound } from '../stage-03-maduro-compound';

const combat = parseStageCombatConfig(combatYaml, 'stage-05-maduro-bathroom');

export const stage05MaduroBathroom: BrawlerLevelDef = {
  ...stage03MaduroCompound,
  id: 'stage-05-maduro-bathroom',
  displayName: 'Stage 5: Maduro Bathroom',
  description: 'Boss showdown against Maduro inside the bathroom wing.',
  enemyPool: combat.enemies,
  waveSizes: combat.waves,
  ...(combat.characters ? { availableCharacterIds: combat.characters } : {}),
  healthCrates: [],
  musicUrl: '/assets/stages/stage-05-maduro-bathroom/music.mp3',
  layers: {
    skyUrl: '/assets/stages/stage-05-maduro-bathroom/sky.png',
    farUrl: '/assets/stages/stage-05-maduro-bathroom/far.png',
    midUrl: null,
    groundUrl: '/assets/stages/stage-05-maduro-bathroom/ground.png',
  },
};
