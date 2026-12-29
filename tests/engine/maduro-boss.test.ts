import { describe, expect, it } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { FIXED_DT } from '../../src/engine/constants';
import { createEmptyRawInput, InputTracker } from '../../src/engine/input';
import { getEnemyDef } from '../../src/engine/registry';
import { createGameState, stepSimulation } from '../../src/engine/simulation';
import { asBrawlerState } from '../../src/engine/types';

function setupBossBattle() {
  const state = createGameState(GAME_CONTENT, {
    characterId: 'commando',
    levelId: 'stage-05-maduro-bathroom',
  });
  asBrawlerState(state);
  const maduro = state.enemies[0]!;
  maduro.x = state.player.x + 160;
  maduro.y = state.player.y;
  maduro.rangedAttackCooldown = 0;
  return { state, maduro };
}

describe('Maduro boss', () => {
  it('has 520 HP, enlarged display scale, and a soccer-ball ranged attack', () => {
    const maduro = getEnemyDef(GAME_CONTENT, 'maduro');
    expect(maduro.maxHp).toBe(520);
    expect(maduro.sprite.renderScale).toBeGreaterThan(1);
    expect(maduro.rangedAttack?.kind).toBe('soccer-ball');
  });

  it('kicks a soccer ball projectile when lined up at medium range', () => {
    const { state, maduro } = setupBossBattle();
    const tracker = new InputTracker();

    stepSimulation(state, tracker.update(createEmptyRawInput()), FIXED_DT, GAME_CONTENT);

    expect(state.projectiles).toHaveLength(1);
    const ball = state.projectiles[0]!;
    expect(ball.kind).toBe('soccer-ball');
    expect(ball.vx).toBeLessThan(0);
    expect(ball.z).toBeGreaterThan(0);
    expect(maduro.state).toBe('attack');
    expect(maduro.rangedAttackCooldown).toBeGreaterThan(0);
  });

  it('damages and knocks back the player on a soccer ball hit', () => {
    const { state } = setupBossBattle();
    const startHp = state.player.hp;
    const tracker = new InputTracker();

    for (let i = 0; i < 120; i += 1) {
      stepSimulation(state, tracker.update(createEmptyRawInput()), FIXED_DT, GAME_CONTENT);
      if (state.player.hp < startHp) break;
    }

    expect(state.player.hp).toBeLessThan(startHp);
    expect(state.projectiles).toHaveLength(0);
  });

  it('clears projectiles that travel past stage bounds', () => {
    const { state, maduro } = setupBossBattle();
    state.player.y = state.playfield.maxY;
    maduro.y = state.playfield.minY;
    maduro.rangedAttackCooldown = 0;
    state.projectiles.push({
      id: 'out-ball',
      kind: 'soccer-ball',
      x: 1,
      y: state.playfield.minY,
      z: 6,
      vx: -300,
      vz: 0,
      radius: 6,
      damage: 14,
      knockbackX: 50,
      spin: 0,
    });

    const tracker = new InputTracker();
    for (let i = 0; i < 3; i += 1) {
      stepSimulation(state, tracker.update(createEmptyRawInput()), FIXED_DT, GAME_CONTENT);
    }

    expect(state.projectiles.some((proj) => proj.id === 'out-ball')).toBe(false);
  });
});
