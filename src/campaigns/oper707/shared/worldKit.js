import * as THREE from 'three';
import { getTerrainHeight, makeBoxCollider } from '../../../engine/physics.js';
import { pbr } from '../../../engine/pbr.js';
import { envPBR } from '../../../env/pbrTextures.js';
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
    general: null,
    prosecutor: null,
    civilian: null,
    azam_kartel: 'sr3m',
    ali: 'sr3m',
    siroj: 'svd',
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
function installTrim(parent, material, parts) {
  const batch = new THREE.InstancedMesh(new THREE.BoxGeometry(), material, parts.length);
  const pose = new THREE.Object3D();
  parts.forEach(([x,y,z,w,h,d], index) => {
    pose.position.set(x,y,z);
    pose.scale.set(w,h,d);
    pose.updateMatrix();
    batch.setMatrixAt(index,pose.matrix);
  });
  batch.receiveShadow = true;
  parent.add(batch);
}

export function buildUrbanBoulevard(root, colliders, { zStart = 28, zEnd = -260, roadWidth = 13 } = {}) {
  const len = zStart - zEnd;
  const zMid = (zStart + zEnd) * 0.5;
  const cTex = envPBR.militaryConcrete(4, Math.max(8, Math.ceil(len / 6)));
  const asphalt = envPBR.asphaltRoad(3, Math.max(12, Math.ceil(len / 4.5)));

  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: asphalt.map,
    normalMap: asphalt.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: asphalt.roughnessMap,
    roughness: 0.90,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0x828890,
    map: cTex.map,
    normalMap: cTex.normalMap,
    roughnessMap: cTex.roughnessMap,
    roughness: 0.86,
  });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2c3440, metalness: 0.8, roughness: 0.35 });

  const road = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, len), asphaltMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.03, zMid);
  road.receiveShadow = true;
  root.add(road);

  for (const side of [-1, 1]) {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.14, len), curbMat);
    const walkX = side * (roadWidth * 0.5 + 2.75);
    walk.position.set(walkX, 0.07, zMid);
    walk.receiveShadow = true;
    root.add(walk);
    colliders.push(makeBoxCollider(walkX, 0.07, zMid, 5.5, 0.14, len, 'concrete'));
  }

  const paint = [];
  for (let z = zStart - 4; z > zEnd + 4; z -= 8.5) paint.push([0,0.045,z,0.18,0.008,3.6]);
  const iron = [];
  for (let z = zStart - 14; z > zEnd + 8; z -= 52) {
    for (let x = -roadWidth/2+1; x < roadWidth/2-0.5; x += 1.05) {
      paint.push([x,0.052,z,0.5,0.008,2.5]);
    }
    for (const side of [-1,1]) {
      for (let slot = 0; slot < 9; slot++) {
        iron.push([side*(roadWidth/2-0.22),0.052,z+4+slot*0.095,0.36,0.012,0.056]);
      }
    }
  }
  installTrim(root,lineMat,paint);
  installTrim(root,poleMat,iron);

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
  const cosR = Math.abs(Math.cos(ry));
  const sinR = Math.abs(Math.sin(ry));
  const aw = 2.1 * cosR + len * sinR;
  const ad = 2.1 * sinR + len * cosR;
  colliders.push(makeBoxCollider(x, y + 0.95, z, aw, isTall ? 1.95 : 1.45, ad, 'metal'));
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

  const floors = Math.max(2, Math.floor(h / 3.4));
  const sideColumns = Math.max(2, Math.floor(d / 3.0));
  const frontColumns = Math.max(2, Math.floor(w / 3.0));
  const faceSign = x < 0 ? 1 : -1;
  const shellTrim = [];
  for (let floor = 1; floor < floors; floor++) {
    shellTrim.push([0,3.2*floor+0.18,0,w+0.30,0.20,d+0.30]);
  }
  for (let column = 0; column <= sideColumns; column++) {
    shellTrim.push([faceSign*(w/2+0.12),h/2,(column-sideColumns/2)*2.8,0.26,h,0.18]);
  }
  shellTrim.push([faceSign*(w/2+0.68),2.9,d*0.25,1.38,0.22,3.8],
    [w*0.18,h+0.92,-d*0.20,w*0.29,1.4,d*0.18]);
  installTrim(g,bMat,shellTrim);
  const windows = [[], []];
  for (let floor = 0; floor < floors; floor++) {
    const y = 2.3 + floor * 3.2;
    for (let col = 0; col < sideColumns; col++) {
      windows[(floor * 3 + col * 7 + Math.abs(Math.round(z))) % 7 < 2 ? 1 : 0]
        .push([faceSign * (w / 2 + 0.035), y, (col - (sideColumns - 1) / 2) * 2.8, faceSign * Math.PI / 2]);
    }
    for (let col = 0; col < frontColumns; col++) {
      windows[(floor * 5 + col * 3 + Math.abs(Math.round(z))) % 7 < 2 ? 1 : 0]
        .push([(col - (frontColumns - 1) / 2) * 2.8, y, d / 2 + 0.035, 0]);
    }
  }
  const winGeo = new THREE.PlaneGeometry(1.33, 1.64);
  const pose = new THREE.Object3D();
  windows.forEach((rows, index) => {
    if (!rows.length) return;
    const bank = new THREE.InstancedMesh(winGeo, index ? litWin : darkWin, rows.length);
    rows.forEach(([x, y, z, angle], i) => {
      pose.position.set(x, y, z);
      pose.rotation.y = angle;
      pose.updateMatrix();
      bank.setMatrixAt(i, pose.matrix);
    });
    g.add(bank);
  });

  const trimMat = new THREE.MeshStandardMaterial({ color: 0x79838a, roughness: 0.73, metalness: 0.18 });
  const trim = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), trimMat, floors * 2 + 2);
  pose.rotation.set(0, 0, 0);
  for (let floor = 0; floor < floors; floor++) {
    pose.position.set(faceSign * (w / 2 + 0.045), 1.32 + floor * 3.2, 0);
    pose.scale.set(0.14, 0.15, d);
    pose.updateMatrix();
    trim.setMatrixAt(floor * 2, pose.matrix);
    pose.position.set(0, 1.32 + floor * 3.2, d / 2 + 0.045);
    pose.scale.set(w, 0.15, 0.14);
    pose.updateMatrix();
    trim.setMatrixAt(floor * 2 + 1, pose.matrix);
  }
  for (const [i, sign] of [-1, 1].entries()) {
    pose.position.set(sign * w * 0.23, h + 0.62, -d * 0.16);
    pose.scale.set(w * 0.21, 0.78, 2.15);
    pose.updateMatrix();
    trim.setMatrixAt(floors * 2 + i, pose.matrix);
  }
  g.add(trim);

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
  for (const z of [-108, -148]) {
    // Barracks gallery and service aisle rejoin at the stores.
    addWall(-11.6, 2.2, z, 3.4, 4.4, 0.7);
    addWall(0, 2.2, z, 11.2, 4.4, 0.7);
    addWall(11.6, 2.2, z, 3.4, 4.4, 0.7);
  }
  addWall(0, 2.2, -128, 0.6, 4.4, 20);
  map.addCrate(-8.5, -120, 2.2, 1.2, 1.2, 0, 0);
  map.addCrate(-4.5, -124, 2.2, 1.2, 1.2, 0, 0);
  map.addBarrel(6.5, -122, 0);

  // 2) Qurol-aslaha Ombori (z = -145 .. -185) — 1-portlatish nuqtasi!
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

/**
 * 1-BOB UCHUN: Harbiy Kazarma + Mayor Akrom Shtabi (2000-yil tajribaviy razvedka droni ekrani bilan)
 */
export function buildBarracksAndCommandHQ(root, colliders, baseZ = 52) {
  const cTex = pbr.concreteTextures(2, 2);
  const wTex = pbr.woodTextures(1, 1);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, map: cTex.map, roughness: 0.86 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x333942, map: cTex.map, roughness: 0.90 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4426, map: wTex.map, roughness: 0.72 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x29323d, metalness: 0.82, roughness: 0.34 });
  const blanketMat = new THREE.MeshStandardMaterial({ color: 0x2d4232, roughness: 0.92 });

  const by = getTerrainHeight(0, baseZ);
  const g = new THREE.Group();
  g.position.set(0, by, baseZ);
  root.add(g);

  const addBox = (lx, ly, lz, w, h, d, mat = wallMat, tag = 'rock', solid = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(lx, ly, lz);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    if (solid) colliders.push(makeBoxCollider(lx, by + ly, baseZ + lz, w, h, d, tag));
    return m;
  };

  // Kazarma xonasi (x = -12..0, z = baseZ - 6 .. baseZ + 6)
  addBox(-6, -0.045, 0, 12.5, 0.12, 12.0, floorMat, 'rock', false);
  addBox(-6, 3.8, 0, 12.6, 0.3, 12.2, wallMat, 'rock', false);
  addBox(-6, 1.9, 6.0, 12.4, 3.8, 0.5, wallMat);   // Orqa devor
  addBox(-12.1, 1.9, 0, 0.5, 3.8, 12.0, wallMat);  // Chap devor
  addBox(-6, 1.9, -6.0, 12.4, 3.8, 0.5, wallMat);  // Old devor
  // Kazarma va Shtab o'rtasidagi devor (o'rtada z = 0 da eshik ochiq!)
  addBox(0, 1.9, 3.8, 0.5, 3.8, 4.4, wallMat);
  addBox(0, 1.9, -3.8, 0.5, 3.8, 4.4, wallMat);

  // Tarpeda va askarlar karavotlari + temir shkaflar
  for (const bz of [-3.6, 0.0, 3.6]) {
    addBox(-9.8, 0.38, bz, 2.2, 0.45, 1.05, steelMat, 'metal');
    addBox(-9.8, 0.66, bz, 2.1, 0.16, 0.98, blanketMat, 'wood', false);
    addBox(-3.2, 1.05, bz, 0.75, 2.1, 0.95, steelMat, 'metal');
  }

  // Shtab xonasi (x = 0..+13, z = baseZ - 6 .. baseZ + 6; old tomonida vertolyot maydonchasiga chiqish eshigi ochiq!)
  addBox(6.5, -0.045, 0, 13.2, 0.12, 12.0, floorMat, 'rock', false);
  addBox(6.5, 3.8, 0, 13.4, 0.3, 12.2, wallMat, 'rock', false);
  addBox(6.5, 1.9, 6.0, 13.0, 3.8, 0.5, wallMat);  // Orqa devor
  addBox(13.0, 1.9, 0, 0.5, 3.8, 12.0, wallMat);  // O'ng devor
  addBox(3.0, 1.9, -6.0, 6.0, 3.8, 0.5, wallMat);  // Old chap devor (x = 6..10 ochiq darvoza!)
  addBox(11.6, 1.9, -6.0, 2.8, 3.8, 0.5, wallMat);

  // Mayor Akrom stoli + 2000-yil tajribaviy razvedka droni CRT monitori (oq-qora-yashil tasvir!)
  addBox(6.5, 0.52, 2.2, 3.2, 1.0, 1.5, woodMat, 'wood');
  const crtBox = addBox(5.6, 1.32, 2.3, 0.68, 0.58, 0.62, steelMat, 'metal', false);
  const droneScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.54, 0.42),
    new THREE.MeshBasicMaterial({ color: 0x6ee7b7 })
  );
  droneScreen.position.set(5.6, 1.33, 1.98);
  droneScreen.rotation.y = Math.PI;
  g.add(droneScreen);

  // Tajribaviy razvedka droni maketi (stol yonida)
  const droneModel = new THREE.Group();
  droneModel.position.set(7.4, 1.12, 2.2);
  const dFus = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 0.85, 8), steelMat);
  dFus.rotation.x = Math.PI / 2;
  const dWing = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.03, 0.18), steelMat);
  droneModel.add(dFus, dWing);
  g.add(droneModel);

  const l1 = new THREE.PointLight(0xffe2b0, 6.0, 14);
  l1.position.set(-6, 3.3, 0);
  const l2 = new THREE.PointLight(0xdbeafe, 7.5, 16);
  l2.position.set(6.5, 3.3, 1.0);
  g.add(l1, l2);

  return {
    group: g,
    crtBox,
    bedWakePos: new THREE.Vector3(-8.0, by, baseZ + 0.0),
    sirojBarracksPos: new THREE.Vector3(-5.5, by, baseZ + 0.2),
    mayorPos: new THREE.Vector3(6.5, by, baseZ + 3.6),
    aliPos: new THREE.Vector3(8.6, by, baseZ + 1.5),
    briefSpotPos: new THREE.Vector3(6.5, by, baseZ - 0.5),
    helipadExitPos: new THREE.Vector3(8.0, by, baseZ - 11.5),
  };
}

/**
 * 1-BOB UCHUN: Mi-8 Vertolyoti Salonining Ichki 3D Kabinasi (1-shaxs parvoz va arqonda tushish sahnasi uchun!)
 */
export function buildMi8InteriorCabin(root) {
  const cabin = new THREE.Group();
  cabin.position.set(0, 140, 0); // Asosiy jang maydonidan balandda alohida parvoz nuqtasi
  root.add(cabin);

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x36413a, metalness: 0.45, roughness: 0.62, side: THREE.DoubleSide });
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.85 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x1e242b, metalness: 0.8, roughness: 0.35 });

  // Fyuzelyaj ichki korpusi (o'ng yon eshik ochiq — tog'lar va bulutlar ko'rinib turadi!)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 6.6), darkSteel);
  floor.position.y = 0;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 6.6), metalMat);
  roof.position.y = 2.15;
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.15, 6.6), metalMat);
  leftWall.position.set(-1.25, 1.08, 0);
  const rightBackWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.15, 3.2), metalMat);
  rightBackWall.position.set(1.25, 1.08, 1.7); // z = -1.5..+0.1 ochiq desant eshigi!
  const cockpitBulkhead = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.15, 0.16), metalMat);
  cockpitBulkhead.position.set(-0.82, 1.08, -2.2);
  const cockpitBulkheadR = cockpitBulkhead.clone();
  cockpitBulkheadR.position.x = 0.82;

  // Desant skameykalari
  const benchL = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.10, 4.2), benchMat);
  benchL.position.set(-0.92, 0.46, 0.6);
  const benchR = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.10, 2.4), benchMat);
  benchR.position.set(0.92, 0.46, 1.8);

  // Arqon (Fast-rope) kronshteyni va pastga osilgan arqon
  const ropeArm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.09, 0.09), darkSteel);
  ropeArm.position.set(1.15, 1.98, -0.75);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 18, 8), new THREE.MeshStandardMaterial({ color: 0xd6c7a1, roughness: 0.9 }));
  rope.position.set(1.45, -7.0, -0.75);

  // Uchuvchi + Siroj (uchuvchi kabinasi oldida) + Kapitan Ali (aloqa naushnigida eshik yonida!)
  const pilot = buildAnatomicalSoldier({ role: 'ally_leader', weaponId: null, cacheKey: 'mi8_pilot' });
  pilot.position.set(-0.42, -0.25, -2.85);
  const siroj = createStoryCharacter3D('siroj');
  siroj.position.set(0.42, 0, -1.85);
  siroj.rotation.y = Math.PI * 0.85;
  const ali = createStoryCharacter3D('ali');
  ali.position.set(-0.68, 0, -0.55);
  ali.rotation.y = -Math.PI * 0.42;

  const cabinLight = new THREE.PointLight(0xff6b4a, 4.8, 9);
  cabinLight.position.set(0, 1.92, 0.2);

  cabin.add(floor, roof, leftWall, rightBackWall, cockpitBulkhead, cockpitBulkheadR, benchL, benchR, ropeArm, rope, pilot, siroj, ali, cabinLight);
  return { cabin, siroj, ali, rope };
}

/**
 * 3-BOB UCHUN: Doimiy yog'ib turuvchi 3D Qor Zarrachalari Tizimi (Chimyon tog'lari)
 */
export function createSnowfallSystem(root, count = 460) {
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 76;
    positions[i * 3 + 1] = Math.random() * 28;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 76;
    speeds[i] = 2.4 + Math.random() * 2.6;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xf8fafc,
    size: 0.20,
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  root.add(points);

  return {
    points,
    update(dt, worldTime, centerPos) {
      const arr = geo.attributes.position.array;
      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        arr[i3 + 1] -= speeds[i] * dt;
        arr[i3] += Math.sin(worldTime * 1.6 + i) * 0.65 * dt;
        if (arr[i3 + 1] < centerPos.y - 1.5) {
          arr[i3] = centerPos.x + (Math.random() - 0.5) * 72;
          arr[i3 + 1] = centerPos.y + 22 + Math.random() * 6;
          arr[i3 + 2] = centerPos.z + (Math.random() - 0.5) * 72;
        }
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

/**
 * 3-BOB UCHUN: Chimyon Tog'laridagi Yashirin Boshpana va Stol ustidagi Qora-Qizil Maxfiy Xat!
 */
export function buildChimyonMountainShelter(root, colliders, cx, cz) {
  const by = getTerrainHeight(cx, cz);
  const wTex = pbr.woodTextures(2, 2);
  const rTex = pbr.rockTextures(2, 2);
  const logMat = new THREE.MeshStandardMaterial({ color: 0x523721, map: wTex.map, roughness: 0.84 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, map: rTex.map, roughness: 0.88 });
  const snowRoofMat = new THREE.MeshStandardMaterial({ color: 0xe6eff8, roughness: 0.82 });

  const g = new THREE.Group();
  g.position.set(cx, by, cz);
  root.add(g);

  const addPart = (lx, ly, lz, w, h, d, mat = logMat, solid = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(lx, ly, lz);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    if (solid) colliders.push(makeBoxCollider(cx + lx, by + ly, cz + lz, w, h, d, 'wood'));
    return m;
  };

  // Boshpana devorlari (janubiy kirish eshigi ochiq: z = +5.5)
  addPart(-3.6, 1.65, 5.5, 3.8, 3.3, 0.55, stoneMat);
  addPart(3.6, 1.65, 5.5, 3.8, 3.3, 0.55, stoneMat);
  addPart(0, 2.95, 5.5, 3.4, 0.7, 0.55, logMat);
  addPart(0, 1.65, -5.5, 11.0, 3.3, 0.55, stoneMat);
  addPart(-5.3, 1.65, 0, 0.55, 3.3, 11.0, logMat);
  addPart(5.3, 1.65, 0, 0.55, 3.3, 11.0, logMat);
  addPart(0, 3.55, 0, 12.2, 0.55, 12.2, snowRoofMat, false);

  // Ichki yog'och stol va uning ustidagi QORA VA QIZIL MAXFIY XAT!
  addPart(0, 0.48, -2.8, 2.4, 0.96, 1.2, logMat);
  const letterGroup = new THREE.Group();
  letterGroup.position.set(cx, by + 0.98, cz - 2.8);
  const blackSheet = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.02, 0.34),
    new THREE.MeshStandardMaterial({ color: 0x0b0b0e, roughness: 0.5 })
  );
  const redSeal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 0.03, 12),
    new THREE.MeshBasicMaterial({ color: 0xdc2626 })
  );
  redSeal.position.set(0.10, 0.015, 0.06);
  const redBorder = new THREE.Mesh(
    new THREE.BoxGeometry(0.49, 0.01, 0.37),
    new THREE.MeshBasicMaterial({ color: 0xb91c1c })
  );
  redBorder.position.y = -0.005;
  letterGroup.add(redBorder, blackSheet, redSeal);
  root.add(letterGroup);

  const warmLamp = new THREE.PointLight(0xffb86b, 6.8, 14);
  warmLamp.position.set(cx, by + 2.8, cz - 1.5);
  root.add(warmLamp);

  return {
    parleySpot: new THREE.Vector3(cx, by, cz + 11.5),
    doorPos: new THREE.Vector3(cx, by, cz + 5.8),
    letterPos: new THREE.Vector3(cx, by + 0.98, cz - 2.8),
    letterGroup,
  };
}

/**
 * 7-BOB UCHUN: Xalqaro Aeroport Tashqi Hududi (Terminal fasadi, dispetcherlik minorasi, postlar)
 */
export function buildAirportExteriorScene(root, colliders, terminalZ = -238) {
  const cTex = pbr.concreteTextures(4, 4);
  const concMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, map: cTex.map, roughness: 0.68 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.82, roughness: 0.28 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f2942, metalness: 0.92, roughness: 0.12 });
  const signMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  const by = getTerrainHeight(0, terminalZ);
  const g = new THREE.Group();
  g.position.set(0, by, terminalZ);
  root.add(g);

  const addPart = (lx, ly, lz, w, h, d, mat, tag = 'rock', solid = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(lx, ly, lz);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    if (solid) colliders.push(makeBoxCollider(lx, by + ly, terminalZ + lz, w, h, d, tag));
    return m;
  };

  // Ulkan zamonaviy Terminal fasadi (kengligi 52m, balandligi 13m, markazda 7m ochiq kirish portali!)
  addPart(-14.5, 6.5, 0, 23, 13, 1.2, glassMat, 'rock');
  addPart(14.5, 6.5, 0, 23, 13, 1.2, glassMat, 'rock');
  addPart(0, 9.5, 0, 6.5, 7, 1.2, glassMat, 'rock');
  addPart(0, 13.4, 3.5, 56, 0.9, 9.5, concMat, 'rock', false); // Soyabon (Canopy)

  const facadeMullions = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), darkSteel, 28);
  const facadePose = new THREE.Object3D();
  let facadeIndex = 0;
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      facadePose.position.set(sign * (3.1 + i * 2.45), 6.5, 0.63);
      facadePose.scale.set(0.095, 12.9, 0.11);
      facadePose.updateMatrix();
      facadeMullions.setMatrixAt(facadeIndex++, facadePose.matrix);
    }
    for (let i = 0; i < 4; i++) {
      facadePose.position.set(sign * 14.5, 1.5 + i * 2.9, 0.64);
      facadePose.scale.set(23, 0.12, 0.13);
      facadePose.updateMatrix();
      facadeMullions.setMatrixAt(facadeIndex++, facadePose.matrix);
    }
  }
  g.add(facadeMullions);

  // Terminal old ustunlari
  for (const px of [-20, -12, -5, 5, 12, 20]) {
    addPart(px, 6.5, 6.8, 0.85, 13, 0.85, concMat);
  }
  const board = addPart(0, 11.4, 8.35, 16, 1.3, 0.2, signMat, 'metal', false);

  // Aeroport dispetcherlik minorasi (ATC Control Tower, o'ng qanotda)
  addPart(28, 13, -12, 4.5, 26, 4.5, concMat, 'rock', false);
  addPart(28, 27.5, -12, 8.2, 3.8, 8.2, glassMat, 'metal', false);
  addPart(28, 29.8, -12, 9.0, 0.7, 9.0, darkSteel, 'metal', false);

  return {
    board,
    terminalDoorPos: new THREE.Vector3(0, by, terminalZ + 3.5),
  };
}

/**
 * 8-BOB UCHUN: Yirik va Realistik Aeroport Yo'lovchi Terminali Ichki Majmuasi!
 * (Ro'yxatdan o'tish zali -> Xavfsizlik skanerlari -> Yuk karuseli -> Kutish darvozalari (Gates))
 */
export function buildAirportTerminalInterior(root, colliders) {
  const cTex = pbr.concreteTextures(6, 18);
  const floorMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, map: cTex.map, roughness: 0.36, metalness: 0.14 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x64748b, map: cTex.map, roughness: 0.75 });
  const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.35 });
  const deskMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.45, metalness: 0.3 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.25 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
  const boardGlow = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const amberGlow = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

  // Terminal z = +18 dan z = -238 gacha (kengligi 34m, shift balandligi 8.2m)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 265), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.02, -110);
  floor.receiveShadow = true;
  root.add(floor);

  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(36, 0.6, 265), ceilingMat);
  ceiling.position.set(0, 8.4, -110);
  root.add(ceiling);

  const addSolid = (x, y, z, w, h, d, mat = wallMat, tag = 'rock') => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    colliders.push(makeBoxCollider(x, y, z, w, h, d, tag));
    return m;
  };

  // Tashqi devorlar
  addSolid(-17.2, 4.1, -110, 0.9, 8.2, 265);
  addSolid(17.2, 4.1, -110, 0.9, 8.2, 265);
  addSolid(0, 4.1, 20, 35, 8.2, 0.9);
  addSolid(0, 4.1, -240, 35, 8.2, 0.9);

  // Ustunlar va Shift yoritgichlari
  for (let z = 4; z >= -228; z -= 26) {
    addSolid(-11.5, 4.1, z, 1.1, 8.2, 1.1, wallMat);
    addSolid(11.5, 4.1, z, 1.1, 8.2, 1.1, wallMat);
    const skylight = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 3.2), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
    skylight.rotation.x = Math.PI / 2;
    skylight.position.set(0, 8.08, z);
    const pl = new THREE.PointLight(0xf0f9ff, 7.8, 28);
    pl.position.set(0, 7.2, z);
    root.add(skylight, pl);
  }

  const ribs = [], strips = [];
  for (let z = 12; z >= -232; z -= 8) {
    ribs.push([0,7.95,z,33.4,0.22,0.16]);
    for (const side of [-1,1]) {
      ribs.push([side*16.70,4.05,z,0.20,8.1,0.25]);
      strips.push([side*11.5,7.80,z,0.12,0.035,6.8]);
    }
  }
  installTrim(root,steelMat,ribs);
  installTrim(root,new THREE.MeshBasicMaterial({color:0xead6a9}),strips);

  // 1-ZONA: Ro'yxatdan o'tish peshtaxtalari (Check-in Counters, z = -15 .. -52)
  for (const cz of [-22, -36, -50]) {
    for (const cx of [-6.8, 6.8]) {
      addSolid(cx, 0.58, cz, 5.4, 1.16, 1.35, deskMat, 'wood');
      const mon = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.08), boardGlow);
      mon.position.set(cx, 1.38, cz);
      root.add(mon);
    }
  }
  // Parvozlar tablosi
  const flightBoard = new THREE.Mesh(new THREE.BoxGeometry(11.0, 2.1, 0.25), deskMat);
  flightBoard.position.set(0, 5.8, -58);
  const flightScreen = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 1.75), amberGlow);
  flightScreen.position.set(0, 5.8, -57.85);
  root.add(flightBoard, flightScreen);

  // 2-ZONA: Xavfsizlik nazorati yo'lagi (Security Checkpoint, z = -72)
  addSolid(-11.8, 2.2, -72, 9.8, 4.4, 0.7, wallMat);
  addSolid(11.8, 2.2, -72, 9.8, 4.4, 0.7, wallMat);
  for (const archX of [-3.6, 0, 3.6]) {
    addSolid(archX - 0.85, 1.25, -72, 0.22, 2.5, 0.7, steelMat, 'metal');
    addSolid(archX + 0.85, 1.25, -72, 0.22, 2.5, 0.7, steelMat, 'metal');
    const topArch = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.25, 0.7), steelMat);
    topArch.position.set(archX, 2.55, -72);
    root.add(topArch);
  }
  addSolid(-5.6, 0.48, -76, 1.3, 0.96, 3.8, steelMat, 'metal');
  addSolid(5.6, 0.48, -76, 1.3, 0.96, 3.8, steelMat, 'metal');

  // 3-ZONA: Yuk qabul qilish karusellari (Baggage Claim, z = -112 .. -148)
  for (const bz of [-114, -142]) {
    addSolid(0, 0.36, bz, 9.6, 0.72, 3.6, beltMat, 'metal');
    addSolid(-8.2, 0.65, bz - 4, 2.6, 1.3, 1.2, deskMat, 'wood');
    addSolid(8.2, 0.65, bz + 4, 2.6, 1.3, 1.2, deskMat, 'wood');
  }

  // 4-ZONA: Kutish va Parvoz Darvozalari Zali (Departure Gates A1–A4, z = -170 .. -232)
  addSolid(-11.5, 2.2, -166, 10.2, 4.4, 0.7, wallMat);
  addSolid(11.5, 2.2, -166, 10.2, 4.4, 0.7, wallMat);
  for (const gz of [-182, -198, -214]) {
    for (const gx of [-6.5, 6.5]) {
      addSolid(gx, 0.45, gz, 4.8, 0.90, 0.95, steelMat, 'metal'); // Yo'lovchi o'rindiqlari qatori
    }
  }
  addSolid(0, 0.62, -226, 6.4, 1.24, 1.4, deskMat, 'wood'); // Asosiy Gate A1 peshtaxtasi

  return {
    bombSpots: [
      new THREE.Vector3(-6.8, 1.18, -36),  // 1-bomba: Check-in peshtaxtasi
      new THREE.Vector3(4.1, 0.74, -142),    // 2-bomba: Yuk karuseli o'rtasida
      new THREE.Vector3(0, 1.26, -226),    // 3-bomba: Gate A1 bosh peshtaxtasi
    ],
    civilianSpots: [
      new THREE.Vector3(8.5, 0, -28),
      new THREE.Vector3(-10.3, 0, -116),
      new THREE.Vector3(9.2, 0, -196),
    ],
  };
}

/**
 * 9 VA 10-BOBLAR UCHUN: Shahar chekkasidagi yirik "KOMPANIYA" majmuasi va Shturm Eshigi!
 */
export function buildCompanyHQBuilding(root, colliders, cz = -195, { closedBreachDoor = false, serviceExit = false } = {}) {
  const by = getTerrainHeight(0, cz);
  const cTex = pbr.concreteTextures(3, 3);
  const wTex = pbr.woodTextures(1, 1);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x475569, map: cTex.map, roughness: 0.78 });
  const darkFloor = new THREE.MeshStandardMaterial({ color: 0x262f3d, map: cTex.map, roughness: 0.85 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6e4223, map: wTex.map, roughness: 0.68 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x222933, metalness: 0.86, roughness: 0.30 });

  const W = 26, D = 38, H = 6.2;
  const g = new THREE.Group();
  g.position.set(0, by, cz);
  root.add(g);

  const addPart = (lx, ly, lz, w, h, d, mat = wallMat, tag = 'rock', solid = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(lx, ly, lz);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    const col = solid ? makeBoxCollider(lx, by + ly, cz + lz, w, h, d, tag) : null;
    if (col) colliders.push(col);
    return { mesh: m, col };
  };

  addPart(0, -0.035, 0, W, 0.1, D, darkFloor, 'rock', false);
  addPart(0, H + 0.25, 0, W + 0.8, 0.5, D + 0.8, wallMat, 'rock', false);
  // Tashqi devorlar (old kirish z = +D/2, kengligi 3.8m)
  addPart(-7.55, H / 2, D / 2, 10.9, H, 0.75, wallMat);
  addPart(7.55, H / 2, D / 2, 10.9, H, 0.75, wallMat);
  addPart(0, 4.8, D / 2, 3.8, 2.8, 0.75, wallMat);
  addPart(0, H / 2, -D / 2, W, H, 0.75, wallMat);
  addPart(-W / 2, H / 2, 0, 0.75, H, D, wallMat);
  let serviceDoor = null;
  if (serviceExit) {
    addPart(W / 2, H / 2, -15, 0.75, H, 8);
    addPart(W / 2, H / 2, 5.5, 0.75, H, 27);
    addPart(W / 2, (H + 3) / 2, -9.5, 0.75, H - 3, 3);
    serviceDoor = addPart(W / 2, 1.5, -9.5, 0.4, 3, 3, steelMat, 'metal');
  } else {
    addPart(W / 2, H / 2, 0, 0.75, H, D, wallMat);
  }

  // Shturm bilan portlatib ochiladigan temir eshik (10-bob uchun!)
  let breachDoor = null;
  if (closedBreachDoor) {
    breachDoor = addPart(0, 1.7, D / 2, 3.7, 3.4, 0.35, steelMat, 'metal', true);
  }

  // Ichki CQB xonalar to'siqlari (Qabulxona -> Omborxona -> Azam Kartel Direktoriya Ofisi)
  addPart(-6.8, 1.8, 7.0, 9.2, 3.6, 0.55, wallMat);
  addPart(6.8, 1.8, 7.0, 9.2, 3.6, 0.55, wallMat);
  addPart(0, 0.55, 11.5, 3.8, 1.1, 1.1, woodMat, 'wood');

  addPart(-7.5, 1.8, -5.0, 8.2, 3.6, 0.55, wallMat);
  addPart(4.5, 1.8, -5.0, 11.0, 3.6, 0.55, wallMat); // Chaproqda koridor ochiq
  addPart(-5.5, 0.75, 1.0, 2.4, 1.5, 2.4, woodMat, 'wood');
  addPart(6.2, 0.75, 0.5, 2.4, 1.5, 2.4, woodMat, 'wood');

  // Azam Kartelning rahbarlik stoli va hujjatlar
  addPart(0, 0.52, -13.5, 3.4, 1.04, 1.5, woodMat, 'wood');

  for (const lz of [11, 0, -12]) {
    const pl = new THREE.PointLight(0xffe7c2, 6.8, 18);
    pl.position.set(0, by + 5.2, cz + lz);
    root.add(pl);
  }

  return {
    doorWorldPos: new THREE.Vector3(0, by + 1.2, cz + D / 2 + 1.2),
    officeIntelPos: new THREE.Vector3(0, by + 1.1, cz - 13.5),
    breachDoor,
    serviceDoor,
  };
}

/**
 * 11 VA 12-BOBLAR UCHUN: Tog' Qishlog'i uylari va Azam Kartelning Qoyadagi Qarorgohi!
 */
export function addVillageHouse(root, colliders, x, z, w = 8.5, d = 7.5, ry = 0) {
  const y = getTerrainHeight(x, z);
  const rTex = pbr.rockTextures(2, 2);
  const wTex = pbr.woodTextures(1, 1);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x8b775f, bumpMap: rTex.bumpMap, bumpScale: 0.08, roughness: 0.92 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x4f3622, map: wTex.map, roughness: 0.82 });

  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, 3.6, d), wallMat);
  body.position.y = 1.8;
  body.castShadow = body.receiveShadow = true;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.45, d + 0.8), roofMat);
  roof.position.y = 3.8;
  g.add(body, roof);
  root.add(g);
  const cosH = Math.abs(Math.cos(ry));
  const sinH = Math.abs(Math.sin(ry));
  colliders.push(makeBoxCollider(x, y + 1.8, z, w * cosH + d * sinH, 3.6, w * sinH + d * cosH, 'rock'));
}

export function buildKartelResidence(root, colliders, cx = 0, cz = -265) {
  const by = getTerrainHeight(cx, cz);
  const cTex = pbr.concreteTextures(3, 3);
  const wTex = pbr.woodTextures(2, 2);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, map: cTex.map, roughness: 0.72 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c371c, map: wTex.map, roughness: 0.65 });
  const carpetMat = new THREE.MeshStandardMaterial({ color: 0x581c1c, roughness: 0.9 });

  const W = 24, D = 28, H = 6.5;
  const g = new THREE.Group();
  g.position.set(cx, by, cz);
  root.add(g);

  const addBox = (lx, ly, lz, w, h, d, mat = stoneMat, tag = 'rock', solid = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(lx, ly, lz);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    if (solid) colliders.push(makeBoxCollider(cx + lx, by + ly, cz + lz, w, h, d, tag));
    return m;
  };

  // Tashqi hovli qo'rg'on devorlari (z = +22 da darvoza ochiq!)
  addBox(-8.5, 1.5, 22, 9.0, 3.0, 0.7, stoneMat);
  addBox(8.5, 1.5, 22, 9.0, 3.0, 0.7, stoneMat);

  // Asosiy Qarorgoh binosi (gilam/pol ustki yuzasi y = by + 0.015, etiklar pol ichiga botmaydi!)
  addBox(0, -0.045, 0, W, 0.12, D, carpetMat, 'rock', false);
  addBox(0, H + 0.25, 0, W + 1.0, 0.55, D + 1.0, woodMat, 'wood', false);
  addBox(-7.2, H / 2, D / 2, 9.6, H, 0.75, stoneMat);
  addBox(7.2, H / 2, D / 2, 9.6, H, 0.75, stoneMat);
  addBox(0, 4.9, D / 2, 4.8, 3.2, 0.75, stoneMat);
  addBox(0, H / 2, -D / 2, W, H, 0.75, stoneMat);
  addBox(-W / 2, H / 2, 0, 0.75, H, D, stoneMat);
  // East courtyard arcade enters behind the columns, alongside the front entrance.
  addBox(W / 2, H / 2, -6.5, 0.75, H, 15, stoneMat);
  addBox(W / 2, H / 2, 9.5, 0.75, H, 9, stoneMat);
  addBox(W / 2, (H + 3) / 2, 3, 0.75, H - 3, 4, stoneMat);

  // Ichki ustunlar va pana mebellar
  for (const [px, pz] of [[-5.5, 6], [5.5, 6], [-5.5, -2], [5.5, -2]]) {
    addBox(px, H / 2, pz, 0.9, H, 0.9, woodMat, 'wood');
  }
  addBox(-6.2, 1.7, -6.5, 8.2, 3.4, 0.55, stoneMat);
  addBox(6.2, 1.7, -6.5, 8.2, 3.4, 0.55, stoneMat);
  addBox(0, 0.55, -10.8, 3.2, 1.1, 1.4, woodMat, 'wood');

  for (const lz of [8, -2, -10]) {
    const pl = new THREE.PointLight(0xffd296, 7.2, 18);
    pl.position.set(cx, by + 5.2, cz + lz);
    root.add(pl);
  }

  return {
    courtyardGatePos: new THREE.Vector3(cx, by, cz + 22),
    mansionDoorPos: new THREE.Vector3(cx, by, cz + D / 2 + 1.5),
    confrontationPos: new THREE.Vector3(cx, by, cz - 9.2),
  };
}
