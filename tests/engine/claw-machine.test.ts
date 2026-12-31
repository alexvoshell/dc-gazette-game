import { describe, expect, it } from 'vitest';
import {
  CLAW_GRIPPING_DURATION,
  CLAW_LOWERING_DURATION,
  CLAW_RISING_DURATION,
  setChallengeOutcome,
  updateClawMachine,
} from '../../src/engine/clawMachine';
import { FIXED_DT, PLAYFIELD, STAGE_WIDTH } from '../../src/engine/constants';
import { createEmptyRawInput, InputTracker } from '../../src/engine/input';
import type {
  CharacterDef,
  ChallengeLevelDef,
  ClawMachineConfig,
  GameContent,
  PathDef,
} from '../../src/engine/schemas';
import { createGameState } from '../../src/engine/simulation';
import { asClawMachineState } from '../../src/engine/types';
import type { ChallengeGameState, ClawMachineState, RawInput } from '../../src/engine/types';

function makeCharacter(id: string): CharacterDef {
  return {
    id,
    displayName: id.toUpperCase(),
    description: `Test hero ${id}.`,
    maxHp: 100,
    walkSpeedX: 96,
    walkSpeedY: 64,
    jumpVelocity: 210,
    hurtDuration: 0.24,
    hurtKnockbackX: 50,
    invulnDuration: 0.6,
    body: { width: 20, height: 36, depth: 10 },
    primaryAttack: {
      duration: 0.22,
      activeStart: 0.05,
      activeEnd: 0.16,
      cooldown: 0.12,
      damage: 20,
      rangeX: 28,
      hitboxHeight: 18,
      depthTolerance: 14,
      knockbackX: 52,
    },
    sprite: {
      sheetUrl: `/assets/sprites/characters/${id}/sheet.png`,
      animationMap: 'standard64',
      frameWidth: 64,
      frameHeight: 64,
      anchorX: 32,
      anchorY: 60,
    },
    fallbackPalette: { torso: '#c33', legs: '#336', skin: '#fc6', accent: '#fc0' },
  };
}

const FALLBACK_PALETTE = {
  skyTop: '#000000',
  skyMid: '#111111',
  skyBottom: '#222222',
  farSkyline: '#333333',
  midBuilding: '#444444',
  midTrim: '#555555',
  midWindow: '#666666',
  midAwning: '#777777',
  midDoor: '#888888',
  sidewalk: '#999999',
  curb: '#aaaaaa',
  street: '#bbbbbb',
  laneStripe: '#cccccc',
  foregroundCurb: '#dddddd',
};

/** Minimal headless claw machine stage used by the challenge tests. */
function makeChallengeLevel(
  id = 'stage-challenge-test',
  clawMachine: ClawMachineConfig = {
    bounds: { minX: 100, maxX: 800, minY: 140, maxY: 200 },
    prizes: [
      { id: 'prize-a', x: 400, y: 160 },
      { id: 'prize-b', x: 600, y: 180 },
    ],
    attempts: 3,
  },
): ChallengeLevelDef {
  return {
    id,
    displayName: id.toUpperCase(),
    description: `Test challenge stage ${id}.`,
    mode: 'challenge',
    stageWidth: STAGE_WIDTH,
    playfield: { ...PLAYFIELD },
    playerStart: { x: 200, y: 170 },
    availableCharacterIds: ['street-hero'],
    layers: {},
    fallbackPalette: FALLBACK_PALETTE,
    challenge: { kind: 'claw-machine', clawMachine },
  };
}

function makeContent(level: ChallengeLevelDef = makeChallengeLevel()): GameContent {
  const path: PathDef = {
    id: 'test-path',
    displayName: 'TEST PATH',
    description: 'Test path.',
    levelIds: [level.id],
  };
  return {
    defaultCharacterId: 'street-hero',
    defaultLevelId: level.id,
    defaultPathId: 'test-path',
    paths: { [path.id]: path },
    characters: { 'street-hero': makeCharacter('street-hero') },
    enemies: {},
    levels: { [level.id]: level },
  };
}

function makeState(content: GameContent = makeContent()): ChallengeGameState {
  const state = createGameState(content, { randomSeed: 7 });
  if (state.mode !== 'challenge') throw new Error('Expected a challenge state.');
  return state;
}

/** Narrows the claw-machine sub-state (every stage in these tests is a claw machine). */
function claw(state: ChallengeGameState): ClawMachineState {
  return asClawMachineState(state);
}

function raw(partial: Partial<RawInput> = {}): RawInput {
  return { ...createEmptyRawInput(), ...partial };
}

/** Ticks for a phase duration at FIXED_DT (30 for 0.5s, 15 for 0.25s). */
function ticksFor(duration: number): number {
  return Math.round(duration / FIXED_DT);
}

/** Miss spot: no prize overlaps from here. */
const MISS_X = 500;
const MISS_Y = 170;

describe('updateClawMachine', () => {
  it('initializes the nested challenge sub-state from the level config', () => {
    const state = makeState();
    expect(state.mode).toBe('challenge');
    expect(state.tick).toBe(0);
    expect(state.player.x).toBe(200);
    expect(state.player.y).toBe(170);
    expect(state.player.z).toBe(0);
    expect(claw(state).kind).toBe('claw-machine');
    expect(claw(state).bounds).toEqual({ minX: 100, maxX: 800, minY: 140, maxY: 200 });
    expect(claw(state).attemptsTotal).toBe(3);
    expect(claw(state).attemptsUsed).toBe(0);
    expect(claw(state).prizes).toEqual([
      { id: 'prize-a', x: 400, y: 160, caught: false },
      { id: 'prize-b', x: 600, y: 180, caught: false },
    ]);
    expect(claw(state).caughtPrizeId).toBeNull();
    expect(claw(state).phase).toBe('ready');
    expect(claw(state).phaseTimer).toBe(0);
    expect(claw(state).outcome).toBeUndefined();
  });

  it('clamps the carriage to the machine bounds on all four edges', () => {
    const state = makeState();
    const tracker = new InputTracker();
    for (let i = 0; i < 400; i += 1) {
      updateClawMachine(state, tracker.update(raw({ moveX: 1 })), FIXED_DT);
    }
    expect(state.player.x).toBe(800);
    for (let i = 0; i < 900; i += 1) {
      updateClawMachine(state, tracker.update(raw({ moveX: -1 })), FIXED_DT);
    }
    expect(state.player.x).toBe(100);
    for (let i = 0; i < 400; i += 1) {
      updateClawMachine(state, tracker.update(raw({ moveY: 1 })), FIXED_DT);
    }
    expect(state.player.y).toBe(200);
    for (let i = 0; i < 400; i += 1) {
      updateClawMachine(state, tracker.update(raw({ moveY: -1 })), FIXED_DT);
    }
    expect(state.player.y).toBe(140);
    expect(claw(state).phase).toBe('ready');
    expect(claw(state).attemptsUsed).toBe(0);
  });

  it('consumes exactly one attempt on an attack edge and ignores repeats', () => {
    const state = makeState();
    const tracker = new InputTracker();
    updateClawMachine(state, tracker.update(raw()), FIXED_DT);
    updateClawMachine(state, tracker.update(raw({ attack: true })), FIXED_DT);
    expect(claw(state).phase).toBe('lowering');
    expect(claw(state).attemptsUsed).toBe(1);

    // Holding attack through the whole drop must not consume another attempt.
    for (let i = 0; i < 79; i += 1) {
      updateClawMachine(state, tracker.update(raw({ attack: true })), FIXED_DT);
    }
    expect(claw(state).phase).toBe('ready');
    expect(claw(state).attemptsUsed).toBe(1);

    // Release, then a fresh edge consumes a second attempt.
    updateClawMachine(state, tracker.update(raw()), FIXED_DT);
    updateClawMachine(state, tracker.update(raw({ attack: true })), FIXED_DT);
    expect(claw(state).attemptsUsed).toBe(2);
    expect(claw(state).phase).toBe('lowering');
  });

  it('ignores attack edges while a drop is in progress', () => {
    const state = makeState();
    const tracker = new InputTracker();
    updateClawMachine(state, tracker.update(raw({ attack: true })), FIXED_DT);
    for (let i = 0; i < 20; i += 1) {
      updateClawMachine(state, tracker.update(raw()), FIXED_DT);
    }
    updateClawMachine(state, tracker.update(raw({ attack: true })), FIXED_DT);
    expect(claw(state).attemptsUsed).toBe(1);
    expect(claw(state).phase).toBe('lowering');
  });

  it('transitions phases on the exact ticks derived from the exported durations', () => {
    const state = makeState();
    const tracker = new InputTracker();
    updateClawMachine(state, tracker.update(raw({ attack: true })), FIXED_DT);
    expect(claw(state).phase).toBe('lowering');
    expect(claw(state).phaseTimer).toBe(0);

    for (let i = 0; i < ticksFor(CLAW_LOWERING_DURATION); i += 1) {
      updateClawMachine(state, tracker.update(raw()), FIXED_DT);
    }
    expect(claw(state).phase).toBe('gripping');
    expect(claw(state).phaseTimer).toBe(0);

    for (let i = 0; i < ticksFor(CLAW_GRIPPING_DURATION); i += 1) {
      updateClawMachine(state, tracker.update(raw()), FIXED_DT);
    }
    expect(claw(state).phase).toBe('rising');

    for (let i = 0; i < ticksFor(CLAW_RISING_DURATION); i += 1) {
      updateClawMachine(state, tracker.update(raw()), FIXED_DT);
    }
    expect(claw(state).phase).toBe('result');
    expect(claw(state).outcome).toBeUndefined();

    updateClawMachine(state, tracker.update(raw()), FIXED_DT);
    expect(claw(state).phase).toBe('ready');
    expect(claw(state).outcome).toBeUndefined();
  });

  it('catches the prize under the claw at the grip moment', () => {
    const state = makeState();
    const tracker = new InputTracker();
    state.player.x = 400;
    state.player.y = 160;
    updateClawMachine(state, tracker.update(raw({ attack: true })), FIXED_DT);
    for (let i = 0; i < ticksFor(CLAW_LOWERING_DURATION); i += 1) {
      updateClawMachine(state, tracker.update(raw()), FIXED_DT);
    }
    expect(claw(state).phase).toBe('gripping');
    expect(claw(state).caughtPrizeId).toBe('prize-a');
    expect(claw(state).prizes[0]).toMatchObject({ id: 'prize-a', caught: true });
    expect(claw(state).prizes[1]).toMatchObject({ id: 'prize-b', caught: false });
  });

  it('misses when the claw is outside the overlap range at the grip moment', () => {
    const state = makeState();
    const tracker = new InputTracker();
    state.player.x = MISS_X;
    state.player.y = MISS_Y;
    updateClawMachine(state, tracker.update(raw({ attack: true })), FIXED_DT);
    for (let i = 0; i < ticksFor(CLAW_LOWERING_DURATION); i += 1) {
      updateClawMachine(state, tracker.update(raw()), FIXED_DT);
    }
    expect(claw(state).caughtPrizeId).toBeNull();
    expect(claw(state).prizes.every((prize) => !prize.caught)).toBe(true);
  });

  it('catches on the overlap boundary: 17u center distance catches, 18u misses', () => {
    const hit = makeState();
    hit.player.x = 417;
    hit.player.y = 160;
    const miss = makeState();
    miss.player.x = 418;
    miss.player.y = 160;
    for (const state of [hit, miss]) {
      const tracker = new InputTracker();
      updateClawMachine(state, tracker.update(raw({ attack: true })), FIXED_DT);
      for (let i = 0; i < ticksFor(CLAW_LOWERING_DURATION); i += 1) {
        updateClawMachine(state, tracker.update(raw()), FIXED_DT);
      }
    }
    expect(claw(hit).caughtPrizeId).toBe('prize-a');
    expect(claw(miss).caughtPrizeId).toBeNull();
  });

  it('fails the stage when the attempt budget is exhausted without a catch', () => {
    const state = makeState();
    const tracker = new InputTracker();
    for (let attempt = 0; attempt < 3; attempt += 1) {
      state.player.x = MISS_X;
      state.player.y = MISS_Y;
      updateClawMachine(state, tracker.update(raw({ attack: true })), FIXED_DT);
      expect(claw(state).phase).toBe('lowering');
      for (let i = 0; i < 120 && claw(state).outcome === undefined; i += 1) {
        updateClawMachine(state, tracker.update(raw()), FIXED_DT);
      }
    }
    expect(claw(state).attemptsUsed).toBe(3);
    expect(claw(state).outcome).toEqual({ kind: 'challenge-failed', attemptsUsed: 3 });

    // Terminal state is frozen: further ticks (even with attack held) change
    // nothing.
    const frozen = JSON.stringify(state.challenge);
    updateClawMachine(state, tracker.update(raw({ attack: true })), FIXED_DT);
    expect(JSON.stringify(state.challenge)).toBe(frozen);
  });

  it('ignores attack edges once the attempt budget is spent', () => {
    const level = makeChallengeLevel('stage-challenge-one-attempt', {
      bounds: { minX: 100, maxX: 800, minY: 140, maxY: 200 },
      prizes: [{ id: 'prize-a', x: 400, y: 160 }],
      attempts: 1,
    });
    const state = makeState(makeContent(level));
    const tracker = new InputTracker();
    state.player.x = MISS_X;
    state.player.y = MISS_Y;
    updateClawMachine(state, tracker.update(raw({ attack: true })), FIXED_DT);
    for (let i = 0; i < 120 && claw(state).outcome === undefined; i += 1) {
      updateClawMachine(state, tracker.update(raw({ attack: true })), FIXED_DT);
    }
    expect(claw(state).attemptsUsed).toBe(1);
    expect(claw(state).outcome).toEqual({ kind: 'challenge-failed', attemptsUsed: 1 });
  });

  it('wins on a catch: the outcome is completed and the state freezes', () => {
    const state = makeState();
    const tracker = new InputTracker();
    state.player.x = 400;
    state.player.y = 160;
    updateClawMachine(state, tracker.update(raw({ attack: true })), FIXED_DT);
    for (let i = 0; i < 120 && claw(state).outcome === undefined; i += 1) {
      updateClawMachine(state, tracker.update(raw()), FIXED_DT);
    }
    expect(claw(state).outcome).toEqual({ kind: 'completed' });
    expect(claw(state).attemptsUsed).toBe(1);
    expect(claw(state).caughtPrizeId).toBe('prize-a');
    const frozen = JSON.stringify(state.challenge);
    updateClawMachine(state, tracker.update(raw({ attack: true })), FIXED_DT);
    expect(JSON.stringify(state.challenge)).toBe(frozen);
  });

  it('can win on a later attempt after misses', () => {
    const state = makeState();
    const tracker = new InputTracker();
    state.player.x = MISS_X;
    state.player.y = MISS_Y;
    updateClawMachine(state, tracker.update(raw({ attack: true })), FIXED_DT);
    for (let i = 0; i < 76; i += 1) {
      updateClawMachine(state, tracker.update(raw()), FIXED_DT);
    }
    expect(claw(state).attemptsUsed).toBe(1);
    expect(claw(state).outcome).toBeUndefined();
    expect(claw(state).phase).toBe('ready');

    state.player.x = 600;
    state.player.y = 180;
    updateClawMachine(state, tracker.update(raw({ attack: true })), FIXED_DT);
    for (let i = 0; i < 120 && claw(state).outcome === undefined; i += 1) {
      updateClawMachine(state, tracker.update(raw()), FIXED_DT);
    }
    expect(claw(state).outcome).toEqual({ kind: 'completed' });
    expect(claw(state).attemptsUsed).toBe(2);
    expect(claw(state).caughtPrizeId).toBe('prize-b');
  });

  it('sets the terminal outcome exactly once (idempotent)', () => {
    const state = makeState();
    setChallengeOutcome(state, { kind: 'completed' });
    setChallengeOutcome(state, { kind: 'challenge-failed', attemptsUsed: 3 });
    expect(claw(state).outcome).toEqual({ kind: 'completed' });
  });

  it('replays deterministically: identical inputs produce identical state', () => {
    const content = makeContent();
    const a = makeState(content);
    const b = makeState(content);
    const trackerA = new InputTracker();
    const trackerB = new InputTracker();

    // Three scripted drops (all miss) plus wandering movement.
    const script = (tick: number): RawInput => {
      if (tick === 10 || tick === 90 || tick === 170) return raw({ attack: true });
      if (tick % 3 === 0) {
        return raw({ moveX: 1, ...(tick % 6 === 0 ? { moveY: 1 } : {}) });
      }
      return raw();
    };

    for (let tick = 1; tick <= 300; tick += 1) {
      const input = script(tick);
      updateClawMachine(a, trackerA.update(input), FIXED_DT, content);
      updateClawMachine(b, trackerB.update(input), FIXED_DT, content);
      expect(JSON.stringify({ x: a.player.x, y: a.player.y, challenge: a.challenge })).toBe(
        JSON.stringify({ x: b.player.x, y: b.player.y, challenge: b.challenge }),
      );
    }

    expect(a.challenge.outcome).toBeDefined();
    expect(a.challenge.outcome).toEqual(b.challenge.outcome);
    expect(a.challenge.outcome).toEqual({ kind: 'challenge-failed', attemptsUsed: 3 });
  });

  it('never damages the player, never leaves the floor, and has no combat', () => {
    const content = makeContent();
    const state = makeState(content);
    const tracker = new InputTracker();
    for (let tick = 1; tick <= 240; tick += 1) {
      const input =
        tick === 50 || tick === 150
          ? raw({ attack: true, jump: true })
          : raw({ moveX: 1, jump: tick % 7 === 0 });
      updateClawMachine(state, tracker.update(input), FIXED_DT, content);
      expect(state.player.hp).toBe(state.player.maxHp);
      expect(state.player.z).toBe(0);
      expect(state.player.state).not.toBe('jump');
    }
    expect('enemies' in state).toBe(false);
    expect('projectiles' in state).toBe(false);
  });
});
