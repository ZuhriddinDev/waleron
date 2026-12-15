import { chapterTrack } from '../../env/chapterTracks.js';
import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, getCanyonCenterX, makeBoxCollider } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import {
  createSnowfallSystem,
  buildChimyonMountainShelter,
} from './shared/worldKit.js';
import { buildAnatomicalSoldier, updateSoldierAnimation } from '../../entities/characterRig.js';
import { sound } from '../../audio/sound.js';

/**
 * WALERON — 3-BOB: "CHIMYON: MAXFIY XAT" (ID: oper707_03)
 *  - Qorli va sovuq Chimyon tog‘lari (tinimsiz yog‘ayotgan 3D qor muhiti bilan!)
 *  - Glushitelli (ovoz pasaytirgichli) qurollar bilan maxfiy yaqinlashuv
 *  - Yashirin tog‘ boshpanasi oldida qurolli guruh bilan tarang muzokara sahnasi -> dushman to‘satdan o‘t ochadi!
 *  - Boshpanani tozalab, ichkaridan qora-qizil MAXFIY XAT ("ARGIDON" va 45.12.89.175.00.13.56.89.12.56.89 kodi) topiladi va bazaga qaytiladi.
 */
export class Oper707Mission3 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 'oper707_03',
      partNum: 3,
      title: 'Chimyon: Maxfiy xat',
      loadoutType: 'stealth',
      includeAliInSquad: true,
      deployCaption: '◈ 3-BOB: CHIMYON QORLI TOG‘LARI · SOKIN YAQINLASHUV...',
      briefingLines: [
        '3-BOB: CHIMYON — MAXFIY XAT',
        'Hudud: Chimyon tog‘ tizmasi · Sovuq qorli dovon va yashirin boshpana',
        'Jihoz: Ovoz pasaytirgichli (glushitelli) maxsus qurollar',
        'Vazifa: Yashirin boshpanaga shovqinsiz yaqinlashing, vaziyatni aniqlang va dalillarni qo‘lga kiriting.',
      ],
      briefingDialogues: [
        { speaker: 'MAYOR AKROM (SHTAB)', text: '"OPER 707, Chimyondagi qorli darada noma’lum qurolli guruh yashirin uchrashuv o‘tkazmoqda."', dur: 4.8 },
        { speaker: 'KAPITAN ALI', text: '"Glushitellarni tekshiring! Shovqin ko‘tarmay boshpanaga chiqamiz — avval ularning kimligini bilishimiz shart."', dur: 5.0 },
      ],
    });

    setActiveTerrain({
      minZ: -295,
      maxZ: 28,
      freeBounds: null,
      centerX(z) {
        // Qorli Chimyon dovoni — keskin L va S burilishli tog' yo'lagi
        return Math.sin(z * 0.024) * 17.5 + Math.cos(z * 0.052) * 4.8;
      },
      halfWidth(z) {
        const trail = chapterTrack(3, z);
        if (trail && Math.abs(trail.offset)>18) return Math.max(32, Math.abs(trail.offset)+8);
        if (z < -195) return 30;
        return 24;
      },
      height(x, z) {
        const climb = Math.max(0, -z) * 0.042;
        return climb + Math.sin(x * 0.22 + z * 0.17) * 0.22;
      },
    });

    this.parleyActive = false;
    this.parleyTime = 0;
    this.parleyDone = false;
    this.parleyActors = [];
    this.letterRead = false;
    this.combatEntryTime = 0;
    this.combatEntryGuards = [];

    this._buildEnvironment();
  }

  _buildEnvironment() {
    // Sovuq qishki/baland tog'li Chimyon osmoni va qalin tuman
    this.scene.background = new THREE.Color(0x9bb4cc);
    this.scene.fog = new THREE.FogExp2(0xb8cde0, 0.0068);

    const hemi = new THREE.HemisphereLight(0xeef6ff, 0x64748b, 1.55);
    const sun = new THREE.DirectionalLight(0xf8fbff, 2.35);
    sun.position.set(42, 76, 28);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -95; sc.right = 95; sc.top = 95; sc.bottom = -95; sc.near = 5; sc.far = 260;
    this.root.add(hemi, sun);

    this.map = createMapHelpers(this.root, this.colliders, {
      partNum: this.partNum,
      snow: true,
      rockColor: 0xcbd5e1,
      cliffColor: 0x94a3b8,
      leafColor: 0x1e3a2f,
    });
    this.barrels = this.map.barrels;

    this.map.buildTerrainMesh({
      width: 120,
      length: 345,
      zCenter: -135,
      segX: 84,
      segZ: 240,
      groundColor: 0xdbe6f2,
      cliffRise: 2.5,
    });
    this.map.buildCanyonCliffs(22, -290, 7.5);

    // Doimiy yog'uvchi 3D qor!
    this.extraction = this.routePoint(getCanyonCenterX(-180) - 7, -180, 'YIG‘ILISH JOYI', Math.PI);
    this.snow = createSnowfallSystem(this.root, 500);

    // Qorli archalar va qoyalar
    for (let z = -18; z >= -265; z -= 15) {
      const cx = getCanyonCenterX(z);
      this.map.addTree(cx - 8.5, z - 2, 1.12);
      this.map.addTree(cx + 8.8, z + 3, 1.05);
      this.map.addBoulder(cx + ((z % 30 === 0) ? -4.8 : 4.8), z - 5, 1.8, 1.4, 1.7);
    }

    // Tashqi qorli soqchilar posti (z = -98)
    const outCx = getCanyonCenterX(-98);
    this.map.addSandbagWall(outCx - 3.2, -96, 4.0, 0.1);
    this.map.addCrate(outCx + 3.4, -98, 1.4, 1.2, 1.4, 0.2);
    this.map.addCampfire(outCx + 1.2, -101, 13);
    this.ammoCrates.addCrate(outCx - 2.0, -94);

    // Yashirin Chimyon Tog' Boshpanasi (z = -236)
    const shCx = getCanyonCenterX(-236);
    this.shelter = buildChimyonMountainShelter(this.root, this.colliders, shCx, -236);
    this.map.addSandbagWall(shCx - 6.2, -220, 4.2, 0.18);
    this.map.addSandbagWall(shCx + 6.2, -220, 4.2, -0.18);
    this.map.addBarrel(shCx - 5.2, -226);
    const approach = this.shelter.parleySpot;
    const coverX = approach.x - 3.1;
    const coverZ = approach.z + 7.9;
    const coverY = getTerrainHeight(coverX, coverZ) + 1.025;
    const cover = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.05, 1.26), this.map.mats.concrete);
    cover.position.set(coverX, coverY, coverZ);
    cover.castShadow = cover.receiveShadow = true;
    this.root.add(cover);
    this.colliders.push(makeBoxCollider(coverX, coverY, coverZ, 3.6, 2.05, 1.26, 'concrete'));
    this.ammoCrates.addCrate(shCx + 5.2, -218);
  }

  beginWithBriefing(onDeployReady) {
    super.beginWithBriefing(() => {
      if (this.sector === 1 && this.openingGuardsHeld) {
        for (const enemy of this.enemies) enemy.holdFire = true;
      }
      onDeployReady?.();
    });
  }

  _clearParleyActors() {
    for (const a of this.parleyActors) this.root.remove(a);
    this.parleyActors = [];
  }

  _onEnterSector(sector) {
    this.interactables = [];
    this._clearParleyActors();

    if (sector === 1) {
      // 1-BOSQICH: Glushitelli qurollar bilan qorli o'rmon soqchilaridan yashirin/sokin o'tish
      const sx = getCanyonCenterX(8);
      this.player.reset(new THREE.Vector3(sx, getTerrainHeight(sx, 8), 8), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true, onlyTwoStealth: true });
      this.squad.setStealthHoldFire(true);

      // Glushitelli SR-3M Vixr quroli ham tayyor turadi
      this.pickups.spawnDroppedWeapon({ weaponId: 'sr3m', pos: new THREE.Vector3(sx + 1.8, getTerrainHeight(sx + 1.8, 4), 4), yaw: 0.1 });

      const c1 = getCanyonCenterX(-98);
      const c2 = getCanyonCenterX(-158);
      this.spawner.spawnWave([
        { x: c1 - 2.8, z: -92, role: 'assault' },
        { x: c1 + 2.5, z: -102, role: 'sniper' },
        { x: c2 - 3.6, z: -152, role: 'assault' },
        { x: c2 + 3.8, z: -162, role: 'assault' },
      ]);

      this.openingGuardsHeld = true;
      for (const enemy of this.enemies) enemy.holdFire = true;

      this.hud.showToast('CHIMYON DOVONI · GLUSHITELLI YAQINLASHUV');
      this.hud.setObjective('SOQCHILARNI SOKIN ZARARSIZLANTIRIB BOSHPANAGA YAQINLASHING', this.shelter.parleySpot);

      this.radio.play([
        { delay: 400, speaker: 'SIROJ PO‘LATOV', text: '"Qor qalin, oyoq tovushini yutadi. Glushiteldan aniq bittadan otamiz, Tarpeda."', dur: 4.5 },
      ]);
      return;
    }

    if (sector === 2) {
      // 2-BOSQICH: Yashirin Boshpana oldida Tarang Muzokara Kinematik Sahnasi -> To'satdan O't Ochilishi!
      this.parleyActive = true;
      this.parleyTime = 0;
      this.parleyShotFired = false;

      const sp = this.shelter.parleySpot;
      this.player.reset(sp.clone().add(new THREE.Vector3(0, 0, 5.5)), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true, onlyTwoStealth: true });

      // Eshik oldida turgan 3 nafar qurolli shaxs
      for (const [dx, dz, role] of [[0, -3.5, 'leader'], [-2.6, -4.2, 'assault'], [2.6, -4.2, 'heavy']]) {
        const posX = sp.x + dx;
        const posZ = sp.z + dz;
        const m = buildAnatomicalSoldier({ role: role === 'leader' ? 'enemy_leader' : 'enemy_assault', weaponId: 'aksu' });
        m.position.set(posX, getTerrainHeight(posX, posZ), posZ);
        m.rotation.y = Math.PI; // OPER 707 ga qarab turadi
        this.root.add(m);
        this.parleyActors.push(m);
      }

      this.cutsceneCamera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 300);
      this.hud.setObjective('MUZOKARA SAHNASI — [SPACE] O‘TKAZIB YUBORISH');
      this.hud.showToast('YASHIRIN BOSHPANA · QUROLLI GURUH BILAN TO‘QNASHUV');

      this.radio.play([
        { delay: 400, speaker: 'KAPITAN ALI', text: '"Qurollarni ko‘tarmang! Biz gaplashish uchun keldik — bu hududda nima saqlayapsizlar?"', dur: 4.5 },
        { delay: 5200, speaker: 'QUROLLI GURUH YETAKCHISI', text: '"Bu yerga qadam bosmasliginglar kerak edi... O‘ldiring ularni!!"', dur: 3.6 },
      ]);
      return;
    }

    if (sector === 3) {
      // 3-BOSQICH: Boshpana Jangini Tozalash va Qora-Qizil Maxfiy Xatni O'qish [E]
      this._clearParleyActors();
      this.parleyActive = false;
      this.cutsceneCamera = null;
      this.shelter.letterGroup.visible = true;
      this.letterRead = false;
      this._letterPromptReady = false;

      const sp = this.shelter.parleySpot;
      const entry = sp.clone().add(new THREE.Vector3(-3.2, 0, 10));
      entry.y = getTerrainHeight(entry.x, entry.z);
      this.player.reset(entry, 0);
      if (this.squad.members.length === 0) {
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }
      this.squad.setStealthHoldFire(false);

      const shCx = this.shelter.doorPos.x;
      this.spawner.spawnWave([
        { x: shCx, z: -228, role: 'leader' },
        { x: shCx - 3.5, z: -229, role: 'assault' },
        { x: shCx + 3.5, z: -229, role: 'heavy' },
        { x: shCx - 7.0, z: -234, role: 'rpg' },
        { x: shCx + 7.2, z: -235, role: 'sniper' },
        { x: shCx - 2.2, z: -237, role: 'assault' },
        { x: shCx + 2.2, z: -238, role: 'assault' },
      ]);

      this.combatEntryTime = 0;
      this.combatEntryGuards = this.enemies.slice();
      for (const enemy of this.combatEntryGuards) enemy.holdFire = true;
      this.hud.showToast('BETON PANA ORQASIDASIZ — PANA ORTIDAN HUJUMNI BOSHLANG');
      this.hud.setObjective('BOSHPANA VA ATROFDAGI JANGARILARNI YO‘Q QILING', this.shelter.doorPos);

      this.radio.play([
        { delay: 150, speaker: 'KAPITAN ALI', text: '"Panaga!! O‘t oching — barchasini zararsizlantiring!"', dur: 3.6 },
      ]);
    }
  }

  _checkSectorClear() {
    if (this.sector === 1 && this.spawner.remaining() === 0 && this.player.pos.z < -190) {
      this.saveCheckpoint(2);
      this.startFromSector(2);
      return;
    }

    if (this.sector === 3 && this.spawner.remaining() === 0 && !this.letterRead && !this._letterPromptReady) {
      this._letterPromptReady = true;
      sound.objectiveComplete();
      this.hud.showToast('BOSHPANA TOZALANDI — ICHKARINI TINTIB MAXFIY XATNI TOPING!');
      this.hud.setObjective('BOSHPANA STOLIDAGI QORA-QIZIL MAXFIY XATNI O‘QING [E]', this.shelter.letterPos);

      this.radio.play([
        { delay: 300, speaker: 'SIROJ PO‘LATOV', text: '"Toza! Tarpeda, boshpana ichidagi stol ustiga qara — qora va qizil muhrli maxfiy xat turibdi!"', dur: 4.8 },
      ]);

      this.addInteractable({
        pos: this.shelter.letterPos,
        radius: 3.8,
        label: 'QORA VA QIZIL MAXFIY XATNI OCHISH',
        onUse: () => {
          this.modalOpen = true;
          this.input.enabled = false;
          this.input.unlock();
          this.ui.showSecretLetterModal({
            onClose: () => {
              this.modalOpen = false;
              this.letterRead = true;
              this.shelter.letterGroup.visible = false;
              this.input.enabled = true;
              sound.objectiveComplete();
              this.hud.showToast('MAXFIY XAT VA "ARGIDON" KOORDINATALARI OLINDI!');
              this.hud.setObjective('XATNI OLIB PASTGA QAYTING — O‘TIN OMBORIDAN KEYINGI YIG‘ILISH JOYI', this.extraction);

              this.radio.play([
                { delay: 250, speaker: 'TARPEDA', text: '"Kapitan, xatda ARGIDON degan tizim, tanklar va BTRlar shartnomasi hamda shifrlangan koordinatalar yozilgan."', dur: 5.2 },
                { delay: 5700, speaker: 'KAPITAN ALI', text: '"Mayor Akrom, Chimyonda o‘ta muhim xat topdik. Kodni tahlil qilish uchun darhol bazaga qaytyapmiz!"', dur: 4.8 },
              ]);

              this.addInteractable({
                pos: this.extraction, radius: 3.2, label: 'XAT BILAN BAZAGA QAYTISH',
                onUse: () => this.completeMission(0.8, 'TOPILGAN DALIL', 'ARGIDON MAXFIY XATI VA KOORDINATALAR'),
              });
            },
          });
        },
      });
    }
  }

  _onUpdateMission(dt, worldTime) {
    const camPos = this.getActiveCamera().position;
    this.snow?.update(dt, worldTime, camPos);

    if (this.sector === 1 && this.openingGuardsHeld && this.player.pos.z <= -48) {
      this.openingGuardsHeld = false;
      for (const enemy of this.enemies) enemy.holdFire = false;
      this.hud.showToast('OLDINDA SOQCHILAR — QOYALAR ORASIDAN YAQINLASHING');
    }

    if (this.sector === 3 && this.combatEntryGuards.length > 0) {
      this.combatEntryTime += dt;
      if (this.combatEntryTime >= 3.5) {
        this.combatEntryGuards.shift().holdFire = false;
        this.combatEntryTime -= 0.85;
      }
    }

    // 1-bosqichda o'yinchi boshpanaga yaqinlashsa ham (hatto soqchini chetlab o'tsa ham) muzokara sahnasini boshlaymiz!
    if (this.sector === 1 && this.player.pos.distanceTo(this.shelter.parleySpot) < 18) {
      this.spawner.clear();
      this.saveCheckpoint(2);
      this.startFromSector(2);
      return;
    }

    if (this.sector === 2 && this.parleyActive && this.cutsceneCamera) {
      this.parleyTime += dt;
      const t = this.parleyTime;
      this.cutsceneCamera.aspect = window.innerWidth / window.innerHeight;
      this.cutsceneCamera.updateProjectionMatrix();

      const sp = this.shelter.parleySpot;
      for (let i = 0; i < this.parleyActors.length; i++) {
        updateSoldierAnimation(this.parleyActors[i].userData, {
          dt,
          speed: 0,
          aiming: t > 6.5,
          shootKick: t > 8.1 ? 0.9 : 0,
          talking: i === 0 && t > 5.0 && t < 8.2,
          idleSeed: i * 1.4,
        });
      }

      if (!this.parleyShotFired && t >= 8.1) {
        this.parleyShotFired = true;
        sound.aksuShot ? sound.aksuShot(sp) : sound.ak74Shot(sp, false);
        this.particles.spawnTracer(
          sp.clone().add(new THREE.Vector3(0, 1.4, -3.2)),
          sp.clone().add(new THREE.Vector3(0.4, 1.3, 4.5)),
          0xff5533,
          240,
          0.035
        );
      }

      this.cutsceneCamera.position.set(
        sp.x + THREE.MathUtils.lerp(4.2, 2.2, Math.min(1, t / 8.5)),
        sp.y + 1.85,
        sp.z + THREE.MathUtils.lerp(6.8, 3.2, Math.min(1, t / 8.5))
      );
      this.cutsceneCamera.lookAt(sp.x, sp.y + 1.45, sp.z - 3.5);

      if ((t > 0.5 && this.input.wasPressed('Space')) || t >= 9.0) {
        this.saveCheckpoint(3);
        this.startFromSector(3);
      }
    }
  }
}
