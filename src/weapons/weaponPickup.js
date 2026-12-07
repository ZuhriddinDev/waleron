import * as THREE from 'three';
import { moveBody } from '../engine/physics.js';
import { createWorldWeaponMesh, WEAPON_CATALOG } from './ak74.js';
import { settings, formatKeyCode } from '../settings/settings.js';

const MAX_DROPPED_WEAPONS = 14;

/**
 * WALERON — Call of Duty Uslubidagi Yerdan 3D Qurol Olish (Weapon Pickup) Tizimi:
 *  - Dushman yo'q qilinganda uning qo'lidagi haqiqiy 3D qurol modeli fizika bilan yerga tushadi.
 *  - Qurol yerga tegib biroz sakraydi va tabiiy yonboshlab to'xtaydi (floating icon EMAS!).
 *  - O'yinchi yaqinlashganda qurol nomi va o'q miqdori ko'rsatiladi; [E] bosilganda olinadi yoki almashtiriladi.
 *  - Eski almashtirilgan qurol ham yerga haqiqiy 3D model bo'lib tushadi!
 *  - FPS barqarorligi uchun yerdagi qurollar soni MAX_DROPPED_WEAPONS = 14 bilan cheklanadi.
 */
export class WeaponPickupManager {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
  }

  spawnDroppedWeapon({ weaponId = 'ak74', pos, yaw = 0, mag = null, reserve = null, tossDir = null }) {
    const meta = WEAPON_CATALOG[weaponId] || WEAPON_CATALOG.ak74;
    const magCount = mag !== null ? mag : Math.max(4, Math.floor(meta.defaultMag * (0.45 + Math.random() * 0.55)));
    const resCount = reserve !== null ? reserve : Math.floor(meta.defaultRes * (0.35 + Math.random() * 0.40));

    // Limitdan oshsa eng eski tushgan qurolni xotiradan tozalash
    if (this.items.length >= MAX_DROPPED_WEAPONS) {
      const oldest = this.items.shift();
      this.scene.remove(oldest.root);
    }

    const root = new THREE.Group();
    const mesh = createWorldWeaponMesh(weaponId);
    mesh.scale.setScalar(1.06);
    // Qurol yerga yonboshlab haqiqiy holatda yotadi (yer sirtidan balandda, botib qolmaydi!)
    mesh.rotation.set(0.06, 0, Math.PI * 0.48);
    mesh.position.y = 0.095;
    root.add(mesh);

    const startPos = pos.clone();
    startPos.y += 0.65;
    root.position.copy(startPos);
    root.rotation.y = yaw + (Math.random() - 0.5) * 0.8;
    this.scene.add(root);

    const vel = new THREE.Vector3(
      tossDir ? tossDir.x * 2.6 : (Math.random() - 0.5) * 2.2,
      2.1 + Math.random() * 1.1,
      tossDir ? tossDir.z * 2.6 : (Math.random() - 0.5) * 2.2
    );

    const entry = {
      weaponId,
      name: meta.name,
      mag: magCount,
      reserve: resCount,
      root,
      mesh,
      pos: startPos,
      vel,
      spinVel: (Math.random() - 0.5) * 5.0,
      settled: false,
      age: 0,
    };
    this.items.push(entry);
    return entry;
  }

  /**
   * Har kadrda tushgan qurollar fizikasini yangilaydi va eng yaqin qurol uchun HUD ko'rsatmasini qaytaradi.
   */
  update(dt, player, input, hud, colliders, allowInteract = true) {
    let nearest = null;
    let bestDist = 2.35;

    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.age += dt;

      if (!it.settled) {
        it.vel.x *= Math.exp(-3.5 * dt);
        it.vel.z *= Math.exp(-3.5 * dt);
        const onGround = moveBody(it.pos, it.vel, dt, 0.18, 0.16, colliders);
        it.root.rotation.y += it.spinVel * dt;
        it.spinVel *= Math.exp(-4.5 * dt);
        if (onGround && Math.abs(it.vel.y) < 0.25 && Math.hypot(it.vel.x, it.vel.z) < 0.18) {
          it.settled = true;
          it.vel.set(0, 0, 0);
        }
        it.root.position.copy(it.pos);
      }

      if (allowInteract && player.alive && it.age > 0.25) {
        const dy = Math.abs((player.pos.y + 0.4) - it.pos.y);
        const d = Math.hypot(player.pos.x - it.pos.x, player.pos.z - it.pos.z);
        if (dy < 1.8 && d < bestDist) {
          bestDist = d;
          nearest = { item: it, index: i };
        }
      }
    }

    if (!nearest || !allowInteract) return null;

    const it = nearest.item;
    const iKey = settings.current.controls.interact || 'KeyE';
    const hasSame = player.weapons.weapons.some((w) => w.id === it.weaponId);
    const prompt = hasSame
      ? `[${formatKeyCode(iKey)}] — ${it.name} O'Q-DORISINI OLISH (+${it.mag})`
      : `[${formatKeyCode(iKey)}] — ${it.name} OLISH (${it.mag}/${it.reserve})`;

    if (input.wasPressed(iKey)) {
      this.scene.remove(it.root);
      this.items.splice(nearest.index, 1);

      const res = player.weapons.pickupOrSwapWeapon(it.weaponId, it.mag, it.reserve);
      if (res.ammoOnly) {
        hud?.showToast(`${res.weaponName}: +${res.addedAmmo} O'Q QO'SHILDI`);
      } else {
        hud?.showToast(`${res.weaponName} QABUL QILINDI!`);
        if (res.droppedWeapon) {
          const look = player.getAimDirection();
          this.spawnDroppedWeapon({
            weaponId: res.droppedWeapon.id,
            pos: player.pos.clone(),
            yaw: player.yaw,
            mag: res.droppedWeapon.mag,
            reserve: res.droppedWeapon.reserve,
            tossDir: look,
          });
        }
      }
      return null;
    }

    return prompt;
  }

  clear() {
    for (const it of this.items) this.scene.remove(it.root);
    this.items = [];
  }

  dispose() {
    this.clear();
  }
}
