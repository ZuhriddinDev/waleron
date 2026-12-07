import { dressAirportApproach, addAirportSmoke } from './shared/AirportDressing.js';
import { pbr } from '../../engine/pbr.js';
import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, makeBoxCollider } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import {
  buildUrbanBoulevard,
  addUrbanVehicle,
  addCityBlockBuilding,
  buildAirportExteriorScene,
  createStoryCharacter3D,
} from './shared/worldKit.js';
import { updateSoldierAnimation } from '../../entities/characterRig.js';
import { sound } from '../../audio/sound.js';

/**
 * WALERON — 7-BOB: "AEROPORT HUJUMI" (ID: oper707_07)
 *  - Xalqaro aeroport tashqi hududiga qurolli terrorchilar hujum qilgan!
 *  - Portlashlar, tutun, shikastlangan avtomobillar, xavfsizlik to‘siqlari, Terminal fasadi va Dispetcherlik minorasi
 *  - Xavf ostida qolgan tinch fuqarolarni himoya qilish va xavfsiz yo‘lakka chiqarish [E]
 *  - Tashqi hududni to‘liq tozalab, Aeroport Bosh Terminali kirish eshigigacha yorib borish!
 */
export class Oper707Mission7 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 'oper707_07',
      partNum: 7,
      title: 'Aeroport hujumi',
      loadoutType: 'oper707',
      includeAliInSquad: true,
      deployCaption: '◈ 7-BOB: XALQARO AEROPORT TASHQI HUDUDI · KOD 707...',
      briefingLines: [
        '7-BOB: AEROPORT HUJUMI',
        'Hudud: Xalqaro aeroport tashqi maydoni va uchib ketish estakadasi',
        'Vaziyat: Qurolli guruh tashqi nazorat postlarini portlatgan, tinch fuqarolar qamalda',
        'Vazifa: Fuqarolarni himoya qilgan holda terrorchilarni yo‘q qiling va Terminal eshigiga yetib boring.',
      ],
      briefingDialogues: [
        { speaker: 'MAYOR AKROM (SHTAB)', text: '"OPER 707, aeroport kirish maydonida portlashlar yuz berdi! Maydonda tinch fuqarolar qolib ketgan — ehtiyotkor va aniq o‘t oching!"', dur: 5.4 },
        { speaker: 'KAPITAN ALI', text: '"Diqqat, OPER 707! Avval fuqarolar panalangan nuqtalarni himoyaga olamiz, so‘ng Terminal bosh eshigiga yorib kiramiz!"', dur: 5.0 },
      ],
    });

    setActiveTerrain({
      minZ: -255,
      maxZ: 34,
      freeBounds: { minX: -28, maxX: 28, minZ: -242, maxZ: 28 },
      centerX() {
        return 0;
      },
      halfWidth() {
        return 26;
      },
      height() {
        return 0;
      },
    });

    this.civilians = [];
    this.smokePoints = [];
    this.civiliansEvacuated = 0;

    this._buildEnvironment();
  }

  _buildEnvironment() {
    this.scene.background = new THREE.Color(0x5c6d7e);
    this.scene.fog = new THREE.FogExp2(0x768594, 0.0052);

    const hemi = new THREE.HemisphereLight(0xdbe8f5, 0x3b424a, 1.42);
    const sun = new THREE.DirectionalLight(0xffd7ab, 2.55);
    sun.position.set(46, 82, 34);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -95; sc.right = 95; sc.top = 95; sc.bottom = -95; sc.near = 5; sc.far = 270;
    this.root.add(hemi, sun);

    this.map = createMapHelpers(this.root, this.colliders, {
      partNum: this.partNum,
      rockColor: 0x64748b,
      cliffColor: 0x475569,
    });
    this.barrels = this.map.barrels;

    const pavement = pbr.groundTextures(24, 68);
    const tarmac = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 310),
      new THREE.MeshStandardMaterial({ color: 0x666d72, map: pavement.map, bumpMap: pavement.bumpMap, bumpScale: 0.105, roughness: 0.91 })
    );
    tarmac.rotation.x = -Math.PI / 2;
    tarmac.position.set(0, 0.01, -110);
    tarmac.receiveShadow = true;
    this.root.add(tarmac);

    buildUrbanBoulevard(this.root, this.colliders, { zStart: 28, zEnd: -236, roadWidth: 18 });
    dressAirportApproach(this.root);

    // Yon yordamchi aeroport inshootlari (Avtoturargoh va Yuk omborlari)
    addCityBlockBuilding(this.root, this.colliders, -34, -65, 16, 12, 28, 0x4b5563);
    addCityBlockBuilding(this.root, this.colliders, 34, -95, 16, 12, 28, 0x475569);
    addCityBlockBuilding(this.root, this.colliders, -34, -155, 16, 14, 28, 0x334155);

    // Asosiy Terminal Fasadi va ATC Dispetcherlik Minorasi (z = -238)
    this.airport = buildAirportExteriorScene(this.root, this.colliders, -238);

    // Xavfsizlik beton to'siqlari, shikastlangan avtomobillar, avtobuslar va tez yordam mashinalari
    addUrbanVehicle(this.root, this.colliders, -6.5, 12, 0.15, 'police');
    addUrbanVehicle(this.root, this.colliders, 6.8, 10, -0.2, 'ambulance');
    addUrbanVehicle(this.root, this.colliders, -4.5, -42, 0.35, 'white');
    addUrbanVehicle(this.root, this.colliders, 5.2, -56, -0.42, 'van');
    addUrbanVehicle(this.root, this.colliders, -5.8, -112, 0.25, 'sedan');
    addUrbanVehicle(this.root, this.colliders, 6.2, -124, -0.3, 'ambulance');
    addUrbanVehicle(this.root, this.colliders, -4.8, -182, 0.4, 'van');
    addUrbanVehicle(this.root, this.colliders, 5.4, -192, -0.25, 'white');

    // Parked airport support vehicles outside the main approach lane.
    addUrbanVehicle(this.root, this.colliders, -23, 9, Math.PI / 2, 'white');
    addUrbanVehicle(this.root, this.colliders, 23.2, -3, -Math.PI / 2, 'van');
    addUrbanVehicle(this.root, this.colliders, -23.4, -25, Math.PI / 2, 'sedan');
    addUrbanVehicle(this.root, this.colliders, 22.8, -44, -Math.PI / 2, 'white');

    const barrierMat = this.map.mats.concrete;
    for (const [bx, bz] of [[-8, -26], [8, -26], [0, -82], [-8.5, -148], [8.5, -148], [0, -206]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.2, 0.75), barrierMat);
      b.position.set(bx, 0.6, bz);
      b.castShadow = b.receiveShadow = true;
      this.root.add(b);
      this.colliders.push(makeBoxCollider(bx, 0.6, bz, 4.2, 1.2, 0.75, 'rock'));
    }

    this.ammoCrates.addCrate(-2.5, -24);
    this.ammoCrates.addCrate(2.5, -110);
    this.ammoCrates.addCrate(-2.5, -186);

    // Tutun va olov nuqtalari
    for (const [sx, sz] of [[5.2, -56], [-5.8, -112], [5.4, -192]]) {
      const fl = new THREE.PointLight(0xff6b22, 8.0, 16);
      fl.position.set(sx, 2.0, sz);
      this.root.add(fl);
      this.smokePoints.push(new THREE.Vector3(sx, 1.4, sz));
    }

    this.ambulanceDoor = this.routePoint(4.3, 10, 'TEZ YORDAM');
    this.evacPath = [[-12.4, -43], [-12.4, -17], [-2, 0], [3.4, 8.7]];
    this.updateSmoke = addAirportSmoke(this.root, this.smokePoints, this.scene.fog);

    // Xavf ostidagi tinch fuqarolar (avtomobillar va ustunlar ortida cho'kkalab panalangan!)
    for (const [cx, cz] of [[-8.2, -44], [-9.2, -45.2], [8.4, -126], [9.3, -127.2], [-10.5, -214]]) {
      const civ = createStoryCharacter3D('civilian');
      civ.position.set(cx, getTerrainHeight(cx, cz), cz);
      civ.rotation.y = cx < 0 ? 0.6 : -0.6;
      this.root.add(civ);
      this.civilians.push({ mesh: civ, safe: false, pos: new THREE.Vector3(cx, 0, cz) });
    }
  }

  _onEnterSector(sector) {
    this.interactables = [];
    this.vehicles.dispose();
    this._evac1Ready = false;
    this._evac2Ready = false;
    this._doorReady = false;

    // Bizning OPER 707 MRAP mashinamiz kirish postida turadi
    this.vehicles.addMRAP({ x: 0, z: 22, ry: 0, faction: 'ally', holdPosition: true });

    if (sector === 1) {
      // 1-BOSQICH: Tashqi nazorat-o'tkazish postini tozalash va 1-fuqarolar guruhini qutqarish!
      this._evac1Ready = false;
      for (const civ of this.civilians) {
        civ.safe = false;
        civ.leg = 0;
        civ.mesh.visible = true;
        civ.mesh.position.copy(civ.pos);
      }
      this.civiliansEvacuated = 0;
      this.player.reset(new THREE.Vector3(-2.5, 0, 16), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });

      this.spawner.spawnWave([
        { x: -5.2, z: -34, role: 'assault' },
        { x: 5.5, z: -38, role: 'assault' },
        { x: 1.5, z: -52, role: 'heavy' },
        { x: -6.5, z: -64, role: 'rpg' },
        { x: 7.2, z: -68, role: 'sniper' },
        { x: 0, z: -76, role: 'assault' },
      ]);

      this.hud.showToast('AEROPORT KIRISH POSTI · FUQAROLARNI EHTIYOT QILING!');
      this.hud.setObjective('KIRISH MAYDONIDAGI TERRORCHILARNI YO‘Q QILING', new THREE.Vector3(0, 1, -52));
      return;
    }

    if (sector >= 2) {
      this.civilians[0].mesh.visible = this.civilians[1].mesh.visible = false;
    }
    if (sector === 2) {
      this._evac2Ready = false;
      // 2-BOSQICH: O'rta Estakada maydoni va Tez yordam mashinasi oldidagi fuqarolarni himoya qilish!
      if (this.player.pos.z > -72) {
        this.player.reset(new THREE.Vector3(0, 0, -78), 0);
      }
      if (this.squad.members.length === 0) {
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }

      this.spawner.spawnWave([
        { x: -6.5, z: -108, role: 'assault' },
        { x: 6.2, z: -114, role: 'heavy' },
        { x: -8.5, z: -134, role: 'sniper' },
        { x: 7.5, z: -138, role: 'rpg' },
        { x: -2.5, z: -148, role: 'assault' },
        { x: 3.2, z: -154, role: 'leader' },
        { x: 0, z: -162, role: 'assault' },
      ]);

      this.hud.showToast('UCHIB KETISH ESTAKADASI · QAMALDAGI FUQAROLAR');
      this.hud.setObjective('ESTAKADADAGI TERRORCHILARNI YO‘Q QILIB FUQAROLARNI QUTQARING', new THREE.Vector3(8.4, 1, -126));

      this.radio.play([
        { delay: 250, speaker: 'SIROJ PO‘LATOV', text: '"Tarpeda, tez yordam mashinasi ortida tinch fuqarolar qamalib qolgan! Avval ularni nishonga olayotganlarni yechamiz!"', dur: 4.8 },
      ]);
      return;
    }

    if (sector === 3) {
      this._doorReady = false;
      // 3-BOSQICH: Terminal Bosh Eshigi Shturmi!
      if (this.player.pos.z > -152) {
        this.player.reset(new THREE.Vector3(0, 0, -158), 0);
      }
      if (this.squad.members.length === 0) {
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }

      // Terminal eshigi oldida dushman zirhli BTR mashinasi + og'ir guruh!
      this.vehicles.addBTR({ x: 0, z: -216, ry: Math.PI, faction: 'enemy', holdPosition: true });
      this.pickups.spawnDroppedWeapon({ weaponId: 'rpg', pos: new THREE.Vector3(-3.2, 0.2, -184), yaw: 0 });

      this.spawner.spawnWave([
        { x: -8.5, z: -196, role: 'rpg' },
        { x: 8.5, z: -196, role: 'sniper' },
        { x: -5.2, z: -210, role: 'heavy' },
        { x: 5.2, z: -210, role: 'assault' },
        { x: -11.5, z: -224, role: 'sniper' },
        { x: 11.5, z: -224, role: 'assault' },
        { x: 0, z: -228, role: 'leader' },
      ]);

      this.hud.showToast('TERMINAL BOSH KIRISH DARVOZASI');
      this.hud.setObjective('TERMINAL OLDIDAGI ZIRHLI TO‘SIQNI YORIB ESHIKKA YETIB BORING!', this.airport.terminalDoorPos);

      this.radio.play([
        { delay: 300, speaker: 'KAPITAN ALI', text: '"Terminal kirishini BTR bilan to‘sib olishibdi! RPG-7 bilan mashinani portlatib, ichkariga kiramiz!"', dur: 4.8 },
      ]);
    }
  }

  _checkSectorClear() {
    if (this.sector === 1 && this.spawner.remaining() === 0 && !this._evac1Ready) {
      this._evac1Ready = true;
      sound.objectiveComplete();
      const civSpot1 = new THREE.Vector3(-8.2, 0, -44);
      this.hud.showToast('YO‘LAK TOZA — FUQAROLARNI XAVFSIZ ZONAGA YO‘NALTIRING [E]');
      this.hud.setObjective('PANALANGAN FUQAROLARNI XAVFSIZ YO‘LAKKA CHIQARING [E]', civSpot1);

      this.addInteractable({
        pos: civSpot1,
        radius: 5.2,
        label: 'FUQAROLARNI EVAKUATSIYA YO‘LAGIGA JO‘NATISH',
        onUse: () => {
          this.civilians[0].safe = true;
          this.civilians[1].safe = true;
          sound.objectiveComplete();
          this.hud.showRadio('FUQARO', '"Katta rahmat, askarlar! Terminal ichida hali ko‘p odamlar qolib ketgan!"', 4.2);
          this.hud.setObjective('FUQAROLAR BILAN KIRISHDAGI TEZ YORDAM MASHINASIGA QAYTING', this.ambulanceDoor);
        },
      });
      return;
    }

    if (this.sector === 2 && this.spawner.remaining() === 0 && !this._evac2Ready) {
      this._evac2Ready = true;
      sound.objectiveComplete();
      const civSpot2 = new THREE.Vector3(8.4, 0, -126);
      this.hud.showToast('ESTAKADA TOZALANDI — FUQAROLARGA YORDAM BERING [E]');
      this.hud.setObjective('TEZ YORDAM YONIDAGI FUQAROLARNI QUTQARING [E]', civSpot2);

      this.addInteractable({
        pos: civSpot2,
        radius: 5.2,
        label: 'FUQAROLARNI XAVFSIZ HUDUDGA KUZATISH',
        onUse: () => {
          this.civilians[2].safe = true;
          this.civilians[3].safe = true;
          sound.objectiveComplete();
          this.saveCheckpoint(3);
          this.startFromSector(3);
        },
      });
      return;
    }

    if (
      this.sector === 3 &&
      this.spawner.remaining() === 0 &&
      this.vehicles.aliveEnemyVehicles().length === 0 &&
      !this._doorReady
    ) {
      this._doorReady = true;
      sound.objectiveComplete();
      this.civilians[4].safe = true;
      this.hud.showToast('TASHQI MAYDON TOZALANDI — TERMINAL ICHIGA KIRING!');
      this.hud.setObjective('AEROPORT YO‘LOVCHI TERMINALIGA KIRING [E]', this.airport.terminalDoorPos);

      this.radio.play([
        { delay: 250, speaker: 'KAPITAN ALI', text: '"Tashqi perimetr xavfsiz! Mayor Akrom, biz Terminal bosh eshigidamiz — ichkarida garovdagilar va bombalar bo‘lishi mumkin!"', dur: 5.2 },
        { delay: 5700, speaker: 'MAYOR AKROM (SHTAB)', text: '"Ehtiyot bo‘ling, OPER 707! Terminal ichiga kirishga ruxsat!"', dur: 4.0 },
      ]);

      this.addInteractable({
        pos: this.airport.terminalDoorPos,
        radius: 5.5,
        label: 'AEROPORT TERMINALIGA KIRISH (8-BOB)',
        onUse: () => {
          this.completeMission(0.6, 'QUTQARILGAN FUQAROLAR', 'TASHQI MAYDON TO‘LIQ XAVFSIZLANTIRILDI');
        },
      });
    }
  }

  _onUpdateMission(dt, worldTime) {
    this.updateSmoke(worldTime);

    // Fuqarolar animatsiyasi (xavf paytida cho'kkalab o'tiradi, qutqarilgach xavfsiz orqaga ketadi)
    for (let i = 0; i < this.civilians.length; i++) {
      const c = this.civilians[i];
      if (i < 2 && c.safe && c.mesh.visible && this.sector === 1) {
        const waypoint = this.evacPath[c.leg];
        const p = c.mesh.position;
        let speed = 0;
        if (waypoint) {
          const dx = waypoint[0] + i * 0.9 - p.x;
          const dz = waypoint[1] - p.z;
          const distance = Math.hypot(dx, dz);
          speed = 3.8;
          const step = Math.min(distance, dt * speed);
          if (distance > 0.001) {
            p.x += step * dx / distance;
            p.z += step * dz / distance;
            c.mesh.rotation.y = Math.atan2(-dx, -dz);
          }
          if (distance <= step + 0.001) c.leg++;
        }
        updateSoldierAnimation(c.mesh.userData, { dt, speed, walkPhase: worldTime * 5 + i, idleSeed: i });
      } else if (c.safe && c.mesh.visible) {
        c.mesh.position.z += dt * 4.5;
        c.mesh.rotation.y = Math.PI;
        updateSoldierAnimation(c.mesh.userData, { dt, speed: 4.5, walkPhase: worldTime * 5 + i, idleSeed: i });
        if (c.mesh.position.z > 24) c.mesh.visible = false;
      } else if (c.mesh.visible) {
        updateSoldierAnimation(c.mesh.userData, { dt, speed: 0, crouched: true, idleSeed: i * 1.9 });
      }
    }
    if (this.sector === 1 && this.civilians[0].leg === this.evacPath.length &&
        this.civilians[1].leg === this.evacPath.length && this.player.pos.distanceToSquared(this.ambulanceDoor) < 5 ** 2) {
      this.hud.showToast('IKKI YO‘LOVCHI TEZ YORDAMGA TOPSHIRILDI');
      this.saveCheckpoint(2);
      this.startFromSector(2);
    }
  }
}
