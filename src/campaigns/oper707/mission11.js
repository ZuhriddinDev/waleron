import { chapterTrack } from '../../env/chapterTracks.js';
import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, getCanyonCenterX } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import { addVillageHouse, addUrbanVehicle } from './shared/worldKit.js';
import { sound } from '../../audio/sound.js';

/**
 * WALERON — 11-BOB: "TOG‘ QISHLOG‘I" (ID: oper707_11)
 *  - Qoyali va tarang muhitdagi chekka tog‘ qishlog‘i (quyosh botishi va tuman atmosferasi)
 *  - Azam Kartelning qurolli guruhi bilan 3 ta shiddatli to‘qnashuv
 *  - Izlarni tekshirish va manzillarni ko‘zdan kechirish [E] -> Qishloq tepasida Azam Kartelning yashirin qarorgohi topilib, shturmga shaylaniladi!
 */
export class Oper707Mission11 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 'oper707_11',
      partNum: 11,
      title: 'Tog‘ qishlog‘i',
      loadoutType: 'oper707',
      includeAliInSquad: true,
      deployCaption: '◈ 11-BOB: CHEKKA TOG‘ QISHLOG‘I · KARTEL IZIDAN...',
      briefingLines: [
        '11-BOB: TOG‘ QISHLOG‘I',
        'Hudud: Chekka tog‘ tizmasidagi tosh-paxsa qishloq ko‘chalari',
        'Dushman: Azam Kartelning qurolli qo‘riqlash guruhlari va merganlari',
        'Vazifa: Qishloq bo‘ylab izlarni tekshiring, qurolli guruhlarni yenging va Azam Kartel qarorgohini toping.',
      ],
      briefingDialogues: [
        { speaker: 'KAPITAN ALI', text: '"OPER 707, tog‘ qishlog‘iga kirdik. Ko‘chalar tor va qoyali — har bir tom va burilishda mergan bo‘lishi mumkin!"', dur: 5.0 },
        { speaker: 'SIROJ PO‘LATOV', text: '"Tarpeda, tepalikdagi uylarni SVD bilan kuzatib boraman. Kartelning izini yo‘qotmasligimiz kerak."', dur: 4.6 },
      ],
    });

    setActiveTerrain({
      minZ: -335,
      maxZ: 28,
      freeBounds: null,
      centerX(z) {
        // Keskin S va L burilishli qoyali tog' qishlog'i ko'chalari!
        return Math.sin(z * 0.024) * 20.5 + Math.cos(z * 0.055) * 6.2;
      },
      halfWidth(z) {
        const trail = chapterTrack(11, z);
        if (trail && Math.abs(trail.offset)>18) return Math.max(32, Math.abs(trail.offset)+8);
        if (z < -245) return 32;
        return 26;
      },
      height(x, z) {
        const climb = Math.max(0, -z) * 0.045;
        return climb + Math.sin(x * 0.22 + z * 0.14) * 0.22;
      },
    });

    this._buildEnvironment();
  }

  _buildEnvironment() {
    // Quyosh botishi — to'q qahrabo- binafsha qoyali tog' qishlog'i atmosferasi
    this.scene.background = new THREE.Color(0xc47b4d);
    this.scene.fog = new THREE.FogExp2(0xd2956d, 0.0052);

    const hemi = new THREE.HemisphereLight(0xffd8b2, 0x453b32, 1.38);
    const sun = new THREE.DirectionalLight(0xff9d42, 2.75);
    sun.position.set(-56, 62, -40);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -98; sc.right = 98; sc.top = 98; sc.bottom = -98; sc.near = 5; sc.far = 280;
    this.root.add(hemi, sun);

    this.map = createMapHelpers(this.root, this.colliders, {
      partNum: this.partNum,
      rockColor: 0x6b5c4d,
      cliffColor: 0x4f4338,
      leafColor: 0x2d4228,
    });
    this.barrels = this.map.barrels;

    this.map.buildTerrainMesh({
      width: 124,
      length: 385,
      zCenter: -155,
      segX: 88,
      segZ: 260,
      groundColor: 0x695a49,
      cliffRise: 2.55,
    });
    this.map.buildCanyonCliffs(22, -330, 7.8);

    // Qishloq uylari, tosh devorlar va gulxanlar (3 mahalla pog'onasi)
    const houseCoords = [
      [-9.5, -58, 0.1], [9.8, -66, -0.1],
      [-10.2, -135, 0.08], [10.2, -144, -0.12], [-9.2, -162, 0.05],
      [9.6, -222, -0.08], [-10.0, -234, 0.1],
    ];
    for (const [ox, hz, ry] of houseCoords) {
      const cx = getCanyonCenterX(hz);
      addVillageHouse(this.root, this.colliders, cx + ox, hz, 8.2, 7.2, ry);
    }

    for (const sz of [-72, -148, -228]) {
      const cx = getCanyonCenterX(sz);
      this.map.addStoneWall(cx - 3.6, sz + 6, 4.2, 1.35, 0.75);
      this.map.addStoneWall(cx + 3.6, sz - 2, 4.2, 1.35, 0.75);
      this.map.addCampfire(cx + 1.5, sz - 5, 13);
      this.ammoCrates.addCrate(cx - 2.2, sz + 4);
    }

    // Kartelning qora yo'ltanlamas furgonlari va iz nuqtalari
    const z1 = -76, z2 = -158, z3 = -286;
    const cx1 = getCanyonCenterX(z1);
    const cx2 = getCanyonCenterX(z2);
    const cx3 = getCanyonCenterX(z3);

    addUrbanVehicle(this.root, this.colliders, cx1 + 2.8, z1, 0.28, 'van');
    addUrbanVehicle(this.root, this.colliders, cx2 - 3.0, z2, -0.22, 'van');

    this.map.addWatchtower(cx2 + 8.5, -152, 5.6);
    this.map.addWatchtower(cx3 - 9.5, -278, 6.0);
    this.map.addBunker(cx3, -296);

    this.clue1Pos = new THREE.Vector3(cx1 + 2.8, getTerrainHeight(cx1 + 2.8, z1 + 3), z1 + 3);
    const workshopX = getCanyonCenterX(-119) - 9;
    this.clue2Pos = new THREE.Vector3(workshopX - 0.78, getTerrainHeight(workshopX, -119) + 1.1, -120.98);
    this.manifestPos = new THREE.Vector3(cx2 - 3, getTerrainHeight(cx2 - 3, z2 + 3.6), z2 + 3.6);
    this.residenceGatePos = new THREE.Vector3(cx3, getTerrainHeight(cx3, -284), -284);
  }

  _onEnterSector(sector, { onFoot = false } = {}) {
    this.interactables = [];
    this.vehicles.dispose();
    this._c1Added = false;
    this._c2Added = false;
    this._c3Added = false;

    if (sector === 1) {
      this._c1Added = false;
      const sx = getCanyonCenterX(10);
      this.player.reset(new THREE.Vector3(sx, getTerrainHeight(sx, 10), 10), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });

      const cx1 = getCanyonCenterX(-72);
      this.spawner.spawnWave([
        { x: cx1 - 4.2, z: -56, role: 'assault' },
        { x: cx1 + 4.5, z: -62, role: 'assault' },
        { x: cx1 - 2.5, z: -72, role: 'juggernaut' },
        { x: cx1 + 5.2, z: -78, role: 'sniper' },
        { x: cx1, z: -84, role: 'leader' },
      ]);

      this.hud.showToast('QUYI MAHALLA · KARTEL QO‘RIQCHILARI');
      this.hud.setObjective('1-MAHALLADAGI QUROLLI GURUHNI YENGIB FURGONNI TEKSHIRING', this.clue1Pos);
      return;
    }

    if (sector === 2) {
      this._c2Added = false;
      const p1 = getCanyonCenterX(-92);
      if (!onFoot && this.player.pos.z > -82) {
        this.player.reset(new THREE.Vector3(p1, getTerrainHeight(p1, -92), -92), 0);
      }
      if (this.squad.members.length === 0) {
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }

      const cx2 = getCanyonCenterX(-152);
      this.spawner.spawnWave([
        { x: cx2 - 4.8, z: -136, role: 'assault' },
        { x: cx2 + 4.8, z: -140, role: 'rpg' },
        { x: cx2 + 8.5, z: -152, role: 'sniper' },
        { x: cx2 - 3.8, z: -156, role: 'juggernaut' },
        { x: cx2 + 2.5, z: -164, role: 'assault' },
        { x: cx2, z: -170, role: 'leader' },
      ]);

      this.hud.showToast('MARKAZIY MAYDON · ALOQA NUQTASINI TOPING');
      this.hud.setObjective('MARKAZIY KO‘CHANI TOZALAB ALOQA IZINI TEKSHIRING', this.clue2Pos);
      return;
    }

    if (sector === 3) {
      this._c3Added = false;
      const p2 = getCanyonCenterX(-182);
      if (!onFoot && this.player.pos.z > -170) {
        this.player.reset(new THREE.Vector3(p2, getTerrainHeight(p2, -182), -182), 0);
      }
      if (this.squad.members.length === 0) {
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }

      const cx3 = getCanyonCenterX(-284);
      this.vehicles.addBTR({ x: cx3 + 3.5, z: -272, ry: Math.PI, faction: 'enemy', holdPosition: true });
      this.pickups.spawnDroppedWeapon({ weaponId: 'rpg', pos: new THREE.Vector3(getCanyonCenterX(-220) - 2.2, getTerrainHeight(0, -220), -220), yaw: 0 });

      this.spawner.spawnWave([
        { x: getCanyonCenterX(-228) - 4.5, z: -228, role: 'assault' },
        { x: getCanyonCenterX(-234) + 4.5, z: -234, role: 'rpg' },
        { x: cx3 - 9.5, z: -278, role: 'sniper' },
        { x: cx3 - 4.5, z: -274, role: 'juggernaut' },
        { x: cx3 + 4.8, z: -278, role: 'assault' },
        { x: cx3, z: -288, role: 'leader' },
      ]);

      this.hud.showToast('YUQORI QOYA YO‘LI · QARORGOH DARVOZASI');
      this.hud.setObjective('QO‘RIQLOVNI YORIB AZAM KARTEL QARORGOHINI ANIQLANG', this.residenceGatePos);
    }
  }

  _checkSectorClear() {
    if (this.sector === 1 && this.spawner.remaining() === 0 && !this._c1Added) {
      this._c1Added = true;
      sound.objectiveComplete();
      this.hud.showToast('1-KO‘CHA TOZA — KARTEL FURGONINI TEKSHIRING [E]');
      this.hud.setObjective('KARTEL FURGONIDAGI IZLARNI KO‘ZDAN KECHIRING [E]', this.clue1Pos);

      this.addInteractable({
        pos: this.clue1Pos,
        radius: 4.5,
        label: 'FURGON VA SHINA IZLARINI TEKSHIRISH',
        onUse: () => {
          sound.objectiveComplete();
          this.hud.showRadio('SIROJ PO‘LATOV', '"Dvigatel hali issiq! Ular yuqori mahalla tomonga ko‘tarilgan, oldinga!"', 4.4);
          this.saveCheckpoint(2, { onFoot: true });
          this.startFromSector(2, { onFoot: true });
        },
      });
      return;
    }

    if (this.sector === 2 && this.spawner.remaining() === 0 && !this._c2Added) {
      this._c2Added = true;
      sound.objectiveComplete();
      this.hud.showToast('MAYDON TOZA — KARTEL RATSIYA NUQTASINI TEKSHIRING [E]');
      this.hud.setObjective('USTAXONA RADIOSI VA FURGONNING YO‘L VARAQASINI TEKSHIRING', this.clue2Pos);

      const clues = [
        [this.clue2Pos, 'USTAXONADAGI RADIO XABARINI ESHITISH', 'RADIO XABARI: QOYA USTIDAGI QO‘RG‘ON'],
        [this.manifestPos, 'FURGONNING YO‘L VARAQASINI OLISH', 'YO‘L VARAQASI: YUQORI MAHALLA'],
      ];
      let found = 0;
      for (const [index, [pos, label, clue]] of clues.entries()) {
        this.addInteractable({ pos, label, radius: 2.5, onUse: () => {
          sound.objectiveComplete();
          if (++found === clues.length) {
            this.saveCheckpoint(3, { onFoot: true });
            this.startFromSector(3, { onFoot: true });
            this.hud.showToast('IKKI IZ BIR MANZILGA OLIB BORADI — YUQORI MAHALLADAGI QO‘RG‘ON');
          } else {
            this.hud.showToast(clue);
            const [nextPos, nextLabel] = clues[1 - index];
            this.hud.setObjective(nextLabel, nextPos);
          }
        } });
      }
      return;
    }

    if (
      this.sector === 3 &&
      this.spawner.remaining() === 0 &&
      this.vehicles.aliveEnemyVehicles().length === 0 &&
      !this._c3Added
    ) {
      this._c3Added = true;
      sound.objectiveComplete();
      this.hud.showToast('AZAM KARTEL QARORGOHI TOPILDI!');
      this.hud.setObjective('QARORGOH DARVOZASIGA BORIB YAKUNIY SHTURMGA TAYYORLANING [E]', this.residenceGatePos);

      this.radio.play([
        { delay: 300, speaker: 'KAPITAN ALI', text: '"Mayor Akrom, Azam Kartelning yashirin qarorgohini topdik! Ichkarida kuchli qo‘riqlov bor — so‘nggi operatsiyaga tayyormiz."', dur: 5.2 },
        { delay: 5800, speaker: 'SIROJ PO‘LATOV', text: '"Tarpeda, do‘stim... Bu ishni bugun birga yakunlaymiz. Ehtiyot bo‘l."', dur: 4.6 },
      ]);

      this.addInteractable({
        pos: this.residenceGatePos,
        radius: 5.5,
        label: 'AZAM KARTEL QARORGOHIGA KIRISH (SO‘NGGI OPERATSIYA)',
        onUse: () => {
          this.completeMission(0.6, 'TOPILGAN NISHON', 'AZAM KARTEL QARORGOHI — SHTURMGA SHAY');
        },
      });
    }
  }
}
