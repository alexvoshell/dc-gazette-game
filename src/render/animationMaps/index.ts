import type { AnimationMapDef } from '../../engine/schemas';
import { standard64AnimationMap } from './standard64';

export const ANIMATION_MAPS: Readonly<Record<string, AnimationMapDef>> = {
  [standard64AnimationMap.id]: standard64AnimationMap,
};

export function getAnimationMap(id: string): AnimationMapDef | undefined {
  return ANIMATION_MAPS[id];
}
