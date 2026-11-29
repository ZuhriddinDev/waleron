import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { createStoryCharacter3D } from './shared/worldKit.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import { sound } from '../../audio/sound.js';

/**
 * OPER 707 — 6-QISM: "JANG MAYDONI" (ID: 106)
 * Keng ko'lamli urush: ittifoqchi va dushman Tanklari, BTRlar, Mi-24 va Mi-8 vertolyot desanti!
 * Missiya yakunida kuchli dramatik burilish: Kapitan Ali og'ir yaralanadi va Chimyonga evakuatsiya qilinadi!
 */
export class Oper707Mission6 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 106,
      partNum: 6,
      title: 'Jang Maydoni',
      includeAliInSquad: true,
      deployCaption: '◈ MARKAZIY VODIY JANGGOHI · 16:50 — YALPI ZIRHLI TO\'QNASHUV...',
      briefingLines: [
        'OPER 707 — 6-QISM: "JANG MAYDONI"',
        'Vaziyat: Baza ichida va tashqarisida Tanklar, BTRlar va Vertolyotlar ishtirokida yalpi jang!',
        'Kuchlar: Ittifoqchi T-72, BTR-80 va Mi-24 guruhingiz bilan bir safda jang qiladi',
        'Vazifa: Tashqi jang chizig\'ini yoring, Mi-8 desantini qaytaring va komandirlik sektorini egallang.',
      ],
      briefingDialogues: [
        { speaker: 'MAYOR AKROM (SHTAB)', text: 'OPER 707! Bugun hal qiluvchi jang. Bizning tanklarimiz va Mi-24 vertolyotlarimiz siz bilan birga hujumga o\'tadi!', dur: 5.2 },
        { speaker: 'KAPITAN ALI', text: 'Tarpeda, Siroj! Yonma-yon bo\'ling — osmondan ham, yerdan ham o\'t yog\'iladi!', dur: 4.7 },
        { speaker: "SIROJ PO'LATOV", text: 'OPER 707 bir oila! Hech kim orqada qolmaydi!', dur: 4.2 },
      ],
    });

    setActiveTerrain({
      minZ: -315,
      maxZ: 28,
      freeBounds: { minX: -52, maxX: 52, minZ: -308, maxZ: 25 },
      centerX: () => 0,
      halfWidth: () => 52,
      height(x, z) {
        const ridge = Math.max(0, Math.abs(x) - 44) * 0.65;
        const roll = Math.sin(x * 0.08 + z * 0.06) * 0.55;
        return ridge + roll;
      },
    });

    this._buildEnvironment();
    this.aliWoundedScene = false;
    this.sceneTime = 0;
  }

  _buildEnvironment() {
    this.scene.background = new THREE.Color(0x2a1818);
    this.scene.fog = new THREE.FogExp2(0x3f2420, 0.0068);

    const hemi = new THREE.HemisphereLight(0xff9d78, 0x1e1818, 1.15);
    const sun = new THREE.DirectionalLight(0xff7738, 2.4);
    sun.position.set(-55, 52, -35);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -110; sc.right = 110; sc.top = 110; sc.bottom = -110; sc.near = 5; sc.far = 290;
    this.root.add(hemi, sun);

    this.map = createMapHelpers(this.root, this.colliders, {
      rockColor: 0x574c48,
      cliffColor: 0x3d3432,
      leafColor: 0x2b3d28,
    });
    this.barrels = this.map.barrels;

    this.map.buildTerrainMesh({
      width: 155,
      length: 375,
      zCenter: -145,
      segX: 96,
      segZ: 250,
      groundColor: 0x524840,
      cliffRise: 2.0,
    });

    // Tashqi okop va tosh istehkomlar (z = -25 .. -120)
    for (let z = -25; z >= -115; z -= 30) {
      this.map.addSandbagWall(-14, z, 5.2, 0.1);
      this.map.addSandbagWall(14, z - 8, 5.2, -0.1);
      this.map.addBoulder(-24, z - 4, 2.4, 1.8, 2.2);
      this.map.addBoulder(25, z + 5, 2.2, 1.7, 2.0);
      this.map.addCampfire((z % 60 === 0 ? -18 : 18), z - 3, 18); // Jang maydonidagi yong'in o'choqlari
    }

    // Harbiy Baza Majmuasi (z = -140 .. -295)
    this.map.addStoneWall(-26, -140, 26, 3.4, 1.2, 'concrete');
    this.map.addStoneWall(26, -140, 26, 3.4, 1.2, 'concrete');
    this.map.addWatchtower(-38, -144, 6.0);
    this.map.addWatchtower(38, -144, 6.0);

    this.map.addBunker(-22, -185);
    this.map.addBunker(22, -185);
    this.map.addBunker(0, -262);
    this.map.addSandbagWall(-9, -238, 5.0, 0);
    this.map.addSandbagWall(9, -238, 5.0, 0);

    for (const [ax, az] of [[0, -52], [-8, -145], [8, -198], [0, -242]]) {
      this.ammoCrates.addCrate(ax, az);
    }
    for (const [bx, bz] of [[-10, -72], [12, -110], [-14, -172], [15, -212], [-8, -248]]) {
      this.map.addBarrel(bx, bz);
    }

    // Kinematografik sahna uchun 3D figuralar (boshida yashirin)
    this.cineGroup = new THREE.Group();
    this.cineGroup.visible = false;
    this.cineAli = createStoryCharacter3D('ali');
    this.cineSiroj = createStoryCharacter3D('siroj');
    this.cineGroup.add(this.cineAli, this.cineSiroj);
    this.root.add(this.cineGroup);
    this.cineCam = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 220);
  }

  _onEnterSector(sector) {
    this.interactables = [];
    this.aliWoundedScene = false;
    this.cutsceneCamera = null;
    this.cineGroup.visible = false;

    if (sector === 1) {
      this.vehicles.clear();
      this.helis.clear();
      this.player.reset(new THREE.Vector3(0, getTerrainHeight(0, 20), 20), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });

      // Ittifoqchi T-72, BTR-80 va osmonda Mi-24!
      this.vehicles.addTank({
        x: -12, z: 6, ry: 0, faction: 'ally', driveable: true,
        waypoints: [new THREE.Vector3(-12, 0, -55), new THREE.Vector3(-12, 0, -115)],
      });
      this.vehicles.addBTR({
        x: 12, z: 8, ry: 0, faction: 'ally', driveable: true,
        waypoints: [new THREE.Vector3(12, 0, -60), new THREE.Vector3(12, 0, -118)],
      });
      this.helis.spawnOrbitingGunship({ center: new THREE.Vector3(0, 0, -140), radius: 64, height: 32, faction: 'ally' });

      // Tashqi chiziqdagi dushman BTR-80 va Tanki
      this.vehicles.addBTR({
        x: -10, z: -98, ry: Math.PI, faction: 'enemy',
        waypoints: [new THREE.Vector3(-10, 0, -75), new THREE.Vector3(-6, 0, -88)],
      });
      this.vehicles.addTank({
        x: 10, z: -122, ry: Math.PI, faction: 'enemy',
        waypoints: [new THREE.Vector3(10, 0, -92), new THREE.Vector3(6, 0, -105)],
      });

      this.spawner.spawnWave([
        { x: -15, z: -38, role: 'rifle' },  { x: 15, z: -42, role: 'rusher' },
        { x: -6, z: -58, role: 'rpg' },     { x: 7, z: -62, role: 'heavy' },
        { x: -16, z: -78, role: 'sniper' }, { x: 16, z: -82, role: 'rifle' },
        { x: -8, z: -96, role: 'rusher' },  { x: 9, z: -102, role: 'rpg' },
        { x: -4, z: -116, role: 'heavy' },  { x: 5, z: -120, role: 'rifle' },
      ]);
      this.hud.setObjective('1-BOSQICH: ITTIFOQCHI TANKLAR BILAN TASHQI JANG MAYDONINI YORIB O\'TING!');
      this._syncHud();
      this.radio.play([
        { speaker: 'KAPITAN ALI', text: 'Olg\'a, OPER 707! Tanklarimiz o\'t ochdi — ularning qanotidan yorib kiramiz!', dur: 4.6 },
      ]);
    } else if (sector === 2) {
      if (this.player.pos.z > -125) {
        this.player.pos.set(0, getTerrainHeight(0, -135), -135);
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }
      // Baza hovlisiga dushman Mi-8 vertolyoti desant tashlaydi!
      this.helis.spawnTroopDropMi8({
        dropPos: new THREE.Vector3(0, getTerrainHeight(0, -185), -185),
        fromDir: new THREE.Vector3(-1, 0, -0.6).normalize(),
        faction: 'enemy',
        onDropTroops: (p) => {
          this.spawner.spawnWave([
            { x: p.x - 4, z: p.z + 2, role: 'rusher' },
            { x: p.x + 4, z: p.z + 2, role: 'heavy' },
            { x: p.x - 3, z: p.z - 3, role: 'rpg' },
            { x: p.x + 3, z: p.z - 3, role: 'cqb' },
            { x: p.x,     z: p.z + 4, role: 'rifle' },
          ]);
          this._syncHud();
        },
      });
      this.spawner.spawnWave([
        { x: -16, z: -162, role: 'rifle' },  { x: 16, z: -165, role: 'rusher' },
        { x: -10, z: -175, role: 'heavy' },  { x: 10, z: -178, role: 'rpg' },
        { x: -18, z: -195, role: 'sniper' }, { x: 18, z: -195, role: 'rifle' },
        { x: -6, z: -204, role: 'rusher' },  { x: 6, z: -206, role: 'rifle' },
      ]);
      this.hud.setObjective('2-BOSQICH: BAZA HOVLISIGA TUSHAYOTGAN MI-8 VERTOLYOT DESANTINI YO\'Q QILING!');
      this._syncHud();
      this.radio.play([
        { speaker: "SIROJ PO'LATOV", text: 'Osmonga qaranglar! Dushman Mi-8 vertolyoti baza o\'rtasiga desant tushiryapti!', dur: 4.8 },
      ]);
    } else if (sector === 3) {
      if (this.vehicles.controlled) this.vehicles.dismountVehicle(this.player, this.squad);
      // Ichki baza hovlisida 2 ta dushman T-72 Tanki va og'ir guruh!
      this.vehicles.addTank({
        x: -11, z: -252, ry: 0, faction: 'enemy',
        waypoints: [new THREE.Vector3(-11, 0, -225), new THREE.Vector3(-8, 0, -212)],
      });
      this.vehicles.addTunguska({
        x: 11, z: -258, ry: 0, faction: 'enemy',
        waypoints: [new THREE.Vector3(11, 0, -228), new THREE.Vector3(8, 0, -215)],
      });
      this.spawner.spawnWave([
        { x: -15, z: -225, role: 'rpg' },    { x: 15, z: -226, role: 'heavy' },
        { x: -6, z: -236, role: 'rusher' },  { x: 6, z: -236, role: 'rusher' },
        { x: -14, z: -248, role: 'sniper' }, { x: 14, z: -248, role: 'rifle' },
        { x: -4, z: -268, role: 'heavy' },   { x: 5, z: -270, role: 'rpg' },
        { x: -9, z: -276, role: 'rifle' },   { x: 9, z: -276, role: 'rifle' },
      ]);
      this.hud.setObjective('3-BOSQICH: DUSHMANNING SO\'NGGI 2 TA T-72 TANKINI VA SHTAB QURSHOVINI YO\'Q QILING!');
      this._syncHud();
      this.radio.play([
        { speaker: 'KAPITAN ALI', text: 'Oxirgi ikkita tank shtab bunkerini nishonga olyapti! Tarpeda, RPG bilan ularni to\'xtat!', dur: 4.8 },
      ]);
    }
  }

  _syncHud() {
    const arm = this.vehicles.aliveEnemyVehicles().length;
    const inf = this.spawner.remaining();
    this.hud.setWaveCounter(arm + inf > 0 ? `ZIRH: ${arm} · DUSHMAN: ${inf}` : null);
  }

  _startAliWoundedCinematic() {
    this.aliWoundedScene = true;
    this.sector = 4;
    this.sceneTime = 0;
    if (this.vehicles.controlled) this.vehicles.dismountVehicle(this.player, this.squad);

    const cx = 0, cz = -246;
    const cy = getTerrainHeight(cx, cz);

    // Kutilmagan og'ir artilleriya snaryadi Kapitan Ali yonida portlaydi!
    const blastPos = new THREE.Vector3(cx - 2.2, cy + 0.5, cz - 1.5);
    sound.explosion(blastPos);
    this.particles.spawnExplosion(blastPos, 2.6);
    this.player.addShake(1.3);

    // Squad modellarini yashirib, dramatik 3D sahnani yoqamiz
    this.squad.members.forEach((m) => { m.mesh.visible = false; });
    this.cineGroup.visible = true;

    // Kapitan Ali yerda yarador yotibdi, Siroj uning yonida tiz cho'kib jarohatini bosmoqda
    this.cineAli.position.set(cx - 0.8, cy + 0.14, cz);
    this.cineAli.rotation.set(-Math.PI / 2 + 0.15, 0.2, 0);
    this.cineSiroj.position.set(cx + 0.35, cy, cz + 0.45);
    this.cineSiroj.rotation.y = -1.2;
    this.cineSiroj.userData.torso.position.y = 0.58;
    this.cineSiroj.userData.lArm.rotation.x = -0.9;
    this.cineSiroj.userData.rArm.rotation.x = -0.85;

    this.cineCam.aspect = window.innerWidth / window.innerHeight;
    this.cineCam.updateProjectionMatrix();
    this.cutsceneCamera = this.cineCam;

    this.hud.setWaveCounter(null);
    this.hud.setObjective('KAPITAN ALI OG\'IR YARALANDI — EVAKUATSIYA VERTOLYOTI CHAQIRILMOQDA...');

    this.radio.play([
      { delay: 300,  speaker: "SIROJ PO'LATOV", text: 'KOMANDIR! KAPITAN ALI!! Snaryad parchasi ko\'krak qafasiga tegdi! Tarpeda, tez bu yoqqa!!', dur: 4.8 },
      { delay: 5400, speaker: 'TARPEDA', text: 'Ali! Ko\'zingni yumma, komandir! Siroj, qon ketishini qattiq bosib tur — Shtab, shoshilinch tibbiy vertolyot kerak!!', dur: 5.2 },
      { delay: 11000, speaker: 'KAPITAN ALI', text: 'Yigitlar... guruhni... bo\'shashtirmang... OPER 707... to\'xtamasligi kerak...', dur: 4.8, medBeep: true, weakBeep: true },
      { delay: 16200, speaker: 'MAYOR AKROM (SHTAB)', text: 'Tarpeda, chidab turinglar! Sanitar bort qo\'nmoqda — Kapitan Alini darhol Chimyondagi tog\' tibbiy bazasiga olib ketamiz!', dur: 5.5 },
    ]);

    this.completeMission(22.5, 'OG\'IR YO\'QOTISH XAVFI', 'KAPITAN ALI CHIMYONGA EVAKUATSIYA QILINDI');
  }

  _onUpdateMission(dt) {
    if (this.aliWoundedScene && this.cutsceneCamera) {
      this.sceneTime += dt;
      const cz = -246;
      const cy = getTerrainHeight(0, cz);
      const t = Math.min(1, this.sceneTime / 20);
      this.cineCam.aspect = window.innerWidth / window.innerHeight;
      this.cineCam.updateProjectionMatrix();
      this.cineCam.position.set(
        -2.4 + t * 1.4,
        cy + 1.85 - t * 0.55,
        cz + 3.2 - t * 1.15
      );
      this.cineCam.lookAt(-0.45, cy + 0.52, cz + 0.1);
    }
  }

  _checkSectorClear() {
    if (this.aliWoundedScene) return;
    this._syncHud();
    if (this.vehicles.aliveEnemyVehicles().length > 0 || this.spawner.remaining() > 0) return;

    if (this.sector === 1) {
      this.saveCheckpoint(2);
      this.sector = 2;
      this._onEnterSector(2);
    } else if (this.sector === 2) {
      this.saveCheckpoint(3);
      this.sector = 3;
      this._onEnterSector(3);
    } else if (this.sector === 3) {
      this._startAliWoundedCinematic();
    }
  }
}
