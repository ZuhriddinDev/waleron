import * as THREE from 'three';

const PROFILES = [
  [0xffc591, 0x52728b, 0x56614e, 0, 0.36],
  [0xffc180, 0x486d8b, 0x535541, 0, 0.42],
  [0xffd19b, 0x4b7695, 0x695d49, 0, 0.30],
  [0xc4dcf3, 0x60758b, 0x666f78, 0, 0.16],
  [0xafa2bb, 0x252c42, 0x333e3b, 0, 0.12],
  [0xffc58f, 0x56728b, 0x434c36, 0, 0.34],
  [0xffdfb0, 0x557d9c, 0x51614f, 0, 0.36],
  [0xf3ae82, 0x3c526b, 0x39434c, 1, 0.27],
  [0xa7c7f1, 0x304257, 0x374356, 1, 0.14],
  [0xc4b0b1, 0x303c58, 0x414657, 1, 0.16],
  [0xa4bddf, 0x1e2b41, 0x323e52, 1, 0.10],
  [0xffa875, 0x475d7d, 0x5e5146, 0, 0.33],
  [0xffb184, 0x303c53, 0x45414c, 0, 0.21],
];

export function addMissionAtmosphere(root, scene, partNumber) {
  const profile = PROFILES[partNumber];
  if (!profile) return null;
  const [sun, sky, ridge, skyline, glow] = profile;
  const sunDirection = new THREE.Vector3(-0.69, 0.16, -0.82).normalize();
  const keyTint = new THREE.Color(sun);
  const ambientTint = new THREE.Color(sky);
  root.traverse((light) => {
    if (light.isDirectionalLight) {
      light.color.lerp(keyTint, 0.32);
      const direction = light.position.clone().sub(light.target.position);
      if (direction.lengthSq() > 0.01) sunDirection.copy(direction.normalize());
    } else if (light.isHemisphereLight) {
      light.color.lerp(ambientTint, 0.28);
      light.groundColor.lerp(new THREE.Color(ridge), 0.18);
    }
  });
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      horizon: { value: new THREE.Color(0x8699ac) },
      zenith: { value: new THREE.Color(sky) },
      sunTint: { value: new THREE.Color(sun) },
      sunDirection: { value: sunDirection },
      silhouette: { value: new THREE.Color(ridge) },
      skyline: { value: skyline },
      glow: { value: glow },
      shotSeed: { value: partNumber * 1.84 },
    },
    vertexShader: `
      varying vec3 worldPoint;
      void main() {
        worldPoint = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position.z = gl_Position.w * 0.99998;
      }
    `,
    fragmentShader: `
      uniform vec3 horizon, zenith, sunTint, silhouette, sunDirection;
      uniform float skyline, glow, shotSeed;
      varying vec3 worldPoint;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(41.7, 89.1))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 cell = floor(p), w = fract(p);
        w = w * w * (3.0 - 2.0 * w);
        return mix(mix(hash(cell), hash(cell + vec2(1,0)), w.x),
          mix(hash(cell + vec2(0,1)), hash(cell + vec2(1,1)), w.x), w.y);
      }
      void main() {
        vec3 ray = normalize(worldPoint - cameraPosition);
        float elevation = max(0.0, ray.y);
        vec3 color = mix(horizon, zenith, pow(elevation, 0.68));
        float towardSun = max(0.0, dot(ray, sunDirection));
        color = mix(color, sunTint, glow * pow(towardSun, 6.0));
        color += sunTint * glow * smoothstep(0.9983, 0.9994, towardSun);

        vec2 samplePos = ray.xz / (0.24 + elevation) * 3.0 + shotSeed;
        float cloud = noise(samplePos) * 0.62 + noise(samplePos * 2.12) * 0.26 + noise(samplePos * 4.26) * 0.12;
        float cloudMask = smoothstep(0.43, 0.72, cloud) * smoothstep(0.025, 0.23, elevation) * 0.38;
        float cloudEdge = smoothstep(0.57, 0.79, cloud);
        vec3 cloudShade = mix(horizon * 0.69, sunTint, towardSun * 0.38 + cloudEdge * 0.11);
        color = mix(color, cloudShade, cloudMask);
        color += sunTint * glow * 0.12 * pow(1.0 - elevation, 7.0) * pow(towardSun, 2.0);

        float azimuth = atan(ray.x, ray.z);
        float profile = (noise(vec2(azimuth * 6.8, shotSeed)) * 0.075 + noise(vec2(azimuth * 27.0, shotSeed)) * 0.028);
        float towers = 0.012 + hash(vec2(floor(azimuth * 71.0), shotSeed)) * 0.041;
        float ridge = mix(profile, towers, skyline);
        float silhouetteMask = 1.0 - smoothstep(ridge - 0.002, ridge + 0.002, ray.y);
        color = mix(color, mix(horizon, silhouette, 0.48), silhouetteMask);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(250, 24, 14), material);
  dome.name = 'oper707_atmosphere';
  dome.renderOrder = 1000;
  dome.frustumCulled = false;
  dome.onBeforeRender = (_renderer, _scene, camera) => {
    const fogColor = scene.fog?.color;
    if (fogColor) material.uniforms.horizon.value.copy(fogColor);
    camera.getWorldPosition(dome.position);
    dome.updateMatrixWorld();
  };
  root.add(dome);
  return dome;
}
