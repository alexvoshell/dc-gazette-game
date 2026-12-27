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
    expect(state.delivery.outcome).toEqual({ kind: 'timed-out', playerDeliveries: 0 });

    // Further ticks (even with input) cannot flip or re-set the outcome.
    for (let i = 0; i < 10; i += 1) {
      stepSimulation(state, tracker.update(raw({ moveX: 1, attack: true })), FIXED_DT);
    }
    expect(state.delivery.outcome).toEqual({ kind: 'timed-out', playerDeliveries: 0 });
    expect(state.delivery.timerSeconds).toBe(0);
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
    expect(state.delivery.outcome).toEqual({ kind: 'completed' });

    // Further ticks cannot re-set or flip the outcome.
    for (let i = 0; i < 10; i += 1) {
      stepSimulation(state, tracker.update(raw({ moveX: 1, attack: true })), FIXED_DT);
    }
    expect(state.delivery.outcome).toEqual({ kind: 'completed' });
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
    expect(stateA.delivery.outcome).toEqual({ kind: 'completed' });
  });
});
