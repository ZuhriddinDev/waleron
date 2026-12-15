import { fitInterior } from './interior.js';
import { wind } from './livingWorld.js';
import * as THREE from 'three';
import {
  getTerrainHeight,
  getCanyonCenterX,
  getCanyonHalfWidth,
  makeBoxCollider,
} from '../engine/physics.js';
import { pbr } from '../engine/pbr.js';
import { envPBR } from './pbrTextures.js';
import { resolveChapterBiome, buildMountainVistaRing, buildProceduralSkyDome } from './terrainBuilder.js';
import { buildMi24Mesh, spinHeliRotors } from '../entities/helicopter.js';
import { createAmmoCrateVisual } from '../entities/ammoCrate.js';
import { pineCrown } from '../level/landscape.js';

/**
 * WALERON — AAA Harbiy va Taktik Inshootlar, InstancedMesh Tog' Landshafti va Dinamik Atmosfera Quruvchisi
 * (`src/env/structuresBuilder.js`).
 *
 * Barcha inshootlar to'liq AABB kollayder va ballistik raycast okklyuziya (`concrete`, `metal`, `sandbag`, `wood`, `barrel`)
 * bilan ta'minlangan — o'q ham, o'yinchi ham devordan o'tib ketmaydi va o'yinchi qisilib qolmaydi.
 */

const CONTAINER_PALETTE = {
  green: 0x3f5238,
  navy: 0x263a52,
  sand: 0xb0966c,
  rust: 0x7c3328,
};

let _scorchTex = null;
function getScorchDecalTexture() {
  if (_scorchTex) return _scorchTex;
  if (typeof document === 'undefined') {
    _scorchTex = new THREE.DataTexture(new Uint8Array([15, 15, 15, 220]), 1, 1);
    _scorchTex.needsUpdate = true;
    return _scorchTex;
  }
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const rad = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  rad.addColorStop(0, 'rgba(8, 8, 10, 0.94)');
  rad.addColorStop(0.45, 'rgba(18, 16, 15, 0.72)');
  rad.addColorStop(0.78, 'rgba(32, 26, 22, 0.28)');
  rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = rad;
  g.fillRect(0, 0, 128, 128);
  _scorchTex = new THREE.CanvasTexture(c);
  pbr.texCache?.set('env_scorch_decal_tex', _scorchTex);
  return _scorchTex;
}

export function spawnBlastScorchMark(sceneOrRoot, pos, radius = 2.8) {
  if (!sceneOrRoot || !pos) return null;
  const y = getTerrainHeight(pos.x, pos.z) + 0.04;
  const geo = envPBR.getSharedMaterial ? (pbr.geoCache?.get('env_scorch_plane') || (() => {
    const pg = new THREE.PlaneGeometry(1, 1);
    pg.rotateX(-Math.PI / 2);
    pbr.geoCache?.set('env_scorch_plane', pg);
    return pg;
  })()) : new THREE.PlaneGeometry(1, 1);

  const mat = envPBR.getSharedMaterial('scorch_decal_mat', () => new THREE.MeshBasicMaterial({
    map: getScorchDecalTexture(),
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  }));

  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos.x, y, pos.z);
  m.scale.set(radius * 2, 1, radius * 2);
  m.rotation.y = (pos.x * 1.7 + pos.z) % (Math.PI * 2);
  sceneOrRoot.add(m);
  return m;
}

let _beamConeTex = null;
function getSearchlightBeamTexture() {
  if (_beamConeTex) return _beamConeTex;
  if (typeof document === 'undefined') {
    _beamConeTex = new THREE.DataTexture(new Uint8Array([255, 240, 205, 110]), 1, 1);
    _beamConeTex.needsUpdate = true;
    return _beamConeTex;
  }
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255, 244, 218, 0.52)');
  grad.addColorStop(0.55, 'rgba(255, 232, 190, 0.15)');
  grad.addColorStop(1, 'rgba(255, 232, 190, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 128);
  _beamConeTex = new THREE.CanvasTexture(c);
  pbr.texCache?.set('env_searchlight_beam_tex', _beamConeTex);
  return _beamConeTex;
}

function getSharedStructuresMats() {
  const conc = envPBR.militaryConcrete(2, 2);
  const cont = envPBR.corrugatedContainer(2, 1);
  const bag = envPBR.burlapSandbag(1, 1);
  const crate = envPBR.woodenAmmoCrate(1, 1);
  const rock = envPBR.mountainRock(2, 2);
  const road = envPBR.asphaltRoad(2, 8);

  return {
    concrete: envPBR.getSharedMaterial('str_concrete', () => new THREE.MeshStandardMaterial({
      color: 0x8a9096,
      map: conc.map,
      normalMap: conc.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: conc.roughnessMap,
      roughness: 0.88,
      metalness: 0.04,
    })),
    darkConcrete: envPBR.getSharedMaterial('str_dark_concrete', () => new THREE.MeshStandardMaterial({
      color: 0x626870,
      map: conc.map,
      normalMap: conc.normalMap,
      roughnessMap: conc.roughnessMap,
      roughness: 0.90,
      metalness: 0.05,
    })),
    sandbag: envPBR.getSharedMaterial('str_sandbag', () => new THREE.MeshStandardMaterial({
      color: 0xa89774,
      map: bag.map,
      normalMap: bag.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: bag.roughnessMap,
      roughness: 0.93,
      metalness: 0.02,
    })),
    ammoCrate: envPBR.getSharedMaterial('str_ammo_crate', () => new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: crate.map,
      normalMap: crate.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: crate.roughnessMap,
      roughness: 0.82,
      metalness: 0.12,
    })),
    timber: envPBR.getSharedMaterial('str_timber', () => new THREE.MeshStandardMaterial({
      color: 0x7c5a3a,
      map: crate.map,
      normalMap: crate.normalMap,
      roughness: 0.85,
      metalness: 0.04,
    })),
    steel: envPBR.getSharedMaterial('str_steel', () => new THREE.MeshStandardMaterial({
      color: 0x323942,
      normalMap: cont.normalMap,
      normalScale: new THREE.Vector2(0.25, 0.25),
      roughness: 0.44,
      metalness: 0.78,
    })),
    rustedSteel: envPBR.getSharedMaterial('str_rusted_steel', () => new THREE.MeshStandardMaterial({
      color: 0x4f3b31,
      map: cont.map,
      normalMap: cont.normalMap,
      roughnessMap: cont.roughnessMap,
      roughness: 0.78,
      metalness: 0.52,
    })),
    burnedHulk: envPBR.getSharedMaterial('str_burned_hulk', () => new THREE.MeshStandardMaterial({
      color: 0x232224,
      map: conc.map,
      normalMap: conc.normalMap,
      roughness: 0.92,
      metalness: 0.36,
    })),
    camoNet: envPBR.getSharedMaterial('str_camo_net', () => new THREE.MeshStandardMaterial({
      color: 0x4b593c,
      map: bag.map,
      normalMap: bag.normalMap,
      roughness: 0.95,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })),
    redBarrel: envPBR.getSharedMaterial('str_red_barrel', () => new THREE.MeshStandardMaterial({
      color: 0xb3241a,
      normalMap: cont.normalMap,
      normalScale: new THREE.Vector2(0.2, 0.2),
      roughness: 0.42,
      metalness: 0.56,
    })),
    hazardStripe: envPBR.getSharedMaterial('str_hazard_stripe', () => new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.48,
      metalness: 0.32,
    })),
    rock: envPBR.getSharedMaterial('str_rock', () => new THREE.MeshStandardMaterial({
      color: 0x807b73,
      map: rock.map,
      normalMap: rock.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: rock.roughnessMap,
      roughness: 0.90,
      metalness: 0.03,
    })),
    asphalt: envPBR.getSharedMaterial('str_asphalt', () => new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: road.map,
      normalMap: road.normalMap,
      roughnessMap: road.roughnessMap,
      roughness: 0.88,
      metalness: 0.04,
    })),
    container(tone = 'green') {
      const hex = CONTAINER_PALETTE[tone] || CONTAINER_PALETTE.green;
      return envPBR.getSharedMaterial(`str_cont_${tone}`, () => new THREE.MeshStandardMaterial({
        color: hex,
        map: cont.map,
        normalMap: cont.normalMap,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughnessMap: cont.roughnessMap,
        roughness: 0.62,
        metalness: 0.58,
      }));
    },
  };
}

function getSharedSandbagGeo() {
  if (pbr.geoCache?.has('env_sandbag_3d_geo')) return pbr.geoCache.get('env_sandbag_3d_geo');
  const g = new THREE.CapsuleGeometry(0.145, 0.46, 4, 8);
  g.rotateZ(Math.PI / 2);
  g.scale(1, 0.78, 1.28);
  pbr.geoCache?.set('env_sandbag_3d_geo', g);
  return g;
}

// ============================================================================
// 1. KUZATUV MINORASI (Watchtower: 4 ustun, chiqish zinasi, qum qoplari, tom va aylanuvchi projektor!)
// ============================================================================
export function buildDetailedWatchtower(root, colliders, x, z, {
  height = 4.8,
  ry = 0,
  searchlightColor = 0xffe8b0,
  rotatingLights = null,
} = {}) {
  const mats = getSharedStructuresMats();
  const y = getTerrainHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;

  // 4 ta beton poydevor + po'lat ustunlar
  const postSpread = 1.45;
  for (const [ox, oz] of [[-postSpread, -postSpread], [postSpread, -postSpread], [-postSpread, postSpread], [postSpread, postSpread]]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.45, 0.52), mats.concrete);
    foot.position.set(ox, 0.22, oz);
    foot.castShadow = foot.receiveShadow = true;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, height + 2.45, 0.22), mats.steel);
    post.position.set(ox, (height + 2.45) * 0.5, oz);
    post.castShadow = true;
    g.add(foot, post);
  }

  // X-shaklidagi po'lat diagonal mustahkamlagichlar
  for (const sideZ of [-postSpread, postSpread]) {
    for (const dir of [-1, 1]) {
      const br = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.10, 0.10), mats.steel);
      br.position.set(0, height * 0.48, sideZ);
      br.rotation.z = dir * 0.68;
      g.add(br);
    }
  }

  // Yuqori metall/yog'och pol va parapet
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.26, 3.5), mats.timber);
  deck.position.y = height;
  deck.castShadow = deck.receiveShadow = true;
  g.add(deck);

  // Ustida terilgan brezent qum qopchalari (taktik pana!)
  const bagGeo = getSharedSandbagGeo();
  const bagPositions = [];
  for (let row = 0; row < 3; row++) {
    for (let s = -1; s <= 1; s++) {
      bagPositions.push([s * 0.92, height + 0.24 + row * 0.22, -1.52, 0]);
      if (s !== 0) bagPositions.push([s * 0.92, height + 0.24 + row * 0.22, 1.52, 0]);
      bagPositions.push([-1.52, height + 0.24 + row * 0.22, s * 0.92, Math.PI / 2]);
      bagPositions.push([1.52, height + 0.24 + row * 0.22, s * 0.92, Math.PI / 2]);
    }
  }
  const bagInst = new THREE.InstancedMesh(bagGeo, mats.sandbag, bagPositions.length);
  const dummy = new THREE.Object3D();
  bagPositions.forEach(([bx, by, bz, bry], idx) => {
    dummy.position.set(bx, by, bz);
    dummy.rotation.set(0, bry, 0);
    dummy.updateMatrix();
    bagInst.setMatrixAt(idx, dummy.matrix);
  });
  bagInst.castShadow = bagInst.receiveShadow = true;
  g.add(bagInst);

  // Qovurg'ali temir tom soyaboni
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.18, 3.85), mats.container('green'));
  roof.position.y = height + 2.52;
  roof.rotation.x = 0.06;
  roof.castShadow = true;
  g.add(roof);

  // Chiqish zinasi (har bir pog'ona <= 0.42m balandlikda — o'yinchi bemalol yuqoriga chiqa oladi!)
  const cosR = Math.cos(ry);
  const sinR = Math.sin(ry);
  const toWorld = (lx, lz) => [x + lx * cosR + lz * sinR, z - lx * sinR + lz * cosR];

  const steps = Math.max(6, Math.ceil(height / 0.40));
  const stairLen = 3.8;
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    const sy = t * height;
    const sz = 1.65 + (1 - t) * stairLen;
    const tread = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.10, 0.42), mats.timber);
    tread.position.set(0, sy, sz);
    tread.castShadow = true;
    g.add(tread);

    const [wx, wz] = toWorld(0, sz);
    colliders.push(makeBoxCollider(wx, y + sy * 0.5, wz, 1.15, sy, 0.52, 'wood'));
  }

  // Pol va qum qoplari kollayderlari
  colliders.push(makeBoxCollider(x, y + height - 0.12, z, 3.4, 0.28, 3.4, 'wood'));
  const [fWx, fWz] = toWorld(0, -1.52);
  colliders.push(makeBoxCollider(fWx, y + height + 0.42, fWz, 3.2, 0.84, 0.55, 'sandbag'));

  // Aylanuvchi / otib o'chirsa bo'ladigan taktik projektor
  const searchPivot = new THREE.Group();
  searchPivot.position.set(0, height + 0.98, -1.55);
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.36, 10), mats.steel);
  housing.rotation.x = Math.PI / 2;
  const lensMat = new THREE.MeshBasicMaterial({ color: searchlightColor });
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.17, 10), lensMat);
  lens.position.z = -0.19;
  lens.rotation.y = Math.PI;

  const coneMat = new THREE.MeshBasicMaterial({
    map: getSearchlightBeamTexture(),
    color: searchlightColor,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(2.8, 13.5, 12, 1, true), coneMat);
  beam.rotation.x = Math.PI / 2 - 0.36;
  beam.position.set(0, -2.3, -6.2);
  searchPivot.add(housing, lens, beam);
  g.add(searchPivot);

  const [lWx, lWz] = toWorld(0, -1.55);
  const lampCol = makeBoxCollider(lWx, y + height + 0.98, lWz, 0.55, 0.55, 0.55, 'glass');
  lampCol.noSolid = true;
  const lightEntry = {
    pivot: searchPivot,
    alive: true,
    phase: (x * 0.3 + z * 0.17),
    baseYaw: 0,
  };
  lampCol.shootableLight = {
    alive: true,
    shatter() {
      if (!this.alive) return false;
      this.alive = false;
      lightEntry.alive = false;
      lensMat.color.setHex(0x181c22);
      beam.visible = false;
      lampCol.noShoot = true;
      return true;
    },
  };
  colliders.push(lampCol);
  if (Array.isArray(rotatingLights)) rotatingLights.push(lightEntry);

  root.add(g);
  return { group: g, deckY: y + height + 0.14 };
}

// ============================================================================
// 2. QUM QOPCHALI BLINDAJ VA BLOKPOSTLAR (Sandbag Bunker: 3D qoplar + kamuflyaj to'ri + o'q qutilari)
// ============================================================================
export function buildSandbagBunker(root, colliders, x, z, ry = 0) {
  const mats = getSharedStructuresMats();
  const y = getTerrainHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;

  const bagGeo = getSharedSandbagGeo();
  const placements = [];

  // Old devor (o'rtasida otish tirqishi — embrasure bilan!) va 2 yon qanot
  for (let row = 0; row < 5; row++) {
    for (let c = -2; c <= 2; c++) {
      if (row >= 3 && c === 0) continue; // Markaziy otish darchasi!
      placements.push([c * 0.78 + (row % 2) * 0.12, 0.13 + row * 0.22, -1.35, 0]);
    }
    for (let s = -1; s <= 1; s++) {
      placements.push([-2.15, 0.13 + row * 0.22, s * 0.76, Math.PI / 2]);
      placements.push([2.15, 0.13 + row * 0.22, s * 0.76, Math.PI / 2]);
    }
  }

  const inst = new THREE.InstancedMesh(bagGeo, mats.sandbag, placements.length);
  const d = new THREE.Object3D();
  placements.forEach(([bx, by, bz, bry], i) => {
    d.position.set(bx, by, bz);
    d.rotation.set(0, bry + ((i % 3) - 1) * 0.03, 0);
    d.updateMatrix();
    inst.setMatrixAt(i, d.matrix);
  });
  inst.castShadow = inst.receiveShadow = true;
  g.add(inst);

  // Yog'och tirgak ustunlar va ustki osma kamuflyaj to'ri
  for (const [px, pz] of [[-2.05, -1.25], [2.05, -1.25], [-2.05, 1.25], [2.05, 1.25]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 2.35, 7), mats.timber);
    post.position.set(px, 1.17, pz);
    post.castShadow = true;
    g.add(post);
  }
  const netGeo = new THREE.PlaneGeometry(4.6, 3.1, 6, 4);
  netGeo.rotateX(-Math.PI / 2);
  const nPos = netGeo.attributes.position;
  for (let i = 0; i < nPos.count; i++) {
    const nx = nPos.getX(i), nz = nPos.getZ(i);
    nPos.setY(i, -0.14 * Math.cos((nx / 2.3) * Math.PI * 0.5) * Math.cos((nz / 1.55) * Math.PI * 0.5));
  }
  netGeo.computeVertexNormals();
  const net = new THREE.Mesh(netGeo, mats.camoNet);
  net.position.y = 2.34;
  net.castShadow = true;
  g.add(net);

  // Ichidagi haqiqiy 3D GLB o'q-dori qutilari (`ammo_crate.glb`)
  const crate1 = createAmmoCrateVisual(1.02);
  crate1.position.set(-1.15, 0, 0.35);
  crate1.rotation.y = 0.18;
  const crate2 = createAmmoCrateVisual(0.88);
  crate2.position.set(1.18, 0, 0.42);
  crate2.rotation.y = -0.22;
  g.add(crate1, crate2);

  // Aniq kollayderlar (orqasi ochiq — ichiga kirib otish mumkin!)
  const cosR = Math.cos(ry), sinR = Math.sin(ry);
  const toW = (lx, lz) => [x + lx * cosR + lz * sinR, z - lx * sinR + lz * cosR];
  const [fx, fz] = toW(0, -1.35);
  const [lx, lz] = toW(-2.15, 0);
  const [rx, rz] = toW(2.15, 0);
  const fw = Math.abs(cosR) * 4.2 + Math.abs(sinR) * 0.65;
  const fd = Math.abs(sinR) * 4.2 + Math.abs(cosR) * 0.65;
  const sw = Math.abs(cosR) * 0.65 + Math.abs(sinR) * 2.5;
  const sd = Math.abs(sinR) * 0.65 + Math.abs(cosR) * 2.5;

  colliders.push(
    makeBoxCollider(fx, y + 0.52, fz, fw, 1.04, fd, 'sandbag'),
    makeBoxCollider(lx, y + 0.55, lz, sw, 1.10, sd, 'sandbag'),
    makeBoxCollider(rx, y + 0.55, rz, sw, 1.10, sd, 'sandbag')
  );

  root.add(g);
  return g;
}

// ============================================================================
// 3. ICHIGA KIRIB JANG QILINADIGAN BETON HARBIY BINOLAR VA KARTEL OMBORLARI
//    (Eshik zinalari, ochiq otish derazalari, tom parapeti va ichki ustunlar/qutilar!)
// ============================================================================
export function buildEnterableMilitaryBuilding(root, colliders, x, z, {
  w = 9.4,
  d = 7.8,
  h = 3.6,
  doorSide = 1, // +1 (+Z tomonda eshik) yoki -1 (-Z tomonda eshik)
} = {}) {
  const mats = getSharedStructuresMats();
  const y = getTerrainHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const wallT = 0.34;
  const floorH = 0.24;

  // Beton poydevor va kirish zinalari (balandlik qadami 0.24m <= 0.54m — silliq chiqiladi!)
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, floorH, d + 0.3), mats.darkConcrete);
  slab.position.y = floorH * 0.5;
  slab.receiveShadow = true;
  g.add(slab);
  colliders.push(makeBoxCollider(x, y + floorH * 0.5, z, w + 0.3, floorH, d + 0.3, 'concrete'));

  const stepZ = doorSide * (d * 0.5 + 0.42);
  const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.68), mats.darkConcrete);
  stepMesh.position.set(0, 0.07, stepZ);
  stepMesh.receiveShadow = true;
  g.add(stepMesh);

  const wallStart = colliders.length;
  const addWallPiece = (lx, ly, lz, bw, bh, bd, mat = mats.concrete, tag = 'concrete') => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
    m.position.set(lx, ly, lz);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    colliders.push(makeBoxCollider(x + lx, y + ly, z + lz, bw, bh, bd, tag));
    return m;
  };

  // Eshikli old devor (o'rtada 2.3m keng eshik + ikki yonida otish mumkin bo'lgan romli derazalar!)
  const frontZ = doorSide * (d * 0.5 - wallT * 0.5);
  const backZ = -frontZ;
  const doorW = 2.3;
  const sideSpan = (w - doorW) * 0.5; // Har ikki qanot kengligi

  for (const sx of [-1, 1]) {
    const cxWing = sx * (doorW * 0.5 + sideSpan * 0.5);
    // Deraza osti beton devor (1.05m balandlikdagi pana!)
    addWallPiece(cxWing, floorH + 0.52, frontZ, sideSpan, 1.04, wallT);
    // Deraza usti peremichka
    addWallPiece(cxWing, floorH + 2.75, frontZ, sideSpan, h - 2.30, wallT);
    // Yon ustunlar (deraza ochig'ini hosil qiladi)
    addWallPiece(sx * (w * 0.5 - 0.45), floorH + 1.62, frontZ, 0.90, 1.18, wallT);
    addWallPiece(sx * (doorW * 0.5 + 0.35), floorH + 1.62, frontZ, 0.70, 1.18, wallT);

    // Temir deraza romi (faqat vizual chiziq, o'q deraza ochig'idan bemalol o'tadi!)
    const frame = new THREE.Mesh(new THREE.BoxGeometry(sideSpan - 1.55, 0.06, wallT + 0.06), mats.steel);
    frame.position.set(cxWing - sx * 0.05, floorH + 1.06, frontZ);
    g.add(frame);
  }
  // Eshik tepasi linteli va temir romi
  addWallPiece(0, floorH + 2.95, frontZ, doorW + 0.2, h - 2.70, wallT);
  const doorFrameTop = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.16, 0.10, wallT + 0.08), mats.steel);
  doorFrameTop.position.set(0, floorH + 2.58, frontZ);
  g.add(doorFrameTop);

  // Orqa devor (markaziy keng deraza bilan — binoning narigi tomoniga ham o'q otish mumkin!)
  addWallPiece(0, floorH + 0.54, backZ, w, 1.08, wallT);
  addWallPiece(0, floorH + 2.80, backZ, w, h - 2.40, wallT);
  addWallPiece(-w * 0.34, floorH + 1.66, backZ, w * 0.32, 1.18, wallT);
  addWallPiece(w * 0.34, floorH + 1.66, backZ, w * 0.32, 1.18, wallT);

  // Chap va o'ng devorlar (otish tirqishli derazalar bilan)
  for (const sx of [-1, 1]) {
    const wxSide = sx * (w * 0.5 - wallT * 0.5);
    addWallPiece(wxSide, floorH + 0.54, 0, wallT, 1.08, d - wallT * 2);
    addWallPiece(wxSide, floorH + 2.80, 0, wallT, h - 2.40, d - wallT * 2);
    addWallPiece(wxSide, floorH + 1.66, -d * 0.30, wallT, 1.18, d * 0.32);
    addWallPiece(wxSide, floorH + 1.66, d * 0.30, wallT, 1.18, d * 0.32);
  }

  // Tom plitasi va parapetlar
  addWallPiece(0, floorH + h + 0.16, 0, w + 0.36, 0.32, d + 0.36, mats.darkConcrete);
  colliders.at(-1).roof = true;
  const parH = 0.42;
  for (const sz of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(w + 0.42, parH, 0.22), mats.concrete);
    p.position.set(0, floorH + h + 0.32 + parH * 0.5, sz * (d * 0.5 + 0.06));
    p.castShadow = true;
    g.add(p);
  }
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.22, parH, d + 0.2), mats.concrete);
    p.position.set(sx * (w * 0.5 + 0.06), floorH + h + 0.32 + parH * 0.5, 0);
    p.castShadow = true;
    g.add(p);
  }

  // Bino ichidagi taktik ustunlar va harbiy o'q-dori yashiklari (CQB pana!)
  addWallPiece(-w * 0.24, floorH + h * 0.5, -d * 0.12, 0.44, h, 0.44, mats.darkConcrete, 'concrete');
  addWallPiece(w * 0.24, floorH + h * 0.5, d * 0.12, 0.44, h, 0.44, mats.darkConcrete, 'concrete');
  const crate = addWallPiece(w * 0.22, floorH + 0.46, -d * 0.22, 1.15, 0.92, 0.85, mats.ammoCrate, 'wood');
  fitInterior(g, colliders, colliders.slice(wallStart), crate, doorW, frontZ, floorH, mats);

  root.add(g);
  return g;
}

// ============================================================================
// 4. HARBIY YUK KONTEYNERLARI (Yopiq hamda eshiklari ochiq — ichidan yugurib o'tiladigan!)
// ============================================================================
export function buildCargoContainer(root, colliders, x, z, {
  ry = 0,
  tone = 'green', // 'green' | 'navy' | 'sand' | 'rust'
  openWalkthrough = false,
  customY = null,
} = {}) {
  const mats = getSharedStructuresMats();
  const cMat = mats.container(tone);
  const y = customY !== null ? customY : getTerrainHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;

  const W = 2.48;
  const H = 2.62;
  const L = 6.06;

  if (!openWalkthrough) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, L), cMat);
    body.position.y = H * 0.5;
    body.castShadow = body.receiveShadow = true;
    g.add(body);

    // Burchak ramkalari va eshik qulf trubalari
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, H + 0.04, 0.14), mats.steel);
        post.position.set(sx * (W * 0.5 - 0.04), H * 0.5, sz * (L * 0.5 - 0.04));
        g.add(post);
      }
      const lockBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, H - 0.2, 6), mats.steel);
      lockBar.position.set(sx * 0.38, H * 0.5, L * 0.5 + 0.02);
      g.add(lockBar);
    }

    const wAabb = Math.abs(Math.cos(ry)) * W + Math.abs(Math.sin(ry)) * L;
    const dAabb = Math.abs(Math.sin(ry)) * W + Math.abs(Math.cos(ry)) * L;
    colliders.push(makeBoxCollider(x, y + H * 0.5, z, wAabb, H, dAabb, 'metal'));
  } else {
    // OCHIQ ESHIKLI KONTEYNER: 2 yon devor + pol + tom + ochib qo'yilgan eshik tabaqalari!
    const wallT = 0.14;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.14, L), mats.timber);
    floor.position.y = 0.07;
    floor.receiveShadow = true;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 0.06, 0.14, L), cMat);
    roof.position.y = H - 0.07;
    roof.castShadow = true;
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(wallT, H, L), cMat);
    sideL.position.set(-W * 0.5 + wallT * 0.5, H * 0.5, 0);
    sideL.castShadow = sideL.receiveShadow = true;
    const sideR = sideL.clone();
    sideR.position.x = W * 0.5 - wallT * 0.5;
    g.add(floor, roof, sideL, sideR);

    // Yarim ochilgan po'lat eshiklar
    for (const sx of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(W * 0.48, H - 0.16, 0.08), cMat);
      leaf.position.set(sx * (W * 0.5 + 0.22), H * 0.5, L * 0.5 + 0.44);
      leaf.rotation.y = sx * 1.15;
      leaf.castShadow = true;
      g.add(leaf);
    }

    const cosR = Math.cos(ry), sinR = Math.sin(ry);
    const toW = (lx, lz) => [x + lx * cosR + lz * sinR, z - lx * sinR + lz * cosR];
    for (const sx of [-1, 1]) {
      const [wx, wz] = toW(sx * (W * 0.5 - wallT * 0.5), 0);
      const cw = Math.abs(cosR) * wallT + Math.abs(sinR) * L;
      const cd = Math.abs(sinR) * wallT + Math.abs(cosR) * L;
      colliders.push(makeBoxCollider(wx, y + H * 0.5, wz, cw, H, cd, 'metal'));
    }
    const roofW = Math.abs(cosR) * W + Math.abs(sinR) * L;
    const roofD = Math.abs(sinR) * W + Math.abs(cosR) * L;
    colliders.push(makeBoxCollider(x, y + H - 0.07, z, roofW, 0.16, roofD, 'metal'));
  }

  root.add(g);
  return g;
}

// ============================================================================
// 5. YO'L TO'SIQLARI (Jersey Barrier, Czech Hedgehog) VA YONIB KETGAN HARBIY TEXNIKA QOLDIQLARI
// ============================================================================
export function addJerseyBarrier(root, colliders, x, z, ry = 0) {
  const mats = getSharedStructuresMats();
  const y = getTerrainHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.34, 0.68), mats.concrete);
  base.position.y = 0.17;
  const upper = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.66, 0.36), mats.concrete);
  upper.position.y = 0.66;
  base.castShadow = base.receiveShadow = true;
  upper.castShadow = upper.receiveShadow = true;
  g.add(base, upper);
  root.add(g);

  const cw = Math.abs(Math.cos(ry)) * 2.6 + Math.abs(Math.sin(ry)) * 0.68;
  const cd = Math.abs(Math.sin(ry)) * 2.6 + Math.abs(Math.cos(ry)) * 0.68;
  colliders.push(makeBoxCollider(x, y + 0.50, z, cw, 1.0, cd, 'concrete'));
  return g;
}

export function addCzechHedgehog(root, colliders, x, z, ry = 0) {
  const mats = getSharedStructuresMats();
  const y = getTerrainHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y + 0.58, z);
  g.rotation.y = ry;

  const beamGeo = pbr.geoCache?.get('env_hh_beam') || (() => {
    const bg = new THREE.BoxGeometry(0.13, 1.65, 0.13);
    pbr.geoCache?.set('env_hh_beam', bg);
    return bg;
  })();

  const b1 = new THREE.Mesh(beamGeo, mats.rustedSteel); b1.rotation.set(0.62, 0, 0.62);
  const b2 = new THREE.Mesh(beamGeo, mats.rustedSteel); b2.rotation.set(-0.62, 0, 0.62);
  const b3 = new THREE.Mesh(beamGeo, mats.rustedSteel); b3.rotation.set(0, 0.62, -0.78);
  b1.castShadow = b2.castShadow = b3.castShadow = true;
  g.add(b1, b2, b3);
  root.add(g);

  colliders.push(makeBoxCollider(x, y + 0.56, z, 1.2, 1.12, 1.2, 'metal'));
  return g;
}

export function buildBurnedVehicleWreck(root, colliders, x, z, {
  ry = 0.35,
  withFireLight = true,
  fireSources = null,
} = {}) {
  const mats = getSharedStructuresMats();
  const y = getTerrainHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.set(0.03, ry, -0.05); // Zarbadan qiyshaygan harbiy yuk mashinasi / BTR qoldig'i

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.85, 5.4), mats.burnedHulk);
  chassis.position.y = 0.68;
  chassis.castShadow = chassis.receiveShadow = true;

  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.92, 1.75), mats.rustedSteel);
  cab.position.set(0, 1.52, -1.55);
  cab.rotation.z = 0.06;
  cab.castShadow = true;

  const cargoRibs = new THREE.Group();
  for (const rz of [-0.2, 0.9, 2.0]) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.04, 6, 12, Math.PI), mats.rustedSteel);
    arch.position.set(0, 1.12, rz);
    cargoRibs.add(arch);
  }

  const wheelGeo = pbr.geoCache?.get('env_wreck_wheel') || (() => {
    const wg = new THREE.CylinderGeometry(0.46, 0.46, 0.32, 10);
    wg.rotateZ(Math.PI / 2);
    pbr.geoCache?.set('env_wreck_wheel', wg);
    return wg;
  })();
  for (const [wx, wz, tilt] of [[-1.18, -1.65, 0.14], [1.18, -1.65, -0.08], [-1.18, 0.6, -0.1], [1.18, 0.6, 0.18], [-1.18, 1.95, 0.05], [1.18, 1.95, -0.22]]) {
    const w = new THREE.Mesh(wheelGeo, mats.burnedHulk);
    w.position.set(wx, 0.44, wz);
    w.rotation.z = tilt;
    g.add(w);
  }

  const emberCore = new THREE.Mesh(
    new THREE.ConeGeometry(0.38, 0.72, 6),
    new THREE.MeshBasicMaterial({ color: 0xff6b1a, transparent: true, opacity: 0.88 })
  );
  emberCore.position.set(0.15, 1.25, -1.2);
  g.add(chassis, cab, cargoRibs, emberCore);

  spawnBlastScorchMark(root, new THREE.Vector3(x, y, z), 3.4);

  let fireLight = null;
  if (withFireLight) {
    fireLight = new THREE.PointLight(0xff6e1f, 11.5, 20);
    fireLight.position.set(x, y + 1.85, z - 0.8);
    root.add(fireLight);
  }

  if (Array.isArray(fireSources)) {
    fireSources.push({
      pos: new THREE.Vector3(x, y + 1.35, z - 0.8),
      flame: emberCore,
      light: fireLight,
      baseIntensity: 11.5,
      phase: Math.abs(x + z) % 6.28,
    });
  }

  const cw = Math.abs(Math.cos(ry)) * 2.4 + Math.abs(Math.sin(ry)) * 5.4;
  const cd = Math.abs(Math.sin(ry)) * 2.4 + Math.abs(Math.cos(ry)) * 5.4;
  colliders.push(makeBoxCollider(x, y + 1.05, z, cw, 2.05, cd, 'metal'));

  root.add(g);
  return g;
}

// ============================================================================
// 6. INTERAKTIV PORTLOVCHI QIZIL YONILG'I BOCHKALARI
// ============================================================================
export function addExplosiveFuelBarrel(root, colliders, barrels, x, z, customY = null) {
  const mats = getSharedStructuresMats();
  const y = customY !== null ? customY : getTerrainHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const bodyGeo = pbr.geoCache?.get('env_barrel_cyl') || (() => {
    const bg = new THREE.CylinderGeometry(0.36, 0.36, 1.04, 14);
    pbr.geoCache?.set('env_barrel_cyl', bg);
    return bg;
  })();
  const bandGeo = pbr.geoCache?.get('env_barrel_band') || (() => {
    const bg = new THREE.CylinderGeometry(0.366, 0.366, 0.20, 14);
    pbr.geoCache?.set('env_barrel_band', bg);
    return bg;
  })();
  const ribGeo = pbr.geoCache?.get('env_barrel_rib') || (() => {
    const rg = new THREE.TorusGeometry(0.365, 0.016, 6, 16);
    rg.rotateX(Math.PI / 2);
    pbr.geoCache?.set('env_barrel_rib', rg);
    return rg;
  })();

  const body = new THREE.Mesh(bodyGeo, mats.redBarrel);
  body.position.y = 0.52;
  body.castShadow = body.receiveShadow = true;
  const band = new THREE.Mesh(bandGeo, mats.hazardStripe);
  band.position.y = 0.52;
  const r1 = new THREE.Mesh(ribGeo, mats.steel); r1.position.y = 0.32;
  const r2 = new THREE.Mesh(ribGeo, mats.steel); r2.position.y = 0.72;
  const r3 = new THREE.Mesh(ribGeo, mats.steel); r3.position.y = 1.03;
  g.add(body, band, r1, r2, r3);
  root.add(g);

  const col = makeBoxCollider(x, y + 0.52, z, 0.78, 1.04, 0.78, 'barrel');
  colliders.push(col);
  const entry = {
    mesh: g,
    col,
    pos: new THREE.Vector3(x, y + 0.58, z),
    hp: 38,
    alive: true,
  };
  if (Array.isArray(barrels)) barrels.push(entry);
  return entry;
}

// ============================================================================
// 7. INSTANCED TOG' LANDSHAFTI (Qoyalar, Markaziy Osiyo quruq butalari, shamolda tebranuvchi archalar,
//    elektr ustunlari va osilib turgan simlar — 60 FPS InstancedMesh!)
// ============================================================================
export function buildInstancedMountainLandscape(root, colliders, {
  zStart = 20,
  zEnd = -240,
  partNum = 0,
  snow = false,
  quality = 'HIGH',
} = {}) {
  const isIndoor = partNum === 4 || partNum === 8 || partNum === 10;
  if (isIndoor) return { update() {} };

  const mats = getSharedStructuresMats();
  const group = new THREE.Group();
  group.name = 'waleron_instanced_mountain_landscape';

  const densityMul = quality === 'LOW' ? 0.45 : quality === 'MEDIUM' ? 0.75 : 1.0;
  const span = Math.max(40, Math.abs(zStart - zEnd));

  // A) 3 xil geologik shakldagi tosh va qoya bo'laklari (InstancedMesh!)
  const rockVariants = [
    pbr.getRockGeometry(0, 2),
    pbr.getRockGeometry(1, 2),
    pbr.getRockGeometry(2, 2),
  ];
  const perVariantCount = Math.max(18, Math.round(42 * densityMul));
  const dummy = new THREE.Object3D();

  rockVariants.forEach((rGeo, vIdx) => {
    const inst = new THREE.InstancedMesh(rGeo, mats.rock, perVariantCount);
    inst.castShadow = quality !== 'LOW';
    inst.receiveShadow = true;

    for (let i = 0; i < perVariantCount; i++) {
      const k = (i + vIdx * 0.33) / perVariantCount;
      const z = zStart - k * span;
      const cx = getCanyonCenterX(z);
      const hw = getCanyonHalfWidth(z);
      const side = ((i + vIdx) % 2 === 0 ? 1 : -1);
      const outRatio = 0.38 + (((i * 41 + vIdx * 19) % 100) / 100) * 0.72;
      const x = cx + side * Math.max(4.4, hw * outRatio);
      const y = getTerrainHeight(x, z);

      const isBoulder = i % 7 === 0 && outRatio < 0.88;
      const sx = isBoulder ? 1.35 + (i % 3) * 0.35 : 0.24 + (i % 5) * 0.11;
      const sy = isBoulder ? 1.05 + (i % 2) * 0.30 : sx * 0.68;
      const sz = isBoulder ? 1.28 + (i % 3) * 0.32 : sx * 0.92;

      dummy.position.set(x, y + sy * 0.36, z);
      dummy.rotation.set((i % 4) * 0.18, i * 1.37 + vIdx, (i % 3) * 0.14);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      if (isBoulder) {
        colliders.push(makeBoxCollider(x, y + sy * 0.45, z, sx * 1.25, sy * 1.05, sz * 1.25, 'rock'));
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  });

  // B) Markaziy Osiyo quruq tog' butalari va shamolda yengil tebranuvchi tog' archalari (InstancedMesh!)
  const shrubCount = Math.max(24, Math.round(68 * densityMul));
  const pineCount = Math.max(12, Math.round(30 * densityMul));

  const shrubGeo = pbr.geoCache?.get('env_shrub_geo') || (() => {
    const sg = new THREE.DodecahedronGeometry(0.48, 1);
    sg.scale(1.25, 0.72, 1.15);
    pbr.geoCache?.set('env_shrub_geo', sg);
    return sg;
  })();
  const shrubMat = envPBR.getSharedMaterial(snow ? 'str_shrub_snow' : 'str_shrub_dry', () => new THREE.MeshStandardMaterial({
    color: snow ? 0x7e8d88 : 0x5c633f,
    roughness: 0.94,
    flatShading: true,
  }));
  const shrubInst = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubCount);
  shrubInst.receiveShadow = true;

  for (let i = 0; i < shrubCount; i++) {
    const z = zStart - (i / shrubCount) * span;
    const cx = getCanyonCenterX(z);
    const hw = getCanyonHalfWidth(z);
    const side = i % 2 === 0 ? -1 : 1;
    const x = cx + side * (4.2 + (((i * 59) % 100) / 100) * Math.max(2.5, hw - 4.0));
    const s = 0.55 + (i % 5) * 0.16;
    dummy.position.set(x, getTerrainHeight(x, z) + 0.24 * s, z);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.scale.set(s, s * 0.85, s);
    dummy.updateMatrix();
    shrubInst.setMatrixAt(i, dummy.matrix);
  }
  shrubInst.instanceMatrix.needsUpdate = true;
  group.add(shrubInst);

  const crownGeo = pineCrown(Boolean(snow || partNum === 3));
  const pineMat = envPBR.getSharedMaterial(snow ? 'str_pine_snow' : 'str_pine_grn', () => new THREE.MeshStandardMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.92,
  }));
  const trunkGeo = pbr.geoCache?.get('env_pine_trunk') || (() => {
    const tg = new THREE.CylinderGeometry(0.13, 0.26, 2.4, 6);
    tg.translate(0, 1.2, 0);
    pbr.geoCache?.set('env_pine_trunk', tg);
    return tg;
  })();

  const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.timber, pineCount);
  const crownInst = new THREE.InstancedMesh(crownGeo, pineMat, pineCount);
  crownInst.castShadow = quality !== 'LOW';
  crownInst.receiveShadow = true;

  const swayTrees = [];
  for (let i = 0; i < pineCount; i++) {
    const z = zStart - ((i + 0.5) / pineCount) * span;
    const cx = getCanyonCenterX(z);
    const hw = getCanyonHalfWidth(z);
    const side = i % 2 === 0 ? 1 : -1;
    const x = cx + side * (hw * 0.72 + (i % 4) * 1.35);
    const y = getTerrainHeight(x, z);
    const sc = 0.85 + (i % 4) * 0.18;
    const ry = i * 1.9;

    dummy.position.set(x, y, z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);
    crownInst.setMatrixAt(i, dummy.matrix);
    swayTrees.push({ x, y, z, sc, ry, phase: i * 0.85 });
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  group.add(trunkInst, crownInst);

  // C) Yo'l bo'yidagi harbiy aloqa/elektr ustunlari va osilib turgan simlar (catenary cables!)
  const poleSpacing = 34;
  const poleCount = Math.min(10, Math.max(3, Math.floor(span / poleSpacing)));
  const polePositions = [];
  const poleGeo = pbr.geoCache?.get('env_util_pole') || (() => {
    const pg = new THREE.CylinderGeometry(0.085, 0.125, 6.8, 7);
    pg.translate(0, 3.4, 0);
    pbr.geoCache?.set('env_util_pole', pg);
    return pg;
  })();
  const crossGeo = pbr.geoCache?.get('env_util_cross') || (() => {
    const cg = new THREE.BoxGeometry(1.35, 0.10, 0.10);
    pbr.geoCache?.set('env_util_cross', cg);
    return cg;
  })();

  const poleInst = new THREE.InstancedMesh(poleGeo, mats.timber, poleCount);
  const crossInst = new THREE.InstancedMesh(crossGeo, mats.steel, poleCount);

  for (let i = 0; i < poleCount; i++) {
    const pz = zStart - 12 - i * poleSpacing;
    const px = getCanyonCenterX(pz) + Math.min(11.5, getCanyonHalfWidth(pz) * 0.76);
    const py = getTerrainHeight(px, pz);
    dummy.position.set(px, py, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px, py + 6.35, pz);
    dummy.updateMatrix();
    crossInst.setMatrixAt(i, dummy.matrix);

    polePositions.push(new THREE.Vector3(px, py + 6.35, pz));
    colliders.push(makeBoxCollider(px, py + 3.2, pz, 0.32, 6.4, 0.32, 'wood'));
  }
  poleInst.instanceMatrix.needsUpdate = true;
  crossInst.instanceMatrix.needsUpdate = true;
  group.add(poleInst, crossInst);

  // Ustunlar orasidagi egilib osilib turgan 2 ta elektr simi
  const cableVerts = [];
  for (let i = 0; i < polePositions.length - 1; i++) {
    const pA = polePositions[i];
    const pB = polePositions[i + 1];
    for (const wireOffset of [-0.52, 0.52]) {
      const segs = 10;
      for (let s = 0; s < segs; s++) {
        const t0 = s / segs;
        const t1 = (s + 1) / segs;
        const sag0 = Math.sin(t0 * Math.PI) * 0.85;
        const sag1 = Math.sin(t1 * Math.PI) * 0.85;
        cableVerts.push(
          THREE.MathUtils.lerp(pA.x, pB.x, t0) + wireOffset,
          THREE.MathUtils.lerp(pA.y, pB.y, t0) - sag0,
          THREE.MathUtils.lerp(pA.z, pB.z, t0),
          THREE.MathUtils.lerp(pA.x, pB.x, t1) + wireOffset,
          THREE.MathUtils.lerp(pA.y, pB.y, t1) - sag1,
          THREE.MathUtils.lerp(pA.z, pB.z, t1)
        );
      }
    }
  }
  if (cableVerts.length > 0) {
    const cableGeo = new THREE.BufferGeometry();
    cableGeo.setAttribute('position', new THREE.Float32BufferAttribute(cableVerts, 3));
    const cableMat = envPBR.getSharedMaterial('str_cable_line', () => new THREE.LineBasicMaterial({ color: 0x1b2028 }));
    group.add(new THREE.LineSegments(cableGeo, cableMat));
  }

  root.add(group);

  return {
    group,
    update(_dt, time) {
      if (quality === 'LOW') return;
      // Shamolda yengil tebranuvchi tog' archalari
      for (let i = 0; i < swayTrees.length; i++) {
        const tr = swayTrees[i];
        const swayX = Math.sin(time * 1.45 + tr.phase) * 0.028 * wind.strength;
        const swayZ = Math.cos(time * 1.15 + tr.phase) * 0.022 * wind.strength;
        dummy.position.set(tr.x, tr.y, tr.z);
        dummy.rotation.set(swayX, tr.ry, swayZ);
        dummy.scale.setScalar(tr.sc);
        dummy.updateMatrix();
        crownInst.setMatrixAt(i, dummy.matrix);
      }
      crownInst.instanceMatrix.needsUpdate = true;
    },
  };
}

// ============================================================================
// 8. BOBLAR BO'YICHA KINEMATOGRAFIK BIOM, SOYA FOKUSI, YONAYOTGAN TEXNIKA VA PATRUL VERTOLYOTI DIREKTORI
// ============================================================================
export function attachChapterBiomeDirector(mission, quality = 'HIGH') {
  const { root, scene, colliders, barrels, partNum } = mission;
  const isIndoor = partNum === 4 || partNum === 8 || partNum === 10;
  const biome = resolveChapterBiome(partNum);

  const rotatingLights = [];
  const fireSources = [];

  // 1) Tashqi xaritalarda osmon gumbazi, 2-qatlamli Hisor/Sariosiyo tog' silueti va bob biomi atmosferasi
  let skyDome = null;
  if (!isIndoor) {
    scene.background = new THREE.Color(biome.horizon);
    scene.fog = new THREE.FogExp2(biome.fogColor, biome.fogDensity);
    skyDome = buildProceduralSkyDome(root, scene, partNum);
    if (!root.getObjectByName('waleron_hisor_vista_ring')) {
      buildMountainVistaRing(root, { zCenter: -145, partNum, snow: partNum === 3 });
    }
  }

  // 2) DirectionalLight va HemisphereLight ni bob vaqt rejimiga (Tong / Cho'l Kunduzi / Quyosh Botishi / Night Ops) moslash
  let keySun = null;
  const sunOffset = new THREE.Vector3().fromArray(biome.sunDir).normalize().multiplyScalar(95);
  root.traverse((obj) => {
    if (!keySun && obj.isDirectionalLight) {
      keySun = obj;
      if (!isIndoor) {
        obj.color.setHex(biome.sunColor);
        obj.intensity = biome.sunIntensity;
      }
      obj.castShadow = quality !== 'OFF';
      obj.shadow.bias = -0.0005;
      obj.shadow.normalBias = 0.03;
      const sc = obj.shadow.camera;
      sc.left = -46;
      sc.right = 46;
      sc.top = 46;
      sc.bottom = -46;
      sc.near = 4;
      sc.far = 195;
      sc.updateProjectionMatrix();
      if (obj.target && !obj.target.parent) {
        root.add(obj.target);
      }
    } else if (obj.isHemisphereLight && !isIndoor) {
      obj.color.setHex(biome.hemiSky);
      obj.groundColor.setHex(biome.hemiGround);
      obj.intensity = biome.hemiIntensity;
    }
  });

  // 3) Har bir bob mavzusiga xos AAA taktik inshootlar to'plami (mavjud yo'lni to'sib qo'ymasdan qanotlarda!)
  const followCanyon = partNum === 0 || partNum === 1 || partNum === 2 || partNum === 3 || partNum === 5 || partNum === 11;
  const flankX = (z, side, extra = 0) => {
    const cx = followCanyon ? getCanyonCenterX(z) : 0;
    const hw = followCanyon ? getCanyonHalfWidth(z) : 18;
    return cx + side * Math.max(7.2, Math.min(hw - 2.6, 8.8 + extra));
  };

  if (!isIndoor) {
    // Qum qopchali blokpost va yonib ketgan harbiy texnika qoldig'i (jonli tutun + olov nuri bilan!)
    const zWreck = partNum === 0 ? -142 : -68;
    buildBurnedVehicleWreck(root, colliders, flankX(zWreck, -1, 0.5), zWreck, {
      ry: 0.42,
      withFireLight: quality !== 'LOW',
      fireSources,
    });
    buildSandbagBunker(root, colliders, flankX(-108, 1, -0.6), -108, -0.18);
    addJerseyBarrier(root, colliders, flankX(-84, -1, -1.8), -84, 0.25);
    addCzechHedgehog(root, colliders, flankX(-88, 1, -2.2), -88, 0.4);
    addExplosiveFuelBarrel(root, colliders, barrels, flankX(-105, 1, -2.4), -106);

    // 4–10-boblarda harbiy yuk konteynerlari (ochiq eshikli CQB konteyner + zanglagan ko'k/qum/qizil konteynerlar)
    if (partNum >= 4 && partNum <= 10) {
      buildCargoContainer(root, colliders, flankX(-54, 1, 1.4), -54, { ry: -0.16, tone: 'sand', openWalkthrough: true });
      buildCargoContainer(root, colliders, flankX(-132, -1, 1.6), -132, { ry: 0.22, tone: partNum >= 8 ? 'rust' : 'navy', openWalkthrough: false });
      addExplosiveFuelBarrel(root, colliders, barrels, flankX(-128, -1, -0.4), -128);
    }

    // 8–10-boblar (Quyosh botishi sanoat ombori) va 11–12-boblar (Night Ops qizil/sariq projektorli minoralar)
    if (partNum >= 8) {
      const searchCol = partNum >= 11 ? 0xff4433 : 0xffb454;
      buildDetailedWatchtower(root, colliders, flankX(-164, -1, 1.8), -164, {
        height: 5.0,
        ry: 0.2,
        searchlightColor: searchCol,
        rotatingLights,
      });
      if (partNum >= 11 && quality !== 'LOW') {
        // Night Ops qizil va sariq xavf projektorlari
        const redAlert = new THREE.PointLight(0xff2e24, 9.5, 22);
        redAlert.position.set(flankX(-192, 1, 0), getTerrainHeight(0, -192) + 3.8, -192);
        const amberAlert = new THREE.PointLight(0xffa424, 8.5, 22);
        amberAlert.position.set(flankX(-224, -1, 0), getTerrainHeight(0, -224) + 3.8, -224);
        root.add(redAlert, amberAlert);
      }
    } else {
      // Prolog va 1–3 Sariosiyo daralarida aylanuvchi projektorli chegara kuzatuv minorasi
      buildDetailedWatchtower(root, colliders, flankX(-172, 1, 1.5), -172, {
        height: 4.8,
        ry: -0.22,
        searchlightColor: 0xffe8b0,
        rotatingLights,
      });
    }

    // Kirib jang qilish mumkin bo'lgan beton harbiy bino (keng tashqi hududlarda)
    if (partNum === 1 || partNum === 2 || partNum === 6 || partNum === 9 || partNum === 11) {
      const bz = partNum === 6 ? -42 : -146;
      const bx = flankX(bz, -1, 4.2);
      buildEnterableMilitaryBuilding(root, colliders, bx, bz, { w: 8.6, d: 7.2, h: 3.5, doorSide: 1 });
    }
  }

  // 4) Instanced tog' landshafti (toshlar, butalar, shamolda tebranuvchi archalar va simli ustunlar)
  const landscape = buildInstancedMountainLandscape(root, colliders, {
    zStart: 24,
    zEnd: -255,
    partNum,
    snow: partNum === 3,
    quality,
  });

  // 5) Osmonda balandda sekin aylanib uchib o'tuvchi Harbiy Vertolyot (aylanuvchi parrak + qizil/yashil nav chiroqlari!)
  let ambientHeli = null;
  let navBlinkMatRed = null;
  let navBlinkMatGreen = null;
  if (!isIndoor && biome.ambientHeli) {
    ambientHeli = buildMi24Mesh('ally');
    ambientHeli.scale.setScalar(1.05);

    navBlinkMatRed = new THREE.MeshBasicMaterial({ color: 0xff2222 });
    navBlinkMatGreen = new THREE.MeshBasicMaterial({ color: 0x22ff66 });
    pbr.matCache?.set('env_heli_nav_r', navBlinkMatRed);
    pbr.matCache?.set('env_heli_nav_g', navBlinkMatGreen);
    const navGeo = pbr.geoCache?.get('env_heli_nav_geo') || (() => {
      const ng = new THREE.SphereGeometry(0.16, 6, 6);
      pbr.geoCache?.set('env_heli_nav_geo', ng);
      return ng;
    })();
    const navPort = new THREE.Mesh(navGeo, navBlinkMatRed);
    navPort.position.set(-2.4, 1.4, -0.4);
    const navStarboard = new THREE.Mesh(navGeo, navBlinkMatGreen);
    navStarboard.position.set(2.4, 1.4, -0.4);
    ambientHeli.add(navPort, navStarboard);

    ambientHeli.position.set(-45, 58, -140);
    root.add(ambientHeli);
  }

  let smokeAccum = 0;

  return {
    skyDome,
    update(dt, time, playerPos, particles) {
      landscape.update(dt, time);

      // Dinamik Soya Kamerasini (Shadow Camera) o'yinchi atrofida aniq fokuslash!
      if (keySun && playerPos && keySun.target) {
        keySun.target.position.set(playerPos.x, playerPos.y, playerPos.z - 14);
        keySun.position.copy(keySun.target.position).add(sunOffset);
        keySun.target.updateMatrixWorld();
      }

      // Kuzatuv minoralaridagi projektorlarning silliq aylanishi
      for (const rl of rotatingLights) {
        if (!rl.alive) continue;
        rl.pivot.rotation.y = Math.sin(time * 0.65 + rl.phase) * 0.62;
      }

      // Yonayotgan texnika qoldig'idan ko'tariluvchi jonli qora tutun ustuni va miltillovchi olov nuri
      smokeAccum += dt;
      const emitSmoke = smokeAccum >= (quality === 'LOW' ? 0.28 : 0.11);
      if (emitSmoke) smokeAccum = 0;

      for (const fs of fireSources) {
        const flick = 0.84 + Math.sin(time * 14.0 + fs.phase) * 0.16 + Math.cos(time * 23.0) * 0.08;
        if (fs.flame) fs.flame.scale.set(1, flick, 1);
        if (fs.light) fs.light.intensity = fs.baseIntensity * flick;
        if (emitSmoke && particles) {
          particles.spawnOne({
            pos: fs.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.65, 0.3, (Math.random() - 0.5) * 0.65)),
            vel: new THREE.Vector3(0.35 + Math.random() * 0.35, 2.2 + Math.random() * 1.1, (Math.random() - 0.5) * 0.3),
            life: 2.2 + Math.random() * 1.1,
            size: 0.48 + Math.random() * 0.35,
            grow: 1.45,
            grav: -0.25,
            color: Math.random() < 0.22 ? 0xff7a24 : 0x26292e,
          });
        }
      }

      // Osmonda balandda aylanib uchuvchi harbiy vertolyot (parrak aylanishi + qizil/yashil navigatsiya chiroqlari)
      if (ambientHeli) {
        spinHeliRotors(ambientHeli, dt, 32);
        const orbitAng = time * 0.085;
        const centerZ = playerPos ? playerPos.z - 55 : -140;
        const hx = Math.cos(orbitAng) * 92;
        const hz = centerZ + Math.sin(orbitAng) * 68;
        const hy = (playerPos ? Math.max(0, playerPos.y) : 0) + 56 + Math.sin(time * 0.6) * 1.8;
        const nextAng = orbitAng + 0.02;
        const nx = Math.cos(nextAng) * 92;
        const nz = centerZ + Math.sin(nextAng) * 68;
        ambientHeli.position.set(hx, hy, hz);
        ambientHeli.rotation.y = Math.atan2(-(nx - hx), -(nz - hz));
        ambientHeli.rotation.z = -0.14; // Yengil burilish kren burchagi
        const blinkOn = Math.sin(time * 5.5) > -0.15;
        if (navBlinkMatRed) navBlinkMatRed.visible = blinkOn;
      }
    },
  };
}
