import type { RawInput } from '../engine/types';

export class KeyboardInputAdapter {
  private readonly pressed = new Set<string>();
  private onToggleHitboxes?: () => void;

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    const code = event.code;
    if (event.target instanceof HTMLButtonElement && (code === 'Space' || code === 'Enter')) {
      return;
    }

    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      event.preventDefault();
    }

    if (code === 'KeyH' && !event.repeat) {
      this.onToggleHitboxes?.();
    }

    this.pressed.add(code);
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    this.pressed.delete(event.code);
  };

  private readonly handleBlur = (): void => {
    this.pressed.clear();
  };

  constructor(options?: { onToggleHitboxes?: () => void }) {
    this.onToggleHitboxes = options?.onToggleHitboxes;
  }

  attach(target: Window = window): void {
    target.addEventListener('keydown', this.handleKeyDown);
    target.addEventListener('keyup', this.handleKeyUp);
    target.addEventListener('blur', this.handleBlur);
  }

  detach(target: Window = window): void {
    target.removeEventListener('keydown', this.handleKeyDown);
    target.removeEventListener('keyup', this.handleKeyUp);
    target.removeEventListener('blur', this.handleBlur);
    this.pressed.clear();
  }

  read(): RawInput {
    const left = this.pressed.has('ArrowLeft') || this.pressed.has('KeyA');
    const right = this.pressed.has('ArrowRight') || this.pressed.has('KeyD');
    const up = this.pressed.has('ArrowUp') || this.pressed.has('KeyW');
    const down = this.pressed.has('ArrowDown') || this.pressed.has('KeyS');

    return {
      moveX: (right ? 1 : 0) - (left ? 1 : 0),
      moveY: (down ? 1 : 0) - (up ? 1 : 0),
      attack: this.pressed.has('KeyZ') || this.pressed.has('KeyJ'),
      jump: this.pressed.has('KeyX') || this.pressed.has('KeyK') || this.pressed.has('Space'),
      special: this.pressed.has('KeyC') || this.pressed.has('KeyL'),
      pause: this.pressed.has('KeyP') || this.pressed.has('Enter'),
    };
  }
}
