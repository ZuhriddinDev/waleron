import * as THREE from 'three';
import {
  getTerrainHeight,
  getCanyonCenterX,
  getCanyonHalfWidth,
  makeBoxCollider,
} from '../engine/physics.js';

/**
 * Sariosiyo tog' darasi xaritasi (Avgust 2000, soat 03:40).
 * 3 ta taktik zona:
 *  - Zona 1: Gulxanli kuzatuv posti (z = -20 .. -65)
 *  - Zona 2: Tor dara pistirmasi (z = -75 .. -150)
 *  - Zona 3: Tepalikdagi aloqa bunkeri va minora (z = -155 .. -238, y = 0 -> 13.5m)
 *  + Evakuatsiya Mi-8 vertolyoti!
 */
export function buildCanyonLevel(scene) {
  const root = new THREE.Group();
  scene.add(root);

  const colliders = [];
  const campfires = [];
  const barrels = [];
  const supplyCrates = [];

  // ---- Tungi osmon, yulduzlar va oy nuri ----
  scene.background = new THREE.Color(0x070e18);
  scene.fog = new THREE.FogExp2(0x0a1422, 0.0128);

  const hemi = new THREE.HemisphereLight(0x4a6b96, 0x111722, 0.92);
  const moonLight = new THREE.DirectionalLight(0x9ec2f0, 1.55);
  moonLight.position.set(-45, 78, -60);
  moonLight.target.position.set(0, 4, -110);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(2048, 2048);
  const sc = moonLight.shadow.camera;
  sc.left = -55; sc.right = 55; sc.top = 140; sc.bottom = -140; sc.near = 10; sc.far = 260;
  moonLight.shadow.bias = -0.0006;
  root.add(hemi, moonLight, moonLight.target);

  // Yulduzlar va Oy diski
  const starPos = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.random() * 0.85 + 0.12);
    const r = 290;
    starPos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    starPos[i * 3 + 1] = Math.cos(phi) * r;
    starPos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r - 100;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  root.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xdbeaff, size: 0.9, fog: false })));

  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(9, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xeaf4ff, fog: false })
  );
  moon.position.set(-95, 135, -240);
  root.add(moon);

  // ---- Materiallar ----
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x2c323b, roughness: 0.96, flatShading: true });
  const cliffMat = new THREE.MeshStandardMaterial({ color: 0x232933, roughness: 0.92, flatShading: true });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x363e4a, roughness: 0.9, flatShading: true });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4c2e, roughness: 0.85 });
  const sandbagMat = new THREE.MeshStandardMaterial({ color: 0x7c7256, roughness: 0.92, flatShading: true });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x454c56, roughness: 0.85 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x2c333d, metalness: 0.7, roughness: 0.4 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x1a3324, roughness: 0.9, flatShading: true });

  // ---- Dara tubi va tog' yo'li relyefi (Continuous Terrain Mesh) ----
  const segX = 44, segZ = 140;
  const floorGeo = new THREE.PlaneGeometry(90, 280, segX, segZ);
  floorGeo.rotateX(-Math.PI / 2);
  floorGeo.translate(0, 0, -112);
  const posAttr = floorGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const cx = getCanyonCenterX(vz);
    const hw = getCanyonHalfWidth(vz);
    let vy = getTerrainHeight(vx, vz);
    // Dara chetidan tashqarida qoya devorlari tik ko'tariladi
    const distOut = Math.abs(vx - cx) - hw;
    if (distOut > 0) {
      vy += Math.min(28, distOut * 2.35 + Math.sin(vz * 0.25 + vx * 0.3) * 1.8);
    }
    posAttr.setY(i, vy);
  }
  floorGeo.computeVertexNormals();
  const floorMesh = new THREE.Mesh(floorGeo, groundMat);
  floorMesh.receiveShadow = true;
  root.add(floorMesh);

  // Qo'shimcha qirrali qoya ustunlari (chap va o'ng devor bo'ylab tabiiy dara ko'rinishi)
  const cliffPillarGeo = new THREE.DodecahedronGeometry(1, 0);
  for (let z = 24; z >= -246; z -= 6.5) {
    const cx = getCanyonCenterX(z);
    const hw = getCanyonHalfWidth(z);
    for (const side of [-1, 1]) {
      const rx = cx + side * (hw + 4.2 + (Math.abs(Math.sin(z)) * 2.5));
      const baseH = getTerrainHeight(cx, z);
      const h = 15 + (Math.abs(Math.cos(z * 0.7)) * 12);
      const m = new THREE.Mesh(cliffPillarGeo, cliffMat);
      m.position.set(rx, baseH + h * 0.42, z);
      m.scale.set(5.5 + (Math.abs(z) % 3), h * 0.75, 5.8);
      m.rotation.set(0.1 * side, z * 0.3, 0);
      m.castShadow = true;
      m.receiveShadow = true;
      root.add(m);
    }
  }

  // Orqa va old chegara qoyalari
  for (const bz of [27, -248]) {
    const wall = new THREE.Mesh(new THREE.DodecahedronGeometry(18, 0), cliffMat);
    wall.position.set(getCanyonCenterX(bz), getTerrainHeight(0, bz) + 8, bz);
    wall.scale.set(2.2, 1.1, 0.6);
    root.add(wall);
  }

  // ---- Yordamchi prop quruvchilar ----
  function addBoulder(x, z, sx = 1.8, sy = 1.5, sz = 1.8) {
    const y = getTerrainHeight(x, z);
    const m = new THREE.Mesh(cliffPillarGeo, rockMat);
    m.position.set(x, y + sy * 0.45, z);
    m.scale.set(sx, sy, sz);
    m.rotation.y = x * 0.7 + z * 0.3;
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
    colliders.push(makeBoxCollider(x, y + sy * 0.5, z, sx * 1.45, sy * 1.15, sz * 1.45, 'rock'));
  }

  function addCrate(x, z, w = 1.35, h = 1.15, d = 1.35, ry = 0) {
    const y = getTerrainHeight(x, z);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), woodMat);
    m.position.set(x, y + h / 2, z);
    m.rotation.y = ry;
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
    colliders.push(makeBoxCollider(x, y + h / 2, z, w, h, d, 'wood'));
  }

  function addSandbagWall(x, z, len = 3.4, ry = 0) {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    const bagGeo = new THREE.BoxGeometry(0.82, 0.32, 0.48);
    const cols = Math.max(2, Math.round(len / 0.82));
    for (let row = 0; row < 3; row++) {
      for (let c = 0; c < cols; c++) {
        const b = new THREE.Mesh(bagGeo, sandbagMat);
        b.position.set((c - (cols - 1) / 2) * 0.8 + (row % 2) * 0.15, 0.16 + row * 0.30, 0);
        b.castShadow = true;
        b.receiveShadow = true;
        g.add(b);
      }
    }
    root.add(g);
    const w = Math.abs(Math.cos(ry)) * len + Math.abs(Math.sin(ry)) * 0.6;
    const d = Math.abs(Math.sin(ry)) * len + Math.abs(Math.cos(ry)) * 0.6;
    colliders.push(makeBoxCollider(x, y + 0.52, z, w, 1.04, d, 'rock'));
  }

  function addTree(x, z, scale = 1) {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.28 * scale, 2.2 * scale, 6), woodMat);
    trunk.position.y = 1.1 * scale;
    g.add(trunk);
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry((1.8 - i * 0.4) * scale, 2.6 * scale, 6), leafMat);
      cone.position.y = (2.4 + i * 1.45) * scale;
      cone.castShadow = true;
      g.add(cone);
    }
    root.add(g);
    colliders.push(makeBoxCollider(x, y + 1.5, z, 0.65 * scale, 3.0, 0.65 * scale, 'wood'));
  }

  function addCampfire(x, z) {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    for (let i = 0; i < 4; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.9, 6), woodMat);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (i * Math.PI) / 4;
      log.position.y = 0.08;
      g.add(log);
    }
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.72, 6),
      new THREE.MeshBasicMaterial({ color: 0xff7b22, transparent: true, opacity: 0.9 })
    );
    flame.position.y = 0.42;
    g.add(flame);

    const light = new THREE.PointLight(0xff7a24, 14, 22);
    light.position.set(x, y + 1.1, z);
    root.add(g, light);
    campfires.push({ pos: new THREE.Vector3(x, y + 0.35, z), flame, light, base: 14, phase: Math.random() * 6 });
  }

  function addBarrel(x, z) {
    const y = getTerrainHeight(x, z);
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.38, 1.05, 10),
      new THREE.MeshStandardMaterial({ color: 0x8f221b, roughness: 0.5, metalness: 0.45 })
    );
    m.position.set(x, y + 0.52, z);
    m.castShadow = true;
    root.add(m);
    const col = makeBoxCollider(x, y + 0.52, z, 0.8, 1.05, 0.8, 'barrel');
    colliders.push(col);
    barrels.push({ mesh: m, col, pos: new THREE.Vector3(x, y + 0.6, z), hp: 40, alive: true });
  }

  function addSupplyCrate(x, z) {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.55, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x2f4a2e, roughness: 0.7 })
    );
    box.position.y = 0.28;
    const beacon = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.06, 0.22),
      new THREE.MeshBasicMaterial({ color: 0x4dff88 })
    );
    beacon.position.y = 0.58;
    g.add(box, beacon);
    root.add(g);
    supplyCrates.push({ group: g, beacon, pos: new THREE.Vector3(x, y, z), used: false });
  }

  // ---- Boshlang'ich nuqta panalari (z = 12 .. -8) ----
  addBoulder(-4.5, 6, 1.6, 1.3, 1.5);
  addBoulder(5.2, -4, 1.9, 1.5, 1.7);
  addTree(-9.5, 2, 1.1);
  addTree(9.8, -10, 1.2);

  // ---- ZONA 1: KUZATUV POSTI VA GULXAN (z = -22 .. -64) ----
  addSandbagWall(-3.8, -22, 3.6, 0.15); // O'yinchi uchun kirish panasi
  addBoulder(4.8, -26, 1.8, 1.4, 1.6);

  addCampfire(1.2, -42);
  addCrate(-2.4, -40, 1.4, 1.15, 1.4, 0.2);
  addCrate(-2.2, -41.6, 1.1, 0.95, 1.1, -0.1);
  addSandbagWall(4.2, -45, 3.6, -0.35);
  addBarrel(5.5, -43.5);
  addBoulder(-7.5, -52, 2.2, 1.8, 2.0);
  addSupplyCrate(-1.5, -56);

  // Archa daraxtlari
  for (const [tx, tz, ts] of [[-11, -32, 1.2], [11.5, -36, 1.0], [-10.5, -58, 1.3], [10.2, -62, 1.1]]) {
    addTree(tx, tz, ts);
  }

  // ---- ZONA 2: TOR DARA PISTIRMASI (z = -75 .. -150) ----
  addBoulder(-2.5, -78, 1.7, 1.3, 1.5);
  addSandbagWall(3.2, -85, 3.2, -0.2); // Pistirma vaqtida o'yinchi yashirinishi uchun qulay pana!
  addBoulder(-4.2, -92, 1.9, 1.4, 1.8);

  // Skriptlangan portlash qoyasi (z = -99) va dushman panalari
  const ambushExplosionPos = new THREE.Vector3(getCanyonCenterX(-99) + 2.5, getTerrainHeight(2, -99) + 1.2, -99);
  addBoulder(getCanyonCenterX(-106) - 4.2, -106, 2.1, 1.5, 1.9);
  addBoulder(getCanyonCenterX(-116) + 4.0, -116, 2.0, 1.5, 1.8);
  addSandbagWall(getCanyonCenterX(-126) - 2.8, -126, 3.4, 0.2);
  addCrate(getCanyonCenterX(-132) + 3.2, -132, 1.4, 1.2, 1.4);
  addBarrel(getCanyonCenterX(-125) - 1.2, -125);
  addBoulder(getCanyonCenterX(-140) - 3.5, -140, 2.2, 1.7, 2.0);
  addSupplyCrate(getCanyonCenterX(-146) + 1.5, -146);

  for (const [tx, tz] of [[-9.5, -96], [9.2, -110], [-8.8, -134], [9.5, -145]]) {
    addTree(getCanyonCenterX(tz) + tx, tz, 1.15);
  }

  // ---- ZONA 3: TEPALIKDAGI ALOQA BUNKERI VA MINORA (z = -158 .. -236) ----
  // Tog' yo'lidagi panalar
  addSandbagWall(getCanyonCenterX(-166) + 3.2, -166, 3.4, -0.25);
  addBoulder(getCanyonCenterX(-178) - 3.8, -178, 2.1, 1.6, 1.9);
  addSandbagWall(getCanyonCenterX(-192) - 2.6, -192, 3.6, 0.2);
  addBoulder(getCanyonCenterX(-204) + 4.2, -204, 2.2, 1.6, 2.0);

  // Tepalik platosi (z = -215 .. -236, y ≈ 13.5m)
  const bx = getCanyonCenterX(-224);
  const by = getTerrainHeight(bx, -224);

  // Mustahkamlangan beton + qum qoplari bunkeri
  addSandbagWall(bx - 5.2, -214, 4.2, 0.12);
  addSandbagWall(bx + 5.2, -214, 4.2, -0.12);
  addBarrel(bx + 2.8, -213.5);
  addCrate(bx - 7.5, -219, 1.5, 1.3, 1.5);
  addCampfire(bx + 7.2, -219);

  // Bunker devorlari (o'rtada otish tirqishi / eshigi bilan)
  const bWallL = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.8, 0.8), concreteMat);
  bWallL.position.set(bx - 3.6, by + 1.4, -222);
  bWallL.castShadow = bWallL.receiveShadow = true;
  const bWallR = bWallL.clone();
  bWallR.position.set(bx + 3.6, by + 1.4, -222);
  const bBack = new THREE.Mesh(new THREE.BoxGeometry(11.8, 3.0, 0.9), concreteMat);
  bBack.position.set(bx, by + 1.5, -229);
  const bSideL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.9, 7.6), concreteMat);
  bSideL.position.set(bx - 5.6, by + 1.45, -225.5);
  const bSideR = bSideL.clone();
  bSideR.position.set(bx + 5.6, by + 1.45, -225.5);
  const bRoof = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.5, 8.2), concreteMat);
  bRoof.position.set(bx, by + 3.05, -225.5);
  root.add(bWallL, bWallR, bBack, bSideL, bSideR, bRoof);

  colliders.push(
    makeBoxCollider(bx - 3.6, by + 1.4, -222, 4.6, 2.8, 0.8, 'rock'),
    makeBoxCollider(bx + 3.6, by + 1.4, -222, 4.6, 2.8, 0.8, 'rock'),
    makeBoxCollider(bx, by + 1.5, -229, 11.8, 3.0, 0.9, 'rock'),
    makeBoxCollider(bx - 5.6, by + 1.45, -225.5, 0.9, 2.9, 7.6, 'rock'),
    makeBoxCollider(bx + 5.6, by + 1.45, -225.5, 0.9, 2.9, 7.6, 'rock')
  );

  // Bunker ichidagi aloqa radiostansiyasi (yashil ekran bilan)
  const desk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 1.0), woodMat);
  desk.position.set(bx, by + 0.45, -227.4);
  const radioUnit = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.45, 0.55), steelMat);
  radioUnit.position.set(bx, by + 1.12, -227.4);
  const radioScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.38, 0.22),
    new THREE.MeshBasicMaterial({ color: 0x38ff7a })
  );
  radioScreen.position.set(bx, by + 1.15, -227.11);
  const bunkerLight = new THREE.PointLight(0x38ff7a, 4.5, 9);
  bunkerLight.position.set(bx, by + 2.1, -226);
  root.add(desk, radioUnit, radioScreen, bunkerLight);

  // ---- Baland Aloqa Minorasi (Communication Tower + qizil mayoq chirog'i) ----
  const tower = new THREE.Group();
  const tx = bx - 9.2, tz = -231, ty = getTerrainHeight(tx, tz);
  tower.position.set(tx, ty, tz);
  for (const [ox, oz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.18, 17, 6), steelMat);
    leg.position.set(ox * 0.7, 8.5, oz * 0.7);
    leg.rotation.z = ox * 0.05;
    leg.rotation.x = -oz * 0.05;
    tower.add(leg);
  }
  for (let h = 3; h <= 15; h += 3) {
    const ring = new THREE.Mesh(new THREE.BoxGeometry(2.4 - h * 0.08, 0.14, 2.4 - h * 0.08), steelMat);
    ring.position.y = h;
    tower.add(ring);
  }
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 5, 6), steelMat);
  antenna.position.y = 19.2;
  const towerBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff2a2a, fog: false })
  );
  towerBeacon.position.y = 21.8;
  const beaconLight = new THREE.PointLight(0xff2a2a, 12, 28);
  beaconLight.position.y = 21.8;
  tower.add(antenna, towerBeacon, beaconLight);
  root.add(tower);

  // ---- Evakuatsiya Mi-8 Vertolyoti (topshiriq yakunida uchib keladi!) ----
  const heli = new THREE.Group();
  const heliMat = new THREE.MeshStandardMaterial({ color: 0x2a382c, roughness: 0.6, metalness: 0.35 });
  const fuselage = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 6.8), heliMat);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 6.2), heliMat);
  tail.position.set(0, 0.4, 6.0);
  const mainRotor = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.08, 0.35), steelMat);
  mainRotor.position.y = 1.35;
  const mainRotor2 = mainRotor.clone();
  mainRotor2.rotation.y = Math.PI / 2;
  const rotorGroup = new THREE.Group();
  rotorGroup.add(mainRotor, mainRotor2);
  const searchLight = new THREE.SpotLight(0xfff4d4, 80, 55, 0.45, 0.5);
  searchLight.position.set(0, -1.1, -2.8);
  searchLight.target.position.set(0, -14, -10);
  heli.add(fuselage, tail, rotorGroup, searchLight, searchLight.target);
  heli.position.set(bx + 35, by + 26, -295);
  heli.visible = false;
  root.add(heli);

  let heliActive = false;

  return {
    root,
    colliders,
    barrels,
    supplyCrates,
    ambushExplosionPos,
    bunkerPos: new THREE.Vector3(bx, by, -225),
    callHelicopter() {
      heliActive = true;
      heli.visible = true;
    },
    update(dt, time, particles) {
      // Gulxan miltillashi va uchqunlari
      for (const cf of campfires) {
        const flick = 0.85 + Math.sin(time * 13 + cf.phase) * 0.15 + Math.cos(time * 23) * 0.08;
        cf.light.intensity = cf.base * flick;
        cf.flame.scale.set(1, flick, 1);
        if (Math.random() < dt * 10) {
          particles.spawnOne({
            pos: cf.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.35, 0.2, (Math.random() - 0.5) * 0.35)),
            vel: new THREE.Vector3((Math.random() - 0.5) * 0.5, 1.4 + Math.random() * 1.4, (Math.random() - 0.5) * 0.5),
            life: 0.7 + Math.random() * 0.6,
            size: 0.04,
            grav: -0.5,
            color: Math.random() < 0.5 ? 0xff9a2e : 0xff5511,
          });
        }
      }

      // Minora qizil mayog'i miltillashi
      const blink = Math.sin(time * 4.2) > 0.15;
      towerBeacon.visible = blink;
      beaconLight.intensity = blink ? 14 : 1;

      // O'q-dori qutilari yashil chirog'i
      for (const sc of supplyCrates) {
        if (!sc.used) sc.beacon.material.opacity = 0.6 + Math.sin(time * 5) * 0.4;
      }

      // Evakuatsiya vertolyoti animatsiyasi
      if (heliActive) {
        rotorGroup.rotation.y += dt * 26;
        const targetPos = new THREE.Vector3(bx + 4, by + 13.5 + Math.sin(time * 1.8) * 0.4, -226);
        heli.position.lerp(targetPos, 1 - Math.exp(-0.55 * dt));
        heli.rotation.y = 0.35 + Math.sin(time * 0.7) * 0.08;
      }
    },
    dispose() {
      scene.remove(root);
    },
  };
}
