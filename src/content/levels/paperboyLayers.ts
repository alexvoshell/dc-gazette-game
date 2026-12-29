import type { StageLayersSpec } from '../../engine/schemas';

/** Shared residential artwork for the Paperboy delivery route. */
export const paperboyLayers: StageLayersSpec = {
  skyUrl: '/assets/stages/paperboy-neighborhood/sky.png',
  farUrl: '/assets/stages/paperboy-neighborhood/far.png',
  midUrl: '/assets/stages/paperboy-neighborhood/mid.png',
  groundUrl: '/assets/stages/paperboy-neighborhood/ground.png',
};

/** Equal thirds of the supplied Paperboy track, in stage order. */
export const paperboyMusicUrls = [
  '/assets/audio/paperboy-part-1.m4a',
  '/assets/audio/paperboy-part-2.m4a',
  '/assets/audio/paperboy-part-3.m4a',
] as const;
