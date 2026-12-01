import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, getCanyonCenterX, makeBoxCollider } from '../engine/physics.js';
import { createMapHelpers } from '../level/mapBuilder.js';
import { AmmoCrateManager } from '../entities/ammoCrate.js';
import { Mi24AirStrike } from '../entities/helicopter.js';
import { buildAnatomicalSoldier, updateSoldierAnimation } from '../entities/characterRig.js';
import { Enemy } from '../ai/enemy.js';
import { sound } from '../audio/sound.js';

/**
 * 1-QISM: "SHTAB VA TUNGI DARA" (To'liq 4 bosqichli sinematik missiya):
 *  - Stage 0: Dala Shtabi Chodiri (3D topografik tog' maketi + 3 ta miltillovchi qizil LED + [SPACE] Mi-8 parvozi)
 *  - Stage 1: Gulxanli kuzatuv posti (3 dushman)
 *  - Stage 2: Tor dara pistirmasi + Skriptlangan Mi-24 raketa zarbasi!
 *  - Stage 3: Tepalikdagi aloqa bunkeri va radio minora (5 dushman)
 */
export class Mission1 {
  constructor({ scene, hud, ui, particles, player, squad, input, checkpoints, onVictory }) {
    this.id = 1;
    this.title = '1-QISM: SHTAB VA TUNGI DARA';
    this.loadoutType = 'standard';
    this.has3DBriefing = true;

    this.scene = scene;
    this.hud = hud;
    this.ui = ui;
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
    this.mi24 = new Mi24AirStrike(scene, particles);

    this.stage = 0; // 0 = Briefing Tent, 1 = Outpost, 2 = Gorge Ambush, 3 = Bunker, 4 = Victory
    this.elapsed = 0;
    this.ambushTime = 0;
    this.mi24Called = false;
    this.victoryTimer = -1;
    this.inBriefing = false;
    this.briefingMarkers = [];

    this._setupTerrain();
    this._buildMap();
    this._buildBriefingTent();
  }

  _setupTerrain() {
    setActiveTerrain({
      minZ: -242,
      maxZ: 22,
      centerX(z) {
        if (z > -20) return 0;
        return Math.sin((z + 20) * 0.032) * 5.5 + Math.sin((z + 20) * 0.075) * 2.2;
      },
      halfWidth(z) {
        if (z > -72 && z < -15) return 15.5;
        if (z <= -72 && z > -152) return 11.2;
        if (z <= -210) return 18.0;
        return 13.0;
      },
      height(x, z) {
        let h = 0;
        if (z < -150) {
          const t = Math.min(1, (-150 - z) / 62);
          h = t * t * (3 - 2 * t) * 13.5;
        }
        const edge = Math.min(1, Math.abs(x) / 14);
        const bumps = (Math.sin(x * 0.28 + z * 0.17) * 0.18 + Math.cos(x * 0.5 - z * 0.31) * 0.1) * (0.25 + edge * 0.75);
        return h + bumps;
      },
    });
  }

  _buildMap() {
    this.scene.background = new THREE.Color(0x070e18);
    this.scene.fog = new THREE.FogExp2(0x0a1422, 0.0125);

    const hemi = new THREE.HemisphereLight(0x4a6b96, 0x111722, 0.92);
    const moonLight = new THREE.DirectionalLight(0x9ec2f0, 1.55);
    moonLight.position.set(-45, 78, -60);
    moonLight.target.position.set(0, 4, -110);
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(2048, 2048);
    const sc = moonLight.shadow.camera;
    sc.left = -55; sc.right = 55; sc.top = 140; sc.bottom = -140; sc.near = 10; sc.far = 260;
    this.root.add(hemi, moonLight, moonLight.target);

    // Yulduzlar va Oy
    const starPos = new Float32Array(800 * 3);
    for (let i = 0; i < 800; i++) {
      const th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * 0.85 + 0.12);
      starPos[i * 3] = Math.sin(ph) * Math.cos(th) * 285;
      starPos[i * 3 + 1] = Math.cos(ph) * 285;
      starPos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * 285 - 100;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.root.add(new THREE.Points(sGeo, new THREE.PointsMaterial({ color: 0xdbeaff, size: 0.9, fog: false })));
    const moon = new THREE.Mesh(new THREE.SphereGeometry(9, 16, 16), new THREE.MeshBasicMaterial({ color: 0xeaf4ff, fog: false }));
    moon.position.set(-95, 135, -240);
    this.root.add(moon);

    this.map = createMapHelpers(this.root, this.colliders);
    this.barrels = this.map.barrels;
    this.map.buildTerrainMesh({ width: 92, length: 280, zCenter: -112, groundColor: 0x2c323b });
    this.map.buildCanyonCliffs(24, -246, 6.5);

    // Zona 1: Kuzatuv posti
    this.map.addBoulder(-4.5, 6, 1.6, 1.3, 1.5);
    this.map.addBoulder(5.2, -4, 1.9, 1.5, 1.7);
    this.map.addSandbagWall(-3.8, -22, 3.6, 0.15);
    this.map.addCampfire(1.2, -42);
    this.map.addCrate(-2.4, -40, 1.4, 1.15, 1.4, 0.2);
    this.map.addSandbagWall(4.2, -45, 3.6, -0.35);
    this.map.addBarrel(5.5, -43.5);
    this.map.addBoulder(-7.5, -52, 2.2, 1.8, 2.0);
    this.ammoCrates.addCrate(-1.5, -57);
    for (const [tx, tz] of [[-11, -32], [11.5, -36], [-10.5, -58], [10.2, -62]]) this.map.addTree(tx, tz, 1.15);

    // Zona 2: Tor dara pistirmasi
    this.map.addSandbagWall(3.2, -85, 3.2, -0.2);
    this.map.addBoulder(-4.2, -92, 1.9, 1.4, 1.8);
    this.ambushExplosionPos = new THREE.Vector3(getCanyonCenterX(-99) + 2.5, getTerrainHeight(2, -99) + 1.2, -99);
    this.map.addBoulder(getCanyonCenterX(-106) - 4.2, -106, 2.1, 1.5, 1.9);
    this.map.addBoulder(getCanyonCenterX(-116) + 4.0, -116, 2.0, 1.5, 1.8);
    this.map.addSandbagWall(getCanyonCenterX(-126) - 2.8, -126, 3.4, 0.2);
    this.map.addBarrel(getCanyonCenterX(-125) - 1.2, -125);
    this.map.addBoulder(getCanyonCenterX(-140) - 3.5, -140, 2.2, 1.7, 2.0);
    this.ammoCrates.addCrate(getCanyonCenterX(-146) + 1.5, -146);

    // Zona 3: Tepalikdagi Aloqa Bunkeri va Minora
    this.map.addSandbagWall(getCanyonCenterX(-166) + 3.2, -166, 3.4, -0.25);
    this.map.addBoulder(getCanyonCenterX(-178) - 3.8, -178, 2.1, 1.6, 1.9);
    this.map.addSandbagWall(getCanyonCenterX(-192) - 2.6, -192, 3.6, 0.2);
    this.ammoCrates.addCrate(getCanyonCenterX(-198) + 2.2, -198);

    const bx = getCanyonCenterX(-224);
    this.map.addSandbagWall(bx - 5.2, -214, 4.2, 0.12);
    this.map.addSandbagWall(bx + 5.2, -214, 4.2, -0.12);
    this.map.addBarrel(bx + 2.8, -213.5);
    this.map.addCampfire(bx + 7.2, -219);
    const by = this.map.addBunker(bx, -225.5);

    // Aloqa minorasi + miltillovchi qizil mayoq
    const tower = new THREE.Group();
    const tx = bx - 9.2, tz = -231, ty = getTerrainHeight(tx, tz);
    tower.position.set(tx, ty, tz);
    for (const [ox, oz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.18, 17, 6), this.map.mats.steel);
      leg.position.set(ox * 0.7, 8.5, oz * 0.7);
      tower.add(leg);
    }
    this.towerBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2a2a, fog: false }));
    this.towerBeacon.position.y = 18.2;
    tower.add(this.towerBeacon);
    this.root.add(tower);
  }

  /** Stage 0: Dala Shtabi Chodiri va 3D Topografik Tog' Maketi (y = 80m balandda ajratilgan xona) */
  _buildBriefingTent() {
    this.tentGroup = new THREE.Group();
    this.tentGroup.position.set(0, 80, 0);
    this.root.add(this.tentGroup);

    const canvasMat = new THREE.MeshStandardMaterial({ color: 0x263324, roughness: 0.95, side: THREE.BackSide });
    const tentRoom = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.6, 7.2), canvasMat);
    tentRoom.position.y = 1.8;
    this.tentGroup.add(tentRoom);

    // Taktik stol
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x4d3622, roughness: 0.85 });
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 1.6), woodMat);
    table.position.set(0, 0.92, 0);
    this.tentGroup.add(table);

    // Stol ustidagi 3D topografik Sariosiyo tog' darasi maketi!
    const maketGeo = new THREE.PlaneGeometry(2.2, 1.25, 28, 18);
    maketGeo.rotateX(-Math.PI / 2);
    const mp = maketGeo.attributes.position;
    for (let i = 0; i < mp.count; i++) {
      const mx = mp.getX(i), mz = mp.getZ(i);
      const ridge = Math.abs(mz) * 0.42 + Math.max(0, -mx * 0.14);
      const noise = Math.sin(mx * 5) * Math.cos(mz * 6) * 0.05;
      mp.setY(i, Math.max(0.01, ridge + noise));
    }
    maketGeo.computeVertexNormals();
    const maket = new THREE.Mesh(
      maketGeo,
      new THREE.MeshStandardMaterial({ color: 0x355e3b, roughness: 0.75, flatShading: true })
    );
    maket.position.set(0, 0.99, 0);
    this.tentGroup.add(maket);

    // 3 ta miltillovchi qizil LED nishon nuqtasi (Kuzatuv posti, Tor dara, Bunker)
    this.briefingMarkers = [];
    for (const [lx, ly, lz] of [[0.65, 1.06, 0.05], [0.0, 1.10, -0.05], [-0.75, 1.22, 0.02]]) {
      const led = new THREE.Mesh(
        new THREE.SphereGeometry(0.036, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xff2828 })
      );
      led.position.set(lx, ly, lz);
      const pt = new THREE.PointLight(0xff2828, 0.8, 1.2);
      pt.position.copy(led.position);
      this.tentGroup.add(led, pt);
      this.briefingMarkers.push({ led, pt });
    }

    // Chodir shiftidagi xira sariq harbiy chiroq + Sariosiyo Komandiri va Razvedkachisi (real GLB!)
    const lamp = new THREE.PointLight(0xffcf87, 7.5, 11);
    lamp.position.set(0, 3.1, 0.3);
    this.tentGroup.add(lamp);

    this.tentActors = [];
    for (const [ax, az, ayaw, role, wep, varIdx] of [
      [0, -1.25, 0, 'ally_leader', null, 0],
      [-1.45, -0.35, 1.15, 'ally_recon', 'svd', 1],
      [1.45, -0.35, -1.15, 'ally_assault', 'ak74', 2],
    ]) {
      const actor = buildAnatomicalSoldier({ role, weaponId: wep, variant: varIdx, cacheKey: `classic_m1_tent_${role}` });
      actor.position.set(ax, 0, az);
      actor.rotation.y = ayaw;
      this.tentGroup.add(actor);
      updateSoldierAnimation(actor.userData, { dt: 0.016, speed: 0, talking: role === 'ally_leader', idleSeed: varIdx });
      this.tentActors.push({ mesh: actor, isCmd: role === 'ally_leader', seed: varIdx });
    }

    this.briefingCamera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.05, 40);
  }

  /** Stage 0: Interaktiv 3D Shtab Brifingi */
  beginWithBriefing(onDeployReady) {
    this.inBriefing = true;
    this.stage = 0;
    this.hud.show(false);

    this.ui.showBriefingOverlay({
      lines: [
        '1-QISM: SHTAB VA TUNGI DARA',
        '2000-yil, avgust. Surxondaryo, Sariosiyo tumani',
      ],
      onLaunchPressed: () => {
        if (!this.inBriefing) return;
        this.inBriefing = false;
        sound.playHeliTransition(2.5);
        this.ui.playBlackFadeTransition(2500, () => {
          this.tentGroup.visible = false;
          this.startFromSector(1);
          onDeployReady?.();
        });
      },
    });

    this.hud.show(true);
    this.hud.setMinimalRadioOnly(true);
    this.hud.showRadio(
      'Komandir',
      '"Biz o\'z zaminimizdamiz. Oldindagi darada dushman kuzatuv posti bor — birontasi qo\'limizdan chiqib ketmasin!"',
      4.5
    );
    this._bTimer = setTimeout(() => {
      if (this.inBriefing) {
        this.hud.showRadio('Komandir', '"Mi-8 vertolyoti tayyor. Operatsiyani boshlang!"', 6.0);
      }
    }, 4600);
  }

  startFromSector(sector = 1) {
    clearTimeout(this._bTimer);
    this.inBriefing = false;
    this.tentGroup.visible = false;
    this.hud.setMinimalRadioOnly(false);
    this.clearEnemies();
    this.mi24.dispose();
    this.mi24Called = false;
    this.victoryTimer = -1;

    if (sector === 1) {
      this.stage = 1;
      this.player.reset(new THREE.Vector3(0, 0, 16), 0);
      this.squad.deploy(this.player.pos);
      this._spawnEnemies([
        { x: 1.5, z: -39, patrolOffset: 2.8, variant: 0 },
        { x: -3.2, z: -44, patrolOffset: 0, variant: 1 },
        { x: 4.0, z: -48, patrolOffset: 2.2, variant: 2 },
      ]);
      this._refreshObjective();
      this.hud.showRadio('Kapitan Temur', '"Burgut guruhi, qurollar shay! Kuzatuv postini tozalaymiz."', 5.0);
    } else if (sector === 2) {
      this.stage = 2;
      this._triggerAmbush(true);
    } else if (sector === 3) {
      this.stage = 3;
      this._spawnZone3();
    }
  }

  _spawnEnemies(list) {
    for (const d of list) this.enemies.push(new Enemy(this.scene, d));
  }

  aliveCount() {
    return this.enemies.filter((e) => e.alive).length;
  }

  _refreshObjective() {
    const alive = this.aliveCount();
    if (this.stage === 1) {
      this.hud.setObjective(`Kuzatuv postini tozalang (${Math.max(0, 3 - alive)}/3)`, -43);
    } else if (this.stage === 1.5) {
      this.hud.setObjective("Tor dara bo'ylab oldinga harakatlaning", -82);
    } else if (this.stage === 2) {
      this.hud.setObjective(`Pistirmani yo'q qiling (${Math.max(0, 4 - alive)}/4)`, -120);
    } else if (this.stage === 3) {
      this.hud.setObjective('Tepalikdagi aloqa nuqtasini egallang', -222);
    } else if (this.stage === 4) {
      this.hud.setObjective('1-qism muvaffaqiyatli bajarildi!', -225);
    }
  }

  _triggerAmbush(fromCheckpoint = false) {
    this.stage = 2;
    this.ambushTime = 0;
    this.mi24Called = false;

    if (!fromCheckpoint) {
      this.particles.spawnExplosion(this.ambushExplosionPos, 1.6);
      sound.explosion(this.ambushExplosionPos);
      this.player.addShake(0.95);
    }

    const c1 = getCanyonCenterX(-106), c2 = getCanyonCenterX(-116);
    const c3 = getCanyonCenterX(-127), c4 = getCanyonCenterX(-138);
    this._spawnEnemies([
      { x: c1 - 2.6, z: -107, variant: 1, ambush: true },
      { x: c2 + 2.8, z: -117, variant: 0, ambush: true },
      { x: c3 - 2.2, z: -127, variant: 2, ambush: true },
      { x: c4 + 1.8, z: -138, variant: 1, ambush: true },
    ]);

    this._refreshObjective();
    this.hud.showRadio('Burgut-2', '"Pistirma! Tepalikdan o\'t ochishyapti, panaga o\'t!"', 4.2);
  }

  _callMi24Support() {
    if (this.mi24Called) return;
    this.mi24Called = true;
    this.hud.showRadio('Burgut-1', '"Markaz, havo yordami kerak!"', 2.4);
    setTimeout(() => {
      if (this.stage !== 2) return;
      this.hud.showRadio('Uchuvchi', '"Qabul qilindi, Mi-24 nishonga kirmoqda!"', 4.2);
      const t1 = new THREE.Vector3(getCanyonCenterX(-117) + 2.5, getTerrainHeight(0, -117) + 0.5, -117);
      const t2 = new THREE.Vector3(getCanyonCenterX(-135) + 1.5, getTerrainHeight(0, -135) + 0.5, -135);
      this.mi24.launch({
        startPos: new THREE.Vector3(4, 24, -20),
        endPos: new THREE.Vector3(getCanyonCenterX(-220), 34, -250),
        targets: [t1, t2],
        onImpact: (hitPos) => {
          this.player.addShake(0.9);
          for (const e of this.enemies) {
            if (e.alive && e.pos.distanceTo(hitPos) < 15) {
              if (e.takeDamage(140)) this.onEnemyKilled(e, { headshot: false, byPlayer: false });
            }
          }
        },
      });
    }, 1800);
  }

  _spawnZone3() {
    this.stage = 3;
    const bx = getCanyonCenterX(-224);
    this._spawnEnemies([
      { x: getCanyonCenterX(-178) - 2.2, z: -180, patrolOffset: 2.0, variant: 0 },
      { x: getCanyonCenterX(-194) + 2.0, z: -195, patrolOffset: 0, variant: 2 },
      { x: bx - 4.5, z: -215, patrolOffset: 1.8, variant: 1 },
      { x: bx + 4.5, z: -215, patrolOffset: 1.8, variant: 0 },
      { x: bx, z: -224.5, patrolOffset: 2.2, variant: 2 },
    ]);
    this._refreshObjective();
    this.hud.showRadio('Komandir', '"Tepalikdagi aloqa nuqtasini egallang!"', 5.0);
  }

  onEnemyKilled(enemy, { headshot = false, byPlayer = true } = {}) {
    if (byPlayer && headshot) this.squad.onPlayerHeadshotKill();
    const alive = this.aliveCount();
    this._refreshObjective();

    if (this.stage === 1 && alive === 0) {
      this.stage = 1.5;
      this._refreshObjective();
      this.squad.onZoneCleared();
      this.checkpoints.save({ sector: 2, player: this.player, squad: this.squad, hud: this.hud });
    } else if (this.stage === 2) {
      if (!this.mi24Called) this._callMi24Support();
      if (alive === 0) {
        this.squad.onZoneCleared();
        this.checkpoints.save({ sector: 3, player: this.player, squad: this.squad, hud: this.hud });
        this._spawnZone3();
      }
    } else if (this.stage === 3 && alive === 0) {
      this.stage = 4;
      this._refreshObjective();
      this.hud.showRadio(
        'Komandir',
        '"Barakalla! 1-qism muvaffaqiyatli bajarildi. Keyingi nishon — Chashma darasi."',
        6.0
      );
      this.victoryTimer = 4.2;
    }
  }

  onPlayerFired() {}

  getActiveCamera() {
    return this.inBriefing ? this.briefingCamera : this.player.camera;
  }

  update(dt, worldTime, enemyCallbacks) {
    this.map.updateCampfires(dt, worldTime, this.particles);
    this.towerBeacon.visible = Math.sin(worldTime * 4.2) > 0.15;

    if (this.inBriefing) {
      // Shtab chodiri ichida 3D maket atrofida sekin kamera harakati
      this.briefingCamera.aspect = window.innerWidth / window.innerHeight;
      this.briefingCamera.updateProjectionMatrix();
      this.briefingCamera.position.set(
        Math.sin(worldTime * 0.25) * 0.45,
        82.05,
        1.85 + Math.cos(worldTime * 0.2) * 0.12
      );
      this.briefingCamera.lookAt(0, 81.02, -0.05);
      const pulse = 0.4 + Math.abs(Math.sin(worldTime * 5)) * 0.8;
      for (const m of this.briefingMarkers) {
        m.pt.intensity = pulse;
        m.led.scale.setScalar(0.85 + pulse * 0.35);
      }
      return;
    }

    this.elapsed += dt;

    if ((this.stage === 1 || this.stage === 1.5) && this.player.pos.z < -76) {
      this._triggerAmbush(false);
    }

    if (this.stage === 2 && !this.mi24Called) {
      this.ambushTime += dt;
      if (this.ambushTime >= 4.0) this._callMi24Support();
    }

    this.mi24.update(dt);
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
        this.onVictory?.({ missionId: 1, title: '1-QISM BAJARILDI', timeSec: this.elapsed });
      }
    }
  }

  dispose() {
    clearTimeout(this._bTimer);
    this.clearEnemies();
    this.squad.dispose();
    this.ammoCrates.dispose();
    this.mi24.dispose();
    this.scene.remove(this.root);
  }

  clearEnemies() {
    for (const e of this.enemies) e.dispose();
    this.enemies = [];
  }
}
