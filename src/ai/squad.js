import { steerAround } from './walkMesh.js';
import * as THREE from 'three';
import { moveBody, rayAABB, hasLineOfSight, traceBallisticRay, getTerrainHeight } from '../engine/physics.js';
import { sound } from '../audio/sound.js';
import { buildAnatomicalSoldier, updateSoldierAnimation, recycleSoldier } from '../entities/characterRig.js';

/** Maxsus kuchlar ("OPER 707" va "Burgut") safdoshi anatomik 3D modeli */
function buildAllyModel(memberId = 'temur', role = 'leader', suppressed = false) {
  if (memberId === 'ali') {
    return buildAnatomicalSoldier({ role: 'ali', weaponId: 'sr3m', cacheKey: 'waleron_v4_ally_ali' });
  }
  if (memberId === 'siroj') {
    return buildAnatomicalSoldier({ role: 'siroj', weaponId: 'pkp', cacheKey: 'waleron_v4_ally_siroj_pkp' });
  }
  const rigRole = role === 'heavy' ? 'ally_heavy' : role === 'leader' ? 'ally_leader' : 'ally_assault';
  const wep = role === 'heavy' ? 'pkp' : role === 'sniper' ? 'svd' : suppressed ? 'sr3m' : 'ak74';
  return buildAnatomicalSoldier({ role: rigRole, weaponId: wep, cacheKey: `waleron_v4_${rigRole}_${wep}` });
}

const _aEye = new THREE.Vector3();
const _eEye = new THREE.Vector3();

// Choose a reachable point a few steps along the current mission objective.
function marchGoal(member, player, objective, colliders) {
  const dx = objective.x - player.pos.x;
  const dz = objective.z - player.pos.z;
  const distance = Math.hypot(dx, dz);
  const goal = member.marchGoal ??= member.pos.clone();
  if (distance < 1) return goal.copy(member.pos);
  const fx = dx / distance, fz = dz / distance;
  const advance = Math.min(member.id === 'ali' ? 6 : 3.7, Math.max(0, distance - 1.2));
  const side = member.id === 'ali' ? -1.15 : 1.25;
  // Try a narrower column at doorways, then wait on the accessible side.
  for (const lateral of [side, 0, -side]) {
    const x = player.pos.x + fx * advance - fz * lateral;
    const z = player.pos.z + fz * advance + fx * lateral;
    const length = Math.hypot(x - member.pos.x, z - member.pos.z);
    if (length < 0.1) return goal.copy(member.pos);
    const ux = (x - member.pos.x) / length, uz = (z - member.pos.z) / length;
    const blocked = colliders.some(box => !box.noSolid && !box.broken &&
      box.minx <= Math.max(x, member.pos.x) && box.maxx >= Math.min(x, member.pos.x) &&
      box.minz <= Math.max(z, member.pos.z) && box.maxz >= Math.min(z, member.pos.z) &&
      rayAABB(member.pos.x, member.pos.y + 0.75, member.pos.z, ux, 0, uz, box, length) >= 0);
    if (!blocked) return goal.set(x, player.pos.y, z);
  }
  return goal.copy(member.pos);
}

/**
 * 3 kishilik "BURGUT" O'zbekiston Maxsus Kuchlari AI Guruhi:
 * 1. Kapitan Temur (Guruh komandiri)
 * 2. Sardor (Hujumchi)
 * 3. Jasur (Og'ir o't ochish ko'magi — PKM)
 */
export class SquadSystem {
  constructor(scene, hud, particles) {
    this.scene = scene;
    this.hud = hud;
    this.particles = particles;
    this.members = [];
    this.rosterType = 'burgut'; // 'burgut' | 'oper707'
    this.order = 'FOLLOW'; // 'FOLLOW' | 'ATTACK' | 'COVER'
    this.stealthHoldFire = false;
    this.chatterCooldown = 6;
    this.hadEnemiesVisible = false;
    this.customTargets = null; // 4-qism Vodiy kuzatuvi uchun maxsus marshrut
    this._timers = [];
  }

  _schedule(fn, ms) {
    const id = setTimeout(fn, ms);
    this._timers.push(id);
    return id;
  }

  deploy(startPos, { onlyTwoStealth = false, rosterType = 'burgut', includeAli = true } = {}) {
    this.dispose();
    this.rosterType = rosterType;
    this.order = 'FOLLOW';
    this.stealthHoldFire = onlyTwoStealth;
    this.customTargets = null;
    this.sirojSaveCooldown = 18;

    let roster;
    if (rosterType === 'oper707') {
      roster = [];
      if (includeAli) {
        roster.push({ id: 'ali', name: 'Kapitan Ali', role: 'leader', offset: new THREE.Vector3(-2.8, 0, -3.2) });
      }
      roster.push({ id: 'siroj', name: "Siroj Po'latov", role: 'heavy', offset: new THREE.Vector3(3.8, 0, -1.4) });
    } else {
      roster = [
        { id: 'temur', name: 'Kapitan Temur', role: 'leader', offset: new THREE.Vector3(-2.4, 0, -2.6) },
        { id: 'sardor', name: 'Sardor', role: 'assault', offset: new THREE.Vector3(2.5, 0, -2.2) },
      ];
      if (!onlyTwoStealth) {
        roster.push({ id: 'jasur', name: 'Jasur', role: 'heavy', offset: new THREE.Vector3(-1.4, 0, 2.4) });
      }
    }

    for (const r of roster) {
      const p = startPos.clone().add(r.offset);
      p.y = getTerrainHeight(p.x, p.z);
      const mesh = buildAllyModel(r.id, r.role, onlyTwoStealth);
      mesh.position.copy(p);
      this.scene.add(mesh);

      this.members.push({
        ...r,
        pos: p,
        vel: new THREE.Vector3(),
        yaw: 0,
        crouched: onlyTwoStealth,
        wounded: false,
        woundedPos: null,
        recoverTimer: 0,
        fireCd: 0.5 + Math.random() * 0.8,
        burstLeft: 0,
        reloadCd: 0,
        roundsFired: 0,
        walkPhase: Math.random() * 6,
        flashTimer: 0,
        overwatchPos: null,
        overwatchTimer: 0,
        flankPhase: Math.random() * Math.PI * 2,
        mesh,
      });
    }
  }

  /** 10-qism Maxfiy Bunkerda Kapitan Ali ozod qilinganda safga jonli qo'shilish */
  joinOper707Member(id, worldPos) {
    if (this.members.some((m) => m.id === id)) return;
    const p = worldPos.clone();
    p.y = getTerrainHeight(p.x, p.z);
    const role = id === 'siroj' ? 'heavy' : 'leader';
    const name = id === 'siroj' ? "Siroj Po'latov" : 'Kapitan Ali';
    const mesh = buildAllyModel(id, role, false);
    mesh.position.copy(p);
    this.scene.add(mesh);
    this.members.unshift({
      id,
      name,
      role,
      offset: id === 'siroj' ? new THREE.Vector3(3.6, 0, -1.5) : new THREE.Vector3(-2.5, 0, -2.4),
      pos: p,
      vel: new THREE.Vector3(),
      yaw: 0,
      crouched: false,
      wounded: false,
      woundedPos: null,
      recoverTimer: 0,
      fireCd: 0.4,
      burstLeft: 0,
      reloadCd: 0,
      roundsFired: 0,
      walkPhase: 0,
      flashTimer: 0,
      mesh,
    });
  }

  setMemberWounded(id, wounded, holdPos = null) {
    const m = this.members.find((x) => x.id === id);
    if (!m) return;
    m.wounded = wounded;
    m.crouched = wounded;
    if (holdPos) {
      m.woundedPos = holdPos.clone();
      m.woundedPos.y = getTerrainHeight(holdPos.x, holdPos.z);
      m.pos.copy(m.woundedPos);
      m.vel.set(0, 0, 0);
    } else if (!wounded) {
      m.woundedPos = null;
    }
  }

  setStealthHoldFire(hold) {
    this.stealthHoldFire = hold;
  }

  setCustomAdvanceTargets(targets) {
    // targets: Array<THREE.Vector3> — vodiy bo'ylab harakat nuqtasi
    this.customTargets = targets;
  }

  getPositions() {
    return this.members.map((m) => ({ x: m.pos.x, y: m.pos.y, z: m.pos.z }));
  }

  restorePositions(arr) {
    arr.forEach((p, i) => {
      if (this.members[i]) {
        this.members[i].pos.set(p.x, p.y, p.z);
        this.members[i].vel.set(0, 0, 0);
      }
    });
  }

  /** G — HUJUMGA! | F — YOPING! buyruqlari */
  commandAttack() {
    if (this.members.length === 0) return;
    this.order = 'ATTACK';
    this.stealthHoldFire = false;
    if (this.rosterType === 'oper707') {
      this.hud.showRadio('Tarpeda', '"OPER 707, oldinga bosamiz!"', 2.4);
      this._schedule(() => {
        if (this.members.length > 0) this.hud.showRadio('Kapitan Ali', '"Qabul! Siroj, qanotdan o\'t ochib bor!"', 3.5);
      }, 1150);
    } else {
      this.hud.showRadio('Siz', '"Burgut guruhi, oldinga!"', 2.4);
      this._schedule(() => {
        if (this.members.length > 0) this.hud.showRadio('Kapitan Temur', '"Qabul qilindi, hujumga!"', 3.5);
      }, 1200);
    }
  }

  commandCover() {
    if (this.members.length === 0) return;
    this.order = 'COVER';
    if (this.rosterType === 'oper707') {
      this.hud.showRadio('Tarpeda', '"Meni yopib turinglar!"', 2.4);
      this._schedule(() => {
        if (this.members.length > 0) this.hud.showRadio("Siroj Po'latov", '"Orqangdaman, Tarpeda! Harakat qilaver!"', 3.5);
      }, 1150);
    } else {
      this.hud.showRadio('Siz', '"Meni yopib turing!"', 2.4);
      this._schedule(() => {
        if (this.members.length > 0) this.hud.showRadio('Sardor', '"Xavotir olma, orqangdaman!"', 3.5);
      }, 1200);
    }
  }

  /** [F3] — Siroj Po'latovga nishondagi xavfli dushmanni darhol snayper bilan olish buyrug'i */
  commandSniperFocus(player, enemies, onAllyKilledEnemy = null, colliders = null) {
    if (this.members.length === 0 || !enemies || enemies.length === 0) return;
    const sniper = this.members.find((m) => m.id === 'siroj' || m.role === 'sniper') || this.members[0];
    if (!sniper || sniper.wounded) return;

    const aimDir = player.getAimDirection(new THREE.Vector3());
    _aEye.set(sniper.pos.x, sniper.pos.y + 1.48, sniper.pos.z);
    let best = null;
    let bestScore = -Infinity;
    for (const e of enemies) {
      if (!e || !e.alive || e.disposed) continue;
      const toE = e.pos.clone().sub(player.camera.position);
      const dist = toE.length();
      if (dist > 175) continue;
      if (colliders) {
        e.eyePos(_eEye);
        if (!hasLineOfSight(_aEye, _eEye, colliders) && !hasLineOfSight(player.camera.position, _eEye, colliders)) continue;
      }
      const dot = toE.normalize().dot(aimDir);
      const roleBonus = e.role === 'sniper' || e.role === 'rpg' ? 0.35 : 0;
      const score = dot + roleBonus;
      if (dot > 0.72 && score > bestScore) {
        bestScore = score;
        best = e;
      }
    }

    if (!best) {
      this.hud.showRadio("Siroj Po'latov", '"Nishonda aniq dushman ko‘rinmayapti, Tarpeda!"', 2.6);
      return;
    }

    this.stealthHoldFire = false;
    this.hud.showRadio('Tarpeda', '"Siroj! Oldindagi nishonni ol!"', 2.2);
    this._schedule(() => {
      if (!best.alive || this.members.length === 0) return;
      this.hud.showRadio("Siroj Po'latov", '"Nishon olindi — o‘q uzildi!"', 2.6);
      this._allyShoot(sniper, best, onAllyKilledEnemy, colliders);
    }, 450);
  }
  onEnemyShotNearSquad() {
    const m = this.members[Math.floor(Math.random() * this.members.length)];
    if (m && Math.random() < 0.18 && m.recoverTimer <= 0) {
      m.recoverTimer = 3.8; // 4 soniya panaga cho'kkalab tiklanadi
    }
  }

  onPlayerHeadshotKill() {
    if (this.members.length === 0 || this.chatterCooldown > 0) return;
    this.chatterCooldown = 11;
    if (this.rosterType === 'oper707') {
      this.hud.showRadio('Kapitan Ali', '"Aniq nishon, Tarpeda! Shu sur\'atda davom et!"', 3.8);
    } else {
      this.hud.showRadio('Kapitan Temur', '"Ajoyib zarba! Davom etamiz!"', 3.8);
    }
  }

  onZoneCleared() {
    if (this.members.length === 0) return;
    this.chatterCooldown = 8;
    if (this.rosterType === 'oper707') {
      this.hud.showRadio('Kapitan Ali', '"Sektor tozalandi! OPER 707, keyingi marraga!"', 4.2, 'tac_ali_clear');
    } else {
      this.hud.showRadio('Kapitan Temur', '"Toza! Hamma joyidami? Oldinga yuraylik!"', 4.2);
    }
  }

  /** Friendly Fire himoyasi uchun nur tekshiruvi */
  raycastAlly(origin, dir, maxDist) {
    let bestT = maxDist;
    let hitAlly = null;
    for (const m of this.members) {
      const box = {
        minx: m.pos.x - 0.34, maxx: m.pos.x + 0.34,
        miny: m.pos.y, maxy: m.pos.y + (m.crouched ? 1.25 : 1.72),
        minz: m.pos.z - 0.34, maxz: m.pos.z + 0.34,
      };
      const t = rayAABB(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, box, bestT);
      if (t >= 0 && t < bestT) {
        bestT = t;
        hitAlly = m;
      }
    }
    return hitAlly ? { ally: hitAlly, t: bestT } : null;
  }

  update(dt, player, enemies, colliders, onAllyKilledEnemy, marchObjective = null) {
    if (this.chatterCooldown > 0) this.chatterCooldown -= dt;
    if (this.sirojSaveCooldown > 0) this.sirojSaveCooldown -= dt;

    // Yaqin tirik dushmanlarni topish
    const activeEnemies = enemies.filter((e) => e.alive && !e.disposed);

    // Siroj va Tarpeda do'stligi gameplay mexanikasi: Tarpeda og'ir yaralanganda Siroj merganlik zarbasi bilan qutqaradi!
    if (this.rosterType === 'oper707' && player.alive && player.hp < 35 && activeEnemies.length > 0 && (this.sirojSaveCooldown || 0) <= 0) {
      const siroj = this.members.find((m) => m.id === 'siroj' && !m.wounded);
      if (siroj) {
        this.sirojSaveCooldown = 30;
        siroj.burstLeft = 2;
        siroj.fireCd = 0.04;
        player.hp = Math.min(100, player.hp + 18);
        this.hud.showRadio("Siroj Po'latov", '"Tarpeda, boshni eg! SVD bilan ularni to‘sib turaman — men borman, yiqilmaysan!"', 4.6);
      }
    }

    for (let idx = 0; idx < this.members.length; idx++) {
      const m = this.members[idx];
      const ud = m.mesh.userData;

      if (m.recoverTimer > 0) m.recoverTimer -= dt;
      if (m.reloadCd > 0) m.reloadCd -= dt;
      if (m.overwatchTimer > 0) m.overwatchTimer -= dt;
      m.flankPhase = (m.flankPhase || 0) + dt * 0.45;

      // Ko'rinadigan dushmanni tanlash: Siroj (snayper) 165m gacha ko'radi va avval dushman SNAYPER / RPG hisobini oladi!
      let targetEnemy = null;
      const maxScan = m.role === 'sniper' ? 165 : 92;
      let bestScore = Infinity;
      _aEye.set(m.pos.x, m.pos.y + 1.45, m.pos.z);

      for (const e of activeEnemies) {
        const d = m.pos.distanceTo(e.pos);
        if (d >= maxScan) continue;

        let score = d;
        if (m.role === 'sniper') {
          const eRole = String(e.role || e.weaponId || '').toLowerCase();
          if (eRole.includes('sniper') || eRole.includes('orsis') || eRole.includes('svd')) score -= 95;
          else if (eRole.includes('rpg')) score -= 75;
          else if (e.pos.y > player.pos.y + 1.8) score -= 35;
        }
        if (score >= bestScore) continue;

        e.eyePos(_eEye);
        if (hasLineOfSight(_aEye, _eEye, colliders)) {
          bestScore = score;
          targetEnemy = e;
        }
      }

      if (targetEnemy && !this.hadEnemiesVisible && this.chatterCooldown <= 0 && !this.stealthHoldFire) {
        this.hadEnemiesVisible = true;
        this.chatterCooldown = 12;
        if (this.rosterType === 'oper707') {
          const eRole = String(targetEnemy.role || targetEnemy.weaponId || '').toLowerCase();
          if (eRole.includes('sniper') || eRole.includes('orsis')) {
            this.hud.showRadio("Siroj Po'latov", '"Tarpeda, tepada dushman mergani! Pulemyotim bilan boshini ko‘tartirmayman!"', 3.8);
          } else if (eRole.includes('rpg')) {
            this.hud.showRadio("Siroj Po'latov", '"Diqqat, RPG hisobi! Uni PKP bilan bostirib turaman, panaga o‘t!"', 3.8);
          } else {
            this.hud.showRadio("Siroj Po'latov", '"Tarpeda, oldinda qurolli guruh! Masofani ushlanglar!"', 3.6);
          }
        } else {
          this.hud.showRadio('Sardor', '"Oldinda harakat bor, dushman!"', 3.6);
        }
      } else if (activeEnemies.length === 0) {
        this.hadEnemiesVisible = false;
      }

      // Mo'ljal harakat nuqtasi: Siroj mustaqil merganlik (overwatch) nuqtasini tanlaydi, Kapitan Ali qanotdan taktik olg'a siljiydi!
      let goal = new THREE.Vector3();
      const marching = marchObjective && this.rosterType === 'oper707' && this.order === 'FOLLOW' &&
        !targetEnemy && !this.customTargets && !m.wounded && (m.id === 'ali' || m.id === 'siroj');
      if (m.wounded && m.woundedPos) {
        goal.copy(m.woundedPos);
      } else if (this.customTargets && this.customTargets[idx]) {
        goal.copy(this.customTargets[idx]);
      } else if (marching) {
        m.marchTimer = (m.marchTimer || 0) - dt;
        if (!m.marchGoal || m.marchTimer <= 0) {
          marchGoal(m, player, marchObjective, colliders);
          m.marchTimer = 0.18;
        }
        goal.copy(m.marchGoal);
      } else if ((m.role === 'sniper' || m.role === 'heavy') && targetEnemy && this.order !== 'ATTACK') {
        // Siroj (PKP pulemyotchi) dushmanni bostirib turish uchun qanotdagi mustahkam pozitsiya / panani egallaydi!
        if (!m.overwatchPos || m.overwatchTimer <= 0 || m.overwatchPos.distanceTo(player.pos) > 22) {
          const rightX = Math.cos(player.yaw);
          const rightZ = -Math.sin(player.yaw);
          const fwdX = -Math.sin(player.yaw);
          const fwdZ = -Math.cos(player.yaw);
          let bestOw = null;
          let bestScore = -999;
          for (const side of [4.6, -4.6, 6.2, -6.2]) {
            const cx = player.pos.x + rightX * side + fwdX * (-1.8);
            const cz = player.pos.z + rightZ * side + fwdZ * (-1.8);
            const cy = getTerrainHeight(cx, cz);
            // Yaqin atrofda pana (cover) bo'lsa qo'shimcha ball!
            let coverBonus = 0;
            for (let ci = 0; ci < colliders.length; ci++) {
              const b = colliders[ci];
              if (!b || b.noSolid || b.broken) continue;
              const bx = (b.minx + b.maxx) * 0.5;
              const bz = (b.minz + b.maxz) * 0.5;
              if (Math.hypot(cx - bx, cz - bz) < 3.6) { coverBonus = 2.5; break; }
            }
            const score = cy + coverBonus;
            if (score > bestScore) {
              bestScore = score;
              bestOw = new THREE.Vector3(cx, cy, cz);
            }
          }
          m.overwatchPos = bestOw || m.pos.clone();
          m.overwatchTimer = 5.0;
        }
        goal.copy(m.overwatchPos);
      } else {
        const rightX = Math.cos(player.yaw);
        const rightZ = -Math.sin(player.yaw);
        const fwdX = -Math.sin(player.yaw);
        const fwdZ = -Math.cos(player.yaw);

        let lat = m.offset.x;
        let fwd = m.offset.z;
        if (m.id === 'ali' && targetEnemy) {
          // Kapitan Ali jang paytida mustaqil taktik qanot almashib oldinda boshqaradi
          lat = m.offset.x + Math.sin(m.flankPhase) * 2.2;
          fwd = this.order === 'COVER' ? -1.8 : 5.2;
        } else if (this.order === 'ATTACK' && targetEnemy) {
          fwd = m.role === 'sniper' ? 1.5 : 6.8 + (m.role === 'assault' ? 2.2 : 0);
        } else if (this.order === 'COVER') {
          fwd = -2.4;
          lat *= 0.85;
        }
        goal.set(
          player.pos.x + rightX * lat + fwdX * fwd,
          player.pos.y,
          player.pos.z + rightZ * lat + fwdZ * fwd
        );
      }

      const waypoint = steerAround(m, goal, colliders, dt);
      const gx = waypoint.x - m.pos.x;
      const gz = waypoint.z - m.pos.z;
      const gDist = Math.hypot(gx, gz);

      let moveX = 0, moveZ = 0, topSpd = 3.9;
      if (m.wounded) {
        m.crouched = true;
        topSpd = 0;
      } else if (m.recoverTimer > 0) {
        m.crouched = true;
      } else if (gDist > (waypoint === goal ? 1.35 : 0.35)) {
        moveX = gx / gDist;
        moveZ = gz / gDist;
        topSpd = gDist > 11 ? 5.3 : 3.9;
        m.crouched = this.stealthHoldFire && player.crouched;
      } else {
        if (m.role === 'sniper' && targetEnemy) {
          m.crouched = true; // Siroj snayper miltig'ida nishonga olganda tizzalab aniq otadi
        } else {
          m.crouched = this.stealthHoldFire ? true : (!!targetEnemy && Math.random() < 0.02 ? true : m.crouched && !!targetEnemy);
        }
      }

      // O'yinchi ko'zi oldini va o't ochish chizig'ini to'sib qolmaslik uchun aqlli chetlanish
      const toPlayerX = m.pos.x - player.pos.x;
      const toPlayerZ = m.pos.z - player.pos.z;
      const pDist = Math.hypot(toPlayerX, toPlayerZ);
      if (!m.wounded && pDist > 0.01 && !this.customTargets) {
        if (pDist < 1.75) {
          moveX += (toPlayerX / pDist) * 1.8;
          moveZ += (toPlayerZ / pDist) * 1.8;
        } else if (!marching && pDist < 4.5) {
          const pFwdX = -Math.sin(player.yaw);
          const pFwdZ = -Math.cos(player.yaw);
          const dotFwd = (toPlayerX * pFwdX + toPlayerZ * pFwdZ) / pDist;
          if (dotFwd > 0.86) {
            // O'yinchi stvoli to'g'risidan yon tomonga silliq chetga chiqish
            const sideSign = (toPlayerX * (-pFwdZ) + toPlayerZ * pFwdX) >= 0 ? 1 : -1;
            moveX += (-pFwdZ) * sideSign * 2.2;
            moveZ += pFwdX * sideSign * 2.2;
          }
        }
      }

      if (m.mind && m.pos.distanceToSquared(player.pos) < 49) topSpd *= m.mind.pace;
      m.vel.x += (moveX * topSpd - m.vel.x) * Math.min(1, dt * 5.8);
      m.vel.z += (moveZ * topSpd - m.vel.z) * Math.min(1, dt * 5.8);
      moveBody(m.pos, m.vel, dt, 0.35, 1.7, colliders, 24, !!this.customTargets || m.wounded);

      if (targetEnemy) {
        m.yaw = Math.atan2(-(targetEnemy.pos.x - m.pos.x), -(targetEnemy.pos.z - m.pos.z));
      } else if (Math.hypot(m.vel.x, m.vel.z) > 0.4) {
        m.yaw = Math.atan2(-m.vel.x, -m.vel.z);
      } else if (marching) {
        const dx = marchObjective.x - m.pos.x, dz = marchObjective.z - m.pos.z;
        if (Math.hypot(dx, dz) > 0.5) m.yaw = Math.atan2(-dx, -dz);
      } else {
        m.yaw = player.yaw;
      }

      // Dushmanga o't ochish (Siroj aniq SVD merganlik zarbasi, Ali taktik SR-3M burst!)
      m.fireCd -= dt;
      if (targetEnemy && !this.stealthHoldFire && m.recoverTimer <= 0 && m.reloadCd <= 0 && m.fireCd <= 0) {
        if (m.burstLeft <= 0) {
          m.burstLeft = m.role === 'sniper' ? 1 : m.role === 'heavy' ? 6 : 3;
        }
        this._allyShoot(m, targetEnemy, onAllyKilledEnemy, colliders);
        // Sirojning PKP pulemyoti dushmanni haqiqatdan bostiradi (suppression -> dushman panaga qochadi!)
        if (m.role === 'heavy' && targetEnemy.alive && !targetEnemy.isJuggernaut) {
          targetEnemy.suppressedTimer = Math.max(targetEnemy.suppressedTimer || 0, 1.85);
        }
        m.burstLeft--;
        m.roundsFired++;
        const magCap = m.role === 'sniper' ? 10 : m.role === 'heavy' ? 80 : 28;
        if (m.roundsFired >= magCap) {
          m.roundsFired = 0;
          m.reloadCd = m.role === 'heavy' ? 2.6 : 2.0;
        } else if (m.id === 'siroj' && !m.wounded && this.chatterCooldown <= 0 && Math.random() < 0.10) {
          this.chatterCooldown = 16;
          this.hud.showRadio("Siroj Po'latov", '"PKP bilan bostirib turaman, Tarpeda — qanotdan olg‘a silji!"', 3.6);
        } else if (m.id === 'ali' && !m.wounded && this.chatterCooldown <= 0 && Math.random() < 0.08) {
          this.chatterCooldown = 16;
          this.hud.showRadio('Kapitan Ali', '"OPER 707, qanotlardan siqib boringlar — to‘xtamang!"', 3.6);
        }
        if (m.role === 'sniper') {
          m.fireCd = m.burstLeft > 0 ? 0.38 : (1.45 + Math.random() * 0.65);
        } else if (m.role === 'heavy') {
          m.fireCd = m.burstLeft > 0 ? 0.095 : (m.wounded ? 1.5 : 0.72 + Math.random() * 0.65);
        } else {
          m.fireCd = m.burstLeft > 0 ? 0.11 : (m.wounded ? 1.6 : 0.75 + Math.random() * 0.85);
        }
      }

      const hSpd = Math.hypot(m.vel.x, m.vel.z);
      // Realistik insoniy qadam chastotasi (multfilmdek tez oyoq silkitish yo'q!)
      if (hSpd > 0.18) m.walkPhase += dt * Math.min(10.5, hSpd * 1.85);
      m.shootKick = Math.max(0, (m.shootKick || 0) - dt * 7.5);
      const activeSpk = String(this.hud.activeSpeaker || '').toUpperCase();
      const isTalking = this.hud.radioTimer > 0 && (
        (m.id === 'ali' && activeSpk.includes('ALI')) ||
        (m.id === 'siroj' && activeSpk.includes('SIROJ')) ||
        (m.id === 'temur' && activeSpk.includes('TEMUR'))
      );

      const allyAimPitch = targetEnemy
        ? THREE.MathUtils.clamp(
            Math.atan2((targetEnemy.pos.y + 1.25) - (m.pos.y + 1.38), Math.max(1.5, Math.hypot(targetEnemy.pos.x - m.pos.x, targetEnemy.pos.z - m.pos.z))),
            -0.55,
            0.55
          )
        : 0;

      ud.walker = m.nearViewer === false ? null : m.pos;
      ud.walkYaw = m.yaw;
      const look = Math.atan2(toPlayerX, toPlayerZ) - m.yaw;
      ud.lookYaw = !targetEnemy && pDist < 5 && hSpd < 0.7
        ? THREE.MathUtils.clamp(Math.atan2(Math.sin(look), Math.cos(look)), -0.72, 0.72) : null;
      updateSoldierAnimation(ud, {
        dt,
        speed: hSpd,
        walkPhase: m.walkPhase,
        crouched: m.crouched,
        aiming: !!targetEnemy || hSpd < 1.2,
        aimPitch: allyAimPitch,
        reloading: m.reloadCd > 0,
        shootKick: m.shootKick,
        talking: isTalking,
        idleSeed: idx * 1.7,
      });

      if (m.flashTimer > 0) {
        m.flashTimer -= dt;
        if (m.flashTimer <= 0) ud.flash.visible = false;
      }

      m.mesh.position.copy(m.pos);
      const rotDiff = ((m.yaw - m.mesh.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      m.mesh.rotation.y += rotDiff * Math.min(1, dt * 7.2);
    }
  }

  _allyShoot(m, enemy, onAllyKilledEnemy, colliders = null) {
    m.mesh.userData.flash.visible = true;
    m.flashTimer = 0.045;
    m.shootKick = 0.95;
    if (this.stealthHoldFire) sound.suppressedShot(m.pos, true);
    else if (m.role === 'sniper') sound.svdShot(m.pos, true);
    else if (m.role === 'heavy') sound.pkmShot(m.pos, true);
    else if (m.id === 'ali') (sound.sr3mShot ? sound.sr3mShot(m.pos, true) : sound.m4Shot(m.pos, true));
    else sound.ak74Shot(m.pos, true);

    const muzzle = new THREE.Vector3();
    const muzNode = m.mesh?.userData?.weapon?.userData?.muzzle;
    if (muzNode) {
      m.mesh.updateMatrixWorld(true);
      muzNode.getWorldPosition(muzzle);
    } else {
      muzzle.set(0.16, m.crouched ? 1.05 : 1.32, -0.85)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), m.yaw)
        .add(m.pos);
    }

    const spread = m.role === 'sniper' ? 0.16 : 0.48;
    const hitPos = new THREE.Vector3(
      enemy.pos.x + (Math.random() - 0.5) * spread,
      enemy.pos.y + (m.role === 'sniper' ? 1.38 : 1.18) + (Math.random() - 0.5) * (spread * 0.8),
      enemy.pos.z + (Math.random() - 0.5) * spread
    );

    const shotVec = hitPos.clone().sub(muzzle);
    const dist = Math.max(0.5, shotVec.length());
    shotVec.divideScalar(dist);

    if (colliders) {
      const bal = traceBallisticRay(muzzle, shotVec, dist - 0.25, colliders, { weaponPower: m.role === 'sniper' ? 3 : 2 });
      if (bal.blocked && bal.stopPoint) {
        this.particles.spawnTracer(muzzle, bal.stopPoint, m.role === 'sniper' ? 0xffe599 : 0x9eff66, m.role === 'sniper' ? 320 : 225, 0.03);
        this.particles.spawnImpact(bal.stopPoint, bal.stopTag || 'rock');
        return;
      }
    }

    const trColor = m.role === 'sniper' ? 0xffe599 : 0x9eff66;
    const trSpeed = m.role === 'sniper' ? 320 : 225;
    this.particles.spawnTracer(muzzle, hitPos, trColor, trSpeed, m.role === 'sniper' ? 0.036 : 0.030);

    const hitChance = m.role === 'sniper' ? 0.68 : 0.40;
    const dmg = m.role === 'sniper' ? 52 : 18;
    if (Math.random() < hitChance) {
      const killed = enemy.takeDamage(dmg, shotVec, m.role === 'sniper' ? 'thorax' : 'thorax', m.role === 'sniper' ? 3.2 : 2.0);
      this.particles.spawnBlood(hitPos, m.role === 'sniper');
      if (killed) {
        if (m.id === 'siroj' && this.chatterCooldown <= 0 && Math.random() < 0.35) {
          this.chatterCooldown = 11;
          this.hud.showRadio("Siroj Po'latov", '"Nishon olindi. Yana kim bor?"', 2.8);
        }
        onAllyKilledEnemy?.(enemy);
      }
    }
  }

  dispose() {
    if (this._timers) {
      for (const t of this._timers) clearTimeout(t);
      this._timers = [];
    }
    for (const m of this.members) {
      this.scene.remove(m.mesh);
      recycleSoldier(m.mesh);
    }
    this.members = [];
    this.customTargets = null;
  }
}
