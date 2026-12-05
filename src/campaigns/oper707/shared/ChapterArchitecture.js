import * as THREE from 'three';
import { getCanyonCenterX, getTerrainHeight, makeBoxCollider } from '../../../engine/physics.js';
import { pbr } from '../../../engine/pbr.js';
import { envPBR } from '../../../env/pbrTextures.js';

const layouts = [
  null,
  { rooms: [[-16, 33, 'concrete', 'NAVBATCHI', 'radio']], signs: [[3, 2.48, 57.70, 'OPER 707 / SHTAB', Math.PI]], interiors: [[-11.3, 0, 48.4, 'locker'], [-11.3, 0, 55.6, 'locker'], [10.5, 0, 56.8, 'radio']] },
  { rooms: [[9.2, -50, 'concrete', 'NAZORAT', 'radio', true], [-10.2, -153, 'concrete', 'ALOQA POSTI', 'radio', true], [10.6, -270, 'concrete', 'POST OMBORI', 'rack', true]] },
  { rooms: [[-8.5, -211, 'timber', 'O‘TIN OMBORI', 'wood', true]], terrainInteriors: [[-4.2, -236, -2, 'stove'], [3.5, -236, -4.1, 'wood']] },
  { signs: [[0, 3.55, -107.5, 'QOROVULXONA'], [0, 3.55, -147.5, 'OMBOR'], [0, 3.55, -195.5, 'SERVER XONASI'], [0, 3.55, -255.5, 'KAMERA BLOKI']], interiors: [[-10.4, 0, -214, 'server'], [10.4, 0, -214, 'server'], [10.5, 0, -124, 'locker']], ceiling: [[10.5, 3.82, -184, 52], [-10.5, 3.82, -232, 58]] },
  { rooms: [[8.7, -80, 'timber', 'O‘RMON POSTI', 'wood', true], [-12, -352, 'metal', 'TEXNIK XIZMAT', 'rack', true]], lanes: [[-5, -326, 30], [5, -326, 30]] },
  { rooms: [[36, 34, 'metal', 'MASHG‘ULOT NAZORATI', 'radio'], [43, -14, 'concrete', 'TEXNIK OMBOR', 'rack']], lanes: [[-19, 33, 44], [19, 33, 44]], signs: [[13, 2.45, 48, 'OPER 707 / O‘QUV MAYDONI']] },
  { rooms: [[-23, -9, 'metal', 'AEROPORT XIZMATI', 'radio'], [23, -72, 'concrete', 'YUK TERMINALI', 'rack']], signs: [[0, 11.4, -229.52, 'TERMINAL A']], lanes: [[-8.15, -82, 124], [8.15, -82, 124]] },
  { signs: [[0, 5.1, -14, 'RO‘YXATDAN O‘TISH'], [0, 5.1, -80, 'XAVFSIZLIK NAZORATI'], [0, 5.1, -139, 'YUK KARUSELI'], [0, 5.1, -191, 'A / KUTISH ZALI']], interiors: [[-14.1, 0, -29, 'terminal'], [14.1, 0, -73, 'terminal'], [-14.1, 0, -143, 'terminal'], [14.1, 0, -192, 'terminal']], lanes: [[-3.1, -22, 27], [3.1, -22, 27]] },
  { rooms: [[-20.5, -25, 'metal', 'LOGISTIKA', 'rack'], [19.6, -116, 'metal', 'YUK QABULI', 'radio']], signs: [[-6.9, 3.58, -178.59, 'KOMPANIYA / XIZMAT KIRISHI']], lanes: [[-7.1, -39, 90], [7.1, -39, 90]] },
  { signs: [[-6.4, 2.58, -187.69, 'QABULXONA'], [-7, 2.59, -199.69, 'ARXIV'], [-6.9, 2.7, -213.59, 'DIREKTORIYA']], interiors: [[-10.4, 0, -208.2, 'rack'], [10.4, 0, -208.2, 'locker'], [10.7, 0, -201.7, 'server']], ceiling: [[-8.1, 5.7, -193.8, 11], [8.1, 5.7, -193.8, 11]] },
  { rooms: [[8.1, -54, 'stone', 'MAHALLA', 'wood', true], [-9, -119, 'stone', 'USTAXONA', 'radio', true], [8.1, -208, 'stone', 'XO‘JALIK', 'wood', true]] },
  { signs: [[0, 4.38, -250.57, 'QARORGOH']], terrainInteriors: [[-9.6, -265, 10.7, 'wood'], [9.6, -265, 10.7, 'wood'], [-9.65, -265, -12.2, 'locker'], [9.65, -265, -12.2, 'locker']], ceiling: [[-4.25, 5.4, -260, 10], [4.25, 5.4, -260, 10]] },
];

const materials = {
  concrete: [0x818581, 'concrete', 'rock'],
  stone: [0x858274, 'rock', 'rock'],
  timber: [0x846849, 'wood', 'wood'],
  metal: [0x586670, null, 'metal'],
  dark: [0x292f32, null, 'metal'],
  fabric: [0x59604f, null, 'wood'],
  paint: [0xb9a580, null, 'rock'],
  light: [0xdfbea8, null, 'metal'],
  blue: [0x93bac7, null, 'metal'],
};

function addSign(group, x, y, z, label, angle, width) {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 96;
  const context = canvas.getContext('2d');
  context.fillStyle = '#293438';
  context.fillRect(0, 0, 384, 96);
  context.fillStyle = '#bf975d';
  context.fillRect(8, 8, 368, 3);
  context.fillRect(8, 85, 368, 3);
  context.fillStyle = '#f4ecd9';
  context.font = 'bold 33px sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(label, 192, 50, 358);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4),
    new THREE.MeshBasicMaterial({ map }));
  sign.position.set(x, y, z);
  sign.rotation.y = angle;
  group.add(sign);
}

export function markRoutePoint(root, map, x, z, label, facing = 0) {
  const point = new THREE.Vector3(x, getTerrainHeight(x, z), z);
  const group = new THREE.Group();
  group.name = label;
  group.position.set(x + 1.9, getTerrainHeight(x + 1.9, z), z);
  group.rotation.y = facing;
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.15, 0.09), map.mats.steel);
  post.position.y = 1.075;
  group.add(post);
  addSign(group, 0, 1.82, 0.05, label, 0, 2.7);
  const reverse = group.children[1].clone();
  reverse.position.z = -0.05;
  reverse.rotation.y = Math.PI;
  group.add(reverse);
  root.add(group);
  return point;
}

export function buildChapterArchitecture(root, colliders, part) {
  const layout = layouts[part];
  if (!layout) return null;
  const group = new THREE.Group();
  group.name = `chapter_${part}_architecture`;
  const batches = new Map();

  function box(kind, x, y, z, w, h, d, solid = false) {
    if (!batches.has(kind)) batches.set(kind, []);
    batches.get(kind).push([x, y, z, w, h, d]);
    if (solid) colliders.push(makeBoxCollider(x, y, z, w, h, d, materials[kind][2]));
  }

  function furnish(x, y, z, kind) {
    if (kind === 'radio' || kind === 'terminal') {
      box('metal', x, y + 0.46, z, 1.45, 0.92, 0.64);
      box('dark', x - 0.33, y + 1.13, z - 0.12, 0.48, 0.39, 0.24);
      box('blue', x - 0.33, y + 1.14, z + 0.01, 0.38, 0.26, 0.025);
      box('dark', x + 0.24, y + 0.95, z + 0.13, 0.36, 0.04, 0.19);
      return;
    }
    if (kind === 'stove' || kind === 'locker' || kind === 'server') {
      box('dark', x, y + 0.88, z, 0.78, 1.76, 0.52);
      if (kind === 'stove') {
        box('metal', x, y + 1.95, z, 0.17, 0.82, 0.17);
        box('light', x, y + 0.72, z + 0.27, 0.38, 0.22, 0.03);
      } else {
        for (const tier of [0.43, 0.94, 1.42]) {
          box('metal', x, y + tier, z + 0.27, 0.68, 0.41, 0.04);
          box(kind === 'server' ? 'blue' : 'dark', x + 0.19, y + tier, z + 0.30, 0.10, 0.04, 0.025);
        }
      }
      return;
    }
    const tone = kind === 'wood' ? 'timber' : 'metal';
    for (const side of [-1, 1]) box(tone, x + side * 0.78, y + 0.88, z, 0.065, 1.76, 0.48);
    for (const tier of [0.34, 0.83, 1.32]) {
      box(tone, x, y + tier, z, 1.6, 0.08, 0.50);
      box('dark', x - 0.38, y + tier + 0.13, z, 0.29, 0.18, 0.33);
      box('fabric', x + 0.31, y + tier + 0.11, z, 0.43, 0.14, 0.32);
    }
  }

  for (const [offset, z, kind, label, furnishing, followCanyon] of layout.rooms ?? []) {
    const x = offset + (followCanyon ? getCanyonCenterX(z) : 0);
    const y = getTerrainHeight(x, z);
    const front = z + 2.6;
    const support = Math.min(y - 0.18, getTerrainHeight(x - 2.6, z), getTerrainHeight(x + 2.6, z));
    const height = y + 3.12 - support;
    const wallY = support + height / 2;
    box('concrete', x, y - 0.05, z, 5.34, 0.12, 5.20);
    box(kind, x, y + 3.25, z, 5.75, 0.27, 5.74);
    const fascia = kind === 'stone' || kind === 'timber' ? 'timber' : 'metal';
    box(fascia, x, y + 3.16, front + 0.32, 5.65, 0.24, 0.39);
    for (const side of [-1, 1]) {
      box(fascia, x + side * 2.49, y + 1.53, front + 0.18, 0.16, 3.06, 0.20);
    }
    if (kind === 'metal') {
      for (const dx of [-2.2, -1.65, 1.65, 2.2]) {
        box('dark', x + dx, y + 3.41, z, 0.068, 0.06, 5.44);
      }
    } else if (kind === 'stone') {
      for (const dx of [-2.1, 2.1]) box('timber', x + dx, y + 3.42, z, 0.12, 0.12, 5.52);
    }
    box(kind, x, wallY, z - 2.6, 5.3, height, 0.26, true);
    box('dark', x, y + 2.82, front, 2.01, 0.6, 0.3, true);
    for (const sign of [-1, 1]) {
      box(kind, x + sign * 2.66, wallY, z, 0.26, height, 5.2, true);
      box(kind, x + sign * 1.82, wallY, front, 1.68, height, 0.26, true);
      box('dark', x + sign * 1.81, y + 1.97, front + 0.14, 0.98, 0.50, 0.035);
      box('blue', x + sign * 1.81, y + 1.97, front + 0.16, 0.84, 0.34, 0.023);
    }
    box('light', x, y + 2.72, z + 0.85, 0.62, 0.045, 0.14);
    furnish(x - 0.78, y, z - 1.98, furnishing);
    addSign(group, x, y + 2.83, front + 0.17, label, 0, 1.86);
  }

  for (const [x, y, z, kind] of layout.interiors ?? []) furnish(x, y, z, kind);
  for (const [offset, zAnchor, zOffset, kind] of layout.terrainInteriors ?? []) {
    const origin = part === 3 ? getCanyonCenterX(zAnchor) : 0;
    furnish(origin + offset, getTerrainHeight(origin, zAnchor), zAnchor + zOffset, kind);
  }
  for (const [x, y, z, label, angle = 0] of layout.signs ?? []) addSign(group, x, y, z, label, angle, part === 7 ? 9.5 : 3.4);
  for (const [x, z, length] of layout.lanes ?? []) {
    for (let i = 0; i < length; i += 4) {
      box('paint', x, getTerrainHeight(x, z - i) + 0.048, z - i, 0.22, 0.014, 1.6);
    }
  }
  for (const [x, y, z, length] of layout.ceiling ?? []) {
    box('metal', x, y, z, 0.19, 0.18, length);
    for (let dz = -length / 2 + 1; dz < length / 2; dz += 6) {
      box('light', x, y - 0.108, z + dz, 0.32, 0.035, 0.37);
    }
  }

  const geometry = new THREE.BoxGeometry();
  const pose = new THREE.Object3D();
  const textures = {
    concrete: () => envPBR.militaryConcrete(2, 2),
    rock: () => envPBR.mountainRock(2, 2),
    wood: () => envPBR.woodenAmmoCrate(1, 1),
    metal: () => envPBR.corrugatedContainer(2, 1),
    fabric: () => envPBR.burlapSandbag(1, 1),
  };
  for (const [kind, rows] of batches) {
    const [color, texture] = materials[kind];
    const texKey = texture || (kind === 'metal' || kind === 'dark' ? 'metal' : kind === 'fabric' ? 'fabric' : 'concrete');
    const surface = textures[texKey]?.();
    const material = kind === 'light' || kind === 'blue'
      ? new THREE.MeshBasicMaterial({ color })
      : new THREE.MeshStandardMaterial({
          color,
          map: surface?.map ?? null,
          normalMap: surface?.normalMap ?? null,
          normalScale: new THREE.Vector2(0.85, 0.85),
          roughnessMap: surface?.roughnessMap ?? null,
          roughness: kind === 'metal' || kind === 'dark' ? 0.55 : 0.86,
          metalness: kind === 'metal' || kind === 'dark' ? 0.62 : 0.05,
        });
    const mesh = new THREE.InstancedMesh(geometry, material, rows.length);
    mesh.castShadow = !material.isMeshBasicMaterial;
    mesh.receiveShadow = !material.isMeshBasicMaterial;
    for (const [i, [x, y, z, w, h, d]] of rows.entries()) {
      pose.position.set(x, y, z);
      pose.scale.set(w, h, d);
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
    }
    group.add(mesh);
  }
  root.add(group);
  return group;
}
