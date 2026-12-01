import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { assets } from '../engine/assets.js';

/**
 * WALERON — 15 ta Haqiqiy 3D GLB Personajni Avtomatik Skeletlash (Auto-Rigging SkinnedMesh)
 * va 2-Qo'llab Qurol Ushlash (Two-Handed Weapon IK) Dvigateli:
 *  - Tripo 3D statik GLB modellarini (+Z yuzlanishni -Z ga o'girib) 11 suyakli GPU SkinnedMesh ga aylantiradi.
 *  - Har bir model bir marta yuklanganda keshlanadi (`SKINNED_TEMPLATE_CACHE`), keyingi askarlar 0.1ms da klonlanadi.
 *  - Qo'lida tayyor o'rnatilgan quroli bor 3 ta model (`kapitan_ali`, `siroj_pulatov`, `kartel_juggernaut`) uchun
 *    ikki-qo'l shakli buzilmasdan gavda nishonga yo'naladi, tepki beradi va stvol uchidan olov chaqnaydi.
 *  - Qolgan 12 ta A-pose model qo'llari haqiqiy 3D GLB qurollarni (AK-74, AKS-74U, SVD, Orsis, PKP, Vityaz, SR-3M, RPG-7, PL-15)
 *    yelka-tirsak-kaft IK orqali dastasidan va tirsagidan mahkam ushlaydi!
 */

const SKINNED_TEMPLATE_CACHE = new Map();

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

  // Sariosiyo va O'zbekiston Harbiylari
  general:            { key: 'char_sariosiyo_officer',  height: 1.85, hasBuiltInWeapon: false },
  ally_leader:        { key: 'char_sariosiyo_officer',  height: 1.83, hasBuiltInWeapon: false },
  sergeant:           { key: 'char_sariosiyo_officer',  height: 1.82, hasBuiltInWeapon: false },
  ally_assault:       { key: 'char_sariosiyo_assault',  height: 1.81, hasBuiltInWeapon: false },
  ally_heavy:         { key: 'char_sariosiyo_assault',  height: 1.85, hasBuiltInWeapon: false },
  ally_recon:         { key: 'char_sariosiyo_recon',    height: 1.80, hasBuiltInWeapon: false },
  medic:              { key: 'char_sariosiyo_recon',    height: 1.80, hasBuiltInWeapon: false },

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

export function resolveCharacterGlbSpec(role, weaponId = null) {
  if (role === 'ally_assault' && (weaponId === 'svd' || weaponId === 'sr3m')) {
    return CHARACTER_GLB_SPECS.ally_recon;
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
  return null;
}

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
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

  // To'piq markazini topib (0.12..0.22 balandlik oralig'i), oyoqlarni Z=0 o'qiga markazlaymiz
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

  // A-pose modellarda haqiqiy yelka, tirsak va bilak koordinatalarini avtomatik o'lchash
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

  // 11 suyakli gumanoid skelet (0:hips, 1:torso, 2:head, 3:lLeg, 4:lKnee, 5:rLeg, 6:rKnee, 7:rArm, 8:rElbow, 9:lArm, 10:lElbow)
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

  // Har bir cho'qqi (vertex) uchun silliq 4-kanalli skinIndex va skinWeight hisoblash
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

    // 1. Qo'llar (faqat A-pose modellar uchun; orqa ryukzak z > 0.085*H bundan mustasno!)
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

      skinIndices[o] = 1;        skinWeights[o] = wTorso;
      skinIndices[o + 1] = upperIdx; skinWeights[o + 1] = wUpper;
      skinIndices[o + 2] = lowerIdx; skinWeights[o + 2] = wLower;
      skinIndices[o + 3] = 0;    skinWeights[o + 3] = 0;
      continue;
    }

    // 2. Oyoqlar va Tos qismi (ny < 0.51)
    if (ny < 0.51) {
      const hipAlpha = smoothstep(0.44, 0.51, ny);
      const legTotal = 1 - hipAlpha;
      const rFactor = smoothstep(-0.024 * H, 0.024 * H, x);
      const lFactor = 1 - rFactor;
      const kneeAlpha = 1 - smoothstep(0.21, 0.29, ny);

      // Eng katta og'irlikka ega tomonni birlamchi, ikkinchisini yordamchi qilib yozamiz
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

    // 3. Bosh va Bo'yin (ny > 0.81 va markazda)
    if (ny > 0.81 && ax < 0.135) {
      const wHead = smoothstep(0.81, 0.855, ny);
      skinIndices[o] = 2;     skinWeights[o] = wHead;
      skinIndices[o + 1] = 1; skinWeights[o + 1] = 1 - wHead;
      skinIndices[o + 2] = 0; skinWeights[o + 2] = 0;
      skinIndices[o + 3] = 0; skinWeights[o + 3] = 0;
      continue;
    }

    // 4. Gavda, Zirhli Jilet va Ryukzak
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

function getOrBuildTemplate(spec) {
  const cacheKey = `${spec.key}_${spec.height}`;
  if (SKINNED_TEMPLATE_CACHE.has(cacheKey)) {
    return Promise.resolve(SKINNED_TEMPLATE_CACHE.get(cacheKey));
  }
  return assets.loadModel(spec.key).then((rawScene) => {
    if (!rawScene) return null;
    if (!SKINNED_TEMPLATE_CACHE.has(cacheKey)) {
      const tpl = buildSkinnedTemplate(rawScene, spec);
      if (tpl) SKINNED_TEMPLATE_CACHE.set(cacheKey, tpl);
    }
    return SKINNED_TEMPLATE_CACHE.get(cacheKey) || null;
  });
}

export function attachSkinnedCharacterGLB(root, role, weaponId) {
  const ud = root?.userData;
  if (!ud || ud._isFirstPersonLegs) return;
  const spec = resolveCharacterGlbSpec(role, weaponId);
  if (!spec) return;

  getOrBuildTemplate(spec).then((tpl) => {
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

    const bonesByName = {};
    for (const b of skinned.skeleton.bones) {
      bonesByName[b.name] = b;
    }

    // Protsedural tana kapsulalarini yashiramiz (qurol, chaqnash, snayper glint va lazer SAQLANADI!)
    const keepSet = new Set([ud.weapon, ud.flash, ud.glint, ud.sniperLaser].filter(Boolean));
    const hideProceduralBranch = (grp) => {
      if (!grp) return;
      for (const ch of grp.children) {
        if (keepSet.has(ch)) continue;
        if (ch === ud.head || ch === ud.rArm || ch === ud.lArm) {
          hideProceduralBranch(ch);
        } else {
          ch.visible = false;
        }
      }
    };
    if (ud.lLeg) ud.lLeg.visible = false;
    if (ud.rLeg) ud.rLeg.visible = false;
    hideProceduralBranch(ud.torso);

    // Agar personajning GLB modelida o'z quroli qo'lida tayyor bo'lsa (Ali, Siroj, Zirhli Juggernaut):
    // ikkinchi tashqi qurol ko'rinishini yashirib, muzzle/flash ni aynan GLB stvol uchiga o'rnatamiz!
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

  // Tirsak tabiiy pastga va biroz yon tomonga bukiladi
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

/**
 * Har kadrda `updateSoldierAnimation` hisoblagan `torso`, `head`, `lLeg`, `rLeg` va `weapon` holatini
 * GLB personajning 11 suyakli skeletiga va 2-qo'llab qurol ushlash IK siga uzatadi!
 */
export function syncGlbSkeleton(ud, opts = {}) {
  const rig = ud?.glbRig;
  if (!rig) return;
  const { bones, meta } = rig;

  // 1. Tos (hips) va Oyoq-tizza harakati (yurish, yugurish, cho'kkalash, panaga o'tirish)
  const torsoDeltaY = ud.torso.position.y - 0.94;
  bones.hips.position.set(0, meta.hipsBaseY + torsoDeltaY, 0);

  bones.lLeg.rotation.copy(ud.lLeg.rotation);
  bones.rLeg.rotation.copy(ud.rLeg.rotation);
  if (ud.lLeg.userData?.knee) bones.lKnee.rotation.copy(ud.lLeg.userData.knee.rotation);
  if (ud.rLeg.userData?.knee) bones.rKnee.rotation.copy(ud.rLeg.userData.knee.rotation);

  // 2. Gavda (egilish, vertikallik bo'yicha aimPitch, yaralanish va otish tepkisi!)
  bones.torso.rotation.copy(ud.torso.rotation);

  // 3. Bosh (suhbat, atrofni kuzatish, optik nishonga yonoq qo'yish)
  bones.head.rotation.copy(ud.head.rotation);

  // 4. Qo'llar: tayyor qurolli modellarda qo'l gavda bilan butun turadi; A-pose modellarda 2-qo'l IK ishlaydi!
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
    // Qurolsiz ofitser/shtab personajlari (Mayor Akrom, General): tabiiy ofitser qomati va ratsiya harakati
    if (opts.talking) {
      _rGripPt.set(0.18, 0.08, -0.06);
      _lGripPt.set(-0.08, 0.44, -0.14); // Chap qo'l ko'krak ratsiyasida!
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
