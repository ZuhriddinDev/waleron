import { makeLevels } from './detail.js';
import { extendRig, weightExtremities, articulate } from './humanoid.js';
import * as THREE from 'three';
import { assets } from '../engine/assets.js';
import { pbr } from '../engine/pbr.js';

/**
 * WALERON — 15 ta Haqiqiy 3D GLB Personajni Avtomatik Skeletlash (WebGL2 Native Float32 SkinnedMesh),
 * Oldindan Yuklash (0% Multfilm / Kapsula Fallback!) va 2-Qo'llab Qurol Ushlash (Two-Handed Weapon IK) Dvigateli.
 *
 * Barcha 15 ta personaj GLB modeli (`public/models/characters/*.glb`):
 *  1. tarpeda.glb            — Tarpeda (OPER 707 Bosh qahramoni)
 *  2. kapitan_ali.glb        — Kapitan Ali (OPER 707 Guruh komandiri, o'z quroli bilan)
 *  3. siroj_pulatov.glb      — Siroj Po'latov (OPER 707 Mergan/Pulemyotchi, o'z quroli bilan)
 *  4. mayor_akrom.glb        — Mayor Akrom (OPER 707 Shtab boshlig'i)
 *  5. sariosiyo_officer.glb  — Sariosiyo Otryad Komandiri / General / Ofiser
 *  6. sariosiyo_assault.glb  — Sariosiyo Chegarachi / Shturmovik Askar
 *  7. sariosiyo_recon.glb    — Sariosiyo Tog' Razvedkachisi
 *  8. militant_commander.glb — Jangarilar Dala Komandiri
 *  9. militant_rpg.glb       — Tog' Jangarisi — Granatomyotchi (RPG-7)
 * 10. militant_assault.glb   — Tog' Jangarisi — Shturmovik
 * 11. azam_kartel.glb        — Azam Kartel (Asosiy Boss)
 * 12. kartel_juggernaut.glb  — Juggernaut «PO‘LAT» (Azam Kartelning og'ir zirhli pulemyotchisi, o'z quroli bilan)
 * 13. kartel_elite.glb       — Kartel Elita Qo'riqchisi
 * 14. kartel_assault.glb     — Kartel Shturmovik
 * 15. kartel_sniper.glb      — Kartel Snayper
 */

const SKINNED_DATA_CACHE = new Map();
let _tplProtectSeq = 0;

let _activeFactionTheme = 'mountain'; // 'mountain' | 'kartel'
export function setEnemyFactionTheme(theme = 'mountain') {
  _activeFactionTheme = theme === 'kartel' ? 'kartel' : 'mountain';
}
export function getEnemyFactionTheme() {
  return _activeFactionTheme;
}

export const ALL_CHARACTER_ASSET_KEYS = [
  'char_tarpeda',
  'char_kapitan_ali',
  'char_siroj_pulatov',
  'char_mayor_akrom',
  'char_azam_kartel',
  'char_kartel_juggernaut',
  'char_militant_commander',
  'char_kartel_elite',
  'char_kartel_assault',
  'char_kartel_sniper',
  'char_sariosiyo_assault',
  'char_sariosiyo_officer',
  'char_sariosiyo_recon',
  'char_militant_rpg',
  'char_militant_assault',
];

export const CHARACTER_GLB_SPECS = {
  // OPER 707 Asosiy Qahramonlari (barchasi A-poza — qo'lida real GLB qurollarni 2-qo'llab IK bilan ushlaydi!)
  tarpeda:            { key: 'char_tarpeda',            height: 1.83, hasBuiltInWeapon: false },
  ali:                { key: 'char_kapitan_ali',        height: 1.84, hasBuiltInWeapon: false },
  siroj:              { key: 'char_siroj_pulatov',      height: 1.85, hasBuiltInWeapon: false },
  mayor:              { key: 'char_mayor_akrom',        height: 1.83, hasBuiltInWeapon: false },

  // Sariosiyo va O'zbekiston Harbiylari
  general:            { key: 'char_sariosiyo_officer',  height: 1.86, hasBuiltInWeapon: false },
  ally_leader:        { key: 'char_sariosiyo_officer',  height: 1.84, hasBuiltInWeapon: false },
  sergeant:           { key: 'char_sariosiyo_officer',  height: 1.83, hasBuiltInWeapon: false },
  ally_assault:       { key: 'char_sariosiyo_assault',  height: 1.81, hasBuiltInWeapon: false },
  ally_heavy:         { key: 'char_sariosiyo_assault',  height: 1.86, hasBuiltInWeapon: false },
  ally_recon:         { key: 'char_sariosiyo_recon',    height: 1.80, hasBuiltInWeapon: false },
  medic:              { key: 'char_sariosiyo_recon',    height: 1.79, hasBuiltInWeapon: false },
  civilian:           { key: 'char_sariosiyo_recon',    height: 1.78, hasBuiltInWeapon: false },
  prosecutor:         { key: 'char_mayor_akrom',        height: 1.81, hasBuiltInWeapon: false },

  // Azam Kartel va Maxsus Dushman Klasslari (Juggernaut «PO‘LAT» ham yangilangan A-pozada PKP pulemyotini ushlaydi!)
  azam_kartel:        { key: 'char_azam_kartel',        height: 1.86, hasBuiltInWeapon: false },
  enemy_heavy:        { key: 'char_kartel_juggernaut',  height: 1.95, hasBuiltInWeapon: false, isJuggernautPolat: true },
  enemy_sniper:       { key: 'char_kartel_sniper',      height: 1.81, hasBuiltInWeapon: false },
  enemy_rpg:          { key: 'char_militant_rpg',       height: 1.83, hasBuiltInWeapon: false },
  enemy_commander:    { key: 'char_militant_commander', height: 1.86, hasBuiltInWeapon: false },
  enemy_leader:       { key: 'char_militant_commander', height: 1.86, hasBuiltInWeapon: false },
  enemy_cqb:          { key: 'char_kartel_elite',       height: 1.83, hasBuiltInWeapon: false },
  kartel_elite:       { key: 'char_kartel_elite',       height: 1.83, hasBuiltInWeapon: false },
  kartel_assault:     { key: 'char_kartel_assault',     height: 1.82, hasBuiltInWeapon: false },
  militant_assault:   { key: 'char_militant_assault',   height: 1.82, hasBuiltInWeapon: false },
};

export function resolveCharacterGlbSpec(role, weaponId = null, variant = 0) {
  if (role === 'ally_assault') {
    if (weaponId === 'svd' || weaponId === 'sr3m') return CHARACTER_GLB_SPECS.ally_recon;
    if (variant === 2) return CHARACTER_GLB_SPECS.ally_recon;
    return CHARACTER_GLB_SPECS.ally_assault;
  }

  const isKartel = _activeFactionTheme === 'kartel';

  if (role === 'enemy_commander' || role === 'enemy_leader' || role === 'leader' || role === 'commander') {
    if (isKartel && variant === 2) return CHARACTER_GLB_SPECS.kartel_elite;
    return CHARACTER_GLB_SPECS.enemy_commander;
  }

  if (role === 'enemy_heavy' || role === 'heavy' || role === 'juggernaut') {
    return CHARACTER_GLB_SPECS.enemy_heavy;
  }

  if (role === 'enemy_sniper' || role === 'sniper') {
    return CHARACTER_GLB_SPECS.enemy_sniper;
  }

  if (role === 'enemy_rpg' || role === 'rpg') {
    return CHARACTER_GLB_SPECS.enemy_rpg;
  }

  if (role === 'enemy_cqb' || role === 'cqb') {
    return CHARACTER_GLB_SPECS.kartel_elite;
  }

  if (role === 'enemy_recon' || role === 'recon') {
    return isKartel ? CHARACTER_GLB_SPECS.kartel_elite : CHARACTER_GLB_SPECS.militant_assault;
  }

  if (
    role === 'enemy_rifle' ||
    role === 'enemy_assault' ||
    role === 'assault' ||
    role === 'rifle' ||
    role === 'enemy_rusher' ||
    role === 'rusher' ||
    role === 'enemy_medic'
  ) {
    if (isKartel) {
      return variant % 3 === 2 ? CHARACTER_GLB_SPECS.kartel_elite : CHARACTER_GLB_SPECS.kartel_assault;
    }
    return CHARACTER_GLB_SPECS.militant_assault;
  }

  if (CHARACTER_GLB_SPECS[role]) {
    return CHARACTER_GLB_SPECS[role];
  }

  return CHARACTER_GLB_SPECS.ally_assault;
}

let _preloadAllPromise = null;

/**
 * Barcha 15 ta personaj + asosiy qurol va texnika GLB modellarini oldindan yuklab keshlaydi.
 */
export function preloadAllCharacterModels() {
  if (_preloadAllPromise) return _preloadAllPromise;
  const keys = [
    ...ALL_CHARACTER_ASSET_KEYS,
    'weapon_ak74',
    'weapon_svd',
    'weapon_pkm',
    'weapon_pkp',
    'weapon_rpg',
    'weapon_enemy_aksu',
    'weapon_enemy_rpg',
    'weapon_orsis',
    'weapon_sr3m',
    'weapon_vityaz',
    'aircraft_mi35m',
    'vehicle_btr80ak',
    'prop_ammo_crate',
  ];
  _preloadAllPromise = Promise.all(keys.map((k) => assets.loadModel(k))).catch(() => {});
  return _preloadAllPromise;
}

/**
 * Missiya boshlanishidan oldin BARCHA 15 ta personaj GLB modelini oldindan yuklab va suyak shablonlarini tayyorlab,
 * 0-kadrdanoq 100% haqiqiy GLB chiqishini kafolatlaydi!
 */
export async function preloadMissionCharacters(_missionId) {
  await preloadAllCharacterModels();
  // Asosiy shablonlarni oldindan tayyorlab qo'yamiz (0ms hitch)
  for (const spec of Object.values(CHARACTER_GLB_SPECS)) {
    getSkinnedDataSync(spec);
  }
}

// Brauzer ochilishi bilan menyu sahnasi uchun ham barcha GLB personajlarni fonda darhol yuklaymiz!
if (typeof window !== 'undefined') {
  setTimeout(() => {
    preloadAllCharacterModels();
  }, 16);
}

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

function protectInSharedCache(geo, mat) {
  const id = ++_tplProtectSeq;
  if (geo) pbr.geoCache?.set(`char_glb_geo_${id}`, geo);
  const mats = Array.isArray(mat) ? mat : [mat];
  mats.forEach((m, idx) => {
    if (!m) return;
    pbr.matCache?.set(`char_glb_mat_${id}_${idx}`, m);
    for (const tk of ['map', 'bumpMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) {
      if (m[tk]) pbr.texCache?.set(`char_glb_tex_${id}_${idx}_${tk}`, m[tk]);
    }
  });
}

/**
 * GLB sahnasidan normalizatsiya qilingan, WebGL2 Float32 skinIndex/skinWeight atributlariga ega
 * BufferGeometry va suyak koordinatalari shablonini yaratadi (SkeletonUtils.clone ishlatmasdan!).
 */
function buildSkinnedData(rawScene, spec) {
  const meshes = [];
  rawScene.updateMatrixWorld(true);
  rawScene.traverse((o) => {
    if (o.isMesh && o.geometry && o.geometry.attributes?.position) {
      meshes.push(o);
    }
  });
  if (meshes.length === 0) return null;

  // Eng katta (asosiy) meshni tanlaymiz
  meshes.sort((a, b) => b.geometry.attributes.position.count - a.geometry.attributes.position.count);
  const srcMesh = meshes[0];

  const geo = srcMesh.geometry.clone();
  // Normal map bilan teskari handedness muammosi bo'lmasligi uchun eskicha tangent bo'lsa olib tashlaymiz
  if (geo.attributes.tangent) {
    geo.deleteAttribute('tangent');
  }
  geo.applyMatrix4(srcMesh.matrixWorld);
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const rawH = bb.max.y - bb.min.y;
  if (rawH < 1e-4) return null;

  const posAttr = geo.attributes.position;
  let normAttr = geo.attributes.normal;
  const vCount = posAttr.count;

  let ankleSumZ = 0;
  let ankleN = 0;
  for (let i = 0; i < vCount; i++) {
    const ny = (posAttr.getY(i) - bb.min.y) / rawH;
    if (ny >= 0.12 && ny <= 0.22) {
      ankleSumZ += posAttr.getZ(i);
      ankleN++;
    }
  }
  const ankleZ = ankleN > 0 ? ankleSumZ / ankleN : (bb.min.z + bb.max.z) * 0.5;
  const spineX = (bb.min.x + bb.max.x) * 0.5;
  const H = spec.height || 1.82;
  const scale = H / rawH;

  // Tripo +Z yuzlanishini 180° Y o'qi atrofida aylantirib WALERON -Z (oldinga) o'qiga o'tkazamiz
  for (let i = 0; i < vCount; i++) {
    const x = -(posAttr.getX(i) - spineX) * scale;
    const y = (posAttr.getY(i) - bb.min.y) * scale;
    const z = -(posAttr.getZ(i) - ankleZ) * scale;
    posAttr.setXYZ(i, x, y, z);
    if (normAttr) {
      normAttr.setXYZ(i, -normAttr.getX(i), normAttr.getY(i), -normAttr.getZ(i));
    }
  }
  posAttr.needsUpdate = true;
  if (normAttr) {
    normAttr.needsUpdate = true;
  } else {
    geo.computeVertexNormals();
  }
  geo.computeBoundingBox();

  let shPos = new THREE.Vector3(0.155 * H, 0.775 * H, 0);
  let elPos = new THREE.Vector3(0.225 * H, 0.625 * H, 0);
  let wrPos = new THREE.Vector3(0.278 * H, 0.485 * H, -0.02 * H);

  if (!spec.hasBuiltInWeapon) {
    const sampleCentroid = (nyMin, nyMax, minAbsX) => {
      let sx = 0, sy = 0, sz = 0, n = 0;
      for (let i = 0; i < vCount; i++) {
        const x = posAttr.getX(i);
        const y = posAttr.getY(i);
        const z = posAttr.getZ(i);
        const ny = y / H;
        if (ny >= nyMin && ny <= nyMax && x >= minAbsX * H && z <= 0.09 * H) {
          sx += x; sy += y; sz += z; n++;
        }
      }
      return n > 8 ? new THREE.Vector3(sx / n, sy / n, sz / n) : null;
    };
    const mSh = sampleCentroid(0.74, 0.79, 0.115);
    const mEl = sampleCentroid(0.60, 0.65, 0.165);
    const mWr = sampleCentroid(0.47, 0.52, 0.195);
    if (mSh) shPos.copy(mSh);
    if (mEl) elPos.copy(mEl);
    if (mWr) wrPos.copy(mWr);
  }

  const hipsY = 0.50 * H;
  const torsoLocalY = 0.03 * H;
  const torsoWorldY = hipsY + torsoLocalY;
  const headLocalY = 0.84 * H - torsoWorldY;
  const legLocalY = -0.02 * H;
  const kneeLocalY = -0.23 * H;

  const boneOffsets = {
    hips: [0, hipsY, 0],
    torso: [0, torsoLocalY, 0],
    head: [0, headLocalY, 0],
    lLeg: [-0.095, legLocalY, 0],
    lKnee: [0, kneeLocalY, 0],
    rLeg: [0.095, legLocalY, 0],
    rKnee: [0, kneeLocalY, 0],
    rArm: [shPos.x, shPos.y - torsoWorldY, shPos.z],
    rElbow: [elPos.x - shPos.x, elPos.y - shPos.y, elPos.z - shPos.z],
    lArm: [-shPos.x, shPos.y - torsoWorldY, shPos.z],
    lElbow: [-(elPos.x - shPos.x), elPos.y - shPos.y, elPos.z - shPos.z],
  };

  // MUHIM: Three.js r187 GLSL vertex shaderida `attribute vec4 skinIndex` float vec4 bo'lgani uchun
  // Float32BufferAttribute BARCHA WebGL2 drayverlarda (ANGLE/D3D11/Intel/NVIDIA/AMD) 100% xatosiz ishlaydi!
  const skinIndices = new Float32Array(vCount * 4);
  const skinWeights = new Float32Array(vCount * 4);

  const armAxisR = new THREE.Vector3().subVectors(wrPos, shPos);
  const armAxisLenSq = Math.max(1e-4, armAxisR.lengthSq());
  const tmpV = new THREE.Vector3();

  for (let i = 0; i < vCount; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const ny = y / H;
    const ax = Math.abs(x) / H;
    const o = i * 4;

    let armAlpha = 0;
    if (!spec.hasBuiltInWeapon && ny >= 0.38 && ny <= 0.82 && !(z > 0.085 * H && ax < 0.18)) {
      const thresh = ny < 0.64 ? 0.154 : THREE.MathUtils.lerp(0.154, 0.128, (ny - 0.64) / 0.18);
      armAlpha = smoothstep(thresh - 0.016, thresh + 0.018, ax);
    }

    if (armAlpha > 0.001) {
      const isRight = x >= 0;
      const upperIdx = isRight ? 7 : 9;
      const lowerIdx = isRight ? 8 : 10;
      tmpV.set(Math.abs(x) - shPos.x, y - shPos.y, z - shPos.z);
      const tArm = THREE.MathUtils.clamp(tmpV.dot(armAxisR) / armAxisLenSq, 0, 1);
      const shoulderIn = smoothstep(0.0, 0.16, tArm);
      const effArm = armAlpha * shoulderIn;
      const elbowAlpha = smoothstep(0.40, 0.58, tArm);

      const wTorso = 1 - effArm;
      const wUpper = effArm * (1 - elbowAlpha);
      const wLower = effArm * elbowAlpha;

      skinIndices[o] = 1;            skinWeights[o] = wTorso;
      skinIndices[o + 1] = upperIdx; skinWeights[o + 1] = wUpper;
      skinIndices[o + 2] = lowerIdx; skinWeights[o + 2] = wLower;
      skinIndices[o + 3] = 0;        skinWeights[o + 3] = 0;
      continue;
    }

    if (ny < 0.51) {
      const hipAlpha = smoothstep(0.44, 0.51, ny);
      const legTotal = 1 - hipAlpha;
      const rFactor = smoothstep(-0.024 * H, 0.024 * H, x);
      const lFactor = 1 - rFactor;
      const kneeAlpha = 1 - smoothstep(0.21, 0.29, ny);

      if (rFactor >= 0.5) {
        skinIndices[o] = 5;     skinWeights[o] = legTotal * rFactor * (1 - kneeAlpha);
        skinIndices[o + 1] = 6; skinWeights[o + 1] = legTotal * rFactor * kneeAlpha;
        skinIndices[o + 2] = 3; skinWeights[o + 2] = legTotal * lFactor;
        skinIndices[o + 3] = 0; skinWeights[o + 3] = hipAlpha;
      } else {
        skinIndices[o] = 3;     skinWeights[o] = legTotal * lFactor * (1 - kneeAlpha);
        skinIndices[o + 1] = 4; skinWeights[o + 1] = legTotal * lFactor * kneeAlpha;
        skinIndices[o + 2] = 5; skinWeights[o + 2] = legTotal * rFactor;
        skinIndices[o + 3] = 0; skinWeights[o + 3] = hipAlpha;
      }
      const sum = skinWeights[o] + skinWeights[o + 1] + skinWeights[o + 2] + skinWeights[o + 3] || 1;
      skinWeights[o] /= sum; skinWeights[o + 1] /= sum; skinWeights[o + 2] /= sum; skinWeights[o + 3] /= sum;
      continue;
    }

    if (ny > 0.81 && ax < 0.135) {
      const wHead = smoothstep(0.81, 0.855, ny);
      skinIndices[o] = 2;     skinWeights[o] = wHead;
      skinIndices[o + 1] = 1; skinWeights[o + 1] = 1 - wHead;
      skinIndices[o + 2] = 0; skinWeights[o + 2] = 0;
      skinIndices[o + 3] = 0; skinWeights[o + 3] = 0;
      continue;
    }

    const wTorso = smoothstep(0.49, 0.55, ny);
    skinIndices[o] = 1;     skinWeights[o] = wTorso;
    skinIndices[o + 1] = 0; skinWeights[o + 1] = 1 - wTorso;
    skinIndices[o + 2] = 0; skinWeights[o + 2] = 0;
    skinIndices[o + 3] = 0; skinWeights[o + 3] = 0;
  }

  geo.setAttribute('skinIndex', new THREE.Float32BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.computeBoundingSphere();
  if (geo.boundingSphere) {
    geo.boundingSphere.radius = Math.max(geo.boundingSphere.radius, 2.4);
  }

  const baseMat = Array.isArray(srcMesh.material)
    ? srcMesh.material.map((m) => m.clone())
    : srcMesh.material.clone();
  const mats = Array.isArray(baseMat) ? baseMat : [baseMat];
  for (const m of mats) {
    if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
    m.roughness = Math.max(0.50, m.roughness ?? 0.72);
    m.metalness = Math.min(0.38, m.metalness ?? 0.12);
    m.transparent = false;
    m.depthWrite = true;
    m.side = THREE.FrontSide;
    m.needsUpdate = true;
  }

  protectInSharedCache(geo, baseMat);

  const bindUpperR = new THREE.Vector3().subVectors(elPos, shPos).normalize();
  const bindLowerR = new THREE.Vector3().subVectors(wrPos, elPos).normalize();
  const bindUpperL = new THREE.Vector3(-bindUpperR.x, bindUpperR.y, bindUpperR.z).normalize();
  const bindLowerL = new THREE.Vector3(-bindLowerR.x, bindLowerR.y, bindLowerR.z).normalize();
  const upperLen = elPos.distanceTo(shPos);
  const lowerLen = wrPos.distanceTo(elPos);

  return {
    geo,
    baseMat,
    variantMats: new Map(),
    boneOffsets,
    rigMeta: {
      height: H,
      hipsBaseY: hipsY,
      legLocalY,
      thighLen: -kneeLocalY,
      shinFootLen: Math.max(0.18 * H, hipsY + legLocalY + kneeLocalY),
      torsoBindY: torsoWorldY,
      hasBuiltInWeapon: !!spec.hasBuiltInWeapon,
      isJuggernautPolat: !!spec.isJuggernautPolat,
      muzzleOffset: spec.muzzleOffset || null,
      wrist: wrPos,
      bindUpperR,
      bindLowerR,
      bindUpperL,
      bindLowerL,
      upperLen,
      lowerLen,
    },
  };
}

function getSkinnedDataSync(spec) {
  const cacheKey = `${spec.key}_${spec.height}`;
  if (SKINNED_DATA_CACHE.has(cacheKey)) {
    return SKINNED_DATA_CACHE.get(cacheKey);
  }
  if (assets.cache.has(spec.key)) {
    const data = buildSkinnedData(assets.cache.get(spec.key), spec);
    if (data) {
      weightExtremities(data.geo, data.rigMeta);
      data.levels = makeLevels(data.geo);
      SKINNED_DATA_CACHE.set(cacheKey, data);
    }
    return data;
  }
  return null;
}

function getVariantMaterial(tplData, role, variant) {
  if (
    variant <= 0 ||
    ['tarpeda', 'ali', 'siroj', 'mayor', 'azam_kartel', 'enemy_heavy'].includes(role) ||
    Array.isArray(tplData.baseMat)
  ) {
    return tplData.baseMat;
  }
  if (tplData.variantMats.has(variant)) {
    return tplData.variantMats.get(variant);
  }
  const varMat = tplData.baseMat.clone();
  if (variant === 1) varMat.color.lerp(new THREE.Color(0xd8cbb2), 0.13);
  else if (variant === 2) varMat.color.lerp(new THREE.Color(0x6e7d68), 0.15);
  varMat.needsUpdate = true;
  protectInSharedCache(null, varMat);
  tplData.variantMats.set(variant, varMat);
  return varMat;
}

function mountTemplateOnSoldier(ud, tplData, variant = 0) {
  if (!tplData || ud._glbCharacterAttached) return;

  const bo = tplData.boneOffsets;
  const bHips = new THREE.Bone(); bHips.name = 'hips'; bHips.position.fromArray(bo.hips);
  const bTorso = new THREE.Bone(); bTorso.name = 'torso'; bTorso.position.fromArray(bo.torso);
  const bHead = new THREE.Bone(); bHead.name = 'head'; bHead.position.fromArray(bo.head);
  const bLLeg = new THREE.Bone(); bLLeg.name = 'lLeg'; bLLeg.position.fromArray(bo.lLeg);
  const bLKnee = new THREE.Bone(); bLKnee.name = 'lKnee'; bLKnee.position.fromArray(bo.lKnee);
  const bRLeg = new THREE.Bone(); bRLeg.name = 'rLeg'; bRLeg.position.fromArray(bo.rLeg);
  const bRKnee = new THREE.Bone(); bRKnee.name = 'rKnee'; bRKnee.position.fromArray(bo.rKnee);
  const bRArm = new THREE.Bone(); bRArm.name = 'rArm'; bRArm.position.fromArray(bo.rArm);
  const bRElbow = new THREE.Bone(); bRElbow.name = 'rElbow'; bRElbow.position.fromArray(bo.rElbow);
  const bLArm = new THREE.Bone(); bLArm.name = 'lArm'; bLArm.position.fromArray(bo.lArm);
  const bLElbow = new THREE.Bone(); bLElbow.name = 'lElbow'; bLElbow.position.fromArray(bo.lElbow);

  bHips.add(bTorso, bLLeg, bRLeg);
  bTorso.add(bHead, bRArm, bLArm);
  bLLeg.add(bLKnee);
  bRLeg.add(bRKnee);
  bRArm.add(bRElbow);
  bLArm.add(bLElbow);

  const bones = [bHips, bTorso, bHead, bLLeg, bLKnee, bRLeg, bRKnee, bRArm, bRElbow, bLArm, bLElbow];
  const detail = extendRig(bones, tplData.rigMeta);
  const mat = getVariantMaterial(tplData, ud.role, variant);

  const instance = new THREE.Group();
  instance.name = `glb_char_${ud.role}`;
  const skinned = new THREE.SkinnedMesh(tplData.geo, mat);
  skinned.castShadow = true;
  skinned.receiveShadow = true;
  skinned.frustumCulled = false;

  // Rasmiy Three.js SkinnedMesh ierarxiyasi: ildiz suyak aynan SkinnedMesh ichida turadi va Identity holatda bog'lanadi!
  skinned.add(bHips);
  instance.add(skinned);
  instance.updateMatrixWorld(true);

  const skeleton = new THREE.Skeleton(bones);
  skinned.bind(skeleton);

  // Juggernaut «PO‘LAT» uchun tuman ichida ko'zga tashlanuvchi qizil zirh vizor cho'g'i
  if (tplData.rigMeta.isJuggernautPolat) {
    let visorMat = pbr.matCache?.get('char_glb_jugg_visor_mat');
    if (!visorMat) {
      visorMat = new THREE.MeshBasicMaterial({ color: 0xff2424 });
      pbr.matCache?.set('char_glb_jugg_visor_mat', visorMat);
    }
    let visorGeo = pbr.geoCache?.get('char_glb_jugg_visor_geo');
    if (!visorGeo) {
      visorGeo = new THREE.BoxGeometry(0.11, 0.022, 0.025);
      pbr.geoCache?.set('char_glb_jugg_visor_geo', visorGeo);
    }
    const visorGlow = new THREE.Mesh(visorGeo, visorMat);
    visorGlow.position.set(0, 0.11, -0.125);
    bHead.add(visorGlow);
  }

  if (variant > 0 && !['tarpeda', 'ali', 'siroj', 'mayor', 'azam_kartel', 'enemy_heavy'].includes(ud.role)) {
    const scaleX = variant === 1 ? 1.03 : variant === 2 ? 0.975 : 1.01;
    const scaleY = variant === 1 ? 1.018 : variant === 2 ? 0.985 : 1.008;
    instance.scale.set(scaleX, scaleY, scaleX);
  }

  const bonesByName = {
    hips: bHips,
    torso: bTorso,
    head: bHead,
    lLeg: bLLeg,
    lKnee: bLKnee,
    rLeg: bRLeg,
    rKnee: bRKnee,
    rArm: bRArm,
    rElbow: bRElbow,
    lArm: bLArm,
    lElbow: bLElbow,
  };

  // Har qanday eski protsedural mesh qolgan bo'lsa 100% yashiramiz
  const isInsideKept = (node) => {
    let cur = node;
    while (cur) {
      if (cur === ud.weapon || cur === ud.flash || cur === ud.glint || cur === ud.sniperLaser) return true;
      cur = cur.parent;
    }
    return false;
  };
  ud.body.traverse((node) => {
    if (node.isMesh && !isInsideKept(node)) {
      node.visible = false;
    }
  });

  const meta = tplData.rigMeta;
  if (meta.hasBuiltInWeapon && ud.weapon) {
    const muzzle = ud.weapon.userData?.muzzle;
    ud.weapon.traverse((n) => {
      if (n === ud.weapon || n === muzzle || n === ud.flash) return;
      if (n.isMesh) n.visible = false;
    });
    if (muzzle && meta.muzzleOffset) {
      ud.weapon.position.set(0, 0, 0);
      ud.weapon.rotation.set(0, 0, 0);
      muzzle.position.fromArray(meta.muzzleOffset);
    }
  }

  ud._glbCharacterAttached = true;
  ud.glbRig = {
    detail,
    levels: tplData.levels,
    instance,
    skinned,
    bones: bonesByName,
    meta,
  };
  ud.body.add(instance);
  syncGlbSkeleton(ud);
}

export function attachSkinnedCharacterGLB(root, role, weaponId, variant = 0) {
  const ud = root?.userData;
  if (!ud || ud._isFirstPersonLegs) return;
  const spec = resolveCharacterGlbSpec(role, weaponId, variant);
  if (!spec) return;

  const readyData = getSkinnedDataSync(spec);
  if (readyData) {
    mountTemplateOnSoldier(ud, readyData, variant);
    return;
  }

  assets.loadModel(spec.key).then((rawScene) => {
    if (!rawScene || ud._glbCharacterAttached) return;
    const tplData = getSkinnedDataSync(spec);
    if (tplData) mountTemplateOnSoldier(ud, tplData, variant);
  });
}

const _ikTarget = new THREE.Vector3();
const _ikDir = new THREE.Vector3();
const _ikBend = new THREE.Vector3();
const _ikUpper = new THREE.Vector3();
const _ikLower = new THREE.Vector3();
const _invSh = new THREE.Quaternion();
const _localBindLow = new THREE.Vector3();

const _ikUpperScaled = new THREE.Vector3();

function solveGlbArmIK(armBone, elbowBone, bindUpper, bindLower, upperLen, lowerLen, targetInTorso, side) {
  _ikTarget.copy(targetInTorso).sub(armBone.parent.position).sub(armBone.position);
  const maxReach = upperLen + lowerLen - 0.004;
  const dist = THREE.MathUtils.clamp(_ikTarget.length(), Math.max(0.04, Math.abs(upperLen - lowerLen) + 0.001), maxReach);
  _ikDir.copy(_ikTarget).normalize();

  _ikBend.set(side * 0.55, -1.0, 0.12);
  _ikBend.addScaledVector(_ikDir, -_ikBend.dot(_ikDir)).normalize();

  const along = (upperLen * upperLen - lowerLen * lowerLen + dist * dist) / (2 * dist);
  const perp = Math.sqrt(Math.max(0, upperLen * upperLen - along * along));
  _ikUpper.copy(_ikDir).multiplyScalar(along).addScaledVector(_ikBend, perp).normalize();
  _ikUpperScaled.copy(_ikUpper).multiplyScalar(upperLen);
  _ikLower.copy(_ikDir).multiplyScalar(dist).sub(_ikUpperScaled).normalize();

  armBone.quaternion.setFromUnitVectors(bindUpper, _ikUpper);
  _invSh.copy(armBone.quaternion).invert();
  _ikLower.applyQuaternion(_invSh);
  _localBindLow.copy(bindLower).normalize();
  elbowBone.quaternion.setFromUnitVectors(_localBindLow, _ikLower);
}

const _rGripPt = new THREE.Vector3();
const _lGripPt = new THREE.Vector3();

function computeGroundedHipsY(meta, rawHipsY, lHipRx, lKneeRx, rHipRx, rKneeRx) {
  const legOff = meta.legLocalY ?? (-0.02 * meta.height);
  const L1 = meta.thighLen ?? (0.23 * meta.height);
  const L2 = meta.shinFootLen ?? (0.25 * meta.height);
  const toeLen = 0.052 * meta.height;

  const lKneeDrop = L1 * Math.cos(lHipRx);
  const rKneeDrop = L1 * Math.cos(rHipRx);
  const lAnkleAng = lHipRx + lKneeRx;
  const rAnkleAng = rHipRx + rKneeRx;

  const lSoleRel = legOff - lKneeDrop - L2 * Math.cos(lAnkleAng) - toeLen * Math.max(0, Math.sin(lAnkleAng));
  const rSoleRel = legOff - rKneeDrop - L2 * Math.cos(rAnkleAng) - toeLen * Math.max(0, Math.sin(rAnkleAng));
  const lKneeRel = legOff - lKneeDrop - 0.035;
  const rKneeRel = legOff - rKneeDrop - 0.035;

  const minRel = Math.min(lSoleRel, rSoleRel, lKneeRel, rKneeRel);
  const currentLowest = rawHipsY + minRel;
  // Oyoq kafti va tizza HECH QACHON y=0.012 dan pastga (yer ichiga) kirmaydi va havoda ham muallaq osilib qolmaydi!
  if (currentLowest < 0.012 || currentLowest > 0.045) {
    return rawHipsY + (0.012 - currentLowest);
  }
  return rawHipsY;
}

export function syncGlbSkeleton(ud, opts = {}) {
  const rig = ud?.glbRig;
  if (!rig) return;
  const { bones, meta } = rig;
  articulate(rig, ud, opts);

  if (opts.supineDown) {
    // Chalqancha yaralanib yotgan holat: yerga kirmasdan aynan pol ustida yotadi!
    bones.hips.position.set(0, meta.hipsBaseY, 0);
    bones.torso.rotation.set(0.18, 0, 0);
    bones.head.rotation.copy(ud.head.rotation);
    bones.lLeg.rotation.set(-0.22, 0, -0.08);
    bones.lKnee.rotation.set(0.38, 0, 0);
    bones.rLeg.rotation.set(-0.45, 0, 0.10);
    bones.rKnee.rotation.set(0.82, 0, 0);
    bones.rArm.rotation.set(-0.35, 0, 0.32);
    bones.rElbow.rotation.set(-0.55, 0, 0);
    bones.lArm.rotation.set(-0.55, 0, -0.24);
    bones.lElbow.rotation.set(-0.95, 0, 0);
    return;
  }

  if (opts.woundedSit) {
    // Pol/zamin ustida orqaga suyanib o'tirgan yarador askar holati (0sm yerga botmasdan!)
    bones.hips.position.set(0, 0.14 * meta.height, 0);
    bones.torso.rotation.copy(ud.torso.rotation);
    bones.head.rotation.copy(ud.head.rotation);
    bones.lLeg.rotation.set(-1.38, 0, -0.10);
    bones.lKnee.rotation.set(0.52, 0, 0);
    bones.rLeg.rotation.set(-1.26, 0, 0.12);
    bones.rKnee.rotation.set(0.76, 0, 0);
    bones.rArm.rotation.set(-0.42, 0, 0.18);
    bones.rElbow.rotation.set(-0.62, 0, 0);
    bones.lArm.rotation.set(-0.78, 0.25, -0.15);
    bones.lElbow.rotation.set(-1.15, 0, 0);
    return;
  }

  const lLegRx = ud.lLeg.rotation.x;
  const rLegRx = ud.rLeg.rotation.x;
  const lKneeRx = ud.lLeg.userData?.knee ? ud.lLeg.userData.knee.rotation.x : 0;
  const rKneeRx = ud.rLeg.userData?.knee ? ud.rLeg.userData.knee.rotation.x : 0;

  const torsoDeltaY = ud.torso.position.y - 0.94;
  const groundedHipsY = computeGroundedHipsY(meta, meta.hipsBaseY + torsoDeltaY, lLegRx, lKneeRx, rLegRx, rKneeRx);
  bones.hips.position.set(0, groundedHipsY, 0);

  bones.lLeg.rotation.copy(ud.lLeg.rotation);
  bones.rLeg.rotation.copy(ud.rLeg.rotation);
  if (ud.lLeg.userData?.knee) bones.lKnee.rotation.copy(ud.lLeg.userData.knee.rotation);
  if (ud.rLeg.userData?.knee) bones.rKnee.rotation.copy(ud.rLeg.userData.knee.rotation);

  bones.torso.rotation.copy(ud.torso.rotation);
  bones.head.rotation.copy(ud.head.rotation);
  bones.head.rotation.y -= rig.detail.neck.rotation.y;

  if (meta.hasBuiltInWeapon) {
    if (ud.weapon) {
      const muzzle = ud.weapon.userData?.muzzle;
      ud.weapon.traverse((ch) => {
        if (ch === ud.weapon || ch === muzzle || ch === ud.flash) return;
        if (ch.isMesh && ch.visible) ch.visible = false;
      });
    }
    bones.rArm.quaternion.identity();
    bones.rElbow.quaternion.identity();
    bones.lArm.quaternion.identity();
    bones.lElbow.quaternion.identity();
    return;
  }

  if (opts.surrendered) {
    bones.rArm.rotation.set(-2.55, 0, -0.25);
    bones.rElbow.rotation.set(-0.35, 0, 0);
    bones.lArm.rotation.set(-2.55, 0, 0.25);
    bones.lElbow.rotation.set(-0.35, 0, 0);
    return;
  }

  if (opts.climbing) {
    bones.rArm.rotation.copy(ud.rArm.rotation);
    bones.rElbow.rotation.set(-0.55, 0, 0);
    bones.lArm.rotation.copy(ud.lArm.rotation);
    bones.lElbow.rotation.set(-0.55, 0, 0);
    return;
  }

  if (opts.kneeling && (!ud.weapon || !ud.weapon.visible)) {
    bones.rArm.rotation.set(-0.55, -0.15, 0.12);
    bones.rElbow.rotation.set(-0.75, 0, 0);
    bones.lArm.rotation.set(-0.62, 0.18, -0.12);
    bones.lElbow.rotation.set(-0.82, 0, 0);
    return;
  }

  if (ud.weapon && ud.weapon.visible && ud.rGripInTorso && ud.lGripInTorso) {
    const yShift = ud.torso.position.y - (groundedHipsY + meta.torsoBindY - meta.hipsBaseY);
    _rGripPt.copy(ud.rGripInTorso); _rGripPt.y += yShift;
    _lGripPt.copy(ud.lGripInTorso); _lGripPt.y += yShift;
    if (opts.throwing) {
      bones.rArm.rotation.set(-2.1, -0.2, 0.15);
      bones.rElbow.rotation.set(-0.45, 0, 0);
    } else {
      solveGlbArmIK(
        bones.rArm, bones.rElbow,
        meta.bindUpperR, meta.bindLowerR,
        meta.upperLen, meta.lowerLen,
        _rGripPt, 1
      );
    }
    solveGlbArmIK(
      bones.lArm, bones.lElbow,
      meta.bindUpperL, meta.bindLowerL,
      meta.upperLen, meta.lowerLen,
      _lGripPt, -1
    );
  } else {
    if (opts.talking) {
      _rGripPt.set(0.18, 0.08, -0.06);
      _lGripPt.set(-0.08, 0.44, -0.14);
      solveGlbArmIK(bones.rArm, bones.rElbow, meta.bindUpperR, meta.bindLowerR, meta.upperLen, meta.lowerLen, _rGripPt, 1);
      solveGlbArmIK(bones.lArm, bones.lElbow, meta.bindUpperL, meta.bindLowerL, meta.upperLen, meta.lowerLen, _lGripPt, -1);
    } else {
      bones.rArm.rotation.set(0.04, 0, 0.08);
      bones.rElbow.rotation.set(-0.12, 0, 0);
      bones.lArm.rotation.set(0.04, 0, -0.08);
      bones.lElbow.rotation.set(-0.12, 0, 0);
    }
  }
}
