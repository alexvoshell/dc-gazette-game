import { PLAYFIELD, STAGE_WIDTH } from '../../engine/constants';
import type { LevelDef } from '../../engine/schemas';

export const stage01Downtown: LevelDef = {
  id: 'stage-01-downtown',
  displayName: 'Demo Stage: Downtown Strip',
  description: 'A dusk city demo with every enemy type, set among brick storefronts and alleyways.',
  stageWidth: STAGE_WIDTH,
  playfield: { ...PLAYFIELD },
  playerStart: { x: 68, y: 174 },
  spawns: [
    { id: 's1-brawler-1', enemyId: 'brawler', x: 210, y: 166 },
    { id: 's1-sprinter-1', enemyId: 'sprinter', x: 272, y: 192 },
    { id: 's1-brawler-2', enemyId: 'brawler', x: 420, y: 160 },
    { id: 's1-sprinter-2', enemyId: 'sprinter', x: 520, y: 186 },
    { id: 's1-street-tough-1', enemyId: 'street-tough', x: 620, y: 178 },
    { id: 's1-gang-banger-1', enemyId: 'gang-banger', x: 720, y: 160 },
    { id: 's1-rudo-1', enemyId: 'rudo', x: 820, y: 186 },
  ],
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
