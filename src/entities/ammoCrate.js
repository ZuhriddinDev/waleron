import * as THREE from 'three';
import { getTerrainHeight } from '../engine/physics.js';
import { assets } from '../engine/assets.js';
import { pbr } from '../engine/pbr.js';
import { envPBR } from '../env/pbrTextures.js';
import { sound } from '../audio/sound.js';
import { settings, formatKeyCode } from '../settings/settings.js';

/**
 * Haqiqiy 3D GLB Harbiy O'q-dori va Granata Qutisi (`public/models/ammo_crate.glb` — `[E]` tugmasi bilan to'ldirish).
 */
export function createAmmoCrateVisual(targetLength = 1.16) {
  const holder = new THREE.Group();

  const wTex = envPBR.woodenAmmoCrate(1, 1);
  const fbMat = envPBR.getSharedMaterial('ammo_crate_fb_mat', () => new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: wTex.map,
    normalMap: wTex.normalMap,
    roughnessMap: wTex.roughnessMap,
    roughness: 0.78,
    metalness: 0.14,
  }));
  const geoKey = `ammo_crate_fb_geo_${Math.round(targetLength * 100)}`;
  const fbGeo = pbr.geoCache?.get(geoKey) || (() => {
    const bg = new THREE.BoxGeometry(targetLength, targetLength * 0.52, targetLength * 0.72);
    bg.translate(0, targetLength * 0.26, 0);
    pbr.geoCache?.set(geoKey, bg);
    return bg;
  })();

  const fallback = new THREE.Mesh(fbGeo, fbMat);
  fallback.castShadow = true;
  fallback.receiveShadow = true;
  holder.add(fallback);

  assets.attachWhenReady(
    'prop_ammo_crate',
    { mode: 'vehicle', targetLength },
    (glbMesh) => {
      fallback.visible = false;
      glbMesh.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      holder.add(glbMesh);
    }
  );

  return holder;
}

export class AmmoCrateManager {
  constructor(scene) {
    this.scene = scene;
    this.crates = [];
    this.iconGeo = pbr.geoCache?.get('ammo_crate_icon_geo') || (() => {
      const ig = new THREE.OctahedronGeometry(0.16, 0);
      pbr.geoCache?.set('ammo_crate_icon_geo', ig);
      return ig;
    })();
    this.iconMat = envPBR.getSharedMaterial('ammo_crate_icon_mat', () => new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  }

  addCrate(x, z, customY = null) {
    const y = customY !== null ? customY : getTerrainHeight(x, z);
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const crateModel = createAmmoCrateVisual(1.18);
    const icon = new THREE.Mesh(this.iconGeo, this.iconMat);
    icon.position.y = 1.08;

    const light = new THREE.PointLight(0xfacc15, 2.2, 5.5);
    light.position.y = 1.1;

    group.add(crateModel, icon, light);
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
        if (typeof player.grenades.smokeCount === 'number') {
          player.grenades.smokeCount = Math.max(player.grenades.smokeCount, 2);
        }
        if (typeof player.stims === 'number') {
          player.stims = Math.max(player.stims, player.maxStims || 3);
        }
        nearCrate.cooldown = 18;
        sound.ammoResupply();
        sound.playTacticalVoice?.('tac_tarpeda_ammo');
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
