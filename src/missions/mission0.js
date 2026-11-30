import * as THREE from 'three';
import { setActiveTerrain, makeBoxCollider, rayAABB } from '../engine/physics.js';
import { createMapHelpers } from '../level/mapBuilder.js';
import { AmmoCrateManager } from '../entities/ammoCrate.js';
import { sound } from '../audio/sound.js';

function makeSignTexture(topText, mainText) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#1f3322';
  g.fillRect(0, 0, 1024, 256);
  g.strokeStyle = '#f5b942';
  g.lineWidth = 10;
  g.strokeRect(14, 14, 996, 228);

  // O'zbekiston bayrog'i chizig'i aksenti
  g.fillStyle = '#0099b5'; g.fillRect(28, 28, 968, 12);
  g.fillStyle = '#ffffff'; g.fillRect(28, 42, 968, 8);
  g.fillStyle = '#1eb53a'; g.fillRect(28, 52, 968, 12);

  g.fillStyle = '#a7f3d0';
  g.font = 'bold 34px monospace';
  g.textAlign = 'center';
  g.fillText(topText, 512, 118);

  g.fillStyle = '#ffffff';
  g.font = 'bold 58px sans-serif';
  g.fillText(mainText, 512, 194);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHelipadTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#4a5158';
  g.fillRect(0, 0, 512, 512);
  g.strokeStyle = '#facc15';
  g.lineWidth = 18;
  g.beginPath();
  g.arc(256, 256, 210, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#f8fafc';
  g.font = 'bold 240px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('H', 256, 266);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Yog'och odam silueti nishoni (Qizil = Dushman, Ko'k = Tinch aholi / Safdosh) */
function createSilhouetteTarget(x, y, z, type = 'enemy') {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);

  const standMat = new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.9 });
  const boardColor = type === 'friendly' ? 0x2563eb : 0xc82828;
  const ringColor = type === 'friendly' ? 0x93c5fd : 0xfde047;
  const boardMat = new THREE.MeshStandardMaterial({ color: boardColor, roughness: 0.72 });
  const ringMat = new THREE.MeshBasicMaterial({ color: ringColor });

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.10, 0.5), standMat);
  base.position.y = 0.05;
  pivot.add(base);

  const flap = new THREE.Group();
  flap.position.y = 0.1;

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.45, 0.08), standMat);
  post.position.y = 0.22;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.76, 0.07), boardMat);
  torso.position.y = 0.80;
  torso.castShadow = true;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.30, 0.07), boardMat);
  head.position.y = 1.35;
  head.castShadow = true;
  const bullseye = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.08), ringMat);
  bullseye.position.y = 0.86;

  flap.add(post, torso, head, bullseye);
  flap.rotation.x = Math.PI / 2; // Dastlab yotgan holatda
  pivot.add(flap);

  return {
    pivot,
    flap,
    pos: new THREE.Vector3(x, y, z),
    type, // 'enemy' | 'friendly'
    up: false,
    hit: false,
    angle: Math.PI / 2,
  };
}

/** Protsedural 3D Mi-8 Harbiy-Transport Vertolyoti */
function buildMi8Helicopter() {
  const g = new THREE.Group();
  const camoMat = new THREE.MeshStandardMaterial({ color: 0x3b4f37, roughness: 0.58, metalness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1b3344, roughness: 0.15, metalness: 0.85 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.45, metalness: 0.7 });

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.45, 7.8), camoMat);
  cabin.position.y = 1.85;
  cabin.castShadow = true;

  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.32, 12, 10), glassMat);
  nose.position.set(0, 1.75, -3.9);
  nose.scale.set(0.96, 0.85, 1.15);

  const engines = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.75, 4.2), camoMat);
  engines.position.set(0, 3.35, -0.8);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.95, 7.6), camoMat);
  tail.position.set(0, 2.45, 7.4);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.3, 1.5), camoMat);
  fin.position.set(0, 3.4, 10.9);

  // Shassi g'ildiraklari
  for (const [wx, wz] of [[-1.45, 1.2], [1.45, 1.2], [0, -3.3]]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 10), darkMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.36, wz);
    g.add(wheel);
  }

  // 5 parrakli asosiy vint + dum vinti
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 3.95, -0.6);
  for (let i = 0; i < 5; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 7.6), darkMat);
    blade.position.z = 3.8;
    const p = new THREE.Group();
    p.rotation.y = (i * Math.PI * 2) / 5;
    p.add(blade);
    mainRotor.add(p);
  }
  const tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.5, 0.24), darkMat);
  tailRotor.position.set(0.5, 3.85, 11.1);

  g.add(cabin, nose, engines, tail, fin, mainRotor, tailRotor);
  g.userData = { mainRotor, tailRotor };
  return g;
}

/**
 * 0-QISM (PROLOG): "CHIRCHIQ POLIGONI (TAYYORGARLIK)"
 *  - Stage 1: Otish maydoni (6 nishon: hip-fire + ADS + [R] Reload)
 *  - Stage 2: Granata maydonchasi (Bunker oynasiga [G] granata uloqtirish)
 *  - Stage 3: Vaqtga qarshi taktik yo'lak (CoD Killhouse: sekundomer, [C] cho'kkalash to'sig'i, 8 qizil vs 3 ko'k nishon)
 *  - Stage 4: JANGOVAR TREVOGA -> Mi-8 vertolyotiga yugurish [E] -> Sariosiyo (1-Qism) ga avtomatik o'tish!
 */
export class Mission0 {
  constructor({ scene, hud, particles, player, squad, input, onDeployToMission1 }) {
    this.id = 0;
    this.title = '0-QISM: CHIRCHIQ POLIGONI';
    this.loadoutType = 'standard';
    this.has3DBriefing = false;
    this.introLines = [
      'WALERON — QALQON: SARIOSIYO',
      '0-QISM (PROLOG): CHIRCHIQ POLIGONI',
      '2000-yil, avgust. Maxsus kuchlar tayyorgarlik bazasi, 09:00',
      'Instruktor: Kapitan Temur ("Burgut" guruhi)',
    ];

    this.scene = scene;
    this.hud = hud;
    this.particles = particles;
    this.player = player;
    this.squad = squad;
    this.input = input;
    this.onDeployToMission1 = onDeployToMission1;

    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.colliders = [];
    this.enemies = []; // Prologda jonli dushman yo'q, o'rniga interaktiv poligon nishonlari ishlaydi!
    this.ammoCrates = new AmmoCrateManager(scene);

    this.rangeTargets = [];
    this.bunkerTarget = null;
    this.killhouseTargets = [];
    this.alarmLights = [];

    this.stage = 1; // 1 = Range Shoot, 1.5 = Range Reload, 2 = Grenade Pit, 3 = Killhouse Ready, 3.5 = Killhouse Running, 4 = Emergency Alarm
    this.rangeHits = 0;
    this.khHits = 0;
    this.stopwatch = 0;
    this.rotorSpeed = 0;
    this.alarmActive = false;
    this.deploying = false;

    this._setupTerrain();
    this._buildBaseMap();
  }

  _setupTerrain() {
    setActiveTerrain({
      minZ: -192,
      maxZ: 20,
      centerX() { return 0; },
      halfWidth() { return 24.5; },
      height() { return 0; }, // Tekis harbiy poligon maydoni
    });
  }

  _buildBaseMap() {
    // Yorug' quyoshli 09:00 tonggi havo
    this.scene.background = new THREE.Color(0x63a6e3);
    this.scene.fog = new THREE.FogExp2(0x9bc4e8, 0.0038);

    const hemi = new THREE.HemisphereLight(0xe0f2ff, 0x6b6452, 1.25);
    const sun = new THREE.DirectionalLight(0xfff4d6, 2.4);
    sun.position.set(55, 95, -60);
    sun.target.position.set(0, 0, -90);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -60; sc.right = 60; sc.top = 135; sc.bottom = -135; sc.near = 10; sc.far = 260;
    this.root.add(hemi, sun, sun.target);

    this.map = createMapHelpers(this.root, this.colliders, {
      rockColor: 0x737982,
      cliffColor: 0x5d646e,
      leafColor: 0x2f6339,
    });
    this.barrels = this.map.barrels;

    // Poligon tuproq/beton maydoni + uzoq Chirchiq tog'lari
    this.map.buildTerrainMesh({ width: 110, length: 245, zCenter: -88, groundColor: 0x7d735d, cliffRise: 1.6 });

    const mtMat = new THREE.MeshStandardMaterial({ color: 0x5d7694, roughness: 0.9, flatShading: true });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(32, 62, 5), mtMat);
      cone.position.set(Math.cos(a) * 210, 26, -90 + Math.sin(a) * 210);
      this.root.add(cone);
    }

    // Poligon atrofidagi beton devorlar va Harbiy chodirlar
    const tentMat = new THREE.MeshStandardMaterial({ color: 0x364f33, roughness: 0.9 });
    const plywoodMat = new THREE.MeshStandardMaterial({ color: 0xb0895a, roughness: 0.85 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x3b2c1e, roughness: 0.85 });

    for (const tz of [4, -10]) {
      const tent = new THREE.Mesh(new THREE.BoxGeometry(6.5, 2.8, 9.0), tentMat);
      tent.position.set(-18.5, 1.4, tz);
      tent.castShadow = true;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 1.6, 4), tentMat);
      roof.position.set(-18.5, 3.6, tz);
      roof.rotation.y = Math.PI / 4;
      this.root.add(tent, roof);
      this.colliders.push(makeBoxCollider(-18.5, 1.5, tz, 6.6, 3.0, 9.2, 'wood'));
    }

    // ---- "CHIRCHIQ MAXSUS POLIGONI" Darvoza Banneri (z = -2) ----
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.4, 0.45), this.map.mats.steel);
    postL.position.set(-5.8, 2.7, -2);
    const postR = postL.clone();
    postR.position.set(5.8, 2.7, -2);
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(12.2, 2.1, 0.25),
      new THREE.MeshBasicMaterial({ map: makeSignTexture('O\'ZBEKISTON RESPUBLIKASI QUROLLI KUCHLARI', 'CHIRCHIQ MAXSUS POLIGONI') })
    );
    signBoard.position.set(0, 4.7, -2);
    this.root.add(postL, postR, signBoard);
    this.colliders.push(
      makeBoxCollider(-5.8, 2.7, -2, 0.5, 5.4, 0.5, 'metal'),
      makeBoxCollider(5.8, 2.7, -2, 0.5, 5.4, 0.5, 'metal')
    );

    // ---- ZONA A: OTISH MAYDONI (FIRING RANGE, x = -12..-2, z = -14..-66) ----
    // Otish kabinasi va peshtaxtasi (z = -15, x = -7)
    this.map.addSandbagWall(-11.8, -17, 4.2, Math.PI / 2);
    this.map.addSandbagWall(-2.2, -17, 4.2, Math.PI / 2);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.02, 0.8), this.map.mats.wood);
    counter.position.set(-7.0, 0.51, -16.5);
    counter.castShadow = true;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.22, 4.4), this.map.mats.wood);
    canopy.position.set(-7.0, 3.1, -15.2);
    this.root.add(counter, canopy);
    this.colliders.push(makeBoxCollider(-7.0, 0.51, -16.5, 8.8, 1.04, 0.8, 'wood'));
    this.ammoCrates.addCrate(-10.2, -14.5);

    // 15m, 30m, 50m masofalardagi 6 ta ko'tariluvchi siluet nishonlar!
    const rangeCoords = [
      [-9.2, -31], [-4.8, -31],   // 15m (0, 1)
      [-9.8, -46], [-4.2, -46],   // 30m (2, 3)
      [-9.2, -64], [-4.8, -64],   // 50m (4, 5)
    ];
    for (const [tx, tz] of rangeCoords) {
      const t = createSilhouetteTarget(tx, 0, tz, 'enemy');
      this.root.add(t.pivot);
      this.rangeTargets.push(t);
    }
    // Otish maydoni orqa tuproq tepaligi (berm)
    this.map.addStoneWall(-7.0, -68.5, 13.0, 2.8, 1.5, 'mudbrick');

    // ---- ZONA B: GRANATA MAYDONCHASI (GRENADE PIT, x = 8..18, z = -18..-42) ----
    this.map.addSandbagWall(13.0, -21.5, 4.4, 0);
    this.ammoCrates.addCrate(9.5, -20.5);

    // Oynali beton bunker nishoni (x = 13, z = -37)
    this.bunkerWindowPos = new THREE.Vector3(13.0, 1.2, -37.0);
    // Pastki devor + ikki ustun + yuqori to'sin = o'rtada ochiq oyna!
    this.map.addStoneWall(13.0, -36.0, 6.4, 1.05, 0.65, 'concrete');
    this.map.addStoneWall(10.5, -36.0, 1.4, 2.9, 0.65, 'concrete');
    this.map.addStoneWall(15.5, -36.0, 1.4, 2.9, 0.65, 'concrete');
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.75, 0.68), this.map.mats.concrete);
    lintel.position.set(13.0, 2.55, -36.0);
    this.root.add(lintel);
    this.map.addStoneWall(13.0, -40.2, 6.4, 2.9, 0.7, 'concrete');
    this.map.addStoneWall(9.9, -38.1, 0.6, 2.9, 4.6, 'concrete');
    this.map.addStoneWall(16.1, -38.1, 0.6, 2.9, 4.6, 'concrete');

    this.bunkerTarget = createSilhouetteTarget(13.0, 0.35, -38.0, 'enemy');
    this.bunkerTarget.up = true;
    this.bunkerTarget.angle = 0;
    this.bunkerTarget.flap.rotation.x = 0;
    this.root.add(this.bunkerTarget.pivot);

    // ---- ZONA C: VAQTGA QARSHI TAKTIK YO'LAK (KILLHOUSE, z = -76 .. -138, x = -8..8) ----
    const khBanner = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 1.1, 0.2),
      new THREE.MeshBasicMaterial({ map: makeSignTexture('VAQTGA QARSHI CQB SINOVI', 'TAKTIK YO\'LAK — START') })
    );
    khBanner.position.set(0, 3.65, -76);
    this.root.add(khBanner);

    const addPlyWall = (x, z, w, h, d) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), plywoodMat);
      m.position.set(x, h / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.root.add(m);
      this.colliders.push(makeBoxCollider(x, h / 2, z, w, h, d, 'wood'));
    };

    // Yo'lak tashqi devorlari
    addPlyWall(-8.0, -107, 0.35, 3.1, 62);
    addPlyWall(8.0, -107, 0.35, 3.1, 62);
    // Kirish devori (o'rtada eshik)
    addPlyWall(-5.0, -76, 6.0, 3.1, 0.35);
    addPlyWall(5.0, -76, 6.0, 3.1, 0.35);
    // 1- va 2-xona o'rtasi (chapda eshik)
    addPlyWall(2.5, -96, 11.0, 3.1, 0.35);
    addPlyWall(-2.5, -86, 5.5, 1.25, 0.35); // bel balandligidagi pana

    // 2-xonada CHO'KKALAB O'TISH TO'SIG'I ([C] Crouch Barrier, z = -107)!
    // Balandligi y = 1.28m dan 2.6m gacha — tik turgan o'yinchi (1.75m) o'tolmaydi, cho'kkalagan (1.15m) bemalol o'tadi!
    const crouchBeam = new THREE.Mesh(new THREE.BoxGeometry(15.6, 1.35, 0.55), trimMat);
    crouchBeam.position.set(0, 1.96, -107);
    crouchBeam.castShadow = true;
    const crouchSign = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.65, 0.60),
      new THREE.MeshBasicMaterial({ map: makeSignTexture('[C] BOSIB O\'TING', 'CHO\'KKALASH TO\'SIG\'I') })
    );
    crouchSign.position.set(0, 1.85, -107);
    this.root.add(crouchBeam, crouchSign);
    this.colliders.push(makeBoxCollider(0, 1.96, -107, 15.6, 1.36, 0.55, 'wood'));

    // 2- va 3-xona o'rtasi (o'ngda eshik)
    addPlyWall(-2.5, -118, 11.0, 3.1, 0.35);
    addPlyWall(2.2, -128, 5.0, 1.25, 0.35);
    // Chiqish — FINISH (o'rtada keng darvoza)
    addPlyWall(-5.2, -138, 5.6, 3.1, 0.35);
    addPlyWall(5.2, -138, 5.6, 3.1, 0.35);
    const finBanner = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 1.0, 0.2),
      new THREE.MeshBasicMaterial({ map: makeSignTexture('MARRA CHIZIG\'I', 'FINISH') })
    );
    finBanner.position.set(0, 3.6, -138);
    this.root.add(finBanner);

    // Killhouse ichidagi 8 ta QIZIL (dushman) va 3 ta KO'K (fuqaro/safdosh) nishonlar!
    const khDefs = [
      // 1-xona
      [-4.8, -83, 'enemy'], [4.8, -88, 'enemy'], [1.5, -93, 'friendly'], [5.6, -93.5, 'enemy'],
      // 2-xona
      [-5.5, -102, 'enemy'], [3.8, -103, 'friendly'], [-3.8, -114, 'enemy'], [5.2, -115, 'enemy'],
      // 3-xona
      [-5.2, -125, 'friendly'], [-2.0, -131, 'enemy'], [5.0, -134, 'enemy'],
    ];
    for (const [kx, kz, ktype] of khDefs) {
      const t = createSilhouetteTarget(kx, 0, kz, ktype);
      this.root.add(t.pivot);
      this.killhouseTargets.push(t);
    }

    this.ammoCrates.addCrate(-10.5, -74);

    // ---- ZONA D: VERTOLYOT MAYDONCHASI VA TREVOGA MINORALARI (z = -166) ----
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(8.5, 8.5, 0.12, 24),
      new THREE.MeshStandardMaterial({ map: makeHelipadTexture(), roughness: 0.85 })
    );
    pad.position.set(0, 0.06, -166);
    pad.receiveShadow = true;
    this.root.add(pad);

    this.mi8 = buildMi8Helicopter();
    this.mi8.position.set(0, 0.12, -168);
    this.mi8.rotation.y = 0.35;
    this.root.add(this.mi8);
    this.colliders.push(makeBoxCollider(0, 1.8, -168, 2.8, 3.2, 7.6, 'metal'));
    this.mi8Pos = new THREE.Vector3(0, 0, -164.5);

    // Poligon kuzatuv minoralari va Qizil Trevoga Chiroqlari!
    for (const [wx, wz] of [[-18, -72], [18, -144], [-15, -168], [15, -168]]) {
      const topY = this.map.addWatchtower(wx, wz, 5.5);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x330808, fog: false })
      );
      bulb.position.set(wx, topY + 2.6, wz);
      const pt = new THREE.PointLight(0xff1e1e, 0, 28);
      pt.position.copy(bulb.position);
      this.root.add(bulb, pt);
      this.alarmLights.push({ bulb, pt });
    }
  }

  startFromSector() {
    this.stage = 1;
    this.rangeHits = 0;
    this.khHits = 0;
    this.stopwatch = 0;
    this.rotorSpeed = 0;
    this.alarmActive = false;
    this.deploying = false;
    sound.stopBaseSiren();
    this.hud.setStopwatch(null);

    this.player.reset(new THREE.Vector3(-4.0, 0, 12), 0);

    // Kapitan Temur otish maydonchasi yonida instruktor, Sardor va Jasur poligonda
    this.squad.deploy(new THREE.Vector3(-4, 0, -14));
    this.squad.setCustomAdvanceTargets([
      new THREE.Vector3(-1.2, 0, -15.5), // Kapitan Temur otish maydonchasi oldida
      new THREE.Vector3(6.8, 0, -19.5),  // Sardor granata maydonchasi yonida
      new THREE.Vector3(-4.2, 0, -72.0), // Jasur taktik yo'lak startida
    ]);

    // Dastlabki 3 ta otish nishonini ko'tarish
    for (let i = 0; i < this.rangeTargets.length; i++) {
      this.rangeTargets[i].hit = false;
      this.rangeTargets[i].up = i < 3;
    }

    this.hud.setObjective('Otish maydonchasiga o\'ting va nishonlarni oting (0/6)', -16);
    this.hud.showRadio(
      'Kapitan Temur',
      '"Xush kelibsan, askar! Jangdan oldin qurol va taktikani tekshirib olamiz. Otish maydoniga o\'t!"',
      6.5
    );
  }

  /** O'yinchi o'q uzganda poligon nishonlariga tekkanini tekshiradi */
  raycastTargets(origin, dir, maxDist) {
    const pool = [...this.rangeTargets, ...this.killhouseTargets];
    let bestT = maxDist;
    let hitTarget = null;

    for (const t of pool) {
      if (!t.up || t.hit) continue;
      const box = {
        minx: t.pos.x - 0.34, maxx: t.pos.x + 0.34,
        miny: t.pos.y + 0.35, maxy: t.pos.y + 1.62,
        minz: t.pos.z - 0.18, maxz: t.pos.z + 0.18,
      };
      const dist = rayAABB(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, box, bestT);
      if (dist >= 0 && dist < bestT) {
        bestT = dist;
        hitTarget = t;
      }
    }

    if (!hitTarget) return null;

    hitTarget.hit = true;
    hitTarget.up = false;
    const hitPoint = origin.clone().addScaledVector(dir, bestT);

    if (hitTarget.type === 'friendly') {
      sound.friendlyPenalty();
      if (this.stage === 3.5) {
        this.stopwatch += 3.0;
        this.hud.showToast("KO'K NISHONGA TEGDINGIZ! +3.0s JARIMA");
      }
      return { point: hitPoint, headshot: false, friendly: true };
    }

    sound.targetClack(hitPoint);

    // Stage 1: Otish maydoni hisoblagichi
    if (this.stage === 1 && this.rangeTargets.includes(hitTarget)) {
      this.rangeHits++;
      if (this.rangeHits === 3) {
        // Uzoq 3 ta nishonni ko'tarish (ADS bilan otish uchun)
        for (let i = 3; i < 6; i++) this.rangeTargets[i].up = true;
        this.hud.showToast("O'NG TUGMANI BOSIB (ADS) UZOQ NISHONLARNI OTING!");
      }
      this.hud.setObjective(`Nishonlarni oting (${this.rangeHits}/6)`, -30);
      if (this.rangeHits >= 6) {
        this.stage = 1.5;
        this.hud.setObjective("O'q-dorini almashtiring [R]", -16);
        this.hud.showRadio('Kapitan Temur', '"Aniq zarbalar! Endi magazinni almashtir [R]."', 4.2);
      }
    }

    // Stage 3.5: Killhouse hisoblagichi
    if (this.stage === 3.5 && this.killhouseTargets.includes(hitTarget)) {
      this.khHits++;
      this.hud.setObjective(`Taktik yo'lakni tozalang (${this.khHits}/8) — FINISH tomonga!`, -138);
    }

    return { point: hitPoint, headshot: true, friendly: false };
  }

  /** Granata portlaganda 2-bosqich Bunker nishonini tekshiradi */
  onExplosion(center, radius) {
    if (this.stage === 2 && this.bunkerTarget && !this.bunkerTarget.hit) {
      if (center.distanceTo(this.bunkerWindowPos) <= radius * 0.78) {
        this.bunkerTarget.hit = true;
        this.bunkerTarget.up = false;
        sound.targetClack(this.bunkerWindowPos);
        this._beginStage3Killhouse();
      }
    }
  }

  _beginStage3Killhouse() {
    this.stage = 3;
    for (const t of this.killhouseTargets) {
      t.hit = false;
      t.up = true;
    }
    this.hud.setObjective("Taktik yo'lak START chizig'idan o'ting", -76);
    this.hud.showRadio(
      'Kapitan Temur',
      '"Barakalla! Endi eng muhimi — taktik yo\'lakdan vaqtga qarshi o\'tish. Qizil nishonlarni ot, ko\'klariga tegma!"',
      6.2
    );
  }

  _finishKillhouse() {
    // Otilmay qolgan qizil nishon bo'lsa har biriga +2s jarima
    const missed = Math.max(0, 8 - this.khHits);
    if (missed > 0) this.stopwatch += missed * 2.0;

    this.stage = 3.8;
    sound.stopwatchBeep(true);
    const rank = this.stopwatch < 25 ? "A'LO" : (this.stopwatch < 40 ? 'YAXSHI' : 'QONIQARLI');
    this.hud.setStopwatch(`YAKUN: ${this.stopwatch.toFixed(1)}s — ${rank}!`);
    this.hud.showToast(`TAKTIK YO'LAK NATIJASI: ${this.stopwatch.toFixed(1)}s (${rank})`);
    this.hud.showRadio('Sardor', '"Zo\'r natija! Haqiqiy \'Burgut\' askariga o\'xshaysan!"', 4.0);

    // 2.2 soniyadan so'ng TO'SATDAN JANGOVAR TREVOGA!
    this._alarmTimer = setTimeout(() => this._triggerSuddenBaseAlarm(), 2200);
  }

  _triggerSuddenBaseAlarm() {
    this.stage = 4;
    this.alarmActive = true;
    this.hud.setStopwatch(null);
    sound.startBaseSiren();

    // Kapitan Temur, Sardor va Jasur Mi-8 vertolyoti yoniga yuguradi!
    this.squad.setCustomAdvanceTargets([
      new THREE.Vector3(-3.2, 0, -163.5),
      new THREE.Vector3(3.2, 0, -163.5),
      new THREE.Vector3(-2.5, 0, -166.5),
    ]);

    this.hud.setObjective('Mi-8 vertolyotiga yuguring [E]', -166);
    this.hud.showRadio(
      'Komandir',
      '"DIQQAT! JANGOVAR TREVOGA! Surxondaryo, Sariosiyo tumanida chegara buzildi! \'Burgut\' guruhi, zudlik bilan Mi-8 vertolyotiga!"',
      8.0
    );
  }

  onEnemyKilled() {}
  onPlayerFired() {}
  getActiveCamera() { return this.player.camera; }

  update(dt, worldTime) {
    // Nishonlarning ko'tarilish va yiqilish animatsiyasi
    const allTargets = [...this.rangeTargets, ...(this.bunkerTarget ? [this.bunkerTarget] : []), ...this.killhouseTargets];
    for (const t of allTargets) {
      const targetAngle = t.up ? 0 : Math.PI / 2;
      t.angle += (targetAngle - t.angle) * Math.min(1, dt * 14);
      t.flap.rotation.x = t.angle;
    }

    // Stage 1.5: Reload [R] tekshiruvi
    if (this.stage === 1.5 && (this.player.weapons.isReloading || this.input.wasPressed('KeyR'))) {
      this.stage = 2;
      this.player.grenades.count = Math.max(3, this.player.grenades.count);
      this.hud.setObjective('Bunker oynasiga granata uloqtiring [G]', -36);
      this.hud.showRadio('Kapitan Temur', '"Yaxshi! Endi o\'ng tomondagi granata maydonchasiga o\'t va bunker oynasiga [G] granata uloqtir."', 6.0);
    }

    // Stage 2 da granata tugab qolsa, avtomatik to'ldirib berish (o'yinchi to'xtab qolmasligi uchun)
    if (this.stage === 2 && this.player.grenades.count === 0 && !this.player.grenades.active.some((grenade) => grenade.kind === 'frag')) {
      this.player.grenades.count = 3;
      this.hud.showToast('MASHQ UCHUN +3 GRANATA BERILDI [G]');
    }

    // Stage 3: START chizig'idan o'tganda sekundomer boshlanadi!
    if (this.stage === 3 && this.player.pos.z < -76.5 && Math.abs(this.player.pos.x) < 7.8) {
      this.stage = 3.5;
      this.stopwatch = 0;
      this.khHits = 0;
      sound.stopwatchBeep(false);
      this.hud.setObjective('Taktik yo\'lakni tozalang (0/8) — Vaqt ketdi!', -138);
    }

    // Stage 3.5: Jonli sekundomer va FINISH chizig'i
    if (this.stage === 3.5) {
      this.stopwatch += dt;
      this.hud.setStopwatch(`⏱ ${this.stopwatch.toFixed(1)}s`);
      if (this.player.pos.z < -138.2) {
        this._finishKillhouse();
      }
    }

    // Stage 4: Trevoga chiroqlari, Mi-8 parraklari aylanishi va [E] Sariosiyoga uchish!
    let promptShown = this.ammoCrates.update(dt, worldTime, this.player, this.input, this.hud);

    if (this.alarmActive) {
      this.rotorSpeed = Math.min(30, this.rotorSpeed + dt * 12);
      this.mi8.userData.mainRotor.rotation.y += this.rotorSpeed * dt;
      this.mi8.userData.tailRotor.rotation.x += this.rotorSpeed * 1.3 * dt;
      if (this.rotorSpeed > 10) sound.tickHeliRotor(this.mi8.position, dt, 0.95);

      const flashOn = Math.sin(worldTime * 11) > 0;
      for (const al of this.alarmLights) {
        al.bulb.material.color.setHex(flashOn ? 0xff2222 : 0x330808);
        al.pt.intensity = flashOn ? 18 : 0;
      }

      if (!this.deploying && this.player.pos.distanceTo(this.mi8Pos) <= 6.2) {
        this.hud.setInteractPrompt('[E] — SARIOSIYOGA UCHISH');
        promptShown = true;
        if (this.input.wasPressed('KeyE')) {
          this.deploying = true;
          sound.stopBaseSiren();
          sound.playHeliTransition(2.6);
          this.onDeployToMission1?.();
        }
      }
    }

    if (!promptShown) this.hud.setInteractPrompt(null);

    this.squad.update(dt, this.player, [], this.colliders, () => {});
  }

  dispose() {
    clearTimeout(this._alarmTimer);
    sound.stopBaseSiren();
    this.hud.setStopwatch(null);
    this.squad.dispose();
    this.ammoCrates.dispose();
    this.scene.remove(this.root);
  }
}
