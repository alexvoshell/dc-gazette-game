import { PLAYFIELD, VIRTUAL_HEIGHT, VIRTUAL_WIDTH } from '../engine/constants';
import { nextLevelAfter, type MenuFlow } from '../engine/menu';
import {
  availableCharactersFor,
  isCharacterAvailableForLevel,
  listCharacters,
  listLevels,
} from '../engine/registry';
import type { CharacterDef, GameContent } from '../engine/schemas';
import type { AssetStore } from './assetLoader';
import { getAnimationMap } from './animationMaps';
import { drawStageLayers } from './canvasRenderer';
import { drawSpriteFrame, resolveSpriteFrame } from './spriteSheet';

/**
 * Canvas renderers for the pre-game menu screens (splash, level select,
 * hero select). Read-only: they only draw from MenuFlow, GameContent, and
 * loaded assets. Animation effects are driven by `flow.tick` so every
 * screen stays deterministic.
 */

/** Ambient parallax drift in virtual pixels per fixed tick (~24 px/s). */
const DRIFT_PER_TICK = 0.4;

/** Blink period in fixed ticks (1s on/off at 60 Hz). */
const BLINK_TICKS = 30;

function menuCameraX(flow: MenuFlow): number {
  return flow.tick * DRIFT_PER_TICK;
}

function isBlinkOn(flow: MenuFlow): boolean {
  return Math.floor(flow.tick / BLINK_TICKS) % 2 === 0;
}

function drawDimOverlay(ctx: CanvasRenderingContext2D, alpha: number): void {
  ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
  ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
}

function drawTitle(ctx: CanvasRenderingContext2D, text: string, y: number): void {
  ctx.fillStyle = '#f2c12e';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(text, VIRTUAL_WIDTH / 2, y);
  ctx.textAlign = 'left';
}

function drawMenuHint(ctx: CanvasRenderingContext2D, flow: MenuFlow, text: string): void {
  if (!isBlinkOn(flow)) return;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.font = 'bold 6px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(text, VIRTUAL_WIDTH / 2, VIRTUAL_HEIGHT - 8);
  ctx.textAlign = 'left';
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/**
 * Splash screen: the default (showcase) stage parallax slowly drifting,
 * with the game title and a blinking start prompt.
 */
export function renderSplash(
  ctx: CanvasRenderingContext2D,
  flow: MenuFlow,
  content: GameContent,
  assets: AssetStore | undefined,
): void {
  ctx.imageSmoothingEnabled = false;

  const level = content.levels[content.defaultLevelId] ?? null;
  drawStageLayers(ctx, {
    level,
    cameraX: menuCameraX(flow),
    playfield: level?.playfield ?? PLAYFIELD,
    assets,
  });
  drawDimOverlay(ctx, 0.45);

  ctx.textAlign = 'center';

  ctx.fillStyle = '#f2c12e';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('DC GAZETTE', VIRTUAL_WIDTH / 2, 64);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 7px monospace';
  ctx.fillText('A 90s ARCADE BELT-SCROLLER', VIRTUAL_WIDTH / 2, 80);

  if (isBlinkOn(flow)) {
    ctx.fillStyle = '#35d07f';
    ctx.font = 'bold 8px monospace';
    ctx.fillText('PRESS Z OR SPACE TO START', VIRTUAL_WIDTH / 2, 128);
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.font = '6px monospace';
  ctx.fillText('ARROWS MOVE - Z ATTACK - X JUMP - C BACK', VIRTUAL_WIDTH / 2, 200);
  ctx.textAlign = 'left';
}

/** Brief victory interstitial shown between completed levels. */
export function renderStageWon(
  ctx: CanvasRenderingContext2D,
  flow: MenuFlow,
  content: GameContent,
  assets: AssetStore | undefined,
): void {
  ctx.imageSmoothingEnabled = false;
  const level = content.levels[flow.levelId] ?? null;
  drawStageLayers(ctx, {
    level,
    cameraX: menuCameraX(flow),
    playfield: level?.playfield ?? PLAYFIELD,
    assets,
  });
  drawDimOverlay(ctx, 0.6);
  drawTitle(ctx, 'YOU WON!', 92);

  const nextLevelId = nextLevelAfter(content, flow.levelId);
  const nextHint = nextLevelId
    ? availableCharactersFor(content, nextLevelId).length === 1
      ? 'NEXT: STARTING STAGE'
      : 'NEXT: CHOOSE YOUR HERO'
    : 'RETURNING TO TITLE';
  drawMenuHint(ctx, flow, nextHint);
}

/**
 * Level select: rows for every stage in stage order. The background shows
 * the currently highlighted stage's own parallax layers as a live preview.
 */
export function renderLevelSelect(
  ctx: CanvasRenderingContext2D,
  flow: MenuFlow,
  content: GameContent,
  assets: AssetStore | undefined,
): void {
  ctx.imageSmoothingEnabled = false;

  const levels = listLevels(content);
  const selected = content.levels[flow.levelId] ?? levels[0] ?? null;

  drawStageLayers(ctx, {
    level: selected,
    cameraX: menuCameraX(flow),
    playfield: selected?.playfield ?? PLAYFIELD,
    assets,
  });
  // Keep the list on the left so the selected stage remains visible on the right.
  const panelWidth = 176;
  ctx.fillStyle = 'rgba(12, 15, 25, 0.94)';
  ctx.fillRect(0, 0, panelWidth, VIRTUAL_HEIGHT);
  ctx.fillStyle = '#f2c12e';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('SELECT STAGE', 12, 22);

  const rowHeight = 34;
  const top = 32;
  const barWidth = 152;
  const barX = 16;

  levels.forEach((level, index) => {
    const y = top + index * rowHeight;
    const isSelected = level.id === flow.levelId;

    ctx.fillStyle = isSelected ? 'rgba(242, 193, 46, 0.18)' : 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(barX, y, barWidth, rowHeight - 6);

    ctx.lineWidth = 1;
    ctx.strokeStyle = isSelected ? '#f2c12e' : 'rgba(255, 255, 255, 0.25)';
    ctx.strokeRect(barX + 0.5, y + 0.5, barWidth - 1, rowHeight - 7);

    if (isSelected) {
      const arrowX = barX - 12;
      const arrowY = y + (rowHeight - 6) / 2;
      ctx.fillStyle = '#35d07f';
      ctx.beginPath();
      ctx.moveTo(arrowX, arrowY - 4);
      ctx.lineTo(arrowX + 6, arrowY);
      ctx.lineTo(arrowX, arrowY + 4);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = isSelected ? '#ffffff' : 'rgba(255, 255, 255, 0.75)';
    ctx.font = 'bold 8px monospace';
    ctx.fillText(truncate(level.displayName.toUpperCase(), 27), barX + 6, y + 11);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.font = '6px monospace';
    ctx.fillText(truncate(level.description, 37), barX + 6, y + 22);
  });

  ctx.fillStyle = 'rgba(12, 15, 25, 0.8)';
  ctx.fillRect(panelWidth + 6, 6, 82, 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 6px monospace';
  ctx.fillText('STAGE PREVIEW', panelWidth + 12, 15);
  if (isBlinkOn(flow)) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.font = 'bold 6px monospace';
    ctx.fillText('Z: NEXT   C: BACK', 16, VIRTUAL_HEIGHT - 9);
  }
}

/**
 * Hero select: the full roster as a vertical list so the up/down navigation
 * lines up with the layout (same row style as level select). Characters not
 * available for the selected level are dimmed with a LOCKED tag (and skipped
 * by the menu flow); the selected hero gets a highlighted frame. If the
 * roster grows taller than the screen, the list scrolls to keep the
 * selection visible.
 */
export function renderHeroSelect(
  ctx: CanvasRenderingContext2D,
  flow: MenuFlow,
  content: GameContent,
  assets: AssetStore | undefined,
): void {
  ctx.imageSmoothingEnabled = false;

  const level = content.levels[flow.levelId] ?? null;
  const characters = listCharacters(content);

  drawStageLayers(ctx, {
    level,
    cameraX: menuCameraX(flow),
    playfield: level?.playfield ?? PLAYFIELD,
    assets,
  });
  drawDimOverlay(ctx, 0.6);
  drawTitle(ctx, 'SELECT HERO', 24);

  const rowHeight = 56;
  const listTop = 40;
  const listBottom = 196;
  const viewport = listBottom - listTop;
  const barX = 24;
  const barWidth = 272;

  const selectedIndex = Math.max(
    0,
    characters.findIndex((character) => character.id === flow.characterId),
  );
  const desired = selectedIndex * rowHeight - Math.floor((viewport - rowHeight) / 2);
  const scroll = Math.min(
    Math.max(desired, 0),
    Math.max(0, characters.length * rowHeight - viewport),
  );

  characters.forEach((character, index) => {
    const y = listTop + index * rowHeight - scroll;
    if (y + rowHeight <= listTop || y >= listBottom) return; // off-screen

    const available = isCharacterAvailableForLevel(content, flow.levelId, character.id);
    const isSelected = character.id === flow.characterId;

    ctx.save();
    if (!available) {
      ctx.globalAlpha = 0.35;
    }

    ctx.fillStyle = isSelected ? 'rgba(242, 193, 46, 0.18)' : 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(barX, y, barWidth, rowHeight - 4);

    ctx.lineWidth = 1;
    ctx.strokeStyle = isSelected ? '#f2c12e' : 'rgba(255, 255, 255, 0.25)';
    ctx.strokeRect(barX + 0.5, y + 0.5, barWidth - 1, rowHeight - 5);

    if (isSelected) {
      const arrowX = barX - 12;
      const arrowY = y + (rowHeight - 4) / 2;
      ctx.fillStyle = '#35d07f';
      ctx.beginPath();
      ctx.moveTo(arrowX, arrowY - 4);
      ctx.lineTo(arrowX + 6, arrowY);
      ctx.lineTo(arrowX, arrowY + 4);
      ctx.closePath();
      ctx.fill();
    }

    const boxX = barX + 8;
    const boxY = y + 2;
    const size = 48;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.fillRect(boxX - 1, boxY - 1, size + 2, size + 2);
    drawCharacterPortrait(ctx, character, assets, boxX, boxY, size);

    ctx.textAlign = 'left';
    ctx.fillStyle = isSelected ? '#f2c12e' : '#ffffff';
    ctx.font = 'bold 8px monospace';
    ctx.fillText(truncate(character.displayName.toUpperCase(), 20), boxX + size + 12, y + 20);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.font = '6px monospace';
    ctx.fillText(`HP ${character.maxHp}  SPD ${character.walkSpeedX}`, boxX + size + 12, y + 32);

    if (!available) {
      ctx.fillStyle = '#ff4d4d';
      ctx.font = 'bold 7px monospace';
      ctx.fillText('LOCKED', boxX + size + 12, y + 44);
    }
    ctx.restore();
  });

  drawMenuHint(ctx, flow, 'Z: FIGHT   C: BACK');
}

/**
 * Draws a character into a square card: delivered portrait if present,
 * else the idle sheet frame, else a palette silhouette.
 */
function drawCharacterPortrait(
  ctx: CanvasRenderingContext2D,
  character: CharacterDef,
  assets: AssetStore | undefined,
  x: number,
  y: number,
  size: number,
): void {
  const portrait = assets?.getImage(character.sprite.portraitUrl) ?? null;
  if (portrait) {
    ctx.drawImage(portrait, x, y, size, size);
    return;
  }

  const sheet = assets?.getImage(character.sprite.sheetUrl) ?? null;
  const animMap = getAnimationMap(character.sprite.animationMap);
  if (sheet && animMap) {
    const frame = resolveSpriteFrame(animMap, 'idle', 0);
    const scale = size / character.sprite.frameWidth;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    drawSpriteFrame(
      ctx,
      sheet,
      frame,
      character.sprite,
      character.sprite.anchorX,
      character.sprite.anchorY,
      1,
    );
    ctx.restore();
    return;
  }

  const palette = character.fallbackPalette;
  const cx = x + size / 2;
  ctx.fillStyle = palette.skin;
  ctx.fillRect(cx - 8, y + 6, 16, 14);
  ctx.fillStyle = palette.torso;
  ctx.fillRect(cx - 12, y + 20, 24, 18);
  ctx.fillStyle = palette.legs;
  ctx.fillRect(cx - 10, y + 38, 8, 14);
  ctx.fillRect(cx + 2, y + 38, 8, 14);
}
