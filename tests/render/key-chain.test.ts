import { describe, expect, it } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { asKeyPuzzleState } from '../../src/engine/types';
import type { ChallengeGameState, KeyPuzzleState } from '../../src/engine/types';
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
  const state = createGameState(GAME_CONTENT, { levelId: 'stage-11-key-chain' });
  if (state.mode !== 'challenge') throw new Error('Expected a challenge state.');
  asKeyPuzzleState(state);
  return state;
}

function keyPuzzle(state: ChallengeGameState): KeyPuzzleState {
  return asKeyPuzzleState(state);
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
 * Stage positions of every gold path fill. While the crown is not
 * revealed these are exactly the key rings; each is anchored by the
 * nearest preceding translate inside its save/restore.
 */
function goldItemPositions(calls: Call[]): Array<[number, number]> {
  const positions: Array<[number, number]> = [];
  calls.forEach((call, index) => {
    if (call.name !== 'fill' || call.style !== '#e0b93c') return;
    for (let i = index - 1; i >= 0; i -= 1) {
      const prior = calls[i];
      if (!prior) return;
      if (prior.name === 'translate') {
        positions.push([prior.args[0] as number, prior.args[1] as number]);
        return;
      }
      if (prior.name === 'restore') return;
    }
  });
  return positions;
}

describe('key-puzzle stage rendering', () => {
  it('draws the fresh stage: three locked crates, the ground key, and empty hands', () => {
    const state = makeState();
    expect(keyPuzzle(state).carriedKeyId).toBeNull();
    expect(keyPuzzle(state).outcome).toBeUndefined();

    const calls = renderCalls(state);
    const text = textsFrom(calls);
    expect(text).toContain('STAGE 11: KEY CHAIN');
    expect(text).toContain('HANDS EMPTY');
    expect(text).toContain('ARROWS: MOVE   Z: PICK UP / UNLOCK / COLLECT');
    // Every crate is locked; none has been opened.
    expect(text.filter((line) => line === 'LOCKED · NEEDS KEY')).toHaveLength(3);
    expect(text).not.toContain('OPENED');
    expect(text).not.toContain('YOU WIN!');

    // The ground key-a rests at its authored position (camera starts at 0).
    expect(goldItemPositions(calls)).toEqual([[896, 182]]);
  });

  it('shows the carried-key chip and the opened crate label mid-route', () => {
    const state = makeState();
    const puzzle = keyPuzzle(state);
    // One route step: key-a was picked up, crate-1 opened, and key-b is now
    // being carried, with the revealed item resting at the crate's position.
    puzzle.keys = puzzle.keys.filter((key) => key.id !== 'key-a');
    puzzle.carriedKeyId = 'key-b';
    const crate = puzzle.crates.find((candidate) => candidate.id === 'crate-1')!;
    crate.opened = true;
    puzzle.items.push({ id: 'key-b', x: crate.x, y: crate.y });

    const calls = renderCalls(state);
    const text = textsFrom(calls);
    expect(text).toContain('CARRYING key-b');
    expect(text).not.toContain('HANDS EMPTY');
    expect(text.filter((line) => line === 'OPENED')).toHaveLength(1);
    expect(text.filter((line) => line === 'LOCKED · NEEDS KEY')).toHaveLength(2);

    // The revealed key draws at its crate's position; key-a is gone.
    const positions = goldItemPositions(calls);
    expect(positions).toContainEqual([crate.x, crate.y]);
    expect(positions).not.toContainEqual([896, 182]);
  });

  it('flashes the wrong crate red only while the wrong-key timer runs', () => {
    const state = makeState();
    const puzzle = keyPuzzle(state);
    const crate = puzzle.crates.find((candidate) => candidate.id === 'crate-2')!;
    puzzle.wrongKeyTimer = 0.3;
    puzzle.lastWrongLockId = crate.lockId;

    const calls = renderCalls(state);
    // The flash covers the crate box (32x26 at the crate position).
    expect(
      calls.some(
        (call) =>
          call.name === 'fillRect' &&
          call.style === 'rgba(255, 77, 77, 0.55)' &&
          call.args[0] === crate.x - 16 &&
          call.args[1] === crate.y - 26 &&
          call.args[2] === 32 &&
          call.args[3] === 26,
      ),
    ).toBe(true);
    // Visual feedback only: no text accompanies the flash.
    expect(textsFrom(calls)).not.toContain('WRONG KEY');

    // Once the timer decays to zero the flash is gone.
    puzzle.wrongKeyTimer = 0;
    expect(
      renderCalls(state).some(
        (call) => call.name === 'fillRect' && call.style === 'rgba(255, 77, 77, 0.55)',
      ),
    ).toBe(false);
  });

  it('shows the terminal text only once the prize is collected', () => {
    const pending = makeState();
    expect(textsFrom(renderCalls(pending))).not.toContain('YOU WIN!');

    const won = makeState();
    keyPuzzle(won).outcome = { kind: 'completed' };
    const text = textsFrom(renderCalls(won));
    expect(text).toContain('YOU WIN!');
    expect(text).toContain('COLLECTED GAZETTE-CROWN');
  });

  it('derives every label from the state ids (no literals in the renderer)', () => {
    // Carried chip follows whatever key id the state carries.
    const carrying = makeState();
    keyPuzzle(carrying).carriedKeyId = 'master-key';
    expect(textsFrom(renderCalls(carrying))).toContain('CARRYING master-key');

    // Terminal text follows whatever winItemId the state records.
    const won = makeState();
    const puzzle = keyPuzzle(won);
    puzzle.winItemId = 'golden-chalice';
    puzzle.outcome = { kind: 'completed' };
    expect(textsFrom(renderCalls(won))).toContain('COLLECTED GOLDEN-CHALICE');
    expect(textsFrom(renderCalls(won))).not.toContain('COLLECTED GAZETTE-CROWN');
  });

  it('leaves the game state unchanged while rendering', () => {
    const { ctx } = makeContext();
    const scenarios: Array<(state: ChallengeGameState) => void> = [
      () => {},
      (state) => {
        keyPuzzle(state).carriedKeyId = 'key-b';
      },
      (state) => {
        const crate = keyPuzzle(state).crates.find((candidate) => candidate.id === 'crate-1')!;
        crate.opened = true;
        crate.revealTimer = 0.4;
        keyPuzzle(state).items.push({ id: 'key-b', x: crate.x, y: crate.y });
      },
      (state) => {
        const puzzle = keyPuzzle(state);
        const crate = puzzle.crates.find((candidate) => candidate.id === 'crate-2')!;
        puzzle.wrongKeyTimer = 0.2;
        puzzle.lastWrongLockId = crate.lockId;
      },
      (state) => {
        keyPuzzle(state).outcome = { kind: 'completed' };
      },
      (state) => {
        state.paused = true;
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
