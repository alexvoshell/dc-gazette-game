import { PLAYFIELD, STAGE_WIDTH } from '../../../../engine/constants';
import type { ChallengeLevelDef } from '../../../../engine/schemas';
import challengeYaml from './challenge.yaml?raw';
import { parseStageClawMachineConfig } from '../../stageConfig';

// Validated at module load: bounds inside the playfield, unique in-bounds
// prizes spaced a full claw footprint apart, positive attempt count.
const clawMachine = parseStageClawMachineConfig(challengeYaml, 'stage-09-claw-machine', {
  ...PLAYFIELD,
});

export const stage09ClawMachine: ChallengeLevelDef = {
  id: 'stage-09-claw-machine',
  displayName: 'Stage 9: Claw Machine',
  mode: 'challenge',
  description:
    'Arcade cabinet challenge: slide the claw over the prize and drop it. Catch one prize in three tries.',
  // Mirrors the Downtown roster so the Demo path feels like one cast.
  availableCharacterIds: ['lars', 'street-hero', 'commando', 'gwen', 'gabe'],
  stageWidth: STAGE_WIDTH,
  playfield: { ...PLAYFIELD },
  // Inside the cabinet bounds (120..840 / 140..204).
  playerStart: { x: 480, y: 172 },
  // Placeholder presentation: the renderer draws the cabinet, prizes, and
  // claw procedurally (no new asset folders, like the delivery stages).
  layers: {},
  challenge: {
    kind: 'claw-machine',
    clawMachine,
  },
  fallbackPalette: {
    skyTop: '#241a4d',
    skyMid: '#5b2d82',
    skyBottom: '#d95fa0',
    farSkyline: '#31235c',
    midBuilding: '#7a3e8f',
    midTrim: '#4e2a5e',
    midWindow: '#ffd97a',
    midAwning: '#f2c12e',
    midDoor: '#2b5f8e',
    sidewalk: '#9aa0a6',
    curb: '#676d74',
    street: '#40354f',
    laneStripe: '#e7c64d',
    foregroundCurb: '#24272c',
  },
};
