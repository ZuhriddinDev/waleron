import * as THREE from 'three';
import { assets } from '../../engine/assets.js';
import { getTerrainHeight, getCanyonCenterX, getCanyonHalfWidth, getActiveTerrainConfig, makeBoxCollider, rayAABB } from '../../engine/physics.js';
import { pbr } from '../../engine/pbr.js';
import { sound } from '../../audio/sound.js';

/**
 * WALERON — Yuqori Detallashgan BTR-80 (8x8 Zirhli Transportyor) + Prujinali Osma Fizikasi:
 *  - Haqiqiy ko'p qirrali qayiqsimon zirhli korpus (yuqori va pastki yon nishab zirhlar),
 *    haydovchi va komandir zirhli oyna tirqishlari, yon desant lyuklari, tomdagi lyuklar,
 *    himoyalangan old faralar, to'lqin qaytargich va suv purkagich (waterjet) qopqog'i.
 *  - 8 ta mustaqil g'ildirak (4 o'q: tezlikka mos aylanadi, oldingi 4 tasi rulga mos buriladi!).
 *  - Konussimon BPU-1 minora + 14.5mm KPVT va 7.62mm PKT stvollari + projektor.
 *  - Relyef, burilish kreni (body roll) va tormozlanishga mos 8x8 Osma (Suspension) fizikasi!
 */
export function buildBTR80Mesh(faction = 'ally', variant = null) {
  const resolvedVariant = variant || (faction === 'ally' ? 'btr80ak' : 'btr80');
  return assets.create(`btr_${faction}_${resolvedVariant}`, () => {
    const root = new THREE.Group();
    const mTex = pbr.gunmetalTextures();

    const hullHex = faction === 'enemy' ? 0x454034 : 0x32482e;
    const darkHex = faction === 'enemy' ? 0x2b2820 : 0x202e1d;

    const hullMat = new THREE.MeshStandardMaterial({
      color: hullHex, bumpMap: mTex.bumpMap, bumpScale: 0.012, roughness: 0.56, metalness: 0.36,
    });
    const detailMat = new THREE.MeshStandardMaterial({
      color: darkHex, roughness: 0.65, metalness: 0.32,
    });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.88, metalness: 0.14 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x293426, roughness: 0.62, metalness: 0.48 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x222830, roughness: 0.30, metalness: 0.86 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x162b3d, roughness: 0.10, metalness: 0.92 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });

    const hull = new THREE.Group();
    root.add(hull);

    // Pastki qayiqsimon vanna + Yuqori qiya zirhli bortlar
    const lowerBoat = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.56, 6.55), detailMat);
    lowerBoat.position.y = 0.88;
    const centerHull = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.62, 6.85), hullMat);
    centerHull.position.y = 1.32;
    centerHull.castShadow = centerHull.receiveShadow = true;

    const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.42, 5.75), hullMat);
    upperDeck.position.set(0, 1.76, 0.25);
    upperDeck.castShadow = true;

    // Yon nishab zirh qirralari va yon desant eshiklari
    for (const side of [-1, 1]) {
      const upperSlope = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.46, 5.75), hullMat);
      upperSlope.position.set(side * 1.24, 1.72, 0.25);
      upperSlope.rotation.z = side * 0.48;
      const sideDoor = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.64, 0.88), detailMat);
      sideDoor.position.set(side * 1.39, 1.36, -0.10);
      hull.add(upperSlope, sideDoor);
    }

    // Old tumshuq (nose beak), to'lqin qaytargich, haydovchi va komandir zirhli oynalari + faralar
    const noseUpper = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.56, 1.48), hullMat);
    noseUpper.position.set(0, 1.42, -3.38);
    noseUpper.rotation.x = 0.42;
    const noseLower = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.48, 1.15), detailMat);
    noseLower.position.set(0, 0.96, -3.52);
    noseLower.rotation.x = -0.38;

    const trimVane = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.32, 0.06), steelMat);
    trimVane.position.set(0, 1.56, -4.15);
    trimVane.rotation.x = -0.35;

    for (const wx of [-0.52, 0.52]) {
      const visorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.26, 0.14), detailMat);
      visorFrame.position.set(wx, 1.76, -2.74);
      visorFrame.rotation.x = 0.48;
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.16), glassMat);
      glass.position.set(wx, 1.77, -2.82);
      glass.rotation.set(0.48, Math.PI, 0);
      hull.add(visorFrame, glass);
    }

    for (const lx of [-0.98, 0.98]) {
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.12, 10), steelMat);
      hl.rotation.x = Math.PI / 2;
      hl.position.set(lx, 1.44, -3.96);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.08, 10), lampMat);
      lens.rotation.y = Math.PI;
      lens.position.set(lx, 1.44, -4.03);
      hull.add(hl, lens);
    }

    // Orqa motor panjarasi va tom desant lyuklari
    for (const hx of [-0.45, 0.45]) {
      const hatch = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.06, 0.68), detailMat);
      hatch.position.set(hx, 1.99, 0.55);
      hull.add(hatch);
    }
    const engineGrille = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.08, 1.35), steelMat);
    engineGrille.position.set(0, 1.98, 2.15);
    hull.add(lowerBoat, centerHull, upperDeck, noseUpper, noseLower, trimVane, engineGrille);

    // 8 ta mustaqil rezina protektorli g'ildirak (4 o'q)
    const wheels = [];
    const tireGeo = new THREE.CylinderGeometry(0.53, 0.53, 0.36, 16);
    tireGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.40, 12);
    hubGeo.rotateZ(Math.PI / 2);

    const axleZs = [-2.48, -0.98, 0.98, 2.48];
    for (let a = 0; a < 4; a++) {
      for (const side of [-1, 1]) {
        const steerPivot = new THREE.Group();
        steerPivot.position.set(side * 1.38, 0.53, axleZs[a]);
        const spinGroup = new THREE.Group();
        const tire = new THREE.Mesh(tireGeo, tireMat);
        tire.castShadow = true;
        const hub = new THREE.Mesh(hubGeo, rimMat);
        spinGroup.add(tire, hub);
        steerPivot.add(spinGroup);
        hull.add(steerPivot);
        wheels.push({ steerPivot, spinGroup, canSteer: a < 2 });
      }
    }

    // BPU-1 konussimon minorasi + KPVT 14.5mm + PKT 7.62mm + IR projektor
    const turret = new THREE.Group();
    turret.position.set(0, 1.98, -1.05);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.88, 0.52, 14), hullMat);
    cone.position.y = 0.26;
    cone.castShadow = true;
    turret.add(cone);

    const gunPivot = new THREE.Group();
    gunPivot.position.set(0, 0.28, -0.68);
    const kpvt = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.054, 1.90, 10), steelMat);
    kpvt.rotation.x = Math.PI / 2;
    kpvt.position.z = -0.88;
    const pkt = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.18, 8), steelMat);
    pkt.rotation.x = Math.PI / 2;
    pkt.position.set(0.14, -0.02, -0.55);
    const searchLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 10), detailMat);
    searchLamp.rotation.x = Math.PI / 2;
    searchLamp.position.set(-0.20, 0.12, -0.15);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0, -1.86);

    gunPivot.add(kpvt, pkt, searchLamp, muzzle);
    turret.add(gunPivot);
    hull.add(turret);

    const glbWheelSpinners = [];
    root.userData = { hull, turret, gunPivot, muzzle, wheels, hullMat, glbWheelSpinners, glbTurretPivot: null, variant: resolvedVariant };

    // Faksiya va model turiga mos real GLB ulash:
    //  - OPER 707 ('ally'): BTR-80AK (btr80ak.glb) yoki MRAP (mrap.glb)
    //  - Dushman ('enemy'): BTR-80 (btr80.glb)
    const glbKey = resolvedVariant === 'mrap'
      ? 'vehicle_mrap'
      : resolvedVariant === 'btr80ak'
        ? 'vehicle_btr80ak'
        : 'vehicle_btr80';
    const targetLen = resolvedVariant === 'mrap' ? 6.85 : 7.65;

    assets.attachWhenReady(
      glbKey,
      { mode: 'vehicle', targetLength: targetLen, rotY: 0 },
      (glb) => {
        for (const ch of hull.children) {
          if (ch === turret) {
            ch.traverse((o) => { if (o.isMesh) o.visible = false; });
          } else {
            ch.visible = false;
          }
        }
        glb.name = `glb_${resolvedVariant}`;
        hull.add(glb);
        let topNode = root;
        while (topNode.parent) topNode = topNode.parent;
        topNode.updateMatrixWorld(true);

        // Dushman BTR-80 sini to'q qum-kulrang tusga keltirish
        if (faction === 'enemy') {
          glb.traverse((n) => {
            if (n.isMesh && n.material && !Array.isArray(n.material) && n.material.color) {
              n.material = n.material.clone();
              n.material.color.multiplyScalar(0.76);
            }
          });
        }

        // GLB ichidagi haqiqiy g'ildiraklar va minorani (turret/weapon/searchlight) jonlantirish
        const wheelMeshes = [];
        const turretMeshes = [];
        glb.traverse((n) => {
          if (!n.isMesh) return;
          const nm = (n.name || '').toLowerCase();
          if (nm.includes('wheel')) wheelMeshes.push(n);
          else if (nm.includes('turret') || nm.includes('searchlight') || nm.includes('weapon') || nm.includes('gun_point')) {
            turretMeshes.push(n);
          }
        });

        const tmpBox = new THREE.Box3();
        const worldCenter = new THREE.Vector3();
        for (const wm of wheelMeshes) {
          if (!wm.parent) continue;
          tmpBox.setFromObject(wm);
          tmpBox.getCenter(worldCenter);

          const spinPivot = new THREE.Group();
          spinPivot.position.copy(worldCenter);
          glb.worldToLocal(spinPivot.position);
          glb.add(spinPivot);
          spinPivot.attach(wm);
          glbWheelSpinners.push(spinPivot);
        }

        if (turretMeshes.length > 0 && resolvedVariant !== 'mrap') {
          tmpBox.makeEmpty();
          for (const tm of turretMeshes) tmpBox.expandByObject(tm);
          tmpBox.getCenter(worldCenter);

          const tPivot = new THREE.Group();
          tPivot.position.copy(worldCenter);
          glb.worldToLocal(tPivot.position);
          glb.add(tPivot);
          for (const tm of turretMeshes) {
            tPivot.attach(tm);
          }
          root.userData.glbTurretPivot = tPivot;
        }
      }
    );

    return root;
  });
}

export class BTR80 {
  constructor(scene, particles, {
    x = 0, z = 0, ry = 0, yaw = null, faction = 'ally', variant = null, waypoints = [], driveable = false,
  } = {}) {
    this.scene = scene;
    this.particles = particles;
    this.type = 'btr';
    this.variant = variant || (faction === 'ally' ? 'btr80ak' : 'btr80');
    this.label = this.variant === 'mrap'
      ? 'MRAP TAKTIK ZIRHLI AVTOMOBIL (OPER 707)'
      : this.variant === 'btr80ak'
        ? 'BTR-80AK 30MM (OPER 707)'
        : 'DUSHMAN BTR-80';
    this.faction = faction;
    this.driveable = driveable;
    this.playerControlled = false;
    this.carryingSquad = false;

    const y = getTerrainHeight(x, z);
    this.pos = new THREE.Vector3(x, y, z);
    this.yaw = yaw !== null ? yaw : ry;
    this.speed = 0;
    this.prevSpeed = 0;
    this.steerAngle = 0;
    this.wheelSpin = 0;
    this.turretYaw = 0;
    this.gunPitch = 0;
    this.thirdPersonCam = true;

    // 8x8 prujinali osma burchaklari
    this.hullPitch = 0;
    this.hullRoll = 0;
    this.pitchVel = 0;
    this.rollVel = 0;

    this.maxHp = faction === 'ally' ? 720 : 280;
    this.hp = this.maxHp;
    this.alive = true;
    this.fireCd = 0;
    this.smokeTimer = 0;

    this.waypoints = waypoints.map((p) => (p.isVector3 ? p.clone() : new THREE.Vector3(p.x, 0, p.z)));
    this.wpIdx = 0;

    this.mesh = buildBTR80Mesh(faction, this.variant);
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
    this.scene.add(this.mesh);

    this.collider = makeBoxCollider(this.pos.x, this.pos.y + 1.25, this.pos.z, 3.0, 2.5, 7.1, 'metal');
  }

  syncCollider() {
    // BTR-80 yo'nalishiga mos (yaw bo'yicha) haqiqiy AABB o'lchami
    const c = Math.abs(Math.cos(this.yaw));
    const s = Math.abs(Math.sin(this.yaw));
    const halfW = 1.48;
    const halfL = 3.65;
    const rx = halfW * c + halfL * s;
    const rz = halfW * s + halfL * c;
    this.collider.minx = this.pos.x - rx; this.collider.maxx = this.pos.x + rx;
    this.collider.miny = this.pos.y;      this.collider.maxy = this.pos.y + (this.alive ? 2.55 : 1.75);
    this.collider.minz = this.pos.z - rz; this.collider.maxz = this.pos.z + rz;
  }

  _resolveWorldCollisions(worldColliders, obstacles) {
    const rad = 2.05;
    const terrainCfg = getActiveTerrainConfig();

    // 1. Xarita va dara chegaralaridan chiqib ketmaslik
    if (terrainCfg.freeBounds) {
      const fb = terrainCfg.freeBounds;
      if (this.pos.x < fb.minX + rad) { this.pos.x = fb.minX + rad; this.speed *= 0.5; }
      if (this.pos.x > fb.maxX - rad) { this.pos.x = fb.maxX - rad; this.speed *= 0.5; }
      if (this.pos.z < fb.minZ + rad) { this.pos.z = fb.minZ + rad; this.speed *= 0.5; }
      if (this.pos.z > fb.maxZ - rad) { this.pos.z = fb.maxZ - rad; this.speed *= 0.5; }
    } else {
      this.pos.z = Math.max(terrainCfg.minZ + rad, Math.min(terrainCfg.maxZ - rad, this.pos.z));
      const cx = getCanyonCenterX(this.pos.z);
      const hw = Math.max(3.2, getCanyonHalfWidth(this.pos.z) - rad);
      if (this.pos.x < cx - hw) { this.pos.x = cx - hw; this.speed *= 0.65; }
      if (this.pos.x > cx + hw) { this.pos.x = cx + hw; this.speed *= 0.65; }
    }

    // 2. Binolar, toshlar va beton to'siqlar bilan to'qnashuv (ichidan o'tib ketmaydi!)
    if (worldColliders) {
      for (let i = 0; i < worldColliders.length; i++) {
        const b = worldColliders[i];
        if (!b || b === this.collider || b.noSolid || b.broken) continue;
        if (b.maxy - this.pos.y <= 0.58 || this.pos.y + 2.4 < b.miny) continue;

        const clX = Math.max(b.minx, Math.min(this.pos.x, b.maxx));
        const clZ = Math.max(b.minz, Math.min(this.pos.z, b.maxz));
        const dx = this.pos.x - clX;
        const dz = this.pos.z - clZ;
        const d2 = dx * dx + dz * dz;
        if (d2 < rad * rad) {
          const d = Math.sqrt(d2) || 0.001;
          const overlap = rad - d;
          const nx = d > 0.002 ? dx / d : Math.sin(this.yaw);
          const nz = d > 0.002 ? dz / d : Math.cos(this.yaw);
          this.pos.x += nx * overlap;
          this.pos.z += nz * overlap;
          this.speed *= 0.55;
        }
      }
    }

    // 3. Boshqa zirhli texnikalar bilan to'qnashuv
    if (obstacles) {
      for (const ob of obstacles) {
        if (!ob || ob === this) continue;
        const dx = this.pos.x - ob.pos.x;
        const dz = this.pos.z - ob.pos.z;
        const d = Math.hypot(dx, dz);
        const minSep = 4.6;
        if (d < minSep && d > 0.01) {
          const push = (minSep - d) * 0.6;
          this.pos.x += (dx / d) * push;
          this.pos.z += (dz / d) * push;
          this.speed *= 0.6;
        }
      }
    }
  }

  raycastHit(origin, dir, maxDist) {
    if (!this.alive) return null;
    const t = rayAABB(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, this.collider, maxDist);
    return t >= 0 ? { t, point: origin.clone().addScaledVector(dir, t) } : null;
  }

  takeDamage(amount, isAntiArmor = false) {
    if (!this.alive) return false;
    const effective = isAntiArmor ? amount : amount * 0.12;
    this.hp = Math.max(0, this.hp - effective);
    this.rollVel += (Math.random() - 0.5) * 0.3;
    if (this.hp < this.maxHp * 0.45) {
      this.mesh.userData.hullMat.color.setHex(0x282722);
    }
    if (this.hp <= 0) {
      this.alive = false;
      this.mesh.userData.hullMat.color.setHex(0x18191c);
      this.mesh.traverse((n) => {
        if (n.isMesh && n.material && !Array.isArray(n.material) && n.material.color) {
          n.material = n.material.clone();
          n.material.color.multiplyScalar(0.28);
        }
      });
      this.particles.spawnExplosion(this.pos.clone().setY(this.pos.y + 1.5), 2.35, 'apc');
      sound.apcExplosion ? sound.apcExplosion(this.pos) : sound.explosion(this.pos);
      this.syncCollider();
      return true;
    }
    return false;
  }

  fireAutocannon(spawnShellFn) {
    if (!this.alive || this.fireCd > 0) return false;
    this.fireCd = 0.14;
    this.pitchVel -= 0.04;

    const ud = this.mesh.userData;
    this.mesh.updateMatrixWorld(true);
    const muzzlePos = new THREE.Vector3();
    ud.muzzle.getWorldPosition(muzzlePos);

    const worldTurretYaw = this.yaw + this.turretYaw;
    const cp = Math.cos(this.gunPitch);
    const dir = new THREE.Vector3(
      -Math.sin(worldTurretYaw) * cp + (Math.random() - 0.5) * 0.012,
      Math.sin(this.gunPitch) + (Math.random() - 0.5) * 0.010,
      -Math.cos(worldTurretYaw) * cp + (Math.random() - 0.5) * 0.012
    ).normalize();

    if (this.variant === 'mrap') {
      sound.mrapHeavyMG ? sound.mrapHeavyMG(this.playerControlled ? null : muzzlePos) : sound.btrAutocannon(this.playerControlled ? null : muzzlePos);
    } else {
      sound.btrAutocannon(this.playerControlled ? null : muzzlePos);
    }
    spawnShellFn?.({
      fromPlayer: this.playerControlled,
      origin: muzzlePos,
      dir,
      speed: 148,
      gravity: 1.8,
      radius: 3.4,
      damage: 80,
      faction: this.faction,
      isHeavyShell: false,
    });
    return true;
  }

  updateCamera(camera) {
    const worldYaw = this.yaw + this.turretYaw;
    if (this.thirdPersonCam) {
      const backX = Math.sin(worldYaw) * 8.6;
      const backZ = Math.cos(worldYaw) * 8.6;
      const camPos = new THREE.Vector3(
        this.pos.x + backX,
        Math.max(getTerrainHeight(this.pos.x + backX, this.pos.z + backZ) + 1.1, this.pos.y + 3.6),
        this.pos.z + backZ
      );
      camera.position.lerp(camPos, 0.26);
      camera.lookAt(
        this.pos.x - Math.sin(worldYaw) * 25,
        this.pos.y + 1.9 + Math.sin(this.gunPitch) * 25,
        this.pos.z - Math.cos(worldYaw) * 25
      );
    } else {
      camera.position.set(
        this.pos.x - Math.sin(worldYaw) * 1.1,
        this.pos.y + 2.38,
        this.pos.z - Math.cos(worldYaw) * 1.1
      );
      camera.rotation.order = 'YXZ';
      camera.rotation.set(this.gunPitch, worldYaw, 0);
    }
  }

  update(dt, { input, player, squad, enemies, allyTargets, obstacles, worldColliders, spawnShell }) {
    const ud = this.mesh.userData;

    if (!this.alive || this.hp < this.maxHp * 0.55) {
      this.smokeTimer -= dt;
      if (this.smokeTimer <= 0) {
        this.smokeTimer = this.alive ? 0.14 : 0.08;
        this.particles.spawnOne({
          pos: this.pos.clone().add(new THREE.Vector3(0, 2.0, 1.4)),
          vel: new THREE.Vector3((Math.random() - 0.5) * 0.8, 2.2 + Math.random(), (Math.random() - 0.5) * 0.8),
          life: 1.3,
          size: this.alive ? 0.30 : 0.52,
          grow: 2.1,
          grav: -0.4,
          color: !this.alive && Math.random() < 0.25 ? 0xff7020 : 0x2b2f36,
        });
      }
      if (!this.alive) return;
    }

    if (this.fireCd > 0) this.fireCd -= dt;

    if (this.carryingSquad && squad) {
      for (const m of squad.members) {
        m.pos.copy(this.pos);
        m.mesh.visible = false;
      }
    }

    if (this.playerControlled && input) {
      const throttle = (input.isDown('KeyW') ? 1 : 0) - (input.isDown('KeyS') ? 1 : 0);
      const steer = (input.isDown('KeyA') ? 1 : 0) - (input.isDown('KeyD') ? 1 : 0);
      const handbrake = input.isDown('Space');

      if (handbrake) {
        // Qo'l tormozi — tez va boshqariluvchan to'xtash
        this.speed *= Math.exp(-9.5 * dt);
      } else if (throttle !== 0 && Math.sign(throttle) !== Math.sign(this.speed) && Math.abs(this.speed) > 0.8) {
        // Qarama-qarshi tugma bosilganda kuchli gidravlik tormozlanish
        this.speed += throttle * 22.0 * dt;
      } else if (throttle !== 0) {
        const maxSpd = throttle > 0 ? 15.2 : -8.2;
        this.speed += (maxSpd - this.speed) * Math.min(1, dt * 3.4);
      } else {
        // Gaz qo'yib yuborilganda tabiiy inersiya bilan sekinlashish
        this.speed *= Math.exp(-2.8 * dt);
        if (Math.abs(this.speed) < 0.08) this.speed = 0;
      }

      // Tezlik oshganda rul burchagini silliq kamaytirish (ag'darilib ketmaslik va aniq boshqaruv uchun)
      const speedRatio = Math.min(1, Math.abs(this.speed) / 15.2);
      const maxSteer = 0.48 - speedRatio * 0.16;
      this.steerAngle += (steer * maxSteer - this.steerAngle) * Math.min(1, dt * 9.0);

      if (Math.abs(this.speed) > 0.18) {
        // Orqaga yurganda ham haqiqiy g'ildirakli texnika kabi tabiiy rul burilishi!
        const dirSign = this.speed >= 0 ? 1 : -1;
        const turnFactor = Math.min(1.15, Math.abs(this.speed) / 6.5);
        this.yaw += this.steerAngle * dirSign * turnFactor * dt * 1.55;
      }

      this.turretYaw -= input.dx * 0.0020;
      this.gunPitch = Math.max(-0.08, Math.min(0.45, this.gunPitch - input.dy * 0.0018));

      if (input.wasPressed('KeyV')) {
        this.thirdPersonCam = !this.thirdPersonCam;
        sound.scopeClick(!this.thirdPersonCam);
      }
      if (input.isMouseDown(0)) {
        if (this.fireAutocannon(spawnShell)) {
          player?.addShake(0.18);
        }
      }
      sound.updateVehicleEngine(this.speed / 14.8);
    } else {
      if (this.wpIdx < this.waypoints.length) {
        const wp = this.waypoints[this.wpIdx];
        const dx = wp.x - this.pos.x;
        const dz = wp.z - this.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 4.2) {
          this.wpIdx++;
        } else {
          const wantYaw = Math.atan2(-dx, -dz);
          const diff = ((wantYaw - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          this.steerAngle = Math.max(-0.4, Math.min(0.4, diff));
          this.yaw += this.steerAngle * dt * 1.8;

          let blocked = false;
          if (obstacles) {
            for (const ob of obstacles) {
              if (ob === this) continue;
              const ox = ob.pos.x - this.pos.x;
              const oz = ob.pos.z - this.pos.z;
              const od = Math.hypot(ox, oz);
              const fwdDot = ox * -Math.sin(this.yaw) + oz * -Math.cos(this.yaw);
              if (od < 8.0 && fwdDot > 2.0) { blocked = true; break; }
            }
          }
          const wantSpd = blocked ? 0 : 7.0;
          this.speed += (wantSpd - this.speed) * Math.min(1, dt * 3);
        }
      } else {
        this.speed *= Math.exp(-3.5 * dt);
        this.steerAngle *= Math.exp(-5 * dt);
      }

      let tgt = null;
      if (this.faction === 'enemy') {
        let bestD = 120;
        if (allyTargets) {
          for (const at of allyTargets) {
            if (at.alive && at.pos.distanceTo(this.pos) < bestD) {
              bestD = at.pos.distanceTo(this.pos);
              tgt = at.pos;
            }
          }
        }
        if (!tgt && player?.alive && player.pos.distanceTo(this.pos) < bestD) {
          tgt = player.pos;
        }
      } else if (enemies) {
        let bestD = 125;
        for (const e of enemies) {
          if (e.alive && e.pos.distanceTo(this.pos) < bestD) {
            bestD = e.pos.distanceTo(this.pos);
            tgt = e.pos;
          }
        }
      }

      if (tgt) {
        const dx = tgt.x - this.pos.x;
        const dz = tgt.z - this.pos.z;
        const dist = Math.hypot(dx, dz);
        const wantLocal = Math.atan2(-dx, -dz) - this.yaw;
        const diff = ((wantLocal - this.turretYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        this.turretYaw += Math.max(-1.8, Math.min(1.8, diff * 3.0)) * dt;
        const dy = (tgt.y + 1.0) - (this.pos.y + 2.1);
        this.gunPitch = Math.max(-0.08, Math.min(0.4, Math.atan2(dy, Math.max(4, dist))));

        if (Math.abs(diff) < 0.24 && dist < 115) {
          this.fireAutocannon(spawnShell);
        }
      }
    }

    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const rgtX = Math.cos(this.yaw);
    const rgtZ = -Math.sin(this.yaw);

    if (Math.abs(this.speed) > 0.02) {
      this.pos.x += fwdX * this.speed * dt;
      this.pos.z += fwdZ * this.speed * dt;
      this._resolveWorldCollisions(worldColliders, obstacles);
      this.wheelSpin -= (this.speed * dt) / 0.56;
    }
    // 8x8 G'ildirakli Prujinali Osma va Ko'p Nuqtali Relyef Tekislash (g'ildiraklar yerga HECH QACHON botmaydi!)
    const accel = (this.speed - this.prevSpeed) / Math.max(0.012, dt);
    this.prevSpeed = this.speed;
    const hCenter = getTerrainHeight(this.pos.x, this.pos.z);
    const hFront = getTerrainHeight(this.pos.x + fwdX * 2.5, this.pos.z + fwdZ * 2.5);
    const hBack = getTerrainHeight(this.pos.x - fwdX * 2.5, this.pos.z - fwdZ * 2.5);
    const hRight = getTerrainHeight(this.pos.x + rgtX * 1.4, this.pos.z + rgtZ * 1.4);
    const hLeft = getTerrainHeight(this.pos.x - rgtX * 1.4, this.pos.z - rgtZ * 1.4);

    const targetGroundY = Math.max(hCenter, (hFront + hBack + hRight + hLeft) * 0.25 - 0.015) + 0.02;
    this.pos.y += (targetGroundY - this.pos.y) * Math.min(1, dt * 18);

    for (const w of ud.wheels) {
      w.spinGroup.rotation.x = this.wheelSpin;
      if (w.canSteer) w.steerPivot.rotation.y = this.steerAngle;
    }
    if (ud.glbWheelSpinners) {
      for (let wi = 0; wi < ud.glbWheelSpinners.length; wi++) {
        ud.glbWheelSpinners[wi].rotation.x = this.wheelSpin;
      }
    }

    const targetPitch = Math.max(-0.20, Math.min(0.20, Math.atan2(hFront - hBack, 5.0) + Math.max(-0.06, Math.min(0.06, accel * 0.0035))));
    const targetRoll = Math.max(-0.18, Math.min(0.18, Math.atan2(hRight - hLeft, 2.8) + Math.max(-0.06, Math.min(0.06, this.steerAngle * this.speed * 0.006))));

    this.pitchVel += (targetPitch - this.hullPitch) * 28 * dt;
    this.pitchVel *= Math.exp(-7.5 * dt);
    this.hullPitch = Math.max(-0.22, Math.min(0.22, this.hullPitch + this.pitchVel * dt));

    this.rollVel += (targetRoll - this.hullRoll) * 32 * dt;
    this.rollVel *= Math.exp(-8.0 * dt);
    this.hullRoll = Math.max(-0.20, Math.min(0.20, this.hullRoll + this.rollVel * dt));

    ud.hull.rotation.x = this.hullPitch;
    ud.hull.rotation.z = this.hullRoll;
    ud.turret.rotation.y = this.turretYaw;
    if (ud.glbTurretPivot) ud.glbTurretPivot.rotation.y = this.turretYaw;
    ud.gunPivot.rotation.x = this.gunPitch;
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
    this.syncCollider();
  }

  dispose() {
    this.scene.remove(this.mesh);
  }
}
