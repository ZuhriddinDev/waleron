import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, makeBoxCollider } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import { sound } from '../../audio/sound.js';

/**
 * OPER 707 — 8-QISM: "FORISH: YANGI KUCH" (ID: 108)
 * Kapitan Ali shahar shifoxonasiga yuborilgan. Tarpeda va Siroj Forish tog'-dasht poligonida!
 * To'liq interaktiv mashg'ulotlar:
 *  1-bosqich: Qurollarni sinash (AK-74, SVD, PKM nishonlarini urish)
 *  2-bosqich: Haqiqiy BTR-80 ga [E] minib haydash va 14.5mm pulemyotdan 3 ta nishonni yo'q qilish
 *  3-bosqich: Haqiqiy T-72 Tankiga [E] minib haydash va 125mm to'pdan 4 ta zirhli nishonni portlatish!
 *  4-bosqich: Siroj bilan jonli taktik mashq -> Serjantdan kutilmagan dahshatli xabar (Kapitan Ali o'g'irlandi!).
 */
export class Oper707Mission8 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 108,
      partNum: 8,
      title: 'Forish: Yangi Kuch',
      includeAliInSquad: false,
      deployCaption: '◈ FORISH HARBIY POLIGONI · 11:00 — ZIRHLI TEXNIKA VA QUROL SINOVI...',
      briefingLines: [
        'OPER 707 — 8-QISM: "FORISH: YANGI KUCH"',
        'Hudud: Forish dala o\'quv poligoni · Ishtirokchilar: Tarpeda va Siroj Po\'latov',
        'Mashg\'ulot: 1) Qurol poligoni · 2) BTR-80 boshqarish · 3) T-72 Tank va 125mm to\'p · 4) Taktik shturm',
        'Eslatma: Texnikaga chiqish/tushish — [E], kamera ko\'rinishini almashtirish — [V].',
      ],
      briefingDialogues: [
        { speaker: 'MAYOR AKROM (SHTAB)', text: 'Tarpeda, Siroj! Oldindagi operatsiyalarda dushmanning og\'ir bazalarini yorib kirish uchun o\'zingiz ham BTR va Tankni mukammal boshqarishingiz shart.', dur: 5.5 },
        { speaker: "SIROJ PO'LATOV", text: 'Ana bu haqiqiy bayram-ku, Tarpeda! Bugun T-72 tankining 125 millimetrli to\'pidan kim aniqroq otishini ko\'ramiz!', dur: 5.0 },
      ],
    });

    setActiveTerrain({
      minZ: -310,
      maxZ: 30,
      freeBounds: { minX: -65, maxX: 65, minZ: -300, maxZ: 26 },
      centerX: () => 0,
      halfWidth: () => 65,
      height(x, z) {
        const berm = Math.max(0, Math.abs(x) - 56) * 0.55;
        const gentle = Math.sin(x * 0.06 + z * 0.05) * 0.25;
        return berm + gentle;
      },
    });

    this.infantryTargets = [];
    this.btrTargets = [];
    this.tankTargets = [];
    this._buildEnvironment();
  }

  _buildEnvironment() {
    this.scene.background = new THREE.Color(0x6395c9);
    this.scene.fog = new THREE.FogExp2(0xa8c2d8, 0.0045);

    const hemi = new THREE.HemisphereLight(0xfff4de, 0x5c5340, 1.3);
    const sun = new THREE.DirectionalLight(0xfff2d6, 2.55);
    sun.position.set(55, 85, 35);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -120; sc.right = 120; sc.top = 120; sc.bottom = -120; sc.near = 5; sc.far = 310;
    this.root.add(hemi, sun);

    this.map = createMapHelpers(this.root, this.colliders, {
      rockColor: 0x8f7a5e,
      cliffColor: 0x736049,
      leafColor: 0x4b6135,
    });
    this.barrels = this.map.barrels;

    this.map.buildTerrainMesh({
      width: 175,
      length: 375,
      zCenter: -145,
      segX: 92,
      segZ: 230,
      groundColor: 0x8f7d5c, // Forish cho'l-dasht tuprog'i!
      cliffRise: 1.8,
    });

    // Otish marjasi (z = 6)
    for (const sx of [-8, 0, 8]) {
      this.map.addSandbagWall(sx, 6, 4.2, 0);
    }
    this.ammoCrates.addCrate(-3.5, 8);
    this.ammoCrates.addCrate(3.5, 8);
    this.map.addWatchtower(-24, 10, 5.5);

    // 1-BOSQICH: 6 ta piyoda o'quv nishoni (AK-74, PKM va uzoq SVD nishonlari)
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
    const infCoords = [[-9, -22], [-3, -26], [3, -26], [9, -22], [-6, -58], [6, -64]];
    for (const [tx, tz] of infCoords) {
      const ty = getTerrainHeight(tx, tz);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.55, 0.14), redMat.clone());
      board.position.set(tx, ty + 0.85, tz);
      board.castShadow = true;
      this.root.add(board);
      this.infantryTargets.push({
        mesh: board,
        pos: new THREE.Vector3(tx, ty + 0.85, tz),
        hp: 45,
        alive: true,
      });
    }

    // 2-BOSQICH: BTR-80 yo'nalishi va 3 ta zirhli kuzov nishoni (z = -95 .. -145)
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, metalness: 0.4, roughness: 0.5 });
    for (const [bx, bz] of [[-18, -98], [16, -118], [-12, -142]]) {
      const by = getTerrainHeight(bx, bz);
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.7, 4.2), orangeMat.clone());
      hull.position.set(bx, by + 0.85, bz);
      hull.castShadow = true;
      this.root.add(hull);
      this.colliders.push(makeBoxCollider(bx, by + 0.85, bz, 2.6, 1.7, 4.2, 'metal'));
      this.btrTargets.push({ mesh: hull, pos: new THREE.Vector3(bx, by + 0.9, bz), hp: 140, alive: true });
    }

    // 3-BOSQICH: T-72 Tank poligoni va 4 ta yirik Zirhli Tank Nishoni (z = -195 .. -265)
    const yellowArmorMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.5, roughness: 0.45 });
    for (const [kx, kz] of [[-24, -198], [22, -212], [-18, -242], [20, -258]]) {
      const ky = getTerrainHeight(kx, kz);
      const g = new THREE.Group();
      g.position.set(kx, ky, kz);
      const low = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.4, 5.6), yellowArmorMat.clone());
      low.position.y = 0.7;
      const tur = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 0.8, 10), yellowArmorMat.clone());
      tur.position.y = 1.75;
      g.add(low, tur);
      this.root.add(g);
      this.colliders.push(makeBoxCollider(kx, ky + 1.0, kz, 3.4, 2.0, 5.6, 'metal'));
      this.tankTargets.push({ mesh: g, pos: new THREE.Vector3(kx, ky + 1.0, kz), hp: 180, alive: true });
    }

    // 4-bosqich Taktik Shaharcha maydoni (z = -165)
    this.map.addBunker(0, -172);
    this.ammoCrates.addCrate(0, -162);
  }

  /** Piyoda va BTR nishonlariga o'q tegishini tekshirish */
  raycastTargets(origin, dir, maxDist) {
    const activeSet = this.sector === 1 ? this.infantryTargets : this.sector === 2 ? this.btrTargets : [];
    for (const t of activeSet) {
      if (!t.alive) continue;
      const toT = t.pos.clone().sub(origin);
      const proj = toT.dot(dir);
      if (proj < 0 || proj > maxDist) continue;
      const closest = origin.clone().addScaledVector(dir, proj);
      const hitRad = this.sector === 1 ? 0.85 : 2.2;
      if (closest.distanceTo(t.pos) <= hitRad) {
        t.hp -= 38;
        if (t.hp <= 0) {
          t.alive = false;
          t.mesh.rotation.x = -Math.PI / 2.1;
          t.mesh.position.y -= 0.45;
          this.particles.spawnExplosion(t.pos, this.sector === 2 ? 1.4 : 0.45);
          sound.objectiveComplete();
          this._checkSectorClear();
        }
        return { point: closest, headshot: false, friendly: false };
      }
    }
    return null;
  }

  /** BTR avtopushkasi yoki T-72 125mm snaryadi poligon nishoniga urilganda */
  _onRangeTargetShellHit(pos, rad, dmg) {
    const list = this.sector === 2 ? this.btrTargets : this.sector === 3 ? this.tankTargets : [];
    for (const t of list) {
      if (!t.alive) continue;
      if (t.pos.distanceTo(pos) <= rad + 2.8) {
        t.hp -= dmg;
        if (t.hp <= 0) {
          t.alive = false;
          t.mesh.visible = false;
          this.particles.spawnExplosion(t.pos, 2.2);
          sound.explosion(t.pos);
          this.hud.showToast('POLIGON ZIRHLI NISHONI YO\'Q QILINDI!');
          this._checkSectorClear();
        }
      }
    }
  }

  _onEnterSector(sector) {
    this.interactables = [];

    if (sector === 1) {
      this.vehicles.clear();
      this.player.reset(new THREE.Vector3(0, getTerrainHeight(0, 14), 14), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: false });

      // Poligonda BTR-80 va T-72 Tank tayyor turadi!
      this.forishBtr = this.vehicles.addBTR({ x: -12, z: 2, ry: 0, faction: 'ally', driveable: false });
      this.forishTank = this.vehicles.addTank({ x: 14, z: -128, ry: 0, faction: 'ally', driveable: false });

      this.hud.setObjective('1-BOSQICH: QUROL SINOVI — AK-74, SVD VA PKM BILAN 6 TA POLIGON NISHONINI URING');
      this.hud.setWaveCounter(`NISHONLAR: ${this.infantryTargets.filter((t) => t.alive).length} / 6`);
      this.radio.play([
        { speaker: "SIROJ PO'LATOV", text: 'Qani, Tarpeda, avval qo\'lni qizitib olamiz! Yaqindagi 4 ta va uzoqdagi 2 ta snayper nishonini yiqit!', dur: 4.9 },
      ]);
    } else if (sector === 2) {
      if (!this.forishBtr) {
        this.forishBtr = this.vehicles.addBTR({ x: -12, z: 2, ry: 0, faction: 'ally', driveable: true });
      }
      if (!this.forishMrap) {
        this.forishMrap = this.vehicles.addMRAP({ x: 11, z: 2, ry: 0, faction: 'ally', driveable: true });
      }
      if (!this.forishTank) {
        this.forishTank = this.vehicles.addTank({ x: 14, z: -128, ry: 0, faction: 'ally', driveable: false });
      }
      this.forishBtr.driveable = true;
      this.hud.setObjective('2-BOSQICH: CHAPDAGI BTR-80 GA MINING [E], OLDINGA HAYDANG VA 14.5MM TO\'PDAN 3 TA ZIRHLI NISHONNI YO\'Q QILING!');
      this.hud.setWaveCounter(`BTR NISHONLARI: ${this.btrTargets.filter((t) => t.alive).length} / 3`);
      this.radio.play([
        { speaker: "SIROJ PO'LATOV", text: 'Zo\'r! Endi chap tomondagi BTR-80 yoniga borib [E] tugmasini bos — men ham bortga chiqaman! WASD bilan haydab, sichqoncha bilan 3 ta nishonni majaqlab tashla!', dur: 5.6 },
      ]);
    } else if (sector === 3) {
      if (this.vehicles.controlled === this.forishBtr) {
        this.vehicles.dismountVehicle(this.player, this.squad);
      }
      if (this.forishBtr) this.forishBtr.driveable = false;
      if (!this.forishTank) {
        this.forishTank = this.vehicles.addTank({ x: 14, z: -128, ry: 0, faction: 'ally', driveable: true });
      }
      this.forishTank.driveable = true;

      this.hud.setObjective('3-BOSQICH: T-72 TANKIGA (X=14, Z=-128) MINING [E] VA 125MM TO\'PDAN 4 TA TANK NISHONINI PORTLATING! ([V] KAMERA)');
      this.hud.setWaveCounter(`T-72 NISHONLARI: ${this.tankTargets.filter((t) => t.alive).length} / 4`);
      this.radio.play([
        { speaker: "SIROJ PO'LATOV", text: 'Navbat poligon qiroliga — T-72 Tankiga! O\'ng tomondagi tank yoniga borib [E] bosib min, [V] bilan 3-shaxs yoki nishon kamerasini tanla va 4 ta nishonni kulini ko\'kka sovur!', dur: 6.0 },
      ]);
    } else if (sector === 4) {
      if (this.vehicles.controlled) {
        this.vehicles.dismountVehicle(this.player, this.squad);
      }
      if (this.forishTank) this.forishTank.driveable = false;

      // Siroj bilan qo'shma jonli taktik mashg'ulot (o'quv shturm imitatsiyasi)
      this.spawner.spawnWave([
        { x: -12, z: -162, role: 'rifle' }, { x: 12, z: -162, role: 'rifle' },
        { x: -6, z: -170, role: 'cqb' },    { x: 6, z: -170, role: 'cqb' },
        { x: -10, z: -178, role: 'rusher' },{ x: 10, z: -178, role: 'heavy' },
      ]);
      this.hud.setObjective('4-BOSQICH: SIROJ BILAN QO\'SHMA TAKTIK SHTURM MASHQINI YAKUNLANG (Z=-172 BUNKER)');
      this.hud.setWaveCounter(`TAKTIK MASHQ: ${this.spawner.remaining()}`);
      this.radio.play([
        { speaker: "SIROJ PO'LATOV", text: 'Haqiqiy tankchi ekansan-ku, Tarpeda! Endi oxirgi mashq — markaziy o\'quv bunkerini ikkovimiz shturm bilan tozalaymiz!', dur: 5.0 },
      ]);
    }
  }

  _checkSectorClear() {
    if (this.sector === 1) {
      const rem = this.infantryTargets.filter((t) => t.alive).length;
      this.hud.setWaveCounter(rem > 0 ? `NISHONLAR: ${rem} / 6` : null);
      if (rem === 0) {
        this.saveCheckpoint(2);
        this.sector = 2;
        this._onEnterSector(2);
      }
    } else if (this.sector === 2) {
      const rem = this.btrTargets.filter((t) => t.alive).length;
      this.hud.setWaveCounter(rem > 0 ? `BTR NISHONLARI: ${rem} / 3` : null);
      if (rem === 0) {
        this.saveCheckpoint(3);
        this.sector = 3;
        this._onEnterSector(3);
      }
    } else if (this.sector === 3) {
      const rem = this.tankTargets.filter((t) => t.alive).length;
      this.hud.setWaveCounter(rem > 0 ? `T-72 NISHONLARI: ${rem} / 4` : null);
      if (rem === 0) {
        this.saveCheckpoint(4);
        this.sector = 4;
        this._onEnterSector(4);
      }
    } else if (this.sector === 4) {
      const rem = this.spawner.remaining();
      this.hud.setWaveCounter(rem > 0 ? `TAKTIK MASHQ: ${rem}` : null);
      if (rem === 0 && this.victoryTimer < 0) {
        sound.startBaseSiren();
        this.hud.setObjective('FAVQULODDA XABAR — SHAHAR SHIFOXONASIDAN KAPITAN ALI O\'G\'IRLAB KETILDI!!');
        this.radio.play([
          { delay: 200,  speaker: 'SERJANT (FAVQULODDA KANAL)', text: 'O\'rtoq Mayor! OPER 707! Fojia yuz berdi — niqobli qurolli guruh shahar shifoxonasiga bostirib kirib, yarador Kapitan Alini o\'g\'irlab ketishdi!!', dur: 5.8, mystery: true },
          { delay: 6300, speaker: "SIROJ PO'LATOV", text: 'NIMA?! KAPITAN ALINI?! Tarpeda, eshitdingmi?! U hali yarador edi-ku!!', dur: 4.5 },
          { delay: 11200, speaker: 'MAYOR AKROM (SHTAB)', text: 'Tarpeda, Siroj! Mashg\'ulot bekor qilindi — darhol vertolyotga chiqing! Kapitan Alini yerning tagidan bo\'lsa ham topamiz!', dur: 5.2 },
        ]);
        this.completeMission(17.2, 'FORISH POLIGONI YAKUNLANDI', 'FAVQULODDA TREVOGA: KAPITAN ALI O\'G\'IRLANDI');
      }
    }
  }
}
