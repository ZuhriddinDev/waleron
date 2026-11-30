import * as THREE from 'three';

const tracerAxis = new THREE.Vector3(0, 0, 1);
import { getTerrainHeight } from './physics.js';

const decalForward = new THREE.Vector3(0, 0, 1);
const impactNormal = new THREE.Vector3();

/**
 * Yuqori samaradorlikdagi (60 FPS) Instanced zarrachalar va o'q trasserlari tizimi.
 */
export class ParticleSystem {
  constructor(scene, maxParticles = 450) {
    this.scene = scene;
    this.max = maxParticles;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
    this.mesh = new THREE.InstancedMesh(geo, mat, maxParticles);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);

    this.items = Array.from({ length: maxParticles }, () => ({
      alive: false, wasZeroed: false, life: 0, maxLife: 1,
      pos: new THREE.Vector3(), vel: new THREE.Vector3(),
      size: 0.05, grow: 0, grav: 0,
      color: new THREE.Color(1, 1, 1),
    }));
    this.cursor = 0;
    this.colorsChanged = false;
    this.dummy = new THREE.Object3D();

    // Tezkor o'q trasserlari (AK-74 sariq-olovrang, dushman qizil-olovrang)
    this.tracers = [];
    const tGeo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 48; i++) {
      const m = new THREE.Mesh(
        tGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffd27a,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      m.visible = false;
      m.frustumCulled = false;
      scene.add(m);
      this.tracers.push({
        mesh: m, life: 0, from: new THREE.Vector3(), dir: new THREE.Vector3(),
        dist: 0, head: 0, speed: 210, len: 3.4, width: 0.032,
      });
    }

    // Portlash va o'q chaqnashi uchun dinamik chiroq
    this.flashLight = new THREE.PointLight(0xff9933, 0, 26);
    scene.add(this.flashLight);
    this.flashTimer = 0;
    this.effectsMul = 1.0;

    // 3D Mis Gilza (Shell Ejection) hovuzi — otish paytida quroldan otilib chiquvchi patron gilzalari!
    this.casings = [];
    const casingGeo = new THREE.CylinderGeometry(0.006, 0.0065, 0.038, 6);
    casingGeo.rotateX(Math.PI / 2);
    const casingMat = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.88, roughness: 0.26 });
    for (let i = 0; i < 28; i++) {
      const cm = new THREE.Mesh(casingGeo, casingMat);
      cm.visible = false;
      cm.frustumCulled = false;
      scene.add(cm);
      this.casings.push({
        mesh: cm,
        life: 0,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
        bounced: false,
      });
    }
    this._casingCursor = 0;

    // 60 ta qayta ishlatiluvchi (Pooled) o'q teshigi/kuyish izlari (Bullet Impact Decals)
    this.decals = [];
    const decalGeo = new THREE.SphereGeometry(0.055, 6, 6);
    decalGeo.scale(1.0, 1.0, 0.35);
    for (let i = 0; i < 60; i++) {
      const dm = new THREE.Mesh(
        decalGeo,
        new THREE.MeshBasicMaterial({ color: 0x111317, transparent: true, opacity: 0.78, depthWrite: false })
      );
      dm.visible = false;
      scene.add(dm);
      this.decals.push({ mesh: dm, life: 0 });
    }
    this._decalCursor = 0;

    // 6 ta kengayuvchi portlash zarba to'lqini halqasi (Explosion Shockwave Rings)
    this.shockwaves = [];
    const ringGeo = new THREE.RingGeometry(0.45, 0.85, 24);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const rm = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffd7a1,
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      rm.visible = false;
      scene.add(rm);
      this.shockwaves.push({ mesh: rm, life: 0, maxLife: 0.42, maxScale: 8 });
    }
    this._shockCursor = 0;
  }

  setEffectsQuality(q = 'HIGH') {
    const map = { LOW: 0.45, MEDIUM: 0.75, HIGH: 1.0, ULTRA: 1.35 };
    this.effectsMul = map[q] ?? 1.0;
  }

  spawnShellCasing(origin, rightVec, upVec) {
    if (this.effectsMul <= 0.5) return;
    const c = this.casings[this._casingCursor];
    this._casingCursor = (this._casingCursor + 1) % this.casings.length;
    c.life = 1.6;
    c.bounced = false;
    c.pos.copy(origin);
    c.vel.copy(rightVec).multiplyScalar(2.2 + Math.random() * 1.1)
      .addScaledVector(upVec, 1.4 + Math.random() * 0.8);
    c.rotVel.set(14 + Math.random() * 12, 10 + Math.random() * 14, 16 + Math.random() * 12);
    c.mesh.position.copy(c.pos);
    c.mesh.visible = true;
  }

  spawnOne(opts) {
    const index = this.cursor;
    const p = this.items[index];
    this.cursor = (this.cursor + 1) % this.max;
    p.alive = true;
    p.wasZeroed = false;
    p.pos.copy(opts.pos);
    p.vel.copy(opts.vel);
    p.life = p.maxLife = opts.life || 0.5;
    p.size = opts.size || 0.05;
    p.grow = opts.grow || 0;
    p.grav = opts.grav ?? 12;
    p.color.setHex(opts.color ?? 0xffcc66);
    this.mesh.setColorAt(index, p.color);
    this.colorsChanged = true;
  }

  spawnTracer(from, to, color = 0xffd478, speed = 220, width = 0.034) {
    const t = this.tracers.find((x) => x.life <= 0) || this.tracers[0];
    const dist = from.distanceTo(to);
    if (dist < 0.4) return;
    t.from.copy(from);
    t.dir.subVectors(to, from).normalize();
    t.dist = dist;
    t.head = Math.min(dist, 1.4);
    t.speed = speed;
    t.len = Math.min(dist, 5.2);
    t.width = Math.max(0.032, width);
    t.life = dist / speed + 0.065;
    t.mesh.material.color.setHex(color);
    t.mesh.position.copy(from).addScaledVector(t.dir, t.head * 0.5);
    t.mesh.quaternion.setFromUnitVectors(tracerAxis, t.dir);
    t.mesh.scale.set(t.width, t.width, t.head);
    t.mesh.visible = true;
  }

  spawnMuzzleSmoke(pos, forwardDir) {
    if (this.effectsMul <= 0.5) return;
    this.spawnOne({
      pos,
      vel: new THREE.Vector3(
        forwardDir.x * 1.4 + (Math.random() - 0.5) * 0.4,
        0.45 + Math.random() * 0.35,
        forwardDir.z * 1.4 + (Math.random() - 0.5) * 0.4
      ),
      life: 0.36 + Math.random() * 0.22,
      size: 0.055,
      grow: 2.6,
      grav: -0.6,
      color: 0x8a929a,
    });
  }

  spawnImpact(pos, tag = 'rock', collider = null) {
    const isMetal = tag === 'metal' || tag === 'thick_metal' || tag === 'sheet_metal' || tag === 'barrel';
    const isGlass = tag === 'glass';
    const isWood = tag === 'wood';
    const isGround = tag === 'ground' || tag === 'dirt' || tag === 'sand';

    const sparkCol = isGlass ? 0xd8f3ff : isMetal ? 0xffc857 : isWood ? 0xa67c52 : (isGround ? 0x9c8b70 : 0xffe4b5);
    const dustCol = isGlass ? 0xe0f2fe : isWood ? 0x7c5834 : isGround ? 0x7a6c56 : 0x626a75;
    const sparkCnt = Math.max(2, Math.round((isMetal ? 13 : isGlass ? 12 : 7) * this.effectsMul));
    const dustCnt = Math.max(2, Math.round((isGlass ? 3 : 6) * this.effectsMul));

    // O'q tekkan nuqtada kuyish/teshik izi (Pooled Decal)
    if (!isGlass && this.decals.length > 0) {
      const dec = this.decals[this._decalCursor];
      this._decalCursor = (this._decalCursor + 1) % this.decals.length;
      dec.life = 14.0;
      impactNormal.set(0, 1, 0);
      if (collider) {
        const xFace = Math.abs(pos.x - collider.minx) < Math.abs(pos.x - collider.maxx) ? collider.minx : collider.maxx;
        const yFace = Math.abs(pos.y - collider.miny) < Math.abs(pos.y - collider.maxy) ? collider.miny : collider.maxy;
        const zFace = Math.abs(pos.z - collider.minz) < Math.abs(pos.z - collider.maxz) ? collider.minz : collider.maxz;
        const dx = Math.abs(pos.x - xFace);
        const dy = Math.abs(pos.y - yFace);
        const dz = Math.abs(pos.z - zFace);
        if (dx <= dy && dx <= dz) impactNormal.set(xFace === collider.minx ? -1 : 1, 0, 0);
        else if (dz <= dy) impactNormal.set(0, 0, zFace === collider.minz ? -1 : 1);
        else if (yFace === collider.miny) impactNormal.y = -1;
      }
      dec.mesh.position.copy(pos).addScaledVector(impactNormal, 0.005);
      dec.mesh.quaternion.setFromUnitVectors(decalForward, impactNormal);
      dec.mesh.scale.setScalar(isMetal ? 0.85 : 1.05 + Math.random() * 0.35);
      dec.mesh.material.color.setHex(isMetal ? 0x1d2026 : isWood ? 0x261a10 : 0x121417);
      dec.mesh.material.opacity = 0.82;
      dec.mesh.visible = true;
    }

    // Uchqun va sirt parchalari otilishi
    for (let i = 0; i < sparkCnt; i++) {
      this.spawnOne({
        pos,
        vel: new THREE.Vector3((Math.random() - 0.5) * 8.2, Math.random() * 5.6 + 1.2, (Math.random() - 0.5) * 8.2),
        life: 0.16 + Math.random() * 0.24,
        size: isMetal ? 0.028 : isGlass ? 0.042 : 0.036,
        grav: 15,
        color: sparkCol,
      });
    }
    // Kengayuvchi chang va tutun buluti
    for (let i = 0; i < dustCnt; i++) {
      this.spawnOne({
        pos,
        vel: new THREE.Vector3((Math.random() - 0.5) * 2.6, Math.random() * 2.0 + 0.45, (Math.random() - 0.5) * 2.6),
        life: 0.55 + Math.random() * 0.45,
        size: 0.11,
        grow: 2.3,
        grav: -0.45,
        color: dustCol,
      });
    }
  }

  spawnBlood(pos, head = false) {
    const count = head ? 12 : 7;
    for (let i = 0; i < count; i++) {
      this.spawnOne({
        pos,
        vel: new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 3 - 0.5, (Math.random() - 0.5) * 4),
        life: 0.32 + Math.random() * 0.3,
        size: head ? 0.055 : 0.042,
        grav: 13,
        color: 0x9e1118,
      });
    }
  }

  /**
   * 6 bosqichli harbiy portlash tizimi (granata = 1.15x, bochka = 1.35x, RPG/tank = 1.95x):
   *  1) Dastlabki ko'zni qamashtiruvchi chaqnash (Initial Flash)
   *  2) Kengayuvchi olov shari (Expanding Fireball)
   *  3) 3D Zarba to'lqini halqasi (Shockwave Ring)
   *  4) Otiluvchi cho'g' uchqunlar (Sparks) + qora tosh/metall parchalari (Debris)
   *  5) Yer changi halqasi (Ground Dust) + kuygan krater izi
   *  6) Yuqoriga ko'tariluvchi qora tutun ustuni (Smoke Plume)
   */
  spawnExplosion(pos, scale = 1, kind = 'grenade') {
    const isTank = kind === 'tank';
    const isApc = kind === 'apc';
    const isHeli = kind === 'heli';
    const power = isTank ? Math.max(scale, 2.75)
      : isHeli ? Math.max(scale, 2.55)
      : isApc ? Math.max(scale, 2.20)
      : kind === 'rpg' ? Math.max(scale, 1.85)
      : scale;

    const groundY = getTerrainHeight(pos.x, pos.z);
    const isMidAir = (pos.y - groundY) > 4.2;

    this.flashLight.position.set(pos.x, pos.y + 1.6, pos.z);
    this.flashLight.intensity = (isTank ? 95 : 68) * power;
    this.flashTimer = isTank ? 0.52 : 0.36;

    // 1. Kuygan yer izi (faqat yerga yaqin portlashlarda!)
    if (!isMidAir && this.decals.length > 0) {
      const dec = this.decals[this._decalCursor];
      this._decalCursor = (this._decalCursor + 1) % this.decals.length;
      dec.life = 22.0;
      dec.mesh.position.set(pos.x, groundY + 0.04, pos.z);
      dec.mesh.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI);
      dec.mesh.scale.setScalar(10.5 * power);
      dec.mesh.material.color.setHex(0x0c0e11);
      dec.mesh.material.opacity = 0.78;
      dec.mesh.visible = true;
    }

    // 2. 3D Zarba to'lqini halqasi (Shockwave Ring)
    if (this.shockwaves.length > 0) {
      const sw = this.shockwaves[this._shockCursor];
      this._shockCursor = (this._shockCursor + 1) % this.shockwaves.length;
      sw.life = sw.maxLife = 0.40 + power * 0.09;
      sw.maxScale = (isTank ? 11.5 : 8.5) * power;
      sw.mesh.position.set(pos.x, pos.y + 0.24, pos.z);
      sw.mesh.scale.setScalar(0.5);
      sw.mesh.material.opacity = 0.92;
      sw.mesh.visible = true;
    }

    // 3. Dastlabki oq-sariq chaqnash yadrosi
    for (let c = 0; c < (isTank ? 7 : 4); c++) {
      this.spawnOne({
        pos: new THREE.Vector3(pos.x, pos.y + 0.35, pos.z),
        vel: new THREE.Vector3((Math.random() - 0.5) * 4, (isTank ? 4.5 : 1.5) + Math.random() * 3, (Math.random() - 0.5) * 4),
        life: 0.14 + Math.random() * 0.08,
        size: (0.72 + Math.random() * 0.42) * power,
        grow: 2.4,
        grav: 0,
        color: 0xffffff,
      });
    }

    const fireCnt = Math.max(8, Math.round((isTank ? 38 : isHeli ? 34 : 28) * power * this.effectsMul));
    const sparkCnt = Math.max(6, Math.round((isApc || isTank ? 28 : 18) * power * this.effectsMul));
    const debrisCnt = Math.max(4, Math.round((isTank || isApc || isHeli ? 20 : 12) * power * this.effectsMul));
    const smokeCnt = Math.max(8, Math.round((isTank ? 32 : 24) * power * this.effectsMul));

    // 4. Kengayuvchi olov shari (Tankda boyekomplekt ustuni tik osmonga otiladi, Vertolyotda 360° havoda tarqaladi!)
    for (let i = 0; i < fireCnt; i++) {
      const vy = isTank
        ? (Math.random() * 16 * power * 0.55 + 3.5)
        : isMidAir
          ? ((Math.random() - 0.45) * 14 * power * 0.65)
          : (Math.random() * 10 * power + 1.8);
      this.spawnOne({
        pos,
        vel: new THREE.Vector3((Math.random() - 0.5) * 13 * power, vy, (Math.random() - 0.5) * 13 * power),
        life: 0.38 + Math.random() * 0.55,
        size: (0.30 + Math.random() * 0.40) * power,
        grow: 1.9,
        grav: isMidAir ? 1.5 : 3.5,
        color: i % 4 === 0 ? 0xfff3b0 : i % 2 === 0 ? 0xff7b1c : 0xc81e1e,
      });
    }

    // 5. Yuqori tezlikdagi uchqunlar (Sparks) va og'ir parcha-bo'laklar (Debris)
    for (let i = 0; i < sparkCnt; i++) {
      this.spawnOne({
        pos,
        vel: new THREE.Vector3((Math.random() - 0.5) * 24 * power, 5 + Math.random() * 14 * power, (Math.random() - 0.5) * 24 * power),
        life: 0.45 + Math.random() * 0.5,
        size: 0.045 * Math.min(1.5, power),
        grow: 0,
        grav: 18,
        color: 0xffd166,
      });
    }
    for (let i = 0; i < debrisCnt; i++) {
      this.spawnOne({
        pos,
        vel: new THREE.Vector3((Math.random() - 0.5) * 16 * power, 4 + Math.random() * 11 * power, (Math.random() - 0.5) * 16 * power),
        life: 0.75 + Math.random() * 0.65,
        size: (0.08 + Math.random() * 0.09) * Math.min(1.6, power),
        grow: 0,
        grav: 21,
        color: i % 2 === 0 ? 0x2b2d30 : 0x575248,
      });
    }

    // 6. Yer changi halqasi + Quyuq qora-kulrang tutun ustuni
    for (let r = 0; r < 14; r++) {
      const a = (r / 14) * Math.PI * 2;
      this.spawnOne({
        pos: new THREE.Vector3(pos.x, pos.y + 0.22, pos.z),
        vel: new THREE.Vector3(Math.cos(a) * 9.8 * power, 0.55, Math.sin(a) * 9.8 * power),
        life: 0.68 + Math.random() * 0.35,
        size: 0.38 * power,
        grow: 2.6,
        grav: 0,
        color: 0x766d5f,
      });
    }
    for (let i = 0; i < smokeCnt; i++) {
      this.spawnOne({
        pos,
        vel: new THREE.Vector3((Math.random() - 0.5) * 7.2 * power, Math.random() * 6.8 * power + 2.0, (Math.random() - 0.5) * 7.2 * power),
        life: 1.45 + Math.random() * 1.15,
        size: 0.50 * power,
        grow: 2.7,
        grav: -1.15,
        color: i % 3 === 0 ? 0x1e2126 : 0x363b42,
      });
    }
  }

  update(dt) {
    const d = this.dummy;
    let matrixDirty = false;
    for (let i = 0; i < this.max; i++) {
      const p = this.items[i];
      if (!p.alive) {
        if (!p.wasZeroed) {
          p.wasZeroed = true;
          d.scale.setScalar(0);
          d.updateMatrix();
          this.mesh.setMatrixAt(i, d.matrix);
          matrixDirty = true;
        }
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        p.wasZeroed = true;
        d.scale.setScalar(0);
        d.updateMatrix();
        this.mesh.setMatrixAt(i, d.matrix);
        matrixDirty = true;
        continue;
      }
      p.vel.y -= p.grav * dt;
      p.pos.addScaledVector(p.vel, dt);
      if (p.grav > 2) {
        const gy = getTerrainHeight(p.pos.x, p.pos.z) + 0.03;
        if (p.pos.y < gy) { p.pos.y = gy; p.vel.multiplyScalar(0.3); p.vel.y = 0; }
      }
      const k = 1 - p.life / p.maxLife;
      const s = Math.max(0.001, p.size * (p.grow ? 1 + k * p.grow : 1 - k * 0.7));
      d.position.copy(p.pos);
      d.scale.setScalar(s);
      d.updateMatrix();
      this.mesh.setMatrixAt(i, d.matrix);
      matrixDirty = true;
    }
    if (matrixDirty) this.mesh.instanceMatrix.needsUpdate = true;
    if (this.colorsChanged) {
      this.mesh.instanceColor.needsUpdate = true;
      this.colorsChanged = false;
    }

    for (let i = 0; i < this.tracers.length; i++) {
      const t = this.tracers[i];
      if (t.life <= 0) continue;
      t.life -= dt;
      t.head += t.speed * dt;
      const head = Math.min(t.dist, t.head);
      const tail = Math.max(0, head - t.len);
      const seg = head - tail;
      if (seg <= 0.05 || t.life <= 0) {
        t.life = 0;
        t.mesh.visible = false;
      } else {
        t.mesh.position.copy(t.from).addScaledVector(t.dir, (head + tail) * 0.5);
        t.mesh.scale.set(t.width, t.width, seg);
      }
    }

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      this.flashLight.intensity = Math.max(0, this.flashLight.intensity * (1 - dt * 10));
    } else {
      this.flashLight.intensity = 0;
    }

    for (let i = 0; i < this.casings.length; i++) {
      const c = this.casings[i];
      if (c.life <= 0) continue;
      c.life -= dt;
      if (c.life <= 0) {
        c.mesh.visible = false;
        continue;
      }
      c.vel.y -= 18 * dt;
      c.pos.addScaledVector(c.vel, dt);
      const gy = getTerrainHeight(c.pos.x, c.pos.z) + 0.015;
      if (c.pos.y <= gy) {
        c.pos.y = gy;
        c.vel.y = Math.abs(c.vel.y) * 0.35;
        c.vel.x *= 0.55;
        c.vel.z *= 0.55;
      }
      c.mesh.position.copy(c.pos);
      c.mesh.rotation.x += c.rotVel.x * dt;
      c.mesh.rotation.y += c.rotVel.y * dt;
      c.mesh.rotation.z += c.rotVel.z * dt;
    }

    // O'q izlari (decals) sekin so'nib yo'qoladi
    for (let i = 0; i < this.decals.length; i++) {
      const dec = this.decals[i];
      if (dec.life <= 0) continue;
      dec.life -= dt;
      if (dec.life <= 0) {
        dec.mesh.visible = false;
      } else if (dec.life < 2.0) {
        dec.mesh.material.opacity = (dec.life / 2.0) * 0.82;
      }
    }

    // Portlash zarba to'lqini halqalari (shockwaves)
    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      if (sw.life <= 0) continue;
      sw.life -= dt;
      if (sw.life <= 0) {
        sw.mesh.visible = false;
      } else {
        const k = 1 - sw.life / sw.maxLife;
        const sc = 0.5 + k * sw.maxScale;
        sw.mesh.scale.setScalar(sc);
        sw.mesh.material.opacity = Math.max(0, (1 - k) * 0.78);
      }
    }
  }

  clear() {
    for (const p of this.items) p.alive = false;
    for (const t of this.tracers) { t.life = 0; t.mesh.visible = false; }
    for (const c of this.casings) { c.life = 0; c.mesh.visible = false; }
    for (const dec of this.decals) { dec.life = 0; dec.mesh.visible = false; }
    for (const sw of this.shockwaves) { sw.life = 0; sw.mesh.visible = false; }
    this.flashLight.intensity = 0;
  }
}
