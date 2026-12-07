import * as THREE from 'three';
import { bakeSurfaceBytes } from '../engine/wasm/graphics.js';
import { pbr } from '../engine/pbr.js';

/**
 * WALERON — AAA Protsedural PBR Tekstura Generatori (`src/env/pbrTextures.js`)
 *
 * 512x512 / 1024x1024 o'lchamda haqiqiy PBR uchligi:
 *  - Albedo (`map`, SRGBColorSpace)
 *  - Normal Map (`normalMap`, haqiqiy 3x3 Sobel Height-to-Normal algoritmi bilan!)
 *  - Roughness Map (`roughnessMap`, mikro-yaltirash va chang/namlik farqlari bilan)
 *
 * 7 ta harbiy va tabiiy sirt oilasi:
 *  1. `mountainRock`        — Tog' toshi va qoya (qatlamli kulrang-jigarrang tosh, yoriqlar, lishaynik)
 *  2. `sariosiyoDirtGravel` — Sariosiyo tog' tuprog'i va shag'al (changli tuproq, mayda toshlar, quruq o't dog'lari)
 *  3. `militaryConcrete`    — Eski harbiy beton (plita choklari, yoriqlar, namlik izlari)
 *  4. `corrugatedContainer` — Qovurg'ali temir konteyner (vertikal metall bukilmalar, zang va tirnalishlar)
 *  5. `burlapSandbag`       — Brezent qum qopchalari (to'qima mato fakturasi va chok chiziqlari)
 *  6. `asphaltRoad`         — Asfalt / harbiy yo'l (bitum donalari, yoriqlar va shina izlari)
 *  7. `woodenAmmoCrate`     — Yog'och o'q-dori qutilari (taxta chiziqlari, temir burchaklar va harbiy shtamp)
 */

const PBR_SET_CACHE = new Map();
const PBR_MAT_CACHE = new Map();
let _maxAnisotropy = 8;
let _qualityTier = 'HIGH'; // 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA'

export function configureEnvPBRAnisotropy(webglRenderer, textureQuality = 'HIGH') {
  const hwMax = webglRenderer?.capabilities?.getMaxAnisotropy?.() || 8;
  _maxAnisotropy = hwMax;
  _qualityTier = textureQuality || 'HIGH';

  for (const tex of PBR_SET_CACHE.values()) {
    for (const k of ['map', 'normalMap', 'roughnessMap']) {
      if (tex[k]) {
        tex[k].anisotropy = _maxAnisotropy;
        tex[k].needsUpdate = true;
      }
    }
  }
}

export function getEnvMaxAnisotropy() {
  return _maxAnisotropy;
}

function getTargetResolution(preferred = 512) {
  if (_qualityTier === 'LOW') return Math.min(256, preferred);
  if (_qualityTier === 'MEDIUM') return Math.min(512, preferred);
  return preferred;
}

function hash2D(x, y, seed = 1) {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function valueNoiseTileable(x, y, period, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const x0 = ((xi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y0 = ((yi % period) + period) % period;
  const y1 = (y0 + 1) % period;

  const a = hash2D(x0, y0, seed);
  const b = hash2D(x1, y0, seed);
  const c = hash2D(x0, y1, seed);
  const d = hash2D(x1, y1, seed);

  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

function fbmTileable(u, v, baseFreq = 8, octaves = 4, seed = 1) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let o = 0; o < octaves; o++) {
    sum += valueNoiseTileable(u * freq, v * freq, freq, seed + o * 31) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / (norm || 1);
}

/**
 * 3x3 Sobel filtri yordamida balandlik maydonidan (Float32Array [0..1]) haqiqiy Tangent-Space Normal Map yaratadi.
 */
function bakeSurfaceBytesJS(heightField, roughField, size, strength) {
  const normBytes = new Uint8Array(size * size * 4);
  const roughBytes = new Uint8Array(size * size * 4);
  const mask = size - 1;

  const hAt = (x, y) => heightField[((y & mask) * size) + (x & mask)];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = hAt(x - 1, y - 1);
      const t  = hAt(x,     y - 1);
      const tr = hAt(x + 1, y - 1);
      const l  = hAt(x - 1, y);
      const r  = hAt(x + 1, y);
      const bl = hAt(x - 1, y + 1);
      const b  = hAt(x,     y + 1);
      const br = hAt(x + 1, y + 1);

      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * size + x) * 4;
      normBytes[idx]     = Math.max(0, Math.min(255, Math.round((nx * 0.5 + 0.5) * 255)));
      normBytes[idx + 1] = Math.max(0, Math.min(255, Math.round((ny * 0.5 + 0.5) * 255)));
      normBytes[idx + 2] = Math.max(0, Math.min(255, Math.round((nz * 0.5 + 0.5) * 255)));
      normBytes[idx + 3] = 255;

      const rv = Math.max(20, Math.min(252, Math.round(roughField[y * size + x] * 255)));
      roughBytes[idx]     = rv;
      roughBytes[idx + 1] = rv;
      roughBytes[idx + 2] = rv;
      roughBytes[idx + 3] = 255;
    }
  }

  return { normBytes, roughBytes };
}

function buildNormalAndRoughnessFromHeight(heightField, roughField, size, strength = 2.8) {
  const { normBytes, roughBytes } = bakeSurfaceBytes(heightField, roughField, size, strength)
    ?? bakeSurfaceBytesJS(heightField, roughField, size, strength);
  const normalMap = new THREE.DataTexture(normBytes, size, size, THREE.RGBAFormat);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.magFilter = THREE.LinearFilter;
  normalMap.minFilter = THREE.LinearMipmapLinearFilter;
  normalMap.generateMipmaps = true;
  normalMap.anisotropy = _maxAnisotropy;
  normalMap.needsUpdate = true;

  const roughnessMap = new THREE.DataTexture(roughBytes, size, size, THREE.RGBAFormat);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.magFilter = THREE.LinearFilter;
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.generateMipmaps = true;
  roughnessMap.anisotropy = _maxAnisotropy;
  roughnessMap.needsUpdate = true;

  return { normalMap, roughnessMap };
}

function makeAlbedoDataTexture(albedoBytes, size) {
  const map = new THREE.DataTexture(albedoBytes, size, size, THREE.RGBAFormat);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = _maxAnisotropy;
  map.needsUpdate = true;
  return map;
}

function registerProtectedSet(key, set) {
  pbr.texCache?.set(`env_pbr_${key}_alb`, set.map);
  pbr.texCache?.set(`env_pbr_${key}_nrm`, set.normalMap);
  pbr.texCache?.set(`env_pbr_${key}_rgh`, set.roughnessMap);
  PBR_SET_CACHE.set(key, set);
  return set;
}

function cloneRepeatSet(baseSet, repX, repY, cacheKey) {
  if (repX === 1 && repY === 1) return baseSet;
  if (PBR_SET_CACHE.has(cacheKey)) return PBR_SET_CACHE.get(cacheKey);

  const cloneTex = (src, srgb) => {
    const t = src.clone();
    t.image = src.image;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repX, repY);
    t.anisotropy = _maxAnisotropy;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };

  return registerProtectedSet(cacheKey, {
    map: cloneTex(baseSet.map, true),
    normalMap: cloneTex(baseSet.normalMap, false),
    roughnessMap: cloneTex(baseSet.roughnessMap, false),
  });
}

// ============================================================================
// 1. TOG' TOSHI VA QOYA (mountainRock — 512/1024)
// ============================================================================
function buildMountainRockBase() {
  const key = `mountainRock_base_${getTargetResolution(512)}`;
  if (PBR_SET_CACHE.has(key)) return PBR_SET_CACHE.get(key);

  const size = getTargetResolution(512);
  const alb = new Uint8Array(size * size * 4);
  const hgt = new Float32Array(size * size);
  const rgh = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;

      const strata = Math.sin((v * 9.0 + fbmTileable(u, v, 4, 3, 11) * 1.35) * Math.PI * 2) * 0.5 + 0.5;
      const macro = fbmTileable(u, v, 6, 4, 23);
      const micro = fbmTileable(u, v, 24, 3, 59);
      const crackSignal = Math.abs(fbmTileable(u, v, 8, 4, 97) - 0.5);
      const crack = crackSignal < 0.024 ? (1.0 - crackSignal / 0.024) : 0.0;

      const h = Math.max(0, Math.min(1, macro * 0.52 + strata * 0.28 + micro * 0.20 - crack * 0.58));
      hgt[i] = h;
      rgh[i] = Math.min(0.98, Math.max(0.62, 0.84 + micro * 0.12 - strata * 0.06 + crack * 0.10));

      // Kulrang-jigarrang Hisor/Sariosiyo qoya ohangi + lishaynik dog'lari
      const lichen = macro > 0.68 && micro > 0.54 ? (macro - 0.68) * 1.4 : 0;
      const baseLum = 78 + h * 68 - crack * 46;
      const r = Math.round(baseLum * 1.04 - lichen * 10);
      const g = Math.round(baseLum * 0.99 + lichen * 14);
      const b = Math.round(baseLum * 0.92 - lichen * 12);

      const o = i * 4;
      alb[o]     = Math.max(18, Math.min(225, r));
      alb[o + 1] = Math.max(18, Math.min(225, g));
      alb[o + 2] = Math.max(18, Math.min(225, b));
      alb[o + 3] = 255;
    }
  }

  const map = makeAlbedoDataTexture(alb, size);
  const { normalMap, roughnessMap } = buildNormalAndRoughnessFromHeight(hgt, rgh, size, 3.4);
  return registerProtectedSet(key, { map, normalMap, roughnessMap });
}

// ============================================================================
// 2. SARIOSIYO TOG' TUPROG'I VA SHAG'AL (sariosiyoDirtGravel — 1024/512)
// ============================================================================
function buildSariosiyoDirtBase() {
  const key = `sariosiyoDirt_base_${getTargetResolution(1024)}`;
  if (PBR_SET_CACHE.has(key)) return PBR_SET_CACHE.get(key);

  const size = getTargetResolution(1024);
  const alb = new Uint8Array(size * size * 4);
  const hgt = new Float32Array(size * size);
  const rgh = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;

      const soil = fbmTileable(u, v, 8, 4, 131);
      const grit = fbmTileable(u, v, 32, 3, 197);
      const pebbleNoise = hash2D(Math.floor(u * 64), Math.floor(v * 64), 313);
      const cellU = (u * 64) % 1 - 0.5;
      const cellV = (v * 64) % 1 - 0.5;
      const pebble = pebbleNoise > 0.78 ? Math.max(0, 1 - Math.hypot(cellU, cellV) * 2.8) : 0;
      const dryGrass = fbmTileable(u, v, 5, 3, 409) > 0.62 ? (fbmTileable(u, v, 16, 2, 433) * 0.65) : 0;

      const h = Math.max(0, Math.min(1, soil * 0.48 + grit * 0.28 + pebble * 0.36));
      hgt[i] = h;
      rgh[i] = Math.min(0.99, Math.max(0.72, 0.90 + grit * 0.08 - pebble * 0.14));

      let r = 124 + soil * 36 + grit * 14;
      let g = 110 + soil * 32 + grit * 12;
      let b = 86 + soil * 24 + grit * 10;

      if (pebble > 0.05) {
        const pShade = pebbleNoise > 0.89 ? 156 : 82;
        r = THREE.MathUtils.lerp(r, pShade, pebble * 0.8);
        g = THREE.MathUtils.lerp(g, pShade - 2, pebble * 0.8);
        b = THREE.MathUtils.lerp(b, pShade - 6, pebble * 0.8);
      }
      if (dryGrass > 0.05) {
        r = THREE.MathUtils.lerp(r, 118, dryGrass * 0.55);
        g = THREE.MathUtils.lerp(g, 114, dryGrass * 0.55);
        b = THREE.MathUtils.lerp(b, 68, dryGrass * 0.55);
      }

      const o = i * 4;
      alb[o]     = Math.max(24, Math.min(230, Math.round(r)));
      alb[o + 1] = Math.max(24, Math.min(230, Math.round(g)));
      alb[o + 2] = Math.max(20, Math.min(220, Math.round(b)));
      alb[o + 3] = 255;
    }
  }

  const map = makeAlbedoDataTexture(alb, size);
  const { normalMap, roughnessMap } = buildNormalAndRoughnessFromHeight(hgt, rgh, size, 2.9);
  return registerProtectedSet(key, { map, normalMap, roughnessMap });
}

// ============================================================================
// 3. ESKI HARBIY BETON (militaryConcrete — 512)
// ============================================================================
function buildMilitaryConcreteBase() {
  const key = `militaryConcrete_base_${getTargetResolution(512)}`;
  if (PBR_SET_CACHE.has(key)) return PBR_SET_CACHE.get(key);

  const size = getTargetResolution(512);
  const alb = new Uint8Array(size * size * 4);
  const hgt = new Float32Array(size * size);
  const rgh = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;

      const pores = fbmTileable(u, v, 24, 3, 521);
      const stain = fbmTileable(u, v, 5, 4, 577);
      const damp = Math.max(0, 1 - v * 2.6) * (0.4 + stain * 0.6); // Pastki qismida namlik izi
      const seamX = Math.min(u, 1 - u) < 0.009 || Math.abs(u - 0.5) < 0.006 ? 1 : 0;
      const seamY = Math.min(v, 1 - v) < 0.009 || Math.abs(v - 0.5) < 0.006 ? 1 : 0;
      const seam = Math.max(seamX, seamY);
      const crackVal = Math.abs(fbmTileable(u, v, 7, 4, 613) - 0.49);
      const crack = crackVal < 0.014 ? (1 - crackVal / 0.014) : 0;

      hgt[i] = Math.max(0, Math.min(1, 0.58 + pores * 0.24 - seam * 0.45 - crack * 0.42));
      rgh[i] = Math.min(0.97, Math.max(0.48, 0.86 + pores * 0.08 - damp * 0.26));

      const base = 122 + pores * 28 + (stain - 0.5) * 26 - damp * 34 - seam * 38 - crack * 36;
      const o = i * 4;
      alb[o]     = Math.max(28, Math.min(220, Math.round(base * 0.99)));
      alb[o + 1] = Math.max(30, Math.min(222, Math.round(base * 1.01)));
      alb[o + 2] = Math.max(32, Math.min(226, Math.round(base * 1.03)));
      alb[o + 3] = 255;
    }
  }

  const map = makeAlbedoDataTexture(alb, size);
  const { normalMap, roughnessMap } = buildNormalAndRoughnessFromHeight(hgt, rgh, size, 2.5);
  return registerProtectedSet(key, { map, normalMap, roughnessMap });
}

// ============================================================================
// 4. QOVURG'ALI TEMIR KONTEYNER (corrugatedContainer — 512)
// ============================================================================
function buildCorrugatedContainerBase() {
  const key = `corrugatedContainer_base_${getTargetResolution(512)}`;
  if (PBR_SET_CACHE.has(key)) return PBR_SET_CACHE.get(key);

  const size = getTargetResolution(512);
  const alb = new Uint8Array(size * size * 4);
  const hgt = new Float32Array(size * size);
  const rgh = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;

      // 18 ta trapetsiya shaklidagi vertikal metall qovurg'alar
      const ribWave = Math.sin(u * 18 * Math.PI * 2);
      const ribTrap = THREE.MathUtils.clamp(ribWave * 1.85, -1, 1) * 0.5 + 0.5;
      const wear = fbmTileable(u, v, 10, 4, 701);
      const rustMask = wear > 0.66 ? Math.min(1, (wear - 0.66) * 3.2) : 0;
      const scratch = Math.abs(fbmTileable(u * 0.5, v * 4, 16, 2, 739) - 0.5) < 0.012 ? 1 : 0;

      hgt[i] = Math.max(0, Math.min(1, ribTrap * 0.78 + wear * 0.14 - rustMask * 0.12 + scratch * 0.08));
      rgh[i] = Math.min(0.95, Math.max(0.28, 0.46 + rustMask * 0.44 - scratch * 0.16 + (1 - ribTrap) * 0.08));

      // Neytral kulrang-oq asosiy bo'yoq (material.color orqali yashil/ko'k/qum/qizil konteynerlarga bo'yaladi) + zang dog'i!
      let r = 188 + ribTrap * 26 - (1 - wear) * 20;
      let g = 190 + ribTrap * 26 - (1 - wear) * 20;
      let b = 192 + ribTrap * 26 - (1 - wear) * 20;

      if (rustMask > 0.02) {
        r = THREE.MathUtils.lerp(r, 128, rustMask * 0.82);
        g = THREE.MathUtils.lerp(g, 66, rustMask * 0.82);
        b = THREE.MathUtils.lerp(b, 38, rustMask * 0.82);
      }
      if (scratch) {
        r = Math.min(242, r + 36);
        g = Math.min(242, g + 36);
        b = Math.min(245, b + 38);
      }

      const o = i * 4;
      alb[o]     = Math.round(r);
      alb[o + 1] = Math.round(g);
      alb[o + 2] = Math.round(b);
      alb[o + 3] = 255;
    }
  }

  const map = makeAlbedoDataTexture(alb, size);
  const { normalMap, roughnessMap } = buildNormalAndRoughnessFromHeight(hgt, rgh, size, 3.8);
  return registerProtectedSet(key, { map, normalMap, roughnessMap });
}

// ============================================================================
// 5. BREZENT QUM QOPCHALARI (burlapSandbag — 512)
// ============================================================================
function buildBurlapSandbagBase() {
  const key = `burlapSandbag_base_${getTargetResolution(512)}`;
  if (PBR_SET_CACHE.has(key)) return PBR_SET_CACHE.get(key);

  const size = getTargetResolution(512);
  const alb = new Uint8Array(size * size * 4);
  const hgt = new Float32Array(size * size);
  const rgh = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;

      const warp = Math.sin(u * 96 * Math.PI * 2) * 0.5 + 0.5;
      const weft = Math.sin(v * 96 * Math.PI * 2) * 0.5 + 0.5;
      const checker = ((Math.floor(u * 96) + Math.floor(v * 96)) & 1) === 0 ? warp : weft;
      const dust = fbmTileable(u, v, 6, 3, 811);
      const stitch = Math.abs(v - 0.5) < 0.012 && ((Math.floor(u * 48) & 1) === 0) ? 1 : 0;

      hgt[i] = Math.max(0, Math.min(1, checker * 0.62 + dust * 0.26 + stitch * 0.25));
      rgh[i] = Math.min(0.99, Math.max(0.80, 0.91 + (1 - checker) * 0.06));

      const shade = 148 + checker * 28 + (dust - 0.5) * 32 - stitch * 28;
      const o = i * 4;
      alb[o]     = Math.max(45, Math.min(230, Math.round(shade * 1.04)));
      alb[o + 1] = Math.max(42, Math.min(220, Math.round(shade * 0.95)));
      alb[o + 2] = Math.max(32, Math.min(195, Math.round(shade * 0.74)));
      alb[o + 3] = 255;
    }
  }

  const map = makeAlbedoDataTexture(alb, size);
  const { normalMap, roughnessMap } = buildNormalAndRoughnessFromHeight(hgt, rgh, size, 2.4);
  return registerProtectedSet(key, { map, normalMap, roughnessMap });
}

// ============================================================================
// 6. ASFALT / HARBIY YO'L (asphaltRoad — 512)
// ============================================================================
function buildAsphaltRoadBase() {
  const key = `asphaltRoad_base_${getTargetResolution(512)}`;
  if (PBR_SET_CACHE.has(key)) return PBR_SET_CACHE.get(key);

  const size = getTargetResolution(512);
  const alb = new Uint8Array(size * size * 4);
  const hgt = new Float32Array(size * size);
  const rgh = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;

      const aggregate = fbmTileable(u, v, 48, 2, 907);
      const patch = fbmTileable(u, v, 5, 3, 941);
      const crackNoise = Math.abs(fbmTileable(u, v, 8, 4, 977) - 0.5);
      const crack = crackNoise < 0.013 ? (1 - crackNoise / 0.013) : 0;

      // Ikki tomonda BTR / harbiy yuk mashinasi shina protektori izi
      const trackDist = Math.min(Math.abs(u - 0.28), Math.abs(u - 0.72));
      const tread = trackDist < 0.075
        ? (1 - trackDist / 0.075) * (0.5 + 0.5 * Math.sin(v * 64 * Math.PI * 2))
        : 0;

      hgt[i] = Math.max(0, Math.min(1, 0.52 + aggregate * 0.30 - crack * 0.46 - tread * 0.16));
      rgh[i] = Math.min(0.98, Math.max(0.55, 0.84 + aggregate * 0.10 - tread * 0.14));

      const lum = 66 + aggregate * 26 + (patch - 0.5) * 18 - crack * 28 + tread * 12;
      const o = i * 4;
      alb[o]     = Math.max(20, Math.min(175, Math.round(lum * 1.01)));
      alb[o + 1] = Math.max(20, Math.min(175, Math.round(lum * 1.00)));
      alb[o + 2] = Math.max(22, Math.min(180, Math.round(lum * 1.02)));
      alb[o + 3] = 255;
    }
  }

  const map = makeAlbedoDataTexture(alb, size);
  const { normalMap, roughnessMap } = buildNormalAndRoughnessFromHeight(hgt, rgh, size, 2.7);
  return registerProtectedSet(key, { map, normalMap, roughnessMap });
}

// ============================================================================
// 7. YOG'OCH O'Q-DORI QUTILARI (woodenAmmoCrate — 512, temir burchaklar va shtamp!)
// ============================================================================
function buildWoodenAmmoCrateBase() {
  const key = `woodenAmmoCrate_base_${getTargetResolution(512)}`;
  if (PBR_SET_CACHE.has(key)) return PBR_SET_CACHE.get(key);

  const size = getTargetResolution(512);
  const hgt = new Float32Array(size * size);
  const rgh = new Float32Array(size * size);

  let albBytes = null;
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    if (g) {
      g.fillStyle = '#6f5335';
      g.fillRect(0, 0, size, size);

      // 5 ta gorizontal taxta va tabiiy yog'och tolalari
      const plankH = size / 5;
      for (let p = 0; p < 5; p++) {
        const py = p * plankH;
        const tone = p % 2 === 0 ? '#785a3a' : '#694d30';
        g.fillStyle = tone;
        g.fillRect(0, py + 2, size, plankH - 4);

        for (let row = 0; row < plankH; row += 2) {
          const grain = Math.sin((row + p * 19) * 0.22) * 12;
          g.fillStyle = grain > 0 ? `rgba(165,128,84,${grain * 0.015})` : `rgba(38,24,12,${-grain * 0.018})`;
          g.fillRect(0, py + row, size, 2);
        }
        g.fillStyle = '#24180d';
        g.fillRect(0, py, size, 3);
      }

      // Yon ramka reykalar
      const frameW = Math.round(size * 0.085);
      g.fillStyle = '#5e4429';
      g.fillRect(0, 0, frameW, size);
      g.fillRect(size - frameW, 0, frameW, size);

      // Qoraygan temir burchak qoplamalari va mixlar
      const ironS = Math.round(size * 0.15);
      g.fillStyle = '#262b30';
      for (const [ix, iy] of [[0, 0], [size - ironS, 0], [0, size - ironS], [size - ironS, size - ironS]]) {
        g.fillRect(ix, iy, ironS, Math.round(ironS * 0.42));
        g.fillRect(ix, iy, Math.round(ironS * 0.42), ironS);
      }

      // Harbiy trafaret shtampi
      g.save();
      g.fillStyle = 'rgba(232, 214, 168, 0.76)';
      g.font = `bold ${Math.round(size * 0.068)}px monospace`;
      if (g.textAlign !== undefined) g.textAlign = 'center';
      g.fillText('7.62×39 // O‘Q-DORI', size * 0.5, size * 0.48);
      g.strokeStyle = 'rgba(217, 119, 6, 0.72)';
      g.lineWidth = Math.max(2, Math.round(size * 0.006));
      g.strokeRect(size * 0.18, size * 0.36, size * 0.64, size * 0.24);
      g.font = `bold ${Math.round(size * 0.045)}px monospace`;
      g.fillStyle = 'rgba(235, 180, 72, 0.78)';
      g.fillText('LOT 2000-UZ · HARBIY ZAXIRA', size * 0.5, size * 0.56);
      g.restore();

      try {
        const imgData = g.getImageData(0, 0, size, size);
        if (imgData?.data) albBytes = new Uint8Array(imgData.data);
      } catch {}
    }
  }

  if (!albBytes) {
    albBytes = new Uint8Array(size * size * 4);
  }

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const i = y * size + x;
      const grain = fbmTileable(u * 0.4, v * 4.0, 16, 3, 1013);
      const plankGap = ((v * 5) % 1) < 0.035 ? 1 : 0;
      const inCorner = (u < 0.15 || u > 0.85) && (v < 0.15 || v > 0.85) ? 1 : 0;
      const inFrame = (u < 0.085 || u > 0.915) ? 1 : 0;

      hgt[i] = Math.max(0, Math.min(1, 0.48 + grain * 0.22 - plankGap * 0.38 + inFrame * 0.18 + inCorner * 0.22));
      rgh[i] = inCorner ? 0.42 : (0.78 + grain * 0.14);

      if (albBytes[i * 4 + 3] === 0) {
        const o = i * 4;
        const wCol = inCorner ? 42 : Math.round(104 + grain * 36 - plankGap * 48);
        albBytes[o]     = inCorner ? 40 : wCol;
        albBytes[o + 1] = inCorner ? 44 : Math.round(wCol * 0.74);
        albBytes[o + 2] = inCorner ? 50 : Math.round(wCol * 0.46);
        albBytes[o + 3] = 255;
      }
    }
  }

  const map = makeAlbedoDataTexture(albBytes, size);
  const { normalMap, roughnessMap } = buildNormalAndRoughnessFromHeight(hgt, rgh, size, 2.6);
  return registerProtectedSet(key, { map, normalMap, roughnessMap });
}

export const envPBR = {
  mountainRock(repX = 2, repY = 2) {
    return cloneRepeatSet(buildMountainRockBase(), repX, repY, `mountainRock_${repX}_${repY}_${_qualityTier}`);
  },
  sariosiyoDirtGravel(repX = 18, repY = 48) {
    return cloneRepeatSet(buildSariosiyoDirtBase(), repX, repY, `sariosiyoDirt_${repX}_${repY}_${_qualityTier}`);
  },
  militaryConcrete(repX = 2, repY = 2) {
    return cloneRepeatSet(buildMilitaryConcreteBase(), repX, repY, `militaryConcrete_${repX}_${repY}_${_qualityTier}`);
  },
  corrugatedContainer(repX = 2, repY = 1) {
    return cloneRepeatSet(buildCorrugatedContainerBase(), repX, repY, `corrugatedContainer_${repX}_${repY}_${_qualityTier}`);
  },
  burlapSandbag(repX = 1, repY = 1) {
    return cloneRepeatSet(buildBurlapSandbagBase(), repX, repY, `burlapSandbag_${repX}_${repY}_${_qualityTier}`);
  },
  asphaltRoad(repX = 4, repY = 24) {
    return cloneRepeatSet(buildAsphaltRoadBase(), repX, repY, `asphaltRoad_${repX}_${repY}_${_qualityTier}`);
  },
  woodenAmmoCrate(repX = 1, repY = 1) {
    return cloneRepeatSet(buildWoodenAmmoCrateBase(), repX, repY, `woodenAmmoCrate_${repX}_${repY}_${_qualityTier}`);
  },

  /**
   * Umumiy keshlangan MeshStandardMaterial yaratuvchisi (60 FPS — bir xil materiallarni qayta ishlatadi!)
   */
  getSharedMaterial(key, factory) {
    const fullKey = `${key}_${_qualityTier}`;
    if (PBR_MAT_CACHE.has(fullKey)) return PBR_MAT_CACHE.get(fullKey);
    const mat = factory();
    PBR_MAT_CACHE.set(fullKey, mat);
    pbr.matCache?.set(`env_shared_mat_${fullKey}`, mat);
    return mat;
  },
};
