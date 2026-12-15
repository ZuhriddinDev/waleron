import { updateFall } from '../engine/ragdoll.js';
import { Patrol } from './patrol.js';
import * as THREE from 'three';
import {
  moveBody,
  raySphere,
  rayAABB,
  hasLineOfSight,
  getTerrainHeight,
  traceBallisticRay,
  getWeaponBallisticPower,
} from '../engine/physics.js';
import { sound } from '../audio/sound.js';
import { buildAnatomicalSoldier, updateSoldierAnimation, recycleSoldier } from '../entities/characterRig.js';

function makeGlintTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const rad = g.createRadialGradient(32, 32, 0, 32, 32, 30);
  rad.addColorStop(0, 'rgba(255,255,255,1)');
  rad.addColorStop(0.25, 'rgba(255,240,180,0.85)');
  rad.addColorStop(1, 'rgba(255,200,100,0)');
  g.fillStyle = rad;
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#ffffff';
  g.fillRect(4, 30, 56, 4);
  g.fillRect(30, 4, 4, 56);
  return new THREE.CanvasTexture(c);
}

let glintTex = null;

/**
 * Har bir dushman quroli o'ziga xos tezlik (RPM), zarar, magazin sig'imi, o'qlash vaqti,
 * tarqalish (spread), samarali masofa va trasser ko'rinishiga ega!
 */
export const ENEMY_WEAPON_PROFILES = {
  ak74: {
    id: 'ak74', magSize: 30, reloadSec: 2.1, shotInterval: 0.11,
    burstMin: 3, burstMax: 5, burstPauseMin: 0.62, burstPauseMax: 1.15,
    damage: 11, spread: 0.030, range: 92, tracerColor: 0xff5a36, tracerSpeed: 205, tracerWidth: 0.034,
  },
  aksu: {
    id: 'aksu', magSize: 30, reloadSec: 1.95, shotInterval: 0.088,
    burstMin: 4, burstMax: 7, burstPauseMin: 0.52, burstPauseMax: 0.95,
    damage: 10, spread: 0.033, range: 82, tracerColor: 0xff7043, tracerSpeed: 215, tracerWidth: 0.033,
  },
  vityaz: {
    id: 'vityaz', magSize: 30, reloadSec: 1.75, shotInterval: 0.076,
    burstMin: 4, burstMax: 7, burstPauseMin: 0.48, burstPauseMax: 0.85,
    damage: 10, spread: 0.026, range: 78, tracerColor: 0xff944d, tracerSpeed: 230, tracerWidth: 0.031,
  },
  sr3m: {
    id: 'sr3m', magSize: 30, reloadSec: 1.85, shotInterval: 0.082,
    burstMin: 3, burstMax: 6, burstPauseMin: 0.50, burstPauseMax: 0.88,
    damage: 13, spread: 0.022, range: 98, tracerColor: 0xffb36b, tracerSpeed: 245, tracerWidth: 0.033,
  },
  pkp: {
    id: 'pkp', magSize: 80, reloadSec: 3.4, shotInterval: 0.084,
    burstMin: 8, burstMax: 14, burstPauseMin: 0.80, burstPauseMax: 1.35,
    damage: 13, spread: 0.038, range: 112, tracerColor: 0xff3b2f, tracerSpeed: 225, tracerWidth: 0.044,
  },
  pm: {
    id: 'pm', magSize: 14, reloadSec: 1.55, shotInterval: 0.22,
    burstMin: 2, burstMax: 4, burstPauseMin: 0.60, burstPauseMax: 1.05,
    damage: 9, spread: 0.028, range: 62, tracerColor: 0xffb36b, tracerSpeed: 185, tracerWidth: 0.028,
  },
  orsis: {
    id: 'orsis', magSize: 5, reloadSec: 2.8, shotInterval: 1.65,
    burstMin: 1, burstMax: 1, burstPauseMin: 2.5, burstPauseMax: 3.4,
    damage: 42, spread: 0.008, range: 195, tracerColor: 0xffbe55, tracerSpeed: 325, tracerWidth: 0.052,
  },
  akm: {
    id: 'akm', magSize: 30, reloadSec: 2.35, shotInterval: 0.13,
    burstMin: 2, burstMax: 4, burstPauseMin: 0.72, burstPauseMax: 1.25,
    damage: 14, spread: 0.035, range: 90, tracerColor: 0xff6e38, tracerSpeed: 195, tracerWidth: 0.038,
  },
  m4: {
    id: 'm4', magSize: 30, reloadSec: 1.95, shotInterval: 0.092,
    burstMin: 3, burstMax: 6, burstPauseMin: 0.55, burstPauseMax: 1.0,
    damage: 10, spread: 0.025, range: 96, tracerColor: 0xff8552, tracerSpeed: 225, tracerWidth: 0.032,
  },
  shotgun: {
    id: 'shotgun', magSize: 8, reloadSec: 2.5, shotInterval: 0.82,
    burstMin: 1, burstMax: 1, burstPauseMin: 0.75, burstPauseMax: 1.15,
    damage: 8, pellets: 5, spread: 0.068, range: 34, tracerColor: 0xffb36b, tracerSpeed: 175, tracerWidth: 0.030,
  },
  pkm: {
    id: 'pkm', magSize: 60, reloadSec: 3.3, shotInterval: 0.088,
    burstMin: 7, burstMax: 12, burstPauseMin: 0.85, burstPauseMax: 1.45,
    damage: 12, spread: 0.040, range: 108, tracerColor: 0xff3b2f, tracerSpeed: 215, tracerWidth: 0.042,
  },
  svd: {
    id: 'svd', magSize: 10, reloadSec: 2.6, shotInterval: 1.45,
    burstMin: 1, burstMax: 1, burstPauseMin: 2.2, burstPauseMax: 3.1,
    damage: 36, spread: 0.011, range: 175, tracerColor: 0xffaa44, tracerSpeed: 295, tracerWidth: 0.048,
  },
  sniper: {
    id: 'sniper', magSize: 10, reloadSec: 2.7, shotInterval: 1.55,
    burstMin: 1, burstMax: 1, burstPauseMin: 2.4, burstPauseMax: 3.3,
    damage: 38, spread: 0.010, range: 180, tracerColor: 0xffaa44, tracerSpeed: 305, tracerWidth: 0.050,
  },
  rpg: {
    id: 'rpg', magSize: 1, reloadSec: 4.2, shotInterval: 1.0,
    burstMin: 1, burstMax: 1, burstPauseMin: 3.8, burstPauseMax: 5.0,
    damage: 45, spread: 0.025, range: 155, tracerColor: 0xff9f38, tracerSpeed: 72, tracerWidth: 0.09,
  },
};

function pickEnemyWeapon(role, variant) {
  if (role === 'sniper' || role === 'enemy_sniper') return 'orsis';
  if (role === 'heavy' || role === 'enemy_heavy' || role === 'juggernaut') return 'pkp';
  if (role === 'rpg' || role === 'enemy_rpg') return 'rpg';
  if (role === 'commander' || role === 'leader' || role === 'enemy_commander') return variant % 2 === 0 ? 'sr3m' : 'ak74';
  if (role === 'recon' || role === 'enemy_recon') return variant % 2 === 0 ? 'sr3m' : 'vityaz';
  if (role === 'medic' || role === 'enemy_medic') return 'aksu';
  if (role === 'cqb' || role === 'enemy_cqb') return variant % 2 === 0 ? 'vityaz' : 'sr3m';
  if (role === 'rusher' || role === 'enemy_rusher') return variant % 3 === 0 ? 'vityaz' : 'aksu';
  return ['aksu', 'ak74', 'akm'][variant % 3];
}

function buildEnemyModel(variant = 0, role = 'rifle', weaponId = 'ak74') {
  const rigRole = {
    sniper: 'enemy_sniper',
    heavy: 'enemy_heavy',
    juggernaut: 'enemy_heavy',
    rpg: 'enemy_rpg',
    commander: 'enemy_commander',
    leader: 'enemy_commander',
    recon: 'enemy_recon',
    medic: 'enemy_medic',
    cqb: 'enemy_cqb',
    rusher: 'enemy_rusher',
    assault: 'enemy_rifle',
    rifle: 'enemy_rifle',
  }[role] || 'enemy_rifle';

  const root = buildAnatomicalSoldier({
    role: rigRole,
    weaponId,
    variant: variant % 3,
    cacheKey: `waleron_v3_enemy_${rigRole}_${weaponId}_${variant % 3}`,
  });

  if (!root.userData.glint) {
    if (!glintTex) glintTex = makeGlintTexture();
    const glint = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glintTex,
        color: 0xfff5cc,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthTest: true,
        fog: false,
      })
    );
    glint.position.set(0.14, 0.50, -0.45);
    glint.scale.set(1.45, 1.45, 1);
    glint.visible = false;
    root.userData.torso.add(glint);
    root.userData.glint = glint;
  } else {
    root.userData.glint.visible = false;
  }

  if (role === 'sniper' && !root.userData.sniperLaser) {
    const laserGeo = new THREE.CylinderGeometry(0.006, 0.006, 38, 6);
    laserGeo.rotateX(Math.PI / 2);
    laserGeo.translate(0, 0, -19);
    const laser = new THREE.Mesh(
      laserGeo,
      new THREE.MeshBasicMaterial({
        color: 0xff2222,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    laser.position.set(0.14, 0.48, -0.45);
    laser.visible = false;
    root.userData.torso.add(laser);
    root.userData.sniperLaser = laser;
  }

  return root;
}

// Kadr ichida yangi xotira ajratmaslik uchun umumiy (scratch) vektorlar!
const _eye = new THREE.Vector3();
const _peekEye = new THREE.Vector3();
const _pEye = new THREE.Vector3();
const _shotDir = new THREE.Vector3();
const _muzzle = new THREE.Vector3();
const _rayStart = new THREE.Vector3();
const _aim = new THREE.Vector3();
const _endPt = new THREE.Vector3();
const _toP = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _yAxis = new THREE.Vector3(0, 1, 0);

const ACTIVE_ENEMIES = new Set();
const _leadVel = new THREE.Vector3();
const _duckTest = new THREE.Vector3();
const _peekTest = new THREE.Vector3();

function lerpAngle(current, target, maxStep) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2));
  if (diff < 0) diff += Math.PI * 2;
  diff -= Math.PI;
  if (Math.abs(diff) <= maxStep) return target;
  return current + Math.sign(diff) * maxStep;
}

function angleDiffAbs(a, b) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2));
  if (diff < 0) diff += Math.PI * 2;
  diff -= Math.PI;
  return Math.abs(diff);
}

/**
 * WALERON — To'liq Taktik Dushman AI, Qurol Klasslari va Haqiqiy Otishma Tizimi:
 *  - Holatlar (State Machine): IDLE, PATROL, SUSPICIOUS, ALERT, TAKE_COVER, PEEK_AIM, FIRING, RELOADING, FLANK_SEARCH, RETREAT, DEAD.
 *  - Har bir qurol (AK-74, AKM, M4, Drobovik, PKM, SVD, RPG-7) mustaqil otish tezligi, magazin, zarar va tovushga ega.
 *  - Cover Deadlock 100% bartaraf etilgan: panadagi askar vaqti-vaqti bilan bosh ko'tarib (PEEK_AIM -> FIRING) aniq navbat uzadi!
 *  - Silliq insoniy burilish (robotdek 1 kadrda 180° aylanib olmaslik) va faqat stvol nishonga to'g'ri kelganda otish!
 *  - Beton devor ortidagi o'yinchiga 0 zarar (traceBallisticRay).
 */
export class Enemy {
  constructor(scene, {
    x, z, y = null, variant = null, role = 'rifle', weaponId = null,
    patrolOffset = 0, ambush = false, fixedPos = false, stealthGuard = false, yaw = 0,
    patrolRadius = 4.0,
  }) {
    this.scene = scene;
    const vIdx = variant ?? Math.floor(Math.random() * 3);
    const startY = y !== null ? y : getTerrainHeight(x, z);
    this.pos = new THREE.Vector3(x, startY, z);
    this.vel = new THREE.Vector3();
    this.home = this.pos.clone();
    this.patrolOffset = patrolOffset;
    this.patrol = new Patrol(patrolOffset);
    this.patrolRadius = patrolRadius;
    this.yaw = yaw;

    this.role = role;
    this.weaponId = weaponId || pickEnemyWeapon(role, vIdx);
    this.wepSpec = ENEMY_WEAPON_PROFILES[this.weaponId] || ENEMY_WEAPON_PROFILES.ak74;
    this.weaponPower = getWeaponBallisticPower(this.weaponId);
    this.weaponDropped = false;
    this.fixedPos = fixedPos || role === 'sniper';
    this.stealthGuard = stealthGuard;
    this.isBoss = role === 'commander' || role === 'heavy' || role === 'juggernaut';
    this.isJuggernaut = role === 'juggernaut';

    const hpByRole = {
      juggernaut: 240,
      heavy: 215,
      commander: 155,
      rpg: 110,
      medic: 95,
      sniper: 85,
      recon: 88,
      rusher: 90,
      cqb: 115,
      rifle: 100,
    };
    this.maxHp = hpByRole[role] || 100;
    this.hp = this.maxHp;
    this.armorMax = this.isJuggernaut ? 260 : 0;
    this.armor = this.armorMax;
    this.armorBroken = !this.isJuggernaut;
    this.lastHitWasArmor = false;
    this.lastHitBrokeArmor = false;
    this.alive = true;
    this.surrendered = false;
    this.disposed = false;
    this.deadTimer = 0;
    this.deathZone = 'thorax';
    this.deathDustDone = false;
    this.juggernautAlerted = false;
    this.stompPhase = 0;

    // Dushman granata va tutun (smoke) zaxirasi — haqiqiy taktik jangchilar kabi ishlatadi va o'lganda yerda qoladi!
    this.fragCount = (role === 'commander' || role === 'heavy' || role === 'cqb') ? 2
      : (role === 'rifle' || role === 'assault' || role === 'rusher') ? (Math.random() < 0.65 ? 1 : 0) : 0;
    this.smokeCount = (role === 'commander' || role === 'medic' || role === 'recon') ? 1
      : (role === 'rifle' && Math.random() < 0.35 ? 1 : 0);
    this.flashCount = (role === 'cqb' || role === 'commander' || role === 'leader' || role === 'rusher') ? 1 : 0;
    this.grenadeCd = 4.5 + Math.random() * 5.0;
    this.flashRushTimer = 0;

    // Yarador dushmanning oxirgi qarshiligi (Last Stand) va Komandir zaxira signali (Flare)
    this.lastStand = false;
    this.lastStandTimer = 0;
    this.lastStandShotCd = 0;
    this.flareAvailable = (role === 'commander' || role === 'leader');
    this.combatElapsed = 0;

    this.state = ambush ? 'COMBAT' : 'PATROL';
    this.combatSubState = 'PEEK_AIM'; // 'TAKE_COVER' | 'DUCKED' | 'PEEK_AIM' | 'FIRING' | 'RELOADING' | 'FLANK_SEARCH' | 'RETREAT'
    this.alertTimer = 0;
    this.suspicion = 0;
    this.holdFire = false; // Kinematografik kirish vaqtida vaqtincha ushlab turish
    this.detectedOnMapTimer = ambush ? 8 : 0;
    this.fireCooldown = role === 'sniper' ? 1.6 + Math.random() * 0.8 : 0.35 + Math.random() * 0.45;
    this.burstLeft = 0;
    this.roundsInMag = this.wepSpec.magSize;
    this.reloadTimer = 0;
    this.medicCd = 4.0;
    this.strafeDir = Math.random() < 0.5 ? 1 : -1;
    this.strafeTimer = 1.4 + Math.random();
    this.crouched = false;
    this.inCover = false;
    this.peekCycleTimer = 1.4 + Math.random() * 1.2;
    this.isPeeking = true;
    this.lostSightTimer = 0;
    this.lastKnownTarget = this.pos.clone();

    this.climbingTimer = 0;
    this.walkPhase = Math.random() * Math.PI * 2;
    this.flashTimer = 0;
    this.hitFlinch = 0;
    this.shootKick = 0;
    this.suppressedTimer = 0;
    this.deathProgress = 0;
    this.fallForward = Math.random() < 0.45;
    this.deathSide = (Math.random() - 0.5) * 0.65;
    this.idleSeed = Math.random() * 10;

    this.coverGoal = null;
    this.coverPeekPos = null;
    this.coverIsTall = false;
    this.coverSearchCd = Math.random() * 0.6;
    this.radioAlertedSquad = false;
    this.flankSign = (vIdx % 2 === 0 ? 1 : -1);
    this._losTick = vIdx % 3;
    this._cachedSee = false;
    this.impulseVel = new THREE.Vector3();
    this.legHitSlowTimer = 0;
    this.grenadeFleeTimer = 0;
    this.aimFocus = 0.35;
    this.suppressCornerShots = 0;

    this.mesh = buildEnemyModel(vIdx, role, this.weaponId);
    if (this.isJuggernaut) this.mesh.scale.setScalar(1.09);
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = yaw;
    scene.add(this.mesh);
    ACTIVE_ENEMIES.add(this);
  }

  alert() {
    if (!this.alive || this.disposed) return;
    if (this.state === 'PATROL' || this.state === 'IDLE' || this.state === 'SUSPICIOUS') {
      this.state = 'ALERT';
      this.alertTimer = 0.22 + Math.random() * 0.28;
      this.detectedOnMapTimer = 8.0;
    }
  }

  /** Yaqin atrofdagi granatadan darhol sprint-qochish va yangi panaga o'tish reaksiyasi */
  reactToGrenade(grenadePos) {
    if (!this.alive || this.disposed || this.fixedPos) return;
    const dx = this.pos.x - grenadePos.x;
    const dz = this.pos.z - grenadePos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 8.5) return;
    const len = Math.max(0.1, dist);
    this.impulseVel.x = (dx / len) * 6.4;
    this.impulseVel.z = (dz / len) * 6.4;
    this.grenadeFleeTimer = 1.35;
    this.coverGoal = null;
    this.coverPeekPos = null;
    this.inCover = false;
    this.state = 'COMBAT';
    this.combatSubState = 'RETREAT';
    this.crouched = false;
    this.fireCooldown = Math.max(this.fireCooldown, 0.95);
  }

  eyePos(out) {
    return out.set(this.pos.x, this.pos.y + (this.crouched ? 1.12 : 1.56), this.pos.z);
  }

  raycastHit(origin, dir, maxDist) {
    if (!this.alive || this.disposed) return null;
    const headY = this.pos.y + (this.crouched ? 1.18 : 1.58);
    const headR = this.role === 'sniper' ? 0.24 : 0.21;
    const tHead = raySphere(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, this.pos.x, headY, this.pos.z, headR, maxDist);

    const bodyTop = this.pos.y + (this.crouched ? 1.04 : 1.44);
    const box = {
      minx: this.pos.x - 0.31, maxx: this.pos.x + 0.31,
      miny: this.pos.y + 0.04, maxy: bodyTop,
      minz: this.pos.z - 0.31, maxz: this.pos.z + 0.31,
    };
    const tBody = rayAABB(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, box, maxDist);

    if (tHead >= 0 && (tBody < 0 || tHead <= tBody + 0.12)) {
      return { t: tHead, headshot: true, zone: 'head' };
    }
    if (tBody >= 0) {
      const hitY = origin.y + dir.y * tBody;
      const hitX = origin.x + dir.x * tBody;
      const hitZ = origin.z + dir.z * tBody;
      const bodyH = Math.max(0.5, bodyTop - this.pos.y);
      const relY = (hitY - this.pos.y) / bodyH;
      const latDist = Math.hypot(hitX - this.pos.x, hitZ - this.pos.z);
      let zone = 'thorax';
      if (relY < 0.46) zone = 'limb_leg';
      else if (latDist > 0.20) zone = 'limb_arm';
      return { t: tBody, headshot: false, zone };
    }
    return null;
  }

  takeDamage(amount, hitDir = null, hitZone = 'thorax', weaponImpulse = 2.4) {
    if (!this.alive || this.disposed) return false;
    this.lastHitWasArmor = false;
    this.lastHitBrokeArmor = false;

    if (this.isJuggernaut && this.armor > 0) {
      // Po'lat Odam zirhi zarbani yutadi — bosh/vizorga otish zirhni tezroq yoradi!
      this.lastHitWasArmor = true;
      const armorDrain = hitZone === 'head' ? amount * 1.45 : amount * 0.95;
      this.armor = Math.max(0, this.armor - armorDrain);
      this.hp -= amount * 0.15;
      if (this.armor <= 0 && !this.armorBroken) {
        this.armorBroken = true;
        this.lastHitBrokeArmor = true;
        this.hitFlinch = 1.4;
        this.fireCooldown = Math.max(this.fireCooldown, 1.35);
        this.burstLeft = 0;
        if (this.mesh?.userData?.glbVisor) this.mesh.userData.glbVisor.visible = false;
      } else {
        this.hitFlinch = hitZone === 'head' ? 0.50 : 0.14;
      }
    } else {
      this.hp -= amount;
      if (!this.isJuggernaut) {
        this.hitFlinch = 1.0;
        this.suppressedTimer = Math.max(this.suppressedTimer, 0.95);
        this.fireCooldown = Math.max(this.fireCooldown, hitZone === 'limb_arm' ? 0.52 : 0.28);
        if (hitZone === 'limb_arm') {
          this.burstLeft = 0;
          this.aimFocus = Math.max(0.25, this.aimFocus - 0.35);
        } else if (hitZone === 'limb_leg') {
          this.legHitSlowTimer = Math.max(this.legHitSlowTimer, 1.9);
        }
      } else {
        this.hitFlinch = hitZone === 'head' ? 0.95 : 0.42;
      }
    }
    this.detectedOnMapTimer = 12.0;

    if (hitDir && !this.fixedPos) {
      const massMul = this.isJuggernaut ? 0.16 : this.role === 'heavy' ? 0.45 : 1.0;
      const push = THREE.MathUtils.clamp((amount / 32) * (weaponImpulse * 0.55) * massMul, 0.35, 3.8);
      this.impulseVel.x += hitDir.x * push;
      this.impulseVel.z += hitDir.z * push;
      if (this.inCover && !this.crouched && this.role !== 'heavy' && !this.isJuggernaut) {
        this.isPeeking = false;
        this.peekCycleTimer = 0.75 + Math.random() * 0.55;
      } else if (!this.coverGoal && this.role !== 'rusher' && this.role !== 'heavy' && !this.isJuggernaut) {
        this.coverSearchCd = 0;
      }
    }

    if (this.hp <= 0) {
      // Yarador dushmanning oxirgi qarshiligi (Last Stand — bosh yoki portlash bo'lmasa 28% ehtimol bilan yerda pistoletdan otishadi!)
      const canLastStand = !this.lastStand && !this.isJuggernaut && !this.fixedPos &&
        hitZone !== 'head' && hitZone !== 'blast' &&
        (this.role === 'rifle' || this.role === 'assault' || this.role === 'cqb' || this.role === 'commander' || this.role === 'leader');
      if (canLastStand && Math.random() < 0.28) {
        this.lastStand = true;
        this.hp = 24;
        this.lastStandTimer = 4.6;
        this.lastStandShotCd = 0.72;
        this.crouched = true;
        this.burstLeft = 0;
        this.vel.set(0, 0, 0);
        return false;
      }

      this.hp = 0;
      this.alive = false;
      this.lastStand = false;
      this.state = 'DEAD';
      this.deathZone = hitZone || 'thorax';
      if (hitDir) {
        const fwdDot = hitDir.x * -Math.sin(this.yaw) + hitDir.z * -Math.cos(this.yaw);
        this.fallForward = hitZone === 'head' ? false : fwdDot > 0.15;
        const knockMul = hitZone === 'head' ? 1.15 : 0.85;
        this.vel.x = hitDir.x * Math.min(5.2, weaponImpulse * knockMul);
        this.vel.z = hitDir.z * Math.min(5.2, weaponImpulse * knockMul);
        this.vel.y = hitZone === 'head' ? 0.85 : 0.35;
      }
      this.deathSide = (Math.random() - 0.5) * (hitZone === 'head' ? 0.45 : 0.95);
      this.mesh.userData.flash.visible = false;
      this.mesh.userData.glint.visible = false;
      if (this.mesh.userData.sniperLaser) this.mesh.userData.sniperLaser.visible = false;
      if (this.mesh.userData.weapon) this.mesh.userData.weapon.visible = false;
      return true;
    }
    if (this.state !== 'COMBAT') {
      this.state = 'COMBAT';
      this.isPeeking = true;
      if (hitDir) {
        this.lastKnownTarget.set(this.pos.x - hitDir.x * 24, this.pos.y, this.pos.z - hitDir.z * 24);
      }
    }
    return false;
  }

  applyExplosionForce(pushDir, falloff = 0.5, fatal = false) {
    const clamped = Math.max(0.1, Math.min(1.0, falloff));
    if (fatal) {
      this.deathZone = 'blast';
      if (!this.fixedPos) {
        const hForce = 3.2 + clamped * 5.4;
        this.vel.x = pushDir.x * hForce;
        this.vel.z = pushDir.z * hForce;
        this.vel.y = Math.min(4.2, 1.4 + clamped * 2.8);
      }
      const fwdDot = pushDir.x * -Math.sin(this.yaw) + pushDir.z * -Math.cos(this.yaw);
      this.fallForward = fwdDot > 0;
      this.deathSide = (Math.random() - 0.5) * 1.15;
    } else if (this.alive && !this.disposed) {
      if (!this.fixedPos) {
        const staggerPush = 2.4 + clamped * 4.2;
        this.impulseVel.x += pushDir.x * staggerPush;
        this.impulseVel.z += pushDir.z * staggerPush;
      }
      this.hitFlinch = 1.0;
      this.suppressedTimer = Math.max(this.suppressedTimer, 1.6 + clamped * 1.2);
      this.fireCooldown = Math.max(this.fireCooldown, 0.9 + clamped * 0.7);
      this.burstLeft = 0;
      if (this.role !== 'heavy') this.crouched = true;
    }
  }

  _findTacticalCover(targetPos, colliders, teammates = null) {
    let best = null;
    let bestPeek = null;
    let bestTall = false;
    let bestScore = Infinity;
    const preferRange = (this.role === 'cqb' || this.role === 'rusher') ? 11 : this.role === 'commander' ? 24 : 18;
    const pEye = _pEye.set(targetPos.x, targetPos.y + 1.45, targetPos.z);

    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (!c || c.noSolid || c.broken || c.tag === 'barrel' || c.tag === 'glass') continue;
      const cw = c.maxx - c.minx;
      const cd = c.maxz - c.minz;
      const ch = c.maxy - c.miny;
      if (cw > 14 || cd > 14 || ch < 0.75 || ch > 4.6) continue;
      if (Math.abs(c.miny - this.pos.y) > 1.6) continue;

      const cx = (c.minx + c.maxx) * 0.5;
      const cz = (c.minz + c.maxz) * 0.5;
      const dSelf = Math.hypot(cx - this.pos.x, cz - this.pos.z);
      if (dSelf > 18) continue;

      const awayX = cx - targetPos.x;
      const awayZ = cz - targetPos.z;
      const len = Math.hypot(awayX, awayZ) || 1;
      const dirX = awayX / len;
      const dirZ = awayZ / len;
      const halfSpan = (Math.abs(dirX) * cw + Math.abs(dirZ) * cd) * 0.5;
      const offset = halfSpan + 0.68;
      const gx = cx + dirX * offset;
      const gz = cz + dirZ * offset;
      const gy = getTerrainHeight(gx, gz);

      let occupied = false;
      const mates = teammates || ACTIVE_ENEMIES;
      for (const other of mates) {
        if (!other || other === this || !other.alive || other.disposed) continue;
        const ox = other.coverGoal ? other.coverGoal.x : other.pos.x;
        const oz = other.coverGoal ? other.coverGoal.z : other.pos.z;
        if (Math.hypot(gx - ox, gz - oz) < 1.85) {
          occupied = true;
          break;
        }
      }
      if (occupied) continue;

      let barrelPenalty = 0;
      for (let j = 0; j < colliders.length; j++) {
        const bj = colliders[j];
        if (bj && !bj.broken && bj.tag === 'barrel') {
          const bx = (bj.minx + bj.maxx) * 0.5;
          const bz = (bj.minz + bj.maxz) * 0.5;
          if (Math.hypot(gx - bx, gz - bz) < 4.2) {
            barrelPenalty = 18;
            break;
          }
        }
      }

      _duckTest.set(gx, gy + 0.92, gz);
      const hidesBody = !hasLineOfSight(_duckTest, pEye, colliders);
      if (!hidesBody) continue;

      const isTall = (c.maxy - gy) > 1.38;
      let peekVec = null;
      if (isTall) {
        const perpX = -dirZ * this.flankSign;
        const perpZ = dirX * this.flankSign;
        const sideStep = Math.min(2.2, Math.max(cw, cd) * 0.5 + 0.62);
        const px1 = gx + perpX * sideStep;
        const pz1 = gz + perpZ * sideStep;
        _peekTest.set(px1, getTerrainHeight(px1, pz1) + 1.52, pz1);
        if (hasLineOfSight(_peekTest, pEye, colliders)) {
          peekVec = new THREE.Vector3(px1, getTerrainHeight(px1, pz1), pz1);
        } else {
          const px2 = gx - perpX * sideStep;
          const pz2 = gz - perpZ * sideStep;
          _peekTest.set(px2, getTerrainHeight(px2, pz2) + 1.52, pz2);
          if (hasLineOfSight(_peekTest, pEye, colliders)) {
            peekVec = new THREE.Vector3(px2, getTerrainHeight(px2, pz2), pz2);
          }
        }
      }

      const dToTarget = Math.hypot(gx - targetPos.x, gz - targetPos.z);
      const score = dSelf * 0.85
        + Math.abs(dToTarget - preferRange) * 0.42
        + barrelPenalty
        + (isTall && !peekVec ? 8.0 : 0);

      if (score < bestScore) {
        bestScore = score;
        best = new THREE.Vector3(gx, gy, gz);
        bestPeek = peekVec;
        bestTall = isTall;
      }
    }
    this.coverPeekPos = bestPeek;
    this.coverIsTall = bestTall;
    return best;
  }

  update(dt, player, squad, colliders, particles, callbacks) {
    if (this.disposed) return;
    const ud = this.mesh.userData;

    if (this.detectedOnMapTimer > 0) this.detectedOnMapTimer -= dt;

    if (this.surrendered) {
      updateSoldierAnimation(ud, { dt, surrendered: true, idleSeed: this.idleSeed });
      this.deadTimer += dt;
      if (this.deadTimer >= 20) this.dispose();
      return;
    }

    if (!this.alive) {
      // Call of Duty uslubi: dushman jasadi sektor oxirigacha yerda qoladi (o'chib ketmaydi!)
      this.deadTimer += dt;
      if (updateFall(this, colliders, dt)) return;
      if (!this.fixedPos && this.deadTimer < 2.2) {
        this.vel.x *= Math.exp(-5.2 * dt);
        this.vel.z *= Math.exp(-5.2 * dt);
        moveBody(this.pos, this.vel, dt, 0.32, 0.55, colliders);
      }
      const isHead = this.deathZone === 'head';
      const isBlast = this.deathZone === 'blast';
      const fallSpeed = isHead ? 4.4 : isBlast ? 2.8 : 3.0;
      this.deathProgress = Math.min(1, this.deathProgress + dt * fallSpeed);

      // Bosqichma-bosqich realistik qulash (ko'krakdan o'q yeganda qisqa chayqalish -> og'ir yiqilish -> yerga urilish changi!)
      const p = this.deathProgress;
      const collapse = isHead
        ? 1 - Math.pow(1 - p, 2.6)
        : p < 0.16
          ? (p / 0.16) * 0.12
          : 0.12 + 0.88 * (1 - Math.pow(1 - (p - 0.16) / 0.84, 3));

      const dirSign = this.fallForward ? 1 : -1;
      ud.body.rotation.x = dirSign * collapse * 1.48;
      ud.body.rotation.z = this.deathSide * collapse;
      ud.body.position.y = collapse * (this.fallForward ? 0.25 : 0.21);
      if (ud.head) {
        ud.head.rotation.x = isHead ? -collapse * 0.55 : collapse * 0.22;
        ud.head.rotation.z = this.deathSide * 0.4 * collapse;
      }
      if (ud.lLeg?.userData?.knee) ud.lLeg.userData.knee.rotation.x = collapse * (isHead ? 0.42 : 0.62);
      if (ud.rLeg?.userData?.knee) ud.rLeg.userData.knee.rotation.x = collapse * (isHead ? 0.25 : 0.38);
      if (ud.rArm) ud.rArm.rotation.x = THREE.MathUtils.lerp(ud.rArm.rotation.x, this.fallForward ? -0.45 : 0.38, dt * 7);
      if (ud.lArm) ud.lArm.rotation.x = THREE.MathUtils.lerp(ud.lArm.rotation.x, this.fallForward ? -0.35 : 0.28, dt * 7);

      if (!this.deathDustDone && p >= 0.82) {
        this.deathDustDone = true;
        particles?.spawnImpact?.(this.pos, 'dirt');
      }
      if (ud.glbRig && p >= 0.72) {
        updateSoldierAnimation(ud, { dt, speed: 0, supineDown: true, idleSeed: this.idleSeed });
      }
      this.mesh.position.copy(this.pos);
      return;
    }

    if (this.lastStand && this.alive) {
      // Yarador dushman yerda suyanib o'tirgan holda oxirgi pistolet o'qlarini uzadi!
      this.lastStandTimer -= dt;
      this.lastStandShotCd -= dt;
      const dxL = player.pos.x - this.pos.x;
      const dzL = player.pos.z - this.pos.z;
      const distL = Math.hypot(dxL, dzL);
      this.yaw = lerpAngle(this.yaw, Math.atan2(-dxL, -dzL), 5.0 * dt);
      this.mesh.rotation.y = this.yaw;
      this.mesh.position.copy(this.pos);
      updateSoldierAnimation(ud, {
        dt,
        speed: 0,
        woundedSit: true,
        aiming: true,
        shootKick: this.flashTimer > 0 ? 0.7 : 0,
        idleSeed: this.idleSeed,
      });
      if (this.flashTimer > 0) {
        this.flashTimer -= dt;
        if (this.flashTimer <= 0) ud.flash.visible = false;
      }
      if (this.lastStandShotCd <= 0 && player.alive && distL < 34) {
        this.lastStandShotCd = 0.92 + Math.random() * 0.45;
        _peekEye.set(this.pos.x, this.pos.y + 0.72, this.pos.z);
        _pEye.set(player.pos.x, player.pos.y + (player.crouched ? 0.95 : 1.45), player.pos.z);
        if (hasLineOfSight(_peekEye, _pEye, colliders)) {
          ud.flash.visible = true;
          this.flashTimer = 0.05;
          sound.aksuShot ? sound.aksuShot(this.pos, true) : sound.m4Shot(this.pos, true);
          _shotDir.subVectors(_pEye, _peekEye).normalize();
          _shotDir.x += (Math.random() - 0.5) * 0.09;
          _shotDir.y += (Math.random() - 0.5) * 0.07;
          _shotDir.z += (Math.random() - 0.5) * 0.09;
          _shotDir.normalize();
          const tHit = raySphere(_peekEye.x, _peekEye.y, _peekEye.z, _shotDir.x, _shotDir.y, _shotDir.z, _pEye.x, _pEye.y, _pEye.z, 0.40, distL + 4);
          _endPt.copy(_peekEye).addScaledVector(_shotDir, tHit >= 0 ? tHit : Math.min(34, distL + 4));
          particles?.spawnTracer?.(_peekEye, _endPt, 0xffaa55, 210, 0.026);
          if (tHit >= 0) callbacks?.onHitPlayer?.(7, this.pos);
          else sound.bulletWhizSnap?.(player.camera.position, false);
        }
      }
      if (this.lastStandTimer <= 0) {
        this.hp = 0;
        this.alive = false;
        this.lastStand = false;
        this.state = 'DEAD';
        this.deathZone = 'thorax';
        ud.flash.visible = false;
        if (ud.weapon) ud.weapon.visible = false;
        callbacks?.onEnemyBledOut?.(this);
      }
      return;
    }

    if (this.holdFire) {
      updateSoldierAnimation(ud, { dt, speed: 0, idleSeed: this.idleSeed });
      return;
    }

    if (
      this.hp < 28 &&
      this.role === 'rifle' &&
      !this.stealthGuard &&
      callbacks?.canEnemySurrender?.()
    ) {
      this.surrendered = true;
      this.alive = false;
      this.state = 'SURRENDERED';
      ud.flash.visible = false;
      ud.glint.visible = false;
      if (ud.weapon) ud.weapon.visible = false;
      sound.playCombatCallout?.('enemy_surrender', this.pos, 2500);
      callbacks?.onEnemySurrendered?.(this);
      return;
    }

    // O'qlash (Reloading) holati
    if (this.reloadTimer > 0) {
      this.combatSubState = 'RELOADING';
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.roundsInMag = this.wepSpec.magSize;
        this.combatSubState = 'PEEK_AIM';
        this.isPeeking = true;
        this.peekCycleTimer = 2.0 + Math.random() * 1.0;
      }
    }

    if (this.role === 'medic' && this.state === 'COMBAT') {
      this.medicCd -= dt;
      if (this.medicCd <= 0 && callbacks?.onEnemyMedicHeal) {
        this.medicCd = 5.2;
        callbacks.onEnemyMedicHeal(this.pos, particles);
      }
    }

    // Nishon tanlash (Player yoki juda yaqin kelgan OPER 707 safdoshi)
    let targetPos = player.pos;
    let targetCrouched = player.crouched;
    let targetIsPlayer = true;
    let bestDist = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z);

    if (squad && this.state === 'COMBAT') {
      for (let i = 0; i < squad.members.length; i++) {
        const ally = squad.members[i];
        if (ally.wounded) continue;
        const dAlly = Math.hypot(ally.pos.x - this.pos.x, ally.pos.z - this.pos.z);
        if (dAlly + 10 < bestDist) {
          bestDist = dAlly;
          targetPos = ally.pos;
          targetCrouched = ally.crouched;
          targetIsPlayer = false;
        }
      }
    }

    const dx = targetPos.x - this.pos.x;
    const dz = targetPos.z - this.pos.z;
    const dist = Math.hypot(dx, targetPos.y - this.pos.y, dz);
    const desiredYaw = Math.atan2(-dx, -dz);

    // MUHIM TUZATISH: Ko'rish chizig'ini TIK TURGAN (peek = +1.58m) balandlikdan tekshiramiz!
    // Shunda qum qopi ortiga cho'kkalagan dushman "ko'rmayapman" deb abadiy o'tirib qolmaydi!
    _peekEye.set(this.pos.x, this.pos.y + 1.58, this.pos.z);
    _pEye.set(targetPos.x, targetPos.y + (targetCrouched ? 0.96 : 1.50), targetPos.z);
    const maxSight = this.wepSpec.range + 15;

    let canSeeFromPeek = false;
    if (player.alive && dist < maxSight) {
      // Har 2-kadrda keshlangan LOS (yoki yaqin masofada darhol) — CPU yuklamasini 50% tejaydi!
      this._losTick = (this._losTick + 1) & 1;
      if (dist < 42 || this._losTick === 0 || this._losTarget !== targetPos || this._losCrouched !== targetCrouched) {
        this._cachedSee = this._hasClearPeekLOS(_peekEye, _pEye, colliders)
          && !(callbacks?.isBlockedBySmoke?.(_peekEye, _pEye));
        this._losTarget = targetPos;
        this._losCrouched = targetCrouched;
      }
      canSeeFromPeek = this._cachedSee;
    } else {
      this._losTarget = null;
    }

    if (canSeeFromPeek) {
      this.detectedOnMapTimer = Math.max(this.detectedOnMapTimer, 5.0);
      this.lastKnownTarget.copy(targetPos);
      if (this.lostSightTimer > 0.6) {
        this.suppressCornerShots = 2;
      }
      this.lostSightTimer = 0;
      this.aimFocus = Math.min(1.0, this.aimFocus + dt * 1.15);
      // Safdoshlarga ham nishonning oxirgi ko'ringan koordinatasini uzatish (Squad Blackboard!)
      const mates = callbacks?.enemies || ACTIVE_ENEMIES;
      for (const other of mates) {
        if (other && other !== this && other.alive && other.state === 'COMBAT' && other.lostSightTimer > 0.8) {
          if (other.pos.distanceToSquared(this.pos) < 34 * 34) {
            other.lastKnownTarget.copy(targetPos);
          }
        }
      }
    } else if (this.state === 'COMBAT') {
      this.lostSightTimer += dt;
      this.aimFocus = Math.max(0.35, this.aimFocus - dt * 0.45);
    }

    if (this.legHitSlowTimer > 0) this.legHitSlowTimer = Math.max(0, this.legHitSlowTimer - dt);
    if (this.grenadeFleeTimer > 0) this.grenadeFleeTimer = Math.max(0, this.grenadeFleeTimer - dt);

    let moveX = 0;
    let moveZ = 0;
    const focusTarget = (!canSeeFromPeek && this.state === 'COMBAT' && this.lostSightTimer < 6.0)
      ? this.lastKnownTarget
      : targetPos;
    const fdx = focusTarget.x - this.pos.x;
    const fdz = focusTarget.z - this.pos.z;
    const focusYaw = Math.atan2(-fdx, -fdz);
    const turnSpeed = (this.role === 'heavy' ? 5.2 : 7.8) * dt;

    if (this.state === 'PATROL' || this.state === 'IDLE' || this.state === 'SUSPICIOUS') {
      ud.glint.visible = false;
      this.inCover = false;
      this.crouched = false;

      if (!this.fixedPos && !this.stealthGuard) {
        const pace = this.mind?.pace ?? 1;
        const wish = this.patrol.update(dt, this.pos, this.home, this.patrolRadius, colliders, pace);
        moveX = wish.x * pace;
        moveZ = wish.z * pace;
        if (moveX || moveZ) {
          this.yaw = lerpAngle(this.yaw, Math.atan2(-moveX, -moveZ), turnSpeed * 0.7);
        }
      }

      if (canSeeFromPeek) {
        _toP.subVectors(_pEye, _peekEye).normalize();
        _fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        const inFrontCone = _fwd.dot(_toP) > (this.stealthGuard ? 0.30 : -0.15);

        if (this.stealthGuard) {
          const stanceMul = player.crouched ? 0.55 : (player.sprinting ? 1.75 : 1.0);
          if (inFrontCone || dist < 7.0) {
            const rate = Math.max(0.28, (1 - dist / 38) * 2.1) * stanceMul;
            this.suspicion += dt * rate;
            this.state = 'SUSPICIOUS';
            this.yaw = lerpAngle(this.yaw, desiredYaw, turnSpeed * 0.5);
            callbacks?.onStealthSuspicion?.(this.pos, Math.min(1, this.suspicion));
            if (this.suspicion >= 1.0) {
              this.state = 'COMBAT';
              callbacks?.onStealthSpotted?.(this);
            }
          } else {
            this.suspicion = Math.max(0, this.suspicion - dt * 0.5);
          }
        } else if ((inFrontCone && dist < maxSight * 0.92) || dist < 24) {
          this.alert();
        }
      } else {
        this.suspicion = Math.max(0, this.suspicion - dt * 0.45);
      }
    } else if (this.state === 'ALERT') {
      this.yaw = lerpAngle(this.yaw, desiredYaw, turnSpeed * 1.25);
      this.alertTimer -= dt;
      if (this.alertTimer <= 0) {
        this.state = 'COMBAT';
        this.isPeeking = true;
        this.peekCycleTimer = 1.8 + Math.random() * 1.0;
        this.fireCooldown = 0.18 + Math.random() * 0.22;
      }
    } else if (this.state === 'COMBAT') {
      if (!this.radioAlertedSquad && canSeeFromPeek) {
        this.radioAlertedSquad = true;
        sound.enemyRadioCallout(this.pos);
        sound.playCombatCallout?.(Math.random() < 0.5 ? 'enemy_spot_1' : 'enemy_spot_2', this.pos, 8000);
        callbacks?.onEnemyRadioAlert?.(this.pos, this.role === 'commander');
      }
      if (this.isJuggernaut && !this.juggernautAlerted && canSeeFromPeek && dist < 58) {
        this.juggernautAlerted = true;
        callbacks?.onJuggernautSpotted?.(this);
      }

      this.combatElapsed += dt;
      if (this.flashRushTimer > 0) this.flashRushTimer = Math.max(0, this.flashRushTimer - dt);

      // Komandir / Aloqachi — Qizil signal raketasi (Reinforcement Flare) bilan zaxira chaqirish!
      if (
        this.flareAvailable &&
        this.combatElapsed > 5.5 &&
        (this.hp < this.maxHp * 0.85 || this.combatElapsed > 10.5) &&
        callbacks?.onCommanderCallReinforcements
      ) {
        this.flareAvailable = false;
        this.fireCooldown = Math.max(this.fireCooldown, 1.0);
        callbacks.onCommanderCallReinforcements(this.pos.clone());
      }

      // Taktik granata (frag), ko'zni qamashtiruvchi Flashbang + Shturm va tutun bombasi (smoke)!
      if (this.grenadeCd > 0) this.grenadeCd -= dt;
      if (this.grenadeCd <= 0 && this.reloadTimer <= 0 && !this.isJuggernaut && callbacks?.onEnemyThrowGrenade) {
        if (this.flashCount > 0 && dist > 6.5 && dist < 24) {
          this.flashCount--;
          this.grenadeCd = 9.5 + Math.random() * 4.5;
          this.flashRushTimer = 3.8; // Flashbang ortidan darhol shturmga o'tish!
          this.fireCooldown = Math.max(this.fireCooldown, 0.75);
          const throwFrom = new THREE.Vector3(this.pos.x, this.pos.y + 1.55, this.pos.z);
          callbacks.onEnemyThrowGrenade('flash', throwFrom, (canSeeFromPeek ? targetPos : this.lastKnownTarget).clone());
        } else if (this.fragCount > 0 && !canSeeFromPeek && this.lostSightTimer > 1.6 && this.lostSightTimer < 6.0 && dist > 9.5 && dist < 34) {
          this.fragCount--;
          this.grenadeCd = 9.5 + Math.random() * 5.0;
          this.fireCooldown = Math.max(this.fireCooldown, 0.9);
          const throwFrom = new THREE.Vector3(this.pos.x, this.pos.y + 1.55, this.pos.z);
          callbacks.onEnemyThrowGrenade('frag', throwFrom, this.lastKnownTarget.clone());
        } else if (this.smokeCount > 0 && (this.hp < 55 || this.suppressedTimer > 0.25) && dist > 11 && dist < 42) {
          this.smokeCount--;
          this.grenadeCd = 11.0 + Math.random() * 5.0;
          this.fireCooldown = Math.max(this.fireCooldown, 0.85);
          const throwFrom = new THREE.Vector3(this.pos.x, this.pos.y + 1.55, this.pos.z);
          const midSmoke = this.pos.clone().lerp(targetPos, 0.45);
          callbacks.onEnemyThrowGrenade('smoke', throwFrom, midSmoke);
        }
      }

      // Silliq insoniy burilish (ko'rinib turgan nishon yoki u yashiringan burchakka oldindan mo'ljal olib turish — Pre-Aim!)
      this.yaw = lerpAngle(this.yaw, canSeeFromPeek ? desiredYaw : focusYaw, turnSpeed * 1.35);
      const isAimAligned = angleDiffAbs(this.yaw, desiredYaw) < 0.28;

      if (this.role === 'sniper') {
        this.crouched = this.reloadTimer > 0 || this.suppressedTimer > 0.3;
        if (canSeeFromPeek && this.reloadTimer <= 0 && !this.crouched) {
          this.combatSubState = 'PEEK_AIM';
          this.fireCooldown -= dt;
          if (this.fireCooldown <= 1.25 && this.fireCooldown > 0) {
            ud.glint.visible = true;
            const pulse = 1.3 + Math.sin(performance.now() * 0.02) * 0.35;
            ud.glint.scale.set(pulse, pulse, 1);
          }
          if (this.fireCooldown <= 0 && isAimAligned) {
            ud.glint.visible = false;
            this.combatSubState = 'FIRING';
            this._fireSniper(player, targetPos, targetCrouched, targetIsPlayer, dist, colliders, particles, callbacks);
            this.roundsInMag--;
            if (this.roundsInMag <= 0) {
              this.reloadTimer = this.wepSpec.reloadSec;
            } else {
              this.fireCooldown = this.wepSpec.burstPauseMin + Math.random() * (this.wepSpec.burstPauseMax - this.wepSpec.burstPauseMin);
            }
          }
        } else {
          ud.glint.visible = false;
        }
      } else if (this.role === 'rpg') {
        this.crouched = this.reloadTimer > 0;
        if (canSeeFromPeek && this.reloadTimer <= 0) {
          this.fireCooldown -= dt;
          if (this.fireCooldown <= 0 && isAimAligned) {
            this.combatSubState = 'FIRING';
            this._fireRPG(targetPos, particles, callbacks);
            this.reloadTimer = this.wepSpec.reloadSec;
            this.fireCooldown = this.wepSpec.burstPauseMin;
          }
        }
      } else {
        // Real o'yinchi kabi o'zgaruvchan ritmda bosh ko'tarish / yonboshdan chiqib otish (Slice-Peek & Jiggle-Peek!)
        this.peekCycleTimer -= dt;
        if (this.peekCycleTimer <= 0) {
          this.isPeeking = !this.isPeeking;
          this.peekCycleTimer = this.isPeeking
            ? (1.65 + Math.random() * 1.35)
            : (0.75 + Math.random() * 0.75);
        }

        if (!this.fixedPos) {
          // Agar dushman panada cho'kkalab o'tirgan bo'lsa-yu, o'yinchi uni qanotdan aylanib o'tgan bo'lsa (Compromised Cover!),
          // real o'yinchi kabi darhol fosh bo'lgan panani tark etib yangi panaga yuguradi!
          if (this.inCover && this.crouched && canSeeFromPeek && !this.coverIsTall) {
            _duckTest.set(this.pos.x, this.pos.y + 0.92, this.pos.z);
            if (hasLineOfSight(_duckTest, _pEye, colliders)) {
              this.coverGoal = null;
              this.coverPeekPos = null;
              this.inCover = false;
              this.coverSearchCd = 0;
            }
          }

          this.coverSearchCd -= dt;
          if (this.coverSearchCd <= 0 && this.role !== 'rusher' && this.grenadeFleeTimer <= 0) {
            this.coverSearchCd = 2.2 + Math.random() * 1.2;
            if (!this.coverGoal || this.hp < 65 || this.reloadTimer > 0) {
              this.coverGoal = this._findTacticalCover(targetPos, colliders, callbacks?.enemies);
            }
          }

          this.strafeTimer -= dt;
          if (this.strafeTimer <= 0) {
            this.strafeDir = Math.random() < 0.16 ? 0 : (Math.random() < 0.5 ? 1 : -1);
            this.strafeTimer = 0.85 + Math.random() * 1.15;
          }

          const hDist = Math.hypot(dx, dz) || 1;
          const legMul = this.legHitSlowTimer > 0 ? 0.58 : 1.0;
          const runSpd = (this.isJuggernaut ? 1.95 : this.flashRushTimer > 0 ? 4.85 : this.role === 'recon' ? 4.85 : (this.role === 'rusher' || this.role === 'cqb') ? 4.55 : (this.role === 'heavy' ? 2.4 : 3.45)) * legMul;

          if (this.grenadeFleeTimer > 0) {
            this.inCover = false;
            this.crouched = false;
            this.combatSubState = 'RETREAT';
            moveX = (-dx / hDist) * runSpd * 0.7;
            moveZ = (-dz / hDist) * runSpd * 0.7;
          } else if ((this.hp < 38 || this.reloadTimer > 0) && this.coverGoal) {
            this.combatSubState = this.hp < 38 ? 'RETREAT' : 'TAKE_COVER';
            const cdx = this.coverGoal.x - this.pos.x;
            const cdz = this.coverGoal.z - this.pos.z;
            const cDist = Math.hypot(cdx, cdz);
            if (cDist > 0.75) {
              this.inCover = false;
              this.crouched = false;
              moveX = (cdx / cDist) * (3.7 * legMul);
              moveZ = (cdz / cDist) * (3.7 * legMul);
            } else {
              this.inCover = true;
              this.crouched = true;
            }
          } else if (this.role === 'rusher' || this.role === 'cqb' || this.role === 'recon') {
            this.inCover = false;
            this.crouched = false;
            this.combatSubState = 'FLANK_SEARCH';
            const idealClose = this.weaponId === 'shotgun' ? 8.5 : 13.5;
            if (dist > idealClose) {
              const flankPush = this.flankSign * (this.role === 'recon' ? 2.45 : 1.85);
              moveX = (dx / hDist) * runSpd - (dz / hDist) * flankPush;
              moveZ = (dz / hDist) * runSpd + (dx / hDist) * flankPush;
            } else {
              // Yaqin jangda A/D strafe + kutilmagan cho'kkalab otish (Crouch-strafe, real player uslubi!)
              moveX = (-dz / hDist) * this.strafeDir * 2.35 * legMul;
              moveZ = (dx / hDist) * this.strafeDir * 2.35 * legMul;
              this.crouched = this.strafeDir === 0 && this.burstLeft > 0;
            }
          } else if (this.coverGoal && this.role !== 'heavy' && (canSeeFromPeek || this.lostSightTimer < 2.8)) {
            // Baland ustun/tosh ortida bo'lsa, isPeeking paytida coverPeekPos (yon burchak) ga chiqib otadi,
            // o'q almashtirish va yashirinishda esa coverGoal ortiga qaytib kiradi!
            const activeSpot = (this.coverIsTall && this.coverPeekPos && this.isPeeking && this.suppressedTimer <= 0.45)
              ? this.coverPeekPos
              : this.coverGoal;
            const cdx = activeSpot.x - this.pos.x;
            const cdz = activeSpot.z - this.pos.z;
            const cDist = Math.hypot(cdx, cdz);
            if (cDist > 0.65) {
              this.combatSubState = this.isPeeking && activeSpot === this.coverPeekPos ? 'PEEK_AIM' : 'TAKE_COVER';
              this.inCover = false;
              this.crouched = false;
              moveX = (cdx / cDist) * (3.35 * legMul);
              moveZ = (cdz / cDist) * (3.35 * legMul);
            } else {
              this.inCover = activeSpot === this.coverGoal;
              this.crouched = this.coverIsTall
                ? false
                : (!this.isPeeking || this.suppressedTimer > 0.45);
              this.combatSubState = (this.crouched || (this.coverIsTall && !this.isPeeking)) ? 'DUCKED' : 'PEEK_AIM';
            }
          } else {
            this.inCover = false;
            const preferDist = this.role === 'heavy' ? 21 : this.role === 'commander' ? 24 : 17.5;
            if (!canSeeFromPeek && dist < 62) {
              // O'yinchi yashirinsa, oxirgi ko'ringan nuqtani 2 qanotdan (chap va o'ng pincer!) qurshab qidiradi
              this.combatSubState = 'FLANK_SEARCH';
              const kdx = this.lastKnownTarget.x - this.pos.x;
              const kdz = this.lastKnownTarget.z - this.pos.z;
              const kh = Math.hypot(kdx, kdz) || hDist;
              moveX = ((kdx / kh) * 2.45 - (kdz / kh) * this.flankSign * 2.35) * legMul;
              moveZ = ((kdz / kh) * 2.45 + (kdx / kh) * this.flankSign * 2.35) * legMul;
              this.crouched = false;
            } else if (dist > preferDist + 7) {
              const spdMul = ((this.role === 'heavy' && this.burstLeft > 0) ? 0.58 : 1.0) * legMul;
              moveX = ((dx / hDist) * 2.75 - (dz / hDist) * this.flankSign * 1.45) * spdMul;
              moveZ = ((dz / hDist) * 2.75 + (dx / hDist) * this.flankSign * 1.45) * spdMul;
              this.crouched = false;
            } else if (dist < 7.0 && this.role !== 'heavy') {
              // O'yinchi ustiga bostirib kelsa, orqaga qadam tashlab o't ochishda davom etadi (Kiting/Backpedal!)
              moveX = ((-dx / hDist) * 2.1 + (-dz / hDist) * this.strafeDir * 1.65) * legMul;
              moveZ = ((-dz / hDist) * 2.1 + (dx / hDist) * this.strafeDir * 1.65) * legMul;
              this.crouched = false;
            } else {
              moveX = (-dz / hDist) * this.strafeDir * (this.role === 'heavy' ? 1.0 : 1.95) * legMul;
              moveZ = (dx / hDist) * this.strafeDir * (this.role === 'heavy' ? 1.0 : 1.95) * legMul;
              this.crouched = false;
            }
          }
        }

        // HAQIQIY OTISHMA + O'yinchi yashiringan burchakka bosim beruvchi (Suppressive Pre-Fire) o't ochish!
        const hideBehindTall = this.coverIsTall && this.inCover && !this.isPeeking;
        const readyToShoot = canSeeFromPeek && !this.crouched && !hideBehindTall && this.reloadTimer <= 0 && dist <= this.wepSpec.range && isAimAligned;
        const canSuppressCorner = !canSeeFromPeek && this.lostSightTimer > 0.15 && this.lostSightTimer < 1.35
          && this.suppressCornerShots > 0 && !this.crouched && !hideBehindTall && this.reloadTimer <= 0
          && angleDiffAbs(this.yaw, focusYaw) < 0.30;

        if (readyToShoot) {
          this.fireCooldown -= dt;
          if (this.fireCooldown <= 0 && this.burstLeft <= 0) {
            const span = this.wepSpec.burstMax - this.wepSpec.burstMin + 1;
            this.burstLeft = this.wepSpec.burstMin + Math.floor(Math.random() * span);
          }
          if (this.burstLeft > 0 && this.fireCooldown <= 0) {
            this.combatSubState = 'FIRING';
            this._fireAt(player, targetPos, targetCrouched, targetIsPlayer, dist, colliders, particles, callbacks);
            this.burstLeft--;
            this.roundsInMag--;
            if (this.roundsInMag <= 0) {
              this.burstLeft = 0;
              this.reloadTimer = this.wepSpec.reloadSec;
            } else {
              this.fireCooldown = this.burstLeft > 0
                ? this.wepSpec.shotInterval
                : (this.wepSpec.burstPauseMin + Math.random() * (this.wepSpec.burstPauseMax - this.wepSpec.burstPauseMin));
            }
          }
        } else if (canSuppressCorner) {
          this.fireCooldown -= dt;
          if (this.fireCooldown <= 0) {
            this.suppressCornerShots--;
            this.roundsInMag = Math.max(0, this.roundsInMag - 1);
            this.fireCooldown = 0.24;
            this._fireAt(player, this.lastKnownTarget, true, false, dist, colliders, particles, callbacks);
            if (this.roundsInMag <= 0) this.reloadTimer = this.wepSpec.reloadSec;
          }
        } else if (!canSeeFromPeek || this.crouched || hideBehindTall) {
          this.burstLeft = 0;
        }
      }
    }

    // Jismoniy zarba impulsi (o'q zarbi, portlash to'lqini, granatadan qochish) + AI harakat tezligi uyg'unlashuvi!
    const impDecay = Math.exp(-7.5 * dt);
    this.impulseVel.x *= impDecay;
    this.impulseVel.z *= impDecay;
    if (Math.abs(this.impulseVel.x) < 0.02) this.impulseVel.x = 0;
    if (Math.abs(this.impulseVel.z) < 0.02) this.impulseVel.z = 0;

    if (!this.fixedPos) {
      const prevX = this.pos.x;
      const prevZ = this.pos.z;
      const prevY = this.pos.y;
      this.vel.x = moveX + this.impulseVel.x;
      this.vel.z = moveZ + this.impulseVel.z;
      moveBody(this.pos, this.vel, dt, 0.34, 1.72, colliders);
      if (this.pos.y - prevY > 0.18) this.climbingTimer = 0.35;
      const wantedSpd = Math.hypot(moveX, moveZ);
      const actualSpd = Math.hypot(this.pos.x - prevX, this.pos.z - prevZ) / Math.max(0.004, dt);
      if (wantedSpd > 1.5 && actualSpd < 0.25) {
        this._stuckTime = (this._stuckTime || 0) + dt;
        if (this._stuckTime > 0.38) {
          this._stuckTime = 0;
          this.flankSign *= -1;
          this.strafeDir = this.strafeDir === 0 ? 1 : -this.strafeDir;
          this.coverGoal = null;
          this.coverPeekPos = null;
        }
      } else {
        this._stuckTime = 0;
      }
    } else {
      this.vel.set(0, 0, 0);
    }

    if (this.climbingTimer > 0) this.climbingTimer -= dt;
    if (this.suppressedTimer > 0) this.suppressedTimer = Math.max(0, this.suppressedTimer - dt);
    if (this.hitFlinch > 0) this.hitFlinch = Math.max(0, this.hitFlinch - dt * 4.5);
    if (this.shootKick > 0) this.shootKick = Math.max(0, this.shootKick - dt * 8.0);
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) ud.flash.visible = false;
    }

    const speed = this.fixedPos ? 0 : Math.min(8,
      Math.hypot(this.pos.x-this.mesh.position.x, this.pos.z-this.mesh.position.z) / Math.max(dt,0.001));
    // Realistik insoniy qadam chastotasi (multfilmdek tez oyoq silkitish yo'q!)
    if (speed > 0.18) {
      if (this.state === 'PATROL' && this.patrol.stepPhase != null) this.walkPhase = this.patrol.stepPhase;
      else this.walkPhase += dt * Math.min(10.5, speed * 1.95);
    }
    const hDistAim = Math.max(1.5, Math.hypot(dx, dz));
    const aimPitch = (this.state === 'COMBAT' && canSeeFromPeek)
      ? THREE.MathUtils.clamp(Math.atan2((targetPos.y + 1.32) - (this.pos.y + 1.42), hDistAim), -0.55, 0.55)
      : 0;

    ud.walker = this.nearViewer === false ? null : this.pos;
    ud.walkYaw = this.yaw;
    updateSoldierAnimation(ud, {
      dt,
      speed,
      walkPhase: this.walkPhase,
      crouched: this.crouched,
      inCover: this.inCover && this.crouched,
      aiming: this.state === 'COMBAT' && canSeeFromPeek && !this.crouched,
      aimPitch,
      reloading: this.reloadTimer > 0,
      climbing: this.climbingTimer > 0,
      hitFlinch: this.hitFlinch,
      shootKick: this.shootKick,
      idleSeed: this.idleSeed,
    });

    if (ud.sniperLaser) {
      ud.sniperLaser.visible = this.alive && this.state === 'COMBAT' && canSeeFromPeek && !this.crouched && this.reloadTimer <= 0;
    }

    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
  }

  /**
   * Askar tik turib (peek = 1.58m) nishonga qaraganda, o'zining oldidagi bel baravar (<=1.38m)
   * qum qopi ko'rishni to'smaydi, ammo baland devorlar va o'yinchi oldidagi pana 100% tekshiriladi!
   */
  _hasClearPeekLOS(fromEye, toEye, colliders) {
    _shotDir.subVectors(toEye, fromEye);
    const totalDist = _shotDir.length();
    if (totalDist < 0.2) return true;
    _shotDir.divideScalar(totalDist);

    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      if (!b || b.noShoot || b.broken || b.tag === 'glass') continue;
      const t = rayAABB(fromEye.x, fromEye.y, fromEye.z, _shotDir.x, _shotDir.y, _shotDir.z, b, totalDist);
      if (t >= 0 && t < totalDist - 0.15) {
        // Agar bu dushmanning o'zi suyanib turgan past pana bo'lsa (t < 1.15m va balandligi <= 1.38m), ustidan qaray oladi
        if (t < 1.15 && (b.maxy - this.pos.y) <= 1.38) continue;
        return false;
      }
    }
    return hasLineOfSight(
      _rayStart.copy(fromEye).addScaledVector(_shotDir, Math.min(1.15, totalDist * 0.4)),
      toEye,
      []
    );
  }

  _playWeaponFireSound() {
    if (this.weaponId === 'pkm' || this.weaponId === 'pkp') sound.pkmShot(this.pos, true);
    else if (this.weaponId === 'vityaz') (sound.vityazShot ? sound.vityazShot(this.pos, true) : sound.m4Shot(this.pos, true));
    else if (this.weaponId === 'sr3m') (sound.sr3mShot ? sound.sr3mShot(this.pos, true) : sound.m4Shot(this.pos, true));
    else if (this.weaponId === 'aksu') (sound.aksuShot ? sound.aksuShot(this.pos, true) : sound.ak74Shot(this.pos, true));
    else if (this.weaponId === 'pm') sound.aksuShot ? sound.aksuShot(this.pos, true) : sound.m4Shot(this.pos, true);
    else if (this.weaponId === 'akm') sound.akmShot(this.pos, true);
    else if (this.weaponId === 'm4') sound.m4Shot(this.pos, true);
    else if (this.weaponId === 'shotgun') sound.shotgunShot(this.pos, true);
    else if (this.weaponId === 'orsis') (sound.orsisShot ? sound.orsisShot(this.pos, true) : sound.svdShot(this.pos, true));
    else if (this.weaponId === 'svd' || this.weaponId === 'sniper') sound.svdShot(this.pos, true);
    else sound.ak74Shot(this.pos, true);
  }

  _getMuzzleWorldPos(out) {
    const muzNode = this.mesh?.userData?.weapon?.userData?.muzzle;
    if (muzNode) {
      this.mesh.updateMatrixWorld(true);
      return muzNode.getWorldPosition(out);
    }
    return out.set(0.14, this.crouched ? 1.06 : 1.44, -0.80)
      .applyAxisAngle(_yAxis, this.yaw)
      .add(this.pos);
  }

  _fireAt(player, targetPos, targetCrouched, targetIsPlayer, dist, colliders, particles, callbacks) {
    this.mesh.userData.flash.visible = true;
    this.flashTimer = 0.055;
    this.shootKick = 1.0;
    this.detectedOnMapTimer = 10.0;
    this._playWeaponFireSound();

    // Haqiqiy 3D stvol uchidan o'q chiqishi!
    this._getMuzzleWorldPos(_muzzle);
    _muzzle.y = Math.max(_muzzle.y, this.pos.y + (this.crouched ? 0.95 : 1.32));

    // Harakatdagi nishonni oldindan hisobga olish (Predictive Target Leading) + insoniy mo'ljal aniqlash (aimFocus)!
    const leadT = targetIsPlayer ? Math.min(0.16, (dist / Math.max(180, this.wepSpec.tracerSpeed)) * 0.55 * this.aimFocus) : 0;
    _leadVel.set(targetIsPlayer ? (player.vel?.x || 0) : 0, 0, targetIsPlayer ? (player.vel?.z || 0) : 0);
    _aim.set(
      targetPos.x + _leadVel.x * leadT,
      targetPos.y + (targetCrouched ? 0.90 : 1.34),
      targetPos.z + _leadVel.z * leadT
    );
    const diff = player.difficulty || 'NORMAL';
    const diffSpread = diff === 'EASY' ? 1.38 : diff === 'HARD' ? 0.82 : diff === 'VETERAN' ? 0.72 : 1.0;
    const suppPenalty = this.suppressedTimer > 0.2 ? 1.48 : 1.0;
    const focusMul = 1.45 - this.aimFocus * 0.52;
    const distSpread = Math.min(0.032, dist * 0.00045);
    const spread = (this.wepSpec.spread + distSpread) * diffSpread * suppPenalty * focusMul;

    const pellets = this.wepSpec.pellets || 1;
    for (let p = 0; p < pellets; p++) {
      _shotDir.subVectors(_aim, _muzzle).normalize();
      _shotDir.x += (Math.random() - 0.5) * spread * 2;
      _shotDir.y += (Math.random() - 0.5) * spread * 1.4;
      _shotDir.z += (Math.random() - 0.5) * spread * 2;
      _shotDir.normalize();

      // Dushmanning o'zi suyanib turgan bel-baravar qum qopi stvolni 0m da to'sib qo'ymasligi uchun:
      const startAdvance = (!this.crouched && this.inCover) ? 0.65 : 0.0;
      _rayStart.copy(_muzzle).addScaledVector(_shotDir, startAdvance);
      const maxRange = Math.max(2, Math.min(this.wepSpec.range, dist + 14) - startAdvance);

      const tPlayerHit = targetIsPlayer
        ? raySphere(_rayStart.x, _rayStart.y, _rayStart.z, _shotDir.x, _shotDir.y, _shotDir.z, _aim.x, _aim.y, _aim.z, targetCrouched ? 0.36 : 0.42, maxRange)
        : -1;

      const checkDist = tPlayerHit >= 0 ? tPlayerHit : maxRange;
      const ballistic = traceBallisticRay(_rayStart, _shotDir, checkDist, colliders, {
        weaponPower: this.weaponPower,
        checkCliffWalls: false,
        particles,
      });

      if (ballistic.blocked) {
        const stopPt = ballistic.stopPoint || ballistic.firstHit?.point;
        if (stopPt) {
          if (p === 0) particles?.spawnImpact?.(stopPt, ballistic.stopTag || 'rock');
          particles?.spawnTracer?.(_muzzle, stopPt, this.wepSpec.tracerColor, this.wepSpec.tracerSpeed, this.wepSpec.tracerWidth);
        }
        continue;
      }

      _endPt.copy(_rayStart).addScaledVector(_shotDir, maxRange);
      if (targetIsPlayer && tPlayerHit >= 0) {
        _endPt.copy(_rayStart).addScaledVector(_shotDir, tPlayerHit);
        const finalDmg = Math.max(1, Math.round(this.wepSpec.damage * ballistic.damageScale));
        callbacks?.onHitPlayer?.(finalDmg, this.pos);
      } else if (targetIsPlayer && p === 0 && player.alive) {
        // Boshingiz yonidan o'q uchib o'tsa — supersonic "Snap / Whiz" ovozi va yengil kamera silkinishi!
        const toCamX = player.camera.position.x - _rayStart.x;
        const toCamY = player.camera.position.y - _rayStart.y;
        const toCamZ = player.camera.position.z - _rayStart.z;
        const proj = toCamX * _shotDir.x + toCamY * _shotDir.y + toCamZ * _shotDir.z;
        if (proj > 1.0 && proj < maxRange) {
          const px = _rayStart.x + _shotDir.x * proj - player.camera.position.x;
          const py = _rayStart.y + _shotDir.y * proj - player.camera.position.y;
          const pz = _rayStart.z + _shotDir.z * proj - player.camera.position.z;
          const passDistSq = px * px + py * py + pz * pz;
          if (passDistSq < 2.35 * 2.35) {
            const isHeavy = this.weaponId === 'pkp' || this.weaponId === 'pkm' || this.weaponId === 'orsis' || this.weaponId === 'svd';
            sound.bulletWhizSnap?.(player.camera.position, isHeavy);
            player.addShake?.(isHeavy ? 0.08 : 0.042);
          }
        }
      } else if (!targetIsPlayer && p === 0) {
        callbacks?.onSuppressSquad?.();
      }

      particles?.spawnTracer?.(_muzzle, _endPt, this.wepSpec.tracerColor, this.wepSpec.tracerSpeed, this.wepSpec.tracerWidth);
    }
  }

  _fireSniper(player, targetPos, targetCrouched, targetIsPlayer, dist, colliders, particles, callbacks) {
    this.mesh.userData.flash.visible = true;
    this.flashTimer = 0.075;
    this.shootKick = 1.15;
    this.detectedOnMapTimer = 14.0;
    this._playWeaponFireSound();

    this._getMuzzleWorldPos(_muzzle);
    _muzzle.y = Math.max(_muzzle.y, this.pos.y + 1.32);

    _aim.set(targetPos.x, targetPos.y + (targetCrouched ? 0.90 : 1.40), targetPos.z);
    const dodgeBonus = (player.crouched ? 0.020 : 0) + Math.hypot(player.vel.x, player.vel.z) * 0.004;
    const spread = this.wepSpec.spread + dodgeBonus;
    _shotDir.subVectors(_aim, _muzzle).normalize();
    _shotDir.x += (Math.random() - 0.5) * spread * 2;
    _shotDir.y += (Math.random() - 0.5) * spread * 2;
    _shotDir.z += (Math.random() - 0.5) * spread * 2;
    _shotDir.normalize();

    const maxRange = Math.min(this.wepSpec.range, dist + 14);
    const tPlayerHit = targetIsPlayer
      ? raySphere(_muzzle.x, _muzzle.y, _muzzle.z, _shotDir.x, _shotDir.y, _shotDir.z, _aim.x, _aim.y, _aim.z, targetCrouched ? 0.36 : 0.42, maxRange)
      : -1;

    const checkDist = tPlayerHit >= 0 ? tPlayerHit : maxRange;
    const ballistic = traceBallisticRay(_muzzle, _shotDir, checkDist, colliders, {
      weaponPower: 3,
      checkCliffWalls: false,
      particles,
    });

    if (ballistic.blocked) {
      const stopPt = ballistic.stopPoint || ballistic.firstHit?.point;
      if (stopPt) {
        particles?.spawnImpact?.(stopPt, ballistic.stopTag || 'rock');
        particles?.spawnTracer?.(_muzzle, stopPt, this.wepSpec.tracerColor, this.wepSpec.tracerSpeed, this.wepSpec.tracerWidth);
      }
      return;
    }

    _endPt.copy(_muzzle).addScaledVector(_shotDir, maxRange);
    if (targetIsPlayer && tPlayerHit >= 0) {
      _endPt.copy(_muzzle).addScaledVector(_shotDir, tPlayerHit);
      const finalDmg = Math.max(1, Math.round(this.wepSpec.damage * ballistic.damageScale));
      callbacks?.onHitPlayer?.(finalDmg, this.pos);
    } else if (targetIsPlayer && player.alive) {
      const toCamX = player.camera.position.x - _muzzle.x;
      const toCamY = player.camera.position.y - _muzzle.y;
      const toCamZ = player.camera.position.z - _muzzle.z;
      const proj = toCamX * _shotDir.x + toCamY * _shotDir.y + toCamZ * _shotDir.z;
      if (proj > 1.0 && proj < maxRange) {
        const px = _muzzle.x + _shotDir.x * proj - player.camera.position.x;
        const py = _muzzle.y + _shotDir.y * proj - player.camera.position.y;
        const pz = _muzzle.z + _shotDir.z * proj - player.camera.position.z;
        if (px * px + py * py + pz * pz < 3.0 * 3.0) {
          sound.bulletWhizSnap?.(player.camera.position, true);
          player.addShake?.(0.11);
        }
      }
    }
    particles?.spawnTracer?.(_muzzle, _endPt, this.wepSpec.tracerColor, this.wepSpec.tracerSpeed, this.wepSpec.tracerWidth);
  }

  _fireRPG(targetPos, particles, callbacks) {
    this.mesh.userData.flash.visible = true;
    this.flashTimer = 0.09;
    this.shootKick = 1.3;
    this.detectedOnMapTimer = 14.0;
    sound.rocketLaunch(this.pos);

    const muzzle = this._getMuzzleWorldPos(new THREE.Vector3());
    muzzle.y = Math.max(muzzle.y, this.pos.y + 1.36);
    const aim = new THREE.Vector3(targetPos.x + (Math.random() - 0.5) * 2.0, targetPos.y + 0.8, targetPos.z + (Math.random() - 0.5) * 2.0);
    const dir = aim.clone().sub(muzzle).normalize();

    if (callbacks?.onEnemyLaunchRocket) {
      callbacks.onEnemyLaunchRocket(muzzle, dir);
    } else {
      particles?.spawnTracer?.(muzzle, aim, 0xff9f38, 72, 0.09);
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.fall?.stop();
    ACTIVE_ENEMIES.delete(this);
    this.scene.remove(this.mesh);
    recycleSoldier(this.mesh);
  }
}
