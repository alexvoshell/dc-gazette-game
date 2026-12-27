import { describe, expect, it, vi } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { createMenuFlow, enterStageFailed, enterStageWon } from '../../src/engine/menu';
import type { GameState, StageOutcome } from '../../src/engine/types';
import { createGameState } from '../../src/engine/simulation';
import { renderGame } from '../../src/render/canvasRenderer';
import { renderStageFailed, renderStageWon } from '../../src/render/menuRenderer';

interface RecordedRect {
  style: unknown;
  args: unknown[];
}

interface RecordedFill {
  style: unknown;
}

interface RecordedStroke {
  style: unknown;
}

function makeContext(): {
  context: CanvasRenderingContext2D;
  text: string[];
  rects: RecordedRect[];
  fills: RecordedFill[];
  strokes: RecordedStroke[];
} {
  const text: string[] = [];
  const rects: RecordedRect[] = [];
  const fills: RecordedFill[] = [];
  const strokes: RecordedStroke[] = [];
  const target = {
    fillText(value: unknown) {
      text.push(String(value));
    },
    fillRect(...args: unknown[]) {
      rects.push({ style: this.fillStyle, args });
    },
    fill() {
      fills.push({ style: this.fillStyle });
    },
    stroke() {
      strokes.push({ style: this.strokeStyle });
    },
    createLinearGradient() {
      return { addColorStop() {} };
    },
  } as Record<string, unknown>;
  const context = new Proxy(target, {
    get(target, key: string) {
      return key in target ? target[key] : () => {};
    },
  }) as unknown as CanvasRenderingContext2D;
  return { context, text, rects, fills, strokes };
}

function makeDeliveryState(): Extract<GameState, { mode: 'delivery' }> {
  const state = createGameState(GAME_CONTENT, {
    levelId: 'stage-06-paper-route',
    characterId: 'street-hero',
    randomSeed: 42,
  });
  if (state.mode !== 'delivery') throw new Error('Expected a delivery state.');
  return state;
}

function makeTrafficState(): Extract<GameState, { mode: 'delivery' }> {
  const state = createGameState(GAME_CONTENT, {
    levelId: 'stage-07-paper-traffic',
    characterId: 'street-hero',
    randomSeed: 7,
  });
  if (state.mode !== 'delivery') throw new Error('Expected a delivery state.');
  return state;
}

function makeRaceState(): Extract<GameState, { mode: 'delivery' }> {
  const state = createGameState(GAME_CONTENT, {
    levelId: 'stage-08-paper-race',
    characterId: 'street-hero',
    randomSeed: 3,
  });
  if (state.mode !== 'delivery') throw new Error('Expected a delivery state.');
  return state;
}

function render(state: Extract<GameState, { mode: 'delivery' }>) {
  const { context, text, rects, fills, strokes } = makeContext();
  renderGame(context, state, { showHitboxes: false, content: GAME_CONTENT });
  return { text, rects, fills, strokes };
}

describe('delivery stage rendering', () => {
  it('draws the delivery HUD: stage name, deliveries n / total, and timer', () => {
    const state = makeDeliveryState();
    const { text } = render(state);

    expect(text).toContain('STAGE 6: PAPER ROUTE');
    expect(text).toContain('DELIVERIES 0 / 6');
    expect(text.some((line) => line.startsWith('TIME 28.'))).toBe(true);
    expect(text).toContain('Z: THROW   UP/DOWN: LANE   SPACE: HOP');
  });

  it('draws the e-bike around the rider (dark wheels, bright delivery bag)', () => {
    const state = makeDeliveryState();
    const { rects, fills } = render(state);

    // Two dark wheels around the rider.
    const wheels = fills.filter((fill) => fill.style === '#1b1d22');
    expect(wheels.length).toBeGreaterThanOrEqual(2);
    // The bright delivery bag on the bike.
    expect(rects.some(({ style }) => style === '#f2c12e')).toBe(true);
  });

  it('marks each target side with a distinct building and letter, plus lane stripes', () => {
    const state = makeDeliveryState();
    const { text, rects } = render(state);

    // All six targets are open at start: far houses letter "F", near houses "N".
    expect(text.filter((line) => line === 'F').length).toBe(3);
    expect(text.filter((line) => line === 'N').length).toBe(3);

    // Delivery-window stripes on both lane bands (3 far + 3 near targets).
    const farStripes = rects.filter(({ style }) => style === 'rgba(232, 163, 61, 0.18)');
    const nearStripes = rects.filter(({ style }) => style === 'rgba(90, 169, 230, 0.18)');
    expect(farStripes.length).toBe(3);
    expect(nearStripes.length).toBe(3);
    // Open building bodies are dim blocks on both sides.
    expect(rects.filter(({ style }) => style === 'rgba(20, 22, 30, 0.72)').length).toBe(9);
  });

  it('draws visible paper projectiles in flight', () => {
    const state = makeDeliveryState();
    state.delivery.papers.push({
      id: 'paper-test',
      owner: 'player',
      targetId: 'target-1',
      x: 200,
      y: 140,
      z: 6,
      vx: 240,
      vz: 0,
    });
    const { rects } = render(state);

    expect(
      rects.some(({ style, args }) => style === '#ffffff' && args.join(',') === '198,129,5,4'),
    ).toBe(true);
  });

  it('shows a bright marker and lit windows once a target is delivered', () => {
    const state = makeDeliveryState();
    state.delivery.targets[0]!.owner = 'player';
    const { text, rects, fills } = render(state);

    // The delivered far house switches from the dim outline to solid amber...
    expect(rects.some(({ style }) => style === '#e8a33d')).toBe(true);
    // ...with lit windows and a bright delivered marker.
    expect(rects.some(({ style }) => style === '#ffd97a')).toBe(true);
    expect(fills.some((fill) => fill.style === '#35d07f')).toBe(true);
    // Its open-state letter disappears.
    expect(text.filter((line) => line === 'F').length).toBe(2);
  });

  it('announces the terminal result in the HUD', () => {
    const completed = makeDeliveryState();
    completed.delivery.outcome = { kind: 'completed' };
    expect(render(completed).text).toContain('ROUTE COMPLETE!');

    const timedOut = makeDeliveryState();
    timedOut.delivery.outcome = { kind: 'timed-out', playerDeliveries: 3 };
    const { text } = render(timedOut);
    expect(text).toContain('TIME UP!');
    expect(text).toContain('DELIVERIES 3 / 6');
  });
});

describe('traffic stage rendering', () => {
  it('draws the six placeholder vehicles, the finish line, and no timer', () => {
    const state = makeTrafficState();
    expect(state.delivery.traffic).toHaveLength(6);
    const { text, rects, fills } = render(state);

    expect(text).toContain('STAGE 7: PAPER TRAFFIC');
    expect(text).toContain('DELIVERIES 0 / 6');
    expect(text).toContain('FINISH');
    // The finish-line stage has no countdown.
    expect(text.some((line) => line.startsWith('TIME '))).toBe(false);

    // Three vehicles ride with the rider (amber), three against it (red).
    expect(fills.filter((fill) => fill.style === '#e8c14d').length).toBe(3);
    expect(fills.filter((fill) => fill.style === '#e04a4a').length).toBe(3);

    // The checkered finish line alternates light and dark cells.
    expect(rects.some(({ style }) => style === '#f5f2ea')).toBe(true);
    expect(rects.some(({ style }) => style === '#14161c')).toBe(true);
  });

  it('blinks the rider while the collision slowdown is active', () => {
    const state = makeTrafficState();
    state.delivery.slowdownTimer = 0.5;
    const active = render(state);
    expect(active.fills.some((fill) => fill.style === 'rgba(255, 77, 77, 0.45)')).toBe(true);

    state.delivery.slowdownTimer = 0;
    const idle = render(state);
    expect(idle.fills.some((fill) => fill.style === 'rgba(255, 77, 77, 0.45)')).toBe(false);
  });

  it('reports the finished route with the delivery count', () => {
    const state = makeTrafficState();
    state.delivery.playerDeliveries = 6;
    for (const target of state.delivery.targets) target.owner = 'player';
    state.delivery.outcome = { kind: 'completed', playerDeliveries: 6 };

    const { text } = render(state);
    expect(text).toContain('ROUTE COMPLETE!');
    expect(text).toContain('DELIVERIES 6 / 6  -  ALL ROUTES HIT');
  });
});

describe('race stage rendering', () => {
  it('draws the rival e-bike distinctly from the player (red frame, red bag)', () => {
    const state = makeRaceState();
    expect(state.delivery.rivals).toHaveLength(1);
    const { rects, fills, strokes } = render(state);

    // The player rig keeps its grey frame stroke and yellow bag...
    expect(strokes.some((stroke) => stroke.style === '#4a5058')).toBe(true);
    expect(rects.some(({ style }) => style === '#f2c12e')).toBe(true);
    // ...while the rival draws its own dark-red frame and bright-red bag.
    expect(strokes.some((stroke) => stroke.style === '#6e2727')).toBe(true);
    expect(rects.some(({ style }) => style === '#e84848')).toBe(true);
    // Both bikes share the dark wheel fill (two wheels each).
    expect(fills.filter((fill) => fill.style === '#1b1d22').length).toBeGreaterThanOrEqual(4);
  });

  it('shows the race HUD: stage name, YOU n / RIVAL m, finish line, no timer', () => {
    const state = makeRaceState();
    const { text } = render(state);

    expect(text).toContain('STAGE 8: PAPER RACE');
    expect(text).toContain('YOU 0 / RIVAL 0');
    expect(text).toContain('FINISH');
    // A race stage scores the riders against each other, not against the
    // building count, and has no countdown.
    expect(text.some((line) => line.startsWith('TIME '))).toBe(false);
    expect(text.some((line) => line.startsWith('DELIVERIES '))).toBe(false);
  });

  it('announces each race result in the terminal HUD', () => {
    const outcomeText = (result: 'win' | 'tie' | 'rival-wins', counts: [number, number]) => {
      const state = makeRaceState();
      state.delivery.playerDeliveries = counts[0];
      state.delivery.rivalDeliveries = counts[1];
      state.delivery.outcome = {
        kind: 'race',
        result,
        playerDeliveries: counts[0],
        rivalDeliveries: counts[1],
      };
      return render(state).text;
    };

    const winText = outcomeText('win', [3, 2]);
    expect(winText).toContain('YOU WIN!');
    expect(winText).toContain('DELIVERIES YOU 3 / RIVAL 2');

    const tieText = outcomeText('tie', [1, 1]);
    expect(tieText).toContain('TIE!');
    expect(tieText).toContain('DELIVERIES YOU 1 / RIVAL 1');

    const lossText = outcomeText('rival-wins', [0, 4]);
    expect(lossText).toContain('RIVAL WINS!');
    expect(lossText).toContain('DELIVERIES YOU 0 / RIVAL 4');
  });

  it('marks rival-claimed and contested targets distinctly from player-claimed ones', () => {
    const state = makeRaceState();
    state.delivery.targets[0]!.owner = 'player';
    state.delivery.targets[1]!.owner = 'rival';
    state.delivery.targets[2]!.owner = 'contested';
    const { fills } = render(state);

    // The player-claimed building keeps the green marker...
    expect(fills.filter((fill) => fill.style === '#35d07f')).toHaveLength(1);
    // ...the rival-claimed building marks red (the marker reuses the
    // rival's bag tone; the bag itself is a fillRect, not an arc fill)...
    expect(fills.filter((fill) => fill.style === '#e84848')).toHaveLength(1);
    // ...and the contested building marks grey, owned by neither rider.
    expect(fills.filter((fill) => fill.style === '#8d939c')).toHaveLength(1);
  });
});

describe('stage won race result', () => {
  /**
   * The stage-won screen entered right when a paperboy race ended (tick 0
   * is inside a blink-on window, so the hint line renders).
   */
  function raceStageWonFlow(outcome: StageOutcome) {
    return enterStageWon(
      {
        ...createMenuFlow(GAME_CONTENT),
        screen: 'heroSelect',
        levelId: 'stage-08-paper-race',
        characterId: 'street-hero',
        pathId: 'paperboy',
      },
      outcome,
    );
  }

  it('shows a race win with delivery counts and the path-complete hint', () => {
    const { context, text } = makeContext();
    renderStageWon(
      context,
      raceStageWonFlow({ kind: 'race', result: 'win', playerDeliveries: 5, rivalDeliveries: 3 }),
      GAME_CONTENT,
      { getImage: vi.fn(() => null) },
    );

    expect(text).toContain('YOU WIN!');
    expect(text).not.toContain('YOU WON!');
    expect(text).toContain('DELIVERIES — YOU 5, RIVAL 3');
    // Stage 8 is the final paperboy stage, so the hint announces the
    // return to the title screen — progression works for every result.
    expect(text).toContain('PATH COMPLETE - RETURNING TO TITLE');
  });

  it('shows a tie with delivery counts', () => {
    const { context, text } = makeContext();
    renderStageWon(
      context,
      raceStageWonFlow({ kind: 'race', result: 'tie', playerDeliveries: 2, rivalDeliveries: 2 }),
      GAME_CONTENT,
      { getImage: vi.fn(() => null) },
    );

    expect(text).toContain('TIE!');
    expect(text).toContain('DELIVERIES — YOU 2, RIVAL 2');
    expect(text).toContain('PATH COMPLETE - RETURNING TO TITLE');
  });

  it('shows a rival win with delivery counts', () => {
    const { context, text } = makeContext();
    renderStageWon(
      context,
      raceStageWonFlow({
        kind: 'race',
        result: 'rival-wins',
        playerDeliveries: 1,
        rivalDeliveries: 4,
      }),
      GAME_CONTENT,
      { getImage: vi.fn(() => null) },
    );

    expect(text).toContain('RIVAL WINS!');
    expect(text).toContain('DELIVERIES — YOU 1, RIVAL 4');
    expect(text).toContain('PATH COMPLETE - RETURNING TO TITLE');
  });
});

describe('stage failed screen (timeout)', () => {
  it('shows the real timeout result with deliveries made', () => {
    const flow = enterStageFailed(
      { ...createMenuFlow(GAME_CONTENT), levelId: 'stage-06-paper-route' },
      { kind: 'timed-out', playerDeliveries: 2 },
    );
    const { context, text } = makeContext();
    renderStageFailed(context, flow, GAME_CONTENT, { getImage: vi.fn(() => null) });

    expect(text).toContain('TIME UP!');
    expect(text).toContain('DELIVERIES 2 / 6');
    // Retry/Back rows and the shared menu controls are still present.
    expect(text).toContain('RETRY STAGE');
    expect(text).toContain('BACK TO STAGE SELECT');
    expect(text).toContain('Z: CONFIRM   C: BACK');
  });
});
