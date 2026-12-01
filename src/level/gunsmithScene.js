import * as THREE from 'three';
import { assets } from '../engine/assets.js';
import { pbr } from '../engine/pbr.js';
import { disposeSceneGraph } from '../engine/dispose.js';
import { sound } from '../audio/sound.js';
import {
  createAK74Mesh,
  createAKMMesh,
  createM4Mesh,
  createShotgunMesh,
  createSVDMesh,
  createMakarovMesh,
  createPKMMesh,
  createRPG7Mesh,
} from '../weapons/ak74.js';
import { gunsmith, applyAttachments3D, GUNSMITH_CATEGORIES } from '../weapons/gunsmith.js';

/**
 * WALERON — INTERAKTIV 3D QUROL USTAXONASI SAHNASI (Call of Duty Gunsmith Studio):
 *  - Haqiqiy harbiy qurolsoz stoli, PBR po'lat qoplama, o'q-dori patronlari, yoritgichlar va taktik stend.
 *  - Sichqoncha bilan 360° aylantirish (inersion fizika bilan) va G'ildirakcha (Scroll) bilan yaqinlashtirish.
 *  - Har bir modul (Optika, PBS-4 Glushitel, DTK-2, 3D Lazer nuri, Magazin, Kamuflyaj) real vaqtda qurolga ulanadi!
 *  - [SPACE] yoki "OTIB KO'RISH" bosilganda stenddagi qurol jonli ravishda o't ochadi (ovoz, chaqnash, tepki, gilza!).
 */
export function getStudioWeaponBounds(weapon, bounds, meshBounds = new THREE.Box3()) {
  bounds.makeEmpty();
  weapon.updateWorldMatrix(true, true);

  function include(node) {
    if (!node.visible || node.name === 'gunsmith_laser_beam' || node === weapon.userData.muzzle) return;
    if (node.isMesh) {
      meshBounds.setFromObject(node);
      bounds.union(meshBounds);
      return;
    }
    for (const child of node.children) include(child);
  }

  include(weapon);
  return bounds;
}

export function buildGunsmithStudioScene(scene) {
  const prevBg = scene.background ? scene.background.clone?.() || scene.background : null;
  const prevFog = scene.fog || null;

  scene.background = new THREE.Color(0x070a10);
  scene.fog = new THREE.FogExp2(0x070a10, 0.048);

  const root = new THREE.Group();
  root.name = 'gunsmith_studio_root';
  scene.add(root);

  // 1. Maxfiy OPER 707 Premium Qurol Studiyasi Yoritilishi (Tiniq 4-nuqtali PBR metall nuri)
  const hemi = new THREE.HemisphereLight(0xdbe8f8, 0x161b24, 1.55);
  const keySpot = new THREE.SpotLight(0xfff1da, 78, 16, Math.PI * 0.38, 0.52, 1.25);
  keySpot.position.set(1.25, 2.9, 2.35);
  keySpot.target.position.set(0, 1.06, 0);
  keySpot.castShadow = true;
  keySpot.shadow.mapSize.set(1024, 1024);
  keySpot.shadow.bias = -0.0003;

  const rimSteel = new THREE.DirectionalLight(0xadcced, 2.35);
  rimSteel.position.set(-2.6, 2.1, -2.2);

  const rimCrimson = new THREE.PointLight(0xda684b, 2.1, 5.8);
  rimCrimson.position.set(1.85, 1.25, -1.45);

  const underFill = new THREE.DirectionalLight(0xe2ecf8, 1.15);
  underFill.position.set(0.35, 0.55, 2.5);

  const flashLight = new THREE.PointLight(0xffaa3b, 0, 5.5);
  root.add(hemi, keySpot, keySpot.target, rimSteel, rimCrimson, underFill, flashLight);

  // 2. Maxfiy Yer Osti Qurolxona (Brushed Metal devorlar, qurol javonlari va po'lat tekshiruv platformasi)
  const cTex = pbr.concreteTextures(6, 6);
  const mTex = pbr.gunmetalTextures();
  const wTex = pbr.woodTextures(2, 2);

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x0d1016,
    map: cTex.map,
    roughness: 0.86,
    metalness: 0.22,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  const benchSteel = new THREE.MeshStandardMaterial({
    color: 0x191f28,
    bumpMap: mTex.bumpMap,
    bumpScale: 0.006,
    metalness: 0.84,
    roughness: 0.32,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x11151c,
    bumpMap: mTex.bumpMap,
    bumpScale: 0.005,
    metalness: 0.78,
    roughness: 0.42,
  });
  const crimsonAccentMat = new THREE.MeshBasicMaterial({ color: 0xb91c1c });

  // Asosiy og'ir po'lat dastgoh (balandligi Y = 0.78m)
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.08, 1.38), benchSteel);
  tableTop.position.set(0, 0.74, 0);
  tableTop.receiveShadow = true;
  root.add(tableTop);

  // Cheklangan to'q qizil taktik chegara chizig'i (ortiqcha neon yo'q!)
  const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.006, 0.010), crimsonAccentMat);
  ledStrip.position.set(0, 0.74, 0.692);
  root.add(ledStrip);

  // Qurol ostidagi tekis qora rezina-metall plita
  const gunMat = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.012, 0.78), darkMetal);
  gunMat.position.set(0, 0.786, 0.02);
  gunMat.receiveShadow = true;
  root.add(gunMat);

  // Aylanuvchi Tekshiruv Platformasi (Machined Gunmetal Turntable)
  const pedestalBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.028, 36), benchSteel);
  pedestalBase.position.set(0, 0.804, 0.02);
  const pedestalRing = new THREE.Mesh(
    new THREE.RingGeometry(0.285, 0.294, 48),
    new THREE.MeshBasicMaterial({ color: 0xdfad72, side: THREE.DoubleSide })
  );
  pedestalRing.rotation.x = -Math.PI / 2;
  pedestalRing.position.set(0, 0.819, 0.02);
  root.add(pedestalBase, pedestalRing);

  // Stol ustidagi harbiy detallar (o'q yashigi, mis patronlar, muhandislik keysi)
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x2a3326, map: wTex.map, roughness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc99a36, metalness: 0.90, roughness: 0.22 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xa6602e, metalness: 0.84, roughness: 0.28 });

  const ammoCan = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.20, 0.18), crateMat);
  ammoCan.position.set(-1.12, 0.88, -0.34);
  ammoCan.rotation.y = 0.32;
  ammoCan.castShadow = true;
  root.add(ammoCan);

  const toolCase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.32), darkMetal);
  toolCase.position.set(1.10, 0.835, -0.32);
  toolCase.rotation.y = -0.26;
  toolCase.castShadow = true;
  root.add(toolCase);

  for (let i = 0; i < 5; i++) {
    const cartridge = new THREE.Group();
    const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.0065, 0.044, 10), brassMat);
    const bullet = new THREE.Mesh(new THREE.ConeGeometry(0.0058, 0.020, 10), copperMat);
    bullet.position.y = 0.032;
    cartridge.add(casing, bullet);
    if (i < 4) {
      cartridge.position.set(-0.82 + i * 0.022, 0.812, 0.28 + (i % 2) * 0.012);
    } else {
      cartridge.rotation.z = Math.PI / 2;
      cartridge.rotation.y = 0.45;
      cartridge.position.set(-0.72, 0.796, 0.31);
    }
    root.add(cartridge);
  }

  // Yer osti bunkeri orqa po'lat devori, ustunlar, qurol javoni (Weapon Racks) va shift yoritgichi!
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(8.6, 3.8, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x0b0e14, bumpMap: mTex.bumpMap, bumpScale: 0.01, roughness: 0.76, metalness: 0.42 })
  );
  backWall.position.set(0, 1.85, -2.35);
  root.add(backWall);

  // Shiftdagi po'lat balka va studiyaviy softbox chirog'i
  const gantry = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.12, 0.22), darkMetal);
  gantry.position.set(0, 2.75, 0.15);
  const softbox = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.04, 0.34), new THREE.MeshBasicMaterial({ color: 0xe6eef8 }));
  softbox.position.set(0, 2.68, 0.15);
  root.add(gantry, softbox);

  for (let p = -2; p <= 2; p++) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.6, 0.18), benchSteel);
    pillar.position.set(p * 1.55, 1.8, -2.24);
    root.add(pillar);
  }

  // Orqa devorda chap va o'ng tomonda qurol javonlari (Armory Wall Racks + siluet stvollar)
  for (const rackX of [-2.25, 2.25]) {
    const rackPanel = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.48, 0.06), darkMetal);
    rackPanel.position.set(rackX, 1.55, -2.24);
    root.add(rackPanel);
    for (let r = 0; r < 3; r++) {
      const shelfBar = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.025, 0.09), benchSteel);
      shelfBar.position.set(rackX, 1.15 + r * 0.40, -2.20);
      const rifleBar = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.055, 0.04), benchSteel);
      rifleBar.position.set(rackX, 1.24 + r * 0.40, -2.18);
      root.add(shelfBar, rifleBar);
    }
  }

  // 3. 360° Aylanuvchi Qurol Markazi (Turntable Pivot)
  const turntable = new THREE.Group();
  turntable.position.set(0, 1.08, 0.02);
  root.add(turntable);

  const weaponOffsetHolder = new THREE.Group();
  turntable.add(weaponOffsetHolder);

  // Stvol uchi chaqnash effekti (Test-Fire uchun)
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xffd275, transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false,
  });
  const flashGroup = new THREE.Group();
  const fp1 = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), flashMat);
  const fp2 = fp1.clone(); fp2.rotation.y = Math.PI / 2;
  const fp3 = fp1.clone(); fp3.rotation.z = Math.PI / 4;
  flashGroup.add(fp1, fp2, fp3);
  flashGroup.visible = false;

  // Barcha OPER 707 va Trofey qurollarning 3D modellarini ustaxona uchun mustaqil nusxada tayyorlash
  const meshes = {
    ak74: createAK74Mesh(false, false),
    aksu: createAK74Mesh(false, false),
    sr3m: createAK74Mesh(false, true),
    vityaz: createM4Mesh(false),
    akm: createAKMMesh(false),
    m4: createM4Mesh(false),
    shotgun: createShotgunMesh(false),
    svd: createSVDMesh(false, false),
    orsis: createSVDMesh(false, true),
    pm: createMakarovMesh(false),
    pkp: createPKMMesh(),
    pkm: createPKMMesh(),
    rpg: createRPG7Mesh(),
  };

  // Har bir qurol o'z og'irlik markazida chiroyli aylanishi uchun Z bo'yicha markazlashtirish
  const centerShiftZ = {
    ak74: 0.18,
    aksu: 0.15,
    sr3m: 0.16,
    vityaz: 0.14,
    akm: 0.18,
    m4: 0.14,
    shotgun: 0.16,
    svd: 0.25,
    orsis: 0.26,
    pm: 0.04,
    pkp: 0.21,
    pkm: 0.20,
    rpg: 0.18,
  };

  const glbSpecs = {
    ak74:    { key: 'weapon_ak74',       targetLength: 0.96, rotY: 0,       offset: { x: 0, y: -0.02, z: 0 } },
    aksu:    { key: 'weapon_enemy_aksu', targetLength: 0.80, rotY: 0,       offset: { x: 0, y: -0.02, z: 0 } },
    sr3m:    { key: 'weapon_sr3m',       targetLength: 0.88, rotY: 0,       offset: { x: 0, y: -0.02, z: 0 } },
    vityaz:  { key: 'weapon_vityaz',     targetLength: 0.80, rotY: 0,       offset: { x: 0, y: -0.02, z: 0 } },
    akm:     { key: 'weapon_ak74',       targetLength: 0.98, rotY: 0,       offset: { x: 0, y: -0.02, z: 0 } },
    svd:     { key: 'weapon_svd',        targetLength: 1.18, rotY: Math.PI, offset: { x: 0, y: -0.02, z: 0 } },
    orsis:   { key: 'weapon_orsis',      targetLength: 1.22, rotY: 0,       offset: { x: 0, y: -0.02, z: 0 } },
    pkp:     { key: 'weapon_pkp',        targetLength: 1.12, rotY: Math.PI, offset: { x: 0, y: -0.02, z: 0 } },
    pkm:     { key: 'weapon_pkm',        targetLength: 1.12, rotY: 0,       offset: { x: 0, y: -0.02, z: 0 } },
    pm:      { key: 'weapon_lebedev',    targetLength: 0.34, rotY: 0,       offset: { x: 0, y: -0.01, z: 0 } },
    rpg:     { key: 'weapon_rpg',        targetLength: 1.16, rotY: Math.PI, offset: { x: 0, y: -0.02, z: 0 } },
  };
  const glbLoaded = new Set();
  for (const [id, m] of Object.entries(meshes)) {
    m.visible = false;
    m.position.set(0, 0, centerShiftZ[id] || 0.16);
    weaponOffsetHolder.add(m);
  }

  let activeWeaponId = gunsmith.state.primarySlot || 'ak74';
  // Yon-profil + engil burchak (stvol chap-oldinga qaragan klassik Gunsmith rakursi)
  let targetYaw = Math.PI * 0.40;
  let curYaw = targetYaw;
  let targetPitch = 0.08;
  let curPitch = targetPitch;
  let autoSpin = false;

  let targetZoom = 0.96;
  let curZoom = 0.96;
  let focusOffset = new THREE.Vector3(0, 0, 0);
  let curFocus = new THREE.Vector3(0, 0, 0);

  let kickBack = 0;
  let kickUp = 0;
  let popScale = 1.0;
  let flashTimer = 0;
  let camShake = 0;

  let defaultZoomForWeapon = 0.96;
  const _frameBox = new THREE.Box3();
  const _frameSize = new THREE.Vector3();
  const _meshBox = new THREE.Box3();
  let disposed = false;
  const _frameCenter = new THREE.Vector3();

  /**
   * Tanlangan qurolning real 3D chegarasidan (Bounding Box) avtomatik markazlashtirish va
   * ideal kamera masofasini hisoblaydi (butun qurol ekranga chiroyli va kesilmasdan sig'adi!)
   */
  function autoFrameActiveWeapon(resetZoom = true) {
    const activeMesh = meshes[activeWeaponId];
    if (!activeMesh) return;
    const prevRot = turntable.rotation.clone();
    const prevScale = turntable.scale.clone();
    const recoilDepth = weaponOffsetHolder.position.z;
    weaponOffsetHolder.position.z = 0;
    turntable.rotation.set(0, 0, 0);
    turntable.scale.set(1, 1, 1);
    activeMesh.position.set(0, 0, 0);
    turntable.updateMatrixWorld(true);

    getStudioWeaponBounds(activeMesh, _frameBox, _meshBox);
    if (!_frameBox.isEmpty()) {
      _frameBox.getCenter(_frameCenter);
      _frameBox.getSize(_frameSize);
      // Qurol geometrik markazini turntable markaziga keltirish
      weaponOffsetHolder.worldToLocal(_frameCenter);
      activeMesh.position.set(-_frameCenter.x, -_frameCenter.y, -_frameCenter.z);

      const span = Math.max(_frameSize.x, _frameSize.y * 1.5, _frameSize.z, 0.28);
      defaultZoomForWeapon = Math.max(0.56, Math.min(1.22, span * 0.92 + 0.18));
      if (resetZoom) {
        targetZoom = defaultZoomForWeapon;
        focusOffset.set(0, 0, 0);
      }
    }
    turntable.rotation.copy(prevRot);
    turntable.scale.copy(prevScale);
    weaponOffsetHolder.position.z = recoilDepth;
  }

  function ensureStudioGLB(id) {
    if (glbLoaded.has(id) || !glbSpecs[id]) return;
    glbLoaded.add(id);
    const s = glbSpecs[id];
    const targetGroup = meshes[id];
    assets.attachWhenReady(
      s.key,
      {
        mode: 'weapon',
        targetLength: s.targetLength,
        rotY: s.rotY,
        offset: s.offset,
        isViewmodel: true,
      },
      (glb) => {
        if (disposed) return;
        const muzzle = targetGroup.userData?.muzzle;
        const suppressor = targetGroup.userData?.suppressor;
        for (const ch of targetGroup.children) {
          if (ch === muzzle || ch === suppressor || ch.name === 'gunsmith_attachments_root') continue;
          ch.visible = false;
        }
        glb.name = `studio_glb_${id}`;
        targetGroup.add(glb);
        applyAttachments3D(targetGroup, id);
        if (id === activeWeaponId) autoFrameActiveWeapon(true);
      },
      () => glbLoaded.delete(id)
    );
  }

  function syncWeaponModel(playPop = true, resetZoom = false) {
    for (const [id, m] of Object.entries(meshes)) {
      m.visible = id === activeWeaponId;
    }
    const activeMesh = meshes[activeWeaponId];
    if (!activeMesh) return;
    ensureStudioGLB(activeWeaponId);
    applyAttachments3D(activeMesh, activeWeaponId);
    autoFrameActiveWeapon(resetZoom);
    if (activeMesh.userData?.muzzle) {
      activeMesh.userData.muzzle.add(flashGroup);
    }
    if (playPop) popScale = 1.045;
  }

  syncWeaponModel(false, true);

  const _worldMuzzle = new THREE.Vector3();
  const _worldForward = new THREE.Vector3();
  const _worldRight = new THREE.Vector3();
  const _worldUp = new THREE.Vector3(0, 1, 0);

  return {
    get activeWeaponId() {
      return activeWeaponId;
    },
    get autoSpin() {
      return autoSpin;
    },

    setWeapon(weaponId) {
      if (!meshes[weaponId]) return;
      activeWeaponId = weaponId;
      sound.weaponPickup?.();
      syncWeaponModel(true, true);
    },

    refreshAttachments() {
      sound.reloadStep?.('in');
      syncWeaponModel(true, false);
    },

    setCategoryFocus(catId) {
      const cat = GUNSMITH_CATEGORIES.find((c) => c.id === catId);
      if (!cat) {
        focusOffset.set(0, 0, 0);
        targetZoom = defaultZoomForWeapon;
        return;
      }
      focusOffset.set(cat.camFocus.zOff * -0.35, cat.camFocus.yOff, 0);
      targetZoom = Math.max(0.52, defaultZoomForWeapon * (cat.camFocus.zoom / 0.96));
    },

    rotateBy(dx, dy) {
      autoSpin = false;
      targetYaw += dx * 0.0085;
      targetPitch = Math.max(-0.62, Math.min(0.62, targetPitch + dy * 0.0065));
    },

    zoomBy(wheelDelta) {
      const step = wheelDelta > 0 ? 0.09 : -0.09;
      targetZoom = Math.max(0.42, Math.min(1.52, targetZoom + step));
    },

    resetView() {
      autoSpin = false;
      targetYaw = Math.PI * 0.40;
      targetPitch = 0.08;
      targetZoom = defaultZoomForWeapon;
      focusOffset.set(0, 0, 0);
    },

    toggleAutoSpin() {
      autoSpin = !autoSpin;
      return autoSpin;
    },

    /**
     * Ustaxonaning o'zida qurolni jonli otib ko'rish ([SPACE] yoki tugma orqali)!
     */
    testFire(particles) {
      const activeMesh = meshes[activeWeaponId];
      if (!activeMesh) return;
      sound.init();

      const cfg = gunsmith.getConfig(activeWeaponId);
      const isSuppressed = activeWeaponId === 'sr3m' || cfg.muzzle === 'suppressor';
      const recoilMul = cfg.muzzle === 'compensator' ? 0.68 : isSuppressed ? 0.85 : 1.0;

      kickBack = Math.min(0.095, (activeWeaponId === 'svd' || activeWeaponId === 'orsis' || activeWeaponId === 'shotgun' || activeWeaponId === 'rpg' ? 0.075 : 0.038) * recoilMul);
      kickUp = Math.min(0.18, (activeWeaponId === 'svd' || activeWeaponId === 'orsis' || activeWeaponId === 'shotgun' ? 0.095 : 0.046) * recoilMul);
      camShake = activeWeaponId === 'rpg' ? 0.025 : 0.011;

      if (activeMesh.userData?.muzzle) {
        activeMesh.updateMatrixWorld(true);
        activeMesh.userData.muzzle.getWorldPosition(_worldMuzzle);
      } else {
        _worldMuzzle.copy(turntable.position);
      }
      _worldForward.set(0, 0, -1).applyQuaternion(turntable.quaternion).normalize();
      _worldRight.set(1, 0, 0).applyQuaternion(turntable.quaternion).normalize();

      if (!isSuppressed) {
        flashTimer = 0.055;
        flashGroup.visible = true;
        flashGroup.rotation.z = Math.random() * Math.PI * 2;
        flashGroup.scale.setScalar(activeWeaponId === 'shotgun' ? 1.3 : 0.95);
        flashLight.position.copy(_worldMuzzle);
        flashLight.intensity = 9.5;
        particles?.spawnMuzzleSmoke?.(_worldMuzzle, _worldForward);
      } else {
        particles?.spawnMuzzleSmoke?.(_worldMuzzle, _worldForward);
      }

      if (activeWeaponId !== 'rpg') {
        const ejectPos = turntable.position.clone().addScaledVector(_worldRight, 0.08).addScaledVector(_worldUp, 0.04);
        particles?.spawnShellCasing?.(ejectPos, _worldRight, _worldUp);
      }

      if (activeWeaponId === 'sr3m') {
        sound.sr3mShot ? sound.sr3mShot(null, false) : sound.suppressedShot(null, false);
      } else if (activeWeaponId === 'orsis') {
        if (isSuppressed) sound.suppressedShot(null, false);
        else sound.orsisShot ? sound.orsisShot(null, false) : sound.svdShot(null, false);
      } else if (activeWeaponId === 'svd') {
        if (isSuppressed) sound.suppressedShot(null, false);
        else sound.svdShot(null, false);
      } else if (activeWeaponId === 'pkp' || activeWeaponId === 'pkm') {
        if (isSuppressed) sound.suppressedShot(null, false);
        else sound.pkmShot(null, false);
      } else if (activeWeaponId === 'vityaz') {
        if (isSuppressed) sound.suppressedShot(null, false);
        else sound.vityazShot ? sound.vityazShot(null, false) : sound.m4Shot(null, false);
      } else if (activeWeaponId === 'aksu') {
        if (isSuppressed) sound.suppressedShot(null, false);
        else sound.aksuShot ? sound.aksuShot(null, false) : sound.ak74Shot(null, false);
      } else if (activeWeaponId === 'akm') {
        if (isSuppressed) sound.suppressedShot(null, false);
        else sound.akmShot(null, false);
      } else if (activeWeaponId === 'm4') {
        if (isSuppressed) sound.suppressedShot(null, false);
        else sound.m4Shot(null, false);
      } else if (activeWeaponId === 'shotgun') {
        if (isSuppressed) sound.suppressedShot(null, false);
        else sound.shotgunShot(null, false);
      } else if (activeWeaponId === 'rpg') {
        sound.rpgFire();
      } else if (activeWeaponId === 'pm') {
        sound.pistolShot(isSuppressed);
      } else {
        if (isSuppressed) sound.suppressedShot(null, false);
        else sound.ak74Shot(null, false);
      }

      if (activeWeaponId !== 'rpg') sound.shellCasingDrop?.(null);
    },

    update(dt, time, _particles, camera) {
      if (autoSpin) {
        targetYaw += dt * 0.45;
      }

      const smooth = 1 - Math.exp(-12 * dt);
      curYaw += (targetYaw - curYaw) * smooth;
      curPitch += (targetPitch - curPitch) * smooth;
      curZoom += (targetZoom - curZoom) * (1 - Math.exp(-10 * dt));
      curFocus.lerp(focusOffset, 1 - Math.exp(-8 * dt));

      kickBack *= Math.exp(-16 * dt);
      kickUp *= Math.exp(-14 * dt);
      camShake *= Math.exp(-18 * dt);
      popScale += (1.0 - popScale) * (1 - Math.exp(-14 * dt));

      const floatY = Math.sin(time * 1.8) * 0.008;
      turntable.position.set(0, 1.08 + floatY, 0.02);
      turntable.rotation.set(curPitch - kickUp, curYaw, 0, 'YXZ');
      turntable.scale.setScalar(popScale);

      weaponOffsetHolder.position.set(0, 0, kickBack);

      // Zatvor (bolt) tepkida orqaga borib qaytishi
      const activeMesh = meshes[activeWeaponId];
      if (activeMesh?.userData?.bolt) {
        const bolt = activeMesh.userData.bolt;
        const b0 = activeMesh.userData._studioBoltZ0 ?? (activeMesh.userData._studioBoltZ0 = bolt.position.z);
        bolt.position.z = b0 + Math.min(0.065, kickBack * 1.15);
      }

      if (flashTimer > 0) {
        flashTimer -= dt;
        if (flashTimer <= 0) {
          flashGroup.visible = false;
          flashLight.intensity = 0;
        }
      }

      if (camera) {
        const sx = (Math.random() - 0.5) * camShake;
        const sy = (Math.random() - 0.5) * camShake;
        // Fit long silhouettes even in a portrait inspection window.
        const stageDistance = curZoom * Math.max(1.12, 1.65 / camera.aspect);
        camera.position.set(curFocus.x + sx, 1.12 + curFocus.y * 0.5 + sy, 0.02 + stageDistance);
        camera.lookAt(curFocus.x, 1.07 + curFocus.y, 0.02);
      }
    },

    dispose() {
      disposed = true;
      scene.remove(root);
      disposeSceneGraph(root);
      if (prevBg) scene.background = prevBg;
      scene.fog = prevFog;
    },
  };
}
