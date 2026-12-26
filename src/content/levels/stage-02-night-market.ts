import { PLAYFIELD, STAGE_WIDTH } from '../../engine/constants';
import type { LevelDef } from '../../engine/schemas';

export const stage02NightMarket: LevelDef = {
  id: 'stage-02-night-market',
  displayName: 'Stage 2: Night Market',
  description: 'A neighborhood market street beneath a glowing violet city skyline.',
  stageWidth: STAGE_WIDTH,
  playfield: { ...PLAYFIELD },
  playerStart: { x: 68, y: 174 },
  spawns: [
    { id: 's2-brawler-1', enemyId: 'brawler', x: 210, y: 166 },
    { id: 's2-sprinter-1', enemyId: 'sprinter', x: 272, y: 192 },
    { id: 's2-street-tough-1', enemyId: 'street-tough', x: 356, y: 178 },
    { id: 's2-gang-banger-1', enemyId: 'gang-banger', x: 420, y: 160 },
    { id: 's2-rudo-1', enemyId: 'rudo', x: 520, y: 186 },
  ],
  layers: {
    skyUrl: '/assets/stages/stage-02-night-market/sky.png',
    farUrl: '/assets/stages/stage-02-night-market/far.png',
    midUrl: '/assets/stages/stage-02-night-market/mid.png',
    groundUrl: '/assets/stages/stage-02-night-market/ground.png',
  },
  musicUrl: '/assets/audio/night-market.mp3',
  musicStartSeconds: 5,
  fallbackPalette: {
    skyTop: '#061b43',
    skyMid: '#52145d',
    skyBottom: '#f79b24',
    farSkyline: '#28254f',
    midBuilding: '#75604c',
    midTrim: '#302d3f',
    midWindow: '#f8c962',
    midAwning: '#d97638',
    midDoor: '#344f70',
    sidewalk: '#8d817b',
    curb: '#5d5358',
    street: '#343541',
    laneStripe: '#b3975b',
    foregroundCurb: '#22232c',
  },
};
