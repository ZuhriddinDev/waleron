import * as THREE from 'three';

export class ObjectiveGuide {
  constructor(root) {
    this.until = 0;
    this.world = new THREE.Vector3();
    this.local = new THREE.Vector3();
    this.projected = new THREE.Vector3();
    this.element = document.createElement('div');
    this.element.className = 'objective-guide';
    this.element.hidden = true;
    this.element.innerHTML = '<i aria-hidden="true"></i><span></span>';
    this.arrow = this.element.firstElementChild;
    this.distance = this.element.lastElementChild;
    this.caption = document.createElement('div');
    this.caption.className = 'objective-guide-caption';
    this.caption.hidden = true;
    root.append(this.element, this.caption);
  }

  showFor(now) {
    this.until = now + 4500;
  }

  hide() {
    this.until = 0;
    this.element.hidden = true;
    this.caption.hidden = true;
  }

  update(now, camera, playerPosition, point, objectiveText) {
    if (now >= this.until) {
      if (this.until) this.hide();
      return;
    }

    this.caption.hidden = !objectiveText;
    if (this.caption.textContent !== objectiveText) this.caption.textContent = objectiveText;
    this.element.hidden = !point;
    if (!point) return;

    const y = Number.isFinite(point.y) ? point.y + 0.8 : playerPosition.y + 1.35;
    this.world.set(point.x, y, point.z);
    camera.updateWorldMatrix(true, false);
    this.local.copy(this.world).applyMatrix4(camera.matrixWorldInverse);
    this.projected.copy(this.world).project(camera);

    const { x, y: screenY } = this.projected;
    const onScreen = this.local.z < -camera.near && Math.abs(x) <= 0.82 && Math.abs(screenY) <= 0.72;
    let markerX = x;
    let markerY = screenY;
    if (!onScreen) {
      const behind = this.local.z >= -camera.near;
      const horizontal = behind ? this.local.x : x;
      const vertical = behind ? 0 : screenY;
      const scale = Math.max(Math.abs(horizontal) / 0.82, Math.abs(vertical) / 0.72);
      markerX = scale > 0.0001 ? horizontal / scale : 0.82;
      markerY = scale > 0.0001 ? vertical / scale : 0;
    }

    this.element.classList.toggle('offscreen', !onScreen);
    this.element.style.left = `${(markerX + 1) * 50}%`;
    this.element.style.top = `${(1 - markerY) * 50}%`;
    this.arrow.style.rotate = onScreen ? '45deg' : `${Math.atan2(-markerY, markerX)}rad`;
    const meters = Math.round(Math.hypot(point.x - playerPosition.x, point.z - playerPosition.z));
    const label = `${meters} m`;
    if (this.distance.textContent !== label) this.distance.textContent = label;
  }
}
