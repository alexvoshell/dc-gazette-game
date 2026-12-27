import { describe, expect, it } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { createEmptyRawInput, InputTracker } from '../../src/engine/input';
import { createGameState, stepSimulation } from '../../src/engine/simulation';
import { asBrawlerState } from '../../src/engine/types';

function setup() {
  const state = createGameState(GAME_CONTENT, { characterId: 'commando' });
  asBrawlerState(state);
  const template = state.enemies[0]!;
  state.player.x = 250;
  state.player.y = 174;
  state.player.state = 'attack';
  state.player.stateTimer = 0.15;
  state.enemies = [
    { ...template, id: 'far', x: 330, y: 174 },
    { ...template, id: 'near', x: 290, y: 174 },
    { ...template, id: 'other-lane', x: 275, y: 205 },
    { ...template, id: 'behind', x: 220, y: 174 },
  ];
  const input = new InputTracker().update(createEmptyRawInput());
  return { state, input, hp: template.hp };
}

describe('Commando magic wave', () => {
  it('hits the nearest eligible enemy once regardless of spawn order', () => {
    const { state, input, hp } = setup();
    stepSimulation(state, input, 0, GAME_CONTENT);
    expect(state.enemies.map((enemy) => enemy.hp)).toEqual([hp, hp - 18, hp, hp]);
    stepSimulation(state, input, 0, GAME_CONTENT);
    expect(state.enemies[1]!.hp).toBe(hp - 18);
  });

  it('targets left when facing left and ignores targets outside range or height', () => {
    const { state, input, hp } = setup();
    state.player.facing = -1;
    state.enemies.push({ ...state.enemies[0]!, id: 'airborne', x: 240, z: 60 });
    state.enemies.push({ ...state.enemies[0]!, id: 'distant', x: 100 });
    stepSimulation(state, input, 0, GAME_CONTENT);
    expect(state.enemies.map((enemy) => enemy.hp)).toEqual([hp, hp, hp, hp - 18, hp, hp]);
  });

  it('does not hit outside the active window', () => {
    const { state, input, hp } = setup();
    state.player.stateTimer = 0.05;
    stepSimulation(state, input, 0, GAME_CONTENT);
    expect(state.enemies[1]!.hp).toBe(hp);
  });
});
