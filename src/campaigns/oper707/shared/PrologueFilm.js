import { MathUtils } from 'three';
import { getCanyonCenterX, getTerrainHeight } from '../../../engine/physics.js';

export class PrologueFilm {
  constructor(root) {
    this.frame = document.createElement('div');
    this.frame.className = 'prologue-film';
    this.frame.hidden = true;
    this.frame.innerHTML = '<div class="prologue-film-title"><span></span><strong></strong></div>';
    this.title = this.frame.firstElementChild;
    root.append(this.frame);
  }

  show(location, title) {
    this.frame.hidden = false;
    if (!title) return;
    this.title.firstElementChild.textContent = location;
    this.title.lastElementChild.textContent = title;
    this.title.hidden = false;
  }

  clearTitle() {
    this.title.hidden = true;
  }

  hide() {
    this.frame.hidden = true;
    this.clearTitle();
  }

  dispose() {
    this.frame.remove();
  }

  updateOpening(camera, time, generalZ) {
    const { lerp, smoothstep } = MathUtils;
    let fov;
    if (time < 2.9) {
      const x = getCanyonCenterX(-167);
      const y = getTerrainHeight(x, -167);
      const push = smoothstep(time, 0, 2.9);
      camera.position.set(x + 0.55 - push * 0.22, y + 0.36, -165.65 - push * 0.38);
      camera.lookAt(x, y + 0.27, -167);
      fov = 36;
    } else if (time < 5.8) {
      const p = smoothstep(time, 2.9, 5.8);
      const z = lerp(-138, -167, p);
      const x = getCanyonCenterX(z);
      camera.position.set(x + lerp(11, 6, p), getTerrainHeight(x, z) + lerp(19, 13, p), z);
      camera.lookAt(getCanyonCenterX(z - 55), getTerrainHeight(0, z - 55) + 5, z - 55);
      fov = 53;
    } else if (time < 11.8) {
      const p = smoothstep(time, 5.8, 11.8);
      camera.position.set(lerp(-12, -6, p), 2.45, lerp(-7, -5, p));
      camera.lookAt(lerp(-2, 0, p), 1.48, -9);
      fov = 44;
    } else {
      const p = smoothstep(time, 11.8, 20.7);
      camera.position.set(lerp(-1.9, 0.35, p), 1.72, generalZ + lerp(3.9, 2.4, p));
      camera.lookAt(0, 1.57, generalZ);
      fov = 37;
    }
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }
}
