import { describe, expect, it } from 'vitest';
import { FIXED_DT, PLAYFIELD, STAGE_WIDTH } from '../../src/engine/constants';
import {
  HOP_CLEARANCE_Z,
  RIVAL_MAX_LATERAL_SPEED,
  SLOWDOWN_DURATION,
  TRAFFIC_HIT_RANGE_X,
  selectDeliveryTarget,
  setTerminalOutcome,
  updateDelivery,
} from '../../src/engine/delivery';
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
    expect(state.delivery.targets).toEqual([
      { id: 'target-1', x: 300, side: 'far', owner: 'open' },
      { id: 'target-2', x: 600, side: 'near', owner: 'open' },
    ]);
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
    const level = makeDeliveryLevel('stage-delivery-clamp', {
      deliveryWindowX: 30,
      throwCooldown: 0.25,
      targets: [{ id: 'target-1', x: 300, side: 'far' }],
    });
    const state = makeState(makeContent(level));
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
    expect(state.delivery.outcome).toEqual({ kind: 'timed-out', playerDeliveries: 0 });
    const playerAtOutcome = structuredClone(state.player);
    const deliveryAtOutcome = structuredClone(state.delivery);

    // Further ticks (even with input) cannot flip or re-set the outcome.
    for (let i = 0; i < 10; i += 1) {
      stepSimulation(state, tracker.update(raw({ moveX: 1, attack: true })), FIXED_DT);
    }
    expect(state.delivery.outcome).toEqual({ kind: 'timed-out', playerDeliveries: 0 });
    expect(state.delivery.timerSeconds).toBe(0);
    expect(state.player).toEqual(playerAtOutcome);
    expect(state.delivery).toEqual(deliveryAtOutcome);
  });

  it('setTerminalOutcome is idempotent: the first outcome wins', () => {
    const state = makeState();
    setTerminalOutcome(state, { kind: 'completed' });
    setTerminalOutcome(state, { kind: 'timed-out', playerDeliveries: 0 });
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

/**
 * Lane test coordinates: the road [minY=132, maxY=212] splits into thirds
 * — far lane [132, 158.67], middle safe travel [158.67, 185.33],
 * near lane [185.33, 212].
 */
const FAR_LANE_Y = 145;
const MID_LANE_Y = 172;
const NEAR_LANE_Y = 200;

/** Teleport the rider, wait out the throw cooldown, throw, and let the paper arrive. */
function deliverTarget(
  state: DeliveryGameState,
  tracker: InputTracker,
  x: number,
  y: number,
): void {
  state.player.x = x;
  state.player.y = y;
  // Wait out the 0.25s throw cooldown left over from a previous throw.
  for (let i = 0; i < 16; i += 1) {
    stepSimulation(state, tracker.update(raw()), FIXED_DT);
  }
  stepSimulation(state, tracker.update(raw({ attack: true })), FIXED_DT);
  for (let i = 0; i < 6; i += 1) {
    stepSimulation(state, tracker.update(raw()), FIXED_DT);
  }
}

describe('throw and target selection', () => {
  it('matches the centered delivery window on either side of the mailbox', () => {
    const targets = [{ id: 'mailbox', x: 300, side: 'far' as const, owner: 'open' as const }];
    expect(selectDeliveryTarget(targets, PLAYFIELD, 30, 270, FAR_LANE_Y)?.id).toBe('mailbox');
    expect(selectDeliveryTarget(targets, PLAYFIELD, 30, 330, FAR_LANE_Y)?.id).toBe('mailbox');
    expect(selectDeliveryTarget(targets, PLAYFIELD, 30, 269, FAR_LANE_Y)).toBeNull();
    expect(selectDeliveryTarget(targets, PLAYFIELD, 30, 331, FAR_LANE_Y)).toBeNull();
  });

  it('throws to a building on the matching side within the delivery window', () => {
    const state = makeState();
    state.player.x = 290;
    state.player.y = FAR_LANE_Y;
    const tracker = new InputTracker();
    stepSimulation(state, tracker.update(raw({ attack: true })), FIXED_DT);

    expect(state.delivery.papers).toHaveLength(1);
    expect(state.delivery.papers[0]!.targetId).toBe('target-1');
    expect(state.delivery.papers[0]!.owner).toBe('player');
    expect(state.delivery.throwCooldown).toBeCloseTo(0.25, 10);
  });

  it('misses visibly when throwing from the wrong side', () => {
    const state = makeState();
    state.player.x = 290;
    state.player.y = NEAR_LANE_Y; // target-1 sits on the far side
    const tracker = new InputTracker();
    stepSimulation(state, tracker.update(raw({ attack: true })), FIXED_DT);

    expect(state.delivery.papers).toHaveLength(1);
    expect(state.delivery.papers[0]!.targetId).toBe('miss');
    // The miss paper is absorbed without recording a delivery.
    for (let i = 0; i < 90; i += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }
    expect(state.delivery.papers).toHaveLength(0);
    expect(state.delivery.playerDeliveries).toBe(0);
    expect(state.delivery.targets.every((target) => target.owner === 'open')).toBe(true);
  });

  it('misses visibly when throwing from the middle safe lane', () => {
    const state = makeState();
    state.player.x = 300;
    state.player.y = MID_LANE_Y;
    const tracker = new InputTracker();
    stepSimulation(state, tracker.update(raw({ attack: true })), FIXED_DT);
    expect(state.delivery.papers).toHaveLength(1);
    expect(state.delivery.papers[0]!.targetId).toBe('miss');
  });

  it('misses visibly when outside the horizontal delivery window', () => {
    const state = makeState();
    state.player.x = 345; // |345 - 300| = 45 > 30-unit window
    state.player.y = FAR_LANE_Y;
    const tracker = new InputTracker();
    stepSimulation(state, tracker.update(raw({ attack: true })), FIXED_DT);
    expect(state.delivery.papers).toHaveLength(1);
    expect(state.delivery.papers[0]!.targetId).toBe('miss');
  });

  it('prefers the nearest eligible building', () => {
    const level = makeDeliveryLevel('stage-delivery-nearest', {
      timerSeconds: 5,
      deliveryWindowX: 30,
      throwCooldown: 0.25,
      targets: [
        { id: 'far-target', x: 280, side: 'far' },
        { id: 'near-target', x: 330, side: 'far' },
      ],
    });
    const state = makeState(makeContent(level));
    state.player.x = 300;
    state.player.y = FAR_LANE_Y;
    const tracker = new InputTracker();
    stepSimulation(state, tracker.update(raw({ attack: true })), FIXED_DT);
    expect(state.delivery.papers[0]!.targetId).toBe('far-target'); // dx 20 < dx 30
  });

  it('breaks an exact distance tie toward the smaller x', () => {
    const level = makeDeliveryLevel('stage-delivery-tie', {
      timerSeconds: 5,
      deliveryWindowX: 30,
      throwCooldown: 0.25,
      targets: [
        { id: 'right', x: 320, side: 'far' },
        { id: 'left', x: 280, side: 'far' },
      ],
    });
    const state = makeState(makeContent(level));
    state.player.x = 300;
    state.player.y = FAR_LANE_Y;
    const tracker = new InputTracker();
    stepSimulation(state, tracker.update(raw({ attack: true })), FIXED_DT);
    expect(state.delivery.papers[0]!.targetId).toBe('left');
  });

  it('never selects a building that has already been delivered', () => {
    const state = makeState();
    state.delivery.targets[0]!.owner = 'player';
    state.player.x = 290;
    state.player.y = FAR_LANE_Y;
    const tracker = new InputTracker();
    stepSimulation(state, tracker.update(raw({ attack: true })), FIXED_DT);
    expect(state.delivery.papers[0]!.targetId).toBe('miss');
  });
});

describe('throw cooldown', () => {
  it('gates re-throwing while attack is held (auto re-throw each cooldown)', () => {
    const state = makeState(
      makeContent(
        makeDeliveryLevel('stage-delivery-cooldown', {
          timerSeconds: 5,
          deliveryWindowX: 30,
          throwCooldown: 0.25,
          targets: [{ id: 'target-1', x: 300, side: 'far' }],
        }),
      ),
    );
    // Middle lane: every throw is a visible miss, so papers only vanish
    // via their own lifecycle, never via a delivery.
    state.player.x = 300;
    state.player.y = MID_LANE_Y;
    const tracker = new InputTracker();

    for (let i = 0; i < 10; i += 1) {
      stepSimulation(state, tracker.update(raw({ attack: true })), FIXED_DT);
    }
    expect(state.delivery.papers).toHaveLength(1);

    // 0.25s = 15 ticks, so the second throw lands on tick 16.
    for (let i = 10; i < 20; i += 1) {
      stepSimulation(state, tracker.update(raw({ attack: true })), FIXED_DT);
    }
    expect(state.delivery.papers).toHaveLength(2);
    expect(state.delivery.playerDeliveries).toBe(0);
  });
});

describe('paper flight and delivery', () => {
  it('records the delivery exactly when the paper reaches the building', () => {
    const state = makeState();
    state.player.x = 290;
    state.player.y = FAR_LANE_Y;
    const tracker = new InputTracker();
    stepSimulation(state, tracker.update(raw({ attack: true })), FIXED_DT);
    expect(state.delivery.papers).toHaveLength(1);
    expect(state.delivery.targets[0]!.owner).toBe('open');
    expect(state.delivery.playerDeliveries).toBe(0);

    // The paper flies 4 units per tick and crosses x=300 on tick 3.
    stepSimulation(state, tracker.update(raw()), FIXED_DT);
    expect(state.delivery.papers).toHaveLength(1);
    expect(state.delivery.targets[0]!.owner).toBe('open');

    stepSimulation(state, tracker.update(raw()), FIXED_DT);
    expect(state.delivery.papers).toHaveLength(0);
    expect(state.delivery.targets[0]!.owner).toBe('player');
    expect(state.delivery.playerDeliveries).toBe(1);
  });

  it('delivers each target at most once: repeat throws do not double-count', () => {
    const state = makeState();
    state.player.x = 290;
    state.player.y = FAR_LANE_Y;
    const tracker = new InputTracker();
    for (let i = 0; i < 40; i += 1) {
      stepSimulation(state, tracker.update(raw({ attack: true })), FIXED_DT);
    }
    expect(state.delivery.targets[0]!.owner).toBe('player');
    expect(state.delivery.playerDeliveries).toBe(1);
    // Later auto re-throws found no eligible building (target-1 is
    // delivered, target-2 is out of window), so no further delivery.
    for (let i = 40; i < 80; i += 1) {
      stepSimulation(state, tracker.update(raw({ attack: true })), FIXED_DT);
    }
    expect(state.delivery.playerDeliveries).toBe(1);
  });

  it('absorbs a paper whose target is already claimed without a second delivery', () => {
    const state = makeState();
    state.delivery.targets[0]!.owner = 'player';
    state.delivery.playerDeliveries = 1;
    state.delivery.papers.push({
      id: 'paper-manual',
      owner: 'player',
      targetId: 'target-1',
      x: 290,
      y: FAR_LANE_Y,
      z: 0,
      vx: 240,
      vz: 120,
    });
    const tracker = new InputTracker();
    for (let i = 0; i < 10; i += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }
    expect(state.delivery.papers).toHaveLength(0);
    expect(state.delivery.playerDeliveries).toBe(1);
  });
});

describe('route completion', () => {
  it('completes the route exactly once when every target is delivered before expiry', () => {
    const state = makeState();
    const tracker = new InputTracker();
    deliverTarget(state, tracker, 290, FAR_LANE_Y);
    expect(state.delivery.playerDeliveries).toBe(1);
    expect(state.delivery.outcome).toBeUndefined();

    deliverTarget(state, tracker, 590, NEAR_LANE_Y);
    expect(state.delivery.playerDeliveries).toBe(2);
    expect(state.delivery.outcome).toEqual({ kind: 'completed', playerDeliveries: 2 });

    // Further ticks cannot re-set or flip the outcome.
    for (let i = 0; i < 10; i += 1) {
      stepSimulation(state, tracker.update(raw({ moveX: 1, attack: true })), FIXED_DT);
    }
    expect(state.delivery.outcome).toEqual({ kind: 'completed', playerDeliveries: 2 });
    expect(state.delivery.playerDeliveries).toBe(2);
  });
});

describe('timeout with partial deliveries', () => {
  it('fails with a timed-out outcome carrying the deliveries made', () => {
    const state = makeState(); // 2-second timer
    const tracker = new InputTracker();
    deliverTarget(state, tracker, 290, FAR_LANE_Y);
    expect(state.delivery.playerDeliveries).toBe(1);
    for (let i = 0; i < 120; i += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }
    expect(state.delivery.outcome).toEqual({ kind: 'timed-out', playerDeliveries: 1 });
  });
});

describe('retry and fresh state', () => {
  it('a fresh state reopens every target with a fresh timer and no papers', () => {
    const content = makeContent();
    const first = makeState(content);
    const tracker = new InputTracker();
    deliverTarget(first, tracker, 290, FAR_LANE_Y);
    for (let i = 0; i < 30; i += 1) {
      stepSimulation(first, tracker.update(raw({ moveX: 1, attack: true })), FIXED_DT);
    }
    expect(first.delivery.playerDeliveries).toBe(1);

    const second = makeState(content);
    expect(second.delivery.targets).toEqual([
      { id: 'target-1', x: 300, side: 'far', owner: 'open' },
      { id: 'target-2', x: 600, side: 'near', owner: 'open' },
    ]);
    expect(second.delivery.timerSeconds).toBe(2);
    expect(second.delivery.papers).toEqual([]);
    expect(second.delivery.playerDeliveries).toBe(0);
    expect(second.delivery.outcome).toBeUndefined();
  });
});

describe('full-run determinism', () => {
  it('replays a complete two-delivery run identically', () => {
    const content = makeContent();
    const stateA = makeState(content);
    const stateB = makeState(content);
    const inputA = new InputTracker();
    const inputB = new InputTracker();

    const run = (state: DeliveryGameState, tracker: InputTracker) => {
      deliverTarget(state, tracker, 290, FAR_LANE_Y);
      deliverTarget(state, tracker, 590, NEAR_LANE_Y);
      for (let i = 0; i < 10; i += 1) {
        stepSimulation(state, tracker.update(raw({ moveX: 1 })), FIXED_DT, content);
      }
    };

    run(stateA, inputA);
    run(stateB, inputB);

    expect(stateA).toEqual(stateB);
    expect(stateA.delivery.playerDeliveries).toBe(2);
    expect(stateA.delivery.outcome).toEqual({ kind: 'completed', playerDeliveries: 2 });
  });
});

/** Timed-off finish-line delivery stage with one far target and the given traffic. */
function makeTrafficLevel(
  traffic: NonNullable<DeliveryLevelDef['delivery']['traffic']>,
  finishX = 920,
): DeliveryLevelDef {
  return makeDeliveryLevel('stage-delivery-traffic-test', {
    deliveryWindowX: 30,
    throwCooldown: 0.25,
    finishX,
    targets: [{ id: 'target-1', x: 300, side: 'far' }],
    traffic,
  });
}

/** No-timer, no-traffic delivery race stage with the given rival tuning. */
function makeRaceLevel(
  rival: NonNullable<DeliveryLevelDef['delivery']['rival']>,
  options: {
    finishX?: number;
    targets?: DeliveryLevelDef['delivery']['targets'];
    deliveryPauseSeconds?: number;
  } = {},
): DeliveryLevelDef {
  return makeDeliveryLevel('stage-delivery-race-test', {
    deliveryWindowX: 30,
    throwCooldown: 0.25,
    finishX: options.finishX ?? 920,
    ...(options.deliveryPauseSeconds === undefined
      ? {}
      : { deliveryPauseSeconds: options.deliveryPauseSeconds }),
    targets: options.targets ?? [
      { id: 'target-1', x: 300, side: 'far' },
      { id: 'target-2', x: 600, side: 'near' },
    ],
    rival,
  });
}

describe('traffic movement', () => {
  it('advances each actor along its lane at speed * direction, holding the lane center', () => {
    const state = makeState(
      makeContent(
        makeTrafficLevel([
          { id: 'car-a', x: 300, lane: 'mid', direction: 1, speed: 60 },
          { id: 'car-b', x: 600, lane: 'far', direction: -1, speed: 45 },
        ]),
      ),
    );
    const tracker = new InputTracker();
    for (let i = 0; i < 12; i += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }

    const carA = state.delivery.traffic[0]!;
    const carB = state.delivery.traffic[1]!;
    expect(carA.x).toBeCloseTo(300 + 12 * 60 * FIXED_DT, 9);
    expect(carB.x).toBeCloseTo(600 - 12 * 45 * FIXED_DT, 9);
    // Lanes are held at their centers: no chasing, no lane drift.
    expect(carA.y).toBeCloseTo((PLAYFIELD.minY + PLAYFIELD.maxY) / 2, 9);
    expect(carB.y).toBeCloseTo(PLAYFIELD.minY + (PLAYFIELD.maxY - PLAYFIELD.minY) / 6, 9);
  });

  it('wraps deterministically at the stage edges and stays on the road', () => {
    // 60 u/s = 1u per tick. The car starts 10u from the right edge margin
    // (x=930, wrap edge at 944 + 18 = 962) and re-enters past the left
    // margin (16 - 18 = -2) with the same overshoot.
    const state = makeState(
      makeContent(
        makeTrafficLevel([{ id: 'car-1', x: 930, lane: 'mid', direction: 1, speed: 60 }]),
      ),
    );
    const tracker = new InputTracker();

    for (let i = 0; i < 33; i += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
      const car = state.delivery.traffic[0]!;
      // The visible body (center +/- 18) never sits beyond the road.
      expect(car.x).toBeGreaterThanOrEqual(PLAYFIELD.minX - 18 - 2);
      expect(car.x).toBeLessThanOrEqual(PLAYFIELD.maxX + 18 + 2);
    }

    const car = state.delivery.traffic[0]!;
    // 930 + 33 = 963 crossed the right margin (962): wrapped to
    // -2 - (963 - 962) = -3.
    expect(car.x).toBeCloseTo(-3, 9);

    for (let i = 0; i < 10; i += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }
    expect(state.delivery.traffic[0]!.x).toBeCloseTo(-3 + 10, 9);
  });
});

describe('traffic collision', () => {
  it('leaves the far sidewalk safe even when a car passes at the same x', () => {
    const state = makeState(
      makeContent(
        makeTrafficLevel([{ id: 'car-1', x: 300, lane: 'far', direction: 1, speed: 50 }]),
      ),
    );
    state.player.x = 300;
    state.player.y = state.playfield.minY;
    const tracker = new InputTracker();
    stepSimulation(state, tracker.update(raw()), FIXED_DT);
    expect(state.delivery.slowdownTimer).toBe(0);

    state.player.y = state.delivery.traffic[0]!.y;
    stepSimulation(state, tracker.update(raw()), FIXED_DT);
    expect(state.delivery.slowdownTimer).toBeGreaterThan(0);
  });

  it('collides only when x AND lane/depth both overlap', () => {
    const state = makeState(
      makeContent(
        makeTrafficLevel([{ id: 'car-1', x: 300, lane: 'mid', direction: 1, speed: 50 }]),
      ),
    );
    state.player.x = 300;
    state.player.y = FAR_LANE_Y; // same x, adjacent lane band
    const tracker = new InputTracker();
    stepSimulation(state, tracker.update(raw()), FIXED_DT);
    expect(state.delivery.slowdownTimer).toBe(0);
    expect(state.delivery.traffic[0]!.collisionCooldown).toBe(0);

    state.player.y = MID_LANE_Y; // now inside the mid lane band
    stepSimulation(state, tracker.update(raw()), FIXED_DT);
    expect(state.delivery.slowdownTimer).toBeCloseTo(SLOWDOWN_DURATION, 9);
    expect(state.delivery.traffic[0]!.collisionCooldown).toBeCloseTo(SLOWDOWN_DURATION, 9);
  });

  it('collides once the rider is within the horizontal hit range', () => {
    const state = makeState(
      makeContent(
        makeTrafficLevel([{ id: 'car-1', x: 300, lane: 'mid', direction: 1, speed: 50 }]),
      ),
    );
    const tracker = new InputTracker();

    state.player.x = 300 + TRAFFIC_HIT_RANGE_X + 2;
    state.player.y = MID_LANE_Y;
    stepSimulation(state, tracker.update(raw()), FIXED_DT);
    expect(state.delivery.slowdownTimer).toBe(0);

    state.player.x = 300 + TRAFFIC_HIT_RANGE_X - 2;
    stepSimulation(state, tracker.update(raw()), FIXED_DT);
    expect(state.delivery.slowdownTimer).toBeGreaterThan(0);
  });

  it('moves the rider at the reduced speed while the slowdown is active', () => {
    const state = makeState(
      makeContent(
        makeTrafficLevel([{ id: 'car-1', x: 300, lane: 'mid', direction: -1, speed: 20 }]),
      ),
    );
    state.player.x = 300;
    state.player.y = MID_LANE_Y;
    const tracker = new InputTracker();

    stepSimulation(state, tracker.update(raw()), FIXED_DT);
    expect(state.delivery.slowdownTimer).toBeCloseTo(SLOWDOWN_DURATION, 9);
    // The rider crawls at 30% of its normal speed while slowed.
    const startX = state.player.x;
    stepSimulation(state, tracker.update(raw({ moveX: 1 })), FIXED_DT);
    expect(state.player.x).toBeCloseTo(startX + 96 * 0.3 * FIXED_DT, 9);

    // After the slowdown decays to zero the full speed returns.
    for (let i = 0; i < 46; i += 1) {
      stepSimulation(state, tracker.update(raw({ moveX: 1 })), FIXED_DT);
    }
    expect(state.delivery.slowdownTimer).toBe(0);
    const fastStartX = state.player.x;
    stepSimulation(state, tracker.update(raw({ moveX: 1 })), FIXED_DT);
    expect(state.player.x).toBeCloseTo(fastStartX + 96 * FIXED_DT, 9);
  });

  it('applies the slowdown once for a sustained overlap, then re-arms after the cooldown', () => {
    const state = makeState(
      makeContent(
        makeTrafficLevel([{ id: 'car-1', x: 300, lane: 'mid', direction: -1, speed: 20 }]),
      ),
    );
    state.player.x = 300;
    state.player.y = MID_LANE_Y;
    const tracker = new InputTracker();

    // The car crawls at 20 u/s, so it keeps overlapping the parked rider
    // for well over the 0.75s slowdown.
    stepSimulation(state, tracker.update(raw()), FIXED_DT);
    expect(state.delivery.slowdownTimer).toBeCloseTo(SLOWDOWN_DURATION, 9);
    expect(state.delivery.traffic[0]!.collisionCooldown).toBeCloseTo(SLOWDOWN_DURATION, 9);

    // While the overlap is sustained there is exactly one re-stun, and it
    // happens after the full cooldown — while the car is still alongside.
    let reStuns = 0;
    for (let i = 0; i < 50; i += 1) {
      const before = state.delivery.slowdownTimer;
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
      if (state.delivery.slowdownTimer > before + FIXED_DT) reStuns += 1;
    }
    expect(reStuns).toBe(1);
    expect(Math.abs(state.player.x - state.delivery.traffic[0]!.x)).toBeLessThan(
      TRAFFIC_HIT_RANGE_X,
    );
  });

  it('hops clear traffic above the ground clearance, and not below it', () => {
    const state = makeState(
      makeContent(
        makeTrafficLevel([{ id: 'car-1', x: 300, lane: 'mid', direction: 1, speed: 50 }]),
      ),
    );
    state.player.x = 300;
    state.player.y = MID_LANE_Y;
    const tracker = new InputTracker();

    // At exactly the clearance height the hop still clears the car: with
    // zero vertical velocity the first tick holds z at the clearance, and
    // the gate (z >= HOP_CLEARANCE_Z) keeps the collision away.
    state.player.z = HOP_CLEARANCE_Z;
    stepSimulation(state, tracker.update(raw()), FIXED_DT);
    expect(state.delivery.slowdownTimer).toBe(0);
    expect(state.player.z).toBeGreaterThanOrEqual(HOP_CLEARANCE_Z);
    // The gravity drop pushes z below the clearance a tick later, so the
    // collision lands on the next tick.
    stepSimulation(state, tracker.update(raw()), FIXED_DT);
    expect(state.player.z).toBeLessThan(HOP_CLEARANCE_Z);
    expect(state.delivery.slowdownTimer).toBeCloseTo(SLOWDOWN_DURATION, 9);
  });

  it('a hop avoids a known traffic pattern end to end', () => {
    // The car crosses the parked rider's lane between ticks 7 and 33
    // (|340 - 2t - 300| < 28); a hop started at tick 2 holds z >= 12
    // through ticks 5..42, covering the whole overlap.
    const state = makeState(
      makeContent(
        makeTrafficLevel([{ id: 'car-1', x: 340, lane: 'mid', direction: -1, speed: 120 }]),
      ),
    );
    state.player.x = 300;
    state.player.y = MID_LANE_Y;
    const tracker = new InputTracker();

    let maxZ = 0;
    for (let tick = 1; tick <= 60; tick += 1) {
      stepSimulation(state, tracker.update(raw(tick === 2 ? { jump: true } : {})), FIXED_DT);
      expect(state.delivery.slowdownTimer).toBe(0); // no collision on any tick
      maxZ = Math.max(maxZ, state.player.z);
    }
    expect(maxZ).toBeGreaterThan(HOP_CLEARANCE_Z); // the hop really cleared
    expect(state.player.z).toBe(0);
    expect(state.player.state).toBe('idle');
    expect(state.delivery.traffic[0]!.x).toBeLessThan(300); // car passed
  });
});

describe('traffic determinism', () => {
  it('replays a traffic run identically for the same seed and inputs', () => {
    const level = makeTrafficLevel([
      { id: 'car-1', x: 250, lane: 'far', direction: -1, speed: 50 },
      { id: 'car-2', x: 500, lane: 'mid', direction: 1, speed: 45 },
      { id: 'car-3', x: 700, lane: 'near', direction: -1, speed: 60 },
    ]);
    const content = makeContent(level);
    const stateA = makeState(content);
    const stateB = makeState(content);
    const inputA = new InputTracker();
    const inputB = new InputTracker();

    for (let tick = 1; tick <= 300; tick += 1) {
      const frame = {
        moveX: tick % 60 < 20 ? 1 : 0,
        moveY: tick % 120 < 40 ? 1 : -1,
        jump: tick === 40,
        attack: tick % 30 === 0,
      };
      stepSimulation(stateA, inputA.update(raw(frame)), FIXED_DT, content);
      stepSimulation(stateB, inputB.update(raw(frame)), FIXED_DT, content);
    }
    expect(stateA).toEqual(stateB);
    expect(stateA.delivery.traffic).toEqual(stateB.delivery.traffic);
  });
});

describe('finish line', () => {
  it('keeps a traffic route active after all targets are delivered until the finish line', () => {
    const state = makeState(makeContent(makeTrafficLevel([])));
    const tracker = new InputTracker();

    deliverTarget(state, tracker, 290, FAR_LANE_Y);
    expect(state.delivery.playerDeliveries).toBe(1);
    expect(state.delivery.targets.every((target) => target.owner !== 'open')).toBe(true);
    expect(state.delivery.outcome).toBeUndefined();
    expect(state.player.x).toBeLessThan(920);

    for (let i = 0; i < 600 && state.delivery.outcome === undefined; i += 1) {
      stepSimulation(state, tracker.update(raw({ moveX: 1 })), FIXED_DT);
    }
    expect(state.delivery.outcome).toEqual({ kind: 'completed', playerDeliveries: 1 });
    expect(state.player.x).toBeGreaterThanOrEqual(920);
  });

  it('completes at the finish line exactly once, carrying the delivery count', () => {
    const level = makeDeliveryLevel('stage-delivery-finish-test', {
      deliveryWindowX: 30,
      throwCooldown: 0.25,
      finishX: 920,
      targets: [
        { id: 'target-1', x: 300, side: 'far' },
        { id: 'target-2', x: 600, side: 'near' },
      ],
    });
    const state = makeState(makeContent(level));
    const tracker = new InputTracker();

    deliverTarget(state, tracker, 290, FAR_LANE_Y);
    expect(state.delivery.playerDeliveries).toBe(1);
    expect(state.delivery.outcome).toBeUndefined();

    for (let i = 0; i < 600 && state.delivery.outcome === undefined; i += 1) {
      stepSimulation(state, tracker.update(raw({ moveX: 1 })), FIXED_DT);
    }
    expect(state.delivery.outcome).toEqual({ kind: 'completed', playerDeliveries: 1 });
    expect(state.player.x).toBeGreaterThanOrEqual(920);

    // The outcome cannot be re-set or flipped after the finish.
    for (let i = 0; i < 10; i += 1) {
      stepSimulation(state, tracker.update(raw({ moveX: 1, attack: true })), FIXED_DT);
    }
    expect(state.delivery.outcome).toEqual({ kind: 'completed', playerDeliveries: 1 });
  });

  it('does not complete before the rider reaches the finish line', () => {
    const state = makeState(
      makeContent(
        makeTrafficLevel([{ id: 'car-1', x: 300, lane: 'far', direction: -1, speed: 50 }]),
      ),
    );
    const tracker = new InputTracker();
    for (let i = 0; i < 300; i += 1) {
      stepSimulation(state, tracker.update(raw({ moveX: 1 })), FIXED_DT);
    }
    expect(state.player.x).toBeLessThan(920);
    expect(state.delivery.outcome).toBeUndefined();
  });
});

/** A rival whose first target decision is far after the race would end. */
const FROZEN_RIVAL = { startOffsetX: -36, speed: 96, reactionDelay: 10 } as const;

/** Step until the player crosses the finish line (or the bound, then fail). */
function rideToFinish(state: DeliveryGameState, tracker: InputTracker, ticks = 1000): void {
  for (let i = 0; i < ticks && state.delivery.outcome === undefined; i += 1) {
    stepSimulation(state, tracker.update(raw({ moveX: 1 })), FIXED_DT);
  }
}

describe('rival rider', () => {
  it('spawns one rival behind the player with the stage tuning snapshotted', () => {
    const state = makeState(
      makeContent(makeRaceLevel({ startOffsetX: -36, speed: 96, reactionDelay: 0.35 })),
    );

    expect(state.delivery.rivals).toEqual([
      {
        id: 'rival',
        characterId: null,
        x: 32, // player start 68 + startOffsetX -36
        y: 174, // the player's starting lane
        z: 0,
        facing: 1,
        state: 'idle',
        targetId: null,
        reactionTimer: 0.35,
        throwCooldown: 0,
        animTime: 0,
        speed: 96,
        lateralSpeed: RIVAL_MAX_LATERAL_SPEED,
        reactionDelay: 0.35,
        deliveryPauseTimer: 0,
      },
    ]);
  });

  it('waits out the reaction delay before committing, then picks the nearest open building', () => {
    const state = makeState(
      makeContent(makeRaceLevel({ startOffsetX: -36, speed: 96, reactionDelay: 0.35 })),
    );
    const tracker = new InputTracker();
    const rival = state.delivery.rivals[0]!;

    // 10 ticks = 0.167s, safely inside the 0.35s reaction delay: no
    // decision yet, no lane steering, only forward travel.
    for (let i = 0; i < 10; i += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }
    expect(rival.targetId).toBeNull();
    expect(rival.y).toBe(174);
    expect(rival.x).toBeCloseTo(32 + 10 * 96 * FIXED_DT, 6);

    // Once the delay expires the rival commits to the nearest open
    // building (target-1 at x=300, ahead of target-2 at x=600).
    for (let i = 0; i < 20 && rival.targetId === null; i += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }
    expect(rival.targetId).toBe('target-1');
  });

  it('pauses a rider after a valid throw so skipping a target can create a pass', () => {
    const content = makeContent(
      makeRaceLevel(
        { startOffsetX: -36, speed: 96, reactionDelay: 10 },
        { deliveryPauseSeconds: 0.65 },
      ),
    );
    const state = makeState(content);
    const tracker = new InputTracker();
    const player = state.player;
    player.x = 300;
    player.y = PLAYFIELD.minY + (PLAYFIELD.maxY - PLAYFIELD.minY) / 6;
    const rival = state.delivery.rivals[0]!;
    rival.x = 580;
    rival.y = PLAYFIELD.minY + ((PLAYFIELD.maxY - PLAYFIELD.minY) * 5) / 6;
    rival.targetId = 'target-2';
    rival.reactionTimer = 10;

    stepSimulation(state, tracker.update(raw({ attack: true })), FIXED_DT, content);
    expect(state.delivery.deliveryPauseTimer).toBeCloseTo(0.65, 9);
    const stoppedAtX = player.x;
    const rivalStoppedAtX = rival.x;
    expect(rival.deliveryPauseTimer).toBeCloseTo(0.65, 9);
    const paperCount = state.delivery.papers.filter((paper) => paper.owner === 'player').length;

    for (let i = 0; i < 12; i += 1) {
      stepSimulation(state, tracker.update(raw({ attack: true, moveX: 1 })), FIXED_DT, content);
    }
    expect(player.x).toBe(stoppedAtX);
    expect(rival.x).toBe(rivalStoppedAtX);
    expect(state.delivery.papers.filter((paper) => paper.owner === 'player')).toHaveLength(
      paperCount,
    );
  });

  it('re-picks a building on its next reaction tick after its target is claimed', () => {
    // A one-second reaction cadence gives the test slack: the player's
    // claim lands mid-cycle, well clear of either reaction tick.
    const state = makeState(
      makeContent(
        makeRaceLevel(
          { startOffsetX: -36, speed: 96, reactionDelay: 1 },
          {
            targets: [
              { id: 'target-1', x: 400, side: 'far' },
              { id: 'target-2', x: 700, side: 'near' },
            ],
          },
        ),
      ),
    );
    const tracker = new InputTracker();
    const rival = state.delivery.rivals[0]!;

    // The rival commits to target-1 (nearest from x=32) on its first
    // reaction tick.
    for (let i = 0; i < 80 && rival.targetId === null; i += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }
    expect(rival.targetId).toBe('target-1');

    // The player claims target-1 while the rival is still far behind its
    // delivery window, so only the player's paper arrives.
    deliverTarget(state, tracker, 390, FAR_LANE_Y);
    const target1 = state.delivery.targets.find((item) => item.id === 'target-1')!;
    expect(target1.owner).toBe('player');
    // The rival notices on its own cadence, not the instant of the claim.
    expect(rival.targetId).toBe('target-1');

    for (let i = 0; i < 80 && rival.targetId === 'target-1'; i += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }
    expect(rival.targetId).toBe('target-2');
  });

  it('steers toward the committed lane at a bounded rate, never teleporting', () => {
    const state = makeState(
      makeContent(makeRaceLevel({ startOffsetX: -36, speed: 96, reactionDelay: 0.35 })),
    );
    const tracker = new InputTracker();
    const rival = state.delivery.rivals[0]!;

    for (let i = 0; i < 30 && rival.targetId === null; i += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }
    expect(rival.targetId).toBe('target-1'); // far lane

    let previousY = rival.y;
    let maxStep = 0;
    for (let i = 0; i < 120; i += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
      maxStep = Math.max(maxStep, Math.abs(rival.y - previousY));
      previousY = rival.y;
    }
    expect(maxStep).toBeLessThanOrEqual(RIVAL_MAX_LATERAL_SPEED * FIXED_DT + 1e-9);
    // Committed to the far lane: the rival glides to the far lane center
    // (145.33) and holds it.
    expect(rival.y).toBeCloseTo(145.333, 1);
  });

  it('throws at eligible buildings with its own cooldown, never at misses', () => {
    const state = makeState(
      makeContent(makeRaceLevel({ startOffsetX: -36, speed: 96, reactionDelay: 0.35 })),
    );
    const tracker = new InputTracker();

    let threw = false;
    for (let i = 0; i < 400 && !threw; i += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
      const rivalPaper = state.delivery.papers.find((paper) => paper.owner === 'rival');
      if (rivalPaper) {
        threw = true;
        // Eligibility is the shared player rule: a real building in the
        // window on the rival's lane, and the throw armed its cooldown.
        expect(rivalPaper.targetId).toBe('target-1');
        expect(state.delivery.rivals[0]!.throwCooldown).toBe(0.25);
      }
    }
    expect(threw).toBe(true);
    // The rival's paper goes on to deliver through the shared lifecycle.
    for (let i = 0; i < 100 && state.delivery.rivalDeliveries === 0; i += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }
    expect(state.delivery.rivalDeliveries).toBe(1);
    expect(state.delivery.targets.find((item) => item.id === 'target-1')!.owner).toBe('rival');
  });

  it('marks a same-tick double arrival contested, awarding it to neither rider', () => {
    const state = makeState(makeContent(makeRaceLevel(FROZEN_RIVAL)));
    const tracker = new InputTracker();

    // Both riders' papers one paper-width (4u) behind target-1: both cross
    // the building during the same tick.
    state.delivery.papers.push(
      {
        id: 'paper-player',
        owner: 'player',
        targetId: 'target-1',
        x: 296,
        y: 145,
        z: 0,
        vx: 240,
        vz: 0,
      },
      {
        id: 'paper-rival',
        owner: 'rival',
        targetId: 'target-1',
        x: 296,
        y: 172,
        z: 0,
        vx: 240,
        vz: 0,
      },
    );
    stepSimulation(state, tracker.update(raw()), FIXED_DT);

    expect(state.delivery.targets.find((item) => item.id === 'target-1')!.owner).toBe('contested');
    expect(state.delivery.playerDeliveries).toBe(0);
    expect(state.delivery.rivalDeliveries).toBe(0);
    expect(state.delivery.papers).toEqual([]); // both papers consumed
  });

  it("delivers once when the same rider's papers arrive together", () => {
    const state = makeState(makeContent(makeRaceLevel(FROZEN_RIVAL)));
    const tracker = new InputTracker();

    state.delivery.papers.push(
      {
        id: 'paper-rival-a',
        owner: 'rival',
        targetId: 'target-1',
        x: 296,
        y: 145,
        z: 0,
        vx: 240,
        vz: 0,
      },
      {
        id: 'paper-rival-b',
        owner: 'rival',
        targetId: 'target-1',
        x: 296,
        y: 172,
        z: 0,
        vx: 240,
        vz: 0,
      },
    );
    stepSimulation(state, tracker.update(raw()), FIXED_DT);

    expect(state.delivery.targets.find((item) => item.id === 'target-1')!.owner).toBe('rival');
    expect(state.delivery.rivalDeliveries).toBe(1);
    expect(state.delivery.playerDeliveries).toBe(0);
  });

  it('replays a contested arrival identically', () => {
    const content = makeContent(makeRaceLevel(FROZEN_RIVAL));
    const stateA = makeState(content);
    const stateB = makeState(content);
    const trackerA = new InputTracker();
    const trackerB = new InputTracker();
    for (const state of [stateA, stateB]) {
      state.delivery.papers.push(
        {
          id: 'paper-player',
          owner: 'player',
          targetId: 'target-1',
          x: 296,
          y: 145,
          z: 0,
          vx: 240,
          vz: 0,
        },
        {
          id: 'paper-rival',
          owner: 'rival',
          targetId: 'target-1',
          x: 296,
          y: 172,
          z: 0,
          vx: 240,
          vz: 0,
        },
      );
    }

    stepSimulation(stateA, trackerA.update(raw()), FIXED_DT);
    stepSimulation(stateB, trackerB.update(raw()), FIXED_DT);

    expect(stateA).toEqual(stateB);
    expect(stateA.delivery.targets.find((item) => item.id === 'target-1')!.owner).toBe('contested');
  });

  it('ends in a player win when the player out-delivers the rival', () => {
    const state = makeState(makeContent(makeRaceLevel(FROZEN_RIVAL)));
    const tracker = new InputTracker();

    deliverTarget(state, tracker, 290, FAR_LANE_Y);
    expect(state.delivery.playerDeliveries).toBe(1);
    state.player.x = 919;
    rideToFinish(state, tracker);

    expect(state.delivery.outcome).toEqual({
      kind: 'race',
      result: 'win',
      playerDeliveries: 1,
      rivalDeliveries: 0,
    });
  });

  it('ends in a tie when both riders finish with equal deliveries', () => {
    const state = makeState(makeContent(makeRaceLevel(FROZEN_RIVAL)));
    const tracker = new InputTracker();

    // No deliveries by either rider: the player rides straight, the rival
    // never gets its first target decision before the finish line.
    rideToFinish(state, tracker);

    expect(state.delivery.outcome).toEqual({
      kind: 'race',
      result: 'tie',
      playerDeliveries: 0,
      rivalDeliveries: 0,
    });
  });

  it('ends in a rival win when the rival out-delivers the player', () => {
    const state = makeState(
      makeContent(
        makeRaceLevel({ startOffsetX: -36, speed: 96, reactionDelay: 0.35 }, { finishX: 500 }),
      ),
    );
    const tracker = new InputTracker();

    // The player rides straight (no throws, no lane changes); the rival
    // delivers on its own policy before the finish line.
    rideToFinish(state, tracker);

    expect(state.delivery.outcome).toMatchObject({
      kind: 'race',
      result: 'rival-wins',
      playerDeliveries: 0,
    });
    expect(state.delivery.rivalDeliveries).toBeGreaterThanOrEqual(1);
  });

  it('carries the final counts into the race outcome, excluding contested targets', () => {
    const state = makeState(
      makeContent(
        makeRaceLevel(FROZEN_RIVAL, {
          targets: [
            { id: 'target-1', x: 300, side: 'far' },
            { id: 'target-2', x: 600, side: 'near' },
            { id: 'target-3', x: 800, side: 'far' },
          ],
        }),
      ),
    );
    const tracker = new InputTracker();

    // Player claims target-1, rival claims target-2...
    state.delivery.papers.push({
      id: 'paper-1',
      owner: 'player',
      targetId: 'target-1',
      x: 296,
      y: 145,
      z: 0,
      vx: 240,
      vz: 0,
    });
    stepSimulation(state, tracker.update(raw()), FIXED_DT);
    expect(state.delivery.playerDeliveries).toBe(1);

    state.delivery.papers.push({
      id: 'paper-2',
      owner: 'rival',
      targetId: 'target-2',
      x: 596,
      y: 200,
      z: 0,
      vx: 240,
      vz: 0,
    });
    stepSimulation(state, tracker.update(raw()), FIXED_DT);
    expect(state.delivery.rivalDeliveries).toBe(1);

    // ...and both riders' papers hit target-3 on the same tick.
    state.delivery.papers.push(
      {
        id: 'paper-3',
        owner: 'player',
        targetId: 'target-3',
        x: 796,
        y: 145,
        z: 0,
        vx: 240,
        vz: 0,
      },
      {
        id: 'paper-4',
        owner: 'rival',
        targetId: 'target-3',
        x: 796,
        y: 145,
        z: 0,
        vx: 240,
        vz: 0,
      },
    );
    stepSimulation(state, tracker.update(raw()), FIXED_DT);
    expect(state.delivery.targets.find((item) => item.id === 'target-3')!.owner).toBe('contested');
    expect(state.delivery.playerDeliveries).toBe(1);
    expect(state.delivery.rivalDeliveries).toBe(1);

    state.player.x = 919;
    rideToFinish(state, tracker);
    expect(state.delivery.outcome).toEqual({
      kind: 'race',
      result: 'tie',
      playerDeliveries: 1,
      rivalDeliveries: 1,
    });
  });

  it('does not end the race at route completion: the finish line is the only terminal', () => {
    const state = makeState(makeContent(makeRaceLevel(FROZEN_RIVAL)));
    const tracker = new InputTracker();

    deliverTarget(state, tracker, 290, FAR_LANE_Y);
    deliverTarget(state, tracker, 590, NEAR_LANE_Y);
    expect(state.delivery.playerDeliveries).toBe(2);
    // Every building is delivered, but the race keeps running...
    expect(state.delivery.outcome).toBeUndefined();

    rideToFinish(state, tracker);
    expect(state.delivery.outcome).toEqual({
      kind: 'race',
      result: 'win',
      playerDeliveries: 2,
      rivalDeliveries: 0,
    });
  });

  it('replays a full race identically for the same seed and inputs', () => {
    const content = makeContent(
      makeRaceLevel({ startOffsetX: -36, speed: 96, reactionDelay: 0.35 }),
    );
    const stateA = makeState(content);
    const stateB = makeState(content);
    const inputA = new InputTracker();
    const inputB = new InputTracker();

    const run = (state: DeliveryGameState, tracker: InputTracker) => {
      // Ride the route with periodic throw attempts (the mid lane throws
      // visible misses); the rival plays its own policy throughout.
      for (let i = 0; i < 600 && state.delivery.outcome === undefined; i += 1) {
        const input = i % 45 === 0 ? raw({ moveX: 1, attack: true }) : raw({ moveX: 1 });
        stepSimulation(state, tracker.update(input), FIXED_DT);
      }
    };

    run(stateA, inputA);
    run(stateB, inputB);

    expect(stateA).toEqual(stateB);
    expect(stateA.delivery.outcome?.kind).toBe('race');
  });
});
