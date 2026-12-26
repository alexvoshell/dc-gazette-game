import { PLAYFIELD, STAGE_WIDTH } from '../../engine/constants';
import type { LevelDef } from '../../engine/schemas';
import { commando } from '../characters/commando';
import { maduroGuardEnemy } from '../enemies/maduro-guard';
import { guardCommanderEnemy } from '../enemies/guard-commander';
import { stage02NightMarket } from './stage-02-night-market';

export const stage03MaduroCompound: LevelDef = {
  id: 'stage-03-maduro-compound',
  displayName: 'Stage 3: Maduro Compound',
  description: 'A rain-soaked approach to the fortified compound beneath a mountain skyline.',
  stageWidth: STAGE_WIDTH,
  playfield: { ...PLAYFIELD },
  playerStart: { x: 68, y: 174 },
  healthCrates: [
    { id: 'compound-crate-1', afterWave: 2, offsetX: 48, y: 158 },
    { id: 'compound-crate-2', afterWave: 3, offsetX: 48, y: 190 },
  ],
  enemyPool: [maduroGuardEnemy.id, guardCommanderEnemy.id],
  waveSizes: stage02NightMarket.waveSizes.map((size) => size + 1),
  availableCharacterIds: [commando.id],
  layers: {
    skyUrl: '/assets/stages/stage-03-maduro-compound/sky.png',
    farUrl: '/assets/stages/stage-03-maduro-compound/far.png',
    midUrl: '/assets/stages/stage-03-maduro-compound/mid.png',
    groundUrl: '/assets/stages/stage-03-maduro-compound/ground.png',
  },
  musicUrl: '/assets/stages/stage-03-maduro-compound/music.mp3',
  musicStartSeconds: 5,
  fallbackPalette: {
    ...stage02NightMarket.fallbackPalette,
    skyTop: '#050b20',
    skyMid: '#24133d',
    skyBottom: '#7b3150',
    farSkyline: '#121a35',
    street: '#243038',
  },
};
