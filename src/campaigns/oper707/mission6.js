import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, makeBoxCollider } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import { createStoryCharacter3D } from './shared/worldKit.js';
import { buildMi8TransportMesh, buildMi24Mesh, spinHeliRotors } from '../../entities/helicopter.js';
import { updateSoldierAnimation } from '../../entities/characterRig.js';
import { sound } from '../../audio/sound.js';

/**
 * WALERON — 6-BOB: "OPER 707 TAYYORGARLIGI" (ID: oper707_06)
 *  - OPER 707 maxsus harbiy poligonda yuqori darajadagi tayyorgarlik o‘taydi:
 *    1) Avtomat, Snayper (SVD) va RPG-7 otish poligoni (Siroj va Kapitan Ali mustaqil faol mashq qiladi!)
 *    2) BTR haydash, XM8 Tankdan zirhli nishonga o‘t ochish hamda Vertolyot va Aloqa mashg‘uloti
 *    3) Favqulodda signal: Mayor Akrom — "Kod 707." / Tarpeda — "Qaytaraman, 707." -> Sirena -> Qurol tanlash [E] -> Zirhli mashinaga chiqish [E]!
 */
export class Oper707Mission6 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 'oper707_06',
      partNum: 6,
      title: 'OPER 707 tayyorgarligi',
      loadoutType: 'oper707',
      includeAliInSquad: false,
      deployCaption: '◈ 6-BOB: OPER 707 MAXSUS O‘QUV POLIGONI...',
      briefingLines: [
        '6-BOB: OPER 707 TAYYORGARLIGI',
        'Hudud: OPER 707 maxsus taktik va zirhli texnika o‘quv bazasi',
        'Mashg‘ulotlar: Miltiq, Snayper, RPG, BTR haydash, Tank o‘t ochish, Vertolyot va Aloqa',
        'Vazifa: Barcha jangovar tayyorgarlik bosqichlarini bajaring va doimiy shaylikni saqlang.',
      ],
      briefingDialogues: [
        { speaker: 'KAPITAN ALI', text: '"OPER 707, bugun to‘liq jangovar sinov kuni: merganlik, RPG, zirhli texnika va havo-aloqa mashqi!"', dur: 4.8 },
        { speaker: 'SIROJ PO‘LATOV', text: '"Tarpeda, kel, kim aniqroq urishini ko‘ramiz — 100 metrlik nishonlar tayyor!"', dur: 4.4 },
      ],
    });

    setActiveTerrain({
      minZ: -140,
      maxZ: 85,
      freeBounds: { minX: -62, maxX: 62, minZ: -135, maxZ: 80 },
      centerX() {
        return 0;
      },
      halfWidth() {
        return 58;
      },
      height(x, z) {
        const edge = Math.max(0, Math.max(Math.abs(x) - 52, Math.abs(z + 25) - 98));
        return edge * edge * 0.05;
      },
    });

    this.shotsOnRange = 0;
    this.rpgHitDone = false;
    this.armorHits = 0;
    this.commsChecked = false;
    this.gearSelected = false;
    this.sirojFireCd = 1.6;

    this._buildEnvironment();
  }

  _buildEnvironment() {
    this.scene.background = new THREE.Color(0x649ed0);
    this.scene.fog = new THREE.FogExp2(0x90bce0, 0.0036);

    const hemi = new THREE.HemisphereLight(0xe0f2ff, 0x4b5342, 1.48);
    const sun = new THREE.DirectionalLight(0xfff4dc, 2.75);
    sun.position.set(55, 92, 40);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -105; sc.right = 105; sc.top = 105; sc.bottom = -105; sc.near = 5; sc.far = 280;
    this.root.add(hemi, sun);

    this.map = createMapHelpers(this.root, this.colliders, {
      partNum: this.partNum,
      rockColor: 0x5c6470,
      cliffColor: 0x444c58,
      leafColor: 0x26472d,
    });
    this.barrels = this.map.barrels;

    this.map.buildTerrainMesh({
      width: 145,
      length: 250,
      zCenter: -28,
      segX: 84,
      segZ: 180,
      groundColor: 0x5d6452,
      cliffRise: 2.0,
    });

    // Asfalt mashg'ulot maydoni
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(88, 120),
      new THREE.MeshStandardMaterial({ color: 0x3f454e, roughness: 0.88 })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(0, 0.03, 12);
    pad.receiveShadow = true;
    this.root.add(pad);

    // Shtab va Qurolxona pavilyoni (z = +52)
    this.map.addBunker(0, 56);
    this.map.addWatchtower(-38, 48, 5.8);
    this.map.addWatchtower(38, 48, 5.8);

    // Qurol tanlash va jihozlash stoli (Armory Rack: x = -8, z = 44)
    this.armoryPos = new THREE.Vector3(-8.5, 0, 44);
    const rack = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.0, 1.5), this.map.mats.wood);
    rack.position.set(-8.5, 0.5, 44);
    rack.castShadow = true;
    this.root.add(rack);
    this.colliders.push(makeBoxCollider(-8.5, 0.5, 44, 5.8, 1.0, 1.5, 'wood'));
    this.ammoCrates.addCrate(-12.5, 44);
    this.ammoCrates.addCrate(0, 18);

    // 1-ZONA: Miltiq, Snayper va RPG otish chizig'i (x = -18..+6, z = 18 -> nishonlar z = -25 va z = -55 da!)
    this.map.addSandbagWall(-12, 16, 4.5, 0);
    this.map.addSandbagWall(-4, 16, 4.5, 0);
    this.map.addSandbagWall(4, 16, 4.5, 0);

    this.rifleTargets = new Set();
    const targetMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
    for (const [tx, tz] of [[-12, -22], [-6, -28], [0, -34], [6, -24]]) {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.7, 0.18), targetMat);
      stand.position.set(tx, 0.9, tz);
      stand.castShadow = true;
      this.root.add(stand);
      const plate = makeBoxCollider(tx, 0.9, tz, 1.0, 1.7, 0.25, 'metal');
      this.colliders.push(plate);
      this.rifleTargets.add(plate);
      this.map.addBarrel(tx + 0.9, tz + 0.8);
    }

    // RPG va Tank og'ir zirhli nishon maketlari (z = -72 .. -88)
    this.rpgBunkerPos = new THREE.Vector3(-4, 1.2, -62);
    const hulkMat = new THREE.MeshStandardMaterial({ color: 0x4b3b30, metalness: 0.5, roughness: 0.7 });
    this.rangeTargets = [];
    for (const [hx, hz] of [[-4, -62], [18, -78], [30, -84]]) {
      const hulk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.8, 5.4), hulkMat);
      hulk.position.set(hx, 0.9, hz);
      hulk.castShadow = true;
      this.root.add(hulk);
      const target = makeBoxCollider(hx, 0.9, hz, 3.2, 1.8, 5.4, 'metal');
      this.rangeTargets.push(target);
      this.colliders.push(target);
      this.map.addBarrel(hx - 2.0, hz + 2.2);
    }

    // 2-ZONA: Vertolyot va Aloqa stansiyasi (x = -28, z = 6)
    this.parkingBay = this.routePoint(-15, -5, 'TEXNIKA QABULI');
    this.commsPos = new THREE.Vector3(-24, 0, 8);
    const commsTable = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.95, 1.2), this.map.mats.steel);
    commsTable.position.set(-24, 0.48, 8);
    this.root.add(commsTable);
    this.colliders.push(makeBoxCollider(-24, 0.48, 8, 2.4, 0.95, 1.2, 'metal'));

    this.mi8Prop = buildMi8TransportMesh('ally');
    this.mi8Prop.position.set(-32, 1.35, -4);
    this.root.add(this.mi8Prop);

    this.mi35Prop = buildMi24Mesh('ally');
    this.mi35Prop.position.set(-32, 1.65, -24);
    this.root.add(this.mi35Prop);

    // Mustaqil harakatlanuvchi Siroj Po'latov va Kapitan Ali!
    this.sirojActor = createStoryCharacter3D('siroj');
    this.sirojActor.position.set(-12.2, 0, 17.6);
    this.sirojActor.rotation.y = 0;
    this.root.add(this.sirojActor);

    this.aliActor = createStoryCharacter3D('ali');
    this.aliActor.position.set(7.2, 0, 18.5);
    this.aliActor.rotation.y = 0.4;
    this.root.add(this.aliActor);
  }

  _spawnPolygonVehicles() {
    this.vehicles.dispose();
    // Haydab mashq qilish uchun BTR-80AK, MRAP va XM8 Tank!
    this.trainBTR = this.vehicles.addBTR({ x: 16, z: 16, ry: 0, faction: 'ally', driveable: true });
    this.trainTank = this.vehicles.addTank({ x: 28, z: 16, ry: 0, faction: 'ally', driveable: true });
    this.deployMRAP = this.vehicles.addMRAP({ x: 8, z: 42, ry: Math.PI, faction: 'ally', holdPosition: true });
  }

  _onEnterSector(sector) {
    this.interactables = [];
    this._toS2 = false;
    this._toS3 = false;
    sound.stopBaseSiren();
    this._spawnPolygonVehicles();

    if (sector === 1) {
      // 1-BOSQICH: Miltiq, Snayper va RPG otish sinovi
      this._toS2 = false;
      this.shotsOnRange = 0;
      this.rpgHitDone = false;
      this.player.reset(new THREE.Vector3(-3.5, 0, 22), 0);
      this.player.refillAllAmmo();

      // Stol ustida SVD, PKP, SR-3M va RPG tayyor turadi
      this.pickups.spawnDroppedWeapon({ weaponId: 'svd', pos: new THREE.Vector3(-4.8, 0.2, 17.5), yaw: 0 });
      this.pickups.spawnDroppedWeapon({ weaponId: 'rpg', pos: new THREE.Vector3(3.2, 0.2, 17.5), yaw: 0 });

      this.hud.showToast('1-MASHQ: AVTOMAT, SNAYPER VA RPG POLIGONI');
      this.hud.setObjective('QIZIL NISHONLARGA 6 MARTA TEKKIZING · KEYIN RPG MAKETI', new THREE.Vector3(-6, 1, -28));
      return;
    }

    if (sector === 2) {
      // 2-BOSQICH: BTR / XM8 Tank zirhli mashg'uloti hamda Vertolyot va Aloqa mashqi!
      this._toS3 = false;
      this.armorHits = 0;
      this.parked = false;
      this.commsChecked = false;
      if (this.player.pos.distanceTo(new THREE.Vector3(16, 0, 16)) > 40) {
        this.player.reset(new THREE.Vector3(12, 0, 18), -0.6);
      }

      this.hud.showToast('2-MASHQ: BTR VA TANK POLIGONI HAMDA ALOQA TEKSHIRUVI');
      this.hud.setObjective('BTR YOKI TANKGA CHIQIB [E] ZIRHLI MAKETGA 2 ZARBA BERING', new THREE.Vector3(22, 1, 16));

      this.radio.play([
        { delay: 300, speaker: 'KAPITAN ALI', text: '"Yaxshi otish! Endi o‘ng qanotdagi BTR-80AK yoki XM8 tankiga o‘tirib zirhli nishonlarga zarba bering, so‘ng aloqa punktini tekshiring!"', dur: 5.2 },
      ]);

      const comms = this.addInteractable({
        pos: this.commsPos,
        radius: 4.5,
        label: 'VERTOLYOT PARVOZ VA HARBIY ALOQA MASHQINI TASDIQLASH',
        onUse: () => {
          this.commsChecked = true;
          sound.radioRestore();
          this.hud.showToast('VERTOLYOT VA ALOQA TIZIMI TASDIQLANDI!');
          this._checkStage2Done();
        },
      });
      comms.disabled = true;
      this.commsInteraction = comms;
      return;
    }

    if (sector === 3) {
      // 3-BOSQICH: FAVQULODDA TREVOGA — "KOD 707!" -> Qurol tanlash -> Zirhli mashinaga chiqish!
      if (this.vehicles.controlled) {
        this.vehicles.dismountVehicle(this.player, this.squad);
      }
      this.gearSelected = false;
      sound.startBaseSiren();

      this.hud.showToast('⚠ FAVQULODDA TREVOGA: KOD 707!');
      this.hud.setObjective('QUROLXONA STOLIDAN JANGOVAR QUROLLARNI TANLANG [E]', this.armoryPos);

      // O'yinchi istagan qurolini olishi uchun boy arsenal
      this.pickups.spawnDroppedWeapon({ weaponId: 'pkp', pos: new THREE.Vector3(-10.5, 1.05, 44), yaw: 0 });
      this.pickups.spawnDroppedWeapon({ weaponId: 'sr3m', pos: new THREE.Vector3(-8.5, 1.05, 44), yaw: 0 });
      this.pickups.spawnDroppedWeapon({ weaponId: 'vityaz', pos: new THREE.Vector3(-6.5, 1.05, 44), yaw: 0 });

      this.radio.play([
        { delay: 200, speaker: 'MAYOR AKROM (FAVQULODDA ALOQA)', text: '"Kod 707."', dur: 2.4 },
        { delay: 2800, speaker: 'TARPEDA', text: '"Qaytaraman, 707."', dur: 2.5 },
        { delay: 5600, speaker: 'MAYOR AKROM (FAVQULODDA ALOQA)', text: '"Xalqaro aeroportga qurolli terrorchilar hujum qildi! Tinch fuqarolar xavf ostida — qurollanib darhol zirhli mashinalarga chiqing!"', dur: 5.8 },
        { delay: 11700, speaker: 'KAPITAN ALI', text: '"Eshitdinglarmi?! OPER 707 — qurol tanlang va zirhli karvonga yuguring!"', dur: 4.2 },
      ]);

      this.addInteractable({
        pos: this.armoryPos,
        radius: 4.8,
        label: 'JANGOVAR QUROL VA UKOL ZAXIRASINI OLISH',
        onUse: () => {
          this.gearSelected = true;
          this.player.refillAllAmmo();
          this.player.stims = 3;
          sound.objectiveComplete();
          const boardVehiclePos = new THREE.Vector3(8, 0, 42);
          this.hud.showToast('JIHOZLAR SHAY — ZIRHLI MASHINAGA CHIQING!');
          this.hud.setObjective('AEROPORTGA JO‘NASH UCHUN ZIRHLI MASHINAGA CHIQING [E]', boardVehiclePos);

          this.addInteractable({
            pos: boardVehiclePos,
            radius: 5.8,
            label: 'ZIRHLI MASHINAGA CHIQISH (AEROPORTGA YO‘L OLISH)',
            onUse: () => {
              sound.stopBaseSiren();
              this.completeMission(0.8, 'FAVQULODDA KOD', 'KOD 707 — AEROPORTGA JO‘NALDI');
            },
          });
        },
      });
    }
  }

  onRangeImpact(collider) {
    if (this.sector === 1 && this.shotsOnRange < 6 && this.rifleTargets.has(collider)) {
      this.shotsOnRange++;
      this.hud.showToast(`NISHONGA TEGDI · ${this.shotsOnRange}/6`);
      if (this.shotsOnRange === 6 && !this.rpgHitDone) {
        this.hud.setObjective('RPG BILAN ZIRHLI MAKETNI URING', this.rpgBunkerPos);
      }
      this._checkStage1Done();
    }
  }

  onExplosion(center, radius, source) {
    super.onExplosion(center, radius);
    if (this.sector === 1 && source === 'rocket' && this._hitsRangeTarget(center, 3)) {
      this.rpgHitDone = true;
      this._checkStage1Done();
    }
  }

  _hitsRangeTarget(p, margin) {
    return this.rangeTargets.some(b =>
      p.x >= b.minx - margin && p.x <= b.maxx + margin &&
      p.z >= b.minz - margin && p.z <= b.maxz + margin &&
      p.y >= b.miny - margin && p.y <= b.maxy + margin);
  }

  _onRangeTargetShellHit(pos) {
    if (this.sector === 2 && this.vehicles.controlled && this.armorHits < 2 && this._hitsRangeTarget(pos, 0.45)) {
      this.armorHits++;
      this.hud.showToast(`ZIRHLI NISHON URILDI (${Math.min(2, this.armorHits)}/2)`);
      if (this.armorHits >= 2 && !this.commsChecked) {
        this.hud.setObjective('TEXNIKANI VERTOLYOT YONIDAGI QABUL MAYDONIGA HAYDANG', this.parkingBay);
      }
      this._checkStage2Done();
    }
  }

  _checkStage1Done() {
    if (this.sector === 1 && this.shotsOnRange >= 6 && this.rpgHitDone && !this._toS2) {
      this._toS2 = true;
      sound.objectiveComplete();
      this.saveCheckpoint(2);
      this.startFromSector(2);
    }
  }

  _checkStage2Done() {
    if (this.sector === 2 && (this.armorHits >= 2 && this.commsChecked) && !this._toS3) {
      this._toS3 = true;
      sound.objectiveComplete();
      this.saveCheckpoint(3);
      this.startFromSector(3);
    }
  }

  _onUpdateMission(dt, worldTime) {
    const vehicle = this.vehicles.controlled;
    if (this.sector === 2 && this.armorHits >= 2 && !this.parked && vehicle && vehicle.pos.distanceToSquared(this.parkingBay) < 5 ** 2) {
      this.parked = true;
      this.vehicles.dismountVehicle(this.player, this.squad);
      this.commsInteraction.disabled = false;
      this.hud.setObjective('ALOQA STANSIYASINI TEKSHIRING [E]', this.commsPos);
    }
    // Vertolyotlar parragi mashg'ulot davomida aylanib turadi
    if (this.mi8Prop) spinHeliRotors(this.mi8Prop, dt, 18);
    if (this.mi35Prop) spinHeliRotors(this.mi35Prop, dt, 22);

    // Siroj mustaqil ravishda SVD mergan miltig'idan uzoq nishonlarga o't ochib mashq qiladi!
    this.sirojFireCd -= dt;
    let sirojKick = 0;
    if (this.sector < 3 && this.sirojFireCd <= 0) {
      this.sirojFireCd = 2.6 + Math.random() * 1.4;
      sirojKick = 0.85;
      const muz = this.sirojActor.position.clone().add(new THREE.Vector3(0.15, 1.15, -0.8));
      sound.svdShot(muz, true);
      this.particles.spawnTracer(muz, new THREE.Vector3(-12, 1.1, -22), 0xffe599, 310, 0.032);
    }
    updateSoldierAnimation(this.sirojActor.userData, {
      dt,
      speed: 0,
      crouched: this.sector < 3,
      aiming: true,
      shootKick: sirojKick,
      idleSeed: 1.2,
    });

    // Kapitan Ali o'quv chizig'i bo'ylab yurib mashg'ulotni nazorat qiladi!
    const aliTargetX = this.sector === 3 ? 4.5 : 5.5 + Math.sin(worldTime * 0.6) * 4.2;
    const aliTargetZ = this.sector === 3 ? 41.5 : 18.5;
    const dx = aliTargetX - this.aliActor.position.x;
    const dz = aliTargetZ - this.aliActor.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.2) {
      this.aliActor.position.x += (dx / dist) * Math.min(dist, dt * 2.8);
      this.aliActor.position.z += (dz / dist) * Math.min(dist, dt * 2.8);
      this.aliActor.rotation.y = Math.atan2(-dx, -dz);
    }
    updateSoldierAnimation(this.aliActor.userData, {
      dt,
      speed: dist > 0.2 ? 2.6 : 0,
      walkPhase: worldTime * 3.6,
      aiming: true,
      talking: String(this.hud.activeSpeaker || '').toUpperCase().includes('ALI'),
      idleSeed: 2.5,
    });
  }
}
