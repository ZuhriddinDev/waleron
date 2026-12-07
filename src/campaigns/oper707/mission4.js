import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, makeBoxCollider } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import { buildSecretBunkerComplex } from './shared/worldKit.js';
import { sound } from '../../audio/sound.js';

/**
 * WALERON — 4-BOB: "ARGIDON" (ID: oper707_04)
 *  - Chimyon xatidagi kod (45.12.89.175...) tahlili: ARGIDON — harbiy va davlat tizimlarini falaj qiluvchi xavfli kiberqurol!
 *  - Qalin o‘rmon orqali maxfiy harbiy majmuaga yashirin yaqinlashish (askarlar, BTR va zirhli texnika qo‘riqlovidagi baza)
 *  - Yer osti bunkeri va ilmiy-tadqiqot laboratoriyasiga kirib, maxfiy bo‘linmani yengish
 *  - ARGIDON kiberqurol konteynerini qo‘lga kiritish [E] va yer ustiga jang bilan yorib chiqish!
 */
export class Oper707Mission4 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 'oper707_04',
      partNum: 4,
      title: 'ARGIDON',
      loadoutType: 'stealth',
      includeAliInSquad: true,
      deployCaption: '◈ 4-BOB: MAXFIY O‘RMON MAJMUASI · TUNGI REYD...',
      briefingLines: [
        '4-BOB: ARGIDON',
        'Hudud: Qalin o‘rmon ichidagi maxfiy harbiy baza va yer osti laboratoriyasi',
        'Ma’lumot: ARGIDON — harbiy aloqa va mudofaa tizimlarini ishdan chiqaruvchi xavfli kiberqurol',
        'Vazifa: O‘rmon orqali bazaga suqilib kiring, yer osti bunkeridan ARGIDONni oling va qochib chiqing.',
      ],
      briefingDialogues: [
        {
          speaker: 'MAYOR AKROM (SHTAB)',
          text: '"Mutaxassislar Chimyondagi xat kodini ochdi: ARGIDON — muhim harbiy tizimlarni falaj qiladigan xavfli kiberqurol."',
          dur: 5.4,
        },
        {
          speaker: 'MAYOR AKROM (SHTAB)',
          text: '"Koordinatalar qalin o‘rmon ichidagi maxfiy harbiy inshoot va yer osti bunkerini ko‘rsatmoqda. ARGIDONni qo‘lga kiriting!"',
          dur: 5.4,
        },
        {
          speaker: 'KAPITAN ALI',
          text: '"Tushunarli! O‘rmon qorong‘uligida glushitellar bilan yaqinlashamiz. [N] tugmasida tungi ko‘rish moslamasi (NVG) tayyor!"',
          dur: 4.8,
        },
      ],
    });

    setActiveTerrain({
      minZ: -320,
      maxZ: 68,
      freeBounds: null,
      centerX() {
        return 0;
      },
      halfWidth(z) {
        return z > -65 ? 28 : 13.0;
      },
      height(x, z) {
        if (z <= -65) return 0; // Yer osti bunkeri tekis beton pol
        return Math.sin(x * 0.16 + z * 0.12) * 0.28;
      },
    });

    this.argidonSecured = false;
    this._buildEnvironment();
  }

  _buildEnvironment() {
    // Tungi qalin o'rmon va yer osti bunkeri atmosferasi
    this.scene.background = new THREE.Color(0x091322);
    this.scene.fog = new THREE.FogExp2(0x0f1c2e, 0.0085);

    const hemi = new THREE.HemisphereLight(0x5278a8, 0x1a261e, 1.05);
    const moon = new THREE.DirectionalLight(0x9cc4f8, 1.75);
    moon.position.set(36, 74, 42);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    const sc = moon.shadow.camera;
    sc.left = -90; sc.right = 90; sc.top = 90; sc.bottom = -90; sc.near = 5; sc.far = 240;
    this.root.add(hemi, moon);

    this.map = createMapHelpers(this.root, this.colliders, {
      partNum: this.partNum,
      rockColor: 0x3b4450,
      cliffColor: 0x29313b,
      leafColor: 0x163222,
    });
    this.barrels = this.map.barrels;

    // Tashqi o'rmon yer qatlami (z = +65 .. -66)
    this.map.buildTerrainMesh({
      width: 110,
      length: 145,
      zCenter: 0,
      segX: 76,
      segZ: 120,
      groundColor: 0x263528,
      cliffRise: 2.2,
    });

    // Qalin o'rmon archalari va toshlar (yashirin yaqinlashuv uchun)
    for (let z = 54; z >= -52; z -= 11) {
      for (const tx of [-18, -11, -5.5, 5.8, 11.5, 18.5]) {
        if (Math.abs(tx) < 7 && z < -22) continue; // Baza old hovlisi ochiq
        this.map.addTree(tx + Math.sin(z) * 1.4, z, 1.15);
      }
      this.map.addBoulder((z % 22 === 0 ? -4.2 : 4.2), z - 3, 1.7, 1.3, 1.6);
    }

    // Maxfiy o'rmon bazasi tashqi istehkomi (z = -28 .. -65)
    this.map.addWatchtower(-14.5, -36, 5.8);
    this.map.addWatchtower(14.5, -36, 5.8);
    this.map.addSandbagWall(-5.2, -32, 4.4, 0.12);
    this.map.addSandbagWall(5.2, -32, 4.4, -0.12);
    this.map.addBarrel(-7.5, -46);
    this.map.addBarrel(7.5, -46);
    this.ammoCrates.addCrate(-3.5, -30);
    this.ammoCrates.addCrate(0, -142);
    this.ammoCrates.addCrate(0, -205);

    // Yer osti bunkeri va Ilmiy-tadqiqot laboratoriyasi (z = -66 .. -312)
    this.bunker = buildSecretBunkerComplex(this.root, this.colliders, this.map);
    // 4-bobda mahbus figurasi kerak emas (Kapitan Ali biz bilan otryadda!)
    if (this.bunker.aliPrisoner) this.bunker.aliPrisoner.visible = false;

    // Ilmiy-tadqiqot markazida (z = -222) ko'k-qizil nur taratuvchi ARGIDON Kiberqurol Konteyneri!
    const pedMat = this.map.mats.steel;
    const ped = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.05, 1.1), pedMat);
    ped.position.set(0, 0.52, -222);
    this.root.add(ped);
    this.colliders.push(makeBoxCollider(0, 0.52, -222, 1.4, 1.05, 1.1, 'metal'));

    this.argidonCase = new THREE.Group();
    this.argidonCase.position.set(0, 1.18, -222);
    const caseBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.24, 0.52),
      new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.88, roughness: 0.22 })
    );
    const coreGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.06, 0.28),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    coreGlow.position.y = 0.13;
    const caseLight = new THREE.PointLight(0xef4444, 6.5, 9);
    caseLight.position.y = 0.4;
    this.argidonCase.add(caseBox, coreGlow, caseLight);
    this.root.add(this.argidonCase);
    this.argidonPos = new THREE.Vector3(0, 1.1, -222);
  }

  _onEnterSector(sector) {
    this.interactables = [];
    this.vehicles.dispose();
    this._argPromptAdded = false;
    sound.stopBaseSiren();
    sound.stopGeneratorHum();

    if (sector === 1) {
      // 1-BOSQICH: Qalin o'rmon va tashqi zirhli qo'riqlovdan bunker darvozasigacha kirish
      this._argPromptAdded = false;
      this.argidonSecured = false;
      this.argidonCase.visible = true;
      this.player.reset(new THREE.Vector3(0, getTerrainHeight(0, 52), 52), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true, onlyTwoStealth: true });

      // Bazani qo'riqlayotgan dushman BTR-80 va Zirhli texnika + RPG o'q-dorisi
      this.vehicles.addBTR({ x: -7.5, z: -48, ry: Math.PI * 0.9, faction: 'enemy', holdPosition: true });
      this.vehicles.addTunguska({ x: 8.5, z: -54, ry: Math.PI * 1.1, holdPosition: true });
      this.pickups.spawnDroppedWeapon({ weaponId: 'rpg', pos: new THREE.Vector3(-4.2, getTerrainHeight(-4.2, -28), -28), yaw: 0 });

      this.spawner.spawnWave([
        { x: -6.5, z: 12, role: 'assault' },
        { x: 6.8, z: 4, role: 'sniper' },
        { x: -14.5, z: -36, role: 'sniper' },
        { x: 14.5, z: -36, role: 'sniper' },
        { x: -4.2, z: -38, role: 'assault' },
        { x: 4.5, z: -42, role: 'rpg' },
        { x: 0, z: -58, role: 'heavy' },
      ]);

      this.hud.showToast('O‘RMON REYDI · MAXFIY BAZA TASHQI QO‘RIQLOVI');
      this.hud.setObjective('BAZA QO‘RIQCHILARINI YENGIB YER OSTI BUNKERIGA KIRING', this.bunker.gatePos);

      this.radio.play([
        { delay: 400, speaker: 'SIROJ PO‘LATOV', text: '"Tarpeda, o‘rmon ichida soqchilar bor. Minoralardagi ikkita snayperni ovozsiz yechib olamiz."', dur: 4.6 },
        { delay: 5400, speaker: 'KAPITAN ALI', text: '"Bunker kirishida BTR va zenit zirhli texnikasi turibdi — RPG bilan portlatamiz yoki bunkerga yorib kiramiz!"', dur: 5.0 },
      ]);
      return;
    }

    if (sector === 2) {
      this._argPromptAdded = false;
      // 2-BOSQICH: Yer osti bunkeri va Tadqiqot Laboratoriyasida maxfiy bo'linmaga qarshi jang -> ARGIDONni olish [E]
      this.argidonSecured = false;
      this.argidonCase.visible = true;
      if (this.player.pos.z > -66) {
        this.player.reset(new THREE.Vector3(0, 0, -72), 0);
      }
      if (this.squad.members.length === 0) {
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }
      this.squad.setStealthHoldFire(false);
      sound.startGeneratorHum(this.argidonPos);

      this.spawner.spawnWave([
        { x: -4.5, z: -116, role: 'assault' },
        { x: 4.8, z: -124, role: 'heavy' },
        { x: -5.2, z: -162, role: 'assault' },
        { x: 5.5, z: -172, role: 'sniper' },
        { x: -6.0, z: -210, role: 'heavy' },
        { x: 6.0, z: -214, role: 'leader' },
        { x: -3.2, z: -228, role: 'assault' },
        { x: 3.5, z: -230, role: 'assault' },
      ]);

      this.hud.showToast('YER OSTI TADQIQOT BUNKERI · MAXFIY BO‘LINMA');
      this.hud.setObjective('TADQIQOT LABORATORIYASINI TOZALAB "ARGIDON"NI QO‘LGA KIRITING', this.argidonPos);

      this.radio.play([
        { delay: 300, speaker: 'KAPITAN ALI', text: '"Yer osti majmuasidamiz! Markaziy server laboratoriyasida maxfiy elita qo‘riqchilari bor — oldinga!"', dur: 4.8 },
      ]);
      return;
    }

    if (sector === 3) {
      // 3-BOSQICH: ARGIDON qo'lda — bunker chiqishiga qochib chiqish!
      this.argidonSecured = true;
      this.argidonCase.visible = false;
      sound.startBaseSiren();

      // Chiqish yo'lini to'smoqchi bo'lgan dushman pistirmasi (z = -160 .. -80)
      this.spawner.spawnWave([
        { x: -4.2, z: -172, role: 'assault' },
        { x: 4.5, z: -166, role: 'assault' },
        { x: -5.0, z: -128, role: 'heavy' },
        { x: 5.0, z: -122, role: 'rpg' },
        { x: -3.5, z: -86, role: 'assault' },
        { x: 3.8, z: -82, role: 'leader' },
      ]);

      this.hud.showToast('TREVOGA! ARGIDON BILAN TASHQARIDAGI BTR TOMON QOCHING!');
      this.hud.setObjective('BUNKER DARVOZASIDAN YER USTIGA YORIB CHIQING!', this.bunker.gatePos);

      this.radio.play([
        { delay: 200, speaker: 'MAYOR AKROM (ALOQA)', text: '"OPER 707, butun o‘rmon garnizoni oyoqqa turdi! Tashqaridagi zirhli mashinaga yetib oling — tezroq chiqing!"', dur: 5.2 },
        { delay: 5600, speaker: 'SIROJ PO‘LATOV', text: '"Tarpeda, ARGIDONni mahkam ushla! Orqani men yopib boraman — chiqish darvozasiga yugur!"', dur: 4.6 },
      ]);
    }
  }

  _checkSectorClear() {
    if (this.sector === 2 && this.spawner.remaining() === 0 && !this.argidonSecured && !this._argPromptAdded) {
      this._argPromptAdded = true;
      sound.objectiveComplete();
      this.hud.showToast('LABORATORIYA TOZALANDI — ARGIDON MODULINI OLING!');
      this.hud.setObjective('MARKAZIY STENDDAN "ARGIDON" KIBERQUROLINI OLING [E]', this.argidonPos);

      this.addInteractable({
        pos: this.argidonPos,
        radius: 4.0,
        label: '"ARGIDON" KIBERQUROL KONTEYNERINI OLISH',
        onUse: () => {
          sound.objectiveComplete();
          this.saveCheckpoint(3);
          this.startFromSector(3);
        },
      });
    }
  }

  _onUpdateMission() {
    // 1-bosqichda o'yinchi bunker darvozasiga (z < -64) kirsa 2-bosqichga o'tadi
    const atGate = this.player.pos.distanceToSquared(this.bunker.gatePos) < 3.4 ** 2;
    if (this.sector === 1 && atGate) {
      this.spawner.clear();
      this.vehicles.dispose();
      this.saveCheckpoint(2);
      this.startFromSector(2);
      return;
    }

    // 3-bosqichda ARGIDON bilan bunker og'ziga (z > -70) yetib chiqilganda 5-bobdagi BTR quvish sahnasiga o'tiladi!
    if (this.sector === 3 && atGate) {
      if (this.victoryTimer < 0) {
        sound.stopBaseSiren();
        sound.objectiveComplete();
        this.hud.showToast('BUNKERDAN CHIQILDI — ZIRHLI BTR QOCHISH BOSHLANMOQDA!');
        this.completeMission(1.2, 'QO‘LGA KIRITILDI', 'ARGIDON KIBERQUROL TIZIMI');
      }
    }
  }
}
