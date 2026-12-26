import type { BackgroundWalkerDef } from './schemas';
import type { Facing } from './types';

/** Sample a looping sidewalk walk, including a short pause at each end. */
export function sampleBackgroundWalker(
  walker: BackgroundWalkerDef,
  elapsed: number,
): {
  x: number;
  facing: Facing;
  walking: boolean;
} {
  const distance = walker.maxX - walker.minX;
  if (distance <= 0 || walker.speed <= 0) {
    return { x: walker.minX, facing: 1, walking: false };
  }
  const travel = distance / walker.speed;
  const pause = 0.4;
  const period = 2 * (travel + pause);
  const time = (((elapsed + walker.phaseSeconds) % period) + period) % period;
  if (time < travel) {
    return { x: walker.minX + time * walker.speed, facing: 1, walking: true };
  }
  if (time < travel + pause) return { x: walker.maxX, facing: 1, walking: false };
  if (time < 2 * travel + pause) {
    return { x: walker.maxX - (time - travel - pause) * walker.speed, facing: -1, walking: true };
  }
  return { x: walker.minX, facing: -1, walking: false };
}
