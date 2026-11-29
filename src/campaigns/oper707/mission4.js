import * as THREE from 'three';
import { setActiveTerrain, makeBoxCollider } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import {
  buildUrbanBoulevard,
  addUrbanVehicle,
  addCityBlockBuilding,
} from './shared/worldKit.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import { sound } from '../../audio/sound.js';

/**
 * OPER 707 — 4-QISM: "SO'NGGI GAROV" (ID: 104)
 * Tungi shahar kvartallari, tom snayperlari, kutilmagan C4 bomba tuzog'i (45s taymer!) va tog' frontiga chaqiruv.
 */
export class Oper707Mission4 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 104,
      partNum: 4,
      title: "So'nggi Garov",
      includeAliInSquad: true,
      deployCaption: '◈ TUNGI SHAHAR KVARTALI · 21:40 — ANTITERROR TOZALASH...',
      briefingLines: [
        'OPER 707 — 4-QISM: "SO\'NGGI GAROV"',
        'Hudud: Qo\'shni ma\'muriy kvartal va Markaziy maydon · Vaqt: 21:40',
        'Xavf: Tom ustidagi snayperlar, CQB pistirmasi va minalashtirilgan ma\'muriy hovli',
        'Vazifa: Kvartalni tozalang, C4 tuzog\'ini zararsizlantiring va pistirmani yanchib tashlang!',
      ],
      briefingDialogues: [
        { speaker: 'MAYOR AKROM (SHTAB)', text: 'OPER 707, Prokuror aytganidek, dushman qoldiqlari qo\'shni kvartalda berkingan. Tomlarda snayperlar bor!', dur: 5.0 },
        { speaker: 'KAPITAN ALI', text: 'Tungi ko\'rish moslamasini [N] tayyor tuting. Har bir deraza va balkonni tekshirib ilgarilaymiz.', dur: 4.8 },
        { speaker: "SIROJ PO'LATOV", text: 'Tarpeda, SVD snaypering bugun juda asqotadi, tomdagilarni bitta-bitta terib tashla!', dur: 4.6 },
      ],
    });

    setActiveTerrain({
      minZ: -245,
      maxZ: 28,
      freeBounds: { minX: -36, maxX: 36, minZ: -235, maxZ: 25 },
      centerX: () => 0,
      halfWidth: () => 36,
      height: () => 0,
    });

    this._buildEnvironment();
    this.bombTimer = -1;
    this.bombBeepAcc = 0;
    this.bombDefused = false;
  }

  _buildEnvironment() {
    // 4-QISM: Markaziy Shifoxona — iliq peshin/oltin soat yorug'ligi (ko'rinish 100% aniq)
    this.scene.background = new THREE.Color(0xc2a082);
    this.scene.fog = new THREE.FogExp2(0xcfa989, 0.0052);

    const hemi = new THREE.HemisphereLight(0xffebd4, 0x3b3530, 1.32);
    const sun = new THREE.DirectionalLight(0xffc98a, 2.45);
    sun.position.set(-44, 72, 30);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -80; sc.right = 80; sc.top = 80; sc.bottom = -80; sc.near = 4; sc.far = 250;
    this.root.add(hemi, sun);

    this.map = createMapHelpers(this.root, this.colliders);
    this.barrels = this.map.barrels;

    const basePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 290),
      new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.92 })
    );
    basePlane.rotation.x = -Math.PI / 2;
    basePlane.position.set(0, 0, -108);
    basePlane.receiveShadow = true;
    this.root.add(basePlane);

    buildUrbanBoulevard(this.root, this.colliders, { zStart: 28, zEnd: -230, roadWidth: 15 });

    // Shahar binolari + pastroq snayper terrasali bloklar (h = 6.5m)
    for (let z = 0; z >= -210; z -= 30) {
      addCityBlockBuilding(this.root, this.colliders, -24, z, 16, 16, 20, 0x3b4452);
      addCityBlockBuilding(this.root, this.colliders, 24, z, 16, 17, 20, 0x444c59);
    }

    // Snayper ayvonlari (z = -92 va z = -122, balandligi 4.5m)
    this.sniperLedges = [
      { x: -12.5, z: -92, h: 4.4 },
      { x: 12.5,  z: -106, h: 4.4 },
      { x: -12.5, z: -124, h: 4.4 },
      { x: 12.5,  z: -132, h: 4.4 },
    ];
    for (const l of this.sniperLedges) {
      addCityBlockBuilding(this.root, this.colliders, l.x, l.z, 7.5, l.h, 7.5, 0x525b69);
    }

    // Ko'cha mashinalari va pana joylar
    addUrbanVehicle(this.root, this.colliders, -4.2, -18, 0.28, 'police');
    addUrbanVehicle(this.root, this.colliders, 4.5, -42, -0.35, 'sedan');
    addUrbanVehicle(this.root, this.colliders, -3.8, -76, 0.18, 'ambulance');
    addUrbanVehicle(this.root, this.colliders, 4.8, -112, -0.22, 'van');
    addUrbanVehicle(this.root, this.colliders, -4.6, -148, 0.40, 'white');

    for (const [sx, sz] of [[-3.5, -56], [3.5, -96], [-4.0, -162], [4.0, -162]]) {
      this.map.addSandbagWall(sx, sz, 4.0, 0);
    }
    this.ammoCrates.addCrate(-5.2, -54);
    this.ammoCrates.addCrate(5.2, -142);
    this.ammoCrates.addCrate(0, -184);

    // Ma'muriy hovli paviloni va C4 Tuzoq konteyneri (z = -188)
    this.map.addBunker(-14, -188);
    this.map.addBunker(14, -188);
    this.map.addBarrel(-6.5, -176);
    this.map.addBarrel(6.5, -176);

    const bombCrate = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.15, 1.2), this.map.mats.steel);
    bombCrate.position.set(0, 0.58, -192);
    this.bombLed = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    this.bombLed.position.set(0, 1.24, -192);
    this.root.add(bombCrate, this.bombLed);
    this.colliders.push(makeBoxCollider(0, 0.58, -192, 1.6, 1.15, 1.2, 'metal'));
    this.bombPos = new THREE.Vector3(0, 0, -192);
  }

  _onEnterSector(sector) {
    this.interactables = [];
    this.vehicles.clear();
    this.bombTimer = -1;
    this.hud.setStopwatch(null);

    if (sector === 1) {
      this.player.reset(new THREE.Vector3(0, 0, 20), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      this.spawner.spawnWave([
        { x: -4.5, z: -20, role: 'cqb' },    { x: 4.5, z: -25, role: 'rifle' },
        { x: -6.0, z: -38, role: 'rusher' }, { x: 5.5, z: -46, role: 'heavy' },
        { x: -3.5, z: -58, role: 'rifle' },  { x: 4.8, z: -64, role: 'cqb' },
        { x: -6.2, z: -72, role: 'rpg' },    { x: 6.0, z: -75, role: 'rifle' },
      ]);
      this.hud.setObjective('1-BOSQICH: TUNGI KVARTAL KIRISH KO\'CHALARINI TOZALANG');
      this.hud.setWaveCounter(`DUSHMAN: ${this.spawner.remaining()}`);
      this.radio.play([
        { speaker: 'KAPITAN ALI', text: 'Qorong\'ida dushman mashinalar ortiga yashiringan. Ehtiyotkorlik bilan olg\'a!', dur: 4.5 },
      ]);
    } else if (sector === 2) {
      if (this.player.pos.z > -65) {
        this.player.pos.set(0, 0, -72);
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }
      const defs = [
        ...this.sniperLedges.map((l) => ({ x: l.x, y: l.h + 0.1, z: l.z, role: 'sniper', fixedPos: true })),
        { x: -4.5, z: -98, role: 'rifle' },  { x: 4.5, z: -104, role: 'rusher' },
        { x: -5.2, z: -118, role: 'heavy' }, { x: 5.0, z: -126, role: 'cqb' },
        { x: -3.8, z: -136, role: 'rifle' }, { x: 4.2, z: -140, role: 'rpg' },
      ];
      this.spawner.spawnWave(defs);
      this.hud.setObjective('2-BOSQICH: AYVON VA TOMLARDAGI SNAYPERLARNI HAMDA KO\'CHA GURUHINI YO\'Q QILING');
      this.hud.setWaveCounter(`SNAYPER SEKTORI: ${this.spawner.remaining()}`);
      this.radio.play([
        { speaker: "SIROJ PO'LATOV", text: 'Lazer nurlarini ko\'ryapsizmi?! Baland ayvonlarda 4 ta snayper o\'tiribdi! Tarpeda, ularni ol!', dur: 4.8 },
      ]);
    } else if (sector === 3) {
      if (this.player.pos.z > -135) {
        this.player.pos.set(0, 0, -142);
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }
      // Kutilmagan burilish: 55 soniyalik C4 bomba taymeri ishga tushadi!
      this.bombDefused = false;
      this.bombTimer = 55.0;
      this.spawner.spawnWave([
        { x: -7, z: -168, role: 'cqb' },    { x: 7, z: -168, role: 'rusher' },
        { x: -9, z: -180, role: 'heavy' },  { x: 9, z: -180, role: 'cqb' },
        { x: -4, z: -188, role: 'rusher' }, { x: 4, z: -188, role: 'rifle' },
      ]);
      this.hud.setObjective('3-BOSQICH: KUTILMAGAN TUZOQ! HOVLIDAGI C4 BOMBASINI VAQT TUGAMASDAN ZARARSIZLANTIRING [E]!');
      this.addInteractable({
        pos: this.bombPos,
        radius: 3.6,
        label: 'C4 PORTLOVCHI MOSLAMASINI KESIB O\'CHIRISH',
        onUse: () => {
          this.bombDefused = true;
          this.bombTimer = -1;
          this.bombLed.material.color.setHex(0x22c55e);
          this.hud.setStopwatch(null);
          sound.objectiveComplete();
          this.hud.showToast('C4 BOMBA ZARARSIZLANTIRILDI!');
          this._checkSectorClear();
        },
      });
      this.radio.play([
        { speaker: 'KAPITAN ALI', text: 'TUZOQ! Jangarilar ma\'muriy hovliga taymerli C4 o\'rnatibdi — 55 soniya qoldi! Tezroq yorib kiring!', dur: 5.0 },
        { speaker: 'TARPEDA', text: 'Meni o\'t bilan yoping, simlarni o\'zim kesaman!', dur: 4.0 },
      ]);
    } else if (sector === 4) {
      // Qarama-qarshi pistirma va BTR
      this.vehicles.addBTR({
        x: 0, z: -224, ry: 0, faction: 'enemy',
        waypoints: [new THREE.Vector3(-4, 0, -212), new THREE.Vector3(4, 0, -212)],
      });
      this.spawner.spawnWave([
        { x: -10, z: -206, role: 'rusher' }, { x: 10, z: -206, role: 'rusher' },
        { x: -6, z: -214, role: 'rpg' },     { x: 6, z: -214, role: 'heavy' },
        { x: -11, z: -222, role: 'rifle' },  { x: 11, z: -222, role: 'sniper' },
        { x: -4, z: -228, role: 'cqb' },     { x: 4, z: -228, role: 'rifle' },
      ]);
      this.hud.setObjective('4-BOSQICH: SO\'NGGI QARSHI PISTIRMA VA BTR-80 NI TOR-MOR QILING!');
      this.hud.setWaveCounter(`QARSHI HUJUM: ${this.spawner.remaining() + 1}`);
      this.radio.play([
        { speaker: "SIROJ PO'LATOV", text: 'Bomba o\'chdi-yu, lekin ko\'cha oxiridan ularning BTR mashinasi chiqib keldi! RPG tayyorla, do\'stim!', dur: 4.9 },
      ]);
    }
  }

  _onUpdateMission(dt, _worldTime, enemyCallbacks) {
    if (this.sector === 2) {
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const ledge = this.sniperLedges.find((l) => Math.hypot(l.x - e.pos.x, l.z - e.pos.z) < 2.2);
        if (ledge && e.pos.y < ledge.h) {
          e.pos.y = ledge.h + 0.1;
          if (e.mesh) e.mesh.position.y = e.pos.y;
        }
      }
    }

    if (this.sector === 3 && !this.bombDefused && this.bombTimer > 0) {
      this.bombTimer -= dt;
      this.hud.setStopwatch(`BOMBA: ${this.bombTimer.toFixed(1)}s`);
      this.bombBeepAcc += dt;
      const interval = this.bombTimer < 12 ? 0.32 : 0.85;
      if (this.bombBeepAcc >= interval) {
        this.bombBeepAcc = 0;
        sound.c4Beep(this.bombTimer < 12);
        this.bombLed.visible = !this.bombLed.visible;
      }
      if (this.bombTimer <= 0) {
        this.bombTimer = -1;
        this.hud.setStopwatch(null);
        sound.explosion(this.bombPos);
        this.particles.spawnExplosion(this.bombPos, 3.2);
        enemyCallbacks?.onHitPlayer?.(999, this.bombPos);
      }
    }
  }

  _checkSectorClear() {
    if (this.sector === 1) {
      const rem = this.spawner.remaining();
      this.hud.setWaveCounter(rem > 0 ? `DUSHMAN: ${rem}` : null);
      if (rem === 0) {
        this.saveCheckpoint(2);
        this.sector = 2;
        this._onEnterSector(2);
      }
    } else if (this.sector === 2) {
      const rem = this.spawner.remaining();
      this.hud.setWaveCounter(rem > 0 ? `SNAYPER SEKTORI: ${rem}` : null);
      if (rem === 0) {
        this.saveCheckpoint(3);
        this.sector = 3;
        this._onEnterSector(3);
      }
    } else if (this.sector === 3) {
      if (this.bombDefused && this.spawner.remaining() === 0) {
        this.saveCheckpoint(4);
        this.sector = 4;
        this._onEnterSector(4);
      }
    } else if (this.sector === 4) {
      const rem = this.spawner.remaining() + this.vehicles.aliveEnemyVehicles().length;
      this.hud.setWaveCounter(rem > 0 ? `QARSHI HUJUM: ${rem}` : null);
      if (rem === 0 && this.victoryTimer < 0) {
        sound.objectiveComplete();
        this.hud.setObjective('4-QISM BAJARILDI — SHAHAR TO\'LIQ XAVFSIZLANTIRILDI!');
        this.radio.play([
          { speaker: 'MAYOR AKROM (SHTAB)', text: 'OPER 707! Shahardagi operatsiya muvaffaqiyatli tugadi, lekin bu chalg\'ituvchi zarba ekan! Asosiy tank kolonnasi tog\' bazamizga bostirib bormoqda!', dur: 5.8 },
          { speaker: 'KAPITAN ALI', text: 'Tushundik, o\'rtoq Mayor! Vertolyotga chiqamiz — tog\' frontiga qaytish vaqti keldi!', dur: 4.6 },
        ]);
        this.completeMission(7.0, 'SHAHAR OPERATSIYASI', 'C4 TUZOG\'I VA PISTIRMA BARTARAF ETILDI');
      }
    }
  }
}
