import * as THREE from 'three';
import { assets } from '../../engine/assets.js';
import { getTerrainHeight, getCanyonCenterX, getCanyonHalfWidth, getActiveTerrainConfig, makeBoxCollider, rayAABB } from '../../engine/physics.js';
import { pbr } from '../../engine/pbr.js';
import { sound } from '../../audio/sound.js';

/**
 * WALERON — Yuqori Detallashgan T-72B Asosiy Jangovar Tanki + Osma (Suspension) Fizikasi:
 *  - Ko'p qirrali qiya zirhli korpus (upper/lower glacis), Kontakt-1 dinamik himoya bloklari,
 *    yon rezina ekranlar, dvigatel radiator panjaralari, o'z-o'zini chiqarish g'o'lasi (brevno),
 *    tashqi yonilg'i bochkalari va himoyalangan faralar.
 *  - Yumaloq quyma gumbazsimon minora (turret), komandir lyuki, NSVT zenit pulemyoti, optik nishon,
 *    Tucha tutun granatalari va issiqlik qoplamali 125mm 2A46 silliq stvolli to'p!
 *  - 12 ta tayanch g'ildirak + old yo'naltiruvchi + orqa yetakchi yulduzcha + harakatlanuvchi zanjir.
 *  - Relyef qiyaligi, gaz/tormoz va 125mm to'p otilish zarbasiga javob beruvchi prujinali Osma (Pitch/Roll) fizikasi!
 */
export function buildT72Mesh(faction = 'ally', variant = null) {
  const resolvedVariant = variant || (faction === 'ally' ? 'xm8' : 'type10');
  return assets.create(`tank_${faction}_${resolvedVariant}`, () => {
    const root = new THREE.Group();
    const mTex = pbr.gunmetalTextures();
    const wTex = pbr.woodTextures(1, 1);

    const armorHex = faction === 'enemy' ? 0x3d3b31 : 0x2f432b;
    const darkHex = faction === 'enemy' ? 0x25241f : 0x1e2b1b;

    const armorMat = new THREE.MeshStandardMaterial({
      color: armorHex, bumpMap: mTex.bumpMap, bumpScale: 0.016, roughness: 0.58, metalness: 0.38,
    });
    const eraMat = new THREE.MeshStandardMaterial({
      color: darkHex, bumpMap: mTex.bumpMap, bumpScale: 0.01, roughness: 0.65, metalness: 0.34,
    });
    const trackMat = new THREE.MeshStandardMaterial({
      color: 0x17191d, roughness: 0.86, metalness: 0.48,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x252b33, bumpMap: mTex.bumpMap, bumpScale: 0.01, roughness: 0.32, metalness: 0.86,
    });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4829, map: wTex.map, roughness: 0.78 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });

    // Osma (Suspension) tebranuvchi korpus guruhi
    const hull = new THREE.Group();
    root.add(hull);

    // Pastki vanna + asosiy korpus + yuqori va pastki qiya old zirh (VLD / NLD)
    const tub = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.62, 6.25), eraMat);
    tub.position.y = 0.68;
    const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.52, 6.45), armorMat);
    mainDeck.position.y = 1.06;
    mainDeck.castShadow = mainDeck.receiveShadow = true;

    const upperGlacis = new THREE.Mesh(new THREE.BoxGeometry(3.24, 0.22, 2.15), armorMat);
    upperGlacis.position.set(0, 1.24, -2.42);
    upperGlacis.rotation.x = 0.32;
    upperGlacis.castShadow = true;

    const lowerGlacis = new THREE.Mesh(new THREE.BoxGeometry(2.82, 0.45, 0.95), eraMat);
    lowerGlacis.position.set(0, 0.72, -3.22);
    lowerGlacis.rotation.x = -0.46;

    // Haydovchi lyuki va tripleks oynasi + old faralar
    const driverPort = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.38), steelMat);
    driverPort.position.set(0, 1.38, -1.78);
    for (const lx of [-1.15, 1.15]) {
      const lampHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 10), steelMat);
      lampHousing.rotation.x = Math.PI / 2;
      lampHousing.position.set(lx, 1.26, -3.12);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.085, 10), lampMat);
      lens.rotation.y = Math.PI;
      lens.position.set(lx, 1.26, -3.20);
      hull.add(lampHousing, lens);
    }

    // Old zirhdagi Kontakt-1 dinamik himoya plitalari (2 qator)
    for (let row = 0; row < 2; row++) {
      for (let gx = -1.25; gx <= 1.26; gx += 0.42) {
        const brick = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.11, 0.44), eraMat);
        brick.position.set(gx, 1.38 - row * 0.14, -2.28 - row * 0.46);
        brick.rotation.x = 0.32;
        hull.add(brick);
      }
    }

    // Orqa motor-transmissiya bo'limi panjaralari + tutun kollektori + g'o'la + 2 ta bochka
    const engineDeck = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.16, 2.05), eraMat);
    engineDeck.position.set(0, 1.34, 2.05);
    for (let lv = 0; lv < 5; lv++) {
      const grille = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.04, 0.16), steelMat);
      grille.position.set(0, 1.43, 1.35 + lv * 0.32);
      hull.add(grille);
    }
    const logMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3.15, 10), woodMat);
    logMesh.rotation.z = Math.PI / 2;
    logMesh.position.set(0, 1.18, 3.32);

    for (const sx of [-0.95, 0.95]) {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 1.15, 12), eraMat);
      drum.rotation.z = Math.PI / 2;
      drum.position.set(sx, 1.28, 3.55);
      hull.add(drum);
    }
    hull.add(tub, mainDeck, upperGlacis, lowerGlacis, driverPort, engineDeck, logMesh);

    // Zanjir, yon ekranlar va 12 ta tayanch g'ildiragi + old/orqa yulduzchalar
    const wheels = [];
    const treads = [];
    const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const hubCapGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.32, 10);
    hubCapGeo.rotateZ(Math.PI / 2);
    const sprocketGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.28, 12);
    sprocketGeo.rotateZ(Math.PI / 2);

    for (const side of [-1, 1]) {
      // Bo'limli yon rezina zirh ekranlari + old/orqa qanotlar (fenders)
      for (let p = 0; p < 5; p++) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 1.30), eraMat);
        panel.position.set(side * 1.72, 1.02, -2.62 + p * 1.31);
        hull.add(panel);
      }
      const trackUpper = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.10, 6.65), trackMat);
      trackUpper.position.set(side * 1.46, 0.80, 0);
      const trackLower = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.10, 5.85), trackMat);
      trackLower.position.set(side * 1.46, 0.06, 0);
      hull.add(trackUpper, trackLower);

      // Old va orqa yulduzcha barabanlari
      const idler = new THREE.Mesh(sprocketGeo, steelMat);
      idler.position.set(side * 1.46, 0.56, -3.12);
      const sprocket = new THREE.Mesh(sprocketGeo, steelMat);
      sprocket.position.set(side * 1.46, 0.56, 3.12);
      hull.add(idler, sprocket);
      wheels.push(idler, sprocket);

      for (let i = 0; i < 6; i++) {
        const wg = new THREE.Group();
        wg.position.set(side * 1.48, 0.40, -2.38 + i * 0.95);
        wg.add(new THREE.Mesh(wheelGeo, steelMat), new THREE.Mesh(hubCapGeo, eraMat));
        hull.add(wg);
        wheels.push(wg);
      }
      for (let t = 0; t < 9; t++) {
        const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.06, 0.20), steelMat);
        cleat.position.set(side * 1.46, 0.05, -2.85 + t * 0.72);
        hull.add(cleat);
        treads.push({ mesh: cleat, baseOffset: t * 0.72 });
      }
    }

    // Yumaloq quyma gumbazsimon T-72 minorasi + Kontakt-1 burchakli ERA klinlari!
    const turret = new THREE.Group();
    turret.position.set(0, 1.34, -0.22);

    const turretDome = new THREE.Mesh(
      new THREE.SphereGeometry(1.38, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      armorMat
    );
    turretDome.scale.set(0.98, 0.58, 1.12);
    turretDome.castShadow = true;

    const bustle = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.42, 0.75), eraMat);
    bustle.position.set(0, 0.34, 1.42);

    // Minora yonoqlaridagi burchakli Kontakt-1 bloklari
    for (const side of [-1, 1]) {
      for (let b = 0; b < 4; b++) {
        const ang = 0.25 + b * 0.22;
        const era = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.16), eraMat);
        era.position.set(side * Math.sin(ang) * 1.32, 0.28, -Math.cos(ang) * 1.42);
        era.rotation.set(-0.22, -side * ang, 0);
        turret.add(era);
      }
    }

    // Komandir minorachasi, NSVT 12.7mm pulemyoti va optik nishon
    const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.40, 0.24, 12), eraMat);
    cupola.position.set(0.52, 0.76, 0.22);
    const nsvtGun = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.15, 8), steelMat);
    nsvtGun.rotation.x = Math.PI / 2;
    nsvtGun.position.set(0.52, 0.96, -0.35);
    const sightBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.34), steelMat);
    sightBox.position.set(-0.48, 0.74, -0.45);

    for (let k = -3; k <= 3; k++) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.28, 6), steelMat);
      tube.position.set(-1.22, 0.38, -0.45 + k * 0.14);
      tube.rotation.set(0.68, 0.32, 0);
      turret.add(tube);
    }
    turret.add(turretDome, bustle, cupola, nsvtGun, sightBox);

    // 125mm 2A46 To'p stvoli + issiqlik g'ilofi + ejektor (bore evacuator)
    const gunPivot = new THREE.Group();
    gunPivot.position.set(0, 0.36, -1.24);
    const gunRecoilGroup = new THREE.Group();

    const mantlet = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.38, 0.56), eraMat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.108, 4.85, 14), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = -2.42;
    barrel.castShadow = true;

    // Issiqlik qoplamasi halqalari va ejektor
    const extractor = new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.142, 0.72, 14), armorMat);
    extractor.rotation.x = Math.PI / 2;
    extractor.position.z = -1.95;
    const muzzleCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.102, 0.12, 14), eraMat);
    muzzleCrown.rotation.x = Math.PI / 2;
    muzzleCrown.position.z = -4.82;

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0, -4.90);

    gunRecoilGroup.add(mantlet, barrel, extractor, muzzleCrown, muzzle);
    gunPivot.add(gunRecoilGroup);
    turret.add(gunPivot);
    hull.add(turret);

    root.userData = {
      hull, turret, gunPivot, gunRecoilGroup, muzzle, wheels, treads, armorMat,
      glbTurretPivot: null, glbRadarSpinner: null, variant: resolvedVariant,
    };

    // Haqiqiy GLB tank / ZPRK modellarini faksiyaga qarab ulash:
    //  - OPER 707 ('ally'): XM8 AGS (xm8_tank.glb, rotY: 0)
    //  - Dushman ('enemy'): Type-10 MBT (enemy_type10_tank.glb, rotY: Math.PI) yoki 2K22 Tunguska (enemy_tunguska.glb, rotY: Math.PI)
    const glbCfg = resolvedVariant === 'xm8'
      ? { key: 'vehicle_xm8_tank', targetLength: 8.6, rotY: 0 }
      : resolvedVariant === 'tunguska'
        ? { key: 'vehicle_enemy_tunguska', targetLength: 7.75, rotY: Math.PI }
        : { key: 'vehicle_enemy_tank', targetLength: 8.45, rotY: Math.PI };

    assets.attachWhenReady(
      glbCfg.key,
      { mode: 'vehicle', targetLength: glbCfg.targetLength, rotY: glbCfg.rotY },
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

        // XM8 va 2K22 Tunguska minora va radar bo'g'inlarini jonlantirish
        const turretMeshes = [];
        const radarMeshes = [];
        glb.traverse((n) => {
          if (!n.isMesh) return;
          const nm = (n.name || '').toLowerCase();
          if (resolvedVariant === 'tunguska') {
            if (nm.includes('radar2')) radarMeshes.push(n);
            else if (nm.includes('turret') || nm.includes('gun1') || nm.includes('gun2') || nm.includes('radar1')) {
              if (!nm.includes('tracks')) turretMeshes.push(n);
            }
          } else if (resolvedVariant === 'xm8') {
            if (nm.includes('turret') || nm.includes('cannon') || nm.includes('antenna')) {
              turretMeshes.push(n);
            }
          }
        });

        const tmpBox = new THREE.Box3();
        const wCenter = new THREE.Vector3();

        if (turretMeshes.length > 0) {
          tmpBox.makeEmpty();
          for (const tm of turretMeshes) tmpBox.expandByObject(tm);
          tmpBox.getCenter(wCenter);
          const tPivot = new THREE.Group();
          tPivot.position.copy(wCenter);
          glb.worldToLocal(tPivot.position);
          glb.add(tPivot);
          for (const tm of turretMeshes) tPivot.attach(tm);
          root.userData.glbTurretPivot = tPivot;

          // Tunguska ustki radar2 minoraga birikkan holda 360° uzluksiz aylanadi!
          if (radarMeshes.length > 0) {
            tmpBox.makeEmpty();
            for (const rm of radarMeshes) tmpBox.expandByObject(rm);
            tmpBox.getCenter(wCenter);
            const rPivot = new THREE.Group();
            rPivot.position.copy(wCenter);
            tPivot.worldToLocal(rPivot.position);
            tPivot.add(rPivot);
            for (const rm of radarMeshes) rPivot.attach(rm);
            root.userData.glbRadarSpinner = rPivot;
          }
        }
      }
    );

    return root;
  });
}

export class T72Tank {
  constructor(scene, particles, {
    x = 0, z = 0, ry = 0, yaw = null, faction = 'enemy', variant = null, waypoints = [], driveable = false,
  } = {}) {
    this.scene = scene;
    this.particles = particles;
    this.type = 'tank';
    this.variant = variant || (faction === 'ally' ? 'xm8' : 'type10');
    this.label = this.variant === 'xm8'
      ? 'XM8 AGS TANKI (OPER 707)'
      : this.variant === 'tunguska'
        ? '2K22 TUNGUSKA (ZENIT-AVTOPUSHKA)'
        : 'TYPE-10 DUSHMAN OG‘IR TANKI';
    this.faction = faction;
    this.driveable = driveable;
    this.playerControlled = false;

    const y = getTerrainHeight(x, z);
    this.pos = new THREE.Vector3(x, y, z);
    this.yaw = yaw !== null ? yaw : ry;
    this.speed = 0;
    this.prevSpeed = 0;
    this.turretYaw = 0;
    this.gunPitch = 0.02;
    this.recoil = 0;
    this.trackPhase = 0;

    // Prujinali Osma (Suspension) burchaklari
    this.hullPitch = 0;
    this.hullRoll = 0;
    this.pitchVel = 0;
    this.rollVel = 0;

    this.maxHp = faction === 'ally' ? 980 : (this.variant === 'tunguska' ? 360 : 460);
    this.hp = this.maxHp;
    this.alive = true;
    this.reloadCd = 0;
    this.reloadDuration = this.variant === 'tunguska' ? 0.11 : this.variant === 'xm8' ? 2.3 : 2.8;
    this.burstLeft = 0;
    this.barrelFlip = 1;
    this.turretTossActive = false;
    this.turretTossY = 0;
    this.turretTossVelY = 0;
    this.turretTossSpin = 0;
    this.smokeTimer = 0;
    this.thirdPersonCam = true;

    this.waypoints = waypoints.map((p) => (p.isVector3 ? p.clone() : new THREE.Vector3(p.x, 0, p.z)));
    this.wpIdx = 0;
    this.aiFireCd = 1.6 + Math.random() * 1.4;

    this.mesh = buildT72Mesh(faction, this.variant);
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;
    this.scene.add(this.mesh);

    this.collider = makeBoxCollider(this.pos.x, this.pos.y + 1.2, this.pos.z, 3.6, 2.4, 6.8, 'metal');
  }

  syncCollider() {
    const c = Math.abs(Math.cos(this.yaw));
    const s = Math.abs(Math.sin(this.yaw));
    const halfW = 1.65;
    const halfL = 3.55;
    const rx = halfW * c + halfL * s;
    const rz = halfW * s + halfL * c;
    this.collider.minx = this.pos.x - rx; this.collider.maxx = this.pos.x + rx;
    this.collider.miny = this.pos.y;      this.collider.maxy = this.pos.y + (this.alive ? 2.45 : 1.65);
    this.collider.minz = this.pos.z - rz; this.collider.maxz = this.pos.z + rz;
  }

  _resolveWorldCollisions(worldColliders, obstacles) {
    const rad = 2.25;
    const terrainCfg = getActiveTerrainConfig();
    if (terrainCfg.freeBounds) {
      const fb = terrainCfg.freeBounds;
      if (this.pos.x < fb.minX + rad) { this.pos.x = fb.minX + rad; this.speed *= 0.45; }
      if (this.pos.x > fb.maxX - rad) { this.pos.x = fb.maxX - rad; this.speed *= 0.45; }
      if (this.pos.z < fb.minZ + rad) { this.pos.z = fb.minZ + rad; this.speed *= 0.45; }
      if (this.pos.z > fb.maxZ - rad) { this.pos.z = fb.maxZ - rad; this.speed *= 0.45; }
    } else {
      this.pos.z = Math.max(terrainCfg.minZ + rad, Math.min(terrainCfg.maxZ - rad, this.pos.z));
      const cx = getCanyonCenterX(this.pos.z);
      const hw = Math.max(3.4, getCanyonHalfWidth(this.pos.z) - rad);
      if (this.pos.x < cx - hw) { this.pos.x = cx - hw; this.speed *= 0.55; }
      if (this.pos.x > cx + hw) { this.pos.x = cx + hw; this.speed *= 0.55; }
    }
    if (worldColliders) {
      for (let i = 0; i < worldColliders.length; i++) {
        const b = worldColliders[i];
        if (!b || b === this.collider || b.noSolid || b.broken) continue;
        if (b.maxy - this.pos.y <= 0.62 || this.pos.y + 2.5 < b.miny) continue;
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
          this.speed *= 0.5;
        }
      }
    }
    if (obstacles) {
      for (const ob of obstacles) {
        if (!ob || ob === this) continue;
        const dx = this.pos.x - ob.pos.x;
        const dz = this.pos.z - ob.pos.z;
        const d = Math.hypot(dx, dz);
        const minSep = 5.0;
        if (d < minSep && d > 0.01) {
          const push = (minSep - d) * 0.6;
          this.pos.x += (dx / d) * push;
          this.pos.z += (dz / d) * push;
          this.speed *= 0.55;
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
    const effective = isAntiArmor ? amount : amount * 0.04;
    if (effective < 0.5) return false;
    this.hp = Math.max(0, this.hp - effective);
    this.pitchVel += (Math.random() - 0.5) * 0.25;
    this.rollVel += (Math.random() - 0.5) * 0.25;
    if (this.hp < this.maxHp * 0.45) {
      this.mesh.userData.armorMat.color.setHex(0x272622);
    }
    if (this.hp <= 0) {
      this._destroy();
      return true;
    }
    return false;
  }

  _destroy() {
    this.alive = false;
    const ud = this.mesh.userData;
    ud.armorMat.color.setHex(0x161719);
    this.mesh.traverse((n) => {
      if (n.isMesh && n.material && !Array.isArray(n.material) && n.material.color) {
        n.material = n.material.clone();
        n.material.color.multiplyScalar(0.24);
      }
    });

    if (this.variant === 'tunguska') {
      ud.turret.rotation.z = 0.28;
      if (ud.glbTurretPivot) ud.glbTurretPivot.rotation.z = 0.28;
      this.particles.spawnExplosion(this.pos.clone().setY(this.pos.y + 1.8), 2.55, 'apc');
      sound.apcExplosion ? sound.apcExplosion(this.pos) : sound.explosion(this.pos);
    } else {
      // TANK HALOKATLI PORTLASHI: Boyekomplekt detonatsiyasi + Minora osmonga otilib qulashi (Jack-in-the-Box)!
      this.turretTossActive = true;
      this.turretTossY = 0;
      this.turretTossVelY = 8.8;
      this.turretTossSpin = 4.5;
      this.particles.spawnExplosion(this.pos.clone().setY(this.pos.y + 1.8), 3.1, 'tank');
      sound.tankExplosion ? sound.tankExplosion(this.pos) : sound.explosion(this.pos);
    }
    this.syncCollider();
  }

  fireMainGun(spawnShellFn) {
    if (!this.alive || this.reloadCd > 0) return false;
    this.reloadCd = this.reloadDuration;

    const ud = this.mesh.userData;
    this.mesh.updateMatrixWorld(true);
    const muzzlePos = new THREE.Vector3();
    ud.muzzle.getWorldPosition(muzzlePos);

    const worldTurretYaw = this.yaw + this.turretYaw;
    const cp = Math.cos(this.gunPitch);
    const dir = new THREE.Vector3(
      -Math.sin(worldTurretYaw) * cp,
      Math.sin(this.gunPitch),
      -Math.cos(worldTurretYaw) * cp
    ).normalize();

    if (this.variant === 'tunguska') {
      // 2K22 Tunguska qo'shaloq 30mm 2A38M tezkor avtopushka zarbi (chap/o'ng stvol navbatma-navbat!)
      this.barrelFlip *= -1;
      muzzlePos.x += Math.cos(worldTurretYaw) * (0.62 * this.barrelFlip);
      muzzlePos.z -= Math.sin(worldTurretYaw) * (0.62 * this.barrelFlip);
      muzzlePos.y += 0.45;
      dir.x += (Math.random() - 0.5) * 0.022;
      dir.y += (Math.random() - 0.5) * 0.018;
      dir.z += (Math.random() - 0.5) * 0.022;
      dir.normalize();
      this.pitchVel -= 0.03;
      sound.tunguskaAutocannon ? sound.tunguskaAutocannon(muzzlePos) : sound.btrAutocannon(muzzlePos);
      spawnShellFn?.({
        fromPlayer: this.playerControlled,
        origin: muzzlePos,
        dir,
        speed: 162,
        gravity: 1.4,
        radius: 3.6,
        damage: 65,
        faction: this.faction,
        isHeavyShell: false,
      });
      return true;
    }

    this.recoil = 0.46;
    // 105mm/120mm/125mm to'p otilganda tank korpusi osma prujinalarda orqaga qalqib tushadi!
    this.pitchVel -= Math.cos(this.turretYaw) * 0.36;
    this.rollVel += Math.sin(this.turretYaw) * 0.28;

    sound.tankCannon(this.playerControlled ? null : muzzlePos, this.variant === 'xm8');
    this.particles.spawnExplosion(muzzlePos, 0.92);
    spawnShellFn?.({
      fromPlayer: this.playerControlled,
      origin: muzzlePos,
      dir,
      speed: this.variant === 'xm8' ? 112 : 98,
      gravity: 5.2,
      radius: 13.5,
      damage: 390,
      faction: this.faction,
      isHeavyShell: true,
    });
    return true;
  }

  updateCamera(camera) {
    const worldYaw = this.yaw + this.turretYaw;
    if (this.thirdPersonCam) {
      const backX = Math.sin(worldYaw) * 9.2;
      const backZ = Math.cos(worldYaw) * 9.2;
      const camPos = new THREE.Vector3(
        this.pos.x + backX,
        Math.max(getTerrainHeight(this.pos.x + backX, this.pos.z + backZ) + 1.2, this.pos.y + 3.9),
        this.pos.z + backZ
      );
      camera.position.lerp(camPos, 0.25);
      camera.lookAt(
        this.pos.x - Math.sin(worldYaw) * 24,
        this.pos.y + 1.8 + Math.sin(this.gunPitch) * 24,
        this.pos.z - Math.cos(worldYaw) * 24
      );
    } else {
      camera.position.set(
        this.pos.x - Math.sin(worldYaw) * 1.4,
        this.pos.y + 2.08,
        this.pos.z - Math.cos(worldYaw) * 1.4
      );
      camera.rotation.order = 'YXZ';
      camera.rotation.set(this.gunPitch, worldYaw, 0);
    }
  }

  update(dt, { input, player, enemies, allyTargets, obstacles, worldColliders, spawnShell }) {
    const ud = this.mesh.userData;

    if (!this.alive || this.hp < this.maxHp * 0.55) {
      this.smokeTimer -= dt;
      if (this.smokeTimer <= 0) {
        this.smokeTimer = this.alive ? 0.12 : 0.065;
        this.particles.spawnOne({
          pos: this.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.2, 1.8, (Math.random() - 0.5) * 1.2)),
          vel: new THREE.Vector3((Math.random() - 0.5) * 0.9, 2.5 + Math.random() * 1.5, (Math.random() - 0.5) * 0.9),
          life: 1.5 + Math.random() * 0.7,
          size: this.alive ? 0.36 : 0.58,
          grow: 2.3,
          grav: -0.5,
          color: !this.alive && Math.random() < 0.30 ? 0xff6a1a : 0x22252a,
        });
      }
      if (!this.alive) {
        // Portlagan tank minorasining osmonga uchib qaytib tushishi (Jack-in-the-Box fizikasi)
        if (this.turretTossActive) {
          this.turretTossVelY -= 17.5 * dt;
          this.turretTossY += this.turretTossVelY * dt;
          const spinStep = this.turretTossSpin * dt;
          ud.turret.position.y = 1.34 + Math.max(-0.18, this.turretTossY);
          ud.turret.rotation.z += spinStep;
          ud.turret.rotation.x += spinStep * 0.45;
          if (ud.glbTurretPivot) {
            ud.glbTurretPivot.position.y += this.turretTossVelY * dt;
            ud.glbTurretPivot.rotation.z += spinStep;
            ud.glbTurretPivot.rotation.x += spinStep * 0.45;
          }
          if (this.turretTossY <= -0.15 && this.turretTossVelY < 0) {
            this.turretTossActive = false;
            this.particles?.spawnImpact?.(this.pos.clone().setY(this.pos.y + 1.5), 'metal');
          }
        }
        return;
      }
    }

    if (ud.glbRadarSpinner) {
      ud.glbRadarSpinner.rotation.y += dt * 4.8;
    }

    if (this.reloadCd > 0) this.reloadCd = Math.max(0, this.reloadCd - dt);
    this.recoil *= Math.exp(-9 * dt);
    ud.gunRecoilGroup.position.z = this.recoil;

    let steerInput = 0;
    if (this.playerControlled && input) {
      const throttle = (input.isDown('KeyW') ? 1 : 0) - (input.isDown('KeyS') ? 1 : 0);
      steerInput = (input.isDown('KeyA') ? 1 : 0) - (input.isDown('KeyD') ? 1 : 0);

      const targetSpd = throttle * (throttle >= 0 ? 10.6 : 5.6);
      this.speed += (targetSpd - this.speed) * Math.min(1, dt * 3.4);
      this.yaw += steerInput * dt * 1.18 * (this.speed < -0.5 ? -1 : 1);

      this.turretYaw -= input.dx * 0.0018;
      this.gunPitch = Math.max(-0.10, Math.min(0.36, this.gunPitch - input.dy * 0.0016));

      if (input.wasPressed('KeyV')) {
        this.thirdPersonCam = !this.thirdPersonCam;
        sound.scopeClick(!this.thirdPersonCam);
      }
      if (input.wasMousePressed(0) || input.isMouseDown(0)) {
        if (this.fireMainGun(spawnShell)) {
          player?.addShake(0.68);
        }
      }
      sound.updateVehicleEngine(this.speed / 10.6);
    } else {
      if (this.wpIdx < this.waypoints.length) {
        const wp = this.waypoints[this.wpIdx];
        const dx = wp.x - this.pos.x;
        const dz = wp.z - this.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 4.0) {
          this.wpIdx++;
        } else {
          const wantYaw = Math.atan2(-dx, -dz);
          const diff = ((wantYaw - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          steerInput = Math.max(-1.0, Math.min(1.0, diff * 2.2));
          this.yaw += steerInput * dt;
          let blocked = false;
          if (obstacles) {
            for (const ob of obstacles) {
              if (ob === this) continue;
              const ox = ob.pos.x - this.pos.x;
              const oz = ob.pos.z - this.pos.z;
              const od = Math.hypot(ox, oz);
              const fwdDot = ox * -Math.sin(this.yaw) + oz * -Math.cos(this.yaw);
              if (od < 8.5 && fwdDot > 2.0) { blocked = true; break; }
            }
          }
          const targetSpd = blocked ? 0 : 4.8;
          this.speed += (targetSpd - this.speed) * Math.min(1, dt * 2.5);
        }
      } else {
        this.speed *= Math.exp(-3 * dt);
      }

      let tgtPos = null;
      if (this.faction === 'enemy') {
        let bestD = 145;
        if (allyTargets) {
          for (const at of allyTargets) {
            if (at.alive && at.pos.distanceTo(this.pos) < bestD) {
              bestD = at.pos.distanceTo(this.pos);
              tgtPos = at.pos;
            }
          }
        }
        if (!tgtPos && player?.alive && player.pos.distanceTo(this.pos) < bestD) {
          tgtPos = player.pos;
        }
      } else if (enemies) {
        let bestD = 150;
        for (const e of enemies) {
          if (e.alive && e.pos.distanceTo(this.pos) < bestD) {
            bestD = e.pos.distanceTo(this.pos);
            tgtPos = e.pos;
          }
        }
      }

      if (tgtPos) {
        const dx = tgtPos.x - this.pos.x;
        const dz = tgtPos.z - this.pos.z;
        const dist = Math.hypot(dx, dz);
        const wantWorldYaw = Math.atan2(-dx, -dz);
        const wantLocalYaw = wantWorldYaw - this.yaw;
        const tDiff = ((wantLocalYaw - this.turretYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        this.turretYaw += Math.max(-1.1, Math.min(1.1, tDiff * 2.5)) * dt;

        const dy = (tgtPos.y + 0.9) - (this.pos.y + 1.8);
        const wantPitch = Math.atan2(dy, Math.max(4, dist)) + dist * 0.00045;
        this.gunPitch += (Math.max(-0.08, Math.min(0.28, wantPitch)) - this.gunPitch) * Math.min(1, dt * 3);

        this.aiFireCd -= dt;
        if (this.variant === 'tunguska') {
          if (this.burstLeft > 0 && this.reloadCd <= 0) {
            this.fireMainGun(spawnShell);
            this.burstLeft--;
          } else if (this.aiFireCd <= 0 && Math.abs(tDiff) < 0.25 && dist > 8 && dist < 145) {
            this.burstLeft = 6;
            this.aiFireCd = 2.6 + Math.random() * 1.4;
          }
        } else if (this.aiFireCd <= 0 && Math.abs(tDiff) < 0.22 && dist > 12) {
          this.fireMainGun(spawnShell);
          this.aiFireCd = 4.2 + Math.random() * 2.2;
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

      this.trackPhase += this.speed * dt * 2.4;
      for (const w of ud.wheels) w.rotation.x -= this.speed * dt * 2.6;
      for (const tr of ud.treads) {
        const zWrap = (((tr.baseOffset + this.trackPhase) % 6.48) + 6.48) % 6.48;
        tr.mesh.position.z = -3.0 + zWrap;
      }
    }

    // Relyef qiyaligi + 5-nuqtali zamin tekislash (gusenitsalar yerga botib qolmaydi!)
    const accel = (this.speed - this.prevSpeed) / Math.max(0.008, dt);
    this.prevSpeed = this.speed;
    const hCenter = getTerrainHeight(this.pos.x, this.pos.z);
    const hFront = getTerrainHeight(this.pos.x + fwdX * 2.6, this.pos.z + fwdZ * 2.6);
    const hBack = getTerrainHeight(this.pos.x - fwdX * 2.6, this.pos.z - fwdZ * 2.6);
    const hRight = getTerrainHeight(this.pos.x + rgtX * 1.5, this.pos.z + rgtZ * 1.5);
    const hLeft = getTerrainHeight(this.pos.x - rgtX * 1.5, this.pos.z - rgtZ * 1.5);

    const targetGroundY = Math.max(hCenter, (hFront + hBack + hRight + hLeft) * 0.25 - 0.015) + 0.02;
    this.pos.y += (targetGroundY - this.pos.y) * Math.min(1, dt * 18);

    const targetPitch = Math.max(-0.22, Math.min(0.22, Math.atan2(hFront - hBack, 5.2) + Math.max(-0.06, Math.min(0.06, accel * 0.0038))));
    const targetRoll = Math.max(-0.20, Math.min(0.20, Math.atan2(hRight - hLeft, 3.0) + Math.max(-0.04, Math.min(0.04, steerInput * this.speed * 0.0025))));

    this.pitchVel += (targetPitch - this.hullPitch) * 34 * dt;
    this.pitchVel *= Math.exp(-6.5 * dt);
    this.hullPitch += this.pitchVel * dt;

    this.rollVel += (targetRoll - this.hullRoll) * 38 * dt;
    this.rollVel *= Math.exp(-7.0 * dt);
    this.hullRoll += this.rollVel * dt;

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
