import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, getCanyonCenterX, hasLineOfSight, makeBoxCollider, rayAABB } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import { createStoryCharacter3D } from './shared/worldKit.js';
import { buildAnatomicalSoldier, updateSoldierAnimation } from '../../entities/characterRig.js';
import { buildMi24Mesh, buildMi8TransportMesh, spinHeliRotors } from '../../entities/helicopter.js';
import { sound } from '../../audio/sound.js';
import { createWorldWeaponMesh } from '../../weapons/ak74.js';
import { PrologueFilm } from './shared/PrologueFilm.js';

function faceNegZ(obj, target) {
  const dx = target.x - obj.position.x;
  const dz = target.z - obj.position.z;
  if (dx * dx + dz * dz > 0.0001) {
    obj.rotation.y = Math.atan2(-dx, -dz);
  }
}

let _uzFlagTex = null;
function getUzbekistanFlagTexture() {
  if (_uzFlagTex) return _uzFlagTex;
  if (typeof document === 'undefined') {
    _uzFlagTex = new THREE.DataTexture(new Uint8Array([0, 153, 181, 255]), 1, 1);
    _uzFlagTex.needsUpdate = true;
    return _uzFlagTex;
  }
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#0089a8';
  g.fillRect(0, 0, 256, 41);
  g.fillStyle = '#bd202e';
  g.fillRect(0, 41, 256, 3);
  g.fillStyle = '#f1f5f9';
  g.fillRect(0, 44, 256, 40);
  g.fillStyle = '#bd202e';
  g.fillRect(0, 84, 256, 3);
  g.fillStyle = '#1ca33b';
  g.fillRect(0, 87, 256, 41);

  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(32, 20, 12, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#0089a8';
  g.beginPath();
  g.arc(36, 20, 10, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffffff';
  const rows = [3, 4, 5];
  rows.forEach((cnt, rIdx) => {
    for (let i = 0; i < cnt; i++) {
      const sx = 54 + (5 - cnt) * 9 + i * 9;
      const sy = 10 + rIdx * 9.5;
      g.fillRect(sx, sy, 3.2, 3.2);
    }
  });
  _uzFlagTex = new THREE.CanvasTexture(c);
  _uzFlagTex.colorSpace = THREE.SRGBColorSpace;
  return _uzFlagTex;
}

function spinBTRWheels(btr, distanceDelta, steerAngle = 0, pitchBump = 0, rollBump = 0) {
  if (!btr) return;
  const spinDelta = distanceDelta / 0.56;
  btr.wheelSpin = (btr.wheelSpin || 0) - spinDelta;
  btr.steerAngle = steerAngle;
  btr.hullPitch = pitchBump;
  btr.hullRoll = rollBump;
  const ud = btr.mesh?.userData;
  if (!ud) return;
  if (ud.wheels) {
    for (const w of ud.wheels) {
      w.spinGroup.rotation.x = btr.wheelSpin;
      if (w.canSteer) w.steerPivot.rotation.y = steerAngle;
    }
  }
  if (ud.glbWheelSpinners) {
    for (const sp of ud.glbWheelSpinners) {
      sp.rotation.x = btr.wheelSpin;
    }
  }
  if (ud.hull) {
    ud.hull.rotation.x = pitchBump;
    ud.hull.rotation.z = rollBump;
  }
}

/**
 * WALERON — KINEMATOGRAFIK 5-PARDALI PROLOG: «SARIOSIYO YO‘LI» (AVGUST 2000)
 * 100% Birinchi Shaxs (Tarpedaning o'z ko'zi bilan, qora ekran uzilishlarisiz, barcha dialoglar pastki subtitrda):
 *  - I PARDA («So'nggi Tinch Tong»): Sariosiyo garnizonida tonggi saf, Siroj Po'latov bilan birodarlik suhbati,
 *    uzilgan Uzun 4-post ratsiyasi, bosh ustidan Mi-35M juftligi issiqlik tuzoqlarini (flares) sochib o'tishi va Polkovnik qasamyodi.
 *  - II PARDA («Otish Marrasi va Nogahon Zarba»): Jonli nishon sinovi paytida tog' tomondan otilgan reaktiv snaryad
 *    baza chetidagi minorani larzaga keltiradi! Trevoga sirenasi, Mi-8 havoga ko'tarilishi va BTR-80AK kolonnasi tomon yugurish.
 *  - III PARDA («Uzun Darasi: O'lim Tuzog'i»): BTR-80AK zirhi ustida 360° jonli otishma bilan daraga kirish,
 *    blokpost jangi va qoyadan uchib kelgan RPG-7 raketasining sekinlashtirilgan (Slow-Motion) zarbasi -> Shell-Shock kontuziya!
 *  - IV PARDA («Olovli Dara»): 2 to'lqinli keng ko'lamli tog' jangi, yonayotgan BTR-1, KPVT ko'magi va Burgut-2 vertolyotining qulashi.
 *  - V PARDA («Ikkinchi Tong: OPER 707 Tug'ilishi»): Kul bosgan tumanli dovon, snayper pistirmasi va RPG-7 raketasini
 *    kinematografik kuzatuvchi kamera -> «OPER 707» tarixining boshlanishi!
 */
export class Oper707Prologue extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 'oper707_prologue',
      partNum: 0,
      title: 'Sariosiyo yo‘li',
      loadoutType: 'oper707',
      includeAliInSquad: false,
      deployCaption: '◈ AVGUST 2000 · SURXONDARYO, SARIOSIYO–UZUN SARHADLARI...',
      briefingLines: [
        'PROLOG: SARIOSIYO YO‘LI (AVGUST 2000)',
        'Surxondaryo viloyati · Sariosiyo garnizoni va Uzun tog‘ darasi',
        'Shimoliy Hisor tizmalarida Uzun 4-chegara posti bilan aloqa to‘satdan uzildi.',
        'Serjant «Tarpeda» va mergan Siroj Po‘latov birinchi zirhli kolonna tarkibida olov ichiga kiradi.',
      ],
      briefingDialogues: [
        { speaker: 'TARIXIY XRONIKA', text: '2000-yil avgusti. Surxondaryoning Sariosiyo va Uzun tog‘larida Vatan sarhadlari uchun shiddatli janglar boshlandi.', dur: 5.0 },
      ],
    });

    this.has3DBriefing = false;

    setActiveTerrain({
      minZ: -390,
      maxZ: 55,
      freeBounds: { minX: -52, maxX: 52, minZ: -385, maxZ: 50 },
      centerX(z) {
        if (z > -85) return 0;
        return Math.sin((z + 85) * 0.025) * 9.5;
      },
      halfWidth(z) {
        if (z > -85) return 42;
        if (z > -220) return 18;
        return 22;
      },
      height(x, z) {
        if (z > -82) {
          const edge = Math.max(0, Math.abs(x) - 36);
          return edge * edge * 0.04;
        }
        const t = Math.min(1, (-82 - z) / 260);
        const ridge = t * t * (3 - 2 * t) * 16.5;
        const und = Math.sin(x * 0.16 + z * 0.11) * 0.45 + Math.cos(x * 0.28 - z * 0.19) * 0.22;
        return ridge + und;
      },
    });

    this.film = new PrologueFilm(this.hud.root);
    this.formationSoldiers = [];
    this.friendlyLine = [];
    this.checkpointGuards = [];
    this.propHelis = [];
    this.flyoverHelis = [];
    this.flareProjectiles = [];
    this.horizonSmokeCd = 0;
    this.distantArtilleryCd = 2.4;
    this.convoyBTRs = [];
    this.hullRiders = [];
    this.flyingRockets = [];
    this.rangeTargets = [];
    this.skipKeyCooldown = 0;
    this.rangeShotCount = 0;
    this.alarmTriggered = false;
    this.btrRideActive = false;
    this.btrRideTime = 0;
    this.btrLeadZ = -8;
    this.ambushRocketLaunched = false;
    this.ambushSlowMoTimer = 0;
    this.concussionTimer = 0;
    this.wreckedBtrPos = null;
    this.supportBtr = null;
    this.supportBtrFireCd = 0.8;
    this.heliDownTriggered = false;
    this.secondWaveSpawned = false;
    this.sector4Cleared = false;
    this.crashingGunship = null;
    this.sniperTargetPos = new THREE.Vector3(4.5, 0, -352);
    this.casualtySoldier = null;
    this.rpgFollowRocket = null;
    this.takeoffMi8 = null;

    this._buildEnvironment();
  }

  dispose() {
    this.openingTransition = false;
    sound.stopBaseSiren();
    sound.stopVehicleEngine();
    this.film.dispose();
    super.dispose();
  }

  _buildEnvironment() {
    this.scene.background = new THREE.Color(0xb8a489);
    this.scene.fog = new THREE.FogExp2(0xb29e83, 0.0050);

    const hemi = new THREE.HemisphereLight(0xf0dfc8, 0x5c4f3e, 1.45);
    const sun = new THREE.DirectionalLight(0xffc985, 2.85);
    sun.position.set(78, 46, 28);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -115; sc.right = 115; sc.top = 115; sc.bottom = -115; sc.near = 5; sc.far = 320;
    this.root.add(hemi, sun);
    this.sunLight = sun;
    this.hemiLight = hemi;

    this.map = createMapHelpers(this.root, this.colliders, {
      rockColor: 0x625c52,
      cliffColor: 0x4b463e,
      leafColor: 0x3b4a2e,
    });
    this.barrels = this.map.barrels;

    this.map.buildTerrainMesh({
      width: 135,
      length: 460,
      zCenter: -175,
      segX: 92,
      segZ: 280,
      groundColor: 0x69604d,
      cliffRise: 2.4,
    });
    this.map.buildCanyonCliffs(-85, -380, 8.2);

    // === 1. SARIOSIYO DALA HARBIY GARNIZONI ===
    const paradeGround = new THREE.Mesh(
      new THREE.PlaneGeometry(54, 66),
      this.map.mats.concrete
    );
    const pavingUV = paradeGround.geometry.attributes.uv;
    for (let i = 0; i < pavingUV.count; i++) pavingUV.setXY(i, pavingUV.getX(i) * 9, pavingUV.getY(i) * 11);
    paradeGround.rotation.x = -Math.PI / 2;
    paradeGround.position.set(0, 0.012, -8);
    paradeGround.receiveShadow = true;
    this.root.add(paradeGround);

    const stripes = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.12, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x9c8454, roughness: 0.96, polygonOffset: true, polygonOffsetFactor: -1 }),
      20
    );
    const stripe = new THREE.Object3D();
    stripe.rotation.x = -Math.PI / 2;
    for (let i = 0; i < 20; i++) {
      stripe.position.set(i < 10 ? -21 : 21, 0.018, -35 + (i % 10) * 5.5);
      stripe.updateMatrix();
      stripes.setMatrixAt(i, stripe.matrix);
    }
    this.root.add(stripes);

    this.map.addBunker(0, 32);
    this.map.addWatchtower(-26, 24, 5.8);
    this.map.addWatchtower(26, -38, 5.8);
    this.map.addSandbagWall(-9.5, -42, 5.5, 0.04);
    this.map.addSandbagWall(-1.5, -42, 5.5, 0.0);
    this.map.addSandbagWall(7.5, -42, 5.5, -0.04);

    // O'zbekiston bayrog'i
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 9.6, 10), this.map.mats.steel);
    pole.position.set(-7.5, 4.8, 22);
    pole.castShadow = true;
    const flagGeo = new THREE.PlaneGeometry(2.35, 1.18, 18, 8);
    const flagMat = new THREE.MeshStandardMaterial({
      map: getUzbekistanFlagTexture(),
      roughness: 0.78,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    this.flagMesh = new THREE.Mesh(flagGeo, flagMat);
    this.flagMesh.position.set(-6.32, 8.85, 22);
    this.flagBasePositions = Float32Array.from(flagGeo.attributes.position.array);
    this.root.add(pole, this.flagMesh);

    // Komandirlik stoli, xarita va R-159 dala ratsiyasi
    const cmdTable = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.88, 1.15), this.map.mats.wood);
    cmdTable.position.set(-3.4, 0.44, -13.6);
    cmdTable.castShadow = true;
    this.colliders.push(makeBoxCollider(-3.4, 0.44, -13.6, 2.6, 0.88, 1.15, 'wood'));
    const cmdMap = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 0.85),
      new THREE.MeshStandardMaterial({ color: 0xd8ccb4, roughness: 0.9 })
    );
    cmdMap.rotation.x = -Math.PI / 2;
    cmdMap.position.set(-3.2, 0.89, -13.6);
    const cmdRadio = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.26), this.map.mats.darkIron);
    cmdRadio.position.set(-4.2, 1.02, -13.5);
    this.cmdLedMat = new THREE.MeshBasicMaterial({ color: 0xffaa33 });
    const cmdLed = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), this.cmdLedMat);
    cmdLed.position.set(-4.05, 1.08, -13.36);
    this.root.add(cmdTable, cmdMap, cmdRadio, cmdLed);
    this.map.addSandbagWall(-3.4, -15.2, 3.8, 0.05);

    // Dara o'rtasidagi Sariosiyo Chegara Blokposti (z = -142)
    const cpCx = getCanyonCenterX(-142);
    this.map.addSandbagWall(cpCx - 4.2, -141, 4.2, 0.22);
    this.map.addSandbagWall(cpCx + 4.4, -144, 4.0, -0.18);
    this.map.addCrate(cpCx - 4.8, -139.5, 1.3, 1.0, 1.3, 0.15);

    // Qurol-aslaha stoli va o'q-dori qutilari
    this.armoryPos = new THREE.Vector3(-8.5, 0, -24);
    const rackTable = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.92, 1.35), this.map.mats.wood);
    rackTable.position.set(-8.5, 0.46, -24);
    rackTable.castShadow = true;
    this.root.add(rackTable);
    this.colliders.push(makeBoxCollider(-8.5, 0.46, -24, 5.2, 0.92, 1.35, 'wood'));
    this.ammoCrates.addCrate(-12.2, -24);
    this.ammoCrates.addCrate(2.6, -41.2);

    // Poligon taktik ko'krak-bo'y nishonlari
    this.rangeTargets = [];
    const targetMat = new THREE.MeshStandardMaterial({ color: 0x3b4238, roughness: 0.88 });
    const postMat = this.map.mats.wood;
    for (const tx of [-8.0, -2.6, 2.8, 8.2]) {
      const ty = getTerrainHeight(tx, -68);
      this.map.addSandbagWall(tx, -66.6, 2.2, 0);
      const pivot = new THREE.Group();
      pivot.position.set(tx, ty + 0.35, -68);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.95, 0.10), postMat);
      post.position.y = 0.45;
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.06), targetMat);
      torso.position.y = 1.02;
      torso.castShadow = true;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.06), targetMat);
      head.position.y = 1.52;
      const ring = new THREE.Mesh(
        new THREE.PlaneGeometry(0.20, 0.24),
        new THREE.MeshBasicMaterial({ color: 0xd6cbb5, side: THREE.DoubleSide })
      );
      ring.position.set(0, 1.05, 0.036);
      pivot.add(post, torso, head, ring);
      this.root.add(pivot);

      this.rangeTargets.push({
        pivot,
        down: false,
        recoverTimer: 0,
        aabb: {
          minx: tx - 0.38, maxx: tx + 0.38,
          miny: ty + 0.65, maxy: ty + 2.05,
          minz: -68.25, maxz: -67.75,
        },
      });
    }
    this.map.addBarrel(10.8, -67.5);

    // === 2. UZUN TOG' DARASI VA JANG MARRALARI (z = -95 .. -365) ===
    for (let z = -105; z >= -355; z -= 18) {
      const cx = getCanyonCenterX(z);
      this.map.addBoulder(cx - 5.8, z, 2.2, 1.7, 2.0);
      this.map.addBoulder(cx + 6.0, z - 8, 2.1, 1.6, 1.9);
      this.map.addTree(cx - 11.8, z - 3, 1.05);
      this.map.addTree(cx + 12.0, z + 4, 1.0);
    }

    const ambushCx = getCanyonCenterX(-216);
    this.map.addBoulder(ambushCx + 3.4, -216.5, 2.4, 1.65, 2.1);
    const battleCx = getCanyonCenterX(-255);
    this.map.addSandbagWall(battleCx - 3.6, -242, 4.6, 0.12);
    this.map.addSandbagWall(battleCx + 3.6, -242, 4.6, -0.12);
    this.ammoCrates.addCrate(battleCx + 1.8, -240);
    this.map.addSandbagWall(getCanyonCenterX(-298) - 3.2, -298, 4.4, 0.08);
    this.map.addSandbagWall(getCanyonCenterX(-302) + 3.4, -302, 4.2, -0.10);
    this.ammoCrates.addCrate(getCanyonCenterX(-298) - 1.5, -296);

    // 2-kun yakunidagi baland qoya snayper minorasi (z = -352) — RPG tekkanda portlab parchalanadi!
    const snCx = getCanyonCenterX(-352) + 3.5;
    const snY = getTerrainHeight(snCx, -352);
    this.sniperTargetPos.set(snCx, snY + 4.4, -352);
    this.sniperTowerGroup = new THREE.Group();
    this.sniperTowerGroup.position.set(snCx, snY, -352);
    const tWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b4d32, roughness: 0.88 });
    const tStoneMat = new THREE.MeshStandardMaterial({ color: 0x6d6a62, roughness: 0.92 });
    const tRoofMat = new THREE.MeshStandardMaterial({ color: 0x3b4248, metalness: 0.55, roughness: 0.5 });
    // 4 ta mustahkam tayanch ustun
    for (const [ox, oz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.8, 0.32), tWoodMat);
      post.position.set(ox, 2.4, oz);
      post.castShadow = true;
      this.sniperTowerGroup.add(post);
    }
    // Tosh-beton poydevor va 2-qavat snayper maydonchasi
    const tBase = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.1, 3.8), tStoneMat);
    tBase.position.y = 0.55;
    const tDeck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.32, 3.8), tWoodMat);
    tDeck.position.y = 4.65;
    const tFrontWall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.15, 0.28), tStoneMat);
    tFrontWall.position.set(0, 5.35, 1.76);
    const tRoof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 4.2), tRoofMat);
    tRoof.position.y = 6.95;
    for (const [ox, oz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
      const topPost = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.2, 0.22), tWoodMat);
      topPost.position.set(ox, 5.8, oz);
      this.sniperTowerGroup.add(topPost);
    }
    this.sniperTowerGroup.add(tBase, tDeck, tFrontWall, tRoof);
    this.root.add(this.sniperTowerGroup);
    this.sniperTowerCollider = makeBoxCollider(snCx, snY + 3.4, -352, 4.0, 6.8, 4.0, 'wood', this.sniperTowerGroup);
    this.colliders.push(this.sniperTowerCollider);
    this.map.addSandbagWall(snCx, -346, 4.5, 0);
    this.map.addBarrel(snCx - 1.4, -350);
  }

  raycastTargets(origin, dir, maxDist) {
    if (this.sector !== 2) return null;
    let bestT = maxDist;
    let bestTarget = null;
    for (const rt of this.rangeTargets) {
      if (rt.down) continue;
      const t = rayAABB(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, rt.aabb, bestT);
      if (t >= 0 && t < bestT) {
        bestT = t;
        bestTarget = rt;
      }
    }
    if (!bestTarget) return null;
    bestTarget.down = true;
    bestTarget.recoverTimer = 3.2;
    bestTarget.pivot.rotation.x = -Math.PI / 2.2;
    const hitPoint = origin.clone().addScaledVector(dir, bestT);
    sound.bulletImpact(hitPoint, 'metal');
    const headY = bestTarget.aabb.maxy - 0.34;
    this._recordRangeProgress(1);
    return {
      point: hitPoint,
      headshot: hitPoint.y >= headY,
      friendly: false,
    };
  }

  _clearSceneProps() {
    for (const s of this.formationSoldiers) this.root.remove(s.mesh);
    this.formationSoldiers = [];
    for (const f of this.friendlyLine) this.root.remove(f.mesh);
    this.friendlyLine = [];
    for (const cg of this.checkpointGuards) this.root.remove(cg.mesh);
    this.checkpointGuards = [];
    for (const fl of this.flareProjectiles) this.root.remove(fl.mesh);
    this.flareProjectiles = [];
    for (const h of this.propHelis) this.root.remove(h.mesh);
    this.propHelis = [];
    for (const fh of this.flyoverHelis) this.root.remove(fh.mesh);
    this.flyoverHelis = [];
    for (const r of this.hullRiders) {
      if (r.mesh.parent) r.mesh.parent.remove(r.mesh);
    }
    this.hullRiders = [];
    for (const r of this.flyingRockets) this.root.remove(r.mesh);
    this.flyingRockets = [];
    if (this.generalActor) {
      this.root.remove(this.generalActor);
      this.generalActor = null;
    }
    if (this.casualtySoldier) {
      this.root.remove(this.casualtySoldier);
      this.casualtySoldier = null;
    }
    if (this.rpgFollowRocket) {
      this.root.remove(this.rpgFollowRocket.mesh);
      this.rpgFollowRocket = null;
    }
    this.takeoffMi8 = null;
    this.crashingGunship = null;
    this.btrRideActive = false;
    this.ambushSlowMoTimer = 0;
    this.wreckedBtrPos = null;
    this.supportBtr = null;
  }

  _spawnBaseFormationAndVehicles() {
    this._clearSceneProps();
    this.vehicles.dispose();

    const addBaseSoldier = ({ role, wep, x, z, yaw = 0, variant = 0, crouched = false, aiming = false, seed = 0, tag = 'platoon' }) => {
      const y = getTerrainHeight(x, z) + 0.015;
      const mesh = buildAnatomicalSoldier({
        role,
        weaponId: wep,
        variant,
        cacheKey: `prol_v6_${role}_${wep || 'unarmed'}_${variant}`,
      });
      mesh.position.set(x, y, z);
      mesh.rotation.y = yaw;
      this.root.add(mesh);
      updateSoldierAnimation(mesh.userData, { dt: 0.016, speed: 0, crouched, aiming, idleSeed: seed });
      this.formationSoldiers.push({
        mesh,
        targetPos: new THREE.Vector3(x, y, z),
        moveSpeed: 0,
        faceYaw: yaw,
        baseCrouch: crouched,
        baseAim: aiming,
        seed,
        wep,
        tag,
        isRangeShooter: false,
      });
    };

    // 1. Markaziy Chegara Vzvodi (Tarpeda x=0, z=-7.6 da Siroj Po'latov bilan yelkama-yelka!)
    const platoonRoles = [
      ['ally_recon', 'svd'], ['ally_assault', 'ak74'], ['ally_heavy', 'pkm'],
      ['ally_leader', 'ak74'], ['ally_assault', 'rpg'], ['ally_recon', 'sr3m'], ['ally_assault', 'ak74'],
    ];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 7; c++) {
        if (r === 2 && c === 3) continue; // Tarpedaning safdagi o'rni!
        const jitterX = Math.sin(r * 5.1 + c * 2.7) * 0.06;
        const sx = (c - 3) * 1.92 + jitterX;
        const sz = -3.2 - r * 2.2;
        if (r === 2 && c === 2) {
          addBaseSoldier({ role: 'siroj', wep: 'svd', x: sx, z: sz, yaw: -0.10, variant: 0, seed: 1.1, tag: 'siroj_base' });
        } else if (r === 2 && c === 4) {
          addBaseSoldier({ role: 'ally_leader', wep: 'ak74', x: sx, z: sz, yaw: 0.05, variant: 1, seed: 2.2 });
        } else {
          const [role, wep] = platoonRoles[(r * 3 + c) % platoonRoles.length];
          addBaseSoldier({ role, wep, x: sx, z: sz, yaw: 0, variant: (r + c) % 3, seed: r * 2.7 + c * 1.4 });
        }
      }
    }

    // 2. Komandirlik ratsiya stoli va otish marrasi ofitserlari
    addBaseSoldier({ role: 'ally_leader', wep: 'ak74', x: -3.2, z: -12.4, yaw: Math.PI - 0.35, variant: 2, seed: 4.1, tag: 'hq_guard' });
    addBaseSoldier({ role: 'ally_recon', wep: 'svd', x: 3.4, z: -13.8, yaw: 0.22, variant: 1, crouched: true, aiming: true, seed: 5.3, tag: 'hq_guard' });
    addBaseSoldier({ role: 'ally_leader', wep: 'ak74', x: -3.6, z: -39.6, yaw: -0.45, variant: 0, seed: 6.2, tag: 'instructor' });
    addBaseSoldier({ role: 'ally_recon', wep: 'svd', x: 6.4, z: -41.2, yaw: 0, variant: 2, crouched: true, aiming: true, seed: 7.1, tag: 'range_ready' });

    // 3. BTR-80AK va Mi-8 ekipajlari
    addBaseSoldier({ role: 'ally_leader', wep: 'ak74', x: -13.6, z: -9.5, yaw: Math.PI / 2, variant: 1, seed: 8.4, tag: 'btr_crew' });
    addBaseSoldier({ role: 'ally_assault', wep: 'ak74', x: -14.1, z: -20.5, yaw: 1.9, variant: 2, crouched: true, seed: 9.1, tag: 'btr_crew' });
    addBaseSoldier({ role: 'ally_recon', wep: 'sr3m', x: 18.2, z: -29.5, yaw: -1.2, variant: 0, crouched: true, aiming: true, seed: 3.7, tag: 'heli_crew' });
    addBaseSoldier({ role: 'ally_assault', wep: 'pkm', x: 18.8, z: -33.8, yaw: -1.5, variant: 1, seed: 4.9, tag: 'heli_crew' });

    // Kuzatuv minorasidagi mergan
    const towerSn = buildAnatomicalSoldier({ role: 'ally_recon', weaponId: 'svd', variant: 1, cacheKey: 'prol_v6_tower_sniper' });
    towerSn.position.set(26, getTerrainHeight(26, -38) + 5.86, -38);
    towerSn.rotation.y = 0.15;
    this.root.add(towerSn);
    updateSoldierAnimation(towerSn.userData, { dt: 0.016, speed: 0, aiming: true, idleSeed: 2.9 });
    this.formationSoldiers.push({
      mesh: towerSn,
      targetPos: towerSn.position.clone(),
      moveSpeed: 0,
      faceYaw: 0.15,
      baseCrouch: false,
      baseAim: true,
      seed: 2.9,
      wep: 'svd',
      tag: 'tower_sniper',
      isRangeShooter: false,
    });

    // Garnizon Komandiri (Polkovnik Rustamov)
    this.generalActor = createStoryCharacter3D('general');
    this.generalActor.position.set(0, getTerrainHeight(0, -16.8) + 0.015, -16.8);
    this.generalActor.rotation.y = Math.PI;
    this.root.add(this.generalActor);

    // Chap qanotda 3 ta BTR-80AK kolonnasi va o'ngda 2 ta jangovar tank
    this.convoyBTRs = [
      this.vehicles.addBTR({ x: -16.5, z: -22, ry: 0, faction: 'ally', holdPosition: true }),
      this.vehicles.addBTR({ x: -16.5, z: -10, ry: 0, faction: 'ally', holdPosition: true }),
      this.vehicles.addBTR({ x: -16.5, z: 2, ry: 0, faction: 'ally', holdPosition: true }),
    ];
    this.baseTank1 = this.vehicles.addTank({ x: 19.5, z: -2, ry: 0, faction: 'ally', holdPosition: true });
    this.baseTank2 = this.vehicles.addTank({ x: 19.5, z: -16, ry: 0, faction: 'ally', holdPosition: true });

    // Maydonchadagi Mi-8 (trevogada havoga ko'tariladi!) va bosh ustidan uchib o'tuvchi Mi-35M juftligi
    const mi8 = buildMi8TransportMesh('ally');
    mi8.position.set(22, getTerrainHeight(22, -32) + 1.22, -32);
    this.root.add(mi8);
    this.takeoffMi8 = { mesh: mi8, rotorSpd: 16.0, takingOff: false, liftT: 0 };
    this.propHelis.push(this.takeoffMi8);

    for (let i = 0; i < 2; i++) {
      const hind = buildMi24Mesh('ally');
      hind.position.set(-6.5 + i * 13, 16.8 + i * 2.4, 62 + i * 22);
      hind.rotation.x = -0.10;
      this.root.add(hind);
      this.flyoverHelis.push({ mesh: hind, speed: 31 + i * 2, baseX: -6.5 + i * 13, alt: 16.8 + i * 2.4, flared: false });
    }

    // Dara o'rtasidagi Sariosiyo chegara blokposti posbonlari (z = -142)
    const cpCx = getCanyonCenterX(-142);
    for (const [ox, oz, role, wep, varIdx] of [
      [-3.4, -141.8, 'ally_leader', 'ak74', 0],
      [3.6, -144.6, 'ally_recon', 'svd', 1],
      [-2.1, -143.2, 'ally_assault', 'pkm', 2],
    ]) {
      const gx = cpCx + ox;
      const gy = getTerrainHeight(gx, oz);
      const gm = buildAnatomicalSoldier({ role, weaponId: wep, variant: varIdx, cacheKey: `prol_v6_cp_${role}_${varIdx}` });
      gm.position.set(gx, gy, oz);
      gm.rotation.y = ox < 0 ? -0.35 : 0.35;
      this.root.add(gm);
      this.checkpointGuards.push({ mesh: gm, fireCd: 0.35 + Math.random() * 0.6, wep, seed: varIdx * 1.7 });
    }
  }

  _assignRangeDrillPositions() {
    for (let i = 0; i < this.formationSoldiers.length; i++) {
      const s = this.formationSoldiers[i];
      if (s.tag === 'tower_sniper') continue;
      if (s.tag === 'siroj_base') {
        s.targetPos.set(-4.8, getTerrainHeight(-4.8, -41.0) + 0.015, -41.0);
        s.moveSpeed = 4.3;
        s.faceYaw = 0;
        s.isRangeShooter = true;
        continue;
      }
      if (s.tag === 'instructor') {
        s.faceYaw = -0.35;
        continue;
      }
      if (s.tag === 'range_ready') {
        s.isRangeShooter = true;
        continue;
      }
      s.isRangeShooter = false;
      if (i < 5) {
        const tx = i < 3 ? (-10.2 + i * 2.1) : (4.2 + (i - 3) * 2.2);
        s.targetPos.set(tx, getTerrainHeight(tx, -41.2) + 0.015, -41.2);
        s.moveSpeed = 3.8 + (i % 3) * 0.4;
        s.faceYaw = 0;
        s.isRangeShooter = true;
      } else if (i < 13) {
        const k = i - 5;
        const tx = 15.5 + (k % 3) * 1.7;
        const tz = -25 - Math.floor(k / 3) * 2.3;
        s.targetPos.set(tx, getTerrainHeight(tx, tz) + 0.015, tz);
        s.moveSpeed = 3.5;
        s.faceYaw = -Math.PI / 2;
      } else {
        const k = i - 13;
        const tx = -13.6 + (k % 2) * 1.5;
        const tz = 2 - Math.floor(k / 2) * 3.4;
        s.targetPos.set(tx, getTerrainHeight(tx, tz) + 0.015, tz);
        s.moveSpeed = 3.3;
        s.faceYaw = Math.PI / 2;
      }
    }
  }

  _transitionToRangeLive() {
    if (this.sector !== 1) return;
    this.sector = 2;
    this.sceneTimer = 0;
    this.rangeShotCount = 0;
    this.alarmTriggered = false;
    this.film.hide();
    this.saveCheckpoint(2);

    this._assignRangeDrillPositions();
    if (this.generalActor) {
      this.generalActor.rotation.y = -0.5;
    }

    this.pickups.spawnDroppedWeapon({ weaponId: 'svd', pos: new THREE.Vector3(-10.0, 1.05, -24), yaw: 0.15 });
    this.pickups.spawnDroppedWeapon({ weaponId: 'pkm', pos: new THREE.Vector3(-8.5, 1.05, -24), yaw: 0.0 });
    this.pickups.spawnDroppedWeapon({ weaponId: 'rpg', pos: new THREE.Vector3(-7.0, 1.05, -24), yaw: -0.15 });

    this.hud.showToast('OTISH MARRASI · NISHONLARNI URIB QUROLNI SINOVDAN O‘TKAZING');
    this.hud.setObjective('OTISH MARRASIDAN 3 TA NISHONNI YIQITING (0/3)', new THREE.Vector3(0, 1.2, -42));
    this.radio.clear();
    this.radio.play([
      { delay: 250, speaker: 'SIROJ PO‘LATOV', text: 'Tarpeda, yur marraga! Qurol stolidan o‘zingga ma’qul stvolni tanla — qani, uzoq nishonlarni kim aniqroq urar ekan!', dur: 4.8 },
    ]);
  }

  _recordRangeProgress(points = 1) {
    if (this.sector !== 2 || this.alarmTriggered) return;
    this.rangeShotCount = Math.min(3, this.rangeShotCount + points);
    this.hud.setObjective(`OTISH MARRASIDAN 3 TA NISHONNI YIQITING (${this.rangeShotCount}/3)`, new THREE.Vector3(0, 1.2, -68));
    if (this.rangeShotCount >= 3) {
      this._launchIncomingPerimeterStrike();
    }
  }

  _launchIncomingPerimeterStrike() {
    if (this.alarmTriggered) return;
    this.alarmTriggered = true;

    // Tog' tomondan uchib kelib baza chetidagi istehkom yonida portlaydigan nogahon reaktiv snaryad!
    const fromSky = new THREE.Vector3(24, 38, -145);
    const impactPos = new THREE.Vector3(19.5, getTerrainHeight(19.5, -45) + 0.5, -45);
    sound.rocketLaunch(fromSky);

    const shellGrp = new THREE.Group();
    const shellBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.10, 1.05, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe082 })
    );
    shellBody.rotation.x = Math.PI / 2;
    shellGrp.add(shellBody);
    shellGrp.position.copy(fromSky);
    shellGrp.lookAt(impactPos);
    this.root.add(shellGrp);

    this.flyingRockets.push({
      mesh: shellGrp,
      targetPos: impactPos,
      speed: 88,
      onHit: (hitPt) => {
        this.particles.spawnExplosion(hitPt, 2.85, 'rpg');
        sound.explosion(hitPt);
        this.renderer?.triggerShockwave?.(1.05);
        this.player.addShake(0.95);
        this.wreckedPerimeterFire = hitPt.clone();
        this._triggerLiveBorderAlarm(true);
      },
    });
  }

  _triggerLiveBorderAlarm(alreadyMarked = false) {
    if (this.alarmTriggered && !alreadyMarked) return;
    this.alarmTriggered = true;
    this.sector = 3;
    this.sceneTimer = 0;
    this.saveCheckpoint(3);

    if (this.cmdLedMat) this.cmdLedMat.color.setHex(0xff2424);
    sound.startBaseSiren();
    this.radio.after(7200, () => sound.stopBaseSiren());
    this.player.refillAllAmmo();

    // Barcha askarlar o'quvni to'xtatib BTR kolonnasi va Mi-8 bortiga yuguradi, Mi-8 esa havoga ko'tariladi!
    for (let i = 0; i < this.formationSoldiers.length; i++) {
      const s = this.formationSoldiers[i];
      if (s.tag === 'tower_sniper') continue;
      s.isRangeShooter = false;
      s.moveSpeed = 5.6 + (i % 3) * 0.5;
      if (s.tag === 'siroj_base') {
        const btr = this.convoyBTRs[1] || this.convoyBTRs[0];
        const tx = (btr ? btr.pos.x : -16.5) + 2.4;
        const tz = (btr ? btr.pos.z : -10) + 0.8;
        s.targetPos.set(tx, getTerrainHeight(tx, tz) + 0.015, tz);
        s.faceYaw = Math.PI / 2;
      } else if (i % 2 === 0) {
        const bIdx = i % 3;
        const btr = this.convoyBTRs[bIdx];
        const tx = (btr ? btr.pos.x : -16.5) + 2.6 + (i % 2) * 0.9;
        const tz = (btr ? btr.pos.z : -10) + ((i % 3) - 1) * 1.4;
        s.targetPos.set(tx, getTerrainHeight(tx, tz) + 0.015, tz);
        s.faceYaw = Math.PI / 2;
      } else {
        const tx = 16.5 + (i % 3) * 1.2;
        const tz = -26 - (i % 4) * 1.3;
        s.targetPos.set(tx, getTerrainHeight(tx, tz) + 0.015, tz);
        s.faceYaw = -Math.PI / 2;
      }
    }
    if (this.takeoffMi8) {
      this.takeoffMi8.rotorSpd = 34;
      this.takeoffMi8.takingOff = true;
    }

    const boardBtr = this.convoyBTRs[1] || this.convoyBTRs[0];
    const boardPos = boardBtr ? boardBtr.pos.clone().add(new THREE.Vector3(2.4, 0, 0)) : new THREE.Vector3(-14.2, 0, -10);

    this.hud.showToast('⚠ JANGOVAR TREVOGA: UZUN 4-POSTIGA YIRIK HUJUM BOSHLANDI!');
    this.hud.setObjective('TEZKOR: ZIRHLI BTR-80AK KOLONNASIGA YUGURING VA CHIQING [E]', boardPos);

    this.radio.clear();
    this.radio.after(7200, () => sound.stopBaseSiren());
    this.radio.play([
      { delay: 120, speaker: 'UZUN 4-POST (FAVQULODDA)', text: 'SARIOSIYO!! Bu mashq emas — Uzun darasidan og‘ir qurolli guruh yorib o‘tdi! Minomyotdan urishyapti, post qamalda!!', dur: 4.5 },
      { delay: 4900, speaker: 'POLKOVNIK RUSTAMOV', text: 'JANGOVAR TREVOGA!! O‘quv to‘xtatilsin — birinchi zirhli guruh darhol BTR kolonnasiga chiqsin! Uzun postini qamaldan chiqaramiz!', dur: 4.8 },
      { delay: 10000, speaker: 'SIROJ PO‘LATOV', text: 'Tarpeda, eshitdingmi?! Bu haqiqiy urush — tez yugur, ikkinchi BTR zirhiga chiqamiz!', dur: 4.2 },
    ]);

    this.interactables = [];
    this.addInteractable({
      pos: boardPos,
      radius: 6.2,
      label: 'BTR-80AK ZIRHIGA CHIQISH (UZUN DARASIGA YURISH)',
      onUse: () => this._beginFirstPersonBTRConvoyRide(),
    });
  }

  _beginFirstPersonBTRConvoyRide() {
    if (this.btrRideActive) return;
    this.btrRideActive = true;
    this.btrRideTime = 0;
    this.btrLeadZ = -22;
    this.ambushRocketLaunched = false;
    this.ambushSlowMoTimer = 0;
    this.cutsceneCamera = null;

    sound.stopBaseSiren();
    sound.startVehicleEngine(false);
    this.interactables = [];
    this.hud.setInteractPrompt(null);
    this.player.crouched = true;
    this.player.yaw = 0;
    this.player.pitch = 0.02;

    // BTR zirhi ustida Siroj va razvedkachi (oyoqlari aynan zirh tomida y=1.98 da — korpus ichiga botmaydi!)
    const playerBtr = this.convoyBTRs[1];
    if (playerBtr) {
      const sirojRider = buildAnatomicalSoldier({ role: 'siroj', weaponId: 'svd', cacheKey: 'prol_v6_rider_siroj' });
      sirojRider.position.set(-0.62, 1.98, 1.15);
      sirojRider.rotation.y = 0.08;
      playerBtr.mesh.add(sirojRider);
      updateSoldierAnimation(sirojRider.userData, { dt: 0.016, speed: 0, kneeling: true, aiming: true, idleSeed: 1.2 });
      this.hullRiders.push({ mesh: sirojRider, seed: 1.2 });

      const reconRider = buildAnatomicalSoldier({ role: 'ally_recon', weaponId: 'sr3m', variant: 1, cacheKey: 'prol_v6_rider_recon' });
      reconRider.position.set(-0.58, 1.98, 2.18);
      reconRider.rotation.y = 0.24;
      playerBtr.mesh.add(reconRider);
      updateSoldierAnimation(reconRider.userData, { dt: 0.016, speed: 0, kneeling: true, aiming: true, idleSeed: 2.4 });
      this.hullRiders.push({ mesh: reconRider, seed: 2.4 });
    }
    const leadBtr = this.convoyBTRs[0];
    if (leadBtr) {
      for (const [rx, rz, role, wep, varIdx] of [[-0.60, 0.88, 'ally_leader', 'ak74', 0], [0.60, 1.28, 'ally_heavy', 'pkm', 1]]) {
        const rm = buildAnatomicalSoldier({ role, weaponId: wep, variant: varIdx, cacheKey: `prol_v6_rider_${role}_${wep}` });
        rm.position.set(rx, 1.98, rz);
        leadBtr.mesh.add(rm);
        updateSoldierAnimation(rm.userData, { dt: 0.016, speed: 0, kneeling: true, aiming: true, idleSeed: rx });
        this.hullRiders.push({ mesh: rm, seed: rx + 2 });
      }
    }

    // Dara qoyalarida BTR karvoniga pistirma o'ti ochuvchi tirik jangarilar (o'yinchi BTR ustidan turib ularni otishi mumkin!)
    this.spawner.clear();
    const cliffScouts = [
      { x: getCanyonCenterX(-158) - 8.5, z: -158, role: 'rifle', fixedPos: true },
      { x: getCanyonCenterX(-174) + 9.2, z: -174, role: 'sniper', fixedPos: true },
      { x: getCanyonCenterX(-192) - 8.8, z: -192, role: 'rifle', fixedPos: true },
      { x: getCanyonCenterX(-206) + 8.6, z: -206, role: 'rpg', fixedPos: true },
    ];
    this.spawner.spawnWave(cliffScouts);

    // Havoda dara bo'ylab karvon tepasidan uchib boruvchi Mi-24 zarba vertolyotlari
    this.flyoverHelis.forEach((fh) => this.root.remove(fh.mesh));
    this.flyoverHelis = [];
    for (let i = 0; i < 2; i++) {
      const hind = buildMi24Mesh('ally');
      this.root.add(hind);
      this.flyoverHelis.push({ mesh: hind, offsetX: i === 0 ? -7.5 : 8.2, offsetZ: i === 0 ? -16 : 6, alt: 18.5 + i * 3.5 });
    }

    this.film.show('UZUN DARASI · AVGUST 2000', 'Olovli yo‘lak');
    this.hud.setObjective('BTR ZIRHIDAN QOYADAGI JANGARILARGA O‘T OCHING · [SPACE] PISTIRMAGACHA O‘TISH');
    this.hud.showToast('ZIRHLI KOLONNA DARAGA KIRDI · BTR USTIDAN NISHONGA OLIB OTISHINGIZ MUMKIN!');

    this.radio.clear();
    this.radio.play([
      { delay: 250, speaker: 'KOLONNA KOMANDIRI', text: 'Zirh ustidagi guruh — qurollarni shay tuting! Uzun darasiga kiryapmiz, Burgut vertolyotlari tepamizni yopib boryapti!', dur: 4.5 },
      { delay: 5100, speaker: 'SIROJ PO‘LATOV', text: 'Tarpeda, qoyalardagi chaqnashlarni ko‘ryapsanmi?! Blokpostga hujum qilishyapti — zirh ustidan ularni nishonga ol!', dur: 4.5 },
      { delay: 10100, speaker: 'BLOKPOST KOMANDIRI', text: 'Kolonna, to‘xtamang!! Yuqori torlikda katta pistirma bor — qoyalar to‘la granatomyotchi!', dur: 4.2 },
    ]);
  }

  _detonateLiveConvoyAmbush(hitPos) {
    this.btrRideActive = false;
    this.ambushSlowMoTimer = 0;
    this.film.hide();
    sound.stopVehicleEngine();

    this.particles.spawnExplosion(hitPos, 3.25, 'rpg');
    sound.explosion(hitPos);
    sound.shellShock?.(3.8);
    this.renderer?.triggerShockwave?.(1.35);
    this.hud.showFlash(0.68);
    this.player.addShake(1.3);
    this.concussionTimer = 2.05;

    const leadBtr = this.convoyBTRs[0];
    if (leadBtr) {
      leadBtr.yaw = -0.34;
      leadBtr.mesh.rotation.y = -0.34;
      leadBtr.syncCollider?.();
      this.wreckedBtrPos = leadBtr.pos.clone();
    }

    const playerBtr = this.convoyBTRs[1];
    if (playerBtr) {
      playerBtr.yaw = 0.28;
      playerBtr.mesh.rotation.y = 0.28;
      playerBtr.syncCollider?.();
      this.supportBtr = playerBtr;
    }
    for (const r of this.hullRiders) {
      if (r.mesh.parent) r.mesh.parent.remove(r.mesh);
    }
    this.hullRiders = [];
    for (const fh of this.flyoverHelis) this.root.remove(fh.mesh);
    this.flyoverHelis = [];
    for (const h of this.propHelis) this.root.remove(h.mesh);
    this.propHelis = [];
    for (const s of this.formationSoldiers) this.root.remove(s.mesh);
    this.formationSoldiers = [];

    const dropZ = playerBtr ? playerBtr.pos.z + 1.5 : -215;
    const dropX = getCanyonCenterX(dropZ) + 2.2;
    this.player.pos.set(dropX, getTerrainHeight(dropX, dropZ), dropZ);
    this.player.vel.set(0, 0, 0);
    this.player.crouched = true;
    this.player.respawnInvuln = 2.5;

    this._activateSector4Battle(true);
  }

  _activateSector4Battle(fromSeamlessAmbush = false) {
    this.sector = 4;
    this.sceneTimer = 0;
    this.cutsceneCamera = null;
    this.heliDownTriggered = false;
    this.secondWaveSpawned = false;
    this.sector4Cleared = false;
    this.crashingGunship = null;
    this.spawner.clear();
    this.saveCheckpoint(4);

    if (!fromSeamlessAmbush) {
      this._clearSceneProps();
      this.vehicles.dispose();
      this.helis.dispose();
      const startCx = getCanyonCenterX(-216);
      this.player.reset(new THREE.Vector3(startCx + 1.8, getTerrainHeight(startCx + 1.8, -216), -216), 0);
      this.player.refillAllAmmo();

      const wreckX = getCanyonCenterX(-228) - 1.2;
      const wreckBtr = this.vehicles.addBTR({ x: wreckX, z: -228, ry: -0.34, faction: 'ally', holdPosition: true });
      this.wreckedBtrPos = wreckBtr.pos.clone();
      const supX = getCanyonCenterX(-215) - 2.0;
      this.supportBtr = this.vehicles.addBTR({ x: supX, z: -215, ry: 0.28, faction: 'ally', holdPosition: true });
    }

    this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: false });

    const squadLineup = [
      [-3.8, -223, 'ally_leader', 'ak74', 0],
      [5.4, -230, 'ally_heavy', 'pkm', 1],
      [-4.6, -239, 'ally_recon', 'svd', 1],
      [4.6, -243, 'ally_assault', 'ak74', 2],
      [-2.2, -245, 'ally_recon', 'sr3m', 0],
    ];
    for (const [fx, fz, role, wep, varIdx] of squadLineup) {
      const wx = getCanyonCenterX(fz) + fx;
      const wy = getTerrainHeight(wx, fz);
      const m = buildAnatomicalSoldier({ role, weaponId: wep, variant: varIdx, cacheKey: `prol_v6_battle_${role}_${wep}_${varIdx}` });
      m.position.set(wx, wy, fz);
      this.root.add(m);
      this.friendlyLine.push({ mesh: m, weaponId: wep, fireCd: 0.45 + Math.random() * 0.65, seed: Math.random() * 5 });
    }

    this.helis.spawnOrbitingGunship({
      center: new THREE.Vector3(getCanyonCenterX(-275), getTerrainHeight(0, -275), -275),
      radius: 42,
      altitude: 25,
      duration: 180,
    });

    const gunship2 = buildMi24Mesh('ally');
    gunship2.position.set(getCanyonCenterX(-265) - 18, getTerrainHeight(0, -265) + 25, -250);
    this.root.add(gunship2);
    this.gunship2Obj = gunship2;

    const wave1 = [];
    const positions = [
      [-4.2, -252, 'assault'], [4.6, -258, 'rpg'], [-6.5, -266, 'sniper'], [2.8, -272, 'heavy'],
      [-3.5, -280, 'cqb'], [5.4, -286, 'assault'], [0.5, -291, 'commander'], [-5.2, -296, 'sniper'],
    ];
    for (const [ox, ez, role] of positions) {
      const ex = getCanyonCenterX(ez) + ox;
      wave1.push({ x: ex, z: ez, role, ambush: true });
    }
    this.spawner.spawnWave(wave1);

    this.hud.showToast('KONTUZIYADAN TURING! TOSH PANASIDAN PISTIRMANI YORIB O‘TING!');
    this.hud.setObjective('UZUN DARASIDAGI PISTIRMA GURUHINI YO‘Q QILING (1-MARRA)', new THREE.Vector3(getCanyonCenterX(-275), getTerrainHeight(0, -275), -275));

    this.radio.clear();
    this.radio.play([
      { delay: 200, speaker: 'SIROJ PO‘LATOV', text: 'Tarpeda!! Ko‘zingni och, birodar — oldingi BTR portladi! Tosh ortiga o‘t, qoyalardan siqib kelishyapti!', dur: 4.8 },
      { delay: 5400, speaker: 'BURGUT-1 (MI-24)', text: 'Zirhli guruh, chidab turing! Qoyadagi o‘t nuqtalariga raketa zarbasini boshlayapmiz!', dur: 4.2 },
    ]);
  }

  _onEnterSector(sector) {
    this.interactables = [];
    this.skipKeyCooldown = 0.45;
    this.sceneTimer = 0;
    this.openingTransition = false;
    this.wreckedPerimeterFire = null;
    this.film.hide();

    if (sector === 1) {
      this._spawnBaseFormationAndVehicles();
      const standY = getTerrainHeight(0, -7.6) + 0.015;
      this.player.reset(new THREE.Vector3(0, standY, -7.6), 0);
      this.squad.dispose();
      this.cutsceneCamera = null;

      this.hud.setObjective('TONGGI SAF KO‘RIGI · ATROFGA QARANG — [SPACE] MASHG‘ULOTGA O‘TISH');
      this.film.show('AVGUST 2000 · SARIOSIYO GARNIZONI', 'So‘nggi tinch tong');
      sound.prologueCue();
      this.radio.play([
        { delay: 500, speaker: 'SIROJ PO‘LATOV', text: 'Tarpeda, Uzun cho‘qqilariga qara... Ertalabdan beri qora tuman ko‘tarilyapti, yuragim g‘ash, do‘stim.', dur: 4.2 },
        { delay: 5000, speaker: 'UZUN 4-POST (UZUQ ALOQA)', text: '...Sariosiyo, men Uzun-4... Soylikda qurolli sharpa ko‘rindi... tungi patrul qaytmadi... eshityapsizmi—', dur: 4.4 },
        { delay: 9800, speaker: 'POLKOVNIK RUSTAMOV', text: 'Askarlar! Ortingizda Surxondaryo uylari va ota-onangiz turibdi. Bugun yoningizdagi safdoshingiz — jangda sizning qalqoningiz va jigarbandingizdir!', dur: 5.2 },
        { delay: 15300, speaker: 'SAFDAGI ASKARLAR', text: 'VATAN SARHADLARI UCHUN — DOIMO SHAY!!', dur: 2.8 },
        { delay: 18400, speaker: 'POLKOVNIK RUSTAMOV', text: 'Saf tarqalsin! Birinchi bo‘linma — otish marrasida qurollarni jangovar sinovdan o‘tkazsin!', dur: 3.4 },
      ]);
      return;
    }

    if (sector === 2) {
      this._spawnBaseFormationAndVehicles();
      this.cutsceneCamera = null;
      this.rangeShotCount = 0;
      this.alarmTriggered = false;
      this._assignRangeDrillPositions();
      this.player.reset(new THREE.Vector3(0, getTerrainHeight(0, -18) + 0.015, -18), 0);
      this.pickups.spawnDroppedWeapon({ weaponId: 'svd', pos: new THREE.Vector3(-10.0, 1.05, -24), yaw: 0.15 });
      this.pickups.spawnDroppedWeapon({ weaponId: 'pkm', pos: new THREE.Vector3(-8.5, 1.05, -24), yaw: 0.0 });
      this.pickups.spawnDroppedWeapon({ weaponId: 'rpg', pos: new THREE.Vector3(-7.0, 1.05, -24), yaw: -0.15 });
      this.hud.setObjective('OTISH MARRASIDAN 3 TA NISHONNI YIQITING (0/3)', new THREE.Vector3(0, 1.2, -42));
      this.hud.showToast('OTISH MARRASI: NISHONLARGA O‘T OCHING');
      return;
    }

    if (sector === 3) {
      this._spawnBaseFormationAndVehicles();
      this.cutsceneCamera = null;
      this.alarmTriggered = false;
      this.player.reset(new THREE.Vector3(-4, getTerrainHeight(-4, -18) + 0.015, -18), 0.5);
      this._triggerLiveBorderAlarm(false);
      return;
    }

    if (sector === 4) {
      this._activateSector4Battle(false);
      return;
    }

    if (sector === 5) {
      this._clearSceneProps();
      this.vehicles.dispose();
      this.helis.dispose();
      this.cutsceneCamera = null;
      this.sniperAmbushDone = false;
      this.rpgPickedUp = false;
      this.rpgCinematicDone = false;
      this.towerDestroyed = false;
      this._identTriggered = false;
      this.towerDebris = [];
      this.flyingSniper = null;
      this.towerBlastTimer = 0;
      this.towerSniperShotCd = 2.6;
      if (this.sniperTowerGroup) this.sniperTowerGroup.visible = true;
      if (this.sniperTowerCollider) {
        this.sniperTowerCollider.broken = false;
        this.sniperTowerCollider.noSolid = false;
        this.sniperTowerCollider.noShoot = false;
      }

      this.scene.background = new THREE.Color(0x6b757e);
      this.scene.fog = new THREE.FogExp2(0x767f86, 0.0064);

      const pCx = getCanyonCenterX(-304);
      this.player.reset(new THREE.Vector3(pCx, getTerrainHeight(pCx, -304), -304), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: false });

      // Tepadagi minorada o'tirgan haqiqiy dushman snayperi (RPG tekkanda havoga uchib ketadi!)
      this.towerSniperMesh = buildAnatomicalSoldier({ role: 'enemy_sniper', weaponId: 'orsis', cacheKey: 'prol_v7_enemy_tower_sniper' });
      this.towerSniperMesh.position.set(this.sniperTargetPos.x, this.sniperTargetPos.y + 0.38, this.sniperTargetPos.z + 0.65);
      this.towerSniperMesh.rotation.y = Math.PI;
      this.root.add(this.towerSniperMesh);

      const casX = getCanyonCenterX(-318) - 1.2;
      const casY = getTerrainHeight(casX, -318);
      this.casualtySoldier = buildAnatomicalSoldier({ role: 'ally_assault', weaponId: 'ak74', cacheKey: 'prol_v6_casualty' });
      this.casualtySoldier.position.set(casX, casY, -318);
      this.root.add(this.casualtySoldier);
      this.casualtyPos = new THREE.Vector3(casX, casY, -318);

      // Pastda turgan haqiqiy 3D RPG-7 (o'yinchi [E] bosib qo'lga oladi!)
      this.rpgPickupPos = new THREE.Vector3(pCx + 1.8, getTerrainHeight(pCx + 1.8, -314), -314);
      this.rpgGroundMesh = createWorldWeaponMesh('rpg');
      this.rpgGroundMesh.position.set(this.rpgPickupPos.x, this.rpgPickupPos.y + 0.22, this.rpgPickupPos.z);
      this.rpgGroundMesh.rotation.set(0.08, 0.65, Math.PI * 0.48);
      this.rpgGroundMesh.scale.setScalar(1.22);
      this.root.add(this.rpgGroundMesh);
      this.ammoCrates.addCrate(pCx - 1.8, -312);

      this.film.show('2-KUN · TONG · UZUN DOVONI', 'Kul va tuman');
      this.radio.after(4200, () => this.film.clearTitle());
      this.hud.showToast('2-KUN · TONG: YUQORI DOVON MARRASINI TEKSHIRING');
      this.hud.setObjective('DOVON YO‘LAGINI RAZVEDKA QILING', this.casualtyPos);

      this.radio.play([
        { delay: 350, speaker: 'SIROJ PO‘LATOV', text: 'Tun bo‘yi davom etgan otishmadan keyin dara jimib qoldi... Ehtiyot bo‘lib qadam bos, Tarpeda, qoyalarda hali mergan qolgan bo‘lishi mumkin.', dur: 5.0 },
      ]);
    }
  }

  _triggerHelicopterRPGHit() {
    if (this.heliDownTriggered || !this.gunship2Obj) return;
    this.heliDownTriggered = true;

    const launchFrom = new THREE.Vector3(getCanyonCenterX(-290) + 12, getTerrainHeight(0, -290) + 5.5, -290);
    const heliPos = this.gunship2Obj.position.clone();
    sound.rocketLaunch(launchFrom);

    const rMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.95, 8),
      new THREE.MeshBasicMaterial({ color: 0xffdd77 })
    );
    rMesh.rotation.x = Math.PI / 2;
    const grp = new THREE.Group();
    grp.add(rMesh);
    grp.position.copy(launchFrom);
    grp.lookAt(heliPos);
    this.root.add(grp);

    this.flyingRockets.push({
      mesh: grp,
      targetObj: this.gunship2Obj,
      speed: 58,
      onHit: (hitPos) => {
        this.particles.spawnExplosion(hitPos, 2.35, 'rpg');
        this.renderer?.triggerShockwave?.(0.82);
        sound.heliMaydaySiren?.(hitPos);
        this.player.addShake(0.70);
        this.hud.showRadio('BURGUT-2 (MI-24)', 'RPG tegdi!! Chap turbina yonyapti — boshqaruvni yo‘qotyapmiz, yerga qulayapmiz!!', 4.4);
        this.crashingGunship = {
          mesh: this.gunship2Obj,
          vel: new THREE.Vector3(7.5, -6.5, -14.0),
          spin: 0,
          smokeAcc: 0,
        };
      },
    });
  }

  /** O'yinchi o'zi RPG-7 bilan tepadagi snayper minorasini portlatganda ishga tushuvchi AAA kino finali! */
  _triggerTowerDestructionFinale(hitPos) {
    if (this.rpgCinematicDone) return;
    this.rpgCinematicDone = true;
    this.towerDestroyed = true;
    this.towerBlastTimer = 0;
    this.interactables = [];
    this.hud.setInteractPrompt(null);
    this.hud.setObjective('SNAYPER MINORASI YO‘Q QILINDI!');
    this.film.show('SARIOSIYO · 2000', 'Afsonaning tug‘ilishi');

    const blastPos = this.sniperTargetPos.clone();
    this.particles.spawnExplosion(blastPos, 4.1, 'rpg');
    this.particles.spawnExplosion(blastPos.clone().add(new THREE.Vector3(0, 1.8, 0)), 2.8, 'rpg');
    this.renderer?.triggerShockwave?.(1.55);
    sound.explosion(blastPos);
    this.player.addShake(1.35);

    // Minora parchalanib g'oyib bo'ladi va o'rnidan 18 ta uchuvchi yog'och/tosh parchalari otiladi!
    if (this.sniperTowerGroup) this.sniperTowerGroup.visible = false;
    if (this.sniperTowerCollider) {
      this.sniperTowerCollider.broken = true;
      this.sniperTowerCollider.noSolid = true;
      this.sniperTowerCollider.noShoot = true;
    }

    this.towerDebris = [];
    const debWood = new THREE.MeshStandardMaterial({ color: 0x5c3f26, roughness: 0.9 });
    const debStone = new THREE.MeshStandardMaterial({ color: 0x55524b, roughness: 0.94 });
    for (let i = 0; i < 18; i++) {
      const isWood = i % 2 === 0;
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(isWood ? 0.35 : 0.75, isWood ? 1.8 : 0.55, isWood ? 0.32 : 0.7),
        isWood ? debWood : debStone
      );
      m.position.copy(blastPos).add(new THREE.Vector3((Math.random() - 0.5) * 3.0, (Math.random() - 0.3) * 2.4, (Math.random() - 0.5) * 3.0));
      this.root.add(m);
      this.towerDebris.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 16, 6.5 + Math.random() * 11, 4.0 + Math.random() * 10),
        rotVel: new THREE.Vector3((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10),
      });
    }

    // Tepadagi snayper portlash to'lqinida slow-mo bilan havoga uchib ketadi!
    if (this.towerSniperMesh) {
      this.flyingSniper = {
        mesh: this.towerSniperMesh,
        vel: new THREE.Vector3(-5.8, 12.8, 10.2),
        rotVel: new THREE.Vector3(6.8, 4.4, -5.2),
      };
    }

    // Dramatik kino kamerasi: portlayotgan minora va havoda uchayotgan snayperni yaqindan oladi!
    this.cutsceneCamera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 450);
    this.cutsceneCamera.position.copy(blastPos).add(new THREE.Vector3(7.5, -0.8, 16.5));
    this.cutsceneCamera.lookAt(blastPos.clone().add(new THREE.Vector3(-1.5, 2.2, 0)));

    this.radio.clear();
    this.radio.play([
      { delay: 400, speaker: 'SIROJ PO‘LATOV', text: 'Boshiga yetding, Tarpeda!! Minora kulga aylandi!', dur: 3.2 },
    ]);
  }

  _checkSectorClear() {
    if (this.sector !== 4) return;
    if (!this.secondWaveSpawned && this.spawner.remaining() <= 2) {
      this.secondWaveSpawned = true;
      const wave2 = [
        [getCanyonCenterX(-298) - 4.5, -298, 'rusher'],
        [getCanyonCenterX(-304) + 5.2, -304, 'heavy'],
        [getCanyonCenterX(-310) - 3.0, -310, 'rpg'],
        [getCanyonCenterX(-316) + 4.4, -316, 'assault'],
        [getCanyonCenterX(-322) - 5.2, -322, 'sniper'],
        [getCanyonCenterX(-326) + 1.5, -326, 'commander'],
      ].map(([x, z, role]) => ({ x, z, role, ambush: true }));
      this.spawner.spawnWave(wave2);
      this.hud.showToast('DIQQAT: YUQORI DOVONDAN DUSHMAN QARSHI HUJUMGA O‘TDI!');
      this.hud.setObjective('YUQORI DARA MARRASIDAGI ZAXIRA GURUHNI TOR-MOR ETING', new THREE.Vector3(getCanyonCenterX(-312), getTerrainHeight(0, -312), -312));
      this.radio.play([
        { delay: 200, speaker: 'SIROJ PO‘LATOV', text: 'Tarpeda, to‘xtama! Yuqori dovondan ularning zaxira guruhi tushib kelyapti — qanotdan qisib olamiz!', dur: 4.4 },
      ]);
      return;
    }

    if (this.secondWaveSpawned && !this.sector4Cleared && this.spawner.remaining() === 0) {
      this.sector4Cleared = true;
      this.radio.clear();
      this.radio.play([
        { delay: 250, speaker: 'KOLONNA KOMANDIRI', text: 'Birinchi kunlik hujum qaytarildi — dushman dovon ortiga chekinmoqda! Asosiy marralarni mahkam ushlang!', dur: 4.2 },
      ]);
      this.saveCheckpoint(5);
      this.radio.after(4400, () => {
        if (this.sector === 4) {
          this.ui.playBlackFadeTransition(800, () => this.startFromSector(5), '◈ 2-KUN · UZUN DOVONI TONGI...');
        }
      });
    }
  }

  onExplosion(center, radius) {
    super.onExplosion(center, radius);
    if (this.sector === 2 && center.z < -52) {
      this._recordRangeProgress(3);
    }
    if (this.sector === 5 && this.sniperAmbushDone && !this.rpgCinematicDone) {
      if (center.distanceTo(this.sniperTargetPos) < radius + 16) {
        this._triggerTowerDestructionFinale(center);
      }
    }
  }

  onPlayerFired() {
    // 5-sektorda o'yinchi RPG-7 ni o'zi qo'lda nishonga olib otadi (avtomatik otib yuborilmaydi!)
  }

  _updateWavingFlag(worldTime) {
    if (!this.flagMesh || !this.flagBasePositions) return;
    const pos = this.flagMesh.geometry.attributes.position;
    const base = this.flagBasePositions;
    for (let i = 0; i < pos.count; i++) {
      const bx = base[i * 3];
      const by = base[i * 3 + 1];
      const pinFactor = Math.max(0, (bx + 1.175) / 2.35);
      const wave = Math.sin(worldTime * 5.8 - bx * 3.4 + by * 1.2) * 0.16 * pinFactor
        + Math.cos(worldTime * 9.2 - bx * 5.5) * 0.04 * pinFactor;
      pos.setZ(i, wave);
    }
    pos.needsUpdate = true;
  }

  _onUpdateMission(dt, worldTime) {
    this.sceneTimer += dt;
    if (this.skipKeyCooldown > 0) this.skipKeyCooldown -= dt;
    const spaceSkip = this.skipKeyCooldown <= 0 && this.input.wasPressed('Space');

    this._updateWavingFlag(worldTime);

    for (const rt of this.rangeTargets) {
      if (rt.down) {
        rt.recoverTimer -= dt;
        if (rt.recoverTimer <= 0) {
          rt.down = false;
          rt.pivot.rotation.x = 0;
        }
      }
    }

    if (this.wreckedPerimeterFire && this.sector === 3 && !this.btrRideActive && Math.random() < dt * 14) {
      this.particles.spawnOne({
        pos: this.wreckedPerimeterFire.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.6, 0.6, (Math.random() - 0.5) * 1.6)),
        vel: new THREE.Vector3((Math.random() - 0.5) * 1.2, 2.6 + Math.random() * 1.5, (Math.random() - 0.5) * 1.2),
        life: 1.7,
        size: 0.78,
        grow: 2.5,
        grav: -0.35,
        color: Math.random() < 0.30 ? 0xff7020 : 0x1e2228,
      });
    }

    if (this.concussionTimer > 0) {
      this.concussionTimer = Math.max(0, this.concussionTimer - dt);
      const tilt = Math.sin(worldTime * 5.5) * 0.14 * (this.concussionTimer / 2.05);
      this.player.camera.rotation.z += tilt;
    }

    // Safdagi va poligondagi askarlar harakati
    for (let i = 0; i < this.formationSoldiers.length; i++) {
      const s = this.formationSoldiers[i];
      const dx = s.targetPos.x - s.mesh.position.x;
      const dz = s.targetPos.z - s.mesh.position.z;
      const dist = Math.hypot(dx, dz);
      let actualSpeed = 0;
      if (dist > 0.12 && s.moveSpeed > 0) {
        const step = Math.min(dist, s.moveSpeed * dt);
        s.mesh.position.x += (dx / dist) * step;
        s.mesh.position.z += (dz / dist) * step;
        if (s.tag !== 'tower_sniper') {
          s.mesh.position.y = getTerrainHeight(s.mesh.position.x, s.mesh.position.z) + 0.015;
        }
        s.mesh.rotation.y = Math.atan2(-dx, -dz);
        actualSpeed = s.moveSpeed;
      } else {
        s.mesh.rotation.y = s.faceYaw;
      }

      let shootKick = 0;
      if (this.sector === 2 && !this.alarmTriggered && s.isRangeShooter && dist <= 0.15) {
        if (Math.random() < dt * 1.7) {
          shootKick = 0.85;
          const muz = s.mesh.position.clone().add(new THREE.Vector3(0, 1.32, -0.75));
          const tgt = new THREE.Vector3(s.mesh.position.x * 0.75, 1.25, -68);
          this.particles.spawnTracer(muz, tgt, 0xffe08a, 250, 0.026);
          sound.ak74Shot(muz, true);
        }
      }

      const wantCrouch = s.isRangeShooter ? (dist <= 0.15 && (i % 2 === 1)) : (actualSpeed < 0.1 && !!s.baseCrouch);
      const wantAim = s.isRangeShooter ? (dist <= 0.15) : (actualSpeed < 0.1 && !!s.baseAim);
      const isSirojTalking = s.tag === 'siroj_base' && this.hud.radioTimer > 0 && String(this.hud.activeSpeaker || '').includes('SIROJ');
      updateSoldierAnimation(s.mesh.userData, {
        dt,
        speed: actualSpeed,
        walkPhase: worldTime * (actualSpeed > 4.2 ? 6.2 : 4.2) + s.seed,
        crouched: wantCrouch,
        aiming: wantAim,
        talking: isSirojTalking,
        shootKick,
        idleSeed: s.seed,
      });
    }

    // Ufqdagi Uzun tog'larida jang tutuni va uzoq artilleriya gumburlashi
    if (this.sector <= 3) {
      this.horizonSmokeCd -= dt;
      if (this.horizonSmokeCd <= 0) {
        this.horizonSmokeCd = 0.20;
        const hz = -195 - (Math.floor(worldTime * 3) % 3) * 28;
        const hx = getCanyonCenterX(hz) + Math.sin(hz) * 14;
        const hy = getTerrainHeight(hx, hz);
        this.particles.spawnOne({
          pos: new THREE.Vector3(hx + (Math.random() - 0.5) * 4, hy + 2.5, hz),
          vel: new THREE.Vector3((Math.random() - 0.5) * 1.4, 4.2 + Math.random() * 2.2, (Math.random() - 0.5) * 1.4),
          life: 3.4,
          size: 2.2,
          grow: 3.1,
          grav: -0.25,
          color: Math.random() < 0.18 ? 0xff7b29 : 0x26292e,
        });
      }
      this.distantArtilleryCd -= dt;
      if (this.distantArtilleryCd <= 0) {
        this.distantArtilleryCd = 4.5 + Math.random() * 3.2;
        sound.explosion(new THREE.Vector3((Math.random() - 0.5) * 40, 14, -220));
      }
    }

    // Mi-35M issiqlik tuzoqlari (Flares)
    for (let i = this.flareProjectiles.length - 1; i >= 0; i--) {
      const fl = this.flareProjectiles[i];
      fl.life -= dt;
      if (fl.life <= 0) {
        this.root.remove(fl.mesh);
        this.flareProjectiles.splice(i, 1);
        continue;
      }
      fl.vel.y -= 6.5 * dt;
      fl.mesh.position.addScaledVector(fl.vel, dt);
      this.particles.spawnOne({
        pos: fl.mesh.position.clone(),
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.4, (Math.random() - 0.5) * 0.6),
        life: 0.65,
        size: 0.28,
        grow: 2.4,
        grav: -0.15,
        color: fl.life > 1.1 ? 0xffe596 : 0xe2e8f0,
      });
    }

    // Vertolyot parraklari va trevogadagi Mi-8 parvozi!
    for (const h of this.propHelis) {
      spinHeliRotors(h.mesh, dt, h.rotorSpd);
      if (h.takingOff) {
        h.liftT += dt;
        if (h.liftT > 1.2) {
          const climb = Math.min(18, (h.liftT - 1.2) * 5.2);
          h.mesh.position.y += climb * dt * 0.65;
          h.mesh.position.z -= Math.max(0, (h.liftT - 2.0) * 9.5) * dt;
          h.mesh.rotation.x = -0.12;
        }
      }
    }

    // Uchuvchi skriptlangan raketalar (perimetr zarbasi, BTR pistirmasi va Mi-24 urib tushirilishi)
    for (let i = this.flyingRockets.length - 1; i >= 0; i--) {
      const r = this.flyingRockets[i];
      const tgt = r.targetObj ? r.targetObj.position : r.targetPos;
      const dir = tgt.clone().sub(r.mesh.position);
      const dist = dir.length();
      const timeScale = (r.slowMoNear && dist < 18) ? 0.36 : 1.0;
      if (r.slowMoNear && dist < 18) this.ambushSlowMoTimer = 0.2;
      const step = r.speed * dt * timeScale;
      if (dist <= step + 0.9) {
        const hitP = tgt.clone();
        this.root.remove(r.mesh);
        this.flyingRockets.splice(i, 1);
        r.onHit?.(hitP);
      } else {
        dir.divideScalar(dist);
        r.mesh.position.addScaledVector(dir, step);
        r.mesh.lookAt(tgt);
        this.particles.spawnOne({
          pos: r.mesh.position.clone(),
          vel: new THREE.Vector3((Math.random() - 0.5) * 0.7, 0.35, (Math.random() - 0.5) * 0.7),
          life: 0.52,
          size: 0.26,
          grow: 2.2,
          grav: -0.2,
          color: 0xd8dee6,
        });
      }
    }

    // === I PARDA: SAF ICHIDA 1-SHAXS KO'RIGI + MI-35M JANGOVAR PARVOZI ===
    if (this.sector === 1) {
      const standY = getTerrainHeight(0, -7.6) + 0.015;
      this.player.pos.set(0, standY, -7.6);
      this.player.vel.set(0, 0, 0);
      this.player.camera.position.set(0, standY + (this.player.crouched ? 1.05 : 1.65), -7.6);

      for (const fh of this.flyoverHelis) {
        spinHeliRotors(fh.mesh, dt, 34);
        fh.mesh.position.z -= fh.speed * dt;
        if (!fh.flared && fh.mesh.position.z < 6 && fh.mesh.position.z > -18) {
          fh.flared = true;
          const flareGeo = new THREE.SphereGeometry(0.16, 6, 6);
          const flareMat = new THREE.MeshBasicMaterial({ color: 0xfff0a8, fog: false });
          for (const side of [-1, 1]) {
            const fm = new THREE.Mesh(flareGeo, flareMat);
            fm.position.copy(fh.mesh.position).add(new THREE.Vector3(side * 1.5, -0.4, 1.2));
            this.root.add(fm);
            this.flareProjectiles.push({
              mesh: fm,
              vel: new THREE.Vector3(side * (7.5 + Math.random() * 2.5), 2.2, -fh.speed * 0.45),
              life: 1.8,
            });
          }
        }
        if (Math.abs(fh.mesh.position.z - this.player.pos.z) < 28) {
          sound.tickHeliRotor(fh.mesh.position, dt, 0.92);
          if (Math.abs(fh.mesh.position.z - this.player.pos.z) < 9) {
            this.player.addShake(dt * 0.48);
            this.particles.spawnOne({
              pos: new THREE.Vector3((Math.random() - 0.5) * 18, 0.3, -10 + (Math.random() - 0.5) * 14),
              vel: new THREE.Vector3((Math.random() - 0.5) * 6, 1.4 + Math.random() * 1.6, -4),
              life: 0.9,
              size: 0.55,
              grow: 2.5,
              grav: -0.3,
              color: 0xb9a68b,
            });
          }
        }
      }

      if (this.generalActor) {
        const walking = this.sceneTimer > 7.5 && this.sceneTimer < 11.5;
        if (walking) {
          const wk = (this.sceneTimer - 7.5) / 4.0;
          this.generalActor.position.z = THREE.MathUtils.lerp(-16.8, -12.2, Math.min(1, wk));
        }
        const spk = String(this.hud.activeSpeaker || '').toUpperCase();
        updateSoldierAnimation(this.generalActor.userData, {
          dt,
          speed: walking ? 1.2 : 0,
          walkPhase: worldTime * 3.8,
          talking: spk.includes('RUSTAMOV'),
          idleSeed: 0.5,
        });
      }

      if (this.sceneTimer >= 5.2) this.film.clearTitle();
      if (spaceSkip || this.sceneTimer >= 21.8) {
        this._transitionToRangeLive();
      }
      return;
    }

    // === III PARDA: BTR-80AK ZIRHI USTIDA DARAGA KIRISH, OTISHMA VA SLOW-MO RPG PISTIRMASI ===
    if (this.sector === 3 && this.btrRideActive) {
      const rideDt = this.ambushSlowMoTimer > 0 ? dt * 0.38 : dt;
      if (this.ambushSlowMoTimer > 0) this.ambushSlowMoTimer = Math.max(0, this.ambushSlowMoTimer - dt);

      this.btrRideTime += rideDt;
      if (this.btrRideTime >= 4.2) this.film.clearTitle();

      if (spaceSkip && this.btrLeadZ > -216 && !this.ambushRocketLaunched) {
        this.btrLeadZ = -218;
      }

      const convoySpeed = this.ambushRocketLaunched ? 7.2 : 13.8;
      const stepDist = convoySpeed * rideDt;
      this.btrLeadZ -= stepDist;

      for (let b = 0; b < this.convoyBTRs.length; b++) {
        const btr = this.convoyBTRs[b];
        const bz = this.btrLeadZ + b * 14.0;
        const bx = getCanyonCenterX(bz) + (bz > -82 ? THREE.MathUtils.lerp(-16.5, 0, Math.min(1, (-10 - bz) / 68)) : 0);
        const nextZ = bz - 4.0;
        const nextBx = getCanyonCenterX(nextZ) + (nextZ > -82 ? THREE.MathUtils.lerp(-16.5, 0, Math.min(1, (-10 - nextZ) / 68)) : 0);
        const by = getTerrainHeight(bx, bz) + 0.02;
        const steer = THREE.MathUtils.clamp(-(nextBx - bx) * 0.08, -0.32, 0.32);
        const pitchBump = Math.sin(bz * 0.55 + b) * 0.024;
        const rollBump = Math.cos(bz * 0.42 + b * 1.7) * 0.020;

        const newYaw = Math.atan2(-(nextBx - bx), 4.0);
        const scanYaw = Math.sin(worldTime * 0.95 + b * 1.5) * 0.48;
        btr.pos.set(bx, by, bz);
        btr.yaw = newYaw;
        btr.turretYaw = scanYaw;
        btr.mesh.position.copy(btr.pos);
        btr.mesh.rotation.y = newYaw;
        btr.syncCollider?.();
        spinBTRWheels(btr, stepDist, steer, pitchBump, rollBump);

        const ud = btr.mesh.userData;
        if (ud?.turret) ud.turret.rotation.y = scanYaw;
        if (ud?.glbTurretPivot) ud.glbTurretPivot.rotation.y = scanYaw;

        // Kolonna oldidagi BTR-1 avtopushkasidan qoyalarga javob zarbalari!
        if (b === 0 && bz < -125 && Math.random() < rideDt * 3.8) {
          const muz = btr.pos.clone().add(new THREE.Vector3(0, 2.55, -1.6));
          const cliffTgt = new THREE.Vector3(bx + (Math.sin(worldTime * 2) > 0 ? 11 : -11), by + 7.5, bz - 34);
          sound.btrAutocannon(muz);
          this.particles.spawnTracer(muz, cliffTgt, 0xffc65c, 320, 0.042);
        }

        if (Math.random() < rideDt * 20) {
          this.particles.spawnOne({
            pos: new THREE.Vector3(bx + (Math.random() < 0.5 ? -1.2 : 1.2), by + 0.25, bz + 2.4),
            vel: new THREE.Vector3((Math.random() - 0.5) * 1.8, 0.8 + Math.random() * 0.9, 3.2),
            life: 0.85,
            size: 0.48,
            grow: 2.6,
            grav: -0.25,
            color: 0xa89578,
          });
        }
      }

      const myBtr = this.convoyBTRs[1] || this.convoyBTRs[0];
      if (myBtr) {
        const vibY = Math.sin(worldTime * 25) * 0.016 + Math.cos(worldTime * 13) * 0.020;
        const yaw = myBtr.mesh.rotation.y;
        const localX = 0.44;
        const localZ = 1.05;
        const wx = myBtr.pos.x + localX * Math.cos(yaw) + localZ * Math.sin(yaw);
        const wz = myBtr.pos.z - localX * Math.sin(yaw) + localZ * Math.cos(yaw);
        const wy = myBtr.pos.y + 1.96 + vibY;
        this.player.pos.set(wx, wy, wz);
        this.player.vel.set(0, 0, 0);
        this.player.camera.position.set(wx, wy + 0.92, wz);
        this.player.camera.rotation.z = Math.sin(worldTime * 7.2) * 0.014;
      }

      for (const fh of this.flyoverHelis) {
        spinHeliRotors(fh.mesh, rideDt, 34);
        const hz = this.btrLeadZ + fh.offsetZ;
        const hx = getCanyonCenterX(hz) + fh.offsetX;
        fh.mesh.position.set(hx, getTerrainHeight(hx, hz) + fh.alt, hz);
        fh.mesh.rotation.x = -0.10;
        sound.tickHeliRotor(fh.mesh.position, rideDt, 0.88);
      }

      for (const cg of this.checkpointGuards) {
        cg.fireCd -= rideDt;
        let kick = 0;
        if (this.btrLeadZ < -95 && this.btrLeadZ > -195 && cg.fireCd <= 0) {
          cg.fireCd = 0.35 + Math.random() * 0.55;
          kick = 0.85;
          const muz = cg.mesh.position.clone().add(new THREE.Vector3(0, 1.38, -0.6));
          const cliffAim = cg.mesh.position.clone().add(new THREE.Vector3((cg.mesh.position.x < 0 ? 11 : -11), 9.5, -24));
          this.particles.spawnTracer(muz, cliffAim, 0xffdf85, 270, 0.032);
          sound.ak74Shot(muz, true);
        }
        updateSoldierAnimation(cg.mesh.userData, {
          dt: rideDt, speed: 0, crouched: cg.wep === 'pkm', aiming: true, aimPitch: 0.36, shootKick: kick, idleSeed: cg.seed,
        });
      }

      if (!this.ambushRocketLaunched && this.btrLeadZ <= -220) {
        this.ambushRocketLaunched = true;
        const leadBtr = this.convoyBTRs[0];
        const cliffPos = new THREE.Vector3(getCanyonCenterX(-256) + 9.5, getTerrainHeight(0, -256) + 6.8, -256);
        sound.rocketLaunch(cliffPos);
        this.hud.showRadio('SIROJ PO‘LATOV', 'QOYADA RPG!! SAKRA PASTGA, TARPEDA—!!', 2.4);

        const rGrp = new THREE.Group();
        const rBody = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.09, 0.95, 8),
          new THREE.MeshBasicMaterial({ color: 0xffe07a })
        );
        rBody.rotation.x = Math.PI / 2;
        rGrp.add(rBody);
        rGrp.position.copy(cliffPos);
        this.root.add(rGrp);

        this.flyingRockets.push({
          mesh: rGrp,
          targetObj: leadBtr ? leadBtr.mesh : null,
          targetPos: leadBtr ? leadBtr.pos.clone().add(new THREE.Vector3(0, 1.4, 0)) : new THREE.Vector3(0, 2, -226),
          speed: 52,
          slowMoNear: true,
          onHit: (hitPos) => this._detonateLiveConvoyAmbush(hitPos.clone().add(new THREE.Vector3(0, 1.2, 0))),
        });
      }
      return;
    }

    // === IV PARDA: OLOVLI TOG' JANGI, YONAYOTGAN BTR VA BURGUT-2 QULASHI ===
    if (this.sector === 4) {
      if (this.wreckedBtrPos && Math.random() < dt * 16) {
        this.particles.spawnOne({
          pos: this.wreckedBtrPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.4, 1.8, (Math.random() - 0.5) * 2.2)),
          vel: new THREE.Vector3((Math.random() - 0.5) * 1.1, 2.4 + Math.random() * 1.5, (Math.random() - 0.5) * 1.1),
          life: 1.5,
          size: 0.72,
          grow: 2.4,
          grav: -0.35,
          color: Math.random() < 0.28 ? 0xff6a1a : 0x1b1f24,
        });
      }

      if (this.supportBtr) {
        this.supportBtrFireCd -= dt;
        if (this.supportBtrFireCd <= 0) {
          this.supportBtrFireCd = 1.5 + Math.random() * 1.3;
          const aliveEnemy = this.enemies.find((e) => e.alive && !e.disposed);
          if (aliveEnemy) {
            const muz = this.supportBtr.pos.clone().add(new THREE.Vector3(0, 2.35, -1.6));
            const aim = aliveEnemy.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.2, 1.2, 0));
            sound.btrAutocannon(muz);
            this.particles.spawnTracer(muz, aim, 0xffbe55, 310, 0.042);
          }
        }
      }

      for (const ally of this.friendlyLine) {
        ally.fireCd -= dt;
        ally.kick = Math.max(0, (ally.kick ?? 0) - dt * 8);
        updateSoldierAnimation(ally.mesh.userData, {
          dt, speed: 0, crouched: true, aiming: true, shootKick: ally.kick, idleSeed: ally.seed,
        });
        if (ally.fireCd > 0) continue;
        ally.fireCd = 0.48 + Math.random() * 0.85;
        const origin = ally.mesh.position.clone().add(new THREE.Vector3(0, 1.18, 0));
        const hitPoint = new THREE.Vector3();
        let target = null;
        let nearest = 95 ** 2;
        for (const enemy of this.enemies) {
          if (!enemy.alive || enemy.disposed) continue;
          const distance = enemy.pos.distanceToSquared(origin);
          if (distance >= nearest) continue;
          hitPoint.copy(enemy.pos).y += enemy.crouched ? 0.95 : 1.25;
          if (!hasLineOfSight(origin, hitPoint, this.colliders)) continue;
          target = enemy;
          nearest = distance;
        }
        if (!target) continue;
        hitPoint.copy(target.pos).y += target.crouched ? 0.95 : 1.25;
        faceNegZ(ally.mesh, target.pos);
        ally.kick = 0.9;
        const shot = ally.weaponId === 'pkm' ? 'pkmShot' : ally.weaponId === 'svd' ? 'svdShot' : 'ak74Shot';
        sound[shot](origin, true);
        const direction = hitPoint.clone().sub(origin).normalize();
        this.particles.spawnTracer(origin, hitPoint, 0xffd58a, 240, 0.035);
        if (target.takeDamage(14, direction)) this.onEnemyKilled(target, { byPlayer: false });
      }

      if (this.gunship2Obj && !this.crashingGunship) {
        spinHeliRotors(this.gunship2Obj, dt, 32);
        this.gunship2Obj.position.x = getCanyonCenterX(-265) - 14 + Math.sin(worldTime * 0.7) * 12;
        this.gunship2Obj.position.z = -255 + Math.cos(worldTime * 0.6) * 14;

        if (!this.heliDownTriggered && (this.sceneTimer > 8.0 || this.player.pos.z < -232)) {
          this._triggerHelicopterRPGHit();
        }
      } else if (this.crashingGunship) {
        const cg = this.crashingGunship;
        cg.spin += dt * 4.8;
        cg.vel.y -= 9.5 * dt;
        cg.mesh.position.addScaledVector(cg.vel, dt);
        cg.mesh.rotation.y += dt * 3.8;
        cg.mesh.rotation.z = Math.sin(cg.spin) * 0.55;
        cg.mesh.rotation.x = -0.35;
        cg.smokeAcc += dt;
        if (cg.smokeAcc > 0.05) {
          cg.smokeAcc = 0;
          this.particles.spawnOne({
            pos: cg.mesh.position.clone(),
            vel: new THREE.Vector3((Math.random() - 0.5) * 2, 2.5, (Math.random() - 0.5) * 2),
            life: 1.4,
            size: 0.9,
            grow: 2.6,
            grav: -0.3,
            color: Math.random() < 0.4 ? 0xff6611 : 0x1e2228,
          });
        }
        const groundY = getTerrainHeight(cg.mesh.position.x, cg.mesh.position.z);
        if (cg.mesh.position.y <= groundY + 1.2) {
          const crashPos = cg.mesh.position.clone().setY(groundY + 0.8);
          this.particles.spawnExplosion(crashPos, 3.25, 'heli');
          this.renderer?.triggerShockwave?.(1.12);
          sound.heliExplosion ? sound.heliExplosion(crashPos) : sound.explosion(crashPos);
          this.player.addShake(1.1);
          this.root.remove(cg.mesh);
          this.crashingGunship = null;
          this.gunship2Obj = null;
          this.hud.showRadio('SIROJ PO‘LATOV', 'Burgut-2 quladi!.. Ularning qoni yerda qolmaydi — bu qoyani ular uchun ham tozalaymiz, Tarpeda!', 4.8);
        }
      }
    }

    // === V PARDA: 2-KUN SNAYPER PISTIRMASI VA KINEMATIK RPG PARVOZI ===
    if (this.sector === 5) {
      if (this.casualtySoldier && !this.sniperAmbushDone) {
        updateSoldierAnimation(this.casualtySoldier.userData, {
          dt,
          speed: 0.5,
          walkPhase: worldTime * 2.2,
          aiming: true,
          idleSeed: 1.1,
        });
        if (this.player.pos.distanceTo(this.casualtyPos) < 14.0 || this.sceneTimer > 5.5) {
          this.sniperAmbushDone = true;
          sound.orsisShot ? sound.orsisShot(this.sniperTargetPos) : sound.svdShot(this.sniperTargetPos, false);
          this.particles.spawnTracer(
            this.sniperTargetPos,
            this.casualtyPos.clone().add(new THREE.Vector3(0, 1.35, 0)),
            0xff5533,
            340,
            0.042
          );
          this.particles.spawnBlood(this.casualtyPos.clone().add(new THREE.Vector3(0, 1.3, 0)), true);

          this.casualtySoldier.position.y = getTerrainHeight(this.casualtyPos.x, this.casualtyPos.z);
          updateSoldierAnimation(this.casualtySoldier.userData, { dt: 1.0, supineDown: true, headBow: 0.2 });

          this.hud.showToast('DIQQAT: TEPADA DUSHMAN SNAYPERI! YERDAGI RPG-7 NI [E] BILAN OLING!');
          this.hud.setObjective('YERDAGI RPG-7 GRANATOMYOTINI OLING [E]', this.rpgPickupPos);

          this.radio.clear();
          this.radio.play([
            { delay: 150, speaker: 'SIROJ PO‘LATOV', text: 'Snayper!! Razvedkachimiz yiqildi — boshni eg! Tarpeda, pastdagi RPG-7 ni qo‘lingga olib tepadagi minorani portlatib yubor!', dur: 5.2 },
          ]);

          this.addInteractable({
            pos: this.rpgPickupPos,
            radius: 4.2,
            label: 'RPG-7 GRANATOMYOTINI OLISH',
            onUse: () => {
              this.rpgPickedUp = true;
              if (this.rpgGroundMesh) this.rpgGroundMesh.visible = false;
              // Haqiqiy 1-shaxs RPG-7 qurolini qo'lga beramiz (1 ta stvolda + 3 ta zaxira!)
              this.player.weapons.pickupOrSwapWeapon('rpg', 1, 3);
              const rpgIdx = this.player.weapons.weapons.findIndex((w) => w.id === 'rpg');
              if (rpgIdx !== -1) this.player.weapons.switchTo(rpgIdx);
              sound.weaponPickup?.();
              this.hud.showToast('RPG-7 QO‘LDA! TEPADAGI SNAYPER MINORASIGA QARATIB OTING!');
              this.hud.setObjective('TEPADAGI SNAYPER MINORASINI RPG-7 BILAN PORTLATING!', this.sniperTargetPos);
            },
          });
        }
      } else if (this.casualtySoldier && this.sniperAmbushDone) {
        updateSoldierAnimation(this.casualtySoldier.userData, { dt, supineDown: true, headBow: 0.22 });
      }

      // Tepadagi snayper o'yinchi RPG bilan portlatgunicha bosim o'ti ochib turadi!
      if (this.sniperAmbushDone && !this.towerDestroyed && this.towerSniperMesh) {
        updateSoldierAnimation(this.towerSniperMesh.userData, { dt, speed: 0, aiming: true, idleSeed: 2.7 });
        this.towerSniperShotCd -= dt;
        if (this.towerSniperShotCd <= 0) {
          this.towerSniperShotCd = 2.8 + Math.random() * 1.4;
          const snOrigin = this.sniperTargetPos.clone().add(new THREE.Vector3(0, 1.35, 1.2));
          const nearPlayer = this.player.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.6, 1.1 + Math.random() * 0.6, (Math.random() - 0.5) * 2.4));
          sound.orsisShot ? sound.orsisShot(snOrigin) : sound.svdShot(snOrigin, false);
          this.particles.spawnTracer(snOrigin, nearPlayer, 0xff5533, 360, 0.044);
          this.particles.spawnImpact(nearPlayer, 'rock');
          sound.bulletWhizSnap?.(this.player.camera.position, true);
          this.player.addShake(0.14);
        }
      }

      // Minora portlashi + Slow-Mo da uchib ketuvchi snayper + WALERON & ZS GAMES kino logosi!
      if (this.towerDestroyed && this.cutsceneCamera) {
        const slowDt = dt * 0.34;
        this.towerBlastTimer += dt;
        this.cutsceneCamera.aspect = window.innerWidth / window.innerHeight;
        this.cutsceneCamera.updateProjectionMatrix();

        // Portlash parchalari (yog'och va toshlar)
        for (const d of this.towerDebris) {
          d.vel.y -= 16 * slowDt;
          d.mesh.position.addScaledVector(d.vel, slowDt);
          d.mesh.rotation.x += d.rotVel.x * slowDt;
          d.mesh.rotation.y += d.rotVel.y * slowDt;
          d.mesh.rotation.z += d.rotVel.z * slowDt;
        }

        // Havoga uchib ketgan snayper fizikasi!
        if (this.flyingSniper) {
          const fs = this.flyingSniper;
          fs.vel.y -= 14.5 * slowDt;
          fs.mesh.position.addScaledVector(fs.vel, slowDt);
          fs.mesh.rotation.x += fs.rotVel.x * slowDt;
          fs.mesh.rotation.y += fs.rotVel.y * slowDt;
          fs.mesh.rotation.z += fs.rotVel.z * slowDt;
          this.cutsceneCamera.lookAt(fs.mesh.position.clone().lerp(this.sniperTargetPos, 0.45));
        }

        // Minora xarobasidan ko'tariluvchi olov va qora tutun
        if (Math.random() < dt * 16) {
          this.particles.spawnOne({
            pos: this.sniperTargetPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3.5, Math.random() * 1.8, (Math.random() - 0.5) * 3.5)),
            vel: new THREE.Vector3((Math.random() - 0.5) * 1.8, 2.8 + Math.random() * 2.4, (Math.random() - 0.5) * 1.8),
            life: 2.2,
            size: 1.3,
            grow: 2.2,
            grav: -0.25,
            color: Math.random() < 0.32 ? 0xff6b22 : 0x191d22,
          });
        }

        if ((this.towerBlastTimer >= 3.8 || spaceSkip) && !this._identTriggered) {
          this._identTriggered = true;
          this.film.hide();
          this.hud.show(false);
          sound.playWaleronTheme?.();
          if (this.ui?.showSariosiyoIdent) {
            this.ui.showSariosiyoIdent(() => {
              this.completeMission(0.05, 'PROLOG YAKUNLANDI', 'SARIOSIYO YO‘LI — ASOSIY KAMPANIYAGA O‘TISH');
            });
          } else {
            this.completeMission(0.05, 'PROLOG YAKUNLANDI', 'SARIOSIYO YO‘LI — ASOSIY KAMPANIYAGA O‘TISH');
          }
        }
      }
    }
  }
}
