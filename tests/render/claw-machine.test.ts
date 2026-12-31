import { describe, expect, it, vi } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { asClawMachineState } from '../../src/engine/types';
import type {
  ChallengeGameState,
  ClawMachineState,
  ClawPhase,
  StageOutcome,
} from '../../src/engine/types';
import { createGameState } from '../../src/engine/simulation';
import { renderGame } from '../../src/render/canvasRenderer';

function captureText() {
  const fillText = vi.fn();
  const context = new Proxy(
    {
      fillText,
      createLinearGradient: () => ({ addColorStop: () => {} }),
      createRadialGradient: () => ({ addColorStop: () => {} }),
      measureText: () => ({ width: 10 }),
    } as Record<string, unknown>,
    {
      get(target, key: string) {
        return key in target ? target[key] : () => {};
      },
    },
  );
  return { ctx: context as unknown as CanvasRenderingContext2D, fillText };
}

function makeChallengeState(): ChallengeGameState {
  const state = createGameState(GAME_CONTENT, { levelId: 'stage-09-claw-machine' });
  if (state.mode !== 'challenge') throw new Error('Expected a challenge state.');
  return state;
}

/** Narrows the claw-machine sub-state (stage-09 is a claw machine). */
function claw(state: ChallengeGameState): ClawMachineState {
  return asClawMachineState(state);
}

function textsFrom(fillText: ReturnType<typeof vi.fn>): string[] {
  return fillText.mock.calls.map(([text]) => String(text));
}

describe('challenge stage HUD', () => {
  it('shows the stage name, attempts, and phase in the ready state', () => {
    const state = makeChallengeState();
    const { ctx, fillText } = captureText();
    renderGame(ctx, state, { showHitboxes: false, content: GAME_CONTENT });
    const texts = textsFrom(fillText);
    expect(texts).toContain('STAGE 9: CLAW MACHINE');
    expect(texts).toContain('ATTEMPTS 3/3');
    expect(texts).toContain('CLAW READY');
    expect(texts).toContain('ARROWS: MOVE   Z: DROP CLAW');
    expect(texts).not.toContain('PRIZE CAUGHT!');
    expect(texts).not.toContain('OUT OF ATTEMPTS!');
  });

  it('shows the current phase in the claw readout for every phase', () => {
    const phases: Array<[ClawPhase, string]> = [
      ['lowering', 'CLAW LOWERING'],
      ['gripping', 'CLAW GRIPPING'],
      ['rising', 'CLAW RISING'],
      ['result', 'CLAW RESULT'],
    ];
    for (const [phase, label] of phases) {
      const state = makeChallengeState();
      claw(state).phase = phase;
      const { ctx, fillText } = captureText();
      renderGame(ctx, state, { showHitboxes: false, content: GAME_CONTENT });
      expect(textsFrom(fillText)).toContain(label);
    }
  });

  it('shows the win text for a completed outcome', () => {
    const state = makeChallengeState();
    claw(state).attemptsUsed = 1;
    claw(state).caughtPrizeId = 'prize-duck';
    claw(state).outcome = { kind: 'completed' };
    const { ctx, fillText } = captureText();
    renderGame(ctx, state, { showHitboxes: false, content: GAME_CONTENT });
    const texts = textsFrom(fillText);
    expect(texts).toContain('PRIZE CAUGHT!');
    expect(texts).toContain('ATTEMPTS USED 1/3');
    expect(texts).not.toContain('OUT OF ATTEMPTS!');
  });

  it('shows the fail text for a challenge-failed outcome', () => {
    const state = makeChallengeState();
    const outcome: StageOutcome = { kind: 'challenge-failed', attemptsUsed: 3 };
    claw(state).outcome = outcome;
    const { ctx, fillText } = captureText();
    renderGame(ctx, state, { showHitboxes: false, content: GAME_CONTENT });
    const texts = textsFrom(fillText);
    expect(texts).toContain('OUT OF ATTEMPTS!');
    expect(texts).toContain('ATTEMPTS USED 3/3');
    expect(texts).not.toContain('PRIZE CAUGHT!');
  });

  it('counts attempts down as drops are spent', () => {
    const state = makeChallengeState();
    claw(state).attemptsUsed = 2;
    const { ctx, fillText } = captureText();
    renderGame(ctx, state, { showHitboxes: false, content: GAME_CONTENT });
    expect(textsFrom(fillText)).toContain('ATTEMPTS 1/3');
  });

  it('leaves the game state unchanged while rendering', () => {
    const { ctx } = captureText();
    const scenarios: Array<(state: ChallengeGameState) => void> = [
      () => {},
      (state) => {
        claw(state).phase = 'gripping';
      },
      (state) => {
        claw(state).phase = 'rising';
        claw(state).caughtPrizeId = 'prize-duck';
      },
      (state) => {
        claw(state).outcome = { kind: 'completed' };
      },
      (state) => {
        claw(state).outcome = { kind: 'challenge-failed', attemptsUsed: 3 };
      },
      (state) => {
        state.paused = true;
      },
    ];
    for (const setup of scenarios) {
      const state = makeChallengeState();
      setup(state);
      const before = JSON.stringify(state);
      renderGame(ctx, state, { showHitboxes: false, content: GAME_CONTENT });
      renderGame(ctx, state, { showHitboxes: true, content: GAME_CONTENT });
      expect(JSON.stringify(state)).toBe(before);
    }
  });
});
