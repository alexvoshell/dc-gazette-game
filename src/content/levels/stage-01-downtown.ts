import { PLAYFIELD, STAGE_WIDTH } from '../../engine/constants';
import type { LevelDef } from '../../engine/schemas';
import { ENEMY_REGISTRY } from '../enemies';

export const stage01Downtown: LevelDef = {
  id: 'stage-01-downtown',
  displayName: 'Demo Stage: Downtown Strip',
  description: 'A dusk city demo with every enemy type, set among brick storefronts and alleyways.',
  stageWidth: STAGE_WIDTH,
  playfield: { ...PLAYFIELD },
  playerStart: { x: 68, y: 174 },
  backgroundWalkers: [
    {
      id: 'downtown-caracas-lead',
      sheetUrl: '/assets/sprites/background/caracas-lead/sheet.png',
      minX: 125,
      maxX: 285,
      y: 130,
      speed: 13,
      scale: 0.68,
      phaseSeconds: 2,
    },
  ],
  healthCrates: [
    { id: 'downtown-crate-1', afterWave: 2, offsetX: 48, y: 186 },
    { id: 'downtown-crate-2', afterWave: 3, offsetX: 48, y: 158 },
  ],
  musicUrl: '/assets/stages/stage-01-downtown/music.mp3',
  musicStartSeconds: 5,
  enemyPool: Object.keys(ENEMY_REGISTRY),
  waveSizes: [2, 2, 2, 2],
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
