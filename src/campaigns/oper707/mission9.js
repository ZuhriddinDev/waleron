import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, makeBoxCollider } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import {
  buildUrbanBoulevard,
  addCityBlockBuilding,
  addUrbanVehicle,
  buildCompanyHQBuilding,
} from './shared/worldKit.js';
import { sound } from '../../audio/sound.js';

/**
 * WALERON — 9-BOB: "AZAM KARTEL" (ID: oper707_09)
 *  - Mayor Akrom brifingi: Azam Kartel 10 dan ortiq turdagi giyohvand moddalar savdosi bilan shug‘ullanuvchi,
 *    sobiq harbiy yollanma jangchilarga tayangan xavfli jinoiy uyushma yetakchisi.
 *  - Vazifa: Shahar chekkasidagi yirik Kompaniyaga vertolyotda tushish, hududni tekshirish va Azam Kartelni tiriklayin qo‘lga olish.
 *  - Kompaniya tashqi postlari va logistika blokini tekshirish [E] -> Azam Kartel ketib bo‘lgani aniqlanib, yangi iz topiladi!
 */
export class Oper707Mission9 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 'oper707_09',
      partNum: 9,
      title: 'Azam Kartel',
      loadoutType: 'stealth',
      includeAliInSquad: true,
      deployCaption: '◈ 9-BOB: SHAHAR CHEKKASIDAGI KOMPANIYA · VERTOLYOT DESANTI...',
      briefingLines: [
        '9-BOB: AZAM KARTEL',
        'Hudud: Shahar chekkasidagi yirik sanoat-tijorat Kompaniyasi majmuasi',
        'Nishon: Azam Kartel (10+ turdagi narkotik tarmog‘i va sobiq harbiylar guruhi rahbari)',
        'Vazifa: Vertolyotda tushing, Kompaniyani tekshiring va Azam Kartelni tiriklayin ushlang.',
      ],
      briefingDialogues: [
        {
          speaker: 'MAYOR AKROM (SHTAB)',
          text: '"Keyingi nishonimiz — Azam Kartel. U 10 dan ortiq turdagi narkotik savdosini boshqaradi va atrofini sobiq harbiy yollanmalar bilan o‘rab olgan."',
          dur: 5.8,
        },
        {
          speaker: 'MAYOR AKROM (SHTAB)',
          text: '"Tashkilot shahar chekkasidagi yirik Kompaniya niqobi ostida ishlaydi. Buyruq qat’iy: Azam Kartelni tiriklayin qo‘lga oling!"',
          dur: 5.4,
        },
        {
          speaker: 'KAPITAN ALI',
          text: '"Qabul qilindi, Mayor! Mi-8 bizni Kompaniya yaqiniga tushiradi — avval tashqi ombor va kuzatuv punktlarini tekshiramiz."',
          dur: 4.8,
        },
      ],
    });

    setActiveTerrain({
      minZ: -235,
      maxZ: 34,
      freeBounds: { minX: -26, maxX: 26, minZ: -225, maxZ: 28 },
      centerX() {
        return 0;
      },
      halfWidth() {
        return 24;
      },
      height() {
        return 0;
      },
    });

    this.intel1Done = false;
    this.intel2Done = false;
    this._buildEnvironment();
  }

  _buildEnvironment() {
    this.scene.background = new THREE.Color(0x0c1729);
    this.scene.fog = new THREE.FogExp2(0x142238, 0.0068);

    const hemi = new THREE.HemisphereLight(0x6488b8, 0x1e2530, 1.15);
    const moon = new THREE.DirectionalLight(0x9fc2f8, 1.85);
    moon.position.set(-42, 78, 36);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    const sc = moon.shadow.camera;
    sc.left = -95; sc.right = 95; sc.top = 95; sc.bottom = -95; sc.near = 5; sc.far = 260;
    this.root.add(hemi, moon);

    this.map = createMapHelpers(this.root, this.colliders, {
      partNum: this.partNum,
      rockColor: 0x475569,
      cliffColor: 0x334155,
    });
    this.barrels = this.map.barrels;

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(105, 290),
      new THREE.MeshStandardMaterial({ color: 0x222832, roughness: 0.88 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0.01, -100);
    ground.receiveShadow = true;
    this.root.add(ground);

    buildUrbanBoulevard(this.root, this.colliders, { zStart: 28, zEnd: -172, roadWidth: 15 });

    // Sanoat omborlari va yuk konteynerlari
    addCityBlockBuilding(this.root, this.colliders, -28, -55, 14, 10, 24, 0x3b4654);
    addCityBlockBuilding(this.root, this.colliders, 28, -65, 14, 10, 24, 0x334155);
    addCityBlockBuilding(this.root, this.colliders, -28, -125, 14, 12, 24, 0x2d3748);
    addCityBlockBuilding(this.root, this.colliders, 28, -135, 14, 12, 24, 0x3b4252);

    // Uzoqda qulflangan Kompaniya Bosh Binosi (10-bobda shturm qilinadi!)
    this.companyHQ = buildCompanyHQBuilding(this.root, this.colliders, -198, { closedBreachDoor: true });

    // Konteynerlar, qora furgonlar va qo'riqlash minoralari
    const contMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, metalness: 0.45, roughness: 0.65 });
    for (const [cx, cz] of [[-6.5, -42], [6.5, -52], [-6.8, -108], [6.8, -118]]) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 6.2), contMat);
      c.position.set(cx, 1.3, cz);
      c.castShadow = c.receiveShadow = true;
      this.root.add(c);
      this.colliders.push(makeBoxCollider(cx, 1.3, cz, 2.6, 2.6, 6.2, 'metal'));
    }

    addUrbanVehicle(this.root, this.colliders, -4.5, -78, 0.2, 'van');
    addUrbanVehicle(this.root, this.colliders, 4.8, -148, -0.25, 'sedan');
    this.map.addWatchtower(-12, -88, 5.5);
    this.map.addWatchtower(12, -156, 5.5);
    this.ammoCrates.addCrate(-2.5, -36);
    this.ammoCrates.addCrate(2.5, -128);

    const deskGeo = new THREE.BoxGeometry(1.45, 0.94, 0.72);
    const screenGeo = new THREE.BoxGeometry(0.55, 0.36, 0.08);
    const screenMat = new THREE.MeshBasicMaterial({ color: 0x72c6bc });
    const terminal = (x, z) => {
      const desk = new THREE.Mesh(deskGeo, this.map.mats.steel);
      const screen = new THREE.Mesh(screenGeo, screenMat);
      desk.position.set(x, 0.47, z);
      screen.position.set(x, 1.12, z);
      this.root.add(desk, screen);
      this.colliders.push(makeBoxCollider(x, 0.47, z, 1.45, 0.94, 0.72, 'metal'));
      return new THREE.Vector3(x, 1.0, z + 0.45);
    };
    this.intelPos1 = terminal(-20.5, -25);
    this.intelPos2 = terminal(19.6, -116);
  }

  _onEnterSector(sector, { onFoot = false } = {}) {
    this.interactables = [];
    this.vehicles.dispose();
    this._p1Added = false;
    this._p2Added = false;

    if (sector === 1) {
      this._p1Added = false;
      // 1-BOSQICH: Vertolyotda tushish va Logistika hovlisini tekshirish
      this.intel1Done = false;
      this.intel2Done = false;
      this.player.reset(new THREE.Vector3(0, getTerrainHeight(0, 18), 18), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true, onlyTwoStealth: true });

      this.helis.spawnTroopDropMi8({
        approachFrom: new THREE.Vector3(-35, 22, 24),
        lzPos: new THREE.Vector3(0, 0, 22),
        exitTo: new THREE.Vector3(48, 36, 42),
        faction: 'ally',
      });

      this.spawner.spawnWave([
        { x: -5.5, z: -38, role: 'assault' },
        { x: 5.5, z: -48, role: 'assault' },
        { x: -12.0, z: -88, role: 'sniper' },
        { x: 2, z: -20, role: 'juggernaut', yaw: Math.PI },
        { x: -2.5, z: -82, role: 'leader' },
      ]);

      this.hud.showToast('KOMPANIYA HOVLISI · PO‘LAT — KARTELNING ZIRHLI QO‘RIQCHISI');
      this.hud.setObjective('SOQCHILARNI ZARARSIZLANTIRIB LOGISTIKA KOMPYUTERINI TEKSHIRING', this.intelPos1);
      return;
    }

    if (sector === 2) {
      this._p2Added = false;
      // 2-BOSQICH: Bosh bino tashqi qo'riqlovi va kuzatuv serveridan Azam Kartel ketib qolganini aniqlash!
      this.intel1Done = true;
      this.intel2Done = false;
      if (!onFoot && this.player.pos.z > -78) {
        this.player.reset(new THREE.Vector3(0, 0, -86), 0);
      }
      if (this.squad.members.length === 0) {
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }
      this.squad.setStealthHoldFire(false);

      this.vehicles.addBTR({ x: 5.5, z: -158, ry: Math.PI, faction: 'enemy', holdPosition: true });
      this.pickups.spawnDroppedWeapon({ weaponId: 'rpg', pos: new THREE.Vector3(-5.8, 0.2, -104), yaw: 0 });

      this.spawner.spawnWave([
        { x: -6.2, z: -114, role: 'assault' },
        { x: 6.2, z: -122, role: 'rpg' },
        { x: 12.0, z: -156, role: 'sniper' },
        { x: -4.5, z: -152, role: 'juggernaut' },
        { x: 4.5, z: -156, role: 'juggernaut' },
        { x: 0, z: -164, role: 'leader' },
        { x: -6.8, z: -168, role: 'assault' },
      ]);

      this.hud.showToast('ICHKI HOVLI · SOBIQ HARBIY YOLLANMALAR GURUHI');
      this.hud.setObjective('ICHKI QO‘RIQLOVNI YENGIB XAVFSIZLIK SERVERINI TEKSHIRING', this.intelPos2);

      this.radio.play([
        { delay: 300, speaker: 'SIROJ PO‘LATOV', text: '"Bular oddiy jinoyatchi emas, Tarpeda — sobiq harbiylardek qanotlardan taktik ishlashyapti!"', dur: 4.8 },
      ]);
    }
  }

  _checkSectorClear() {
    if (this.sector === 1 && this.spawner.remaining() === 0 && !this.intel1Done && !this._p1Added) {
      this._p1Added = true;
      sound.objectiveComplete();
      this.hud.showToast('LOGISTIKA KOMPYUTERINI KO‘ZDAN KECHIRING [E]');
      this.hud.setObjective('G‘ARBIY LOGISTIKA OMBORIDAN YUK RO‘YXATINI OLING [E]', this.intelPos1);

      this.addInteractable({
        pos: this.intelPos1,
        radius: 4.0,
        label: 'LOGISTIKA BAZASINI TEKSHIRISH',
        onUse: () => {
          this.intel1Done = true;
          sound.objectiveComplete();
          this.hud.showRadio('TARPEDA', '"Yuk ro‘yxatida 10 dan ortiq turdagi sintetik va og‘ir narkotik partiyalari qayd etilgan. Bosh bino oldinga yuramiz."', 4.8);
          this.saveCheckpoint(2, { onFoot: true });
          this.startFromSector(2, { onFoot: true });
        },
      });
      return;
    }

    if (
      this.sector === 2 &&
      this.spawner.remaining() === 0 &&
      this.vehicles.aliveEnemyVehicles().length === 0 &&
      !this.intel2Done &&
      !this._p2Added
    ) {
      this._p2Added = true;
      sound.objectiveComplete();
      this.hud.showToast('HOVLI TOZALANDI — XAVFSIZLIK KAMERALARI SERVERINI TEKSHIRING [E]');
      this.hud.setObjective('SHARQIY YUK QABULI XONASIDAN KAMERA YOZUVINI OLING [E]', this.intelPos2);

      this.addInteractable({
        pos: this.intelPos2,
        radius: 4.2,
        label: 'KUZATUV SERVERIDAN MA’LUMOT KO‘CHIRISH',
        onUse: () => {
          this.intel2Done = true;
          sound.objectiveComplete();
          this.hud.showToast('MA’LUMOT OLINDI: AZAM KARTEL KOMPANIYANI TARK ETGAN!');
          this.hud.setObjective('MAYOR AKROMGA YANGI IZ HAQIDA HISOBOT BERILMOQDA');

          this.radio.play([
            {
              delay: 250,
              speaker: 'TARPEDA',
              text: '"Kapitan, kameralar yozuvida Azam Kartel 20 daqiqa oldin zirhli kortejda chiqib ketgan! Lekin uning yollanma shtabi bosh binoni ichkaridan qulflab olgan."',
              dur: 5.8,
            },
            {
              delay: 6400,
              speaker: 'KAPITAN ALI',
              text: '"Mayor Akrom, Azam Kartel ketib bo‘libdi, ammo uning yo‘nalish xaritasi bosh bino ichida! Portlovchi shturm zaryadlarini tayyorlab qaytadan kiramiz!"',
              dur: 5.5,
            },
          ]);

          this.completeMission(12.2, 'TOPILGAN IZ', 'AZAM KARTEL KETGAN — BOSH BINO SHTURMGA TAYYOR');
        },
      });
    }
  }
}
