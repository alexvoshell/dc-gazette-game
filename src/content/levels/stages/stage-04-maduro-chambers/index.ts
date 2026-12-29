import { PLAYFIELD, VIRTUAL_HEIGHT } from '../../../../engine/constants';
import type { BrawlerLevelDef } from '../../../../engine/schemas';
import combatYaml from './combat.yaml?raw';
import { parseStageCombatConfig } from '../../stageConfig';
import { stage03MaduroCompound } from '../stage-03-maduro-compound';

const combat = parseStageCombatConfig(combatYaml, 'stage-04-maduro-chambers');
const CHAMBERS_MIN_Y = Math.round((VIRTUAL_HEIGHT * 4) / 5);

export const stage04MaduroChambers: BrawlerLevelDef = {
  ...stage03MaduroCompound,
  id: 'stage-04-maduro-chambers',
  displayName: 'Stage 4: Maduro Chambers',
  description: 'Claustrophobic inner chambers overlooking the night sky.',
  playfield: { ...PLAYFIELD, minY: CHAMBERS_MIN_Y },
  playerStart: { x: 68, y: 196 },
  enemyPool: combat.enemies,
  waveSizes: combat.waves,
  ...(combat.characters ? { availableCharacterIds: combat.characters } : {}),
  healthCrates: [
    { id: 'chambers-crate-1', afterWave: 2, offsetX: 48, y: 188 },
    { id: 'chambers-crate-2', afterWave: 3, offsetX: 48, y: 204 },
  ],
  musicUrl: '/assets/stages/stage-04-maduro-chambers/music.mp3',
  layers: {
    skyUrl: '/assets/stages/stage-04-maduro-chambers/sky.png',
    farUrl: null,
    midUrl: null,
    groundUrl: '/assets/stages/stage-04-maduro-chambers/ground.png',
    groundFullHeight: true,
  },
};
