import { describe, expect, it } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { asDonutKingState } from '../../src/engine/types';
import type { ChallengeGameState, DonutKingState } from '../../src/engine/types';
import { createGameState } from '../../src/engine/simulation';
import { renderGame } from '../../src/render/canvasRenderer';

interface Call {
  name: string;
  args: unknown[];
  /** The ctx.fillStyle at the time the call was made (colors key off it). */
  style: unknown;
}

function makeContext(): { ctx: CanvasRenderingContext2D; calls: Call[] } {
  const calls: Call[] = [];
  const target = {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
    measureText: () => ({ width: 10 }),
  } as Record<string, unknown>;
  const ctx = new Proxy(target, {
    get(targetObj, key) {
      if (typeof key !== 'string') {
        return undefined;
      }
      if (key in targetObj) {
        return targetObj[key];
      }
      return (...args: unknown[]) => {
        calls.push({ name: key, args, style: targetObj.fillStyle });
      };
    },
    set(targetObj, key, value) {
      if (typeof key === 'string') targetObj[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return { ctx, calls };
}

function makeState(): ChallengeGameState {
  const state = createGameState(GAME_CONTENT, { levelId: 'stage-10-donut-king' });
  if (state.mode !== 'challenge') throw new Error('Expected a challenge state.');
  asDonutKingState(state);
  return state;
}

function donut(state: ChallengeGameState): DonutKingState {
  return asDonutKingState(state);
}

function renderCalls(state: ChallengeGameState): Call[] {
  const { ctx, calls } = makeContext();
  renderGame(ctx, state, { showHitboxes: false, content: GAME_CONTENT });
  return calls;
}

function textsFrom(calls: Call[]): string[] {
  return calls.filter((call) => call.name === 'fillText').map((call) => String(call.args[0]));
}

/**
 * The donut ring is the only `#e85d9e` fill in the scene; its position is
 * set by the nearest preceding translate in drawPrizeShape.
 */
function donutPosition(calls: Call[]): [number, number] {
  const index = calls.findIndex((call) => call.name === 'fill' && call.style === '#e85d9e');
  if (index === -1) throw new Error('The donut ring fill was not drawn.');
  for (let i = index - 1; i >= 0; i -= 1) {
    const call = calls[i];
    if (!call) continue;
    if (call.name === 'translate') {
      return [call.args[0] as number, call.args[1] as number];
    }
    if (call.name === 'restore') {
      break;
    }
  }
  throw new Error('No translate found for the donut fill.');
}

/** The rival placeholder bike's bright-red bag (8x8 fillRect). */
function rivalBagIndex(calls: Call[]): number {
  const index = calls.findIndex(
    (call) =>
      call.name === 'fillRect' &&
      call.style === '#e84848' &&
      call.args[2] === 8 &&
      call.args[3] === 8,
  );
  if (index === -1) throw new Error('The rival bag fill was not drawn.');
  return index;
}

/** The player placeholder's torso fillRect at the player start (480, 172). */
function playerTorsoIndex(calls: Call[]): number {
  const index = calls.findIndex(
    (call) =>
      call.name === 'fillRect' &&
      call.args[0] === 472 &&
      call.args[1] === 146 &&
      call.args[2] === 16 &&
      call.args[3] === 15,
  );
  if (index === -1) throw new Error('The player torso fill was not drawn.');
  return index;
}

describe('donut-king stage rendering', () => {
  it('draws the HUD: stage name, ground holder cue, meters, and control hint', () => {
    const state = makeState();
    const calls = renderCalls(state);
    const text = textsFrom(calls);
    expect(text).toContain('STAGE 10: DONUT KING');
    expect(text).toContain('DONUT: GROUND');
    expect(text).toContain('YOU 0.0/8s');
    expect(text).toContain('RIVAL 0.0/8s');
    expect(text).toContain('Z: SNATCH   UP/DOWN: LANE   SPACE: HOP');
    expect(text).not.toContain('YOU WIN!');
    expect(text).not.toContain('RIVAL WINS!');
  });

  it('draws the donut at its resting spot while it is on the ground', () => {
    const state = makeState();
    expect(donut(state).holder).toBe('ground');
    expect(donut(state).donut).toEqual({ x: 560, y: 176 });
    const calls = renderCalls(state);
    expect(donutPosition(calls)).toEqual([560, 176]);
  });

  it('draws the donut at the holder position when the player or rival holds it', () => {
    let state = makeState();
    donut(state).holder = 'player';
    expect(donutPosition(renderCalls(state))).toEqual([480, 172]);

    state = makeState();
    donut(state).holder = 'rival';
    expect(donutPosition(renderCalls(state))).toEqual([444, 172]);
  });

  it('Y-sorts the rival against the player by lane', () => {
    // Same lane at spawn (both y=172): the rival draws behind the player.
    let state = makeState();
    let calls = renderCalls(state);
    expect(rivalBagIndex(calls)).toBeLessThan(playerTorsoIndex(calls));

    // Closer lane: the rival draws in front of the player.
    state = makeState();
    donut(state).rival.y = 200;
    calls = renderCalls(state);
    expect(rivalBagIndex(calls)).toBeGreaterThan(playerTorsoIndex(calls));
  });

  it('tracks the hold meters: fill widths and labels follow the timers', () => {
    const state = makeState();
    donut(state).playerHoldSeconds = 4;
    donut(state).rivalHoldSeconds = 1.1;
    const calls = renderCalls(state);

    // Player meter: half of the 70px bar in player green at (168, 20).
    expect(
      calls.some(
        (call) =>
          call.name === 'fillRect' &&
          call.style === '#35d07f' &&
          call.args[0] === 168 &&
          call.args[1] === 20 &&
          call.args[2] === 35 &&
          call.args[3] === 8,
      ),
    ).toBe(true);
    // Rival meter: 1.1/8 of the 70px bar (≈10px) in rival red at (244, 20).
    expect(
      calls.some(
        (call) =>
          call.name === 'fillRect' &&
          call.style === '#ff4d4d' &&
          call.args[0] === 244 &&
          call.args[1] === 20 &&
          call.args[2] === 10 &&
          call.args[3] === 8,
      ),
    ).toBe(true);
    const text = textsFrom(calls);
    expect(text).toContain('YOU 4.0/8s');
    expect(text).toContain('RIVAL 1.1/8s');
    expect(text).toContain('DONUT: GROUND');

    // The holder cue follows the holder.
    const held = makeState();
    donut(held).holder = 'player';
    expect(textsFrom(renderCalls(held))).toContain('DONUT: YOU');
    const rivalHeld = makeState();
    donut(rivalHeld).holder = 'rival';
    expect(textsFrom(renderCalls(rivalHeld))).toContain('DONUT: RIVAL');
  });

  it('shows the terminal text only once the outcome is set', () => {
    const pending = makeState();
    expect(textsFrom(renderCalls(pending))).not.toContain('YOU WIN!');

    const won = makeState();
    donut(won).playerHoldSeconds = 8;
    donut(won).rivalHoldSeconds = 4;
    donut(won).outcome = {
      kind: 'donut-king',
      result: 'win',
      playerHoldSeconds: 8,
      rivalHoldSeconds: 4,
    };
    const winText = textsFrom(renderCalls(won));
    expect(winText).toContain('YOU WIN!');
    expect(winText).toContain('HOLD — YOU 8.0s / RIVAL 4.0s');
    expect(winText).not.toContain('RIVAL WINS!');

    const lost = makeState();
    donut(lost).playerHoldSeconds = 4;
    donut(lost).rivalHoldSeconds = 8;
    donut(lost).outcome = {
      kind: 'donut-king',
      result: 'rival-wins',
      playerHoldSeconds: 4,
      rivalHoldSeconds: 8,
    };
    const loseText = textsFrom(renderCalls(lost));
    expect(loseText).toContain('RIVAL WINS!');
    expect(loseText).toContain('HOLD — YOU 4.0s / RIVAL 8.0s');
  });

  it('leaves the game state unchanged while rendering', () => {
    const { ctx } = makeContext();
    const scenarios: Array<(state: ChallengeGameState) => void> = [
      () => {},
      (state) => {
        donut(state).holder = 'player';
      },
      (state) => {
        donut(state).holder = 'rival';
      },
      (state) => {
        donut(state).outcome = {
          kind: 'donut-king',
          result: 'win',
          playerHoldSeconds: 8,
          rivalHoldSeconds: 4,
        };
      },
      (state) => {
        donut(state).outcome = {
          kind: 'donut-king',
          result: 'rival-wins',
          playerHoldSeconds: 4,
          rivalHoldSeconds: 8,
        };
      },
      (state) => {
        state.paused = true;
      },
      (state) => {
        donut(state).rival.y = 200;
      },
    ];
    for (const setup of scenarios) {
      const state = makeState();
      setup(state);
      const before = JSON.stringify(state);
      renderGame(ctx, state, { showHitboxes: false, content: GAME_CONTENT });
      renderGame(ctx, state, { showHitboxes: true, content: GAME_CONTENT });
      expect(JSON.stringify(state)).toBe(before);
    }
  });
});
