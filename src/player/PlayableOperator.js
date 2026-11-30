import * as THREE from 'three';
import { buildAnatomicalSoldier, updateSoldierAnimation } from '../entities/characterRig.js';

export class PlayableOperator {
  constructor(scene) {
    this.rig = buildAnatomicalSoldier({ role: 'tarpeda', cacheKey: 'player_tarpeda_body' });
    this.rig.name = 'playable_tarpeda_body';
    this.rig.userData.torso.visible = false;
    this.rig.traverse((part) => {
      if (part.isMesh) part.castShadow = false;
    });
    this.rig.visible = false;
    this.phase = 0;
    scene.add(this.rig);
  }

  update(player, dt, visible) {
    this.rig.visible = visible && player.pitch < -0.62 && !player.weapons.isScopeOverlayActive;
    if (!this.rig.visible) return;

    const speed = Math.hypot(player.vel.x, player.vel.z);
    this.phase += dt * speed * 2.2;
    this.rig.position.copy(player.pos);
    this.rig.position.x += Math.sin(player.yaw) * 0.10;
    this.rig.position.z += Math.cos(player.yaw) * 0.10;
    this.rig.rotation.y = player.yaw;
    this.rig.scale.y = THREE.MathUtils.lerp(this.rig.scale.y, player.crouched ? 0.74 : 1,
      1 - Math.exp(-12 * dt));
    updateSoldierAnimation(this.rig, {
      dt,
      speed: player.onGround ? speed : 0,
      walkPhase: this.phase,
      crouched: player.crouched,
    });
  }

  hide() {
    this.rig.visible = false;
    this.phase = 0;
    this.rig.scale.y = 1;
  }
}
