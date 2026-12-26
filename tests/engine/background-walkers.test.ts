import { describe, expect, it } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { sampleBackgroundWalker } from '../../src/engine/backgroundWalkers';

describe('background walkers', () => {
  it('walks, pauses, turns and returns within its assigned range', () => {
    const walker = {
      id: 'test',
      sheetUrl: '/assets/test.png',
      minX: 10,
      maxX: 30,
      y: 136,
      speed: 10,
      scale: 0.68,
      phaseSeconds: 0,
    };
    expect(sampleBackgroundWalker(walker, 1)).toEqual({ x: 20, facing: 1, walking: true });
    expect(sampleBackgroundWalker(walker, 2.2)).toEqual({ x: 30, facing: 1, walking: false });
    const returning = sampleBackgroundWalker(walker, 3.4);
    expect(returning.x).toBeCloseTo(20);
    expect(returning.facing).toBe(-1);
    expect(returning.walking).toBe(true);
    expect(sampleBackgroundWalker(walker, 4.6)).toEqual({ x: 10, facing: -1, walking: false });
    expect(sampleBackgroundWalker(walker, 5.8).x).toBeCloseTo(20);
  });

  it('keeps Caracas Lead on the Night Market sidewalk only', () => {
    for (const level of Object.values(GAME_CONTENT.levels)) {
      if (level.id !== 'stage-02-night-market') {
        expect(level.backgroundWalkers ?? []).toHaveLength(0);
        continue;
      }
      expect(level.backgroundWalkers).toHaveLength(1);
      for (const walker of level.backgroundWalkers ?? []) {
        expect(walker.minX).toBeGreaterThanOrEqual(level.playfield.minX);
        expect(walker.maxX).toBeLessThanOrEqual(level.playfield.maxX);
        expect(walker.y).toBeLessThan(level.playfield.minY);
        expect(walker.speed).toBeGreaterThan(0);
        expect(walker.scale).toBeGreaterThan(0);
      }
    }
  });
});
