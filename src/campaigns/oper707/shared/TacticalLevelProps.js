import * as THREE from 'three';
import { getCanyonCenterX, getTerrainHeight, makeBoxCollider } from '../../../engine/physics.js';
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

  const contTex = envPBR.corrugatedContainer(2, 1);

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

  const poleGeo = new THREE.CylinderGeometry(0.06, 0.08, 4.8, 8);
  const barrelGeo = new THREE.CylinderGeometry(0.29, 0.29, 0.92, 12);
  const stripeGeo = new THREE.CylinderGeometry(0.295, 0.295, 0.14, 12);
  const beamGeo = new THREE.BoxGeometry(0.12, 1.55, 0.12);

  const zStops = isIndoor ? [-42, -112, -176] : [-38, -96, -158, -218];

  zStops.forEach((z, idx) => {
    const cx = followCanyon ? getCanyonCenterX(z) : 0;
    const side = idx % 2 === 0 ? 1 : -1;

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
