import { PLAYFIELD, STAGE_WIDTH } from '../../../../engine/constants';
import type { ChallengeLevelDef } from '../../../../engine/schemas';
import keychainYaml from './keychain.yaml?raw';
import { parseStageKeyPuzzleConfig } from '../../stageConfig';

// Validated at module load: one shared ID namespace, key/lock
// references, one content item per container, exactly one producer per
// content id (prize included), positions inside the playfield, and the
// chain reaching the prize from the ground keys.
const keyPuzzle = parseStageKeyPuzzleConfig(keychainYaml, 'stage-11-key-chain', {
  ...PLAYFIELD,
});

export const stage11KeyChain: ChallengeLevelDef = {
  id: 'stage-11-key-chain',
  displayName: 'Stage 11: Key Chain',
  mode: 'challenge',
  description:
    'Key chain puzzle: grab the key on the far side, carry it back, and open crates 1, 3, then 2 to collect the Gazette Crown.',
  // The brawler heroes only, per the Demo roster ruling.
  availableCharacterIds: ['lars', 'street-hero'],
  stageWidth: STAGE_WIDTH,
  playfield: { ...PLAYFIELD },
  // Left side of the stage; key-a sits at the right edge (x 896), so the
  // player carries it back across the route.
  playerStart: { x: 68, y: 174 },
  // Placeholder presentation: the renderer draws keys, crates, and the
  // prize procedurally (no new asset folders, like the delivery stages).
  layers: {},
  challenge: {
    kind: 'key-puzzle',
    keyPuzzle,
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
