import { describe, expect, it } from 'vitest';
import { FIXED_DT, MAX_FRAME_DELTA } from '../../src/engine/constants';
import { advanceTimestep, createTimestepState } from '../../src/engine/loop';

describe('advanceTimestep', () => {
  it('returns 0 ticks for zero or negative deltas', () => {
    const state = createTimestepState();
    expect(advanceTimestep(state, 0)).toBe(0);
    expect(advanceTimestep(state, -0.05)).toBe(0);
  });

  it('accumulates sub-tick deltas until a full fixed step elapses', () => {
    const state = createTimestepState();
    expect(advanceTimestep(state, FIXED_DT * 0.5)).toBe(0);
    expect(advanceTimestep(state, FIXED_DT * 0.5)).toBe(1);
    expect(state.accumulator).toBeCloseTo(0, 6);
  });

  it('clamps large frame spikes to prevent spiral-of-death ticks', () => {
    const state = createTimestepState();
    const steps = advanceTimestep(state, 5.0, FIXED_DT, MAX_FRAME_DELTA);
    expect(steps).toBe(Math.floor(MAX_FRAME_DELTA / FIXED_DT + 1e-9));
  });
});
