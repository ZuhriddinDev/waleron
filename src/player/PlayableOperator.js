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
    // 1-shaxs kamerada yarim ko'rinadigan tana g'alati kesilib chiqmasligi uchun o'chirilgan
    this.rig.visible = false;
  }

  hide() {
    this.rig.visible = false;
    this.phase = 0;
    this.rig.scale.y = 1;
  }
}
