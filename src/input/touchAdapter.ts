import type { RawInput } from '../engine/types';
import {
  initialTouchEnabled,
  TouchInputCore,
  type PointerAction,
  type Rect,
  type TouchGeometry,
} from './touch';

/**
 * Thin DOM binding around the pure `TouchInputCore` (Feature B).
 *
 * Owns: Pointer Event listeners (per control, tracked by `pointerId` so
 * multi-touch works), viewport geometry measurement (resize/scroll),
 * focus-loss safety (window blur, pagehide, and document hidden release
 * ALL touch state so a control can never be stuck on), the bottom-edge
 * toggle button, and the knob visual.
 *
 * Input flow: PointerEvent → TouchInputCore → RawInput → (main.ts) merge
 * with the keyboard adapter → the shared InputTracker → engine. This file
 * never touches game state.
 */

/** The overlay elements the adapter wires up (looked up in main.ts). */
export interface TouchControls {
  canvas: HTMLCanvasElement;
  overlay: HTMLElement;
  joystick: HTMLElement;
  knob: HTMLElement;
  attack: HTMLButtonElement;
  jump: HTMLButtonElement;
  toggle: HTMLButtonElement;
}

export class TouchInputAdapter {
  private readonly core: TouchInputCore;
  private readonly els: TouchControls;
  /**
   * Design default: auto-detected on load — ON in touch-capable browsers,
   * OFF elsewhere (see `initialTouchEnabled` in touch.ts). The toggle
   * overrides this at any time and the choice is not persisted (deferred
   * design decision, see docs/TODO.md).
   */
  private enabled = false;
  private menuMode = false;
  /** Scales the knob visual down so it stays inside the base ring. */
  private knobScale = 0.5;

  constructor(controls: TouchControls) {
    this.els = controls;
    this.core = new TouchInputCore(this.measureGeometry());
    // Auto-detect touch capability so touch-capable browsers start with the
    // overlay ON and keyboard-only ones start OFF. The core defaults to
    // enabled; sync it to the detected state so "toggle off => read() all
    // false/zero" holds from the first frame.
    this.enabled = initialTouchEnabled(this.hasCoarsePointer(), this.maxTouchPoints());
    this.core.setEnabled(this.enabled);
    // Reflect the detected state in the overlay/pill DOM (the HTML ships in
    // the OFF state) so the first frame matches `enabled`.
    this.applyEnabled();
  }

  /** `matchMedia('(any-pointer: coarse)')` — true when a touch input exists. */
  private hasCoarsePointer(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    try {
      return window.matchMedia('(any-pointer: coarse)').matches;
    } catch {
      return false;
    }
  }

  /** `navigator.maxTouchPoints` as a fallback where the media query is absent. */
  private maxTouchPoints(): number {
    if (typeof navigator === 'undefined') return 0;
    return typeof navigator.maxTouchPoints === 'number' ? navigator.maxTouchPoints : 0;
  }

  attach(): void {
    const { canvas, joystick, attack, jump, toggle } = this.els;
    canvas.addEventListener('pointerdown', this.handleCanvasPointerDown);
    joystick.addEventListener('pointerdown', this.handleJoystickPointerDown);
    joystick.addEventListener('pointermove', this.handleJoystickPointerMove);
    joystick.addEventListener('pointerup', this.handlePointerEnd);
    joystick.addEventListener('pointercancel', this.handlePointerCancel);
    for (const button of [attack, jump]) {
      button.addEventListener('pointerdown', this.handleButtonPointerDown);
      button.addEventListener('pointerup', this.handlePointerEnd);
      button.addEventListener('pointercancel', this.handlePointerCancel);
    }
    toggle.addEventListener('click', this.handleToggleClick);
    window.addEventListener('resize', this.handleViewportChange);
    window.addEventListener('scroll', this.handleViewportChange, { passive: true });
    window.addEventListener('blur', this.handleFocusLost);
    window.addEventListener('pagehide', this.handleFocusLost);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.updateKnob();
  }

  detach(): void {
    const { canvas, joystick, attack, jump, toggle } = this.els;
    canvas.removeEventListener('pointerdown', this.handleCanvasPointerDown);
    joystick.removeEventListener('pointerdown', this.handleJoystickPointerDown);
    joystick.removeEventListener('pointermove', this.handleJoystickPointerMove);
    joystick.removeEventListener('pointerup', this.handlePointerEnd);
    joystick.removeEventListener('pointercancel', this.handlePointerCancel);
    for (const button of [attack, jump]) {
      button.removeEventListener('pointerdown', this.handleButtonPointerDown);
      button.removeEventListener('pointerup', this.handlePointerEnd);
      button.removeEventListener('pointercancel', this.handlePointerCancel);
    }
    toggle.removeEventListener('click', this.handleToggleClick);
    window.removeEventListener('resize', this.handleViewportChange);
    window.removeEventListener('scroll', this.handleViewportChange);
    window.removeEventListener('blur', this.handleFocusLost);
    window.removeEventListener('pagehide', this.handleFocusLost);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.releaseAll();
  }

  /** Current touch RawInput; all false/zero while the toggle is off. */
  read(): RawInput {
    return this.core.read();
  }

  /**
   * Menu mode: while true, a playfield tap emits a one-read-cycle
   * `attack` (tap-to-confirm). main.ts sets this from
   * `state === null && !cutscene.active`.
   */
  setMenuMode(menuMode: boolean): void {
    if (this.menuMode === menuMode) return;
    this.menuMode = menuMode;
    this.core.setMenuMode(menuMode);
    this.els.jump.textContent = menuMode ? 'B' : 'J';
    this.els.jump.setAttribute('aria-label', menuMode ? 'Back' : 'Jump');
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  private handleToggleClick = (): void => {
    this.enabled = !this.enabled;
    this.applyEnabled();
  };

  private applyEnabled(): void {
    this.core.setEnabled(this.enabled);
    this.els.overlay.classList.toggle('on', this.enabled);
    this.els.overlay.setAttribute('aria-hidden', String(!this.enabled));
    this.els.toggle.setAttribute('aria-pressed', String(this.enabled));
    this.els.toggle.textContent = this.enabled ? 'Touch: On' : 'Touch: Off';
    if (this.enabled) {
      this.refreshGeometry();
    }
  }

  private handleCanvasPointerDown = (event: PointerEvent): void => {
    // Tap-to-confirm in menus; the core ignores it outside menu mode.
    this.feed('down', event);
  };

  private handleJoystickPointerDown = (event: PointerEvent): void => {
    event.preventDefault();
    this.capture(event);
    this.feed('down', event);
  };

  private handleJoystickPointerMove = (event: PointerEvent): void => {
    this.feed('move', event);
  };

  private handleButtonPointerDown = (event: PointerEvent): void => {
    event.preventDefault();
    this.capture(event);
    this.feed('down', event);
  };

  private handlePointerEnd = (event: PointerEvent): void => {
    this.feed('up', event);
  };

  private handlePointerCancel = (event: PointerEvent): void => {
    this.feed('cancel', event);
  };

  private handleFocusLost = (): void => {
    this.releaseAll();
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) this.releaseAll();
  };

  private handleViewportChange = (): void => {
    this.refreshGeometry();
  };

  private feed(action: PointerAction, event: PointerEvent): void {
    this.core.handlePointer({
      action,
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    });
    this.updateKnob();
  }

  /**
   * Capture so pointermove/up keep arriving at the control even when the
   * finger drifts outside it (the geometry is zone-based, not hit-based).
   */
  private capture(event: PointerEvent): void {
    const target = event.currentTarget;
    if (target instanceof HTMLElement) target.setPointerCapture(event.pointerId);
  }

  private releaseAll(): void {
    this.core.reset();
    this.updateKnob();
  }

  private refreshGeometry(): void {
    this.core.setGeometry(this.measureGeometry());
    this.updateKnob();
  }

  private measureGeometry(): TouchGeometry {
    const canvasRect = this.els.canvas.getBoundingClientRect();
    const joyRect = this.els.joystick.getBoundingClientRect();
    const knobRect = this.els.knob.getBoundingClientRect();
    const radius = joyRect.width / 2;
    this.knobScale = radius > 0 ? Math.max(0, (radius - knobRect.width / 2) / radius) : 0;
    return {
      canvas: {
        left: canvasRect.left,
        top: canvasRect.top,
        right: canvasRect.right,
        bottom: canvasRect.bottom,
      },
      joystick: {
        centerX: joyRect.left + radius,
        centerY: joyRect.top + joyRect.height / 2,
        radius,
      },
      attack: this.rectOf(this.els.attack),
      jump: this.rectOf(this.els.jump),
    };
  }

  private rectOf(element: HTMLElement): Rect {
    const rect = element.getBoundingClientRect();
    return { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom };
  }

  private updateKnob(): void {
    const { x, y } = this.core.knobOffset();
    const scale = this.core.joystickActive() ? this.knobScale : 0;
    this.els.knob.style.transform = `translate(${(x * scale).toFixed(1)}px, ${(y * scale).toFixed(
      1,
    )}px)`;
  }
}
