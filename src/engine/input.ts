import type { InputFrame, RawInput } from './types';

export function createEmptyRawInput(): RawInput {
  return {
    moveX: 0,
    moveY: 0,
    attack: false,
    jump: false,
    special: false,
    pause: false,
  };
}

export function clampAxis(value: number): number {
  if (value > 1) return 1;
  if (value < -1) return -1;
  return value;
}

/**
 * Tracks previous frame buttons so simulation receives both held state
 * and single-frame rising edges (`*Pressed`).
 */
export class InputTracker {
  private prev: RawInput = createEmptyRawInput();

  update(raw: RawInput): InputFrame {
    const frame: InputFrame = {
      moveX: clampAxis(raw.moveX),
      moveY: clampAxis(raw.moveY),
      attack: raw.attack,
      jump: raw.jump,
      special: raw.special,
      pause: raw.pause,
      attackPressed: raw.attack && !this.prev.attack,
      jumpPressed: raw.jump && !this.prev.jump,
      specialPressed: raw.special && !this.prev.special,
      pausePressed: raw.pause && !this.prev.pause,
    };

    this.prev = { ...raw };
    return frame;
  }

  reset(): void {
    this.prev = createEmptyRawInput();
  }
}
