import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, getCanyonCenterX, hasLineOfSight, makeBoxCollider } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import { createStoryCharacter3D } from './shared/worldKit.js';
import { buildAnatomicalSoldier, updateSoldierAnimation } from '../../entities/characterRig.js';
import { buildMi24Mesh, buildMi8TransportMesh } from '../../entities/helicopter.js';
import { sound } from '../../audio/sound.js';
import { PrologueFilm } from './shared/PrologueFilm.js';

function faceNegZ(obj, target) {
  const dx = target.x - obj.position.x;
  const dz = target.z - obj.position.z;
  if (dx * dx + dz * dz > 0.0001) {
    obj.rotation.y = Math.atan2(-dx, -dz);
  }
}

/**
 * WALERON — KINEMATIK PROLOG: "SARIOSIYO YO‘LI" (ID: oper707_prologue, partNum: 0)
 * Ushbu kirish qismi 1-bob EMAS — u alohida Prolog bo‘lib, 4 ta uzviy sahnadan iborat:
 *  - 1-sahna (Iyun–Iyul 2000): Sariosiyo tog‘ bazasida ~54 askar safi, General nutqi va 3 marta "O‘ZBEKISTON BUYUK!"
 *  - 2-sahna: Harbiy tayyorgarlik montaji (AK, SVD, RPK, RPG parvozi, BTR va Tank manyovri, vertolyot va aloqa) + amaliy otish
 *  - 3-sahna (Iyul–Avgust 2000): Chegara buzilishi xabari, qurol olish, vertolyotga chiqish, 2 ta Mi-24 va 3 ta BTR karvoni (yuqori rakurs)
 *  - 4-sahna (2 kunlik tog‘ jangi): Qoya jangi, 1 ta vertolyotning RPG zarbasidan qulashi, 2-kun snayper qurboni,
 *             Tarpedaning RPG zarbasi (kamera raketa ortidan uchadi!) -> Tutun va vayronalar -> WALERON logotipi -> 1-bob!
 */
export class Oper707Prologue extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 'oper707_prologue',
      partNum: 0,
      title: 'Sariosiyo yo‘li',
      loadoutType: 'oper707',
      includeAliInSquad: false,
      deployCaption: '◈ IYUN–IYUL 2000 · SURXONDARYO, SARIOSIYO TOG‘ BAZASI...',
      briefingLines: [
        'PROLOG: SARIOSIYO YO‘LI (IYUN–AVGUST 2000)',
        'Surxondaryo viloyati · Sariosiyo va Uzun tog‘ oldi harbiy bazasi',
        'Harbiy bo‘linma tog‘li chegara hududini himoya qilish uchun tayyorgarlikka yetib keldi.',
        'Uzun postidan kelgan yarimta xabar Tarpedaning yo‘lini o‘zgartiradi.',
      ],
      briefingDialogues: [
        { speaker: 'TARIXIY MA’LUMOT', text: '2000-yil yozi. Janubiy sarhadlarni mustahkamlash uchun tog‘li Sariosiyo bazasiga maxsus bo‘linmalar jamlandi.', dur: 5.2 },
      ],
    });

    this.has3DBriefing = false; // Prolog o'zining to'liq 4 sahnali kinematik kirishi bilan ochiladi

    setActiveTerrain({
      minZ: -390,
      maxZ: 55,
      freeBounds: { minX: -52, maxX: 52, minZ: -385, maxZ: 50 },
      centerX(z) {
        if (z > -85) return 0; // Sariosiyo harbiy bazasi tekisligi
        return Math.sin((z + 85) * 0.025) * 9.5;
      },
      halfWidth(z) {
        if (z > -85) return 42;
        if (z > -220) return 18;
        return 22;
      },
      height(x, z) {
        if (z > -82) {
          // Harbiy baza maydoni tekis (mashq va saf uchun)
          const edge = Math.max(0, Math.abs(x) - 36);
          return edge * edge * 0.04;
        }
        // z = -82 dan shimolga Sariosiyo tog' yo'li va jang darasi ko'tarilib boradi
        const t = Math.min(1, (-82 - z) / 260);
        const ridge = t * t * (3 - 2 * t) * 16.5;
        const und = Math.sin(x * 0.16 + z * 0.11) * 0.45 + Math.cos(x * 0.28 - z * 0.19) * 0.22;
        return ridge + und;
      },
    });

    this.film = new PrologueFilm(this.hud.root);
    this.formationSoldiers = [];
    this.friendlyLine = [];
    this.propHelis = [];
    this.convoyBTRs = [];
    this.montageActors = [];
    this.flyingRockets = [];
    this.skipKeyCooldown = 0;
    this.rangeHits = 0;
    this.heliDownTriggered = false;
    this.crashingGunship = null;
    this.sniperTargetPos = new THREE.Vector3(4.5, 0, -352);
    this.casualtySoldier = null;
    this.rpgFollowRocket = null;

    this._buildEnvironment();
  }

  dispose() {
    this.openingTransition = false;
    this.film.dispose();
    super.dispose();
  }

  _buildEnvironment() {
    this.scene.background = new THREE.Color(0x7c909e);
    this.scene.fog = new THREE.FogExp2(0xa4a69c, 0.0048);

    const hemi = new THREE.HemisphereLight(0xc7d9ee, 0x5b492f, 1.2);
    const sun = new THREE.DirectionalLight(0xffd09a, 2.55);
    sun.position.set(76, 44, -30);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -110; sc.right = 110; sc.top = 110; sc.bottom = -110; sc.near = 5; sc.far = 310;
    this.root.add(hemi, sun);
    this.sunLight = sun;
    this.hemiLight = hemi;

    this.map = createMapHelpers(this.root, this.colliders, {
      rockColor: 0x59626e,
      cliffColor: 0x404954,
      leafColor: 0x25442b,
    });
    this.barrels = this.map.barrels;

    this.map.buildTerrainMesh({
      width: 135,
      length: 460,
      zCenter: -175,
      segX: 92,
      segZ: 280,
      groundColor: 0x585e4e,
      cliffRise: 2.4,
    });
    this.map.buildCanyonCliffs(-85, -380, 8.0);

    // === 1. SARIOSIYO HARBIY BAZASI (z = +36 .. -80) ===
    const paradeGround = new THREE.Mesh(
      new THREE.PlaneGeometry(56, 68),
      this.map.mats.concrete
    );
    const pavingUV = paradeGround.geometry.attributes.uv;
    for (let i = 0; i < pavingUV.count; i++) pavingUV.setXY(i, pavingUV.getX(i) * 8, pavingUV.getY(i) * 10);
    paradeGround.rotation.x = -Math.PI / 2;
    paradeGround.position.set(0, 0.03, -8);
    paradeGround.receiveShadow = true;
    this.root.add(paradeGround);
    const stripes = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.13, 1.65),
      new THREE.MeshStandardMaterial({ color: 0xb99a5d, roughness: 0.96, polygonOffset: true, polygonOffsetFactor: -1 }),
      20
    );
    const stripe = new THREE.Object3D();
    stripe.rotation.x = -Math.PI / 2;
    for (let i = 0; i < 20; i++) {
      stripe.position.set(i < 10 ? -22 : 22, 0.035, -35 + (i % 10) * 5.5);
      stripe.updateMatrix();
      stripes.setMatrixAt(i, stripe.matrix);
    }
    this.root.add(stripes);

    // A silent roadside radio anchors the opening shot in the actual valley.
    const relay = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.29, 0.22), this.map.mats.darkIron);
    box.position.y = 0.15;
    const aerial = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.012, 0.68, 6), this.map.mats.steel);
    aerial.position.set(-0.18, 0.62, 0);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffaa54 }));
    lamp.position.set(0.15, 0.2, 0.12);
    relay.add(box, aerial, lamp);
    const relayX = getCanyonCenterX(-167);
    relay.position.set(relayX, getTerrainHeight(relayX, -167), -167);
    this.root.add(relay);

    // Shtab kazarmasi, kuzatuv minoralari va qurol ombori
    this.map.addBunker(0, 32);
    this.map.addWatchtower(-26, 26, 5.8);
    this.map.addWatchtower(26, -38, 5.8);
    this.map.addSandbagWall(-14, -42, 5.5, 0.05);
    this.map.addSandbagWall(14, -42, 5.5, -0.05);

    // O'zbekiston bayrog'i ustuni (Shtab oldida)
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 9.5, 8), this.map.mats.steel);
    pole.position.set(-7.5, 4.75, 24);
    const fBlue = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.42, 0.04), new THREE.MeshBasicMaterial({ color: 0x0099b5 }));
    fBlue.position.set(-6.4, 9.1, 24);
    const fWhite = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.42, 0.04), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    fWhite.position.set(-6.4, 8.66, 24);
    const fGreen = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.42, 0.04), new THREE.MeshBasicMaterial({ color: 0x1eb53a }));
    fGreen.position.set(-6.4, 8.22, 24);
    this.root.add(pole, fBlue, fWhite, fGreen);

    // Qurol tarqatish stoli (Armory Rack: AK, SVD, PKM, RPG qutilari)
    this.armoryPos = new THREE.Vector3(-10.5, 0, -22);
    const rackTable = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.95, 1.4), this.map.mats.wood);
    rackTable.position.set(-10.5, 0.48, -22);
    rackTable.castShadow = true;
    this.root.add(rackTable);
    this.colliders.push(makeBoxCollider(-10.5, 0.48, -22, 5.6, 0.95, 1.4, 'wood'));
    this.ammoCrates.addCrate(-14.2, -22);

    // Poligon otish nishonlari (z = -62 .. -76)
    this.rangeTargets = [];
    for (const tx of [-8, -2.5, 3.0, 8.5]) {
      const ty = getTerrainHeight(tx, -68);
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.65, 0.16), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.6 }));
      stand.position.set(tx, ty + 0.95, -68);
      stand.castShadow = true;
      this.root.add(stand);
      this.map.addBarrel(tx, -67.2);
      this.rangeTargets.push(stand);
    }

    // === 2. TOG' JANGI HUDUDI (z = -210 .. -365) ===
    for (let z = -115; z >= -355; z -= 20) {
      const cx = getCanyonCenterX(z);
      this.map.addBoulder(cx - 5.6, z, 2.1, 1.6, 1.9);
      this.map.addBoulder(cx + 5.8, z - 8, 2.0, 1.5, 1.8);
      this.map.addTree(cx - 11.5, z - 3, 1.05);
      this.map.addTree(cx + 11.8, z + 4, 1.0);
    }

    const battleCx = getCanyonCenterX(-255);
    this.map.addSandbagWall(battleCx - 3.6, -242, 4.6, 0.12);
    this.map.addSandbagWall(battleCx + 3.6, -242, 4.6, -0.12);
    this.ammoCrates.addCrate(battleCx + 1.8, -240);
    this.map.addSandbagWall(getCanyonCenterX(-298) - 3.2, -298, 4.4, 0.08);
    this.ammoCrates.addCrate(getCanyonCenterX(-298) - 1.5, -296);

    // 4-sahna yakunidagi baland qoya snayper uyasi (z = -352)
    const snCx = getCanyonCenterX(-352) + 3.5;
    const snY = getTerrainHeight(snCx, -352);
    this.sniperTargetPos.set(snCx, snY + 3.2, -352);
    this.map.addWatchtower(snCx, -352, 4.8);
    this.map.addSandbagWall(snCx, -346, 4.5, 0);
    this.map.addBarrel(snCx - 1.4, -350);
  }

  _clearSceneProps() {
    for (const s of this.formationSoldiers) this.root.remove(s.mesh);
    this.formationSoldiers = [];
    for (const f of this.friendlyLine) this.root.remove(f.mesh);
    this.friendlyLine = [];
    for (const h of this.propHelis) this.root.remove(h.mesh);
    this.propHelis = [];
    for (const m of this.montageActors) this.root.remove(m.mesh);
    this.montageActors = [];
    for (const r of this.flyingRockets) this.root.remove(r.mesh);
    this.flyingRockets = [];
    if (this.generalActor) {
      this.root.remove(this.generalActor);
      this.generalActor = null;
    }
    if (this.casualtySoldier) {
      this.root.remove(this.casualtySoldier);
      this.casualtySoldier = null;
    }
    if (this.rpgFollowRocket) {
      this.root.remove(this.rpgFollowRocket.mesh);
      this.rpgFollowRocket = null;
    }
    this.crashingGunship = null;
  }

  _spawnBaseFormationAndVehicles() {
    this._clearSceneProps();
    this.vehicles.dispose();

    // 54 nafar askar (6 qator x 9 ustun) — jonli nafas olish va qurol ushlash animatsiyasi bilan!
    const weaponsPool = ['ak74', 'ak74', 'svd', 'pkm', 'rpg', 'ak74'];
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 9; c++) {
        const sx = (c - 4) * 1.85;
        const sz = 2.0 - r * 2.15;
        const sy = getTerrainHeight(sx, sz);
        const wep = weaponsPool[(r + c) % weaponsPool.length];
        const mesh = buildAnatomicalSoldier({
          role: r === 0 && c === 4 ? 'siroj' : 'ally_assault',
          weaponId: wep,
          cacheKey: `prol_form_${wep}_${(r + c) % 3}`,
        });
        mesh.position.set(sx, sy, sz);
        mesh.rotation.y = 0; // Shimolga / General tomonga qarab (+Z emas, -Z general z = -14 da turadi!)
        this.root.add(mesh);
        this.formationSoldiers.push({
          mesh,
          baseX: sx,
          baseZ: sz,
          seed: r * 3.1 + c * 1.3,
          wep,
        });
      }
    }

    // General (z = -14 da askarlarga yuzlanib turadi, rotation.y = Math.PI -> +Z ga qaraydi)
    this.generalActor = createStoryCharacter3D('general');
    this.generalActor.position.set(0, getTerrainHeight(0, -16.5), -16.5);
    this.generalActor.rotation.y = Math.PI;
    this.root.add(this.generalActor);

    // Yon qanotlarda 3 ta BTR va 2 ta Tank
    this.convoyBTRs = [
      this.vehicles.addBTR({ x: -18.5, z: 4, ry: 0, faction: 'ally', holdPosition: true }),
      this.vehicles.addBTR({ x: -18.5, z: -8, ry: 0, faction: 'ally', holdPosition: true }),
      this.vehicles.addBTR({ x: -18.5, z: -20, ry: 0, faction: 'ally', holdPosition: true }),
    ];
    this.baseTank1 = this.vehicles.addTank({ x: 19.5, z: 0, ry: 0, faction: 'ally', holdPosition: true });
    this.baseTank2 = this.vehicles.addTank({ x: 19.5, z: -14, ry: 0, faction: 'ally', holdPosition: true });

    // Vertolyot maydonchasida 1 ta Mi-8 desant vertolyoti va 2 ta Mi-24/Mi-35M zarba vertolyoti
    const mi8 = buildMi8TransportMesh('ally');
    mi8.position.set(22, getTerrainHeight(22, -32) + 1.35, -32);
    this.root.add(mi8);

    const mi24A = buildMi24Mesh('ally');
    mi24A.position.set(-22, getTerrainHeight(-22, -34) + 1.65, -34);
    this.root.add(mi24A);

    const mi24B = buildMi24Mesh('ally');
    mi24B.position.set(-22, getTerrainHeight(-22, -52) + 1.65, -52);
    this.root.add(mi24B);

    this.propHelis.push(
      { mesh: mi8, rotorSpd: 3.5, kind: 'mi8' },
      { mesh: mi24A, rotorSpd: 4.0, kind: 'mi24_1' },
      { mesh: mi24B, rotorSpd: 4.0, kind: 'mi24_2' }
    );
  }

  _onEnterSector(sector) {
    this.interactables = [];
    this.skipKeyCooldown = 0.45;
    this.sceneTimer = 0;
    this.openingTransition = false;
    this.film.hide();

    if (sector === 1) {
      // =========================================================================
      // 1-SAHNA: HARBIY SAF VA GENERAL NUTQI (IYUN–IYUL 2000, SARIOSIYO BAZASI)
      // =========================================================================
      this._spawnBaseFormationAndVehicles();
      this.player.reset(new THREE.Vector3(0, getTerrainHeight(0, 4), 4), 0);
      this.squad.dispose();

      this.cutsceneCamera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 420);
      this.hud.setObjective('IYUN–IYUL 2000 · SARIOSIYO HARBIY BAZASI — [SPACE] O‘TKAZIB YUBORISH');
      this.film.show('2000-YIL YOZI · SURXONDARYO', 'Sariosiyo yo‘li');
      sound.prologueCue();
      this.radio.play([
        { delay: 900, speaker: 'ALOQA', text: '«Uzun posti, men Sariosiyo. Mashina yetib keldi. Ichida hech kim yo‘q. Eshityapsizmi?»', dur: 4.4 },
        { delay: 7000, speaker: 'GENERAL', text: '«Bu yo‘lning narigi tomonida odamlar bizga qarab turibdi. Bugun safda yoningizdagi odamning yuzini eslab qoling.»', dur: 6.7 },
        { delay: 14300, speaker: 'GENERAL', text: '«Aloqa uzilishi mumkin. Bir-biringizni ko‘zdan qochirmang. Saf tarqalsin.»', dur: 5.2 },
      ]);
      return;
    }

    if (sector === 2) {
      // =========================================================================
      // 2-SAHNA: HARBIY TAYYORGARLIK MONTAJI + POLIGON SINOVI
      // =========================================================================
      this._spawnBaseFormationAndVehicles();
      // Safdagi askarlarni mashg'ulot chizig'iga va vertolyot atrofiga joylashtiramiz
      for (let i = 0; i < this.formationSoldiers.length; i++) {
        const s = this.formationSoldiers[i];
        if (i < 10) {
          // Otish chizig'i: AK, SVD, RPK, RPG
          s.mesh.position.set(-13 + i * 2.8, 0, -45);
          s.mesh.rotation.y = 0;
        } else if (i < 22) {
          // Vertolyotga chiqish va aloqa guruhi
          const k = i - 10;
          s.mesh.position.set(16 + (k % 3) * 1.6, 0, -24 - Math.floor(k / 3) * 2.2);
          s.mesh.rotation.y = -Math.PI / 2;
        } else {
          // Tog'li taktika bo'linmasi
          const k = i - 22;
          s.mesh.position.set(-28 + (k % 6) * 2.1, 0, 8 - Math.floor(k / 6) * 3.0);
          s.mesh.rotation.y = 0.25;
        }
      }

      this.montageDone = false;
      this.montageRocketFired = false;
      this.rangeShotCount = 0;
      this.cutsceneCamera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 420);
      this.player.reset(new THREE.Vector3(-1.5, 0, -44), 0);
      this.hud.setObjective('HARBIY TAYYORGARLIK MONTAJI — [SPACE] AMALIY MASHQQA O‘TISH');
      this.hud.showToast('2-SAHNA: INTENSIV TAKTIK VA TEXNIK TAYYORGARLIK');

      this.radio.play([
        { delay: 400, speaker: 'YO‘RIQCHI OFITSER', text: '"AK-47, SVD mergan miltig‘i va RPK pulemyotchilari — nishonlarga o‘t oching!"', dur: 4.2 },
        { delay: 5000, speaker: 'POLIGON KOMANDIRI', text: '"RPG hisobi — zirhli nishonga zarba bering! BTR va tank ekipajlari tog‘ manyovriga!"', dur: 4.6 },
        { delay: 10000, speaker: 'UCHUVCHI-KOMANDIR', text: '"Vertolyot bortiga chiqish va tog‘ aloqa mashg‘uloti davom etmoqda!"', dur: 4.2 },
      ]);
      return;
    }

    if (sector === 3) {
      // =========================================================================
      // 3-SAHNA: CHEGARA MOJAROSI BOSHLANISHI (IYUL–AVGUST 2000) — QUROL OLISH VA KARVON
      // =========================================================================
      this._spawnBaseFormationAndVehicles();
      this.cutsceneCamera = null;
      this.convoyCutscene = false;
      this.convoyTime = 0;
      this.weaponsPicked = false;

      // Askarlarni qurolxona va vertolyot bortiga yo'naltiramiz
      for (let i = 0; i < this.formationSoldiers.length; i++) {
        const s = this.formationSoldiers[i];
        if (i < 14) {
          s.mesh.position.set(17.5 + (i % 2) * 1.4, 0, -18 - i * 1.1);
          s.mesh.rotation.y = -0.3;
        } else {
          s.mesh.position.set(-6 + (i % 7) * 2.1, 0, -8 - Math.floor((i - 14) / 7) * 2.4);
          s.mesh.rotation.y = 0.4;
        }
      }

      this.player.reset(new THREE.Vector3(-2, 0, -14), 0.5);
      sound.startBaseSiren();
      setTimeout(() => sound.stopBaseSiren(), 5500);

      this.hud.showToast('IYUL–AVGUST 2000: CHEGARADA JANG BOSHLANDI!');
      this.hud.setObjective('QUROL STOLIDAN JANGOVAR QUROLLARNI OLING [E]', this.armoryPos);

      // Yerga va stol ustiga ko'rinadigan qurollar qo'yamiz
      this.pickups.spawnDroppedWeapon({ weaponId: 'svd', pos: new THREE.Vector3(-12.2, 1.0, -22), yaw: 0.2 });
      this.pickups.spawnDroppedWeapon({ weaponId: 'pkm', pos: new THREE.Vector3(-10.5, 1.0, -22), yaw: 0.0 });
      this.pickups.spawnDroppedWeapon({ weaponId: 'rpg', pos: new THREE.Vector3(-8.8, 1.0, -22), yaw: -0.2 });

      this.radio.play([
        { delay: 250, speaker: 'TEZKOR NAVBATCHI', text: '"Shoshilinch xabar! Qurolli jangarilar Sariosiyo va Uzun tumanlari chegarasini buzib o‘tdi!"', dur: 4.8 },
        { delay: 5300, speaker: 'GENERAL', text: '"Barcha bo‘linmalar jangovar shaylikka! Qurol-aslahani oling — vertolyotlar va BTR karvoni darhol yo‘lga chiqsin!"', dur: 5.2 },
      ]);

      this.addInteractable({
        pos: this.armoryPos,
        radius: 4.2,
        label: 'QUROL VA O‘Q-DORILARNI OLISH (AK / SVD / RPG)',
        onUse: () => {
          this.weaponsPicked = true;
          this.player.refillAllAmmo();
          sound.ObjectiveComplete?.() || sound.objectiveComplete();
          this.hud.showToast('JANGOVAR KOMPLEKT OLINDI — BTR KARVONIGA CHIQING!');
          const btrBoardPos = new THREE.Vector3(-16.2, 0, -8);
          this.hud.setObjective('ZIRHLI BTR MASHINASIGA CHIQING [E]', btrBoardPos);

          this.addInteractable({
            pos: btrBoardPos,
            radius: 5.0,
            label: 'ZIRHLI BTRGA CHIQISH (SARIOSIYO KARVONI)',
            onUse: () => this._startConvoyAerialSequence(),
          });
        },
      });
      return;
    }

    if (sector === 4) {
      // =========================================================================
      // 4-SAHNA (1-KUN): SARIOSIYO TOG‘ JANGI VA VERTOLYOT QULASHI
      // =========================================================================
      this._clearSceneProps();
      this.vehicles.dispose();
      this.helis.dispose();
      this.cutsceneCamera = null;
      this.heliDownTriggered = false;
      this.crashingGunship = null;

      const startCx = getCanyonCenterX(-218);
      this.player.reset(new THREE.Vector3(startCx, getTerrainHeight(startCx, -218), -218), 0);
      this.player.refillAllAmmo();
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: false });

      // Qoyalarda panada o't ochayotgan safdosh askarlar
      for (const [fx, fz, wep] of [[-5.2, -228, 'ak74'], [5.4, -230, 'pkm'], [-4.4, -242, 'svd'], [4.8, -244, 'ak74']]) {
        const wx = getCanyonCenterX(fz) + fx;
        const wy = getTerrainHeight(wx, fz);
        const m = buildAnatomicalSoldier({ role: 'ally_assault', weaponId: wep, cacheKey: `prol_ally_${wep}` });
        m.position.set(wx, wy, fz);
        this.root.add(m);
        this.friendlyLine.push({ mesh: m, weaponId: wep, fireCd: 0.6 + Math.random(), seed: Math.random() * 5 });
      }

      // 2 ta Mi-24 zarba vertolyoti: 1-si davomiy havo ko'magida, 2-si RPG raketasidan urib tushiriladi!
      this.helis.spawnOrbitingGunship({
        center: new THREE.Vector3(getCanyonCenterX(-275), getTerrainHeight(0, -275), -275),
        radius: 42,
        altitude: 26,
        duration: 180,
      });

      const gunship2 = buildMi24Mesh('ally');
      gunship2.position.set(getCanyonCenterX(-265) - 18, getTerrainHeight(0, -265) + 25, -250);
      this.root.add(gunship2);
      this.gunship2Obj = gunship2;

      // Dushman jangarilari (qoyalar va istehkomlardan o't ochadi, RPG hisoblari bilan)
      const wave1 = [];
      const positions = [
        [-4, -258, 'assault'], [4.5, -262, 'rpg'], [-6.5, -270, 'sniper'], [2.5, -274, 'heavy'],
        [-3.5, -284, 'assault'], [5.5, -288, 'rpg'], [0, -294, 'assault'], [-5.2, -302, 'sniper'],
        [4.2, -308, 'heavy'], [-2.0, -314, 'assault'],
      ];
      for (const [ox, ez, role] of positions) {
        const ex = getCanyonCenterX(ez) + ox;
        wave1.push({ x: ex, z: ez, role });
      }
      this.spawner.spawnWave(wave1);

      this.hud.showToast('4-SAHNA · 1-KUN: SARIOSIYO TOG‘ JANGI');
      this.hud.setObjective('QOYADAGI DUSHMAN POZITSIYALARINI YO‘Q QILING', new THREE.Vector3(getCanyonCenterX(-285), getTerrainHeight(0, -285), -285));

      this.radio.play([
        { delay: 300, speaker: 'KOMANDIR (ALOQA)', text: '"Zirhli mashinalar aylanma yo‘nalishga o‘tdi! Piyodalar — tepalikni egallab dushman ustiga o‘t oching!"', dur: 4.8 },
        { delay: 5400, speaker: 'BURQUT-2 (MI-24)', text: '"Qanotdan raketa zarbasini boshlayapmiz, boshni eginglar!"', dur: 3.8 },
      ]);
      return;
    }

    if (sector === 5) {
      // =========================================================================
      // 4-SAHNA (2-KUN): MAYDONNI TEKSHIRISH, SNAYPER QURBONI, RPG PARVOZI -> WALERON LOGO
      // =========================================================================
      this._clearSceneProps();
      this.cutsceneCamera = null;
      this.sniperAmbushDone = false;
      this.rpgCinematicDone = false;

      // 2-kun tonggi tumanli tutunli atmosfera
      this.scene.background = new THREE.Color(0x52657a);
      this.scene.fog = new THREE.FogExp2(0x6e7d8c, 0.0062);

      const pCx = getCanyonCenterX(-304);
      this.player.reset(new THREE.Vector3(pCx, getTerrainHeight(pCx, -304), -304), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: false });

      // Oldinda maydonni tekshirayotgan askar (snayper o'qidan yiqiladi)
      const casX = getCanyonCenterX(-318) - 1.2;
      const casY = getTerrainHeight(casX, -318);
      this.casualtySoldier = buildAnatomicalSoldier({ role: 'ally_assault', weaponId: 'ak74', cacheKey: 'prol_casualty' });
      this.casualtySoldier.position.set(casX, casY, -318);
      this.root.add(this.casualtySoldier);
      this.casualtyPos = new THREE.Vector3(casX, casY, -318);

      // RPG-7 o'q-dorisi va quroli shundoq tosh yonida tayyor turadi
      this.pickups.spawnDroppedWeapon({ weaponId: 'rpg', pos: new THREE.Vector3(pCx + 1.4, getTerrainHeight(pCx + 1.4, -312), -312), yaw: 0 });
      this.ammoCrates.addCrate(pCx - 1.8, -312);

      this.hud.showToast('2-KUN · DUSHMAN QARSHILIGI SINDI — HUDUDNI TEKSHIRING');
      this.hud.setObjective('OLDINGI MARRANI KO‘ZDAN KECHIRING', this.casualtyPos);

      this.radio.play([
        { delay: 400, speaker: "SIROJ PO'LATOV", text: '"Ikki kunlik og‘ir jangdan so‘ng dara tinchidi... Hushyor bo‘lib oxirgi marralarni tekshiramiz."', dur: 4.8 },
      ]);
    }
  }

  _startConvoyAerialSequence() {
    if (this.convoyCutscene) return;
    this.convoyCutscene = true;
    this.convoyTime = 0;
    this.cutsceneCamera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 460);
    this.hud.setInteractPrompt(null);
    this.hud.setObjective('SARIOSIYO HARBIY KARVONI — [SPACE] O‘TKAZIB YUBORISH');
    this.hud.showToast('VERTOLYOTLAR VA ZIRHLI KARVON SARIOSIYO TOG‘LARIGA YO‘L OLDI');

    this.radio.clear();
    this.radio.play([
      { delay: 300, speaker: 'BORT KOMANDIRI', text: '"Eshiklar yopildi! Dvigatellar ishga tushdi — ikki zarba vertolyoti va zirhli karvon Sariosiyo darasiga kirdi!"', dur: 5.5 },
      { delay: 6300, speaker: 'SHTAB ALOQASI', text: '"Karvon tog‘ yo‘li bo‘ylab harakatlanmoqda. Havodan Mi-24 juftligi kuzatib bormoqda."', dur: 5.0 },
    ]);
  }

  _triggerHelicopterRPGHit() {
    if (this.heliDownTriggered || !this.gunship2Obj) return;
    this.heliDownTriggered = true;

    const launchFrom = new THREE.Vector3(getCanyonCenterX(-290) + 12, getTerrainHeight(0, -290) + 5.5, -290);
    const heliPos = this.gunship2Obj.position.clone();
    sound.rocketLaunch(launchFrom);

    const rMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.95, 8),
      new THREE.MeshBasicMaterial({ color: 0xffdd77 })
    );
    rMesh.rotation.x = Math.PI / 2;
    const grp = new THREE.Group();
    grp.add(rMesh);
    grp.position.copy(launchFrom);
    grp.lookAt(heliPos);
    this.root.add(grp);

    this.flyingRockets.push({
      mesh: grp,
      targetObj: this.gunship2Obj,
      speed: 58,
      onHit: (hitPos) => {
        this.particles.spawnExplosion(hitPos, 2.2, 'rpg');
        sound.heliMaydaySiren?.(hitPos);
        this.player.addShake(0.65);
        this.hud.showRadio('BURQUT-2 (MI-24)', '"RPG tegdi! Dvigatel yonyapti — boshqaruvni yo‘qotyapmiz, qulayapmiz!"', 4.4);
        this.crashingGunship = {
          mesh: this.gunship2Obj,
          vel: new THREE.Vector3(7.5, -6.5, -14.0),
          spin: 0,
          smokeAcc: 0,
        };
      },
    });
  }

  _launchFinalRPGRocketCinematic(fromPos) {
    if (this.rpgCinematicDone) return;
    this.rpgCinematicDone = true;
    this.film.show();
    this.interactables = [];
    this.hud.setInteractPrompt(null);
    this.hud.setObjective('SNIPER NUQTASIGA RPG ZARBASI!');

    sound.rocketLaunch(fromPos);
    const grp = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.09, 0.95, 10),
      new THREE.MeshStandardMaterial({ color: 0x3b4832, metalness: 0.5, roughness: 0.4 })
    );
    body.rotation.x = Math.PI / 2;
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.55, 8),
      new THREE.MeshBasicMaterial({ color: 0xffaa33 })
    );
    flame.rotation.x = -Math.PI / 2;
    flame.position.z = -0.65;
    grp.add(body, flame);
    grp.position.copy(fromPos);
    grp.lookAt(this.sniperTargetPos);
    this.root.add(grp);

    this.cutsceneCamera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 450);
    this.rpgFollowRocket = {
      mesh: grp,
      start: fromPos.clone(),
      target: this.sniperTargetPos.clone(),
      t: 0,
      flightDur: 2.35,
      exploded: false,
      postTimer: 0,
    };
  }

  _checkSectorClear() {
    if (this.sector === 4 && this.spawner.remaining() === 0) {
      this.radio.play([
        { delay: 300, speaker: 'KOMANDIR', text: '"Birinchi kun yakunlandi — dushman chekinmoqda! Marralarni ushlab turing!"', dur: 4.0 },
      ]);
      this.saveCheckpoint(5);
      setTimeout(() => {
        if (this.sector === 4) {
          this.ui.playBlackFadeTransition(750, () => this.startFromSector(5), '◈ 2-KUN · SARIOSIYO JANG MAYDONI...');
        }
      }, 4200);
    }
  }

  onExplosion(center, radius) {
    super.onExplosion(center, radius);
    // 2-sahna poligon sinovida portlash nishoni hisoblash
    if (this.sector === 2 && this.montageDone && center.z < -55) {
      this.rangeShotCount += 3;
    }
    // 5-sektorda o'yinchi o'z RPG-7 qurolidan snayper minorasiga otsa ham darhol kinematik RPG kamerasi ishga tushadi!
    if (this.sector === 5 && this.sniperAmbushDone && !this.rpgCinematicDone) {
      if (center.distanceTo(this.sniperTargetPos) < radius + 14) {
        this._launchFinalRPGRocketCinematic(this.player.pos.clone().add(new THREE.Vector3(0, 1.5, -1.2)));
      }
    }
  }

  onPlayerFired() {
    if (this.sector === 2 && this.montageDone) {
      this.rangeShotCount++;
      if (this.rangeShotCount >= 5 && !this._advancingTo3) {
        this._advancingTo3 = true;
        sound.objectiveComplete();
        this.saveCheckpoint(3);
        this.ui.playBlackFadeTransition(700, () => this.startFromSector(3), '◈ IYUL–AVGUST 2000 · CHEGARA TREVOGASI!');
      }
    }
    // Agar o'yinchi 5-sektorda RPG-7 qurolini qo'liga olib snayper qoyasi tomonga otsa — raketani havoda tutib kinokamerani ulaymiz!
    if (this.sector === 5 && this.sniperAmbushDone && !this.rpgCinematicDone) {
      const curWep = this.player.weapons?.currentWeapon?.id;
      if (curWep === 'rpg') {
        const startP = this.player.camera.position.clone().add(new THREE.Vector3(0, -0.1, -1.0));
        this._launchFinalRPGRocketCinematic(startP);
      }
    }
  }

  _onUpdateMission(dt, worldTime) {
    this.sceneTimer += dt;
    if (this.skipKeyCooldown > 0) this.skipKeyCooldown -= dt;

    const spaceSkip = this.skipKeyCooldown <= 0 && this.input.wasPressed('Space');

    // Safdagi va bazadagi askarlar jonli harakati (hech qachon haykaldek qotib turmaydi!)
    for (let i = 0; i < this.formationSoldiers.length; i++) {
      const s = this.formationSoldiers[i];
      const shootingMontage = this.sector === 2 && !this.montageDone && i < 10 && Math.sin(worldTime * 9 + i) > 0.75;
      updateSoldierAnimation(s.mesh.userData, {
        dt,
        speed: this.sector === 3 ? 1.8 : 0,
        walkPhase: worldTime * 3.5 + s.seed,
        crouched: this.sector === 2 && i < 10 && (i % 2 === 1),
        aiming: this.sector === 2,
        shootKick: shootingMontage ? 0.75 : 0,
        idleSeed: s.seed,
      });
    }

    // Vertolyot parraklari aylanishi
    for (const h of this.propHelis) {
      const ud = h.mesh.userData;
      if (ud?.mainRotor) ud.mainRotor.rotation.y += dt * h.rotorSpd;
      if (ud?.glbMainRotorPivot) ud.glbMainRotorPivot.rotation.y += dt * h.rotorSpd;
      if (ud?.tailRotor) ud.tailRotor.rotation.x += dt * (h.rotorSpd * 1.25);
    }

    // Uchuvchi skriptlangan raketalar (montaj va vertolyot urib tushirilishi)
    for (let i = this.flyingRockets.length - 1; i >= 0; i--) {
      const r = this.flyingRockets[i];
      const tgt = r.targetObj ? r.targetObj.position : r.targetPos;
      const dir = tgt.clone().sub(r.mesh.position);
      const dist = dir.length();
      const step = r.speed * dt;
      if (dist <= step + 0.8) {
        const hitP = tgt.clone();
        this.root.remove(r.mesh);
        this.flyingRockets.splice(i, 1);
        r.onHit?.(hitP);
      } else {
        dir.divideScalar(dist);
        r.mesh.position.addScaledVector(dir, step);
        r.mesh.lookAt(tgt);
        this.particles.spawnOne({
          pos: r.mesh.position.clone(),
          vel: new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.3, (Math.random() - 0.5) * 0.6),
          life: 0.45,
          size: 0.24,
          grow: 2.1,
          grav: -0.2,
          color: 0xcbd5e1,
        });
      }
    }

    // === 1-SAHNA LOGIKASI (SAF KO'RIGI VA GENERAL NUTQI) ===
    if (this.sector === 1 && this.cutsceneCamera) {
      this.cutsceneCamera.aspect = window.innerWidth / window.innerHeight;
      this.cutsceneCamera.updateProjectionMatrix();

      // General sekin saf oldiga yurib keladi
      if (this.generalActor && this.sceneTimer < 5.0) {
        this.generalActor.position.z = THREE.MathUtils.lerp(-18.5, -12.8, Math.min(1, this.sceneTimer / 5.0));
        updateSoldierAnimation(this.generalActor.userData, {
          dt,
          speed: this.sceneTimer < 4.9 ? 1.4 : 0,
          walkPhase: worldTime * 3.8,
          talking: this.sceneTimer > 1.2,
          idleSeed: 0.5,
        });
      } else if (this.generalActor) {
        updateSoldierAnimation(this.generalActor.userData, {
          dt,
          speed: 0,
          talking: this.hud.radioTimer > 0,
          idleSeed: 0.5,
        });
      }

      const t = this.sceneTimer;
      this.film.updateOpening(this.cutsceneCamera, t, this.generalActor?.position.z ?? -12.8);
      if (t >= 5.7) this.film.clearTitle();
      if (!this.openingTransition && (spaceSkip || t >= 20.7)) {
        this.openingTransition = true;
        this.radio.clear();
        this.saveCheckpoint(2);
        this.ui.playBlackFadeTransition(500, () => {
          if (this.openingTransition) this.startFromSector(2);
        }, 'SARIOSIYO BAZASI · TONG');
      }
      return;
    }

    // === 2-SAHNA LOGIKASI (TAYYORGARLIK MONTAJI -> AMALIY OTISH) ===
    if (this.sector === 2) {
      if (!this.montageDone && this.cutsceneCamera) {
        this.film.show();
        this.cutsceneCamera.aspect = window.innerWidth / window.innerHeight;
        this.cutsceneCamera.updateProjectionMatrix();
        const t = this.sceneTimer;

        // Askarlar otish mashqi (trasserlar va ovoz)
        if (t < 5.2 && Math.random() < dt * 7) {
          const idx = Math.floor(Math.random() * 8);
          const shooter = this.formationSoldiers[idx];
          if (shooter) {
            const muz = shooter.mesh.position.clone().add(new THREE.Vector3(0, 1.35, -0.8));
            const tgt = new THREE.Vector3(-8 + (idx % 4) * 5.5, 1.2, -68);
            this.particles.spawnTracer(muz, tgt, 0xffe08a, 240, 0.03);
            if (idx % 3 === 0) sound.svdShot(muz, true);
            else if (idx % 3 === 1) sound.pkmShot(muz, true);
            else sound.ak74Shot(muz, true);
          }
        }

        // 5.4-soniyada RPG raketasi uchib borib nishonni portlatadi!
        if (!this.montageRocketFired && t >= 5.3) {
          this.montageRocketFired = true;
          const rStart = new THREE.Vector3(8.5, 1.5, -45);
          const rEnd = new THREE.Vector3(8.5, 1.1, -68);
          sound.rocketLaunch(rStart);
          const rm = new THREE.Group();
          const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.85, 8), new THREE.MeshBasicMaterial({ color: 0xffd266 }));
          cyl.rotation.x = Math.PI / 2;
          rm.add(cyl);
          rm.position.copy(rStart);
          this.root.add(rm);
          this.flyingRockets.push({
            mesh: rm,
            targetPos: rEnd,
            speed: 36,
            onHit: (hp) => {
              this.particles.spawnExplosion(hp, 1.85, 'rpg');
              sound.explosion(hp);
            },
          });
        }

        // BTR va Tank harakati, vertolyot parraklari tezlashishi
        if (this.convoyBTRs[0]) this.convoyBTRs[0].pos.z = -8 - Math.sin(t * 0.5) * 9;
        if (this.baseTank1) this.baseTank1.pos.z = -Math.sin(t * 0.45) * 8;
        for (const h of this.propHelis) h.rotorSpd = 26;

        // 3 ta kino rakursi: 1) Otish chizig'i · 2) RPG parvozi va Tank/BTR · 3) Vertolyotga chiqish
        if (t < 5.0) {
          const p = t / 5.0;
          this.cutsceneCamera.position.set(THREE.MathUtils.lerp(-15, 6, p), 2.1, -41.5);
          this.cutsceneCamera.lookAt(0, 1.3, -66);
        } else if (t < 10.0) {
          const p = (t - 5.0) / 5.0;
          this.cutsceneCamera.position.set(THREE.MathUtils.lerp(13, 25, p), 3.6, THREE.MathUtils.lerp(-42, -16, p));
          this.cutsceneCamera.lookAt(8.5, 1.2, -55);
        } else {
          const p = Math.min(1, (t - 10.0) / 4.8);
          this.cutsceneCamera.position.set(THREE.MathUtils.lerp(13, 18, p), 3.2, -21);
          this.cutsceneCamera.lookAt(22, 1.8, -32);
        }

        if (spaceSkip || t >= 14.8) {
          this.montageDone = true;
          this.film.hide();
          this.cutsceneCamera = null;
          this.player.reset(new THREE.Vector3(-1.5, 0, -44), 0);
          this.hud.setObjective('POLIGON NISHONLARIGA 5 MARTA O‘T OCHING (AK / SVD / RPG)', new THREE.Vector3(0, 1.2, -68));
          this.hud.showToast('AMALIY MASHG‘ULOT: NISHONLARGA O‘T OCHING!');
        }
        return;
      }
    }

    // === 3-SAHNA LOGIKASI (VERTOLYOT PARVOZI VA YUQORI RAKURSLI BTR KARVONI) ===
    if (this.sector === 3 && this.convoyCutscene && this.cutsceneCamera) {
      const previousTime = this.convoyTime;
      this.convoyTime += dt;
      const t = this.convoyTime;
      if (previousTime === 0) this.film.show('UZUN YO‘LI · AVGUST', 'Aloqa uzildi');
      if (t >= 4 && previousTime < 4) this.film.clearTitle();
      this.cutsceneCamera.aspect = window.innerWidth / window.innerHeight;
      this.cutsceneCamera.updateProjectionMatrix();

      for (const h of this.propHelis) h.rotorSpd = Math.min(34, 8 + t * 10);

      if (t < 5.5) {
        // Vertolyotlar parrak aylantirib yuqoriga ko'tariladi, BTRlar bazadan chiqadi
        const lift = Math.max(0, t - 1.2) * 3.8;
        for (const h of this.propHelis) {
          h.mesh.position.y += dt * (t > 1.2 ? 3.8 : 0.2);
          h.mesh.position.z -= dt * (t > 2.2 ? 9.5 : 0);
        }
        for (let b = 0; b < this.convoyBTRs.length; b++) {
          const btr = this.convoyBTRs[b];
          btr.pos.z -= dt * 8.5;
          btr.pos.y = getTerrainHeight(btr.pos.x, btr.pos.z);
          btr.mesh.position.copy(btr.pos);
        }
        this.cutsceneCamera.position.set(-6, 5.5 + lift * 0.4, -12 - t * 3.2);
        this.cutsceneCamera.lookAt(-16, 2.5 + lift * 0.3, -34 - t * 4.5);
        sound.tickHeliRotor(this.cutsceneCamera.position, dt, 0.85);
      } else {
        // YUQORI HAVO RAKURSI: 3 ta BTR tog' yo'lida, tepada 2 ta Mi-24 zarba vertolyoti uchib bormoqda!
        const p = Math.min(1, (t - 5.5) / 8.5);
        const leadZ = THREE.MathUtils.lerp(-98, -196, p);

        for (let b = 0; b < this.convoyBTRs.length; b++) {
          const btr = this.convoyBTRs[b];
          const bz = leadZ + b * 14.5;
          const bx = getCanyonCenterX(bz);
          const nextBx = getCanyonCenterX(bz - 4);
          btr.pos.set(bx, getTerrainHeight(bx, bz), bz);
          btr.mesh.position.copy(btr.pos);
          btr.mesh.rotation.y = Math.atan2(-(nextBx - bx), 4);
        }

        const h1 = this.propHelis[1]?.mesh;
        const h2 = this.propHelis[2]?.mesh;
        if (h1) {
          h1.position.set(getCanyonCenterX(leadZ - 12) - 8, getTerrainHeight(0, leadZ) + 21, leadZ - 10);
          h1.rotation.y = 0;
        }
        if (h2) {
          h2.position.set(getCanyonCenterX(leadZ + 8) + 9, getTerrainHeight(0, leadZ) + 24, leadZ + 8);
          h2.rotation.y = 0;
        }

        // Yuqoridan kino darajasidagi kuzatuv kamerasi (Aerial Convoy Cam)
        const sideShot = t >= 10.5;
        const cameraZ = leadZ + (sideShot ? 9 : 34);
        const side = sideShot ? THREE.MathUtils.lerp(-17, -10, (t - 10.5) / 3.5) : 18;
        const cameraX = getCanyonCenterX(cameraZ) + side;
        this.cutsceneCamera.position.set(
          cameraX,
          getTerrainHeight(cameraX, cameraZ) + (sideShot ? 5.8 : 32),
          cameraZ
        );
        this.cutsceneCamera.lookAt(getCanyonCenterX(leadZ - 6), getTerrainHeight(0, leadZ - 6) + 4, leadZ - 8);
        sound.tickHeliRotor(this.cutsceneCamera.position, dt, 0.9);
      }

      if (spaceSkip || t >= 14.0) {
        this.convoyCutscene = false;
        this.film.hide();
        this.cutsceneCamera = null;
        this.saveCheckpoint(4);
        this.ui.playBlackFadeTransition(600, () => this.startFromSector(4), '◈ 4-SAHNA: SARIOSIYO TOG‘ JANGI...');
      }
      return;
    }

    // === 4-SAHNA (1-KUN): TOG' JANGI VA 2-VERTOLYOT QULASHI ===
    if (this.sector === 4) {
      for (const ally of this.friendlyLine) {
        ally.fireCd -= dt;
        ally.kick = Math.max(0, (ally.kick ?? 0) - dt * 8);
        updateSoldierAnimation(ally.mesh.userData, {
          dt, speed: 0, crouched: true, aiming: true, shootKick: ally.kick, idleSeed: ally.seed,
        });
        if (ally.fireCd > 0) continue;
        ally.fireCd = 0.45 + Math.random() * 0.8;
        const origin = ally.mesh.position.clone().add(new THREE.Vector3(0, 1.12, 0));
        const hitPoint = new THREE.Vector3();
        let target = null;
        let nearest = 95 ** 2;
        for (const enemy of this.enemies) {
          if (!enemy.alive || enemy.disposed) continue;
          const distance = enemy.pos.distanceToSquared(origin);
          if (distance >= nearest) continue;
          hitPoint.copy(enemy.pos).y += enemy.crouched ? 0.95 : 1.25;
          if (!hasLineOfSight(origin, hitPoint, this.colliders)) continue;
          target = enemy;
          nearest = distance;
        }
        if (!target) continue;
        hitPoint.copy(target.pos).y += target.crouched ? 0.95 : 1.25;
        faceNegZ(ally.mesh, target.pos);
        ally.kick = 0.9;
        const shot = ally.weaponId === 'pkm' ? 'pkmShot' : ally.weaponId === 'svd' ? 'svdShot' : 'ak74Shot';
        sound[shot](origin, true);
        const direction = hitPoint.clone().sub(origin).normalize();
        this.particles.spawnTracer(origin, hitPoint, 0xffd58a, 240, 0.035);
        if (target.takeDamage(14, direction)) this.onEnemyKilled(target, { byPlayer: false });
      }

      // 2-Mi-24 vertolyoti harakati va 9-soniyada RPG zarbasidan qulashi!
      if (this.gunship2Obj && !this.crashingGunship) {
        const ud = this.gunship2Obj.userData;
        if (ud.mainRotor) ud.mainRotor.rotation.y += dt * 32;
        if (ud.glbMainRotorPivot) ud.glbMainRotorPivot.rotation.y += dt * 32;
        if (ud.tailRotor) ud.tailRotor.rotation.x += dt * 38;
        this.gunship2Obj.position.x = getCanyonCenterX(-265) - 14 + Math.sin(worldTime * 0.7) * 12;
        this.gunship2Obj.position.z = -255 + Math.cos(worldTime * 0.6) * 14;

        if (!this.heliDownTriggered && (this.sceneTimer > 8.5 || this.player.pos.z < -232)) {
          this._triggerHelicopterRPGHit();
        }
      } else if (this.crashingGunship) {
        const cg = this.crashingGunship;
        cg.spin += dt * 4.8;
        cg.vel.y -= 9.5 * dt;
        cg.mesh.position.addScaledVector(cg.vel, dt);
        cg.mesh.rotation.y += dt * 3.8;
        cg.mesh.rotation.z = Math.sin(cg.spin) * 0.55;
        cg.mesh.rotation.x = -0.35;
        cg.smokeAcc += dt;
        if (cg.smokeAcc > 0.05) {
          cg.smokeAcc = 0;
          this.particles.spawnOne({
            pos: cg.mesh.position.clone(),
            vel: new THREE.Vector3((Math.random() - 0.5) * 2, 2.5, (Math.random() - 0.5) * 2),
            life: 1.4,
            size: 0.9,
            grow: 2.6,
            grav: -0.3,
            color: Math.random() < 0.4 ? 0xff6611 : 0x1e2228,
          });
        }
        const groundY = getTerrainHeight(cg.mesh.position.x, cg.mesh.position.z);
        if (cg.mesh.position.y <= groundY + 1.2) {
          const crashPos = cg.mesh.position.clone().setY(groundY + 0.8);
          this.particles.spawnExplosion(crashPos, 3.2, 'heli');
          sound.heliExplosion ? sound.heliExplosion(crashPos) : sound.explosion(crashPos);
          this.player.addShake(1.1);
          this.root.remove(cg.mesh);
          this.crashingGunship = null;
          this.gunship2Obj = null;
          this.hud.showRadio("SIROJ PO'LATOV", '"Vertolyotimiz quladi! Ikkinchi bort havoda — ular uchun ham bu tepalikni olamiz!"', 4.6);
        }
      }
    }

    // === 4-SAHNA (2-KUN): SNAYPER QURBONI VA RPG FOLLOW-CAM -> WALERON LOGOTIPI ===
    if (this.sector === 5) {
      if (this.casualtySoldier && !this.sniperAmbushDone) {
        updateSoldierAnimation(this.casualtySoldier.userData, {
          dt,
          speed: 0.5,
          walkPhase: worldTime * 2.2,
          aiming: true,
          idleSeed: 1.1,
        });
        if (this.player.pos.distanceTo(this.casualtyPos) < 13.5 || this.sceneTimer > 5.5) {
          this.sniperAmbushDone = true;
          sound.orsisShot ? sound.orsisShot(this.sniperTargetPos) : sound.svdShot(this.sniperTargetPos, false);
          this.particles.spawnTracer(
            this.sniperTargetPos,
            this.casualtyPos.clone().add(new THREE.Vector3(0, 1.35, 0)),
            0xff5533,
            340,
            0.04
          );
          this.particles.spawnBlood(this.casualtyPos.clone().add(new THREE.Vector3(0, 1.3, 0)), true);

          // Askar og'ir yaralanib yerga yiqiladi
          this.casualtySoldier.rotation.x = -Math.PI / 2.15;
          this.casualtySoldier.position.y = getTerrainHeight(this.casualtyPos.x, this.casualtyPos.z) + 0.22;

          this.player.refillAllAmmo();
          this.player.weapons?.selectSlot?.(4); // RPG-7 slotiga o'tkazish (yoki [E] orqali bevosita otish)

          this.hud.showToast('DIQQAT: QOYADA DUSHMAN SNAYPERI! RPG BILAN YO‘Q QILING!');
          this.hud.setObjective('SNAYPER MINORASIGA RPG OTING (YOKI [E] BOSING)', this.sniperTargetPos);

          this.radio.play([
            { delay: 150, speaker: "SIROJ PO'LATOV", text: '"Snayper!! Askarimizga o‘q tegdi — yerga yotinglar! Tarpeda, shimoliy qoyadagi minorada snayper — RPG bilan ur uni!"', dur: 5.2 },
          ]);

          // O'yinchi RPG-7 dan o'zi otsa ham, yoki tosh panadan [E] bossa ham RPG Follow-Cam ishga tushadi!
          this.addInteractable({
            pos: this.casualtyPos.clone().add(new THREE.Vector3(1.2, 0, 3.5)),
            radius: 9.0,
            label: 'SNAYPER POZITSIYASIGA RPG-7 O‘T OCHISH',
            onUse: () => {
              this._launchFinalRPGRocketCinematic(this.player.pos.clone().add(new THREE.Vector3(0, 1.5, -1.0)));
            },
          });
        }
      }

      // RPG RAKETA ORTIDAN UCHUVCHI KINEMATIK KAMERA -> PORTLASH -> TUTUN ICHIDAN O'TISH -> WALERON LOGO!
      if (this.rpgFollowRocket && this.cutsceneCamera) {
        const rf = this.rpgFollowRocket;
        this.cutsceneCamera.aspect = window.innerWidth / window.innerHeight;
        this.cutsceneCamera.updateProjectionMatrix();

        if (!rf.exploded) {
          rf.t += dt;
          const p = Math.min(1, rf.t / rf.flightDur);
          const ease = p * (1.15 - 0.15 * p);
          rf.mesh.position.lerpVectors(rf.start, rf.target, ease);
          rf.mesh.lookAt(rf.target);

          // Raketa tutun izi
          this.particles.spawnOne({
            pos: rf.mesh.position.clone(),
            vel: new THREE.Vector3((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, 1.5),
            life: 0.65,
            size: 0.28,
            grow: 2.5,
            grav: -0.15,
            color: 0xdbe2ea,
          });

          // Kamera raketa orqasidan va biroz yonidan havoda ergashib boradi!
          const dir = rf.target.clone().sub(rf.start).normalize();
          const camPos = rf.mesh.position.clone()
            .addScaledVector(dir, -3.4)
            .add(new THREE.Vector3(0.55, 0.62, 0));
          this.cutsceneCamera.position.copy(camPos);
          this.cutsceneCamera.lookAt(rf.target);

          if (p >= 1 || spaceSkip) {
            rf.exploded = true;
            this.root.remove(rf.mesh);
            this.particles.spawnExplosion(rf.target, 3.4, 'rpg');
            sound.explosion(rf.target);
            // Qalin tutun va uchqun buluti
            for (let s = 0; s < 22; s++) {
              this.particles.spawnOne({
                pos: rf.target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 2.5, (Math.random() - 0.5) * 4)),
                vel: new THREE.Vector3((Math.random() - 0.5) * 3.5, 1.8 + Math.random() * 3, (Math.random() - 0.5) * 3.5),
                life: 3.2,
                size: 1.35,
                grow: 2.2,
                grav: -0.25,
                color: s % 4 === 0 ? 0xff7722 : 0x181c22,
              });
            }
          }
        } else {
          rf.postTimer += dt;
          // Kamera tutun va vayronalar orasidan silliq suzib o'tadi
          const k = Math.min(1, rf.postTimer / 2.8);
          const smokeStart = rf.target.clone().add(new THREE.Vector3(0.6, 1.2, 8.5));
          const smokeThrough = rf.target.clone().add(new THREE.Vector3(0.1, 1.8, -1.5));
          this.cutsceneCamera.position.lerpVectors(smokeStart, smokeThrough, k);
          this.cutsceneCamera.lookAt(rf.target.clone().add(new THREE.Vector3(0, 1.6, -12)));

          if (rf.postTimer >= 2.75 || spaceSkip) {
            this.rpgFollowRocket = null;
            this.film.hide();
            this.completeMission(0.05, 'PROLOG YAKUNLANDI', 'SARIOSIYO YO‘LI — ASOSIY KAMPANIYAGA O‘TISH');
          }
        }
      }
    }
  }
}
