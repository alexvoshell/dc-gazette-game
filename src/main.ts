import { GAME_CONTENT } from './content';
import { FIXED_DT, VIRTUAL_HEIGHT, VIRTUAL_WIDTH } from './engine/constants';
import { InputTracker } from './engine/input';
import { advanceTimestep, createTimestepState } from './engine/loop';
import { createGameState, stepSimulation } from './engine/simulation';
import { KeyboardInputAdapter } from './input/keyboard';
import { BrowserAssetLoader } from './render/assetLoader';
import { renderGame } from './render/canvasRenderer';

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas');
if (!canvas) {
  throw new Error('Missing #game-canvas element.');
}

canvas.width = VIRTUAL_WIDTH;
canvas.height = VIRTUAL_HEIGHT;

const ctx = canvas.getContext('2d');
if (!ctx) {
  throw new Error('Could not initialize 2D rendering context.');
}
const renderCtx: CanvasRenderingContext2D = ctx;

let showHitboxes = false;

const state = createGameState(GAME_CONTENT);
const assetLoader = new BrowserAssetLoader();
assetLoader.preloadContent(GAME_CONTENT, state.levelId, state.player.characterId);

const timestep = createTimestepState();
const inputTracker = new InputTracker();
const keyboard = new KeyboardInputAdapter({
  onToggleHitboxes: () => {
    showHitboxes = !showHitboxes;
  },
});

keyboard.attach(window);

let lastTimestamp = performance.now();

function frame(now: number): void {
  const deltaSeconds = (now - lastTimestamp) / 1000;
  lastTimestamp = now;

  const steps = advanceTimestep(timestep, deltaSeconds, FIXED_DT);
  for (let i = 0; i < steps; i += 1) {
    const inputFrame = inputTracker.update(keyboard.read());
    stepSimulation(state, inputFrame, FIXED_DT, GAME_CONTENT);
  }

  renderGame(renderCtx, state, {
    showHitboxes,
    content: GAME_CONTENT,
    assets: assetLoader,
  });
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
