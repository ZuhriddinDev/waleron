import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import {
  buildUrbanBoulevard,
  addUrbanVehicle,
  addCityBlockBuilding,
  buildMinistryBuilding,
} from './shared/worldKit.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import { sound } from '../../audio/sound.js';

/**
 * OPER 707 — 3-QISM: "BOSIB OLINGAN SHAHAR" (ID: 103)
 * Zamonaviy shahar ko'chalari, barrikadalar va 2-qavatli Vazirlik binosi CQB jangi.
 * 4 bosqich: 1) Shahar chekkasi razvedkasi · 2) Markaziy prospekt va Vazirlik maydoniga yaqinlashish ·
 *            3) Binoning 1-qavat vestibyulini tozalash · 4) Zinapoyadan 2-qavatga ko'tarilib Prokurorni qutqarish!
 */
export class Oper707Mission3 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 103,
      partNum: 3,
      title: 'Bosib Olingan Shahar',
      includeAliInSquad: true,
      deployCaption: '◈ SHAHAR MA\'MURIY MARKAZI · 19:30 — CQB SHTURM GURUHI...',
      briefingLines: [
        'OPER 707 — 3-QISM: "BOSIB OLINGAN SHAHAR"',
        'Hudud: Markaziy prospekt va Vazirlik binosi · Vaqt: 19:30',
        'Garovdagi shaxs: Viloyat Prokurori (Vazirlikning 2-qavat kabinetida)',
        'Vazifa: Ko\'cha barrikadalarini yorib o\'ting, 2-qavatga chiqing va Prokurorni tirik qutqaring!',
      ],
      briefingDialogues: [
        { speaker: 'MAYOR AKROM (SHTAB)', text: 'OPER 707! Shahar markazidagi Vazirlik binosi jangarilar qo\'lida. Prokuror 2-qavatda garovda ushlab turilibdi.', dur: 5.2 },
        { speaker: 'KAPITAN ALI', text: 'Bino ichida tor yo\'laklar va zinapoya jangi bo\'ladi. Granatani ehtiyot bo\'lib ishlating — garovdagiga zarar yetmasin!', dur: 5.0 },
        { speaker: "SIROJ PO'LATOV", text: 'Tarpeda, eshikni sen ochasan, men orqangdan kirib burchaklarni tozalayman!', dur: 4.5 },
      ],
    });

    setActiveTerrain({
      minZ: -205,
      maxZ: 28,
      freeBounds: { minX: -32, maxX: 32, minZ: -195, maxZ: 25 },
      centerX: () => 0,
      halfWidth: () => 32,
      height: () => 0,
    });

    this._buildEnvironment();
    this.prosecutorSaved = false;
  }

  _buildEnvironment() {
    // 3-QISM: Vazirlik binosi CQB — ochiq kunduzgi shahar yorug'ligi
    this.scene.background = new THREE.Color(0x98bee0);
    this.scene.fog = new THREE.FogExp2(0xb4cde2, 0.0046);

    const hemi = new THREE.HemisphereLight(0xe4f1ff, 0x424852, 1.38);
    const daySun = new THREE.DirectionalLight(0xfff2db, 2.6);
    daySun.position.set(48, 82, 34);
    daySun.castShadow = true;
    daySun.shadow.mapSize.set(2048, 2048);
    const sc = daySun.shadow.camera;
    sc.left = -75; sc.right = 75; sc.top = 75; sc.bottom = -75; sc.near = 4; sc.far = 240;
    this.root.add(hemi, daySun);

    this.map = createMapHelpers(this.root, this.colliders, {
      rockColor: 0x565f6b,
      cliffColor: 0x3e4652,
    });
    this.barrels = this.map.barrels;

    // Asfalt shahar maydoni va prospekti
    const cityBase = new THREE.Mesh(
      new THREE.PlaneGeometry(96, 260),
      new THREE.MeshStandardMaterial({ color: 0x343a44, roughness: 0.9 })
    );
    cityBase.rotation.x = -Math.PI / 2;
    cityBase.position.set(0, 0, -95);
    cityBase.receiveShadow = true;
    this.root.add(cityBase);

    buildUrbanBoulevard(this.root, this.colliders, { zStart: 28, zEnd: -156, roadWidth: 14 });

    // Ikki tomonda ko'p qavatli shahar binolari
    const colors = [0x475569, 0x52525b, 0x3f4c5c, 0x57534e];
    let idx = 0;
    for (let z = 6; z >= -138; z -= 26) {
      addCityBlockBuilding(this.root, this.colliders, -22, z, 15, 14 + (idx % 3) * 3.5, 18, colors[idx % 4]);
      addCityBlockBuilding(this.root, this.colliders, 22, z, 15, 15 + ((idx + 1) % 3) * 3.5, 18, colors[(idx + 2) % 4]);
      idx++;
    }

    // Ko'cha avtomobillari, IIV va Tez yordam barrikadalari
    addUrbanVehicle(this.root, this.colliders, -3.5, -14, 0.35, 'police');
    addUrbanVehicle(this.root, this.colliders, 4.2, -18, -0.4, 'police');
    addUrbanVehicle(this.root, this.colliders, -4.8, -48, 0.12, 'sedan');
    addUrbanVehicle(this.root, this.colliders, 3.8, -66, -0.25, 'white');
    addUrbanVehicle(this.root, this.colliders, -5.2, -96, 0.45, 'ambulance');
    addUrbanVehicle(this.root, this.colliders, 4.6, -118, -0.32, 'van');

    for (const [sx, sz] of [[-2.5, -36], [2.8, -82], [-3.2, -134], [3.2, -134]]) {
      this.map.addSandbagWall(sx, sz, 3.8, 0);
    }
    this.map.addBarrel(-6.5, -56);
    this.map.addBarrel(6.2, -104);
    this.ammoCrates.addCrate(-5.5, -38);
    this.ammoCrates.addCrate(5.5, -132);

    // 2-qavatli kiriladigan Vazirlik Binosi (z = -168)
    this.ministry = buildMinistryBuilding(this.root, this.colliders, 0, -168);
    this.ammoCrates.addCrate(6.5, -162, 0.02); // 1-qavat ichida zaxira
  }

  _onEnterSector(sector) {
    this.interactables = [];
    this.vehicles.clear();

    if (sector === 1) {
      this.player.reset(new THREE.Vector3(0, 0, 20), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      this.spawner.spawnWave([
        { x: -4.5, z: -22, role: 'rifle' },  { x: 4.8, z: -26, role: 'cqb' },
        { x: -6.2, z: -38, role: 'heavy' },  { x: 5.5, z: -44, role: 'rifle' },
        { x: -3.2, z: -55, role: 'rusher' }, { x: 6.0, z: -60, role: 'sniper' },
        { x: -5.5, z: -68, role: 'rifle' },  { x: 3.5, z: -72, role: 'cqb' },
      ]);
      this.hud.setObjective('1-BOSQICH: SHAHAR PROSPEKTIDAGI TASHQI BARRIKADALARNI TOZALANG');
      this.hud.setWaveCounter(`KO'CHA QO'RIQCHILARI: ${this.spawner.remaining()}`);
      this.radio.play([
        { speaker: 'KAPITAN ALI', text: 'Mashinalar ortidan pana sifatida foydalaning! Prospekt oxirida Vazirlik binosi joylashgan.', dur: 4.8 },
        { speaker: "SIROJ PO'LATOV", text: 'Shahar ko\'chasida jang qilish tog\'dan kam emas ekan-a, Tarpeda! Oldindagi furgon ortida ikkita bor!', dur: 4.8 },
      ]);
    } else if (sector === 2) {
      if (this.player.pos.z > -62) {
        this.player.pos.set(0, 0, -68);
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }
      // Vazirlik maydonini dushman BTR-80 zirhli mashinasi qo'riqlamoqda!
      this.vehicles.addBTR({
        x: 0, z: -144, ry: 0.22, faction: 'enemy',
        waypoints: [new THREE.Vector3(-5, 0, -142), new THREE.Vector3(5, 0, -142)],
      });
      this.spawner.spawnWave([
        { x: -6, z: -92, role: 'rifle' },   { x: 6, z: -96, role: 'rpg' },
        { x: -8, z: -112, role: 'sniper' }, { x: 7, z: -115, role: 'heavy' },
        { x: -5, z: -128, role: 'rusher' }, { x: 5, z: -130, role: 'cqb' },
        { x: -9, z: -146, role: 'rifle' },  { x: 9, z: -146, role: 'rifle' },
      ]);
      this.hud.setObjective('2-BOSQICH: VAZIRLIK MAYDONIDAGI DUSHMAN BTR-80 VA QO\'RIQCHILARINI YO\'Q QILING');
      this.hud.setWaveCounter(`MAYDON HIMOYASI: ${this.spawner.remaining() + 1}`);
      this.radio.play([
        { speaker: 'MAYOR AKROM (SHTAB)', text: 'Diqqat! Vazirlik zinasining oldiga dushman BTR-80 joylashtiribdi. [4] RPG-7 bilan uni safdan chiqaring!', dur: 5.0 },
      ]);
    } else if (sector === 3) {
      if (this.player.pos.z > -130) {
        this.player.pos.set(0, 0, -140);
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }
      // 1-qavat vestibyuli dushmanlari
      this.spawner.spawnWave([
        { x: -3.5, z: -158, role: 'cqb' },  { x: 3.5, z: -158, role: 'cqb' },
        { x: -7.5, z: -163, role: 'rusher' },{ x: 7.5, z: -164, role: 'heavy' },
        { x: -4.2, z: -171, role: 'cqb' },  { x: 5.2, z: -172, role: 'rifle' },
        { x: -8.0, z: -168, role: 'cqb' },  { x: 2.0, z: -174, role: 'cqb' },
      ]);
      this.hud.setObjective('3-BOSQICH: VAZIRLIK BINOSIGA KIRING VA 1-QAVAT VESTIBYULINI TOZALANG');
      this.hud.setWaveCounter(`1-QAVAT CQB: ${this.spawner.remaining()}`);
      this.radio.play([
        { speaker: 'KAPITAN ALI', text: 'Bino ichiga kiryapmiz! Burchaklarni tekshiring, chap tomonda 2-qavatga chiquvchi marmar zinapoya bor!', dur: 5.0 },
      ]);
    } else if (sector === 4) {
      // 2-qavatdagi CQB jangarilar (y = 4.2m ustida spawn bo'ladi -> Enemy o'z y balandligini customY bilan oladi!)
      const f2Defs = [
        { x: -3.5, y: 4.25, z: -173, role: 'cqb' },
        { x: 1.5,  y: 4.25, z: -167, role: 'cqb' },
        { x: 6.8,  y: 4.25, z: -167, role: 'heavy' },
        { x: 2.2,  y: 4.25, z: -173, role: 'cqb' },
        { x: 7.2,  y: 4.25, z: -173, role: 'rifle' },
      ];
      this.spawner.spawnWave(f2Defs);
      this.hud.setObjective('4-BOSQICH: CHAP ZINAPOYADAN 2-QAVATGA CHIQING VA PROKURORNI OZOD QILING!');
      this.hud.setWaveCounter(`2-QAVAT QO'RIQCHILARI: ${this.spawner.remaining()}`);
      this.radio.play([
        { speaker: "SIROJ PO'LATOV", text: '1-qavat toza! Tarpeda, chapdagi zinapoyadan 2-qavatga ko\'tarilamiz — Prokuror o\'ngdagi kabinetda!', dur: 4.9 },
      ]);
    }
  }

  _onUpdateMission() {
    if (this.sector === 4) {
      for (const e of this.enemies) {
        if (e.alive && e.pos.y < 3.5 && e.pos.z < -160) {
          e.pos.y = 4.25;
          if (e.mesh) e.mesh.position.y = 4.25;
        }
      }
    }
  }

  _checkSectorClear() {
    if (this.sector === 1) {
      const rem = this.spawner.remaining();
      this.hud.setWaveCounter(rem > 0 ? `KO'CHA QO'RIQCHILARI: ${rem}` : null);
      if (rem === 0) {
        this.saveCheckpoint(2);
        this.sector = 2;
        this._onEnterSector(2);
      }
    } else if (this.sector === 2) {
      const rem = this.spawner.remaining() + this.vehicles.aliveEnemyVehicles().length;
      this.hud.setWaveCounter(rem > 0 ? `MAYDON HIMOYASI: ${rem}` : null);
      if (rem === 0) {
        this.saveCheckpoint(3);
        this.sector = 3;
        this._onEnterSector(3);
      }
    } else if (this.sector === 3) {
      const rem = this.spawner.remaining();
      this.hud.setWaveCounter(rem > 0 ? `1-QAVAT CQB: ${rem}` : null);
      if (rem === 0) {
        this.saveCheckpoint(4);
        this.sector = 4;
        this._onEnterSector(4);
      }
    } else if (this.sector === 4) {
      const rem = this.spawner.remaining();
      this.hud.setWaveCounter(rem > 0 ? `2-QAVAT QO'RIQCHILARI: ${rem}` : null);
      if (rem === 0 && !this.prosecutorSaved) {
        this.hud.setObjective('2-QAVAT KABINETIDAGI PROKURORNI YECHIB OZOD QILING [E]');
        this.addInteractable({
          pos: this.ministry.prosecutorPos,
          radius: 3.4,
          label: 'GAROVDAGI PROKURORNI OZOD QILISH',
          onUse: () => {
            this.prosecutorSaved = true;
            this.ministry.prosecutor.userData.torso.position.y = 0.86; // O'rnidan turadi!
            sound.objectiveComplete();
            this.hud.setObjective('3-QISM BAJARILDI — VAZIRLIK OZOD ETILDI VA PROKUROR QUTQARILDI!');
            this.radio.play([
              { speaker: 'VILOYAT PROKURORI', text: 'Xudoga shukur, OPER 707! Ular qo\'shni kvartalda yana portlovchi tuzoq qoldirganini eshitdim — ehtiyot bo\'ling!', dur: 5.3 },
              { speaker: 'TARPEDA', text: 'Shtab, «Ob\'ekt-1» sog\'-salomat! Qo\'shni kvartaldagi xavfni tekshirishga o\'tamiz.', dur: 4.5 },
            ]);
            this.completeMission(6.8, 'GAROVDAGI SHAXS', 'PROKUROR SOG\'-SALOMAT QUTQARILDI');
          },
        });
      }
    }
  }
}
