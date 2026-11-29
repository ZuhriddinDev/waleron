import * as THREE from 'three';
import {
  setActiveTerrain,
  getTerrainHeight,
  getCanyonCenterX,
  getCanyonHalfWidth,
  makeBoxCollider,
} from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { createAK74Mesh, createSVDMesh, createPKMMesh, createRPG7Mesh } from '../../weapons/ak74.js';

/** Protsedural tog' tosh-shag'al teksturasi (tashqi rasm talab qilmaydi, 100% xatosiz) */
function createRockGroundTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#3b403c';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const r = 1 + (i % 4);
    g.fillStyle = i % 3 === 0 ? 'rgba(88,94,84,0.38)' : i % 2 === 0 ? 'rgba(34,38,36,0.42)' : 'rgba(112,102,84,0.25)';
    g.fillRect(x, y, r, r);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 95);
  return tex;
}

/** Harbiy post va shtab uchun topografik chegara xaritasi teksturasi */
function createTacticalMapTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#dfd5b8';
  g.fillRect(0, 0, 256, 160);
  g.strokeStyle = '#8b7b5b';
  g.lineWidth = 1;
  for (let i = 0; i < 256; i += 24) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 160); g.stroke(); }
  for (let j = 0; j < 160; j += 24) { g.beginPath(); g.moveTo(0, j); g.lineTo(256, j); g.stroke(); }
  // Kontur chiziqlar va qizil strelkalar
  g.strokeStyle = '#5a7248';
  g.lineWidth = 2;
  for (let r = 18; r < 90; r += 16) {
    g.beginPath();
    g.ellipse(185, 78, r * 1.2, r * 0.75, 0.2, 0, Math.PI * 2);
    g.stroke();
  }
  g.strokeStyle = '#c92a2a';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(28, 128);
  g.lineTo(95, 92);
  g.lineTo(155, 84);
  g.lineTo(205, 62);
  g.stroke();
  g.fillStyle = '#c92a2a';
  g.fillRect(198, 55, 14, 14);
  g.fillStyle = '#1b281e';
  g.font = 'bold 13px monospace';
  g.fillText('SARHAD — ALOQA TUGUNI (2000)', 16, 20);
  return new THREE.CanvasTexture(c);
}

/** O'zbekcha harbiy yozuvli taxtacha teksturasi */
function createSignBoardTexture(text, subText = '') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#203022';
  g.fillRect(0, 0, 512, 128);
  g.strokeStyle = '#eab308';
  g.lineWidth = 6;
  g.strokeRect(6, 6, 500, 116);
  g.fillStyle = '#f8fafc';
  g.font = 'bold 34px sans-serif';
  g.textAlign = 'center';
  g.fillText(text, 256, subText ? 58 : 74);
  if (subText) {
    g.fillStyle = '#fde047';
    g.font = 'bold 22px monospace';
    g.fillText(subText, 256, 96);
  }
  return new THREE.CanvasTexture(c);
}

/** Shtab brifing xonasidagi Mayor Akrom / zobit statik figurasi */
function createOfficerFigure(coatHex = 0x2f442a, beretHex = 0x1e3a2f) {
  const g = new THREE.Group();
  const coat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.8 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xd4a27a, roughness: 0.7 });
  const beret = new THREE.MeshStandardMaterial({ color: beretHex, roughness: 0.6 });
  const boot = new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.8 });

  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.86, 0.20), coat);
  legs.position.y = 0.43;
  const boots = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.26), boot);
  boots.position.set(0, 0.07, -0.02);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.58, 0.25), coat);
  torso.position.y = 1.15;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.22), skin);
  head.position.y = 1.58;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.08, 10), beret);
  cap.position.set(0.01, 1.72, 0);
  cap.rotation.z = -0.12;
  const rArm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.50, 0.13), coat);
  rArm.position.set(0.28, 1.12, -0.08);
  rArm.rotation.x = 0.55;
  const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.50, 0.13), coat);
  lArm.position.set(-0.28, 1.12, 0);
  g.add(legs, boots, torso, head, cap, rArm, lArm);
  return g;
}

/** 2000-yil uslubidagi harbiy yuk mashinasi (butun yoki pistirmada shikastlangan) */
function createMilitaryTruck(damaged = false) {
  const g = new THREE.Group();
  const green = new THREE.MeshStandardMaterial({
    color: damaged ? 0x2b3026 : 0x33472b,
    roughness: damaged ? 0.92 : 0.72,
    metalness: 0.25,
  });
  const tarp = new THREE.MeshStandardMaterial({
    color: damaged ? 0x3b3830 : 0x4b5d3f,
    roughness: 0.9,
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.85 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x223442, roughness: 0.2, metalness: 0.8 });

  // Shassi + Kabina + Kapot + Kuzov
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.35, 6.2), dark);
  chassis.position.y = 0.72;
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.95, 1.65), green);
  hood.position.set(0, 1.35, -2.25);
  if (damaged) hood.rotation.z = 0.12;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.45, 1.55), green);
  cab.position.set(0, 1.62, -0.75);
  const wind = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.52, 0.08), glass);
  wind.position.set(0, 1.98, -1.53);
  const bed = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.65, 3.35), tarp);
  bed.position.set(0, 1.72, 1.65);

  g.add(chassis, hood, cab, wind, bed);

  const wheelGeo = new THREE.CylinderGeometry(0.50, 0.50, 0.34, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [[-1.15, -2.1], [1.15, -2.1], [-1.15, 0.7], [1.15, 0.7], [-1.15, 2.3], [1.15, 2.3]]) {
    const w = new THREE.Mesh(wheelGeo, dark);
    w.position.set(wx, 0.50, wz);
    g.add(w);
  }

  if (damaged) {
    g.rotation.z = -0.09;
  }
  return g;
}

/**
 * 5-Qism relyefini va 6 ta sektordan iborat keng tog' chegara xaritasini yaratadi.
 */
export function setupMission5Terrain() {
  setActiveTerrain({
    minZ: -492,
    maxZ: 28,
    centerX(z) {
      if (z > -15) return 0; // Sektor 1: Oldingi tayanch shtabi
      if (z > -115) return Math.sin((z + 15) * 0.045) * 6.5; // Sektor 2: Egri-bugri tog' yo'li
      if (z > -205) return 2.5; // Sektor 3: Chegara posti maydoni
      if (z > -340) return Math.sin((z + 205) * 0.03) * 4.5; // Sektor 4: Keng mudofaa vodiysi
      return 0; // Sektor 5-6: Strategik Aloqa Tuguni platosi
    },
    halfWidth(z) {
      if (z > -15) return 15.0;
      if (z > -115) return 12.5;
      if (z > -205) return 17.5;
      if (z > -340) return 21.5; // 50 kishilik hujum uchun kengroq taktik maydon!
      return 22.0; // Aloqa Tuguni hovlisi
    },
    height(x, z) {
      let base = 0;
      if (z <= -15 && z > -115) {
        const t = (-15 - z) / 100;
        base = t * 5.5;
      } else if (z <= -115 && z > -205) {
        base = 5.5 + Math.max(0, Math.min(1, (-115 - z) / 35)) * 1.5; // Post y = 7.0m
      } else if (z <= -205 && z > -340) {
        // Mudofaa marralari (z = -215 da y = 9.5m, vodiy o'rtasi z = -275 da biroz pastroq 7.2m, keyin yana ko'tariladi)
        const valleyDip = Math.sin(Math.min(1, (-205 - z) / 135) * Math.PI) * -2.2;
        const climb = ((-205 - z) / 135) * 6.5;
        base = 7.0 + climb + valleyDip;
      } else if (z <= -340) {
        const t = Math.min(1, (-340 - z) / 55);
        base = 13.5 + t * t * (3 - 2 * t) * 6.5; // Aloqa Tuguni platosi y = 20.0m!
      }
      const micro = Math.sin(x * 0.24 + z * 0.19) * 0.12 + Math.cos(x * 0.41 - z * 0.27) * 0.07;
      // Plato va post ustini tekisroq saqlash
      const flatFactor = (z < -392 || (z < -135 && z > -185) || z > -10) ? 0.22 : 1.0;
      return base + micro * flatFactor;
    },
  });
}

export function buildMission5Environment(scene, root, colliders, ammoCrates) {
  const disposables = [];
  const track = (obj) => { disposables.push(obj); return obj; };

  // Tong oldi tog' osmoni (04:45 — Sektor 6 da oltin quyosh chiqishiga o'zgaradi!)
  scene.background = new THREE.Color(0x121d2e);
  scene.fog = new THREE.FogExp2(0x18263a, 0.0062);

  const hemiLight = new THREE.HemisphereLight(0x5d7ca6, 0x232924, 1.08);
  const sunLight = new THREE.DirectionalLight(0xadc8f0, 1.75);
  sunLight.position.set(75, 92, -320);
  sunLight.target.position.set(0, 12, -260);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  const sc = sunLight.shadow.camera;
  sc.left = -95; sc.right = 95; sc.top = 260; sc.bottom = -260; sc.near = 15; sc.far = 480;
  root.add(hemiLight, sunLight, sunLight.target);

  // Tonggi xira yulduzlar (quyosh chiqqanda so'nadi)
  const starPos = new Float32Array(550 * 3);
  for (let i = 0; i < 550; i++) {
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(Math.random() * 0.75 + 0.2);
    starPos[i * 3] = Math.sin(ph) * Math.cos(th) * 380;
    starPos[i * 3 + 1] = Math.cos(ph) * 340;
    starPos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * 380 - 240;
  }
  const starGeo = track(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = track(new THREE.PointsMaterial({ color: 0xdbeafe, size: 0.9, transparent: true, opacity: 0.65, fog: false }));
  const stars = new THREE.Points(starGeo, starMat);
  root.add(stars);

  // Uzoq ufqda ko'tariladigan oltin quyosh diski (Sektor 6 uchun)
  const sunDiscMat = track(new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.0, fog: false }));
  const sunDisc = new THREE.Mesh(track(new THREE.SphereGeometry(18, 16, 16)), sunDiscMat);
  sunDisc.position.set(95, 12, -590);
  root.add(sunDisc);

  const map = createMapHelpers(root, colliders, {
    rockColor: 0x4b535c,
    cliffColor: 0x353c45,
    leafColor: 0x26462e,
  });

  // Teksturali va g'ildirak izli tog' yo'li relyefi (mapBuilder vertex-splatting va ufq tog'lari bilan)
  map.buildTerrainMesh({
    width: 132,
    length: 545,
    zCenter: -235,
    segX: 88,
    segZ: 250,
    groundColor: 0x62685e,
    cliffRise: 2.35,
  });

  // Yon qirrali tog' qoyalari
  map.buildCanyonCliffs(26, -490, 8.5);

  // 60 FPS InstancedMesh: mayda tog' toshlari (240 ta) va quruq butalar (160 ta) — atigi 2 ta draw call!
  const pebbleGeo = track(new THREE.DodecahedronGeometry(0.38, 0));
  const pebbleMat = track(new THREE.MeshStandardMaterial({ color: 0x555c63, roughness: 0.92, flatShading: true }));
  const pebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, 240);
  const bushGeo = track(new THREE.DodecahedronGeometry(0.62, 0));
  const bushMat = track(new THREE.MeshStandardMaterial({ color: 0x3a4d32, roughness: 0.9, flatShading: true }));
  const bushes = new THREE.InstancedMesh(bushGeo, bushMat, 160);

  const dummy = new THREE.Object3D();
  for (let i = 0; i < 240; i++) {
    const z = 20 - (i / 240) * 500;
    const cx = getCanyonCenterX(z);
    const hw = getCanyonHalfWidth(z);
    const side = (i % 2 === 0 ? 1 : -1) * (0.25 + ((i * 37) % 70) / 100) * hw;
    const x = cx + side;
    dummy.position.set(x, getTerrainHeight(x, z) + 0.12, z);
    const s = 0.5 + ((i * 19) % 10) * 0.09;
    dummy.scale.set(s * 1.3, s * 0.7, s);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.updateMatrix();
    pebbles.setMatrixAt(i, dummy.matrix);
  }
  for (let i = 0; i < 160; i++) {
    const z = 18 - (i / 160) * 490;
    const cx = getCanyonCenterX(z);
    const hw = getCanyonHalfWidth(z);
    const x = cx + (i % 2 === 0 ? 1 : -1) * (0.55 + ((i * 29) % 42) / 100) * hw;
    dummy.position.set(x, getTerrainHeight(x, z) + 0.28, z);
    const s = 0.65 + ((i * 13) % 8) * 0.08;
    dummy.scale.set(s * 1.2, s * 0.85, s * 1.2);
    dummy.rotation.set(0, i * 0.8, 0);
    dummy.updateMatrix();
    bushes.setMatrixAt(i, dummy.matrix);
  }
  pebbles.instanceMatrix.needsUpdate = true;
  bushes.instanceMatrix.needsUpdate = true;
  root.add(pebbles, bushes);

  // =========================================================================
  // 3D SHTAB BRIFING XONASI (y = 95m balandda, Sektor 1 kirish sahnasi uchun)
  // =========================================================================
  const hqRoom = new THREE.Group();
  hqRoom.position.set(0, 95, 0);
  root.add(hqRoom);

  const wallMat = track(new THREE.MeshStandardMaterial({ color: 0x2b352c, roughness: 0.92, side: THREE.BackSide }));
  const roomBox = new THREE.Mesh(track(new THREE.BoxGeometry(8.4, 3.8, 8.4)), wallMat);
  roomBox.position.y = 1.9;
  hqRoom.add(roomBox);

  const mapTex = track(createTacticalMapTexture());
  const tableMesh = new THREE.Mesh(track(new THREE.BoxGeometry(2.8, 0.14, 1.7)), map.mats.wood);
  tableMesh.position.set(0, 0.92, 0);
  const tableMap = new THREE.Mesh(
    track(new THREE.PlaneGeometry(2.3, 1.35)),
    track(new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.65 }))
  );
  tableMap.rotation.x = -Math.PI / 2;
  tableMap.position.set(0, 1.00, 0);
  hqRoom.add(tableMesh, tableMap);

  // Xarita ustida 2 ta miltillovchi qizil signal nuqtasi (Chegara Posti va Aloqa Tuguni)
  const hqMarkers = [];
  for (const [mx, mz] of [[-0.35, 0.12], [0.68, -0.18]]) {
    const led = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.04, 8, 8)),
      track(new THREE.MeshBasicMaterial({ color: 0xff2b2b }))
    );
    led.position.set(mx, 1.03, mz);
    const pt = new THREE.PointLight(0xff2b2b, 0.9, 1.5);
    pt.position.copy(led.position);
    hqRoom.add(led, pt);
    hqMarkers.push({ led, pt });
  }

  // Mayor Akrom, Kapitan Ali va Siroj Po'latov shtab stoli atrofida
  const mayorMesh = createOfficerFigure(0x2c4028, 0x18382c);
  mayorMesh.position.set(0, 0, -1.25);
  const aliBrief = createOfficerFigure(0x3b5234, 0x2a3d24);
  aliBrief.position.set(-1.55, 0, -0.35);
  aliBrief.rotation.y = 1.25;
  const sirojBrief = createOfficerFigure(0x3b5234, 0x2a3d24);
  sirojBrief.position.set(1.55, 0, -0.35);
  sirojBrief.rotation.y = -1.25;
  hqRoom.add(mayorMesh, aliBrief, sirojBrief);

  const hqLamp = new THREE.PointLight(0xffcf8a, 7.5, 12);
  hqLamp.position.set(0, 3.2, 0.4);
  hqRoom.add(hqLamp);

  // =========================================================================
  // SEKTOR 1 — OLDINGI QO'MONDONLIK PUNKTIDA TAYYORGARLIK (z = 22 .. -12)
  // =========================================================================
  const s1SignTex = track(createSignBoardTexture('OPER 707 — TAYANCH SHTABI', 'SARIOSIYO · AVGUST 2000'));
  const s1Sign = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.6, 0.9, 0.12)),
    track(new THREE.MeshStandardMaterial({ map: s1SignTex, roughness: 0.6 }))
  );
  s1Sign.position.set(0, getTerrainHeight(0, 8) + 2.5, 8);
  root.add(s1Sign);

  map.addSandbagWall(-5.2, 6, 4.2, 0.2);
  map.addSandbagWall(5.2, 6, 4.2, -0.2);
  map.addCrate(-4.5, 12, 1.5, 1.1, 1.4, 0.15);

  // Qurol-aslaha tayyorlash stendi [E] (AK-74, SVD, PKM, RPG-7 ko'rgazmali)
  const rackPos = new THREE.Vector3(3.6, getTerrainHeight(3.6, 10.5), 10.5);
  const rackTable = map.addCrate(rackPos.x, rackPos.z, 2.4, 0.95, 1.1, -0.2);
  const dispAK = createAK74Mesh(true); dispAK.position.set(rackPos.x - 0.6, rackPos.y + 1.05, rackPos.z); dispAK.rotation.z = Math.PI / 2;
  const dispSVD = createSVDMesh(true); dispSVD.position.set(rackPos.x - 0.15, rackPos.y + 1.05, rackPos.z); dispSVD.rotation.z = Math.PI / 2;
  const dispPKM = createPKMMesh(); dispPKM.position.set(rackPos.x + 0.3, rackPos.y + 1.06, rackPos.z); dispPKM.rotation.z = Math.PI / 2;
  const dispRPG = createRPG7Mesh(); dispRPG.position.set(rackPos.x + 0.75, rackPos.y + 1.06, rackPos.z); dispRPG.rotation.z = Math.PI / 2;
  root.add(dispAK, dispSVD, dispPKM, dispRPG);
  const rackLight = new THREE.PointLight(0xfacc15, 2.2, 6);
  rackLight.position.set(rackPos.x, rackPos.y + 1.6, rackPos.z);
  root.add(rackLight);

  // Operatsiya hududiga olib chiquvchi harbiy yuk mashinasi [E]
  const deployTruckPos = new THREE.Vector3(-2.6, getTerrainHeight(-2.6, 2.5), 2.5);
  const deployTruck = createMilitaryTruck(false);
  deployTruck.position.copy(deployTruckPos);
  deployTruck.rotation.y = 0.15;
  root.add(deployTruck);
  colliders.push(makeBoxCollider(deployTruckPos.x, deployTruckPos.y + 1.4, deployTruckPos.z, 2.5, 2.8, 6.2, 'metal'));

  // =========================================================================
  // SEKTOR 2 — TOG' YO'LIDAGI PISTIRMA (z = -18 .. -112)
  // =========================================================================
  // Pistirmaga uchragan yonayotgan harbiy yuk mashinasi (z = -56)
  const wx = getCanyonCenterX(-56) - 2.2;
  const wy = getTerrainHeight(wx, -56);
  const wreckedTruck = createMilitaryTruck(true);
  wreckedTruck.position.set(wx, wy, -56);
  wreckedTruck.rotation.y = 0.42;
  root.add(wreckedTruck);
  colliders.push(makeBoxCollider(wx, wy + 1.3, -56, 2.6, 2.6, 6.0, 'metal'));
  const wreckFirePos = new THREE.Vector3(wx + 0.4, wy + 1.6, -58.0);
  map.addCampfire(wx + 1.6, -58.2, 16);

  // Pistirma portlash nuqtasi (z = -48) va yo'l chetidagi qoyalar
  const ambushBlastPos = new THREE.Vector3(getCanyonCenterX(-48) + 3.4, getTerrainHeight(3, -48) + 0.8, -48);
  map.addBoulder(getCanyonCenterX(-34) - 4.2, -34, 2.1, 1.6, 1.9);
  map.addSandbagWall(getCanyonCenterX(-44) + 3.8, -44, 3.4, -0.25);
  map.addBoulder(getCanyonCenterX(-66) + 4.5, -66, 2.3, 1.8, 2.0);
  map.addBoulder(getCanyonCenterX(-78) - 4.4, -78, 2.2, 1.7, 2.1);
  map.addBarrel(getCanyonCenterX(-76) + 2.8, -76);
  map.addSandbagWall(getCanyonCenterX(-92) - 3.2, -92, 3.6, 0.2);
  ammoCrates.addCrate(getCanyonCenterX(-102) + 2.2, -102);
  for (const [tx, tz] of [[-11, -28], [12, -38], [-12, -62], [11.5, -84], [-10.5, -98]]) {
    map.addTree(getCanyonCenterX(tz) + tx, tz, 1.15);
  }

  // =========================================================================
  // SEKTOR 3 — SHIKASTLANGAN CHEGARA POSTI (z = -118 .. -205)
  // =========================================================================
  const postX = 2.5, postZ = -162;
  const postY = getTerrainHeight(postX, postZ);

  const pSignTex = track(createSignBoardTexture('4-CHEGARA KUZATUV POSTI', 'DAVLAT SARHADI'));
  const pSign = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.2, 0.8, 0.12)),
    track(new THREE.MeshStandardMaterial({ map: pSignTex, roughness: 0.65 }))
  );
  pSign.position.set(postX - 6.5, getTerrainHeight(postX - 6.5, -132) + 2.2, -132);
  root.add(pSign);

  map.addSandbagWall(postX - 5.2, -136, 4.2, 0.12);
  map.addSandbagWall(postX + 5.2, -138, 4.2, -0.15);
  map.addBarrel(postX + 3.8, -137);
  const outpostTowerY = map.addWatchtower(postX - 8.2, -154, 5.2);

  // Ichiga kirish mumkin bo'lgan Chegara Posti binosi (eshigi ochiq!)
  const pWallL = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 3.0, 0.6)), map.mats.concrete);
  pWallL.position.set(postX - 2.9, postY + 1.5, postZ + 3.6);
  const pWallR = pWallL.clone();
  pWallR.position.set(postX + 2.9, postY + 1.5, postZ + 3.6);
  const pBack = new THREE.Mesh(track(new THREE.BoxGeometry(9.0, 3.0, 0.6)), map.mats.concrete);
  pBack.position.set(postX, postY + 1.5, postZ - 3.6);
  const pSideL = new THREE.Mesh(track(new THREE.BoxGeometry(0.6, 3.0, 7.6)), map.mats.concrete);
  pSideL.position.set(postX - 4.2, postY + 1.5, postZ);
  const pSideR = pSideL.clone();
  pSideR.position.set(postX + 4.2, postY + 1.5, postZ);
  const pRoof = new THREE.Mesh(track(new THREE.BoxGeometry(9.4, 0.4, 8.0)), map.mats.concrete);
  pRoof.position.set(postX, postY + 3.15, postZ);
  root.add(pWallL, pWallR, pBack, pSideL, pSideR, pRoof);

  colliders.push(
    makeBoxCollider(postX - 2.9, postY + 1.5, postZ + 3.6, 3.2, 3.0, 0.6, 'rock'),
    makeBoxCollider(postX + 2.9, postY + 1.5, postZ + 3.6, 3.2, 3.0, 0.6, 'rock'),
    makeBoxCollider(postX, postY + 1.5, postZ - 3.6, 9.0, 3.0, 0.6, 'rock'),
    makeBoxCollider(postX - 4.2, postY + 1.5, postZ, 0.6, 3.0, 7.6, 'rock'),
    makeBoxCollider(postX + 4.2, postY + 1.5, postZ, 0.6, 3.0, 7.6, 'rock')
  );

  // Post ichidagi xarita stoli va R-159 Harbiy Ratsiya Stansiyasi [E]
  const outpostRadioPos = new THREE.Vector3(postX, postY, postZ - 1.9);
  map.addCrate(outpostRadioPos.x, outpostRadioPos.z, 2.2, 0.92, 1.0, 0, postY);
  const postMapPlane = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.1, 0.72)),
    track(new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.7 }))
  );
  postMapPlane.rotation.x = -Math.PI / 2;
  postMapPlane.position.set(postX - 0.42, postY + 0.94, postZ - 1.9);

  const radioUnit = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 0.36, 0.40)), map.mats.steel);
  radioUnit.position.set(postX + 0.52, postY + 1.10, postZ - 1.95);
  const radioWhip = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.018, 1.35, 6)), map.mats.steel);
  radioWhip.position.set(postX + 0.72, postY + 1.85, postZ - 2.05);
  const outpostRadioLedMat = track(new THREE.MeshBasicMaterial({ color: 0xff2e2e }));
  const outpostRadioLed = new THREE.Mesh(track(new THREE.SphereGeometry(0.045, 8, 8)), outpostRadioLedMat);
  outpostRadioLed.position.set(postX + 0.52, postY + 1.32, postZ - 1.74);
  const outpostLight = new THREE.PointLight(0xffb86b, 4.2, 9);
  outpostLight.position.set(postX, postY + 2.6, postZ);
  root.add(postMapPlane, radioUnit, radioWhip, outpostRadioLed, outpostLight);

  ammoCrates.addCrate(postX + 6.2, -172);

  // =========================================================================
  // SEKTOR 4 — 50 KISHILIK HUJUM MUDOFAA MARRASI VA VODIY (z = -212 .. -340)
  // =========================================================================
  // O'yinchi va OPER 707 mudofaa chizig'i (z = -216 .. -226, vodiyga qaragan)
  const defZ = -218;
  map.addSandbagWall(-6.5, defZ, 4.6, 0.12);
  map.addSandbagWall(0.0, defZ - 1.5, 4.8, 0.0);
  map.addSandbagWall(6.8, defZ, 4.6, -0.12);
  ammoCrates.addCrate(-2.8, defZ + 2.8);
  ammoCrates.addCrate(4.2, defZ + 2.8);

  // Hujum qiluvchi dushmanlar panalanadigan vodiy toshlari, devorlari va portlovchi bochkalar
  map.addStoneWall(-8.5, -246, 4.8, 1.4, 0.85);
  map.addBarrel(-6.2, -245);
  map.addBoulder(2.5, -252, 2.4, 1.7, 2.0);
  map.addStoneWall(9.2, -258, 4.6, 1.4, 0.85);
  map.addBarrel(7.2, -257);

  map.addBoulder(-5.5, -276, 2.5, 1.8, 2.2);
  map.addSandbagWall(3.8, -282, 4.2, -0.2);
  map.addBarrel(1.8, -281);
  map.addStoneWall(-2.0, -302, 5.2, 1.5, 0.9);
  map.addBoulder(8.5, -312, 2.3, 1.7, 2.0);
  map.addSandbagWall(-6.2, -324, 4.0, 0.18);
  ammoCrates.addCrate(1.5, -328);

  // =========================================================================
  // SEKTOR 5 & 6 — STRATEGIK ALOQA TUGUNI MAJMUASI (z = -350 .. -485)
  // =========================================================================
  map.addSandbagWall(-6.8, -368, 4.2, 0.15);
  map.addSandbagWall(6.8, -368, 4.2, -0.15);
  map.addBarrel(-3.8, -367);
  map.addBoulder(0.5, -382, 2.2, 1.6, 2.0);
  ammoCrates.addCrate(-5.5, -395);

  const hubY = getTerrainHeight(0, -432);
  const hubTowerWatchY = map.addWatchtower(11.5, -408, 5.4);

  const hubSignTex = track(createSignBoardTexture('STRATEGIK ALOQA TUGUNI', 'MAXSUS HARBIY OBYEKT · 2000'));
  const hubSign = new THREE.Mesh(
    track(new THREE.BoxGeometry(4.0, 0.95, 0.14)),
    track(new THREE.MeshStandardMaterial({ map: hubSignTex, roughness: 0.6 }))
  );
  hubSign.position.set(-9.5, getTerrainHeight(-9.5, -398) + 2.4, -398);
  root.add(hubSign);

  // Siroj yaralanganda panalanadigan mustahkam qum qopi marrasi
  const sirojCoverPos = new THREE.Vector3(-4.2, getTerrainHeight(-4.2, -412), -412);
  map.addSandbagWall(-4.2, -414.2, 4.4, 0.05);
  map.addSandbagWall(5.2, -414.2, 4.4, -0.08);
  map.addBarrel(7.6, -413);

  // 1) DIZEL GENERATOR VA ELEKTR SHITLARI (x = -8.5, z = -428) [E]
  const genPos = new THREE.Vector3(-8.5, getTerrainHeight(-8.5, -428), -428);
  const genMat = track(new THREE.MeshStandardMaterial({ color: 0x3b533a, metalness: 0.45, roughness: 0.55 }));
  const genBody = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 1.55, 1.45)), genMat);
  genBody.position.set(genPos.x, genPos.y + 0.78, genPos.z);
  genBody.castShadow = true;
  const genPipe = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 8)), map.mats.steel);
  genPipe.position.set(genPos.x - 0.9, genPos.y + 1.95, genPos.z - 0.4);
  const genLedMat = track(new THREE.MeshBasicMaterial({ color: 0xff3322 }));
  const genLed = new THREE.Mesh(track(new THREE.SphereGeometry(0.07, 8, 8)), genLedMat);
  genLed.position.set(genPos.x + 1.32, genPos.y + 1.22, genPos.z);
  // Elektr transformator shkaflari
  const elecBox1 = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 1.9, 0.8)), map.mats.steel);
  elecBox1.position.set(genPos.x - 2.4, genPos.y + 0.95, genPos.z);
  root.add(genBody, genPipe, genLed, elecBox1);
  colliders.push(
    makeBoxCollider(genPos.x, genPos.y + 0.8, genPos.z, 2.7, 1.6, 1.5, 'metal'),
    makeBoxCollider(genPos.x - 2.4, genPos.y + 0.95, genPos.z, 1.1, 1.9, 0.8, 'metal')
  );

  // 2) RADIO MARKAZI BINOSI VA ASOSIY KOMMUTATOR (x = 7.2, z = -432) [E]
  const rcX = 7.2, rcZ = -432, rcY = getTerrainHeight(rcX, rcZ);
  const rcFrontL = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 3.2, 0.65)), map.mats.concrete);
  rcFrontL.position.set(rcX - 3.2, rcY + 1.6, rcZ + 4.2);
  const rcFrontR = rcFrontL.clone();
  rcFrontR.position.set(rcX + 3.2, rcY + 1.6, rcZ + 4.2);
  const rcBack = new THREE.Mesh(track(new THREE.BoxGeometry(9.8, 3.2, 0.65)), map.mats.concrete);
  rcBack.position.set(rcX, rcY + 1.6, rcZ - 4.2);
  const rcSideL = new THREE.Mesh(track(new THREE.BoxGeometry(0.65, 3.2, 8.8)), map.mats.concrete);
  rcSideL.position.set(rcX - 4.6, rcY + 1.6, rcZ);
  const rcSideR = rcSideL.clone();
  rcSideR.position.set(rcX + 4.6, rcY + 1.6, rcZ);
  const rcRoof = new THREE.Mesh(track(new THREE.BoxGeometry(10.4, 0.45, 9.4)), map.mats.concrete);
  rcRoof.position.set(rcX, rcY + 3.4, rcZ);
  root.add(rcFrontL, rcFrontR, rcBack, rcSideL, rcSideR, rcRoof);

  colliders.push(
    makeBoxCollider(rcX - 3.2, rcY + 1.6, rcZ + 4.2, 3.4, 3.2, 0.65, 'rock'),
    makeBoxCollider(rcX + 3.2, rcY + 1.6, rcZ + 4.2, 3.4, 3.2, 0.65, 'rock'),
    makeBoxCollider(rcX, rcY + 1.6, rcZ - 4.2, 9.8, 3.2, 0.65, 'rock'),
    makeBoxCollider(rcX - 4.6, rcY + 1.6, rcZ, 0.65, 3.2, 8.8, 'rock'),
    makeBoxCollider(rcX + 4.6, rcY + 1.6, rcZ, 0.65, 3.2, 8.8, 'rock')
  );

  // Radio Markazi ichidagi 2000-yil analog apparaturalari va Kommutator pulti [E]
  const hubConsolePos = new THREE.Vector3(rcX, rcY, rcZ - 2.3);
  const consoleDesk = new THREE.Mesh(track(new THREE.BoxGeometry(3.8, 1.05, 1.1)), map.mats.steel);
  consoleDesk.position.set(rcX, rcY + 0.52, rcZ - 2.6);
  const rackCabinet = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 2.3, 0.9)), map.mats.steel);
  rackCabinet.position.set(rcX - 2.8, rcY + 1.15, rcZ - 2.8);
  const hubConsoleLedMat = track(new THREE.MeshBasicMaterial({ color: 0xff3322 }));
  const hubConsoleLed = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, 0.28, 0.06)), hubConsoleLedMat);
  hubConsoleLed.position.set(rcX, rcY + 1.32, rcZ - 2.08);
  const rcLight = new THREE.PointLight(0xffe0a3, 4.5, 10);
  rcLight.position.set(rcX, rcY + 2.8, rcZ);
  root.add(consoleDesk, rackCabinet, hubConsoleLed, rcLight);
  colliders.push(makeBoxCollider(rcX, rcY + 0.6, rcZ - 2.6, 3.8, 1.2, 1.1, 'metal'));

  // 3) 28 METRLIK PO'LAT PANJARALI ALOQA MINORASI + PARABOLIK ANTENNALAR + KABELLAR (x = 0, z = -448)
  const twX = 0, twZ = -448, twY = getTerrainHeight(twX, twZ);
  const commTower = new THREE.Group();
  commTower.position.set(twX, twY, twZ);

  // Beton poydevor
  const basePad = new THREE.Mesh(track(new THREE.BoxGeometry(6.4, 0.6, 6.4)), map.mats.concrete);
  basePad.position.y = 0.3;
  commTower.add(basePad);
  colliders.push(makeBoxCollider(twX, twY + 3.0, twZ, 4.6, 6.0, 4.6, 'metal'));

  // 4 ta burchak ustuni va pog'onali gorizontal halqalar
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.10, 0.24, 27, 6)), map.mats.steel);
    leg.position.set(sx * 1.45, 13.5, sz * 1.45);
    leg.rotation.z = sx * 0.045;
    leg.rotation.x = -sz * 0.045;
    leg.castShadow = true;
    commTower.add(leg);
  }
  for (let lv = 1; lv <= 6; lv++) {
    const yLv = lv * 4.2;
    const span = 3.4 - lv * 0.34;
    const ring = new THREE.Mesh(track(new THREE.BoxGeometry(span, 0.14, span)), map.mats.steel);
    ring.position.y = yLv;
    commTower.add(ring);
  }
  // Parabolik releyli antennalar va eng yuqori shpil + qizil mayoq chirog'i
  const dishMat = track(new THREE.MeshStandardMaterial({ color: 0xdbe2ea, metalness: 0.5, roughness: 0.4 }));
  for (const [dy, ry] of [[15.5, 0.4], [20.5, -0.5]]) {
    const dish = new THREE.Mesh(track(new THREE.CylinderGeometry(1.15, 0.35, 0.45, 12)), dishMat);
    dish.rotation.x = Math.PI / 2;
    dish.rotation.z = ry;
    dish.position.set(0, dy, 1.15);
    commTower.add(dish);
  }
  const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.09, 6.5, 8)), map.mats.steel);
  mast.position.y = 29.5;
  const towerBeaconMat = track(new THREE.MeshBasicMaterial({ color: 0xff2a2a, fog: false }));
  const towerBeacon = new THREE.Mesh(track(new THREE.SphereGeometry(0.32, 10, 10)), towerBeaconMat);
  towerBeacon.position.y = 32.9;
  commTower.add(mast, towerBeacon);

  // Tortilgan po'lat tros kabellar (minora, generator va radio markazini bog'laydi)
  const cableMat = track(new THREE.LineBasicMaterial({ color: 0x232931 }));
  const cablePairs = [
    [new THREE.Vector3(twX, twY + 22, twZ), new THREE.Vector3(twX - 13, getTerrainHeight(twX - 13, twZ + 12), twZ + 12)],
    [new THREE.Vector3(twX, twY + 22, twZ), new THREE.Vector3(twX + 13, getTerrainHeight(twX + 13, twZ + 12), twZ + 12)],
    [new THREE.Vector3(genPos.x, genPos.y + 1.3, genPos.z), new THREE.Vector3(rcX - 4.4, rcY + 2.2, rcZ)],
    [new THREE.Vector3(rcX, rcY + 3.4, rcZ - 3.5), new THREE.Vector3(twX, twY + 14, twZ)],
  ];
  for (const [a, b] of cablePairs) {
    const cg = track(new THREE.BufferGeometry().setFromPoints([a, b]));
    root.add(new THREE.Line(cg, cableMat));
  }
  root.add(commTower);

  // Sektor 6 mudofaasi uchun shimoliy tomonda qum qoplari va o'q-dori qutilari
  map.addSandbagWall(-7.5, -458, 4.6, -0.15);
  map.addSandbagWall(7.5, -458, 4.6, 0.15);
  map.addBarrel(0, -465);
  ammoCrates.addCrate(-2.2, -424);
  ammoCrates.addCrate(2.5, -442);

  return {
    map,
    barrels: map.barrels,
    hemiLight,
    sunLight,
    stars,
    starMat,
    sunDisc,
    sunDiscMat,
    hqRoom,
    hqMarkers,
    rackPos,
    rackLight,
    deployTruckPos,
    wreckFirePos,
    ambushBlastPos,
    outpostTowerY,
    outpostRadioPos,
    outpostRadioLedMat,
    hubTowerWatchY,
    sirojCoverPos,
    genPos,
    genLedMat,
    hubConsolePos,
    hubConsoleLedMat,
    towerBeacon,
    towerBeaconMat,
    commTowerPos: new THREE.Vector3(twX, twY, twZ),
    dispose() {
      for (const d of disposables) d.dispose?.();
    },
  };
}
