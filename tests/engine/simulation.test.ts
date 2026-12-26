import { describe, expect, it } from 'vitest';
import { ENEMY_CONFIG, FIXED_DT, PLAYER_CONFIG, PLAYFIELD } from '../../src/engine/constants';
import { createEmptyRawInput, InputTracker } from '../../src/engine/input';
import { createGameState, stepSimulation } from '../../src/engine/simulation';
import type { RawInput } from '../../src/engine/types';

function makeFrame(overrides: Partial<RawInput> = {}) {
  const raw = { ...createEmptyRawInput(), ...overrides };
  return new InputTracker().update(raw);
}

describe('stepSimulation', () => {
  it('moves the player right and updates facing', () => {
    const state = createGameState();
    const startX = state.player.x;

    stepSimulation(state, makeFrame({ moveX: 1 }), FIXED_DT);

    expect(state.player.x).toBeGreaterThan(startX);
    expect(state.player.facing).toBe(1);
    expect(state.player.state).toBe('walk');
  });

  it('clamps vertical depth movement to the walkable street belt', () => {
    const state = createGameState();
    const tracker = new InputTracker();

    for (let i = 0; i < 200; i += 1) {
      stepSimulation(state, tracker.update({ ...createEmptyRawInput(), moveY: -1 }), FIXED_DT);
    }
    expect(state.player.y).toBe(PLAYFIELD.minY);

    for (let i = 0; i < 200; i += 1) {
      stepSimulation(state, tracker.update({ ...createEmptyRawInput(), moveY: 1 }), FIXED_DT);
    }
    expect(state.player.y).toBe(PLAYFIELD.maxY);
  });

  it('jumps upward on z and returns to the ground', () => {
    const state = createGameState();
    const tracker = new InputTracker();

    stepSimulation(state, tracker.update({ ...createEmptyRawInput(), jump: true }), FIXED_DT);
    expect(state.player.z).toBeGreaterThan(0);
    expect(state.player.state).toBe('jump');

    for (let i = 0; i < 120; i += 1) {
      stepSimulation(state, tracker.update(createEmptyRawInput()), FIXED_DT);
    }

    expect(state.player.z).toBe(0);
    expect(state.player.state).toBe('idle');
  });

  it('lands attacks, triggers hitstop, damages enemies, and awards score on defeat', () => {
    const state = createGameState();
    const enemy = state.enemies[0]!;
    enemy.x = state.player.x + 30;
    enemy.y = state.player.y;
    enemy.hp = PLAYER_CONFIG.attackDamage;

    // Neutralize other enemies for an isolated combat test
    for (const other of state.enemies.slice(1)) {
      other.state = 'defeated';
    }

    const tracker = new InputTracker();
    stepSimulation(state, tracker.update({ ...createEmptyRawInput(), attack: true }), FIXED_DT);

    // Advance into active attack window
    for (let i = 0; i < 8; i += 1) {
      stepSimulation(state, tracker.update(createEmptyRawInput()), FIXED_DT);
    }

    expect(enemy.hp).toBe(0);
    expect(enemy.state).toBe('defeated');
    expect(state.score).toBe(ENEMY_CONFIG.scoreValue);
    expect(state.combatHitCount).toBe(1);
  });

  it('does not report a hit when a punch misses', () => {
    const state = createGameState();
    const tracker = new InputTracker();
    stepSimulation(state, tracker.update({ ...createEmptyRawInput(), attack: true }), FIXED_DT);
    for (let i = 0; i < 8; i += 1) {
      stepSimulation(state, tracker.update(createEmptyRawInput()), FIXED_DT);
    }
    expect(state.combatHitCount).toBe(0);
  });

  it('toggles pause without advancing simulation ticks while paused', () => {
    const state = createGameState();
    const tracker = new InputTracker();

    stepSimulation(state, tracker.update({ ...createEmptyRawInput(), pause: true }), FIXED_DT);
    expect(state.paused).toBe(true);
    const pausedTick = state.tick;

    stepSimulation(state, tracker.update({ ...createEmptyRawInput(), moveX: 1 }), FIXED_DT);
    expect(state.tick).toBe(pausedTick);

    stepSimulation(state, tracker.update({ ...createEmptyRawInput(), pause: true }), FIXED_DT);
    expect(state.paused).toBe(false);
  });
});
