import { describe, expect, it, vi } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { createMenuFlow, enterStageFailed } from '../../src/engine/menu';
import type { GameState } from '../../src/engine/types';
import { createGameState } from '../../src/engine/simulation';
import { renderGame } from '../../src/render/canvasRenderer';
import { renderStageFailed } from '../../src/render/menuRenderer';

interface RecordedRect {
  style: unknown;
  args: unknown[];
}

interface RecordedFill {
  style: unknown;
}

function makeContext(): {
  context: CanvasRenderingContext2D;
  text: string[];
  rects: RecordedRect[];
  fills: RecordedFill[];
} {
  const text: string[] = [];
  const rects: RecordedRect[] = [];
  const fills: RecordedFill[] = [];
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
    createLinearGradient() {
      return { addColorStop() {} };
    },
  } as Record<string, unknown>;
  const context = new Proxy(target, {
    get(target, key: string) {
      return key in target ? target[key] : () => {};
    },
  }) as unknown as CanvasRenderingContext2D;
  return { context, text, rects, fills };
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

function render(state: Extract<GameState, { mode: 'delivery' }>) {
  const { context, text, rects, fills } = makeContext();
  renderGame(context, state, { showHitboxes: false, content: GAME_CONTENT });
  return { text, rects, fills };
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
