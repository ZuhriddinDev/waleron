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
export function buildGunsmithStudioScene(scene) {
  const prevBg = scene.background ? scene.background.clone?.() || scene.background : null;
  const prevFog = scene.fog || null;

  scene.background = new THREE.Color(0x070a10);
  scene.fog = new THREE.FogExp2(0x070a10, 0.048);

  const root = new THREE.Group();
  root.name = 'gunsmith_studio_root';
  scene.add(root);

  // 1. Professional 3-Nuqtali Qurol Studiyasi Yoritilishi
  const hemi = new THREE.HemisphereLight(0xd1e4ef, 0x30323a, 1.65);
  const keySpot = new THREE.SpotLight(0xffeed9, 55, 14, Math.PI * 0.34, 0.55, 1.4);
  keySpot.position.set(1.2, 2.45, 2.5);
  keySpot.target.position.set(0, 1.05, 0);
  keySpot.castShadow = true;
  keySpot.shadow.mapSize.set(1024, 1024);
  keySpot.shadow.bias = -0.0003;

  const rimCyan = new THREE.DirectionalLight(0x96cfff, 1.28);
  rimCyan.position.set(-2.4, 1.8, -2.2);

  const rimCrimson = new THREE.PointLight(0xf16b53, 1.55, 5.5);
  rimCrimson.position.set(1.55, 1.18, -1.35);

  const underFill = new THREE.DirectionalLight(0xdbeafe, 1.28);
  underFill.position.set(0.4, 0.3, 2.2);

  const flashLight = new THREE.PointLight(0xffaa3b, 0, 5.5);
  root.add(hemi, keySpot, keySpot.target, rimCyan, rimCrimson, underFill, flashLight);

  // 2. Harbiy Ustaxona Stoli, Taktik Gilamcha va Orqa Fon Detallari
  const cTex = pbr.concreteTextures(6, 6);
  const mTex = pbr.gunmetalTextures();
  const wTex = pbr.woodTextures(2, 2);

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x10141c,
    map: cTex.map,
    roughness: 0.88,
    metalness: 0.16,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  const benchSteel = new THREE.MeshStandardMaterial({
    color: 0x1a2029,
    bumpMap: mTex.bumpMap,
    bumpScale: 0.006,
    metalness: 0.82,
    roughness: 0.34,
  });
  const matPadMat = new THREE.MeshStandardMaterial({
    color: 0x11161e,
    roughness: 0.78,
    metalness: 0.12,
  });
  const crimsonGlowMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const cyanLineMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28 });

  // Asosiy po'lat dastgoh stoli (balandligi Y = 0.78m)
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.07, 1.32), benchSteel);
  tableTop.position.set(0, 0.745, 0);
  tableTop.receiveShadow = true;
  root.add(tableTop);

  // Stol old qirrasidagi WALERON qizil LED chizig'i
  const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(2.82, 0.008, 0.012), crimsonGlowMat);
  ledStrip.position.set(0, 0.745, 0.662);
  root.add(ledStrip);

  // Qurol ostidagi chizmakashlik taktik rezina gilamchasi (Gunsmith Mat)
  const gunMat = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.010, 0.76), matPadMat);
  gunMat.position.set(0, 0.785, 0.02);
  gunMat.receiveShadow = true;
  root.add(gunMat);

  for (let gx = -3; gx <= 3; gx++) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.003, 0.68), cyanLineMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(gx * 0.22, 0.791, 0.02);
    root.add(line);
  }
  const hLine = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.003), cyanLineMat);
  hLine.rotation.x = -Math.PI / 2;
  hLine.position.set(0, 0.791, 0.02);
  root.add(hLine);

  // Aylanuvchi Taktik Podium Halqasi
  const pedestalBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.026, 32), benchSteel);
  pedestalBase.position.set(0, 0.802, 0.02);
  const pedestalRing = new THREE.Mesh(
    new THREE.RingGeometry(0.245, 0.255, 40),
    new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
  );
  pedestalRing.rotation.x = -Math.PI / 2;
  pedestalRing.position.set(0, 0.816, 0.02);
  root.add(pedestalBase, pedestalRing);

  // Stol ustidagi bezak harbiy detallar (o'q yashigi, mis patronlar, asboblar qutisi)
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x32402b, map: wTex.map, roughness: 0.76 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xdca83a, metalness: 0.92, roughness: 0.20 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xb86b35, metalness: 0.86, roughness: 0.26 });

  const ammoCan = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.20, 0.18), crateMat);
  ammoCan.position.set(-1.05, 0.88, -0.34);
  ammoCan.rotation.y = 0.34;
  ammoCan.castShadow = true;
  root.add(ammoCan);

  const toolCase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.32), benchSteel);
  toolCase.position.set(1.04, 0.835, -0.30);
  toolCase.rotation.y = -0.28;
  toolCase.castShadow = true;
  root.add(toolCase);

  // Stol burchagida terilgan 5 ta 7.62mm mis patron
  for (let i = 0; i < 5; i++) {
    const cartridge = new THREE.Group();
    const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.0065, 0.044, 10), brassMat);
    const bullet = new THREE.Mesh(new THREE.ConeGeometry(0.0058, 0.020, 10), copperMat);
    bullet.position.y = 0.032;
    cartridge.add(casing, bullet);
    if (i < 4) {
      cartridge.position.set(-0.76 + i * 0.022, 0.812, 0.26 + (i % 2) * 0.012);
    } else {
      cartridge.rotation.z = Math.PI / 2;
      cartridge.rotation.y = 0.45;
      cartridge.position.set(-0.66, 0.796, 0.29);
    }
    root.add(cartridge);
  }

  // Orqa devor qurol javoni silueti (chuqurlik hissini berish uchun)
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(7.5, 3.6, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x0c1017, roughness: 0.85, metalness: 0.28 })
  );
  backWall.position.set(0, 1.8, -2.35);
  root.add(backWall);

  for (let p = -2; p <= 2; p++) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.10, 3.4, 0.16), benchSteel);
    pillar.position.set(p * 1.45, 1.7, -2.26);
    root.add(pillar);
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
    ak74:   { key: 'weapon_ak74',       targetLength: 0.86, rotY: 0,       offset: { x: 0, y: -0.025, z: -0.22 } },
    aksu:   { key: 'weapon_enemy_aksu', targetLength: 0.72, rotY: 0,       offset: { x: 0, y: -0.020, z: -0.19 } },
    sr3m:   { key: 'weapon_sr3m',       targetLength: 0.80, rotY: 0,       offset: { x: 0, y: -0.022, z: -0.21 } },
    vityaz: { key: 'weapon_vityaz',     targetLength: 0.74, rotY: 0,       offset: { x: 0, y: -0.020, z: -0.19 } },
    akm:    { key: 'weapon_ak74',       targetLength: 0.88, rotY: 0,       offset: { x: 0, y: -0.025, z: -0.22 } },
    svd:    { key: 'weapon_svd',        targetLength: 1.08, rotY: Math.PI, offset: { x: 0, y: -0.020, z: -0.25 } },
    orsis:  { key: 'weapon_orsis',      targetLength: 1.14, rotY: 0,       offset: { x: 0, y: -0.018, z: -0.26 } },
    pkp:    { key: 'weapon_pkp',        targetLength: 1.04, rotY: Math.PI, offset: { x: 0, y: -0.022, z: -0.23 } },
    pkm:    { key: 'weapon_pkm',        targetLength: 1.02, rotY: 0,       offset: { x: 0, y: -0.025, z: -0.22 } },
    pm:     { key: 'weapon_lebedev',    targetLength: 0.22, rotY: 0,       offset: { x: 0, y: -0.008, z: -0.06 } },
    rpg:    { key: 'weapon_rpg',        targetLength: 1.05, rotY: Math.PI, offset: { x: 0, y: -0.020, z: -0.20 } },
  };
  const glbLoaded = new Set();

  for (const [id, m] of Object.entries(meshes)) {
    m.visible = false;
    m.position.set(0, 0, centerShiftZ[id] || 0.16);
    weaponOffsetHolder.add(m);
  }

  let activeWeaponId = gunsmith.state.primarySlot || 'ak74';
  // Yon-profil + engil burchak (stvol chap-oldinga qaragan klassik Gunsmith rakursi)
  let targetYaw = Math.PI * 0.22;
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

  const modelBounds = new THREE.Box3();
  const partBounds = new THREE.Box3();
  const inverseModel = new THREE.Matrix4();
  const localPart = new THREE.Matrix4();
  const modelCenter = new THREE.Vector3();
  const frameCenter = new THREE.Vector3();
  const modelSphere = new THREE.Sphere();

  function measureVisibleWeapon(model) {
    model.updateWorldMatrix(true, true);
    inverseModel.copy(model.matrixWorld).invert();
    modelBounds.makeEmpty();
    model.traverseVisible((part) => {
      if (!part.isMesh || !part.geometry || part === flashGroup) return;
      if (!part.geometry.boundingBox) part.geometry.computeBoundingBox();
      localPart.multiplyMatrices(inverseModel, part.matrixWorld);
      partBounds.copy(part.geometry.boundingBox).applyMatrix4(localPart);
      modelBounds.union(partBounds);
    });
    modelBounds.getBoundingSphere(modelSphere);
    modelCenter.copy(modelSphere.center);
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
        const muzzle = targetGroup.userData?.muzzle;
        const suppressor = targetGroup.userData?.suppressor;
        for (const ch of targetGroup.children) {
          if (ch === muzzle || ch === suppressor || ch.name === 'gunsmith_attachments_root') continue;
          ch.visible = false;
        }
        glb.name = `studio_glb_${id}`;
        targetGroup.add(glb);
        applyAttachments3D(targetGroup, id);
        if (id === activeWeaponId) measureVisibleWeapon(targetGroup);
      }
    );
  }

  function syncWeaponModel(playPop = true) {
    for (const [id, m] of Object.entries(meshes)) {
      m.visible = id === activeWeaponId;
    }
    const activeMesh = meshes[activeWeaponId];
    if (!activeMesh) return;
    ensureStudioGLB(activeWeaponId);
    applyAttachments3D(activeMesh, activeWeaponId);
    if (activeMesh.userData?.muzzle) {
      activeMesh.userData.muzzle.add(flashGroup);
    }
    measureVisibleWeapon(activeMesh);
    if (playPop) popScale = 1.045;
  }

  syncWeaponModel(false);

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
      syncWeaponModel(true);
    },

    refreshAttachments() {
      sound.reloadStep?.('in');
      syncWeaponModel(true);
    },

    setCategoryFocus(catId) {
      const cat = GUNSMITH_CATEGORIES.find((c) => c.id === catId);
      if (!cat) {
        focusOffset.set(0, 0, 0);
        targetZoom = 0.96;
        return;
      }
      // Qurol aylanishiga qarab tanlangan qismga engil e'tibor qaratish
      focusOffset.set(cat.camFocus.zOff * -0.42, cat.camFocus.yOff, 0);
      targetZoom = activeWeaponId === 'pm' ? cat.camFocus.zoom * 0.68 : cat.camFocus.zoom;
    },

    rotateBy(dx, dy) {
      autoSpin = false;
      targetYaw += dx * 0.0085;
      targetPitch = Math.max(-0.62, Math.min(0.62, targetPitch + dy * 0.0065));
    },

    zoomBy(wheelDelta) {
      const step = wheelDelta > 0 ? 0.09 : -0.09;
      targetZoom = Math.max(0.46, Math.min(1.48, targetZoom + step));
    },

    resetView() {
      autoSpin = false;
      targetYaw = Math.PI * 0.22;
      targetPitch = 0.08;
      targetZoom = activeWeaponId === 'pm' ? 0.68 : 0.96;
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

      if (camera && activeMesh) {
        const sx = (Math.random() - 0.5) * camShake;
        const sy = (Math.random() - 0.5) * camShake;
        const fit = Math.min(1, camera.aspect / 1.2);
        const fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(21)) / fit));
        if (camera.fov !== fov) {
          camera.fov = fov;
          camera.updateProjectionMatrix();
        }
        activeMesh.localToWorld(frameCenter.copy(modelCenter));
        const halfVertical = THREE.MathUtils.degToRad(fov * 0.5);
        const halfHorizontal = Math.atan(Math.tan(halfVertical) * camera.aspect);
        const halfAngle = Math.min(halfVertical, halfHorizontal);
        const fitDistance = Math.max(0.64, modelSphere.radius * 1.14 / Math.sin(halfAngle));
        const distance = fitDistance * Math.max(0.72, curZoom / 0.96);
        frameCenter.x += curFocus.x * 0.28;
        frameCenter.y += curFocus.y * 0.28 + 0.025;
        camera.position.set(frameCenter.x + sx, frameCenter.y + 0.055 + sy, frameCenter.z + distance);
        camera.lookAt(frameCenter);
      }
    },

    dispose() {
      scene.remove(root);
      disposeSceneGraph(root);
      if (prevBg) scene.background = prevBg;
      scene.fog = prevFog;
    },
  };
}
