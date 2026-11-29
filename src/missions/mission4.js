import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight } from '../engine/physics.js';
import { createMapHelpers } from '../level/mapBuilder.js';
import { pbr } from '../engine/pbr.js';
import { AmmoCrateManager } from '../entities/ammoCrate.js';
import { Enemy } from '../ai/enemy.js';

/**
 * 4-QISM: "SNAYPER CHO'QQISI" (Soat 11:00, Balandlik-2400 — 6 Sektorli kengaytirilgan ~15-20 daq missiya):
 *  - Qurollar: [1] SVD Dragunov (PSO-1 Zoom + Shift Nafasni ushlash) | [2] AK-74
 *  - 6 ta ketma-ket sektor (Zone-Based Spawning + 5 ta Avto-Checkpoint + O'q-dori qutilari):
 *    1) Tog' etagi posti (Otryad bilan)
 *    2) Cho'qqiga ko'tarilish (Kuzatuv minoralari)
 *    3) Vodiy kuzatuvi (Pastdagi "Burgut" guruhini 3 to'lqin pistirmadan himoya qilish!)
 *    4) Qarshi qoyadagi 4 ta dushman snayperi bilan duel (Scope Glint)
 *    5) Orqadan hujum (Yaqin masofa AK-74 + Q granata mudofaasi)
 *    6) Cho'qqi qarorgohini egallash (Otryad bilan yakuniy shturm)
 */
export class Mission4 {
  constructor({ scene, hud, particles, player, squad, input, checkpoints, onVictory }) {
    this.id = 4;
    this.title = "4-QISM: SNAYPER CHO'QQISI";
    this.loadoutType = 'sniper';
    this.has3DBriefing = false;
    this.introLines = [
      'WALERON — QALQON: SARIOSIYO',
      "4-QISM: SNAYPER CHO'QQISI",
      '2000-yil, avgust. Balandlik-2400, 11:00',
      'Qurol: SVD Dragunov (PSO-1) + AK-74',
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

    this.sector = 1;
    this.valleyWave = 0;
    this.elapsed = 0;
    this.victoryTimer = -1;

    this._setupTerrain();
    this._buildMap();
  }

  _setupTerrain() {
    // 480 metrlik keng tog' tizmasi: chap tomonda baland snayper qirrasi, o'ng tomonda chuqur vodiy yo'li!
    setActiveTerrain({
      minZ: -445,
      maxZ: 22,
      centerX(z) {
        if (z > -75) return 0;
        if (z > -310) return -8.0; // O'yinchi yuqori chap qirra bo'ylab yuradi
        return -4.0;
      },
      halfWidth(z) {
        if (z > -75) return 16.0;
        if (z > -310) return 11.5;
        return 18.0;
      },
      height(x, z) {
        // O'ng tomondagi chuqur vodiy (x > 6 bo'lsa vodiy yo'li y = 1.5m — "Burgut" guruhi u yerdan o'tadi!)
        if (z <= -135 && z >= -285 && x > 6.5 && x < 28) {
          return 1.5 + Math.sin(z * 0.15) * 0.2;
        }
        // Qarshi qoya (x >= 28 — 4-sektordagi dushman snayperlari uchun balandlik!)
        if (x >= 28) {
          return 18.0 + (x - 28) * 0.6;
        }
        // O'yinchi ko'tariladigan asosiy tog' tizmasi
        let ridgeH = 0;
        if (z < -65 && z >= -155) {
          const t = (-65 - z) / 90;
          ridgeH = t * t * (3 - 2 * t) * 15.0;
        } else if (z < -155 && z >= -320) {
          ridgeH = 15.0 + Math.sin((z + 155) * 0.04) * 1.2;
        } else if (z < -320) {
          const t = Math.min(1, (-320 - z) / 85);
          ridgeH = 15.0 + t * t * 9.5; // Cho'qqi qarorgohi y = 24.5m!
        }
        return ridgeH + Math.sin(x * 0.25 + z * 0.2) * 0.14;
      },
    });
  }

  _buildMap() {
    // Yorug' kunduzgi baland tog' havosi (11:00 AM)
    this.scene.background = new THREE.Color(0x6ea8dc);
    this.scene.fog = new THREE.FogExp2(0x8bbbe3, 0.0042);

    const hemi = new THREE.HemisphereLight(0xd9f0ff, 0x4b5748, 1.25);
    const sun = new THREE.DirectionalLight(0xfff6e0, 2.5);
    sun.position.set(80, 130, -180);
    sun.target.position.set(0, 10, -220);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -85; sc.right = 85; sc.top = 240; sc.bottom = -240; sc.near = 15; sc.far = 420;
    this.root.add(hemi, sun, sun.target);

    this.map = createMapHelpers(this.root, this.colliders, {
      rockColor: 0x67707a,
      cliffColor: 0x515963,
      leafColor: 0x2c5938,
    });
    this.barrels = this.map.barrels;

    // Keng relyef (qirra + pastki vodiy + qarshi qoya birgalikda ko'rinadi!)
    this.map.buildTerrainMesh({
      width: 120, length: 490, zCenter: -215, segX: 64, segZ: 210,
      groundColor: 0x5c6354, cliffRise: 0,
    });

    // Chap chegara qirrali qoyalari (uzoqdagi tog' ufqlarini buildTerrainMesh avtomatik qo'shadi!)
    let cIdx = 0;
    for (let z = 20; z >= -450; z -= 14) {
      cIdx++;
      const m = new THREE.Mesh(pbr.getRockGeometry(cIdx % 4, 2), this.map.mats.cliff);
      m.position.set(-26 - (Math.abs(z) % 4), getTerrainHeight(-12, z) + 9, z);
      m.scale.set(9.2, 16.5, 9.8);
      m.rotation.set(0.08, cIdx * 0.9, -0.05);
      m.castShadow = m.receiveShadow = true;
      this.root.add(m);
    }

    // ---- Sektor 1: Tog' etagi (z = -20 .. -68) ----
    this.map.addSandbagWall(-3.5, -24, 3.8, 0.15);
    this.map.addBoulder(4.5, -34, 2.0, 1.5, 1.8);
    this.map.addStoneWall(-4.2, -48, 4.6, 1.3, 0.7);
    this.map.addBarrel(2.8, -50);
    this.ammoCrates.addCrate(-1.5, -62);

    // ---- Sektor 2: Qirraga chiqish va Kuzatuv minoralari (z = -75 .. -158) ----
    this.map.addBoulder(-11.5, -92, 2.0, 1.5, 1.8);
    this.tower1Y = this.map.addWatchtower(-5.5, -112, 4.8);
    this.map.addSandbagWall(-9.5, -128, 3.4, 0.2);
    this.tower2Y = this.map.addWatchtower(-6.0, -148, 5.0);
    this.ammoCrates.addCrate(-9.5, -162);

    // ---- Sektor 3 & 4: Snayper kuzatuv nuqtasi + Pastdagi Vodiy va Ko'prik (z = -165 .. -275) ----
    // O'yinchi snayper pozitsiyasi (cheti qum qoplari bilan o'ralgan, o'ngdagi vodiy kaftdek ko'rinadi!)
    this.map.addSandbagWall(-2.5, -182, 4.2, Math.PI / 2);
    this.map.addSandbagWall(-2.5, -206, 4.2, Math.PI / 2);
    this.map.addSandbagWall(-2.5, -234, 4.2, Math.PI / 2);
    this.ammoCrates.addCrate(-7.5, -212);

    // Pastki vodiydagi ko'prik va tosh xarobalar (x = 14 .. 22)
    this.map.addStoneWall(15.5, -195, 4.5, 1.4, 0.8);
    this.map.addStoneWall(19.5, -222, 4.8, 1.4, 0.8);
    this.map.addBarrel(17.5, -220);
    const vBridge = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.35, 8.0), this.map.mats.wood);
    vBridge.position.set(17.0, 1.7, -256);
    this.root.add(vBridge);

    // Qarshi qoyadagi snayper marralari (x = 34 .. 38)
    for (const sz of [-190, -212, -236, -258]) {
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 5), this.map.mats.rock);
      ledge.position.set(34, 18.5, sz);
      this.root.add(ledge);
    }

    // ---- Sektor 5 & 6: Cho'qqiga yakuniy chiqish va Bunker (z = -290 .. -425) ----
    this.map.addBoulder(-10.5, -295, 2.2, 1.6, 2.0);
    this.map.addSandbagWall(-6.5, -312, 3.8, -0.2);
    this.ammoCrates.addCrate(-6.0, -325);

    this.map.addSandbagWall(-8.5, -356, 4.0, 0.15);
    this.map.addBoulder(1.5, -372, 2.2, 1.7, 2.0);
    this.map.addSandbagWall(-9.0, -396, 4.4, 0.1);
    this.map.addSandbagWall(1.5, -396, 4.4, -0.1);
    this.map.addBarrel(-2.0, -395);
    this.map.addBunker(-4.0, -414);
  }

  startFromSector(sector = 1) {
    this.clearEnemies();
    this.victoryTimer = -1;
    this.squad.setCustomAdvanceTargets(null);

    if (sector === 1) {
      this.sector = 1;
      this.player.reset(new THREE.Vector3(0, 0, 14), 0);
      this.squad.deploy(this.player.pos);
      this._spawnSector1();
      this.hud.showRadio(
        'Kapitan Temur',
        '"Biz pastki daradan o\'tamiz. Sen SVD bilan tepalikka chiqib, yo\'limizni ochib tur!"',
        6.0
      );
    } else if (sector === 2) {
      this._enterSector2();
    } else if (sector === 3) {
      this._enterSector3();
    } else if (sector === 4) {
      this._enterSector4();
    } else if (sector === 5) {
      this._enterSector5();
    } else if (sector === 6) {
      this._enterSector6();
    }
  }

  _spawnList(defs) {
    for (const d of defs) this.enemies.push(new Enemy(this.scene, d));
  }

  _spawnSector1() {
    this.sector = 1;
    this._spawnList([
      { x: -3.2, z: -38, patrolOffset: 2.5, variant: 0 },
      { x: 3.5, z: -42, patrolOffset: 2.2, variant: 1 },
      { x: -4.0, z: -49, patrolOffset: 0, variant: 2 },
      { x: 2.2, z: -52, patrolOffset: 2.4, variant: 0 },
      { x: -1.8, z: -58, patrolOffset: 2.0, variant: 1 },
      { x: 4.0, z: -60, patrolOffset: 0, variant: 2 },
    ]);
    this.hud.setObjective('Tog\' etagidagi postni tozalang (1/6)', -50);
  }

  _enterSector2() {
    this.sector = 2;
    // Otryad vodiy yo'liga tushib ketadi, o'yinchi yolg'iz snayper qirrasiga ko'tariladi!
    this.squad.setCustomAdvanceTargets([
      new THREE.Vector3(15, 1.5, -165),
      new THREE.Vector3(17.5, 1.5, -168),
      new THREE.Vector3(16, 1.5, -172),
    ]);
    this._spawnList([
      { x: -9.5, z: -96, patrolOffset: 2.0, variant: 0 },
      { x: -5.5, y: this.tower1Y, z: -112, role: 'sniper', fixedPos: true, ambush: true },
      { x: -11.0, z: -122, patrolOffset: 2.2, variant: 1 },
      { x: -6.5, z: -134, patrolOffset: 1.8, variant: 2 },
      { x: -6.0, y: this.tower2Y, z: -148, role: 'sniper', fixedPos: true, ambush: true },
      { x: -10.0, z: -154, patrolOffset: 2.0, variant: 0 },
    ]);
    this.hud.setObjective('Kuzatuv cho\'qqisiga chiqing (2/6)', -158);
    this.hud.showRadio('Kapitan Temur', '"Biz vodiy yo\'liga tushyapmiz. Minoralardagi merganlarni SVD bilan ol!"', 5.5);
  }

  _enterSector3() {
    this.sector = 3;
    this.valleyWave = 1;
    this._spawnValleyWave(1);
    this.hud.setObjective('Pastdagi "Burgut" guruhini himoya qiling (3/6)', -210);
    this.hud.showRadio('Sardor', '"Oldinda pulemyotchi! Tepadan yordam ber!"', 5.2);
  }

  _spawnValleyWave(wave) {
    if (wave === 1) {
      this.squad.setCustomAdvanceTargets([
        new THREE.Vector3(15.5, 1.5, -186),
        new THREE.Vector3(18.0, 1.5, -188),
        new THREE.Vector3(16.5, 1.5, -191),
      ]);
      this._spawnList([
        { x: 14.5, y: 1.5, z: -198, ambush: true, fixedPos: true, variant: 0 },
        { x: 17.5, y: 1.5, z: -202, ambush: true, fixedPos: true, variant: 1 },
        { x: 20.5, y: 1.5, z: -200, ambush: true, fixedPos: true, variant: 2 },
        { x: 16.0, y: 1.5, z: -206, ambush: true, fixedPos: true, variant: 0 },
      ]);
    } else if (wave === 2) {
      this.squad.setCustomAdvanceTargets([
        new THREE.Vector3(15.5, 1.5, -214),
        new THREE.Vector3(18.5, 1.5, -216),
        new THREE.Vector3(17.0, 1.5, -219),
      ]);
      this._spawnList([
        { x: 15.0, y: 1.5, z: -226, ambush: true, fixedPos: true, variant: 1 },
        { x: 18.5, y: 1.5, z: -228, ambush: true, fixedPos: true, variant: 2 },
        { x: 21.0, y: 1.5, z: -231, ambush: true, fixedPos: true, variant: 0 },
        { x: 16.5, y: 1.5, z: -234, ambush: true, fixedPos: true, variant: 1 },
      ]);
      this.hud.showRadio('Jasur', '"Ikkinchi marra ochildi! Qoyadan nishonga ol!"', 4.5);
    } else if (wave === 3) {
      this.squad.setCustomAdvanceTargets([
        new THREE.Vector3(15.5, 1.5, -246),
        new THREE.Vector3(18.5, 1.5, -248),
        new THREE.Vector3(17.0, 1.5, -251),
      ]);
      this._spawnList([
        { x: 14.5, y: 1.5, z: -260, ambush: true, fixedPos: true, variant: 2 },
        { x: 17.0, y: 1.5, z: -263, ambush: true, fixedPos: true, variant: 0 },
        { x: 19.5, y: 1.5, z: -262, ambush: true, fixedPos: true, variant: 1 },
        { x: 16.5, y: 1.5, z: -267, ambush: true, fixedPos: true, variant: 2 },
      ]);
    }
  }

  _enterSector4() {
    this.sector = 4;
    // Qarshi qoyada 4 ta dushman snayperi (yorqin Scope Glint bilan!)
    this._spawnList([
      { x: 33.5, y: 20.1, z: -190, role: 'sniper', fixedPos: true, ambush: true },
      { x: 34.0, y: 20.1, z: -212, role: 'sniper', fixedPos: true, ambush: true },
      { x: 33.5, y: 20.1, z: -236, role: 'sniper', fixedPos: true, ambush: true },
      { x: 34.0, y: 20.1, z: -258, role: 'sniper', fixedPos: true, ambush: true },
    ]);
    this.hud.setObjective('Qarshi qoyadagi dushman snayperlarini yo\'q qiling (4/6)', -224);
    this.hud.showRadio('Kapitan Temur', '"Qarshi qoyada snayperlar! Yaltirashiga qarab birma-bir oling!"', 5.8);
  }

  _enterSector5() {
    this.sector = 5;
    // Yaqin masofali hujum (AK-74 va Granata uchun!)
    const pz = Math.min(-240, this.player.pos.z);
    this._spawnList([
      { x: -9.5, z: pz - 32, ambush: true, patrolOffset: 2.0, variant: 0 },
      { x: -6.0, z: pz - 36, ambush: true, patrolOffset: 2.0, variant: 1 },
      { x: -10.5, z: pz - 42, ambush: true, patrolOffset: 1.8, variant: 2 },
      { x: -5.5, z: pz - 46, ambush: true, patrolOffset: 2.2, variant: 0 },
      { x: -8.0, z: pz - 52, ambush: true, patrolOffset: 2.0, variant: 1 },
      { x: -11.0, z: pz - 56, ambush: true, patrolOffset: 0, variant: 2 },
      { x: -6.5, z: pz - 60, ambush: true, patrolOffset: 2.0, variant: 0 },
      { x: -8.5, z: pz - 64, ambush: true, patrolOffset: 1.5, variant: 1 },
    ]);
    this.hud.setObjective('Tepalikka chiqayotgan hujumni qaytaring (5/6)', pz - 48);
    this.hud.showRadio('Jasur', '"Orqangdan va yo\'lakdan chiqishyapti! Avtomatga (2) o\'t, biz yordamga kelyapmiz!"', 6.0);
  }

  _enterSector6() {
    this.sector = 6;
    // "Burgut" guruhi o'yinchiga qayta qo'shiladi!
    this.squad.setCustomAdvanceTargets(null);
    this.squad.restorePositions([
      { x: this.player.pos.x - 2.2, y: this.player.pos.y, z: this.player.pos.z - 3 },
      { x: this.player.pos.x + 2.2, y: this.player.pos.y, z: this.player.pos.z - 3 },
      { x: this.player.pos.x, y: this.player.pos.y, z: this.player.pos.z + 2.5 },
    ]);

    this._spawnList([
      { x: -8.5, z: -362, patrolOffset: 2.2, variant: 0 },
      { x: 1.0, z: -368, patrolOffset: 2.2, variant: 1 },
      { x: -6.5, z: -382, patrolOffset: 2.0, variant: 2 },
      { x: -1.5, z: -386, patrolOffset: 2.0, variant: 0 },
      { x: -9.0, z: -400, patrolOffset: 1.8, variant: 1 },
      { x: 1.5, z: -400, patrolOffset: 1.8, variant: 2 },
      { x: -6.5, z: -410, patrolOffset: 0, variant: 0 },
      { x: -1.5, z: -410, patrolOffset: 0, variant: 1 },
      { x: -4.0, y: getTerrainHeight(-4, -414) + 3.6, z: -414, role: 'sniper', fixedPos: true, ambush: true },
    ]);
    this.hud.setObjective("Cho'qqidagi dushman qarorgohini egallang (6/6)", -412);
    this.hud.showRadio('Kapitan Temur', '"Burgut guruhi sen bilan! Cho\'qqidagi qarorgohga birga shturm qilamiz!"', 5.5);
  }

  aliveCount() {
    return this.enemies.filter((e) => e.alive).length;
  }

  onEnemyKilled(enemy, { headshot = false, byPlayer = true } = {}) {
    if (byPlayer && headshot) this.squad.onPlayerHeadshotKill();
    const alive = this.aliveCount();
    if (alive > 0) return;

    if (this.sector === 1) {
      this.checkpoints.save({ sector: 2, player: this.player, squad: this.squad, hud: this.hud });
      this._enterSector2();
    } else if (this.sector === 2) {
      this.checkpoints.save({ sector: 3, player: this.player, squad: this.squad, hud: this.hud });
      this._enterSector3();
    } else if (this.sector === 3) {
      if (this.valleyWave < 3) {
        this.valleyWave++;
        this._spawnValleyWave(this.valleyWave);
      } else {
        this.checkpoints.save({ sector: 4, player: this.player, squad: this.squad, hud: this.hud });
        this._enterSector4();
      }
    } else if (this.sector === 4) {
      this.checkpoints.save({ sector: 5, player: this.player, squad: this.squad, hud: this.hud });
      this._enterSector5();
    } else if (this.sector === 5) {
      this.checkpoints.save({ sector: 6, player: this.player, squad: this.squad, hud: this.hud });
      this._enterSector6();
    } else if (this.sector === 6) {
      this.sector = 7;
      this.hud.setObjective("Cho'qqi to'liq egallandi!", -414);
      this.hud.showRadio(
        'Komandir',
        '"Cho\'qqi bizniki! Ajoyib snayperlik ishi. Keyingi nishon — Aloqa Tuguni."',
        6.0
      );
      this.victoryTimer = 4.2;
    }
  }

  onPlayerFired() {}
  getActiveCamera() { return this.player.camera; }

  update(dt, worldTime, enemyCallbacks) {
    this.elapsed += dt;

    const nearAmmo = this.ammoCrates.update(dt, worldTime, this.player, this.input, this.hud);
    if (!nearAmmo) this.hud.setInteractPrompt(null);

    for (const e of this.enemies) {
      e.update(dt, this.player, this.squad, this.colliders, this.particles, enemyCallbacks);
    }
    this.squad.update(dt, this.player, this.enemies, this.colliders, (e) => {
      this.onEnemyKilled(e, { headshot: false, byPlayer: false });
    });

    if (this.victoryTimer > 0) {
      this.victoryTimer -= dt;
      if (this.victoryTimer <= 0) {
        this.victoryTimer = -1;
        this.onVictory?.({ missionId: 4, title: '4-QISM BAJARILDI', timeSec: this.elapsed });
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
