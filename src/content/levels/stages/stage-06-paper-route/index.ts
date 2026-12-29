import { PLAYFIELD, STAGE_WIDTH } from '../../../../engine/constants';
import type { DeliveryLevelDef } from '../../../../engine/schemas';
import deliveryYaml from './delivery.yaml?raw';
import { parseStageDeliveryConfig } from '../../stageConfig';
import { paperboyLayers, paperboyMusicUrls } from '../../paperboyLayers';

const delivery = parseStageDeliveryConfig(deliveryYaml, 'stage-06-paper-route', { ...PLAYFIELD });

export const stage06PaperRoute: DeliveryLevelDef = {
  id: 'stage-06-paper-route',
  displayName: 'Stage 6: Paper Route',
  mode: 'delivery',
  description: 'A dawn street run: deliver six papers to six mailboxes before the clock runs out.',
  availableCharacterIds: ['gwen', 'gabe'],
  stageWidth: STAGE_WIDTH,
  playfield: { ...PLAYFIELD },
  playerStart: { x: 68, y: 174 },
  layers: paperboyLayers,
  musicUrl: paperboyMusicUrls[0],
  completionCutsceneUrl: '/assets/cutscenes/paper-route-complete.mp4',
  delivery,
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
