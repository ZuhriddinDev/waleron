import * as THREE from 'three';
import { getTerrainHeight } from './physics.js';

export class CasingEffects {
  constructor(scene, capacity = 28) {
    const geometry = new THREE.CylinderGeometry(0.006, 0.0065, 0.038, 6);
    geometry.rotateX(Math.PI / 2);
    const material = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.88, roughness: 0.26 });
    this.mesh = new THREE.InstancedMesh(geometry, material, capacity);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.mesh);
    this.cases = Array.from({ length: capacity }, () => ({
      life: 0,
      position: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      spin: new THREE.Vector3(),
      rotation: new THREE.Euler(),
      bounced: false,
    }));
    this.cursor = 0;
    this.transform = new THREE.Object3D();
  }

  spawn(origin, right, up) {
    const casing = this.cases[this.cursor];
    this.cursor = (this.cursor + 1) % this.cases.length;
    casing.life = 1.6;
    casing.bounced = false;
    casing.position.copy(origin);
    casing.velocity.copy(right).multiplyScalar(2.2 + Math.random() * 1.1)
      .addScaledVector(up, 1.4 + Math.random() * 0.8);
    casing.spin.set(14 + Math.random() * 12, 10 + Math.random() * 14, 16 + Math.random() * 12);
    casing.rotation.set(0, 0, 0);
  }

  update(dt, onImpact) {
    let visible = 0;
    for (const casing of this.cases) {
      if (casing.life <= 0) continue;
      casing.life -= dt;
      if (casing.life <= 0) continue;
      casing.velocity.y -= 18 * dt;
      casing.position.addScaledVector(casing.velocity, dt);
      const ground = getTerrainHeight(casing.position.x, casing.position.z) + 0.015;
      if (casing.position.y <= ground) {
        casing.position.y = ground;
        const speed = -casing.velocity.y;
        if (!casing.bounced && speed > 0.3) onImpact?.(casing.position);
        casing.bounced = true;
        casing.velocity.y = Math.max(0, speed) * 0.35;
        casing.velocity.x *= 0.55;
        casing.velocity.z *= 0.55;
        casing.spin.multiplyScalar(0.58);
      }
      casing.rotation.x += casing.spin.x * dt;
      casing.rotation.y += casing.spin.y * dt;
      casing.rotation.z += casing.spin.z * dt;
      this.transform.position.copy(casing.position);
      this.transform.rotation.copy(casing.rotation);
      this.transform.updateMatrix();
      this.mesh.setMatrixAt(visible++, this.transform.matrix);
    }
    this.mesh.count = visible;
    if (visible) this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear() {
    for (const casing of this.cases) casing.life = 0;
    this.mesh.count = 0;
  }
}
