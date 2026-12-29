import type { AnimationMapDef, SpriteAssetSpec } from '../engine/schemas';
import type { ActorState, Facing } from '../engine/types';

export interface SpriteFrameRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/**
 * Pure frame selector (unit-testable in Node without DOM/Canvas).
 */
export function resolveSpriteFrame(
  map: AnimationMapDef,
  state: ActorState,
  elapsedInState: number,
): SpriteFrameRect {
  const clip = map.clips[state];
  const safeTime = Math.max(0, elapsedInState);
  const rawIndex = Math.floor(safeTime * clip.fps);
  const frameIndex = clip.loop ? rawIndex % clip.frames : Math.min(clip.frames - 1, rawIndex);

  return {
    sx: frameIndex * map.frameWidth,
    sy: clip.row * map.frameHeight,
    sw: map.frameWidth,
    sh: map.frameHeight,
  };
}

export function drawSpriteFrame(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  frame: SpriteFrameRect,
  spec: SpriteAssetSpec,
  screenX: number,
  footY: number,
  facing: Facing,
): void {
  ctx.save();
  ctx.translate(Math.round(screenX), Math.round(footY));

  const scale = spec.renderScale ?? 1;
  if (scale !== 1) {
    ctx.scale(scale, scale);
  }

  if (facing === -1) {
    ctx.scale(-1, 1);
  }

  ctx.drawImage(
    image,
    frame.sx,
    frame.sy,
    frame.sw,
    frame.sh,
    -spec.anchorX,
    -spec.anchorY,
    spec.frameWidth,
    spec.frameHeight,
  );

  ctx.restore();
}
