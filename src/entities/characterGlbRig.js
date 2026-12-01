import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { assets } from '../engine/assets.js';
import { pbr } from '../engine/pbr.js';

/**
 * WALERON — 15 ta Haqiqiy 3D GLB Personajni Avtomatik Skeletlash (Auto-Rigging SkinnedMesh),
 * Oldindan Yuklash (Zero-Frame Fallback) va 2-Qo'llab Qurol Ushlash (Two-Handed Weapon IK) Dvigateli.
 */

const SKINNED_TEMPLATE_CACHE = new Map();
let _tplProtectSeq = 0;

let _activeFactionTheme = 'mountain'; // 'mountain' | 'kartel'
export function setEnemyFactionTheme(theme = 'mountain') {
  _activeFactionTheme = theme === 'kartel' ? 'kartel' : 'mountain';
}
export function getEnemyFactionTheme() {
  return _activeFactionTheme;
}

export const CHARACTER_GLB_SPECS = {
  // OPER 707 Asosiy Qahramonlari
  tarpeda:            { key: 'char_tarpeda',            height: 1.83, hasBuiltInWeapon: false },
  ali:                { key: 'char_kapitan_ali',        height: 1.84, hasBuiltInWeapon: true,  muzzleOffset: [0.11, 0.44, -0.58] },
  siroj:              { key: 'char_siroj_pulatov',      height: 1.85, hasBuiltInWeapon: true,  muzzleOffset: [0.16, 0.41, -0.82] },
  mayor:              { key: 'char_mayor_akrom',        height: 1.83, hasBuiltInWeapon: false },

  // Sariosiyo va O'zbekiston Harbiylari (sariosiyo_officer.glb, sariosiyo_assault.glb, sariosiyo_recon.glb!)
  general:            { key: 'char_sariosiyo_officer',  height: 1.86, hasBuiltInWeapon: false },
  ally_leader:        { key: 'char_sariosiyo_officer',  height: 1.84, hasBuiltInWeapon: false },
  sergeant:           { key: 'char_sariosiyo_officer',  height: 1.83, hasBuiltInWeapon: false },
  ally_assault:       { key: 'char_sariosiyo_assault',  height: 1.81, hasBuiltInWeapon: false },
  ally_heavy:         { key: 'char_sariosiyo_assault',  height: 1.86, hasBuiltInWeapon: false },
  ally_recon:         { key: 'char_sariosiyo_recon',    height: 1.80, hasBuiltInWeapon: false },
  medic:              { key: 'char_sariosiyo_recon',    height: 1.79, hasBuiltInWeapon: false },
  civilian:           { key: 'char_sariosiyo_recon',    height: 1.78, hasBuiltInWeapon: false },
  prosecutor:         { key: 'char_mayor_akrom',        height: 1.81, hasBuiltInWeapon: false },

  // Azam Kartel va Maxsus Dushman Klasslari
  azam_kartel:        { key: 'char_azam_kartel',        height: 1.86, hasBuiltInWeapon: false },
  enemy_heavy:        { key: 'char_kartel_juggernaut',  height: 1.93, hasBuiltInWeapon: true,  muzzleOffset: [0.22, 0.26, -0.84] },
  enemy_sniper:       { key: 'char_kartel_sniper',      height: 1.81, hasBuiltInWeapon: false },
  enemy_rpg:          { key: 'char_militant_rpg',       height: 1.83, hasBuiltInWeapon: false },
  enemy_commander:    { key: 'char_militant_commander', height: 1.86, hasBuiltInWeapon: false },
  enemy_cqb:          { key: 'char_kartel_elite',       height: 1.83, hasBuiltInWeapon: false },
  kartel_elite:       { key: 'char_kartel_elite',       height: 1.83, hasBuiltInWeapon: false },
  kartel_assault:     { key: 'char_kartel_assault',     height: 1.82, hasBuiltInWeapon: false },
  militant_assault:   { key: 'char_militant_assault',   height: 1.82, hasBuiltInWeapon: false },
};

export function resolveCharacterGlbSpec(role, weaponId = null, variant = 0) {
  if (role === 'ally_assault') {
    if (weaponId === 'svd' || weaponId === 'sr3m') return CHARACTER_GLB_SPECS.ally_recon;
    if (variant === 2) return CHARACTER_GLB_SPECS.ally_recon;
  }
  if (CHARACTER_GLB_SPECS[role]) {
    return CHARACTER_GLB_SPECS[role];
  }
  const isKartel = _activeFactionTheme === 'kartel';
  if (role === 'enemy_recon') {
    return isKartel ? CHARACTER_GLB_SPECS.kartel_elite : CHARACTER_GLB_SPECS.militant_assault;
  }
  if (role === 'enemy_rifle' || role === 'enemy_rusher' || role === 'enemy_medic') {
    return isKartel ? CHARACTER_GLB_SPECS.kartel_assault : CHARACTER_GLB_SPECS.militant_assault;
  }
  return CHARACTER_GLB_SPECS.ally_assault;
}

/**
 * Missiya boshlanishidan oldin kerakli barcha personaj va qurol GLB larini oldindan yuklab,
 * 0-kadrdanoq (biror lahza ham protsedural shakl ko'rsatmasdan!) 100% GLB chiqishini ta'minlaydi!
 */
export async function preloadMissionCharacters(missionId) {
  const idStr = String(missionId);
  const isKartel = ['oper707_04', 'oper707_07', 'oper707_08', 'oper707_09', 'oper707_10', 'oper707_12', '104', '107', '108', '109', '110', '112'].includes(idStr);

  const keys = [
    'char_tarpeda',
    'char_kapitan_ali',
    'char_siroj_pulatov',
    'char_mayor_akrom',
    'char_sariosiyo_officer',
    'char_sariosiyo_assault',
    'char_sariosiyo_recon',
    'char_kartel_sniper',
    'char_militant_rpg',
    'char_militant_commander',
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
  ];

  if (isKartel) {
    keys.push('char_kartel_assault', 'char_kartel_elite', 'char_kartel_juggernaut', 'char_azam_kartel');
  } else {
    keys.push('char_militant_assault', 'char_kartel_juggernaut');
  }

  await Promise.all(keys.map((k) => assets.loadModel(k)));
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

function buildSkinnedTemplate(rawScene, spec) {
  let srcMesh = null;
  rawScene.updateMatrixWorld(true);
  rawScene.traverse((o) => {
    if (!srcMesh && o.isMesh && o.geometry) srcMesh = o;
  });
  if (!srcMesh) return null;

  const geo = srcMesh.geometry.clone();
  geo.applyMatrix4(srcMesh.matrixWorld);
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const rawH = bb.max.y - bb.min.y;
  if (rawH < 1e-4) return null;

  const posAttr = geo.attributes.position;
  const normAttr = geo.attributes.normal;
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

  // Tripo +Z yuzlanishini 180° aylantirib WALERON -Z (oldinga) yo'nalishiga o'tkazamiz!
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
  if (normAttr) normAttr.needsUpdate = true;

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

  const bHips = new THREE.Bone(); bHips.name = 'hips'; bHips.position.set(0, hipsY, 0);
  const bTorso = new THREE.Bone(); bTorso.name = 'torso'; bTorso.position.set(0, torsoLocalY, 0);
  const bHead = new THREE.Bone(); bHead.name = 'head'; bHead.position.set(0, headLocalY, 0);

  const bLLeg = new THREE.Bone(); bLLeg.name = 'lLeg'; bLLeg.position.set(-0.095, legLocalY, 0);
  const bLKnee = new THREE.Bone(); bLKnee.name = 'lKnee'; bLKnee.position.set(0, kneeLocalY, 0);
  const bRLeg = new THREE.Bone(); bRLeg.name = 'rLeg'; bRLeg.position.set(0.095, legLocalY, 0);
  const bRKnee = new THREE.Bone(); bRKnee.name = 'rKnee'; bRKnee.position.set(0, kneeLocalY, 0);

  const bRArm = new THREE.Bone(); bRArm.name = 'rArm';
  bRArm.position.set(shPos.x, shPos.y - torsoWorldY, shPos.z);
  const bRElbow = new THREE.Bone(); bRElbow.name = 'rElbow';
  bRElbow.position.set(elPos.x - shPos.x, elPos.y - shPos.y, elPos.z - shPos.z);

  const bLArm = new THREE.Bone(); bLArm.name = 'lArm';
  bLArm.position.set(-shPos.x, shPos.y - torsoWorldY, shPos.z);
  const bLElbow = new THREE.Bone(); bLElbow.name = 'lElbow';
  bLElbow.position.set(-(elPos.x - shPos.x), elPos.y - shPos.y, elPos.z - shPos.z);

  bHips.add(bTorso, bLLeg, bRLeg);
  bTorso.add(bHead, bRArm, bLArm);
  bLLeg.add(bLKnee);
  bRLeg.add(bRKnee);
  bRArm.add(bRElbow);
  bLArm.add(bLElbow);

  const bones = [bHips, bTorso, bHead, bLLeg, bLKnee, bRLeg, bRKnee, bRArm, bRElbow, bLArm, bLElbow];

  const skinIndices = new Uint16Array(vCount * 4);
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

  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.computeBoundingSphere();

  const mat = Array.isArray(srcMesh.material) ? srcMesh.material.map((m) => m.clone()) : srcMesh.material.clone();
  const mats = Array.isArray(mat) ? mat : [mat];
  for (const m of mats) {
    m.roughness = Math.max(0.52, m.roughness ?? 0.72);
    m.metalness = Math.min(0.35, m.metalness ?? 0.1);
  }

  // MUHIM HIMOYA: disposeSceneGraph menyudan missiyaga o'tganda umumiy GLB suyakli meshni o'chirib yubormasligi uchun!
  protectInSharedCache(geo, mat);

  const wrapper = new THREE.Group();
  const skinned = new THREE.SkinnedMesh(geo, mat);
  skinned.castShadow = true;
  skinned.receiveShadow = true;
  skinned.frustumCulled = false;

  wrapper.add(bHips);
  wrapper.add(skinned);
  wrapper.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  skinned.bind(skeleton);

  const bindUpperR = new THREE.Vector3().subVectors(elPos, shPos).normalize();
  const bindLowerR = new THREE.Vector3().subVectors(wrPos, elPos).normalize();
  const bindUpperL = new THREE.Vector3(-bindUpperR.x, bindUpperR.y, bindUpperR.z).normalize();
  const bindLowerL = new THREE.Vector3(-bindLowerR.x, bindLowerR.y, bindLowerR.z).normalize();
  const upperLen = elPos.distanceTo(shPos);
  const lowerLen = wrPos.distanceTo(elPos);

  wrapper.userData.rigMeta = {
    hipsBaseY: hipsY,
    torsoBindY: torsoWorldY,
    hasBuiltInWeapon: !!spec.hasBuiltInWeapon,
    muzzleOffset: spec.muzzleOffset || null,
    bindUpperR,
    bindLowerR,
    bindUpperL,
    bindLowerL,
    upperLen,
    lowerLen,
  };

  return wrapper;
}

function getTemplateSync(spec) {
  const cacheKey = `${spec.key}_${spec.height}`;
  if (SKINNED_TEMPLATE_CACHE.has(cacheKey)) {
    return SKINNED_TEMPLATE_CACHE.get(cacheKey);
  }
  if (assets.cache.has(spec.key)) {
    const tpl = buildSkinnedTemplate(assets.cache.get(spec.key), spec);
    if (tpl) SKINNED_TEMPLATE_CACHE.set(cacheKey, tpl);
    return tpl;
  }
  return null;
}

function mountTemplateOnSoldier(ud, tpl, variant = 0) {
  if (!tpl || ud._glbCharacterAttached) return;
  const instance = cloneSkinned(tpl);
  let skinned = null;
  instance.traverse((o) => {
    if (!skinned && o.isSkinnedMesh) {
      skinned = o;
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;
    }
  });
  if (!skinned || !skinned.skeleton) return;

  // Askarlar bir xil klon bo'lib ko'rinmasligi uchun tabiiy bo'y/kenglik va dala toni farqi!
  if (variant > 0 && !['tarpeda', 'ali', 'siroj', 'mayor', 'azam_kartel'].includes(ud.role)) {
    const scaleX = variant === 1 ? 1.035 : variant === 2 ? 0.975 : 1.015;
    const scaleY = variant === 1 ? 1.02 : variant === 2 ? 0.985 : 1.01;
    instance.scale.set(scaleX, scaleY, scaleX);
    if (skinned.material && !Array.isArray(skinned.material) && skinned.material.color) {
      const varMat = skinned.material.clone();
      if (variant === 1) varMat.color.lerp(new THREE.Color(0xd6c7ac), 0.14); // Quyoshda oqargan changli dala formasi
      else if (variant === 2) varMat.color.lerp(new THREE.Color(0x6e7d68), 0.16); // To'q tog' kamuflyaji
      protectInSharedCache(null, varMat);
      skinned.material = varMat;
    }
  }

  const bonesByName = {};
  for (const b of skinned.skeleton.bones) {
    bonesByName[b.name] = b;
  }

  // BARCHA protsedural tana/tos/kamar/oyoq/bosh kapsulalarini 100% yashiramiz!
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

  const meta = tpl.userData.rigMeta;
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
    instance,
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

  // Agar model keshda tayyor bo'lsa — 0 millisekund kutmasdan DARHOL SINXRON ulaymiz!
  const readyTpl = getTemplateSync(spec);
  if (readyTpl) {
    mountTemplateOnSoldier(ud, readyTpl, variant);
    return;
  }

  // Aks holda model yuklanib bo'lgunga qadar xunuk protsedural kubiklar ko'rinmasligi uchun body ni yashirib turamiz
  const prevVis = ud.body.visible;
  ud.body.visible = false;
  assets.loadModel(spec.key).then((rawScene) => {
    ud.body.visible = prevVis;
    if (!rawScene || ud._glbCharacterAttached) return;
    const tpl = getTemplateSync(spec);
    if (tpl) mountTemplateOnSoldier(ud, tpl, variant);
  });
}

const _ikTarget = new THREE.Vector3();
const _ikDir = new THREE.Vector3();
const _ikBend = new THREE.Vector3();
const _ikUpper = new THREE.Vector3();
const _ikLower = new THREE.Vector3();
const _invSh = new THREE.Quaternion();
const _localBindLow = new THREE.Vector3();

function solveGlbArmIK(armBone, elbowBone, bindUpper, bindLower, upperLen, lowerLen, targetInTorso, side) {
  _ikTarget.copy(targetInTorso).sub(armBone.position);
  const maxReach = upperLen + lowerLen - 0.004;
  const dist = THREE.MathUtils.clamp(_ikTarget.length(), 0.04, maxReach);
  _ikDir.copy(_ikTarget).normalize();

  _ikBend.set(side * 0.55, -1.0, 0.12);
  _ikBend.addScaledVector(_ikDir, -_ikBend.dot(_ikDir)).normalize();

  const along = (upperLen * upperLen - lowerLen * lowerLen + dist * dist) / (2 * dist);
  const perp = Math.sqrt(Math.max(0, upperLen * upperLen - along * along));
  _ikUpper.copy(_ikDir).multiplyScalar(along).addScaledVector(_ikBend, perp).normalize();
  _ikLower.copy(_ikDir).multiplyScalar(dist).sub(_ikUpper.clone().multiplyScalar(upperLen)).normalize();

  armBone.quaternion.setFromUnitVectors(bindUpper, _ikUpper);
  _invSh.copy(armBone.quaternion).invert();
  _ikLower.applyQuaternion(_invSh);
  _localBindLow.copy(bindLower).normalize();
  elbowBone.quaternion.setFromUnitVectors(_localBindLow, _ikLower);
}

const _rGripPt = new THREE.Vector3();
const _lGripPt = new THREE.Vector3();

export function syncGlbSkeleton(ud, opts = {}) {
  const rig = ud?.glbRig;
  if (!rig) return;
  const { bones, meta } = rig;

  const torsoDeltaY = ud.torso.position.y - 0.94;
  bones.hips.position.set(0, meta.hipsBaseY + torsoDeltaY, 0);

  bones.lLeg.rotation.copy(ud.lLeg.rotation);
  bones.rLeg.rotation.copy(ud.rLeg.rotation);
  if (ud.lLeg.userData?.knee) bones.lKnee.rotation.copy(ud.lLeg.userData.knee.rotation);
  if (ud.rLeg.userData?.knee) bones.rKnee.rotation.copy(ud.rLeg.userData.knee.rotation);

  bones.torso.rotation.copy(ud.torso.rotation);
  bones.head.rotation.copy(ud.head.rotation);

  if (meta.hasBuiltInWeapon) {
    if (ud.weapon) {
      const muzzle = ud.weapon.userData?.muzzle;
      for (const ch of ud.weapon.children) {
        if (ch !== muzzle && ch !== ud.flash && ch.visible) ch.visible = false;
      }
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

  if (ud.weapon && ud.weapon.visible && ud.rGripInTorso && ud.lGripInTorso) {
    const yShift = 0.94 - (meta.torsoBindY || 0.965);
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
