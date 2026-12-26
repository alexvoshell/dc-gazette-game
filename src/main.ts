import { GAME_CONTENT } from './content';
import { VIRTUAL_HEIGHT, FIXED_DT, VIRTUAL_WIDTH } from './engine/constants';
import { InputTracker } from './engine/input';
import { advanceTimestep, createTimestepState } from './engine/loop';
import { advanceMenuFlow, createMenuFlow } from './engine/menu';
import { listCharacters, listLevels } from './engine/registry';
import { createGameState, stepSimulation } from './engine/simulation';
import type { GameState } from './engine/types';
import { KeyboardInputAdapter } from './input/keyboard';
import { BrowserAssetLoader } from './render/assetLoader';
import { renderGame } from './render/canvasRenderer';
import { renderHeroSelect, renderLevelSelect, renderSplash } from './render/menuRenderer';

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

const assetLoader = new BrowserAssetLoader();

// Preload everything the menu screens show: all character art and all
// stage parallax layers. Enemy sheets are preloaded when a game starts.
for (const character of listCharacters(GAME_CONTENT)) {
  assetLoader.preload(character.sprite.sheetUrl);
  assetLoader.preload(character.sprite.portraitUrl);
}
for (const level of listLevels(GAME_CONTENT)) {
  assetLoader.preload(level.layers.skyUrl);
  assetLoader.preload(level.layers.farUrl);
  assetLoader.preload(level.layers.midUrl);
  assetLoader.preload(level.layers.groundUrl);
}

let menuFlow = createMenuFlow(GAME_CONTENT);
let state: GameState | null = null;

const timestep = createTimestepState();
const inputTracker = new InputTracker();
const keyboard = new KeyboardInputAdapter({
  onToggleHitboxes: () => {
    showHitboxes = !showHitboxes;
  },
});

keyboard.attach(window);

function startGame(characterId: string, levelId: string): void {
  assetLoader.preloadContent(GAME_CONTENT, levelId, characterId);
  state = createGameState(GAME_CONTENT, { characterId, levelId });
  // Drop the confirm keypress so it cannot trigger an attack/jump on frame 1.
  inputTracker.reset();
}

let lastTimestamp = performance.now();

function frame(now: number): void {
  const deltaSeconds = (now - lastTimestamp) / 1000;
  lastTimestamp = now;

  const steps = advanceTimestep(timestep, deltaSeconds, FIXED_DT);
  for (let i = 0; i < steps; i += 1) {
    const inputFrame = inputTracker.update(keyboard.read());
    if (state) {
      stepSimulation(state, inputFrame, FIXED_DT, GAME_CONTENT);
    } else {
      const result = advanceMenuFlow(menuFlow, inputFrame, GAME_CONTENT);
      menuFlow = result.flow;
      if (result.start) {
        startGame(result.start.characterId, result.start.levelId);
      }
    }
  }

  if (state) {
    renderGame(renderCtx, state, {
      showHitboxes,
      content: GAME_CONTENT,
      assets: assetLoader,
    });
  } else if (menuFlow.screen === 'splash') {
    renderSplash(renderCtx, menuFlow, GAME_CONTENT, assetLoader);
  } else if (menuFlow.screen === 'levelSelect') {
    renderLevelSelect(renderCtx, menuFlow, GAME_CONTENT, assetLoader);
  } else {
    renderHeroSelect(renderCtx, menuFlow, GAME_CONTENT, assetLoader);
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
