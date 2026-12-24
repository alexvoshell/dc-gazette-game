import type { AnimationMapDef } from '../../engine/schemas';

/**
 * Shared 64x64 sprite sheet grid for standard playable characters and enemies.
 *
 * Row layout (MVP active states):
 *   0: idle      (4 frames)
 *   1: walk      (6 frames)
 *   2: jump      (3 frames)
 *   3: attack    (3 frames - quick jab / primary attack)
 *   4: hurt      (2 frames)
 *   5: defeated  (1 frame  - KO flat pose)
 *
 * Reserved future rows (Milestone M1 — documented in docs/SPRITE_SPEC.md):
 *   6: attack2      (3 frames)
 *   7: attack3      (4 frames)
 *   8: jump_attack  (2 frames)
 *   9: special      (4 frames)
 *  10: knockdown    (4 frames)
 */
export const standard64AnimationMap: AnimationMapDef = {
  id: 'standard64',
  frameWidth: 64,
  frameHeight: 64,
  clips: {
    idle: { row: 0, frames: 4, fps: 6, loop: true },
    walk: { row: 1, frames: 6, fps: 10, loop: true },
    jump: { row: 2, frames: 3, fps: 8, loop: false },
    attack: { row: 3, frames: 3, fps: 14, loop: false },
    hurt: { row: 4, frames: 2, fps: 10, loop: false },
    defeated: { row: 5, frames: 1, fps: 1, loop: false },
  },
};
