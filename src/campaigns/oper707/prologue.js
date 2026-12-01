import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, getCanyonCenterX, hasLineOfSight, makeBoxCollider, rayAABB } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import { createStoryCharacter3D } from './shared/worldKit.js';
import { buildAnatomicalSoldier, updateSoldierAnimation } from '../../entities/characterRig.js';
import { buildMi24Mesh, buildMi8TransportMesh, spinHeliRotors } from '../../entities/helicopter.js';
import { sound } from '../../audio/sound.js';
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
  // Moviy, qizil hoshiya, oq, qizil hoshiya, yashil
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

  // Yarim oy va 12 yulduz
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
 * WALERON — REALISTIK 1-SHAXS PROLOG: "SARIOSIYO YO‘LI" (ID: oper707_prologue, partNum: 0)
 * "Multfilm" suzuvchi 3-shaxs kameralari va qora ekran uzilishlarisiz, 100% Tarpedaning o'z ko'zi bilan (CoD MW / BF3 uslubida):
 *  - 1-bosqich: Saf ichida Tarpedaning o'z ko'zi (360° erkin qarash), bosh ustidan Mi-24 juftligi uchib chang ko'tarishi va General nutqi.
 *  - 2-bosqich (Qora ekransiz!): Saf tarqalib jonli poligonda nishonlarga o't ochish -> To'satdan TREVOGA SIRENASI va Uzun postidan yordam chaqirig'i!
 *  - 3-bosqich (Qora ekransiz!): BTR-80 zirhiga chiqib tog' darasiga kirish (aylanuvchi 8x8 g'ildiraklar, dizel tutuni, Mi-8/Mi-24 havo kuzatuvi)
 *               -> Qoyadan otilgan RPG oldingi BTRni portlatadi! Zarba to'lqini (Shockwave) + Kontuziya (Shell-Shock) -> Yerga yiqilib JONLI jangga kirish!
 *  - 4-bosqich: Sariosiyo tog' jangi, BTR KPVT ko'magi, Mi-24 vertolyotining RPGdan qulashi.
 *  - 5-bosqich: 2-kun tonggi tutunli dara, snayper pistirmasi va RPG zarbasi -> WALERON logotipi -> 1-bob!
 */
export class Oper707Prologue extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 'oper707_prologue',
      partNum: 0,
      title: 'Sariosiyo yo‘li',
      loadoutType: 'oper707',
      includeAliInSquad: false,
      deployCaption: '◈ IYUN–AVGUST 2000 · SURXONDARYO, SARIOSIYO–UZUN...',
      briefingLines: [
        'PROLOG: SARIOSIYO YO‘LI (YOZ 2000)',
        'Surxondaryo viloyati · Sariosiyo harbiy bazasi va Uzun tog‘ darasi',
        'Harbiy bo‘linma janubiy tog‘ sarhadlarini himoya qilish uchun jangovar shay holatga keltirildi.',
        'Uzun postidan kelgan favqulodda trevoga Tarpedani to‘g‘ridan-to‘g‘ri olov ichiga olib kiradi.',
      ],
      briefingDialogues: [
        { speaker: 'TARIXIY XRONIKA', text: '2000-yil yozi. Surxondaryoning Sariosiyo va Uzun tog‘larida tinchlikni asrash uchun og‘ir janglar boshlandi.', dur: 5.0 },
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
    this.distantArtilleryCd = 2.8;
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
    this.concussionTimer = 0;
    this.wreckedBtrPos = null;
    this.supportBtr = null;
    this.supportBtrFireCd = 0.8;
    this.heliDownTriggered = false;
    this.crashingGunship = null;
    this.sniperTargetPos = new THREE.Vector3(4.5, 0, -352);
    this.casualtySoldier = null;
    this.rpgFollowRocket = null;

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
    // 2000-yil yozgi Surxondaryo: quyosh kuydirgan changli-oxra osmon va og'ir tog' sarobi (multfilm ko'k rang EMAS!)
    this.scene.background = new THREE.Color(0xb7a68e);
    this.scene.fog = new THREE.FogExp2(0xb2a189, 0.0052);

    const hemi = new THREE.HemisphereLight(0xeadbc5, 0x5c5040, 1.42);
    const sun = new THREE.DirectionalLight(0xffcb8c, 2.75);
    sun.position.set(78, 48, 26);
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

    // === 1. SARIOSIYO DALA HARBIY BAZASI (Eskirgan beton plitalar va changli saf maydoni) ===
    const paradeGround = new THREE.Mesh(
      new THREE.PlaneGeometry(54, 66),
      this.map.mats.concrete
    );
    const pavingUV = paradeGround.geometry.attributes.uv;
    for (let i = 0; i < pavingUV.count; i++) pavingUV.setXY(i, pavingUV.getX(i) * 9, pavingUV.getY(i) * 11);
    paradeGround.rotation.x = -Math.PI / 2;
    paradeGround.position.set(0, 0.03, -8);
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
      stripe.position.set(i < 10 ? -21 : 21, 0.035, -35 + (i % 10) * 5.5);
      stripe.updateMatrix();
      stripes.setMatrixAt(i, stripe.matrix);
    }
    this.root.add(stripes);

    // Shtab bunkeri, kuzatuv minoralari va qum-qopli poligon istehkomi
    this.map.addBunker(0, 32);
    this.map.addWatchtower(-26, 24, 5.8);
    this.map.addWatchtower(26, -38, 5.8);
    this.map.addSandbagWall(-9.5, -42, 5.5, 0.04);
    this.map.addSandbagWall(-1.5, -42, 5.5, 0.0);
    this.map.addSandbagWall(7.5, -42, 5.5, -0.04);

    // Shamolda haqiqiy matodek to'lqinlanib hilpiraydigan O'zbekiston bayrog'i!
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

    // General oldidagi dala komandirlik stoli, harbiy xarita va miltillovchi ratsiya!
    const cmdTable = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.88, 1.15), this.map.mats.wood);
    cmdTable.position.set(-3.4, 0.44, -13.6);
    cmdTable.castShadow = true;
    const cmdMap = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 0.85),
      new THREE.MeshStandardMaterial({ color: 0xd8ccb4, roughness: 0.9 })
    );
    cmdMap.rotation.x = -Math.PI / 2;
    cmdMap.position.set(-3.2, 0.89, -13.6);
    const cmdRadio = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.26), this.map.mats.darkIron);
    cmdRadio.position.set(-4.2, 1.02, -13.5);
    const cmdLed = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffaa33 }));
    cmdLed.position.set(-4.05, 1.08, -13.36);
    this.root.add(cmdTable, cmdMap, cmdRadio, cmdLed);
    this.map.addSandbagWall(-3.4, -15.2, 3.8, 0.05);

    // Dara o'rtasidagi Sariosiyo Chegara Blokposti (z = -142 — BTR karvoni shu post yonidan o'tadi!)
    const cpCx = getCanyonCenterX(-142);
    this.map.addSandbagWall(cpCx - 4.2, -141, 4.2, 0.22);
    this.map.addSandbagWall(cpCx + 4.4, -144, 4.0, -0.18);
    this.map.addCrate(cpCx - 4.8, -139.5, 1.3, 1.0, 1.3, 0.15);

    // Qurol-aslaha stoli va o'q-dori qutisi
    this.armoryPos = new THREE.Vector3(-8.5, 0, -24);
    const rackTable = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.92, 1.35), this.map.mats.wood);
    rackTable.position.set(-8.5, 0.46, -24);
    rackTable.castShadow = true;
    this.root.add(rackTable);
    this.colliders.push(makeBoxCollider(-8.5, 0.46, -24, 5.2, 0.92, 1.35, 'wood'));
    this.ammoCrates.addCrate(-12.2, -24);
    this.ammoCrates.addCrate(2.6, -41.2);

    // Realistik harbiy faner ko'krak-bo'y nishonlari (yorqin multfilm qizil taxta EMAS — o'q tekkanda yiqiladi!)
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

    // === 2. SARIOSIYO TOG' DARASI VA JANG MAYDONI (z = -95 .. -365) ===
    for (let z = -105; z >= -355; z -= 18) {
      const cx = getCanyonCenterX(z);
      this.map.addBoulder(cx - 5.8, z, 2.2, 1.7, 2.0);
      this.map.addBoulder(cx + 6.0, z - 8, 2.1, 1.6, 1.9);
      this.map.addTree(cx - 11.8, z - 3, 1.05);
      this.map.addTree(cx + 12.0, z + 4, 1.0);
    }

    // Pistirma nuqtasidagi qoya panalari (z = -216 .. -242)
    const ambushCx = getCanyonCenterX(-216);
    this.map.addBoulder(ambushCx + 3.4, -216.5, 2.4, 1.65, 2.1);
    const battleCx = getCanyonCenterX(-255);
    this.map.addSandbagWall(battleCx - 3.6, -242, 4.6, 0.12);
    this.map.addSandbagWall(battleCx + 3.6, -242, 4.6, -0.12);
    this.ammoCrates.addCrate(battleCx + 1.8, -240);
    this.map.addSandbagWall(getCanyonCenterX(-298) - 3.2, -298, 4.4, 0.08);
    this.ammoCrates.addCrate(getCanyonCenterX(-298) - 1.5, -296);

    // 2-kun yakunidagi baland qoya snayper minorasi (z = -352)
    const snCx = getCanyonCenterX(-352) + 3.5;
    const snY = getTerrainHeight(snCx, -352);
    this.sniperTargetPos.set(snCx, snY + 3.2, -352);
    this.map.addWatchtower(snCx, -352, 4.8);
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
    this._recordRangeProgress(2);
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
    this.crashingGunship = null;
    this.btrRideActive = false;
    this.wreckedBtrPos = null;
    this.supportBtr = null;
  }

  _spawnBaseFormationAndVehicles() {
    this._clearSceneProps();
    this.vehicles.dispose();

    // KINO DARAJASIDAGI JONLI HARBIY BAZA VA ARALASH GURUH:
    // sariosiyo_officer.glb (komandir/ofitserlar), sariosiyo_recon.glb (tog' razvedkachilari/merganlar),
    // sariosiyo_assault.glb (chegarachi shturmovik va pulemyotchilar) + Siroj Po'latov!
    const addBaseSoldier = ({ role, wep, x, z, yaw = 0, variant = 0, crouched = false, aiming = false, seed = 0, tag = 'platoon' }) => {
      const y = getTerrainHeight(x, z);
      const mesh = buildAnatomicalSoldier({
        role,
        weaponId: wep,
        variant,
        cacheKey: `prol_v5_${role}_${wep || 'unarmed'}_${variant}`,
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

    // 1. Markaziy Taktik Vzvod (3 qator x 7 kishi — Tarpeda markazda x=0, z=-7.6 da Siroj va vzvod komandiri orasida!)
    const platoonRoles = [
      ['ally_recon', 'svd'], ['ally_assault', 'ak74'], ['ally_heavy', 'pkm'],
      ['ally_leader', 'ak74'], ['ally_assault', 'rpg'], ['ally_recon', 'sr3m'], ['ally_assault', 'ak74'],
    ];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 7; c++) {
        if (r === 2 && c === 3) continue; // Tarpedaning o'z joyi (x=0, z=-7.6)!
        const jitterX = Math.sin(r * 5.1 + c * 2.7) * 0.08;
        const sx = (c - 3) * 1.92 + jitterX;
        const sz = -3.2 - r * 2.2;
        if (r === 2 && c === 2) {
          addBaseSoldier({ role: 'siroj', wep: 'svd', x: sx, z: sz, yaw: -0.05, variant: 0, seed: 1.1 });
        } else if (r === 2 && c === 4) {
          // Tarpedaning o'ng yonida Sariosiyo Otryad Komandiri (sariosiyo_officer.glb)
          addBaseSoldier({ role: 'ally_leader', wep: 'ak74', x: sx, z: sz, yaw: 0.04, variant: 1, seed: 2.2 });
        } else {
          const [role, wep] = platoonRoles[(r * 3 + c) % platoonRoles.length];
          addBaseSoldier({ role, wep, x: sx, z: sz, yaw: 0, variant: (r + c) % 3, seed: r * 2.7 + c * 1.4 });
        }
      }
    }

    // 2. General atrofidagi Komandirlik Guruhi (ratsiya stoli oldida ofitser va cho'kkalagan tog' razvedkachisi!)
    addBaseSoldier({ role: 'ally_leader', wep: 'ak74', x: -3.2, z: -12.6, yaw: Math.PI - 0.35, variant: 2, seed: 4.1, tag: 'hq_guard' });
    addBaseSoldier({ role: 'ally_recon', wep: 'svd', x: 3.4, z: -13.8, yaw: 0.22, variant: 1, crouched: true, aiming: true, seed: 5.3, tag: 'hq_guard' });

    // 3. Poligon Otish Marrasidagi Yo'riqchi Ofitser (sariosiyo_officer.glb) va merganlar
    addBaseSoldier({ role: 'ally_leader', wep: 'ak74', x: -3.6, z: -39.6, yaw: -0.45, variant: 0, seed: 6.2, tag: 'instructor' });
    addBaseSoldier({ role: 'ally_recon', wep: 'svd', x: 6.4, z: -41.2, yaw: 0, variant: 2, crouched: true, aiming: true, seed: 7.1, tag: 'range_ready' });

    // 4. Chap qanotda BTR-80AK ekipaji va texnik sozlovchilar, o'ngda Mi-35M desant razvedkachilari va minora posboni!
    addBaseSoldier({ role: 'ally_leader', wep: 'ak74', x: -13.6, z: -9.5, yaw: Math.PI / 2, variant: 1, seed: 8.4, tag: 'btr_crew' });
    addBaseSoldier({ role: 'ally_assault', wep: 'ak74', x: -14.1, z: -20.5, yaw: 1.9, variant: 2, crouched: true, seed: 9.1, tag: 'btr_crew' });
    addBaseSoldier({ role: 'ally_recon', wep: 'sr3m', x: 18.2, z: -29.5, yaw: -1.2, variant: 0, crouched: true, aiming: true, seed: 3.7, tag: 'heli_crew' });
    addBaseSoldier({ role: 'ally_assault', wep: 'pkm', x: 18.8, z: -33.8, yaw: -1.5, variant: 1, seed: 4.9, tag: 'heli_crew' });

    // Kuzatuv minorasi tepasida SVD bilan tog'larni kuzatayotgan Sariosiyo razvedkachisi!
    const towerSn = buildAnatomicalSoldier({ role: 'ally_recon', weaponId: 'svd', variant: 1, cacheKey: 'prol_v5_tower_sniper' });
    towerSn.position.set(26, getTerrainHeight(26, -38) + 5.85, -38);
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

    // General saf oldiga salobat bilan yurib keladi (sariosiyo_officer.glb!)
    this.generalActor = createStoryCharacter3D('general');
    this.generalActor.position.set(0, getTerrainHeight(0, -16.8), -16.8);
    this.generalActor.rotation.y = Math.PI;
    this.root.add(this.generalActor);

    // Chap qanotda motorlari ishlab turgan 3 ta BTR-80AK karvoni va o'ngda 2 ta Tank
    this.convoyBTRs = [
      this.vehicles.addBTR({ x: -16.5, z: -22, ry: 0, faction: 'ally', holdPosition: true }),
      this.vehicles.addBTR({ x: -16.5, z: -10, ry: 0, faction: 'ally', holdPosition: true }),
      this.vehicles.addBTR({ x: -16.5, z: 2, ry: 0, faction: 'ally', holdPosition: true }),
    ];
    this.baseTank1 = this.vehicles.addTank({ x: 19.5, z: -2, ry: 0, faction: 'ally', holdPosition: true });
    this.baseTank2 = this.vehicles.addTank({ x: 19.5, z: -16, ry: 0, faction: 'ally', holdPosition: true });

    // Vertolyot maydonchasida GLB Mi-35M va bosh ustidan issiqlik tuzoqlarini (Flares) otib o'tuvchi Mi-35M juftligi!
    const mi8 = buildMi8TransportMesh('ally');
    mi8.position.set(22, getTerrainHeight(22, -32) + 1.35, -32);
    this.root.add(mi8);
    this.propHelis.push({ mesh: mi8, rotorSpd: 16.0, kind: 'mi8' });

    for (let i = 0; i < 2; i++) {
      const hind = buildMi24Mesh('ally');
      hind.position.set(-7 + i * 14, 17.5 + i * 2.5, 58 + i * 22);
      hind.rotation.x = -0.09;
      this.root.add(hind);
      this.flyoverHelis.push({ mesh: hind, speed: 30 + i * 2, baseX: -7 + i * 14, alt: 17.5 + i * 2.5, flared: false });
    }

    // Dara o'rtasidagi blokpost posbonlari (z = -142: BTR karvoni o'tayotganda qoyalarga o't ochib turadi!)
    const cpCx = getCanyonCenterX(-142);
    for (const [ox, oz, role, wep, varIdx] of [
      [-3.4, -141.8, 'ally_leader', 'ak74', 0],
      [3.6, -144.6, 'ally_recon', 'svd', 1],
      [-2.1, -143.2, 'ally_assault', 'pkm', 2],
    ]) {
      const gx = cpCx + ox;
      const gy = getTerrainHeight(gx, oz);
      const gm = buildAnatomicalSoldier({ role, weaponId: wep, variant: varIdx, cacheKey: `prol_v5_cp_${role}_${varIdx}` });
      gm.position.set(gx, gy, oz);
      gm.rotation.y = ox < 0 ? -0.35 : 0.35;
      this.root.add(gm);
      this.checkpointGuards.push({ mesh: gm, fireCd: 0.4 + Math.random(), wep, seed: varIdx * 1.7 });
    }
  }

  _assignRangeDrillPositions() {
    for (let i = 0; i < this.formationSoldiers.length; i++) {
      const s = this.formationSoldiers[i];
      if (s.tag === 'tower_sniper') continue;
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
        s.targetPos.set(tx, getTerrainHeight(tx, -41.2), -41.2);
        s.moveSpeed = 3.8 + (i % 3) * 0.4;
        s.faceYaw = 0;
        s.isRangeShooter = true;
      } else if (i < 13) {
        const k = i - 5;
        const tx = 15.5 + (k % 3) * 1.7;
        const tz = -25 - Math.floor(k / 3) * 2.3;
        s.targetPos.set(tx, getTerrainHeight(tx, tz), tz);
        s.moveSpeed = 3.5;
        s.faceYaw = -Math.PI / 2;
      } else {
        const k = i - 13;
        const tx = -13.6 + (k % 2) * 1.5;
        const tz = 2 - Math.floor(k / 2) * 3.4;
        s.targetPos.set(tx, getTerrainHeight(tx, tz), tz);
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

    this.pickups.spawnDroppedWeapon({ weaponId: 'svd', pos: new THREE.Vector3(-10.0, 1.0, -24), yaw: 0.15 });
    this.pickups.spawnDroppedWeapon({ weaponId: 'pkm', pos: new THREE.Vector3(-8.5, 1.0, -24), yaw: 0.0 });
    this.pickups.spawnDroppedWeapon({ weaponId: 'rpg', pos: new THREE.Vector3(-7.0, 1.0, -24), yaw: -0.15 });

    this.hud.showToast('SAF TARQALDI · POLIGON MARRASIGA BORIB NISHONLARGA O‘T OCHING');
    this.hud.setObjective('POLIGON MARRASIDAN NISHONLARGA O‘T OCHING (0/3)', new THREE.Vector3(0, 1.2, -42));
    this.radio.play([
      { delay: 250, speaker: 'SIROJ PO‘LATOV', text: '"Tarpeda, yur poligonga! Qurol stolidan o‘q-dori olib nishonlarni tekshirib olamiz."', dur: 4.3 },
    ]);
  }

  _recordRangeProgress(points = 1) {
    if (this.sector !== 2 || this.alarmTriggered) return;
    this.rangeShotCount = Math.min(3, this.rangeShotCount + points);
    this.hud.setObjective(`POLIGON MARRASIDAN NISHONLARGA O‘T OCHING (${this.rangeShotCount}/3)`, new THREE.Vector3(0, 1.2, -68));
    if (this.rangeShotCount >= 3) {
      this._triggerLiveBorderAlarm();
    }
  }

  _triggerLiveBorderAlarm() {
    if (this.alarmTriggered) return;
    this.alarmTriggered = true;
    this.sector = 3;
    this.sceneTimer = 0;
    this.saveCheckpoint(3);

    sound.startBaseSiren();
    setTimeout(() => sound.stopBaseSiren(), 6200);
    this.player.refillAllAmmo();
    this.player.addShake(0.18);

    // Barcha poligon askarlari mashqni tashlab BTR va Mi-8 bortiga yuguradi!
    for (let i = 0; i < this.formationSoldiers.length; i++) {
      const s = this.formationSoldiers[i];
      s.isRangeShooter = false;
      s.moveSpeed = 5.4 + (i % 3) * 0.5;
      if (i % 2 === 0) {
        const bIdx = i % 3;
        const btr = this.convoyBTRs[bIdx];
        const tx = (btr ? btr.pos.x : -16.5) + 2.6 + (i % 2) * 0.9;
        const tz = (btr ? btr.pos.z : -10) + ((i % 3) - 1) * 1.4;
        s.targetPos.set(tx, getTerrainHeight(tx, tz), tz);
        s.faceYaw = Math.PI / 2;
      } else {
        s.targetPos.set(18.5 + (i % 3) * 1.2, 0, -29 - (i % 4) * 1.3);
        s.faceYaw = -Math.PI / 2;
      }
    }
    for (const h of this.propHelis) h.rotorSpd = 28;

    const boardBtr = this.convoyBTRs[1] || this.convoyBTRs[0];
    const boardPos = boardBtr ? boardBtr.pos.clone().add(new THREE.Vector3(2.4, 0, 0)) : new THREE.Vector3(-14.2, 0, -10);

    this.hud.showToast('⚠ FAVQULODDA TREVOGA: UZUN CHEGARA POSTIGA HUJUM BO‘LDI!');
    this.hud.setObjective('SHOSHILINCH: ZIRHLI BTR-80 KARVONIGA YUGURING VA CHIQING [E]', boardPos);

    this.radio.clear();
    this.radio.play([
      { delay: 150, mystery: true, speaker: 'UZUN POSTI (ALOQA)', text: '"Sariosiyo!! Uzun darasidan og‘ir qurolli guruh o‘tdi — post o‘t ichida, yordam bering—!"', dur: 4.5 },
      { delay: 4900, speaker: 'GENERAL', text: '"Jangovar trevoga!! Mashg‘ulot to‘xtatilsin — barcha guruhlar darhol BTR karvoni va vertolyotlarga chiqsin!"', dur: 4.8 },
    ]);

    this.interactables = [];
    this.addInteractable({
      pos: boardPos,
      radius: 5.8,
      label: 'BTR-80 ZIRHIGA CHIQISH (SARIOSIYO DARASIGA YURISH)',
      onUse: () => this._beginFirstPersonBTRConvoyRide(),
    });
  }

  _beginFirstPersonBTRConvoyRide() {
    if (this.btrRideActive) return;
    this.btrRideActive = true;
    this.btrRideTime = 0;
    this.btrLeadZ = -22;
    this.ambushRocketLaunched = false;
    this.cutsceneCamera = null; // 100% Tarpedaning o'z 1-shaxs ko'zi — erkin 360° qarash!

    sound.stopBaseSiren();
    sound.startVehicleEngine(false);
    this.interactables = [];
    this.hud.setInteractPrompt(null);
    this.player.crouched = true;
    this.player.yaw = 0;
    this.player.pitch = -0.02;

    // BTR ustida Tarpeda yonida Siroj va Sariosiyo razvedkachisi, oldingi BTRda esa komandir va pulemyotchi!
    const playerBtr = this.convoyBTRs[1];
    if (playerBtr) {
      const sirojRider = buildAnatomicalSoldier({ role: 'siroj', weaponId: 'svd', cacheKey: 'prol_v5_rider_siroj' });
      sirojRider.position.set(-0.68, 1.86, 1.25);
      sirojRider.rotation.y = 0.08;
      playerBtr.mesh.add(sirojRider);
      updateSoldierAnimation(sirojRider.userData, { dt: 0.016, speed: 0, crouched: true, aiming: true, idleSeed: 1.2 });
      this.hullRiders.push({ mesh: sirojRider, seed: 1.2 });

      const reconRider = buildAnatomicalSoldier({ role: 'ally_recon', weaponId: 'sr3m', variant: 1, cacheKey: 'prol_v5_rider_recon' });
      reconRider.position.set(-0.62, 1.86, 2.25);
      reconRider.rotation.y = 0.22;
      playerBtr.mesh.add(reconRider);
      updateSoldierAnimation(reconRider.userData, { dt: 0.016, speed: 0, crouched: true, aiming: true, idleSeed: 2.4 });
      this.hullRiders.push({ mesh: reconRider, seed: 2.4 });
    }
    const leadBtr = this.convoyBTRs[0];
    if (leadBtr) {
      for (const [rx, rz, role, wep, varIdx] of [[-0.65, 0.9, 'ally_leader', 'ak74', 0], [0.65, 1.3, 'ally_heavy', 'pkm', 1]]) {
        const rm = buildAnatomicalSoldier({ role, weaponId: wep, variant: varIdx, cacheKey: `prol_v5_rider_${role}_${wep}` });
        rm.position.set(rx, 1.86, rz);
        leadBtr.mesh.add(rm);
        updateSoldierAnimation(rm.userData, { dt: 0.016, speed: 0, crouched: true, aiming: true, idleSeed: rx });
        this.hullRiders.push({ mesh: rm, seed: rx + 2 });
      }
    }

    // Havoda dara bo'ylab karvon tepasidan uchib boruvchi Mi-8 va 2 ta Mi-24
    this.flyoverHelis.forEach((fh) => this.root.remove(fh.mesh));
    this.flyoverHelis = [];
    for (let i = 0; i < 2; i++) {
      const hind = buildMi24Mesh('ally');
      this.root.add(hind);
      this.flyoverHelis.push({ mesh: hind, offsetX: i === 0 ? -7.5 : 8.2, offsetZ: i === 0 ? -16 : 6, alt: 18 + i * 3.5 });
    }

    this.film.show('UZUN DARASI · AVGUST 2000', 'Aloqa uzildi');
    this.hud.setObjective('BTR-80 KARVONIDA SARIOSIYO DARASIGA KIRISH — QOYALARNI KUZATING');
    this.hud.showToast('ZIRHLI KARVON TOG‘ DARASIGA KIRDI · ATROFGA SICHQONCHA BILAN QARANG');

    this.radio.clear();
    this.radio.play([
      { delay: 300, speaker: 'KARVON KOMANDIRI', text: '"Zirh ustidagi guruh — mahkam ushlang! Uzun darasiga kiryapmiz, Mi-24 juftligi tepamizdan yopib boryapti!"', dur: 4.8 },
      { delay: 5600, speaker: 'SIROJ PO‘LATOV', text: '"Tarpeda, qoyalarning ustiga qara... juda jimjit. Bu yerda nimadir noto‘g‘ri..."', dur: 4.4 },
    ]);
  }

  _detonateLiveConvoyAmbush(hitPos) {
    this.btrRideActive = false;
    this.film.hide();
    sound.stopVehicleEngine();

    // Kuchli RPG portlashi + Zarba to'lqini + Kontuziya (quloq chiyillashi va bo'g'iq tovush)!
    this.particles.spawnExplosion(hitPos, 3.1, 'rpg');
    sound.explosion(hitPos);
    sound.shellShock?.(3.6);
    this.renderer?.triggerShockwave?.(1.3);
    this.hud.showFlash(0.65);
    this.player.addShake(1.25);
    this.concussionTimer = 1.85;

    // 1-BTR (oldingi mashina) yonib to'xtaydi va qora tutun chiqaruvchi haqiqiy zirhli panaga aylanadi!
    const leadBtr = this.convoyBTRs[0];
    if (leadBtr) {
      leadBtr.yaw = -0.32;
      leadBtr.mesh.rotation.y = -0.32;
      leadBtr.syncCollider?.();
      this.wreckedBtrPos = leadBtr.pos.clone();
    }

    // 2-BTR (sizning mashinangiz) keskin tormoz berib qiyshayib to'xtaydi va KPVT minorasidan o't ochishga tayyor turadi!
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

    // O'yinchi portlash to'lqinidan BTR yonidagi qoya tosh panasiga yiqilib tushadi — QORA EKRANSIZ!
    const dropZ = playerBtr ? playerBtr.pos.z + 1.5 : -215;
    const dropX = getCanyonCenterX(dropZ) + 2.2;
    this.player.pos.set(dropX, getTerrainHeight(dropX, dropZ), dropZ);
    this.player.vel.set(0, 0, 0);
    this.player.crouched = true;

    this._activateSector4Battle(true);
  }

  _activateSector4Battle(fromSeamlessAmbush = false) {
    this.sector = 4;
    this.sceneTimer = 0;
    this.cutsceneCamera = null;
    this.heliDownTriggered = false;
    this.crashingGunship = null;
    this.saveCheckpoint(4);

    if (!fromSeamlessAmbush) {
      this._clearSceneProps();
      this.vehicles.dispose();
      this.helis.dispose();
      const startCx = getCanyonCenterX(-216);
      this.player.reset(new THREE.Vector3(startCx + 1.8, getTerrainHeight(startCx + 1.8, -216), -216), 0);
      this.player.refillAllAmmo();

      const wreckX = getCanyonCenterX(-228) - 1.2;
      const wreckBtr = this.vehicles.addBTR({ x: wreckX, z: -228, ry: -0.32, faction: 'ally', holdPosition: true });
      this.wreckedBtrPos = wreckBtr.pos.clone();
      const supX = getCanyonCenterX(-215) - 2.0;
      this.supportBtr = this.vehicles.addBTR({ x: supX, z: -215, ry: 0.28, faction: 'ally', holdPosition: true });
    }

    this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: false });

    // Qoyalarda panada o't ochayotgan Sariosiyo Ofitseri, PKM Pulemyotchi va Tog' Razvedkachilari!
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
      const m = buildAnatomicalSoldier({ role, weaponId: wep, variant: varIdx, cacheKey: `prol_v5_battle_${role}_${wep}_${varIdx}` });
      m.position.set(wx, wy, fz);
      this.root.add(m);
      this.friendlyLine.push({ mesh: m, weaponId: wep, fireCd: 0.45 + Math.random() * 0.65, seed: Math.random() * 5 });
    }

    // 2 ta Mi-24 zarba vertolyoti: 1-si havo ko'magida, 2-si dushman RPG raketasidan urib tushiriladi!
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
      [-4, -256, 'assault'], [4.5, -260, 'rpg'], [-6.5, -268, 'sniper'], [2.5, -274, 'heavy'],
      [-3.5, -284, 'assault'], [5.5, -288, 'rpg'], [0, -294, 'assault'], [-5.2, -302, 'sniper'],
      [4.2, -308, 'heavy'], [-2.0, -314, 'assault'],
    ];
    for (const [ox, ez, role] of positions) {
      const ex = getCanyonCenterX(ez) + ox;
      wave1.push({ x: ex, z: ez, role });
    }
    this.spawner.spawnWave(wave1);

    this.hud.showToast('PISTIRMA! TOSH PANASIDAN QOYADAGI JANGARILARNI YO‘Q QILING!');
    this.hud.setObjective('QOYADAGI DUSHMAN MARRALARINI TOR-MOR ETING', new THREE.Vector3(getCanyonCenterX(-285), getTerrainHeight(0, -285), -285));

    this.radio.clear();
    this.radio.play([
      { delay: 200, speaker: 'SIROJ PO‘LATOV', text: '"Pistirma!! Oldingi BTR urildi — Tarpeda, ko‘zingni och, tosh orqasiga o‘t! Tepalikdan o‘t ochishyapti!"', dur: 4.8 },
      { delay: 5300, speaker: 'BURGUT-2 (MI-24)', text: '"Karvonni eshitaman! Qoyadagi o‘t nuqtalariga raketa zarbasini boshlayapmiz!"', dur: 4.0 },
    ]);
  }

  _onEnterSector(sector) {
    this.interactables = [];
    this.skipKeyCooldown = 0.45;
    this.sceneTimer = 0;
    this.openingTransition = false;
    this.film.hide();

    if (sector === 1) {
      // 1-BOSQICH: 100% BIRINCHI SHAXS (SAF ICHIDA TARPEDANING O'Z KO'ZI!)
      this._spawnBaseFormationAndVehicles();
      const standY = getTerrainHeight(0, -7.6);
      this.player.reset(new THREE.Vector3(0, standY, -7.6), 0);
      this.squad.dispose();
      this.cutsceneCamera = null; // Suzuvchi multfilm kamerasi YO'Q — o'yinchi o'z ko'zi bilan qaraydi!

      this.hud.setObjective('SAF KO‘RIGI · SICHQONCHA BILAN ATROFGA QARANG — [SPACE] O‘TKAZIB YUBORISH');
      this.film.show('2000-YIL YOZI · SURXONDARYO', 'Sariosiyo yo‘li');
      sound.prologueCue();
      this.radio.play([
        { delay: 600, mystery: true, speaker: 'ALOQA', text: '«Uzun posti, men Sariosiyo. Mashina yetib keldi. Ichida hech kim yo‘q. Eshityapsizmi?»', dur: 4.2 },
        { delay: 5200, speaker: 'GENERAL', text: '«Askarlar! Bu tog‘lar ortida xalqimiz bizga ishonib turibdi. Safda yoningizdagi safdoshingizning yuzini eslab qoling!»', dur: 4.8 },
        { delay: 10300, speaker: 'GENERAL', text: '«Saf tarqalsin! Barcha bo‘linmalar poligonda jangovar otishga kirishsin!»', dur: 3.4 },
      ]);
      return;
    }

    if (sector === 2) {
      this._spawnBaseFormationAndVehicles();
      this.cutsceneCamera = null;
      this.rangeShotCount = 0;
      this.alarmTriggered = false;
      this._assignRangeDrillPositions();
      this.player.reset(new THREE.Vector3(0, getTerrainHeight(0, -18), -18), 0);
      this.pickups.spawnDroppedWeapon({ weaponId: 'svd', pos: new THREE.Vector3(-10.0, 1.0, -24), yaw: 0.15 });
      this.pickups.spawnDroppedWeapon({ weaponId: 'pkm', pos: new THREE.Vector3(-8.5, 1.0, -24), yaw: 0.0 });
      this.pickups.spawnDroppedWeapon({ weaponId: 'rpg', pos: new THREE.Vector3(-7.0, 1.0, -24), yaw: -0.15 });
      this.hud.setObjective('POLIGON MARRASIDAN NISHONLARGA O‘T OCHING (0/3)', new THREE.Vector3(0, 1.2, -42));
      this.hud.showToast('POLIGON SINOVI: NISHONLARGA O‘T OCHING');
      return;
    }

    if (sector === 3) {
      this._spawnBaseFormationAndVehicles();
      this.cutsceneCamera = null;
      this.alarmTriggered = false;
      this.player.reset(new THREE.Vector3(-4, getTerrainHeight(-4, -18), -18), 0.5);
      this._triggerLiveBorderAlarm();
      return;
    }

    if (sector === 4) {
      this._activateSector4Battle(false);
      return;
    }

    if (sector === 5) {
      // 2-KUN: Tonggi tutunli Sariosiyo darasi, snayper pistirmasi va kinematik RPG zarbasi -> WALERON logotipi!
      this._clearSceneProps();
      this.vehicles.dispose();
      this.helis.dispose();
      this.cutsceneCamera = null;
      this.sniperAmbushDone = false;
      this.rpgCinematicDone = false;

      this.scene.background = new THREE.Color(0x6b757e);
      this.scene.fog = new THREE.FogExp2(0x767f86, 0.0064);

      const pCx = getCanyonCenterX(-304);
      this.player.reset(new THREE.Vector3(pCx, getTerrainHeight(pCx, -304), -304), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: false });

      const casX = getCanyonCenterX(-318) - 1.2;
      const casY = getTerrainHeight(casX, -318);
      this.casualtySoldier = buildAnatomicalSoldier({ role: 'ally_assault', weaponId: 'ak74', cacheKey: 'prol_casualty' });
      this.casualtySoldier.position.set(casX, casY, -318);
      this.root.add(this.casualtySoldier);
      this.casualtyPos = new THREE.Vector3(casX, casY, -318);

      this.pickups.spawnDroppedWeapon({ weaponId: 'rpg', pos: new THREE.Vector3(pCx + 1.4, getTerrainHeight(pCx + 1.4, -312), -312), yaw: 0 });
      this.ammoCrates.addCrate(pCx - 1.8, -312);

      this.hud.showToast('2-KUN · TONG: DUSHMAN QARSHILIGI SINDI — DARANI TEKSHIRING');
      this.hud.setObjective('OLDINGI MARRANI KO‘ZDAN KECHIRING', this.casualtyPos);

      this.radio.play([
        { delay: 400, speaker: "SIROJ PO'LATOV", text: '"Ikki kunlik og‘ir jangdan so‘ng dara tinchidi... Hushyor bo‘lib oxirgi marralarni tekshiramiz."', dur: 4.8 },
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
        this.particles.spawnExplosion(hitPos, 2.2, 'rpg');
        this.renderer?.triggerShockwave?.(0.75);
        sound.heliMaydaySiren?.(hitPos);
        this.player.addShake(0.65);
        this.hud.showRadio('BURGUT-2 (MI-24)', '"RPG tegdi! Dvigatel yonyapti — boshqaruvni yo‘qotyapmiz, qulayapmiz!"', 4.4);
        this.crashingGunship = {
          mesh: this.gunship2Obj,
          vel: new THREE.Vector3(7.5, -6.5, -14.0),
          spin: 0,
          smokeAcc: 0,
        };
      },
    });
  }

  _launchFinalRPGRocketCinematic(fromPos) {
    if (this.rpgCinematicDone) return;
    this.rpgCinematicDone = true;
    this.film.show();
    this.interactables = [];
    this.hud.setInteractPrompt(null);
    this.hud.setObjective('SNAYPER NUQTASIGA RPG ZARBASI!');

    sound.rocketLaunch(fromPos);
    const grp = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.09, 0.95, 10),
      new THREE.MeshStandardMaterial({ color: 0x3b4832, metalness: 0.5, roughness: 0.4 })
    );
    body.rotation.x = Math.PI / 2;
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.55, 8),
      new THREE.MeshBasicMaterial({ color: 0xffaa33 })
    );
    flame.rotation.x = -Math.PI / 2;
    flame.position.z = -0.65;
    grp.add(body, flame);
    grp.position.copy(fromPos);
    grp.lookAt(this.sniperTargetPos);
    this.root.add(grp);

    this.cutsceneCamera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 450);
    this.rpgFollowRocket = {
      mesh: grp,
      start: fromPos.clone(),
      target: this.sniperTargetPos.clone(),
      t: 0,
      flightDur: 2.35,
      exploded: false,
      postTimer: 0,
    };
  }

  _checkSectorClear() {
    if (this.sector === 4 && this.spawner.remaining() === 0) {
      this.radio.play([
        { delay: 300, speaker: 'KOMANDIR', text: '"Birinchi kun yakunlandi — dushman chekinmoqda! Marralarni ushlab turing!"', dur: 4.0 },
      ]);
      this.saveCheckpoint(5);
      setTimeout(() => {
        if (this.sector === 4) {
          this.ui.playBlackFadeTransition(750, () => this.startFromSector(5), '◈ 2-KUN · SARIOSIYO DARASI TONGI...');
        }
      }, 4200);
    }
  }

  onExplosion(center, radius) {
    super.onExplosion(center, radius);
    if (this.sector === 2 && center.z < -52) {
      this._recordRangeProgress(3);
    }
    if (this.sector === 5 && this.sniperAmbushDone && !this.rpgCinematicDone) {
      if (center.distanceTo(this.sniperTargetPos) < radius + 14) {
        this._launchFinalRPGRocketCinematic(this.player.pos.clone().add(new THREE.Vector3(0, 1.5, -1.2)));
      }
    }
  }

  onPlayerFired() {
    if (this.sector === 2 && !this.alarmTriggered) {
      this._recordRangeProgress(1);
    }
    if (this.sector === 5 && this.sniperAmbushDone && !this.rpgCinematicDone) {
      const curWep = this.player.weapons?.currentWeapon?.id || this.player.weapons?.current?.id;
      if (curWep === 'rpg') {
        const startP = this.player.camera.position.clone().add(new THREE.Vector3(0, -0.1, -1.0));
        this._launchFinalRPGRocketCinematic(startP);
      }
    }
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

    // Shamolda hilpirayotgan O'zbekiston bayrog'i
    this._updateWavingFlag(worldTime);

    // Poligon yiqilgan nishonlarining qayta ko'tarilishi
    for (const rt of this.rangeTargets) {
      if (rt.down) {
        rt.recoverTimer -= dt;
        if (rt.recoverTimer <= 0) {
          rt.down = false;
          rt.pivot.rotation.x = 0;
        }
      }
    }

    // Kontuziyadan keyin dubulg'a qiyshayishi silliq tiklanishi
    if (this.concussionTimer > 0) {
      this.concussionTimer = Math.max(0, this.concussionTimer - dt);
      const tilt = Math.sin(worldTime * 5.5) * 0.14 * (this.concussionTimer / 1.85);
      this.player.camera.rotation.z += tilt;
    }

    // Safdagi va poligondagi askarlarning haqiqiy qadam tashlab yurishi va otish mashqi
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
        s.mesh.position.y = getTerrainHeight(s.mesh.position.x, s.mesh.position.z);
        s.mesh.rotation.y = Math.atan2(-dx, -dz);
        actualSpeed = s.moveSpeed;
      } else {
        s.mesh.rotation.y = s.faceYaw;
      }

      let shootKick = 0;
      if (this.sector === 2 && !this.alarmTriggered && s.isRangeShooter && dist <= 0.15) {
        if (Math.random() < dt * 1.6) {
          shootKick = 0.85;
          const muz = s.mesh.position.clone().add(new THREE.Vector3(0, 1.32, -0.75));
          const tgt = new THREE.Vector3(s.mesh.position.x * 0.75, 1.25, -68);
          this.particles.spawnTracer(muz, tgt, 0xffe08a, 250, 0.026);
          sound.ak74Shot(muz, true);
        }
      }

      const wantCrouch = s.isRangeShooter ? (dist <= 0.15 && (i % 2 === 1)) : (actualSpeed < 0.1 && !!s.baseCrouch);
      const wantAim = s.isRangeShooter ? (dist <= 0.15) : (actualSpeed < 0.1 && !!s.baseAim);
      updateSoldierAnimation(s.mesh.userData, {
        dt,
        speed: actualSpeed,
        walkPhase: worldTime * (actualSpeed > 4.2 ? 6.2 : 4.2) + s.seed,
        crouched: wantCrouch,
        aiming: wantAim,
        shootKick,
        idleSeed: s.seed,
      });
    }

    // Ufqdagi Uzun tog'larida jang tutuni ustunlari va olis artilleriya chaqnashlari!
    if (this.sector <= 3) {
      this.horizonSmokeCd -= dt;
      if (this.horizonSmokeCd <= 0) {
        this.horizonSmokeCd = 0.22;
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
          color: Math.random() < 0.16 ? 0xff7b29 : 0x26292e,
        });
      }
      this.distantArtilleryCd -= dt;
      if (this.distantArtilleryCd <= 0) {
        this.distantArtilleryCd = 4.8 + Math.random() * 3.5;
        sound.explosion(new THREE.Vector3((Math.random() - 0.5) * 40, 14, -220));
      }
    }

    // Mi-35M issiqlik tuzoqlari (Flares) yoy bo'ylab uchishi va tutun izi!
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

    // Vertolyot parraklari aylanishi
    for (const h of this.propHelis) {
      spinHeliRotors(h.mesh, dt, h.rotorSpd);
    }

    // Uchuvchi skriptlangan RPG raketalari (pistirma va Mi-24 urib tushirilishi)
    for (let i = this.flyingRockets.length - 1; i >= 0; i--) {
      const r = this.flyingRockets[i];
      const tgt = r.targetObj ? r.targetObj.position : r.targetPos;
      const dir = tgt.clone().sub(r.mesh.position);
      const dist = dir.length();
      const step = r.speed * dt;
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

    // === 1-BOSQICH: SAF ICHIDA 1-SHAXS KO'RIGI + MI-24 PASTDAN UCHIB O'TISHI ===
    if (this.sector === 1) {
      // O'yinchi safda turadi, lekin boshi (sichqoncha) bilan 360° erkin qaray oladi!
      const standY = getTerrainHeight(0, -7.6);
      this.player.pos.set(0, standY, -7.6);
      this.player.vel.set(0, 0, 0);
      this.player.camera.position.set(0, standY + (this.player.crouched ? 1.05 : 1.65), -7.6);

      // Bosh ustidan gumburlab uchib o'tuvchi Mi-35M juftligi, oltin issiqlik tuzoqlari (Flares) va chang bo'roni!
      for (const fh of this.flyoverHelis) {
        spinHeliRotors(fh.mesh, dt, 34);
        fh.mesh.position.z -= fh.speed * dt;
        if (!fh.flared && fh.mesh.position.z < 4 && fh.mesh.position.z > -18) {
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
            this.player.addShake(dt * 0.45);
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
        const walking = this.sceneTimer < 4.2;
        if (walking) {
          this.generalActor.position.z = THREE.MathUtils.lerp(-17.2, -12.4, Math.min(1, this.sceneTimer / 4.2));
        }
        updateSoldierAnimation(this.generalActor.userData, {
          dt,
          speed: walking ? 1.35 : 0,
          walkPhase: worldTime * 3.8,
          talking: this.hud.radioTimer > 0,
          idleSeed: 0.5,
        });
      }

      if (this.sceneTimer >= 5.2) this.film.clearTitle();
      if (spaceSkip || this.sceneTimer >= 13.8) {
        this._transitionToRangeLive();
      }
      return;
    }

    // === 3-BOSQICH: BTR-80 ZIRHI USTIDA DARAGA JONLI KIRISH VA RPG PISTIRMASI ===
    if (this.sector === 3 && this.btrRideActive) {
      this.btrRideTime += dt;
      if (this.btrRideTime >= 4.2) this.film.clearTitle();

      // [SPACE] bosilsa qora ekransiz to'g'ridan-to'g'ri pistirma nuqtasi oldiga olib keladi!
      if (spaceSkip && this.btrLeadZ > -216 && !this.ambushRocketLaunched) {
        this.btrLeadZ = -218;
      }

      const convoySpeed = this.ambushRocketLaunched ? 7.5 : 14.2;
      const stepDist = convoySpeed * dt;
      this.btrLeadZ -= stepDist;

      for (let b = 0; b < this.convoyBTRs.length; b++) {
        const btr = this.convoyBTRs[b];
        const bz = this.btrLeadZ + b * 14.0;
        const bx = getCanyonCenterX(bz) + (bz > -82 ? THREE.MathUtils.lerp(-16.5, 0, Math.min(1, (-10 - bz) / 68)) : 0);
        const nextZ = bz - 4.0;
        const nextBx = getCanyonCenterX(nextZ) + (nextZ > -82 ? THREE.MathUtils.lerp(-16.5, 0, Math.min(1, (-10 - nextZ) / 68)) : 0);
        const by = getTerrainHeight(bx, bz);
        const steer = THREE.MathUtils.clamp(-(nextBx - bx) * 0.08, -0.32, 0.32);
        const pitchBump = Math.sin(bz * 0.55 + b) * 0.028;
        const rollBump = Math.cos(bz * 0.42 + b * 1.7) * 0.024;

        const newYaw = Math.atan2(-(nextBx - bx), 4.0);
        const scanYaw = Math.sin(worldTime * 0.9 + b * 1.5) * 0.45;
        btr.pos.set(bx, by, bz);
        btr.yaw = newYaw;
        btr.turretYaw = scanYaw;
        btr.mesh.position.copy(btr.pos);
        btr.mesh.rotation.y = newYaw;
        btr.syncCollider?.();
        spinBTRWheels(btr, stepDist, steer, pitchBump, rollBump);

        // Oldingi BTRning KPVT minorasi qoyalarni skanerlab boradi
        const ud = btr.mesh.userData;
        if (ud?.turret) ud.turret.rotation.y = scanYaw;
        if (ud?.glbTurretPivot) ud.glbTurretPivot.rotation.y = scanYaw;

        // G'ildirak ostidan haqiqiy tog' changi va motordan qora dizel tutuni!
        if (Math.random() < dt * 20) {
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

      // Tarpeda 2-BTR zirhining ustida o'tiradi — kamera mashina titrashiga mos tebranadi, sichqoncha 360° erkin!
      const myBtr = this.convoyBTRs[1] || this.convoyBTRs[0];
      if (myBtr) {
        const vibY = Math.sin(worldTime * 26) * 0.018 + Math.cos(worldTime * 13) * 0.024;
        const yaw = myBtr.mesh.rotation.y;
        const localX = 0.42;
        const localZ = 1.05;
        const wx = myBtr.pos.x + localX * Math.cos(yaw) + localZ * Math.sin(yaw);
        const wz = myBtr.pos.z - localX * Math.sin(yaw) + localZ * Math.cos(yaw);
        const wy = myBtr.pos.y + 1.88 + vibY;
        this.player.pos.set(wx, wy, wz);
        this.player.vel.set(0, 0, 0);
        this.player.camera.position.set(wx, wy + 0.92, wz);
        this.player.camera.rotation.z = Math.sin(worldTime * 7.5) * 0.016;
      }

      // Dara ustidan uchib borayotgan Mi-24 zarba vertolyotlari
      for (const fh of this.flyoverHelis) {
        spinHeliRotors(fh.mesh, dt, 34);
        const hz = this.btrLeadZ + fh.offsetZ;
        const hx = getCanyonCenterX(hz) + fh.offsetX;
        fh.mesh.position.set(hx, getTerrainHeight(hx, hz) + fh.alt, hz);
        fh.mesh.rotation.x = -0.10;
        sound.tickHeliRotor(fh.mesh.position, dt, 0.88);
      }

      // Dara o'rtasidagi Sariosiyo chegara blokposti (z = -142): karvon o'tayotganda qoyalarga ogohlantiruvchi o't ochadi!
      for (const cg of this.checkpointGuards) {
        cg.fireCd -= dt;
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
          dt, speed: 0, crouched: cg.wep === 'pkm', aiming: true, aimPitch: 0.36, shootKick: kick, idleSeed: cg.seed,
        });
      }

      // Daraning tor qismiga yetganda qoyadan JONLI RPG-7 raketasi otilib oldingi BTRni uradi!
      if (!this.ambushRocketLaunched && this.btrLeadZ <= -222) {
        this.ambushRocketLaunched = true;
        const leadBtr = this.convoyBTRs[0];
        const cliffPos = new THREE.Vector3(getCanyonCenterX(-258) + 9.5, getTerrainHeight(0, -258) + 6.8, -258);
        sound.rocketLaunch(cliffPos);
        this.hud.showRadio('SIROJ PO‘LATOV', '"QOYADA RPG!! YOT, TARPEDA—!!"', 2.2);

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
          speed: 54,
          onHit: (hitPos) => this._detonateLiveConvoyAmbush(hitPos.clone().add(new THREE.Vector3(0, 1.2, 0))),
        });
      }
      return;
    }

    // === 4-BOSQICH (1-KUN): SARIOSIYO TOG' JANGI, YONAYOTGAN BTR VA MI-24 QULASHI ===
    if (this.sector === 4) {
      // Oldingi portlagan BTR-80 dan doimiy qora tutun va olov uchqunlari ko'tariladi!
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

      // Sizning 2-BTR mashinangiz KPVT minorasidan dushman tepaligiga yordamchi o't ochib turadi!
      if (this.supportBtr) {
        this.supportBtrFireCd -= dt;
        if (this.supportBtrFireCd <= 0) {
          this.supportBtrFireCd = 1.6 + Math.random() * 1.4;
          const aliveEnemy = this.enemies.find((e) => e.alive && !e.disposed);
          if (aliveEnemy) {
            const muz = this.supportBtr.pos.clone().add(new THREE.Vector3(0, 2.35, -1.6));
            const aim = aliveEnemy.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.2, 1.2, 0));
            sound.pkmShot(muz, true);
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
        ally.fireCd = 0.45 + Math.random() * 0.8;
        const origin = ally.mesh.position.clone().add(new THREE.Vector3(0, 1.12, 0));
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

      // 2-Mi-24 vertolyoti harakati va RPG zarbasidan qulashi!
      if (this.gunship2Obj && !this.crashingGunship) {
        spinHeliRotors(this.gunship2Obj, dt, 32);
        this.gunship2Obj.position.x = getCanyonCenterX(-265) - 14 + Math.sin(worldTime * 0.7) * 12;
        this.gunship2Obj.position.z = -255 + Math.cos(worldTime * 0.6) * 14;

        if (!this.heliDownTriggered && (this.sceneTimer > 8.5 || this.player.pos.z < -232)) {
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
          this.particles.spawnExplosion(crashPos, 3.2, 'heli');
          this.renderer?.triggerShockwave?.(1.1);
          sound.heliExplosion ? sound.heliExplosion(crashPos) : sound.explosion(crashPos);
          this.player.addShake(1.1);
          this.root.remove(cg.mesh);
          this.crashingGunship = null;
          this.gunship2Obj = null;
          this.hud.showRadio("SIROJ PO'LATOV", '"Vertolyotimiz quladi! Ikkinchi bort havoda — ular uchun ham bu tepalikni olamiz!"', 4.6);
        }
      }
    }

    // === 5-BOSQICH (2-KUN): SNAYPER PISTIRMASI VA KINEMATIK RPG PARVOZI -> WALERON LOGOTIPI ===
    if (this.sector === 5) {
      if (this.casualtySoldier && !this.sniperAmbushDone) {
        updateSoldierAnimation(this.casualtySoldier.userData, {
          dt,
          speed: 0.5,
          walkPhase: worldTime * 2.2,
          aiming: true,
          idleSeed: 1.1,
        });
        if (this.player.pos.distanceTo(this.casualtyPos) < 13.5 || this.sceneTimer > 5.5) {
          this.sniperAmbushDone = true;
          sound.orsisShot ? sound.orsisShot(this.sniperTargetPos) : sound.svdShot(this.sniperTargetPos, false);
          this.particles.spawnTracer(
            this.sniperTargetPos,
            this.casualtyPos.clone().add(new THREE.Vector3(0, 1.35, 0)),
            0xff5533,
            340,
            0.04
          );
          this.particles.spawnBlood(this.casualtyPos.clone().add(new THREE.Vector3(0, 1.3, 0)), true);

          this.casualtySoldier.rotation.x = -Math.PI / 2.15;
          this.casualtySoldier.position.y = getTerrainHeight(this.casualtyPos.x, this.casualtyPos.z) + 0.22;

          this.player.refillAllAmmo();
          this.player.weapons?.selectSlot?.(4);

          this.hud.showToast('DIQQAT: QOYADA DUSHMAN SNAYPERI! RPG BILAN YO‘Q QILING!');
          this.hud.setObjective('SNAYPER MINORASIGA RPG OTING (YOKI [E] BOSING)', this.sniperTargetPos);

          this.radio.play([
            { delay: 150, speaker: "SIROJ PO'LATOV", text: '"Snayper!! Askarimizga o‘q tegdi — yerga yotinglar! Tarpeda, shimoliy qoyadagi minorada snayper — RPG bilan ur uni!"', dur: 5.2 },
          ]);

          this.addInteractable({
            pos: this.casualtyPos.clone().add(new THREE.Vector3(1.2, 0, 3.5)),
            radius: 9.0,
            label: 'SNAYPER POZITSIYASIGA RPG-7 O‘T OCHISH',
            onUse: () => {
              this._launchFinalRPGRocketCinematic(this.player.pos.clone().add(new THREE.Vector3(0, 1.5, -1.0)));
            },
          });
        }
      }

      if (this.rpgFollowRocket && this.cutsceneCamera) {
        const rf = this.rpgFollowRocket;
        this.cutsceneCamera.aspect = window.innerWidth / window.innerHeight;
        this.cutsceneCamera.updateProjectionMatrix();

        if (!rf.exploded) {
          rf.t += dt;
          const p = Math.min(1, rf.t / rf.flightDur);
          const ease = p * (1.15 - 0.15 * p);
          rf.mesh.position.lerpVectors(rf.start, rf.target, ease);
          rf.mesh.lookAt(rf.target);

          this.particles.spawnOne({
            pos: rf.mesh.position.clone(),
            vel: new THREE.Vector3((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, 1.5),
            life: 0.65,
            size: 0.28,
            grow: 2.5,
            grav: -0.15,
            color: 0xdbe2ea,
          });

          const dir = rf.target.clone().sub(rf.start).normalize();
          const camPos = rf.mesh.position.clone()
            .addScaledVector(dir, -3.4)
            .add(new THREE.Vector3(0.55, 0.62, 0));
          this.cutsceneCamera.position.copy(camPos);
          this.cutsceneCamera.lookAt(rf.target);

          if (p >= 1 || spaceSkip) {
            rf.exploded = true;
            this.root.remove(rf.mesh);
            this.particles.spawnExplosion(rf.target, 3.4, 'rpg');
            this.renderer?.triggerShockwave?.(1.35);
            sound.explosion(rf.target);
            for (let s = 0; s < 22; s++) {
              this.particles.spawnOne({
                pos: rf.target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 2.5, (Math.random() - 0.5) * 4)),
                vel: new THREE.Vector3((Math.random() - 0.5) * 3.5, 1.8 + Math.random() * 3, (Math.random() - 0.5) * 3.5),
                life: 3.2,
                size: 1.35,
                grow: 2.2,
                grav: -0.25,
                color: s % 4 === 0 ? 0xff7722 : 0x181c22,
              });
            }
          }
        } else {
          rf.postTimer += dt;
          const k = Math.min(1, rf.postTimer / 2.8);
          const smokeStart = rf.target.clone().add(new THREE.Vector3(0.6, 1.2, 8.5));
          const smokeThrough = rf.target.clone().add(new THREE.Vector3(0.1, 1.8, -1.5));
          this.cutsceneCamera.position.lerpVectors(smokeStart, smokeThrough, k);
          this.cutsceneCamera.lookAt(rf.target.clone().add(new THREE.Vector3(0, 1.6, -12)));

          if (rf.postTimer >= 2.75 || spaceSkip) {
            this.rpgFollowRocket = null;
            this.film.hide();
            this.completeMission(0.05, 'PROLOG YAKUNLANDI', 'SARIOSIYO YO‘LI — ASOSIY KAMPANIYAGA O‘TISH');
          }
        }
      }
    }
  }
}
