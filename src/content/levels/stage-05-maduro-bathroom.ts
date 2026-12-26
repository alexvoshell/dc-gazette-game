import type { LevelDef } from '../../engine/schemas';
import { stage03MaduroCompound } from './stage-03-maduro-compound';

export const stage05MaduroBathroom: LevelDef = {
  ...stage03MaduroCompound,
  id: 'stage-05-maduro-bathroom',
  displayName: 'Stage 5: Maduro Bathroom',
  description: 'A placeholder stage for the bathroom wing of the Maduro compound.',
  healthCrates: [
    { id: 'bathroom-crate-1', afterWave: 2, offsetX: 48, y: 158 },
    { id: 'bathroom-crate-2', afterWave: 3, offsetX: 48, y: 190 },
  ],
  musicUrl: '/assets/stages/stage-05-maduro-bathroom/music.mp3',
  layers: {
    skyUrl: '/assets/stages/stage-05-maduro-bathroom/sky.png',
    farUrl: '/assets/stages/stage-05-maduro-bathroom/far.png',
    midUrl: null,
    groundUrl: '/assets/stages/stage-05-maduro-bathroom/ground.png',
  },
};
