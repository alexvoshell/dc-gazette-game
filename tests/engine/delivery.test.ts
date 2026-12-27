import { describe, expect, it } from 'vitest';
import { FIXED_DT, PLAYFIELD, STAGE_WIDTH } from '../../src/engine/constants';
import { setTerminalOutcome, updateDelivery } from '../../src/engine/delivery';
import { createEmptyRawInput, InputTracker } from '../../src/engine/input';
import type {
  CharacterDef,
  DeliveryLevelDef,
  GameContent,
  PathDef,
} from '../../src/engine/schemas';
import { createGameState, stepSimulation } from '../../src/engine/simulation';
import type { DeliveryGameState, RawInput } from '../../src/engine/types';

function makeCharacter(id: string): CharacterDef {
  return {
    id,
    displayName: id.toUpperCase(),
    description: `Test rider ${id}.`,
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

/** Minimal headless timed delivery stage used by the delivery tests. */
function makeDeliveryLevel(
  id = 'stage-delivery-test',
  delivery: DeliveryLevelDef['delivery'] = {
    timerSeconds: 2,
    deliveryWindowX: 30,
    throwCooldown: 0.25,
    targets: [
      { id: 'target-1', x: 300, side: 'far' },
      { id: 'target-2', x: 600, side: 'near' },
    ],
  },
): DeliveryLevelDef {
  return {
    id,
    displayName: id.toUpperCase(),
    description: `Test delivery stage ${id}.`,
    mode: 'delivery',
    stageWidth: STAGE_WIDTH,
    playfield: { ...PLAYFIELD },
    playerStart: { x: 68, y: 174 },
    availableCharacterIds: ['street-hero'],
    layers: {},
    fallbackPalette: FALLBACK_PALETTE,
    delivery,
  };
}

function makeContent(level: DeliveryLevelDef = makeDeliveryLevel()): GameContent {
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

function makeState(content: GameContent = makeContent()): DeliveryGameState {
  const state = createGameState(content, { randomSeed: 7 });
  if (state.mode !== 'delivery') throw new Error('Expected a delivery state in the tests.');
  return state;
}

function raw(partial: Partial<RawInput> = {}): RawInput {
  return { ...createEmptyRawInput(), ...partial };
}

describe('delivery stage initialization', () => {
  it('builds a delivery state from the level config without combat fields', () => {
    const level = makeDeliveryLevel();
    const content = makeContent(level);
    const state = makeState(content);

    expect(state.mode).toBe('delivery');
    expect(state.levelId).toBe('stage-delivery-test');
    expect(state.stageWidth).toBe(STAGE_WIDTH);
    expect(state.playfield).toEqual(PLAYFIELD);
    expect(state.tick).toBe(0);
    expect(state.elapsed).toBe(0);
    expect(state.paused).toBe(false);
    expect(state.cameraX).toBe(0);
    expect(state.score).toBe(0);
    expect(state.player.x).toBe(68);
    expect(state.player.y).toBe(174);
    expect(state.player.characterId).toBe('street-hero');

    expect(state.delivery.timerSeconds).toBe(level.delivery.timerSeconds);
    expect(state.delivery.finishX).toBeUndefined();
    expect(state.delivery.targets).toEqual([]);
    expect(state.delivery.papers).toEqual([]);
    expect(state.delivery.traffic).toEqual([]);
    expect(state.delivery.rivals).toEqual([]);
    expect(state.delivery.playerDeliveries).toBe(0);
    expect(state.delivery.rivalDeliveries).toBe(0);
    expect(state.delivery.throwCooldown).toBe(0);
    expect(state.delivery.slowdownTimer).toBe(0);
    expect(state.delivery.outcome).toBeUndefined();

    // Brawler-only fields must not leak into delivery states.
    const stateFields = state as unknown as Record<string, unknown>;
    expect(stateFields.enemies).toBeUndefined();
    expect(stateFields.healthCrates).toBeUndefined();
    expect(stateFields.waveIndex).toBeUndefined();
  });

  it('omits the timer when the config has no timerSeconds and carries finishX when present', () => {
    const level = makeDeliveryLevel('stage-delivery-finish', {
      deliveryWindowX: 30,
      throwCooldown: 0.25,
      finishX: 920,
      targets: [{ id: 'target-1', x: 300, side: 'far' }],
    });
    const state = makeState(makeContent(level));
    expect(state.delivery.timerSeconds).toBeUndefined();
    expect(state.delivery.finishX).toBe(920);
  });

  it('uses the playfield and character from the config', () => {
    const level = makeDeliveryLevel();
    level.playfield = { minX: 10, maxX: 900, minY: 140, maxY: 200 };
    level.playerStart = { x: 100, y: 170 };
    const state = makeState(makeContent(level));
    expect(state.playfield).toEqual({ minX: 10, maxX: 900, minY: 140, maxY: 200 });
    expect(state.player.x).toBe(100);
    expect(state.player.y).toBe(170);
  });
});

describe('rider movement', () => {
  it('walks along the route and faces the direction of travel', () => {
    const state = makeState();
    const tracker = new InputTracker();
    stepSimulation(state, tracker.update(raw({ moveX: 1 })), FIXED_DT);
    expect(state.player.x).toBeGreaterThan(68);
    expect(state.player.facing).toBe(1);
    expect(state.player.state).toBe('walk');

    stepSimulation(state, tracker.update(raw({ moveX: -1 })), FIXED_DT);
    expect(state.player.facing).toBe(-1);
  });

  it('normalizes diagonal movement so the bike keeps its per-axis speeds', () => {
    const state = makeState();
    const startX = state.player.x;
    const startY = state.player.y;
    const tracker = new InputTracker();
    stepSimulation(state, tracker.update(raw({ moveX: 1, moveY: 1 })), FIXED_DT);
    const diagonal = Math.SQRT1_2;
    expect(state.player.x).toBeCloseTo(startX + 96 * diagonal * FIXED_DT, 10);
    expect(state.player.y).toBeCloseTo(startY + 64 * diagonal * FIXED_DT, 10);
  });

  it('clamps road depth to the playfield', () => {
    const state = makeState();
    const tracker = new InputTracker();
    for (let i = 0; i < 300; i += 1) {
      stepSimulation(state, tracker.update(raw({ moveY: -1 })), FIXED_DT);
    }
    expect(state.player.y).toBe(PLAYFIELD.minY);
    for (let i = 0; i < 300; i += 1) {
      stepSimulation(state, tracker.update(raw({ moveY: 1 })), FIXED_DT);
    }
    expect(state.player.y).toBe(PLAYFIELD.maxY);
  });

  it('hops on the z axis with the shared jump physics and lands idle', () => {
    const state = makeState();
    const tracker = new InputTracker();
    stepSimulation(state, tracker.update(raw({ jump: true })), FIXED_DT);
    expect(state.player.z).toBeGreaterThan(0);
    expect(state.player.state).toBe('jump');
    for (let i = 0; i < 120; i += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }
    expect(state.player.z).toBe(0);
    expect(state.player.vz).toBe(0);
    expect(state.player.state).toBe('idle');
  });

  it('keeps the bike moving while a throw is held (no attack-stop)', () => {
    const state = makeState();
    const tracker = new InputTracker();
    for (let i = 0; i < 30; i += 1) {
      stepSimulation(state, tracker.update(raw({ moveX: 1, attack: true })), FIXED_DT);
    }
    expect(state.player.x).toBeGreaterThan(68 + 20 * 96 * FIXED_DT);
    // The rider never enters the brawler attack state.
    expect(state.player.state).toBe('walk');
  });
});

describe('delivery timers', () => {
  it('counts the stage timer down every tick', () => {
    const state = makeState();
    const tracker = new InputTracker();
    stepSimulation(state, tracker.update(raw()), FIXED_DT);
    expect(state.delivery.timerSeconds).toBeCloseTo(2 - FIXED_DT, 10);
  });

  it('decays throwCooldown and slowdownTimer toward zero', () => {
    const state = makeState();
    state.delivery.throwCooldown = 0.5;
    state.delivery.slowdownTimer = 0.5;
    const tracker = new InputTracker();
    stepSimulation(state, tracker.update(raw()), FIXED_DT);
    expect(state.delivery.throwCooldown).toBeCloseTo(0.5 - FIXED_DT, 10);
    expect(state.delivery.slowdownTimer).toBeCloseTo(0.5 - FIXED_DT, 10);
  });

  it('expires the timer at zero and keeps it there', () => {
    const state = makeState(
      makeContent(
        makeDeliveryLevel('stage-delivery-short', {
          deliveryWindowX: 30,
          throwCooldown: 0.25,
          timerSeconds: 2 * FIXED_DT,
          targets: [{ id: 'target-1', x: 300, side: 'far' }],
        }),
      ),
    );
    const tracker = new InputTracker();
    for (let i = 0; i < 3; i += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }
    expect(state.delivery.timerSeconds).toBe(0);
    stepSimulation(state, tracker.update(raw({ moveX: 1 })), FIXED_DT);
    expect(state.delivery.timerSeconds).toBe(0);
  });
});

describe('terminal outcome', () => {
  it('sets the timed-out outcome exactly once when the timer reaches zero', () => {
    const state = makeState(
      makeContent(
        makeDeliveryLevel('stage-delivery-timeout', {
          deliveryWindowX: 30,
          throwCooldown: 0.25,
          timerSeconds: 2 * FIXED_DT,
          targets: [{ id: 'target-1', x: 300, side: 'far' }],
        }),
      ),
    );
    const tracker = new InputTracker();
    for (let i = 0; i < 2; i += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }
    expect(state.delivery.outcome).toEqual({ kind: 'timed-out' });

    // Further ticks (even with input) cannot flip or re-set the outcome.
    for (let i = 0; i < 10; i += 1) {
      stepSimulation(state, tracker.update(raw({ moveX: 1, attack: true })), FIXED_DT);
    }
    expect(state.delivery.outcome).toEqual({ kind: 'timed-out' });
    expect(state.delivery.timerSeconds).toBe(0);
  });

  it('setTerminalOutcome is idempotent: the first outcome wins', () => {
    const state = makeState();
    setTerminalOutcome(state, { kind: 'completed' });
    setTerminalOutcome(state, { kind: 'timed-out' });
    expect(state.delivery.outcome).toEqual({ kind: 'completed' });
  });

  it('does not expire a stage without a timer', () => {
    const state = makeState(
      makeContent(
        makeDeliveryLevel('stage-delivery-no-timer', {
          deliveryWindowX: 30,
          throwCooldown: 0.25,
          targets: [{ id: 'target-1', x: 300, side: 'far' }],
        }),
      ),
    );
    const tracker = new InputTracker();
    for (let i = 0; i < 600; i += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }
    expect(state.delivery.timerSeconds).toBeUndefined();
    expect(state.delivery.outcome).toBeUndefined();
  });
});

describe('pause', () => {
  it('freezes every delivery timer and entity while paused', () => {
    const state = makeState();
    const tracker = new InputTracker();
    stepSimulation(state, tracker.update(raw({ pause: true })), FIXED_DT);
    expect(state.paused).toBe(true);

    const snapshot = structuredClone(state);
    for (let i = 0; i < 30; i += 1) {
      stepSimulation(state, tracker.update(raw({ moveX: 1, jump: true, attack: true })), FIXED_DT);
    }
    expect(state).toEqual(snapshot);

    stepSimulation(state, tracker.update(raw({ pause: true })), FIXED_DT);
    expect(state.paused).toBe(false);
    const timerAfterResume = state.delivery.timerSeconds!;
    stepSimulation(state, tracker.update(raw()), FIXED_DT);
    expect(state.delivery.timerSeconds).toBeCloseTo(timerAfterResume - FIXED_DT, 10);
    // Unpause step + one resumed step: two ticks since the snapshot.
    expect(state.tick).toBe(snapshot.tick + 2);
  });
});

describe('determinism', () => {
  it('replays identically for the same seed and input sequence', () => {
    const content = makeContent();
    const stateA = makeState(content);
    const stateB = makeState(content);
    const inputA = new InputTracker();
    const inputB = new InputTracker();

    const sequence: Partial<RawInput>[] = [
      { moveX: 1 },
      { moveX: 1, moveY: 1 },
      { moveY: -1 },
      { jump: true },
      { moveX: 1, attack: true },
      {},
      { moveX: -1 },
      { moveY: 1, attack: true },
    ];
    for (const frame of sequence) {
      stepSimulation(stateA, inputA.update(raw(frame)), FIXED_DT, content);
      stepSimulation(stateB, inputB.update(raw(frame)), FIXED_DT, content);
    }
    expect(stateA).toEqual(stateB);
    expect(stateA.player).toEqual(stateB.player);
    expect(stateA.delivery).toEqual(stateB.delivery);
  });

  it('updateDelivery without content falls back to the shared player movement', () => {
    const state = makeState();
    const tracker = new InputTracker();
    const startX = state.player.x;
    updateDelivery(state, tracker.update(raw({ moveX: 1 })), FIXED_DT);
    expect(state.player.x).toBeCloseTo(startX + 96 * FIXED_DT, 10);
  });
});
