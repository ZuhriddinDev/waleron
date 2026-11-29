import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, makeBoxCollider } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import { sound } from '../../audio/sound.js';

/**
 * OPER 707 — 2-QISM: "SARIOSIYO: SO'NGGI MUDOFAA" (ID: 102)
 * Harbiy bazadan favqulodda SOS signali: dushman T-72 tanklari va BTR-80 zirhli texnikasi bilan hujumda!
 * 4 bosqich: 1) Bazaga yetib borish · 2) Mudofaa chizig'ini tiklash ·
 *            3) Dushman Tank va BTRlarini RPG-7 bilan yo'q qilish (Mi-24 ko'magida) · 4) Markaziy shtabni ushlab qolish.
 */
export class Oper707Mission2 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 102,
      partNum: 2,
      title: "Sariosiyo: So'nggi Mudofaa",
      includeAliInSquad: true,
      deployCaption: '◈ SARIOSIYO GARNIZONI · 06:05 — SOS SIGNALIGA JAVOB...',
      briefingLines: [
        'OPER 707 — 2-QISM: "SARIOSIYO: SO\'NGGI MUDOFAA"',
        'Vaziyat: Tog\'dagi harbiy bazamiz tanklar va BTRlar qurshovida qoldi!',
        'Ko\'mak: Havodan Mi-24 jangovar vertolyoti, yerdan RPG-7 zaxirasi mavjud',
        'Vazifa: Bazaga yorib kiring, dushman zirhli texnikasini portlating va garnizonni qutqaring.',
      ],
      briefingDialogues: [
        { speaker: 'GARNIZON RADISTI (SOS)', text: 'Mayday! Sariosiyo-2 bazasi og\'ir tank va BTR o\'ti ostida! Darvoza buzilmoqda, yordam bering!', dur: 5.0 },
        { speaker: 'MAYOR AKROM (SHTAB)', text: 'OPER 707, darhol bazaga yetib boring! RPG-7 zaxiralarini olib, dushman tanklarini to\'xtating!', dur: 4.9 },
        { speaker: 'KAPITAN ALI', text: 'Tarpeda, Siroj — yuguramiz! Garnizondagi yigitlarni yolg\'iz qoldirmaymiz!', dur: 4.5 },
      ],
    });

    setActiveTerrain({
      minZ: -320,
      maxZ: 28,
      freeBounds: { minX: -48, maxX: 48, minZ: -315, maxZ: 26 },
      centerX(z) {
        return z > -95 ? Math.sin(z * 0.03) * 5.0 : 0;
      },
      halfWidth(z) {
        return z > -95 ? 18 : 46;
      },
      height(x, z) {
        if (z <= -105) {
          // Keng harbiy baza platosi
          const rim = Math.max(0, Math.abs(x) - 38) * 0.55;
          return 1.2 + rim + Math.sin(x * 0.12 + z * 0.12) * 0.08;
        }
        const t = Math.max(0, Math.min(1, (-20 - z) / 85));
        return t * 1.2 + Math.sin(x * 0.22 + z * 0.18) * 0.18;
      },
    });

    this._buildEnvironment();
    this.commsRestored = false;
  }

  _buildEnvironment() {
    this.scene.background = new THREE.Color(0x28364d);
    this.scene.fog = new THREE.FogExp2(0x465266, 0.0068);

    const hemi = new THREE.HemisphereLight(0xffcda6, 0x262c36, 1.15);
    const sun = new THREE.DirectionalLight(0xffad63, 2.35);
    sun.position.set(-60, 68, -40);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -105; sc.right = 105; sc.top = 105; sc.bottom = -105; sc.near = 5; sc.far = 280;
    this.root.add(hemi, sun);

    this.map = createMapHelpers(this.root, this.colliders, {
      rockColor: 0x5c626e,
      cliffColor: 0x454d59,
      leafColor: 0x26442d,
    });
    this.barrels = this.map.barrels;

    this.map.buildTerrainMesh({
      width: 145,
      length: 375,
      zCenter: -150,
      segX: 96,
      segZ: 250,
      groundColor: 0x585d50,
      cliffRise: 2.1,
    });

    // Yo'l bo'yi toshlar va daraxtlar (z = 20 -> -95)
    for (let z = 14; z >= -92; z -= 18) {
      this.map.addBoulder(-11, z, 2.0, 1.6, 1.9);
      this.map.addBoulder(12, z - 6, 1.9, 1.5, 1.8);
      this.map.addTree(-16, z - 3, 1.0);
      this.map.addTree(16, z + 3, 1.05);
    }

    // Harbiy baza perimetri (z = -115 .. -295)
    // Old devorlar va darvoza (z = -118)
    this.map.addStoneWall(-20, -118, 24, 3.2, 1.1, 'concrete');
    this.map.addStoneWall(20, -118, 24, 3.2, 1.1, 'concrete');
    this.map.addWatchtower(-32, -122, 5.8);
    this.map.addWatchtower(32, -122, 5.8);

    // Ichki mudofaa istehkomlari (z = -142) — RPG-7 pozitsiyasi!
    for (const sx of [-18, -6, 6, 18]) {
      this.map.addSandbagWall(sx, -142, 4.6, 0);
    }
    this.ammoCrates.addCrate(-6, -138);
    this.ammoCrates.addCrate(6, -138);
    this.ammoCrates.addCrate(0, -168);

    // Baza ichki kazarma va Markaziy Shtab bunkeri (z = -168 va z = -255)
    this.map.addBunker(-18, -172);
    this.map.addBunker(18, -172);
    this.map.addBunker(0, -258); // Markaziy Shtab!
    this.map.addSandbagWall(-8, -242, 5.0, 0.12);
    this.map.addSandbagWall(8, -242, 5.0, -0.12);
    this.ammoCrates.addCrate(0, -248);

    for (const [bx, bz] of [[-12, -155], [13, -158], [-15, -210], [14, -215], [-9, -238], [10, -238]]) {
      this.map.addBarrel(bx, bz);
      this.map.addCrate(bx + 2.2, bz - 1.5, 1.5, 1.2, 1.5, 0.25);
    }

    // Mudofaa aloqa stoli (z = -140, x = 0)
    const cy = getTerrainHeight(0, -140);
    const consoleMesh = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 0.9), this.map.mats.steel);
    consoleMesh.position.set(0, cy + 0.55, -140);
    this.root.add(consoleMesh);
    this.colliders.push(makeBoxCollider(0, cy + 0.55, -140, 1.4, 1.1, 0.9, 'metal'));
    this.defenseConsolePos = new THREE.Vector3(0, cy, -140);
  }

  _onEnterSector(sector) {
    this.interactables = [];
    this.vehicles.clear();
    this.helis.clear();

    if (sector === 1) {
      this.player.reset(new THREE.Vector3(0, getTerrainHeight(0, 20), 20), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      this.spawner.spawnWave([
        { x: -5, z: -18, role: 'rifle' }, { x: 6, z: -26, role: 'rusher' },
        { x: -7, z: -42, role: 'heavy' }, { x: 5, z: -52, role: 'rifle' },
        { x: -4, z: -68, role: 'rpg' },   { x: 7, z: -76, role: 'sniper' },
        { x: -6, z: -88, role: 'rusher' },{ x: 4, z: -96, role: 'rifle' },
        { x: -3, z: -106, role: 'rifle' },{ x: 5, z: -110, role: 'heavy' },
      ]);
      this.hud.setObjective('1-BOSQICH: TOG\' YO\'LIDAGI QURSHOVNI YORIB BAZA DARVOZASIGA YETING');
      this.hud.setWaveCounter(`YO'L TO'SIG'I: ${this.spawner.remaining()}`);
      this.radio.play([
        { speaker: 'KAPITAN ALI', text: 'Oldinda baza darvozasi ko\'rinmoqda! Yo\'lni to\'sgan guruhni supurib tashlang!', dur: 4.6 },
        { speaker: "SIROJ PO'LATOV", text: 'Baza ichidan portlash ovozlari kelyapti, tezroq harakat qilaylik, Tarpeda!', dur: 4.5 },
      ]);
    } else if (sector === 2) {
      if (this.player.pos.z > -105) {
        this.player.pos.set(0, getTerrainHeight(0, -114), -114);
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }
      this.commsRestored = false;
      this.spawner.spawnWave([
        { x: -14, z: -148, role: 'rusher' }, { x: 14, z: -150, role: 'rifle' },
        { x: -8, z: -162, role: 'heavy' },   { x: 9, z: -164, role: 'rpg' },
        { x: -18, z: -176, role: 'rifle' },  { x: 18, z: -178, role: 'sniper' },
        { x: -5, z: -185, role: 'rusher' },  { x: 6, z: -188, role: 'rifle' },
        { x: -12, z: -195, role: 'rifle' },  { x: 12, z: -196, role: 'heavy' },
      ]);
      this.hud.setObjective('2-BOSQICH: TASHQI HOVLINI TOZALANG VA MUDOFAA ALOQASINI TIKLANG');
      this.hud.setWaveCounter(`HOVLI JANGI: ${this.spawner.remaining()}`);
      sound.startBaseSiren();
      this.radio.play([
        { speaker: 'MAYOR AKROM (SHTAB)', text: 'OPER 707, avval tashqi okop chizig\'ini tozalang va pultdan havo ko\'magi koordinatasini ulang!', dur: 5.0 },
      ]);
    } else if (sector === 3) {
      sound.stopBaseSiren();
      if (this.player.pos.z > -128) {
        this.player.pos.set(0, getTerrainHeight(0, -138), -138);
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }
      // Ittifoqchi Mi-24 havodan yordamga keladi!
      this.helis.spawnOrbitingGunship({ center: new THREE.Vector3(0, 0, -215), radius: 52, height: 30, faction: 'ally' });

      // Dushmanning 2 ta T-72 Tanki va 2 ta BTR-80 zirhli texnikasi hujumga o'tadi!
      this.vehicles.addBTR({
        x: -14, z: -245, ry: 0, faction: 'enemy',
        waypoints: [new THREE.Vector3(-14, 1.2, -210), new THREE.Vector3(-10, 1.2, -175)],
      });
      this.vehicles.addBTR({
        x: 15, z: -252, ry: 0, faction: 'enemy',
        waypoints: [new THREE.Vector3(15, 1.2, -215), new THREE.Vector3(11, 1.2, -178)],
      });
      this.vehicles.addTank({
        x: -8, z: -278, ry: 0, faction: 'enemy',
        waypoints: [new THREE.Vector3(-8, 1.2, -230), new THREE.Vector3(-6, 1.2, -190)],
      });
      this.vehicles.addTank({
        x: 9, z: -286, ry: 0, faction: 'enemy',
        waypoints: [new THREE.Vector3(9, 1.2, -236), new THREE.Vector3(7, 1.2, -195)],
      });

      this.spawner.spawnWave([
        { x: -16, z: -220, role: 'rifle' }, { x: 16, z: -222, role: 'rpg' },
        { x: -6, z: -232, role: 'rusher' }, { x: 6, z: -234, role: 'heavy' },
        { x: -14, z: -246, role: 'rifle' }, { x: 14, z: -248, role: 'rifle' },
      ]);

      this.hud.setObjective('3-BOSQICH: [4] RPG-7 BILAN DUSHMAN TANK VA BTRLARINI YO\'Q QILING!');
      this._updateArmorHud();
      this.radio.play([
        { speaker: 'LOCHIN-1 (MI-24)', text: 'OPER 707, Lochin-1 osmonda! Dushman tanklari va BTRlariga raketa zarbasini boshlayapman!', dur: 4.8 },
        { speaker: "SIROJ PO'LATOV", text: 'Tarpeda! Qum qoplari yonidagi yashikdan [4] RPG-7 o\'qlarini ol! Tanklarni birgalikda portlatamiz!', dur: 5.0 },
      ]);
    } else if (sector === 4) {
      this.helis.spawnOrbitingGunship({ center: new THREE.Vector3(0, 0, -260), radius: 56, height: 32, faction: 'ally' });
      this.spawner.spawnWave([
        { x: -18, z: -272, role: 'rusher' }, { x: 18, z: -274, role: 'rusher' },
        { x: -10, z: -282, role: 'heavy' },  { x: 10, z: -282, role: 'rpg' },
        { x: -15, z: -292, role: 'sniper' }, { x: 15, z: -292, role: 'sniper' },
        { x: -5, z: -298, role: 'rifle' },   { x: 5, z: -298, role: 'heavy' },
        { x: -12, z: -304, role: 'rusher' }, { x: 12, z: -304, role: 'rpg' },
        { x: -3, z: -308, role: 'heavy' },   { x: 4, z: -308, role: 'rifle' },
      ]);
      this.hud.setObjective('4-BOSQICH: MARKAZIY BAZA SHTABINI SO\'NGGI HUJUMDAN SAQLAB QOLING!');
      this.hud.setWaveCounter(`SO'NGGI TO'LQIN: ${this.spawner.remaining()}`);
      this.radio.play([
        { speaker: 'KAPITAN ALI', text: 'Zirhli kolonna yanchildi! Endi markaziy shtab oldidagi so\'nggi jangarilarni yakson qilamiz!', dur: 4.8 },
      ]);
    }
  }

  _updateArmorHud() {
    const arm = this.vehicles.aliveEnemyVehicles().length;
    const inf = this.spawner.remaining();
    if (arm > 0 || inf > 0) {
      this.hud.setWaveCounter(`ZIRHLI TEXNIKA: ${arm} · PIYODA: ${inf}`);
    } else {
      this.hud.setWaveCounter(null);
    }
  }

  _checkSectorClear() {
    if (this.sector === 1) {
      const rem = this.spawner.remaining();
      this.hud.setWaveCounter(rem > 0 ? `YO'L TO'SIG'I: ${rem}` : null);
      if (rem === 0) {
        this.saveCheckpoint(2);
        this.sector = 2;
        this._onEnterSector(2);
      }
    } else if (this.sector === 2) {
      const rem = this.spawner.remaining();
      this.hud.setWaveCounter(rem > 0 ? `HOVLI JANGI: ${rem}` : null);
      if (rem === 0 && !this.commsRestored) {
        this.hud.setObjective('MUDOFAA CHIZIG\'IDAGI ALOQA PULTINI YOQING [E]');
        this.addInteractable({
          pos: this.defenseConsolePos,
          radius: 3.6,
          label: 'HAVO KO\'MAGI VA MUDOFAA CHIZIG\'INI FAOLLASHTIRISH',
          onUse: () => {
            this.commsRestored = true;
            sound.objectiveComplete();
            this.saveCheckpoint(3);
            this.sector = 3;
            this._onEnterSector(3);
          },
        });
      }
    } else if (this.sector === 3) {
      this._updateArmorHud();
      if (this.vehicles.aliveEnemyVehicles().length === 0 && this.spawner.remaining() === 0) {
        sound.objectiveComplete();
        this.saveCheckpoint(4);
        this.sector = 4;
        this._onEnterSector(4);
      }
    } else if (this.sector === 4) {
      const rem = this.spawner.remaining();
      this.hud.setWaveCounter(rem > 0 ? `SO'NGGI TO'LQIN: ${rem}` : null);
      if (rem === 0 && this.victoryTimer < 0) {
        sound.objectiveComplete();
        this.hud.setObjective('2-QISM BAJARILDI — HARBIY BAZA SAQLAB QOLINDI!');
        this.radio.play([
          { speaker: 'GARNIZON KOMANDIRI', text: 'Rahmat, OPER 707! Sizlar kelmaganingizda garnizon omon qolmasdi!', dur: 4.6 },
          { speaker: 'MAYOR AKROM (SHTAB)', text: 'Shoshilinch xabar! Qurolli guruh shahar markazidagi Vazirlik binosini bosib oldi — Prokuror garovda!', dur: 5.4 },
        ]);
        this.completeMission(6.8, 'ZIRHLI QURSHOV SINDIRILDI', '2 TANK VA 2 BTR YO\'Q QILINDI');
      }
    }
  }
}
