import * as THREE from 'three';
import { setActiveTerrain, makeBoxCollider } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import {
  buildUrbanBoulevard,
  addCityBlockBuilding,
  addUrbanVehicle,
  buildCompanyHQBuilding,
} from './shared/worldKit.js';
import { sound } from '../../audio/sound.js';

/**
 * WALERON — 10-BOB: "KOMPANIYA" (ID: oper707_10)
 *  - OPER 707 Kompaniya bosh binosiga qaytadi va kirish eshigini portlovchi zaryad (Breaching Charge) bilan kinematik tarzda portlatib ochadi!
 *  - Ichkaridagi xonalarni taktik CQB jang bilan sobiq harbiy yollanma jangchilardan tozalash
 *  - Rahbariyat kabinetini tintib ma’lumot yig‘ish [E] -> Azam Kartel chekka tog‘ qishlog‘iga yo‘l olgani fosh etiladi!
 */
export class Oper707Mission10 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 'oper707_10',
      partNum: 10,
      title: 'Kompaniya',
      loadoutType: 'oper707',
      includeAliInSquad: true,
      deployCaption: '◈ 10-BOB: KOMPANIYA BOSH BINOSI · PORTLATIB KIRISH SHTURMI...',
      briefingLines: [
        '10-BOB: KOMPANIYA',
        'Hudud: Kompaniya markaziy ma’muriy binosi va yopiq arxiv xonalari',
        'Taktika: Temir darvozani portlovchi zaryad bilan ochish (Breaching) va CQB xona tozalash',
        'Vazifa: Bino ichidagi sobiq harbiy jangchilarni yengib, Azam Kartelning yashirin manzilini aniqlang.',
      ],
      briefingDialogues: [
        { speaker: 'KAPITAN ALI', text: '"OPER 707, bosh bino eshigi zirhlangan. Tarpeda — eshikka shturm zaryadini o‘rnat, portlash bilan ichkariga yorib kiramiz!"', dur: 5.0 },
        { speaker: 'SIROJ PO‘LATOV', text: '"Yaqin masofali jang bo‘ladi! Eshik ochilishi bilan burchaklarni tez tozalaymiz."', dur: 4.2 },
      ],
    });

    setActiveTerrain({
      minZ: -225,
      maxZ: -135,
      freeBounds: { minX: -22, maxX: 22, minZ: -218, maxZ: -140 },
      centerX() {
        return 0;
      },
      halfWidth() {
        return 20;
      },
      height() {
        return 0;
      },
    });

    this.breached = false;
    this.breachCountdown = -1;
    this.intelSecured = false;
    this._buildEnvironment();
  }

  _buildEnvironment() {
    this.scene.background = new THREE.Color(0x0b1320);
    this.scene.fog = new THREE.FogExp2(0x131e30, 0.0075);

    const hemi = new THREE.HemisphereLight(0x7aa2d4, 0x1e2530, 1.25);
    const moon = new THREE.DirectionalLight(0xa8ccf8, 1.8);
    moon.position.set(35, 70, -120);
    moon.castShadow = true;
    this.root.add(hemi, moon);

    this.map = createMapHelpers(this.root, this.colliders, {
      partNum: this.partNum,
      rockColor: 0x475569,
      cliffColor: 0x334155,
    });
    this.barrels = this.map.barrels;

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 120),
      new THREE.MeshStandardMaterial({ color: 0x1f252e, roughness: 0.88 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0.01, -180);
    ground.receiveShadow = true;
    this.root.add(ground);

    buildUrbanBoulevard(this.root, this.colliders, { zStart: -138, zEnd: -175, roadWidth: 14 });
    addCityBlockBuilding(this.root, this.colliders, -26, -165, 12, 12, 22, 0x334155);
    addCityBlockBuilding(this.root, this.colliders, 26, -165, 12, 12, 22, 0x334155);

    // Kompaniya Bosh Binosi (z = -195, D = 38 -> eshik z = -176 da!)
    this.hq = buildCompanyHQBuilding(this.root, this.colliders, -195, { closedBreachDoor: true, serviceExit: true });
    this.pickupPos = this.routePoint(16.6, -155, 'XIZMAT TRANSPORTI', Math.PI);
    addUrbanVehicle(this.root, this.colliders, 16.6, -151, 0, 'van');

    // Eshikka yopishtiriladigan portlovchi shturm paketi ko'rinishi
    this.chargeMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.55, 0.12),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    this.chargeMesh.position.set(0, 1.45, -175.75);
    this.chargeMesh.visible = false;
    this.root.add(this.chargeMesh);

    // Rahbariyat stolidagi xarita va noutbuk
    this.laptop = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.34, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    this.laptop.position.set(0, 1.25, -208.5);
    this.root.add(this.laptop);

    // Tashqi pana beton to'siqlar (portlash vaqtida panalanish uchun!)
    for (const bx of [-4.2, 4.2]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.2, 0.7), this.map.mats.concrete);
      b.position.set(bx, 0.6, -169);
      this.root.add(b);
      this.colliders.push(makeBoxCollider(bx, 0.6, -169, 3.2, 1.2, 0.7, 'rock'));
    }

    this.ammoCrates.addCrate(-4.0, -167);
    this.ammoCrates.addCrate(8.5, -192);
  }

  _openBreachDoorInstant() {
    this.breached = true;
    this.chargeMesh.visible = false;
    if (this.hq.breachDoor) {
      this.hq.breachDoor.mesh.visible = false;
      if (this.hq.breachDoor.col) {
        this.hq.breachDoor.col.noSolid = true;
        this.hq.breachDoor.col.noShoot = true;
      }
    }
  }

  _onEnterSector(sector) {
    this.interactables = [];
    this._officeReady = false;
    this.intelSecured = false;
    this.laptop.visible = true;
    const door = this.hq.serviceDoor;
    if (door) {
      door.mesh.visible = true;
      door.col.noSolid = door.col.noShoot = false;
    }

    if (sector === 1) {
      // 1-BOSQICH: Eshikka Shturm Zaryadini O'rnatish (Breaching Entry) va 1-Zalni Tozalash!
      this.breached = false;
      this.breachCountdown = -1;
      this.intelSecured = false;
      this.chargeMesh.visible = false;
      if (this.hq.breachDoor) {
        this.hq.breachDoor.mesh.visible = true;
        if (this.hq.breachDoor.col) {
          this.hq.breachDoor.col.noSolid = false;
          this.hq.breachDoor.col.noShoot = false;
        }
      }

      this.player.reset(new THREE.Vector3(0, 0, -164), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      this.pickups.spawnDroppedWeapon({ weaponId: 'vityaz', pos: new THREE.Vector3(2.2, 0.2, -166), yaw: 0 });

      this.hud.showToast('SHTURM POZITSIYASI · ZIRHLI KIRISH ESHIGI');
      this.hud.setObjective('KIRISH ESHIGIGA PORTLOVCHI ZARYAD O‘RNATING [E]', this.hq.doorWorldPos);

      this.addInteractable({
        pos: this.hq.doorWorldPos,
        radius: 3.8,
        label: 'SHTURM PORTLOVCHI ZARYADINI O‘RNATISH (BREACH)',
        onUse: () => {
          this.chargeMesh.visible = true;
          sound.breachChargePlant?.();
          this.breachCountdown = 2.4;
          this.cutsceneCamera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 200);
          this.hud.showToast('ZARYAD FAOL — ORQAGA CHEKINING!');
          this.hud.setObjective('ESHIK PORTLATILMOQDA...');
          this.radio.play([
            { delay: 100, speaker: 'KAPITAN ALI', text: '"Zaryad o‘rnatildi — ikki qadam orqaga! Portlashdan so‘ng darhol ichkariga!"', dur: 2.3 },
          ]);
        },
      });
      return;
    }

    if (sector === 2) {
      // 2-BOSQICH: Ichki koridorlar va Rahbariyat kabinetini tozalab Azam Kartel manzilini topish!
      this._openBreachDoorInstant();
      if (this.player.pos.z > -176) {
        this.player.reset(new THREE.Vector3(0, 0, -182), 0);
      }
      if (this.squad.members.length === 0) {
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }

      this.spawner.spawnWave([
        { x: -7.5, z: -194, role: 'assault' },
        { x: 7.5, z: -194, role: 'juggernaut' },
        { x: -4.2, z: -202, role: 'assault' },
        { x: 4.5, z: -204, role: 'sniper' },
        { x: -6.5, z: -209, role: 'juggernaut' },
        { x: 6.5, z: -209, role: 'assault' },
        { x: 0, z: -210.5, role: 'leader' },
      ]);

      this.hud.showToast('RAHBARIYAT BLOKI · SOBIQ HARBIY ELITA QO‘RIQCHILARI');
      this.hud.setObjective('BARCHA XONALARNI TOZALAB DIREKTOR KABINETINI TEKSHIRING', this.hq.officeIntelPos);
    }
  }

  _triggerDoorBreach() {
    this._openBreachDoorInstant();
    this.cutsceneCamera = null;
    const blastPos = new THREE.Vector3(0, 1.5, -176);
    this.particles.spawnExplosion(blastPos, 2.2, 'rpg');
    sound.doorBreachBlast ? sound.doorBreachBlast(blastPos) : sound.explosion(blastPos);
    this.player.addShake(0.95);

    // 1-qabulxona va ombor zali dushmanlari
    this.spawner.spawnWave([
      { x: -4.8, z: -182, role: 'assault' },
      { x: 4.8, z: -182, role: 'assault' },
      { x: 0, z: -185, role: 'juggernaut' },
      { x: -8.2, z: -186, role: 'assault' },
      { x: 8.2, z: -186, role: 'leader' },
    ]);

    this.hud.showToast('ESHIK OCHILDI — XONANI TOZALANG!');
    this.hud.setObjective('QABULXONA ZALIDAGI YOLLANMA JANGCHILARNI YO‘Q QILING', new THREE.Vector3(0, 1, -184));
  }

  _checkSectorClear() {
    if (this.sector === 1 && this.breached && this.spawner.remaining() === 0) {
      sound.objectiveComplete();
      this.saveCheckpoint(2);
      this.startFromSector(2);
      return;
    }

    if (this.sector === 2 && this.spawner.remaining() === 0 && !this.intelSecured && !this._officeReady) {
      this._officeReady = true;
      sound.objectiveComplete();
      this.hud.showToast('BINO TOZALANDI — AZAM KARTEL STOLIDAGI MA’LUMOTNI OLING [E]');
      this.hud.setObjective('RAHBARIYAT STOLIDAN YO‘NALISH MA’LUMOTINI OLING [E]', this.hq.officeIntelPos);

      this.addInteractable({
        pos: this.hq.officeIntelPos,
        radius: 4.0,
        label: 'MAXFIY MARSHRUT VA ALOQA JURNALINI OLISH',
        onUse: () => {
          this.intelSecured = true;
          this.laptop.visible = false;
          sound.objectiveComplete();
          this.hud.showToast('MANZIL ANIQLANDI: CHEKKA TOG‘ QISHLOG‘I!');
          const door = this.hq.serviceDoor;
          door.mesh.visible = false;
          door.col.noSolid = door.col.noShoot = true;
          this.hud.setObjective('JURNALNI FURGONGA OLIB BORING — ARXIVNING YON ESHIGI OCHILDI', this.pickupPos);

          this.radio.play([
            {
              delay: 250,
              speaker: 'TARPEDA',
              text: '"Kapitan, shifrlangan marshrut topildi — Azam Kartel qurolli guruhi bilan chekka tog‘ qishlog‘idagi qarorgohiga ketayotgan ekan!"',
              dur: 5.5,
            },
            {
              delay: 6100,
              speaker: 'MAYOR AKROM (SHTAB)',
              text: '"Qabul qilindi, OPER 707! Bu uning oxirgi panohi. Zudlik bilan tog‘ qishlog‘iga yo‘l oling!"',
              dur: 4.8,
            },
          ]);

          this.addInteractable({
            pos: this.pickupPos, radius: 3.4, label: 'JURNAL BILAN QISHLOQQA JO‘NASH',
            onUse: () => this.completeMission(0.7, 'ANIQLANGAN MANZIL', 'CHEKKA TOG‘ QISHLOG‘I'),
          });
        },
      });
    }
  }

  _onUpdateMission(dt) {
    if (this.sector === 1 && this.breachCountdown > 0) {
      this.breachCountdown -= dt;
      if (this.cutsceneCamera) {
        this.cutsceneCamera.aspect = window.innerWidth / window.innerHeight;
        this.cutsceneCamera.updateProjectionMatrix();
        this.cutsceneCamera.position.set(3.2, 1.75, -168.5);
        this.cutsceneCamera.lookAt(0, 1.5, -176);
      }
      if (this.breachCountdown <= 0 || this.input.wasPressed('Space')) {
        this.breachCountdown = -1;
        this._triggerDoorBreach();
      }
    }
  }
}
