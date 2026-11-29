import * as THREE from 'three';

export class ViewmodelSpring {
  constructor(frequency) {
    this.frequency = frequency;
    this.value = 0;
    this.velocity = 0;
  }

  update(target, dt) {
    const offset = this.value - target;
    const rate = this.velocity + offset * this.frequency;
    const decay = Math.exp(-this.frequency * dt);
    this.value = target + (offset + rate * dt) * decay;
    this.velocity = (this.velocity - this.frequency * rate * dt) * decay;
    return this.value;
  }

  reset() {
    this.value = 0;
    this.velocity = 0;
  }
}

export function createMuzzleFlashTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(64, 64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const dx = (x - 31.5) / 32;
      const dy = (y - 31.5) / 32;
      const radius = Math.hypot(dx, dy);
      const rays = Math.pow(Math.abs(Math.cos(Math.atan2(dy, dx) * 3)), 16);
      const opacity = Math.max(0, 1 - radius) * Math.min(1, Math.exp(-radius * 10) + rays * 0.8);
      const offset = (y * 64 + x) * 4;
      image.data[offset] = 255;
      image.data[offset + 1] = 218 + Math.round(opacity * 37);
      image.data[offset + 2] = 120 + Math.round(opacity * 135);
      image.data[offset + 3] = Math.round(opacity * 255);
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
