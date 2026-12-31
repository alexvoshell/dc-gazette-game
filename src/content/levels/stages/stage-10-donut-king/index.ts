import { PLAYFIELD, STAGE_WIDTH } from '../../../../engine/constants';
import type { ChallengeLevelDef } from '../../../../engine/schemas';
import challengeYaml from './challenge.yaml?raw';
import { parseStageDonutKingConfig } from '../../stageConfig';
import { paperboyLayers, paperboyMusicUrls } from '../../paperboyLayers';

// Validated at module load: positive target hold, positive snatch reach,
// donut start inside the playfield, exactly one rival speed field.
const donutKing = parseStageDonutKingConfig(challengeYaml, 'stage-10-donut-king', {
  ...PLAYFIELD,
});

export const stage10DonutKing: ChallengeLevelDef = {
  id: 'stage-10-donut-king',
  displayName: 'Stage 10: Donut King',
  mode: 'challenge',
  description:
    'Possession challenge: hold the donut to build your timer, snatch it back from the rival, and be the first to 8 seconds of total hold.',
  availableCharacterIds: ['gwen', 'gabe'],
  stageWidth: STAGE_WIDTH,
  playfield: { ...PLAYFIELD },
  playerStart: { x: 480, y: 172 },
  layers: paperboyLayers,
  musicUrl: paperboyMusicUrls[2],
  challenge: {
    kind: 'donut-king',
    donutKing,
  },
  fallbackPalette: {
    skyTop: '#2b3a67',
    skyMid: '#7a5c8e',
    skyBottom: '#f2b263',
    farSkyline: '#3a3560',
    midBuilding: '#6b5a72',
    midTrim: '#4a3f58',
    midWindow: '#ffd97a',
    midAwning: '#d97b4a',
    midDoor: '#3f5d7a',
    sidewalk: '#a8a49c',
    curb: '#75716b',
    street: '#43464e',
    laneStripe: '#e7c64d',
    foregroundCurb: '#26282d',
  },
};
