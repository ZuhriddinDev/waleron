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
  buildSurfaceMarks(root, part, followCanyon, lanes);
}

// Marks share a single batch per map. Short runs leave the authored routes readable.
function buildSurfaceMarks(root, part, followCanyon, lanes) {
  const kinds = [null, 'tread', 'boot', 'boot', 'stripe', 'tread', 'tread',
    'rubber', 'guide', 'rubber', 'stripe', 'boot', 'tread'];
  const kind = kinds[part];
  const painted = kind === 'guide' || kind === 'stripe';
  const material = new THREE.MeshStandardMaterial({
    color: painted ? (part === 8 ? 0x5eafb2 : 0xcbaa57) : part === 3 ? 0xa2b9c6 : 0x564e40,
    roughness: kind === 'rubber' ? 0.76 : 0.96, polygonOffset: true, polygonOffsetFactor: -2,
  });
  const geometry = kind === 'boot' ? new THREE.CylinderGeometry(0.5, 0.48, 1, 8) : new THREE.BoxGeometry();
  const poses = [];
  const pose = new THREE.Object3D();
  function mark(x, z, width, length, yaw) {
    const y = getTerrainHeight(x, z);
    const dx = (getTerrainHeight(x + 0.2, z) - getTerrainHeight(x - 0.2, z)) / 0.4;
    const dz = (getTerrainHeight(x, z + 0.2) - getTerrainHeight(x, z - 0.2)) / 0.4;
    pose.position.set(x, y + (painted || kind === 'rubber' ? 0.064 : 0.022), z);
    pose.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, new THREE.Vector3(-dx, 1, -dz).normalize());
    pose.rotateY(yaw);
    pose.scale.set(width, 0.005, length);
    pose.updateMatrix();
    poses.push(pose.matrix.clone());
  }
  for (const [offset, start, length] of lanes) {
    for (let i = 0; i < Math.min(length, 26); i++) {
      const z = start - i * 0.74;
      const x = offset + (followCanyon ? getCanyonCenterX(z) : 0) + 1.4;
      if (kind === 'boot') {
        const foot = x + Math.sin(i * 0.28) * 0.33 + (i % 2 ? 0.11 : -0.11);
        mark(foot, z, 0.115, 0.18, 0.08);
        mark(foot + 0.009, z + 0.14, 0.085, 0.085, 0.08);
      } else if (painted) {
        if (i % 6 === 0) {
          mark(x - 0.12, z, 0.09, 0.45, 0.61);
          mark(x + 0.12, z, 0.09, 0.45, -0.61);
        }
      } else {
        for (const side of [-1, 1]) {
          mark(x + side * 0.91 + 0.25 * Math.sin(i * 0.12), z,
            kind === 'rubber' ? 0.15 : 0.38, kind === 'rubber' ? 0.72 : 0.12,
            kind === 'rubber' ? 0 : side * 0.27);
        }
      }
    }
  }
  const marks = new THREE.InstancedMesh(geometry, material, poses.length);
  marks.name = `chapter_${part}_surface_marks`;
  marks.receiveShadow = true;
  const tint = new THREE.Color();
  poses.forEach((matrix, i) => {
    marks.setMatrixAt(i, matrix);
    marks.setColorAt(i, tint.setScalar(0.76 + 0.17 * Math.sin(i * 0.89)));
  });
  root.add(marks);
}
