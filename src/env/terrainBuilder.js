import * as THREE from 'three';
import {
  getTerrainHeight,
  getActiveTerrainConfig,
  getCanyonCenterX,
  getCanyonHalfWidth,
} from '../engine/physics.js';
import { chapterTrack } from './chapterTracks.js';
import { pbr } from '../engine/pbr.js';
import { envPBR } from './pbrTextures.js';

/**
 * WALERON — AAA Rel'efli Tog' Yer Yuzi, 2-Qatlamli Hisor/Sariosiyo Tog' Tizmalari (Vista Ring),
 * Protsedural Osmon Gumbazi (Sky Dome) va Boblar bo'yicha Biom Rejimlari (`src/env/terrainBuilder.js`).
 */

export const CHAPTER_BIOMES = {
  // Prolog va 1–3-boblar (Sariosiyo va Uzun tog'lari): Tonggi oltin quyosh, salqin tog' tumani, qoyali dara
  sariosiyo_dawn: {
    id: 'sariosiyo_dawn',
    zenith: 0x24466b,
    midSky: 0x628099,
    horizon: 0xd9ad82,
    sunColor: 0xffc987,
    sunIntensity: 2.95,
    sunDir: [-0.66, 0.34, -0.67],
    hemiSky: 0xcbe0f5,
    hemiGround: 0x4d4335,
    hemiIntensity: 1.28,
    fogColor: 0xbfa589,
    fogDensity: 0.0044,
    groundTint: 0x706856,
    grassTint: 0x515e3f,
    rockTint: 0x4a4d52,
    vistaNear: 0x4b535e,
    vistaFar: 0x768596,
    snowCap: 0.35,
    isNight: false,
    ambientHeli: true,
  },

  // 3-bob Chimyon baland qorli tog' varianti (1-3 Sariosiyo/Tog' oilasida)
  chimyon_alpine: {
    id: 'chimyon_alpine',
    zenith: 0x25486e,
    midSky: 0x6d8cab,
    horizon: 0xd8e5f2,
    sunColor: 0xffe4bc,
    sunIntensity: 2.85,
    sunDir: [-0.58, 0.38, -0.72],
    hemiSky: 0xdff0ff,
    hemiGround: 0x687482,
    hemiIntensity: 1.35,
    fogColor: 0xc7d7e8,
    fogDensity: 0.0048,
    groundTint: 0xcbd6e2,
    grassTint: 0x8ea0b0,
    rockTint: 0x525c68,
    vistaNear: 0x5c6d80,
    vistaFar: 0x9bb0c7,
    snowCap: 0.88,
    isNight: false,
    ambientHeli: true,
  },

  // 4–7-boblar (Chegara va cho'l bazalari): Issiq qum-oltin kunduzgi yorug'lik, changli shamol
  border_desert: {
    id: 'border_desert',
    zenith: 0x2b5682,
    midSky: 0x7b95a8,
    horizon: 0xe6c497,
    sunColor: 0xffdc9e,
    sunIntensity: 3.15,
    sunDir: [-0.48, 0.52, -0.70],
    hemiSky: 0xe6dec8,
    hemiGround: 0x6b5840,
    hemiIntensity: 1.32,
    fogColor: 0xcbb08a,
    fogDensity: 0.0042,
    groundTint: 0x8c7858,
    grassTint: 0x6f6b47,
    rockTint: 0x5e5448,
    vistaNear: 0x695d4f,
    vistaFar: 0x9c8b75,
    snowCap: 0.12,
    isNight: false,
    ambientHeli: false,
  },

  // 8–10-boblar (Kartel sanoat ombori): Quyosh botishi (to'q sariq-qizil shom), metall angarlar, yonayotgan bochkalar
  industrial_sunset: {
    id: 'industrial_sunset',
    zenith: 0x1a2038,
    midSky: 0x593544,
    horizon: 0xe06d3b,
    sunColor: 0xff8547,
    sunIntensity: 2.75,
    sunDir: [-0.74, 0.21, -0.64],
    hemiSky: 0xc97b63,
    hemiGround: 0x2e2528,
    hemiIntensity: 1.12,
    fogColor: 0x6e453e,
    fogDensity: 0.0052,
    groundTint: 0x59524c,
    grassTint: 0x464838,
    rockTint: 0x3d3e45,
    vistaNear: 0x362d38,
    vistaFar: 0x5e4248,
    snowCap: 0.08,
    isNight: false,
    ambientHeli: false,
  },

  // 11–12-boblar (Azam Kartel qal'asi — Final): Tungi maxsus operatsiya (Night Ops), oy nuri, qizil/sariq projektorlar
  kartel_night_ops: {
    id: 'kartel_night_ops',
    zenith: 0x050a14,
    midSky: 0x101d30,
    horizon: 0x22344d,
    sunColor: 0x9bc2f2,
    sunIntensity: 2.05,
    sunDir: [0.52, 0.46, -0.72],
    hemiSky: 0x5d7ca6,
    hemiGround: 0x181d26,
    hemiIntensity: 1.05,
    fogColor: 0x162233,
    fogDensity: 0.0062,
    groundTint: 0x3f464d,
    grassTint: 0x2c3b33,
    rockTint: 0x2c333d,
    vistaNear: 0x16202e,
    vistaFar: 0x24354a,
    snowCap: 0.42,
    isNight: true,
    ambientHeli: true,
  },
};

export function resolveChapterBiome(partNum = 0) {
  if (partNum === 3) return CHAPTER_BIOMES.chimyon_alpine;
  if (partNum >= 0 && partNum <= 3) return CHAPTER_BIOMES.sariosiyo_dawn;
  if (partNum >= 4 && partNum <= 7) return CHAPTER_BIOMES.border_desert;
  if (partNum >= 8 && partNum <= 10) return CHAPTER_BIOMES.industrial_sunset;
  return CHAPTER_BIOMES.kartel_night_ops;
}

/**
 * Balandlik va qiyalikka qarab Vertex Color Blending bilan aralashtirilgan PBR Heightmap Terrain:
 *  - Markaziy jang maydoni va so'qmoq yo'l ravon (fizika `getTerrainHeight` bilan 100% mos!)
 *  - Chetlari tabiiy tik qoyalarga ko'tarilib xarita chegarasini berkitadi (sun'iy kub devor ko'rinmaydi!)
 */
export function buildHeightmapTerrain(root, {
  width = 120,
  length = 290,
  zCenter = -115,
  segX = 88,
  segZ = 224,
  groundColor = 0x69604d,
  cliffRise = 2.65,
  snow = false,
  partNum = 0,
} = {}) {
  const biome = snow ? CHAPTER_BIOMES.chimyon_alpine : resolveChapterBiome(partNum);
  const actualSegX = Math.max(segX, 84);
  const actualSegZ = Math.max(segZ, 216);

  const geo = new THREE.PlaneGeometry(width, length, actualSegX, actualSegZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, zCenter);

  const pos = geo.attributes.position;
  const vCount = pos.count;

  // 1-bosqich: Balandlik xaritasi (markaziy taktik yo'lak + chekkadagi ko'p pog'onali tik qoyalar)
  const cliffFactors = new Float32Array(vCount);
  const roadFactors = new Float32Array(vCount);
  const rutFactors = new Float32Array(vCount);

  const bounds = getActiveTerrainConfig().freeBounds;
  let track = null;
  for (let i = 0; i < vCount; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const cx = getCanyonCenterX(vz);
    const hw = getCanyonHalfWidth(vz);
    const distCenter = Math.abs(vx - cx);
    // Rectangular maps also have walkable side yards beyond the canyon width.
    const distOut = bounds
      ? Math.max(bounds.minX - vx, vx - bounds.maxX, bounds.minZ - vz, vz - bounds.maxZ)
      : distCenter - hw;
    if (i % (actualSegX + 1) === 0) track = chapterTrack(partNum, vz);
    const branchDist = track ? Math.abs(vx - cx - track.offset) : Infinity;

    let vy = getTerrainHeight(vx, vz);

    // Markaziy harbiy konvoy yo'lida nozik shina izlari
    const rutDist = Math.min(Math.abs(vx - (cx - 1.18)), Math.abs(vx - (cx + 1.18)));
    if (distOut < -1.4 && rutDist < 0.58) {
      const rk = 1 - rutDist / 0.58;
      // Ruts change the shading only, keeping the walkable mesh on its collision surface.
      rutFactors[i] = rk;
    }

    if (distCenter < 4.2 && distOut < -0.5) {
      roadFactors[i] = 1 - THREE.MathUtils.clamp((distCenter - 1.9) / 2.3, 0, 1);
    }

    if (track && distOut <= 0) {
      const branch = 1 - THREE.MathUtils.smoothstep(branchDist, track.width * 0.55, track.width);
      roadFactors[i] = Math.max(roadFactors[i], branch);
    }

    // Xarita chetlarida tabiiy qatlamli tog' qoyalari (sun'iy devorlarni 100% yopadi!)
    if (distOut > 0 && cliffRise > 0) {
      const crag =
        Math.abs(Math.sin(vz * 0.13 + vx * 0.18)) * 3.8 +
        Math.cos(vz * 0.33 - vx * 0.27) * 1.65 +
        Math.sin(vz * 0.06 - vx * 0.09) * 2.4;
      const terrace = Math.floor(distOut * 0.42) * 0.62;
      const edgeBlend = THREE.MathUtils.smoothstep(distOut, 0, 3.5);
      vy += edgeBlend * Math.max(0, Math.min(44, distOut * cliffRise + crag + terrace));
      cliffFactors[i] = Math.min(1, distOut / 4.2);
    }

    pos.setY(i, vy);
  }

  // Normallarni hisoblab, haqiqiy sirt qiyaligini (`normal.y`) olamiz!
  geo.computeVertexNormals();
  const norm = geo.attributes.normal;
  const colors = new Float32Array(vCount * 3);

  const baseCol = new THREE.Color(groundColor || biome.groundTint);
  const dirtRoadCol = baseCol.clone().lerp(new THREE.Color(0x9b8b72), 0.56);
  const rutDarkCol = baseCol.clone().lerp(new THREE.Color(0x473f35), 0.62);
  const dryGrassCol = baseCol.clone().lerp(new THREE.Color(biome.grassTint), 0.58);
  const rockSlopeCol = new THREE.Color(biome.rockTint);
  const snowPeakCol = new THREE.Color(0xe6eef7);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < vCount; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const ny = THREE.MathUtils.clamp(norm.getY(i), 0, 1);

    // Qiyalik darajasi: tekis yerda ny ~ 1.0, tik qoyada ny < 0.78
    const slopeRock = THREE.MathUtils.clamp((0.88 - ny) / 0.34, 0, 1);
    const rockMix = Math.max(cliffFactors[i], slopeRock);

    if (roadFactors[i] > 0.02 && rockMix < 0.25) {
      const trackColor = snow ? snowPeakCol : dirtRoadCol;
      tmpCol.copy(baseCol).lerp(trackColor, roadFactors[i] * (snow ? 0.58 : 0.88));
      if (rutFactors[i] > 0.02) {
        tmpCol.lerp(rutDarkCol, rutFactors[i] * 0.58);
      }
    } else {
      const hollowPatch = 0.5 + 0.5 * Math.sin(vx * 0.29 + vz * 0.23) * Math.cos(vx * 0.14 - vz * 0.19);
      tmpCol.copy(baseCol).lerp(dryGrassCol, hollowPatch * 0.78);
    }

    if (rockMix > 0.03) {
      tmpCol.lerp(rockSlopeCol, rockMix);
    }

    if ((snow || biome.snowCap > 0.5) && vy > 8.5 && ny > 0.52) {
      const snowAmt = THREE.MathUtils.clamp((vy - 8.5) / 11.0, 0, 0.85);
      tmpCol.lerp(snowPeakCol, snowAmt);
    }

    colors[i * 3]     = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const repX = Math.max(8, Math.round(width / 4.2));
  const repY = Math.max(16, Math.round(length / 4.2));
  const dirtPBR = envPBR.sariosiyoDirtGravel(repX, repY);

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    map: snow ? null : dirtPBR.map,
    normalMap: dirtPBR.normalMap,
    normalScale: new THREE.Vector2(1, 1).multiplyScalar(snow ? 0.32 : 0.88),
    roughnessMap: dirtPBR.roughnessMap,
    roughness: 0.94,
    metalness: 0.02,
  });

  const terrainMesh = new THREE.Mesh(geo, mat);
  terrainMesh.name = 'waleron_pbr_heightmap_terrain';
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  return terrainMesh;
}

/**
 * O'yin maydonidan tashqaridagi 2 qatlamli ulkan Hisor / Sariosiyo tog' siluetlari (Vista Ring).
 */
export function buildMountainVistaRing(root, {
  zCenter = -125,
  innerRadius = 215,
  outerRadius = 335,
  partNum = 0,
  snow = false,
} = {}) {
  const biome = snow ? CHAPTER_BIOMES.chimyon_alpine : resolveChapterBiome(partNum);
  const vistaGroup = new THREE.Group();
  vistaGroup.name = 'waleron_hisor_vista_ring';

  const rockPBR = envPBR.mountainRock(14, 3);

  const createRingLayer = (radius, heightMax, segs, baseHex, snowThreshold, seed) => {
    const geo = new THREE.CylinderGeometry(radius, radius * 1.08, heightMax, segs, 6, true);
    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);

    const baseC = new THREE.Color(baseHex);
    const mistC = new THREE.Color(biome.fogColor);
    const snowC = new THREE.Color(0xe8eff8);
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const vNorm = (vy + heightMax * 0.5) / heightMax; // 0 (etagida) .. 1 (cho'qqida)

      const ridge =
        0.42 +
        0.28 * Math.abs(Math.sin(ang * 7.0 + seed)) +
        0.18 * Math.abs(Math.cos(ang * 15.0 - seed * 1.7)) +
        0.12 * Math.sin(ang * 29.0 + seed * 2.3);

      const targetTop = heightMax * Math.max(0.18, ridge);
      const newY = -8.0 + vNorm * targetTop;
      const radialJag = 1.0 + (1.0 - vNorm) * 0.08 * Math.sin(ang * 19.0 + vNorm * 5.0);
      pos.setXYZ(i, vx * radialJag, newY, vz * radialJag);

      // Etagi tumanga qo'shiladi, tepasi qoya va qorli cho'qqi!
      c.copy(mistC).lerp(baseC, THREE.MathUtils.smoothstep(vNorm, 0.05, 0.55));
      if (vNorm > snowThreshold && ridge > 0.52) {
        const sk = THREE.MathUtils.smoothstep(vNorm, snowThreshold, 0.96) * biome.snowCap;
        c.lerp(snowC, sk);
      }

      cols[i * 3]     = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: rockPBR.map,
      normalMap: rockPBR.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.95,
      metalness: 0.02,
      side: THREE.BackSide,
      fog: true,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 0, zCenter);
    mesh.frustumCulled = false;
    return mesh;
  };

  // 1-qatlam: Yaqin Hisor/Sariosiyo qoyali tizmasi
  vistaGroup.add(createRingLayer(innerRadius, 78, 96, biome.vistaNear, 0.66, 1.4 + partNum * 0.7));
  // 2-qatlam: Uzoq tumanli va qorli ulkan cho'qqilar
  vistaGroup.add(createRingLayer(outerRadius, 128, 96, biome.vistaFar, 0.54, 4.1 + partNum * 1.1));

  root.add(vistaGroup);
  return vistaGroup;
}

/**
 * Realistik Protsedural Osmon Gumbazi (Sky Dome):
 *  - Gradient osmon (zenit -> o'rta qatlam -> ufq)
 *  - Quyosh yoki Oy diski va nurlanish oreoli
 *  - Asta-sekin shamolda suzib yuruvchi hajmli bulut qatlami (`uTime`)
 *  - Tungi operatsiyalarda (11–12-boblar) miltillovchi yulduzlar!
 */
export function buildProceduralSkyDome(root, scene, partNum = 0) {
  const biome = resolveChapterBiome(partNum);
  const sunDir = new THREE.Vector3().fromArray(biome.sunDir).normalize();

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color(biome.zenith) },
      uMid: { value: new THREE.Color(biome.midSky) },
      uHorizon: { value: new THREE.Color(biome.horizon) },
      uSunColor: { value: new THREE.Color(biome.sunColor) },
      uSunDir: { value: sunDir },
      uTime: { value: 0 },
      uIsNight: { value: biome.isNight ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_Position.z = gl_Position.w * 0.99996;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform float uIsNight;
      varying vec3 vDir;

      float hash21(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float fbmClouds(vec2 p) {
        float s = 0.0;
        s += noise2(p) * 0.55;
        s += noise2(p * 2.13 + vec2(4.2, 1.7)) * 0.28;
        s += noise2(p * 4.41 - vec2(2.1, 6.3)) * 0.17;
        return s;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);

        vec3 sky = mix(uHorizon, uMid, smoothstep(0.0, 0.26, h));
        sky = mix(sky, uZenith, smoothstep(0.22, 0.86, h));

        // Quyosh / Oy oreoli va diski
        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
        float halo = pow(sunDot, uIsNight > 0.5 ? 24.0 : 9.0) * (uIsNight > 0.5 ? 0.28 : 0.42);
        float disc = smoothstep(0.9985, 0.9995, sunDot) * (uIsNight > 0.5 ? 1.15 : 1.65);
        sky += uSunColor * (halo + disc);

        // Tungi yulduzlar
        if (uIsNight > 0.5 && h > 0.08) {
          vec2 starCell = floor(d.xz / (h + 0.15) * 190.0);
          float st = hash21(starCell);
          if (st > 0.9945) {
            float twinkle = 0.65 + 0.35 * sin(uTime * 2.4 + st * 90.0);
            sky += vec3(0.82, 0.90, 1.0) * twinkle * smoothstep(0.08, 0.35, h) * 0.75;
          }
        }

        // Asta harakatlanuvchi protsedural bulut qatlami
        if (h > 0.025) {
          vec2 cloudUv = d.xz / (h + 0.22) * 2.35 + vec2(uTime * 0.012, uTime * 0.006);
          float cl = fbmClouds(cloudUv);
          float mask = smoothstep(0.46, 0.76, cl) * smoothstep(0.025, 0.22, h) * (uIsNight > 0.5 ? 0.26 : 0.44);
          vec3 cloudDark = mix(uMid * 0.72, uHorizon * 0.85, 0.5);
          vec3 cloudLit = mix(cloudDark, uSunColor, 0.45 * pow(sunDot, 3.0) + 0.22 * smoothstep(0.58, 0.82, cl));
          sky = mix(sky, cloudLit, mask);
        }

        gl_FragColor = vec4(sky, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const geo = new THREE.SphereGeometry(380, 32, 18);
  pbr.geoCache?.set('env_sky_dome_geo', geo);
  pbr.matCache?.set(`env_sky_dome_mat_${partNum}`, mat);

  const dome = new THREE.Mesh(geo, mat);
  dome.name = 'waleron_procedural_sky_dome';
  dome.renderOrder = -1000;
  dome.frustumCulled = false;

  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  dome.onBeforeRender = (_renderer, _sc, camera) => {
    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    mat.uniforms.uTime.value = (now - t0) * 0.001;
    if (scene?.fog?.color) {
      mat.uniforms.uHorizon.value.copy(scene.fog.color).lerp(new THREE.Color(biome.horizon), 0.45);
    }
    camera.getWorldPosition(dome.position);
    dome.updateMatrixWorld();
  };

  root.add(dome);
  return dome;
}
