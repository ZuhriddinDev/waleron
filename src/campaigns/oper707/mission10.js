import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, makeBoxCollider } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { buildSecretBunkerComplex } from './shared/worldKit.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import { sound } from '../../audio/sound.js';

/**
 * OPER 707 — 10-QISM: "MAXFIY BUNKER" (ID: 110)
 * Eng muhim va murakkab yer osti missiyasi (6 bosqich):
 *  1) Tog' darasidagi yashirin bunker kirishini topish
 *  2) Tashqi qo'riqchilar va RPG ustranmasini yengish
 *  3) Yer osti kazarmasi, qurolxona va boshqaruv markazini tozalash
 *  4) Mahbuslar kamerasini buzib Kapitan Alini qutqarish ([E] — Ali safga qo'shiladi!)
 *  5) Bunkerning 3 ta strategik nuqtasini C4 bilan minalash [E]
 *  6) 60 soniyalik taymer ostida portlayotgan bunkerdan kinematografik qochib chiqish!
 */
export class Oper707Mission10 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 110,
      partNum: 10,
      title: 'Maxfiy Bunker',
      includeAliInSquad: false, // 4-bosqichda qutqarilgach safga qo'shiladi!
      deployCaption: '◈ QORATOG\' MAXFIY YER OSTI BUNKERI · 02:10 — SHTURM VA OZOD ETISH...',
      briefingLines: [
        'OPER 707 — 10-QISM: "MAXFIY BUNKER"',
        'Obyekt: Tog\' ostida joylashgan ko\'p bo\'lmali dushman yer osti majmuasi',
        'Asosiy maqsad: Kapitan Alini mahbuslar kamerasidan tirik ozod qilish!',
        'Yakuniy vazifa: Qurolxona, Server markazi va Reaktorga 3 ta C4 o\'rnatib bunkerni portlatish.',
      ],
      briefingDialogues: [
        { speaker: 'MAYOR AKROM (SHTAB)', text: 'Tarpeda, Siroj! Yer ostida aloqa uzuq-yuluq bo\'ladi. Kapitan Alini qutqargach, bunkerning uchala yadrosini minalab, tezda tashqariga chiqing!', dur: 5.5 },
        { speaker: "SIROJ PO'LATOV", text: 'Tarpeda, fonar va [N] tungi ko\'rishni tayyor tut. Bugun Kapitan Alini uyga qaytaramiz!', dur: 4.8 },
      ],
    });

    setActiveTerrain({
      minZ: -316,
      maxZ: 28,
      freeBounds: { minX: -12.4, maxX: 12.4, minZ: -312, maxZ: 25 },
      centerX: () => 0,
      halfWidth: (z) => (z > -64 ? 14 : 12.4),
      height: (x, z) => (z <= -64 ? 0 : Math.sin(x * 0.2 + z * 0.15) * 0.12),
    });

    this._buildEnvironment();
    this.aliFreed = false;
    this.c4Planted = 0;
    this.escapeTimer = -1;
    this.rumbleAcc = 0;
  }

  _buildEnvironment() {
    // 10-QISM: Yer osti maxfiy bunkeri — ko'rinishi tiniq taktik oqshom + bunker yorug'ligi
    this.scene.background = new THREE.Color(0x1a2840);
    this.scene.fog = new THREE.FogExp2(0x23334c, 0.0072);

    const hemi = new THREE.HemisphereLight(0x88a8d4, 0x242c38, 1.32);
    const moon = new THREE.DirectionalLight(0xaac8f4, 1.78);
    moon.position.set(25, 58, 30);
    moon.castShadow = true;
    this.root.add(hemi, moon);

    this.map = createMapHelpers(this.root, this.colliders, {
      rockColor: 0x454d59,
      cliffColor: 0x323942,
      leafColor: 0x1e3625,
    });
    this.barrels = this.map.barrels;

    // Tashqi tog' darasi (z = 26 .. -65)
    const extGeo = new THREE.PlaneGeometry(60, 100);
    extGeo.rotateX(-Math.PI / 2);
    extGeo.translate(0, 0, -20);
    const extMesh = new THREE.Mesh(extGeo, new THREE.MeshStandardMaterial({ color: 0x373e47, roughness: 0.92 }));
    extMesh.receiveShadow = true;
    this.root.add(extMesh);
    this.map.buildCanyonCliffs(24, -64, 7.5);

    this.map.addSandbagWall(-5.5, -24, 3.8, 0.1);
    this.map.addSandbagWall(5.5, -42, 3.8, -0.1);
    this.map.addWatchtower(-8.5, -54, 4.8);
    this.ammoCrates.addCrate(4.5, -22);

    // Katta Yer Osti Maxfiy Bunkeri (z = -66 .. -314)
    this.bunker = buildSecretBunkerComplex(this.root, this.colliders, this.map);
    this.ammoCrates.addCrate(8.5, -138, 0.02);
    this.ammoCrates.addCrate(-8.5, -238, 0.02);

    // 3 ta C4 o'rnatish nuqtasi uchun qizil indikatorlar
    this.c4Meshes = this.bunker.c4Targets.map((pos) => {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.35, 0.35),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, wireframe: true })
      );
      box.position.set(pos.x, 1.1, pos.z);
      this.root.add(box);
      return box;
    });
  }

  _onEnterSector(sector) {
    this.interactables = [];
    this.escapeTimer = -1;
    this.hud.setStopwatch(null);

    if (sector === 1) {
      this.aliFreed = false;
      this.c4Planted = 0;
      this.bunker.cellDoorGroup.visible = true;
      this.bunker.cellCollider.noSolid = false;
      this.bunker.aliPrisoner.visible = true;

      this.player.reset(new THREE.Vector3(0, getTerrainHeight(0, 20), 20), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: false });
      this.spawner.spawnWave([
        { x: -4.5, z: -12, role: 'rifle' }, { x: 4.5, z: -18, role: 'rifle' },
        { x: -5.5, z: -28, role: 'rusher' },{ x: 5.0, z: -32, role: 'sniper' },
        { x: -3.5, z: -38, role: 'rifle' }, { x: 4.0, z: -40, role: 'heavy' },
      ]);
      this.hud.setObjective('1-BOSQICH: DARA BO\'YLAB MAXFIY BUNKER KIRISHINI TOPING VA ILG\'OR SOQCHILARNI YO\'QOTING');
      this.hud.setWaveCounter(`SOQCHILAR: ${this.spawner.remaining()}`);
      this.radio.play([
        { speaker: "SIROJ PO'LATOV", text: 'Oldinda qoyaga o\'yilgan beton portal ko\'rinyapti! Tashqi soqchilarni tezda tinchitamiz, Tarpeda!', dur: 4.8 },
      ]);
    } else if (sector === 2) {
      this.spawner.spawnWave([
        { x: -6.5, z: -48, role: 'heavy' }, { x: 6.5, z: -50, role: 'rpg' },
        { x: -3.0, z: -58, role: 'cqb' },   { x: 3.0, z: -58, role: 'cqb' },
        { x: -5.0, z: -74, role: 'cqb' },   { x: 5.0, z: -76, role: 'rusher' },
        { x: -2.5, z: -86, role: 'heavy' }, { x: 3.5, z: -88, role: 'cqb' },
      ]);
      this.hud.setObjective('2-BOSQICH: BUNKER DARVOZASI QO\'RIQCHILARINI YENGIB YER OSTIGA KIRING (Z=-66)');
      this.hud.setWaveCounter(`PORTAL HIMOYASI: ${this.spawner.remaining()}`);
    } else if (sector === 3) {
      if (this.player.pos.z > -70) {
        this.player.pos.set(0, 0, -78);
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: false });
      }
      this.spawner.spawnWave([
        { x: -5, z: -115, role: 'cqb' },    { x: 6, z: -118, role: 'cqb' },
        { x: -8, z: -132, role: 'heavy' },  { x: 5, z: -136, role: 'rusher' },
        { x: -4, z: -158, role: 'cqb' },    { x: 6, z: -164, role: 'heavy' },
        { x: -6, z: -178, role: 'rusher' }, { x: 4, z: -182, role: 'cqb' },
        { x: -5, z: -208, role: 'cqb' },    { x: 5, z: -212, role: 'heavy' },
        { x: -3, z: -228, role: 'cqb' },    { x: 4, z: -232, role: 'rifle' },
      ]);
      this.hud.setObjective('3-BOSQICH: YER OSTI KAZARMASI, QUROLXONA VA BOSHQARUV MARKAZINI TOZALANG');
      this.hud.setWaveCounter(`BUNKER ICHKI GURUHI: ${this.spawner.remaining()}`);
      sound.startGeneratorHum(new THREE.Vector3(0, 1, -220));
      this.radio.play([
        { speaker: 'TARPEDA', text: 'Yer osti labirintiga kirdik. Siroj, tor eshiklardan ehtiyot bo\'l — burchaklarda CQB jangarilari bor!', dur: 4.8 },
      ]);
    } else if (sector === 4) {
      if (this.player.pos.z > -225) {
        this.player.pos.set(0, 0, -238);
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: false });
      }
      this.spawner.spawnWave([
        { x: -6, z: -264, role: 'cqb' },   { x: 6, z: -264, role: 'heavy' },
        { x: -8, z: -276, role: 'rusher' },{ x: 7, z: -278, role: 'cqb' },
        { x: -2, z: -288, role: 'heavy' }, { x: 5, z: -290, role: 'cqb' },
      ]);
      this.hud.setObjective('4-BOSQICH: MAHBUSLAR BLOKINI TOZALANG VA KAPITAN ALINI KAMERADAN OZOD QILING!');
      this.hud.setWaveCounter(`ZINDON SOQCHILARI: ${this.spawner.remaining()}`);
      this.radio.play([
        { speaker: "SIROJ PO'LATOV", text: 'Ana, chap burchakdagi temir panjara ortida Kapitan Ali!! Tezroq soqchilarni yiqitamiz!', dur: 4.7 },
      ]);
    } else if (sector === 5) {
      this._ensureAliInSquad();
      this.c4Planted = 0;
      this.hud.setObjective('5-BOSQICH: REAKTOR (Z=-292), SERVER (Z=-222) VA QUROLXONAGA (Z=-172) 3 TA C4 O\'RNATING [E]!');
      this.hud.setStopwatch('C4 MINALAR: 0 / 3');

      const labels = [
        'QUROL-ASLAHA OMBORIGA C4 O\'RNATISH',
        'SERVER BOSHQARUV MARKAZIGA C4 O\'RNATISH',
        'YOQILG\'I-REAKTOR GENERATORIGA C4 O\'RNATISH',
      ];
      this.bunker.c4Targets.forEach((pos, idx) => {
        this.addInteractable({
          pos,
          radius: 3.8,
          label: labels[idx],
          onUse: () => {
            this.c4Planted++;
            this.c4Meshes[idx].material = new THREE.MeshBasicMaterial({ color: 0xef4444 });
            sound.c4Beep(true);
            this.hud.setStopwatch(`C4 MINALAR: ${this.c4Planted} / 3`);
            this.hud.showToast(`C4 O'RNATILDI (${this.c4Planted}/3)`);
            if (this.c4Planted >= 3) {
              this.saveCheckpoint(6);
              this.sector = 6;
              this._onEnterSector(6);
            }
          },
        });
      });

      this.spawner.spawnWave([
        { x: 0, z: -245, role: 'rusher' }, { x: 4, z: -205, role: 'cqb' },
        { x: -4, z: -175, role: 'heavy' }, { x: 3, z: -155, role: 'rusher' },
      ]);
    } else if (sector === 6) {
      this._ensureAliInSquad();
      this.escapeTimer = 65.0;
      sound.startBaseSiren();
      this.spawner.spawnWave([
        { x: -4, z: -130, role: 'rusher' }, { x: 4, z: -115, role: 'cqb' },
        { x: -3, z: -92, role: 'rusher' },  { x: 3, z: -78, role: 'cqb' },
      ]);
      this.hud.setObjective('6-BOSQICH: BUNKER PORTLAMOQDA! 65 SONIYA ICHIDA TASHQARIGA (Z > -48) YUGURIB CHIQING!!');
      this.radio.play([
        { speaker: 'KAPITAN ALI', text: 'Taymer 65 soniyaga tushdi! Tarpeda, Siroj — ortga qaramay kirish darvozasi tomon yuguring!!', dur: 4.8 },
        { speaker: "SIROJ PO'LATOV", text: 'Yo\'lni ochib ketyapman! Yugur, do\'stim, shift qulayapti!!', dur: 4.2 },
      ]);
    }
  }

  _ensureAliInSquad() {
    this.bunker.cellDoorGroup.visible = false;
    this.bunker.cellCollider.noSolid = true;
    this.bunker.aliPrisoner.visible = false;
    this.squad.joinOper707Member('ali', new THREE.Vector3(-3.0, 0, -282));
  }

  _onUpdateMission(dt, _worldTime, enemyCallbacks) {
    if (this.sector === 6 && this.escapeTimer > 0) {
      this.escapeTimer -= dt;
      this.hud.setStopwatch(`PORTLASHGACHA: ${this.escapeTimer.toFixed(1)}s`);
      this.rumbleAcc += dt;
      if (this.rumbleAcc > 1.2) {
        this.rumbleAcc = 0;
        sound.c4Beep(this.escapeTimer < 15);
        this.player.addShake(0.28);
      }

      // O'yinchi yer osti darvozasidan tashqariga chiqdi (z > -48)!
      if (this.player.pos.z > -48 && this.victoryTimer < 0) {
        this.escapeTimer = -1;
        this.hud.setStopwatch(null);
        sound.stopBaseSiren();
        sound.stopGeneratorHum();

        const gateBlast = new THREE.Vector3(0, 2.2, -66);
        sound.explosion(gateBlast);
        this.particles.spawnExplosion(gateBlast, 3.8);
        this.player.addShake(1.35);

        this.hud.setObjective('10-QISM BAJARILDI — KAPITAN ALI QUTQARILDI VA MAXFIY BUNKER YAKSON QILINDI!');
        this.radio.play([
          { speaker: "SIROJ PO'LATOV", text: 'BOOOOOM!! Ko\'rdinglarmi, butun tog\' titradi! OPER 707 yana to\'liq tarkibda!!', dur: 4.8 },
          { speaker: 'KAPITAN ALI', text: 'Tarpeda, Siroj... Hayotimni qutqardingiz. Bunkerda ularning asosiy qarorgohi qayerdaligini bilib oldim — endi yakuniy zarbani beramiz!', dur: 5.5 },
        ]);
        this.completeMission(7.5, 'MAXFIY BUNKER YAKSON QILINDI', 'KAPITAN ALI SAFGA QAYTDI');
        return;
      }

      if (this.escapeTimer <= 0) {
        this.escapeTimer = -1;
        sound.explosion(this.player.pos);
        enemyCallbacks?.onHitPlayer?.(999, this.player.pos);
      }
    }
  }

  _checkSectorClear() {
    const rem = this.spawner.remaining();
    if (this.sector <= 4) {
      this.hud.setWaveCounter(rem > 0 ? `DUSHMAN: ${rem}` : null);
    }
    if (rem > 0) return;

    if (this.sector === 1) {
      this.saveCheckpoint(2);
      this.sector = 2;
      this._onEnterSector(2);
    } else if (this.sector === 2) {
      this.saveCheckpoint(3);
      this.sector = 3;
      this._onEnterSector(3);
    } else if (this.sector === 3) {
      this.saveCheckpoint(4);
      this.sector = 4;
      this._onEnterSector(4);
    } else if (this.sector === 4 && !this.aliFreed) {
      this.hud.setObjective('KAMERA PANJARASINI OCHIB KAPITAN ALINI OZOD QILING [E] (X=-4, Z=-285)');
      this.addInteractable({
        pos: this.bunker.cellPos,
        radius: 3.8,
        label: 'QULFNI BUZISH VA KAPITAN ALINI OZOD QILISH',
        onUse: () => {
          this.aliFreed = true;
          sound.objectiveComplete();
          this._ensureAliInSquad();
          this.radio.play([
            { speaker: 'KAPITAN ALI', text: 'Kelishinglarni bilardim, ukalarim! Menga avtomat bering — bu bunkerni sog\' qoldirmaymiz!', dur: 5.0 },
            { speaker: 'TARPEDA', text: 'Safga qaytganingiz bilan, komandir! Endi uchta C4 zaryadini o\'rnatib chiqamiz!', dur: 4.5 },
          ]);
          this.saveCheckpoint(5);
          this.sector = 5;
          this._onEnterSector(5);
        },
      });
    }
  }
}
