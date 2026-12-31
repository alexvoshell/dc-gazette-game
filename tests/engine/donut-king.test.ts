import { describe, expect, it } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { FIXED_DT, PLAYFIELD, STAGE_WIDTH } from '../../src/engine/constants';
import { RIVAL_MAX_LATERAL_SPEED } from '../../src/engine/delivery';
import { attemptPlayerSnatch, createDonutKingState } from '../../src/engine/donutKing';
import { createEmptyRawInput, InputTracker } from '../../src/engine/input';
import type {
  CharacterDef,
  ChallengeLevelDef,
  DonutKingConfig,
  GameContent,
  PathDef,
} from '../../src/engine/schemas';
import { getCharacterDef } from '../../src/engine/registry';
import { createGameState, stepSimulation } from '../../src/engine/simulation';
import type {
  ChallengeGameState,
  DonutKingState,
  InputFrame,
  RawInput,
} from '../../src/engine/types';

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

/** Authored design values mirrored by the stage-10 challenge.yaml. */
const DEFAULT_DONUT_KING: DonutKingConfig = {
  targetHoldSeconds: 8,
  snatch: { rangeX: 32, rangeY: 24, cooldown: 0.3 },
  initialHolder: 'ground',
  donutStart: { x: 300, y: 170 },
  rival: {
    startOffsetX: -36,
    speedMultiplier: 0.7,
    reactionDelay: 0.35,
    stealCooldown: 0.8,
    keepOutRadius: 24,
  },
};

/** Minimal headless donut king stage used by the challenge tests. */
function makeDonutKingLevel(
  id = 'stage-donut-king-test',
  donutKing: DonutKingConfig = DEFAULT_DONUT_KING,
): ChallengeLevelDef {
  return {
    id,
    displayName: id.toUpperCase(),
    description: `Test donut king stage ${id}.`,
    mode: 'challenge',
    stageWidth: STAGE_WIDTH,
    playfield: { ...PLAYFIELD },
    // The rival spawns 36px behind the player: just outside the inclusive
    // rangeX of 32, so no-input scenarios stay stable.
    playerStart: { x: 200, y: 170 },
    availableCharacterIds: ['street-hero'],
    layers: {},
    fallbackPalette: FALLBACK_PALETTE,
    challenge: { kind: 'donut-king', donutKing },
  };
}

function makeContent(level: ChallengeLevelDef = makeDonutKingLevel()): GameContent {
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

function raw(partial: Partial<RawInput> = {}): RawInput {
  return { ...createEmptyRawInput(), ...partial };
}

/** A frame with an attack rising edge (and no other input). */
function attackEdge(): InputFrame {
  return {
    ...createEmptyRawInput(),
    attack: true,
    attackPressed: true,
    jumpPressed: false,
    specialPressed: false,
    pausePressed: false,
  };
}

/** Narrowing helper so tests fail loudly on the wrong challenge kind. */
function donutChallenge(state: ChallengeGameState): DonutKingState {
  if (state.challenge.kind !== 'donut-king') {
    throw new Error(`Expected a donut king challenge, found "${state.challenge.kind}".`);
  }
  return state.challenge;
}

/** Blocks rival steals for scripted possession scenarios. */
function freezeRivalSteal(state: ChallengeGameState): void {
  donutChallenge(state).rival.stealCooldown = 999;
}

describe('createDonutKingState', () => {
  it('initializes the nested sub-state from the level config', () => {
    const state = makeState();
    const challenge = donutChallenge(state);
    expect(challenge.kind).toBe('donut-king');
    expect(challenge.targetHoldSeconds).toBe(8);
    expect(challenge.holder).toBe('ground');
    expect(challenge.playerHoldSeconds).toBe(0);
    expect(challenge.rivalHoldSeconds).toBe(0);
    expect(challenge.donut).toEqual({ x: 300, y: 170 });
    expect(challenge.snatchCooldown).toBe(0);
    expect(challenge.snatchCooldownSeconds).toBe(0.3);
    expect(challenge.snatchRange).toEqual({ rangeX: 32, rangeY: 24 });
    expect(challenge.outcome).toBeUndefined();
    expect(state.player).toMatchObject({ x: 200, y: 170, z: 0 });
    const rival = challenge.rival;
    expect(rival.id).toBe('rival');
    // The fixture roster only contains the player, so no rival sprite.
    expect(rival.characterId).toBeNull();
    expect(rival.x).toBe(164);
    expect(rival.y).toBe(170);
    expect(rival.z).toBe(0);
    expect(rival.facing).toBe(1);
    expect(rival.state).toBe('idle');
    expect(rival.reactionTimer).toBeCloseTo(0.35);
    expect(rival.reactionDelay).toBeCloseTo(0.35);
    expect(rival.stealCooldown).toBe(0);
    expect(rival.stealCooldownSeconds).toBeCloseTo(0.8);
    expect(rival.moveX).toBe(0);
    expect(rival.moveY).toBe(0);
    expect(rival.speed).toBeCloseTo(96 * 0.7);
    expect(rival.lateralSpeed).toBeCloseTo(64 * 0.7);
    expect(rival.keepOutRadius).toBe(24);
    expect(rival.animTime).toBe(0);
  });

  it('resolves the rival character from the GAME_CONTENT roster', () => {
    const gwen = getCharacterDef(GAME_CONTENT, 'gwen');
    const gabe = getCharacterDef(GAME_CONTENT, 'gabe');

    const gwenState = createGameState(GAME_CONTENT, {
      levelId: 'stage-10-donut-king',
      characterId: 'gwen',
    });
    if (gwenState.mode !== 'challenge') throw new Error('Expected a challenge state.');
    const gwenChallenge = donutChallenge(gwenState);
    expect(gwenChallenge.rival.characterId).toBe('gabe');
    expect(gwenChallenge.rival.x).toBe(444); // 480 + (-36)
    expect(gwenChallenge.rival.y).toBe(172);
    expect(gwenChallenge.rival.speed).toBeCloseTo(gwen.walkSpeedX * 0.7);
    expect(gwenChallenge.rival.lateralSpeed).toBeCloseTo(gwen.walkSpeedY * 0.7);
    expect(gwenChallenge.rival.reactionTimer).toBeCloseTo(0.35);
    expect(gwenChallenge.holder).toBe('ground');
    expect(gwenChallenge.targetHoldSeconds).toBe(8);

    const gabeState = createGameState(GAME_CONTENT, {
      levelId: 'stage-10-donut-king',
      characterId: 'gabe',
    });
    if (gabeState.mode !== 'challenge') throw new Error('Expected a challenge state.');
    const gabeChallenge = donutChallenge(gabeState);
    expect(gabeChallenge.rival.characterId).toBe('gwen');
    expect(gabeChallenge.rival.speed).toBeCloseTo(gabe.walkSpeedX * 0.7);
    expect(gabeChallenge.rival.lateralSpeed).toBeCloseTo(gabe.walkSpeedY * 0.7);
  });

  it('falls back to a sprite-less rival without a content registry', () => {
    const state = createDonutKingState(
      undefined,
      makeDonutKingLevel(),
      makeCharacter('street-hero'),
    );
    expect(state.rival.characterId).toBeNull();
    expect(state.rival.speed).toBeCloseTo(96 * 0.7);
    expect(state.rival.lateralSpeed).toBeCloseTo(64 * 0.7);
    expect(state.holder).toBe('ground');
  });

  it('uses an absolute rival speed when configured', () => {
    const level = makeDonutKingLevel('stage-donut-king-speed', {
      ...DEFAULT_DONUT_KING,
      rival: {
        startOffsetX: -36,
        speed: 50,
        reactionDelay: 0.35,
        stealCooldown: 0.8,
        keepOutRadius: 24,
      },
    });
    const state = createDonutKingState(undefined, level, makeCharacter('street-hero'));
    expect(state.rival.speed).toBe(50);
    expect(state.rival.lateralSpeed).toBe(RIVAL_MAX_LATERAL_SPEED);
  });
});

describe('attemptPlayerSnatch', () => {
  it('snatches the ground donut at the exact inclusive reach boundary', () => {
    const state = makeState();
    const challenge = donutChallenge(state);

    // Exactly rangeX away along x: inclusive, so the snatch lands.
    state.player.x = challenge.donut.x - 32;
    attemptPlayerSnatch(state, attackEdge());
    expect(challenge.holder).toBe('player');

    // Exactly rangeY away along y: inclusive, so the snatch lands.
    challenge.holder = 'ground';
    challenge.snatchCooldown = 0;
    state.player.x = challenge.donut.x;
    state.player.y = challenge.donut.y - 24;
    attemptPlayerSnatch(state, attackEdge());
    expect(challenge.holder).toBe('player');
  });

  it('fails the ground pickup one unit beyond the reach', () => {
    const state = makeState();
    const challenge = donutChallenge(state);

    state.player.x = challenge.donut.x - 33;
    attemptPlayerSnatch(state, attackEdge());
    expect(challenge.holder).toBe('ground');
    expect(challenge.snatchCooldown).toBe(0.3); // the miss still arms the cooldown

    challenge.snatchCooldown = 0;
    state.player.x = challenge.donut.x;
    state.player.y = challenge.donut.y - 25;
    attemptPlayerSnatch(state, attackEdge());
    expect(challenge.holder).toBe('ground');
  });

  it('steals the donut from the rival at the same inclusive boundary', () => {
    const state = makeState();
    const challenge = donutChallenge(state);
    challenge.holder = 'rival';
    challenge.rival.x = state.player.x;
    challenge.rival.y = state.player.y;

    state.player.x = challenge.rival.x - 32;
    attemptPlayerSnatch(state, attackEdge());
    expect(challenge.holder).toBe('player');

    challenge.holder = 'rival';
    challenge.snatchCooldown = 0;
    state.player.x = challenge.rival.x;
    state.player.y = challenge.rival.y - 24;
    attemptPlayerSnatch(state, attackEdge());
    expect(challenge.holder).toBe('player');

    challenge.holder = 'rival';
    challenge.snatchCooldown = 0;
    state.player.x = challenge.rival.x - 33;
    state.player.y = challenge.rival.y;
    attemptPlayerSnatch(state, attackEdge());
    expect(challenge.holder).toBe('rival');
  });

  it('arms the cooldown even when the rival is out of range', () => {
    const state = makeState();
    const challenge = donutChallenge(state);
    challenge.holder = 'rival'; // the rival spawns 36px from the player: out of range
    attemptPlayerSnatch(state, attackEdge());
    expect(challenge.holder).toBe('rival');
    expect(challenge.snatchCooldown).toBe(0.3);
  });

  it('snatches once per attack edge and decays the cooldown per tick', () => {
    const state = makeState();
    const challenge = donutChallenge(state);
    const tracker = new InputTracker();
    state.player.x = challenge.donut.x;

    stepSimulation(state, tracker.update(raw({ attack: true })), FIXED_DT);
    expect(challenge.holder).toBe('player');
    const afterFirst = challenge.snatchCooldown;
    expect(afterFirst).toBeCloseTo(0.3);

    // Held attack (no rising edge): no re-arm, only cooldown decay.
    stepSimulation(state, tracker.update(raw({ attack: true })), FIXED_DT);
    expect(challenge.holder).toBe('player');
    expect(challenge.snatchCooldown).toBeCloseTo(afterFirst - FIXED_DT);

    // An armed cooldown blocks the snatch against an in-range rival.
    challenge.holder = 'rival';
    challenge.rival.x = state.player.x;
    challenge.rival.y = state.player.y;
    challenge.snatchCooldown = 0.5;
    challenge.rival.stealCooldown = 999;
    tracker.update(raw({ attack: false })); // consume the release frame
    stepSimulation(state, tracker.update(raw({ attack: true })), FIXED_DT);
    expect(challenge.holder).toBe('rival');
    expect(challenge.snatchCooldown).toBeCloseTo(0.5 - FIXED_DT);
  });
});

describe('damage-free combat', () => {
  it('never deals damage or enters combat states under overlap spam', () => {
    const state = makeState();
    const challenge = donutChallenge(state);
    const tracker = new InputTracker();
    challenge.rival.x = state.player.x;
    challenge.rival.y = state.player.y;

    for (let tick = 0; tick < 240; tick += 1) {
      stepSimulation(state, tracker.update(raw(tick % 2 === 0 ? { attack: true } : {})), FIXED_DT);
      expect(state.player.hp).toBe(state.player.maxHp);
      expect(state.player.invulnTimer).toBe(0);
      expect(['attack', 'hurt', 'defeated']).not.toContain(state.player.state);
    }

    // The stage carries no brawler combat structures at all.
    expect('enemies' in state).toBe(false);
    expect('projectiles' in state).toBe(false);
  });
});

describe('cumulative possession', () => {
  it('wins on the exact tick the player hold reaches the target', () => {
    const state = makeState();
    const challenge = donutChallenge(state);
    const tracker = new InputTracker();
    challenge.holder = 'player';
    freezeRivalSteal(state);

    for (let tick = 1; tick <= 480; tick += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
      if (tick < 480) {
        expect(challenge.outcome).toBeUndefined();
      }
    }
    expect(challenge.outcome).toEqual({
      kind: 'donut-king',
      result: 'win',
      playerHoldSeconds: challenge.playerHoldSeconds,
      rivalHoldSeconds: 0,
    });
    expect(challenge.playerHoldSeconds).toBeGreaterThanOrEqual(8 - 1e-9);
  });

  it('accrues nothing while the donut rests on the ground', () => {
    const state = makeState();
    const challenge = donutChallenge(state);
    const tracker = new InputTracker();

    for (let tick = 0; tick < 60; tick += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }
    expect(challenge.holder).toBe('ground'); // the rival never reaches the donut in 1s
    expect(challenge.playerHoldSeconds).toBe(0);
    expect(challenge.rivalHoldSeconds).toBe(0);
  });

  it('preserves each holder total when the donut changes hands', () => {
    const state = makeState();
    const challenge = donutChallenge(state);
    const tracker = new InputTracker();

    challenge.holder = 'player';
    freezeRivalSteal(state);
    for (let tick = 0; tick < 240; tick += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }
    expect(challenge.playerHoldSeconds).toBeCloseTo(4, 5);

    challenge.holder = 'rival';
    for (let tick = 0; tick < 240; tick += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }
    expect(challenge.rivalHoldSeconds).toBeCloseTo(4, 5);
    expect(challenge.playerHoldSeconds).toBeCloseTo(4, 5);
    expect(challenge.outcome).toBeUndefined();
  });

  it('lets cumulative hold survive a mid-stage loss (4s + 4s wins)', () => {
    const state = makeState();
    const challenge = donutChallenge(state);
    const tracker = new InputTracker();

    // Phase A: 4s in the player's pocket.
    challenge.holder = 'player';
    freezeRivalSteal(state);
    for (let tick = 0; tick < 240; tick += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }
    expect(challenge.playerHoldSeconds).toBeCloseTo(4, 5);

    // Phase B: the rival (cooldown-free, in range) steals it back and banks 4s.
    challenge.rival.stealCooldown = 0;
    for (let tick = 0; tick < 240; tick += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
      if (tick === 0) {
        expect(challenge.holder).toBe('rival');
      }
    }
    expect(challenge.rivalHoldSeconds).toBeCloseTo(4, 5);
    expect(challenge.outcome).toBeUndefined();

    // Phase C: the player snatches it back on the edge and banks the final 4s.
    // The keep-distance retreat left the rival outside the snatch window, so
    // the scripted snatch starts with the rival back in range (steal frozen).
    challenge.rival.x = state.player.x;
    challenge.rival.y = state.player.y;
    freezeRivalSteal(state);
    stepSimulation(state, tracker.update(raw({ attack: true })), FIXED_DT);
    expect(challenge.holder).toBe('player');
    for (let tick = 0; tick < 240; tick += 1) {
      stepSimulation(state, tracker.update(raw({ attack: false })), FIXED_DT);
    }
    expect(challenge.outcome).toEqual({
      kind: 'donut-king',
      result: 'win',
      playerHoldSeconds: challenge.playerHoldSeconds,
      rivalHoldSeconds: challenge.rivalHoldSeconds,
    });
    expect(challenge.playerHoldSeconds).toBeGreaterThanOrEqual(8 - 1e-9);
    expect(challenge.playerHoldSeconds).toBeLessThan(8 + 2 * FIXED_DT);
    expect(challenge.rivalHoldSeconds).toBeGreaterThanOrEqual(4 - 1e-9);
    expect(challenge.rivalHoldSeconds).toBeLessThan(4 + 2 * FIXED_DT);
  });

  it('fails the stage when the rival banks the target first (mirror)', () => {
    const state = makeState();
    const challenge = donutChallenge(state);
    const tracker = new InputTracker();

    // Phase A: the rival starts with the donut and holds from a safe distance.
    challenge.holder = 'rival';
    for (let tick = 0; tick < 240; tick += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }
    expect(challenge.rivalHoldSeconds).toBeCloseTo(4, 5);
    expect(challenge.playerHoldSeconds).toBe(0);

    // Phase B: the player snatches on the edge; the cooldown-free rival, in
    // range, steals it back on the same tick.
    challenge.rival.x = state.player.x;
    challenge.rival.y = state.player.y;
    stepSimulation(state, tracker.update(raw({ attack: true })), FIXED_DT);
    expect(challenge.holder).toBe('rival');
    expect(challenge.playerHoldSeconds).toBe(0);

    // Phase C: the rival banks the final 4s.
    for (let tick = 0; tick < 240; tick += 1) {
      stepSimulation(state, tracker.update(raw({ attack: false })), FIXED_DT);
    }
    expect(challenge.outcome).toEqual({
      kind: 'donut-king',
      result: 'rival-wins',
      playerHoldSeconds: 0,
      rivalHoldSeconds: challenge.rivalHoldSeconds,
    });
    expect(challenge.rivalHoldSeconds).toBeGreaterThanOrEqual(8 - 1e-9);
    expect(challenge.playerHoldSeconds).toBe(0);
  });

  it('sets the terminal outcome exactly once, on the target tick', () => {
    const state = makeState();
    const challenge = donutChallenge(state);
    const tracker = new InputTracker();
    challenge.holder = 'player';
    challenge.playerHoldSeconds = 7.9999;
    freezeRivalSteal(state);

    stepSimulation(state, tracker.update(raw()), FIXED_DT);
    expect(challenge.outcome).toMatchObject({ kind: 'donut-king', result: 'win' });
    expect(challenge.playerHoldSeconds).toBeGreaterThanOrEqual(8 - 1e-9);

    // Extra ticks after the terminal tick are pure no-ops for the actors
    // and the challenge sub-state (tick/elapsed keep advancing upstream).
    const snapshot = JSON.stringify({ player: state.player, challenge: state.challenge });
    for (let tick = 0; tick < 30; tick += 1) {
      stepSimulation(state, tracker.update(raw({ moveX: 1, jump: true, attack: true })), FIXED_DT);
    }
    expect(JSON.stringify({ player: state.player, challenge: state.challenge })).toBe(snapshot);
  });
});

describe('deterministic rival', () => {
  it('stays silent for the full reaction delay, then approaches', () => {
    const state = makeState();
    const challenge = donutChallenge(state);
    const tracker = new InputTracker();
    const startX = challenge.rival.x;
    const startY = challenge.rival.y;

    for (let tick = 0; tick < 18; tick += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }
    // 18 ticks = 0.3s < the 0.35s delay: strictly no movement.
    expect(challenge.rival.x).toBe(startX);
    expect(challenge.rival.y).toBe(startY);

    let moved = false;
    for (let tick = 18; tick < 45; tick += 1) {
      const prevX = challenge.rival.x;
      const prevY = challenge.rival.y;
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
      expect(Math.abs(challenge.rival.x - prevX)).toBeLessThanOrEqual(
        challenge.rival.speed * FIXED_DT + 1e-9,
      );
      expect(Math.abs(challenge.rival.y - prevY)).toBeLessThanOrEqual(
        challenge.rival.lateralSpeed * FIXED_DT + 1e-9,
      );
      if (challenge.rival.x !== prevX || challenge.rival.y !== prevY) {
        moved = true;
      }
    }
    expect(moved).toBe(true);
    expect(challenge.rival.x).toBeGreaterThan(startX);
    expect(challenge.holder).toBe('ground');
  });

  it('steers the rival lane at the bounded lateral speed', () => {
    const state = makeState();
    const challenge = donutChallenge(state);
    const tracker = new InputTracker();
    challenge.donut.y = 200; // force a lane change toward the donut
    freezeRivalSteal(state);

    const startY = challenge.rival.y;
    for (let tick = 0; tick < 120; tick += 1) {
      const prevY = challenge.rival.y;
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
      expect(Math.abs(challenge.rival.y - prevY)).toBeLessThanOrEqual(
        challenge.rival.lateralSpeed * FIXED_DT + 1e-9,
      );
    }
    expect(Math.abs(challenge.rival.y - startY)).toBeGreaterThan(20);
    expect(challenge.holder).toBe('ground');
  });

  it('respects the rival steal cooldown before picking up', () => {
    const state = makeState();
    const challenge = donutChallenge(state);
    const tracker = new InputTracker();
    challenge.donut.x = challenge.rival.x;
    challenge.donut.y = challenge.rival.y;
    challenge.rival.stealCooldown = 0.8;

    for (let tick = 0; tick < 30; tick += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }
    expect(challenge.holder).toBe('ground'); // 0.5s < 0.8s

    for (let tick = 0; tick < 30; tick += 1) {
      stepSimulation(state, tracker.update(raw()), FIXED_DT);
    }
    expect(challenge.holder).toBe('rival'); // the cooldown expired at ~0.8s
  });

  it('replays identically tick for tick', () => {
    const stateA = makeState();
    const stateB = makeState();
    const trackerA = new InputTracker();
    const trackerB = new InputTracker();

    for (let tick = 0; tick < 600; tick += 1) {
      const input = tick % 30 === 0 ? raw({ attack: true }) : raw({ moveX: 1 });
      stepSimulation(stateA, trackerA.update(input), FIXED_DT);
      stepSimulation(stateB, trackerB.update(input), FIXED_DT);
      expect(JSON.stringify({ player: stateA.player, challenge: stateA.challenge })).toBe(
        JSON.stringify({ player: stateB.player, challenge: stateB.challenge }),
      );
    }
  });
});

describe('stepSimulation integration', () => {
  it('steps cleanly from the authored GAME_CONTENT stage', () => {
    const state = createGameState(GAME_CONTENT, { levelId: 'stage-10-donut-king' });
    if (state.mode !== 'challenge') throw new Error('Expected a challenge state.');
    // The default hero is Lars, who is not in the stage roster.
    expect(donutChallenge(state).rival.characterId).toBe('gwen');

    const tracker = new InputTracker();
    for (let tick = 0; tick < 5; tick += 1) {
      stepSimulation(state, tracker.update(raw({ moveX: 1 })), FIXED_DT);
    }
    expect(state.tick).toBe(5);
    expect(state.elapsed).toBeCloseTo(5 * FIXED_DT, 10);
    expect(state.player.x).toBeGreaterThan(480);
    expect(state.cameraX).toBeGreaterThan(0);
    expect(donutChallenge(state).outcome).toBeUndefined();
  });

  it('freezes the stage while paused', () => {
    const state = makeState();
    const tracker = new InputTracker();
    stepSimulation(state, tracker.update(raw({ pause: true })), FIXED_DT);
    expect(state.paused).toBe(true);

    const snapshot = structuredClone(state);
    for (let tick = 0; tick < 30; tick += 1) {
      stepSimulation(state, tracker.update(raw({ moveX: 1, jump: true, attack: true })), FIXED_DT);
    }
    expect(state).toEqual(snapshot);
  });

  it('is input-source agnostic: identical RawInput streams produce identical states', () => {
    const stateA = makeState();
    const stateB = makeState();
    const trackerA = new InputTracker();
    const trackerB = new InputTracker();
    const holderHistory: string[] = [];

    for (let tick = 0; tick < 300; tick += 1) {
      const input =
        tick < 60
          ? raw({ moveX: 1 })
          : tick < 120
            ? raw({ moveY: 1, attack: true })
            : tick % 20 === 0
              ? raw({ attack: true })
              : raw({});
      stepSimulation(stateA, trackerA.update(input), FIXED_DT);
      stepSimulation(stateB, trackerB.update(input), FIXED_DT);
      const holder = donutChallenge(stateA).holder;
      expect(holder).toBe(donutChallenge(stateB).holder);
      holderHistory.push(holder);
    }

    expect(stateA).toEqual(stateB);
    expect(holderHistory.some((holder) => holder !== 'ground')).toBe(true);
  });
});
