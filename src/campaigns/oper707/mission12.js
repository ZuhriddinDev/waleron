import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import {
  addVillageHouse,
  buildKartelResidence,
  createStoryCharacter3D,
} from './shared/worldKit.js';
import { PrologueFilm } from './shared/PrologueFilm.js';
import { updateSoldierAnimation } from '../../entities/characterRig.js';
import { sound } from '../../audio/sound.js';

/**
 * WALERON — 12-BOB: «SO‘NGGI OPERATSIYA» (ID: oper707_12)
 *  - Azam Kartelning tog‘dagi mustahkamlangan qarorgohiga bostirib kirish (tashqi hovli + ichki zal jangi)
 *  - Kinematografik 7-rakursli Final Sahnasi:
 *    · Tarpeda yaralanib yiqiladi, Azam Kartel uni otish uchun ustiga bostirib keladi
 *    · Siroj Po‘latov otilib chiqib Tarpedani gavdasi bilan to‘sadi, biroq yuqori galereyadagi mergan Sirojni og‘ir yaralaydi
 *    · Azam Kartel tiz cho‘kkan Sirojning ustiga kelganida, Siroj so‘nggi kuchi bilan harbiy pichoqni sanchib Kartelga chek qo‘yadi
 *    · Tarpeda va Kapitan Ali Sirojning yonida tiz cho‘kib, Sariosiyodan boshlangan birodarlikning so‘nggi vidolashuvini kechiradi.
 */
export class Oper707Mission12 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 'oper707_12',
      partNum: 12,
      title: 'So‘nggi operatsiya',
      loadoutType: 'oper707',
      includeAliInSquad: true,
      deployCaption: '◈ 12-BOB: SO‘NGGI OPERATSIYA · AZAM KARTEL QARORGOHI...',
      briefingLines: [
        '12-BOB: SO‘NGGI OPERATSIYA',
        'Hudud: Azam Kartelning qoyadagi mustahkamlangan qarorgohi',
        'Guruh: OPER 707 — Kapitan Ali, Tarpeda, Siroj Po‘latov (Mayor Akrom aloqada)',
        'Vazifa: Qarorgohga bostirib kiring, barcha qarshilikni sindiring va Azam Kartelga chek qo‘ying.',
      ],
      briefingDialogues: [
        { speaker: 'MAYOR AKROM (SHTAB)', text: 'OPER 707, bu so‘nggi hal qiluvchi amaliyot. Azam Kartel qarorgoh ichida qamalda — ehtiyot bo‘ling!', dur: 4.8 },
        { speaker: 'SIROJ PO‘LATOV', text: 'Tarpeda, Sariosiyo darasidan beri yelkama-yelka keldik. Bugun ham birga kirib, birga chiqamiz, jigarim!', dur: 5.0 },
      ],
    });

    setActiveTerrain({
      minZ: -305,
      maxZ: -145,
      freeBounds: { minX: -28, maxX: 28, minZ: -298, maxZ: -150 },
      centerX() {
        return 0;
      },
      halfWidth() {
        return 26;
      },
      height(x, z) {
        if (z < -238) return 2.5;
        const k = Math.min(1, Math.max(0, (-155 - z) / 83));
        return k * 2.5 + Math.sin(x * 0.18 + z * 0.12) * 0.14;
      },
    });

    this.film = new PrologueFilm(this.hud.root);
    this.finaleActive = false;
    this.finaleTime = 0;
    this.finaleSlowMo = 0;
    this.finaleCamShake = 0;
    this.finaleStepFlags = {};
    this.finaleActors = [];
    this.finaleLights = [];
    this._confrontTriggered = false;
    this._finaleCompleted = false;

    this._buildEnvironment();
  }

  dispose() {
    this.finaleActive = false;
    this.film.dispose();
    super.dispose();
  }

  _buildEnvironment() {
    this.scene.background = new THREE.Color(0x222938);
    this.scene.fog = new THREE.FogExp2(0x323949, 0.0056);

    const hemi = new THREE.HemisphereLight(0xd8e2f0, 0x2b2d34, 1.32);
    const dawnSun = new THREE.DirectionalLight(0xffb56b, 2.55);
    dawnSun.position.set(48, 64, -120);
    dawnSun.castShadow = true;
    dawnSun.shadow.mapSize.set(2048, 2048);
    const sc = dawnSun.shadow.camera;
    sc.left = -90; sc.right = 90; sc.top = 90; sc.bottom = -90; sc.near = 5; sc.far = 240;
    this.root.add(hemi, dawnSun);

    this.map = createMapHelpers(this.root, this.colliders, {
      partNum: this.partNum,
      rockColor: 0x545b66,
      cliffColor: 0x3b424d,
      leafColor: 0x223b28,
    });
    this.barrels = this.map.barrels;

    this.map.buildTerrainMesh({
      width: 110,
      length: 185,
      zCenter: -225,
      segX: 76,
      segZ: 150,
      groundColor: 0x4b5248,
      cliffRise: 2.4,
    });
    this.map.buildCanyonCliffs(-148, -300, 7.5);

    addVillageHouse(this.root, this.colliders, -14.5, -195, 7.8, 7.0, 0.1);
    addVillageHouse(this.root, this.colliders, 14.5, -198, 7.8, 7.0, -0.1);
    this.map.addWatchtower(-15.5, -236, 5.8);
    this.map.addWatchtower(15.5, -236, 5.8);
    this.map.addSandbagWall(-5.2, -214, 4.5, 0.1);
    this.map.addSandbagWall(5.2, -214, 4.5, -0.1);
    this.map.addBarrel(-3.8, -220);
    this.map.addBarrel(3.8, -222);

    this.ammoCrates.addCrate(-2.5, -182);
    this.ammoCrates.addCrate(2.5, -242);

    this.residence = buildKartelResidence(this.root, this.colliders, 0, -265);
  }

  _clearFinaleActors() {
    for (const a of this.finaleActors) this.root.remove(a);
    this.finaleActors = [];
    for (const l of this.finaleLights) this.root.remove(l);
    this.finaleLights = [];
  }

  _onEnterSector(sector, { onFoot = false } = {}) {
    this.interactables = [];
    this.vehicles.dispose();
    this._clearFinaleActors();
    this.film.hide();

    if (sector === 1) {
      this.finaleActive = false;
      this._confrontTriggered = false;
      this._finaleCompleted = false;
      this.player.reset(new THREE.Vector3(0, getTerrainHeight(0, -162), -162), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });

      this.vehicles.addTank({ x: 0, z: -228, ry: Math.PI, faction: 'enemy', holdPosition: true });
      this.pickups.spawnDroppedWeapon({ weaponId: 'rpg', pos: new THREE.Vector3(-3.0, getTerrainHeight(-3, -178), -178), yaw: 0 });

      this.spawner.spawnWave([
        { x: -5.5, z: -194, role: 'assault' },
        { x: 5.5, z: -196, role: 'rpg' },
        { x: -15.5, z: -236, role: 'sniper' },
        { x: 15.5, z: -236, role: 'sniper' },
        { x: -4.8, z: -238, role: 'juggernaut' },
        { x: 4.8, z: -238, role: 'juggernaut' },
        { x: 0, z: -244, role: 'leader' },
      ]);

      this.hud.showToast('QARORGOH HOVLISI · TASHQI MUDOFAANI YORING!');
      this.hud.setObjective('QARORGOH ATROFIDAGI ZIRHLI QO‘RIQLOV VA MERGANLARNI YO‘Q QILING', this.residence.mansionDoorPos);
      return;
    }

    if (sector === 2) {
      this._confrontTriggered = false;
      this._finaleCompleted = false;
      // 2-BOSQICH: Qarorgoh Ichiga Kirish, Uy Ichidagi Katta Jang va Azam Kartel bilan Yuzma-Yuz To'qnashuv!
      this.finaleActive = false;
      if (!onFoot && this.player.pos.z > -242) {
        this.player.reset(new THREE.Vector3(0, getTerrainHeight(0, -246), -246), 0);
      }
      if (this.squad.members.length === 0) {
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }

      this.spawner.spawnWave([
        { x: -6.5, z: -256, role: 'assault' },
        { x: 6.5, z: -256, role: 'juggernaut' },
        { x: -8.2, z: -264, role: 'cqb' },
        { x: 8.2, z: -264, role: 'rpg' },
        { x: -4.2, z: -271, role: 'juggernaut' },
        { x: 4.2, z: -271, role: 'assault' },
        { x: 0, z: -274.5, role: 'leader' },
      ]);

      this.hud.showToast('QARORGOH ICHIDA · AZAM KARTEL ZALIGA YORIB KIRING!');
      this.hud.setObjective('QARORGOH ICHIDAGI SHIDDATLI JANGDA BARCHA QO‘RIQCHILARNI YENGING', this.residence.confrontationPos);

      this.radio.play([
        { delay: 250, speaker: 'KAPITAN ALI', text: 'Ichkaridamiz! Ustunlar ortidan o‘t ochishyapti — Azam Kartel markaziy zalda!', dur: 4.5 },
      ]);
      return;
    }

    if (sector === 3) {
      this._finaleCompleted = false;
      this._startEmotionalFinaleSequence();
    }
  }

  _startEmotionalFinaleSequence() {
    this.finaleActive = true;
    this.finaleTime = 0;
    this.finaleSlowMo = 0;
    this.finaleCamShake = 0;
    this.finaleStepFlags = {};
    this.squad.dispose();
    this.spawner.clear();
    this.hud.setInteractPrompt(null);
    this.hud.setMinimalRadioOnly(true);
    this.film.show('SO‘NGGI OPERATSIYA', 'Sadoqat bahosi');

    const cp = this.residence.confrontationPos;
    const floorY = cp.y + 0.015;

    // Kinematografik iliq tong nuri + sovuq kontur (Rim Light) yoritgichlari
    const keyLight = new THREE.PointLight(0xffcf96, 11.5, 16);
    keyLight.position.set(1.2, floorY + 3.6, -271.8);
    const rimLight = new THREE.PointLight(0x7dd3fc, 6.2, 14);
    rimLight.position.set(-2.4, floorY + 2.6, -275.2);
    this.root.add(keyLight, rimLight);
    this.finaleLights.push(keyLight, rimLight);

    // 1. Azam Kartel
    this.kartelActor = createStoryCharacter3D('azam_kartel');
    this.kartelActor.position.set(0, floorY, -275.6);
    this.kartelActor.rotation.y = Math.PI;
    this.root.add(this.kartelActor);

    // 2. Serjant «Tarpeda»
    this.tarpedaActor = createStoryCharacter3D('tarpeda');
    this.tarpedaActor.position.set(-0.45, floorY, -270.4);
    this.tarpedaActor.rotation.y = 0;
    this.root.add(this.tarpedaActor);

    // 3. Siroj Po'latov + sovuq po'lat jangovar pichoq
    this.sirojFinaleActor = createStoryCharacter3D('siroj');
    this.sirojFinaleActor.position.set(3.6, floorY, -267.4);
    this.sirojFinaleActor.rotation.y = 0.42;

    const knife = new THREE.Group();
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6 })
    );
    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.014, 0.024),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 })
    );
    guard.position.y = 0.065;
    const blade = new THREE.Mesh(
      new THREE.ConeGeometry(0.026, 0.25, 4),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.95, roughness: 0.14 })
    );
    blade.position.y = 0.19;
    knife.add(handle, guard, blade);
    knife.position.set(0.24, 0.92, -0.36);
    knife.rotation.x = -Math.PI / 2.8;
    knife.visible = false;
    this.sirojFinaleActor.add(knife);
    this.sirojKnife = knife;
    this.root.add(this.sirojFinaleActor);

    // 4. Kapitan Ali
    this.aliFinaleActor = createStoryCharacter3D('ali');
    this.aliFinaleActor.position.set(-3.2, floorY, -267.2);
    this.aliFinaleActor.rotation.y = -0.22;
    this.root.add(this.aliFinaleActor);

    // Yuqori galereyadagi pistirma merganining lazer chizig'i (10.2s da ko'rinib o'q uzadi)
    const laserGeo = new THREE.CylinderGeometry(0.008, 0.008, 15.5, 6);
    laserGeo.rotateX(Math.PI / 2);
    this.sniperBeam = new THREE.Mesh(
      laserGeo,
      new THREE.MeshBasicMaterial({ color: 0xff2222, transparent: true, opacity: 0.65, depthWrite: false })
    );
    this.sniperBeam.visible = false;
    this.root.add(this.sniperBeam);
    this.finaleActors.push(this.kartelActor, this.tarpedaActor, this.sirojFinaleActor, this.aliFinaleActor, this.sniperBeam);

    this.cutsceneCamera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.08, 220);

    // Pastki subtitr orqali chuqur dramatik dialoglar xronologiyasi
    this.radio.clear();
    this.radio.after(4200, () => this.film.clearTitle());
    this.radio.play([
      { delay: 450, speaker: 'AZAM KARTEL', text: 'OPER 707... Sariosiyodan beri soyadek ortimdan yurdinglar. Ammo bu zal sizlarning qabringiz bo‘ladi!', dur: 4.5 },
      { delay: 6500, speaker: 'SIROJ PO‘LATOV', text: 'TARPEDAGA QO‘L TEKKIZMA!!', dur: 2.6 },
      { delay: 11200, speaker: 'KAPITAN ALI', text: 'SIROJ!! Yuqori balkonda mergan bor ekan — yo‘q qildim uni!', dur: 2.8 },
      { delay: 14300, speaker: 'AZAM KARTEL', text: 'Merganim seni tiz cho‘ktirdi, qahramon... Endi do‘stingning ko‘z o‘ngida jon berasan—', dur: 3.6 },
      { delay: 21000, speaker: 'TARPEDA', text: 'Siroj!.. Ko‘zingni yumma, birodar! Sariosiyoda va’da berganding — birga kirib, birga chiqamiz deganding!..', dur: 5.0 },
      { delay: 26600, speaker: 'KAPITAN ALI', text: 'Shtab!! Bu Ali — zudlik bilan tibbiy vertolyot yuboring! Siroj og‘ir yarador, tezroq bo‘ling!!', dur: 4.4 },
      { delay: 31600, speaker: 'SIROJ PO‘LATOV', text: 'Tarpeda... qo‘yaver, jigarim... Kartel tugadi... Vazifa... bajarildi...', dur: 4.4 },
      { delay: 36600, speaker: 'SIROJ PO‘LATOV', text: 'Sariosiyoda yiqilgan yigitlar oldida yuzimiz yorug‘ bo‘ldi... Onamga ayt... o‘g‘lingiz qo‘rqoq bo‘lmadi...', dur: 4.8 },
      { delay: 41800, speaker: 'SIROJ PO‘LATOV', text: 'Vatanimiz... tinch bo‘lsin, do‘stim... Bizni... unutmanglar...', dur: 4.6 },
    ]);
  }

  _checkSectorClear() {
    if (
      this.sector === 1 &&
      this.spawner.remaining() === 0 &&
      this.vehicles.aliveEnemyVehicles().length === 0
    ) {
      sound.objectiveComplete();
      this.saveCheckpoint(2, { onFoot: true });
      this.startFromSector(2, { onFoot: true });
      return;
    }

    if (this.sector === 2 && this.spawner.remaining() === 0 && !this._confrontTriggered) {
      this._confrontTriggered = true;
      sound.objectiveComplete();
      const pos = this.residence.confrontationPos;
      this.hud.setObjective('BOSH KIRISH YOKI SHARQIY RAVOQDAN ASOSIY ZALGA KIRING', pos);
      this.addInteractable({ pos, radius: 2.8, label: 'SIROJ BILAN ZALDA UCHRASHISH', onUse: () => {
        this.saveCheckpoint(3);
        this.ui.playBlackFadeTransition(550, () => this.startFromSector(3), '');
      } });
    }
  }

  _onUpdateMission(dt, worldTime) {
    if (this.sector !== 3 || !this.finaleActive || !this.cutsceneCamera) return;

    const effDt = this.finaleSlowMo > 0 ? dt * 0.38 : dt;
    if (this.finaleSlowMo > 0) this.finaleSlowMo = Math.max(0, this.finaleSlowMo - dt);
    if (this.finaleCamShake > 0) this.finaleCamShake = Math.max(0, this.finaleCamShake - dt * 2.4);

    this.finaleTime += effDt;
    const t = this.finaleTime;
    const floorY = this.residence.confrontationPos.y + 0.015;

    // Tong nurlarida suzuvchi oltin chang zarralari
    if (Math.random() < dt * 16) {
      this.particles.spawnOne({
        pos: new THREE.Vector3((Math.random() - 0.5) * 5.5, floorY + 0.4 + Math.random() * 2.8, -270 - Math.random() * 5),
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.25, 0.18 + Math.random() * 0.2, (Math.random() - 0.5) * 0.25),
        life: 2.6,
        size: 0.028,
        grow: 0.2,
        grav: -0.02,
        color: 0xffdf9e,
      });
    }

    // 1-SAHNA (0.0s – 3.2s): Tarpeda qurol ko'tarib zal markaziga kirib boradi
    if (t < 3.2) {
      const k = t / 3.2;
      this.tarpedaActor.position.set(-0.45, floorY, THREE.MathUtils.lerp(-269.6, -271.2, k));
      updateSoldierAnimation(this.tarpedaActor.userData, { dt: effDt, speed: 1.4, walkPhase: worldTime * 3.4, aiming: true, idleSeed: 0.8 });
      updateSoldierAnimation(this.kartelActor.userData, { dt: effDt, speed: 0, aiming: true, talking: true, idleSeed: 0.3 });
    }

    // 2-SAHNA (3.2s): Azam Kartel kutilmaganda o't ochib Tarpedani chalqancha yiqitadi!
    if (!this.finaleStepFlags.tarpedaHit && t >= 3.2) {
      this.finaleStepFlags.tarpedaHit = true;
      sound.sr3mShot ? sound.sr3mShot(this.kartelActor.position, false) : sound.ak74Shot(this.kartelActor.position, false);
      this.renderer?.triggerShockwave?.(0.65);
      this.hud.showFlash(0.32);
      this.finaleCamShake = 0.45;
      const hitPt = this.tarpedaActor.position.clone().add(new THREE.Vector3(0, 1.18, 0));
      this.particles.spawnTracer(this.kartelActor.position.clone().add(new THREE.Vector3(0, 1.35, 0.4)), hitPt, 0xffaa44, 280, 0.032);
      this.particles.spawnBlood(hitPt, false);
    }

    if (t >= 3.2 && t < 6.5) {
      const k = (t - 3.2) / 3.3;
      this.kartelActor.position.set(THREE.MathUtils.lerp(0, -0.25, k), floorY, THREE.MathUtils.lerp(-275.6, -272.15, k));
      updateSoldierAnimation(this.kartelActor.userData, { dt: effDt, speed: 1.45, walkPhase: worldTime * 3.6, aiming: true, aimPitch: -0.35, idleSeed: 0.3 });
      updateSoldierAnimation(this.tarpedaActor.userData, { dt: effDt, supineDown: true });
    }

    // 3-SAHNA (6.5s – 10.2s): Siroj otilib kirib SVD bilan zarba beradi va Tarpedani gavdasi bilan himoya qiladi!
    if (t >= 6.5 && t < 10.4) {
      const k = Math.min(1, (t - 6.5) / 1.65);
      this.sirojFinaleActor.position.set(
        THREE.MathUtils.lerp(3.6, 0.42, k),
        floorY,
        THREE.MathUtils.lerp(-267.4, -272.4, k)
      );
      this.sirojFinaleActor.rotation.y = 0.18;
      if (!this.finaleStepFlags.sirojSaveShot && t >= 7.05) {
        this.finaleStepFlags.sirojSaveShot = true;
        sound.svdShot(this.sirojFinaleActor.position, false);
        this.finaleCamShake = 0.32;
        const sparkPt = this.kartelActor.position.clone().add(new THREE.Vector3(0.15, 1.25, 0.2));
        this.particles.spawnImpact(sparkPt, 'metal');
        this.particles.spawnTracer(this.sirojFinaleActor.position.clone().add(new THREE.Vector3(0, 1.35, -0.5)), sparkPt, 0xffe08a, 320, 0.034);
        this.kartelActor.position.set(0.1, floorY, -274.35);
      }
      updateSoldierAnimation(this.sirojFinaleActor.userData, { dt: effDt, speed: k < 1 ? 4.4 : 0, walkPhase: worldTime * 5.4, aiming: true, shootKick: (t >= 7.05 && t < 7.3) ? 0.9 : 0, idleSeed: 1.1 });
      updateSoldierAnimation(this.kartelActor.userData, { dt: effDt, speed: 0, crouched: t < 8.4, hitFlinch: Math.max(0, 1 - (t - 7.05) * 1.6), aiming: true, idleSeed: 0.3 });
      updateSoldierAnimation(this.tarpedaActor.userData, { dt: effDt, supineDown: true });
    }

    // Yuqori snayper lazer nuri chaqnashi (9.7s – 10.4s)
    if (t >= 9.65 && t < 10.42) {
      const snOrigin = new THREE.Vector3(8.8, floorY + 5.2, -282.5);
      const chest = this.sirojFinaleActor.position.clone().add(new THREE.Vector3(0, 1.28, 0));
      this.sniperBeam.visible = true;
      this.sniperBeam.position.copy(snOrigin).lerp(chest, 0.5);
      this.sniperBeam.lookAt(chest);
    } else if (this.sniperBeam) {
      this.sniperBeam.visible = false;
    }

    // 4-SAHNA (10.4s): SLOW-MOTION FOJIA — Yuqori galereyadagi snayper Sirojning ko'ksini yaralaydi!
    if (!this.finaleStepFlags.sirojShotBySniper && t >= 10.4) {
      this.finaleStepFlags.sirojShotBySniper = true;
      this.finaleSlowMo = 1.35;
      this.finaleCamShake = 0.72;
      const sniperOrigin = new THREE.Vector3(8.8, floorY + 5.2, -282.5);
      sound.orsisShot ? sound.orsisShot(sniperOrigin) : sound.svdShot(sniperOrigin, false);
      sound.shellShock?.(2.5);
      this.renderer?.triggerShockwave?.(0.95);
      this.hud.showFlash(0.42);
      const chestPos = this.sirojFinaleActor.position.clone().add(new THREE.Vector3(0, 1.26, 0));
      this.particles.spawnTracer(sniperOrigin, chestPos, 0xff3b22, 340, 0.045);
      this.particles.spawnBlood(chestPos, true);
      if (this.sirojFinaleActor.userData.weapon) {
        this.sirojFinaleActor.userData.weapon.visible = false;
      }

      // Kapitan Ali darhol javob o'ti bilan yuqoridagi snayperni qulatadi
      this.radio.after(750, () => {
        if (!this.finaleActive) return;
        sound.sr3mShot ? sound.sr3mShot(this.aliFinaleActor.position, false) : sound.ak74Shot(this.aliFinaleActor.position, false);
        const snTarget = new THREE.Vector3(8.8, floorY + 5.2, -282.5);
        this.particles.spawnTracer(this.aliFinaleActor.position.clone().add(new THREE.Vector3(0, 1.4, -0.5)), snTarget, 0xa8e6cf, 310, 0.03);
      });
    }

    if (t >= 10.4 && t < 14.0) {
      updateSoldierAnimation(this.sirojFinaleActor.userData, {
        dt: effDt,
        kneeling: true,
        hitFlinch: Math.max(0, 1 - (t - 10.4) * 0.9),
        headBow: 0.24,
        idleSeed: 1.1,
      });
      updateSoldierAnimation(this.aliFinaleActor.userData, {
        dt: effDt,
        speed: 0,
        aiming: true,
        aimPitch: 0.42,
        shootKick: (t > 11.0 && t < 11.4) ? 0.85 : 0,
        idleSeed: 1.7,
      });
      updateSoldierAnimation(this.tarpedaActor.userData, { dt: effDt, supineDown: true });
    }

    // 5-SAHNA (14.0s – 18.2s): Azam Kartel tiz cho'kkan Sirojning ustiga yaqinlashib stvolni qaratadi
    if (t >= 14.0 && t < 18.2) {
      const k = Math.min(1, (t - 14.0) / 3.6);
      this.kartelActor.position.set(
        THREE.MathUtils.lerp(0.1, 0.38, k),
        floorY,
        THREE.MathUtils.lerp(-274.35, -273.22, k)
      );
      updateSoldierAnimation(this.kartelActor.userData, { dt: effDt, speed: k < 1 ? 0.95 : 0, walkPhase: worldTime * 2.8, talking: true, aiming: true, aimPitch: -0.32, idleSeed: 0.4 });
      updateSoldierAnimation(this.sirojFinaleActor.userData, { dt: effDt, kneeling: true, headBow: 0.26, idleSeed: 1.1 });
      updateSoldierAnimation(this.tarpedaActor.userData, { dt: effDt, woundedSit: true, headBow: -0.08, idleSeed: 0.8 });
    }

    // 6-SAHNA (18.2s): SIROJNING SO'NGGI QAHRAMONONA PICHOQ ZARBASI!
    if (!this.finaleStepFlags.knifeStrike && t >= 18.2) {
      this.finaleStepFlags.knifeStrike = true;
      this.finaleSlowMo = 0.95;
      this.finaleCamShake = 0.62;
      this.sirojKnife.visible = true;
      sound.knifeStrike?.(this.kartelActor.position);
      this.renderer?.triggerShockwave?.(0.75);
      const neckPt = this.kartelActor.position.clone().add(new THREE.Vector3(0, 1.48, 0.1));
      this.particles.spawnBlood(neckPt, true);

      this.radio.after(520, () => {
        if (!this.finaleActive) return;
        sound.playMemorialElegy();
      });
    }

    if (t >= 18.2 && t < 20.4) {
      const lunge = Math.sin(Math.min(1, (t - 18.2) / 0.55) * Math.PI);
      this.sirojFinaleActor.position.set(0.42, floorY, -272.4 - lunge * 0.36);
      updateSoldierAnimation(this.sirojFinaleActor.userData, { dt: effDt, crouched: true, headBow: -0.10, idleSeed: 1.1 });

      if (t >= 18.65) {
        this.kartelActor.position.set(0.38, floorY, -274.45);
        updateSoldierAnimation(this.kartelActor.userData, { dt: effDt, supineDown: true, headBow: 0.3 });
      }
    }

    // 7-SAHNA (20.4s – 48.5s): BIRODARLIK VIDOLASHUVI — Tarpeda va Ali Sirojning yonida tiz cho'kadi
    if (t >= 20.4) {
      this.sirojKnife.visible = false;
      this.kartelActor.position.set(0.38, floorY, -274.55);
      updateSoldierAnimation(this.kartelActor.userData, { dt: effDt, supineDown: true, headBow: 0.35 });

      // Siroj pol ustida o'tirib asta holsizlanadi (y = floorY, yerga 1 millimetr ham botmaydi!)
      this.sirojFinaleActor.position.set(0.48, floorY, -272.35);
      this.sirojFinaleActor.rotation.set(0, 0.34, 0);

      // Tarpeda va Kapitan Ali do'stining ikki yoniga kelib tiz cho'kadi
      const approachK = Math.min(1, (t - 20.4) / 1.8);
      this.tarpedaActor.position.set(
        THREE.MathUtils.lerp(-0.45, -0.26, approachK),
        floorY,
        THREE.MathUtils.lerp(-271.2, -271.92, approachK)
      );
      this.tarpedaActor.rotation.set(0, -0.68, 0);
      if (this.tarpedaActor.userData.weapon) this.tarpedaActor.userData.weapon.visible = false;

      this.aliFinaleActor.position.set(
        THREE.MathUtils.lerp(-3.2, 1.32, approachK),
        floorY,
        THREE.MathUtils.lerp(-267.2, -271.75, approachK)
      );
      this.aliFinaleActor.rotation.set(0, 0.65, 0);

      const spk = String(this.hud.activeSpeaker || '').toUpperCase();
      const restK = t >= 46.2 ? Math.min(1, (t - 46.2) / 2.2) : 0;

      updateSoldierAnimation(this.sirojFinaleActor.userData, {
        dt: effDt,
        woundedSit: true,
        talking: spk.includes('SIROJ') && t < 46.0,
        headBow: 0.10 + restK * 0.42,
        idleSeed: 1.1,
      });
      updateSoldierAnimation(this.tarpedaActor.userData, {
        dt: effDt,
        kneeling: true,
        talking: spk.includes('TARPEDA'),
        headBow: 0.14 + restK * 0.32,
        idleSeed: 0.8,
      });
      updateSoldierAnimation(this.aliFinaleActor.userData, {
        dt: effDt,
        kneeling: approachK >= 0.95,
        speed: approachK < 0.95 ? 2.6 : 0,
        walkPhase: worldTime * 4.2,
        talking: spk.includes('ALI'),
        headBow: 0.12 + restK * 0.28,
        idleSeed: 1.7,
      });
    }

    // === 7-RAKURSLI KINEMATOGRAFIK KAMERA REJISSURASI ===
    const shakeX = (Math.random() - 0.5) * this.finaleCamShake * 0.06;
    const shakeY = (Math.random() - 0.5) * this.finaleCamShake * 0.06;
    let targetFov = 42;

    if (t < 3.2) {
      // 1-rakurs: Zalga kirish dolly kadr
      const p = t / 3.2;
      this.cutsceneCamera.position.set(
        THREE.MathUtils.lerp(1.45, 0.95, p) + shakeX,
        floorY + THREE.MathUtils.lerp(1.52, 1.32, p) + shakeY,
        THREE.MathUtils.lerp(-268.6, -270.1, p)
      );
      this.cutsceneCamera.lookAt(-0.1, floorY + 1.28, -274.8);
    } else if (t < 6.5) {
      // 2-rakurs: Yiqilgan Tarpeda yonidan pastki dramatik rakurs — Kartel ustiga kelmoqda
      const p = (t - 3.2) / 3.3;
      targetFov = 46;
      this.cutsceneCamera.position.set(
        THREE.MathUtils.lerp(-0.85, -0.58, p) + shakeX,
        floorY + THREE.MathUtils.lerp(0.52, 0.44, p) + shakeY,
        THREE.MathUtils.lerp(-270.6, -270.95, p)
      );
      this.cutsceneCamera.lookAt(-0.15, floorY + 1.32, -272.8);
    } else if (t < 10.4) {
      // 3-rakurs: Sirojning qahramonona otilib kirib Tarpedani to'sishi
      const p = (t - 6.5) / 3.9;
      targetFov = 40;
      this.cutsceneCamera.position.set(
        THREE.MathUtils.lerp(-1.95, -1.35, p) + shakeX,
        floorY + 1.24 + shakeY,
        THREE.MathUtils.lerp(-270.2, -270.9, p)
      );
      this.cutsceneCamera.lookAt(0.35, floorY + 1.18, -272.7);
    } else if (t < 14.0) {
      // 4-rakurs: Snayper o'qi tekkan Sirojning yaqin portreti (Slow-Mo iztirob!)
      const p = (t - 10.4) / 3.6;
      targetFov = 34;
      this.cutsceneCamera.position.set(
        THREE.MathUtils.lerp(-0.65, -0.45, p) + shakeX,
        floorY + THREE.MathUtils.lerp(1.08, 0.86, p) + shakeY,
        THREE.MathUtils.lerp(-270.85, -271.15, p)
      );
      this.cutsceneCamera.lookAt(0.42, floorY + 0.92, -272.4);
    } else if (t < 18.15) {
      // 5-rakurs: Azam Kartelning tiz cho'kkan Siroj ustiga bostirib kelishi
      const p = (t - 14.0) / 4.15;
      targetFov = 38;
      this.cutsceneCamera.position.set(
        THREE.MathUtils.lerp(1.75, 1.28, p) + shakeX,
        floorY + 0.94 + shakeY,
        THREE.MathUtils.lerp(-271.3, -271.85, p)
      );
      this.cutsceneCamera.lookAt(0.40, floorY + 1.08, -273.1);
    } else if (t < 20.4) {
      // 6-rakurs: Sirojning chaqmoqdek pichoq zarbasi (o'ta yaqin kinematografik plan!)
      const p = (t - 18.15) / 2.25;
      targetFov = 32;
      this.cutsceneCamera.position.set(
        THREE.MathUtils.lerp(1.05, 1.32, p) + shakeX,
        floorY + THREE.MathUtils.lerp(0.88, 1.06, p) + shakeY,
        THREE.MathUtils.lerp(-271.95, -272.15, p)
      );
      this.cutsceneCamera.lookAt(0.40, floorY + 1.05, -273.25);
    } else if (t < 41.5) {
      // 7A-rakurs: Birodarlar suhbati — yaqin va samimiy yuzma-yuz vidolashuv rakursi
      const p = (t - 20.4) / 21.1;
      targetFov = 35;
      const arcAng = THREE.MathUtils.lerp(-0.38, 0.34, p);
      const distR = THREE.MathUtils.lerp(1.65, 1.85, p);
      this.cutsceneCamera.position.set(
        0.36 + Math.sin(arcAng) * distR,
        floorY + THREE.MathUtils.lerp(0.76, 0.88, p),
        -272.15 + Math.cos(arcAng) * distR
      );
      this.cutsceneCamera.lookAt(0.32, floorY + 0.72, -272.22);
    } else {
      // 7B-rakurs: So'nggi nafas va tonggi oltin nur ichiga sekin ko'tariluvchi kran (Crane-Up) kadr
      const p = Math.min(1, (t - 41.5) / 8.0);
      const s = p * p * (3 - 2 * p);
      targetFov = THREE.MathUtils.lerp(35, 44, s);
      this.cutsceneCamera.position.set(
        THREE.MathUtils.lerp(0.96, 0.18, s),
        floorY + THREE.MathUtils.lerp(0.88, 2.75, s),
        THREE.MathUtils.lerp(-270.4, -268.2, s)
      );
      this.cutsceneCamera.lookAt(0.32, floorY + THREE.MathUtils.lerp(0.72, 0.62, s), -272.22);
    }

    this.cutsceneCamera.aspect = window.innerWidth / window.innerHeight;
    this.cutsceneCamera.fov += (targetFov - this.cutsceneCamera.fov) * Math.min(1, dt * 6);
    this.cutsceneCamera.updateProjectionMatrix();

    if ((t > 1.5 && this.input.wasPressed('Space')) || t >= 49.5) {
      if (!this._finaleCompleted) {
        this._finaleCompleted = true;
        this.film.hide();
        this.radio.clear();
        this.completeMission(0.05, 'MARDLIK XOTIRASI', 'QAHRAMONLAR UNUTILMAYDI.');
      }
    }
  }
}
