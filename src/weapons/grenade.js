import * as THREE from 'three';
import { assets } from '../engine/assets.js';
import { getTerrainHeight, getCanyonCenterX, getCanyonHalfWidth, getActiveTerrainConfig, raycastWorld } from '../engine/physics.js';
import { sound } from '../audio/sound.js';

const _prev = new THREE.Vector3();
const _stepDir = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _smokePos = new THREE.Vector3();
const _smokeVel = new THREE.Vector3();

/**
 * WALERON — F-1 Qo'l Granatasi ('G') va RPG-7 PG-7V Reaktiv Raketa Fizikasi:
 *  - MUHIM TUZATISH: Three.js da `Object3D.lookAt(target)` mahalliy `+Z` o'qini targetga qaratadi!
 *    Shuning uchun PG-7V jangovar kallagi `+Z` (oldinga), stabilizator qanotchalari va reaktiv alanga `-Z` (orqaga)
 *    joylashtirildi — raketa hech qachon teskari uchmaydi!
 *  - Ikki bosqichli reaktiv tezlanish (44 m/s start -> 90 m/s), tutun va cho'g' izi, stvol backblast tutuni.
 *  - Zirhli texnika (BTR/Tank), dushman askarlari, binolar/qoyalar va relyef bilan aniq to'qnashuv.
 *  - Har bir raketa uchun alohida PointLight yaratilmaydi (FPS tushmasligi uchun umumiy bitta chiroq ishlatiladi).
 */
export class GrenadeSystem {
  constructor(scene, particles) {
    this.scene = scene;
    this.particles = particles;
    this.active = [];
    this.rockets = [];
    this.smokeClouds = [];
    this.rocketMeshPool = [];
    this.count = 3;
    this.flashCount = 2;
    this.smokeCount = 2;
    this.flashGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.15, 12);
    this.flashBandGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.023, 12);
    this.flashMat = new THREE.MeshStandardMaterial({ color: 0x363e46, metalness: 0.65, roughness: 0.44 });
    this.bandMat = new THREE.MeshStandardMaterial({ color: 0xe4c465, metalness: 0.32, roughness: 0.46 });
    this.flashLight = new THREE.PointLight(0xe2edff, 0, 16);
    this.scene.add(this.flashLight);

    this.bodyGeo = new THREE.DodecahedronGeometry(0.075, 0);
    this.bodyMat = new THREE.MeshStandardMaterial({ color: 0x3b4d2b, roughness: 0.62, metalness: 0.32 });

    // PG-7V jangovar raketa umumiy geometriya va materiallari (Pooled / Shared — 0 GC!)
    this.warheadMat = new THREE.MeshStandardMaterial({ color: 0x435b34, roughness: 0.48, metalness: 0.32 });
    this.steelMat = new THREE.MeshStandardMaterial({ color: 0x262b32, roughness: 0.38, metalness: 0.78 });
    this.flameOuterMat = new THREE.MeshBasicMaterial({
      color: 0xff8a1f,
      transparent: true,
      opacity: 0.90,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.flameCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfff3c4,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // +Z oldinga qaragan PG-7V geometriyasi
    this.noseTipGeo = new THREE.ConeGeometry(0.056, 0.22, 12);
    this.noseTipGeo.rotateX(Math.PI / 2); // uchi +Z ga qaraydi!
    this.noseBackGeo = new THREE.CylinderGeometry(0.056, 0.022, 0.16, 12);
    this.noseBackGeo.rotateX(Math.PI / 2);
    this.motorTubeGeo = new THREE.CylinderGeometry(0.020, 0.022, 0.34, 10);
    this.motorTubeGeo.rotateX(Math.PI / 2);
    this.finGeo = new THREE.BoxGeometry(0.15, 0.006, 0.10);
    this.jetOuterGeo = new THREE.ConeGeometry(0.052, 0.34, 8);
    this.jetOuterGeo.rotateX(-Math.PI / 2); // alanga dumi -Z (orqaga) cho'ziladi!
    this.jetCoreGeo = new THREE.ConeGeometry(0.026, 0.18, 8);
    this.jetCoreGeo.rotateX(-Math.PI / 2);

    // Barcha raketalar uchun yagona dinamik yoritgich (ko'p chiroqdan FPS qotishini oldini oladi)
    this.rocketLight = new THREE.PointLight(0xff8c2b, 0, 15);
    this.scene.add(this.rocketLight);
  }

  attachViewModel(weapons) {
    this.throwRig = new THREE.Group();
    this.throwHand = new THREE.Group();
    const sleeve = weapons.rArm.clone();
    sleeve.position.set(0, -0.09, 0.23);
    sleeve.rotation.x = 0.3;
    const glove = weapons.rHand.clone();
    glove.position.set(0, 0, 0.03);
    this.throwHand.add(sleeve, glove);
    this.throwRig.add(this.throwHand);
    this.held = { frag: this.buildBody('frag'), flash: this.buildBody('flash'), smoke: this.buildBody('smoke') };
    for (const mesh of Object.values(this.held)) {
      mesh.position.set(0.006, 0.047, -0.026);
      mesh.rotation.z = -0.28;
      this.throwHand.add(mesh);
    }
    this.throwRig.visible = false;
    weapons.vmScene.add(this.throwRig);
  }

  buildBody(kind) {
    const mesh = new THREE.Group();
    if (kind === 'flash' || kind === 'smoke') {
      mesh.add(new THREE.Mesh(this.flashGeo, kind === 'smoke' ? this.steelMat : this.flashMat));
      for (const y of [-0.054, 0.054]) {
        const band = new THREE.Mesh(this.flashBandGeo, this.bandMat);
        band.position.y = y;
        mesh.add(band);
      }
    } else {
      mesh.add(new THREE.Mesh(this.bodyGeo, this.bodyMat));
    }
    return mesh;
  }

  beginThrow(kind) {
    const avail = kind === 'flash' ? this.flashCount : kind === 'smoke' ? this.smokeCount : this.count;
    if (this.pendingThrow || avail <= 0) return;
    this.pendingThrow = { kind, elapsed: 0 };
    sound.grenadePin();
  }

  updateThrow(dt, origin, dir, colliders) {
    const pending = this.pendingThrow;
    if (!pending) return false;
    const previous = pending.elapsed;
    const time = pending.elapsed += dt;
    const release = 0.28;
    if (previous < release && time >= release) {
      this.throwGrenade(origin, dir, pending.kind, colliders);
    }
    if (this.throwRig) {
      this.throwRig.visible = time < 0.48;
      const lift = THREE.MathUtils.smoothstep(time, 0, 0.15);
      const sweep = THREE.MathUtils.smoothstep(time, 0.15, 0.34);
      const lower = THREE.MathUtils.smoothstep(time, 0.33, 0.48);
      this.throwHand.position.set(0.32 - 0.22 * sweep, -0.54 + 0.57 * lift - 0.58 * lower, -0.57 - 0.57 * sweep);
      this.throwHand.rotation.set(-0.7 * lift + 1.6 * sweep, -0.2, -0.52 + 0.6 * sweep);
      for (const [kind, mesh] of Object.entries(this.held)) mesh.visible = kind === pending.kind && time < release;
    }
    if (time >= 0.48) this.pendingThrow = null;
    return true;
  }

  reset(count = 3, flashCount = 2, smokeCount = 2) {
    for (const g of this.active) this.scene.remove(g.mesh);
    for (const r of this.rockets) {
      this.scene.remove(r.mesh);
      this.rocketMeshPool.push(r.mesh);
    }
    this.active = [];
    this.rockets = [];
    this.smokeClouds = [];
    this.count = count;
    this.flashCount = flashCount;
    this.smokeCount = smokeCount;
    this.pendingThrow = null;
    this.flashLight.intensity = 0;
    if (this.throwRig) this.throwRig.visible = false;
    this.rocketLight.intensity = 0;
  }

  throwGrenade(origin, dir, kind, colliders) {
    const inventory = kind === 'flash' ? 'flashCount' : kind === 'smoke' ? 'smokeCount' : 'count';
    if (this[inventory] <= 0) return;
    this[inventory]--;

    const mesh = this.buildBody(kind);
    if (kind === 'frag') {
      const fallback = mesh.children[0];
      assets.attachWhenReady('proj_f1_grenade', { mode: 'character', targetHeight: 0.145, rotY: 0 }, (glb) => {
        fallback.visible = false;
        glb.position.y = -0.072;
        mesh.add(glb);
      });
    }
    const nearWall = colliders && raycastWorld(origin, dir, 0.6, colliders, false);
    mesh.position.copy(origin).addScaledVector(dir, nearWall ? 0 : 0.42);
    this.scene.add(mesh);
    const vel = dir.clone().multiplyScalar(19);
    vel.y += 4.2;
    this.active.push({ mesh, kind, vel, fuse: kind === 'flash' ? 1.6 : 2.5, fromEnemy: false });
  }

  /** Dushman AI tomonidan haqiqiy ballistik yoy bo'ylab qo'l granatasi (frag) yoki tutun (smoke) otish */
  throwEnemyGrenade(origin, targetPos, kind = 'frag', colliders = null) {
    const mesh = this.buildBody(kind);
    if (kind === 'frag') {
      const fallback = mesh.children[0];
      assets.attachWhenReady('proj_f1_grenade', { mode: 'character', targetHeight: 0.145, rotY: 0 }, (glb) => {
        fallback.visible = false;
        glb.position.y = -0.072;
        mesh.add(glb);
      });
    }
    const dx = targetPos.x - origin.x;
    const dz = targetPos.z - origin.z;
    const dy = (targetPos.y + 0.3) - origin.y;
    const hDist = Math.max(2.5, Math.hypot(dx, dz));
    const flightT = THREE.MathUtils.clamp(hDist / 15.5, 0.65, 1.55);
    const vx = (dx / flightT) + (Math.random() - 0.5) * 1.4;
    const vz = (dz / flightT) + (Math.random() - 0.5) * 1.4;
    const vy = (dy + 0.5 * 20 * flightT * flightT) / flightT;
    const vel = new THREE.Vector3(vx, THREE.MathUtils.clamp(vy, 5.2, 14.5), vz);
    const dir = vel.clone().normalize();
    const nearWall = colliders && raycastWorld(origin, dir, 0.55, colliders, false);
    mesh.position.copy(origin).addScaledVector(dir, nearWall ? 0.05 : 0.45);
    this.scene.add(mesh);
    sound.grenadePin?.();
    this.active.push({
      mesh,
      kind,
      vel,
      fuse: kind === 'smoke' ? 1.55 : 2.85,
      fromEnemy: true,
    });
  }

  /** Eng yaqin tirik (portlamagan) frag granatasini qaytaradi (HUD xavf indikatori va qaytarib otish uchun) */
  getNearestLiveFrag(pos, maxDist = 11.5) {
    let best = null;
    let bestDist = maxDist;
    for (let i = 0; i < this.active.length; i++) {
      const g = this.active[i];
      if (!g || g.kind !== 'frag' || g.fuse <= 0) continue;
      const d = g.mesh.position.distanceTo(pos);
      if (d < bestDist) {
        bestDist = d;
        best = { grenade: g, dist: d, pos: g.mesh.position };
      }
    }
    return best;
  }

  /** Call of Duty Throwback: oyoq ostidagi granatani olib dushman tomonga qaytarib otish! */
  tryThrowbackGrenade(playerPos, aimDir, colliders = null, maxDist = 2.95) {
    const found = this.getNearestLiveFrag(playerPos, maxDist);
    if (!found) return false;
    const g = found.grenade;
    g.fromEnemy = false;
    g.thrownBack = true;
    g.fuse = Math.max(1.35, Math.min(2.15, g.fuse + 0.55));
    const dir = aimDir.clone().normalize();
    const nearWall = colliders && raycastWorld(playerPos, dir, 0.7, colliders, false);
    g.mesh.position.set(playerPos.x, playerPos.y + 1.45, playerPos.z)
      .addScaledVector(dir, nearWall ? 0.1 : 0.55);
    g.vel.copy(dir).multiplyScalar(21.5);
    g.vel.y += 4.6;
    sound.weaponPickup?.();
    sound.grenadePin?.();
    return true;
  }

  /** Tutun buluti (smoke) ikki nuqta orasidagi ko'rish chizig'ini to'sayotganini tekshiradi */
  isLineBlockedBySmoke(a, b) {
    if (!this.smokeClouds || this.smokeClouds.length === 0) return false;
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const lenSq = abx * abx + abz * abz;
    if (lenSq < 0.01) return false;
    for (let i = 0; i < this.smokeClouds.length; i++) {
      const sc = this.smokeClouds[i];
      if (sc.life <= 0.6) continue;
      const t = THREE.MathUtils.clamp(((sc.pos.x - a.x) * abx + (sc.pos.z - a.z) * abz) / lenSq, 0, 1);
      const cx = a.x + abx * t;
      const cz = a.z + abz * t;
      const distSq = (cx - sc.pos.x) ** 2 + (cz - sc.pos.z) ** 2;
      if (distSq < 4.6 * 4.6) return true;
    }
    return false;
  }

  _buildPG7VRocketMesh() {
    const g = new THREE.Group();

    const noseTip = new THREE.Mesh(this.noseTipGeo, this.warheadMat);
    noseTip.position.z = 0.28; // +Z = old (uchish yo'nalishi)
    const noseBack = new THREE.Mesh(this.noseBackGeo, this.warheadMat);
    noseBack.position.z = 0.09;
    const motor = new THREE.Mesh(this.motorTubeGeo, this.steelMat);
    motor.position.z = -0.16;

    const fin1 = new THREE.Mesh(this.finGeo, this.steelMat);
    fin1.position.z = -0.30;
    const fin2 = new THREE.Mesh(this.finGeo, this.steelMat);
    fin2.rotation.z = Math.PI / 2;
    fin2.position.z = -0.30;

    const jetOuter = new THREE.Mesh(this.jetOuterGeo, this.flameOuterMat);
    jetOuter.position.z = -0.50;
    const jetCore = new THREE.Mesh(this.jetCoreGeo, this.flameCoreMat);
    jetCore.position.z = -0.42;

    g.add(noseTip, noseBack, motor, fin1, fin2, jetOuter, jetCore);
    g.userData = { jetOuter, jetCore };
    return g;
  }

  /** RPG-7 PG-7V reaktiv granatasini stvoldan to'g'ri yo'nalishda uchirish */
  launchRocket(origin, dir) {
    const cleanDir = dir.clone().normalize();
    const mesh = this.rocketMeshPool.pop() || this._buildPG7VRocketMesh();

    const startPos = origin.clone().addScaledVector(cleanDir, 0.55);
    mesh.position.copy(startPos);
    _lookTarget.copy(startPos).add(cleanDir);
    mesh.lookAt(_lookTarget);
    this.scene.add(mesh);

    // Stvoldan chiqishda reaktiv tutun va uchqun (Muzzle Backblast)
    if (this.particles) {
      for (let i = 0; i < 7; i++) {
        this.particles.spawnOne({
          pos: startPos,
          vel: new THREE.Vector3(
            cleanDir.x * 4 + (Math.random() - 0.5) * 3.2,
            (Math.random() - 0.5) * 2.4 + 0.6,
            cleanDir.z * 4 + (Math.random() - 0.5) * 3.2
          ),
          life: 0.42 + Math.random() * 0.25,
          size: 0.18,
          grow: 2.6,
          grav: -0.4,
          color: i < 2 ? 0xffa94d : 0x7a828c,
        });
      }
    }

    this.rockets.push({
      mesh,
      dir: cleanDir.clone(),
      vel: cleanDir.multiplyScalar(46), // Start tezligi 46 m/s -> 0.25s ichida 90 m/s gacha reaktiv tezlanadi!
      age: 0,
      life: 4.2,
      smokeAcc: 0,
    });
  }

  _detonateRocket(idx, pos, onDetonate) {
    const r = this.rockets[idx];
    this.scene.remove(r.mesh);
    this.rocketMeshPool.push(r.mesh);
    this.rockets.splice(idx, 1);
    if (this.rockets.length === 0) this.rocketLight.intensity = 0;
    this.particles.spawnExplosion(pos, 1.95, 'rpg');
    sound.explosion(pos);
    onDetonate?.(pos, 12.0, 260, 'rocket');
  }

  update(dt, onDetonate, colliders = null, enemies = null, vehicles = null, onFlash = null) {
    this.flashLight.intensity *= Math.exp(-dt * 27);
    const terrainCfg = getActiveTerrainConfig();

    // 1. Qo'l granatalari
    for (let i = this.active.length - 1; i >= 0; i--) {
      const g = this.active[i];
      g.fuse -= dt;

      _prev.copy(g.mesh.position);
      g.vel.y -= 20 * dt;
      const stepDist = g.vel.length() * dt;
      let moveTime = dt;
      if (colliders && stepDist > 0.001) {
        _stepDir.copy(g.vel).normalize();
        const wHit = raycastWorld(_prev, _stepDir, stepDist, colliders, false);
        if (wHit && wHit.tag !== 'ground') {
          const box = wHit.collider;
          const point = wHit.point;
          const dx = Math.min(Math.abs(point.x - box.minx), Math.abs(point.x - box.maxx));
          const dy = Math.min(Math.abs(point.y - box.miny), Math.abs(point.y - box.maxy));
          const dz = Math.min(Math.abs(point.z - box.minz), Math.abs(point.z - box.maxz));
          const axis = dx <= dy && dx <= dz ? 'x' : dy <= dz ? 'y' : 'z';
          g.vel.multiplyScalar(0.82);
          g.vel[axis] *= -0.5;
          g.mesh.position.copy(point).addScaledVector(_stepDir, -Math.min(0.025, wHit.t));
          moveTime = dt * Math.max(0, 1 - wHit.t / stepDist);
          sound.grenadeBounce(point);
        }
      }

      g.mesh.position.addScaledVector(g.vel, moveTime);
      g.mesh.rotation.x += dt * 8;
      g.mesh.rotation.z += dt * 6;

      const p = g.mesh.position;
      if (!terrainCfg.freeBounds) {
        const cx = getCanyonCenterX(p.z);
        const hw = getCanyonHalfWidth(p.z) - 0.2;
        if (p.x < cx - hw || p.x > cx + hw) {
          p.x = Math.max(cx - hw, Math.min(cx + hw, p.x));
          g.vel.x *= -0.45;
        }
      }

      const gy = getTerrainHeight(p.x, p.z) + 0.08;
      if (p.y < gy) {
        p.y = gy;
        if (Math.abs(g.vel.y) > 2.2) sound.grenadeBounce(p);
        g.vel.y = Math.abs(g.vel.y) * 0.36;
        g.vel.x *= 0.62;
        g.vel.z *= 0.62;
      }

      if (g.fuse <= 0) {
        const pos = p.clone();
        this.scene.remove(g.mesh);
        this.active.splice(i, 1);
        if (g.kind === 'flash') {
          this.flashLight.position.copy(pos).y += 0.25;
          this.flashLight.intensity = 145;
          this.particles.spawnBlastPuff(pos, _smokeVel.set(0, 0.8, 0), 0.16, 0.95, 1.7, 0xe5efff, 0.92, true);
          this.particles.spawnBlastPuff(pos, _smokeVel.set(0, 0.6, 0), 0.95, 0.45, 1.9, 0xa8b4be, 0.48);
          sound.flashBurst(pos);
          onFlash?.(pos);
        } else if (g.kind === 'smoke') {
          this.smokeClouds.push({ pos, life: 14.0, emitAcc: 0 });
          sound.grenadeBounce?.(pos);
          for (let s = 0; s < 10; s++) {
            _smokeVel.set((Math.random() - 0.5) * 3.2, 0.8 + Math.random() * 1.4, (Math.random() - 0.5) * 3.2);
            this.particles.spawnBlastPuff(pos, _smokeVel, 2.2, 1.4, 3.6, 0xb8c0c8, 0.68);
          }
        } else {
          this.particles.spawnExplosion(pos, 1.15, 'grenade');
          sound.explosion(pos);
          onDetonate?.(pos, 9.8, 165, g.thrownBack ? 'throwback' : (g.fromEnemy ? 'enemy_frag' : 'frag'));
        }
      }
    }

    // 1B. Tutun granatasi bulutlari (14s davomida qalin tutun chiqaradi)
    for (let i = this.smokeClouds.length - 1; i >= 0; i--) {
      const sc = this.smokeClouds[i];
      sc.life -= dt;
      sc.emitAcc += dt;
      while (sc.emitAcc >= 0.18) {
        sc.emitAcc -= 0.18;
        _smokePos.copy(sc.pos).add(new THREE.Vector3((Math.random() - 0.5) * 2.8, Math.random() * 0.8, (Math.random() - 0.5) * 2.8));
        _smokeVel.set((Math.random() - 0.5) * 0.9, 0.45 + Math.random() * 0.55, (Math.random() - 0.5) * 0.9);
        this.particles.spawnBlastPuff(_smokePos, _smokeVel, 2.5, 1.6, 3.8, 0xc2c9d0, 0.55);
      }
      if (sc.life <= 0) this.smokeClouds.splice(i, 1);
    }

    // 2. RPG-7 PG-7V reaktiv raketalari
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.age += dt;
      r.life -= dt;

      // Dastlabki 0.28s da haqiqiy reaktiv dvigatel tezlanishi (sustainer boost), keyin yengil gravitatsiya
      if (r.age < 0.28) {
        r.vel.addScaledVector(r.dir, 155 * dt);
      }
      r.vel.y -= 2.8 * dt;

      _prev.copy(r.mesh.position);
      const spd = r.vel.length();
      const stepDist = spd * dt;
      _stepDir.copy(r.vel).divideScalar(Math.max(0.001, spd));

      let bestT = Infinity;
      let hitPos = null;

      // A) Dunyo to'siqlari (binolar, beton devorlar, qoyalar)
      if (colliders) {
        const wHit = raycastWorld(_prev, _stepDir, stepDist + 0.30, colliders, false);
        if (wHit && wHit.t < bestT) {
          bestT = wHit.t;
          hitPos = wHit.point.clone();
        }
      }

      // B) Zirhli texnika (BTR-80 / T-72) bilan to'g'ridan-to'g'ri to'qnashuv!
      if (vehicles?.raycastEnemyVehicle) {
        const vHit = vehicles.raycastEnemyVehicle(_prev, _stepDir, stepDist + 0.65);
        if (vHit && vHit.t < bestT) {
          bestT = vHit.t;
          hitPos = vHit.point.clone();
        }
      }

      // C) Dushman askarlari
      if (enemies) {
        for (let ei = 0; ei < enemies.length; ei++) {
          const e = enemies[ei];
          if (!e || !e.alive || e.disposed) continue;
          const eHit = e.raycastHit(_prev, _stepDir, stepDist + 0.55);
          if (eHit && eHit.t < bestT) {
            bestT = eHit.t;
            hitPos = _prev.clone().addScaledVector(_stepDir, eHit.t);
          }
        }
      }

      r.mesh.position.addScaledVector(r.vel, dt);
      _lookTarget.copy(r.mesh.position).add(_stepDir);
      r.mesh.lookAt(_lookTarget);
      r.mesh.rotateZ(dt * 18); // Stabilizator parraklari aylanishi

      // Reaktiv alanga pulsatsiyasi
      const ud = r.mesh.userData;
      if (ud?.jetOuter) {
        const flicker = 0.85 + Math.random() * 0.35;
        ud.jetOuter.scale.set(1, 1, flicker);
        ud.jetCore.scale.set(1, 1, flicker);
      }

      const p = r.mesh.position;
      const gy = getTerrainHeight(p.x, p.z) + 0.08;
      if (!hitPos && p.y <= gy) {
        hitPos = new THREE.Vector3(p.x, gy, p.z);
      }

      // Emit the trail along the segment traveled in this frame.
      r.smokeAcc += dt;
      const interval = 0.025;
      while (r.smokeAcc >= interval) {
        r.smokeAcc -= interval;
        const fraction = Math.max(0, 1 - r.smokeAcc / dt);
        _smokePos.copy(_prev).lerp(hitPos || p, fraction).addScaledVector(_stepDir, -0.24);
        _smokeVel.set((Math.random() - 0.5) * 0.5, 0.38 + Math.random() * 0.32, (Math.random() - 0.5) * 0.5);
        this.particles.spawnBlastPuff(_smokePos, _smokeVel, 0.58, 0.24, 2.1, 0x92949a, 0.47);
      }

      if (i === 0) {
        this.rocketLight.position.copy(p).addScaledVector(_stepDir, -0.35);
        this.rocketLight.intensity = 7.5;
      }

      if (hitPos || r.life <= 0) {
        this._detonateRocket(i, hitPos || p.clone(), onDetonate);
      }
    }
  }
}
