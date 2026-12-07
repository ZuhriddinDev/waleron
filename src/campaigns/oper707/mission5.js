import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, getCanyonCenterX } from '../../engine/physics.js';
import { chapterTrack } from '../../env/chapterTracks.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import { createStoryCharacter3D } from './shared/worldKit.js';
import { buildMi8TransportMesh, spinHeliRotors } from '../../entities/helicopter.js';
import { updateSoldierAnimation } from '../../entities/characterRig.js';
import { sound } from '../../audio/sound.js';

/**
 * WALERON — 5-BOB: "O‘RMONDAN QOCHISH" (ID: oper707_05)
 *  - OPER 707 maxfiy o‘rmon majmuasidan BTR-80AK zirhli mashinasida qochib chiqadi!
 *  - O‘rmon va tog‘ yo‘llari bo‘ylab dushman BTRlari, RPG pistirmalari va dushman vertolyoti ta’qib qiladi
 *  - Mayor Akrom kutib turgan harbiy bazaga yetib borilganda do‘stona tanklar, BTRlar, askarlar va vertolyotlar jangga qo‘shiladi
 *  - Ta’qibchilar tor-mor etilgach, Tarpeda BTRdan tushib ARGIDONni Mayor Akromga topshiradi ("Vazifa bajarildi.") va vertolyotga chiqadi.
 */
export class Oper707Mission5 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 'oper707_05',
      partNum: 5,
      title: 'O‘rmondan qochish',
      loadoutType: 'oper707',
      includeAliInSquad: true,
      deployCaption: '◈ 5-BOB: O‘RMON TRASSASI · ZIRHLI BTR QOCHISH AMALIYOTI...',
      briefingLines: [
        '5-BOB: O‘RMONDAN QOCHISH',
        'Hudud: O‘rmon-tog‘ yo‘li va Mayor Akromning tayanch harbiy bazasi',
        'Texnika: OPER 707 BTR-80AK (30mm avtopushka bilan jihozlangan)',
        'Vazifa: BTRda ta’qibchilarni yorib o‘ting, bazada dushmanni tor-mor eting va ARGIDONni Mayor Akromga topshiring.',
      ],
      briefingDialogues: [
        { speaker: 'KAPITAN ALI', text: '"Tarpeda, BTR-80AK ruliga va 30mm to‘piga o‘t! Dushman BTRlari va vertolyotlari ortimizdan tushdi!"', dur: 4.8 },
        { speaker: 'MAYOR AKROM (ALOQA)', text: '"OPER 707, shimoliy tog‘ yo‘li bo‘ylab mening bazamga haydang! Tanklarimiz va Mi-35M vertolyotlarimiz sizlarni kutib oladi!"', dur: 5.2 },
      ],
    });

    setActiveTerrain({
      minZ: -395,
      maxZ: 34,
      freeBounds: null,
      centerX(z) {
        if (z < -310) return 0; // Mayor Akrom bazasi tekisligi
        // Keng S-shaklli o'rmon trassasi (BTR bilan keskin burilishlarda quvish!)
        const blend = Math.min(1, Math.max(0, (z + 310) / 45));
        return blend * (Math.sin(z * 0.020) * 19.5 + Math.sin(z * 0.044) * 4.5);
      },
      halfWidth(z) {
        if (z < -305) return 38;
        const branch = chapterTrack(5, z);
        return branch ? Math.max(23.5, Math.abs(branch.offset) + branch.width + 4) : 23.5;
      },
      height(x, z) {
        if (z < -310) return 4.0;
        const slope = Math.min(1, Math.max(0, -z) / 310) * 4.0;
        return slope + Math.sin(x * 0.16 + z * 0.10) * 0.16;
      },
    });

    this.playerBTR = null;
    this.enemyHeliUnit = null;
    this.handoverReady = false;
    this.argidonHanded = false;

    this._buildEnvironment();
  }

  _buildEnvironment() {
    this.scene.background = new THREE.Color(0x6c8ca8);
    this.scene.fog = new THREE.FogExp2(0x8fa8be, 0.0044);

    const hemi = new THREE.HemisphereLight(0xdcebf8, 0x3b483a, 1.4);
    const sun = new THREE.DirectionalLight(0xffebd0, 2.55);
    sun.position.set(50, 82, 35);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -105; sc.right = 105; sc.top = 105; sc.bottom = -105; sc.near = 5; sc.far = 290;
    this.root.add(hemi, sun);

    this.map = createMapHelpers(this.root, this.colliders, {
      partNum: this.partNum,
      rockColor: 0x525b66,
      cliffColor: 0x3a424d,
      leafColor: 0x204029,
    });
    this.barrels = this.map.barrels;

    this.map.buildTerrainMesh({
      width: 128,
      length: 445,
      zCenter: -180,
      segX: 88,
      segZ: 280,
      groundColor: 0x485443,
      cliffRise: 2.3,
    });
    this.map.buildCanyonCliffs(26, -305, 8.0);

    // O'rmon yo'li archalari va barrikadalar (BTR bemalol o'tishi uchun yo'l o'rtasi keng qoldirilgan!)
    const branchEdge = (treeZ) => {
      const branch = chapterTrack(5, treeZ);
      return branch ? Math.max(12.2, branch.offset + branch.width + 2) : 12.2;
    };
    for (let z = 10; z >= -295; z -= 15) {
      const cx = getCanyonCenterX(z);
      this.map.addTree(cx - 12.2, z, 1.15);
      this.map.addTree(getCanyonCenterX(z - 4) + branchEdge(z - 4), z - 4, 1.12);
      this.map.addTree(cx - 15.5, z + 5, 1.0);
      this.map.addTree(getCanyonCenterX(z - 7) + branchEdge(z - 7) + 3.3, z - 7, 1.05);
      if (z % 45 === 0) {
        this.map.addBarrel(cx + 6.8, z);
        this.map.addSandbagWall(cx - 7.5, z - 2, 3.8, 0.15);
      }
    }

    // === MAYOR AKROMNING TAYANCH HARBIY BAZASI (z = -318 .. -378) ===
    const baseY = getTerrainHeight(0, -352);
    this.routePoint(getCanyonCenterX(-125) + 3.8, -125, 'O‘RMON AYLANMA YO‘LI →');
    this.baseGates = [-12, 12].map((x) => this.routePoint(x, -317, x < 0 ? 'G‘ARBIY DARVOZA' : 'SHARQIY DARVOZA'));
    this.map.addSandbagWall(0, -314, 8, 0);
    this.map.addBunker(0, -366);
    this.map.addWatchtower(-22, -332, 6.0);
    this.map.addWatchtower(22, -332, 6.0);
    this.map.addSandbagWall(-9.5, -326, 5.0, 0.08);
    this.map.addSandbagWall(9.5, -326, 5.0, -0.08);
    this.ammoCrates.addCrate(-4.5, -348);

    // Mayor Akrom (baza shtabi oldida OPER 707 ni kutib oladi!)
    this.mayorActor = createStoryCharacter3D('mayor');
    this.mayorPos = new THREE.Vector3(0, baseY, -356);
    this.mayorActor.position.copy(this.mayorPos);
    this.mayorActor.rotation.y = Math.PI;
    this.root.add(this.mayorActor);

    // Shtabga qaytish uchun Mi-8 vertolyoti
    this.rtbHeli = buildMi8TransportMesh('ally');
    this.rtbHeliPos = new THREE.Vector3(15.5, baseY, -360);
    this.rtbHeli.position.set(15.5, baseY + 1.35, -360);
    this.root.add(this.rtbHeli);
  }

  _onEnterSector(sector) {
    this.interactables = [];
    this.vehicles.dispose();
    this.helis.dispose();

    if (sector === 1) {
      // 1-BOSQICH: BTR-80AK zirhli mashinasida o'rmon-tog' yo'lidan yorib o'tish!
      this.handoverReady = false;
      this.argidonHanded = false;

      const sx = getCanyonCenterX(14);
      this.player.reset(new THREE.Vector3(sx - 2.5, getTerrainHeight(sx, 14), 14), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });

      this.playerBTR = this.vehicles.addBTR({
        x: sx,
        z: 10,
        ry: 0,
        faction: 'ally',
        playerMountable: true,
      });

      // O'yinchini darhol BTR-80AK ichiga o'tqazamiz (xohlasa [E] bilan tushib-chiqishi ham mumkin!)
      this.vehicles.mountVehicle(this.playerBTR, this.player, this.squad, this.hud);

      // Yo'l bo'ylab dushman BTR to'siqlari, RPG hisoblari va dushman vertolyoti!
      const z1 = -95, z2 = -185, z3 = -255;
      this.vehicles.addBTR({ x: getCanyonCenterX(z1) + 2.5, z: z1, ry: Math.PI, faction: 'enemy', patrolDist: 6 });
      this.vehicles.addBTR({ x: getCanyonCenterX(z2) - 2.5, z: z2, ry: Math.PI, faction: 'enemy', patrolDist: 6 });

      this.enemyHeliUnit = this.helis.spawnOrbitingGunship({
        center: new THREE.Vector3(getCanyonCenterX(-165), getTerrainHeight(0, -165), -165),
        radius: 36,
        altitude: 22,
        duration: 180,
        faction: 'enemy',
      });

      this.spawner.spawnWave([
        { x: getCanyonCenterX(-75) - 6.5, z: -75, role: 'rpg' },
        { x: getCanyonCenterX(-82) + 6.5, z: -82, role: 'assault' },
        { x: getCanyonCenterX(-145) - 6.8, z: -145, role: 'rpg' },
        { x: getCanyonCenterX(-152) + 6.5, z: -152, role: 'heavy' },
        { x: getCanyonCenterX(-225) - 6.5, z: -225, role: 'rpg' },
        { x: getCanyonCenterX(-232) + 6.5, z: -232, role: 'assault' },
      ]);

      this.hud.showToast('BTR-80AK QUROLLI QOCHISH · [W/A/S/D] HAYDASH · [SICHQONCHA] 30MM TO‘P');
      this.hud.setObjective('BAZAGA G‘ARBIY YOKI SHARQIY DARVOZADAN KIRING', this.baseGates[0]);
      return;
    }

    if (sector === 2) {
      // 2-BOSQICH: Mayor Akrom Bazasida Qo'shma Harbiy Jang (Tanklar + BTRlar + Vertolyotlar vs Ta'qibchilar!)
      this.handoverReady = false;
      this.argidonHanded = false;

      if (this.player.pos.z > -285) {
        this.player.reset(new THREE.Vector3(-3, getTerrainHeight(0, -322), -322), Math.PI);
      }
      if (this.squad.members.length === 0) {
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }

      // Bizning bazadagi XM8 Tanklarimiz, BTR va Mi-35M zarba vertolyotimiz!
      this.playerBTR = this.vehicles.addBTR({ x: 0, z: -324, ry: Math.PI, faction: 'ally', playerMountable: true });
      this.vehicles.mountVehicle(this.playerBTR, this.player, this.squad, this.hud);

      this.vehicles.addTank({ x: -13.5, z: -328, ry: Math.PI, faction: 'ally', holdPosition: true });
      this.vehicles.addTank({ x: 13.5, z: -328, ry: Math.PI, faction: 'ally', holdPosition: true });
      this.helis.spawnOrbitingGunship({
        center: new THREE.Vector3(0, 4, -290),
        radius: 44,
        altitude: 25,
        duration: 120,
        faction: 'ally',
      });

      // Orqadan bostirib kelgan dushman BTR, Type-10 tanki va jangarilari (z = -275 .. -245 -> bazaga qaragan!)
      this.vehicles.addBTR({ x: -5.5, z: -278, ry: 0, faction: 'enemy', patrolDist: 6 });
      this.vehicles.addTank({ x: 5.5, z: -272, ry: 0, faction: 'enemy', holdPosition: true });

      this.spawner.spawnWave([
        { x: -7.5, z: -286, role: 'rpg' },
        { x: 7.5, z: -286, role: 'rpg' },
        { x: -3.5, z: -282, role: 'heavy' },
        { x: 3.5, z: -282, role: 'assault' },
        { x: 0, z: -276, role: 'leader' },
        { x: -6.0, z: -268, role: 'assault' },
      ]);

      this.hud.showToast('MAYOR AKROM BAZASI · QO‘SHMA QARSHI ZARBA!');
      this.hud.setObjective('TANK VA VERTOLYOTLARIMIZ BILAN TA’QIBCHILARNI YO‘Q QILING!', new THREE.Vector3(0, 4, -278));

      this.radio.play([
        { delay: 250, speaker: 'MAYOR AKROM', text: '"OPER 707 bazaga yetib keldi! Barcha tank ekipajlari va Mi-35M — ta’qibchilarga ayovsiz o‘t oching!"', dur: 5.0 },
        { delay: 5500, speaker: 'SIROJ PO‘LATOV', text: '"Mana buni yordam desa bo‘ladi! Tanklarimiz ularni kulini ko‘kka sovuryapti!"', dur: 4.2 },
      ]);
    }
  }

  _checkSectorClear() {
    if (
      this.sector === 2 &&
      this.spawner.remaining() === 0 &&
      this.vehicles.aliveEnemyVehicles().length === 0 &&
      !this.handoverReady
    ) {
      this.handoverReady = true;
      sound.objectiveComplete();

      // O'yinchini BTRdan tushishga chaqiramiz (yoki avtomatik tushirib Mayor Akrom oldiga yo'naltiramiz)
      if (this.vehicles.controlled) {
        this.vehicles.dismountVehicle(this.player, this.squad);
      }

      this.hud.showToast('TA’QIBCHILAR YO‘Q QILINDI — ARGIDONNI MAYOR AKROMGA TOPSHIRING!');
      this.hud.setObjective('MAYOR AKROM OLDIGA BORIB "ARGIDON"NI TOPSHIRING [E]', this.mayorPos);

      this.radio.play([
        { delay: 300, speaker: 'MAYOR AKROM', text: '"Dushman ta’qib guruhi butunlay tor-mor etildi! Tarpeda, menga yaqinlash."', dur: 4.5 },
      ]);

      this.addInteractable({
        pos: this.mayorPos,
        radius: 4.6,
        label: '"ARGIDON"NI MAYOR AKROMGA TOPSHIRISH',
        onUse: () => {
          this.argidonHanded = true;
          sound.objectiveComplete();
          this.hud.showToast('TARPEDA: "VAZIFA BAJARILDI."');
          this.hud.setObjective('MI-8 VERTOLYOTIGA CHIQING — SHTABGA QAYTISH [E]', this.rtbHeliPos);

          this.radio.play([
            { delay: 150, speaker: 'TARPEDA', text: '"Vazifa bajarildi."', dur: 2.6 },
            { delay: 3100, speaker: 'MAYOR AKROM', text: '"Rahmat, Tarpeda! ARGIDON ishonchli qo‘llarda. Endi vertolyotga chiqing — asosiy bazaga qaytamiz."', dur: 5.0 },
          ]);

          this.addInteractable({
            pos: this.rtbHeliPos,
            radius: 5.8,
            label: 'VERTOLYOTGA CHIQISH (ASOSIY BAZAGA QAYTISH)',
            onUse: () => {
              this.completeMission(0.8, 'ARGIDON TOPSHIRILDI', 'TARPEDA: "VAZIFA BAJARILDI."');
            },
          });
        },
      });
    }
  }

  _onUpdateMission(dt, worldTime) {
    const spk = String(this.hud.activeSpeaker || '').toUpperCase();
    updateSoldierAnimation(this.mayorActor.userData, { dt, speed: 0, talking: spk.includes('AKROM'), idleSeed: 0.7 });

    if (this.rtbHeli) {
      spinHeliRotors(this.rtbHeli, dt, this.argidonHanded ? 26 : 5);
    }

    const position = this.vehicles.controlled?.pos ?? this.player.pos;
    if (this.sector === 1 && this.baseGates.some(gate => gate.distanceToSquared(position) < 5.5 ** 2)) {
      this.spawner.clear();
      this.saveCheckpoint(2);
      this.startFromSector(2);
    }
  }
}
