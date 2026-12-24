import { describe, expect, it } from 'vitest';
import { standard64AnimationMap } from '../../src/render/animationMaps/standard64';
import { resolveSpriteFrame } from '../../src/render/spriteSheet';

describe('resolveSpriteFrame', () => {
  it('loops idle frames cleanly across cycle boundaries', () => {
    const fps = standard64AnimationMap.clips.idle.fps;
    const f0 = resolveSpriteFrame(standard64AnimationMap, 'idle', 0);
    const f1 = resolveSpriteFrame(standard64AnimationMap, 'idle', 1 / fps);
    const wrapped = resolveSpriteFrame(standard64AnimationMap, 'idle', 4 / fps);

    expect(f0.sx).toBe(0);
    expect(f0.sy).toBe(0);
    expect(f1.sx).toBe(64);
    expect(wrapped.sx).toBe(0);
  });

  it('clamps non-looping attack animation on the final frame', () => {
    const clip = standard64AnimationMap.clips.attack;
    const lastFrame = resolveSpriteFrame(standard64AnimationMap, 'attack', 99);

    expect(lastFrame.sy).toBe(clip.row * 64);
    expect(lastFrame.sx).toBe((clip.frames - 1) * 64);
  });

  it('treats negative elapsed time safely as frame 0', () => {
    const frame = resolveSpriteFrame(standard64AnimationMap, 'walk', -1);
    expect(frame.sx).toBe(0);
    expect(frame.sy).toBe(standard64AnimationMap.clips.walk.row * 64);
  });
});
