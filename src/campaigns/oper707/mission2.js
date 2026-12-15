import { chapterTrack } from '../../env/chapterTracks.js';
import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, getCanyonCenterX, makeBoxCollider } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import { sound } from '../../audio/sound.js';

/**
 * WALERON — 2-BOB: "CHEGARA POSTI" (ID: oper707_02)
 *  - OPER 707 chegaraning ichki mustahkamlangan qal'a-postiga chuqur kirib boradi (1-bobdan keskin farq qiluvchi ko'p pog'onali istehkom!)
 *  - Dushman merganlari (ORSIS/SVD), RPG nuqtalari, og'ir pulemyot uyalari va dushman BTR-80 zirhli texnikasiga qarshi shiddatli jang
 *  - Siroj Po'latov SVD merganlik ko'magi beradi, Kapitan Ali shturmni boshqaradi
 *  - Post to'liq egallangach, Mayor Akrom ratsiya orqali Chimyon tog'laridagi yangi vaziyat haqida xabar berib bazaga qaytaradi.
 */
export class Oper707Mission2 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 'oper707_02',
      partNum: 2,
      title: 'Chegara posti',
      loadoutType: 'oper707',
      includeAliInSquad: true,
      deployCaption: '◈ 2-BOB: CHUQUR CHEGARA ISTEHKOMI · SHTURM BOSHLANMOQDA...',
      briefingLines: [
        '2-BOB: CHEGARA POSTI',
        'Hudud: Janubiy tog‘ tizmasi · Chuqur mustahkamlangan chegara garnizoni',
        'Dushman: Merganlar, RPG hisoblari, pulemyot nuqtalari va zirhli BTR',
        'Vazifa: Mustahkamlangan chegara postini to‘liq tozalang va hududni nazoratga oling.',
      ],
      briefingDialogues: [
        { speaker: 'MAYOR AKROM (ALOQA)', text: '"OPER 707, 1-postdan olingan xarita tasdiqlandi — oldinda jangarilarning asosiy tayanch istehkomi joylashgan."', dur: 5.0 },
        { speaker: 'KAPITAN ALI', text: '"Tushunarli, Mayor! Siroj — qoyalardagi snayper va RPG nuqtalarini uzib bor, Tarpeda — men bilan markaziy istehkomni yoramiz!"', dur: 5.2 },
      ],
    });

    setActiveTerrain({
      minZ: -355,
      maxZ: 28,
      freeBounds: null,
      centerX(z) {
        // Keskin S va L burilishli chegara istehkom darasi (chap -> o'ng -> chap shturm!)
        return Math.cos(z * 0.021) * 18.5 + Math.sin(z * 0.043) * 6.0;
      },
      halfWidth(z) {
        const trail = chapterTrack(2, z);
        if (trail && Math.abs(trail.offset)>18) return Math.max(32, Math.abs(trail.offset)+8);
        if (z > -95) return 24.5;
        if (z > -225) return 23.0;
        return 30.0;
      },
      height(x, z) {
        // 3 pog'onali tog' istehkomi terrasalari (1-bobdan butunlay boshqacha vertikal relyef!)
        let terrace = 0;
        if (z < -90 && z >= -190) {
          const k = Math.min(1, (-90 - z) / 45);
          terrace = k * 5.5;
        } else if (z < -190) {
          const k = Math.min(1, (-190 - z) / 60);
          terrace = 5.5 + k * 8.5;
        }
        return terrace + Math.sin(x * 0.2 + z * 0.14) * 0.24;
      },
    });

    this.rtbReady = false;
    this._buildEnvironment();
  }

  _buildEnvironment() {
    this.scene.background = new THREE.Color(0x7ca7cc);
    this.scene.fog = new THREE.FogExp2(0x9fbcd4, 0.0045);

    const hemi = new THREE.HemisphereLight(0xe4f1fc, 0x4b483b, 1.38);
    const sun = new THREE.DirectionalLight(0xffe9c4, 2.75);
    sun.position.set(-55, 84, 34);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -100; sc.right = 100; sc.top = 100; sc.bottom = -100; sc.near = 5; sc.far = 280;
    this.root.add(hemi, sun);

    this.map = createMapHelpers(this.root, this.colliders, {
      partNum: this.partNum,
      rockColor: 0x625e54,
      cliffColor: 0x4a463f,
      leafColor: 0x2c4729,
    });
    this.barrels = this.map.barrels;

    this.map.buildTerrainMesh({
      width: 126,
      length: 410,
      zCenter: -165,
      segX: 88,
      segZ: 270,
      groundColor: 0x615d4c,
      cliffRise: 2.6,
    });
    this.map.buildCanyonCliffs(22, -350, 7.8);

    // 1-Pog'ona: Beton blokpost va qum qoplari (z = -75)
    const c1 = getCanyonCenterX(-75);
    const y1 = getTerrainHeight(c1, -75);
    const wallMat = this.map.mats.concrete;
    for (const sx of [-5.2, 5.2]) {
      const blk = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.1, 0.9), wallMat);
      blk.position.set(c1 + sx, y1 + 1.05, -75);
      blk.castShadow = blk.receiveShadow = true;
      this.root.add(blk);
      this.colliders.push(makeBoxCollider(c1 + sx, y1 + 1.05, -75, 5.2, 2.1, 0.9, 'rock'));
    }
    this.map.addWatchtower(c1 - 8.2, -82, 5.6);
    this.map.addSandbagWall(c1, -66, 4.4, 0);
    this.map.addBarrel(c1 + 3.6, -72);
    this.ammoCrates.addCrate(c1 - 2.2, -64);

    // 2-Pog'ona: Snayper va RPG qoya terassasi (z = -168)
    const c2 = getCanyonCenterX(-168);
    this.map.addWatchtower(c2 + 7.8, -165, 6.2);
    this.map.addWatchtower(c2 - 7.8, -178, 6.2);
    this.map.addBunker(c2, -176);
    this.map.addSandbagWall(c2 - 4.6, -156, 4.6, 0.14);
    this.map.addSandbagWall(c2 + 4.6, -156, 4.6, -0.14);
    this.map.addBarrel(c2 - 3.2, -162);
    this.map.addBarrel(c2 + 3.8, -170);
    this.ammoCrates.addCrate(c2 + 2.0, -154);

    // 3-Pog'ona: Asosiy Yuqori Chegara Qal'asi (z = -288)
    const c3 = getCanyonCenterX(-288);
    this.map.addBunker(c3 - 5.8, -292);
    this.map.addBunker(c3 + 5.8, -292);
    this.map.addWatchtower(c3, -304, 6.8);
    this.map.addSandbagWall(c3 - 5.0, -268, 4.8, 0.12);
    this.map.addSandbagWall(c3 + 5.0, -268, 4.8, -0.12);
    this.map.addBarrel(c3 - 2.5, -278);
    this.map.addBarrel(c3 + 2.8, -282);
    this.ammoCrates.addCrate(c3, -266);

    // Qoyalar va daraxtlar
    for (let z = -22; z >= -325; z -= 18) {
      const cx = getCanyonCenterX(z);
      this.map.addBoulder(cx + ((z % 36 === 0) ? -5.8 : 5.8), z, 2.1, 1.6, 1.9);
      this.map.addTree(cx - 11.2, z - 4, 1.0);
      this.map.addTree(cx + 11.2, z + 3, 0.95);
    }

    this.radioPost = this.routePoint(getCanyonCenterX(-50) + 9.2, -48, 'NAVBATCHI ALOQASI');
    this.storePost = this.routePoint(c1 - 9, -71, 'POST OMBORI');
    this.extractPos = new THREE.Vector3(c3, getTerrainHeight(c3, -278), -278);
  }

  _onEnterSector(sector, { onFoot = false } = {}) {
    this.interactables = [];
    this.vehicles.dispose();

    if (sector === 1) {
      this.routeOffered = false;
      this.rtbReady = false;
      const sx = getCanyonCenterX(8);
      this.player.reset(new THREE.Vector3(sx, getTerrainHeight(sx, 8), 8), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });

      const c1 = getCanyonCenterX(-75);
      this.spawner.spawnWave([
        { x: c1 - 4.5, z: -68, role: 'assault' },
        { x: c1 + 4.5, z: -70, role: 'heavy' },
        { x: c1 - 8.2, z: -82, role: 'sniper' },
        { x: c1 + 6.2, z: -84, role: 'rpg' },
        { x: c1, z: -88, role: 'assault' },
        { x: c1 - 3.2, z: -94, role: 'assault' },
      ]);

      // RPG va SVD qurollarini darhol olish imkoniyati
      this.pickups.spawnDroppedWeapon({ weaponId: 'rpg', pos: new THREE.Vector3(sx + 2.2, getTerrainHeight(sx + 2.2, 2), 2), yaw: 0.2 });

      this.hud.showToast('1-MARRA: TASHQI CHEGARA BLOKPOSTI');
      this.hud.setObjective('1-BLOKPOSTDAGI MERGAN VA PULEMYOT NUQTALARINI YO‘Q QILING', new THREE.Vector3(c1, getTerrainHeight(c1, -75), -75));
      return;
    }

    if (sector === 2) {
      const p1 = getCanyonCenterX(-96);
      if (!onFoot && this.player.pos.z > -80) {
        this.player.reset(new THREE.Vector3(p1, getTerrainHeight(p1, -96), -96), 0);
      }
      if (this.squad.members.length === 0) {
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }

      const c2 = getCanyonCenterX(-168);
      this.spawner.spawnWave([
        { x: c2 + 7.8, z: -165, role: 'sniper' },
        { x: c2 - 7.8, z: -178, role: 'sniper' },
        { x: c2 - 4.2, z: -158, role: 'rpg' },
        { x: c2 + 4.2, z: -160, role: 'heavy' },
        { x: c2, z: -172, role: 'leader' },
        { x: c2 - 2.8, z: -180, role: 'assault' },
        { x: c2 + 3.2, z: -184, role: 'rpg' },
      ]);

      this.hud.showToast('2-MARRA: SNAYPER VA RPG TERASSASI');
      this.hud.setObjective('IKKI MINORADAGI SNAYPERLAR VA RPG HISOBLARINI TOZALANG', new THREE.Vector3(c2, getTerrainHeight(c2, -168), -168));

      this.radio.play([
        { delay: 250, speaker: 'SIROJ PO‘LATOV', text: '"Tarpeda, ikkala minorada uzoq masofali merganlar bor! O‘ngdagisini men olaman — chap qanotdan bos!"', dur: 4.8 },
        { delay: 5300, speaker: 'KAPITAN ALI', text: '"RPG raketalaridan ehtiyot bo‘ling — tosh panalardan sakrab yaqinlashing!"', dur: 4.2 },
      ]);
      return;
    }

    if (sector === 3) {
      const p2 = getCanyonCenterX(-196);
      if (!onFoot && this.player.pos.z > -182) {
        this.player.reset(new THREE.Vector3(p2, getTerrainHeight(p2, -196), -196), 0);
      }
      if (this.squad.members.length === 0) {
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }

      const c3 = getCanyonCenterX(-288);
      // Asosiy qal'ada dushman BTR-80 zirhli texnikasi + og'ir garnizon!
      this.vehicles.addBTR({ x: c3, z: -276, ry: Math.PI, faction: 'enemy', patrolDist: 8 });
      this.pickups.spawnDroppedWeapon({ weaponId: 'rpg', pos: new THREE.Vector3(c3 - 4.8, getTerrainHeight(c3 - 4.8, -266), -266), yaw: 0 });

      // Havodan Mi-24 zarba vertolyotimiz yordamga keladi
      this.helis.spawnOrbitingGunship({
        center: new THREE.Vector3(c3, getTerrainHeight(c3, -288), -288),
        radius: 44,
        altitude: 26,
        duration: 95,
      });

      this.spawner.spawnWave([
        { x: c3 - 5.5, z: -270, role: 'rpg' },
        { x: c3 + 5.5, z: -270, role: 'heavy' },
        { x: c3 - 6.0, z: -288, role: 'assault' },
        { x: c3 + 6.0, z: -288, role: 'assault' },
        { x: c3, z: -304, role: 'sniper' },
        { x: c3 - 2.5, z: -296, role: 'leader' },
        { x: c3 + 2.8, z: -298, role: 'heavy' },
      ]);

      this.hud.showToast('3-MARRA: YUQORI CHEGARA ISTEHKOMI');
      this.hud.setObjective('DUSHMAN BTR MASHINASI VA GARNIZONNI TOR-MOR ETING', this.extractPos);

      this.radio.play([
        { delay: 300, speaker: 'KAPITAN ALI', text: '"Markaziy hovlida dushman BTR-80 texnikasi turibdi! Tarpeda, RPG-7 yoki granata bilan zirhini yor!"', dur: 4.8 },
      ]);
    }
  }

  _checkSectorClear() {
    if (this.sector === 1 && this.spawner.remaining() === 0 && !this.routeOffered) {
      this.routeOffered = true;
      this.hud.setObjective('O‘NGDA NAVBATCHI RADIOSI YOKI CHAPDA OMBOR — BIRINI TANLANG', this.radioPost);
      for (const [pos, label] of [[this.radioPost, 'NAVBATCHIDAN TERRASA XABARINI OLISH'], [this.storePost, 'OMBORDAN ZAXIRA OLISH']]) {
        this.addInteractable({ pos, label, radius: 2.7, onUse: () => {
          if (pos === this.storePost) this.player.weapons.refillAllReserve();
          this.saveCheckpoint(2, { onFoot: true });
          this.startFromSector(2, { onFoot: true });
          if (pos === this.storePost) {
            this.hud.showToast('OMBORDAN O‘Q-DORI OLINDI');
          } else {
            this.hud.showRadio('NAVBATCHI', 'Terrasani ikkita minora orasidan taniysiz. Aloqa tiklandi.', 4);
          }
        } });
      }
      return;
    }

    if (this.sector === 2 && this.spawner.remaining() === 0) {
      sound.objectiveComplete();
      this.saveCheckpoint(3, { onFoot: true });
      this.startFromSector(3, { onFoot: true });
      return;
    }

    if (
      this.sector === 3 &&
      this.spawner.remaining() === 0 &&
      this.vehicles.aliveEnemyVehicles().length === 0 &&
      !this.rtbReady
    ) {
      this.rtbReady = true;
      sound.objectiveComplete();
      this.hud.showToast('CHEGARA POSTI TO‘LIQ XAVFSIZLANTIRILDI!');
      this.hud.setObjective('MAYOR AKROM ALOQASINI TINGLANG VA VERTOLYOTGA CHIQING [E]', this.extractPos);

      // Evakuatsiya Mi-8 vertolyoti kelib qo'nadi
      this.helis.spawnTroopDropMi8({
        approachFrom: new THREE.Vector3(this.extractPos.x - 60, this.extractPos.y + 32, -340),
        lzPos: this.extractPos,
        exitTo: new THREE.Vector3(this.extractPos.x + 60, this.extractPos.y + 38, -210),
        faction: 'ally',
      });

      this.radio.play([
        { delay: 300, speaker: 'KAPITAN ALI', text: '"Mayor Akrom, chegara posti to‘liq nazoratimizga o‘tdi. Dushman guruhi yo‘q qilindi."', dur: 4.5 },
        {
          delay: 5100,
          speaker: 'MAYOR AKROM (SHTAB)',
          text: '"Barakalla, OPER 707! Diqqat qiling — Chimyon tog‘larida yangi shubhali vaziyat yuzaga keldi. Zudlik bilan bazaga qayting!"',
          dur: 5.8,
        },
        { delay: 11200, speaker: 'SIROJ PO‘LATOV', text: '"Chimyon deysizmi? Sovuq qorli cho‘qqilar bizni kutyapti, Tarpeda. Ketdik!"', dur: 4.4 },
      ]);

      this.addInteractable({
        pos: this.extractPos,
        radius: 6.5,
        label: 'EVAKUATSIYA VERTOLYOTIDA BAZAGA QAYTISH',
        onUse: () => {
          this.completeMission(0.8, 'KEYINGI MANZIL', 'CHIMYON QORLI TOG‘LARI');
        },
      });

    }
  }
}
