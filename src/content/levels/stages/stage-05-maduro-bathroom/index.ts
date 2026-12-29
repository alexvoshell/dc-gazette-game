import { PLAYFIELD, VIRTUAL_HEIGHT } from '../../../../engine/constants';
import type { BrawlerLevelDef } from '../../../../engine/schemas';
import combatYaml from './combat.yaml?raw';
import { parseStageCombatConfig } from '../../stageConfig';
import { stage03MaduroCompound } from '../stage-03-maduro-compound';

const combat = parseStageCombatConfig(combatYaml, 'stage-05-maduro-bathroom');
const BATHROOM_MIN_Y = Math.round((VIRTUAL_HEIGHT * 4) / 5);

export const stage05MaduroBathroom: BrawlerLevelDef = {
  ...stage03MaduroCompound,
  id: 'stage-05-maduro-bathroom',
  displayName: 'Stage 5: Maduro Bathroom',
  description: 'Boss showdown against Maduro inside the bathroom wing.',
  playfield: { ...PLAYFIELD, minY: BATHROOM_MIN_Y },
  playerStart: { x: 68, y: 190 },
  enemyPool: combat.enemies,
  waveSizes: combat.waves,
  ...(combat.characters ? { availableCharacterIds: combat.characters } : {}),
  healthCrates: [],
  musicUrl: '/assets/stages/stage-05-maduro-bathroom/music.mp3',
  layers: {
    farUrl: null,
    midUrl: null,
    groundUrl: '/assets/stages/stage-05-maduro-bathroom/ground.png',
    groundFullHeight: true,
  },
};
