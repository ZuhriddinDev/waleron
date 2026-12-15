import { getCamoTexture } from './operatorCamo.js';
import { matchPose, fitFeet } from './locomotion.js';
import * as THREE from 'three';
import { assets } from '../engine/assets.js';
import { pbr } from '../engine/pbr.js';
import { createWorldWeaponMesh } from '../weapons/ak74.js';
import { attachSkinnedCharacterGLB, syncGlbSkeleton, getEnemyFactionTheme } from './characterGlbRig.js';

/**
 * WALERON — Modular 3D Anatomik Personaj Konstruktori va Silliq Animatsiya Tizimi:
 *  - Oddiy kub/quti geometriyalaridan butunlay voz kechilgan.
 *  - Har bir asosiy qahramon va 7 ta dushman klassi o'ziga xos tana proporsiyasi, bo'y-basti,
 *    yuz tuzilishi, bosh kiyimi, zirhli jileti, ryukzagi va harakat uslubi bilan farqlanadi:
 *    * Tarpeda: tajribali maxsus operator (haqiqiy ismi sir), ComTac garniturali FAST shlem, taktik ko'zoynak.
 *    * Siroj Po'latov: samimiy ochiq chehra, qosh-ko'z va tabassum chizig'i, PKM patron tasmasi, og'ir ryukzak.
 *    * Kapitan Ali: QORA taktik forma va FAQAT UNGA TEGISHLI anatomik SKULL MASKA + qora FAST shlem!
 *    * Mayor Akrom: komandir furajkasi, pogonlar, mo'ylovli jiddiy yuz, ko'krak ratsiya trubkasi, tik qomat.
 *    * 7 xil dushman: Assault, Heavy Gunner, Ghillie Sniper, RPG Operator, Enemy Commander, Recon, Medic.
 */

const ROLE_PRESETS = {
  tarpeda: {
    uniform: 0x4b5d3a, pants: 0x455636, vest: 0x435137, helmet: 0x34422d, boots: 0x635840, gloves: 0x31372e,
    camo: 'multicam', headgear: 'fast_comtac', masked: false, halfBalaclava: 0x4b5c3e, browGoggles: true,
    skullMask: false, visor: false, pack: true, chestFlag: true, fourPouches: true, redStimPouch: true, leftFlagPatch: true,
    bulk: 1.04, heightScale: 1.02, strideStyle: 1.0,
  },
  siroj: {
    uniform: 0xbfa178, pants: 0xb69870, vest: 0xa6885e, helmet: 0xba9c74, boots: 0xa88b62, gloves: 0x25282e,
    camo: 'desert_camo', headgear: 'fast_comtac', masked: false, skullMask: false, visor: true, pack: true,
    shemagh: true, shemaghColor: 0xb5966d, ammoBelt: true, groinPlate: true, fourPouches: true, hipPouch: true,
    leftFlagPatch: true, warmFace: true, bulk: 1.08, heightScale: 1.03, strideStyle: 0.98,
  },
  ali: {
    uniform: 0x1b2230, pants: 0x171d29, vest: 0x12151d, helmet: 0x11141b, boots: 0x11141a, gloves: 0x14171f,
    camo: 'navy_digital', headgear: 'fast_comtac', masked: true, skullMask: false, stealthMask: true,
    amberGoggles: true, visor: false, pack: true, shoulderPads: true, groinPlate: true, fourPouches: true,
    chestAliPatch: true, right707Patch: true, leftFlagPatch: true,
    bulk: 1.06, heightScale: 1.03, strideStyle: 1.05,
  },
  mayor: {
    uniform: 0x394d2f, pants: 0x33452a, vest: 0x283524, helmet: 0x3b4f32, boots: 0x14171c,
    camo: 'woodland', headgear: 'cap', camoCap: true, masked: false, skullMask: false, visor: false, pack: false,
    greyBeard: true, mustache: true, leftFlagPatch: true, chestFlag: true, fourPouches: true, bareHands: true, noKneePads: true,
    bulk: 1.06, heightScale: 1.03, strideStyle: 0.90,
  },
  general: {
    uniform: 0x1b3022, pants: 0x142419, vest: 0x16291c, helmet: 0x183020,
    headgear: 'cap', masked: false, skullMask: false, visor: false, pack: false,
    epaulettes: true, mustache: true, coatSkirt: true, bulk: 1.09, heightScale: 1.05, strideStyle: 0.84, patch: 0xfacc15,
  },
  azam_kartel: {
    uniform: 0x1c1917, pants: 0x111317, vest: 0x291518, helmet: 0x18181b,
    headgear: 'hair', masked: false, skullMask: false, mustache: true, visor: false, pack: false,
    coatSkirt: true, shoulderPads: true, bulk: 1.12, heightScale: 1.05, strideStyle: 0.94, patch: 0xdc2626,
  },
  civilian: {
    uniform: 0x3b4d63, pants: 0x1e293b, vest: 0x475569, helmet: 0x27272a,
    headgear: 'hair', masked: false, skullMask: false, visor: false, pack: false,
    warmFace: true, bulk: 0.96, heightScale: 0.99, strideStyle: 1.02,
  },
  medic: {
    uniform: 0x2f4636, pants: 0x26372a, vest: 0x213025, helmet: 0xf1f5f9,
    headgear: 'helmet', masked: false, visor: false, pack: true, medicCross: true,
    bulk: 0.98, heightScale: 0.99, strideStyle: 1.04, patch: 0xef4444,
  },
  sergeant: {
    uniform: 0x364a30, pants: 0x2b3a27, vest: 0x222d20, helmet: 0x2d3d28,
    headgear: 'boonie', masked: false, visor: true, pack: true,
    bulk: 1.02, heightScale: 1.0, strideStyle: 1.0, patch: 0x22c55e,
  },
  prosecutor: {
    uniform: 0x1e293b, pants: 0x0f172a, vest: 0xe2e8f0, helmet: 0x27272a,
    headgear: 'hair', masked: false, visor: false, pack: false,
    bulk: 0.96, heightScale: 0.99, strideStyle: 0.92,
  },
  ally_leader: {
    uniform: 0x30452b, pants: 0x263623, vest: 0x1d281c, helmet: 0x283824,
    headgear: 'fast_comtac', masked: false, visor: true, pack: true,
    bulk: 1.03, heightScale: 1.02, strideStyle: 1.0, patch: 0xef4444,
  },
  ally_assault: {
    uniform: 0x354a30, pants: 0x2a3927, vest: 0x202b1f, helmet: 0x2c3c27,
    headgear: 'helmet', masked: true, visor: true, pack: true,
    bulk: 1.0, heightScale: 0.99, strideStyle: 1.06, patch: 0x22c55e,
  },
  ally_heavy: {
    uniform: 0x384d31, pants: 0x2c3c28, vest: 0x222c20, helmet: 0x2e3f28,
    headgear: 'helmet', masked: false, visor: false, pack: true, ammoBelt: true,
    bulk: 1.12, heightScale: 1.04, strideStyle: 0.92, patch: 0xf59e0b,
  },
  // 7 TA ALOHIDA DUSHMAN KLASSI (Call of Duty darajasidagi taktik siluet va rang-farq):
  enemy_rifle: {
    uniform: 0x454136, pants: 0x2b2c26, vest: 0x1c1e1a, helmet: 0x2f312b,
    headgear: 'helmet', masked: true, visor: true, pack: true, shemagh: true, enemyBand: true,
    bulk: 1.02, heightScale: 1.0, strideStyle: 1.0,
  },
  enemy_heavy: {
    uniform: 0x20242b, pants: 0x16191f, vest: 0x11141a, helmet: 0x181c24,
    headgear: 'altyn_visor', masked: true, visor: true, pack: true, heavyArmor: true, groinPlate: true,
    shoulderPads: true, crimsonVisor: true, enemyBand: true,
    bulk: 1.22, heightScale: 1.07, strideStyle: 0.84,
  },
  enemy_sniper: {
    uniform: 0x3b472d, pants: 0x2a3222, vest: 0x21281b, helmet: 0x445033,
    headgear: 'ghillie', ghillieMantle: true, masked: true, visor: false, pack: false, shemagh: true,
    bulk: 0.92, heightScale: 0.99, strideStyle: 1.08,
  },
  enemy_rpg: {
    uniform: 0x54402e, pants: 0x2e2822, vest: 0x211c18, helmet: 0x3b3228,
    headgear: 'wrap', masked: true, visor: true, pack: true, rpgPack: true, shemagh: true, enemyBand: true,
    bulk: 1.05, heightScale: 1.01, strideStyle: 0.96,
  },
  enemy_commander: {
    uniform: 0x281e21, pants: 0x18171b, vest: 0x121115, helmet: 0x8f1d1d,
    headgear: 'beret_cmd', masked: false, mustache: true, visor: true, pack: false,
    coatSkirt: true, dualRadio: true, shoulderPads: true, enemyBand: true,
    bulk: 1.08, heightScale: 1.05, strideStyle: 0.94, patch: 0xef4444,
  },
  enemy_recon: {
    uniform: 0x293038, pants: 0x1d2228, vest: 0x14181e, helmet: 0x1f252d,
    headgear: 'nvg_scout', masked: true, visor: false, pack: false, enemyBand: true,
    bulk: 0.93, heightScale: 0.98, strideStyle: 1.16,
  },
  enemy_medic: {
    uniform: 0x38443b, pants: 0x262e29, vest: 0x1d2420, helmet: 0xe2e8f0,
    headgear: 'helmet', masked: false, visor: false, pack: true, medicCross: true,
    bulk: 0.98, heightScale: 0.99, strideStyle: 1.04,
  },
  enemy_cqb: {
    uniform: 0x252b33, pants: 0x1a1e24, vest: 0x13161b, helmet: 0x1a1e24,
    headgear: 'fast_comtac', masked: true, visor: true, pack: false, shoulderPads: true, enemyBand: true,
    bulk: 1.04, heightScale: 1.01, strideStyle: 1.10,
  },
  enemy_rusher: {
    uniform: 0x4a392b, pants: 0x29231e, vest: 0x1c1815, helmet: 0x352b23,
    headgear: 'wrap', masked: true, visor: false, pack: false, shemagh: true, enemyBand: true,
    bulk: 0.97, heightScale: 0.99, strideStyle: 1.15,
  },
};

// Qayta ishlatiluvchi Askar Object Pool + Umumiy Material va Kamuflyaj Kesh
const SOLDIER_POOL = new Map(); // poolKey -> Array<THREE.Group>
const RIG_MAT_CACHE = new Map();
const RIG_TEX_CACHE = new Map();
let rigGeoSeq = 0;

function getSharedRigMat(key, factory) {
  if (RIG_MAT_CACHE.has(key)) return RIG_MAT_CACHE.get(key);
  const m = factory();
  RIG_MAT_CACHE.set(key, m);
  pbr.matCache?.set(`rigmat_${key}`, m);
  return m;
}

function getPatchTexture(kind) {
  if (RIG_TEX_CACHE.has(`patch_${kind}`)) return RIG_TEX_CACHE.get(`patch_${kind}`);
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d');

  if (kind === 'uzb_flag') {
    g.fillStyle = '#0099b5';
    g.fillRect(0, 0, 128, 20);
    g.fillStyle = '#ce1126';
    g.fillRect(0, 20, 128, 3);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 23, 128, 18);
    g.fillStyle = '#ce1126';
    g.fillRect(0, 41, 128, 3);
    g.fillStyle = '#1eb53a';
    g.fillRect(0, 44, 128, 20);
    g.fillStyle = '#ffffff';
    g.fillRect(14, 5, 6, 10);
    g.fillRect(26, 7, 14, 6);
  } else {
    g.fillStyle = '#0c0f14';
    g.fillRect(0, 0, 128, 64);
    g.strokeStyle = 'rgba(255,255,255,0.28)';
    g.lineWidth = 4;
    g.strokeRect(3, 3, 122, 58);
    g.fillStyle = '#f8fafc';
    g.font = 'bold 38px sans-serif';
    if (g.textAlign !== undefined) g.textAlign = 'center';
    if (g.textBaseline !== undefined) g.textBaseline = 'middle';
    g.fillText(kind === 'ali' ? 'ALI' : '707', 64, 34);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  RIG_TEX_CACHE.set(`patch_${kind}`, tex);
  pbr.texCache?.set(`rig_patch_${kind}`, tex);
  return tex;
}

const ARM_DOWN = new THREE.Vector3(0, -1, 0);
const armTarget = new THREE.Vector3();
const armDirection = new THREE.Vector3();
const armBend = new THREE.Vector3();
const upperDirection = new THREE.Vector3();
const lowerDirection = new THREE.Vector3();
const inverseShoulder = new THREE.Quaternion();
const gripOffset = new THREE.Vector3();

const WEAPON_GRIPS = {
  pm: [0.035, -0.055, 0.035, -0.032, -0.050, 0.015],
  rpg: [0.026, -0.065, -0.080, -0.038, -0.050, -0.195],
  svd: [0.027, -0.061, 0.040, -0.022, -0.045, -0.270],
  orsis: [0.027, -0.061, 0.040, -0.022, -0.045, -0.270],
  m4: [0.027, -0.066, 0.045, -0.018, -0.070, -0.255],
  pkm: [0.027, -0.060, 0.040, -0.025, -0.043, -0.240],
  shotgun: [0.024, -0.055, 0.045, -0.024, -0.040, -0.285],
};
const RIFLE_GRIPS = [0.026, -0.066, 0.048, -0.024, -0.043, -0.245];

function gripWeapon(arm, weapon, point, side) {
  const elbow = arm.userData.elbow;
  const upper = 0.26;
  const lower = 0.24;
  armTarget.copy(point).applyMatrix4(weapon.matrix).sub(arm.position);
  const distance = THREE.MathUtils.clamp(armTarget.length(), 0.025, upper + lower - 0.002);
  armDirection.copy(armTarget).normalize();
  armBend.set(side * 0.7, -1, 0);
  armBend.addScaledVector(armDirection, -armBend.dot(armDirection)).normalize();

  const along = (upper * upper - lower * lower + distance * distance) / (2 * distance);
  upperDirection.copy(armDirection).multiplyScalar(along)
    .addScaledVector(armBend, Math.sqrt(Math.max(0, upper * upper - along * along)));
  lowerDirection.copy(armDirection).multiplyScalar(distance).sub(upperDirection).normalize();

  arm.quaternion.setFromUnitVectors(ARM_DOWN, upperDirection.normalize());
  inverseShoulder.copy(arm.quaternion).invert();
  elbow.quaternion.setFromUnitVectors(ARM_DOWN, lowerDirection.applyQuaternion(inverseShoulder));
}

function poseHeldWeapon(ud, blend, { aiming = false, sprint = false, shootKick = 0, reload = 0, throwing = false } = {}) {
  const weapon = ud.weapon;
  if (!weapon?.visible) return;

  // Agar GLB model qo'lida o'z quroli bilan chiqqan bo'lsa (Ali, Siroj, Zirhli Odam), u gavdaga mahkam turadi
  if (ud.glbRig?.meta?.hasBuiltInWeapon) {
    weapon.position.set(0, 0, shootKick * 0.035);
    weapon.rotation.set(shootKick * 0.05, 0, 0);
    weapon.updateMatrix();
    return;
  }

  const id = ud.weaponId;
  const pistol = id === 'pm';
  const isRpg = id === 'rpg';
  const isHeavy = id === 'pkm' || id === 'pkp';
  const isSniper = id === 'svd' || id === 'orsis' || id === 'sniper';

  const targetX = pistol ? 0.03 : isRpg ? 0.165 : isHeavy ? 0.145 : 0.115;
  const targetY = isRpg
    ? (aiming ? 0.49 : 0.45)
    : isHeavy
      ? (aiming ? 0.34 : 0.27)
      : isSniper
        ? (aiming ? 0.44 : 0.35)
        : (aiming ? 0.42 : 0.34);
  const targetZ = (pistol ? -0.34 : isRpg ? -0.04 : -0.16) + shootKick * 0.042;

  const targetRotX = (sprint ? -0.34 : aiming ? 0.01 : (isRpg ? 0.04 : -0.16)) + shootKick * 0.095;
  // Nishonga olganda (aiming) stvol qiyshaymasdan to'ppa-to'g'ri dushmanga qaraydi!
  const targetRotY = pistol ? 0.0 : isRpg ? 0.02 : (aiming ? 0.035 : 0.28);
  const targetRotZ = reload * 0.30;

  weapon.position.x = THREE.MathUtils.lerp(weapon.position.x, targetX, blend);
  weapon.position.y = THREE.MathUtils.lerp(weapon.position.y, targetY, blend);
  weapon.position.z = THREE.MathUtils.lerp(weapon.position.z, targetZ, blend);
  weapon.rotation.x = THREE.MathUtils.lerp(weapon.rotation.x, targetRotX, blend);
  weapon.rotation.y = THREE.MathUtils.lerp(weapon.rotation.y, targetRotY, blend);
  weapon.rotation.z = THREE.MathUtils.lerp(weapon.rotation.z, targetRotZ, blend);
  weapon.updateMatrix();

  const grips = WEAPON_GRIPS[id] || WEAPON_GRIPS[({ sniper: 'orsis', pkp: 'pkm', vityaz: 'm4', sr3m: 'm4', aksu: 'm4' })[id]] || RIFLE_GRIPS;
  if (!ud.rGripInTorso) ud.rGripInTorso = new THREE.Vector3();
  if (!ud.lGripInTorso) ud.lGripInTorso = new THREE.Vector3();

  // Keep both contact points within the current character's reach as one rigid prop.
  const rig = ud.glbRig;
  if (rig && !throwing && (ud.detailDistance ?? 0) < 40) {
    const reach = rig.meta.upperLen + rig.meta.lowerLen - 0.009;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < 2; i++) {
        const shoulder = i ? rig.bones.lArm : rig.bones.rArm;
        armTarget.fromArray(grips, i * 3).applyMatrix4(weapon.matrix)
          .sub(shoulder.position).sub(shoulder.parent.position);
        armTarget.y += 0.94 - rig.meta.torsoBindY;
        const d = armTarget.length();
        if (d > reach) {
          weapon.position.addScaledVector(armTarget, reach / d - 1);
          weapon.updateMatrix();
        }
      }
    }
  }

  gripOffset.fromArray(grips);
  ud.rGripInTorso.copy(gripOffset).applyMatrix4(weapon.matrix);
  if (!throwing) gripWeapon(ud.rArm, weapon, gripOffset, 1);

  gripOffset.fromArray(grips, 3);
  gripOffset.y -= reload * 0.08;
  gripOffset.z += reload * 0.10;
  ud.lGripInTorso.copy(gripOffset).applyMatrix4(weapon.matrix);
  gripWeapon(ud.lArm, weapon, gripOffset, -1);
}

export function recycleSoldier(root) {
  if (!root || !root.userData?._poolKey) return false;
  const rig = root.userData.glbRig;
  if (rig) {
    rig.skinned.skeleton.pose();
    rig.skinned.geometry = rig.levels[0];
    rig.near = undefined;
    rig.skinned.castShadow = true;
  }
  root.userData.detailDistance = 0;
  root.userData.animTime = 0;
  root.userData.lookYaw = null;
  root.userData.walker = null;
  root.userData.pose = null;
  const key = root.userData._poolKey;
  const ud = root.userData;
  if (ud.body) {
    ud.body.position.set(0, 0, 0);
    ud.body.rotation.set(0, 0, 0);
  }
  if (ud.torso) {
    ud.torso.position.set(0, 0.94, 0);
    ud.torso.rotation.set(0, 0, 0);
  }
  if (ud.head) ud.head.rotation.set(0, 0, 0);
  if (ud.lLeg) {
    ud.lLeg.rotation.set(0, 0, 0);
    if (ud.lLeg.userData?.knee) ud.lLeg.userData.knee.rotation.set(0, 0, 0);
  }
  if (ud.rLeg) {
    ud.rLeg.rotation.set(0, 0, 0);
    if (ud.rLeg.userData?.knee) ud.rLeg.userData.knee.rotation.set(0, 0, 0);
  }
  if (ud.rArm) ud.rArm.rotation.set(1.02, -0.12, -0.06);
  if (ud.lArm) ud.lArm.rotation.set(1.10, 0.34, -0.26);
  if (ud.flash) ud.flash.visible = false;
  if (ud.glint) ud.glint.visible = false;
  if (ud.sniperLaser) ud.sniperLaser.visible = false;
  if (ud.weapon) {
    ud.weapon.visible = true;
    poseHeldWeapon(ud, 1);
    if (ud.glbRig?.meta?.hasBuiltInWeapon) {
      const muzzle = ud.weapon.userData?.muzzle;
      ud.weapon.traverse((n) => {
        if (n === ud.weapon || n === muzzle || n === ud.flash) return;
        if (n.isMesh) n.visible = false;
      });
    }
  }
  syncGlbSkeleton(ud);

  let bucket = SOLDIER_POOL.get(key);
  if (!bucket) {
    bucket = [];
    SOLDIER_POOL.set(key, bucket);
  }
  if (bucket.length < 18) {
    bucket.push(root);
    return true;
  }
  return false;
}

export function buildAnatomicalSoldier({
  role = 'tarpeda',
  weaponId = null,
  variant = 0,
  cacheKey = null,
} = {}) {
  const isFirstPersonLegs = cacheKey === 'player_tarpeda_body';
  const isFactionDependent =
    role === 'enemy_rifle' ||
    role === 'enemy_assault' ||
    role === 'assault' ||
    role === 'rifle' ||
    role === 'enemy_rusher' ||
    role === 'rusher' ||
    role === 'enemy_recon' ||
    role === 'recon' ||
    role === 'enemy_medic' ||
    role === 'enemy_commander' ||
    role === 'enemy_leader' ||
    role === 'leader';
  const factionSuffix = isFactionDependent ? `_${getEnemyFactionTheme()}` : '';
  const poolKey = (cacheKey || `rig_${role}_${weaponId || 'none'}_${variant}`) + factionSuffix;
  const pooledBucket = SOLDIER_POOL.get(poolKey);
  if (pooledBucket && pooledBucket.length > 0) {
    const reused = pooledBucket.pop();
    if (!isFirstPersonLegs && !reused.userData?._glbCharacterAttached) {
      attachSkinnedCharacterGLB(reused, role, weaponId, variant);
    }
    return reused;
  }

  // Barcha 3-shaxs personajlar (OPER 707, Sariosiyo harbiylari, Tog' jangarilari, Azam Kartel, Juggernaut «PO‘LAT»)
  // 100% haqiqiy GLB model sifatida yaratiladi — eski protsedural kapsula/multfilm tana umuman chizilmaydi!
  if (!isFirstPersonLegs) {
    const cfg = ROLE_PRESETS[role] || ROLE_PRESETS.tarpeda;
    const bulk = cfg.bulk || 1.0;
    const hScale = cfg.heightScale || 1.0;

    const root = new THREE.Group();
    const body = new THREE.Group();
    body.scale.y = hScale;
    root.add(body);

    const makeLegPivot = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.108 * bulk, 0.85, 0);
      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.39, 0);
      hip.add(kneePivot);
      hip.userData.knee = kneePivot;
      body.add(hip);
      return hip;
    };

    const lLeg = makeLegPivot(-1);
    const rLeg = makeLegPivot(1);

    const torso = new THREE.Group();
    torso.position.y = 0.94;
    body.add(torso);

    const head = new THREE.Group();
    head.position.set(0, 0.62, 0);
    const jaw = new THREE.Group();
    jaw.position.set(0, -0.05, -0.06);
    head.add(jaw);
    torso.add(head);

    const makeArmPivot = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.235 * bulk, 0.46, 0);
      const elbow = new THREE.Group();
      elbow.position.set(0, -0.26, 0);
      elbow.rotation.x = 0.42;
      shoulder.add(elbow);
      shoulder.userData.elbow = elbow;
      torso.add(shoulder);
      return shoulder;
    };

    const rArm = makeArmPivot(1);
    const lArm = makeArmPivot(-1);
    if (weaponId) {
      rArm.rotation.set(1.02, -0.12, -0.06);
      lArm.rotation.set(1.10, 0.34, -0.26);
    } else {
      rArm.rotation.set(0.08, 0, -0.08);
      lArm.rotation.set(0.08, 0, 0.08);
      rArm.userData.elbow.rotation.x = 0.18;
      lArm.userData.elbow.rotation.x = 0.18;
    }

    let weaponMesh = null;
    let flashGeo = pbr.geoCache?.get('rig_shared_flash_geo');
    if (!flashGeo) {
      flashGeo = new THREE.SphereGeometry(0.10, 6, 6);
      pbr.geoCache?.set('rig_shared_flash_geo', flashGeo);
    }
    const flashMat = getSharedRigMat('flash_mat_std', () => new THREE.MeshBasicMaterial({
      color: 0xffb84d,
      transparent: true,
      opacity: 0.9,
    }));
    const flash = new THREE.Mesh(flashGeo, flashMat);
    flash.position.set(0.15, 0.35, -0.92);
    flash.visible = false;
    torso.add(flash);

    if (weaponId) {
      weaponMesh = createWorldWeaponMesh(weaponId);
      weaponMesh.scale.setScalar(0.96);
      weaponMesh.position.set(0.14, 0.33, -0.20);
      weaponMesh.rotation.set(-0.08, 0.08, 0);
      torso.add(weaponMesh);
      const muzzle = weaponMesh.userData.muzzle;
      if (muzzle) {
        flash.position.set(0, 0, 0);
        muzzle.add(flash);
      }
    }

    root.userData = {
      _poolKey: poolKey,
      _isFirstPersonLegs: false,
      role,
      body,
      torso,
      head,
      jaw,
      lLeg,
      rLeg,
      rArm,
      lArm,
      weapon: weaponMesh,
      weaponId,
      flash,
      strideStyle: cfg.strideStyle || 1.0,
    };

    poseHeldWeapon(root.userData, 1);
    attachSkinnedCharacterGLB(root, role, weaponId, variant);

    root.traverse((o) => {
      if (o.isMesh && o.geometry && !o.geometry.userData?._pooled) {
        o.geometry.userData = { ...(o.geometry.userData || {}), _pooled: true };
        pbr.geoCache?.set(`riggeo_${++rigGeoSeq}`, o.geometry);
      }
      if (o.isMesh && o.material && !Array.isArray(o.material) && !o.material.userData?._pooledMat) {
        o.material.userData = { ...(o.material.userData || {}), _pooledMat: true };
        pbr.matCache?.set(`rigmat_auto_${++rigGeoSeq}`, o.material);
      }
    });

    return root;
  }

  const buildFn = () => {
    const cfg = ROLE_PRESETS[role] || ROLE_PRESETS.tarpeda;
    const featured = role === 'tarpeda' || role === 'ali' || role === 'siroj' || role === 'mayor';
    const bulk = cfg.bulk || 1.0;
    const hScale = cfg.heightScale || 1.0;

    const fab = pbr.fabricTextures(3, 3);
    const mTex = pbr.gunmetalTextures();

    const varTint = featured
      ? 0
      : (variant === 1 ? 0x060400 : variant === 2 ? -0x040302 : 0);

    const uniHex = cfg.uniform + varTint;
    const camoTex = cfg.camo ? getCamoTexture(cfg.camo) : null;
    const uniMat = getSharedRigMat(`uni_${uniHex}_${cfg.camo || 'plain'}`, () => new THREE.MeshStandardMaterial({
      color: camoTex ? 0xffffff : uniHex,
      map: camoTex || null,
      bumpMap: fab.bumpMap,
      bumpScale: 0.012,
      roughness: 0.80,
      metalness: 0.05,
    }));
    const pantsMat = getSharedRigMat(`pants_${cfg.pants}_${cfg.camo || 'plain'}`, () => new THREE.MeshStandardMaterial({
      color: camoTex ? 0xf3f4f6 : cfg.pants,
      map: camoTex || null,
      bumpMap: fab.bumpMap,
      bumpScale: 0.012,
      roughness: 0.84,
      metalness: 0.03,
    }));
    const vestMat = getSharedRigMat(`vest_${cfg.vest}_${cfg.heavyArmor ? 1 : 0}`, () => new THREE.MeshStandardMaterial({
      color: cfg.vest, bumpMap: fab.bumpMap, bumpScale: 0.015, roughness: 0.64, metalness: cfg.heavyArmor ? 0.38 : 0.16,
    }));
    const helmMat = getSharedRigMat(`helm_${cfg.helmet}_${cfg.camoCap ? cfg.camo : 'solid'}`, () => new THREE.MeshStandardMaterial({
      color: cfg.camoCap && camoTex ? 0xffffff : cfg.helmet,
      map: cfg.camoCap ? camoTex : null,
      bumpMap: mTex.bumpMap,
      bumpScale: 0.006,
      roughness: cfg.camoCap ? 0.78 : 0.44,
      metalness: cfg.camoCap ? 0.05 : 0.30,
    }));
    const skinMat = getSharedRigMat('skin_std', () => new THREE.MeshStandardMaterial({ color: 0xd29e77, roughness: 0.64, metalness: 0.02 }));
    const darkGearMat = getSharedRigMat('dark_gear', () => new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.58, metalness: 0.28 }));
    const bootMat = cfg.boots
      ? getSharedRigMat(`boot_${cfg.boots}`, () => new THREE.MeshStandardMaterial({ color: cfg.boots, bumpMap: fab.bumpMap, bumpScale: 0.01, roughness: 0.76, metalness: 0.08 }))
      : darkGearMat;
    const gloveMat = cfg.bareHands
      ? skinMat
      : (cfg.gloves
        ? getSharedRigMat(`glove_${cfg.gloves}`, () => new THREE.MeshStandardMaterial({ color: cfg.gloves, roughness: 0.62, metalness: 0.12 }))
        : darkGearMat);
    const visorMat = getSharedRigMat('visor_std', () => new THREE.MeshStandardMaterial({ color: 0x0d1520, roughness: 0.10, metalness: 0.92 }));
    const amberLensMat = getSharedRigMat('visor_amber_gold', () => new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0x451a03, roughness: 0.14, metalness: 0.88 }));
    const boneMat = getSharedRigMat('bone_std', () => new THREE.MeshStandardMaterial({ color: 0xe5e2d9, roughness: 0.52, metalness: 0.08 }));

    const root = new THREE.Group();
    const body = new THREE.Group();
    body.scale.y = hScale;
    root.add(body);

    // 1. TOS QISMI, KAMAR VA KOMANDIR PLASH/ZIRH ETAGI
    const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.145 * bulk, 0.08, 6, 12), pantsMat);
    pelvis.scale.set(1.12, 0.85, 0.78);
    pelvis.position.y = 0.86;
    pelvis.castShadow = true;
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.172 * bulk, 0.170 * bulk, 0.055, 14), darkGearMat);
    belt.scale.set(1.08, 1, 0.78);
    belt.position.y = 0.93;
    body.add(pelvis, belt);
    if (featured) {
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.036, 0.025), darkGearMat);
      buckle.position.set(0, 0.93, -0.141);
      body.add(buckle);
    }

    if (cfg.groinPlate) {
      const groin = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.09, 4, 8), vestMat);
      groin.scale.set(1.2, 1.0, 0.35);
      groin.position.set(0, 0.81, -0.135 * bulk);
      body.add(groin);
    }
    if (cfg.coatSkirt) {
      const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.178 * bulk, 0.215 * bulk, 0.28, 14, 1, true), uniMat);
      coat.scale.set(1.08, 1, 0.80);
      coat.position.y = 0.78;
      body.add(coat);
    }

    // 2. OYOQLAR (Son -> Tizza -> Boldir -> Harbiy Etik)
    const buildLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.108 * bulk, 0.85, 0);

      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.078 * bulk, 0.26, 6, 12), pantsMat);
      thigh.scale.set(1.0, 1.0, 1.05);
      thigh.position.y = -0.19;
      thigh.castShadow = true;
      hip.add(thigh);

      if (side === 1 && role !== 'prosecutor') {
        const holster = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.09, 4, 8), darkGearMat);
        holster.position.set(0.082 * bulk, -0.14, 0);
        hip.add(holster);
        if (featured) {
          const strapGeometry = new THREE.CylinderGeometry(0.081 * bulk, 0.081 * bulk, 0.019, 10);
          for (const height of [-0.135, -0.217]) {
            const strap = new THREE.Mesh(strapGeometry, darkGearMat);
            strap.position.y = height;
            hip.add(strap);
          }
        }
      }

      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.39, 0);
      if (role !== 'prosecutor' && role !== 'civilian' && !cfg.noKneePads) {
        const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.066, 10, 8), darkGearMat);
        kneePad.scale.set(1.05, 0.85, 0.70);
        kneePad.position.set(0, 0, -0.048);
        kneePivot.add(kneePad);
      }

      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.064 * bulk, 0.26, 6, 12), pantsMat);
      shin.position.y = -0.19;
      shin.castShadow = true;

      const bootAnkle = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.068, 0.11, 10), bootMat);
      bootAnkle.position.set(0, -0.36, 0);
      const bootFoot = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.11, 5, 10), bootMat);
      bootFoot.rotation.x = Math.PI / 2;
      bootFoot.scale.set(1.08, 1.0, 0.72);
      bootFoot.position.set(0, -0.405, -0.042);

      kneePivot.add(shin, bootAnkle, bootFoot);
      if (featured) {
        const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.059, 0.104, 4, 8), darkGearMat);
        sole.rotation.x = Math.PI / 2;
        sole.scale.z = 0.23;
        sole.position.set(0, -0.435, -0.044);
        const laces = new THREE.InstancedMesh(new THREE.BoxGeometry(0.041, 0.005, 0.006), darkGearMat, 4);
        const placement = new THREE.Matrix4();
        for (let i = 0; i < 4; i++) {
          laces.setMatrixAt(i, placement.makeTranslation(0, -0.369 + i * 0.012, -0.083 + i * 0.005));
        }
        kneePivot.add(sole, laces);
      }
      hip.add(kneePivot);
      body.add(hip);
      return { hip, kneePivot };
    };

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);
    const lLeg = leftLeg.hip;
    const rLeg = rightLeg.hip;
    lLeg.userData.knee = leftLeg.kneePivot;
    rLeg.userData.knee = rightLeg.kneePivot;

    // 3. GAVDA, KO'KRAK QAFASI, ZIRHLI JILET VA MAXSUS ANJOMLAR
    const torso = new THREE.Group();
    torso.position.y = 0.94;
    body.add(torso);

    const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.184 * bulk, 0.158 * bulk, 0.24, 14), uniMat);
    abdomen.scale.set(1.10, 1, 0.74);
    abdomen.position.y = 0.12;
    abdomen.castShadow = true;

    const ribcage = new THREE.Mesh(new THREE.CylinderGeometry(0.214 * bulk, 0.184 * bulk, 0.30, 16), uniMat);
    ribcage.scale.set(1.12, 1, 0.76);
    ribcage.position.y = 0.36;
    ribcage.castShadow = true;

    const trap = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.20 * bulk, 0.10, 14), uniMat);
    trap.scale.set(1.15, 1, 0.74);
    trap.position.y = 0.53;
    torso.add(abdomen, ribcage, trap);

    if (cfg.epaulettes) {
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.78, roughness: 0.28 });
      for (const sx of [-1, 1]) {
        const ep = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.016, 0.048), goldMat);
        ep.position.set(sx * 0.185 * bulk, 0.515, 0);
        ep.rotation.z = -sx * 0.16;
        torso.add(ep);
      }
    }

    if (role !== 'prosecutor') {
      const frontPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.204 * bulk, 0.194 * bulk, 0.33, 14), vestMat);
      frontPlate.scale.set(1.06, 1, 0.84);
      frontPlate.position.y = 0.32;
      frontPlate.castShadow = true;
      torso.add(frontPlate);

      if (featured) {
        const straps = new THREE.BoxGeometry(0.038, 0.25, 0.024);
        for (const side of [-1, 1]) {
          const strap = new THREE.Mesh(straps, darkGearMat);
          strap.position.set(side * 0.128 * bulk, 0.41, -0.143 * bulk);
          strap.rotation.z = side * -0.15;
          torso.add(strap);
        }
      }

      const pouchOffsets = cfg.fourPouches ? [-0.125, -0.042, 0.042, 0.125] : [-0.105, 0, 0.105];
      for (const px of pouchOffsets) {
        const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.115, 0.052), vestMat);
        pouch.position.set(px * bulk, 0.205, -0.162 * bulk);
        torso.add(pouch);
        if (featured) {
          const flap = new THREE.Mesh(new THREE.BoxGeometry(0.071, 0.035, 0.015), darkGearMat);
          flap.position.set(px * bulk, 0.248, -0.192 * bulk);
          torso.add(flap);
        }
      }

      if (cfg.redStimPouch) {
        const redCap = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.055, 8), new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
        redCap.position.set(-0.125 * bulk, 0.26, -0.192 * bulk);
        torso.add(redCap);
      }

      if (cfg.hipPouch) {
        const dump = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.13, 0.095), vestMat);
        dump.position.set(-0.195 * bulk, 0.05, 0.02);
        torso.add(dump);
      }

      if (cfg.chestAliPatch) {
        const aliMat = getSharedRigMat('patch_mat_ali', () => new THREE.MeshBasicMaterial({ map: getPatchTexture('ali') }));
        const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.056), aliMat);
        badge.position.set(0, 0.385, -0.176 * bulk);
        badge.rotation.y = Math.PI;
        torso.add(badge);
      }

      if (cfg.chestFlag) {
        const flagMat = getSharedRigMat('patch_mat_uzb', () => new THREE.MeshBasicMaterial({ map: getPatchTexture('uzb_flag') }));
        const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.092, 0.048), flagMat);
        flag.position.set(0, 0.395, -0.176 * bulk);
        flag.rotation.y = Math.PI;
        torso.add(flag);
      }

      const radioUnit = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.055, 4, 8), darkGearMat);
      radioUnit.position.set(-0.135 * bulk, 0.42, -0.135 * bulk);
      const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, 0.28, 6), darkGearMat);
      whip.position.set(-0.145 * bulk, 0.59, -0.13 * bulk);
      whip.rotation.z = 0.12;
      torso.add(radioUnit, whip);

      if (cfg.dualRadio) {
        const whip2 = whip.clone();
        whip2.position.set(0.145 * bulk, 0.62, 0.14 * bulk);
        whip2.rotation.z = -0.10;
        torso.add(whip2);
      }

      if (cfg.pack) {
        const packColorMat = cfg.medicCross
          ? new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 })
          : vestMat;
        const packMain = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.19, 6, 12), packColorMat);
        packMain.scale.set(1.12, 1.0, 0.68);
        packMain.position.set(0, 0.33, 0.175 * bulk);
        packMain.castShadow = true;
        torso.add(packMain);

        if (cfg.rpgPack) {
          const whMat = new THREE.MeshStandardMaterial({ color: 0x3e5933, roughness: 0.48 });
          for (const rx of [-0.06, 0, 0.06]) {
            const warhead = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.22, 8), whMat);
            warhead.position.set(rx, 0.55, 0.18);
            torso.add(warhead);
          }
        }
        if (cfg.medicCross) {
          const redMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });
          const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.028, 0.015), redMat);
          c1.position.set(0, 0.34, 0.265 * bulk);
          const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.09, 0.015), redMat);
          c2.position.copy(c1.position);
          torso.add(c1, c2);
        }
      }

      if (cfg.ghillieMantle) {
        const mossMat = new THREE.MeshStandardMaterial({ color: 0x4b5936, roughness: 0.95, flatShading: true });
        const cape = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.48, 9, 1, true), mossMat);
        cape.position.set(0, 0.38, 0.04);
        torso.add(cape);
      }

      if (cfg.heavyArmor) {
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.042, 8, 16), vestMat);
        collar.rotation.x = Math.PI / 2;
        collar.position.y = 0.52;
        torso.add(collar);
      }

      if (cfg.shemagh) {
        const sHex = cfg.shemaghColor || 0x5c4f3d;
        const scarfMat = getSharedRigMat(`scarf_${sHex}`, () => new THREE.MeshStandardMaterial({ color: sHex, bumpMap: fab.bumpMap, roughness: 0.90 }));
        const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.122 * bulk, 0.044, 8, 16), scarfMat);
        scarf.rotation.x = Math.PI / 2 + 0.14;
        scarf.position.set(0, 0.535, -0.012);
        torso.add(scarf);
      }

      if (cfg.shoulderPads) {
        for (const sx of [-1, 1]) {
          const pad = new THREE.Mesh(new THREE.SphereGeometry(0.088 * bulk, 10, 8), vestMat);
          pad.scale.set(0.85, 1.15, 1.05);
          pad.position.set(sx * 0.245 * bulk, 0.46, 0);
          pad.castShadow = true;
          torso.add(pad);
        }
      }

      if (cfg.right707Patch) {
        const p707Mat = getSharedRigMat('patch_mat_707', () => new THREE.MeshBasicMaterial({ map: getPatchTexture('707') }));
        const p707 = new THREE.Mesh(new THREE.PlaneGeometry(0.078, 0.042), p707Mat);
        p707.position.set(0.312 * bulk, 0.45, -0.01);
        p707.rotation.y = Math.PI / 2;
        torso.add(p707);
      }

      if (cfg.leftFlagPatch) {
        const flagMat = getSharedRigMat('patch_mat_uzb', () => new THREE.MeshBasicMaterial({ map: getPatchTexture('uzb_flag') }));
        const lFlag = new THREE.Mesh(new THREE.PlaneGeometry(0.072, 0.038), flagMat);
        lFlag.position.set(-0.312 * bulk, 0.45, -0.01);
        lFlag.rotation.y = -Math.PI / 2;
        torso.add(lFlag);
      }

      if (cfg.enemyBand) {
        const bandMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55, metalness: 0.12 });
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.056 * bulk, 0.056 * bulk, 0.055, 10), bandMat);
        band.position.set(0.245 * bulk, 0.36, 0);
        torso.add(band);
      }

      if (cfg.ammoBelt) {
        const brassMat = getSharedRigMat('brass_belt_mat', () => new THREE.MeshStandardMaterial({ color: 0xdca83a, metalness: 0.88, roughness: 0.24 }));
        const bandolier = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.016, 6, 20), darkGearMat);
        bandolier.scale.set(0.95, 1.25, 0.84);
        bandolier.rotation.set(0.25, 0.35, 0.62);
        bandolier.position.set(0, 0.35, -0.02);
        torso.add(bandolier);
        // Alohida mis patron donalari (Siroj Po'latov ko'kragidagi diagonal patron tasmasi!)
        for (let b = -4; b <= 4; b++) {
          const round = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.052, 6), brassMat);
          round.position.set(b * 0.024, 0.39 - b * 0.022, -0.174 * bulk);
          round.rotation.z = 0.65;
          torso.add(round);
        }
      }

      if (cfg.patch) {
        const patchMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.012, 8), new THREE.MeshBasicMaterial({ color: cfg.patch }));
        patchMesh.rotation.z = Math.PI / 2;
        patchMesh.position.set(-0.245 * bulk, 0.43, 0);
        torso.add(patchMesh);
      }
    }

    // 4. BOSH, ANATOMIK YUZ, TAKTIK NIQOBLAR, KO'ZOYNAKLAR VA BOSH KIYIMLARI
    const head = new THREE.Group();
    head.position.y = 0.64;
    torso.add(head);

    const balaclavaMat = cfg.halfBalaclava
      ? getSharedRigMat(`bala_${cfg.halfBalaclava}`, () => new THREE.MeshStandardMaterial({ color: cfg.halfBalaclava, bumpMap: fab.bumpMap, roughness: 0.86 }))
      : darkGearMat;

    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.068, 0.11, 10),
      cfg.halfBalaclava ? balaclavaMat : (cfg.masked ? darkGearMat : skinMat)
    );
    neck.position.y = -0.08;
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.108, 16, 14), cfg.masked ? darkGearMat : skinMat);
    cranium.scale.set(0.94, 1.08, 1.02);
    cranium.position.y = 0.02;
    cranium.castShadow = true;

    const jaw = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.064, 0.04, 5, 10),
      cfg.halfBalaclava ? balaclavaMat : (cfg.masked ? darkGearMat : skinMat)
    );
    jaw.scale.set(0.95, 0.9, 1.04);
    jaw.position.set(0, -0.042, -0.014);
    head.add(neck, cranium, jaw);

    // TARPEDA UCHUN: Yashil yarim-balaklava niqob (burun uchi va og'iz-iyak yopiq, ko'z va qoshlar ochiq!)
    if (cfg.halfBalaclava) {
      const lowerMask = new THREE.Mesh(
        new THREE.CylinderGeometry(0.105, 0.092, 0.095, 14, 1, false, Math.PI * 0.58, Math.PI * 0.84),
        balaclavaMat
      );
      lowerMask.position.set(0, -0.022, -0.008);
      head.add(lowerMask);
    }

    // KAPITAN ALI UCHUN: Mat qora burchakli ballistik yarim-maska (Stealth Mandible Mask)
    if (cfg.stealthMask) {
      const maskGuard = new THREE.Mesh(
        new THREE.CylinderGeometry(0.111, 0.094, 0.102, 8, 1, false, Math.PI * 0.62, Math.PI * 0.76),
        darkGearMat
      );
      maskGuard.position.set(0, -0.022, -0.010);
      const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.055, 0.028), darkGearMat);
      noseBridge.position.set(0, -0.008, -0.106);
      noseBridge.rotation.x = -0.18;
      head.add(maskGuard, noseBridge);
    } else if (cfg.skullMask) {
      const facePlate = new THREE.Mesh(
        new THREE.SphereGeometry(0.109, 14, 12, Math.PI * 0.68, Math.PI * 0.64, Math.PI * 0.28, Math.PI * 0.56),
        boneMat
      );
      facePlate.position.set(0, 0.008, -0.008);
      head.add(facePlate);
    } else if (!cfg.masked) {
      if (!cfg.halfBalaclava) {
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.038, 6), skinMat);
        nose.rotation.x = -Math.PI / 2 + 0.25;
        nose.position.set(0, 0.005, -0.108);
        const earL = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), skinMat);
        earL.scale.set(0.45, 1.0, 0.7);
        earL.position.set(-0.102, 0.008, 0);
        const earR = earL.clone(); earR.position.x = 0.102;
        head.add(nose, earL, earR);
      }

      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x18181b });
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), eyeMat);
      eyeL.position.set(-0.034, 0.025, -0.098);
      const eyeR = eyeL.clone(); eyeR.position.x = 0.034;

      const hairColor = cfg.greyBeard ? 0x9ca3af : (cfg.mustache ? 0x2f2d2c : 0x1c1917);
      const hairMat = getSharedRigMat(`hair_${hairColor}`, () => new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.9 }));
      const browL = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.006, 0.01), hairMat);
      browL.position.set(-0.034, 0.040, -0.099);
      const browR = browL.clone(); browR.position.x = 0.034;
      head.add(eyeL, eyeR, browL, browR);

      if (cfg.mustache && !cfg.halfBalaclava) {
        const stache = new THREE.Mesh(new THREE.CapsuleGeometry(0.010, 0.040, 4, 8), hairMat);
        stache.rotation.z = Math.PI / 2;
        stache.position.set(0, -0.022, -0.102);
        head.add(stache);
      }

      // MAYOR AKROM UCHUN: Oq-kulrang soqol va chakka sochlari (rasmga 100% mos!)
      if (cfg.greyBeard) {
        const beard = new THREE.Mesh(
          new THREE.CylinderGeometry(0.098, 0.078, 0.068, 12, 1, false, Math.PI * 0.58, Math.PI * 0.84),
          hairMat
        );
        beard.position.set(0, -0.042, -0.008);
        const chinBeard = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), hairMat);
        chinBeard.scale.set(1.12, 0.72, 0.95);
        chinBeard.position.set(0, -0.060, -0.048);
        head.add(beard, chinBeard);
      }
    }

    // KAPITAN ALI UCHUN: Oltin-qahrabo yaltiroq ballistik ko'zoynak (Amber Ski Goggles)
    if (cfg.amberGoggles) {
      const frame = new THREE.Mesh(
        new THREE.CylinderGeometry(0.114, 0.114, 0.052, 14, 1, false, Math.PI * 0.66, Math.PI * 0.68),
        darkGearMat
      );
      frame.position.set(0, 0.030, -0.008);
      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.116, 0.116, 0.038, 14, 1, false, Math.PI * 0.69, Math.PI * 0.62),
        amberLensMat
      );
      lens.position.set(0, 0.030, -0.008);
      head.add(frame, lens);
    } else if (cfg.visor) {
      const eyewear = new THREE.Mesh(
        new THREE.CylinderGeometry(0.109, 0.109, 0.044, 14, 1, false, Math.PI * 0.68, Math.PI * 0.64),
        visorMat
      );
      eyewear.position.set(0, 0.028, -0.008);
      head.add(eyewear);
    }

    // Bosh kiyimi variantlari
    if (cfg.headgear === 'cap') {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.110, 0.076, 16), helmMat);
      crown.position.set(0, 0.108, 0.004);
      crown.rotation.x = -0.05;
      const bill = new THREE.Mesh(new THREE.CylinderGeometry(0.114, 0.114, 0.014, 14, 1, false, Math.PI * 0.68, Math.PI * 0.64), cfg.camoCap ? helmMat : darkGearMat);
      bill.position.set(0, 0.076, -0.038);
      bill.rotation.x = 0.24;
      const badge = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
      badge.position.set(0, 0.108, -0.112);
      head.add(crown, bill, badge);
    } else if (cfg.headgear === 'beret_cmd') {
      const beret = new THREE.Mesh(new THREE.SphereGeometry(0.120, 14, 10), helmMat);
      beret.scale.set(1.08, 0.50, 1.08);
      beret.position.set(0.020, 0.106, 0);
      beret.rotation.z = -0.20;
      head.add(beret);
    } else if (cfg.headgear === 'boonie') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.195, 0.012, 16), helmMat);
      brim.position.y = 0.078;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.115, 0.068, 14), helmMat);
      top.position.y = 0.112;
      head.add(brim, top);
    } else if (cfg.headgear === 'ghillie') {
      const mossMat = new THREE.MeshStandardMaterial({ color: 0x4b5936, roughness: 0.95, flatShading: true });
      const hood = new THREE.Mesh(new THREE.DodecahedronGeometry(0.138, 1), mossMat);
      hood.scale.set(1.04, 1.08, 1.12);
      hood.position.set(0, 0.048, 0.015);
      head.add(hood);
    } else if (cfg.headgear === 'nvg_scout') {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.122, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), helmMat);
      dome.position.y = 0.044;
      const greenLens = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
      for (const nx of [-0.028, 0.028]) {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.065, 8), darkGearMat);
        tube.rotation.x = Math.PI / 2;
        tube.position.set(nx, 0.062, -0.135);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.013, 8), greenLens);
        lens.rotation.y = Math.PI;
        lens.position.set(nx, 0.062, -0.169);
        head.add(tube, lens);
      }
      head.add(dome);
    } else if (cfg.headgear === 'altyn_visor') {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.132, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.66), helmMat);
      dome.position.y = 0.036;
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.126, 0.126, 0.095, 14, 1, false, Math.PI * 0.66, Math.PI * 0.68), vestMat);
      shield.position.set(0, 0.012, -0.01);
      head.add(dome, shield);
    } else if (cfg.headgear === 'wrap') {
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.122, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.68), helmMat);
      hood.position.y = 0.032;
      head.add(hood);
    } else if (cfg.headgear !== 'hair') {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.124, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), helmMat);
      dome.scale.set(1.02, 0.96, 1.12);
      dome.position.y = 0.044;
      if (cfg.headgear === 'helmet_angled') dome.rotation.x = -0.08;
      const nvgMount = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.034, 0.022), darkGearMat);
      nvgMount.position.set(0, 0.115, -0.118);
      head.add(dome, nvgMount);

      // TARPEDA UCHUN: Shlem peshonasiga ko'tarib qo'yilgan taktik ko'zoynak (Brow Goggles)
      if (cfg.browGoggles) {
        const gFrame = new THREE.Mesh(
          new THREE.CylinderGeometry(0.129, 0.129, 0.038, 14, 1, false, Math.PI * 0.68, Math.PI * 0.64),
          darkGearMat
        );
        gFrame.position.set(0, 0.082, -0.012);
        const gLens = new THREE.Mesh(
          new THREE.CylinderGeometry(0.131, 0.131, 0.026, 14, 1, false, Math.PI * 0.70, Math.PI * 0.60),
          visorMat
        );
        gLens.position.set(0, 0.082, -0.012);
        head.add(gFrame, gLens);
      }

      if (cfg.headgear === 'fast_comtac') {
        for (const ex of [-0.112, 0.112]) {
          const muff = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.024, 4, 8), darkGearMat);
          muff.position.set(ex, 0.012, 0);
          head.add(muff);
        }
      }
    }

    // 5. QO'LLAR (Yelka -> Tirsak -> Bilak -> Qo'lqop yoki Ochiq Qo'l + Soat)
    const buildArm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.235 * bulk, 0.46, 0);

      const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.068 * bulk, 10, 8), cfg.heavyArmor ? vestMat : uniMat);
      deltoid.scale.set(0.95, 1.15, 0.95);
      deltoid.position.y = -0.02;

      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.052 * bulk, 0.18, 5, 10), uniMat);
      upper.position.y = -0.14;
      upper.castShadow = true;

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.26, 0);
      elbow.rotation.x = 0.42;

      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.045 * bulk, 0.17, 5, 10), uniMat);
      forearm.position.y = -0.12;
      forearm.castShadow = true;

      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), gloveMat);
      glove.scale.set(0.85, 1.15, 0.95);
      glove.position.y = -0.24;

      elbow.add(forearm, glove);
      if (cfg.bareHands && side === -1) {
        const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.018, 10), darkGearMat);
        watch.position.y = -0.195;
        elbow.add(watch);
      }
      shoulder.add(deltoid, upper, elbow);
      torso.add(shoulder);
      shoulder.userData.elbow = elbow;
      return shoulder;
    };

    const rArm = buildArm(1);
    const lArm = buildArm(-1);
    if (weaponId) {
      rArm.rotation.set(1.02, -0.12, -0.06);
      lArm.rotation.set(1.10, 0.34, -0.26);
    } else {
      rArm.rotation.set(0.08, 0, -0.08);
      lArm.rotation.set(0.08, 0, 0.08);
      rArm.userData.elbow.rotation.x = 0.18;
      lArm.userData.elbow.rotation.x = 0.18;
    }

    // 6. QUROL VA OTISH CHAQNASHI
    let weaponMesh = null;
    const flash = new THREE.Mesh(
      new THREE.SphereGeometry(0.10, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xffb84d, transparent: true, opacity: 0.9 })
    );
    flash.position.set(0.15, 0.35, -0.92);
    flash.visible = false;
    torso.add(flash);

    if (weaponId) {
      weaponMesh = createWorldWeaponMesh(weaponId);
      weaponMesh.scale.setScalar(0.96);
      weaponMesh.position.set(0.14, 0.33, -0.20);
      weaponMesh.rotation.set(-0.08, 0.08, 0);
      torso.add(weaponMesh);
      const muzzle = weaponMesh.userData.muzzle;
      if (muzzle) {
        flash.position.set(0, 0, 0);
        muzzle.add(flash);
      }
    }

    root.userData = {
      _poolKey: poolKey,
      _isFirstPersonLegs: cacheKey === 'player_tarpeda_body',
      role,
      body,
      torso,
      head,
      jaw,
      lLeg,
      rLeg,
      rArm,
      lArm,
      weapon: weaponMesh,
      weaponId,
      flash,
      strideStyle: cfg.strideStyle || 1.0,
    };

    poseHeldWeapon(root.userData, 1);
    attachSkinnedCharacterGLB(root, role, weaponId, variant);

    // Barcha yaratilgan geometriyalarni pbr.geoCache ga ro'yxatga olib himoyalaymiz
    root.traverse((o) => {
      if (o.isMesh && o.geometry && !o.geometry.userData?._pooled) {
        o.geometry.userData = { ...(o.geometry.userData || {}), _pooled: true };
        pbr.geoCache?.set(`riggeo_${++rigGeoSeq}`, o.geometry);
      }
      if (o.isMesh && o.material && !Array.isArray(o.material) && !o.material.userData?._pooledMat) {
        o.material.userData = { ...(o.material.userData || {}), _pooledMat: true };
        pbr.matCache?.set(`rigmat_auto_${++rigGeoSeq}`, o.material);
      }
    });

    return root;
  };

  return buildFn();
}

/**
 * Silliq (blend/lerp) o'tishlarga ega Universal Personaj Animatsiya Kontrolleri:
 * Idle, Walk, Run, Sprint, Crouch, Cover, Aim, Fire, Reload, Hit, Death, Grenade Throw, Climbing, Talking, Surrender.
 */
export function updateSoldierAnimation(rigOrUd, {
  dt = 0.016,
  speed = 0,
  walkPhase = 0,
  crouched = false,
  inCover = false,
  aiming = false,
  aimPitch = 0,
  reloading = false,
  throwingT = 0,
  climbing = false,
  hitFlinch = 0,
  shootKick = 0,
  talking = false,
  surrendered = false,
  kneeling = false,
  woundedSit = false,
  supineDown = false,
  headBow = 0,
  idleSeed = 0,
} = {}) {
  const ud = rigOrUd?.isObject3D ? rigOrUd.userData : rigOrUd;
  if (!ud || !ud.torso || !ud.lLeg || !ud.rLeg || !ud.rArm || !ud.lArm || !ud.head) return;

  const interval = ud.detailDistance > 150 ? 0.2 : ud.detailDistance > 80 ? 0.1 : ud.detailDistance > 40 ? 0.05 : 0;
  ud.animTime = (ud.animTime || 0) + dt;
  if (ud.animTime < interval && !supineDown && !surrendered) return;
  dt = ud.animTime;
  ud.animTime = 0;
  ud.glbRig?.detail.mixer.update(dt);
  const blend = Math.min(1, dt * 12);
  const t = (typeof performance !== 'undefined' ? performance.now() : 0) * 0.001 + idleSeed;
  const cadence = ud.strideStyle || 1.0;

  if (supineDown) {
    if (ud.body) {
      ud.body.rotation.x = THREE.MathUtils.lerp(ud.body.rotation.x, -1.46, blend);
      ud.body.position.y = THREE.MathUtils.lerp(ud.body.position.y, 0.21, blend);
    }
    ud.head.rotation.x = THREE.MathUtils.lerp(ud.head.rotation.x, 0.36 + headBow, blend);
    if (ud.weapon) ud.weapon.visible = false;
    syncGlbSkeleton(ud, { supineDown: true });
    return;
  }

  if (woundedSit) {
    if (ud.body) {
      ud.body.rotation.x = THREE.MathUtils.lerp(ud.body.rotation.x, 0, blend);
      ud.body.position.y = THREE.MathUtils.lerp(ud.body.position.y, 0.02, blend);
    }
    const weakBreath = headBow > 0.25 ? 0 : Math.sin(t * 2.6) * 0.014;
    ud.torso.rotation.x = THREE.MathUtils.lerp(ud.torso.rotation.x, -0.26 + weakBreath, blend);
    ud.torso.rotation.z = THREE.MathUtils.lerp(ud.torso.rotation.z, 0.08, blend);
    ud.head.rotation.x = THREE.MathUtils.lerp(ud.head.rotation.x, headBow + (talking ? Math.sin(t * 6.5) * 0.045 : 0.08), blend);
    ud.head.rotation.y = THREE.MathUtils.lerp(ud.head.rotation.y, talking ? Math.cos(t * 2.8) * 0.10 : -0.14, blend);
    if (ud.weapon) ud.weapon.visible = false;
    syncGlbSkeleton(ud, { woundedSit: true, talking });
    return;
  }

  if (ud.body) {
    ud.body.rotation.x = THREE.MathUtils.lerp(ud.body.rotation.x, 0, blend);
    ud.body.rotation.z = THREE.MathUtils.lerp(ud.body.rotation.z, 0, blend);
    ud.body.position.y = THREE.MathUtils.lerp(ud.body.position.y, 0, blend);
  }

  if (surrendered) {
    ud.torso.position.y = THREE.MathUtils.lerp(ud.torso.position.y, 0.56, blend);
    ud.torso.rotation.x = THREE.MathUtils.lerp(ud.torso.rotation.x, 0.14, blend);
    ud.lLeg.rotation.x = THREE.MathUtils.lerp(ud.lLeg.rotation.x, -1.35, blend);
    ud.rLeg.rotation.x = THREE.MathUtils.lerp(ud.rLeg.rotation.x, -0.14, blend);
    if (ud.lLeg.userData.knee) ud.lLeg.userData.knee.rotation.x = THREE.MathUtils.lerp(ud.lLeg.userData.knee.rotation.x, 1.52, blend);
    if (ud.rLeg.userData.knee) ud.rLeg.userData.knee.rotation.x = THREE.MathUtils.lerp(ud.rLeg.userData.knee.rotation.x, 1.62, blend);
    ud.rArm.rotation.set(THREE.MathUtils.lerp(ud.rArm.rotation.x, 2.75, blend), 0, -0.25);
    ud.lArm.rotation.set(THREE.MathUtils.lerp(ud.lArm.rotation.x, 2.75, blend), 0, 0.25);
    ud.head.rotation.x = THREE.MathUtils.lerp(ud.head.rotation.x, 0.25, blend);
    if (ud.weapon) ud.weapon.visible = false;
    syncGlbSkeleton(ud, { surrendered: true });
    return;
  }

  if (kneeling) {
    const breathK = Math.sin(t * 2.0) * 0.010;
    ud.torso.position.y = THREE.MathUtils.lerp(ud.torso.position.y, 0.57 + breathK, blend);
    ud.torso.rotation.x = THREE.MathUtils.lerp(ud.torso.rotation.x, 0.22 - hitFlinch * 0.25, blend);
    ud.torso.rotation.z = THREE.MathUtils.lerp(ud.torso.rotation.z, 0, blend);
    ud.lLeg.rotation.x = THREE.MathUtils.lerp(ud.lLeg.rotation.x, -1.42, blend);
    ud.rLeg.rotation.x = THREE.MathUtils.lerp(ud.rLeg.rotation.x, -0.08, blend);
    if (ud.lLeg.userData.knee) ud.lLeg.userData.knee.rotation.x = THREE.MathUtils.lerp(ud.lLeg.userData.knee.rotation.x, 1.54, blend);
    if (ud.rLeg.userData.knee) ud.rLeg.userData.knee.rotation.x = THREE.MathUtils.lerp(ud.rLeg.userData.knee.rotation.x, 1.62, blend);
    ud.head.rotation.x = THREE.MathUtils.lerp(ud.head.rotation.x, headBow + (talking ? Math.sin(t * 7.2) * 0.05 : 0.14), blend);
    ud.head.rotation.y = THREE.MathUtils.lerp(ud.head.rotation.y, talking ? Math.cos(t * 3.1) * 0.10 : 0, blend);
    if (ud.weapon && ud.weapon.visible) {
      poseHeldWeapon(ud, blend, { aiming: false, sprint: false, shootKick });
    }
    syncGlbSkeleton(ud, { kneeling: true, talking });
    return;
  }

  if (climbing) {
    const cPhase = walkPhase * 1.4;
    ud.torso.position.y = THREE.MathUtils.lerp(ud.torso.position.y, 0.88, blend);
    ud.torso.rotation.x = THREE.MathUtils.lerp(ud.torso.rotation.x, 0.28, blend);
    ud.lLeg.rotation.x = THREE.MathUtils.lerp(ud.lLeg.rotation.x, -0.65 + Math.sin(cPhase) * 0.55, blend);
    ud.rLeg.rotation.x = THREE.MathUtils.lerp(ud.rLeg.rotation.x, -0.65 - Math.sin(cPhase) * 0.55, blend);
    ud.rArm.rotation.x = THREE.MathUtils.lerp(ud.rArm.rotation.x, -1.85 + Math.cos(cPhase) * 0.45, blend);
    ud.lArm.rotation.x = THREE.MathUtils.lerp(ud.lArm.rotation.x, -1.85 - Math.cos(cPhase) * 0.45, blend);
    syncGlbSkeleton(ud, { climbing: true });
    return;
  }

  const isLow = crouched || inCover;
  const moveFactor = Math.min(1.35, (speed / 3.2) * cadence);
  const stride = Math.sin(walkPhase) * moveFactor * (isLow ? 0.36 : 0.62);
  const kneeL = Math.max(0, -Math.cos(walkPhase)) * moveFactor * (isLow ? 0.45 : 0.85) + (isLow ? 1.66 : 0.06);
  const kneeR = Math.max(0, Math.cos(walkPhase)) * moveFactor * (isLow ? 0.45 : 0.85) + (isLow ? 1.52 : 0.06);
  const breath = Math.sin(t * 2.1) * 0.012;

  const pitchAimOffset = aiming ? THREE.MathUtils.clamp(-aimPitch * 0.78, -0.45, 0.45) : 0;
  const targetTorsoY = (isLow ? 0.68 : 0.94) + breath + Math.abs(Math.cos(walkPhase)) * moveFactor * 0.028;
  const targetTorsoX = (inCover ? 0.22 : isLow ? 0.14 : speed > 4.4 ? 0.22 : speed > 1.5 ? 0.09 : 0) + pitchAimOffset - hitFlinch * 0.34 - shootKick * 0.09;
  const targetTorsoZ = (inCover ? 0.10 : 0) + Math.sin(hitFlinch * Math.PI) * 0.16;

  if (!isLow && ud.walker && ud.lLeg.userData.knee && ud.rLeg.userData.knee) {
    fitFeet(ud, matchPose(ud, speed * cadence, walkPhase, dt), blend);
  } else {
  ud.lLeg.rotation.x = THREE.MathUtils.lerp(ud.lLeg.rotation.x, stride + (isLow ? -0.96 : 0), blend);
  ud.rLeg.rotation.x = THREE.MathUtils.lerp(ud.rLeg.rotation.x, -stride + (isLow ? -0.82 : 0), blend);
  if (ud.lLeg.userData.knee) ud.lLeg.userData.knee.rotation.x = THREE.MathUtils.lerp(ud.lLeg.userData.knee.rotation.x, kneeL, blend);
  if (ud.rLeg.userData.knee) ud.rLeg.userData.knee.rotation.x = THREE.MathUtils.lerp(ud.rLeg.userData.knee.rotation.x, kneeR, blend);
  }

  ud.torso.position.y = THREE.MathUtils.lerp(ud.torso.position.y, targetTorsoY, blend);
  ud.torso.rotation.x = THREE.MathUtils.lerp(ud.torso.rotation.x, targetTorsoX, blend);
  ud.torso.rotation.z = THREE.MathUtils.lerp(ud.torso.rotation.z, targetTorsoZ, blend);

  if (throwingT > 0) {
    // Granata uloqtirish harakati
    const swing = Math.sin(throwingT * Math.PI);
    ud.rArm.rotation.x = THREE.MathUtils.lerp(ud.rArm.rotation.x, 2.55 * swing + 0.8, blend);
    ud.lArm.rotation.x = THREE.MathUtils.lerp(ud.lArm.rotation.x, 0.65, blend);
    poseHeldWeapon(ud, blend, { throwing: true });
    syncGlbSkeleton(ud, { throwing: true });
    return;
  }

  if (reloading) {
    // Magazin almashtirish va zatvor tortish animatsiyasi
    const relCycle = Math.sin(t * 7.2);
    ud.rArm.rotation.x = THREE.MathUtils.lerp(ud.rArm.rotation.x, 0.82, blend);
    ud.lArm.rotation.x = THREE.MathUtils.lerp(ud.lArm.rotation.x, 0.72 + relCycle * 0.36, blend);
    ud.lArm.rotation.y = THREE.MathUtils.lerp(ud.lArm.rotation.y, 0.52, blend);
    ud.head.rotation.x = THREE.MathUtils.lerp(ud.head.rotation.x, -0.22, blend);
    poseHeldWeapon(ud, blend, { reload: (relCycle + 1) * 0.5 });
    syncGlbSkeleton(ud);
    return;
  }

  const sprintSwing = speed > 4.6 && !aiming;
  const aimLift = sprintSwing ? 0.68 : (aiming ? 1.24 : 0.94);
  ud.rArm.rotation.x = THREE.MathUtils.lerp(ud.rArm.rotation.x, aimLift + shootKick * 0.15 - stride * (sprintSwing ? 0.35 : 0.14), blend);

  if (talking && !aiming) {
    ud.lArm.rotation.x = THREE.MathUtils.lerp(ud.lArm.rotation.x, 1.85 + Math.sin(t * 7.5) * 0.05, blend);
    ud.lArm.rotation.y = THREE.MathUtils.lerp(ud.lArm.rotation.y, 0.55, blend);
    ud.head.rotation.x = THREE.MathUtils.lerp(ud.head.rotation.x, Math.sin(t * 8.2) * 0.065, blend);
    ud.head.rotation.y = THREE.MathUtils.lerp(ud.head.rotation.y, Math.cos(t * 3.4) * 0.14, blend);
    poseHeldWeapon(ud, blend, { aiming: false, sprint: sprintSwing, shootKick });
    syncGlbSkeleton(ud, { talking: true });
    return;
  }

  ud.lArm.rotation.x = THREE.MathUtils.lerp(ud.lArm.rotation.x, aimLift + 0.08 + shootKick * 0.12 + stride * (sprintSwing ? 0.35 : 0.14), blend);
  ud.lArm.rotation.y = THREE.MathUtils.lerp(ud.lArm.rotation.y, sprintSwing ? 0.52 : 0.34, blend);
  ud.head.rotation.y = THREE.MathUtils.lerp(
    ud.head.rotation.y,
    ud.lookYaw ?? (aiming ? -0.06 : Math.sin(t * 0.85) * 0.24),
    blend * 0.65
  );
  ud.head.rotation.x = THREE.MathUtils.lerp(ud.head.rotation.x, aiming ? 0.06 : 0, blend * 0.65);
  ud.head.rotation.z = THREE.MathUtils.lerp(ud.head.rotation.z, aiming ? -0.08 : 0, blend * 0.65);
  poseHeldWeapon(ud, blend, { aiming, sprint: sprintSwing, shootKick });
  syncGlbSkeleton(ud);
}
