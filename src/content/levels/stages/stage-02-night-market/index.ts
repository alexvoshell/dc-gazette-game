import { PLAYFIELD, STAGE_WIDTH } from '../../../../engine/constants';
import type { BrawlerLevelDef } from '../../../../engine/schemas';
import combatYaml from './combat.yaml?raw';
import { parseStageCombatConfig } from '../../stageConfig';

const combat = parseStageCombatConfig(combatYaml, 'stage-02-night-market');

export const stage02NightMarket: BrawlerLevelDef = {
  id: 'stage-02-night-market',
  displayName: 'Stage 2: Night Market',
  mode: 'brawler',
  description: 'A neighborhood market street beneath a glowing violet city skyline.',
  ...(combat.characters ? { availableCharacterIds: combat.characters } : {}),
  stageWidth: STAGE_WIDTH,
  playfield: { ...PLAYFIELD },
  playerStart: { x: 68, y: 174 },
  backgroundWalkers: [
    {
      id: 'market-caracas-lead',
      sheetUrl: '/assets/sprites/background/caracas-lead/sheet.png',
      minX: 210,
      maxX: 380,
      y: 130,
      speed: 12,
      scale: 0.68,
      phaseSeconds: 4,
    },
  ],
  healthCrates: [
    { id: 'market-crate-1', afterWave: 2, offsetX: 48, y: 158 },
    { id: 'market-crate-2', afterWave: 3, offsetX: 48, y: 190 },
  ],
  enemyPool: combat.enemies,
  waveSizes: combat.waves,
  layers: {
    skyUrl: '/assets/stages/stage-02-night-market/sky.png',
    farUrl: '/assets/stages/stage-02-night-market/far.png',
    midUrl: '/assets/stages/stage-02-night-market/mid.png',
    groundUrl: '/assets/stages/stage-02-night-market/ground.png',
  },
  musicUrl: '/assets/stages/stage-02-night-market/music.mp3',
  musicStartSeconds: 5,
  completionCutsceneUrl: '/assets/cutscenes/night-market-complete.mp4',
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
