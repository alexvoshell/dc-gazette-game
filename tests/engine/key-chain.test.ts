import { describe, expect, it } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { FIXED_DT, PLAYFIELD, STAGE_WIDTH } from '../../src/engine/constants';
import { createEmptyRawInput, InputTracker } from '../../src/engine/input';
import {
  createKeyPuzzleState,
  KEY_CHAIN_DEPTH_TOLERANCE,
  KEY_CHAIN_INTERACT_RANGE_X,
  KEY_CHAIN_REVEAL_SECONDS,
  KEY_CHAIN_WRONG_KEY_FEEDBACK_SECONDS,
  keyChainReachable,
  resolveKeyPuzzleInteraction,
  updateKeyPuzzle,
} from '../../src/engine/keyChain';
import { createGameState, stepSimulation } from '../../src/engine/simulation';
import type { KeyPuzzleStageConfig } from '../../src/engine/schemas';
import { asKeyPuzzleState } from '../../src/engine/types';
import type { ChallengeGameState, InputFrame, Player } from '../../src/engine/types';

/** The authored stage-11 chain, mirrored as a hand-built config. */
function makeConfig(overrides: Partial<KeyPuzzleStageConfig> = {}): KeyPuzzleStageConfig {
  return {
    keys: [{ id: 'key-a', x: 896, y: 182 }],
    crates: [
      {
        id: 'crate-1',
        lockId: 'lock-1',
        requiredKeyId: 'key-a',
        contentId: 'key-b',
        x: 160,
        y: 156,
      },
      {
        id: 'crate-3',
        lockId: 'lock-3',
        requiredKeyId: 'key-b',
        contentId: 'key-c',
        x: 480,
        y: 190,
      },
      {
        id: 'crate-2',
        lockId: 'lock-2',
        requiredKeyId: 'key-c',
        contentId: 'gazette-crown',
        x: 320,
        y: 170,
      },
    ],
    prize: { id: 'gazette-crown' },
    winItemId: 'gazette-crown',
    ...overrides,
  };
}

/** A minimal player at a lane position; `attacking` puts it on the edge tick. */
function makePlayer(x: number, y: number, attacking = false): Player {
  return {
    id: 'player',
    characterId: 'lars',
    x,
    y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    facing: 1,
    hp: 100,
    maxHp: 100,
    state: attacking ? 'attack' : 'idle',
    stateTimer: 0,
    attackCooldown: 0,
    attackHasHit: false,
    invulnTimer: 0,
    animTime: 0,
  };
}

function makeChallengeState(config: KeyPuzzleStageConfig, player: Player): ChallengeGameState {
  return {
    tick: 0,
    elapsed: 0,
    paused: false,
    levelId: 'stage-key-puzzle-test',
    stageWidth: STAGE_WIDTH,
    playfield: { ...PLAYFIELD },
    cameraX: 0,
    score: 0,
    mode: 'challenge',
    randomState: 1,
    hitstopTimer: 0,
    shakeTimer: 0,
    shakeIntensity: 0,
    player,
    challenge: createKeyPuzzleState(config),
  };
}

/** A frame with an attack rising edge (the exact tick a new punch starts). */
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

/** A frame with no attack edge. */
function noEdge(): InputFrame {
  return {
    ...createEmptyRawInput(),
    attackPressed: false,
    jumpPressed: false,
    specialPressed: false,
    pausePressed: false,
  };
}

function challengeState(levelId: string): ChallengeGameState {
  const state = createGameState(GAME_CONTENT, { levelId });
  if (state.mode !== 'challenge') throw new Error('Expected a challenge state.');
  return state;
}

describe('createKeyPuzzleState', () => {
  it('snapshots the config onto the sub-state with everything unopened', () => {
    const puzzle = createKeyPuzzleState(makeConfig());
    expect(puzzle.kind).toBe('key-puzzle');
    expect(puzzle.keys).toEqual([{ id: 'key-a', x: 896, y: 182 }]);
    expect(puzzle.items).toEqual([]);
    expect(puzzle.carriedKeyId).toBeNull();
    expect(puzzle.winItemId).toBe('gazette-crown');
    expect(puzzle.wrongKeyTimer).toBe(0);
    expect(puzzle.lastWrongLockId).toBeNull();
    expect(puzzle.outcome).toBeUndefined();
    expect(puzzle.crates).toEqual([
      {
        id: 'crate-1',
        lockId: 'lock-1',
        requiredKeyId: 'key-a',
        contentId: 'key-b',
        x: 160,
        y: 156,
        opened: false,
        revealTimer: 0,
      },
      {
        id: 'crate-3',
        lockId: 'lock-3',
        requiredKeyId: 'key-b',
        contentId: 'key-c',
        x: 480,
        y: 190,
        opened: false,
        revealTimer: 0,
      },
      {
        id: 'crate-2',
        lockId: 'lock-2',
        requiredKeyId: 'key-c',
        contentId: 'gazette-crown',
        x: 320,
        y: 170,
        opened: false,
        revealTimer: 0,
      },
    ]);
  });
});

describe('keyChainReachable', () => {
  it('reports the authored chain as reachable', () => {
    expect(keyChainReachable(makeConfig())).toBe(true);
  });

  it('reports false when no crate produces the prize', () => {
    const config = makeConfig({
      crates: [
        {
          id: 'crate-1',
          lockId: 'lock-1',
          requiredKeyId: 'key-a',
          contentId: 'key-b',
          x: 160,
          y: 156,
        },
        {
          id: 'crate-3',
          lockId: 'lock-3',
          requiredKeyId: 'key-b',
          contentId: 'key-c',
          x: 480,
          y: 190,
        },
      ],
    });
    expect(keyChainReachable(config)).toBe(false);
  });

  it('reports false for a key cycle with no ground-key entry', () => {
    // key-a sits on the ground, but the crates form a closed key-b/key-c
    // loop that no ground key can enter, so the prize is unreachable.
    const config = makeConfig({
      crates: [
        {
          id: 'crate-1',
          lockId: 'lock-1',
          requiredKeyId: 'key-b',
          contentId: 'key-c',
          x: 160,
          y: 156,
        },
        {
          id: 'crate-3',
          lockId: 'lock-3',
          requiredKeyId: 'key-c',
          contentId: 'key-b',
          x: 480,
          y: 190,
        },
        {
          id: 'crate-2',
          lockId: 'lock-2',
          requiredKeyId: 'key-b',
          contentId: 'gazette-crown',
          x: 320,
          y: 170,
        },
      ],
    });
    expect(keyChainReachable(config)).toBe(false);
  });

  it('reports false for an empty crate list', () => {
    expect(keyChainReachable(makeConfig({ crates: [] }))).toBe(false);
  });
});

describe('resolveKeyPuzzleInteraction', () => {
  it('picks up a ground key on the attack edge when the hands are empty', () => {
    const state = makeChallengeState(makeConfig(), makePlayer(896, 182, true));
    const puzzle = asKeyPuzzleState(state);
    resolveKeyPuzzleInteraction(puzzle, state.player, attackEdge());
    expect(puzzle.carriedKeyId).toBe('key-a');
    expect(puzzle.keys).toEqual([]);
    expect(puzzle.outcome).toBeUndefined();
  });

  it('is a no-op off the attack edge', () => {
    const state = makeChallengeState(makeConfig(), makePlayer(896, 182, true));
    const puzzle = asKeyPuzzleState(state);
    resolveKeyPuzzleInteraction(puzzle, state.player, noEdge());
    expect(puzzle.carriedKeyId).toBeNull();
    expect(puzzle.keys).toHaveLength(1);
  });

  it('never swaps: attacking a ground key while carrying is a no-op', () => {
    const config = makeConfig({
      keys: [
        { id: 'key-a', x: 100, y: 174 },
        { id: 'key-b', x: 200, y: 174 },
      ],
    });
    const state = makeChallengeState(config, makePlayer(200, 174, true));
    const puzzle = asKeyPuzzleState(state);
    puzzle.carriedKeyId = 'key-a';
    resolveKeyPuzzleInteraction(puzzle, state.player, attackEdge());
    expect(puzzle.carriedKeyId).toBe('key-a');
    expect(puzzle.keys).toHaveLength(2);
  });

  it('targets the nearest in-range candidate', () => {
    const config = makeConfig({
      keys: [
        { id: 'key-a', x: 215, y: 174 },
        { id: 'key-b', x: 185, y: 174 },
      ],
    });
    const state = makeChallengeState(config, makePlayer(195, 174, true));
    const puzzle = asKeyPuzzleState(state);
    resolveKeyPuzzleInteraction(puzzle, state.player, attackEdge());
    // key-b is 10 units away; key-a is 20 units away.
    expect(puzzle.carriedKeyId).toBe('key-b');
  });

  it('breaks exact ties by lexicographic id, independent of array order', () => {
    const ordered = [
      { id: 'key-a', x: 172, y: 174 },
      { id: 'key-b', x: 228, y: 174 },
    ];
    for (const keys of [ordered, [...ordered].reverse()]) {
      const state = makeChallengeState(makeConfig({ keys }), makePlayer(200, 174, true));
      const puzzle = asKeyPuzzleState(state);
      resolveKeyPuzzleInteraction(puzzle, state.player, attackEdge());
      expect(puzzle.carriedKeyId).toBe('key-a');
    }
  });

  it('ignores candidates outside the interaction window', () => {
    const beyondX = makeChallengeState(
      makeConfig({ keys: [{ id: 'key-a', x: 200 + KEY_CHAIN_INTERACT_RANGE_X + 1, y: 174 }] }),
      makePlayer(200, 174, true),
    );
    resolveKeyPuzzleInteraction(asKeyPuzzleState(beyondX), beyondX.player, attackEdge());
    expect(asKeyPuzzleState(beyondX).carriedKeyId).toBeNull();

    const beyondY = makeChallengeState(
      makeConfig({ keys: [{ id: 'key-a', x: 200, y: 174 + KEY_CHAIN_DEPTH_TOLERANCE + 1 }] }),
      makePlayer(200, 174, true),
    );
    resolveKeyPuzzleInteraction(asKeyPuzzleState(beyondY), beyondY.player, attackEdge());
    expect(asKeyPuzzleState(beyondY).carriedKeyId).toBeNull();
  });

  it('opens the matching crate, consumes the key, and reveals the content', () => {
    const state = makeChallengeState(makeConfig(), makePlayer(160, 156, true));
    const puzzle = asKeyPuzzleState(state);
    puzzle.carriedKeyId = 'key-a';
    resolveKeyPuzzleInteraction(puzzle, state.player, attackEdge());
    const crate = puzzle.crates.find((entry) => entry.id === 'crate-1');
    expect(crate).toMatchObject({ opened: true, revealTimer: KEY_CHAIN_REVEAL_SECONDS });
    expect(puzzle.carriedKeyId).toBeNull();
    expect(puzzle.items).toEqual([{ id: 'key-b', x: 160, y: 156 }]);
    expect(puzzle.outcome).toBeUndefined();
  });

  it('arms the wrong-key flash without consuming the key for a non-matching crate', () => {
    const state = makeChallengeState(makeConfig(), makePlayer(480, 190, true));
    const puzzle = asKeyPuzzleState(state);
    puzzle.carriedKeyId = 'key-a'; // crate-3 needs key-b
    resolveKeyPuzzleInteraction(puzzle, state.player, attackEdge());
    const crate = puzzle.crates.find((entry) => entry.id === 'crate-3');
    expect(crate).toMatchObject({ opened: false, revealTimer: 0 });
    expect(puzzle.carriedKeyId).toBe('key-a');
    expect(puzzle.wrongKeyTimer).toBe(KEY_CHAIN_WRONG_KEY_FEEDBACK_SECONDS);
    expect(puzzle.lastWrongLockId).toBe('lock-3');
    expect(puzzle.items).toEqual([]);
  });

  it('never re-opens an opened crate (no second reveal, no timer reset)', () => {
    const state = makeChallengeState(makeConfig(), makePlayer(160, 156, true));
    const puzzle = asKeyPuzzleState(state);
    const crate = puzzle.crates.find((entry) => entry.id === 'crate-1');
    if (!crate) throw new Error('crate-1 missing');
    crate.opened = true;
    crate.revealTimer = 0.5;
    puzzle.carriedKeyId = 'key-c';
    resolveKeyPuzzleInteraction(puzzle, state.player, attackEdge());
    expect(crate.opened).toBe(true);
    expect(crate.revealTimer).toBe(0.5);
    expect(puzzle.items).toEqual([]);
    expect(puzzle.carriedKeyId).toBe('key-c');
  });

  it('collects the revealed prize and completes the stage', () => {
    const state = makeChallengeState(makeConfig(), makePlayer(320, 170, true));
    const puzzle = asKeyPuzzleState(state);
    puzzle.items.push({ id: 'gazette-crown', x: 320, y: 170 });
    resolveKeyPuzzleInteraction(puzzle, state.player, attackEdge());
    expect(puzzle.outcome).toEqual({ kind: 'completed' });
    expect(puzzle.items).toEqual([]);
    expect(puzzle.carriedKeyId).toBeNull();
  });

  it('collects the prize even while carrying a key (hands are emptied)', () => {
    // Crates sit far away so the revealed prize is the only in-range
    // candidate (at equal distance the lexicographic tie-break would let a
    // crate id win, which is the intended nearest-candidate behavior).
    const config = makeConfig({
      crates: [
        {
          id: 'crate-1',
          lockId: 'lock-1',
          requiredKeyId: 'key-a',
          contentId: 'key-b',
          x: 100,
          y: 150,
        },
        {
          id: 'crate-3',
          lockId: 'lock-3',
          requiredKeyId: 'key-b',
          contentId: 'key-c',
          x: 120,
          y: 150,
        },
        {
          id: 'crate-2',
          lockId: 'lock-2',
          requiredKeyId: 'key-c',
          contentId: 'gazette-crown',
          x: 140,
          y: 150,
        },
      ],
    });
    const state = makeChallengeState(config, makePlayer(320, 170, true));
    const puzzle = asKeyPuzzleState(state);
    puzzle.carriedKeyId = 'key-c';
    puzzle.items.push({ id: 'gazette-crown', x: 320, y: 170 });
    resolveKeyPuzzleInteraction(puzzle, state.player, attackEdge());
    expect(puzzle.outcome).toEqual({ kind: 'completed' });
    expect(puzzle.carriedKeyId).toBeNull();
  });

  it('picks up a revealed key without completing the stage', () => {
    const state = makeChallengeState(makeConfig(), makePlayer(160, 156, true));
    const puzzle = asKeyPuzzleState(state);
    puzzle.items.push({ id: 'key-b', x: 160, y: 156 });
    resolveKeyPuzzleInteraction(puzzle, state.player, attackEdge());
    expect(puzzle.carriedKeyId).toBe('key-b');
    expect(puzzle.items).toEqual([]);
    expect(puzzle.outcome).toBeUndefined();
  });

  it('does nothing when no candidate is in range', () => {
    const state = makeChallengeState(makeConfig(), makePlayer(68, 174, true));
    const puzzle = asKeyPuzzleState(state);
    const before = JSON.stringify(puzzle);
    resolveKeyPuzzleInteraction(puzzle, state.player, attackEdge());
    expect(JSON.stringify(puzzle)).toBe(before);
  });
});

describe('updateKeyPuzzle', () => {
  it('throws for the wrong challenge kind', () => {
    const donutState = challengeState('stage-10-donut-king');
    expect(() => asKeyPuzzleState(donutState)).toThrow(
      'Expected a key puzzle challenge state, found kind "donut-king" for level "stage-10-donut-king".',
    );
    expect(() => updateKeyPuzzle(donutState, attackEdge(), FIXED_DT)).toThrow(
      'Expected a key puzzle challenge state, found kind "donut-king" for level "stage-10-donut-king".',
    );
  });

  it('decays the wrong-key feedback to exactly zero after its duration', () => {
    const state = makeChallengeState(makeConfig(), makePlayer(480, 190, true));
    const puzzle = asKeyPuzzleState(state);
    puzzle.wrongKeyTimer = KEY_CHAIN_WRONG_KEY_FEEDBACK_SECONDS;
    for (let frame = 0; frame < 17; frame += 1) {
      updateKeyPuzzle(state, noEdge(), FIXED_DT);
    }
    expect(puzzle.wrongKeyTimer).toBeGreaterThan(0);
    for (let frame = 0; frame < 3; frame += 1) {
      updateKeyPuzzle(state, noEdge(), FIXED_DT);
    }
    expect(puzzle.wrongKeyTimer).toBe(0);
  });

  it('decays a crate reveal timer to exactly zero after its duration', () => {
    const state = makeChallengeState(makeConfig(), makePlayer(200, 174));
    const puzzle = asKeyPuzzleState(state);
    const crate = puzzle.crates.find((entry) => entry.id === 'crate-1');
    if (!crate) throw new Error('crate-1 missing');
    crate.revealTimer = KEY_CHAIN_WRONG_KEY_FEEDBACK_SECONDS; // 0.3s — short decay window
    for (let frame = 0; frame < 17; frame += 1) {
      updateKeyPuzzle(state, noEdge(), FIXED_DT);
    }
    expect(crate.revealTimer).toBeGreaterThan(0);
    for (let frame = 0; frame < 3; frame += 1) {
      updateKeyPuzzle(state, noEdge(), FIXED_DT);
    }
    expect(crate.revealTimer).toBe(0);
  });

  it('resolves the interaction on the attack edge within the tick update', () => {
    const state = makeChallengeState(makeConfig(), makePlayer(896, 182, true));
    updateKeyPuzzle(state, attackEdge(), FIXED_DT);
    const puzzle = asKeyPuzzleState(state);
    expect(puzzle.carriedKeyId).toBe('key-a');
    expect(puzzle.keys).toEqual([]);
  });

  it('is a complete no-op once the stage has an outcome', () => {
    const state = makeChallengeState(makeConfig(), makePlayer(320, 170, true));
    const puzzle = asKeyPuzzleState(state);
    puzzle.outcome = { kind: 'completed' };
    puzzle.wrongKeyTimer = 0.1;
    const crate = puzzle.crates.find((entry) => entry.id === 'crate-1');
    if (!crate) throw new Error('crate-1 missing');
    crate.revealTimer = 0.1;
    const before = JSON.stringify({ player: state.player, challenge: puzzle });
    for (let frame = 0; frame < 5; frame += 1) {
      updateKeyPuzzle(state, attackEdge(), FIXED_DT);
    }
    expect(JSON.stringify({ player: state.player, challenge: puzzle })).toBe(before);
  });
});

describe('stage-11 exact route (spec 5.1)', () => {
  it('plays key-a -> crate-1 -> key-b -> crate-3 -> key-c -> crate-2 -> prize with exact timing', () => {
    const state = challengeState('stage-11-key-chain');
    const puzzle = asKeyPuzzleState(state);
    const tracker = new InputTracker();

    // Step 1 — the sub-state matches the authored chain before any input.
    expect(puzzle.keys).toEqual([{ id: 'key-a', x: 896, y: 182 }]);
    expect(puzzle.items).toEqual([]);
    expect(puzzle.carriedKeyId).toBeNull();
    expect(puzzle.outcome).toBeUndefined();
    expect(puzzle.winItemId).toBe('gazette-crown');
    expect(puzzle.crates).toHaveLength(3);
    for (const crate of puzzle.crates) {
      expect(crate.opened).toBe(false);
      expect(crate.revealTimer).toBe(0);
    }
    expect(state.player).toMatchObject({ x: 68, y: 174, z: 0 });

    const waits: number[] = [];
    function strikeEdge(x: number, y: number): void {
      state.player.x = x;
      state.player.y = y;
      stepSimulation(
        state,
        tracker.update({ ...createEmptyRawInput(), attack: true }),
        FIXED_DT,
        GAME_CONTENT,
      );
    }
    /** Step idle frames until the next attack edge can fire; returns the count. */
    function waitNextEdge(): number {
      for (let frame = 0; frame < 120; frame += 1) {
        stepSimulation(state, tracker.update(createEmptyRawInput()), FIXED_DT, GAME_CONTENT);
        if (state.player.state === 'idle' && state.player.attackCooldown === 0) {
          return frame + 1;
        }
      }
      throw new Error('the attack edge never became available again');
    }

    // Step 2 — fetch key-a on the right side of the stage.
    strikeEdge(896, 182);
    expect(puzzle.carriedKeyId).toBe('key-a');
    expect(puzzle.keys).toEqual([]);
    expect(puzzle.outcome).toBeUndefined();
    waits.push(waitNextEdge());

    // Step 3 — carry it back and open crate-1.
    strikeEdge(160, 156);
    const crate1 = puzzle.crates.find((entry) => entry.id === 'crate-1');
    if (!crate1) throw new Error('crate-1 missing');
    expect(crate1.opened).toBe(true);
    expect(crate1.revealTimer).toBe(KEY_CHAIN_REVEAL_SECONDS);
    expect(puzzle.carriedKeyId).toBeNull();
    expect(puzzle.items).toEqual([{ id: 'key-b', x: 160, y: 156 }]);
    expect(puzzle.outcome).toBeUndefined();
    waits.push(waitNextEdge());

    // Step 4 — pick up key-b at the opened crate.
    strikeEdge(160, 156);
    expect(puzzle.carriedKeyId).toBe('key-b');
    expect(puzzle.items).toEqual([]);
    waits.push(waitNextEdge());

    // Step 5 — open crate-3.
    strikeEdge(480, 190);
    const crate3 = puzzle.crates.find((entry) => entry.id === 'crate-3');
    if (!crate3) throw new Error('crate-3 missing');
    expect(crate3.opened).toBe(true);
    expect(crate3.revealTimer).toBe(KEY_CHAIN_REVEAL_SECONDS);
    expect(puzzle.carriedKeyId).toBeNull();
    expect(puzzle.items).toEqual([{ id: 'key-c', x: 480, y: 190 }]);
    expect(puzzle.outcome).toBeUndefined();
    waits.push(waitNextEdge());

    // Step 6 — pick up key-c, then open crate-2; the stage is NOT won yet.
    strikeEdge(480, 190);
    expect(puzzle.carriedKeyId).toBe('key-c');
    expect(puzzle.items).toEqual([]);
    waits.push(waitNextEdge());
    strikeEdge(320, 170);
    const crate2 = puzzle.crates.find((entry) => entry.id === 'crate-2');
    if (!crate2) throw new Error('crate-2 missing');
    expect(crate2.opened).toBe(true);
    expect(puzzle.items).toEqual([{ id: 'gazette-crown', x: 320, y: 170 }]);
    expect(puzzle.carriedKeyId).toBeNull();
    expect(puzzle.outcome).toBeUndefined();
    waits.push(waitNextEdge());

    // Step 7 — collect the prize: the outcome is set only on this final tick.
    strikeEdge(320, 170);
    expect(puzzle.outcome).toEqual({ kind: 'completed' });
    expect(puzzle.items).toEqual([]);
    expect(puzzle.keys).toEqual([]);
    expect(puzzle.carriedKeyId).toBeNull();

    // Exact timing: lars' punch (0.24s) plus the 0.12s attack cooldown leave
    // exactly 23 idle frames between consecutive attack edges, no wasted frames.
    for (const wait of waits) {
      expect(wait).toBe(23);
    }
    expect(state.tick).toBe(7 + waits.length * 23);

    // Step 8 — post-terminal: the player and the sub-state are frozen.
    const snapshot = JSON.stringify({ player: state.player, challenge: puzzle });
    for (let frame = 0; frame < 30; frame += 1) {
      stepSimulation(state, tracker.update(createEmptyRawInput()), FIXED_DT, GAME_CONTENT);
    }
    expect(JSON.stringify({ player: state.player, challenge: puzzle })).toBe(snapshot);
    expect(state.tick).toBe(7 + waits.length * 23 + 30);
  });
});

describe('deterministic replay (spec 5.9)', () => {
  const ROUTE: Array<[number, number]> = [
    [896, 182], // pick up key-a
    [160, 156], // open crate-1
    [160, 156], // pick up key-b
    [480, 190], // open crate-3
    [480, 190], // pick up key-c
    [320, 170], // open crate-2
    [320, 170], // collect the prize
  ];

  function buildScript(idleFrames: number): Array<{ x: number; y: number; attack: boolean }> {
    const script: Array<{ x: number; y: number; attack: boolean }> = [];
    for (const [x, y] of ROUTE) {
      script.push({ x, y, attack: true });
      for (let i = 0; i < idleFrames; i += 1) {
        script.push({ x, y, attack: false });
      }
    }
    for (let i = 0; i < 30; i += 1) {
      script.push({ x: 320, y: 170, attack: false });
    }
    return script;
  }

  it('replays identically tick for tick across two fresh runs', () => {
    const stateA = challengeState('stage-11-key-chain');
    const stateB = challengeState('stage-11-key-chain');
    const trackerA = new InputTracker();
    const trackerB = new InputTracker();
    const script = buildScript(23);
    for (const frame of script) {
      stateA.player.x = frame.x;
      stateA.player.y = frame.y;
      stateB.player.x = frame.x;
      stateB.player.y = frame.y;
      const inputA = trackerA.update({ ...createEmptyRawInput(), attack: frame.attack });
      const inputB = trackerB.update({ ...createEmptyRawInput(), attack: frame.attack });
      stepSimulation(stateA, inputA, FIXED_DT, GAME_CONTENT);
      stepSimulation(stateB, inputB, FIXED_DT, GAME_CONTENT);
      expect(JSON.stringify({ player: stateA.player, challenge: stateA.challenge })).toBe(
        JSON.stringify({ player: stateB.player, challenge: stateB.challenge }),
      );
    }
    const puzzleA = asKeyPuzzleState(stateA);
    expect(puzzleA.outcome).toEqual({ kind: 'completed' });
    expect(puzzleA.keys).toEqual([]);
    expect(puzzleA.items).toEqual([]);
  });

  it('runs the sub-state identically with and without a content registry', () => {
    const stateWith = challengeState('stage-11-key-chain');
    const stateWithout = challengeState('stage-11-key-chain');
    const trackerWith = new InputTracker();
    const trackerWithout = new InputTracker();
    // 48 idle frames after each edge covers lars' 23-frame attack cycle and
    // the fallback character's 22-frame cycle, so both runs hit every edge.
    const script = buildScript(48);
    for (const frame of script) {
      stateWith.player.x = frame.x;
      stateWith.player.y = frame.y;
      stateWithout.player.x = frame.x;
      stateWithout.player.y = frame.y;
      const inputWith = trackerWith.update({ ...createEmptyRawInput(), attack: frame.attack });
      const inputWithout = trackerWithout.update({
        ...createEmptyRawInput(),
        attack: frame.attack,
      });
      stepSimulation(stateWith, inputWith, FIXED_DT, GAME_CONTENT);
      stepSimulation(stateWithout, inputWithout, FIXED_DT);
      // The player animation differs (lars vs the fallback def), but the
      // puzzle sub-state is content-independent and must match tick for tick.
      expect(JSON.stringify(asKeyPuzzleState(stateWith))).toBe(
        JSON.stringify(asKeyPuzzleState(stateWithout)),
      );
    }
    expect(asKeyPuzzleState(stateWith).outcome).toEqual({ kind: 'completed' });
    expect(asKeyPuzzleState(stateWithout).outcome).toEqual({ kind: 'completed' });
  });
});
