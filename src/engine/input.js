// Turns keyboard, pointer and on-screen buttons into one per-step input frame.
export const ACTIONS = ['left', 'right', 'up', 'down', 'a', 'b'];

export const KEY_ACTIONS = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  Space: 'a', KeyX: 'a',
  KeyC: 'b', ShiftLeft: 'b', ShiftRight: 'b',
};

const BLOCK_DEFAULT = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);
const SWIPE_PX = 18;

const flags = () => Object.fromEntries(ACTIONS.map((a) => [a, false]));

/** An input frame with nothing pressed; tests pass overrides. */
export function makeFrame(over = {}) {
  return {
    held: { ...flags(), ...over.held },
    pressed: { ...flags(), ...over.pressed },
    released: { ...flags(), ...over.released },
    keys: over.keys ?? new Set(),
    keyPressed: over.keyPressed ?? new Set(),
    pointer: { x: 0, y: 0, down: false, pressed: false, released: false, moved: false, ...over.pointer },
    pointers: over.pointers ?? [],
  };
}

export class Input {
  constructor() {
    this.keys = new Set();
    this.virtual = new Set();
    this.pressedActions = new Set();
    this.releasedActions = new Set();
    this.keyPressed = new Set();
    this.pointers = new Map();
    this.pointer = { x: 0, y: 0, down: false, pressed: false, released: false, moved: false };
    this.swipe = false;
    this.canvas = null;
    this.size = { w: 1, h: 1 };
  }

  heldAction(action) {
    if (this.virtual.has(action)) return true;
    for (const code of this.keys) if (KEY_ACTIONS[code] === action) return true;
    return false;
  }

  attachKeyboard(target = window) {
    const isField = (e) => e.target instanceof HTMLElement && e.target.matches('input, select, textarea');
    const down = (e) => {
      if (isField(e)) return;
      if (BLOCK_DEFAULT.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      this.keyPressed.add(e.code);
      const action = KEY_ACTIONS[e.code];
      if (action) this.pressedActions.add(action);
    };
    const up = (e) => {
      this.keys.delete(e.code);
      const action = KEY_ACTIONS[e.code];
      if (action) this.releasedActions.add(action);
    };
    const blur = () => this.releaseAll();
    target.addEventListener('keydown', down);
    target.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      target.removeEventListener('keydown', down);
      target.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      this.releaseAll();
    };
  }

  toGame(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * this.size.w,
      y: ((e.clientY - rect.top) / rect.height) * this.size.h,
    };
  }

  attachCanvas(canvas, size, { swipe = false } = {}) {
    this.canvas = canvas;
    this.size = size;
    this.swipe = swipe;
    const down = (e) => {
      e.preventDefault();
      canvas.setPointerCapture?.(e.pointerId);
      const p = this.toGame(e);
      this.pointers.set(e.pointerId, { ...p, sx: e.clientX, sy: e.clientY });
      Object.assign(this.pointer, p, { down: true, pressed: true, moved: true });
    };
    const move = (e) => {
      const p = this.toGame(e);
      const tracked = this.pointers.get(e.pointerId);
      if (tracked) {
        Object.assign(tracked, p);
        if (this.swipe) this.detectSwipe(tracked, e);
      }
      if (tracked || e.pointerType === 'mouse') Object.assign(this.pointer, p, { moved: true });
    };
    const up = (e) => {
      this.pointers.delete(e.pointerId);
      if (this.pointers.size === 0) {
        this.pointer.down = false;
        this.pointer.released = true;
      }
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      this.pointers.clear();
      this.pointer.down = false;
    };
  }

  detectSwipe(tracked, e) {
    const dx = e.clientX - tracked.sx;
    const dy = e.clientY - tracked.sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX) return;
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    this.pressedActions.add(dir);
    tracked.sx = e.clientX;
    tracked.sy = e.clientY;
  }

  /** On-screen buttons. */
  virtualDown(action) {
    if (!this.virtual.has(action)) this.pressedActions.add(action);
    this.virtual.add(action);
  }

  virtualUp(action) {
    if (this.virtual.delete(action)) this.releasedActions.add(action);
  }

  releaseAll() {
    for (const code of this.keys) {
      const action = KEY_ACTIONS[code];
      if (action) this.releasedActions.add(action);
    }
    this.keys.clear();
    this.virtual.clear();
    this.pointers.clear();
    this.pointer.down = false;
  }

  /** Forget presses made while the game wasn't running (menus, pause). */
  clearPressed() {
    this.pressedActions.clear();
    this.releasedActions.clear();
    this.keyPressed.clear();
    this.pointer.pressed = false;
    this.pointer.released = false;
  }

  /** Called once per fixed step: presses are delivered to exactly one step. */
  snapshot() {
    const frame = makeFrame({
      keys: new Set(this.keys),
      keyPressed: new Set(this.keyPressed),
      pointer: { ...this.pointer },
      pointers: [...this.pointers.entries()].map(([id, p]) => ({ id, x: p.x, y: p.y })),
    });
    for (const a of ACTIONS) {
      frame.held[a] = this.heldAction(a);
      frame.pressed[a] = this.pressedActions.has(a);
      frame.released[a] = this.releasedActions.has(a);
    }
    this.clearPressed();
    this.pointer.moved = false;
    return frame;
  }
}
