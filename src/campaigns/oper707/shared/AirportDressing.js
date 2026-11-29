import * as THREE from 'three';

function addInstances(root, geometry, material, transforms) {
  const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
  const pose = new THREE.Object3D();
  transforms.forEach(([x, y, z, sx = 1, sy = 1, sz = 1], i) => {
    pose.position.set(x, y, z);
    pose.scale.set(sx, sy, sz);
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
  });
  mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
}

export function dressAirportApproach(root) {
  const concrete = new THREE.MeshStandardMaterial({ color: 0x8b9195, roughness: 0.94 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xcda14a, roughness: 0.87 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x53616a, metalness: 0.58, roughness: 0.63 });
  const curbs = [], paint = [], rails = [], posts = [], bayLines = [], planters = [], plants = [];
  const fadedWhite = new THREE.MeshStandardMaterial({ color: 0xb2b5ad, roughness: 0.92 });
  for (const sign of [-1, 1]) {
    for (let z = 26; z > -232; z -= 4) curbs.push([sign * 9.03, 0.10, z, 0.18, 0.19, 3.92]);
    for (let z = 21; z > -222; z -= 8) paint.push([sign * 8.66, 0.038, z, 0.10, 0.01, 5.6]);
    for (let z = 23; z > -77; z -= 5.4) bayLines.push([sign * 23.0, 0.019, z, 6.1, 0.009, 0.11]);
    for (const z of [19, -15, -76, -126, -169, -220]) {
      planters.push([sign * 14.8, 0.29, z, 1.4, 0.58, 3.5]);
      for (const offset of [-1.08, 0, 1.08]) plants.push([sign * 14.8, 0.78, z + offset, 0.68, 0.46, 0.62]);
    }
    for (let z = 18; z > -228; z -= 10) {
      rails.push([sign * 18.7, 0.70, z - 4.95, 0.085, 0.16, 9.8]);
      posts.push([sign * 18.7, 0.47, z, 0.11, 0.94, 0.14]);
    }
  }
  for (const z of [-29, -137, -216]) {
    for (let x = -7; x <= 7; x += 2) paint.push([x, 0.038, z, 0.85, 0.01, 0.55]);
  }
  addInstances(root, new THREE.BoxGeometry(1, 1, 1), concrete, curbs);
  addInstances(root, new THREE.BoxGeometry(1, 1, 1), yellow, paint);
  addInstances(root, new THREE.BoxGeometry(1, 1, 1), steel, [...rails, ...posts]);
  addInstances(root, new THREE.BoxGeometry(1, 1, 1), fadedWhite, bayLines);
  addInstances(root, new THREE.BoxGeometry(1, 1, 1), concrete, planters);
  addInstances(root, new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshStandardMaterial({ color: 0x43513c, roughness: 0.98, flatShading: true }), plants);

  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1c343e';
  ctx.fillRect(0, 0, 768, 160);
  ctx.strokeStyle = '#d5b26f';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 752, 144);
  ctx.fillStyle = '#f2efe3';
  ctx.font = 'bold 62px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('↑  TERMINAL A', 384, 86);
  ctx.font = '24px sans-serif';
  ctx.fillText('YO‘LOVCHILAR TERMINALI', 384, 127);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 2), new THREE.MeshBasicMaterial({ map: texture }));
  sign.position.set(0, 6.7, -35);
  root.add(sign);
  addInstances(root, new THREE.BoxGeometry(1, 1, 1), steel, [
    [-9.8, 3.44, -35.15, 0.19, 6.88, 0.30],
    [9.8, 3.44, -35.15, 0.19, 6.88, 0.30],
    [0, 7.7, -35.15, 19.8, 0.23, 0.35],
  ]);
}

export function addAirportSmoke(root, sources, fog) {
  const anchors = [];
  const phases = [];
  for (const [sourceIndex, position] of sources.entries()) {
    for (let i = 0; i < 9; i++) {
      anchors.push(position.x, position.y, position.z);
      phases.push(i / 9 + sourceIndex * 0.12);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(anchors, 3));
  geometry.setAttribute('phase', new THREE.Float32BufferAttribute(phases, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      elapsed: { value: 0 },
      pixelHeight: { value: 720 },
      haze: { value: fog.color },
    },
    vertexShader: `
      attribute float phase;
      uniform float elapsed, pixelHeight;
      varying float age, spread, distanceToEye;
      void main() {
        age = fract(phase + elapsed * 0.31);
        spread = phase * 7.0;
        vec3 drift = vec3(age * 3.6 + sin(spread) * age, age * 9.0, cos(spread) * age * 1.6);
        vec4 eye = modelViewMatrix * vec4(position + drift, 1.0);
        distanceToEye = -eye.z;
        gl_Position = projectionMatrix * eye;
        gl_PointSize = clamp((0.75 + age * 4.9) * projectionMatrix[1][1] * pixelHeight / max(1.0, distanceToEye) * 0.5, 1.0, 160.0);
      }
    `,
    fragmentShader: `
      uniform vec3 haze;
      varying float age, spread, distanceToEye;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float edge = length(p) + sin(p.x * 15.0 + spread) * cos(p.y * 17.0) * 0.052;
        float alpha = (1.0 - smoothstep(0.13, 0.49, edge)) * smoothstep(0.0, 0.14, age) * (1.0 - age) * 0.76;
        vec3 smoke = mix(vec3(0.055, 0.062, 0.070), haze, 1.0 - exp(-distanceToEye * 0.006));
        gl_FragColor = vec4(smoke, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const smoke = new THREE.Points(geometry, material);
  smoke.frustumCulled = false;
  smoke.onBeforeRender = (renderer) => { material.uniforms.pixelHeight.value = renderer.domElement.height; };
  root.add(smoke);
  return (worldTime) => { material.uniforms.elapsed.value = worldTime; };
}
