import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, getCanyonCenterX, makeBoxCollider } from '../engine/physics.js';
import { createMapHelpers } from '../level/mapBuilder.js';
import { AmmoCrateManager } from '../entities/ammoCrate.js';
import { Enemy } from '../ai/enemy.js';
import { sound } from '../audio/sound.js';

/**
 * 2-QISM: "CHASHMA PISTIRMASI" (Tonggi 05:30, Chashma daryosi darasi):
 *  - Iliq quyosh chiqishi nuri + tonggi moviy-kulrang tuman
 *  - Yaltiroq tog' daryosi (Chashma), yog'och ko'prik, tosh xarobalar va qoyadagi snayperlar (Scope Glint!)
 */
export class Mission2 {
  constructor({ scene, hud, particles, player, squad, input, checkpoints, onVictory }) {
    this.id = 2;
    this.title = '2-QISM: CHASHMA PISTIRMASI';
    this.loadoutType = 'standard';
    this.has3DBriefing = false;
    this.introLines = [
      'WALERON — QALQON: SARIOSIYO',
      '2-QISM: CHASHMA PISTIRMASI',
      '2000-yil, avgust. Chashma darasi, 05:30',
      'Maxsus guruh: "Burgut"',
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
    this.bridgeAmbushTriggered = false;
    this.elapsed = 0;
    this.victoryTimer = -1;

    this._setupTerrain();
    this._buildMap();
  }

  _setupTerrain() {
    setActiveTerrain({
      minZ: -255,
      maxZ: 22,
      centerX(z) {
        return Math.sin((z + 10) * 0.028) * 6.0;
      },
      halfWidth(z) {
        if (z < -185) return 17.0;
        return 14.5;
      },
      height(x, z) {
        const cx = Math.sin((z + 10) * 0.028) * 6.0;
        // Daryo o'zani (x ≈ cx + 3.5 da sayoz ariq)
        const streamDist = Math.abs(x - (cx + 3.2));
        const streamDip = z > -175 && z < -25 ? Math.max(0, 1 - streamDist / 2.8) * -0.55 : 0;
        let climb = 0;
        if (z < -180) {
          const t = Math.min(1, (-180 - z) / 55);
          climb = t * t * 7.5;
        }
        return climb + streamDip + Math.sin(x * 0.25 + z * 0.2) * 0.14;
      },
    });
  }

  _buildMap() {
    // 05:30 Tonggi osmon va iliq quyosh chiqishi nuri
    this.scene.background = new THREE.Color(0x2a3b4f);
    this.scene.fog = new THREE.FogExp2(0x3a4d63, 0.0105);

    const hemi = new THREE.HemisphereLight(0xffcfa3, 0x263547, 1.15);
    const sun = new THREE.DirectionalLight(0xffae66, 2.25);
    sun.position.set(65, 38, -140);
    sun.target.position.set(0, 2, -100);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -60; sc.right = 60; sc.top = 145; sc.bottom = -145; sc.near = 10; sc.far = 280;
    this.root.add(hemi, sun, sun.target);

    const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(14, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffcc88, fog: false }));
    sunDisc.position.set(110, 52, -260);
    this.root.add(sunDisc);

    this.map = createMapHelpers(this.root, this.colliders, {
      rockColor: 0x525862,
      cliffColor: 0x3f4652,
      leafColor: 0x284d32,
    });
    this.barrels = this.map.barrels;

    this.map.buildTerrainMesh({ width: 98, length: 295, zCenter: -120, groundColor: 0x454d42 });
    this.map.buildCanyonCliffs(22, -256, 7);

    // Yaltiroq Chashma tog' daryosi!
    const streamGeo = new THREE.PlaneGeometry(4.8, 155, 8, 48);
    streamGeo.rotateX(-Math.PI / 2);
    streamGeo.translate(0, 0, -100);
    const sp = streamGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const vz = sp.getZ(i);
      sp.setX(i, sp.getX(i) + getCanyonCenterX(vz) + 3.2);
      sp.setY(i, -0.18);
    }
    this.streamMat = new THREE.MeshStandardMaterial({
      color: 0x3b8ab8, roughness: 0.15, metalness: 0.75, transparent: true, opacity: 0.85,
    });
    const streamMesh = new THREE.Mesh(streamGeo, this.streamMat);
    this.root.add(streamMesh);

    // Zona 1: Yog'och ko'prik (z = -52) va tosh devorlar
    const bcx = getCanyonCenterX(-52) + 3.2;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.28, 3.4), this.map.mats.wood);
    bridge.position.set(bcx, 0.16, -52);
    bridge.receiveShadow = true;
    this.root.add(bridge);
    this.colliders.push(makeBoxCollider(bcx, 0.05, -52, 7.2, 0.4, 3.4, 'wood'));

    this.bridgeExplosionPos = new THREE.Vector3(bcx - 2.2, 0.6, -56);
    this.map.addBoulder(-4.5, -26, 1.8, 1.4, 1.7);
    this.map.addSandbagWall(bcx - 5.5, -42, 3.4, 0.15);
    this.map.addStoneWall(bcx - 2.5, -64, 4.2, 1.25, 0.7);
    this.map.addStoneWall(bcx + 3.5, -67, 4.0, 1.25, 0.7);
    this.map.addBarrel(bcx + 1.2, -65.5);
    this.ammoCrates.addCrate(getCanyonCenterX(-74) - 2.5, -74);

    // Zona 2: Snayper qoyalari va kechuv (z = -95 .. -165)
    this.map.addBoulder(getCanyonCenterX(-98) - 3.5, -98, 2.0, 1.5, 1.8);
    this.map.addSandbagWall(getCanyonCenterX(-112) - 2.2, -112, 3.6, 0.2);
    this.map.addBoulder(getCanyonCenterX(-128) + 1.5, -128, 2.2, 1.6, 2.0);
    this.map.addStoneWall(getCanyonCenterX(-142) - 3.0, -142, 3.8, 1.3, 0.75);
    // Baland snayper qoyasi supalari
    this.sniperLedge1 = { x: getCanyonCenterX(-136) - 11.5, y: 6.8, z: -136 };
    this.sniperLedge2 = { x: getCanyonCenterX(-154) + 11.8, y: 7.4, z: -154 };
    const lMesh1 = new THREE.Mesh(new THREE.DodecahedronGeometry(3.2, 0), this.map.mats.rock);
    lMesh1.position.set(this.sniperLedge1.x, 4.2, this.sniperLedge1.z);
    lMesh1.scale.set(1.4, 1.6, 1.3);
    const lMesh2 = lMesh1.clone();
    lMesh2.position.set(this.sniperLedge2.x, 4.6, this.sniperLedge2.z);
    this.root.add(lMesh1, lMesh2);
    this.ammoCrates.addCrate(getCanyonCenterX(-166) - 2.0, -166);

    // Zona 3: Tosh xaroba tayanch nuqtasi (z = -190 .. -242)
    const rx = getCanyonCenterX(-224);
    this.map.addSandbagWall(rx - 4.8, -198, 3.8, 0.2);
    this.map.addBoulder(rx + 4.2, -206, 2.2, 1.6, 1.9);
    this.map.addStoneWall(rx - 4.5, -220, 5.2, 2.4, 0.85);
    this.map.addStoneWall(rx + 4.5, -220, 5.2, 2.4, 0.85);
    this.map.addStoneWall(rx, -234, 12.5, 2.8, 0.9);
    this.map.addCrate(rx - 2.5, -227, 1.5, 1.2, 1.5);
    this.map.addBarrel(rx + 2.6, -222);
    this.map.addCampfire(rx, -229, 10);

    for (let z = -15; z >= -235; z -= 24) {
      const cx = getCanyonCenterX(z);
      this.map.addTree(cx - 11.5, z, 1.15);
      this.map.addTree(cx + 11.5, z - 8, 1.05);
    }
  }

  startFromSector(sector = 1) {
    this.clearEnemies();
    this.victoryTimer = -1;

    if (sector === 1) {
      this.zone = 1;
      this.bridgeAmbushTriggered = false;
      this.player.reset(new THREE.Vector3(0, 0, 14), 0);
      this.squad.deploy(this.player.pos);
      this.hud.setObjective("Ko'prikdan o'ting va pistirmani yorib o'ting", -54);
      this.hud.showRadio('Kapitan Temur', '"Tong otyapti. Dara tor, ehtiyot bo\'linglar — oldinda pistirma bo\'lishi mumkin."', 5.5);
    } else if (sector === 2) {
      this.zone = 2;
      this._spawnZone2();
    } else if (sector === 3) {
      this.zone = 3;
      this._spawnZone3();
    }
  }

  _triggerBridgeAmbush() {
    this.bridgeAmbushTriggered = true;
    this.particles.spawnExplosion(this.bridgeExplosionPos, 1.45);
    sound.explosion(this.bridgeExplosionPos);
    this.player.addShake(0.85);

    const bcx = getCanyonCenterX(-64) + 2.5;
    for (const d of [
      { x: bcx - 3.2, z: -65.5, ambush: true, variant: 0 },
      { x: bcx - 1.2, z: -67.0, ambush: true, variant: 1 },
      { x: bcx + 2.6, z: -68.5, ambush: true, variant: 2 },
      { x: bcx + 4.4, z: -66.0, ambush: true, variant: 0 },
    ]) {
      this.enemies.push(new Enemy(this.scene, d));
    }
    this.hud.showRadio('Sardor', '"Ko\'prik ortida dushman! Granata (Q) ishlating!"', 5.2);
  }

  _spawnZone2() {
    this.zone = 2;
    for (const d of [
      { x: this.sniperLedge1.x, y: this.sniperLedge1.y, z: this.sniperLedge1.z, role: 'sniper', fixedPos: true, ambush: true },
      { x: this.sniperLedge2.x, y: this.sniperLedge2.y, z: this.sniperLedge2.z, role: 'sniper', fixedPos: true, ambush: true },
      { x: getCanyonCenterX(-122) - 2.5, z: -122, patrolOffset: 2.2, variant: 1, ambush: true },
      { x: getCanyonCenterX(-138) + 1.8, z: -138, patrolOffset: 2.0, variant: 2, ambush: true },
      { x: getCanyonCenterX(-150) - 2.4, z: -150, patrolOffset: 0, variant: 0, ambush: true },
    ]) {
      this.enemies.push(new Enemy(this.scene, d));
    }
    this.hud.setObjective('Tepalikdagi snayper va pistirmachilarni yo\'q qiling', -140);
    this.hud.showRadio('Jasur', '"Tepada snayper bor! Boshni ko\'tarmang, panadan o\'ting!"', 5.5);
  }

  _spawnZone3() {
    this.zone = 3;
    const rx = getCanyonCenterX(-224);
    for (const d of [
      { x: rx - 4.2, z: -212, patrolOffset: 2.0, variant: 0 },
      { x: rx + 4.2, z: -214, patrolOffset: 2.0, variant: 1 },
      { x: rx - 3.5, z: -222, patrolOffset: 0, variant: 2 },
      { x: rx + 3.5, z: -223, patrolOffset: 0, variant: 0 },
      { x: rx, z: -230, patrolOffset: 2.4, variant: 1 },
    ]) {
      this.enemies.push(new Enemy(this.scene, d));
    }
    this.hud.setObjective('Dushman tayanch nuqtasini tozalang', -224);
    this.hud.showRadio('Kapitan Temur', '"Oldinda tosh tayanch nuqtasi! Hammasini tozalaymiz!"', 4.8);
  }

  aliveCount() {
    return this.enemies.filter((e) => e.alive).length;
  }

  onEnemyKilled(enemy, { headshot = false, byPlayer = true } = {}) {
    if (byPlayer && headshot) this.squad.onPlayerHeadshotKill();
    const alive = this.aliveCount();

    if (this.zone === 1 && this.bridgeAmbushTriggered && alive === 0) {
      this.squad.onZoneCleared();
      this.checkpoints.save({ sector: 2, player: this.player, squad: this.squad, hud: this.hud });
      this._spawnZone2();
    } else if (this.zone === 2 && alive === 0) {
      this.squad.onZoneCleared();
      this.checkpoints.save({ sector: 3, player: this.player, squad: this.squad, hud: this.hud });
      this._spawnZone3();
    } else if (this.zone === 3 && alive === 0) {
      this.zone = 4;
      this.hud.setObjective('Chashma darasi tozalandi!', -225);
      this.hud.showRadio('Komandir', '"Ajoyib! Chashma darasi tozalandi. Keyingi vazifa — tungi razvedka."', 5.8);
      this.victoryTimer = 4.0;
    }
  }

  onPlayerFired() {}
  getActiveCamera() { return this.player.camera; }

  update(dt, worldTime, enemyCallbacks) {
    this.elapsed += dt;
    this.map.updateCampfires(dt, worldTime, this.particles);

    if (this.zone === 1 && !this.bridgeAmbushTriggered && this.player.pos.z < -36) {
      this._triggerBridgeAmbush();
    }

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
        this.onVictory?.({ missionId: 2, title: '2-QISM BAJARILDI', timeSec: this.elapsed });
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
