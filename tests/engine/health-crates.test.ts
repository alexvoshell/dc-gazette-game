import { describe, expect, it } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { HEALTH_CRATE_HEAL, HEALTH_CRATE_REVEAL_SECONDS } from '../../src/engine/healthCrates';
import { createEmptyRawInput, InputTracker } from '../../src/engine/input';
import { listLevels } from '../../src/engine/registry';
import { asBrawlerLevel } from '../../src/engine/schemas';
import { createGameState, stepSimulation } from '../../src/engine/simulation';
import { asBrawlerState } from '../../src/engine/types';

function setup() {
  const state = createGameState(GAME_CONTENT);
  asBrawlerState(state);
  state.enemies = [];
  state.healthCrates = [{ id: 'crate', x: 280, y: 174, hitsRemaining: 2, revealTimer: 0 }];
  state.player.x = 250;
  state.player.y = 174;
  state.player.hp = 50;
  state.player.state = 'attack';
  state.player.stateTimer =
    GAME_CONTENT.characters[state.player.characterId]!.primaryAttack.activeStart;
  const input = new InputTracker().update(createEmptyRawInput());
  return { state, input, crate: state.healthCrates[0]! };
}

describe('health crates', () => {
  it('spawns each stage’s scheduled crates after their configured waves', () => {
    const input = new InputTracker().update(createEmptyRawInput());
    for (const level of listLevels(GAME_CONTENT)) {
      if (level.mode !== 'brawler') continue; // delivery stages have no crates/waves
      const levelId = level.id;
      const state = createGameState(GAME_CONTENT, { levelId });
      asBrawlerState(state);
      asBrawlerLevel(level);
      const scheduledCrates = level.healthCrates ?? [];
      expect(state.healthCrates).toHaveLength(
        scheduledCrates.filter((crate) => crate.afterWave === 0).length,
      );
      const maxTransitions = Math.min(3, level.waveSizes.length - 1);
      for (let completed = 1; completed <= maxTransitions; completed += 1) {
        for (const enemy of state.enemies) enemy.state = 'defeated';
        stepSimulation(state, input, 0, GAME_CONTENT);
        state.player.x = state.waveAdvanceX;
        stepSimulation(state, input, 0, GAME_CONTENT);
        expect(state.waveIndex).toBe(completed);
        expect(state.healthCrates).toHaveLength(
          scheduledCrates.filter((crate) => crate.afterWave <= completed).length,
        );
      }
      expect(new Set(state.healthCrates.map((crate) => crate.id)).size).toBe(
        scheduledCrates.length,
      );
    }
  });

  it('takes two separate attacks and heals the player only on the breaking hit', () => {
    const { state, input, crate } = setup();
    stepSimulation(state, input, 0, GAME_CONTENT);
    expect(crate.hitsRemaining).toBe(1);
    expect(state.player.hp).toBe(50);
    expect(state.healthPickupCount).toBe(0);
    stepSimulation(state, input, 0, GAME_CONTENT);
    expect(crate.hitsRemaining).toBe(1);
    state.player.attackHasHit = false;
    state.hitstopTimer = 0;
    stepSimulation(state, input, 0, GAME_CONTENT);
    expect(crate.hitsRemaining).toBe(0);
    expect(crate.revealTimer).toBe(HEALTH_CRATE_REVEAL_SECONDS);
    expect(state.player.hp).toBe(50 + HEALTH_CRATE_HEAL);
    expect(state.healthPickupCount).toBe(1);
    state.player.attackHasHit = false;
    state.hitstopTimer = 0;
    stepSimulation(state, input, 0, GAME_CONTENT);
    expect(state.player.hp).toBe(50 + HEALTH_CRATE_HEAL);
    expect(state.healthPickupCount).toBe(1);
  });

  it('credits the enemy that breaks a crate and caps healing at maximum HP', () => {
    const { state, input, crate } = setup();
    state.player.state = 'idle';
    state.player.x = 100;
    crate.hitsRemaining = 1;
    const templateState = createGameState(GAME_CONTENT);
    asBrawlerState(templateState);
    const enemy = templateState.enemies[0]!;
    enemy.kind = 'brawler';
    enemy.x = 250;
    enemy.y = 174;
    enemy.facing = 1;
    enemy.state = 'attack';
    enemy.stateTimer = GAME_CONTENT.enemies.brawler!.primaryAttack.activeStart;
    enemy.hp = enemy.maxHp - 5;
    state.enemies = [enemy];
    stepSimulation(state, input, 0, GAME_CONTENT);
    expect(crate.hitsRemaining).toBe(0);
    expect(enemy.hp).toBe(enemy.maxHp);
    expect(state.player.hp).toBe(50);
    expect(state.healthPickupCount).toBe(1);
  });

  it('does not trigger a pickup sound when the breaking actor already has full health', () => {
    const { state, input, crate } = setup();
    state.player.hp = state.player.maxHp;
    crate.hitsRemaining = 1;
    stepSimulation(state, input, 0, GAME_CONTENT);
    expect(crate.hitsRemaining).toBe(0);
    expect(state.healthPickupCount).toBe(0);
  });

  it('lets a nearer crate intercept Commando’s wave before an enemy', () => {
    const { state, input, crate } = setup();
    state.player.characterId = 'commando';
    state.player.stateTimer = 0.15;
    const templateState = createGameState(GAME_CONTENT);
    asBrawlerState(templateState);
    const enemy = templateState.enemies[0]!;
    enemy.x = 320;
    enemy.y = 174;
    const hp = enemy.hp;
    state.enemies = [enemy];
    stepSimulation(state, input, 0, GAME_CONTENT);
    expect(crate.hitsRemaining).toBe(1);
    expect(enemy.hp).toBe(hp);
  });
});
