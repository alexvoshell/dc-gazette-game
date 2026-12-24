import { describe, expect, it } from 'vitest';
import { boxesOverlap2D5, getPlayerAttackBox, getPlayerHurtBox } from '../../src/engine/combat';
import { PLAYER_CONFIG } from '../../src/engine/constants';
import { createGameState } from '../../src/engine/simulation';

describe('boxesOverlap2D5', () => {
  const base = {
    x: 100,
    y: 160,
    z: 0,
    width: 20,
    height: 36,
    depth: 10,
  };

  it('detects overlap when X, Y depth lane, and Z height align', () => {
    const target = { ...base, x: 112, y: 166, z: 0 };
    expect(boxesOverlap2D5(base, target)).toBe(true);
  });

  it('misses when separated horizontally (X)', () => {
    const target = { ...base, x: 140 };
    expect(boxesOverlap2D5(base, target)).toBe(false);
  });

  it('misses when outside the belt-scroller depth tolerance (Y)', () => {
    const target = { ...base, y: 180 };
    expect(boxesOverlap2D5(base, target)).toBe(false);
  });

  it('misses when one actor jumps cleanly above the other (Z)', () => {
    const airborne = { ...base, z: 40 };
    expect(boxesOverlap2D5(base, airborne)).toBe(false);
  });
});

describe('getPlayerAttackBox', () => {
  it('returns null outside the active attack window', () => {
    const state = createGameState();
    state.player.state = 'attack';
    state.player.stateTimer = 0.01;
    expect(getPlayerAttackBox(state.player)).toBeNull();
  });

  it('projects in front of the player based on facing direction', () => {
    const state = createGameState();
    state.player.state = 'attack';
    state.player.stateTimer = PLAYER_CONFIG.attackActiveStart;

    state.player.facing = 1;
    const rightBox = getPlayerAttackBox(state.player);
    expect(rightBox).not.toBeNull();
    expect(rightBox!.x).toBeGreaterThan(state.player.x);

    state.player.facing = -1;
    const leftBox = getPlayerAttackBox(state.player);
    expect(leftBox).not.toBeNull();
    expect(leftBox!.x).toBeLessThan(state.player.x);
  });

  it('builds a hurtbox anchored at ground height z', () => {
    const state = createGameState();
    state.player.z = 12;
    const hurtBox = getPlayerHurtBox(state.player);
    expect(hurtBox.z).toBe(12);
    expect(hurtBox.height).toBe(PLAYER_CONFIG.bodyHeight);
  });
});
