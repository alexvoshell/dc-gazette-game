import type { BrawlerLevelDef } from '../../../../engine/schemas';
import combatYaml from './combat.yaml?raw';
import { parseStageCombatConfig } from '../../stageConfig';
import { stage03MaduroCompound } from '../stage-03-maduro-compound';

const combat = parseStageCombatConfig(combatYaml, 'stage-04-maduro-chambers');

export const stage04MaduroChambers: BrawlerLevelDef = {
  ...stage03MaduroCompound,
  id: 'stage-04-maduro-chambers',
  displayName: 'Stage 4: Maduro Chambers',
  description: 'Claustrophobic inner chambers overlooking the night skyline.',
  enemyPool: combat.enemies,
  waveSizes: combat.waves,
  ...(combat.characters ? { availableCharacterIds: combat.characters } : {}),
  healthCrates: [
    { id: 'chambers-crate-1', afterWave: 2, offsetX: 48, y: 158 },
    { id: 'chambers-crate-2', afterWave: 3, offsetX: 48, y: 190 },
  ],
  musicUrl: '/assets/stages/stage-04-maduro-chambers/music.mp3',
  layers: {
    skyUrl: '/assets/stages/stage-04-maduro-chambers/sky.png',
    farUrl: '/assets/stages/stage-04-maduro-chambers/far.png',
    midUrl: null,
    groundUrl: '/assets/stages/stage-04-maduro-chambers/ground.png',
    groundFullHeight: true,
  },
};
