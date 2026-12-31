import { describe, expect, it } from 'vitest';
import type { RawInput } from '../../src/engine/types';
import { InputTracker } from '../../src/engine/input';
import {
  JOYSTICK_DEADZONE_RATIO,
  TouchInputCore,
  digitizeJoystick,
  initialTouchEnabled,
  mergeRawInputs,
  type TouchGeometry,
} from '../../src/input/touch';

/** Centered joystick zone so direction math uses simple offsets. */
function geometry(overrides: Partial<TouchGeometry> = {}): TouchGeometry {
  return {
    canvas: { left: -400, top: -400, right: 400, bottom: 400 },
    joystick: { centerX: 0, centerY: 0, radius: 100 },
    attack: { left: 300, top: 300, right: 380, bottom: 380 },
    jump: { left: 200, top: 300, right: 280, bottom: 380 },
    ...overrides,
  };
}

function createCore(overrides: Partial<TouchGeometry> = {}): TouchInputCore {
  return new TouchInputCore(geometry(overrides));
}

const down = (core: TouchInputCore, pointerId: number, x: number, y: number): void =>
  core.handlePointer({ action: 'down', pointerId, x, y });
const move = (core: TouchInputCore, pointerId: number, x: number, y: number): void =>
  core.handlePointer({ action: 'move', pointerId, x, y });
const up = (core: TouchInputCore, pointerId: number, x: number, y: number): void =>
  core.handlePointer({ action: 'up', pointerId, x, y });
const cancel = (core: TouchInputCore, pointerId: number, x: number, y: number): void =>
  core.handlePointer({ action: 'cancel', pointerId, x, y });

const emptyRaw = (): RawInput => ({
  moveX: 0,
  moveY: 0,
  attack: false,
  jump: false,
  special: false,
  pause: false,
});

const pointAt = (angleDegrees: number, distance: number): { x: number; y: number } => {
  const angle = (angleDegrees * Math.PI) / 180;
  return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance };
};

describe('digitizeJoystick', () => {
  const zone = { centerX: 0, centerY: 0, radius: 100 };

  it('returns no movement inside the deadzone', () => {
    for (const distance of [0, 5, 10, 19]) {
      for (const angle of [0, 45, 90, 135, 180, 225, 270, 315]) {
        const { x, y } = pointAt(angle, distance);
        expect(digitizeJoystick(zone, x, y)).toEqual({ moveX: 0, moveY: 0 });
      }
    }
  });

  it('registers a direction just outside the deadzone', () => {
    const justOutside = zone.radius * JOYSTICK_DEADZONE_RATIO + 1;
    const { x, y } = pointAt(0, justOutside);
    expect(digitizeJoystick(zone, x, y)).toEqual({ moveX: 1, moveY: 0 });
  });

  it('outputs all eight digital directions at 45-degree steps', () => {
    const directions: Array<{ angle: number; moveX: number; moveY: number }> = [
      { angle: 0, moveX: 1, moveY: 0 },
      { angle: 45, moveX: 1, moveY: 1 },
      { angle: 90, moveX: 0, moveY: 1 },
      { angle: 135, moveX: -1, moveY: 1 },
      { angle: 180, moveX: -1, moveY: 0 },
      { angle: 225, moveX: -1, moveY: -1 },
      { angle: 270, moveX: 0, moveY: -1 },
      { angle: 315, moveX: 1, moveY: -1 },
    ];
    for (const { angle, moveX, moveY } of directions) {
      const { x, y } = pointAt(angle, 50);
      expect(digitizeJoystick(zone, x, y)).toEqual({ moveX, moveY });
    }
  });

  it('keeps shallow angles on a single axis (22.5-degree diagonal sectors)', () => {
    // 20 degrees off the +x axis: still pure east.
    const shallowEast = pointAt(20, 60);
    expect(digitizeJoystick(zone, shallowEast.x, shallowEast.y)).toEqual({
      moveX: 1,
      moveY: 0,
    });
    // 70 degrees off the +x axis: still pure south.
    const shallowSouth = pointAt(70, 60);
    expect(digitizeJoystick(zone, shallowSouth.x, shallowSouth.y)).toEqual({
      moveX: 0,
      moveY: 1,
    });
  });

  it('resolves the exact 22.5-degree sector edges to the nearer axis', () => {
    const t = Math.tan(Math.PI / 8);
    // dx/dy == cot(22.5°): on the diagonal edge toward +x; +x wins the tie.
    expect(digitizeJoystick(zone, 100, t * 100)).toEqual({ moveX: 1, moveY: 0 });
    // dx/dy == tan(22.5°): on the diagonal edge toward +y; +y wins the tie.
    expect(digitizeJoystick(zone, t * 100, 100)).toEqual({ moveX: 0, moveY: 1 });
  });

  it('never outputs analog magnitudes', () => {
    for (const distance of [21, 37, 50, 80, 100, 150]) {
      for (const angle of [10, 35, 80, 120, 160, 200, 250, 300, 340]) {
        const { x, y } = pointAt(angle, distance);
        const { moveX, moveY } = digitizeJoystick(zone, x, y);
        for (const axis of [moveX, moveY]) {
          expect([-1, 0, 1]).toContain(axis);
        }
      }
    }
  });
});

describe('TouchInputCore joystick', () => {
  it('captures a pointer inside the zone and reports the digital direction', () => {
    const core = createCore();
    down(core, 1, 50, 0);
    expect(core.read()).toEqual({ ...emptyRaw(), moveX: 1 });
  });

  it('tracks movement live while the pointer is down', () => {
    const core = createCore();
    down(core, 1, 50, 0);
    move(core, 1, 0, -50);
    expect(core.read()).toEqual({ ...emptyRaw(), moveY: -1 });
    move(core, 1, 10, 0);
    // Back inside the deadzone.
    expect(core.read()).toEqual(emptyRaw());
    move(core, 1, -50, 0);
    expect(core.read()).toEqual({ ...emptyRaw(), moveX: -1 });
  });

  it('releases on pointer up', () => {
    const core = createCore();
    down(core, 1, 50, 0);
    up(core, 1, 50, 0);
    expect(core.read()).toEqual(emptyRaw());
    expect(core.joystickActive()).toBe(false);
    expect(core.knobOffset()).toEqual({ x: 0, y: 0 });
    // The pointer is no longer tracked: moving it changes nothing.
    move(core, 1, -50, 0);
    expect(core.read()).toEqual(emptyRaw());
  });

  it('lets exactly one pointer drive the joystick', () => {
    const core = createCore();
    down(core, 1, 50, 0);
    // A second finger in the zone is not captured (menu mode off: ignored).
    down(core, 2, -50, 0);
    expect(core.read()).toEqual({ ...emptyRaw(), moveX: 1 });
    move(core, 2, 0, -50);
    expect(core.read()).toEqual({ ...emptyRaw(), moveX: 1 });
    up(core, 1, 50, 0);
    expect(core.read()).toEqual(emptyRaw());
    // Pointer 2 was never the joystick pointer.
    move(core, 2, 0, -50);
    expect(core.read()).toEqual(emptyRaw());
  });

  it('clamps the knob offset to the zone radius while keeping the direction', () => {
    const core = createCore();
    down(core, 1, 50, 0);
    // The finger drags past the edge of the zone base; the knob visual and
    // the digitized direction both stay at full deflection.
    move(core, 1, 250, 0);
    expect(core.knobOffset()).toEqual({ x: 100, y: 0 });
    expect(core.read()).toEqual({ ...emptyRaw(), moveX: 1 });
  });

  it('re-digitizes the live joystick when the geometry changes', () => {
    const core = createCore();
    down(core, 1, 50, 0);
    expect(core.read()).toEqual({ ...emptyRaw(), moveX: 1 });
    // The zone shifts right; the stored pointer position is now inside the
    // deadzone of the new center.
    core.setGeometry(geometry({ joystick: { centerX: 50, centerY: 0, radius: 100 } }));
    expect(core.read()).toEqual(emptyRaw());
  });
});

describe('TouchInputCore action buttons', () => {
  it('holds Attack from pointer down until pointer up (no auto-repeat data)', () => {
    const core = createCore();
    down(core, 1, 340, 340);
    expect(core.read().attack).toBe(true);
    // Still held on subsequent reads; the RawInput boolean is the held state.
    expect(core.read().attack).toBe(true);
    up(core, 1, 340, 340);
    expect(core.read().attack).toBe(false);
  });

  it('taps Attack into one attack:true read and a single rising edge', () => {
    const core = createCore();
    const tracker = new InputTracker();

    down(core, 1, 340, 340);
    // The tap is visible on the very next read.
    expect(core.read().attack).toBe(true);
    // While the button stays held, the tracker reports one rising edge and
    // then silence — no auto-repeat re-triggers.
    const edges = [
      tracker.update(core.read()).attackPressed,
      tracker.update(core.read()).attackPressed,
      tracker.update(core.read()).attackPressed,
    ];
    up(core, 1, 340, 340);
    edges.push(tracker.update(core.read()).attackPressed);

    expect(edges).toEqual([true, false, false, false]);
  });

  it('holds Jump from pointer down until pointer up', () => {
    const core = createCore();
    down(core, 1, 240, 340);
    expect(core.read().jump).toBe(true);
    up(core, 1, 240, 340);
    expect(core.read().jump).toBe(false);
  });

  it('maps the secondary button to Back in menus and Jump during gameplay', () => {
    const core = createCore();
    core.setMenuMode(true);
    down(core, 1, 240, 340);
    expect(core.read()).toEqual({ ...emptyRaw(), special: true });

    up(core, 1, 240, 340);
    core.setMenuMode(false);
    down(core, 2, 240, 340);
    expect(core.read()).toEqual({ ...emptyRaw(), jump: true });
  });

  it('keeps the pressed action stable if menu mode changes before release', () => {
    const core = createCore();
    core.setMenuMode(true);
    down(core, 1, 240, 340);
    core.setMenuMode(false);
    expect(core.read()).toEqual({ ...emptyRaw(), special: true });
    up(core, 1, 240, 340);
    expect(core.read()).toEqual(emptyRaw());
  });

  it('latches a button even if the finger slides away', () => {
    const core = createCore();
    down(core, 1, 340, 340);
    move(core, 1, 0, 0);
    expect(core.read().attack).toBe(true);
    up(core, 1, 0, 0);
    expect(core.read().attack).toBe(false);
  });

  it('lets only the first pointer own a button; a second finger is ignored', () => {
    const core = createCore();
    down(core, 1, 340, 340);
    // A second finger lands on the already-held Attack button. It is not
    // tracked, so it can never leave the button stuck after the owner lifts.
    down(core, 2, 350, 350);
    up(core, 1, 340, 340);
    expect(core.read().attack).toBe(false);
    // Pointer 2 was never the owner, so releasing it changes nothing.
    up(core, 2, 350, 350);
    expect(core.read().attack).toBe(false);
  });

  it('ignores up/cancel for pointers it never tracked', () => {
    const core = createCore();
    up(core, 9, 340, 340);
    cancel(core, 9, 240, 340);
    expect(core.read()).toEqual(emptyRaw());
  });

  it('releases a button on pointercancel', () => {
    const core = createCore();
    down(core, 1, 340, 340);
    cancel(core, 1, 340, 340);
    expect(core.read().attack).toBe(false);
  });
});

describe('TouchInputCore multi-pointer', () => {
  it('moves and attacks at the same time (acceptance criterion)', () => {
    const core = createCore();
    down(core, 1, 50, 0);
    down(core, 2, 340, 340);
    expect(core.read()).toEqual({ ...emptyRaw(), moveX: 1, attack: true });
    move(core, 1, 0, -50);
    expect(core.read()).toEqual({ ...emptyRaw(), moveY: -1, attack: true });
    up(core, 1, 0, -50);
    expect(core.read()).toEqual({ ...emptyRaw(), attack: true });
    up(core, 2, 340, 340);
    expect(core.read()).toEqual(emptyRaw());
  });

  it('supports joystick + Attack + Jump simultaneously', () => {
    const core = createCore();
    down(core, 1, 0, 50);
    down(core, 2, 340, 340);
    down(core, 3, 240, 340);
    expect(core.read()).toEqual({ ...emptyRaw(), moveY: 1, attack: true, jump: true });
  });
});

describe('TouchInputCore menu tap-to-confirm', () => {
  it('emits attack for exactly one read cycle when menus are showing', () => {
    const core = createCore();
    core.setMenuMode(true);
    down(core, 1, 0, -200);
    expect(core.read().attack).toBe(true);
    expect(core.read().attack).toBe(false);
    expect(core.read().attack).toBe(false);
  });

  it('does nothing when gameplay is active', () => {
    const core = createCore();
    core.setMenuMode(false);
    down(core, 1, 0, -200);
    expect(core.read()).toEqual(emptyRaw());
  });

  it('treats a second tap as a new confirm', () => {
    const core = createCore();
    core.setMenuMode(true);
    down(core, 1, 0, -200);
    expect(core.read().attack).toBe(true);
    up(core, 1, 0, -200);
    expect(core.read().attack).toBe(false);
    down(core, 2, 0, -200);
    expect(core.read().attack).toBe(true);
    expect(core.read().attack).toBe(false);
  });

  it('does not confirm when the tap lands on a control area', () => {
    const core = createCore();
    core.setMenuMode(true);
    // Busy joystick zone: a second finger here is ignored, not a tap.
    down(core, 1, 50, 0);
    down(core, 2, -40, 10);
    up(core, 2, -40, 10);
    expect(core.read()).toEqual({ ...emptyRaw(), moveX: 1 });
    expect(core.read()).toEqual({ ...emptyRaw(), moveX: 1 });
    // Held Attack button: another finger on it is not a confirm tap either.
    down(core, 3, 340, 340);
    down(core, 4, 350, 350);
    expect(core.read()).toEqual({ ...emptyRaw(), moveX: 1, attack: true });
    expect(core.read()).toEqual({ ...emptyRaw(), moveX: 1, attack: true });
  });

  it('a tap on an action button is a hold, not a one-cycle tap', () => {
    const core = createCore();
    core.setMenuMode(true);
    down(core, 1, 340, 340);
    expect(core.read().attack).toBe(true);
    // Still held (button latch semantics) until released.
    expect(core.read().attack).toBe(true);
    up(core, 1, 340, 340);
    expect(core.read().attack).toBe(false);
  });
});

describe('TouchInputCore robustness', () => {
  it('releases only the canceled pointer', () => {
    const core = createCore();
    down(core, 1, 50, 0);
    down(core, 2, 340, 340);
    cancel(core, 1, 50, 0);
    expect(core.read()).toEqual({ ...emptyRaw(), attack: true });
    up(core, 2, 340, 340);
    expect(core.read()).toEqual(emptyRaw());
  });

  it('reset() (blur/pagehide/hidden) releases joystick, buttons, and pending tap', () => {
    const core = createCore();
    core.setMenuMode(true);
    down(core, 1, 50, 0);
    down(core, 2, 340, 340);
    down(core, 3, 240, 340);
    down(core, 4, 0, -200); // pending tap, not read yet
    core.reset();
    expect(core.read()).toEqual(emptyRaw());
    expect(core.read()).toEqual(emptyRaw());
  });

  it('ignores every pointer event while disabled', () => {
    const core = createCore();
    core.setMenuMode(true);
    down(core, 1, 50, 0);
    core.setEnabled(false);
    expect(core.read()).toEqual(emptyRaw());
    // While disabled: nothing can stick.
    down(core, 2, 340, 340);
    down(core, 3, 0, -200);
    move(core, 1, -50, 0);
    expect(core.read()).toEqual(emptyRaw());
    expect(core.read()).toEqual(emptyRaw());
    // Re-enabled: the core starts clean, no leaked state.
    core.setEnabled(true);
    expect(core.read()).toEqual(emptyRaw());
    down(core, 4, 340, 340);
    expect(core.read()).toEqual({ ...emptyRaw(), attack: true });
  });

  it('setEnabled(false) resets state and hides input (toggle off)', () => {
    const core = createCore();
    down(core, 1, 50, 0);
    down(core, 2, 340, 340);
    core.setEnabled(false);
    expect(core.isEnabled()).toBe(false);
    expect(core.read()).toEqual(emptyRaw());
    expect(core.joystickActive()).toBe(false);
  });
});

describe('mergeRawInputs (keyboard + touch)', () => {
  it('sums axes and clamps to [-1, 1]', () => {
    expect(mergeRawInputs(emptyRaw(), emptyRaw())).toEqual(emptyRaw());
    const bothRight = mergeRawInputs({ ...emptyRaw(), moveX: 1 }, { ...emptyRaw(), moveX: 1 });
    expect(bothRight.moveX).toBe(1);
    const bothLeft = mergeRawInputs({ ...emptyRaw(), moveX: -1 }, { ...emptyRaw(), moveX: -1 });
    expect(bothLeft.moveX).toBe(-1);
    const opposed = mergeRawInputs(
      { ...emptyRaw(), moveX: 1, moveY: 1 },
      { ...emptyRaw(), moveX: 1, moveY: -1 },
    );
    expect(opposed.moveX).toBe(1);
    expect(opposed.moveY).toBe(0);
    const fractional = mergeRawInputs(
      { ...emptyRaw(), moveX: 0.5, moveY: -0.5 },
      { ...emptyRaw(), moveX: 0.6, moveY: 0.6 },
    );
    expect(fractional.moveX).toBe(1);
    expect(fractional.moveY).toBeCloseTo(0.1);
  });

  it('logical-ORs every button', () => {
    const merged = mergeRawInputs(
      { ...emptyRaw(), attack: true, special: true },
      { ...emptyRaw(), jump: true, pause: true },
    );
    expect(merged).toEqual({
      moveX: 0,
      moveY: 0,
      attack: true,
      jump: true,
      special: true,
      pause: true,
    });
    expect(mergeRawInputs(emptyRaw(), emptyRaw())).toEqual(emptyRaw());
  });
});

describe('initialTouchEnabled (auto-detect default)', () => {
  it('starts ON when the browser reports a coarse (touch) pointer', () => {
    expect(initialTouchEnabled(true, 0)).toBe(true);
  });

  it('starts ON when the browser reports touch points even without the media query', () => {
    expect(initialTouchEnabled(false, 5)).toBe(true);
    expect(initialTouchEnabled(false, 1)).toBe(true);
  });

  it('starts OFF for keyboard-only browsers (no coarse pointer, no touch points)', () => {
    expect(initialTouchEnabled(false, 0)).toBe(false);
  });

  it('starts ON when both signals agree the device is touch-capable', () => {
    expect(initialTouchEnabled(true, 10)).toBe(true);
  });
});

describe('touch input through the shared InputTracker', () => {
  it('a menu tap produces exactly one attackPressed edge', () => {
    const core = createCore();
    const tracker = new InputTracker();
    core.setMenuMode(true);
    down(core, 1, 0, -200);
    const frames = [0, 1, 2].map(() => tracker.update(core.read()));
    expect(frames.map((frame) => frame.attackPressed)).toEqual([true, false, false]);
    expect(frames.map((frame) => frame.attack)).toEqual([true, false, false]);
  });

  it('a held button produces one edge on press and none while held', () => {
    const core = createCore();
    const tracker = new InputTracker();
    down(core, 1, 340, 340);
    const pressed = [0, 1, 2].map(() => tracker.update(core.read()).attackPressed);
    expect(pressed).toEqual([true, false, false]);
    up(core, 1, 340, 340);
    const released = [0, 1].map(() => tracker.update(core.read()).attackPressed);
    expect(released).toEqual([false, false]);
  });
});
