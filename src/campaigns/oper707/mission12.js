import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { createStoryCharacter3D } from './shared/worldKit.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import { sound } from '../../audio/sound.js';

/**
 * OPER 707 — 12-QISM (FINAL): "QAHRAMONLAR UNUTILMAYDI" (ID: 112)
 * Asosiy dushman qal'asini ozod etish (3 ta katta jang bosqichi) +
 * QALBGA YETIB BORADIGAN KINEMATOGRAFIK FINAL:
 *  - Mayor Akrom nutqi -> Siroj Po'latov nutq boshlaydi -> Uzoqdan kutilmagan snayper o'qi!
 *  - Mayor Akrom: «SHIFOKOR QANIIIIII!» deb yuguradi; Kapitan Ali snayper tomonga otiladi!
 *  - Kamera Sirojga yaqinlashadi, atrof ovozlari pasayadi, Tarpeda Sirojning qo'lini mahkam ushlaydi...
 *  - So'nggi so'zlar -> Sukut -> Hazin xotira kuyi -> Siroj portreti va OPER 707 Yakuniy Poster ekrani!
 */
export class Oper707Mission12 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 112,
      partNum: 12,
      title: 'Qahramonlar Unutilmaydi',
      includeAliInSquad: true,
      deployCaption: '◈ SO\'NGGI TAYANCH QAL\'ASI · 06:30 — HAL QILUVCHI G\'ALABA SHTURMI...',
      briefingLines: [
        'OPER 707 — 12-QISM (FINAL): "QAHRAMONLAR UNUTILMAYDI"',
        'Guruh: Mayor Akrom (Qo\'mondon), Kapitan Ali, Tarpeda, Siroj Po\'latov',
        'Yakuniy vazifa: Dushmanning eng so\'nggi markaziy bazasini to\'liq ozod etish va Vatan sarhadlariga tinchlik qaytarish!',
      ],
      briefingDialogues: [
        { speaker: 'MAYOR AKROM (SHTAB)', text: 'OPER 707! Bugun barcha sinovlarimiz yakuniga yetadi. Men ham shturm guruhidan keyin bevosita baza maydoniga yetib boraman!', dur: 5.2 },
        { speaker: 'KAPITAN ALI', text: 'Tarpeda, Siroj — bugun Vatanimiz tinchligi uchun so\'nggi nuqtani qo\'yamiz! Olg\'a!', dur: 4.8 },
        { speaker: "SIROJ PO'LATOV", text: 'G\'alabadan keyin choyxonada osh mendan, yigitlar! Qani, boshladik!', dur: 4.5 },
      ],
    });

    setActiveTerrain({
      minZ: -315,
      maxZ: 28,
      freeBounds: { minX: -50, maxX: 50, minZ: -308, maxZ: 25 },
      centerX: () => 0,
      halfWidth: () => 50,
      height(x, z) {
        const rim = Math.max(0, Math.abs(x) - 42) * 0.65;
        return rim + Math.sin(x * 0.08 + z * 0.07) * 0.20;
      },
    });

    this._buildEnvironment();
    this.finaleActive = false;
    this.finalePhase = 'NONE';
    this.finaleTime = 0;
  }

  _buildEnvironment() {
    this.scene.background = new THREE.Color(0x283852);
    this.scene.fog = new THREE.FogExp2(0x4b4a58, 0.0062);

    const hemi = new THREE.HemisphereLight(0xffdcb0, 0x1e2430, 1.25);
    const sun = new THREE.DirectionalLight(0xffbe6b, 2.55);
    sun.position.set(52, 68, -30);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -110; sc.right = 110; sc.top = 110; sc.bottom = -110; sc.near = 5; sc.far = 290;
    this.root.add(hemi, sun);

    this.map = createMapHelpers(this.root, this.colliders, {
      rockColor: 0x565c66,
      cliffColor: 0x3e444f,
      leafColor: 0x26442c,
    });
    this.barrels = this.map.barrels;

    this.map.buildTerrainMesh({
      width: 155,
      length: 375,
      zCenter: -145,
      segX: 94,
      segZ: 250,
      groundColor: 0x50564b,
      cliffRise: 2.2,
    });

    // Qal'a old istehkomlari va darvozasi (z = -95)
    this.map.addStoneWall(-24, -95, 26, 3.6, 1.2, 'concrete');
    this.map.addStoneWall(24, -95, 26, 3.6, 1.2, 'concrete');
    this.map.addWatchtower(-36, -98, 6.0);
    this.map.addWatchtower(36, -98, 6.0);

    // Markaziy zirhli hovli va Qo'mondonlik maydoni (z = -175 .. -275)
    for (const sx of [-18, -6, 6, 18]) {
      this.map.addSandbagWall(sx, -52, 4.5, 0);
      this.map.addSandbagWall(sx, -135, 4.8, 0);
    }
    this.map.addBunker(-22, -178);
    this.map.addBunker(22, -178);
    this.map.addBunker(0, -278);
    this.map.addWatchtower(-28, -245, 6.2);
    this.map.addWatchtower(28, -245, 6.2);

    for (const [ax, az] of [[0, -48], [-7, -132], [7, -192], [0, -238]]) {
      this.ammoCrates.addCrate(ax, az);
    }
    for (const [bx, bz] of [[-11, -66], [11, -118], [-14, -165], [14, -210]]) {
      this.map.addBarrel(bx, bz);
    }

    // FINAL SAHNASI 3D AKTYORLARI (Mayor Akrom, Kapitan Ali, Siroj Po'latov, Tarpeda + qo'l ushlash po'zasi)
    this.finaleStage = new THREE.Group();
    this.finaleStage.visible = false;
    this.fMayor = createStoryCharacter3D('mayor');
    this.fAli = createStoryCharacter3D('ali');
    this.fSiroj = createStoryCharacter3D('siroj');
    this.fTarpeda = createStoryCharacter3D('tarpeda');
    this.finaleStage.add(this.fMayor, this.fAli, this.fSiroj, this.fTarpeda);
    this.root.add(this.finaleStage);

    this.finaleCam = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.08, 240);
  }

  _onEnterSector(sector) {
    this.interactables = [];
    this.finaleActive = false;
    this.finaleStage.visible = false;
    this.cutsceneCamera = null;

    if (sector === 1) {
      this.vehicles.clear();
      this.helis.clear();
      this.player.reset(new THREE.Vector3(0, getTerrainHeight(0, 20), 20), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });

      // Ittifoqchi T-72 Tank va Mi-24 shturmni qo'llab-quvvatlaydi
      this.vehicles.addTank({
        x: -11, z: 6, ry: 0, faction: 'ally', driveable: true,
        waypoints: [new THREE.Vector3(-11, 0, -45), new THREE.Vector3(-10, 0, -82)],
      });
      this.helis.spawnOrbitingGunship({ center: new THREE.Vector3(0, 0, -160), radius: 62, height: 32, faction: 'ally' });

      this.vehicles.addBTR({
        x: 9, z: -86, ry: Math.PI, faction: 'enemy',
        waypoints: [new THREE.Vector3(9, 0, -68), new THREE.Vector3(5, 0, -76)],
      });
      this.spawner.spawnWave([
        { x: -14, z: -32, role: 'rifle' },  { x: 14, z: -36, role: 'rusher' },
        { x: -6, z: -48, role: 'rpg' },     { x: 6, z: -52, role: 'heavy' },
        { x: -16, z: -68, role: 'sniper' }, { x: 16, z: -72, role: 'rifle' },
        { x: -8, z: -84, role: 'rusher' },  { x: 8, z: -88, role: 'rpg' },
        { x: -4, z: -92, role: 'heavy' },   { x: 4, z: -94, role: 'rifle' },
      ]);
      this.hud.setObjective('1-BOSQICH: TASHQI QAL\'A DARVOZASINI VA BTR MUDOFAASINI YORIB KIRING!');
      this._syncCombatHud();
    } else if (sector === 2) {
      if (this.player.pos.z > -88) {
        this.player.pos.set(0, getTerrainHeight(0, -98), -98);
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }
      this.vehicles.addTank({
        x: -12, z: -195, ry: 0, faction: 'enemy',
        waypoints: [new THREE.Vector3(-12, 0, -162), new THREE.Vector3(-8, 0, -150)],
      });
      this.vehicles.addTunguska({
        x: 12, z: -202, ry: 0, faction: 'enemy',
        waypoints: [new THREE.Vector3(12, 0, -166), new THREE.Vector3(8, 0, -154)],
      });
      this.spawner.spawnWave([
        { x: -16, z: -142, role: 'rifle' },  { x: 16, z: -144, role: 'rpg' },
        { x: -8, z: -158, role: 'heavy' },   { x: 8, z: -160, role: 'rusher' },
        { x: -18, z: -176, role: 'sniper' }, { x: 18, z: -178, role: 'sniper' },
        { x: -6, z: -188, role: 'rpg' },     { x: 6, z: -190, role: 'heavy' },
        { x: -12, z: -204, role: 'rusher' }, { x: 12, z: -206, role: 'rifle' },
      ]);
      this.hud.setObjective('2-BOSQICH: BAZA MARKAZIDAGI 2 TA T-72 TANKNI VA MUDOFAA CHIZIG\'INI YAKSON QILING!');
      this._syncCombatHud();
      this.radio.play([
        { speaker: 'KAPITAN ALI', text: 'Markaziy maydonda ikkita og\'ir T-72 tanki turibdi! RPG-7 bilan ikkalasini ham portlating!', dur: 4.8 },
      ]);
    } else if (sector === 3) {
      if (this.vehicles.controlled) this.vehicles.dismountVehicle(this.player, this.squad);
      this.spawner.spawnWave([
        { x: -15, z: -226, role: 'rusher' }, { x: 15, z: -226, role: 'rusher' },
        { x: -8, z: -238, role: 'heavy' },   { x: 8, z: -238, role: 'rpg' },
        { x: -16, z: -250, role: 'sniper' }, { x: 16, z: -250, role: 'sniper' },
        { x: -5, z: -260, role: 'cqb' },     { x: 5, z: -260, role: 'heavy' },
        { x: -10, z: -268, role: 'rpg' },    { x: 10, z: -268, role: 'rifle' },
        { x: -3, z: -272, role: 'heavy' },   { x: 3, z: -272, role: 'cqb' },
      ]);
      this.hud.setObjective('3-BOSQICH: SO\'NGGI SHTURM — BOSH QO\'MONDONLIK MAYDONINI TO\'LIQ OZOD ETING!');
      this._syncCombatHud();
      this.radio.play([
        { speaker: "SIROJ PO'LATOV", text: 'Oxirgi guruh qoldi, Tarpeda! Vatan uchun — OLG\'A, OPER 707!!', dur: 4.6 },
      ]);
    }
  }

  _syncCombatHud() {
    const rem = this.spawner.remaining() + this.vehicles.aliveEnemyVehicles().length;
    this.hud.setWaveCounter(rem > 0 ? `SO'NGGI JANG: ${rem}` : null);
  }

  /**
   * 4-BOSQICH: BARCHA MATNLAR VA HARAKATLAR ANIQ KETMA-KETLIKDA ISHLAYDIGAN EMOTSIONAL FINAL!
   */
  _startEmotionalFinale() {
    this.finaleActive = true;
    this.sector = 4;
    this.finalePhase = 'GATHER';
    this.finaleTime = 0;

    if (this.vehicles.controlled) this.vehicles.dismountVehicle(this.player, this.squad);
    this.vehicles.clear();
    this.helis.clear();
    sound.stopVehicleEngine();
    sound.stopBaseSiren();

    this.squad.members.forEach((m) => { m.mesh.visible = false; });
    this.hud.setWaveCounter(null);
    this.hud.setStopwatch(null);
    this.hud.setObjective('BOSH BAZA OZOD ETILDI — OPER 707 SAF TORTDI');

    const cz = -248;
    const cy = getTerrainHeight(0, cz);
    this.finaleCenter = new THREE.Vector3(0, cy, cz);

    this.finaleStage.visible = true;
    // Mayor Akrom guruh qarshisida turib nutq so'zlaydi
    this.fMayor.position.set(0, cy, cz - 2.3);
    this.fMayor.rotation.set(0, 0, 0);

    // Qarshisida Kapitan Ali, Siroj Po'latov va Tarpeda safda
    this.fAli.position.set(-1.35, cy, cz + 0.6);
    this.fAli.rotation.set(0, Math.PI, 0);

    this.fSiroj.position.set(0.05, cy, cz + 0.55);
    this.fSiroj.rotation.set(0, Math.PI, 0);

    this.fTarpeda.position.set(1.25, cy, cz + 0.65);
    this.fTarpeda.rotation.set(0, Math.PI, 0);

    this.finaleCam.aspect = window.innerWidth / window.innerHeight;
    this.finaleCam.updateProjectionMatrix();
    this.cutsceneCamera = this.finaleCam;

    // 1. Mayor Akromning g'ururli nutqi (0.4s -> 11.2s)
    this.radio.play([
      {
        delay: 400,
        speaker: 'MAYOR AKROM',
        text: 'Yigitlar, men sizlar bilan faxrlanaman. Sizlar mardlarcha jang qildinglar. O‘zbekiston uchun jon berishga tayyor ekaningizni isbotladinglar. Sizlar haqiqiy qahramonsizlar. Vatan sizlarni hech qachon unutmaydi.',
        dur: 10.6,
      },
      // 2. Siroj oldinga bir qadam chiqib, jilmayib gap boshlaydi (11.5s -> 14.8s)...
      {
        delay: 11500,
        speaker: "SIROJ PO'LATOV",
        text: 'Men ham rahmat aytmoqchiman. Mening do‘st...',
        dur: 3.3,
      },
    ]);

    // 3. KUTILMAGAN UZOQ SNAYPER O'QI (14.6s)!
    this.radio.after(14600, () => {
      this.finalePhase = 'SHOT';
      this.finaleTime = 0;

      // Uzoq qoyadan SVD snayper o'qi ovozi va Sirojning qulab tushishi!
      sound.svdShot();
      sound.stopNightWind();
      this.particles.spawnBlood(new THREE.Vector3(0.05, cy + 1.25, cz + 0.55), false);

      // Siroj yerga yiqiladi
      this.fSiroj.position.set(0.05, cy + 0.14, cz + 0.75);
      this.fSiroj.rotation.set(-Math.PI / 2 + 0.12, 0, 0);

      // Tarpeda darhol tiz cho'kib, Sirojning o'ng qo'lini mahkam ushlaydi!
      this.fTarpeda.position.set(0.68, cy, cz + 0.82);
      this.fTarpeda.rotation.set(0, -1.45, 0);
      this.fTarpeda.userData.torso.position.y = 0.54;
      this.fTarpeda.userData.lArm.rotation.set(-1.05, 0, -0.25);
      this.fTarpeda.userData.rArm.rotation.set(-0.95, 0, 0.2);
      this.fSiroj.userData.rArm.rotation.set(0, 0, 0.85);

      this.hud.setObjective('');

      // Mayor Akrom hayqirig'i, Kapitan Ali snayper ortidan otiladi, so'ng Tarpeda va Sirojning so'nggi so'zlari
      this.radio.play([
        {
          delay: 150,
          speaker: 'MAYOR AKROM',
          text: 'SHIFOKOR QANIIIIII!',
          dur: 3.4,
        },
        {
          delay: 4200,
          speaker: 'TARPEDA',
          text: 'Sen hali o‘lmaysan, Po‘latov! Sen bilan yaxshi kunlarimiz oldinda hali. Uylanishing kerak, do‘stim.',
          dur: 7.4,
        },
        {
          delay: 12200,
          speaker: "SIROJ PO'LATOV",
          text: 'Hammasi uchun rahmat, do‘stim. O‘zbekiston...ga sadoqat bilan xizmat qilaman...',
          dur: 7.8,
        },
      ]);

      // Siroj jon beradi (20.4s) -> Qisqa sukut -> Hazin va ulug'vor xotira kuyi!
      this.radio.after(20400, () => {
        this.finalePhase = 'SILENCE';
        this.finaleTime = 0;
        // Sirojning boshi va qo'li ohista bo'shashadi
        this.fSiroj.userData.head.rotation.z = 0.32;
        this.fSiroj.userData.rArm.rotation.z = 0.25;
      });

      // 3.2 soniya chuqur hurmat sukutidan keyin sokin memorial elegiya yangraydi!
      this.radio.after(23600, () => {
        this.finalePhase = 'ELEGY';
        sound.playMemorialElegy();
      });

      // Memorial ekraniga silliq o'tish (29.5s)
      this.radio.after(29500, () => {
        this.checkpoints.clear(true);
        this.onVictory?.({
          missionId: this.id,
          title: 'OPER 707 — QAHRAMONLAR UNUTILMAYDI',
          timeSec: this.elapsed,
          extraStatLabel: 'ABADIY XOTIRA',
          extraStatValue: "SIROJ PO'LATOV — VATANGA SADOQAT BILAN",
          isOper707Finale: true,
        });
      });
    });
  }

  _onUpdateMission(dt) {
    if (!this.finaleActive || !this.cutsceneCamera) return;
    this.finaleTime += dt;
    const cy = this.finaleCenter.y;
    const cz = this.finaleCenter.z;

    this.finaleCam.aspect = window.innerWidth / window.innerHeight;
    this.finaleCam.updateProjectionMatrix();

    if (this.finalePhase === 'GATHER') {
      // Saf tortgan OPER 707 va Mayor Akrom atrofida sokin kinematografik panorama
      const t = this.finaleTime;
      this.finaleCam.position.set(
        Math.sin(t * 0.22) * 2.8,
        cy + 1.72,
        cz + 3.4 - Math.min(1.0, t * 0.06)
      );
      this.finaleCam.lookAt(0, cy + 1.25, cz - 0.8);

      // 11.5s da Siroj yarim qadam oldinga chiqadi
      if (t > 11.4) {
        this.fSiroj.position.z = cz + 0.25;
      }
    } else {
      // SHOT / SILENCE / ELEGY:
      // Mayor Akrom shifokor chaqirishga yuguradi, Kapitan Ali qurolini ko'tarib snayper qoyasi tomon yuguradi!
      if (this.finalePhase === 'SHOT') {
        this.fMayor.position.x -= dt * 3.2;
        this.fMayor.position.z += dt * 1.4;
        this.fMayor.rotation.y = -1.1;

        this.fAli.position.x -= dt * 4.5;
        this.fAli.position.z -= dt * 5.2;
        this.fAli.rotation.y = 0.45;
      }

      // Kamera ohista Siroj va uning qo'lini mahkam ushlab turgan Tarpedaga yaqinlashadi
      const zoom = Math.min(1, this.finaleTime / 14);
      this.finaleCam.position.set(
        -0.95 + zoom * 0.35,
        cy + 1.35 - zoom * 0.62,
        cz + 2.55 - zoom * 0.92
      );
      this.finaleCam.lookAt(0.24, cy + 0.42, cz + 0.78);
    }
  }

  _checkSectorClear() {
    if (this.finaleActive) return;
    this._syncCombatHud();
    if (this.spawner.remaining() > 0 || this.vehicles.aliveEnemyVehicles().length > 0) return;

    if (this.sector === 1) {
      this.saveCheckpoint(2);
      this.sector = 2;
      this._onEnterSector(2);
    } else if (this.sector === 2) {
      this.saveCheckpoint(3);
      this.sector = 3;
      this._onEnterSector(3);
    } else if (this.sector === 3) {
      this._startEmotionalFinale();
    }
  }
}
