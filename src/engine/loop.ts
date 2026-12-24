import { FIXED_DT, MAX_FRAME_DELTA } from './constants';

export interface TimestepState {
  accumulator: number;
}

export function createTimestepState(): TimestepState {
  return { accumulator: 0 };
}

/**
 * Advances a fixed-timestep accumulator and returns how many deterministic
 * simulation ticks should be executed for this rendered frame.
 */
export function advanceTimestep(
  state: TimestepState,
  frameDeltaSeconds: number,
  fixedDt: number = FIXED_DT,
  maxFrameDelta: number = MAX_FRAME_DELTA,
): number {
  if (!Number.isFinite(frameDeltaSeconds) || frameDeltaSeconds <= 0) {
    return 0;
  }

  const clamped = Math.min(frameDeltaSeconds, maxFrameDelta);
  state.accumulator += clamped;

  let steps = 0;
  while (state.accumulator + 1e-9 >= fixedDt) {
    state.accumulator = Math.max(0, state.accumulator - fixedDt);
    steps += 1;
  }

  return steps;
}
