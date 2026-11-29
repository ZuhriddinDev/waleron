import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, makeBoxCollider } from '../engine/physics.js';
import { createMapHelpers } from '../level/mapBuilder.js';
import { AmmoCrateManager } from '../entities/ammoCrate.js';
import { Enemy } from '../ai/enemy.js';
import { sound } from '../audio/sound.js';

/**
 * 3-QISM: "SUKUT (RAZVEDKA)" (Tungi 01:15, Tog' qishlog'i cheti):
 *  - Glushitelli AK-74 + Tungi ko'rish (NVG 'N'), Kapitan Temur va Sardor yashirin rejimda
 *  - Aylanuvchi kuzatuv minorasi projektori, shtab uyidan [E] bilan Maxfiy Xaritani olish va yashil signal mash'alasi
 */
export class Mission3 {
  constructor({ scene, hud, particles, player, squad, input, checkpoints, onVictory }) {
    this.id = 3;
    this.title = '3-QISM: SUKUT (RAZVEDKA)';
    this.loadoutType = 'stealth';
    this.has3DBriefing = false;
    this.introLines = [
      'WALERON — QALQON: SARIOSIYO',
      '3-QISM: SUKUT (RAZVEDKA)',
      '2000-yil, avgust. Qishloq cheti, 01:15',
      'Maxsus guruh: Kapitan Temur, Sardor va Burgut-1',
    ];

    this.scene = scene;
    this.hud = hud;
    this.particles = particles;
    this.player = player;
    this.squad = squad;
    this.input = input;
    this.checkpoints = checkpoints;
    this.onVictory = onVictory;

    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.colliders = [];
    this.enemies = [];
    this.ammoCrates = new AmmoCrateManager(scene);

    this.zone = 1;
    this.alarmTriggered = false;
    this.intelTaken = false;
    this.elapsed = 0;
    this.victoryTimer = -1;

    this._setupTerrain();
    this._buildMap();
  }

  _setupTerrain() {
    setActiveTerrain({
      minZ: -235,
      maxZ: 20,
      centerX() { return 0; },
      halfWidth() { return 19.5; },
      height(x, z) {
        if (z < -175) {
          const t = Math.min(1, (-175 - z) / 50);
          return t * t * 6.5;
        }
        return Math.sin(x * 0.2 + z * 0.15) * 0.08;
      },
    });
  }

  _buildMap() {
    // Zim-ziyo tun (01:15 AM) — NVG ('N') juda foydali!
    this.scene.background = new THREE.Color(0x03060a);
    this.scene.fog = new THREE.FogExp2(0x050910, 0.0175);

    const hemi = new THREE.HemisphereLight(0x1f2d42, 0x07090d, 0.42);
    const moon = new THREE.DirectionalLight(0x6280a8, 0.55);
    moon.position.set(-30, 65, -80);
    this.root.add(hemi, moon);

    this.map = createMapHelpers(this.root, this.colliders, {
      rockColor: 0x262b33,
      cliffColor: 0x1b2028,
      leafColor: 0x14261a,
    });
    this.barrels = this.map.barrels;

    this.map.buildTerrainMesh({ width: 96, length: 270, zCenter: -110, groundColor: 0x22262b, cliffRise: 2.1 });
    this.map.buildCanyonCliffs(20, -236, 7.5);

    const addLantern = (x, y, z) => {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.10, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffaa44 }));
      bulb.position.set(x, y, z);
      const pl = new THREE.PointLight(0xff9933, 4.2, 13);
      pl.position.set(x, y - 0.1, z);
      this.root.add(bulb, pl);
    };

    // Paxsa/tosh qishloq uylari va past devorlar
    const addVillageHouse = (hx, hz, w = 7, d = 6, openFront = false) => {
      const hy = getTerrainHeight(hx, hz);
      if (!openFront) {
        this.map.addStoneWall(hx, hz, w, 3.1, d, 'mudbrick');
      } else {
        // Eshikli Shtab uyi!
        this.map.addStoneWall(hx - w * 0.32, hz + d / 2, w * 0.36, 3.1, 0.6);
        this.map.addStoneWall(hx + w * 0.32, hz + d / 2, w * 0.36, 3.1, 0.6);
        this.map.addStoneWall(hx, hz - d / 2, w, 3.1, 0.6);
        this.map.addStoneWall(hx - w / 2, hz, 0.6, 3.1, d);
        this.map.addStoneWall(hx + w / 2, hz, 0.6, 3.1, d);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.35, d + 0.4), this.map.mats.wood);
        roof.position.set(hx, hy + 3.25, hz);
        this.root.add(roof);
      }
      addLantern(hx, hy + 2.3, hz + d / 2 + 0.35);
    };

    // Zona 1: Qishloq kirishi va aylanuvchi projektorli Kuzatuv Minorasi
    this.map.addStoneWall(-6.5, -20, 5.5, 1.15, 0.6);
    this.map.addStoneWall(6.5, -28, 5.5, 1.15, 0.6);
    addVillageHouse(-11.5, -42, 7, 6, false);
    addVillageHouse(11.5, -52, 7, 6, false);

    const towerTopY = this.map.addWatchtower(7.5, -36, 5.4);
    this.searchLight = new THREE.SpotLight(0xfff0c2, 55, 48, 0.36, 0.45);
    this.searchLight.position.set(7.5, towerTopY + 1.2, -36);
    this.searchTarget = new THREE.Object3D();
    this.searchTarget.position.set(0, 0, -28);
    this.searchLight.target = this.searchTarget;
    this.root.add(this.searchLight, this.searchTarget);

    this.ammoCrates.addCrate(-4.5, -66);

    // Zona 2: Markaziy hovli, yuk mashinasi va Shtab uyi (z = -85 .. -145)
    this.map.addStoneWall(-5.5, -88, 6.2, 1.2, 0.6);
    this.map.addStoneWall(5.5, -96, 6.2, 1.2, 0.6);
    addVillageHouse(-12.5, -108, 7.5, 6.5, false);

    // Dushman harbiy yuk mashinasi (protsedural Ural/KAMAZ)
    const truck = new THREE.Group();
    truck.position.set(8.5, 0, -108);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 2.4), this.map.mats.steel);
    cab.position.set(0, 1.4, 2.2);
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.5, 4.8), new THREE.MeshStandardMaterial({ color: 0x32422e, roughness: 0.85 }));
    cargo.position.set(0, 1.65, -1.5);
    truck.add(cab, cargo);
    this.root.add(truck);
    this.colliders.push(makeBoxCollider(8.5, 1.5, -108, 2.6, 2.8, 7.4, 'metal'));

    // Shtab Uyi (z = -126, ichida Maxfiy Xarita papkasi!)
    addVillageHouse(0, -126, 9.0, 7.6, true);
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.85, 1.1), this.map.mats.wood);
    table.position.set(0, 0.425, -126.5);
    this.intelFolder = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.06, 0.42),
      new THREE.MeshBasicMaterial({ color: 0x4ade80 })
    );
    this.intelFolder.position.set(0, 0.90, -126.5);
    this.intelLight = new THREE.PointLight(0x4ade80, 3.2, 6);
    this.intelLight.position.set(0, 1.4, -126.5);
    this.root.add(table, this.intelFolder, this.intelLight);
    this.intelPos = new THREE.Vector3(0, 0.8, -126.5);

    this.ammoCrates.addCrate(-6.2, -142);

    // Zona 3: Evakuatsiya qoyasi va Yashil tutun mash'alasi (z = -216)
    this.map.addStoneWall(-4.2, -168, 4.8, 1.2, 0.6);
    this.map.addBoulder(4.8, -184, 2.0, 1.5, 1.8);
    this.extractPos = new THREE.Vector3(0, getTerrainHeight(0, -216), -216);
    const flareStick = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.35, 6), new THREE.MeshBasicMaterial({ color: 0x22ff66 }));
    flareStick.position.copy(this.extractPos).y += 0.18;
    const flareLight = new THREE.PointLight(0x22ff66, 12, 22);
    flareLight.position.copy(this.extractPos).y += 0.9;
    this.root.add(flareStick, flareLight);
  }

  startFromSector(sector = 1, extra = {}) {
    this.clearEnemies();
    this.victoryTimer = -1;
    this.alarmTriggered = !!extra.alarm;
    this.intelTaken = !!extra.intelTaken;
    this.intelFolder.visible = !this.intelTaken;
    this.intelLight.intensity = this.intelTaken ? 0 : 3.2;

    if (sector === 1) {
      this.zone = 1;
      this.alarmTriggered = false;
      this.intelTaken = false;
      this.intelFolder.visible = true;
      this.intelLight.intensity = 3.2;
      this.player.reset(new THREE.Vector3(0, 0, 14), 0);
      this.squad.deploy(this.player.pos, { onlyTwoStealth: true });
      this._spawnZone1();
      this.hud.showRadio(
        'Kapitan Temur',
        '"Tungi ko\'rish moslamasini (N) yoqing. Qurollarda glushitel bor — shovqin ko\'tarmasdan razvedka qilamiz."',
        6.2
      );
    } else if (sector === 2) {
      this.zone = 2;
      this.squad.setStealthHoldFire(!this.alarmTriggered);
      this._spawnZone2();
    } else if (sector === 3) {
      this.zone = 3;
      this.squad.setStealthHoldFire(!this.alarmTriggered);
      this._spawnZone3();
    }
  }

  _spawnZone1() {
    for (const d of [
      { x: -3.5, z: -26, patrolOffset: 3.2, stealthGuard: true, yaw: 0 },
      { x: 3.8, z: -38, patrolOffset: 2.5, stealthGuard: true, yaw: 0.4 },
      { x: -2.0, z: -52, patrolOffset: 3.0, stealthGuard: true, yaw: -0.3 },
    ]) {
      this.enemies.push(new Enemy(this.scene, d));
    }
    this.hud.setObjective('Soqchilarni sezdirmasdan yo\'q qiling (0/3)', -40);
  }

  _spawnZone2() {
    this.zone = 2;
    for (const d of [
      { x: -4.5, z: -96, patrolOffset: 2.8, stealthGuard: !this.alarmTriggered, ambush: this.alarmTriggered },
      { x: 4.5, z: -105, patrolOffset: 2.4, stealthGuard: !this.alarmTriggered, ambush: this.alarmTriggered },
      { x: -3.2, z: -118, patrolOffset: 2.0, stealthGuard: !this.alarmTriggered, ambush: this.alarmTriggered },
      { x: 2.2, z: -125, patrolOffset: 0, stealthGuard: !this.alarmTriggered, ambush: this.alarmTriggered },
    ]) {
      this.enemies.push(new Enemy(this.scene, d));
    }
    this.hud.setObjective('Dushman shtabidan maxfiy xaritani oling (E)', -126.5);
  }

  _spawnZone3() {
    this.zone = 3;
    for (const d of [
      { x: -3.8, z: -165, patrolOffset: 2.8, stealthGuard: !this.alarmTriggered, ambush: this.alarmTriggered },
      { x: 3.8, z: -178, patrolOffset: 2.6, stealthGuard: !this.alarmTriggered, ambush: this.alarmTriggered },
      { x: -2.5, z: -195, patrolOffset: 2.2, stealthGuard: !this.alarmTriggered, ambush: this.alarmTriggered },
      { x: 2.0, z: -204, patrolOffset: 2.0, stealthGuard: !this.alarmTriggered, ambush: this.alarmTriggered },
    ]) {
      this.enemies.push(new Enemy(this.scene, d));
    }
    this.hud.setObjective('Evakuatsiya nuqtasiga (yashil tutunga) yetib boring', -216);
  }

  triggerAlarm() {
    if (this.alarmTriggered) return;
    this.alarmTriggered = true;
    this.squad.setStealthHoldFire(false);
    sound.alarmTriggered();
    this.hud.showToast('TREVOGA! (SHOVQIN KO\'TARILDI)');
    for (const e of this.enemies) e.forceCombat();
  }

  onPlayerFired(weapon) {
    // Glushitelli o'q faqat juda yaqin (7m) soqchilarni hushyor qiladi; oddiy o'q trevoga ko'taradi!
    if (!weapon.suppressed) {
      this.triggerAlarm();
    } else {
      this.squad.setStealthHoldFire(false);
    }
  }

  aliveCount() {
    return this.enemies.filter((e) => e.alive).length;
  }

  onEnemyKilled(enemy, { byPlayer = true } = {}) {
    if (byPlayer && !this.alarmTriggered && enemy.detection < 1) {
      this.player.stats.stealthKills++;
      this.hud.showToast("YASHIRIN YO'Q QILINDI");
    }

    const alive = this.aliveCount();
    if (this.zone === 1) {
      this.hud.setObjective(`Soqchilarni sezdirmasdan yo'q qiling (${Math.max(0, 3 - alive)}/3)`, -40);
      if (alive === 0) {
        this.checkpoints.save({
          sector: 2, player: this.player, squad: this.squad,
          extra: { alarm: this.alarmTriggered, intelTaken: false }, hud: this.hud,
        });
        this._spawnZone2();
      }
    }
  }

  getActiveCamera() { return this.player.camera; }

  update(dt, worldTime, enemyCallbacks) {
    this.elapsed += dt;

    // Aylanuvchi minora projektori
    const sweepX = Math.sin(worldTime * 0.75) * 11;
    const sweepZ = -26 + Math.cos(worldTime * 0.5) * 9;
    this.searchTarget.position.set(sweepX, 0, sweepZ);

    // Evakuatsiya yashil tutuni
    if (Math.random() < dt * 12) {
      this.particles.spawnOne({
        pos: this.extractPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.3, (Math.random() - 0.5) * 0.4)),
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.8, 1.8 + Math.random() * 1.2, (Math.random() - 0.5) * 0.8),
        life: 1.4,
        size: 0.32,
        grow: 2.2,
        grav: -0.6,
        color: 0x28e866,
      });
    }

    // Maxfiy xaritani [E] bilan olish tekshiruvi
    let promptShown = this.ammoCrates.update(dt, worldTime, this.player, this.input, this.hud);
    if (!this.intelTaken && this.zone === 2 && this.player.pos.distanceTo(this.intelPos) <= 2.8) {
      this.hud.setInteractPrompt('[E] — MAXFIY XARITANI OLISH');
      promptShown = true;
      if (this.input.wasPressed('KeyE')) {
        this.intelTaken = true;
        this.intelFolder.visible = false;
        this.intelLight.intensity = 0;
        sound.intelPickup();
        this.hud.showRadio('Sardor', '"Xarita qo\'limizda! Endi qishloqdan tezda chiqib ketamiz!"', 5.2);
        this.checkpoints.save({
          sector: 3, player: this.player, squad: this.squad,
          extra: { alarm: this.alarmTriggered, intelTaken: true }, hud: this.hud,
        });
        this._spawnZone3();
      }
    }
    if (!promptShown) this.hud.setInteractPrompt(null);

    // Evakuatsiya nuqtasiga yetib borish
    if (this.zone === 3 && this.intelTaken && this.victoryTimer < 0 && this.player.pos.distanceTo(this.extractPos) < 4.2) {
      this.zone = 4;
      this.hud.setObjective('Razvedka muvaffaqiyatli yakunlandi!', -216);
      this.hud.showRadio(
        'Komandir',
        '"A\'lo darajada! Razvedka ma\'lumotlari yetib keldi. Keyingi bosqich — Snayper Cho\'qqisi."',
        6.0
      );
      this.victoryTimer = 3.8;
    }

    const wrappedCallbacks = {
      ...enemyCallbacks,
      onStealthDetect: (enemyPos, level) => {
        this.hud.setStealthWarning(enemyPos, this.player, level);
      },
      onAlarmTriggered: () => this.triggerAlarm(),
    };

    for (const e of this.enemies) {
      e.update(dt, this.player, this.squad, this.colliders, this.particles, wrappedCallbacks);
    }
    this.squad.update(dt, this.player, this.enemies, this.colliders, (e) => {
      this.onEnemyKilled(e, { byPlayer: false });
    });

    if (this.victoryTimer > 0) {
      this.victoryTimer -= dt;
      if (this.victoryTimer <= 0) {
        this.victoryTimer = -1;
        const stealthRating = this.alarmTriggered ? 'OSHkOR JANG' : "MAXFIY (A'LO)";
        this.onVictory?.({
          missionId: 3,
          title: '3-QISM BAJARILDI',
          timeSec: this.elapsed,
          extraStatLabel: 'RAZVEDKA DARAJASI',
          extraStatValue: stealthRating,
        });
      }
    }
  }

  dispose() {
    this.clearEnemies();
    this.squad.dispose();
    this.ammoCrates.dispose();
    this.scene.remove(this.root);
  }

  clearEnemies() {
    for (const e of this.enemies) e.dispose();
    this.enemies = [];
  }
}
