import * as THREE from 'three';
import { createWeatherUpdater } from '../../../engine/wasm/graphics.js';
import { getCanyonCenterX, getTerrainHeight } from '../../../engine/physics.js';

let _shaftTex = null;
let _mistTex = null;

function getShaftTexture() {
  if (_shaftTex) return _shaftTex;
  if (typeof document === 'undefined') {
    _shaftTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 110]), 1, 1);
    _shaftTex.needsUpdate = true;
    return _shaftTex;
  }
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.0)');
  grad.addColorStop(0.18, 'rgba(255, 255, 255, 0.42)');
  grad.addColorStop(0.68, 'rgba(255, 255, 255, 0.14)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 128);

  // Soft horizontal falloff so edges never look like sharp planes
  g.globalCompositeOperation = 'destination-in';
  const hGrad = g.createLinearGradient(0, 0, 64, 0);
  hGrad.addColorStop(0, 'rgba(0,0,0,0)');
  hGrad.addColorStop(0.5, 'rgba(0,0,0,1)');
  hGrad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = hGrad;
  g.fillRect(0, 0, 64, 128);

  _shaftTex = new THREE.CanvasTexture(c);
  return _shaftTex;
}

function getMistTexture() {
  if (_mistTex) return _mistTex;
  if (typeof document === 'undefined') {
    _mistTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 90]), 1, 1);
    _mistTex.needsUpdate = true;
    return _mistTex;
  }
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  r.addColorStop(0, 'rgba(255,255,255,0.45)');
  r.addColorStop(0.55, 'rgba(255,255,255,0.16)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  _mistTex = new THREE.CanvasTexture(c);
  return _mistTex;
}

/**
 * WALERON — AAA Volumetrik Quyosh Nurlari (God-Rays), Vodiy Tumani va Ob-havo Zarralari (60 FPS, 1 Draw-Call).
 *  - Tog' daralari va terminal oynalari orasidan qiya tushadigan yumshoq quyosh nurlari.
 *  - Yer bo'ylab suzib yuruvchi pastki vodiy tumani.
 *  - Chimyonda qor uchqunlari, Sariosiyoda oltin chang zarralari, jang maydonlarida cho'g' va kul.
 */
export function buildVolumetricAtmosphere(root, partNum = 0) {
  const group = new THREE.Group();
  group.name = `volumetric_atmosphere_${partNum}`;

  const isIndoor = partNum === 4 || partNum === 8 || partNum === 10;
  const isSnow = partNum === 3;
  const isNight = partNum === 4 || partNum === 9;
  const isEmber = partNum === 5 || partNum === 7 || partNum === 12;

  const shaftColor = isSnow ? 0xd8ecff : isNight ? 0x7aa2d4 : isIndoor ? 0xcfe4ff : 0xffdfa8;
  const shaftMat = new THREE.MeshBasicMaterial({
    map: getShaftTexture(),
    color: shaftColor,
    transparent: true,
    opacity: isNight ? 0.08 : isIndoor ? 0.13 : 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // 1. Volumetrik Quyosh / Skylight Nurlari (God-Rays)
  const shaftGeo = new THREE.PlaneGeometry(14, 44);
  const shaftCount = isIndoor ? 6 : 8;
  for (let i = 0; i < shaftCount; i++) {
    const z = -20 - i * 34;
    const cx = isIndoor ? ((i % 2 === 0 ? -1 : 1) * 5.5) : getCanyonCenterX(z) + ((i % 2 === 0 ? -1 : 1) * 7.5);
    const gy = getTerrainHeight(cx, z);
    const m = new THREE.Mesh(shaftGeo, shaftMat);
    m.position.set(cx, gy + (isIndoor ? 6.5 : 16.5), z);
    m.rotation.z = isIndoor ? 0.14 : -0.36;
    m.rotation.y = (i % 3) * 0.45;
    group.add(m);
  }

  // 2. Vodiy va Dara Pastki Tuman Qatlamlari (Drifting Ground Mist)
  const mistPatches = [];
  if (!isIndoor) {
    const mistMat = new THREE.MeshBasicMaterial({
      map: getMistTexture(),
      color: isSnow ? 0xe4f1ff : isNight ? 0x334760 : 0xd6c7b2,
      transparent: true,
      opacity: isSnow ? 0.24 : 0.15,
      depthWrite: false,
    });
    const mistGeo = new THREE.PlaneGeometry(28, 28);
    mistGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 9; i++) {
      const z = -15 - i * 32;
      const cx = getCanyonCenterX(z) + (Math.sin(i * 2.1) * 6.0);
      const gy = getTerrainHeight(cx, z);
      const mp = new THREE.Mesh(mistGeo, mistMat);
      mp.position.set(cx, gy + 0.55 + (i % 2) * 0.45, z);
      group.add(mp);
      mistPatches.push({ mesh: mp, baseX: cx, phase: i * 1.3 });
    }
  }

  // 3. Kamera atrofida aylanuvchi 1-Draw-Call Ob-havo Zarralari (Snow / Dust / Embers)
  const moteCount = isSnow ? 160 : 95;
  const moteGeo = new THREE.BoxGeometry(1, 1, 1);
  const moteCol = isSnow ? 0xf4f9ff : isEmber ? 0xff9442 : 0xffe8bf;
  const moteMat = new THREE.MeshBasicMaterial({
    color: moteCol,
    transparent: true,
    opacity: isSnow ? 0.82 : isEmber ? 0.88 : 0.42,
    depthWrite: false,
    blending: isEmber ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const motesMesh = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
  motesMesh.frustumCulled = false;
  group.add(motesMesh);

  const motes = Array.from({ length: moteCount }, (_, i) => ({
    ox: ((i * 37) % 36) - 18,
    oy: ((i * 19) % 14),
    oz: ((i * 53) % 36) - 18,
    spdY: isSnow ? -(1.4 + (i % 5) * 0.35) : isEmber ? (0.8 + (i % 4) * 0.35) : -(0.18 + (i % 3) * 0.08),
    drift: 0.4 + (i % 5) * 0.22,
    size: isSnow ? 0.042 : isEmber ? 0.032 : 0.024,
    seed: i * 0.77,
  }));

  motesMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const advanceWeather = createWeatherUpdater(motes, motesMesh.instanceMatrix);
  const dummy = new THREE.Object3D();
  root.add(group);

  return {
    group,
    setQuality(quality) {
      group.visible = quality !== 'LOW';
      motesMesh.count = quality === 'MEDIUM' ? Math.ceil(moteCount / 2) : moteCount;
    },
    update(dt, time, cameraPos) {
      if (!group.visible) return;
      for (let i = 0; i < mistPatches.length; i++) {
        const mp = mistPatches[i];
        mp.mesh.position.x = mp.baseX + Math.sin(time * 0.25 + mp.phase) * 2.4;
      }
      if (!cameraPos) return;
      if (advanceWeather) {
        advanceWeather(motesMesh.count, dt, time, cameraPos);
        return;
      }
      for (let i = 0; i < motesMesh.count; i++) {
        const m = motes[i];
        m.oy += m.spdY * dt;
        if (m.oy < -2) m.oy += 14;
        else if (m.oy > 12) m.oy -= 14;
        const wx = cameraPos.x + m.ox + Math.sin(time * m.drift + m.seed) * 1.4;
        const wy = cameraPos.y - 2.0 + m.oy;
        const wz = cameraPos.z + m.oz + Math.cos(time * m.drift + m.seed) * 1.4;
        dummy.position.set(wx, wy, wz);
        dummy.rotation.set(time + m.seed, time * 0.7, 0);
        dummy.scale.setScalar(m.size);
        dummy.updateMatrix();
        motesMesh.setMatrixAt(i, dummy.matrix);
      }
      motesMesh.instanceMatrix.needsUpdate = true;
    },
  };
}
