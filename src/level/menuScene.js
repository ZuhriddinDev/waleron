import * as THREE from 'three';
import { pbr } from '../engine/pbr.js';
import { disposeSceneGraph } from '../engine/dispose.js';
import { buildMi24Mesh, spinHeliRotors } from '../entities/helicopter.js';
import { buildT72Mesh } from '../entities/vehicles/tank.js';
import { buildBTR80Mesh } from '../entities/vehicles/btr.js';
import { buildAnatomicalSoldier, updateSoldierAnimation } from '../entities/characterRig.js';

/**
 * WALERON — KONSEPSIYA 3: "OLTIN SOAT — BTR-80 KONVOYI" (Battlefield / Modern Warfare uslubi)
 *  - Birinchi planda real `btr80.glb` zirhli transportyori (HDRI metall yaltirashi va dvigatel tutuni bilan).
 *  - Oltin soat quyosh nurlari, uzun keskin soyalar, beton aerodrom chiziqlari va taktik barrikadalar.
 *  - Orqa planda T-72B tanki, dispetcher minorasi, qorli tog' tizmalari va osmonda patrul qilayotgan Mi-24 vertolyoti.
 *  - Sichqoncha harakatiga javob beruvchi jonli 3D Parallax kinokamerasi.
 */
function buildGoldenSkyDome() {
  const geo = new THREE.SphereGeometry(280, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x1f3a5c) },
      uMid: { value: new THREE.Color(0x6c7c8e) },
      uHorizon: { value: new THREE.Color(0xe8a76c) },
      uSunDir: { value: new THREE.Vector3(-0.62, 0.16, -0.76).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;
      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uZenith, smoothstep(0.24, 0.85, h));
        float sunAmt = max(dot(d, uSunDir), 0.0);
        col += vec3(1.0, 0.78, 0.48) * pow(sunAmt, 14.0) * 0.55;
        col += vec3(1.0, 0.95, 0.84) * pow(sunAmt, 220.0) * 1.45;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

export function buildCinematicMenuScene(scene) {
  const root = new THREE.Group();
  scene.add(root);

  // 1. Oltin soat osmoni va atmosfera tumani
  scene.background = new THREE.Color(0xc89970);
  scene.fog = new THREE.FogExp2(0xc4956e, 0.0052);
  root.add(buildGoldenSkyDome());

  // 2. Oltin soat yorug'ligi (past burchakli iliq quyosh + sovuq osmon aks-sadosi)
  const hemi = new THREE.HemisphereLight(0xaad0f5, 0x4a3829, 1.15);
  const goldenSun = new THREE.DirectionalLight(0xffcb82, 3.35);
  goldenSun.position.set(-55, 22, -68);
  goldenSun.castShadow = true;
  goldenSun.shadow.mapSize.set(2048, 2048);
  goldenSun.shadow.bias = -0.0004;
  const sc = goldenSun.shadow.camera;
  sc.left = -38; sc.right = 38; sc.top = 34; sc.bottom = -34; sc.near = 4; sc.far = 160;

  // BTR-80 old va yon qirralarini ta'kidlovchi iliq fill/rim yorug'lik
  const rimLight = new THREE.DirectionalLight(0x8bb8e8, 0.95);
  rimLight.position.set(28, 16, 18);
  root.add(hemi, goldenSun, rimLight);

  const cTex = pbr.concreteTextures(18, 18);
  const wTex = pbr.woodTextures(2, 2);
  const mTex = pbr.gunmetalTextures();

  // 3. Harbiy Aerodrom / Baza Beton Maydoni va Sariq Taktik Chiziqlar
  const tarmacMat = new THREE.MeshStandardMaterial({
    color: 0x55585c,
    map: cTex.map,
    bumpMap: cTex.bumpMap,
    bumpScale: 0.02,
    roughness: 0.78,
    metalness: 0.14,
  });
  const tarmac = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), tarmacMat);
  tarmac.rotation.x = -Math.PI / 2;
  tarmac.position.set(0, 0, -45);
  tarmac.receiveShadow = true;
  root.add(tarmac);

  // Uchish-qo'nish va to'xtash yo'lagi sariq chiziqlari
  const paintMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.72, metalness: 0.05 });
  for (let i = -3; i <= 5; i++) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 4.6), paintMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(-2.5, 0.015, i * -8.5);
    root.add(dash);
  }
  const stopLine = new THREE.Mesh(new THREE.PlaneGeometry(14, 0.32), paintMat);
  stopLine.rotation.x = -Math.PI / 2;
  stopLine.position.set(2.5, 0.016, -4.4);
  root.add(stopLine);

  // 4. BIRINCHI PLAN QAHRAMONI: Real `btr80ak.glb` Zirhli Transportyori + yon qanotda `mrap.glb`
  const heroBtr = buildBTR80Mesh('ally', 'btr80ak');
  heroBtr.position.set(2.6, 0.01, -9.8);
  heroBtr.rotation.y = -0.62;
  root.add(heroBtr);

  // OPER 707 uchligi (Tarpeda, Kapitan Ali, Siroj Po'latov) BTR-80 oldida jangovar shay holatda!
  const menuOps = [
    { mesh: buildAnatomicalSoldier({ role: 'tarpeda', weaponId: 'ak74', cacheKey: 'menu_tarpeda' }), x: -0.2, z: -6.2, ry: 2.85 },
    { mesh: buildAnatomicalSoldier({ role: 'ali', weaponId: 'sr3m', cacheKey: 'menu_ali' }), x: -1.65, z: -7.1, ry: 2.65 },
    { mesh: buildAnatomicalSoldier({ role: 'siroj', weaponId: 'svd', cacheKey: 'menu_siroj' }), x: 1.35, z: -6.9, ry: 3.05 },
  ];
  for (const op of menuOps) {
    op.mesh.position.set(op.x, 0.01, op.z);
    op.mesh.rotation.y = op.ry;
    root.add(op.mesh);
  }

  const flankMrap = buildBTR80Mesh('ally', 'mrap');
  flankMrap.position.set(11.4, 0.01, -18.5);
  flankMrap.rotation.y = -0.44;
  root.add(flankMrap);

  // Taktik beton Jersey barrikadalari, harbiy o'q-dori yashiklari va projektor ustuni
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0x73777c, map: cTex.map, roughness: 0.88 });
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x4c5838, map: wTex.map, roughness: 0.82 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x262c34, bumpMap: mTex.bumpMap, roughness: 0.42, metalness: 0.78 });

  for (const [bx, bz, ry] of [[-4.8, -14.2, 0.24], [-8.4, -15.4, 0.14], [10.6, -13.5, -0.35], [14.0, -15.0, -0.25]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.08, 0.62), barrierMat);
    bar.position.set(bx, 0.54, bz);
    bar.rotation.y = ry;
    bar.castShadow = bar.receiveShadow = true;
    root.add(bar);
  }

  for (const [cx, cz, cw, ch, ry] of [
    [7.4, -8.2, 1.45, 0.88, 0.32],
    [8.2, -9.6, 1.15, 0.72, -0.18],
    [-3.6, -12.4, 1.35, 0.82, 0.45],
  ]) {
    const cr = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cw * 0.82), crateMat);
    cr.position.set(cx, ch * 0.5, cz);
    cr.rotation.y = ry;
    cr.castShadow = cr.receiveShadow = true;
    root.add(cr);
  }

  // Aerodrom projektor minorasi (o'ng orqada)
  const mastPole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 11.5, 10), steelMat);
  mastPole.position.set(14.5, 5.75, -24);
  mastPole.castShadow = true;
  const mastHead = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 0.45), steelMat);
  mastHead.position.set(14.5, 11.4, -24);
  const beaconRed = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff2b2b, fog: false })
  );
  beaconRed.position.set(14.5, 11.85, -24);
  root.add(mastPole, mastHead, beaconRed);

  // 5. O'RTA VA ORQA PLAN: T-72B Tanki, Dispetcher Minorasi va Qorli Tog' Tizmalari
  const bgTank = buildT72Mesh('ally');
  bgTank.position.set(-10.5, 0.01, -30.5);
  bgTank.rotation.y = 0.52;
  root.add(bgTank);

  const towerStem = new THREE.Mesh(new THREE.BoxGeometry(3.8, 15.0, 3.8), barrierMat);
  towerStem.position.set(22, 7.5, -56);
  const towerCab = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.2, 5.8), steelMat);
  towerCab.position.set(22, 16.2, -56);
  root.add(towerStem, towerCab);

  // Ulkan tog' tizmasi (ufqda)
  const peakMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 });
  for (let i = 0; i < 11; i++) {
    const pk = new THREE.Mesh(pbr.getMountainPeakGeometry(i % 4), peakMat);
    const h = 44 + (i % 3) * 20;
    pk.scale.set(36, h, 30);
    pk.position.set(-165 + i * 34, -3, -150 - (i % 2) * 24);
    root.add(pk);
  }

  // 6. OSMONDA PATRUL QILAYOTGAN Mi-24 HUJUM VERTOLYOTI
  const patrolHeli = buildMi24Mesh();
  patrolHeli.position.set(-28, 17, -64);
  patrolHeli.scale.setScalar(0.88);
  root.add(patrolHeli);

  // 7. Sichqoncha 3D Parallax kuzatuvchisi
  let mouseNX = 0;
  let mouseNY = 0;
  let smoothMX = 0;
  let smoothMY = 0;
  const onMouseMove = (e) => {
    mouseNX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    mouseNY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
  };
  window.addEventListener('mousemove', onMouseMove, { passive: true });

  let exhaustTimer = 0;
  let dustTimer = 0;

  return {
    root,
    update(dt, time, particles, camera) {
      // Mi-35M hujum vertolyoti osmon bo'ylab salobatli parvozda
      spinHeliRotors(patrolHeli, dt, 28);
      for (let i = 0; i < menuOps.length; i++) {
        updateSoldierAnimation(menuOps[i].mesh.userData, { dt, speed: 0, aiming: false, idleSeed: i * 1.9 });
      }
      const hx = ((time * 5.2 + 52) % 108) - 54;
      patrolHeli.position.set(hx, 15.8 + Math.sin(time * 0.85) * 0.65, -62 + Math.cos(time * 0.4) * 5.0);
      patrolHeli.rotation.set(0.08, -Math.PI / 2, -0.06);

      // Orqa plandagi tank minorasining sekin patrul burilishi (protsedural + GLB minora!)
      const patrolTurretYaw = Math.sin(time * 0.25) * 0.34;
      if (bgTank.userData?.turret) bgTank.userData.turret.rotation.y = patrolTurretYaw;
      if (bgTank.userData?.glbTurretPivot) bgTank.userData.glbTurretPivot.rotation.y = patrolTurretYaw;

      // Aerodrom qizil mayoq chirog'i miltillashi
      beaconRed.visible = Math.sin(time * 3.4) > -0.2;

      // BTR-80 dvigatelidan yengil issiq tutun (exhaust)
      exhaustTimer -= dt;
      if (exhaustTimer <= 0 && particles) {
        exhaustTimer = 0.16;
        particles.spawnOne({
          pos: new THREE.Vector3(4.6 + (Math.random() - 0.5) * 0.35, 1.55, -12.1 + (Math.random() - 0.5) * 0.35),
          vel: new THREE.Vector3(0.45 + Math.random() * 0.3, 1.05 + Math.random() * 0.45, -0.2),
          life: 2.0 + Math.random() * 0.9,
          size: 0.42 + Math.random() * 0.28,
          grow: 1.15,
          grav: -0.2,
          color: 0x9aa3ad,
        });
      }

      // Quyosh nurlarida uchayotgan oltin chang zarralari
      dustTimer -= dt;
      if (dustTimer <= 0 && particles) {
        dustTimer = 0.08;
        particles.spawnOne({
          pos: new THREE.Vector3(-5 + Math.random() * 14, 0.5 + Math.random() * 4.2, -3 - Math.random() * 15),
          vel: new THREE.Vector3(0.45 + Math.random() * 0.35, (Math.random() - 0.5) * 0.14, 0.1),
          life: 2.5 + Math.random() * 1.4,
          size: 0.028,
          grow: 0,
          grav: 0,
          color: 0xffe2b0,
        });
      }

      // Sichqoncha 3D Parallax + sokin kinokamera suzishi
      smoothMX += (mouseNX - smoothMX) * Math.min(1, dt * 3.2);
      smoothMY += (mouseNY - smoothMY) * Math.min(1, dt * 3.2);

      if (camera) {
        camera.position.set(
          -1.65 + Math.sin(time * 0.16) * 0.55 + smoothMX * 0.75,
          1.62 + Math.sin(time * 0.22) * 0.06 - smoothMY * 0.28,
          -2.2 + Math.cos(time * 0.14) * 0.45
        );
        camera.lookAt(
          2.1 + smoothMX * 0.25,
          1.42 - smoothMY * 0.12,
          -10.2
        );
      }
    },
    dispose() {
      window.removeEventListener('mousemove', onMouseMove);
      scene.remove(root);
      disposeSceneGraph(root);
    },
  };
}
