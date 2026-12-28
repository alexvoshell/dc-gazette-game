import { PLAYFIELD, STAGE_WIDTH } from '../../../../engine/constants';
import type { BrawlerLevelDef } from '../../../../engine/schemas';
import combatYaml from './combat.yaml?raw';
import { parseStageCombatConfig } from '../../stageConfig';

const combat = parseStageCombatConfig(combatYaml, 'stage-01-downtown');

export const stage01Downtown: BrawlerLevelDef = {
  id: 'stage-01-downtown',
  displayName: 'Demo Stage: Downtown Strip',
  mode: 'brawler',
  ...(combat.characters ? { availableCharacterIds: combat.characters } : {}),
  description:
    'A dusk city demo with neighborhood enemy types, set among brick storefronts and alleyways.',
  stageWidth: STAGE_WIDTH,
  playfield: { ...PLAYFIELD },
  playerStart: { x: 68, y: 174 },
  healthCrates: [
    { id: 'downtown-crate-1', afterWave: 2, offsetX: 48, y: 186 },
    { id: 'downtown-crate-2', afterWave: 3, offsetX: 48, y: 158 },
  ],
  musicUrl: '/assets/stages/stage-01-downtown/music.mp3',
  musicStartSeconds: 5,
  enemyPool: combat.enemies,
  waveSizes: combat.waves,
  layers: {
    skyUrl: '/assets/stages/stage-01-downtown/sky.png',
    farUrl: '/assets/stages/stage-01-downtown/far.png',
    midUrl: '/assets/stages/stage-01-downtown/mid.png',
    groundUrl: '/assets/stages/stage-01-downtown/ground.png',
  },
  fallbackPalette: {
    skyTop: '#1c1842',
    skyMid: '#47285d',
    skyBottom: '#c85a3b',
    farSkyline: '#261e4b',
    midBuilding: '#6f3e3b',
    midTrim: '#4e292b',
    midWindow: '#f2c96b',
    midAwning: '#d94d42',
    midDoor: '#2b5f8e',
    sidewalk: '#9aa0a6',
    curb: '#676d74',
    street: '#3b3f47',
    laneStripe: '#e7c64d',
    foregroundCurb: '#24272c',
  },
};
