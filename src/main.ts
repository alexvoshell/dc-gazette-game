import { GameAudio } from './audio/gameAudio';
import { CutscenePlayer } from './cutscene/cutscenePlayer';
import { GAME_CONTENT } from './content';
import { parseProfileFromSearch } from './engine/access';
import { FIXED_DT, VIRTUAL_HEIGHT, VIRTUAL_WIDTH } from './engine/constants';
import { InputTracker } from './engine/input';
import { advanceTimestep, createTimestepState } from './engine/loop';
import { advanceMenuFlow, createMenuFlow, enterStageFailed, enterStageWon } from './engine/menu';
import { listCharacters, listLevels } from './engine/registry';
import { createGameState, stepSimulation } from './engine/simulation';
import type { GameState } from './engine/types';
import { KeyboardInputAdapter } from './input/keyboard';
import { mergeRawInputs } from './input/touch';
import { TouchInputAdapter } from './input/touchAdapter';
import { BrowserAssetLoader } from './render/assetLoader';
import { renderGame } from './render/canvasRenderer';
import {
  renderHeroSelect,
  renderLevelSelect,
  renderPathSelect,
  renderSplash,
  renderStageFailed,
  renderStageWon,
} from './render/menuRenderer';

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas');
if (!canvas) throw new Error('Missing #game-canvas element.');
canvas.width = VIRTUAL_WIDTH;
canvas.height = VIRTUAL_HEIGHT;

const ctx = canvas.getContext('2d');
if (!ctx) throw new Error('Could not initialize 2D rendering context.');
const renderCtx: CanvasRenderingContext2D = ctx;

const musicButton = document.querySelector<HTMLButtonElement>('#music-toggle');
if (!musicButton) throw new Error('Missing #music-toggle element.');
const audio = new GameAudio(musicButton);
const cutscenePanel = document.querySelector<HTMLElement>('#cutscene');
const cutsceneVideo = document.querySelector<HTMLVideoElement>('#cutscene-video');
const cutscenePlay = document.querySelector<HTMLButtonElement>('#cutscene-play');
const cutsceneSkip = document.querySelector<HTMLButtonElement>('#cutscene-skip');
if (!cutscenePanel || !cutsceneVideo || !cutscenePlay || !cutsceneSkip) {
  throw new Error('Missing cutscene controls.');
}
const cutscene = new CutscenePlayer(
  cutscenePanel,
  cutsceneVideo,
  cutscenePlay,
  cutsceneSkip,
  () => {
    inputTracker.reset();
    canvas.focus({ preventScroll: true });
  },
);
// URL-selected access profile (Phase 1): the only browser-boundary read of
// window.location; the engine only ever sees the resolved plain value.
const accessProfile = parseProfileFromSearch(window.location.search);
let menuFlow = createMenuFlow(GAME_CONTENT, accessProfile);
let state: GameState | null = null;
let showHitboxes = false;

function selectMusic(levelId: string): void {
  const level = GAME_CONTENT.levels[levelId];
  audio.setLevel(level?.musicUrl, level?.musicStartSeconds);
}

selectMusic(menuFlow.levelId);
window.addEventListener('keydown', (event) => {
  if (event.target !== musicButton) audio.startFromGesture();
});
canvas.addEventListener('pointerdown', () => audio.startFromGesture());
document.addEventListener('visibilitychange', () => {
  audio.setActive(!!state && !state.paused && !document.hidden);
});

const assetLoader = new BrowserAssetLoader();
// Preload the art shown by the menus. Enemy sheets load when the game starts.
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

const timestep = createTimestepState();
const inputTracker = new InputTracker();
const keyboard = new KeyboardInputAdapter({
  onToggleHitboxes: () => {
    showHitboxes = !showHitboxes;
  },
});
keyboard.attach(window);

// Touch controls (Feature B): the adapter owns the overlay DOM and the
// bottom-edge toggle; its RawInput is merged with the keyboard's below.
const touchOverlay = document.querySelector<HTMLElement>('#touch-overlay');
const touchJoystick = document.querySelector<HTMLElement>('#touch-joystick');
const touchKnob = document.querySelector<HTMLElement>('#touch-knob');
const touchAttack = document.querySelector<HTMLButtonElement>('#touch-attack');
const touchJump = document.querySelector<HTMLButtonElement>('#touch-jump');
const touchToggle = document.querySelector<HTMLButtonElement>('#touch-toggle');
if (!touchOverlay || !touchJoystick || !touchKnob || !touchAttack || !touchJump || !touchToggle) {
  throw new Error('Missing touch control elements.');
}
const touch = new TouchInputAdapter({
  canvas,
  overlay: touchOverlay,
  joystick: touchJoystick,
  knob: touchKnob,
  attack: touchAttack,
  jump: touchJump,
  toggle: touchToggle,
});
touch.attach();

function startGame(characterId: string, levelId: string): void {
  assetLoader.preloadContent(GAME_CONTENT, levelId, characterId);
  state = createGameState(GAME_CONTENT, {
    characterId,
    levelId,
    randomSeed: Math.floor(Math.random() * 0x1_0000_0000),
  });
  // Drop the confirm keypress so it cannot trigger an attack on frame one.
  inputTracker.reset();
}

let lastTimestamp = performance.now();

function frame(now: number): void {
  const deltaSeconds = (now - lastTimestamp) / 1000;
  lastTimestamp = now;
  const steps = advanceTimestep(timestep, deltaSeconds, FIXED_DT);

  for (let i = 0; i < steps; i += 1) {
    // Touch taps only confirm while menus are showing; during gameplay the
    // joystick/buttons are the only touch interface.
    touch.setMenuMode(!state && !cutscene.active);
    const inputFrame = inputTracker.update(mergeRawInputs(keyboard.read(), touch.read()));
    if (state) {
      const previousHits = state.mode === 'brawler' ? state.combatHitCount : 0;
      const previousHealthPickups = state.mode === 'brawler' ? state.healthPickupCount : 0;
      const previousDeliveries =
        state.mode === 'delivery'
          ? state.delivery.playerDeliveries + state.delivery.rivalDeliveries
          : 0;
      const previousPlayerState = state.player.state;
      const previousAttackHasHit = state.player.attackHasHit;
      stepSimulation(state, inputFrame, FIXED_DT, GAME_CONTENT);
      if (state.mode === 'delivery') {
        const deliveries = state.delivery.playerDeliveries + state.delivery.rivalDeliveries;
        for (let delivery = previousDeliveries; delivery < deliveries; delivery += 1) {
          audio.playPaperDelivery();
        }
      }
      if (state.mode === 'brawler') {
        for (let pickup = previousHealthPickups; pickup < state.healthPickupCount; pickup += 1) {
          audio.playHealthPickup();
        }
        const isCommando = state.player.characterId === 'commando';
        if (isCommando && previousPlayerState !== 'attack' && state.player.state === 'attack') {
          audio.playCommandoAttack(GAME_CONTENT.characters.commando!.primaryAttack.duration);
        }
        // Commando's attack already has its own sound. Other hits still use the impact effect.
        const commandoHit =
          isCommando && !previousAttackHasHit && state.player.attackHasHit ? 1 : 0;
        for (let hit = previousHits + commandoHit; hit < state.combatHitCount; hit += 1) {
          audio.playPunch();
        }
        if (state.stageCleared) {
          const cutsceneUrl = GAME_CONTENT.levels[state.levelId]?.completionCutsceneUrl;
          state = null;
          menuFlow = enterStageWon(menuFlow, { kind: 'completed' });
          inputTracker.reset();
          if (cutsceneUrl) cutscene.start(cutsceneUrl);
        }
      } else if (state.mode === 'delivery') {
        const outcome = state.delivery.outcome;
        if (outcome) {
          // Terminal delivery result: the timed-out stage fails (retry/back),
          // every other outcome (completed, race win) wins the stage.
          const cutsceneUrl =
            outcome.kind === 'completed'
              ? GAME_CONTENT.levels[state.levelId]?.completionCutsceneUrl
              : undefined;
          menuFlow =
            outcome.kind === 'timed-out'
              ? enterStageFailed(menuFlow, outcome)
              : enterStageWon(menuFlow, outcome);
          state = null;
          inputTracker.reset();
          if (cutsceneUrl) cutscene.start(cutsceneUrl);
        }
      } else if (state.mode === 'challenge') {
        const outcome = state.challenge.outcome;
        if (outcome) {
          // Terminal challenge result: a caught prize or the player's donut
          // hold wins the stage; exhausted attempts or the rival's donut
          // hold fail it (retry/back screen).
          const cutsceneUrl =
            outcome.kind === 'completed'
              ? GAME_CONTENT.levels[state.levelId]?.completionCutsceneUrl
              : undefined;
          menuFlow =
            outcome.kind === 'challenge-failed' ||
            (outcome.kind === 'donut-king' && outcome.result === 'rival-wins')
              ? enterStageFailed(menuFlow, outcome)
              : enterStageWon(menuFlow, outcome);
          state = null;
          inputTracker.reset();
          if (cutsceneUrl) cutscene.start(cutsceneUrl);
        }
      }
    } else if (!cutscene.active) {
      const result = advanceMenuFlow(menuFlow, inputFrame, GAME_CONTENT);
      if (result.flow.levelId !== menuFlow.levelId) selectMusic(result.flow.levelId);
      menuFlow = result.flow;
      if (result.start) startGame(result.start.characterId, result.start.levelId);
    }
  }

  audio.setActive(!!state && !state.paused && !document.hidden);
  if (state) {
    renderGame(renderCtx, state, { showHitboxes, content: GAME_CONTENT, assets: assetLoader });
  } else if (menuFlow.screen === 'splash') {
    renderSplash(renderCtx, menuFlow, GAME_CONTENT, assetLoader);
  } else if (menuFlow.screen === 'pathSelect') {
    renderPathSelect(renderCtx, menuFlow, GAME_CONTENT, assetLoader);
  } else if (menuFlow.screen === 'levelSelect') {
    renderLevelSelect(renderCtx, menuFlow, GAME_CONTENT, assetLoader);
  } else if (menuFlow.screen === 'heroSelect') {
    renderHeroSelect(renderCtx, menuFlow, GAME_CONTENT, assetLoader);
  } else if (menuFlow.screen === 'stageFailed') {
    renderStageFailed(renderCtx, menuFlow, GAME_CONTENT, assetLoader);
  } else {
    renderStageWon(renderCtx, menuFlow, GAME_CONTENT, assetLoader);
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
