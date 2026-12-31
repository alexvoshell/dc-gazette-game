import { describe, expect, it } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { ENEMY_CONFIG, FIXED_DT, PLAYER_CONFIG, PLAYFIELD } from '../../src/engine/constants';
import { createEmptyRawInput, InputTracker } from '../../src/engine/input';
import { createGameState, stepSimulation } from '../../src/engine/simulation';
import { asBrawlerLevel } from '../../src/engine/schemas';
import {
  asBrawlerState,
  asChallengeState,
  asClawMachineState,
  type ChallengeGameState,
  type ClawMachineState,
  type RawInput,
} from '../../src/engine/types';

function makeFrame(overrides: Partial<RawInput> = {}) {
  const raw = { ...createEmptyRawInput(), ...overrides };
  return new InputTracker().update(raw);
}

/** Narrows the claw-machine sub-state (stage-09 is a claw machine). */
function claw(state: ChallengeGameState): ClawMachineState {
  return asClawMachineState(state);
}

describe('stepSimulation', () => {
  it('spawns and advances deterministic waves until the stage is clear', () => {
    const state = createGameState(GAME_CONTENT, {
      levelId: 'stage-01-downtown',
      randomSeed: 1234,
    });
    const replay = createGameState(GAME_CONTENT, {
      levelId: 'stage-01-downtown',
      randomSeed: 1234,
    });
    asBrawlerState(state);
    asBrawlerState(replay);

    expect(state.waveCount).toBe(4);
    expect(state.waveIndex).toBe(0);
    expect(state.enemies).toHaveLength(2);
    expect(state.enemies.map((enemy) => enemy.kind)).toEqual(
      replay.enemies.map((enemy) => enemy.kind),
    );

    for (let waveIndex = 0; waveIndex < state.waveCount; waveIndex += 1) {
      expect(state.waveIndex).toBe(waveIndex);
      const currentWave = state.enemies.filter((enemy) => enemy.waveIndex === waveIndex);
      expect(currentWave).toHaveLength(2);
      for (const enemy of currentWave) enemy.state = 'defeated';

      stepSimulation(state, makeFrame(), FIXED_DT, GAME_CONTENT);
      expect(state.awaitingWaveAdvance).toBe(true);
      expect(state.waveIndex).toBe(waveIndex);
      expect(state.enemies).toHaveLength((waveIndex + 1) * 2);

      for (let step = 0; step < 24; step += 1) {
        stepSimulation(state, makeFrame({ moveX: 1 }), FIXED_DT, GAME_CONTENT);
      }
      expect(state.stageCleared).toBe(waveIndex === state.waveCount - 1);
      if (waveIndex < state.waveCount - 1) {
        expect(state.waveIndex).toBe(waveIndex + 1);
        expect(state.awaitingWaveAdvance).toBe(false);
      }
    }
  });

  it('uses the configured Night Market wave sizes and enemy pool', () => {
    const state = createGameState(GAME_CONTENT, {
      levelId: 'stage-02-night-market',
      randomSeed: 4321,
    });
    asBrawlerState(state);
    const level = GAME_CONTENT.levels['stage-02-night-market']!;
    asBrawlerLevel(level);

    expect(state.enemies).toHaveLength(1);
    expect(state.enemies.every((enemy) => level.enemyPool.includes(enemy.kind))).toBe(true);

    for (const enemy of state.enemies) enemy.state = 'defeated';
    stepSimulation(state, makeFrame(), FIXED_DT, GAME_CONTENT);

    expect(state.awaitingWaveAdvance).toBe(true);
    expect(state.waveIndex).toBe(0);
    for (let step = 0; step < 24; step += 1) {
      stepSimulation(state, makeFrame({ moveX: 1 }), FIXED_DT, GAME_CONTENT);
    }
    expect(state.waveIndex).toBe(1);
    expect(state.enemies.filter((enemy) => enemy.waveIndex === 1)).toHaveLength(2);
    expect(state.enemies.filter((enemy) => enemy.waveIndex === 0)).toHaveLength(1);
  });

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
    asBrawlerState(state);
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
    asBrawlerState(state);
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

describe('challenge stage simulation', () => {
  it('creates a challenge state for stage-09 and steps it without input', () => {
    const state = createGameState(GAME_CONTENT, {
      levelId: 'stage-09-claw-machine',
      randomSeed: 42,
    });
    asChallengeState(state);
    for (let i = 0; i < 60; i += 1) {
      stepSimulation(state, makeFrame(), FIXED_DT, GAME_CONTENT);
    }
    expect(state.tick).toBe(60);
    expect(state.elapsed).toBeCloseTo(1);
    expect(claw(state).phase).toBe('ready');
    expect(claw(state).outcome).toBeUndefined();
  });

  it('dispatches challenge movement to the claw machine', () => {
    const state = createGameState(GAME_CONTENT, { levelId: 'stage-09-claw-machine' });
    asChallengeState(state);
    const startX = state.player.x;
    stepSimulation(state, makeFrame({ moveX: 1 }), FIXED_DT, GAME_CONTENT);
    expect(state.player.x).toBeGreaterThan(startX);
    expect(claw(state).phase).toBe('ready');
  });

  it('pauses mid-drop and resumes on the same phase timeline', () => {
    const state = createGameState(GAME_CONTENT, { levelId: 'stage-09-claw-machine' });
    asChallengeState(state);
    const tracker = new InputTracker();
    stepSimulation(
      state,
      tracker.update({ ...createEmptyRawInput(), attack: true }),
      FIXED_DT,
      GAME_CONTENT,
    );
    expect(claw(state).phase).toBe('lowering');

    stepSimulation(
      state,
      tracker.update({ ...createEmptyRawInput(), pause: true }),
      FIXED_DT,
      GAME_CONTENT,
    );
    expect(state.paused).toBe(true);
    const frozenTick = state.tick;
    const frozenTimer = claw(state).phaseTimer;
    for (let i = 0; i < 30; i += 1) {
      stepSimulation(state, tracker.update(createEmptyRawInput()), FIXED_DT, GAME_CONTENT);
    }
    expect(state.tick).toBe(frozenTick);
    expect(claw(state).phaseTimer).toBe(frozenTimer);
    expect(claw(state).phase).toBe('lowering');

    stepSimulation(
      state,
      tracker.update({ ...createEmptyRawInput(), pause: true }),
      FIXED_DT,
      GAME_CONTENT,
    );
    expect(state.paused).toBe(false);
    for (let i = 0; i < 30; i += 1) {
      stepSimulation(state, tracker.update(createEmptyRawInput()), FIXED_DT, GAME_CONTENT);
    }
    expect(claw(state).phase).toBe('gripping');
  });

  it('narrows challenge states with asChallengeState and rejects brawler states', () => {
    const challenge = createGameState(GAME_CONTENT, { levelId: 'stage-09-claw-machine' });
    expect(() => asChallengeState(challenge)).not.toThrow();
    const brawler = createGameState(GAME_CONTENT, { levelId: 'stage-01-downtown' });
    expect(() => asChallengeState(brawler)).toThrow('Expected a challenge game state');
  });
});
