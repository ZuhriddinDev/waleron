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
    this.patrolRadius = patrolRadius;
    this.yaw = yaw;

    this.role = role;
    this.weaponId = weaponId || pickEnemyWeapon(role, vIdx);
    this.wepSpec = ENEMY_WEAPON_PROFILES[this.weaponId] || ENEMY_WEAPON_PROFILES.ak74;
    this.weaponPower = getWeaponBallisticPower(this.weaponId);
    this.weaponDropped = false;
    this.fixedPos = fixedPos || role === 'sniper';
    this.stealthGuard = stealthGuard;
    this.isBoss = role === 'commander' || role === 'heavy';

    const hpByRole = {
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
    this.alive = true;
    this.surrendered = false;
    this.disposed = false;
    this.deadTimer = 0;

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
    this.coverSearchCd = Math.random() * 0.8;
    this.radioAlertedSquad = false;
    this.flankSign = (vIdx % 2 === 0 ? 1 : -1);
    this._losTick = vIdx % 3;
    this._cachedSee = false;

    this.mesh = buildEnemyModel(vIdx, role, this.weaponId);
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = yaw;
    scene.add(this.mesh);
  }

  alert() {
    if (!this.alive || this.disposed) return;
    if (this.state === 'PATROL' || this.state === 'IDLE' || this.state === 'SUSPICIOUS') {
      this.state = 'ALERT';
      this.alertTimer = 0.22 + Math.random() * 0.28;
      this.detectedOnMapTimer = 8.0;
    }
  }

  /** Yaqin atrofdagi granatadan qochish va panaga sakrash reaksiyasi */
  reactToGrenade(grenadePos) {
    if (!this.alive || this.disposed || this.fixedPos) return;
    const dx = this.pos.x - grenadePos.x;
    const dz = this.pos.z - grenadePos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 7.5) return;
    const len = Math.max(0.1, dist);
    this.vel.x = (dx / len) * 5.2;
    this.vel.z = (dz / len) * 5.2;
    this.state = 'COMBAT';
    this.combatSubState = 'RETREAT';
    this.crouched = false;
    this.fireCooldown = Math.max(this.fireCooldown, 1.1);
    sound.playCombatCallout?.('enemy_grenade', this.pos, 6500);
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
      minx: this.pos.x - 0.30, maxx: this.pos.x + 0.30,
      miny: this.pos.y + 0.05, maxy: bodyTop,
      minz: this.pos.z - 0.30, maxz: this.pos.z + 0.30,
    };
    const tBody = rayAABB(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, box, maxDist);

    if (tHead >= 0 && (tBody < 0 || tHead <= tBody + 0.12)) {
      return { t: tHead, headshot: true };
    }
    if (tBody >= 0) {
      return { t: tBody, headshot: false };
    }
    return null;
  }

  takeDamage(amount, hitDir = null) {
    if (!this.alive || this.disposed) return false;
    this.hp -= amount;
    this.hitFlinch = 1.0;
    this.suppressedTimer = Math.max(this.suppressedTimer, 0.85);
    this.fireCooldown = Math.max(this.fireCooldown, 0.26);
    this.detectedOnMapTimer = 12.0;

    if (hitDir && !this.fixedPos) {
      const impulse = THREE.MathUtils.clamp(amount / 28, 0.3, 2.1);
      this.vel.x += hitDir.x * impulse;
      this.vel.z += hitDir.z * impulse;
    }

    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      this.state = 'DEAD';
      this.mesh.userData.flash.visible = false;
      this.mesh.userData.glint.visible = false;
      if (this.mesh.userData.sniperLaser) this.mesh.userData.sniperLaser.visible = false;
      if (this.mesh.userData.weapon) this.mesh.userData.weapon.visible = false;
      return true;
    }
    if (this.state !== 'COMBAT') {
      this.state = 'COMBAT';
      this.isPeeking = true;
    }
    return false;
  }

  /**
   * Portlash zarba to'lqiniga jismoniy reaksiya (masofa va kuchga qarab):
   *  - Halokatli portlashda: askar zarba yo'nalishiga realistik yoyi bilan yiqiladi (xarita bo'ylab uchib ketmaydi!).
   *  - Tirik qolganda: kuchli kontuziya silkinishi (stagger), muvozanat yo'qotish va panaga cho'kkalash.
   */
  applyExplosionForce(pushDir, falloff = 0.5, fatal = false) {
    const clamped = Math.max(0.1, Math.min(1.0, falloff));
    if (fatal) {
      if (!this.fixedPos) {
        const hForce = 3.2 + clamped * 5.4; // Maksimum ~8.6 m/s (ishonchli zarba siljishi)
        this.vel.x = pushDir.x * hForce;
        this.vel.z = pushDir.z * hForce;
        this.vel.y = Math.min(4.2, 1.4 + clamped * 2.8);
      }
      // Portlash o'qidan qarama-qarshi tomonga yiqilish
      const fwdDot = pushDir.x * -Math.sin(this.yaw) + pushDir.z * -Math.cos(this.yaw);
      this.fallForward = fwdDot > 0;
      this.deathSide = (Math.random() - 0.5) * 1.15;
    } else if (this.alive && !this.disposed) {
      if (!this.fixedPos) {
        const staggerPush = 1.5 + clamped * 3.2;
        this.vel.x += pushDir.x * staggerPush;
        this.vel.z += pushDir.z * staggerPush;
      }
      this.hitFlinch = 1.0;
      this.suppressedTimer = Math.max(this.suppressedTimer, 1.6 + clamped * 1.2);
      this.fireCooldown = Math.max(this.fireCooldown, 0.9 + clamped * 0.7);
      this.burstLeft = 0;
      if (this.role !== 'heavy') this.crouched = true;
    }
  }

  _findTacticalCover(targetPos, colliders) {
    let best = null;
    let bestScore = Infinity;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (!c || c.noSolid || c.broken) continue;
      const cw = c.maxx - c.minx;
      const cd = c.maxz - c.minz;
      const ch = c.maxy - c.miny;
      if (cw > 12 || cd > 12 || ch < 0.7 || ch > 4.2) continue;
      if (Math.abs(c.miny - this.pos.y) > 1.5) continue;

      const cx = (c.minx + c.maxx) * 0.5;
      const cz = (c.minz + c.maxz) * 0.5;
      const dSelf = Math.hypot(cx - this.pos.x, cz - this.pos.z);
      if (dSelf > 15) continue;

      const awayX = cx - targetPos.x;
      const awayZ = cz - targetPos.z;
      const len = Math.hypot(awayX, awayZ) || 1;
      const offset = Math.max(cw, cd) * 0.5 + 0.85;
      const gx = cx + (awayX / len) * offset;
      const gz = cz + (awayZ / len) * offset;

      const score = dSelf + Math.abs(Math.hypot(gx - targetPos.x, gz - targetPos.z) - 20) * 0.35;
      if (score < bestScore) {
        bestScore = score;
        best = new THREE.Vector3(gx, this.pos.y, gz);
      }
    }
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
      this.deadTimer += dt;
      if (this.deadTimer >= 16) {
        this.dispose();
        return;
      }
      if (!this.fixedPos) {
        this.vel.x *= 0.84;
        this.vel.z *= 0.84;
        moveBody(this.pos, this.vel, dt, 0.32, 0.55, colliders);
      }
      this.deathProgress = Math.min(1, this.deathProgress + dt * 3.2);
      const ease = 1 - Math.pow(1 - this.deathProgress, 3);
      const dirSign = this.fallForward ? 1 : -1;
      ud.body.rotation.x = dirSign * ease * 1.48;
      ud.body.rotation.z = this.deathSide * ease;
      ud.body.position.y = ease * 0.14;
      if (ud.lLeg.userData.knee) ud.lLeg.userData.knee.rotation.x = ease * 0.55;
      if (ud.rLeg.userData.knee) ud.rLeg.userData.knee.rotation.x = ease * 0.32;
      ud.rArm.rotation.x = THREE.MathUtils.lerp(ud.rArm.rotation.x, 0.35, dt * 8);
      ud.lArm.rotation.x = THREE.MathUtils.lerp(ud.lArm.rotation.x, 0.25, dt * 8);
      this.mesh.position.copy(this.pos);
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
        this._cachedSee = this._hasClearPeekLOS(_peekEye, _pEye, colliders);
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
      this.lostSightTimer = 0;
    } else if (this.state === 'COMBAT') {
      this.lostSightTimer += dt;
    }

    let moveX = 0;
    let moveZ = 0;
    const turnSpeed = (this.role === 'heavy' ? 4.8 : 6.8) * dt;

    if (this.state === 'PATROL' || this.state === 'IDLE' || this.state === 'SUSPICIOUS') {
      ud.glint.visible = false;
      this.inCover = false;
      this.crouched = false;

      if (!this.fixedPos && !this.stealthGuard) {
        const t = performance.now() * 0.00065 + this.patrolOffset;
        const goalX = this.home.x + Math.sin(t) * this.patrolRadius;
        const goalZ = this.home.z + Math.cos(t * 0.7) * (this.patrolRadius * 0.65);
        const gx = goalX - this.pos.x;
        const gz = goalZ - this.pos.z;
        const gl = Math.hypot(gx, gz);
        if (gl > 0.25) {
          moveX = (gx / gl) * 1.45;
          moveZ = (gz / gl) * 1.45;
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

      // Silliq insoniy burilish (nishon tomonga)
      this.yaw = lerpAngle(this.yaw, desiredYaw, turnSpeed * 1.3);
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
        // Cover Peek-and-Shoot sikli (panada abadiy o'tirib qolmaydi!)
        this.peekCycleTimer -= dt;
        if (this.peekCycleTimer <= 0) {
          this.isPeeking = !this.isPeeking;
          this.peekCycleTimer = this.isPeeking
            ? (1.9 + Math.random() * 1.2) // 1.9..3.1s tik turib nishonga olib otadi!
            : (0.9 + Math.random() * 0.8); // 0.9..1.7s panaga boshini egadi
        }

        if (!this.fixedPos) {
          this.coverSearchCd -= dt;
          if (this.coverSearchCd <= 0 && this.role !== 'rusher') {
            this.coverSearchCd = 2.6 + Math.random() * 1.4;
            if (!this.coverGoal || this.hp < 65 || this.reloadTimer > 0) {
              this.coverGoal = this._findTacticalCover(targetPos, colliders);
            }
          }

          this.strafeTimer -= dt;
          if (this.strafeTimer <= 0) {
            this.strafeDir = Math.random() < 0.22 ? 0 : (Math.random() < 0.5 ? 1 : -1);
            this.strafeTimer = 1.1 + Math.random() * 1.3;
          }

          const hDist = Math.hypot(dx, dz) || 1;
          const runSpd = this.role === 'recon' ? 4.7 : (this.role === 'rusher' || this.role === 'cqb') ? 4.35 : (this.role === 'heavy' ? 2.35 : 3.25);

          // Juda kam jon qolsa yoki o'qlayotgan bo'lsa — RETREAT / TAKE_COVER
          if ((this.hp < 35 || this.reloadTimer > 0) && this.coverGoal) {
            this.combatSubState = this.hp < 35 ? 'RETREAT' : 'TAKE_COVER';
            const cdx = this.coverGoal.x - this.pos.x;
            const cdz = this.coverGoal.z - this.pos.z;
            const cDist = Math.hypot(cdx, cdz);
            if (cDist > 0.85) {
              this.inCover = false;
              this.crouched = false;
              moveX = (cdx / cDist) * 3.5;
              moveZ = (cdz / cDist) * 3.5;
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
              const flankPush = this.flankSign * (this.role === 'recon' ? 2.3 : 1.65);
              moveX = (dx / hDist) * runSpd - (dz / hDist) * flankPush;
              moveZ = (dz / hDist) * runSpd + (dx / hDist) * flankPush;
            } else {
              moveX = (-dz / hDist) * this.strafeDir * 2.1;
              moveZ = (dx / hDist) * this.strafeDir * 2.1;
            }
          } else if (this.coverGoal && this.role !== 'heavy' && canSeeFromPeek) {
            const cdx = this.coverGoal.x - this.pos.x;
            const cdz = this.coverGoal.z - this.pos.z;
            const cDist = Math.hypot(cdx, cdz);
            if (cDist > 0.9) {
              this.combatSubState = 'TAKE_COVER';
              this.inCover = false;
              this.crouched = false;
              moveX = (cdx / cDist) * 3.15;
              moveZ = (cdz / cDist) * 3.15;
            } else {
              this.inCover = true;
              // MUHIM: isPeeking bo'lganda TIK TURADI va to'siq ustidan aniq o't ochadi!
              this.crouched = !this.isPeeking || this.suppressedTimer > 0.45;
              this.combatSubState = this.crouched ? 'DUCKED' : 'PEEK_AIM';
            }
          } else {
            this.inCover = false;
            const preferDist = this.role === 'heavy' ? 22 : this.role === 'commander' ? 24 : 18;
            if (!canSeeFromPeek && dist < 56) {
              // O'yinchi ko'rinmay qolsa, devorga qarab turib qolmasdan qanotdan qidirib chiqadi!
              this.combatSubState = 'FLANK_SEARCH';
              moveX = (dx / hDist) * 2.35 - (dz / hDist) * this.flankSign * 2.25;
              moveZ = (dz / hDist) * 2.35 + (dx / hDist) * this.flankSign * 2.25;
              this.crouched = false;
            } else if (dist > preferDist + 8) {
              const spdMul = (this.role === 'heavy' && this.burstLeft > 0) ? 0.55 : 1.0;
              moveX = ((dx / hDist) * 2.6 - (dz / hDist) * this.flankSign * 1.25) * spdMul;
              moveZ = ((dz / hDist) * 2.6 + (dx / hDist) * this.flankSign * 1.25) * spdMul;
              this.crouched = false;
            } else {
              moveX = (-dz / hDist) * this.strafeDir * (this.role === 'heavy' ? 0.95 : 1.7);
              moveZ = (dx / hDist) * this.strafeDir * (this.role === 'heavy' ? 0.95 : 1.7);
              this.crouched = false;
            }
          }
        }

        // HAQIQIY OTISHMA: ko'rish chizig'i ochiq + bosh ko'targan (yoki ochiq joyda) + stvol nishonga burilgan + o'q bor!
        const readyToShoot = canSeeFromPeek && !this.crouched && this.reloadTimer <= 0 && dist <= this.wepSpec.range && isAimAligned;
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
        } else if (!canSeeFromPeek || this.crouched) {
          this.burstLeft = 0;
        }
      }
    }

    // To'siqqa tiqilib qolmaslik: agar yurmoqchi bo'lsa-yu siljimasa, qanot yo'nalishini almashtiradi
    if (!this.fixedPos) {
      const prevX = this.pos.x;
      const prevZ = this.pos.z;
      const prevY = this.pos.y;
      this.vel.x = moveX;
      this.vel.z = moveZ;
      moveBody(this.pos, this.vel, dt, 0.34, 1.72, colliders);
      if (this.pos.y - prevY > 0.18) this.climbingTimer = 0.35;
      const wantedSpd = Math.hypot(moveX, moveZ);
      const actualSpd = Math.hypot(this.pos.x - prevX, this.pos.z - prevZ) / Math.max(0.004, dt);
      if (wantedSpd > 1.5 && actualSpd < 0.25) {
        this._stuckTime = (this._stuckTime || 0) + dt;
        if (this._stuckTime > 0.45) {
          this._stuckTime = 0;
          this.flankSign *= -1;
          this.strafeDir *= -1;
          this.coverGoal = null;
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

    const speed = Math.hypot(moveX, moveZ);
    this.walkPhase += dt * (2.2 + speed * 2.5);
    const hDistAim = Math.max(1.5, Math.hypot(dx, dz));
    const aimPitch = (this.state === 'COMBAT' && canSeeFromPeek)
      ? THREE.MathUtils.clamp(Math.atan2((targetPos.y + 1.32) - (this.pos.y + 1.42), hDistAim), -0.55, 0.55)
      : 0;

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
    else if (this.weaponId === 'pm') sound.pistolShot(false);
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

    _aim.set(targetPos.x, targetPos.y + (targetCrouched ? 0.90 : 1.34), targetPos.z);
    const diff = player.difficulty || 'NORMAL';
    const diffSpread = diff === 'EASY' ? 1.38 : diff === 'HARD' ? 0.82 : diff === 'VETERAN' ? 0.72 : 1.0;
    const suppPenalty = this.suppressedTimer > 0.2 ? 1.45 : 1.0;
    const distSpread = Math.min(0.032, dist * 0.00045);
    const spread = (this.wepSpec.spread + distSpread) * diffSpread * suppPenalty;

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
    this.scene.remove(this.mesh);
    recycleSoldier(this.mesh);
  }
}
