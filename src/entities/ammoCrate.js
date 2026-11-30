import * as THREE from 'three';
import { getTerrainHeight } from '../engine/physics.js';
import { sound } from '../audio/sound.js';
import { settings, formatKeyCode } from '../settings/settings.js';

/**
 * Qayta ishlatiluvchi 3D Harbiy O'q-dori va Granata Qutisi (`[E]` tugmasi bilan to'ldirish).
 */
export class AmmoCrateManager {
  constructor(scene) {
    this.scene = scene;
    this.crates = [];
    this.boxGeo = new THREE.BoxGeometry(1.15, 0.55, 0.72);
    this.lidGeo = new THREE.BoxGeometry(1.20, 0.10, 0.76);
    this.boxMat = new THREE.MeshStandardMaterial({ color: 0x2d4a2b, roughness: 0.72, metalness: 0.18 });
    this.strapMat = new THREE.MeshStandardMaterial({ color: 0x1b261a, roughness: 0.5, metalness: 0.5 });
    this.iconGeo = new THREE.OctahedronGeometry(0.18, 0);
    this.iconMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  }

  addCrate(x, z, customY = null) {
    const y = customY !== null ? customY : getTerrainHeight(x, z);
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const body = new THREE.Mesh(this.boxGeo, this.boxMat);
    body.position.y = 0.275;
    body.castShadow = true;
    body.receiveShadow = true;

    const lid = new THREE.Mesh(this.lidGeo, this.strapMat);
    lid.position.y = 0.56;

    const icon = new THREE.Mesh(this.iconGeo, this.iconMat);
    icon.position.y = 1.08;

    const light = new THREE.PointLight(0xfacc15, 2.2, 5.5);
    light.position.y = 1.1;

    group.add(body, lid, icon, light);
    this.scene.add(group);

    const entry = { group, icon, light, pos: new THREE.Vector3(x, y, z), cooldown: 0 };
    this.crates.push(entry);
    return entry;
  }

  /** Har kadrda tekshiradi: yaqin bo'lsa HUD prompt qaytaradi, E bosilsa o'q-dorini to'ldiradi */
  update(dt, time, player, input, hud) {
    let nearCrate = null;
    for (const c of this.crates) {
      if (c.cooldown > 0) c.cooldown = Math.max(0, c.cooldown - dt);
      const ready = c.cooldown <= 0;
      c.icon.visible = ready;
      c.light.intensity = ready ? 2.0 + Math.sin(time * 4) * 0.5 : 0;
      if (ready) {
        c.icon.rotation.y = time * 2.4;
        c.icon.position.y = 1.06 + Math.sin(time * 3.2) * 0.08;
        if (player.pos.distanceTo(c.pos) <= 3.0) {
          nearCrate = c;
        }
      }
    }

    if (nearCrate) {
      const iKey = formatKeyCode(settings.current.controls.interact);
      hud.setInteractPrompt(`[${iKey}] — O‘Q-DORI, GRANATA VA UKOLNI TO‘LDIRISH`);
      if (input.wasPressed(settings.current.controls.interact)) {
        player.weapons.refillAllReserve();
        player.grenades.count = Math.max(player.grenades.count, 3);
        player.grenades.flashCount = Math.max(player.grenades.flashCount, 2);
        if (typeof player.stims === 'number') {
          player.stims = Math.max(player.stims, player.maxStims || 3);
        }
        nearCrate.cooldown = 18; // 18s dan keyin yana ishlatish mumkin
        sound.ammoResupply();
        hud.showToast("O‘Q-DORI TO‘LDIRILDI · GRANATA: 3 · UKOL: 3/3");
      }
      return true;
    }
    return false;
  }

  dispose() {
    for (const c of this.crates) this.scene.remove(c.group);
    this.crates = [];
  }
}
