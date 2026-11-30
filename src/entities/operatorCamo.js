import * as THREE from 'three';
import { pbr } from '../engine/pbr.js';

const camoTextures = new Map();

export function getCamoTexture(kind) {
  if (camoTextures.has(`camo_${kind}`)) return camoTextures.get(`camo_${kind}`);
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');

  const palettes = {
    multicam: ['#4a5c39', '#8c7a54', '#2e3c24', '#634d35', '#a89872'],
    navy_digital: ['#161c28', '#2a354d', '#0d1017', '#3c4b68', '#1f2838'],
    desert_camo: ['#c2a37a', '#9c7d56', '#d8c2a0', '#6e543a', '#ae8f67'],
    woodland: ['#384c2e', '#4f3a27', '#1c2618', '#5e7046', '#2b3a23'],
  };
  const pal = palettes[kind] || palettes.multicam;
  g.fillStyle = pal[0];
  g.fillRect(0, 0, 128, 128);

  // Deterministik kamuflyaj naqshi (har safar bir xil aniq ko'rinish)
  let seed = kind.length * 97 + 31;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed & 0xffff) / 65536;
  };

  if (kind === 'navy_digital') {
    for (let i = 0; i < 220; i++) {
      g.fillStyle = pal[1 + (i % (pal.length - 1))];
      const px = Math.floor(rand() * 32) * 4;
      const py = Math.floor(rand() * 32) * 4;
      const pw = (1 + Math.floor(rand() * 4)) * 4;
      const ph = (1 + Math.floor(rand() * 3)) * 4;
      g.fillRect(px, py, pw, ph);
    }
  } else {
    for (let i = 0; i < 150; i++) {
      g.fillStyle = pal[1 + (i % (pal.length - 1))];
      const cx = rand() * 128;
      const cy = rand() * 128;
      const rw = 6 + rand() * 18;
      const rh = 4 + rand() * 11;
      g.save();
      g.translate(cx, cy);
      g.rotate((rand() - 0.5) * 1.4);
      g.beginPath();
      g.ellipse(0, 0, rw * 0.56, rh * 0.65, 0, 0, Math.PI * 2);
      g.ellipse(rw * 0.38, -rh * 0.32, rw * 0.30, rh * 0.45, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  camoTextures.set(`camo_${kind}`, tex);
  pbr.texCache?.set(`rig_camo_${kind}`, tex);
  return tex;
}

