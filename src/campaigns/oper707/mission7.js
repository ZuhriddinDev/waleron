import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, makeBoxCollider } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { createStoryCharacter3D } from './shared/worldKit.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import { sound } from '../../audio/sound.js';

/**
 * OPER 707 — 7-QISM: "CHIMYON: SO'NGGI PANOH" (ID: 107)
 * Qorli Chimyon tog' bazasi va Tibbiy bo'lim: yarador Kapitan Ali bu yerda davolanmoqda.
 * Kutilmaganda baza tepasida kuchli portlash yuz beradi va dushman shturm boshlaydi!
 * 4 bosqich: 1) Portlashdan keyin vaziyatni baholash · 2) Qorli qiyalik hujumini qaytarish ·
 *            3) Tibbiy bo'lim va Kapitan Alining hayotini himoya qilish · 4) Vertolyot maydonchasini tozalash.
 */
export class Oper707Mission7 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 107,
      partNum: 7,
      title: "Chimyon: So'nggi Panoh",
      includeAliInSquad: false, // Kapitan Ali tibbiy bo'limda yotibdi!
      deployCaption: '◈ CHIMYON TOG\' TIBBIY BAZASI · 07:15 — FAVQULODDA HOLAT...',
      briefingLines: [
        'OPER 707 — 7-QISM: "CHIMYON: SO\'NGGI PANOH"',
        'Hudud: Chimyon qorli tog\' bazasi · Kapitan Ali tibbiy bo\'limda og\'ir ahvolda',
        'Favqulodda xavf: Dushman diversiya guruhi qor bo\'roni ostida bazaga hujum boshladi!',
        'Vazifa: Tibbiy bo\'limni himoya qiling va Kapitan Alini shahar shifoxonasiga uchirib yuboring!',
      ],
      briefingDialogues: [
        { speaker: "SIROJ PO'LATOV", text: 'Tarpeda, shifokorlar Kapitan Alining ahvoli barqarorlashdi deyishdi, ammo uni shahar shifoxonasiga yetkazish shart.', dur: 5.0 },
        { speaker: 'MAYOR AKROM (SHTAB)', text: 'Yigitlar, radar Chimyon darasida shubhali harakatni ko\'rsatmoqda — ko\'zingizni ochiq tuting!', dur: 4.8 },
      ],
    });

    setActiveTerrain({
      minZ: -265,
      maxZ: 36,
      freeBounds: { minX: -48, maxX: 48, minZ: -255, maxZ: 32 },
      centerX: () => 0,
      halfWidth: () => 48,
      height(x, z) {
        const rim = Math.max(0, Math.abs(x) - 40) * 0.65;
        const slope = z < -120 ? (-120 - z) * 0.035 : 0;
        return rim + slope + Math.sin(x * 0.12 + z * 0.12) * 0.14;
      },
    });

    this._buildEnvironment();
    this.aliWardHp = 100;
    this.medBeepTimer = 0;
  }

  _buildEnvironment() {
    this.scene.background = new THREE.Color(0x88a4bf);
    this.scene.fog = new THREE.FogExp2(0xa6bfd6, 0.0082);

    const hemi = new THREE.HemisphereLight(0xe6f4ff, 0x3b4856, 1.35);
    const sun = new THREE.DirectionalLight(0xf8fbff, 2.25);
    sun.position.set(45, 72, 30);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -95; sc.right = 95; sc.top = 95; sc.bottom = -95; sc.near = 5; sc.far = 260;
    this.root.add(hemi, sun);

    this.map = createMapHelpers(this.root, this.colliders, {
      rockColor: 0xcbd5e1,
      cliffColor: 0x94a3b8,
      leafColor: 0x2c4a3e,
    });
    this.barrels = this.map.barrels;

    this.map.buildTerrainMesh({
      width: 145,
      length: 340,
      zCenter: -115,
      segX: 90,
      segZ: 220,
      groundColor: 0xdbe6f2, // Qor qoplami!
      cliffRise: 2.1,
    });

    // Ichiga kiriladigan Tibbiy Bo'lim binosi (x = 0, z = 14) — Kapitan Ali karavotda!
    const wy = getTerrainHeight(0, 14);
    const wardMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 });
    const crossMat = new THREE.MeshBasicMaterial({ color: 0xdc2626 });

    const addWardWall = (lx, ly, lz, w, h, d) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wardMat);
      m.position.set(lx, wy + ly, lz);
      m.castShadow = m.receiveShadow = true;
      this.root.add(m);
      this.colliders.push(makeBoxCollider(lx, wy + ly, lz, w, h, d, 'rock'));
    };

    // Old devor z = 8 (o'rtada 3.6m ochiq eshik!), orqa devor z = 20, yon devorlar x = ±6.5
    addWardWall(-4.2, 1.9, 8, 4.6, 3.8, 0.5);
    addWardWall(4.2, 1.9, 8, 4.6, 3.8, 0.5);
    addWardWall(0, 1.9, 20, 13.4, 3.8, 0.5);
    addWardWall(-6.5, 1.9, 14, 0.5, 3.8, 12.4);
    addWardWall(6.5, 1.9, 14, 0.5, 3.8, 12.4);
    addWardWall(0, 3.95, 14, 13.8, 0.4, 12.8);

    // Qizil xoch belgisi
    const crH = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.42, 0.08), crossMat);
    crH.position.set(-4.0, wy + 2.7, 7.72);
    const crV = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.4, 0.08), crossMat);
    crV.position.set(-4.0, wy + 2.7, 7.72);
    this.root.add(crH, crV);

    // Tibbiy karavot + Kapitan Ali + Kardio-monitor
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 2.2), wardMat);
    bed.position.set(-3.2, wy + 0.33, 16.5);
    const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.2, 0.45), this.map.mats.steel);
    monitor.position.set(-4.5, wy + 0.6, 16.5);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.24), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    screen.position.set(-4.26, wy + 1.0, 16.5);
    screen.rotation.y = Math.PI / 2;
    const wardLight = new THREE.PointLight(0xdbeafe, 8, 14);
    wardLight.position.set(0, wy + 3.3, 14);
    this.root.add(bed, monitor, screen, wardLight);

    const aliOnBed = createStoryCharacter3D('ali');
    aliOnBed.position.set(-3.2, wy + 0.74, 15.6);
    aliOnBed.rotation.x = -Math.PI / 2;
    this.root.add(aliOnBed);
    this.wardCenter = new THREE.Vector3(0, wy, 12);

    // Chimyon bazasi qum qoplari, qorli archalar, kuzatuv minoralari va Vertolyot maydonchasi (z = -185)
    for (const sx of [-14, -4.5, 4.5, 14]) {
      this.map.addSandbagWall(sx, -16, 4.4, 0);
      this.map.addSandbagWall(sx * 1.2, -68, 4.6, 0);
    }
    this.map.addWatchtower(-26, -32, 5.5);
    this.map.addWatchtower(26, -32, 5.5);
    this.map.addBunker(-20, -96);
    this.map.addBunker(20, -96);

    for (let z = -10; z >= -220; z -= 22) {
      this.map.addTree(-32, z, 1.15);
      this.map.addTree(32, z - 8, 1.1);
      this.map.addBoulder((z % 44 === 0 ? -16 : 16), z - 5, 2.0, 1.5, 1.9);
    }

    // Vertolyot evakuatsiya maydonchasi (H-pad, z = -185)
    const hy = getTerrainHeight(0, -185);
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(9.5, 9.8, 0.25, 24),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 })
    );
    pad.position.set(0, hy + 0.12, -185);
    this.root.add(pad);

    this.ammoCrates.addCrate(3.5, 11);
    this.ammoCrates.addCrate(0, -14);
    this.ammoCrates.addCrate(-5, -66);
    this.ammoCrates.addCrate(0, -158);
    this.map.addBarrel(-10, -42);
    this.map.addBarrel(11, -85);
    this.map.addBarrel(-9, -152);
  }

  _onEnterSector(sector) {
    this.interactables = [];
    this.vehicles.clear();
    this.helis.clear();

    if (sector === 1) {
      this.aliWardHp = 100;
      this.player.reset(new THREE.Vector3(1.5, getTerrainHeight(1.5, 15), 15), 0);
      this.squad.deploy(new THREE.Vector3(0, getTerrainHeight(0, 4), 4), { rosterType: 'oper707', includeAli: false });

      // Baza tepasida kutilmagan kuchli portlash!
      const blast = new THREE.Vector3(0, 6, -24);
      sound.explosion(blast);
      sound.startBaseSiren();
      this.particles.spawnExplosion(blast, 2.8);
      this.player.addShake(1.1);

      this.spawner.spawnWave([
        { x: -12, z: -38, role: 'rusher' }, { x: 12, z: -40, role: 'rusher' },
        { x: -6, z: -48, role: 'rifle' },   { x: 6, z: -50, role: 'heavy' },
        { x: -16, z: -58, role: 'sniper' }, { x: 16, z: -60, role: 'rifle' },
        { x: -4, z: -66, role: 'rusher' },  { x: 5, z: -68, role: 'rpg' },
      ]);
      this.hud.setObjective('1-BOSQICH: PORTLASH! TIBBIY BO\'LIMDAN CHIQIB ILK DIVERSIYA GURUHINI QAYTARING!');
      this._syncWardHud();
      this.radio.play([
        { speaker: "SIROJ PO'LATOV", text: 'BU NIMA EDI?! Tarpeda, baza darvozasi portlatildi! Ular Kapitan Alini yo\'q qilish uchun kelishgan!', dur: 4.9, medBeep: true },
        { speaker: 'TARPEDA', text: 'Siroj, tibbiy bo\'lim eshigini mahkam tut! Men oldingi marjaga chiqaman — hech biri palataga yaqinlashmasin!', dur: 4.9 },
      ]);
    } else if (sector === 2) {
      this.spawner.spawnWave([
        { x: -18, z: -85, role: 'rusher' },  { x: 18, z: -86, role: 'rusher' },
        { x: -9, z: -96, role: 'heavy' },    { x: 9, z: -98, role: 'rpg' },
        { x: -20, z: -108, role: 'sniper' }, { x: 20, z: -110, role: 'sniper' },
        { x: -6, z: -116, role: 'rusher' },  { x: 6, z: -118, role: 'rifle' },
        { x: -14, z: -124, role: 'heavy' },  { x: 14, z: -126, role: 'rpg' },
      ]);
      this.hud.setObjective('2-BOSQICH: QORLI QIYALIKDAN TUSHAYOTGAN ASOSIY HUJUMNI TO\'XTATING!');
      this._syncWardHud();
      this.radio.play([
        { speaker: 'MAYOR AKROM (SHTAB)', text: 'Tarpeda, Siroj! Sanitar Mi-8 vertolyoti yo\'lga chiqdi. Ungacha tibbiy korpusni joningiz boricha himoya qiling!', dur: 5.0 },
      ]);
    } else if (sector === 3) {
      sound.stopBaseSiren();
      // Dushman qanotlardan aylanib bevosita Tibbiy Bo'limga bostirib boradi!
      this.spawner.spawnWave([
        { x: -22, z: -28, role: 'rusher' }, { x: 22, z: -28, role: 'rusher' },
        { x: -16, z: -18, role: 'cqb' },    { x: 16, z: -18, role: 'cqb' },
        { x: -10, z: -36, role: 'heavy' },  { x: 10, z: -36, role: 'rpg' },
        { x: -18, z: -45, role: 'rusher' }, { x: 18, z: -45, role: 'rifle' },
        { x: -6, z: -32, role: 'rusher' },  { x: 6, z: -32, role: 'cqb' },
      ]);
      this.hud.setObjective('3-BOSQICH: DIQQAT! TIBBIY BO\'LIMGA QANOTLARDAN SHTURM BOSHLANDI — ORQAGA QAYTING!');
      this._syncWardHud();
      this.radio.play([
        { speaker: "SIROJ PO'LATOV", text: 'TARPEDA, ORQAGA!! Qanotdan diversantlar bevosita Kapitan Ali yotgan tibbiy binoga yugurishyapti!', dur: 4.8 },
      ]);
    } else if (sector === 4) {
      // Vertolyot maydonchasi (z = -185) oldida dushman BTR-80 va to'siq guruhi!
      this.vehicles.addBTR({
        x: 0, z: -178, ry: 0, faction: 'enemy',
        waypoints: [new THREE.Vector3(-8, 0, -172), new THREE.Vector3(8, 0, -172)],
      });
      this.spawner.spawnWave([
        { x: -14, z: -148, role: 'rifle' },  { x: 14, z: -150, role: 'rpg' },
        { x: -8, z: -162, role: 'heavy' },   { x: 8, z: -164, role: 'rusher' },
        { x: -16, z: -176, role: 'sniper' }, { x: 16, z: -176, role: 'rifle' },
        { x: -5, z: -190, role: 'rifle' },   { x: 5, z: -190, role: 'heavy' },
      ]);
      this.hud.setObjective('4-BOSQICH: KAPITAN ALINI EVAKUATSIYA QILISH UCHUN VERTOLYOT MAYDONCHASINI (Z=-185) TOZALANG!');
      this._syncWardHud();
      this.radio.play([
        { speaker: 'SANITAR MI-8 UCHUVCHISI', text: 'OPER 707, qo\'nish maydonchasida dushman BTR-80 turibdi! Uni yo\'q qilsangizgina Kapitan Alini olib keta olamiz!', dur: 5.2 },
      ]);
    }
  }

  _syncWardHud() {
    const rem = this.spawner.remaining() + this.vehicles.aliveEnemyVehicles().length;
    this.hud.setWaveCounter(rem > 0 ? `DUSHMAN: ${rem}` : null);
    this.hud.setStopwatch(`KAPITAN ALI PALATASI: ${Math.max(0, Math.round(this.aliWardHp))}%`);
  }

  _onUpdateMission(dt, _worldTime, enemyCallbacks) {
    this.medBeepTimer += dt;
    if (this.player.pos.distanceTo(this.wardCenter) < 15 && this.medBeepTimer > 2.2) {
      this.medBeepTimer = 0;
      sound.medicalMonitorBeep(false);
    }

    // Dushman tibbiy bo'limga juda yaqin kelsa, palataga o'q uzib zarar yetkazadi!
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.pos.distanceTo(this.wardCenter) < 16) {
        this.aliWardHp -= dt * 5.2;
        this._syncWardHud();
        if (this.aliWardHp <= 0) {
          this.hud.showToast('TIBBIY BO\'LIM QULADI — KAPITAN ALINI HIMOYA QILA OLMADINGIZ!');
          enemyCallbacks?.onHitPlayer?.(999, this.wardCenter);
          break;
        }
      }
    }
  }

  _checkSectorClear() {
    this._syncWardHud();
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
      this.saveCheckpoint(4);
      this.sector = 4;
      this._onEnterSector(4);
    } else if (this.sector === 4 && this.victoryTimer < 0) {
      sound.objectiveComplete();
      this.hud.setStopwatch(null);
      // Ittifoqchi evakuatsiya Mi-8 vertolyoti qo'nishga keladi!
      this.helis.spawnTroopDropMi8({
        dropPos: new THREE.Vector3(0, getTerrainHeight(0, -185), -185),
        faction: 'ally',
      });
      this.hud.setObjective('7-QISM BAJARILDI — KAPITAN ALI SHAHAR SHIFOXONASIGA YUBORILDI!');
      this.radio.play([
        { speaker: "SIROJ PO'LATOV", text: 'Uddaladik, Tarpeda! Shifokorlar Kapitan Alini bortga chiqarishdi — endi shahar markaziy shifoxonasida xavfsiz bo\'ladi!', dur: 5.2 },
        { speaker: 'MAYOR AKROM (SHTAB)', text: 'Rahmat, yigitlar! Aliga eng kuchli jarrohlar qaraydi. Siz ikkovingiz esa Forish poligoniga yo\'l olasiz — yangi zirhli texnika sinovi kutmoqda!', dur: 5.6 },
      ]);
      this.completeMission(7.5, 'CHIMYON MUDOFAASI', `KAPITAN ALI QUTQARILDI (${Math.round(this.aliWardHp)}%)`);
    }
  }
}
