import {
  getEnemyAttackBox,
  getEnemyHurtBox,
  getPlayerAttackBox,
  getPlayerHurtBox,
} from '../engine/combat';
import { VIRTUAL_HEIGHT, VIRTUAL_WIDTH } from '../engine/constants';
import { getCharacterDef, getEnemyDef, getLevelDef } from '../engine/registry';
import type {
  CharacterDef,
  EnemyDef,
  GameContent,
  LevelDef,
  LevelPalette,
} from '../engine/schemas';
import type {
  BrawlerGameState,
  Box2D5,
  DeliveryGameState,
  DeliveryTarget,
  Enemy,
  EnemyProjectile,
  GameState,
  HealthCrate,
  Player,
  RivalRider,
  TrafficActor,
} from '../engine/types';
import {
  laneBandForSide,
  trafficHitBand,
  TRAFFIC_VEHICLE_DEPTH_Y,
  TRAFFIC_VEHICLE_LENGTH_X,
} from '../engine/delivery';
import { HEALTH_CRATE_HITS, HEALTH_CRATE_REVEAL_SECONDS } from '../engine/healthCrates';
import { sampleBackgroundWalker } from '../engine/backgroundWalkers';
import { getAnimationMap } from './animationMaps';
import type { AssetStore } from './assetLoader';
import { MAILBOX_SPRITE_URLS, NEWSPAPER_SPRITE_URL, TRAFFIC_COLOR_URLS } from './deliveryArt';
import { drawSpriteFrame, resolveSpriteFrame } from './spriteSheet';

export interface RenderOptions {
  showHitboxes: boolean;
  content?: GameContent;
  assets?: AssetStore;
}

function drawBackgroundWalkers(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  level: LevelDef | null,
  assets: AssetStore | undefined,
): void {
  const map = getAnimationMap('standard64');
  if (!map) return;
  for (const walker of level?.backgroundWalkers ?? []) {
    const image = assets?.getImage(walker.sheetUrl);
    if (!image) continue;
    const pose = sampleBackgroundWalker(walker, state.elapsed);
    const spec = {
      sheetUrl: walker.sheetUrl,
      animationMap: 'standard64',
      frameWidth: 64,
      frameHeight: 64,
      anchorX: 32,
      anchorY: 60,
    };
    const frame = resolveSpriteFrame(map, pose.walking ? 'walk' : 'idle', state.elapsed);
    ctx.save();
    ctx.translate(Math.round(pose.x - state.cameraX), Math.round(walker.y));
    ctx.scale(walker.scale, walker.scale);
    drawSpriteFrame(ctx, image, frame, spec, 0, 0, pose.facing);
    ctx.restore();
  }
}

type RenderActor =
  | { kind: 'player'; y: number; data: Player }
  | { kind: 'enemy'; y: number; data: Enemy }
  | { kind: 'crate'; y: number; data: HealthCrate };

function drawHealthCrate(
  ctx: CanvasRenderingContext2D,
  crate: HealthCrate,
  cameraX: number,
  assets: AssetStore | undefined,
): void {
  const x = Math.round(crate.x - cameraX);
  const y = Math.round(crate.y);
  const pose =
    crate.hitsRemaining === 0
      ? 'broken'
      : crate.hitsRemaining < HEALTH_CRATE_HITS
        ? 'damaged'
        : 'intact';
  const image = assets?.getImage(`/assets/sprites/props/health-crate/${pose}.png`);
  if (image) {
    ctx.drawImage(image, x - 24, y - 38);
  } else if (crate.hitsRemaining > 0) {
    ctx.fillStyle = '#765036';
    ctx.fillRect(x - 15, y - 25, 30, 25);
    ctx.strokeStyle = '#382719';
    ctx.strokeRect(x - 15, y - 25, 30, 25);
  }

  if (crate.revealTimer > 0) {
    // The item is credited to the breaking actor immediately.
    const kitY = y - 18 - Math.round((HEALTH_CRATE_REVEAL_SECONDS - crate.revealTimer) * 5);
    ctx.fillStyle = '#34343b';
    ctx.fillRect(x - 5, kitY, 10, 12);
    ctx.fillStyle = '#72d889';
    ctx.fillRect(x - 4, kitY + 3, 8, 8);
    ctx.fillStyle = '#c4f4bc';
    ctx.fillRect(x - 3, kitY + 4, 2, 5);
    ctx.fillStyle = '#a8b5a9';
    ctx.fillRect(x - 3, kitY - 2, 6, 3);
  }
}

const DEFAULT_LEVEL_PALETTE: LevelPalette = {
  skyTop: '#1c1842',
  skyMid: '#47285d',
  skyBottom: '#c85a3b',
  farSkyline: '#261e4b',
  midBuilding: '#6f3e3b',
  midTrim: '#4e292b',
  midWindow: '#f2c96b',
  midAwning: '#d94d42',
  midDoor: '#2b5f8e',
  sidewalk: '#9aa0a6',
  curb: '#676d74',
  street: '#3b3f47',
  laneStripe: '#e7c64d',
  foregroundCurb: '#24272c',
};

function drawTiledLayer(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  cameraX: number,
  parallax: number,
  destY: number,
  destHeight: number,
): void {
  const tileWidth = image.width;
  if (tileWidth <= 0) return;
  const offset = -((cameraX * parallax) % tileWidth);
  for (let x = offset - tileWidth; x < VIRTUAL_WIDTH + tileWidth; x += tileWidth) {
    ctx.drawImage(image, Math.round(x), destY, tileWidth, destHeight);
  }
}

export interface StageLayersOptions {
  level: LevelDef | null;
  cameraX: number;
  playfield: { minY: number; maxY: number };
  assets?: AssetStore;
}

/**
 * Draws a stage's parallax background (image layers when available,
 * procedural palette fallback otherwise). Exported so menu screens can
 * reuse stage art, e.g. the splash screen background.
 */
export function drawStageLayers(
  ctx: CanvasRenderingContext2D,
  { level, cameraX, playfield, assets }: StageLayersOptions,
): void {
  const p = level?.fallbackPalette ?? DEFAULT_LEVEL_PALETTE;
  const minY = playfield.minY;
  const maxY = playfield.maxY;

  // The base remains visible where keyed ground art is transparent.
  ctx.fillStyle = p.street;
  ctx.fillRect(0, 124, VIRTUAL_WIDTH, VIRTUAL_HEIGHT - 124);

  const fullHeightGround = Boolean(level?.layers.groundFullHeight);
  const backdropHeight = fullHeightGround ? VIRTUAL_HEIGHT : minY;

  const skyImg = assets?.getImage(level?.layers.skyUrl) ?? null;
  if (skyImg) {
    drawTiledLayer(ctx, skyImg, cameraX, 0, 0, backdropHeight);
  } else {
    const sky = ctx.createLinearGradient(0, 0, 0, backdropHeight);
    sky.addColorStop(0, p.skyTop);
    sky.addColorStop(0.65, p.skyMid);
    sky.addColorStop(1, p.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, backdropHeight);
  }

  const farUrl = level?.layers.farUrl;
  const farImg = assets?.getImage(farUrl ?? undefined) ?? null;
  if (farUrl === null) {
    // This stage intentionally has no distant layer.
  } else if (farImg) {
    const farHeight =
      fullHeightGround && farImg.height > 0
        ? Math.max(minY, Math.min(VIRTUAL_HEIGHT, farImg.height))
        : backdropHeight;
    drawTiledLayer(ctx, farImg, cameraX, 0.25, 0, farHeight);
  } else {
    const farOffset = -(cameraX * 0.25) % 80;
    ctx.fillStyle = p.farSkyline;
    for (let x = farOffset - 80; x < VIRTUAL_WIDTH + 80; x += 80) {
      ctx.fillRect(Math.round(x), 56, 36, 76);
      ctx.fillRect(Math.round(x + 40), 42, 28, 90);
      ctx.fillRect(Math.round(x + 68), 64, 16, 68);
    }
  }

  const midUrl = level?.layers.midUrl;
  const midImg = assets?.getImage(midUrl ?? undefined) ?? null;
  if (midUrl !== null) {
    if (midImg) {
      drawTiledLayer(ctx, midImg, cameraX, 0.65, 0, minY);
    } else {
      const midOffset = -(cameraX * 0.65) % 128;
      for (let x = midOffset - 128; x < VIRTUAL_WIDTH + 128; x += 128) {
        const bx = Math.round(x);
        ctx.fillStyle = p.midBuilding;
        ctx.fillRect(bx, 74, 120, 52);
        ctx.fillStyle = p.midTrim;
        ctx.fillRect(bx, 70, 120, 6);

        ctx.fillStyle = p.midWindow;
        ctx.fillRect(bx + 12, 86, 22, 16);
        ctx.fillRect(bx + 48, 86, 22, 16);
        ctx.fillRect(bx + 84, 86, 22, 16);

        ctx.fillStyle = p.midDoor;
        ctx.fillRect(bx + 44, 108, 30, 18);
        ctx.fillStyle = p.midAwning;
        ctx.fillRect(bx + 40, 105, 38, 5);
      }
    }
  }

  const groundImg = assets?.getImage(level?.layers.groundUrl) ?? null;
  if (groundImg) {
    const groundY = fullHeightGround ? 0 : 124;
    drawTiledLayer(ctx, groundImg, cameraX, 1, groundY, VIRTUAL_HEIGHT - groundY);
  } else {
    ctx.fillStyle = p.sidewalk;
    ctx.fillRect(0, 124, VIRTUAL_WIDTH, 14);
    ctx.fillStyle = p.curb;
    ctx.fillRect(0, 136, VIRTUAL_WIDTH, 4);

    ctx.fillStyle = p.street;
    ctx.fillRect(0, minY + 4, VIRTUAL_WIDTH, VIRTUAL_HEIGHT - minY - 4);

    const laneOffset = -cameraX % 40;
    ctx.fillStyle = p.laneStripe;
    for (let x = laneOffset - 40; x < VIRTUAL_WIDTH + 40; x += 40) {
      ctx.fillRect(Math.round(x), 174, 22, 3);
    }

    ctx.fillStyle = p.foregroundCurb;
    ctx.fillRect(0, maxY + 2, VIRTUAL_WIDTH, VIRTUAL_HEIGHT - maxY - 2);
  }
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  level: LevelDef | null,
  assets: AssetStore | undefined,
): void {
  drawStageLayers(ctx, {
    level,
    cameraX: state.cameraX,
    playfield: state.playfield,
    assets,
  });
}

function drawShadow(ctx: CanvasRenderingContext2D, screenX: number, y: number, z: number): void {
  const scale = Math.max(0.45, 1 - z / 120);
  const rx = Math.round(11 * scale);
  const ry = Math.max(2, Math.round(4 * scale));

  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.beginPath();
  ctx.ellipse(screenX, Math.round(y), rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  player: Player,
  cameraX: number,
  def: CharacterDef | null,
  assets: AssetStore | undefined,
): void {
  const screenX = Math.round(player.x - cameraX);
  const footY = Math.round(player.y - player.z);

  drawShadow(ctx, screenX, player.y, player.z);

  if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 18) % 2 === 0) {
    return;
  }

  // Use delivered sprite sheet if loaded
  const sheet = def ? assets?.getImage(def.sprite.sheetUrl) : null;
  const animMap = def ? getAnimationMap(def.sprite.animationMap) : undefined;
  if (def && sheet && animMap) {
    const elapsed =
      player.state === 'idle' || player.state === 'walk' ? player.animTime : player.stateTimer;
    const frame = resolveSpriteFrame(animMap, player.state, elapsed);
    drawSpriteFrame(ctx, sheet, frame, def.sprite, screenX, footY, player.facing);
    return;
  }

  const palette = def?.fallbackPalette ?? {
    torso: '#f2c12e',
    legs: '#294e87',
    skin: '#f0c29e',
    accent: '#e63946',
  };

  const bob = player.state === 'walk' ? Math.round(Math.sin(player.animTime * 16) * 1.5) : 0;
  const f = player.facing;

  ctx.fillStyle = palette.legs;
  ctx.fillRect(screenX - 6, footY - 12, 5, 12);
  ctx.fillRect(screenX + 1, footY - 12, 5, 12);

  ctx.fillStyle = player.state === 'hurt' ? '#ffffff' : palette.torso;
  ctx.fillRect(screenX - 8, footY - 26 + bob, 16, 15);

  ctx.fillStyle = player.state === 'hurt' ? '#ffffff' : palette.skin;
  ctx.fillRect(screenX - 6, footY - 36 + bob, 12, 10);

  ctx.fillStyle = palette.accent;
  ctx.fillRect(screenX - 7, footY - 34 + bob, 14, 3);
  ctx.fillRect(screenX - f * 11, footY - 33 + bob, 5, 2);

  ctx.fillStyle = '#1b1d22';
  ctx.fillRect(screenX + (f === 1 ? 2 : -4), footY - 31 + bob, 2, 2);

  if (player.state === 'attack') {
    const punchX = f === 1 ? screenX + 8 : screenX - 28;
    ctx.fillStyle = palette.torso;
    ctx.fillRect(punchX, footY - 24 + bob, 14, 6);
    ctx.fillStyle = '#ff6b35';
    ctx.fillRect(f === 1 ? punchX + 12 : punchX - 4, footY - 26 + bob, 8, 10);
  }
}

/** Draw the magical wave independently of the character's sprite sheet. */
function drawPlayerWave(
  ctx: CanvasRenderingContext2D,
  player: Player,
  cameraX: number,
  def: CharacterDef | null,
): void {
  if (def?.primaryAttack.targeting !== 'first-in-line' || player.state !== 'attack') return;
  const attack = def.primaryAttack;
  if (player.stateTimer < attack.activeStart || player.stateTimer > attack.duration) return;

  const progress =
    (player.stateTimer - attack.activeStart) / (attack.duration - attack.activeStart);
  const startX = player.x - cameraX + player.facing * (def.body.width / 2);
  const centerY = Math.round(player.y - player.z - 19);
  ctx.save();
  ctx.strokeStyle = '#65d9eb';
  ctx.lineWidth = 2;
  ctx.globalAlpha = 1 - progress * 0.6;
  for (let i = 0; i < 3; i++) {
    const distance = attack.rangeX * Math.max(0, progress - i * 0.12);
    const x = Math.round(startX + player.facing * distance);
    const radius = 5 + i * 3;
    ctx.beginPath();
    ctx.moveTo(x - player.facing * 4, centerY - radius);
    ctx.quadraticCurveTo(x + player.facing * 4, centerY, x - player.facing * 4, centerY + radius);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEnemy(
  ctx: CanvasRenderingContext2D,
  enemy: Enemy,
  cameraX: number,
  def: EnemyDef | null,
  assets: AssetStore | undefined,
): void {
  const screenX = Math.round(enemy.x - cameraX);
  const footY = Math.round(enemy.y - enemy.z);

  const sheet = def ? assets?.getImage(def.sprite.sheetUrl) : null;
  const animMap = def ? getAnimationMap(def.sprite.animationMap) : undefined;
  const palette = def?.fallbackPalette ?? {
    torso: '#9b3fbf',
    legs: '#2d2d3a',
    skin: '#d6b097',
    accent: '#141418',
  };

  if (enemy.state === 'defeated') {
    if (def && sheet && animMap) {
      const frame = resolveSpriteFrame(animMap, 'defeated', enemy.stateTimer);
      drawSpriteFrame(ctx, sheet, frame, def.sprite, screenX, Math.round(enemy.y), enemy.facing);
      return;
    }
    ctx.save();
    ctx.translate(screenX, Math.round(enemy.y));
    ctx.rotate(enemy.facing === 1 ? Math.PI / 2 : -Math.PI / 2);
    ctx.fillStyle = palette.legs;
    ctx.fillRect(-6, -12, 5, 12);
    ctx.fillRect(1, -12, 5, 12);
    ctx.fillStyle = palette.torso;
    ctx.fillRect(-8, -26, 16, 15);
    ctx.fillStyle = palette.skin;
    ctx.fillRect(-6, -36, 12, 10);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(-7, -34, 14, 3);
    ctx.restore();
    return;
  }

  drawShadow(ctx, screenX, enemy.y, enemy.z);

  if (def && sheet && animMap) {
    const elapsed =
      enemy.state === 'idle' || enemy.state === 'walk' ? enemy.animTime : enemy.stateTimer;
    const frame = resolveSpriteFrame(animMap, enemy.state, elapsed);
    drawSpriteFrame(ctx, sheet, frame, def.sprite, screenX, footY, enemy.facing);
  } else {
    const bob = enemy.state === 'walk' ? Math.round(Math.sin(enemy.animTime * 12) * 1.2) : 0;
    const f = enemy.facing;

    ctx.fillStyle = palette.legs;
    ctx.fillRect(screenX - 6, footY - 12, 5, 12);
    ctx.fillRect(screenX + 1, footY - 12, 5, 12);

    ctx.fillStyle = enemy.state === 'hurt' ? '#ffffff' : palette.torso;
    ctx.fillRect(screenX - 8, footY - 26 + bob, 16, 15);

    ctx.fillStyle = enemy.state === 'hurt' ? '#ffffff' : palette.skin;
    ctx.fillRect(screenX - 6, footY - 36 + bob, 12, 10);

    ctx.fillStyle = palette.accent;
    ctx.fillRect(screenX + (f === 1 ? -1 : -5), footY - 32 + bob, 6, 3);

    if (enemy.state === 'attack') {
      const punchX = f === 1 ? screenX + 8 : screenX - 24;
      ctx.fillStyle = '#ff595e';
      ctx.fillRect(punchX, footY - 24 + bob, 16, 6);
    }
  }

  if (enemy.hp < enemy.maxHp) {
    const ratio = enemy.hp / enemy.maxHp;
    const scale = def?.sprite.renderScale ?? 1;
    const barY = footY - Math.round(43 * scale);
    ctx.fillStyle = '#141418';
    ctx.fillRect(screenX - 11, barY, 22, 4);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(screenX - 10, barY + 1, Math.round(20 * ratio), 2);
  }
}

function drawEnemyProjectile(
  ctx: CanvasRenderingContext2D,
  proj: EnemyProjectile,
  cameraX: number,
): void {
  const screenX = Math.round(proj.x - cameraX);
  const centerY = Math.round(proj.y - proj.z - proj.radius);
  const r = proj.radius;

  // Ground contact shadow shrinking as the ball bounces upward.
  const shadowScale = Math.max(0.4, 1 - proj.z / 80);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(screenX, Math.round(proj.y), Math.round(r * shadowScale), 2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Placeholder soccer ball: crisp white circle, black outline, spinning patches.
  ctx.save();
  ctx.translate(screenX, centerY);
  ctx.rotate(proj.spin);

  ctx.fillStyle = '#f8f9fa';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#141418';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Center pentagon patch + outer seam accents
  ctx.fillStyle = '#141418';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(2, r * 0.38), 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 4; i += 1) {
    const angle = (i * Math.PI) / 2;
    ctx.fillRect(
      Math.round(Math.cos(angle) * (r * 0.72)) - 1,
      Math.round(Math.sin(angle) * (r * 0.72)) - 1,
      2,
      2,
    );
  }

  ctx.restore();
}

function drawBoxOverlay(
  ctx: CanvasRenderingContext2D,
  box: Box2D5,
  cameraX: number,
  color: string,
): void {
  const left = Math.round(box.x - box.width / 2 - cameraX);
  const top = Math.round(box.y - box.z - box.height);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.strokeRect(left + 0.5, top + 0.5, box.width, box.height);
}

function drawEnemyTypeLabel(
  ctx: CanvasRenderingContext2D,
  enemy: Enemy,
  name: string,
  cameraX: number,
): void {
  const x = Math.round(enemy.x - cameraX);
  const y = Math.round(enemy.y - enemy.z + 9);

  ctx.save();
  ctx.font = 'bold 6px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const width = ctx.measureText(name).width;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
  ctx.fillRect(x - width / 2 - 2, y - 4, width + 4, 8);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(name, x, y);
  ctx.restore();
}

function drawPausedOverlay(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
  ctx.fillStyle = '#f2c12e';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIRTUAL_WIDTH / 2, VIRTUAL_HEIGHT / 2);
  ctx.textAlign = 'left';
}

function drawHud(
  ctx: CanvasRenderingContext2D,
  state: BrawlerGameState,
  characterDef: CharacterDef | null,
  levelDef: LevelDef | null,
): void {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.fillRect(8, 8, 124, 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 7px monospace';
  ctx.fillText(characterDef ? characterDef.displayName.slice(0, 3).toUpperCase() : 'P1', 12, 16);

  const hpRatio = state.player.hp / state.player.maxHp;
  ctx.fillStyle = '#3a1f2d';
  ctx.fillRect(28, 11, 98, 9);
  ctx.fillStyle = hpRatio > 0.35 ? '#35d07f' : '#ff4d4d';
  ctx.fillRect(28, 11, Math.round(98 * hpRatio), 9);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.fillRect(VIRTUAL_WIDTH - 96, 8, 88, 18);
  ctx.fillStyle = '#f2c12e';
  ctx.font = 'bold 8px monospace';
  ctx.fillText(`SCORE ${String(state.score).padStart(6, '0')}`, VIRTUAL_WIDTH - 90, 20);

  const remaining = state.enemies.filter(
    (enemy) => enemy.waveIndex === state.waveIndex && enemy.state !== 'defeated',
  ).length;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 7px monospace';
  const stageLabel = levelDef ? levelDef.displayName : 'STAGE 1';
  const waveStatus = state.awaitingWaveAdvance
    ? `WAVE ${state.waveIndex + 1}/${state.waveCount} CLEAR - MOVE RIGHT`
    : `WAVE ${state.waveIndex + 1}/${state.waveCount}  FOES ${remaining}`;
  ctx.fillText(`${stageLabel.toUpperCase()}  ${waveStatus}`, 12, 34);

  if (state.paused) {
    drawPausedOverlay(ctx);
  } else if (state.player.state === 'defeated') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
    ctx.fillStyle = '#ff4d4d';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('GAME OVER', VIRTUAL_WIDTH / 2, VIRTUAL_HEIGHT / 2 - 6);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 7px monospace';
    ctx.fillText('REFRESH TO RETRY', VIRTUAL_WIDTH / 2, VIRTUAL_HEIGHT / 2 + 12);
    ctx.textAlign = 'left';
  } else if (remaining === 0 && state.waveIndex === state.waveCount - 1) {
    ctx.fillStyle = '#35d07f';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('STAGE CLEAR!', VIRTUAL_WIDTH / 2, 56);
    ctx.textAlign = 'left';
  }
}

/** Placeholder-art colors for the paper route stage (Canvas primitives only). */
const DELIVERY_FAR_COLOR = '#e8a33d';
const DELIVERY_NEAR_COLOR = '#5aa9e6';
const DELIVERY_FAR_STRIPE = 'rgba(232, 163, 61, 0.18)';
const DELIVERY_NEAR_STRIPE = 'rgba(90, 169, 230, 0.18)';
const DELIVERY_FAR_STRIPE_DONE = 'rgba(232, 163, 61, 0.07)';
const DELIVERY_NEAR_STRIPE_DONE = 'rgba(90, 169, 230, 0.07)';
const DELIVERY_DONE_COLOR = '#35d07f';
const DELIVERY_PAPER_COLOR = '#ffffff';
/** Rival e-bike frame: dark red, distinct from the player's grey frame. */
const RIVAL_FRAME_COLOR = '#6e2727';
/** Rival delivery bag: bright red, distinct from the player's yellow bag. */
const RIVAL_BAG_COLOR = '#e84848';
/** Contested target marker: neutral grey, owned by neither rider. */
const CONTESTED_MARKER_COLOR = '#8d939c';

/** Vehicles riding with the rider (+1 direction) get the amber tone. */
const TRAFFIC_WITH_RIDER_COLOR = '#e8c14d';
/** Vehicles riding against the rider (-1 direction) get the red warning tone. */
const TRAFFIC_AGAINST_RIDER_COLOR = '#e04a4a';
/** Blink of the rider after a traffic collision (visible slowdown state). */
const DELIVERY_COLLISION_FLASH = 'rgba(255, 77, 77, 0.45)';

/**
 * One mailbox target: a small building block anchored to its lane, with a
 * DISTINCT silhouette per side (far = amber gabled house "F" on the far
 * sidewalk, near = blue flat-roof house with an awning "N" on the near
 * sidewalk). Open targets are dim with a white outline; delivered targets
 * turn solid, light their windows, and grow a bright marker colored by
 * who owns the delivery (green = player, red = rival, grey = contested),
 * so a tester sees at a glance who owns each building.
 */
function drawDeliveryTarget(
  ctx: CanvasRenderingContext2D,
  target: DeliveryTarget,
  playfield: DeliveryGameState['playfield'],
  cameraX: number,
  showMarkerOnly: boolean,
  assets: AssetStore | undefined,
): void {
  const delivered = target.owner !== 'open';
  const screenX = Math.round(target.x - cameraX);
  const far = target.side === 'far';
  const color = far ? DELIVERY_FAR_COLOR : DELIVERY_NEAR_COLOR;
  const baseY = far ? Math.round(playfield.minY) : Math.round(playfield.maxY);
  const mailbox = assets?.getImage(MAILBOX_SPRITE_URLS[target.side]);
  if (mailbox) {
    const height = far ? 34 : 38;
    const width = Math.round((height * mailbox.width) / mailbox.height);
    ctx.drawImage(mailbox, screenX - Math.round(width / 2), baseY - height, width, height);
    if (delivered) {
      ctx.fillStyle =
        target.owner === 'rival'
          ? RIVAL_BAG_COLOR
          : target.owner === 'contested'
            ? CONTESTED_MARKER_COLOR
            : DELIVERY_DONE_COLOR;
      ctx.beginPath();
      ctx.arc(screenX, baseY - height - 3, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (showMarkerOnly) {
    // Keep the painted houses visible while retaining the delivery side and owner cues.
    ctx.fillStyle = delivered
      ? target.owner === 'rival'
        ? RIVAL_BAG_COLOR
        : target.owner === 'contested'
          ? CONTESTED_MARKER_COLOR
          : DELIVERY_DONE_COLOR
      : color;
    ctx.fillRect(screenX - 5, baseY - 11, 10, 10);
    ctx.fillStyle = '#101820';
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(delivered ? '+' : far ? 'F' : 'N', screenX, baseY - 3);
    ctx.textAlign = 'left';
    return;
  }

  // House body (16 wide, 24 tall) sitting on its sidewalk line.
  const bodyTop = baseY - 24;
  ctx.fillStyle = delivered ? color : 'rgba(20, 22, 30, 0.72)';
  ctx.fillRect(screenX - 8, bodyTop, 16, 24);

  // Distinct roof: far gets a triangle gable, near gets a flat cap + awning.
  if (far) {
    ctx.beginPath();
    ctx.moveTo(screenX - 10, bodyTop);
    ctx.lineTo(screenX, bodyTop - 9);
    ctx.lineTo(screenX + 10, bodyTop);
    ctx.closePath();
    ctx.fillStyle = delivered ? color : 'rgba(20, 22, 30, 0.72)';
    ctx.fill();
  } else {
    ctx.fillStyle = delivered ? color : 'rgba(20, 22, 30, 0.72)';
    ctx.fillRect(screenX - 10, bodyTop - 4, 20, 4);
    if (delivered) {
      ctx.fillStyle = '#d97b4a';
      ctx.fillRect(screenX - 10, bodyTop + 2, 20, 3);
    }
  }

  if (delivered) {
    // Lit windows + door.
    ctx.fillStyle = '#ffd97a';
    ctx.fillRect(screenX - 5, bodyTop + 4, 4, 5);
    ctx.fillRect(screenX + 1, bodyTop + 4, 4, 5);
    ctx.fillStyle = '#3f5d7a';
    ctx.fillRect(screenX - 3, baseY - 9, 6, 9);
    // Bright marker floating above the roof, colored by owner.
    ctx.fillStyle =
      target.owner === 'rival'
        ? RIVAL_BAG_COLOR
        : target.owner === 'contested'
          ? CONTESTED_MARKER_COLOR
          : DELIVERY_DONE_COLOR;
    ctx.beginPath();
    ctx.arc(screenX, bodyTop - (far ? 14 : 10), 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#08130c';
    ctx.fillRect(screenX - 3, bodyTop - (far ? 15 : 11), 6, 2);
    ctx.fillRect(screenX + 0.5, bodyTop - (far ? 15 : 11), 2, 4);
  } else {
    // Open target: white outline + side letter so the side is readable.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1;
    ctx.strokeRect(screenX - 8.5, bodyTop - 0.5, 17, 25);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(far ? 'F' : 'N', screenX, bodyTop + 10);
    ctx.textAlign = 'left';
  }
}

/**
 * Road stripe marking where a rider must be to deliver to `target`: the
 * target's lane band across its horizontal delivery window, in the side's
 * color. Delivered targets dim their stripe (the lane no longer matters).
 */
function drawDeliveryWindowStripe(
  ctx: CanvasRenderingContext2D,
  target: DeliveryTarget,
  playfield: DeliveryGameState['playfield'],
  cameraX: number,
  windowX: number,
): void {
  const band = laneBandForSide(playfield, target.side);
  const left = Math.round(target.x - windowX - cameraX);
  const width = Math.round(windowX * 2);
  const done = target.owner !== 'open';
  ctx.fillStyle =
    target.side === 'far'
      ? done
        ? DELIVERY_FAR_STRIPE_DONE
        : DELIVERY_FAR_STRIPE
      : done
        ? DELIVERY_NEAR_STRIPE_DONE
        : DELIVERY_NEAR_STRIPE;
  ctx.fillRect(left, Math.round(band.min), width, Math.round(band.max - band.min));
}

/** Draw one paper in flight, with a primitive fallback while its sprite loads. */
function drawDeliveryPaper(
  ctx: CanvasRenderingContext2D,
  paper: DeliveryGameState['delivery']['papers'][number],
  cameraX: number,
  assets: AssetStore | undefined,
): void {
  const screenX = Math.round(paper.x - cameraX);
  const screenY = Math.round(paper.y - paper.z);
  const image = assets?.getImage(NEWSPAPER_SPRITE_URL);
  if (image) {
    ctx.drawImage(image, screenX - 8, screenY - 10, 16, 13);
    return;
  }
  ctx.fillStyle = DELIVERY_PAPER_COLOR;
  ctx.fillRect(screenX - 2, screenY - 5, 5, 4);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(screenX - 2, screenY - 2, 5, 1);
}

/**
 * Draw the sedan at display scale. When its sprite
 * is unavailable, use the directional placeholder vehicle.
 */
function drawDeliveryTraffic(
  ctx: CanvasRenderingContext2D,
  actor: TrafficActor,
  cameraX: number,
  assets: AssetStore | undefined,
): void {
  const screenX = Math.round(actor.x - cameraX);
  const screenY = Math.round(actor.y);
  const half = Math.round(TRAFFIC_VEHICLE_LENGTH_X / 2);
  const depth = Math.round(TRAFFIC_VEHICLE_DEPTH_Y);
  const sedan = assets?.getImage(TRAFFIC_COLOR_URLS[actor.color]);
  if (sedan) {
    // Display the full-resolution artwork at a height greater than the rider.
    const width = 76;
    const height = Math.round((width * sedan.height) / sedan.width);
    ctx.save();
    ctx.translate(screenX, screenY + Math.round(depth / 2));
    ctx.scale(actor.direction, 1);
    ctx.drawImage(sedan, -width / 2, -height, width, height);
    ctx.restore();
    return;
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(screenX - half + 2, screenY - depth / 2 + 2, half * 2, depth);

  ctx.fillStyle = actor.direction === 1 ? TRAFFIC_WITH_RIDER_COLOR : TRAFFIC_AGAINST_RIDER_COLOR;
  ctx.beginPath();
  ctx.roundRect(screenX - half, screenY - depth / 2, half * 2, depth, 4);
  ctx.fill();

  ctx.fillStyle = 'rgba(10, 12, 18, 0.5)';
  ctx.fillRect(screenX - 6, screenY - depth / 2 + 2, 12, depth - 4);

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  if (actor.direction === 1) {
    ctx.moveTo(screenX + half - 5, screenY);
    ctx.lineTo(screenX + half - 10, screenY - 4);
    ctx.lineTo(screenX + half - 10, screenY + 4);
  } else {
    ctx.moveTo(screenX - half + 5, screenY);
    ctx.lineTo(screenX - half + 10, screenY - 4);
    ctx.lineTo(screenX - half + 10, screenY + 4);
  }
  ctx.closePath();
  ctx.fill();
}

/**
 * Checkered finish line across the road at `finishX`: two columns of
 * alternating light/dark cells plus a FINISH label. Read-only.
 */
/**
 * Rival rider on an e-bike (race stages): same placeholder rig as the
 * player — two dark wheels, a frame, a bag, hopping with z — but with a
 * dark-red frame and a bright-red bag so a first-time tester can tell the
 * two riders apart at a glance. Read-only: reads the rival's x/y/z only.
 */
function drawRivalBike(
  ctx: CanvasRenderingContext2D,
  rival: RivalRider,
  cameraX: number,
  def: CharacterDef | null,
  assets: AssetStore | undefined,
): void {
  const screenX = Math.round(rival.x - cameraX);
  const footY = Math.round(rival.y - rival.z);
  const sheet = def ? assets?.getImage(def.sprite.sheetUrl) : null;
  const map = def ? getAnimationMap(def.sprite.animationMap) : undefined;
  ctx.save();
  ctx.translate(screenX, footY);
  ctx.scale(0.75, 0.75);
  ctx.translate(-screenX, -footY);
  if (def && sheet && map && def.includesDeliveryVehicle) {
    const frame = resolveSpriteFrame(map, rival.state, rival.animTime);
    drawSpriteFrame(ctx, sheet, frame, def.sprite, screenX, footY, rival.facing);
    ctx.restore();
    return;
  }

  drawShadow(ctx, screenX, rival.y, rival.z);

  ctx.fillStyle = '#1b1d22';
  ctx.beginPath();
  ctx.ellipse(screenX - 12, footY - 4, 6, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(screenX + 12, footY - 4, 6, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = RIVAL_FRAME_COLOR;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(screenX - 12, footY - 4);
  ctx.lineTo(screenX - 2, footY - 13);
  ctx.lineTo(screenX + 8, footY - 13);
  ctx.lineTo(screenX + 12, footY - 4);
  ctx.stroke();

  ctx.fillStyle = RIVAL_BAG_COLOR;
  ctx.fillRect(screenX - 18, footY - 20, 8, 8);
  ctx.restore();
}

function drawFinishLine(
  ctx: CanvasRenderingContext2D,
  finishX: number,
  playfield: DeliveryGameState['playfield'],
  cameraX: number,
): void {
  const screenX = Math.round(finishX - cameraX);
  const cell = 4;
  const row = 8;
  for (let i = 0; i * row < playfield.maxY - playfield.minY; i += 1) {
    const y = Math.round(playfield.minY + i * row);
    ctx.fillStyle = i % 2 === 0 ? '#f5f2ea' : '#14161c';
    ctx.fillRect(screenX - cell, y, cell, row);
    ctx.fillStyle = i % 2 === 0 ? '#14161c' : '#f5f2ea';
    ctx.fillRect(screenX, y, cell, row);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '6px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('FINISH', screenX, Math.round(playfield.minY) - 4);
  ctx.textAlign = 'left';
}

/**
 * Delivery-stage rendering (placeholder Canvas-primitive art): delivery
 * window stripes and mailbox buildings on both sidewalks, placeholder
 * traffic vehicles in their lanes, the checkered finish line, the rider
 * on an e-bike (two dark wheels, a frame, a bright delivery bag, with a
 * red blink while the traffic slowdown is active), and papers in flight.
 * On race stages the rival rider draws as a red-framed e-bike, Y-sorted
 * against the player. Draw order keeps the far sidewalk behind the rider
 * and the near sidewalk in front; vehicles (and the rival) are Y-sorted
 * against the rider, and the near-lane vehicles draw after the near
 * buildings so a colliding car stays readable instead of being hidden
 * behind a storefront. Read-only.
 */
function drawDeliveryStage(
  ctx: CanvasRenderingContext2D,
  state: DeliveryGameState,
  playerDef: CharacterDef | null,
  assets: AssetStore | undefined,
  windowX: number,
  hasBackgroundArt: boolean,
  content: GameContent | undefined,
): void {
  const { targets, papers, traffic, finishX, slowdownTimer } = state.delivery;
  const playfield = state.playfield;
  const player = state.player;

  // Vehicles are Y-sorted against the rider; far-lane vehicles always sit
  // behind, near-lane vehicles always in front (drawn after the near
  // buildings below so a colliding car stays readable).
  const drawVehicle = (actor: TrafficActor) =>
    drawDeliveryTraffic(ctx, actor, state.cameraX, assets);

  // Far side first (behind the rider): window stripes, then buildings.
  for (const target of targets) {
    if (target.side === 'far')
      drawDeliveryWindowStripe(ctx, target, playfield, state.cameraX, windowX);
  }
  for (const target of targets) {
    if (target.side === 'far')
      drawDeliveryTarget(ctx, target, playfield, state.cameraX, hasBackgroundArt, assets);
  }

  // Finish line across the road, in front of the rider.
  if (finishX !== undefined) {
    drawFinishLine(ctx, finishX, playfield, state.cameraX);
  }

  for (const actor of traffic) {
    if (actor.lane === 'far') drawVehicle(actor);
  }
  for (const actor of traffic) {
    if (actor.lane === 'mid' && actor.y <= player.y) drawVehicle(actor);
  }

  // Race stages: the rival is Y-sorted against the player like vehicles —
  // behind the player when it is in a farther lane (or level depth).
  const rival = state.delivery.rivals[0];
  const rivalDef = rival?.characterId ? (content?.characters[rival.characterId] ?? null) : null;
  if (rival && rival.y <= player.y) drawRivalBike(ctx, rival, state.cameraX, rivalDef, assets);

  // The rider on the e-bike: wheels, frame, bag — the rig hops with z.
  const screenX = Math.round(player.x - state.cameraX);
  const footY = Math.round(player.y - player.z);

  // Scale the delivery rider and bike together around their ground anchor.
  ctx.save();
  ctx.translate(screenX, footY);
  ctx.scale(0.75, 0.75);
  ctx.translate(-screenX, -footY);

  // Some riders have their vehicle baked into the character sheet.
  const hasVehicleSprite =
    playerDef?.includesDeliveryVehicle && !!assets?.getImage(playerDef.sprite.sheetUrl);
  if (!hasVehicleSprite) {
    drawShadow(ctx, screenX, player.y, player.z);

    ctx.fillStyle = '#1b1d22';
    ctx.beginPath();
    ctx.ellipse(screenX - 12, footY - 4, 6, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(screenX + 12, footY - 4, 6, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#4a5058';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(screenX - 12, footY - 4);
    ctx.lineTo(screenX - 2, footY - 13);
    ctx.lineTo(screenX + 8, footY - 13);
    ctx.lineTo(screenX + 12, footY - 4);
    ctx.stroke();

    ctx.fillStyle = '#f2c12e';
    ctx.fillRect(screenX - 18, footY - 20, 8, 8);
  }

  drawPlayer(ctx, player, state.cameraX, playerDef, assets);
  ctx.restore();

  // Visible traffic-collision feedback: the rider blinks while the
  // slowdown is active (derived from state, never written).
  if (slowdownTimer > 0 && Math.floor(state.tick / 4) % 2 === 0) {
    ctx.fillStyle = DELIVERY_COLLISION_FLASH;
    ctx.beginPath();
    ctx.ellipse(screenX, footY - 10, 22, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // The rival in a nearer lane draws in front of the player (and in front
  // of the slowdown flash), but behind the airborne papers.
  if (rival && rival.y > player.y) drawRivalBike(ctx, rival, state.cameraX, rivalDef, assets);

  // Papers are airborne, so they render in front of the rider.
  for (const paper of papers) {
    drawDeliveryPaper(ctx, paper, state.cameraX, assets);
  }

  // Near side (in front of the rider): window stripes, then buildings.
  for (const target of targets) {
    if (target.side === 'near') {
      drawDeliveryWindowStripe(ctx, target, playfield, state.cameraX, windowX);
    }
  }
  for (const target of targets) {
    if (target.side === 'near')
      drawDeliveryTarget(ctx, target, playfield, state.cameraX, hasBackgroundArt, assets);
  }

  for (const actor of traffic) {
    if (actor.lane === 'mid' && actor.y > player.y) drawVehicle(actor);
  }
  for (const actor of traffic) {
    if (actor.lane === 'near') drawVehicle(actor);
  }
}

/**
 * Delivery HUD: stage name, the delivery line — "DELIVERIES n / total" on
 * route stages, "YOU n / RIVAL m" on race stages — the countdown (red in
 * the final five seconds; race stages have no timer), a control hint, and
 * the terminal result text (ROUTE COMPLETE / TIME UP / YOU WIN! / TIE! /
 * RIVAL WINS!) once the stage ends. Pausing shares the brawler overlay.
 */
function drawDeliveryHud(
  ctx: CanvasRenderingContext2D,
  state: DeliveryGameState,
  levelDef: LevelDef | null,
): void {
  const delivery = state.delivery;
  const total = delivery.targets.length;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.fillRect(8, 8, 156, 22);
  ctx.fillStyle = '#f2c12e';
  ctx.font = 'bold 8px monospace';
  const stageLabel = levelDef ? levelDef.displayName : 'DELIVERY STAGE';
  ctx.fillText(stageLabel.toUpperCase(), 12, 16);
  ctx.fillStyle = delivery.playerDeliveries > 0 ? DELIVERY_DONE_COLOR : '#ffffff';
  ctx.font = 'bold 7px monospace';
  if (delivery.rivals.length > 0) {
    // Race stages score the two riders against each other, not against the
    // building count.
    ctx.fillText(`YOU ${delivery.playerDeliveries} / RIVAL ${delivery.rivalDeliveries}`, 12, 26);
  } else {
    ctx.fillText(`DELIVERIES ${delivery.playerDeliveries} / ${total}`, 12, 26);
  }

  if (delivery.timerSeconds !== undefined) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(VIRTUAL_WIDTH - 96, 8, 88, 18);
    ctx.fillStyle = delivery.timerSeconds <= 5 ? '#ff4d4d' : '#ffffff';
    ctx.font = 'bold 8px monospace';
    ctx.fillText(`TIME ${delivery.timerSeconds.toFixed(1)}s`, VIRTUAL_WIDTH - 90, 20);
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.font = '6px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('Z: THROW   UP/DOWN: LANE   SPACE: HOP', VIRTUAL_WIDTH / 2, VIRTUAL_HEIGHT - 6);
  ctx.textAlign = 'left';

  const outcome = delivery.outcome;
  if (outcome) {
    ctx.textAlign = 'center';
    if (outcome.kind === 'completed') {
      ctx.fillStyle = DELIVERY_DONE_COLOR;
      ctx.font = 'bold 12px monospace';
      ctx.fillText('ROUTE COMPLETE!', VIRTUAL_WIDTH / 2, 52);
      // Show the deliveries made and whether every target was reached.
      const done = delivery.playerDeliveries ?? 0;
      const allReached = total > 0 && done >= total;
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 7px monospace';
      ctx.fillText(
        `DELIVERIES ${done} / ${total}${allReached ? '  -  ALL ROUTES HIT' : ''}`,
        VIRTUAL_WIDTH / 2,
        64,
      );
    } else if (outcome.kind === 'timed-out') {
      ctx.fillStyle = '#ff4d4d';
      ctx.font = 'bold 12px monospace';
      ctx.fillText('TIME UP!', VIRTUAL_WIDTH / 2, 52);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 7px monospace';
      ctx.fillText(`DELIVERIES ${outcome.playerDeliveries} / ${total}`, VIRTUAL_WIDTH / 2, 64);
    } else if (outcome.kind === 'race') {
      // Race result (mirrors the stage-won screen titles): the full result
      // screen follows on the next frame, so this is a one-tick summary.
      ctx.fillStyle =
        outcome.result === 'win'
          ? DELIVERY_DONE_COLOR
          : outcome.result === 'rival-wins'
            ? '#ff4d4d'
            : '#ffffff';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(
        outcome.result === 'win' ? 'YOU WIN!' : outcome.result === 'tie' ? 'TIE!' : 'RIVAL WINS!',
        VIRTUAL_WIDTH / 2,
        52,
      );
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 7px monospace';
      ctx.fillText(
        `DELIVERIES YOU ${outcome.playerDeliveries} / RIVAL ${outcome.rivalDeliveries}`,
        VIRTUAL_WIDTH / 2,
        64,
      );
    }
    ctx.textAlign = 'left';
  }

  if (state.paused) {
    drawPausedOverlay(ctx);
  }
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  options: RenderOptions,
): void {
  ctx.imageSmoothingEnabled = false;

  const content = options.content;
  const assets = options.assets;
  const levelDef = content ? getLevelDef(content, state.levelId) : null;
  const playerDef = content ? getCharacterDef(content, state.player.characterId) : null;

  const shakeX =
    state.shakeTimer > 0 ? Math.round((Math.random() - 0.5) * 2 * state.shakeIntensity) : 0;
  const shakeY =
    state.shakeTimer > 0 ? Math.round((Math.random() - 0.5) * 2 * state.shakeIntensity) : 0;

  ctx.save();
  ctx.translate(shakeX, shakeY);

  drawBackground(ctx, state, levelDef, assets);
  drawBackgroundWalkers(ctx, state, levelDef, assets);

  if (state.mode === 'brawler') {
    const actors: RenderActor[] = [
      { kind: 'player', y: state.player.y, data: state.player },
      ...state.enemies.map((enemy) => ({ kind: 'enemy' as const, y: enemy.y, data: enemy })),
      ...state.healthCrates.map((crate) => ({ kind: 'crate' as const, y: crate.y, data: crate })),
    ];

    actors.sort((a, b) => a.y - b.y);

    for (const actor of actors) {
      if (actor.kind === 'player') {
        drawPlayer(ctx, actor.data, state.cameraX, playerDef, assets);
      } else if (actor.kind === 'enemy') {
        const enemyDef = content ? getEnemyDef(content, actor.data.kind) : null;
        drawEnemy(ctx, actor.data, state.cameraX, enemyDef, assets);
      } else {
        drawHealthCrate(ctx, actor.data, state.cameraX, assets);
      }
    }

    drawPlayerWave(ctx, state.player, state.cameraX, playerDef);

    for (const proj of state.projectiles) {
      drawEnemyProjectile(ctx, proj, state.cameraX);
    }

    if (options.showHitboxes) {
      drawBoxOverlay(
        ctx,
        getPlayerHurtBox(state.player, playerDef?.body),
        state.cameraX,
        '#00e5ff',
      );
      const pAtk = getPlayerAttackBox(state.player, playerDef?.body, playerDef?.primaryAttack);
      if (pAtk) drawBoxOverlay(ctx, pAtk, state.cameraX, '#ffea00');

      for (const proj of state.projectiles) {
        drawBoxOverlay(
          ctx,
          {
            x: proj.x,
            y: proj.y,
            z: proj.z,
            width: proj.radius * 2,
            height: proj.radius * 2,
            depth: proj.radius + 4,
          },
          state.cameraX,
          '#ffea00',
        );
      }

      for (const enemy of state.enemies) {
        if (enemy.state === 'defeated') continue;
        const enemyDef = content ? getEnemyDef(content, enemy.kind) : null;
        drawBoxOverlay(ctx, getEnemyHurtBox(enemy, enemyDef?.body), state.cameraX, '#ff595e');
        const eAtk = getEnemyAttackBox(enemy, enemyDef?.body, enemyDef?.primaryAttack);
        if (eAtk) drawBoxOverlay(ctx, eAtk, state.cameraX, '#ff9f1c');
        drawEnemyTypeLabel(ctx, enemy, enemyDef?.displayName ?? enemy.kind, state.cameraX);
      }
    }
  } else {
    const deliveryConfig = levelDef?.mode === 'delivery' ? levelDef.delivery : undefined;
    const hasBackgroundArt = !!assets?.getImage(levelDef?.layers.midUrl ?? undefined);
    drawDeliveryStage(
      ctx,
      state,
      playerDef,
      assets,
      deliveryConfig?.deliveryWindowX ?? 30,
      hasBackgroundArt,
      content,
    );
    if (options.showHitboxes) {
      const player = state.player;
      const x = Math.round(player.x - state.cameraX);
      const y = Math.round(player.y);
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#00e5ff';
      ctx.strokeRect(x - 10, y - 5, 20, 10);
      for (const actor of state.delivery.traffic) {
        const band = trafficHitBand(state.playfield, actor.lane);
        ctx.strokeStyle = '#ff595e';
        ctx.strokeRect(
          Math.round(actor.x - state.cameraX - TRAFFIC_VEHICLE_LENGTH_X / 2),
          Math.round(band.min),
          TRAFFIC_VEHICLE_LENGTH_X,
          Math.round(band.max - band.min),
        );
      }
    }
  }

  ctx.restore();

  if (state.mode === 'brawler') {
    drawHud(ctx, state, playerDef, levelDef);
  } else {
    drawDeliveryHud(ctx, state, levelDef);
  }
}
