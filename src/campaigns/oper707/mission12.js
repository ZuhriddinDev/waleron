import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, getCanyonCenterX } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import {
  addVillageHouse,
  buildKartelResidence,
  createStoryCharacter3D,
} from './shared/worldKit.js';
import { updateSoldierAnimation } from '../../entities/characterRig.js';
import { sound } from '../../audio/sound.js';

/**
 * WALERON — 12-BOB: "SO‘NGGI OPERATSIYA" (ID: oper707_12)
 *  - Azam Kartelning tog‘dagi mustahkamlangan qarorgohiga kirish va uy atrofi hamda ichida yirik jang
 *  - Tarpeda va Azam Kartel o‘rtasidagi bevosita to‘qnashuv:
 *    · Tarpeda yaralanadi, Azam Kartel uni o‘ldirishga yaqinlashadi
 *    · Siroj Po‘latov yetib kelib Tarpedani qutqaradi, biroq dushman snayperi Sirojni og‘ir yaralaydi
 *    · Azam Kartel Sirojga yaqinlashganda, Siroj so‘nggi kuchi bilan pichoqni Azam Kartelning bo‘yniga sanchib uni yo‘q qiladi
 *    · Sirojning yarasi halokatli bo‘lib chiqadi — shoshilmasdan, sukunat va chuqur iztirob bilan vidolashuv sahnasi
 *    · Sekin qorayish -> WALERON logotipi -> "Qahramonlar unutilmaydi." -> musiqa sekin so‘nadi.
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
        { speaker: 'MAYOR AKROM (SHTAB)', text: '"OPER 707, bu so‘nggi hal qiluvchi amaliyot. Azam Kartel qarorgoh ichida qamalda — ehtiyot bo‘ling!"', dur: 5.0 },
        { speaker: 'SIROJ PO‘LATOV', text: '"Tarpeda, Sariosiyodan beri yelka-yelka keldik. Bugun ham birga kirib, birga chiqamiz, do‘stim!"', dur: 5.0 },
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
        if (z < -238) return 2.5; // Qarorgoh hovlisi va uyi tekis plato
        const k = Math.min(1, Math.max(0, (-155 - z) / 83));
        return k * 2.5 + Math.sin(x * 0.18 + z * 0.12) * 0.14;
      },
    });

    this.finaleActive = false;
    this.finaleTime = 0;
    this.finaleStepFlags = {};
    this.finaleActors = [];

    this._buildEnvironment();
  }

  _buildEnvironment() {
    // Tong oldi g'ira-shira va jiddiy dramatik yorug'lik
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

    // Tashqi qo'riqchi binolar va minoralar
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

    // Azam Kartelning Mustahkamlangan Qarorgohi (z = -265)
    this.residence = buildKartelResidence(this.root, this.colliders, 0, -265);
  }

  _clearFinaleActors() {
    for (const a of this.finaleActors) this.root.remove(a);
    this.finaleActors = [];
  }

  _onEnterSector(sector, { onFoot = false } = {}) {
    this.interactables = [];
    this.vehicles.dispose();
    this._clearFinaleActors();

    if (sector === 1) {
      // 1-BOSQICH: Qarorgoh tashqi qo'rg'oni va hovlisidagi og'ir jang!
      this.finaleActive = false;
      this.player.reset(new THREE.Vector3(0, getTerrainHeight(0, -162), -162), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });

      this.vehicles.addTank({ x: 0, z: -228, ry: Math.PI, faction: 'enemy', holdPosition: true });
      this.pickups.spawnDroppedWeapon({ weaponId: 'rpg', pos: new THREE.Vector3(-3.0, getTerrainHeight(-3, -178), -178), yaw: 0 });

      this.spawner.spawnWave([
        { x: -5.5, z: -194, role: 'assault' },
        { x: 5.5, z: -196, role: 'rpg' },
        { x: -15.5, z: -236, role: 'sniper' },
        { x: 15.5, z: -236, role: 'sniper' },
        { x: -4.8, z: -238, role: 'heavy' },
        { x: 4.8, z: -238, role: 'assault' },
        { x: 0, z: -244, role: 'leader' },
      ]);

      this.hud.showToast('QARORGOH HOVLISI · TASHQI MUDOFAANI YORING!');
      this.hud.setObjective('QARORGOH ATROFIDAGI ZIRHLI QO‘RIQLOV VA MERGANLARNI YO‘Q QILING', this.residence.mansionDoorPos);
      return;
    }

    if (sector === 2) {
      this._confrontTriggered = false;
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
        { x: 6.5, z: -256, role: 'heavy' },
        { x: -8.2, z: -264, role: 'assault' },
        { x: 8.2, z: -264, role: 'rpg' },
        { x: -4.2, z: -271, role: 'heavy' },
        { x: 4.2, z: -271, role: 'assault' },
        { x: 0, z: -274.5, role: 'leader' }, // Ichki zal qo'riqchilari boshlig'i
      ]);

      this.hud.showToast('QARORGOH ICHIDA · AZAM KARTEL ZALIGA YORIB KIRING!');
      this.hud.setObjective('QARORGOH ICHIDAGI SHIDDATLI JANGDA BARCHA QO‘RIQCHILARNI YENGING', this.residence.confrontationPos);

      this.radio.play([
        { delay: 250, speaker: 'KAPITAN ALI', text: '"Ichkaridamiz! Ustunlar ortidan o‘t ochishyapti — Azam Kartel markaziy zalda!"', dur: 4.6 },
      ]);
      return;
    }

    if (sector === 3) {
      // 3-BOSQICH: TARPEDA, AZAM KARTEL VA SIROJ PO'LATOV — KAMPANIYANING HISSIY YAKUNI!
      this._startEmotionalFinaleSequence();
    }
  }

  _startEmotionalFinaleSequence() {
    this.finaleActive = true;
    this.finaleTime = 0;
    this.finaleStepFlags = {};
    this.squad.dispose();
    this.spawner.clear();
    this.hud.setInteractPrompt(null);
    this.hud.setMinimalRadioOnly(true);

    const cp = this.residence.confrontationPos; // (0, 2.5, -274.2)
    const by = cp.y;

    // 3D Qahramonlar sahnasi: Azam Kartel, Tarpeda, Siroj Po'latov (qo'lida po'lat harbiy pichoq bilan!) va Kapitan Ali
    this.kartelActor = createStoryCharacter3D('azam_kartel');
    this.kartelActor.position.set(0, by, -275.4);
    this.kartelActor.rotation.y = Math.PI;
    this.root.add(this.kartelActor);

    this.tarpedaActor = createStoryCharacter3D('tarpeda');
    this.tarpedaActor.position.set(-0.6, by, -271.2);
    this.tarpedaActor.rotation.y = 0;
    this.root.add(this.tarpedaActor);

    this.sirojFinaleActor = createStoryCharacter3D('siroj');
    this.sirojFinaleActor.position.set(3.8, by, -267.5);
    this.sirojFinaleActor.rotation.y = 0.45;
    // Sirojning o'ng qo'liga po'lat jangovar pichoq meshini ulaymiz (so'nggi zarba uchun!)
    const knife = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 6), new THREE.MeshStandardMaterial({ color: 0x111827 }));
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.24, 4), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.18 }));
    blade.position.y = 0.18;
    knife.add(handle, blade);
    knife.position.set(0.28, 0.95, -0.35);
    knife.rotation.x = -Math.PI / 3;
    knife.visible = false;
    this.sirojFinaleActor.add(knife);
    this.sirojKnife = knife;
    this.root.add(this.sirojFinaleActor);

    this.aliFinaleActor = createStoryCharacter3D('ali');
    this.aliFinaleActor.position.set(-3.4, by, -266.8);
    this.aliFinaleActor.rotation.y = -0.2;
    this.root.add(this.aliFinaleActor);

    this.finaleActors.push(this.kartelActor, this.tarpedaActor, this.sirojFinaleActor, this.aliFinaleActor);
    this.cutsceneCamera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.08, 220);

    // Shoshilmasdan, sukunatli pauzalar bilan qurilgan tabiiy dialoglar xronologiyasi
    this.radio.clear();
    this.radio.play([
      { delay: 600, speaker: 'AZAM KARTEL', text: '"OPER 707... Meni tiriklayin olaman deb o‘yladingmi?! Bu uydan hech kim sog‘ chiqmaydi!"', dur: 4.6 },
      { delay: 6600, speaker: 'SIROJ PO‘LATOV', text: '"Tarpedaga qo‘l tekkizma!!"', dur: 2.6 },
      { delay: 13800, speaker: 'AZAM KARTEL', text: '"Snayperim seni yer tishlatdi, askar... Endi navbat seniki—"', dur: 3.6 },
      // 17.6s da Siroj pichoq bilan Azam Kartelning bo'yniga zarba beradi! So'ng sukunat va vidolashuv:
      { delay: 21200, speaker: 'TARPEDA', text: '"Siroj!.. Chidab tur, do‘stim... Men yoningdaman, hozir yordam keladi..."', dur: 4.8 },
      { delay: 28200, speaker: 'SIROJ PO‘LATOV', text: '"Tarpeda... Vazifa... bajarildi..."', dur: 3.8 },
      { delay: 34400, speaker: 'SIROJ PO‘LATOV', text: '"Vatanimiz... tinch bo‘lsin, do‘stim... Bizni... unutmanglar..."', dur: 5.0 },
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

    this.finaleTime += dt;
    const t = this.finaleTime;
    const by = this.residence.confrontationPos.y;
    this.cutsceneCamera.aspect = window.innerWidth / window.innerHeight;
    this.cutsceneCamera.updateProjectionMatrix();

    // 1) 3.4-soniya: To'qnashuvda portlash/o'q Tarpedani yaralab yerga yiqitadi, Azam Kartel ustiga bostirib keladi!
    if (!this.finaleStepFlags.tarpedaHit && t >= 3.4) {
      this.finaleStepFlags.tarpedaHit = true;
      sound.aksuShot ? sound.aksuShot(this.kartelActor.position) : sound.ak74Shot(this.kartelActor.position, false);
      this.particles.spawnBlood(this.tarpedaActor.position.clone().add(new THREE.Vector3(0, 1.15, 0)), false);
      this.tarpedaActor.rotation.x = 0.95; // Yaralanib chalqancha tirsagiga suyanib yiqiladi
      this.tarpedaActor.position.y = by + 0.32;
    }

    if (t >= 3.4 && t < 6.6) {
      const k = (t - 3.4) / 3.2;
      this.kartelActor.position.z = THREE.MathUtils.lerp(-275.4, -272.2, k);
      updateSoldierAnimation(this.kartelActor.userData, { dt, speed: 1.5, walkPhase: worldTime * 3.5, aiming: true, idleSeed: 0.3 });
    }

    // 2) 6.6-soniya: Siroj otilib kirib Tarpedani qutqaradi va Azam Kartelni orqaga uloqtiradi!
    if (t >= 6.6 && t < 10.2) {
      const k = Math.min(1, (t - 6.6) / 1.8);
      this.sirojFinaleActor.position.set(
        THREE.MathUtils.lerp(3.8, 0.55, k),
        by,
        THREE.MathUtils.lerp(-267.5, -272.6, k)
      );
      this.sirojFinaleActor.rotation.y = 0.25;
      if (!this.finaleStepFlags.sirojSaveShot && t >= 7.1) {
        this.finaleStepFlags.sirojSaveShot = true;
        sound.svdShot(this.sirojFinaleActor.position, true);
        this.kartelActor.position.z = -274.2;
      }
      updateSoldierAnimation(this.sirojFinaleActor.userData, { dt, speed: k < 1 ? 4.2 : 0, walkPhase: worldTime * 5.2, aiming: true, idleSeed: 1.1 });
    }

    // 3) 10.5-soniya: Tashqi yuqori deraza/qoyadan dushman snayperi Sirojni ko'kragidan og'ir yaralaydi!
    if (!this.finaleStepFlags.sirojShotBySniper && t >= 10.5) {
      this.finaleStepFlags.sirojShotBySniper = true;
      const sniperOrigin = new THREE.Vector3(9.5, by + 5.5, -284);
      sound.orsisShot ? sound.orsisShot(sniperOrigin) : sound.svdShot(sniperOrigin, false);
      const chestPos = this.sirojFinaleActor.position.clone().add(new THREE.Vector3(0, 1.25, 0));
      this.particles.spawnTracer(sniperOrigin, chestPos, 0xff4422, 340, 0.042);
      this.particles.spawnBlood(chestPos, true);
      // Siroj og'ir yaralanib tizzasiga cho'kadi
      this.sirojFinaleActor.position.y = by - 0.38;
      this.sirojFinaleActor.rotation.x = 0.24;

      // Kapitan Ali darhol o'sha snayperni o't ochib yo'q qiladi
      setTimeout(() => {
        if (!this.finaleActive) return;
        sound.sr3mShot ? sound.sr3mShot(this.aliFinaleActor.position, true) : sound.ak74Shot(this.aliFinaleActor.position, true);
      }, 650);
    }

    // 4) 13.5s – 17.6s: Azam Kartel tiz cho'kkan Sirojning ustiga yaqinlashadi
    if (t >= 13.5 && t < 17.6) {
      const k = Math.min(1, (t - 13.5) / 3.5);
      this.kartelActor.position.set(
        THREE.MathUtils.lerp(0, 0.45, k),
        by,
        THREE.MathUtils.lerp(-274.2, -273.35, k)
      );
      updateSoldierAnimation(this.kartelActor.userData, { dt, speed: k < 1 ? 1.0 : 0, talking: true, aiming: true, idleSeed: 0.4 });
    }

    // 5) 17.6-soniya: SIROJ SO'NGGI KUCHI BILAN PICHOQNI AZAM KARTELNING BO'YNIGA SANCHADI!
    if (!this.finaleStepFlags.knifeStrike && t >= 17.6) {
      this.finaleStepFlags.knifeStrike = true;
      this.sirojKnife.visible = true;
      this.sirojFinaleActor.position.y = by - 0.12;
      this.sirojFinaleActor.rotation.x = -0.18;
      sound.knifeStrike?.(this.kartelActor.position);
      this.particles.spawnBlood(this.kartelActor.position.clone().add(new THREE.Vector3(0, 1.52, 0)), true);

      // Azam Kartel yerga qulab jon beradi va qayg'uli orkestr elegiyasi yangray boshlaydi!
      setTimeout(() => {
        if (!this.kartelActor) return;
        this.kartelActor.rotation.x = -Math.PI / 2.05;
        this.kartelActor.position.y = by + 0.20;
        this.kartelActor.position.z = -274.5;
        sound.playMemorialElegy();
      }, 420);
    }

    // 6) 19.2s – 44.5s: SIROJNING HALOKATLI YARASI VA SHOSHILMASDAN, SUKUNATLI VIDOLASHUV SAHNASI
    if (t >= 19.2) {
      // Siroj orqaga suyanib asta holsizlanadi; Tarpeda do'stining yoniga tiz cho'kib yelkasidan tutadi
      this.sirojKnife.visible = false;
      this.sirojFinaleActor.position.set(0.55, by - 0.45, -272.4);
      this.sirojFinaleActor.rotation.set(-0.48, 0.35, 0);

      this.tarpedaActor.position.set(-0.22, by - 0.32, -271.95);
      this.tarpedaActor.rotation.set(0.28, -0.65, 0);

      this.aliFinaleActor.position.set(-1.65, by, -270.4);
      this.aliFinaleActor.rotation.set(0, -0.35, 0);

      const spk = String(this.hud.activeSpeaker || '').toUpperCase();
      updateSoldierAnimation(this.sirojFinaleActor.userData, {
        dt,
        speed: 0,
        crouched: true,
        talking: spk.includes('SIROJ') && t < 39.5,
        idleSeed: 1.1,
      });
      updateSoldierAnimation(this.tarpedaActor.userData, {
        dt,
        speed: 0,
        crouched: true,
        talking: spk.includes('TARPEDA'),
        idleSeed: 0.8,
      });

      // 39.8-soniyadan so'ng sukunat: Siroj ko'z yumib boshi egiladi, Tarpeda boshini egib sukut saqlaydi
      if (t >= 39.8) {
        const restK = Math.min(1, (t - 39.8) / 2.6);
        this.sirojFinaleActor.userData.head.rotation.x = 0.42 * restK;
        this.tarpedaActor.userData.head.rotation.x = 0.38 * restK;
      }
    }

    // === KINEMATIK KAMERA REJISSURASI (SEKIN, CHUQUR VA TA'SIRCHAN RAKURSLAR) ===
    if (t < 6.6) {
      const p = t / 6.6;
      this.cutsceneCamera.position.set(
        THREE.MathUtils.lerp(1.6, 0.9, p),
        by + THREE.MathUtils.lerp(1.55, 0.95, p),
        THREE.MathUtils.lerp(-269.6, -270.6, p)
      );
      this.cutsceneCamera.lookAt(0, by + 1.25, -274.2);
    } else if (t < 13.5) {
      const p = (t - 6.6) / 6.9;
      this.cutsceneCamera.position.set(
        THREE.MathUtils.lerp(-2.2, -1.5, p),
        by + 1.38,
        THREE.MathUtils.lerp(-270.0, -270.8, p)
      );
      this.cutsceneCamera.lookAt(0.45, by + 1.15, -272.8);
    } else if (t < 19.2) {
      // Sirojning pichoq zarbasi yaqin plani
      const p = (t - 13.5) / 5.7;
      this.cutsceneCamera.position.set(
        THREE.MathUtils.lerp(1.85, 1.35, p),
        by + 1.08,
        THREE.MathUtils.lerp(-271.5, -272.1, p)
      );
      this.cutsceneCamera.lookAt(0.48, by + 1.18, -273.3);
    } else {
      // Uzoqlashuvchi va sokin aylanuvchi vidolashuv rakursi (25 soniya davomida shoshilmay!)
      const p = Math.min(1, (t - 19.2) / 25.0);
      const s = p * p * (3 - 2 * p);
      this.cutsceneCamera.position.set(
        THREE.MathUtils.lerp(1.15, 0.15, s),
        by + THREE.MathUtils.lerp(0.92, 2.35, s),
        THREE.MathUtils.lerp(-270.9, -268.6, s)
      );
      this.cutsceneCamera.lookAt(0.18, by + 0.78, -272.3);
    }

    if ((t > 1.2 && this.input.wasPressed('Space')) || t >= 44.5) {
      if (!this._finaleCompleted) {
        this._finaleCompleted = true;
        this.radio.clear();
        this.completeMission(0.05, 'MARDLIK XOTIRASI', 'QAHRAMONLAR UNUTILMAYDI.');
      }
    }
  }
}
