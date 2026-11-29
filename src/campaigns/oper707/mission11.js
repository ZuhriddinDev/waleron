import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, getCanyonCenterX } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import { sound } from '../../audio/sound.js';

/**
 * OPER 707 — 11-QISM: "SO'NGGI VA'DA" (ID: 111)
 * OPER 707 to'liq birlashgan (Kapitan Ali, Siroj Po'latov, Tarpeda).
 * Qizilqoya darasidan dushmanning so'nggi bosh qarorgohi sari yurish.
 * 3-bosqichdan so'ng Siroj Po'latovning majburiy samimiy va'dasi va do'stlik sahnasi!
 * (MUHIM QOIDA: Tarpedaning haqiqiy ismi HECH QACHON oshkor etilmaydi!).
 */
export class Oper707Mission11 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 111,
      partNum: 11,
      title: "So'nggi Va'da",
      includeAliInSquad: true,
      deployCaption: '◈ QIZILQOYA DARASI · 18:10 — SO\'NGGI BOSH QARORGOH SARI...',
      briefingLines: [
        'OPER 707 — 11-QISM: "SO\'NGGI VA\'DA"',
        'Guruh: Kapitan Ali, Tarpeda va Siroj Po\'latov yana bir safda!',
        'Yo\'nalish: Qizilqoya tog\' yo\'lagidan dushmanning so\'nggi tayanch qal\'asi ostonalarigacha',
        'Vazifa: Tashqi marralarni yorib o\'ting va hal qiluvchi shturm oldidan tayanch nuqtani egallang.',
      ],
      briefingDialogues: [
        { speaker: 'MAYOR AKROM (SHTAB)', text: 'OPER 707, sizlar yana birgasiz! Qizilqoya darasidan o\'tsangiz, dushmanning eng so\'nggi bosh qarorgohi ko\'rinadi.', dur: 5.2 },
        { speaker: 'KAPITAN ALI', text: 'Yigitlar, barcha sinovlardan birga o\'tdik. Bugun bu urushning tugashiga bir qadam qoldi!', dur: 4.8 },
        { speaker: "SIROJ PO'LATOV", text: 'Ali komandir safda, Tarpeda yonimda — endi bizni hech qanday devor to\'xtata olmaydi!', dur: 4.6 },
      ],
    });

    setActiveTerrain({
      minZ: -335,
      maxZ: 26,
      freeBounds: null,
      centerX(z) {
        return Math.sin(z * 0.025) * 6.5;
      },
      halfWidth(z) {
        if (z < -195 && z > -245) return 18.0; // Gulxan va dam olish maydonchasi
        return 14.8;
      },
      height(x, z) {
        let h = 0;
        if (z < -235) {
          const t = Math.min(1, (-235 - z) / 85);
          h = t * t * (3 - 2 * t) * 11.5;
        }
        return h + Math.sin(x * 0.24 + z * 0.16) * 0.18;
      },
    });

    this._buildEnvironment();
    this.vowDone = false;
  }

  _buildEnvironment() {
    // Oltin-qirmizi quyosh botishi atmosferasi
    this.scene.background = new THREE.Color(0x2d2438);
    this.scene.fog = new THREE.FogExp2(0x4f3948, 0.0072);

    const hemi = new THREE.HemisphereLight(0xffcba4, 0x241d29, 1.2);
    const sunset = new THREE.DirectionalLight(0xff9b4a, 2.5);
    sunset.position.set(-48, 52, -60);
    sunset.castShadow = true;
    sunset.shadow.mapSize.set(2048, 2048);
    const sc = sunset.shadow.camera;
    sc.left = -95; sc.right = 95; sc.top = 95; sc.bottom = -95; sc.near = 5; sc.far = 270;
    this.root.add(hemi, sunset);

    this.map = createMapHelpers(this.root, this.colliders, {
      rockColor: 0x6b5652,
      cliffColor: 0x4f3d3b,
      leafColor: 0x2d442b,
    });
    this.barrels = this.map.barrels;

    this.map.buildTerrainMesh({
      width: 125,
      length: 385,
      zCenter: -158,
      segX: 86,
      segZ: 260,
      groundColor: 0x5d5246,
      cliffRise: 2.35,
    });
    this.map.buildCanyonCliffs(24, -330, 7.5);

    for (let z = -18; z >= -310; z -= 20) {
      const cx = getCanyonCenterX(z);
      this.map.addBoulder(cx + ((z % 40 === 0) ? -5.8 : 5.8), z, 1.9, 1.5, 1.8);
      this.map.addTree(cx - 10, z - 4, 1.0);
      this.map.addTree(cx + 10, z + 4, 1.05);
    }

    // Dara postlari va z = -220 dagi "So'nggi Va'da" gulxan marjasi
    for (const pz of [-88, -162, -298]) {
      const cx = getCanyonCenterX(pz);
      this.map.addSandbagWall(cx - 3.5, pz + 4, 4.2, 0.1);
      this.map.addSandbagWall(cx + 3.5, pz + 4, 4.2, -0.1);
      this.map.addWatchtower(cx - 7.5, pz - 3, 5.2);
      this.map.addBarrel(cx + 4.5, pz);
      this.ammoCrates.addCrate(cx, pz + 2);
    }

    const vx = getCanyonCenterX(-220);
    this.map.addCampfire(vx, -220, 18);
    this.map.addCrate(vx - 2.2, -220, 1.4, 0.8, 1.0, 0.3);
    this.map.addCrate(vx + 2.2, -220, 1.4, 0.8, 1.0, -0.3);
    this.ammoCrates.addCrate(vx, -216);
    this.vowCampPos = new THREE.Vector3(vx, getTerrainHeight(vx, -220), -220);
  }

  _onEnterSector(sector) {
    this.interactables = [];
    this.vehicles.clear();

    if (sector === 1) {
      const sx = getCanyonCenterX(18);
      this.player.reset(new THREE.Vector3(sx, getTerrainHeight(sx, 18), 18), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      this.spawner.spawnWave([
        { x: sx - 4, z: -24, role: 'rifle' },  { x: sx + 4, z: -30, role: 'rusher' },
        { x: sx - 5, z: -48, role: 'heavy' },  { x: sx + 5, z: -56, role: 'sniper' },
        { x: sx - 3, z: -72, role: 'rusher' }, { x: sx + 4, z: -80, role: 'rpg' },
        { x: sx - 5, z: -88, role: 'rifle' },  { x: sx + 5, z: -90, role: 'heavy' },
      ]);
      this.hud.setObjective('1-BOSQICH: QIZILQOYA DARASINING BIRINCHI NAZORAT POSTINI EGALLANG');
      this.hud.setWaveCounter(`DUSHMAN: ${this.spawner.remaining()}`);
      this.radio.play([
        { speaker: "SIROJ PO'LATOV", text: 'Komandir Ali safga qaytganidan keyin havoning o\'zi ham yengil tortdi-ya, Tarpeda! Bugun to\'ydan oldingi mashq bo\'lyapti o\'ziyam!', dur: 5.2 },
        { speaker: 'KAPITAN ALI', text: 'Kulaver, Siroj, lekin oldindagi qoyadan snayper mo\'ljal olyapti — boshni pastroq tutinglar!', dur: 4.8 },
      ]);
    } else if (sector === 2) {
      const cx = getCanyonCenterX(-158);
      this.vehicles.addBTR({
        x: cx - 3, z: -156, ry: 0, faction: 'enemy',
        waypoints: [new THREE.Vector3(cx - 3, 0, -142), new THREE.Vector3(cx + 2, 0, -148)],
      });
      this.vehicles.addTank({
        x: cx + 3, z: -172, ry: 0, faction: 'enemy',
        waypoints: [new THREE.Vector3(cx + 3, 0, -155), new THREE.Vector3(cx, 0, -162)],
      });
      this.spawner.spawnWave([
        { x: cx - 5, z: -118, role: 'rifle' },  { x: cx + 5, z: -124, role: 'rpg' },
        { x: cx - 4, z: -138, role: 'heavy' },  { x: cx + 4, z: -144, role: 'rusher' },
        { x: cx - 6, z: -160, role: 'sniper' }, { x: cx + 6, z: -164, role: 'rifle' },
        { x: cx - 3, z: -176, role: 'rpg' },    { x: cx + 3, z: -178, role: 'heavy' },
      ]);
      this.hud.setObjective('2-BOSQICH: DARA YO\'LINI TO\'SGAN DUSHMAN TANK VA BTR BLOKPOSTINI YANCHIB O\'TING!');
      this._syncHud2();
      this.radio.play([
        { speaker: 'TARPEDA', text: 'Oldinda zirhli to\'siq — bitta BTR va bitta T-72! [4] RPG-7 bilan ikkovini ham yoqib yuboramiz!', dur: 4.8 },
      ]);
    } else if (sector === 3) {
      const cx = getCanyonCenterX(-215);
      this.spawner.spawnWave([
        { x: cx - 6, z: -195, role: 'rusher' }, { x: cx + 6, z: -198, role: 'rifle' },
        { x: cx - 4, z: -210, role: 'heavy' },  { x: cx + 4, z: -212, role: 'sniper' },
        { x: cx - 5, z: -224, role: 'rifle' },  { x: cx + 5, z: -226, role: 'cqb' },
      ]);
      this.hud.setObjective('3-BOSQICH: QUYOSH BOTISHI MAYDONCHASINI TOZALANG VA SAFDOSHLAR BILAN NAFAS ROSTLANG');
      this.hud.setWaveCounter(`MAYDONCHA: ${this.spawner.remaining()}`);
    } else if (sector === 4) {
      const cx = getCanyonCenterX(-295);
      this.spawner.spawnWave([
        { x: cx - 5, z: -252, role: 'rusher' }, { x: cx + 5, z: -256, role: 'rusher' },
        { x: cx - 6, z: -272, role: 'heavy' },  { x: cx + 6, z: -274, role: 'rpg' },
        { x: cx - 7, z: -288, role: 'sniper' }, { x: cx + 7, z: -290, role: 'sniper' },
        { x: cx - 4, z: -302, role: 'heavy' },  { x: cx + 4, z: -304, role: 'rpg' },
        { x: cx - 2, z: -312, role: 'rifle' },  { x: cx + 3, z: -314, role: 'rifle' },
      ]);
      this.hud.setObjective('4-BOSQICH: DUSHMAN BOSH QARORGOHI OSTONASIDAGI BALANDLIKNI EGALLANG!');
      this.hud.setWaveCounter(`SO'NGGI DOVON: ${this.spawner.remaining()}`);
    }
  }

  _syncHud2() {
    const rem = this.spawner.remaining() + this.vehicles.aliveEnemyVehicles().length;
    this.hud.setWaveCounter(rem > 0 ? `BLOKPOST: ${rem}` : null);
  }

  _checkSectorClear() {
    if (this.sector === 1) {
      const rem = this.spawner.remaining();
      this.hud.setWaveCounter(rem > 0 ? `DUSHMAN: ${rem}` : null);
      if (rem === 0) {
        this.saveCheckpoint(2);
        this.sector = 2;
        this._onEnterSector(2);
      }
    } else if (this.sector === 2) {
      this._syncHud2();
      if (this.spawner.remaining() === 0 && this.vehicles.aliveEnemyVehicles().length === 0) {
        this.saveCheckpoint(3);
        this.sector = 3;
        this._onEnterSector(3);
      }
    } else if (this.sector === 3) {
      const rem = this.spawner.remaining();
      this.hud.setWaveCounter(rem > 0 ? `MAYDONCHA: ${rem}` : null);
      if (rem === 0 && !this.vowDone) {
        this.hud.setObjective('GULXAN YONIDA SIROJ PO\'LATOV BILAN GAPLASHING [E] (Z=-220)');
        this.addInteractable({
          pos: this.vowCampPos,
          radius: 4.4,
          label: 'SIROJ PO\'LATOV BILAN SUHBATLASHISH',
          onUse: () => {
            this.vowDone = true;
            this.hud.setObjective('DO\'STLIK VA\'DASI — SIROJ PO\'LATOV BILAN SAMIMIY SUHBAT...');
            this.radio.play([
              {
                delay: 200,
                speaker: "SIROJ PO'LATOV",
                text: 'Meni ko‘p marta jang maydonida tashlab ketmaganing uchun rahmat. Sendan qarzdorman. Sening haqiqiy ismingni faqat men bilaman va hech kimga aytmaslikka so‘z beraman.',
                dur: 7.4,
              },
              {
                delay: 8000,
                speaker: 'TARPEDA',
                text: 'Oramizda qarz degan gap yo‘q, Po‘latov. Sen mening tug‘ishgan ukamdeksan — senga jonimni ham ishonaman. Bu urush tugashi bilan to‘yingda o‘zim bosh bo‘laman!',
                dur: 6.4,
              },
              {
                delay: 14800,
                speaker: 'KAPITAN ALI',
                text: 'Yigitlar, sizlardek safdoshlar bilan jangga kirish — sharaf! Qani, qurollarni oling, dovon ortida so‘nggi qal’a qoldi!',
                dur: 5.2,
              },
            ]);
            this.radio.after(20500, () => {
              this.saveCheckpoint(4);
              this.sector = 4;
              this._onEnterSector(4);
            });
          },
        });
      }
    } else if (this.sector === 4) {
      const rem = this.spawner.remaining();
      this.hud.setWaveCounter(rem > 0 ? `SO'NGGI DOVON: ${rem}` : null);
      if (rem === 0 && this.victoryTimer < 0) {
        sound.objectiveComplete();
        this.hud.setObjective('11-QISM BAJARILDI — DUSHMAN BOSH QARORGOHI KO\'RINDI!');
        this.radio.play([
          { speaker: 'MAYOR AKROM (SHTAB)', text: 'OPER 707! Pastdagi vodiyda dushmanning so\'nggi markaziy tayanch bazasi turibdi. Tongda hal qiluvchi g\'alaba jangini boshlaymiz!', dur: 5.5 },
        ]);
        this.completeMission(6.5, 'OPER 707 SADOQATI', 'SO\'NGGI VA\'DA BERILDI');
      }
    }
  }
}
