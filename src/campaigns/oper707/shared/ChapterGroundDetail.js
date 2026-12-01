import * as THREE from 'three';
import { getCanyonCenterX, getTerrainHeight } from '../../../engine/physics.js';

// [surface palette, center follows canyon, rows of (x offset, z, length)]
const chapters = [
  null,
  [0xbfa46e, false, [[-12, 45, 20], [6, -49, 24], [-6, -200, 30]]],
  [0xa99a6c, true, [[5, -32, 22], [-5, -129, 26], [5, -222, 28]]],
  [0x8ea7b4, true, [[4, -25, 30], [-4, -118, 24], [4, -214, 18]]],
  [0xd3a255, false, [[4, -90, 22], [-4, -135, 26], [4, -192, 22]]],
  [0x9b8053, true, [[-4, -26, 28], [4, -127, 22], [-4, -290, 26]]],
  [0xe1b954, false, [[-8, 26, 32], [11, 9, 27], [29, -11, 29]]],
  [0xe3ad58, false, [[-7, 5, 48], [7, -94, 36], [-7, -170, 32]]],
  [0x69a0b0, false, [[-4, -3, 25], [4, -74, 30], [-4, -164, 29]]],
  [0xd39045, false, [[-8, -9, 36], [8, -75, 37], [-8, -138, 24]]],
  [0xa88868, false, [[3.6, -167, 12], [-3.6, -182, 12], [3.6, -198, 14]]],
  [0x9c8466, true, [[-3.5, -25, 18], [3.5, -94, 24], [-3.5, -189, 22]]],
  [0xa68c74, false, [[-4, -176, 27], [4, -218, 17], [-4, -251, 21]]],
];

export function buildChapterGroundDetail(root, part) {
  const chapter = chapters[part];
  if (!chapter) return;
  const [color, followCanyon, lanes] = chapter;
  const dry = part === 1 || part === 2 || part === 5 || part === 11 || part === 12;
  const snow = part === 3;
  const geometry = snow || dry ? new THREE.DodecahedronGeometry(1, 0) : new THREE.BoxGeometry();
  const material = new THREE.MeshStandardMaterial({
    color, roughness: 0.94, polygonOffset: true, polygonOffsetFactor: -1,
  });
  const positions = [];
  for (const [offset, startZ, length] of lanes) {
    for (let step = 0; step < length; step += dry || snow ? 1.25 : 2.5) {
      const z = startZ - step;
      const jitter = Math.sin(step * 9.31 + part * 7.11);
      const x = offset + (followCanyon ? getCanyonCenterX(z) : 0) + (dry || snow ? jitter * 0.8 : 0);
      const y = getTerrainHeight(x, z);
      positions.push([x, y, z, jitter]);
    }
  }
  const detail = new THREE.InstancedMesh(geometry, material, positions.length);
  detail.name = `chapter_${part}_ground_details`;
  detail.receiveShadow = true;
  const pose = new THREE.Object3D();
  const tint = new THREE.Color();
  for (const [index, [x, y, z, jitter]] of positions.entries()) {
    pose.position.set(x, y + (dry || snow ? 0.024 : 0.054), z);
    pose.rotation.y = dry || snow ? jitter * Math.PI : 0;
    if (dry || snow) {
      pose.scale.set(0.20 + 0.11 * jitter, snow ? 0.045 : 0.09, 0.29 - jitter * 0.12);
    } else {
      pose.scale.set(part === 8 || part === 10 ? 0.075 : 0.15, 0.009, 1.18);
    }
    pose.updateMatrix();
    detail.setMatrixAt(index, pose.matrix);
    detail.setColorAt(index, tint.setScalar(0.82 + 0.15 * jitter));
  }
  root.add(detail);
}
