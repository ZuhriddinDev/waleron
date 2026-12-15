import { settings } from '../settings/settings.js';

export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.justPressed = new Set();
    this.mouseDown = new Set();
    this.mouseJustPressed = new Set();
    this.dx = 0;
    this.dy = 0;
    this.locked = false;
    this.enabled = false;
    this.onLockChange = null;

    window.addEventListener('keydown', (e) => {
      if (!this.enabled || e.repeat) return;
      if (['Space', 'ControlLeft', 'Tab'].includes(e.code)) e.preventDefault();
      this.justPressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    window.addEventListener('mousedown', (e) => {
      if (!this.locked || !this.enabled) return;
      this.mouseDown.add(e.button);
      this.mouseJustPressed.add(e.button);
    });
    window.addEventListener('mouseup', (e) => this.mouseDown.delete(e.button));

    window.addEventListener('mousemove', (e) => {
      if (this.locked && this.enabled) {
        this.dx += e.movementX;
        this.dy += e.movementY;
      }
    });

    window.addEventListener('contextmenu', (e) => {
      if (this.enabled) e.preventDefault();
    });

    window.addEventListener('blur', () => {
      this.reset();
    });

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked) {
        this.reset();
      }
      this.onLockChange?.(this.locked);
    });
  }

  reset() {
    this.keys.clear();
    this.mouseDown.clear();
    this.endFrame();
  }

  lock() {
    try {
      const p = this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch {}
  }

  unlock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  isDown(code) { return this.keys.has(code); }
  wasPressed(code) {
    if (this.justPressed.has(code)) return true;
    if (code === 'KeyE' && settings.current?.controls?.interact) {
      return this.justPressed.has(settings.current.controls.interact);
    }
    if (code === 'KeyR' && settings.current?.controls?.reload) {
      return this.justPressed.has(settings.current.controls.reload);
    }
    return false;
  }
  isMouseDown(btn) { return this.mouseDown.has(btn); }
  wasMousePressed(btn) { return this.mouseJustPressed.has(btn); }

  endFrame() {
    this.justPressed.clear();
    this.mouseJustPressed.clear();
    this.dx = 0;
    this.dy = 0;
  }
}
