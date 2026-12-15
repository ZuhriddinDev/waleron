import * as THREE from 'three';
import { pineCrown } from './landscape.js';
import {
  getTerrainHeight,
  getCanyonCenterX,
  getCanyonHalfWidth,
  makeBoxCollider,
} from '../engine/physics.js';
import { pbr } from '../engine/pbr.js';
import { envPBR } from '../env/pbrTextures.js';
import { buildHeightmapTerrain, buildMountainVistaRing } from '../env/terrainBuilder.js';
import {
  buildDetailedWatchtower,
  addExplosiveFuelBarrel,
} from '../env/structuresBuilder.js';

/**
 * WALERON — AAA PBR Relyef, Tog' Qoyalari, Harbiy Inshootlar va InstancedMesh Landshaft Quruvchisi.
 * Barcha sirtlar `src/env/pbrTextures.js` dagi Albedo + Sobel Normal Map + Roughness Map bilan ishlaydi
 * (oddiy bir rangli plastmassa sirtlar butunlay yo'qotilgan!).
 */
export function createMapHelpers(root, colliders, opts = {}) {
  const rockColor = opts.rockColor ?? 0x76736c;
  const cliffColor = opts.cliffColor ?? 0x5c5953;
  const leafColor = opts.leafColor ?? 0x2e462d;

  const rTex = envPBR.mountainRock(2, 2);
  const wTex = envPBR.woodenAmmoCrate(1, 1);
  const cTex = envPBR.militaryConcrete(2, 2);
  const bTex = envPBR.burlapSandbag(1, 1);
  const kTex = envPBR.corrugatedContainer(2, 1);

  const mats = {
    cliff: new THREE.MeshStandardMaterial({
      color: cliffColor,
      map: rTex.map,
      normalMap: rTex.normalMap,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: rTex.roughnessMap,
      roughness: 0.92,
      metalness: 0.03,
    }),
    rock: new THREE.MeshStandardMaterial({
      color: rockColor,
      map: rTex.map,
      normalMap: rTex.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: rTex.roughnessMap,
      roughness: 0.88,
      metalness: 0.04,
    }),
    wood: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: wTex.map,
      normalMap: wTex.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: wTex.roughnessMap,
      roughness: 0.82,
      metalness: 0.08,
    }),
    sandbag: new THREE.MeshStandardMaterial({
      color: 0xa69572,
      map: bTex.map,
      normalMap: bTex.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: bTex.roughnessMap,
      roughness: 0.93,
      metalness: 0.02,
    }),
    concrete: new THREE.MeshStandardMaterial({
      color: 0x8d9399,
      map: cTex.map,
      normalMap: cTex.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: cTex.roughnessMap,
      roughness: 0.86,
      metalness: 0.05,
    }),
    mudbrick: new THREE.MeshStandardMaterial({
      color: 0x8f7b60,
      map: cTex.map,
      normalMap: rTex.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: rTex.roughnessMap,
      roughness: 0.94,
      metalness: 0.02,
    }),
    steel: new THREE.MeshStandardMaterial({
      color: 0x363e48,
      map: kTex.map,
      normalMap: kTex.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: kTex.roughnessMap,
      metalness: 0.78,
      roughness: 0.38,
    }),
    darkIron: new THREE.MeshStandardMaterial({
      color: 0x20252c,
      normalMap: kTex.normalMap,
      normalScale: new THREE.Vector2(0.3, 0.3),
      metalness: 0.85,
      roughness: 0.38,
    }),
    leaf: new THREE.MeshStandardMaterial({
      color: leafColor,
      normalMap: bTex.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.88,
      flatShading: true,
    }),
    barrel: new THREE.MeshStandardMaterial({
      color: 0xb02419,
      normalMap: kTex.normalMap,
      normalScale: new THREE.Vector2(0.25, 0.25),
      roughness: 0.40,
      metalness: 0.58,
    }),
    barrelBand: new THREE.MeshStandardMaterial({
      color: 0xe09f1f,
      normalMap: kTex.normalMap,
      normalScale: new THREE.Vector2(0.2, 0.2),
      roughness: 0.48,
      metalness: 0.38,
    }),
    peak: new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: rTex.map,
      normalMap: rTex.normalMap,
      roughness: 0.93,
      metalness: 0.02,
    }),
  };

  Object.entries(mats).forEach(([k, m]) => {
    pbr.matCache?.set(`maphelper_pbr_${k}_${rockColor}_${cliffColor}`, m);
  });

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
  const sandbagGeo = pbr.geoCache?.get('map_sandbag_geo') || (() => {
    const sg = new THREE.CapsuleGeometry(0.155, 0.48, 4, 8);
    sg.rotateZ(Math.PI / 2);
    sg.scale(1, 0.82, 1.32);
    pbr.geoCache?.set('map_sandbag_geo', sg);
    return sg;
  })();

  const crownGeometry = pineCrown(Boolean(opts.snow));
  const foliage = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.94 });
  pbr.matCache?.set(`maphelper_foliage_${Boolean(opts.snow)}`, foliage);

  const campfires = [];
  const barrels = [];

  function buildTerrainMesh({
    width = 115,
    length = 290,
    zCenter = -115,
    segX = 86,
    segZ = 220,
    groundColor = 0x69604d,
    cliffRise = 2.55,
  }) {
    const mesh = buildHeightmapTerrain(root, {
      width,
      length,
      zCenter,
      segX,
      segZ,
      groundColor,
      cliffRise,
      snow: Boolean(opts.snow),
      partNum: opts.partNum ?? 0,
    });

    _addInstancedGroundDetail(zCenter + length * 0.46, zCenter - length * 0.46);

    if (!root.getObjectByName('waleron_hisor_vista_ring')) {
      buildMountainVistaRing(root, {
        zCenter,
        innerRadius: Math.max(195, length * 0.56, width * 0.76),
        outerRadius: Math.max(310, length * 0.82, width * 0.94),
        partNum: opts.partNum ?? 0,
        snow: Boolean(opts.snow),
      });
    }

    return mesh;
  }

  function _addInstancedGroundDetail(zStart, zEnd) {
    const countRocks = 180;
    const countTufts = 190;
    const rMesh = new THREE.InstancedMesh(rockGeos[0], mats.rock, countRocks);
    const tuftGeo = pbr.geoCache?.get('map_tuft_geo') || (() => {
      const tg = new THREE.ConeGeometry(0.28, 0.56, 5);
      pbr.geoCache?.set('map_tuft_geo', tg);
      return tg;
    })();
    const tMesh = new THREE.InstancedMesh(tuftGeo, mats.leaf, countTufts);
    const d = new THREE.Object3D();

    for (let i = 0; i < countRocks; i++) {
      const z = zStart - (i / countRocks) * (zStart - zEnd);
      const cx = getCanyonCenterX(z);
      const hw = getCanyonHalfWidth(z);
      const side = i % 2 === 0 ? 1 : -1;
      const x = cx + side * (3.6 + (((i * 37) % 100) / 100) * Math.max(2, hw - 3.8));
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
      const side = i % 2 === 0 ? -1 : 1;
      const x = cx + side * (3.2 + (((i * 53) % 100) / 100) * Math.max(2, hw - 3.4));
      const s = 0.55 + ((i * 23) % 8) * 0.10;
      d.position.set(x, getTerrainHeight(x, z) + 0.20 * s, z);
      d.scale.set(s, s * (0.8 + (i % 4) * 0.15), s);
      d.rotation.set(0, i * 0.9, 0);
      d.updateMatrix();
      tMesh.setMatrixAt(i, d.matrix);
    }

    rMesh.instanceMatrix.needsUpdate = true;
    tMesh.instanceMatrix.needsUpdate = true;
    rMesh.receiveShadow = true;
    tMesh.receiveShadow = true;
    root.add(rMesh, tMesh);
  }

  /** InstancedMesh asosida 60 FPS dara qoyalari va etak tosh uyumlari */
  function buildCanyonCliffs(zStart, zEnd, step = 7) {
    const cliffTransforms = [[], [], []];
    const talusTransforms = [];
    let idx = 0;

    for (let z = zStart; z >= zEnd; z -= step) {
      const cx = getCanyonCenterX(z);
      const hw = getCanyonHalfWidth(z);
      for (const side of [-1, 1]) {
        idx++;
        const rx = cx + side * (hw + 4.8 + Math.abs(Math.sin(z * 0.7)) * 2.5);
        const baseH = getTerrainHeight(cx, z);
        const h = 16 + Math.abs(Math.cos(z * 0.62 + side)) * 14;

        cliffTransforms[idx % 3].push({
          px: rx, py: baseH + h * 0.40, pz: z,
          sx: 5.5 + (idx % 3) * 1.15, sy: h * 0.70, sz: 5.9 + (idx % 2) * 1.25,
          rx: 0.08 * side, ry: idx * 0.85, rz: -0.06 * side,
        });

        if (idx % 2 === 0) {
          const tx = cx + side * (hw + 1.05);
          talusTransforms.push({
            px: tx, py: getTerrainHeight(tx, z) + 0.55, pz: z + 1.4,
            sx: 1.95, sy: 1.18, sz: 1.75,
            rx: 0.2, ry: idx * 1.2, rz: 0.15,
          });
        }
      }
    }

    const dummy = new THREE.Object3D();
    cliffTransforms.forEach((list, gIdx) => {
      if (list.length === 0) return;
      const inst = new THREE.InstancedMesh(cliffGeos[gIdx], mats.cliff, list.length);
      inst.castShadow = true;
      inst.receiveShadow = true;
      list.forEach((tr, i) => {
        dummy.position.set(tr.px, tr.py, tr.pz);
        dummy.scale.set(tr.sx, tr.sy, tr.sz);
        dummy.rotation.set(tr.rx, tr.ry, tr.rz);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      root.add(inst);
    });

    if (talusTransforms.length > 0) {
      const tInst = new THREE.InstancedMesh(rockGeos[1], mats.rock, talusTransforms.length);
      tInst.castShadow = true;
      tInst.receiveShadow = true;
      talusTransforms.forEach((tr, i) => {
        dummy.position.set(tr.px, tr.py, tr.pz);
        dummy.scale.set(tr.sx, tr.sy, tr.sz);
        dummy.rotation.set(tr.rx, tr.ry, tr.rz);
        dummy.updateMatrix();
        tInst.setMatrixAt(i, dummy.matrix);
      });
      tInst.instanceMatrix.needsUpdate = true;
      root.add(tInst);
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

  function addCrate(x, z, w = 1.35, h = 1.15, d = 1.35, ry = 0, customY = null) {
    const y = customY !== null ? customY : getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;

    const core = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.wood);
    core.position.y = h / 2;
    core.castShadow = core.receiveShadow = true;
    g.add(core);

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

  function addSandbagWall(x, z, len = 3.4, ry = 0, customY = null) {
    const y = customY !== null ? customY : getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;

    const cols = Math.max(2, Math.round(len / 0.78));
    const totalBags = 4 * cols;
    const inst = new THREE.InstancedMesh(sandbagGeo, mats.sandbag, totalBags);
    inst.castShadow = inst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    let idx = 0;

    for (let row = 0; row < 4; row++) {
      for (let c = 0; c < cols; c++) {
        dummy.position.set(
          (c - (cols - 1) / 2) * 0.76 + (row % 2) * 0.16 - 0.08,
          0.13 + row * 0.24,
          ((c + row) % 2) * 0.02
        );
        dummy.rotation.set(0, ((c * 7 + row * 3) % 5 - 2) * 0.04, 0);
        dummy.updateMatrix();
        inst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    g.add(inst);

    for (const sx of [-len * 0.35, len * 0.35]) {
      const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.08, 6), mats.wood);
      stake.position.set(sx, 0.52, 0.24);
      stake.rotation.x = -0.08;
      g.add(stake);
    }

    root.add(g);
    const w = Math.abs(Math.cos(ry)) * len + Math.abs(Math.sin(ry)) * 0.62;
    const d = Math.abs(Math.sin(ry)) * len + Math.abs(Math.cos(ry)) * 0.62;
    colliders.push(makeBoxCollider(x, y + 0.54, z, w, 1.08, d, 'sandbag'));
    return g;
  }

  function addTree(x, z, scale = 1, solid = true) {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.30 * scale, 2.5 * scale, 7), mats.wood);
    trunk.position.y = 1.25 * scale;
    trunk.castShadow = true;
    g.add(trunk);

    const crown = new THREE.Mesh(crownGeometry, foliage);
    crown.scale.setScalar(scale);
    crown.rotation.y = x * 1.7 + z;
    crown.castShadow = crown.receiveShadow = true;
    g.add(crown);
    root.add(g);
    if (solid) colliders.push(makeBoxCollider(x, y + 1.5, z, 0.65 * scale, 3.0, 0.65 * scale, 'wood'));
  }

  function addCampfire(x, z, intensity = 14) {
    const y = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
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

  function addBarrel(x, z, customY = null) {
    return addExplosiveFuelBarrel(root, colliders, barrels, x, z, customY);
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
    colliders.push(makeBoxCollider(x, y + h / 2, z, w, h, d, 'concrete'));
    return g;
  }

  function addWatchtower(x, z, height = 5.2) {
    const res = buildDetailedWatchtower(root, colliders, x, z, { height });
    return res.deckY;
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
    bBack.castShadow = bBack.receiveShadow = true;
    const bSideL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.9, 7.6), mats.concrete);
    bSideL.position.set(bx - 5.6, by + 1.45, bz);
    bSideL.castShadow = bSideL.receiveShadow = true;
    const bSideR = bSideL.clone();
    bSideR.position.set(bx + 5.6, by + 1.45, bz);
    const bRoof = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.55, 8.5), mats.concrete);
    bRoof.position.set(bx, by + 3.08, bz);
    bRoof.castShadow = bRoof.receiveShadow = true;

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 3.4, 6), mats.steel);
    mast.position.set(bx + 4.5, by + 4.9, bz - 2.4);
    root.add(bWallL, bWallR, lintel, bBack, bSideL, bSideR, bRoof, mast);

    colliders.push(
      makeBoxCollider(bx - 3.6, by + 1.4, bz + 3.5, 4.6, 2.8, 0.85, 'concrete'),
      makeBoxCollider(bx + 3.6, by + 1.4, bz + 3.5, 4.6, 2.8, 0.85, 'concrete'),
      makeBoxCollider(bx, by + 1.5, bz - 3.5, 11.8, 3.0, 0.9, 'concrete'),
      makeBoxCollider(bx - 5.6, by + 1.45, bz, 0.9, 2.9, 7.6, 'concrete'),
      makeBoxCollider(bx + 5.6, by + 1.45, bz, 0.9, 2.9, 7.6, 'concrete'),
      makeBoxCollider(bx, by + 3.08, bz, 12.6, 0.55, 8.5, 'concrete')
    );
    return by;
  }

  function updateCampfires(dt, time, particles) {
    for (const cf of campfires) {
      const flick = 0.85 + Math.sin(time * 13 + cf.phase) * 0.15 + Math.cos(time * 23) * 0.08;
      cf.light.intensity = cf.base * flick;
      cf.flame.scale.set(1, flick, 1);
      if (Math.random() < dt * 9 && particles) {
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
