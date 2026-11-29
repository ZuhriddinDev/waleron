import * as THREE from 'three';
import { getTerrainHeight, makeBoxCollider } from '../../../engine/physics.js';
import { pbr } from '../../../engine/pbr.js';
import { buildAnatomicalSoldier } from '../../../entities/characterRig.js';

/**
 * OPER 707 Kampaniyasi uchun maxsus 3D Arxitektura va Biom Konstruktori:
 *  - Zamonaviy shahar asfalt ko'chalari, fonarlar, avtomobillar va tez tibbiy yordam mashinalari
 *  - Ko'p qavatli Vazirlik binosi (zinapoya orqali 2-qavatga chiqiladigan CQB interyeri bilan!)
 *  - Shahar Markaziy Shifoxonasi (qabul bo'limi, palata va kuzatuv terminali bilan)
 *  - Tog'dagi Harbiy Baza va Chimyon Tibbiy Bo'limi
 *  - Murakkab Yer Osti Maxfiy Bunkeri (yo'laklar, kazarma, qurolxona, boshqaruv markazi, mahbuslar kamerasi)
 *  - Anatomik 3D Qahramon figuralari (Mayor Akrom, Kapitan Ali, Siroj Po'latov, Tarpeda, Prokuror)
 */
export function createStoryCharacter3D(role = 'mayor') {
  const weaponMap = {
    mayor: null,
    prosecutor: null,
    ali: 'm4',
    siroj: 'pkm',
    tarpeda: 'ak74',
  };
  return buildAnatomicalSoldier({
    role,
    weaponId: weaponMap[role] ?? null,
  });
}

export function buildBriefingStage3D(root, { includeAli = true } = {}) {
  const stage = new THREE.Group();
  stage.position.set(0, 92, 0);
  root.add(stage);

  const cTex = pbr.concreteTextures(2, 2);
  const wTex = pbr.woodTextures(1, 1);
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(8.8, 3.9, 8.8),
    new THREE.MeshStandardMaterial({ color: 0x1e252c, map: cTex.map, roughness: 0.9, side: THREE.BackSide })
  );
  room.position.y = 1.95;
  stage.add(room);

  const table = new THREE.Mesh(
    new THREE.BoxGeometry(2.9, 0.14, 1.75),
    new THREE.MeshStandardMaterial({ color: 0x5c3c22, map: wTex.map, roughness: 0.72 })
  );
  table.position.set(0, 0.92, 0);
  const holoMap = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 1.35),
    new THREE.MeshStandardMaterial({ color: 0x1d3b2f, emissive: 0x0d261c, roughness: 0.45 })
  );
  holoMap.rotation.x = -Math.PI / 2;
  holoMap.position.set(0, 1.00, 0);
  stage.add(table, holoMap);

  const markers = [];
  for (const [mx, mz] of [[-0.55, 0.18], [0.08, -0.12], [0.68, 0.10]]) {
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    led.position.set(mx, 1.04, mz);
    stage.add(led);
    markers.push(led);
  }

  const mayor = createStoryCharacter3D('mayor');
  mayor.position.set(0, 0, -1.32);
  stage.add(mayor);

  const siroj = createStoryCharacter3D('siroj');
  siroj.position.set(1.58, 0, -0.35);
  siroj.rotation.y = -1.25;
  stage.add(siroj);

  if (includeAli) {
    const ali = createStoryCharacter3D('ali');
    ali.position.set(-1.58, 0, -0.35);
    ali.rotation.y = 1.25;
    stage.add(ali);
  }

  const keyLamp = new THREE.PointLight(0xffcf91, 8.5, 13);
  keyLamp.position.set(0, 3.3, 0.4);
  const crimsonRim = new THREE.PointLight(0xdc2626, 4.5, 9);
  crimsonRim.position.set(-2.8, 2.2, -2.4);
  stage.add(keyLamp, crimsonRim);

  return { stage, markers };
}

/** Zamonaviy shahar asfalt prospekti + yo'laklar + ko'cha chiroqlari */
export function buildUrbanBoulevard(root, colliders, { zStart = 28, zEnd = -260, roadWidth = 13 } = {}) {
  const len = zStart - zEnd;
  const zMid = (zStart + zEnd) * 0.5;
  const cTex = pbr.concreteTextures(6, 40);

  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x22262e, map: cTex.map, roughness: 0.82, metalness: 0.08 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x646c78, map: cTex.map, roughness: 0.85 });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2c3440, metalness: 0.8, roughness: 0.35 });

  const road = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, len), asphaltMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.03, zMid);
  road.receiveShadow = true;
  root.add(road);

  for (const side of [-1, 1]) {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.18, len), curbMat);
    walk.position.set(side * (roadWidth * 0.5 + 2.75), 0.09, zMid);
    walk.receiveShadow = true;
    root.add(walk);
  }

  // Oq yo'l chiziqlari
  for (let z = zStart - 4; z > zEnd + 4; z -= 8.5) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 3.6), lineMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(0, 0.045, z);
    root.add(dash);
  }

  // Ko'cha fonarlari
  for (let z = zStart - 10; z > zEnd + 10; z -= 34) {
    for (const side of [-1, 1]) {
      const px = side * (roadWidth * 0.5 + 0.65);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 6.2, 8), poleMat);
      pole.position.set(px, 3.1, z);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.10, 0.10), poleMat);
      arm.position.set(px - side * 0.65, 6.15, z);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.08, 0.2), new THREE.MeshBasicMaterial({ color: 0xffe4b5 }));
      bulb.position.set(px - side * 1.2, 6.08, z);
      root.add(pole, arm, bulb);
    }
    const streetLight = new THREE.PointLight(0xffd89c, 6.5, 24);
    streetLight.position.set(0, 5.8, z);
    root.add(streetLight);
  }
}

/** Fuqarolik sedani, tez yordam mashinasi yoki ichki ishlar avtomobili */
export function addUrbanVehicle(root, colliders, x, z, ry = 0, kind = 'sedan') {
  const g = new THREE.Group();
  const y = getTerrainHeight(x, z);
  g.position.set(x, y, z);
  g.rotation.y = ry;

  const palette = {
    sedan: 0x334155,
    white: 0xdbe2ea,
    ambulance: 0xf8fafc,
    police: 0x1e3a5f,
    van: 0x3f463d,
  };
  const bodyMat = new THREE.MeshStandardMaterial({ color: palette[kind] || 0x475569, metalness: 0.55, roughness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x152536, metalness: 0.9, roughness: 0.12 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.88 });

  const isTall = kind === 'ambulance' || kind === 'van';
  const hLower = isTall ? 0.95 : 0.62;
  const len = isTall ? 4.8 : 4.2;

  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.9, hLower, len), bodyMat);
  lower.position.y = 0.35 + hLower / 2;
  lower.castShadow = lower.receiveShadow = true;
  g.add(lower);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.76, isTall ? 0.85 : 0.52, isTall ? 3.8 : 2.1), glassMat);
  cabin.position.set(0, 0.35 + hLower + (isTall ? 0.40 : 0.24), isTall ? 0.2 : -0.1);
  g.add(cabin);

  if (kind === 'ambulance') {
    const redStripe = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.18, 4.75), new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
    redStripe.position.y = 0.95;
    g.add(redStripe);
  }
  if (kind === 'ambulance' || kind === 'police') {
    const barRed = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.10, 0.18), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    barRed.position.set(-0.24, isTall ? 2.12 : 1.54, -0.4);
    const barBlue = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.10, 0.18), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
    barBlue.position.set(0.24, isTall ? 2.12 : 1.54, -0.4);
    g.add(barRed, barBlue);
  }

  const wGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 10);
  wGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [[-0.92, -1.35], [0.92, -1.35], [-0.92, 1.35], [0.92, 1.35]]) {
    const w = new THREE.Mesh(wGeo, tireMat);
    w.position.set(wx, 0.34, wz);
    g.add(w);
  }

  root.add(g);
  colliders.push(makeBoxCollider(x, y + 0.95, z, 2.1, isTall ? 1.95 : 1.45, len, 'metal'));
  return g;
}

/** Ko'p qavatli shahar binosi fasadi (derazalar va tom parapeti bilan) */
export function addCityBlockBuilding(root, colliders, x, z, w = 14, h = 15, d = 14, colorHex = 0x47515e) {
  const y = getTerrainHeight(x, z);
  const cTex = pbr.concreteTextures(2, 3);
  const bMat = new THREE.MeshStandardMaterial({ color: colorHex, map: cTex.map, roughness: 0.82 });
  const litWin = new THREE.MeshBasicMaterial({ color: 0xffe2a8 });
  const darkWin = new THREE.MeshStandardMaterial({ color: 0x162230, metalness: 0.85, roughness: 0.15 });

  const g = new THREE.Group();
  g.position.set(x, y, z);

  const main = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMat);
  main.position.y = h / 2;
  main.castShadow = main.receiveShadow = true;
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.45, d + 0.5), bMat);
  cornice.position.y = h + 0.2;
  g.add(main, cornice);

  // Old va yon derazalar qatori
  const floors = Math.max(2, Math.floor(h / 3.4));
  const cols = Math.max(2, Math.floor(w / 3.0));
  const winGeo = new THREE.PlaneGeometry(1.3, 1.7);
  const faceSign = x < 0 ? 1 : -1;
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      const isLit = ((f * 7 + c * 5 + Math.abs(Math.round(z))) % 5) === 0;
      const wm = new THREE.Mesh(winGeo, isLit ? litWin : darkWin);
      wm.rotation.y = faceSign > 0 ? Math.PI / 2 : -Math.PI / 2;
      wm.position.set(faceSign * (w / 2 + 0.03), 2.3 + f * 3.2, (c - (cols - 1) / 2) * 2.8);
      g.add(wm);
    }
  }

  root.add(g);
  colliders.push(makeBoxCollider(x, y + h / 2, z, w, h, d, 'rock'));
  return y + h;
}

/**
 * 3-QISM UCHUN: Ichiga kirib 2-qavatga zinapoya bilan chiqiladigan Ko'p Qavatli VAZIRLIK BINOSI!
 * 1-qavat: Kolonnali fasad, keng vestibyul, yon xonalar, markaziy zinapoya (y = 0 -> 4.2m).
 * 2-qavat: Galereya koridori, derazalar va Prokuror saqlanayotgan Kabinet!
 */
export function buildMinistryBuilding(root, colliders, cx = 0, cz = -168) {
  const by = getTerrainHeight(cx, cz);
  const cTex = pbr.concreteTextures(3, 3);
  const wTex = pbr.woodTextures(1, 1);

  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, map: cTex.map, roughness: 0.58 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x64748b, map: cTex.map, roughness: 0.80 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6e4423, map: wTex.map, roughness: 0.65 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.8, roughness: 0.25 });

  const W = 22, D = 18, H = 9.0, F2 = 4.2;
  const g = new THREE.Group();
  g.position.set(cx, by, cz);
  root.add(g);

  const addSolidBox = (lx, ly, lz, bw, bh, bd, mat = wallMat, tag = 'rock') => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
    m.position.set(lx, ly, lz);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    colliders.push(makeBoxCollider(cx + lx, by + ly, cz + lz, bw, bh, bd, tag));
    return m;
  };

  // Tashqi devorlar (old markazda 4.4m kenglikdagi kirish eshigi ochiq!)
  addSolidBox(-6.6, H / 2, D / 2, 8.8, H, 0.7, marbleMat);
  addSolidBox(6.6, H / 2, D / 2, 8.8, H, 0.7, marbleMat);
  addSolidBox(0, 6.4, D / 2, 4.4, 5.2, 0.7, marbleMat); // Eshik usti (2-qavat old devori)
  addSolidBox(0, H / 2, -D / 2, W, H, 0.7, marbleMat);  // Orqa devor
  addSolidBox(-W / 2, H / 2, 0, 0.7, H, D, marbleMat);  // Chap devor
  addSolidBox(W / 2, H / 2, 0, 0.7, H, D, marbleMat);   // O'ng devor
  addSolidBox(0, H + 0.3, 0, W + 0.8, 0.6, D + 0.8, marbleMat); // Tom

  // Old neoklassik ustunlar (Columns) va oltin peshlavha
  for (const colX of [-7.5, -3.8, 3.8, 7.5]) {
    addSolidBox(colX, H / 2, D / 2 + 1.4, 0.85, H, 0.85, marbleMat);
  }
  addSolidBox(0, 8.2, D / 2 + 1.45, 17.5, 0.9, 1.2, goldMat, 'metal');

  // 1-qavat ichki xona to'siqlari / ustunlari
  addSolidBox(-5.2, 1.4, 2.5, 4.6, 2.8, 0.5, wallMat);
  addSolidBox(5.2, 1.4, 2.5, 4.6, 2.8, 0.5, wallMat);
  addSolidBox(0, 0.6, 4.2, 3.2, 1.2, 1.0, woodMat, 'wood'); // Qabulxona stoli (pana!)

  // Markaziy zinapoya (x = -7.5, z = 4.5 -> -3.9 ga ko'tarilib boradi: 14 ta 0.30m pog'ona = 4.2m!)
  const steps = 14;
  for (let s = 0; s < steps; s++) {
    const stepH = (s + 1) * 0.30;
    const stepZ = 4.2 - s * 0.60;
    addSolidBox(-7.8, stepH / 2, stepZ, 3.2, stepH, 0.65, marbleMat);
  }

  // 2-qavat pol plitasi (chap tomonda zinapoya o'rni x = -9.4..-6.2 ochiq qoldirilgan!)
  addSolidBox(2.4, F2 - 0.18, 0, 16.8, 0.36, D - 0.8, wallMat); // x = -6.0 dan +10.8 gacha to'liq 2-qavat!
  addSolidBox(-7.8, F2 - 0.18, -6.4, 3.4, 0.36, 4.8, wallMat);  // Zinapoya chiqish maydonchasi!

  // 2-qavat koridor devori va Prokuror Kabineti (eshigi ochiq: x = 4.5, z = -4.8)
  addSolidBox(-0.5, F2 + 1.5, -1.8, 6.2, 3.0, 0.45, wallMat);
  addSolidBox(7.8, F2 + 1.5, -1.8, 5.2, 3.0, 0.45, wallMat);
  addSolidBox(4.5, F2 + 0.5, -5.8, 2.6, 1.0, 1.2, woodMat, 'wood'); // Prokuror ish stoli

  // Ichki iliq yoritish chiroqlari
  for (const [lx, ly, lz] of [[0, 3.6, 3], [0, 3.6, -4], [-7.8, 6.8, 0], [3.5, 8.2, -4.5]]) {
    const pl = new THREE.PointLight(0xffe6ba, 6.5, 15);
    pl.position.set(cx + lx, by + ly, cz + lz);
    root.add(pl);
  }

  // Garovdagi Prokuror figurasi (2-qavat kabinetida tiz cho'kkan holatda)
  const prosecutor = createStoryCharacter3D('prosecutor');
  const prosecutorPos = new THREE.Vector3(cx + 4.5, by + F2, cz - 7.1);
  prosecutor.position.copy(prosecutorPos);
  prosecutor.userData.torso.position.y = 0.62;
  root.add(prosecutor);

  return {
    entryPos: new THREE.Vector3(cx, by, cz + D / 2 + 3),
    stairsBottom: new THREE.Vector3(cx - 7.8, by, cz + 4.5),
    secondFloorPos: new THREE.Vector3(cx + 1.5, by + F2, cz + 1.5),
    prosecutor,
    prosecutorPos,
  };
}

/**
 * 10-QISM UCHUN: Katta va murakkab Yer Osti Maxfiy Bunkeri!
 * Tashqi tog' kirish darvozasi (z = -62) -> Yer osti yo'laklari -> Kazarma -> Qurolxona ->
 * Nazorat Markazi -> Mahbuslar Xonasi (Kapitan Ali asirlikda!) -> 3 ta Minalash Obyekti.
 */
export function buildSecretBunkerComplex(root, colliders, map) {
  const cTex = pbr.concreteTextures(3, 3);
  const concMat = new THREE.MeshStandardMaterial({ color: 0x434a54, map: cTex.map, roughness: 0.85 });
  const darkFloorMat = new THREE.MeshStandardMaterial({ color: 0x282d35, map: cTex.map, roughness: 0.88 });
  const steelMat = map.mats.steel;
  const redGlow = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const cyanGlow = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  const addWall = (x, y, z, w, h, d, mat = concMat, tag = 'rock') => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    colliders.push(makeBoxCollider(x, y, z, w, h, d, tag));
    return m;
  };

  // z = -65 dan z = -310 gacha usti yopiq yer osti beton majmuasi (kengligi 24m, balandligi 4.4m)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(28, 255), darkFloorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.02, -190);
  floor.receiveShadow = true;
  root.add(floor);

  // Shift plitasi (yer osti hissi uchun!)
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(28, 0.6, 250), concMat);
  ceiling.position.set(0, 4.6, -190);
  root.add(ceiling);

  // Yon tunnel devorlari
  addWall(-13.2, 2.2, -190, 0.9, 4.5, 250);
  addWall(13.2, 2.2, -190, 0.9, 4.5, 250);
  addWall(0, 2.2, -314, 27, 4.5, 1.0); // Oxirgi devor

  // Bunker kirish portali (z = -66, o'rtada 5m zirhli darvoza yo'lagi)
  addWall(-8.2, 2.4, -66, 10.5, 4.8, 1.4);
  addWall(8.2, 2.4, -66, 10.5, 4.8, 1.4);
  addWall(0, 4.2, -66, 6.0, 1.2, 1.4, steelMat, 'metal');

  // Ichki bo'lmalar:
  // 1) Kazarma va Qorovulxona (z = -95 .. -135)
  addWall(-6.5, 2.2, -108, 12.0, 4.4, 0.7);
  addWall(8.5, 2.2, -108, 8.5, 4.4, 0.7); // Eshik o'ngroqda
  map.addCrate(-8.5, -120, 2.2, 1.2, 1.2, 0, 0);
  map.addCrate(-4.5, -124, 2.2, 1.2, 1.2, 0, 0);
  map.addBarrel(6.5, -122, 0);

  // 2) Qurol-aslaha Ombori (z = -145 .. -185) — 1-portlatish nuqtasi!
  addWall(-8.5, 2.2, -148, 8.5, 4.4, 0.7);
  addWall(6.5, 2.2, -148, 12.0, 4.4, 0.7); // Eshik chaproqda
  map.addCrate(-9.0, -168, 2.6, 1.6, 1.5, 0, 0);
  map.addCrate(9.0, -168, 2.6, 1.6, 1.5, 0, 0);
  map.addBarrel(-6.2, -166, 0);
  const c4Target1 = new THREE.Vector3(-8.8, 0, -172);

  // 3) Markaziy Boshqaruv va Server Xonasi (z = -195 .. -242) — 2-portlatish nuqtasi!
  addWall(-7.2, 2.2, -196, 11.0, 4.4, 0.7);
  addWall(7.2, 2.2, -196, 11.0, 4.4, 0.7);
  for (const sx of [-7.5, -4.5, 4.5, 7.5]) {
    const srv = addWall(sx, 1.3, -220, 1.5, 2.6, 1.1, steelMat, 'metal');
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.6), cyanGlow);
    scr.position.set(sx, 1.7, -219.42);
    root.add(scr);
  }
  const c4Target2 = new THREE.Vector3(7.5, 0, -222);

  // 4) Mahbuslar Bloki (z = -255 .. -308) — Kapitan Ali saqlanayotgan kamera va 3-portlatish reaktori!
  addWall(-7.5, 2.2, -256, 10.5, 4.4, 0.8);
  addWall(7.5, 2.2, -256, 10.5, 4.4, 0.8);

  // Temir panjarali mahbus kamerasi (chap burchak x = -7.5, z = -292)
  const cellDoorGroup = new THREE.Group();
  cellDoorGroup.position.set(-4.2, 0, -286);
  for (let b = -1.6; b <= 1.6; b += 0.4) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.6, 6), steelMat);
    bar.position.set(b, 1.8, 0);
    cellDoorGroup.add(bar);
  }
  root.add(cellDoorGroup);
  const cellCollider = makeBoxCollider(-4.2, 1.8, -286, 3.8, 3.6, 0.4, 'metal');
  colliders.push(cellCollider);

  const aliPrisoner = createStoryCharacter3D('ali');
  const aliCellPos = new THREE.Vector3(-7.2, 0, -294);
  aliPrisoner.position.copy(aliCellPos);
  aliPrisoner.userData.torso.position.y = 0.62;
  root.add(aliPrisoner);

  // O'ng burchakdagi yoqilg'i-reaktor generatori (3-portlatish nuqtasi)
  addWall(8.2, 1.5, -294, 3.2, 3.0, 2.4, steelMat, 'metal');
  const c4Target3 = new THREE.Vector3(6.2, 0, -292);

  // Shift bo'ylab sanoat va trevoga chiroqlari
  for (let z = -75; z >= -305; z -= 24) {
    const isRed = Math.abs(z) % 48 === 0;
    const fixture = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.12, 0.3), isRed ? redGlow : cyanGlow);
    fixture.position.set(0, 4.22, z);
    const pl = new THREE.PointLight(isRed ? 0xff4433 : 0xdbeafe, isRed ? 5.5 : 7.0, 20);
    pl.position.set(0, 3.9, z);
    root.add(fixture, pl);
  }

  return {
    gatePos: new THREE.Vector3(0, 0, -64),
    cellPos: new THREE.Vector3(-4.2, 0, -284.5),
    aliCellPos,
    aliPrisoner,
    cellDoorGroup,
    cellCollider,
    c4Targets: [c4Target1, c4Target2, c4Target3],
    exitPos: new THREE.Vector3(0, 0, -45),
  };
}
