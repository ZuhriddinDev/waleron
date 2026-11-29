import * as THREE from 'three';
import {
  getTerrainHeight,
  getCanyonCenterX,
  getCanyonHalfWidth,
  makeBoxCollider,
} from '../engine/physics.js';
import { pbr } from '../engine/pbr.js';

/**
 * WALERON UZB — Yuqori detallashgan 3D Relyef, Tog' Qoyalari, Tuproq Yo'l va Harbiy Inshootlar quruvchisi.
 * Vertex-color splatting yordamida g'ildirak izli tog' yo'li, toshloq yonbag'ir va quruq o't qatlami
 * tabiiy uyg'unlashadi; qoyalar esa murakkab singan geologik shakllarga ega.
 */
export function createMapHelpers(root, colliders, opts = {}) {
  const rockColor = opts.rockColor ?? 0x5c6470;
  const cliffColor = opts.cliffColor ?? 0x434b56;
  const leafColor = opts.leafColor ?? 0x23422b;

  const rTex = pbr.rockTextures(2, 2);
  const wTex = pbr.woodTextures(1, 1);
  const cTex = pbr.concreteTextures(2, 2);
  const fTex = pbr.fabricTextures(2, 2);
  const mTex = pbr.gunmetalTextures();

  const mats = {
    cliff: new THREE.MeshStandardMaterial({
      color: cliffColor, map: rTex.map, bumpMap: rTex.bumpMap, bumpScale: 0.22, roughness: 0.90, metalness: 0.04,
    }),
    rock: new THREE.MeshStandardMaterial({
      color: rockColor, map: rTex.map, bumpMap: rTex.bumpMap, bumpScale: 0.16, roughness: 0.86, metalness: 0.05,
    }),
    wood: new THREE.MeshStandardMaterial({
      color: 0x825834, map: wTex.map, roughness: 0.76, metalness: 0.04,
    }),
    sandbag: new THREE.MeshStandardMaterial({
      color: 0x8d8163, bumpMap: fTex.bumpMap, bumpScale: 0.03, roughness: 0.91, metalness: 0.02,
    }),
    concrete: new THREE.MeshStandardMaterial({
      color: 0x6b727e, map: cTex.map, roughness: 0.82, metalness: 0.06,
    }),
    mudbrick: new THREE.MeshStandardMaterial({
      color: 0x7d6a52, bumpMap: rTex.bumpMap, bumpScale: 0.08, roughness: 0.94, metalness: 0.02,
    }),
    steel: new THREE.MeshStandardMaterial({
      color: 0x303844, bumpMap: mTex.bumpMap, bumpScale: 0.015, metalness: 0.84, roughness: 0.32,
    }),
    darkIron: new THREE.MeshStandardMaterial({
      color: 0x1c2026, metalness: 0.88, roughness: 0.36,
    }),
    leaf: new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.86, flatShading: true }),
    barrel: new THREE.MeshStandardMaterial({
      color: 0x9c241b, bumpMap: mTex.bumpMap, bumpScale: 0.01, roughness: 0.40, metalness: 0.58,
    }),
    barrelBand: new THREE.MeshStandardMaterial({
      color: 0xd97706, roughness: 0.48, metalness: 0.45,
    }),
    peak: new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.92, metalness: 0.03,
    }),
  };

  const rockGeos = [
    pbr.getRockGeometry(0, 2),
    pbr.getRockGeometry(1, 2),
    pbr.getRockGeometry(2, 2),
    pbr.getRockGeometry(3, 2),
  ];
  const cliffGeos = [
    pbr.getRockGeometry(4, 2),
    pbr.getRockGeometry(5, 2),
    pbr.getRockGeometry(6, 2),
  ];
  const sandbagGeo = new THREE.CapsuleGeometry(0.155, 0.48, 4, 8);
  sandbagGeo.rotateZ(Math.PI / 2);
  sandbagGeo.scale(1, 0.82, 1.32);

  const campfires = [];
  const barrels = [];

  /**
   * G'ildirak izli tuproq/shag'al yo'l + o'tli qirg'oq + tik qoya yonbag'ri (Vertex-Color Splatted Terrain)
   * hamda uzoq tog' ufqlarini (Atmospheric Depth) birgalikda yaratadi.
   */
  function buildTerrainMesh({
    width = 110,
    length = 290,
    zCenter = -115,
    segX = 84,
    segZ = 220,
    groundColor = 0x5c6256,
    cliffRise = 2.45,
  }) {
    const actualSegX = Math.max(segX, 76);
    const actualSegZ = Math.max(segZ, 210);
    const geo = new THREE.PlaneGeometry(width, length, actualSegX, actualSegZ);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, zCenter);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const baseCol = new THREE.Color(groundColor);
    const roadCol = baseCol.clone().lerp(new THREE.Color(0x8c7f6a), 0.52); // Bosilgan tuproq-shag'al yo'l
    const rutCol = baseCol.clone().lerp(new THREE.Color(0x4b443a), 0.58);  // G'ildirak izi
    const grassCol = baseCol.clone().lerp(new THREE.Color(0x4a593d), 0.45); // Tog' o'ti
    const cliffCol = baseCol.clone().lerp(new THREE.Color(0x3a4048), 0.68); // Tik qoya toshi
    const tmpCol = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const cx = getCanyonCenterX(vz);
      const hw = getCanyonHalfWidth(vz);
      const distCenter = Math.abs(vx - cx);
      const distOut = distCenter - hw;

      let vy = getTerrainHeight(vx, vz);

      // Yo'l markazida nozik g'ildirak izlari (tire ruts: cx ± 1.15m)
      const rutDist = Math.min(Math.abs(vx - (cx - 1.15)), Math.abs(vx - (cx + 1.15)));
      if (distOut < -1.5 && rutDist < 0.55) {
        vy -= (1 - rutDist / 0.55) * 0.045;
      }

      // Dara chetidan tashqarida ko'p qatlamli qirrali tog' yonbag'irlari
      let cliffBlend = 0;
      if (distOut > 0 && cliffRise > 0) {
        const ridge = Math.abs(Math.sin(vz * 0.14 + vx * 0.19)) * 3.4
          + Math.cos(vz * 0.37 - vx * 0.29) * 1.4;
        const stepTerrace = Math.floor(distOut * 0.45) * 0.55;
        vy += Math.min(36, distOut * cliffRise + ridge + stepTerrace);
        cliffBlend = Math.min(1, distOut / 4.5);
      }

      pos.setY(i, vy);

      // Vertex rang aralashtirish: Yo'l -> Qirg'oq o'ti -> Qoya toshi
      if (cliffBlend > 0.05) {
        tmpCol.copy(grassCol).lerp(cliffCol, cliffBlend);
      } else if (distCenter < 3.4) {
        const roadT = 1 - Math.max(0, (distCenter - 1.8) / 1.6);
        tmpCol.copy(grassCol).lerp(roadCol, roadT);
        if (rutDist < 0.55) {
          tmpCol.lerp(rutCol, (1 - rutDist / 0.55) * 0.55);
        }
      } else {
        const noiseMix = 0.5 + 0.5 * Math.sin(vx * 0.35 + vz * 0.28);
        tmpCol.copy(baseCol).lerp(grassCol, noiseMix * 0.75);
      }

      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const gTex = pbr.groundTextures(Math.round(width / 4.5), Math.round(length / 4.5));
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        map: gTex.map,
        bumpMap: gTex.bumpMap,
        roughnessMap: gTex.roughnessMap,
        bumpScale: 0.12,
        roughness: 0.92,
        metalness: 0.03,
      })
    );
    mesh.receiveShadow = true;
    root.add(mesh);

    // Yo'l cheti mayda toshlari va tog' o'tlari (60 FPS InstancedMesh — 2 draw call!)
    _addInstancedGroundDetail(zCenter + length * 0.46, zCenter - length * 0.46);
    // Uzoq tog' tizmalari (Atmospheric Depth)
    _addAtmosphericHorizon(zCenter);

    return mesh;
  }

  function _addInstancedGroundDetail(zStart, zEnd) {
    const countRocks = 180;
    const countTufts = 200;
    const rMesh = new THREE.InstancedMesh(rockGeos[0], mats.rock, countRocks);
    const tuftGeo = new THREE.ConeGeometry(0.28, 0.58, 5);
    const tMesh = new THREE.InstancedMesh(tuftGeo, mats.leaf, countTufts);
    const d = new THREE.Object3D();

    for (let i = 0; i < countRocks; i++) {
      const z = zStart - (i / countRocks) * (zStart - zEnd);
      const cx = getCanyonCenterX(z);
      const hw = getCanyonHalfWidth(z);
      const side = (i % 2 === 0 ? 1 : -1);
      const x = cx + side * (3.6 + ((i * 37) % 100) / 100 * Math.max(2, hw - 3.8));
      const s = 0.16 + ((i * 17) % 9) * 0.045;
      d.position.set(x, getTerrainHeight(x, z) + s * 0.3, z);
      d.scale.set(s * 1.35, s * 0.72, s * 1.1);
      d.rotation.set((i % 3) * 0.2, i * 1.3, 0);
      d.updateMatrix();
      rMesh.setMatrixAt(i, d.matrix);
    }

    for (let i = 0; i < countTufts; i++) {
      const z = zStart - (i / countTufts) * (zStart - zEnd);
      const cx = getCanyonCenterX(z);
      const hw = getCanyonHalfWidth(z);
      const side = (i % 2 === 0 ? -1 : 1);
      const x = cx + side * (3.2 + ((i * 53) % 100) / 100 * Math.max(2, hw - 3.4));
      const s = 0.55 + ((i * 23) % 8) * 0.10;
      d.position.set(x, getTerrainHeight(x, z) + 0.20 * s, z);
      d.scale.set(s, s * (0.8 + (i % 4) * 0.15), s);
      d.rotation.set(0, i * 0.9, 0);
      d.updateMatrix();
      tMesh.setMatrixAt(i, d.matrix);
    }

    rMesh.instanceMatrix.needsUpdate = true;
    tMesh.instanceMatrix.needsUpdate = true;
    root.add(rMesh, tMesh);
  }

  function _addAtmosphericHorizon(zCenter) {
    const ringCount = 22;
    for (let i = 0; i < ringCount; i++) {
      const ang = (i / ringCount) * Math.PI * 2;
      const dist = 235 + (i % 3) * 42;
      const peakGeo = pbr.getMountainPeakGeometry(i % 4);
      const pk = new THREE.Mesh(peakGeo, mats.peak);
      const h = 68 + (i % 4) * 22;
      const rad = 36 + (i % 3) * 12;
      pk.scale.set(rad, h, rad * 0.92);
      pk.position.set(Math.cos(ang) * dist, -6, zCenter + Math.sin(ang) * dist);
      pk.rotation.y = ang + i * 0.5;
      root.add(pk);
    }
  }

  function buildCanyonCliffs(zStart, zEnd, step = 7) {
    let idx = 0;
    for (let z = zStart; z >= zEnd; z -= step) {
      const cx = getCanyonCenterX(z);
      const hw = getCanyonHalfWidth(z);
      for (const side of [-1, 1]) {
        idx++;
        const rx = cx + side * (hw + 4.6 + Math.abs(Math.sin(z * 0.7)) * 2.4);
        const baseH = getTerrainHeight(cx, z);
        const h = 16 + Math.abs(Math.cos(z * 0.62 + side)) * 13;

        const m = new THREE.Mesh(cliffGeos[idx % cliffGeos.length], mats.cliff);
        m.position.set(rx, baseH + h * 0.40, z);
        m.scale.set(5.4 + (idx % 3) * 1.1, h * 0.68, 5.8 + (idx % 2) * 1.2);
        m.rotation.set(0.08 * side, idx * 0.85, -0.06 * side);
        m.castShadow = true;
        m.receiveShadow = true;
        root.add(m);

        // Qoya etagida tabiiy qulab tushgan tosh uyumi (talus)
        if (idx % 2 === 0) {
          const talus = new THREE.Mesh(rockGeos[idx % rockGeos.length], mats.rock);
          const tx = cx + side * (hw + 0.9);
          talus.position.set(tx, getTerrainHeight(tx, z) + 0.55, z + 1.4);
          talus.scale.set(1.9, 1.15, 1.7);
          talus.rotation.set(0.2, idx * 1.2, 0.15);
          talus.castShadow = talus.receiveShadow = true;
          root.add(talus);
        }
      }
    }
  }

  function addBoulder(x, z, sx = 1.8, sy = 1.5, sz = 1.8, solid = true) {
    const y = getTerrainHeight(x, z);
    const vIdx = Math.abs(Math.round(x * 7 + z * 3)) % rockGeos.length;
    const m = new THREE.Mesh(rockGeos[vIdx], mats.rock);
    m.position.set(x, y + sy * 0.46, z);
    m.scale.set(sx * 1.08, sy * 1.02, sz * 1.08);
    m.rotation.set((x % 0.3) * 0.4, x * 0.7 + z * 0.3, (z % 0.3) * 0.3);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
    if (solid) colliders.push(makeBoxCollider(x, y + sy * 0.5, z, sx * 1.42, sy * 1.15, sz * 1.42, 'rock'));
    return m;
  }

  /** Temir burchak qoplamali va taxta reykali harbiy yog'och yashik */
  function addCrate(x, z, w = 1.35, h = 1.15, d = 1.35, ry = 0, customY = null) {
    const y = customY !== null ? customY : getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;

    const core = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.wood);
    core.position.y = h / 2;
    core.castShadow = core.receiveShadow = true;
    g.add(core);

    // Yon taxta ramkalari va metall burchak belbog'lari
    const rimTop = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.09, d + 0.05), mats.wood);
    rimTop.position.y = h - 0.05;
    const rimBot = rimTop.clone();
    rimBot.position.y = 0.05;
    const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.07, h + 0.02, d + 0.06), mats.darkIron);
    strapL.position.set(-w * 0.36, h / 2, 0);
    const strapR = strapL.clone();
    strapR.position.x = w * 0.36;
    g.add(rimTop, rimBot, strapL, strapR);

    root.add(g);
    colliders.push(makeBoxCollider(x, y + h / 2, z, w, h, d, 'wood'));
    return g;
  }

  /** Yostiqsimon yumaloq qoplar va yog'och tirgaklar bilan mustahkamlangan qum qopi istehkomi */
  function addSandbagWall(x, z, len = 3.4, ry = 0, customY = null) {
    const y = customY !== null ? customY : getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;

    const cols = Math.max(2, Math.round(len / 0.78));
    for (let row = 0; row < 4; row++) {
      for (let c = 0; c < cols; c++) {
        const b = new THREE.Mesh(sandbagGeo, mats.sandbag);
        b.position.set(
          (c - (cols - 1) / 2) * 0.76 + (row % 2) * 0.16 - 0.08,
          0.13 + row * 0.24,
          ((c + row) % 2) * 0.02
        );
        b.rotation.y = ((c * 7 + row * 3) % 5 - 2) * 0.04;
        b.castShadow = true;
        b.receiveShadow = true;
        g.add(b);
      }
    }
    // Orqa tomonda yog'och tirgak ustunlar
    for (const sx of [-len * 0.35, len * 0.35]) {
      const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.08, 6), mats.wood);
      stake.position.set(sx, 0.52, 0.24);
      stake.rotation.x = -0.08;
      g.add(stake);
    }

    root.add(g);
    const w = Math.abs(Math.cos(ry)) * len + Math.abs(Math.sin(ry)) * 0.62;
    const d = Math.abs(Math.sin(ry)) * len + Math.abs(Math.cos(ry)) * 0.62;
    colliders.push(makeBoxCollider(x, y + 0.54, z, w, 1.08, d, 'rock'));
    return g;
  }

  /** Tabiiy qatlamli tog' archasi (qiyshiq shoxlar va po'stloqli tana bilan) */
  function addTree(x, z, scale = 1, solid = true) {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.30 * scale, 2.5 * scale, 7), mats.wood);
    trunk.position.y = 1.25 * scale;
    trunk.castShadow = true;
    g.add(trunk);

    for (let i = 0; i < 4; i++) {
      const r = (2.05 - i * 0.38) * scale;
      const h = (2.3 - i * 0.18) * scale;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mats.leaf);
      cone.position.y = (2.2 + i * 1.22) * scale;
      cone.rotation.y = i * 0.85;
      cone.castShadow = cone.receiveShadow = true;
      g.add(cone);
    }
    root.add(g);
    if (solid) colliders.push(makeBoxCollider(x, y + 1.5, z, 0.65 * scale, 3.0, 0.65 * scale, 'wood'));
  }

  function addCampfire(x, z, intensity = 14) {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    // Atrofida tosh halqasi
    for (let s = 0; s < 7; s++) {
      const a = (s / 7) * Math.PI * 2;
      const st = new THREE.Mesh(rockGeos[s % rockGeos.length], mats.rock);
      st.position.set(Math.cos(a) * 0.52, 0.08, Math.sin(a) * 0.52);
      st.scale.set(0.16, 0.12, 0.15);
      g.add(st);
    }
    for (let i = 0; i < 4; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.92, 6), mats.wood);
      log.rotation.z = Math.PI / 2 - 0.18;
      log.rotation.y = (i * Math.PI) / 4;
      log.position.y = 0.10;
      g.add(log);
    }
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.74, 6),
      new THREE.MeshBasicMaterial({ color: 0xff7b22, transparent: true, opacity: 0.92 })
    );
    flame.position.y = 0.44;
    g.add(flame);

    const light = new THREE.PointLight(0xff7a24, intensity, 24);
    light.position.set(x, y + 1.15, z);
    root.add(g, light);
    campfires.push({ pos: new THREE.Vector3(x, y + 0.35, z), flame, light, base: intensity, phase: Math.random() * 6 });
  }

  /** Qovurg'ali 200 litrli harbiy yonilg'i bochkasi */
  function addBarrel(x, z, customY = null) {
    const y = customY !== null ? customY : getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 1.06, 14), mats.barrel);
    body.position.y = 0.53;
    body.castShadow = body.receiveShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.376, 0.376, 0.22, 14), mats.barrelBand);
    band.position.y = 0.53;
    const ribGeo = new THREE.TorusGeometry(0.375, 0.018, 6, 16);
    ribGeo.rotateX(Math.PI / 2);
    const rib1 = new THREE.Mesh(ribGeo, mats.darkIron); rib1.position.y = 0.33;
    const rib2 = new THREE.Mesh(ribGeo, mats.darkIron); rib2.position.y = 0.73;
    const rib3 = new THREE.Mesh(ribGeo, mats.darkIron); rib3.position.y = 1.05;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 8), mats.darkIron);
    cap.position.set(0.16, 1.07, 0.08);

    g.add(body, band, rib1, rib2, rib3, cap);
    root.add(g);

    const col = makeBoxCollider(x, y + 0.53, z, 0.8, 1.06, 0.8, 'barrel');
    colliders.push(col);
    barrels.push({ mesh: g, col, pos: new THREE.Vector3(x, y + 0.6, z), hp: 40, alive: true });
  }

  function addStoneWall(x, z, w, h, d, matType = 'mudbrick') {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats[matType] || mats.mudbrick);
    m.position.y = h / 2;
    m.castShadow = m.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.12, d + 0.08), mats.concrete);
    cap.position.y = h + 0.04;
    g.add(m, cap);
    root.add(g);
    colliders.push(makeBoxCollider(x, y + h / 2, z, w, h, d, 'rock'));
    return g;
  }

  /** X-tirgakli, narvonli va tomli harbiy kuzatuv minorasi */
  function addWatchtower(x, z, height = 5.2) {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    for (const [ox, oz] of [[-1.35, -1.35], [1.35, -1.35], [-1.35, 1.35], [1.35, 1.35]]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, height + 2.3, 0.24), mats.wood);
      post.position.set(ox, (height + 2.3) / 2, oz);
      post.castShadow = true;
      g.add(post);
    }
    // Diagonal X-balkalar
    for (const zSide of [-1.35, 1.35]) {
      const brace1 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 0.12), mats.wood);
      brace1.position.set(0, height * 0.5, zSide);
      brace1.rotation.z = 0.68;
      const brace2 = brace1.clone();
      brace2.rotation.z = -0.68;
      g.add(brace1, brace2);
    }
    // Narvon pog'onalari
    for (let ly = 0.6; ly < height; ly += 0.55) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.06, 0.08), mats.wood);
      rung.position.set(-0.6, ly, 1.38);
      g.add(rung);
    }

    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.26, 3.35), mats.wood);
    deck.position.y = height;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.65, 1.35, 4), mats.steel);
    roof.position.y = height + 2.75;
    roof.rotation.y = Math.PI / 4;

    const railF = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.88, 0.16), mats.wood);
    railF.position.set(0, height + 0.52, 1.54);
    const railB = railF.clone(); railB.position.z = -1.54;
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.88, 3.0), mats.wood);
    railL.position.set(-1.54, height + 0.52, 0);
    const railR = railL.clone(); railR.position.x = 1.54;
    g.add(deck, roof, railF, railB, railL, railR);
    root.add(g);
    colliders.push(makeBoxCollider(x, y + height / 2, z, 2.8, height, 2.8, 'wood'));
    return y + height + 0.14;
  }

  function addBunker(bx, bz) {
    const by = getTerrainHeight(bx, bz);
    const bWallL = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.85, 0.85), mats.concrete);
    bWallL.position.set(bx - 3.6, by + 1.42, bz + 3.5);
    bWallL.castShadow = bWallL.receiveShadow = true;
    const bWallR = bWallL.clone();
    bWallR.position.set(bx + 3.6, by + 1.42, bz + 3.5);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.65, 0.95), mats.concrete);
    lintel.position.set(bx, by + 2.55, bz + 3.5);
    const bBack = new THREE.Mesh(new THREE.BoxGeometry(11.8, 3.0, 0.9), mats.concrete);
    bBack.position.set(bx, by + 1.5, bz - 3.5);
    const bSideL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.9, 7.6), mats.concrete);
    bSideL.position.set(bx - 5.6, by + 1.45, bz);
    const bSideR = bSideL.clone();
    bSideR.position.set(bx + 5.6, by + 1.45, bz);
    const bRoof = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.55, 8.5), mats.concrete);
    bRoof.position.set(bx, by + 3.08, bz);
    bRoof.castShadow = true;

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 3.4, 6), mats.steel);
    mast.position.set(bx + 4.5, by + 4.9, bz - 2.4);
    root.add(bWallL, bWallR, lintel, bBack, bSideL, bSideR, bRoof, mast);

    colliders.push(
      makeBoxCollider(bx - 3.6, by + 1.4, bz + 3.5, 4.6, 2.8, 0.85, 'rock'),
      makeBoxCollider(bx + 3.6, by + 1.4, bz + 3.5, 4.6, 2.8, 0.85, 'rock'),
      makeBoxCollider(bx, by + 1.5, bz - 3.5, 11.8, 3.0, 0.9, 'rock'),
      makeBoxCollider(bx - 5.6, by + 1.45, bz, 0.9, 2.9, 7.6, 'rock'),
      makeBoxCollider(bx + 5.6, by + 1.45, bz, 0.9, 2.9, 7.6, 'rock')
    );
    return by;
  }

  function updateCampfires(dt, time, particles) {
    for (const cf of campfires) {
      const flick = 0.85 + Math.sin(time * 13 + cf.phase) * 0.15 + Math.cos(time * 23) * 0.08;
      cf.light.intensity = cf.base * flick;
      cf.flame.scale.set(1, flick, 1);
      if (Math.random() < dt * 9) {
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
  }

  return {
    mats,
    barrels,
    campfires,
    buildTerrainMesh,
    buildCanyonCliffs,
    addBoulder,
    addCrate,
    addSandbagWall,
    addTree,
    addCampfire,
    addBarrel,
    addStoneWall,
    addWatchtower,
    addBunker,
    updateCampfires,
  };
}
