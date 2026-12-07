import * as THREE from 'three';
import { assets } from '../engine/assets.js';
import { pbr } from '../engine/pbr.js';
import { getTerrainHeight, raySphere } from '../engine/physics.js';
import { sound } from '../audio/sound.js';

function facePointNegZ(mesh, target) {
  const dx = target.x - mesh.position.x;
  const dz = target.z - mesh.position.z;
  if (dx * dx + dz * dz > 0.001) {
    mesh.rotation.y = Math.atan2(-dx, -dz);
  }
}

export function spinHeliRotors(heliMesh, dt, speed = 28) {
  const ud = heliMesh?.userData;
  if (!ud) return;
  if (ud.mainRotor) ud.mainRotor.rotation.y += dt * speed;
  if (ud.glbMainRotorPivot) ud.glbMainRotorPivot.rotation.y += dt * speed;
  if (ud.tailRotor) ud.tailRotor.rotation.x += dt * (speed * 1.22);
  if (ud.glbTailRotorPivot) ud.glbTailRotorPivot.rotation.x += dt * (speed * 1.22);
}

function splitRotorMeshByLocalY(rotorMesh, splitY = -9.5) {
  const srcGeo = rotorMesh.geometry;
  const posAttr = srcGeo?.attributes?.position;
  if (!posAttr) return null;

  const nonIdx = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo;
  const pArr = nonIdx.attributes.position.array;
  const nArr = nonIdx.attributes.normal?.array || null;
  const uvArr = nonIdx.attributes.uv?.array || null;
  const triCount = Math.floor(nonIdx.attributes.position.count / 3);

  const mainP = [], mainN = [], mainU = [];
  const tailP = [], tailN = [], tailU = [];

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3;
    const cy = (pArr[i0 * 3 + 1] + pArr[(i0 + 1) * 3 + 1] + pArr[(i0 + 2) * 3 + 1]) / 3;
    const isMain = cy >= splitY;
    const dstP = isMain ? mainP : tailP;
    const dstN = isMain ? mainN : tailN;
    const dstU = isMain ? mainU : tailU;
    for (let v = 0; v < 3; v++) {
      const vi = i0 + v;
      dstP.push(pArr[vi * 3], pArr[vi * 3 + 1], pArr[vi * 3 + 2]);
      if (nArr) dstN.push(nArr[vi * 3], nArr[vi * 3 + 1], nArr[vi * 3 + 2]);
      if (uvArr) dstU.push(uvArr[vi * 2], uvArr[vi * 2 + 1]);
    }
  }

  const buildSub = (p, n, u) => {
    if (p.length === 0) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    if (n.length > 0) g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    if (u.length > 0) g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    return g;
  };

  return {
    mainGeo: buildSub(mainP, mainN, mainU),
    tailGeo: buildSub(tailP, tailN, tailU),
  };
}

function attachMi35GLB(root, airframe, mainRotor, tailRotor, redNav, greenNav, {
  faction = 'ally',
  yOffset = -1.55,
  isTransport = false,
} = {}) {
  assets.attachWhenReady(
    'aircraft_mi35m',
    { mode: 'vehicle', targetLength: isTransport ? 17.8 : 17.5, rotY: 0 },
    (glb) => {
      for (const ch of airframe.children) {
        if (ch === mainRotor || ch === tailRotor || ch === redNav || ch === greenNav) continue;
        ch.visible = false;
      }
      glb.name = isTransport ? 'glb_mi35m_transport' : 'glb_mi35m';
      glb.position.y = yOffset;
      airframe.add(glb);
      let topNode = root;
      while (topNode.parent) topNode = topNode.parent;
      topNode.updateMatrixWorld(true);

      if (faction === 'enemy' || isTransport) {
        glb.traverse((n) => {
          if (n.isMesh && n.material && !Array.isArray(n.material) && n.material.color) {
            n.material = n.material.clone();
            if (faction === 'enemy') {
              n.material.color.multiplyScalar(0.72);
            } else if (isTransport) {
              n.material.color.lerp(new THREE.Color(0x4b5c42), 0.22);
            }
          }
        });
      }

      // Mi-35M GLB ichidagi static_rotor meshini asosiy 5-parrakli va dum 3-parrakli qismlarga ajratib aylantirish!
      const tmpBox = new THREE.Box3();
      const tmpSize = new THREE.Vector3();
      const tmpCenter = new THREE.Vector3();
      let rotorMesh = null;
      glb.traverse((n) => {
        if (!n.isMesh) return;
        tmpBox.setFromObject(n);
        tmpBox.getSize(tmpSize);
        if (tmpSize.x > 10 && tmpSize.z > 10 && tmpSize.y < 4.2) {
          rotorMesh = n;
        }
      });

      if (rotorMesh && rotorMesh.parent) {
        const split = splitRotorMeshByLocalY(rotorMesh, -9.5);
        if (split?.mainGeo) {
          rotorMesh.visible = false;
          const mainMesh = new THREE.Mesh(split.mainGeo, rotorMesh.material);
          mainMesh.castShadow = true;
          rotorMesh.parent.add(mainMesh);
          glb.updateMatrixWorld(true);

          tmpBox.setFromObject(mainMesh);
          tmpBox.getCenter(tmpCenter);
          const rPivot = new THREE.Group();
          rPivot.position.copy(tmpCenter);
          glb.worldToLocal(rPivot.position);
          glb.add(rPivot);
          rPivot.attach(mainMesh);
          root.userData.glbMainRotorPivot = rPivot;
          mainRotor.visible = false;

          if (split.tailGeo) {
            const tailMesh = new THREE.Mesh(split.tailGeo, rotorMesh.material);
            rotorMesh.parent.add(tailMesh);
            glb.updateMatrixWorld(true);

            tmpBox.setFromObject(tailMesh);
            tmpBox.getCenter(tmpCenter);
            const tPivot = new THREE.Group();
            tPivot.position.copy(tmpCenter);
            glb.worldToLocal(tPivot.position);
            glb.add(tPivot);
            tPivot.attach(tailMesh);
            root.userData.glbTailRotorPivot = tPivot;
            tailRotor.visible = false;
          }
        }
      }
    }
  );
}

// Umumiy materiallar va geometriyalar (VRAM va Draw-Call tejamkorligi uchun)
let _heliMats = null;
function getHeliMaterials(faction = 'ally') {
  if (!_heliMats) {
    const mTex = pbr.gunmetalTextures();
    // Yuqori tezlikda aylanuvchi parrak diski uchun radial shaffof tekstura
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0.0, 'rgba(30,34,40,0.45)');
    grad.addColorStop(0.55, 'rgba(38,44,52,0.22)');
    grad.addColorStop(0.88, 'rgba(50,58,66,0.30)');
    grad.addColorStop(1.0, 'rgba(30,34,40,0.0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const blurTex = new THREE.CanvasTexture(c);
    pbr.texCache?.set('heli_rotor_blur', blurTex);

    _heliMats = {
      allyCamo: new THREE.MeshStandardMaterial({
        color: 0x3a4a35, bumpMap: mTex.bumpMap, bumpScale: 0.012, roughness: 0.54, metalness: 0.36,
      }),
      enemyCamo: new THREE.MeshStandardMaterial({
        color: 0x3e3a32, bumpMap: mTex.bumpMap, bumpScale: 0.012, roughness: 0.56, metalness: 0.36,
      }),
      belly: new THREE.MeshStandardMaterial({
        color: 0x5c6d78, roughness: 0.58, metalness: 0.32,
      }),
      steel: new THREE.MeshStandardMaterial({
        color: 0x1d2229, bumpMap: mTex.bumpMap, bumpScale: 0.01, roughness: 0.36, metalness: 0.80,
      }),
      canopy: new THREE.MeshStandardMaterial({
        color: 0x13283a, roughness: 0.10, metalness: 0.92,
      }),
      rotorBlur: new THREE.MeshBasicMaterial({
        map: blurTex, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false,
      }),
      redNav: new THREE.MeshBasicMaterial({ color: 0xff2b2b, fog: false }),
      greenNav: new THREE.MeshBasicMaterial({ color: 0x2bff66, fog: false }),
      rocketMat: new THREE.MeshBasicMaterial({ color: 0xffdf85 }),
    };
  }
  return {
    ..._heliMats,
    camo: faction === 'enemy' ? _heliMats.enemyCamo : _heliMats.allyCamo,
  };
}

function buildRotorAssembly(bladeCount, radius, mats) {
  const mainRotor = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.36, 12), mats.steel);
  mainRotor.add(hub);

  const bladeGeo = new THREE.BoxGeometry(0.28, 0.035, radius);
  for (let i = 0; i < bladeCount; i++) {
    const piv = new THREE.Group();
    piv.rotation.y = (i * Math.PI * 2) / bladeCount;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.45, 8), mats.steel);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.z = 0.32;
    const blade = new THREE.Mesh(bladeGeo, mats.steel);
    blade.position.z = radius * 0.5 + 0.35;
    blade.rotation.z = 0.08; // Haqiqiy ko'tarish burchagi (blade pitch)
    piv.add(cuff, blade);
    mainRotor.add(piv);
  }

  // Yuqori aylanish tezligi harakat xiralashuvi diski (Motion-Blur Disc)
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.08, radius * 2.08), mats.rotorBlur);
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.03;
  mainRotor.add(disc);
  return mainRotor;
}

function buildTailRotorAssembly(radius, mats) {
  const tr = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.18, 8), mats.steel);
  hub.rotation.z = Math.PI / 2;
  tr.add(hub);
  const bGeo = new THREE.BoxGeometry(0.03, radius, 0.16);
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Group();
    p.rotation.x = (i * Math.PI * 2) / 3;
    const b = new THREE.Mesh(bGeo, mats.steel);
    b.position.y = radius * 0.5;
    p.add(b);
    tr.add(p);
  }
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2.0, radius * 2.0), mats.rotorBlur);
  disc.rotation.y = Math.PI / 2;
  tr.add(disc);
  return tr;
}

/**
 * Yuqori detallashgan Mi-24P ("Hind") Hujum Vertolyoti:
 *  - Aerodinamik oval fyuzelyaj, qo'shaloq TV3-117 turbina havo olgichlari va egzoz quvurlari,
 *    ikki pog'onali zirhli kabina (tandem bubble canopy), tumshuq osti FLIR va pulemyot minorasi,
 *    -12° qiya qanotlar + 4 ta UB-32 raketa bloklari, shassi g'ildiraklari, 5 parrakli rotor + motion-blur diski.
 */
export function buildMi24Mesh(faction = 'ally') {
  const mats = getHeliMaterials(faction);
  const root = new THREE.Group();
  const airframe = new THREE.Group();
  root.add(airframe);

  // 1. Asosiy aerodinamik fyuzelyaj (silindrsimon + konus o'tishlar — oddiy kub emas!)
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.16, 6.8, 14), mats.camo);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.scale.set(0.92, 1.0, 1.04);
  fuselage.castShadow = true;

  const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 1.02, 6.6, 12), mats.belly);
  belly.rotation.x = Math.PI / 2;
  belly.scale.set(0.92, 1.0, 0.55);
  belly.position.y = -0.58;

  const rearCone = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 1.06, 2.8, 12), mats.camo);
  rearCone.rotation.x = Math.PI / 2;
  rearCone.position.set(0, 0.18, 4.6);
  rearCone.castShadow = true;
  airframe.add(fuselage, belly, rearCone);

  // 2. Qo'shaloq TV3-117 turbina kapoti va havo olgichlar
  const engineDeck = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.86, 4.2, 12), mats.camo);
  engineDeck.rotation.x = Math.PI / 2;
  engineDeck.scale.set(1.12, 1.0, 0.72);
  engineDeck.position.set(0, 1.02, -0.35);
  airframe.add(engineDeck);

  for (const sx of [-0.42, 0.42]) {
    const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.65, 12), mats.steel);
    intake.rotation.x = Math.PI / 2;
    intake.position.set(sx, 1.08, -2.55);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.20, 0.75, 10), mats.steel);
    exhaust.rotation.z = sx * 0.85;
    exhaust.position.set(sx * 1.95, 0.96, 0.35);
    airframe.add(intake, exhaust);
  }

  // 3. Tandem Zirhli Kabina (Operator oldinda, Uchuvchi yuqoriroqda) + Tumshuq osti Yak-B va FLIR
  const noseSection = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.98, 2.9, 12), mats.camo);
  noseSection.rotation.x = Math.PI / 2;
  noseSection.position.set(0, -0.26, -4.65);
  noseSection.castShadow = true;

  const canopyGunner = new THREE.Mesh(new THREE.SphereGeometry(0.68, 14, 10), mats.canopy);
  canopyGunner.scale.set(0.86, 0.78, 1.48);
  canopyGunner.position.set(0, 0.22, -5.05);

  const canopyPilot = new THREE.Mesh(new THREE.SphereGeometry(0.74, 14, 10), mats.canopy);
  canopyPilot.scale.set(0.90, 0.82, 1.52);
  canopyPilot.position.set(0, 0.74, -3.45);

  // Tumshuq osti 12.7mm pulemyot va optik sensor
  const chinTurret = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), mats.steel);
  chinTurret.position.set(0, -0.68, -5.85);
  const chinBarrels = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.15, 8), mats.steel);
  chinBarrels.rotation.x = Math.PI / 2;
  chinBarrels.position.set(0, -0.70, -6.45);
  const flirPod = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), mats.steel);
  flirPod.position.set(0.38, -0.72, -5.55);
  airframe.add(noseSection, canopyGunner, canopyPilot, chinTurret, chinBarrels, flirPod);

  // 4. Qiya jangovar qanotchalar (-12° anhedral) va 4 ta UB-32 raketa bloklari
  for (const sx of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.16, 1.25), mats.camo);
    wing.position.set(sx * 2.15, 0.28, -0.55);
    wing.rotation.z = -sx * 0.20;
    wing.castShadow = true;

    const tipRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 1.45), mats.steel);
    tipRail.position.set(sx * 3.62, -0.02, -0.55);
    airframe.add(wing, tipRail);

    for (const px of [1.65, 2.65]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.55, 12), mats.steel);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(sx * px, -0.16 - (px - 1.5) * 0.18, -0.62);
      pod.castShadow = true;
      airframe.add(pod);
    }
  }

  // 5. Dum balkasi, qiya kil va gorizontal stabilizatorlar
  const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.46, 6.2, 10), mats.camo);
  tailBoom.rotation.x = Math.PI / 2;
  tailBoom.position.set(0, 0.48, 8.8);
  tailBoom.castShadow = true;

  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.20, 2.25, 1.35), mats.camo);
  tailFin.position.set(0, 1.42, 11.5);
  tailFin.rotation.x = -0.32;

  const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.10, 0.55), mats.camo);
  hStab.position.set(0, 0.62, 10.6);
  airframe.add(tailBoom, tailFin, hStab);

  // 6. Shassi g'ildiraklari
  for (const [wx, wy, wz] of [[0, -1.18, -4.4], [-1.35, -1.18, 0.4], [1.35, -1.18, 0.4]]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.18, 10), mats.steel);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, wy, wz);
    airframe.add(wheel);
  }

  // 7. Asosiy 5 parrakli va dum 3 parrakli rotorlar (motion-blur diski bilan)
  const mainRotor = buildRotorAssembly(5, 7.2, mats);
  mainRotor.position.set(0, 1.58, -0.45);
  mainRotor.rotation.x = 0.06;

  const tailRotor = buildTailRotorAssembly(1.35, mats);
  tailRotor.position.set(0.28, 2.15, 11.85);
  airframe.add(mainRotor, tailRotor);

  // Navigatsiya chiroqlari
  const redNav = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), mats.redNav);
  redNav.position.set(-3.68, 0.02, -0.55);
  const greenNav = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), mats.greenNav);
  greenNav.position.set(3.68, 0.02, -0.55);
  airframe.add(redNav, greenNav);

  root.userData = { airframe, mainRotor, tailRotor, glbMainRotorPivot: null, glbTailRotorPivot: null };
  attachMi35GLB(root, airframe, mainRotor, tailRotor, redNav, greenNav, {
    faction,
    yOffset: -1.65,
    isTransport: false,
  });

  return root;
}

/**
 * Yuqori detallashgan Mi-8MTV ("Hip") Harbiy-Transport Vertolyoti:
 *  - Yumaloq silindrsimon fyuzelyaj, oynali tumshuq, yon osma yonilg'i baklari,
 *    uch tayanchli g'ildirakli shassi, orqa rampa, 5 parrakli rotor + motion-blur diski.
 */
export function buildMi8TransportMesh(faction = 'ally') {
  const mats = getHeliMaterials(faction);
  const root = new THREE.Group();
  const airframe = new THREE.Group();
  root.add(airframe);

  const cabin = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.36, 7.4, 16), mats.camo);
  cabin.rotation.x = Math.PI / 2;
  cabin.scale.set(0.98, 1.0, 0.94);
  cabin.position.y = 0.22;
  cabin.castShadow = true;

  const noseGlass = new THREE.Mesh(new THREE.SphereGeometry(1.26, 14, 12), mats.canopy);
  noseGlass.scale.set(0.96, 0.88, 1.18);
  noseGlass.position.set(0, 0.16, -3.75);

  const noseChin = new THREE.Mesh(new THREE.SphereGeometry(1.18, 12, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), mats.belly);
  noseChin.scale.set(0.96, 0.72, 1.18);
  noseChin.position.set(0, 0.06, -3.72);

  const engineCowling = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.92, 4.4, 12), mats.camo);
  engineCowling.rotation.x = Math.PI / 2;
  engineCowling.position.set(0, 1.38, -0.55);

  for (const sx of [-0.42, 0.42]) {
    const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.55, 10), mats.steel);
    intake.rotation.x = Math.PI / 2;
    intake.position.set(sx, 1.46, -2.8);
    airframe.add(intake);
  }

  // Yon tashqi yonilg'i baklari va shassi g'ildiraklari
  for (const sx of [-1, 1]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 3.4, 12), mats.camo);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(sx * 1.46, -0.42, -0.3);
    tank.castShadow = true;

    const mainWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10), mats.steel);
    mainWheel.rotation.z = Math.PI / 2;
    mainWheel.position.set(sx * 1.68, -1.16, -0.2);
    airframe.add(tank, mainWheel);
  }
  const noseWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 10), mats.steel);
  noseWheel.rotation.z = Math.PI / 2;
  noseWheel.position.set(0, -1.14, -3.5);
  airframe.add(noseWheel);

  // Orqa konus va dum balkasi
  const rearClamshell = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.28, 2.7, 14), mats.camo);
  rearClamshell.rotation.x = Math.PI / 2;
  rearClamshell.position.set(0, 0.35, 4.95);

  const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.44, 6.4, 10), mats.camo);
  tailBoom.rotation.x = Math.PI / 2;
  tailBoom.position.set(0, 0.88, 9.1);
  tailBoom.castShadow = true;

  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.20, 2.1, 1.25), mats.camo);
  tailFin.position.set(0, 1.72, 12.0);
  tailFin.rotation.x = -0.30;

  const mainRotor = buildRotorAssembly(5, 7.6, mats);
  mainRotor.position.set(0, 1.98, -0.45);
  const tailRotor = buildTailRotorAssembly(1.3, mats);
  tailRotor.position.set(0.28, 2.38, 12.35);

  const redNav = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), mats.redNav);
  redNav.position.set(-1.85, -0.42, -0.3);
  const greenNav = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), mats.greenNav);
  greenNav.position.set(1.85, -0.42, -0.3);

  airframe.add(cabin, noseGlass, noseChin, engineCowling, rearClamshell, tailBoom, tailFin, mainRotor, tailRotor, redNav, greenNav);
  root.userData = { airframe, mainRotor, tailRotor, glbMainRotorPivot: null, glbTailRotorPivot: null };
  attachMi35GLB(root, airframe, mainRotor, tailRotor, redNav, greenNav, {
    faction,
    yOffset: -1.19,
    isTransport: true,
  });
  return root;
}

const _hDir = new THREE.Vector3();
const _hTangent = new THREE.Vector3();
const _hGoal = new THREE.Vector3();

/**
 * Skriptlangan Mi-24 Havo Zarbasi (kinematografik pastlab uchib 2 ta raketa uzadi).
 */
export class Mi24AirStrike {
  constructor(scene, particles) {
    this.scene = scene;
    this.particles = particles;
    this.mesh = null;
    this.active = false;
    this.rockets = [];
    this.t = 0;
  }

  launch({ startPos, endPos, targets, onImpact }) {
    this.dispose();
    this.mesh = buildMi24Mesh('ally');
    this.mesh.position.copy(startPos);
    facePointNegZ(this.mesh, endPos);
    this.scene.add(this.mesh);

    this.startPos = startPos.clone();
    this.endPos = endPos.clone();
    this.targets = targets.map((p, idx) => ({ pos: p.clone(), fireAt: 1.55 + idx * 0.38, fired: false }));
    this.onImpact = onImpact;
    this.t = 0;
    this.duration = 5.4;
    this.active = true;
  }

  update(dt) {
    if (!this.active || !this.mesh) return;
    this.t += dt;
    const p = Math.min(1, this.t / this.duration);

    this.mesh.position.lerpVectors(this.startPos, this.endPos, p);
    this.mesh.position.y += Math.sin(this.t * 2.4) * 0.25;
    facePointNegZ(this.mesh, this.endPos);
    if (this.mesh.userData.airframe) {
      this.mesh.userData.airframe.rotation.x = -0.14; // Hujumga sho'ng'ish qiyaligi
      this.mesh.userData.airframe.rotation.z = Math.sin(this.t * 1.4) * 0.08;
    }

    spinHeliRotors(this.mesh, dt, 34);
    sound.tickHeliRotor(this.mesh.position, dt, 1.0);

    for (const tg of this.targets) {
      if (!tg.fired && this.t >= tg.fireAt) {
        tg.fired = true;
        this._spawnRocket(this.mesh.position.clone().add(new THREE.Vector3(0, -0.8, 0)), tg.pos);
      }
    }

    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      _hDir.subVectors(r.target, r.mesh.position);
      const dist = _hDir.length();
      const step = 76 * dt;
      if (dist <= step + 0.6) {
        const imp = r.target.clone();
        this.scene.remove(r.mesh);
        this.rockets.splice(i, 1);
        this.particles?.spawnExplosion(imp, 2.05, 'rpg');
        sound.explosion(imp);
        this.onImpact?.(imp);
      } else {
        _hDir.divideScalar(dist);
        r.mesh.position.addScaledVector(_hDir, step);
        this.particles?.spawnOne({
          pos: r.mesh.position,
          vel: new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.35, (Math.random() - 0.5) * 0.8),
          life: 0.45,
          size: 0.22,
          grow: 2.0,
          grav: -0.35,
          color: 0x8b95a1,
        });
      }
    }

    if (this.t >= this.duration && this.rockets.length === 0) {
      this.dispose();
    }
  }

  _spawnRocket(from, target) {
    sound.rocketLaunch(from);
    const mats = getHeliMaterials('ally');
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.85, 8), mats.rocketMat);
    b.rotation.x = Math.PI / 2;
    g.add(b);
    g.position.copy(from);
    g.lookAt(target);
    this.scene.add(g);
    this.rockets.push({ mesh: g, target: target.clone() });
  }

  dispose() {
    if (this.mesh) this.scene.remove(this.mesh);
    for (const r of this.rockets) this.scene.remove(r.mesh);
    this.mesh = null;
    this.rockets = [];
    this.active = false;
  }
}

/**
 * Kengaytirilgan Mi-24 (aylanma jangovar havo ko'magi) va Mi-8 (desant tushirish / evakuatsiya) tizimi:
 *  - Tabiiy aerodinamik kren (banking roll), tormozlanishda tumshuq ko'tarilishi (flare) va rotor changi!
 */
export class TacticalHelicopterSystem {
  constructor(scene, particles) {
    this.scene = scene;
    this.particles = particles;
    this.units = [];
    this.rockets = [];
  }

  spawnOrbitingGunship({ center, radius = 48, altitude = 28, height, duration = 60, faction = 'ally', onRocketImpact }) {
    const alt = height ?? altitude;
    const mesh = buildMi24Mesh(faction);
    mesh.position.set(center.x + radius, center.y + alt, center.z + 60);
    this.scene.add(mesh);
    const unit = {
      kind: 'orbit-mi24',
      faction,
      mesh,
      center: center.clone(),
      radius,
      altitude: alt,
      angle: 0.4,
      life: duration,
      fireCd: 2.8,
      gunCd: 0.4,
      onRocketImpact,
      hp: faction === 'enemy' ? 220 : 320,
      pitch: 0,
      roll: 0,
    };
    this.units.push(unit);
    return unit;
  }

  spawnTroopDropMi8({ approachFrom, lzPos, dropPos, fromDir, exitTo, faction = 'enemy', onDeployTroops, onDropTroops }) {
    const targetLz = (lzPos || dropPos || new THREE.Vector3(0, 0, -150)).clone();
    const gY = getTerrainHeight(targetLz.x, targetLz.z);
    targetLz.y = Math.max(targetLz.y, gY);
    const dir = fromDir ? fromDir.clone().normalize() : new THREE.Vector3(-0.7, 0, -0.7).normalize();
    const startPos = approachFrom ? approachFrom.clone() : targetLz.clone().addScaledVector(dir, 95).setY(targetLz.y + 34);
    const endPos = exitTo ? exitTo.clone() : targetLz.clone().addScaledVector(dir, -110).setY(targetLz.y + 38);
    const cb = onDeployTroops || onDropTroops;

    const mesh = buildMi8TransportMesh(faction);
    mesh.position.copy(startPos);
    this.scene.add(mesh);
    const unit = {
      kind: 'drop-mi8',
      faction,
      mesh,
      approachFrom: startPos,
      hoverPos: targetLz.clone().setY(targetLz.y + 3.4),
      exitTo: endPos,
      phase: 'INBOUND',
      timer: 0,
      washAcc: 0,
      deployed: false,
      onDeployTroops: cb,
      hp: 280,
      pitch: 0,
      roll: 0,
    };
    this.units.push(unit);
    return unit;
  }

  _fireRocket(from, targetPos, onImpact) {
    sound.rocketLaunch(from);
    const mats = getHeliMaterials('ally');
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.85, 8), mats.rocketMat);
    b.rotation.x = Math.PI / 2;
    g.add(b);
    g.position.copy(from);
    g.lookAt(targetPos);
    this.scene.add(g);
    this.rockets.push({ mesh: g, target: targetPos.clone(), onImpact });
  }

  /** Dushman vertolyotiga o'q tegishini tekshirish (o'yinchi miltiq, pulemyot, snayper yoki RPG bilan urib tushirishi mumkin!) */
  raycastEnemyHelicopter(origin, dir, maxDist = 260) {
    let best = null;
    for (const u of this.units) {
      if (u.faction !== 'enemy' || u.crashing || u.hp <= 0) continue;
      const t = raySphere(
        origin.x, origin.y, origin.z,
        dir.x, dir.y, dir.z,
        u.mesh.position.x, u.mesh.position.y, u.mesh.position.z,
        4.2,
        best ? best.t : maxDist
      );
      if (t >= 0) {
        best = { unit: u, t, point: origin.clone().addScaledVector(dir, t) };
      }
    }
    return best;
  }

  damageHelicopter(unit, amount) {
    if (!unit || unit.crashing || unit.hp <= 0) return false;
    unit.hp = Math.max(0, unit.hp - amount);
    if (unit.hp <= 0) {
      unit.crashing = true;
      unit.crashTimer = 1.35;
      unit.crashSmokeAcc = 0;
      sound.heliMaydaySiren ? sound.heliMaydaySiren(unit.mesh.position) : sound.explosion(unit.mesh.position);
      this.particles?.spawnExplosion(unit.mesh.position.clone(), 1.35, 'heli');
      return true;
    }
    return false;
  }

  applyExplosionDamage(center, radius, maxDamage) {
    for (const u of this.units) {
      if (u.faction !== 'enemy' || u.crashing || u.hp <= 0) continue;
      const d = u.mesh.position.distanceTo(center);
      if (d < radius + 5.0) {
        this.damageHelicopter(u, maxDamage * 1.4);
      }
    }
  }

  update(dt, enemies = [], enemyVehicles = []) {
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      const ud = u.mesh.userData;
      spinHeliRotors(u.mesh, dt, u.crashing ? 16 : 34);

      // Urib tushirilgan vertolyotning 1.35s olovli aylanib qulashi va havoda portlashi!
      if (u.crashing) {
        u.crashTimer -= dt;
        u.mesh.rotation.y += dt * 7.8;
        u.mesh.position.y -= dt * 8.2;
        if (ud.airframe) {
          ud.airframe.rotation.x = -0.35;
          ud.airframe.rotation.z += dt * 2.2;
        }
        u.crashSmokeAcc = (u.crashSmokeAcc || 0) + dt;
        if (u.crashSmokeAcc >= 0.05 && this.particles) {
          u.crashSmokeAcc = 0;
          this.particles.spawnOne({
            pos: u.mesh.position.clone(),
            vel: new THREE.Vector3((Math.random() - 0.5) * 3, 2.2, (Math.random() - 0.5) * 3),
            life: 0.75,
            size: 0.9,
            grow: 2.2,
            grav: -0.5,
            color: Math.random() < 0.4 ? 0xff7b1c : 0x1e2024,
          });
        }
        const gY = getTerrainHeight(u.mesh.position.x, u.mesh.position.z);
        if (u.crashTimer <= 0 || u.mesh.position.y <= gY + 1.4) {
          const boomPos = u.mesh.position.clone();
          this.particles?.spawnExplosion(boomPos, 2.75, 'heli');
          sound.heliExplosion ? sound.heliExplosion(boomPos) : sound.explosion(boomPos);
          this.scene.remove(u.mesh);
          this.units.splice(i, 1);
        }
        continue;
      }

      sound.tickHeliRotor(u.mesh.position, dt, 1.0);

      if (u.kind === 'orbit-mi24') {
        u.life -= dt;
        u.angle += dt * 0.42;
        const tx = u.center.x + Math.cos(u.angle) * u.radius;
        const tz = u.center.z + Math.sin(u.angle) * u.radius;
        const minSafeY = getTerrainHeight(tx, tz) + 14;
        _hGoal.set(tx, Math.max(minSafeY, u.center.y + u.altitude), tz);
        u.mesh.position.lerp(_hGoal, 1 - Math.exp(-2.4 * dt));

        _hTangent.set(-Math.sin(u.angle), 0, Math.cos(u.angle)).add(u.mesh.position);
        facePointNegZ(u.mesh, _hTangent);

        // Orbitaga tabiiy ichki qiyshayish (banking roll) va hujum burchagi
        const target = u.faction === 'enemy'
          ? (player?.alive ? player.pos : null)
          : (enemyVehicles.find((v) => v.alive)?.pos || enemies.find((e) => e.alive)?.pos);
        const wantPitch = target ? -0.14 : -0.07;
        const wantRoll = -0.28;
        u.pitch += (wantPitch - u.pitch) * Math.min(1, dt * 4);
        u.roll += (wantRoll - u.roll) * Math.min(1, dt * 4);
        if (ud.airframe) ud.airframe.rotation.set(u.pitch, 0, u.roll);

        if (target && u.life > 3) {
          u.fireCd -= dt;
          u.gunCd -= dt;
          if (u.fireCd <= 0) {
            u.fireCd = 4.4;
            this._fireRocket(u.mesh.position.clone().add(new THREE.Vector3(0, -0.85, 0)), target, u.onRocketImpact);
          }
          if (u.gunCd <= 0) {
            u.gunCd = 0.20;
            sound.heliAutocannon?.(u.mesh.position);
            this.particles.spawnTracer(
              u.mesh.position,
              target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 0.8, (Math.random() - 0.5) * 2)),
              0xffd27a,
              265,
              0.036
            );
          }
        }

        if (u.life <= 0) {
          u.mesh.position.y += dt * 14;
          u.mesh.position.z += dt * 28;
          if (u.life < -3.5) {
            this.scene.remove(u.mesh);
            this.units.splice(i, 1);
          }
        }
      } else if (u.kind === 'drop-mi8') {
        u.timer += dt;
        let wantPitch = 0;
        let wantRoll = 0;

        if (u.phase === 'INBOUND') {
          const dLeft = u.mesh.position.distanceTo(u.hoverPos);
          u.mesh.position.lerp(u.hoverPos, 1 - Math.exp(-1.55 * dt));
          facePointNegZ(u.mesh, u.hoverPos);
          // Qo'nish nuqtasiga yaqinlashganda tormozlanish uchun tumshuqni yuqoriga ko'tarish (flare!)
          wantPitch = dLeft < 18 ? 0.18 : -0.14;
          if (dLeft < 1.8 || u.timer > 5.2) {
            u.phase = 'HOVER';
            u.timer = 0;
          }
        } else if (u.phase === 'HOVER') {
          u.mesh.position.y = u.hoverPos.y + Math.sin(u.timer * 3.2) * 0.16;
          wantPitch = 0.04;
          wantRoll = Math.sin(u.timer * 2.1) * 0.035;

          // Parrak shamolidan yerda chang halqasi (Rotor Downwash)
          u.washAcc += dt;
          if (u.washAcc >= 0.09 && this.particles) {
            u.washAcc = 0;
            const ang = Math.random() * Math.PI * 2;
            this.particles.spawnOne({
              pos: new THREE.Vector3(u.hoverPos.x + Math.cos(ang) * 2.2, u.hoverPos.y - 3.1, u.hoverPos.z + Math.sin(ang) * 2.2),
              vel: new THREE.Vector3(Math.cos(ang) * 6.5, 0.35, Math.sin(ang) * 6.5),
              life: 0.55,
              size: 0.34,
              grow: 2.2,
              grav: 0,
              color: 0x827868,
            });
          }

          if (!u.deployed && u.timer >= 0.8) {
            u.deployed = true;
            u.onDeployTroops?.(new THREE.Vector3(u.hoverPos.x, u.hoverPos.y - 3.4, u.hoverPos.z));
          }
          if (u.timer >= 2.6) {
            u.phase = 'OUTBOUND';
            u.timer = 0;
          }
        } else {
          u.mesh.position.lerp(u.exitTo, 1 - Math.exp(-1.25 * dt));
          facePointNegZ(u.mesh, u.exitTo);
          wantPitch = -0.18;
          wantRoll = 0.16;
          if (u.timer >= 5.5) {
            this.scene.remove(u.mesh);
            this.units.splice(i, 1);
            continue;
          }
        }

        u.pitch += (wantPitch - u.pitch) * Math.min(1, dt * 3.5);
        u.roll += (wantRoll - u.roll) * Math.min(1, dt * 3.5);
        if (ud.airframe) ud.airframe.rotation.set(u.pitch, 0, u.roll);
      }
    }

    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      const step = 72 * dt;
      _hDir.subVectors(r.target, r.mesh.position);
      const dist = _hDir.length();
      if (dist <= step + 0.6) {
        const hp = r.target.clone();
        this.scene.remove(r.mesh);
        this.rockets.splice(i, 1);
        this.particles.spawnExplosion(hp, 2.0, 'rpg');
        sound.explosion(hp);
        r.onImpact?.(hp);
      } else {
        _hDir.divideScalar(dist);
        r.mesh.position.addScaledVector(_hDir, step);
        this.particles.spawnOne({
          pos: r.mesh.position,
          vel: new THREE.Vector3((Math.random() - 0.5) * 0.9, 0.3, (Math.random() - 0.5) * 0.9),
          life: 0.45,
          size: 0.24,
          grow: 1.9,
          grav: -0.4,
          color: 0x9aa3ad,
        });
      }
    }
  }

  clear() {
    for (const u of this.units) this.scene.remove(u.mesh);
    for (const r of this.rockets) this.scene.remove(r.mesh);
    this.units = [];
    this.rockets = [];
  }

  dispose() {
    this.clear();
  }
}
