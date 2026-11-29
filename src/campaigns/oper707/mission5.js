import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, makeBoxCollider } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import { sound } from '../../audio/sound.js';

/**
 * OPER 707 — 5-QISM: "TEMIR QALQON" (ID: 105)
 * Tog' dovonidagi "Temir Qalqon" qal'a-bazasidan SOS signali: tanklar va BTRlar qurshovi!
 * 4 bosqich: 1) Dovon yo'lidan bazaga yorib o'tish · 2) Buzilgan darvoza mudofaasini tiklash ·
 *            3) Ittifoqchi T-72 bilan birga dushman Tank va BTRlarini yakson qilish · 4) Qal'ani saqlab qolish.
 */
export class Oper707Mission5 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 105,
      partNum: 5,
      title: 'Temir Qalqon',
      includeAliInSquad: true,
      deployCaption: '◈ TOG\' DOVONI QAL\'ASI · 05:30 — SOS QUTQARUV AMALIYOTI...',
      briefingLines: [
        'OPER 707 — 5-QISM: "TEMIR QALQON"',
        'Hudud: Strategik tog\' dovoni · Bazaga T-72 tanklar va BTRlar hujum qilmoqda',
        'Vazifa: SOS signaliga javob bering, mudofaa chizig\'ini tiklang va zirhli hujumni sindiring!',
      ],
      briefingDialogues: [
        { speaker: 'MAYOR AKROM (SHTAB)', text: 'Yigitlar, «Temir Qalqon» dovon bazasi yiqilsa, butun vodiy ochilib qoladi! Har qanday holatda ham bazani saqlab qoling!', dur: 5.2 },
        { speaker: 'KAPITAN ALI', text: 'Tarpeda, RPG-7 snaryadlarini tejang — oldinda og\'ir zirhli jang kutmoqda!', dur: 4.6 },
        { speaker: "SIROJ PO'LATOV", text: 'Temir qalqonni teshishga ularning tishi o\'tmaydi, komandir! Qani, ketdik!', dur: 4.4 },
      ],
    });

    setActiveTerrain({
      minZ: -305,
      maxZ: 28,
      freeBounds: { minX: -46, maxX: 46, minZ: -298, maxZ: 25 },
      centerX(z) {
        return z > -88 ? Math.sin(z * 0.035) * 4.5 : 0;
      },
      halfWidth(z) {
        return z > -88 ? 19 : 45;
      },
      height(x, z) {
        if (z <= -95) {
          return 2.0 + Math.max(0, Math.abs(x) - 38) * 0.5 + Math.sin(x * 0.14 + z * 0.14) * 0.10;
        }
        const t = Math.max(0, Math.min(1, (-15 - z) / 80));
        return t * 2.0 + Math.sin(x * 0.25 + z * 0.2) * 0.18;
      },
    });

    this._buildEnvironment();
    this.lineRestored = false;
  }

  _buildEnvironment() {
    this.scene.background = new THREE.Color(0x363238);
    this.scene.fog = new THREE.FogExp2(0x4f4645, 0.0072);

    const hemi = new THREE.HemisphereLight(0xd9c2a8, 0x262220, 1.15);
    const sun = new THREE.DirectionalLight(0xffb56b, 2.25);
    sun.position.set(55, 68, -25);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -100; sc.right = 100; sc.top = 100; sc.bottom = -100; sc.near = 5; sc.far = 270;
    this.root.add(hemi, sun);

    this.map = createMapHelpers(this.root, this.colliders, {
      rockColor: 0x615953,
      cliffColor: 0x47403c,
      leafColor: 0x2a452c,
    });
    this.barrels = this.map.barrels;

    this.map.buildTerrainMesh({
      width: 140,
      length: 360,
      zCenter: -142,
      segX: 92,
      segZ: 240,
      groundColor: 0x5c5348,
      cliffRise: 2.2,
    });

    // Dovon yo'li qoyalari
    for (let z = 12; z >= -82; z -= 16) {
      this.map.addBoulder(-10, z, 2.0, 1.6, 1.8);
      this.map.addBoulder(11, z - 5, 1.8, 1.5, 1.8);
    }

    // Qal'a-baza beton devorlari va minoralari (z = -105)
    this.map.addStoneWall(-22, -105, 24, 3.5, 1.2, 'concrete');
    this.map.addStoneWall(22, -105, 24, 3.5, 1.2, 'concrete');
    this.map.addWatchtower(-34, -110, 6.0);
    this.map.addWatchtower(34, -110, 6.0);

    // Ichki mudofaa istehkomi (z = -135)
    for (const sx of [-20, -8, 8, 20]) {
      this.map.addSandbagWall(sx, -135, 5.0, 0);
    }
    this.ammoCrates.addCrate(-7, -131);
    this.ammoCrates.addCrate(7, -131);
    this.ammoCrates.addCrate(0, -172);
    this.ammoCrates.addCrate(0, -238);

    this.map.addBunker(-20, -168);
    this.map.addBunker(20, -168);
    this.map.addBunker(0, -252);
    this.map.addWatchtower(0, -264, 6.2);

    for (const [bx, bz] of [[-12, -148], [12, -152], [-15, -205], [15, -208], [-8, -235], [8, -235]]) {
      this.map.addBarrel(bx, bz);
      this.map.addCrate(bx + 2, bz - 1.5, 1.5, 1.2, 1.5, 0.2);
    }

    // Mudofaa generatori (z = -132, x = 0)
    const gy = getTerrainHeight(0, -132);
    const gen = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.2, 1.1), this.map.mats.steel);
    gen.position.set(0, gy + 0.6, -132);
    this.root.add(gen);
    this.colliders.push(makeBoxCollider(0, gy + 0.6, -132, 1.8, 1.2, 1.1, 'metal'));
    this.genPos = new THREE.Vector3(0, gy, -132);
  }

  _onEnterSector(sector) {
    this.interactables = [];
    this.vehicles.clear();

    if (sector === 1) {
      this.player.reset(new THREE.Vector3(0, getTerrainHeight(0, 20), 20), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      this.spawner.spawnWave([
        { x: -5, z: -18, role: 'rifle' },  { x: 5, z: -24, role: 'rusher' },
        { x: -6, z: -40, role: 'heavy' },  { x: 6, z: -48, role: 'rpg' },
        { x: -4, z: -64, role: 'sniper' }, { x: 5, z: -72, role: 'rifle' },
        { x: -7, z: -85, role: 'rusher' }, { x: 7, z: -92, role: 'heavy' },
        { x: -3, z: -98, role: 'rifle' },  { x: 4, z: -100, role: 'rifle' },
      ]);
      this.hud.setObjective('1-BOSQICH: DOVON YO\'LIDAN YORIB O\'TIB QAL\'A DARVOZASIGA YETIB BORING');
      this.hud.setWaveCounter(`DOVON GURUHI: ${this.spawner.remaining()}`);
      this.radio.play([
        { speaker: 'QAL\'A KOMENDANTI (SOS)', text: 'OPER 707, shimoliy devor snaryaddan o\'pirildi! Tezroq yetib keling!', dur: 4.6 },
        { speaker: 'TARPEDA', text: 'Yetyapmiz! Darvoza oldidagi dushman guruhini hoziroq tozalaymiz!', dur: 4.2 },
      ]);
    } else if (sector === 2) {
      if (this.player.pos.z > -96) {
        this.player.pos.set(0, getTerrainHeight(0, -102), -102);
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }
      this.lineRestored = false;
      this.spawner.spawnWave([
        { x: -14, z: -126, role: 'rusher' }, { x: 14, z: -128, role: 'rusher' },
        { x: -8, z: -140, role: 'heavy' },   { x: 8, z: -142, role: 'rpg' },
        { x: -16, z: -156, role: 'rifle' },  { x: 16, z: -158, role: 'sniper' },
        { x: -6, z: -165, role: 'rifle' },   { x: 6, z: -168, role: 'heavy' },
        { x: -11, z: -175, role: 'rusher' }, { x: 11, z: -176, role: 'rifle' },
      ]);
      this.hud.setObjective('2-BOSQICH: BAZA ICHIGA SUQILIB KIRGAN GURUHNI YO\'QOTIB, MUDOFAA CHIZIG\'INI TIKLANG');
      this.hud.setWaveCounter(`ICHKI MUDORAA: ${this.spawner.remaining()}`);
    } else if (sector === 3) {
      // Ittifoqchi T-72 tanki mudofaada yordam beradi, shuningdek o'yinchi xohlasa [E] bilan minishi mumkin!
      this.vehicles.addTank({
        x: -12, z: -144, ry: 0, faction: 'ally', driveable: true,
        waypoints: [new THREE.Vector3(-12, 2.0, -162), new THREE.Vector3(-8, 2.0, -152)],
      });

      // Dushman zirhli shturm kolonnasi (2 T-72 + 2 BTR-80)
      this.vehicles.addBTR({
        x: -16, z: -235, ry: 0, faction: 'enemy',
        waypoints: [new THREE.Vector3(-15, 2.0, -195), new THREE.Vector3(-12, 2.0, -172)],
      });
      this.vehicles.addBTR({
        x: 16, z: -242, ry: 0, faction: 'enemy',
        waypoints: [new THREE.Vector3(15, 2.0, -198), new THREE.Vector3(12, 2.0, -175)],
      });
      this.vehicles.addTank({
        x: -6, z: -268, ry: 0, faction: 'enemy',
        waypoints: [new THREE.Vector3(-6, 2.0, -218), new THREE.Vector3(-4, 2.0, -188)],
      });
      this.vehicles.addTunguska({
        x: 8, z: -278, ry: 0, faction: 'enemy',
        waypoints: [new THREE.Vector3(8, 2.0, -225), new THREE.Vector3(5, 2.0, -192)],
      });

      this.spawner.spawnWave([
        { x: -18, z: -210, role: 'rifle' }, { x: 18, z: -212, role: 'rpg' },
        { x: -8, z: -222, role: 'heavy' },  { x: 8, z: -224, role: 'rusher' },
        { x: -14, z: -234, role: 'rifle' }, { x: 14, z: -236, role: 'sniper' },
        { x: -4, z: -244, role: 'rpg' },    { x: 5, z: -246, role: 'rifle' },
      ]);

      this.hud.setObjective('3-BOSQICH: RPG-7 YOKI ITTIFOQCHI T-72 TANKI [E] YORDAMIDA ZIRHLI HUJUMNI YANCHING!');
      this._syncHud3();
      this.radio.play([
        { speaker: "SIROJ PO'LATOV", text: 'Qoyil! Chap qanotda bizning T-72 tankimiz ham bor ekan! Tarpeda, xohlasang [E] bilan tankni boshqar yoki RPG-7 bilan ur!', dur: 5.4 },
      ]);
    } else if (sector === 4) {
      if (this.vehicles.controlled) this.vehicles.dismountVehicle(this.player, this.squad);
      this.spawner.spawnWave([
        { x: -16, z: -260, role: 'rusher' }, { x: 16, z: -260, role: 'rusher' },
        { x: -9, z: -270, role: 'heavy' },   { x: 9, z: -270, role: 'rpg' },
        { x: -14, z: -280, role: 'sniper' }, { x: 14, z: -280, role: 'sniper' },
        { x: -5, z: -286, role: 'heavy' },   { x: 5, z: -286, role: 'rifle' },
        { x: -11, z: -292, role: 'rusher' }, { x: 11, z: -292, role: 'rpg' },
      ]);
      this.hud.setObjective('4-BOSQICH: QAL\'A QO\'MONDONLIK POSTINI SO\'NGGI SHTURMDAN HIMOYA QILING!');
      this.hud.setWaveCounter(`SO'NGGI SHTURM: ${this.spawner.remaining()}`);
      this.radio.play([
        { speaker: 'KAPITAN ALI', text: 'Tanklar yonmoqda! Endi qal\'a markazini oxirgi guruhdan tozalaymiz — bo\'shashmang!', dur: 4.7 },
      ]);
    }
  }

  _syncHud3() {
    const arm = this.vehicles.aliveEnemyVehicles().length;
    const inf = this.spawner.remaining();
    this.hud.setWaveCounter(arm + inf > 0 ? `DUSHMAN ZIRHI: ${arm} · PIYODA: ${inf}` : null);
  }

  _checkSectorClear() {
    if (this.sector === 1) {
      const rem = this.spawner.remaining();
      this.hud.setWaveCounter(rem > 0 ? `DOVON GURUHI: ${rem}` : null);
      if (rem === 0) {
        this.saveCheckpoint(2);
        this.sector = 2;
        this._onEnterSector(2);
      }
    } else if (this.sector === 2) {
      const rem = this.spawner.remaining();
      this.hud.setWaveCounter(rem > 0 ? `ICHKI MUDOFAA: ${rem}` : null);
      if (rem === 0 && !this.lineRestored) {
        this.hud.setObjective('MUDOFAA GENERATORI VA ZIRHLI DARVOZA TIZIMINI YOQING [E]');
        this.addInteractable({
          pos: this.genPos,
          radius: 3.6,
          label: 'MUDOFAA TIZIMINI TIKLASH',
          onUse: () => {
            this.lineRestored = true;
            sound.objectiveComplete();
            this.saveCheckpoint(3);
            this.sector = 3;
            this._onEnterSector(3);
          },
        });
      }
    } else if (this.sector === 3) {
      this._syncHud3();
      if (this.vehicles.aliveEnemyVehicles().length === 0 && this.spawner.remaining() === 0) {
        sound.objectiveComplete();
        this.saveCheckpoint(4);
        this.sector = 4;
        this._onEnterSector(4);
      }
    } else if (this.sector === 4) {
      const rem = this.spawner.remaining();
      this.hud.setWaveCounter(rem > 0 ? `SO'NGGI SHTURM: ${rem}` : null);
      if (rem === 0 && this.victoryTimer < 0) {
        sound.objectiveComplete();
        this.hud.setObjective('5-QISM BAJARILDI — «TEMIR QALQON» BAZASI QUTQARILDI!');
        this.radio.play([
          { speaker: 'MAYOR AKROM (SHTAB)', text: 'Ajoyib ish, OPER 707! Ammo razvedka vodiy etagida dushmanning butun armiyasi va vertolyotlari to\'planayotganini aniqladi...', dur: 5.5 },
          { speaker: "SIROJ PO'LATOV", text: 'Demak, haqiqiy katta urush endi boshlanar ekan-da, Tarpeda. O\'q-dorini to\'ldirib olaylik!', dur: 4.8 },
        ]);
        this.completeMission(6.8, 'TEMIR QALQON', 'DOVON QAL\'ASI TO\'LIQ HIMOYALANDI');
      }
    }
  }
}
