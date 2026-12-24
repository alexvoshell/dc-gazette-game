import {
  getEnemyAttackBox,
  getEnemyHurtBox,
  getPlayerAttackBox,
  getPlayerHurtBox,
} from '../engine/combat';
import { PLAYFIELD, VIRTUAL_HEIGHT, VIRTUAL_WIDTH } from '../engine/constants';
import type { Box2D5, Enemy, GameState, Player } from '../engine/types';

export interface RenderOptions {
  showHitboxes: boolean;
}

type RenderActor =
  { kind: 'player'; y: number; data: Player } | { kind: 'enemy'; y: number; data: Enemy };

function drawBackground(ctx: CanvasRenderingContext2D, cameraX: number): void {
  // Dusk sky gradient in bold arcade colors
  const sky = ctx.createLinearGradient(0, 0, 0, PLAYFIELD.minY);
  sky.addColorStop(0, '#1c1842');
  sky.addColorStop(0.65, '#47285d');
  sky.addColorStop(1, '#c85a3b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIRTUAL_WIDTH, PLAYFIELD.minY);

  // Far parallax skyline
  const farOffset = -(cameraX * 0.25) % 80;
  ctx.fillStyle = '#261e4b';
  for (let x = farOffset - 80; x < VIRTUAL_WIDTH + 80; x += 80) {
    ctx.fillRect(Math.round(x), 56, 36, 76);
    ctx.fillRect(Math.round(x + 40), 42, 28, 90);
    ctx.fillRect(Math.round(x + 68), 64, 16, 68);
  }

  // Midground storefronts / brick wall
  const midOffset = -(cameraX * 0.65) % 128;
  for (let x = midOffset - 128; x < VIRTUAL_WIDTH + 128; x += 128) {
    const bx = Math.round(x);
    ctx.fillStyle = '#6f3e3b';
    ctx.fillRect(bx, 74, 120, 52);
    ctx.fillStyle = '#4e292b';
    ctx.fillRect(bx, 70, 120, 6);

    // Windows
    ctx.fillStyle = '#f2c96b';
    ctx.fillRect(bx + 12, 86, 22, 16);
    ctx.fillRect(bx + 48, 86, 22, 16);
    ctx.fillRect(bx + 84, 86, 22, 16);

    // Door / awning
    ctx.fillStyle = '#2b5f8e';
    ctx.fillRect(bx + 44, 108, 30, 18);
    ctx.fillStyle = '#d94d42';
    ctx.fillRect(bx + 40, 105, 38, 5);
  }

  // Sidewalk + curb
  ctx.fillStyle = '#9aa0a6';
  ctx.fillRect(0, 124, VIRTUAL_WIDTH, 14);
  ctx.fillStyle = '#676d74';
  ctx.fillRect(0, 136, VIRTUAL_WIDTH, 4);

  // Playable asphalt street
  ctx.fillStyle = '#3b3f47';
  ctx.fillRect(0, PLAYFIELD.minY + 4, VIRTUAL_WIDTH, VIRTUAL_HEIGHT - PLAYFIELD.minY - 4);

  // Dashed lane markings synced to camera
  const laneOffset = -cameraX % 40;
  ctx.fillStyle = '#e7c64d';
  for (let x = laneOffset - 40; x < VIRTUAL_WIDTH + 40; x += 40) {
    ctx.fillRect(Math.round(x), 174, 22, 3);
  }

  // Foreground curb line
  ctx.fillStyle = '#24272c';
  ctx.fillRect(0, PLAYFIELD.maxY + 2, VIRTUAL_WIDTH, VIRTUAL_HEIGHT - PLAYFIELD.maxY - 2);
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

function drawPlayer(ctx: CanvasRenderingContext2D, player: Player, cameraX: number): void {
  const screenX = Math.round(player.x - cameraX);
  const footY = Math.round(player.y - player.z);

  drawShadow(ctx, screenX, player.y, player.z);

  // Blink during invulnerability frames
  if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 18) % 2 === 0) {
    return;
  }

  const bob = player.state === 'walk' ? Math.round(Math.sin(player.animTime * 16) * 1.5) : 0;
  const f = player.facing;

  // Legs
  ctx.fillStyle = '#294e87';
  ctx.fillRect(screenX - 6, footY - 12, 5, 12);
  ctx.fillRect(screenX + 1, footY - 12, 5, 12);

  // Torso
  ctx.fillStyle = player.state === 'hurt' ? '#ffffff' : '#f2c12e';
  ctx.fillRect(screenX - 8, footY - 26 + bob, 16, 15);

  // Head
  ctx.fillStyle = player.state === 'hurt' ? '#ffffff' : '#f0c29e';
  ctx.fillRect(screenX - 6, footY - 36 + bob, 12, 10);

  // Headband (90s arcade hero flair)
  ctx.fillStyle = '#e63946';
  ctx.fillRect(screenX - 7, footY - 34 + bob, 14, 3);
  ctx.fillRect(screenX - f * 11, footY - 33 + bob, 5, 2);

  // Eye facing indicator
  ctx.fillStyle = '#1b1d22';
  ctx.fillRect(screenX + (f === 1 ? 2 : -4), footY - 31 + bob, 2, 2);

  // Punch / attack limb
  if (player.state === 'attack') {
    const punchX = f === 1 ? screenX + 8 : screenX - 28;
    ctx.fillStyle = '#f2c12e';
    ctx.fillRect(punchX, footY - 24 + bob, 14, 6);
    ctx.fillStyle = '#ff6b35';
    ctx.fillRect(f === 1 ? punchX + 12 : punchX - 4, footY - 26 + bob, 8, 10);
  }
}

function drawEnemy(ctx: CanvasRenderingContext2D, enemy: Enemy, cameraX: number): void {
  const screenX = Math.round(enemy.x - cameraX);
  const footY = Math.round(enemy.y - enemy.z);

  if (enemy.state === 'defeated') {
    ctx.fillStyle = 'rgba(130, 50, 140, 0.45)';
    ctx.fillRect(screenX - 14, Math.round(enemy.y) - 6, 28, 6);
    return;
  }

  drawShadow(ctx, screenX, enemy.y, enemy.z);

  const bob = enemy.state === 'walk' ? Math.round(Math.sin(enemy.animTime * 12) * 1.2) : 0;
  const f = enemy.facing;

  // Legs
  ctx.fillStyle = '#2d2d3a';
  ctx.fillRect(screenX - 6, footY - 12, 5, 12);
  ctx.fillRect(screenX + 1, footY - 12, 5, 12);

  // Torso
  ctx.fillStyle = enemy.state === 'hurt' ? '#ffffff' : '#9b3fbf';
  ctx.fillRect(screenX - 8, footY - 26 + bob, 16, 15);

  // Head
  ctx.fillStyle = enemy.state === 'hurt' ? '#ffffff' : '#d6b097';
  ctx.fillRect(screenX - 6, footY - 36 + bob, 12, 10);

  // Shades
  ctx.fillStyle = '#141418';
  ctx.fillRect(screenX + (f === 1 ? -1 : -5), footY - 32 + bob, 6, 3);

  // Enemy strike telegraph
  if (enemy.state === 'attack') {
    const punchX = f === 1 ? screenX + 8 : screenX - 24;
    ctx.fillStyle = '#ff595e';
    ctx.fillRect(punchX, footY - 24 + bob, 16, 6);
  }

  // Health bar when damaged
  if (enemy.hp < enemy.maxHp) {
    const ratio = enemy.hp / enemy.maxHp;
    ctx.fillStyle = '#141418';
    ctx.fillRect(screenX - 11, footY - 43, 22, 4);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(screenX - 10, footY - 42, Math.round(20 * ratio), 2);
  }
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

function drawHud(ctx: CanvasRenderingContext2D, state: GameState): void {
  // Player health bar
  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.fillRect(8, 8, 124, 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 7px monospace';
  ctx.fillText('P1', 12, 16);

  const hpRatio = state.player.hp / state.player.maxHp;
  ctx.fillStyle = '#3a1f2d';
  ctx.fillRect(28, 11, 98, 9);
  ctx.fillStyle = hpRatio > 0.35 ? '#35d07f' : '#ff4d4d';
  ctx.fillRect(28, 11, Math.round(98 * hpRatio), 9);

  // Score
  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.fillRect(VIRTUAL_WIDTH - 96, 8, 88, 18);
  ctx.fillStyle = '#f2c12e';
  ctx.font = 'bold 8px monospace';
  ctx.fillText(`SCORE ${String(state.score).padStart(6, '0')}`, VIRTUAL_WIDTH - 90, 20);

  // Enemies remaining
  const remaining = state.enemies.filter((enemy) => enemy.state !== 'defeated').length;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 7px monospace';
  ctx.fillText(`FOES ${remaining}`, 12, 34);

  if (state.paused) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
    ctx.fillStyle = '#f2c12e';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIRTUAL_WIDTH / 2, VIRTUAL_HEIGHT / 2);
    ctx.textAlign = 'left';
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
  } else if (remaining === 0) {
    ctx.fillStyle = '#35d07f';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('STAGE CLEAR!', VIRTUAL_WIDTH / 2, 56);
    ctx.textAlign = 'left';
  }
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  options: RenderOptions,
): void {
  ctx.imageSmoothingEnabled = false;

  const shakeX =
    state.shakeTimer > 0 ? Math.round((Math.random() - 0.5) * 2 * state.shakeIntensity) : 0;
  const shakeY =
    state.shakeTimer > 0 ? Math.round((Math.random() - 0.5) * 2 * state.shakeIntensity) : 0;

  ctx.save();
  ctx.translate(shakeX, shakeY);

  drawBackground(ctx, state.cameraX);

  const actors: RenderActor[] = [
    { kind: 'player', y: state.player.y, data: state.player },
    ...state.enemies.map((enemy) => ({ kind: 'enemy' as const, y: enemy.y, data: enemy })),
  ];

  // Classic belt-scroller depth sorting (back -> front)
  actors.sort((a, b) => a.y - b.y);

  for (const actor of actors) {
    if (actor.kind === 'player') {
      drawPlayer(ctx, actor.data, state.cameraX);
    } else {
      drawEnemy(ctx, actor.data, state.cameraX);
    }
  }

  if (options.showHitboxes) {
    drawBoxOverlay(ctx, getPlayerHurtBox(state.player), state.cameraX, '#00e5ff');
    const pAtk = getPlayerAttackBox(state.player);
    if (pAtk) drawBoxOverlay(ctx, pAtk, state.cameraX, '#ffea00');

    for (const enemy of state.enemies) {
      if (enemy.state === 'defeated') continue;
      drawBoxOverlay(ctx, getEnemyHurtBox(enemy), state.cameraX, '#ff595e');
      const eAtk = getEnemyAttackBox(enemy);
      if (eAtk) drawBoxOverlay(ctx, eAtk, state.cameraX, '#ff9f1c');
    }
  }

  ctx.restore();

  drawHud(ctx, state);
}
