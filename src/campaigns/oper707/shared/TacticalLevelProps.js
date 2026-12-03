import * as THREE from 'three';
import { getCanyonCenterX, getTerrainHeight, makeBoxCollider } from '../../../engine/physics.js';
import { sound } from '../../../audio/sound.js';
import { envPBR } from '../../../env/pbrTextures.js';

let _coneTex = null;
function getLightConeTexture() {
  if (_coneTex) return _coneTex;
  if (typeof document === 'undefined') {
    _coneTex = new THREE.DataTexture(new Uint8Array([255, 244, 214, 120]), 1, 1);
    _coneTex.needsUpdate = true;
    return _coneTex;
  }
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255, 244, 214, 0.55)');
  grad.addColorStop(0.55, 'rgba(255, 240, 200, 0.16)');
  grad.addColorStop(1, 'rgba(255, 240, 200, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 128);
  _coneTex = new THREE.CanvasTexture(c);
  return _coneTex;
}

/**
 * Har bir bobga interaktiv va taktik xarita elementlarini qo'shadi:
 *  1) Qum qoplari bilan o'ralgan DShK pulemyot nuqtalari ([E] interaktiv o't ko'magi + zaxira)
 *  2) Otib sindirsa o'chadigan projektor minoralari va bunker chiroqlari (Shootable Floodlights)
 *  3) Otib portlatsa bo'ladigan yoqilg'i bochkalari (Explosive Fuel Drums)
 *  4) Tankka qarshi po'lat kirpilar (Czech Hedgehogs) — qanotdan aylanib o'tish panalari
 */
export function buildTacticalLevelProps(mission) {
  const { root, colliders, barrels, partNum } = mission;
  const group = new THREE.Group();
  group.name = `tactical_level_props_${partNum}`;

  const isIndoor = partNum === 4 || partNum === 8 || partNum === 10;
  const followCanyon = partNum === 0 || partNum === 1 || partNum === 2 || partNum === 3 || partNum === 5 || partNum === 11;

  const bagTex = envPBR.burlapSandbag(1, 1);
  const contTex = envPBR.corrugatedContainer(2, 1);

  const sandMat = new THREE.MeshStandardMaterial({
    color: partNum === 3 ? 0xd8e2ec : 0xa89674,
    map: bagTex.map,
    normalMap: bagTex.normalMap,
    roughnessMap: bagTex.roughnessMap,
    roughness: 0.94,
  });
  const camoMat = new THREE.MeshStandardMaterial({
    color: partNum === 3 ? 0x8596a3 : 0x49573d,
    map: bagTex.map,
    normalMap: bagTex.normalMap,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x313842,
    normalMap: contTex.normalMap,
    normalScale: new THREE.Vector2(0.3, 0.3),
    roughnessMap: contTex.roughnessMap,
    roughness: 0.44,
    metalness: 0.76,
  });
  const rustMat = new THREE.MeshStandardMaterial({
    color: 0x523f35,
    map: contTex.map,
    normalMap: contTex.normalMap,
    roughnessMap: contTex.roughnessMap,
    roughness: 0.78,
    metalness: 0.48,
  });
  const redBarrelMat = new THREE.MeshStandardMaterial({
    color: 0xb02419,
    normalMap: contTex.normalMap,
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.42,
    metalness: 0.56,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xe2a829,
    normalMap: contTex.normalMap,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughness: 0.50,
    metalness: 0.32,
  });

  const sandGeo = new THREE.BoxGeometry(0.68, 0.24, 0.36);
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.08, 4.8, 8);
  const barrelGeo = new THREE.CylinderGeometry(0.29, 0.29, 0.92, 12);
  const stripeGeo = new THREE.CylinderGeometry(0.295, 0.295, 0.14, 12);
  const beamGeo = new THREE.BoxGeometry(0.12, 1.55, 0.12);

  const zStops = isIndoor ? [-42, -112, -176] : [-38, -96, -158, -218];

  zStops.forEach((z, idx) => {
    const cx = followCanyon ? getCanyonCenterX(z) : 0;
    const side = idx % 2 === 0 ? 1 : -1;

    // 1. Qanotdagi Qum-qopli DShK Tayanch Nuqtasi (Tactical Flanking Nest)
    if (!isIndoor && idx < 2) {
      const nx = cx + side * 8.2;
      const ny = getTerrainHeight(nx, z);
      const nest = new THREE.Group();
      nest.position.set(nx, ny, z);

      for (let row = 0; row < 3; row++) {
        for (let b = -2; b <= 2; b++) {
          const bag = new THREE.Mesh(sandGeo, sandMat);
          const ang = b * 0.26;
          bag.position.set(Math.sin(ang) * 1.35, 0.12 + row * 0.23, -Math.cos(ang) * 0.85);
          bag.rotation.y = -ang;
          nest.add(bag);
        }
      }
      // Ustki kamuflyaj to'ri va DShK stvoli
      const net = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.6), camoMat);
      net.rotation.x = -Math.PI / 2 + 0.08;
      net.position.set(0, 2.05, -0.2);
      nest.add(net);
      for (const px of [-1.35, 1.35]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.05, 6), steelMat);
        post.position.set(px, 1.02, -0.2);
        nest.add(post);
      }
      const mgBody = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.20, 0.65), steelMat);
      mgBody.position.set(0, 0.92, -0.82);
      const mgBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.95, 8), steelMat);
      mgBarrel.rotation.x = Math.PI / 2;
      mgBarrel.position.set(0, 0.94, -1.42);
      nest.add(mgBody, mgBarrel);

      group.add(nest);
      colliders.push(makeBoxCollider(nx, ny + 0.42, z - 0.82, 2.8, 0.85, 0.65, 'sandbag'));

      // [E] Interaktiv DShK nuqtasi: dushmanlarga pulemyot navbati + o'yinchiga zirh/o'q to'ldirish!
      const registerFn = mission.addLevelInteractable
        ? mission.addLevelInteractable.bind(mission)
        : mission.addInteractable?.bind(mission);
      registerFn?.({
        pos: new THREE.Vector3(nx, ny + 0.5, z + 0.2),
        radius: 2.8,
        label: 'DShK TAYANCH NUQTASI — ZIRH VA O‘T KO‘MAGI',
        onUse: () => {
          mission.player.armor = mission.player.maxArmor || 50;
          mission.player.armorPlates = mission.player.maxArmorPlates || 3;
          mission.player.weapons?.refillAllReserve?.();
          sound.pkmShot?.(null, false);
          mission.hud?.showToast('◈ DShK O‘T KO‘MAGI BERILDI + ZIRH VA O‘Q TO‘LDIRILDI!');
          const muzzle = new THREE.Vector3(nx, ny + 0.95, z - 1.85);
          for (let b = 0; b < 6; b++) {
            setTimeout(() => {
              sound.pkmShot?.(muzzle, false);
              const target = muzzle.clone().add(new THREE.Vector3((Math.random() - 0.5) * 8, -0.2, -42));
              mission.particles?.spawnTracer(muzzle, target, 0xffbe55, 310, 0.036);
              for (const e of mission.enemies) {
                if (e.alive && e.pos.z < z && Math.abs(e.pos.x - nx) < 18 && z - e.pos.z < 68) {
                  const killed = e.takeDamage(34);
                  if (killed) mission.onEnemyKilled?.(e, { headshot: false, byPlayer: true });
                }
              }
            }, b * 110);
          }
        },
      });
    }

    // 2. Otib O'chirsa Bo'ladigan Taktik Projektor (Shootable Floodlight)
    const lx = cx - side * (isIndoor ? 5.2 : 9.0);
    const ly = getTerrainHeight(lx, z - 8);
    const lightHeight = isIndoor ? 3.2 : 4.8;
    const lampGroup = new THREE.Group();
    lampGroup.position.set(lx, ly, z - 8);

    if (!isIndoor) {
      const pole = new THREE.Mesh(poleGeo, steelMat);
      pole.position.y = 2.4;
      lampGroup.add(pole);
    }
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.34), steelMat);
    housing.position.y = lightHeight;
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff2cc });
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.06), bulbMat);
    bulb.position.set(0, lightHeight - 0.04, 0.16);

    const coneMat = new THREE.MeshBasicMaterial({
      map: getLightConeTexture(),
      color: 0xffe9b3,
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6, lightHeight, 12, 1, true), coneMat);
    cone.position.set(0, lightHeight * 0.5, 0.4);
    lampGroup.add(housing, bulb, cone);
    group.add(lampGroup);

    const lampCol = makeBoxCollider(lx, ly + lightHeight, z - 8, 0.62, 0.48, 0.52, 'glass');
    lampCol.noSolid = true;
    lampCol.shootableLight = {
      alive: true,
      pos: new THREE.Vector3(lx, ly + lightHeight, z - 8),
      shatter() {
        if (!this.alive) return false;
        this.alive = false;
        bulbMat.color.setHex(0x1b1f24);
        cone.visible = false;
        lampCol.noShoot = true;
        return true;
      },
    };
    colliders.push(lampCol);

    // 3. Portlovchi Qizil Yoqilg'i Bochkasi (Explosive Fuel Drum)
    const bx = cx + side * (isIndoor ? 3.8 : 5.4);
    const bz = z - 16;
    const by = getTerrainHeight(bx, bz);
    const bMesh = new THREE.Group();
    const body = new THREE.Mesh(barrelGeo, redBarrelMat);
    const band = new THREE.Mesh(stripeGeo, stripeMat);
    bMesh.add(body, band);
    bMesh.position.set(bx, by + 0.46, bz);
    group.add(bMesh);

    const bCol = makeBoxCollider(bx, by + 0.46, bz, 0.62, 0.94, 0.62, 'barrel');
    colliders.push(bCol);
    barrels.push({
      alive: true,
      hp: 40,
      pos: new THREE.Vector3(bx, by + 0.5, bz),
      mesh: bMesh,
      col: bCol,
    });

    // 4. Tankka qarshi po'lat kirpi (Czech Hedgehog — tashqi xaritalarda)
    if (!isIndoor && idx % 2 === 1) {
      const hx = cx - side * 4.4;
      const hz = z - 4;
      const hy = getTerrainHeight(hx, hz);
      const hh = new THREE.Group();
      hh.position.set(hx, hy + 0.58, hz);
      const b1 = new THREE.Mesh(beamGeo, rustMat); b1.rotation.set(0.6, 0, 0.6);
      const b2 = new THREE.Mesh(beamGeo, rustMat); b2.rotation.set(-0.6, 0, 0.6);
      const b3 = new THREE.Mesh(beamGeo, rustMat); b3.rotation.set(0, 0.6, -0.78);
      hh.add(b1, b2, b3);
      group.add(hh);
      colliders.push(makeBoxCollider(hx, hy + 0.55, hz, 1.15, 1.1, 1.15, 'metal'));
    }
  });

  root.add(group);
  return group;
}
