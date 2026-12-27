import type { RawInput } from '../engine/types';
import { clampAxis } from '../engine/input';

/**
 * Touch input (Feature B in docs/TODO.md) — the pure, DOM-free core.
 *
 * This state machine maps synthetic pointer data (`pointerId`, `x`/`y`,
 * pressed/moved/released/cancelled) to `RawInput`. It references no
 * `window`, `document`, or other browser API, so Vitest can drive it in a
 * plain node environment. The thin DOM binding lives in `touchAdapter.ts`,
 * which forwards real Pointer Events here and owns the overlay/toggle
 * geometry.
 *
 * Design defaults adopted from the TODO's "remaining questions":
 * - The joystick is FIXED-POSITION (bottom-left zone, anchored to the
 *   screen edge) and DIGITAL 8-way, matching the keyboard adapter; output
 *   components are always exactly -1/0/1.
 * - Attack and the context-sensitive secondary button trigger once per
 *   press. The secondary button sends Jump during gameplay and Back
 *   (`special`) in menus, latched to its meaning on pointer down,
 *   cleared on pointer up/cancel. No auto-repeat while held. A finger that
 *   slides off a button keeps it held (arcade latch semantics); only
 *   up/cancel (or focus loss) releases it.
 * - Tapping the playfield while menus are showing emits `attack: true`
 *   for exactly ONE read cycle (a pending-tap flag consumed by read()):
 *   tap = confirm on the currently selected row. There is no two-step
 *   select-then-activate; the joystick still navigates rows, the tap
 *   confirms. During gameplay canvas taps do nothing — the
 *   joystick/buttons are the interface.
 * - The touch toggle does NOT persist (no localStorage). It auto-defaults
 *   ON in touch-capable browsers (`initialTouchEnabled`: coarse pointer or
 *   reported touch points) and OFF elsewhere, so keyboard users see
 *   nothing new. The toggle still overrides at any time. Persistence is a
 *   deferred design decision.
 */

/** Axis-aligned rectangle in client (viewport) coordinates. */
export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Fixed circular joystick zone. */
export interface JoystickZone {
  centerX: number;
  centerY: number;
  /** Maximum knob travel; also the radius that captures a pointer. */
  radius: number;
}

/** Screen layout of the touch overlay, measured in client coordinates. */
export interface TouchGeometry {
  /** Bounding rect of the game canvas; taps here confirm menu rows. */
  canvas: Rect;
  joystick: JoystickZone;
  attack: Rect;
  jump: Rect;
}

export type PointerAction = 'down' | 'move' | 'up' | 'cancel';

/** A synthetic pointer sample; the DOM binding translates PointerEvents. */
export interface TouchPointerEvent {
  action: PointerAction;
  pointerId: number;
  x: number;
  y: number;
}

/**
 * Fraction of the joystick radius that must be exceeded before a
 * direction registers. Design default: 20% (the TODO suggests 15-25%).
 */
export const JOYSTICK_DEADZONE_RATIO = 0.2;

/**
 * tan(22.5°). Axis magnitudes are compared through this ratio so the
 * joystick circle is carved into eight equal 45° sectors; diagonals span
 * ±22.5° around the 45° lines.
 */
const DIAGONAL_SECTOR_RATIO = Math.tan(Math.PI / 8);

export function rectContains(rect: Rect, x: number, y: number): boolean {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

export function insideJoystick(zone: JoystickZone, x: number, y: number): boolean {
  const dx = x - zone.centerX;
  const dy = y - zone.centerY;
  return dx * dx + dy * dy <= zone.radius * zone.radius;
}

/**
 * Digitize a pointer position into an 8-way direction with a deadzone.
 * Components are always in {-1, 0, 1}; diagonals are allowed.
 */
export function digitizeJoystick(
  zone: JoystickZone,
  x: number,
  y: number,
  deadzoneRatio: number = JOYSTICK_DEADZONE_RATIO,
): { moveX: number; moveY: number } {
  const dx = x - zone.centerX;
  const dy = y - zone.centerY;
  if (Math.hypot(dx, dy) < zone.radius * deadzoneRatio) {
    return { moveX: 0, moveY: 0 };
  }
  let moveX = 0;
  let moveY = 0;
  if (Math.abs(dx) > DIAGONAL_SECTOR_RATIO * Math.abs(dy)) moveX = dx > 0 ? 1 : -1;
  if (Math.abs(dy) > DIAGONAL_SECTOR_RATIO * Math.abs(dx)) moveY = dy > 0 ? 1 : -1;
  return { moveX, moveY };
}

/**
 * Combine two `RawInput` samples (keyboard + touch): sum the axes then
 * clamp to [-1, 1], logical-OR the buttons. Both adapters may be active
 * simultaneously.
 */
export function mergeRawInputs(a: RawInput, b: RawInput): RawInput {
  return {
    moveX: clampAxis(a.moveX + b.moveX),
    moveY: clampAxis(a.moveY + b.moveY),
    attack: a.attack || b.attack,
    jump: a.jump || b.jump,
    special: a.special || b.special,
    pause: a.pause || b.pause,
  };
}

/**
 * Decide the touch toggle's default state for the current browser.
 *
 * `hasCoarsePointer` is the result of `matchMedia('(any-pointer: coarse)')`
 * (true when the device has a touch/pen input, e.g. phones, tablets, and
 * touchscreen laptops); `maxTouchPoints` is `navigator.maxTouchPoints` as
 * a fallback for browsers without the media query. Touch starts ON when
 * either signal reports touch capability and OFF otherwise; the user can
 * still flip the toggle either way, and the choice is not persisted.
 */
export function initialTouchEnabled(hasCoarsePointer: boolean, maxTouchPoints: number): boolean {
  return hasCoarsePointer || maxTouchPoints > 0;
}

/**
 * The pure pointer -> RawInput state machine. Pointer identity is tracked
 * by `pointerId` so multiple simultaneous pointers work: exactly one
 * pointer drives the joystick, each button holds at most one pointer, and
 * a menu tap is a one-read-cycle flag.
 */
export class TouchInputCore {
  private geometry: TouchGeometry;
  private enabled = true;
  private menuMode = false;

  private joystickPointer: number | null = null;
  private attackPointer: number | null = null;
  private jumpPointer: number | null = null;
  /** Meaning is latched on pointerdown so a mode change cannot remap a held button. */
  private jumpPointerAction: 'jump' | 'special' | null = null;

  private moveX = 0;
  private moveY = 0;
  /** Last joystick pointer position (client coords), for re-digitizing on resize. */
  private joyX = 0;
  private joyY = 0;
  /** Joystick pointer offset from the zone center, clamped to the radius (knob visual). */
  private knobX = 0;
  private knobY = 0;

  /** Set by a playfield tap in menu mode; consumed by the next read(). */
  private pendingTap = false;

  constructor(geometry: TouchGeometry) {
    this.geometry = geometry;
  }

  /** Update the layout (e.g. after a resize) and re-evaluate a live joystick. */
  setGeometry(geometry: TouchGeometry): void {
    this.geometry = geometry;
    if (this.joystickPointer !== null) {
      this.updateJoystick(this.joyX, this.joyY);
    }
  }

  /** Toggle switch. OFF hides the overlay and resets all touch state. */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.reset();
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  /** True while menus are showing; gates the tap-to-confirm behavior. */
  setMenuMode(menuMode: boolean): void {
    this.menuMode = menuMode;
  }

  handlePointer(event: TouchPointerEvent): void {
    if (!this.enabled) return;
    switch (event.action) {
      case 'down':
        this.handleDown(event);
        break;
      case 'move':
        this.handleMove(event);
        break;
      case 'up':
      case 'cancel':
        this.handleRelease(event);
        break;
    }
  }

  /**
   * Current touch `RawInput`. A pending menu tap is emitted as
   * `attack: true` here and consumed by this call, so an `InputTracker`
   * sees exactly one rising edge.
   */
  read(): RawInput {
    const attack = this.attackPointer !== null || this.pendingTap;
    this.pendingTap = false;
    return {
      moveX: this.moveX,
      moveY: this.moveY,
      attack,
      jump: this.jumpPointer !== null && this.jumpPointerAction === 'jump',
      special: this.jumpPointer !== null && this.jumpPointerAction === 'special',
      pause: false,
    };
  }

  /**
   * Release everything: joystick, both buttons, and any pending tap. The
   * DOM binding calls this on window blur, pagehide, and document hidden
   * so a control can never be stuck on.
   */
  reset(): void {
    this.joystickPointer = null;
    this.attackPointer = null;
    this.jumpPointer = null;
    this.jumpPointerAction = null;
    this.moveX = 0;
    this.moveY = 0;
    this.knobX = 0;
    this.knobY = 0;
    this.pendingTap = false;
  }

  joystickActive(): boolean {
    return this.joystickPointer !== null;
  }

  /** Clamped joystick offset for the knob visual, in client-space pixels. */
  knobOffset(): { x: number; y: number } {
    return { x: this.knobX, y: this.knobY };
  }

  private handleDown(event: TouchPointerEvent): void {
    const { pointerId, x, y } = event;
    if (
      this.joystickPointer === pointerId ||
      this.attackPointer === pointerId ||
      this.jumpPointer === pointerId
    ) {
      return;
    }
    const { joystick, attack, jump, canvas } = this.geometry;
    if (rectContains(attack, x, y) && this.attackPointer === null) {
      this.attackPointer = pointerId;
      return;
    }
    if (rectContains(jump, x, y) && this.jumpPointer === null) {
      this.jumpPointer = pointerId;
      this.jumpPointerAction = this.menuMode ? 'special' : 'jump';
      return;
    }
    // Exactly one pointer drives the joystick.
    if (insideJoystick(joystick, x, y) && this.joystickPointer === null) {
      this.joystickPointer = pointerId;
      this.updateJoystick(x, y);
      return;
    }
    // Control areas are not tap targets: a second finger landing on a busy
    // control is ignored. A tap on the open playfield confirms the selected
    // menu row (only while menus are showing).
    const onControl =
      rectContains(attack, x, y) || rectContains(jump, x, y) || insideJoystick(joystick, x, y);
    if (!onControl && this.menuMode && rectContains(canvas, x, y)) {
      this.pendingTap = true;
    }
  }

  private handleMove(event: TouchPointerEvent): void {
    // Buttons latch on down; only the joystick tracks motion.
    if (this.joystickPointer === event.pointerId) {
      this.updateJoystick(event.x, event.y);
    }
  }

  private handleRelease(event: TouchPointerEvent): void {
    if (this.joystickPointer === event.pointerId) {
      this.joystickPointer = null;
      this.moveX = 0;
      this.moveY = 0;
      this.knobX = 0;
      this.knobY = 0;
    }
    if (this.attackPointer === event.pointerId) this.attackPointer = null;
    if (this.jumpPointer === event.pointerId) {
      this.jumpPointer = null;
      this.jumpPointerAction = null;
    }
  }

  private updateJoystick(x: number, y: number): void {
    this.joyX = x;
    this.joyY = y;
    const zone = this.geometry.joystick;
    const digitized = digitizeJoystick(zone, x, y);
    this.moveX = digitized.moveX;
    this.moveY = digitized.moveY;
    const dx = x - zone.centerX;
    const dy = y - zone.centerY;
    const distance = Math.hypot(dx, dy);
    const scale = distance > zone.radius ? zone.radius / distance : 1;
    this.knobX = dx * scale;
    this.knobY = dy * scale;
  }
}
