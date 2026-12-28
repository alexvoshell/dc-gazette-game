import type { GameContent, LevelDef } from './schemas';
import type { InputFrame, StageOutcome } from './types';
import { availableCharactersFor, listPaths } from './registry';

/**
 * Headless pre-game menu flow. The reducer is pure and deterministic:
 * it only reads the current flow, the incoming input frame, and the
 * content registry. The app layer (src/main.ts) calls it once per
 * fixed timestep while a menu screen is active and reacts to the
 * returned `start` request to build a gameplay `GameState`.
 *
 * Screen graph:
 *
 *   splash -> pathSelect -> levelSelect -> heroSelect -> (start)
 *      ^           ^              ^            |          |
 *      +---(back)---+---(back)-----+---(back)--+          |
 *                                               stageWon <-+
 *
 *   After a stage ends, main.ts enters stageWon (path progression) or
 *   stageFailed (confirm Retry -> (start) for the same stage; confirm
 *   Back or specialPressed -> levelSelect).
 *
 * Path navigation wraps through all registered paths. Stage navigation
 * and stage-win progression are scoped to the selected path; completing
 * a path's final stage returns to the splash screen with the selection
 * reset to the configured default path.
 */

export type MenuScreen =
  'splash' | 'pathSelect' | 'levelSelect' | 'heroSelect' | 'stageWon' | 'stageFailed';

export const STAGE_WON_TICKS = 180;

/** Selection on the stageFailed screen: retry the stage or return to it. */
export type FailedSelection = 'retry' | 'back';

export interface MenuFlow {
  screen: MenuScreen;
  /** Fixed steps advanced so far; drives deterministic render effects (blink, drift). */
  tick: number;
  /** Currently selected path (stable across levelSelect/heroSelect). */
  pathId: string;
  /** Currently selected level ID; always a stage of `pathId`. */
  levelId: string;
  /** Currently selected character ID; always available for `levelId`. */
  characterId: string;
  /** Previous frame's moveY for rising-edge navigation. */
  prevMoveY: number;
  /** Outcome of the last finished stage; drives the stageWon/stageFailed text. */
  outcome?: StageOutcome;
  /** Highlighted row on the stageFailed screen. */
  failedSelection: FailedSelection;
}

/** Set on the frame the player confirms heroSelect (or a single-hero stage). */
export interface MenuStartRequest {
  characterId: string;
  levelId: string;
  pathId: string;
}

export interface AdvanceMenuResult {
  flow: MenuFlow;
  start?: MenuStartRequest;
}

/**
 * Hero selected when a level is confirmed: the game-wide default if it is
 * available for the level, otherwise the first available character in
 * registry order, otherwise the game-wide default (invalid content guard).
 */
export function defaultHeroForLevel(content: GameContent, levelId: string): string {
  const available = availableCharactersFor(content, levelId);
  if (available.some((character) => character.id === content.defaultCharacterId)) {
    return content.defaultCharacterId;
  }
  return available[0]?.id ?? content.defaultCharacterId;
}

/** Item at a wrap-around index (handles negatives); undefined for empty lists. */
function atWrapped<T>(items: readonly T[], index: number): T | undefined {
  if (items.length === 0) return undefined;
  const length = items.length;
  return items[((index % length) + length) % length];
}

/**
 * Stages of a path in path order, tolerating invalid content: an unknown
 * path or unknown stage reference yields the remaining known stages (or
 * nothing) instead of throwing, so a corrupted flow degrades gracefully
 * the same way the old reducer did for an unknown levelId.
 */
function safeStagesForPath(content: GameContent, pathId: string): LevelDef[] {
  const path = content.paths[pathId];
  if (!path) return [];
  return path.levelIds
    .map((id) => content.levels[id])
    .filter((level): level is LevelDef => level !== undefined);
}

/**
 * The stage following `levelId` within `pathId`'s configured order, or
 * undefined when the stage is the path's final one (or not part of the
 * path). The renderer uses this for the victory interstitial.
 */
export function nextStageInPath(
  content: GameContent,
  pathId: string,
  levelId: string,
): string | undefined {
  const path = content.paths[pathId];
  if (!path) return undefined;
  const index = path.levelIds.indexOf(levelId);
  if (index < 0) return undefined;
  return path.levelIds[index + 1];
}

export function createMenuFlow(content: GameContent): MenuFlow {
  const defaultStages = safeStagesForPath(content, content.defaultPathId);
  const levelId = defaultStages[0]?.id ?? content.defaultLevelId;
  return {
    screen: 'splash',
    tick: 0,
    pathId: content.defaultPathId,
    levelId,
    characterId: defaultHeroForLevel(content, levelId),
    prevMoveY: 0,
    failedSelection: 'retry',
  };
}

export function enterStageWon(flow: MenuFlow, outcome: StageOutcome): MenuFlow {
  return { ...flow, screen: 'stageWon', tick: 0, prevMoveY: 0, outcome, failedSelection: 'retry' };
}

/**
 * Enters the stage-failure screen (delivery timeout / defeat): offers
 * Retry (re-starts the same stage with fresh state) and Back (returns to
 * the level select screen).
 */
export function enterStageFailed(flow: MenuFlow, outcome: StageOutcome): MenuFlow {
  return {
    ...flow,
    screen: 'stageFailed',
    tick: 0,
    prevMoveY: 0,
    outcome,
    failedSelection: 'retry',
  };
}

/**
 * Advances the menu flow by one fixed step.
 *
 * Controls (via InputFrame):
 * - confirm: attackPressed OR jumpPressed (Z/J/X/Space/Enter)
 * - back: specialPressed (C/L)
 * - navigate: rising edges of moveY (arrows/WASD), wrapping around
 *
 * Navigation wraps within the current list only (paths on pathSelect, the
 * selected path's stages on levelSelect, available heroes on heroSelect)
 * and never emits an ID that is not registered in the content.
 */
export function advanceMenuFlow(
  flow: MenuFlow,
  input: InputFrame,
  content: GameContent,
): AdvanceMenuResult {
  let tick = flow.tick + 1;

  const downPressed = input.moveY > 0 && flow.prevMoveY <= 0;
  const upPressed = input.moveY < 0 && flow.prevMoveY >= 0;
  const confirmPressed = input.attackPressed || input.jumpPressed;
  const backPressed = input.specialPressed;

  let screen = flow.screen;
  let pathId = flow.pathId;
  let levelId = flow.levelId;
  let characterId = flow.characterId;
  let prevMoveY = input.moveY;
  let failedSelection: FailedSelection = flow.failedSelection;
  let start: MenuStartRequest | undefined;

  if (screen === 'splash') {
    if (confirmPressed) {
      screen = 'pathSelect';
    }
  } else if (screen === 'pathSelect') {
    const paths = listPaths(content);
    if (paths.length > 1) {
      const index = Math.max(
        0,
        paths.findIndex((path) => path.id === pathId),
      );
      if (upPressed) {
        const target = atWrapped(paths, index - 1);
        if (target) pathId = target.id;
      } else if (downPressed) {
        const target = atWrapped(paths, index + 1);
        if (target) pathId = target.id;
      }
    }

    if (backPressed) {
      screen = 'splash';
    } else if (confirmPressed) {
      // Keep the current stage when it belongs to the highlighted path;
      // otherwise jump to the path's first stage.
      const stages = safeStagesForPath(content, pathId);
      const keepsCurrentStage = stages.some((stage) => stage.id === levelId);
      screen = 'levelSelect';
      if (!keepsCurrentStage) {
        levelId = stages[0]?.id ?? levelId;
      }
      characterId = defaultHeroForLevel(content, levelId);
    }
  } else if (screen === 'levelSelect') {
    const stages = safeStagesForPath(content, pathId);
    if (stages.length > 1) {
      const index = Math.max(
        0,
        stages.findIndex((stage) => stage.id === levelId),
      );
      if (upPressed) {
        const target = atWrapped(stages, index - 1);
        if (target) levelId = target.id;
      } else if (downPressed) {
        const target = atWrapped(stages, index + 1);
        if (target) levelId = target.id;
      }
    }

    if (backPressed) {
      screen = 'pathSelect';
    } else if (confirmPressed) {
      characterId = defaultHeroForLevel(content, levelId);
      const available = availableCharactersFor(content, levelId);
      if (available.length === 1) {
        start = { characterId, levelId, pathId };
      } else {
        screen = 'heroSelect';
      }
    }
  } else if (screen === 'stageWon') {
    if (tick >= STAGE_WON_TICKS) {
      const stages = safeStagesForPath(content, pathId);
      const currentIndex = stages.findIndex((stage) => stage.id === levelId);
      const nextStage = currentIndex >= 0 ? stages[currentIndex + 1] : undefined;
      if (nextStage) {
        // Advance to the next stage of the same path (no wrap-around).
        screen = 'heroSelect';
        levelId = nextStage.id;
        characterId = defaultHeroForLevel(content, nextStage.id);
        const available = availableCharactersFor(content, nextStage.id);
        if (available.length === 1) {
          start = { characterId, levelId, pathId };
        } else if (
          nextStage.mode === 'delivery' &&
          content.levels[flow.levelId]?.mode === 'delivery' &&
          available.some((character) => character.id === flow.characterId)
        ) {
          // Keep the chosen rider across the delivery route.
          characterId = flow.characterId;
          start = { characterId, levelId, pathId };
        }
      } else {
        // Final stage of the path: return to the splash screen and reset
        // the selection to the configured default path.
        screen = 'splash';
        pathId = content.defaultPathId;
        levelId =
          safeStagesForPath(content, content.defaultPathId)[0]?.id ?? content.defaultLevelId;
        characterId = defaultHeroForLevel(content, levelId);
      }
      tick = 0;
      prevMoveY = 0;
    }
  } else if (screen === 'stageFailed') {
    if (upPressed || downPressed) {
      failedSelection = failedSelection === 'retry' ? 'back' : 'retry';
    }

    if (backPressed) {
      screen = 'levelSelect';
    } else if (confirmPressed) {
      if (failedSelection === 'retry') {
        // Re-enter the same stage through the normal start flow, which
        // builds a fresh GameState (retry resets timer and all targets).
        start = { characterId, levelId, pathId };
      } else {
        screen = 'levelSelect';
      }
    }
  } else {
    const available = availableCharactersFor(content, levelId);
    if (available.length > 1) {
      const index = Math.max(
        0,
        available.findIndex((character) => character.id === characterId),
      );
      if (upPressed) {
        const target = atWrapped(available, index - 1);
        if (target) characterId = target.id;
      } else if (downPressed) {
        const target = atWrapped(available, index + 1);
        if (target) characterId = target.id;
      }
    }

    if (backPressed) {
      screen = 'levelSelect';
    } else if (confirmPressed && available.some((character) => character.id === characterId)) {
      start = { characterId, levelId, pathId };
    }
  }

  return {
    flow: {
      ...flow,
      tick,
      screen,
      pathId,
      levelId,
      characterId,
      prevMoveY,
      failedSelection,
    },
    start,
  };
}
