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
 * OPER 707 — 9-QISM: "O'G'IRLANGAN QO'MONDON" (ID: 109)
 * Kapitan Ali shahar markaziy shifoxonasidan o'g'irlab ketilgan!
 * 4 bosqich: 1) Mayor Akrom buyrug'i bilan tezkor qurollanish [E] va shifoxonaga kirish ·
 *            2) Shifoxonani tozalash va kuzatuv terminalidan [E] izni topish ·
 *            3) Tungi shahar ko'chalarida qidiruv va pistirmani yorish ·
 *            4) Dushman aloqa punktini egallab Maxfiy Bunker koordinatalarini [E] qo'lga kiritish!
 */
export class Oper707Mission9 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 109,
      partNum: 9,
      title: "O'g'irlangan Qo'mondon",
      includeAliInSquad: false,
      deployCaption: '◈ SHAHAR MARKAZIY SHIFOXONASI · 23:15 — QIDIRUV-QUTQARUV REYDI...',
      briefingLines: [
        'OPER 707 — 9-QISM: "O\'G\'IRLANGAN QO\'MONDON"',
        'Vaziyat: Kapitan Ali shahar shifoxonasidan maxsus qurollangan guruh tomonidan olib qochilgan',
        'Ishtirokchilar: Tarpeda va Siroj Po\'latov · Boshqaruv: Mayor Akrom',
        'Vazifa: Shifoxonadagi izlarni tekshiring, tungi shaharni tintuv qiling va Maxfiy Bunker joyini toping!',
      ],
      briefingDialogues: [
        { speaker: 'MAYOR AKROM (SHTAB)', text: 'OPER 707, har bir daqiqa g\'animat! Kapitan Alini shahar chekkasidan tog\'ga olib chiqib ketishmoqchi. Avval shifoxonadagi izlarni tekshiring!', dur: 5.4 },
        { speaker: "SIROJ PO'LATOV", text: 'Tarpeda, Ali bizni necha marta o\'limdan olib chiqqan... Bugun uxlamaymiz ham, chekinmaymiz ham — komandirni qaytaramiz!', dur: 5.2 },
        { speaker: 'TARPEDA', text: 'So\'z beraman, Siroj. Alining bir tola sochiga zarar yetsa, ularga yer yuzi torlik qiladi.', dur: 4.6 },
      ],
    });

    setActiveTerrain({
      minZ: -255,
      maxZ: 28,
      freeBounds: { minX: -36, maxX: 36, minZ: -248, maxZ: 25 },
      centerX: () => 0,
      halfWidth: () => 36,
      height: () => 0,
    });

    this._buildEnvironment();
    this.gearedUp = false;
    this.hospitalChecked = false;
    this.coordsFound = false;
  }

  _buildEnvironment() {
    // 9-QISM: Tungi maxsus reyd — yuqori kontrastli oydin taktik tun (siluetlar aniq)
    this.scene.background = new THREE.Color(0x16243d);
    this.scene.fog = new THREE.FogExp2(0x1e3150, 0.0064);

    const hemi = new THREE.HemisphereLight(0x82a8dc, 0x202836, 1.25);
    const moon = new THREE.DirectionalLight(0xb2d2ff, 1.85);
    moon.position.set(35, 72, 24);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    const sc = moon.shadow.camera;
    sc.left = -80; sc.right = 80; sc.top = 80; sc.bottom = -80; sc.near = 4; sc.far = 250;
    this.root.add(hemi, moon);

    this.map = createMapHelpers(this.root, this.colliders);
    this.barrels = this.map.barrels;

    const cityFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 300),
      new THREE.MeshStandardMaterial({ color: 0x232933, roughness: 0.92 })
    );
    cityFloor.rotation.x = -Math.PI / 2;
    cityFloor.position.set(0, 0, -112);
    cityFloor.receiveShadow = true;
    this.root.add(cityFloor);

    buildUrbanBoulevard(this.root, this.colliders, { zStart: 28, zEnd: -242, roadWidth: 14 });

    // Boshlanishda OPER 707 zirhli mikroavtobusi (qurollanish nuqtasi z = 14)
    addUrbanVehicle(this.root, this.colliders, -4.2, 14, 0.12, 'van');
    this.gearPos = new THREE.Vector3(-2.6, 0, 14);

    // SHAHAR MARKAZIY SHIFOXONASI QABUL KORPUSI (x = 0, z = -54, ichiga kiriladigan!)
    const hospMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.72 });
    const addHWall = (x, y, z, w, h, d) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hospMat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      this.root.add(m);
      this.colliders.push(makeBoxCollider(x, y, z, w, h, d, 'rock'));
    };
    // Old va orqa eshiklari ochiq korpus (ko'cha bo'ylab z = -42 dan -66 gacha o'tiladi!)
    addHWall(-7.2, 2.2, -42, 7.6, 4.4, 0.6);
    addHWall(7.2, 2.2, -42, 7.6, 4.4, 0.6);
    addHWall(-7.2, 2.2, -66, 7.6, 4.4, 0.6);
    addHWall(7.2, 2.2, -66, 7.6, 4.4, 0.6);
    addHWall(-11.0, 2.2, -54, 0.6, 4.4, 24.6);
    addHWall(11.0, 2.2, -54, 0.6, 4.4, 24.6);
    addHWall(0, 4.6, -54, 22.6, 0.5, 25.0);

    const hospLight = new THREE.PointLight(0x93c5fd, 8, 18);
    hospLight.position.set(0, 3.8, -54);
    this.root.add(hospLight);

    // Shifoxona ichida ag'darilgan gurney va Kuzatuv Terminali (x = 7.5, z = -56)
    const term = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 0.8), this.map.mats.steel);
    term.position.set(7.5, 0.6, -56);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    scr.position.set(6.78, 0.95, -56);
    scr.rotation.y = -Math.PI / 2;
    this.root.add(term, scr);
    this.colliders.push(makeBoxCollider(7.5, 0.6, -56, 1.4, 1.2, 0.8, 'metal'));
    this.terminalPos = new THREE.Vector3(6.2, 0, -56);

    // Shahar binolari, tez yordam mashinalari va dushman shtabi (z = -224)
    addUrbanVehicle(this.root, this.colliders, 5.2, -26, -0.35, 'ambulance');
    addUrbanVehicle(this.root, this.colliders, -5.5, -30, 0.25, 'ambulance');
    addUrbanVehicle(this.root, this.colliders, -4.5, -96, 0.30, 'police');
    addUrbanVehicle(this.root, this.colliders, 4.8, -138, -0.28, 'sedan');
    addUrbanVehicle(this.root, this.colliders, -5.0, -178, 0.42, 'van');

    for (let z = -12; z >= -220; z -= 32) {
      addCityBlockBuilding(this.root, this.colliders, -24, z, 15, 16, 20, 0x374151);
      addCityBlockBuilding(this.root, this.colliders, 24, z, 15, 17, 20, 0x475569);
    }

    this.map.addBunker(0, -226);
    this.map.addSandbagWall(-6, -212, 4.2, 0);
    this.map.addSandbagWall(6, -212, 4.2, 0);
    this.ammoCrates.addCrate(-5, -82);
    this.ammoCrates.addCrate(5, -168);
    this.map.addBarrel(-6, -120);
    this.map.addBarrel(6, -195);

    // Dushman komandirlik stoli va Maxfiy Bunker xaritasi (z = -226)
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.0, 1.0), this.map.mats.wood);
    desk.position.set(0, 0.5, -226);
    const laptop = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.32, 0.4), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    laptop.position.set(0, 1.15, -226);
    this.root.add(desk, laptop);
    this.intelPos = new THREE.Vector3(0, 0, -225);
  }

  _onEnterSector(sector) {
    this.interactables = [];
    this.vehicles.clear();

    if (sector === 1) {
      this.gearedUp = false;
      this.player.reset(new THREE.Vector3(0, 0, 20), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: false });
      this.hud.setObjective('1-BOSQICH: TEZKOR FURGON YONIDA QUROLLANING [E] VA SHIFOXONAGA KIRING');
      this.addInteractable({
        pos: this.gearPos,
        radius: 3.8,
        label: 'TO\'LIQ JANGOVAR ZAXIRANI OLISH VA REYDNI BOSHLASH',
        onUse: () => {
          this.gearedUp = true;
          this.player.weapons.refillAllReserve();
          this.player.grenades.count = Math.max(this.player.grenades.count, 4);
          sound.ammoResupply();
          this.spawner.spawnWave([
            { x: -4.5, z: -18, role: 'cqb' },   { x: 4.5, z: -22, role: 'rifle' },
            { x: -3.5, z: -34, role: 'rusher' },{ x: 3.8, z: -36, role: 'cqb' },
            { x: -5.5, z: -48, role: 'cqb' },   { x: 5.2, z: -52, role: 'heavy' },
            { x: -3.0, z: -60, role: 'cqb' },   { x: 3.5, z: -62, role: 'rifle' },
          ]);
          this.hud.setObjective('SHIFOXONA QABUL BO\'LIMIDAGI IZ YO\'QOTUVCHI GURUHNI YO\'Q QILING!');
          this.hud.setWaveCounter(`SHIFOXONA GURUHI: ${this.spawner.remaining()}`);
        },
      });
      this.radio.play([
        { speaker: 'MAYOR AKROM (SHTAB)', text: 'Furgondan to\'liq o\'q-dorini oling! Dushman shifoxona kameralari va guvohlarni yo\'q qilish uchun orqa guruh qoldirgan!', dur: 5.2 },
      ]);
    } else if (sector === 2) {
      this.hospitalChecked = false;
      this.hud.setObjective('2-BOSQICH: SHIFOXONA ICHIDAGI XAVFSIZLIK TERMINALINI TEKSHIRING [E] (X=7, Z=-56)');
      this.addInteractable({
        pos: this.terminalPos,
        radius: 3.6,
        label: 'KUZATUV KAMERASI VA YO\'NALISHNI YUKLAB OLISH',
        onUse: () => {
          this.hospitalChecked = true;
          sound.objectiveComplete();
          this.saveCheckpoint(3);
          this.sector = 3;
          this._onEnterSector(3);
        },
      });
      this.radio.play([
        { speaker: "SIROJ PO'LATOV", text: 'Shifoxona ichi toza, lekin Kapitan Alining palatasi bo\'m-bo\'sh... Tarpeda, o\'ng devordagi xavfsizlik terminalini ko\'r-chi!', dur: 5.0 },
      ]);
    } else if (sector === 3) {
      if (this.player.pos.z > -58) {
        this.player.pos.set(0, 0, -68);
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: false });
      }
      this.vehicles.addBTR({
        x: 0, z: -156, ry: 0, faction: 'enemy',
        waypoints: [new THREE.Vector3(-4, 0, -144), new THREE.Vector3(4, 0, -144)],
      });
      this.spawner.spawnWave([
        { x: -5, z: -92, role: 'rifle' },    { x: 5, z: -96, role: 'rusher' },
        { x: -7, z: -112, role: 'sniper' },  { x: 7, z: -116, role: 'heavy' },
        { x: -4, z: -130, role: 'rpg' },     { x: 5, z: -134, role: 'cqb' },
        { x: -6, z: -150, role: 'rusher' },  { x: 6, z: -152, role: 'rifle' },
        { x: -5, z: -165, role: 'rifle' },   { x: 5, z: -168, role: 'heavy' },
      ]);
      this.hud.setObjective('3-BOSQICH: QORA FURGON IZIDAN TUNGI KO\'CHALAR VA PISTIRMANI YORIB O\'TING!');
      this.hud.setWaveCounter(`TUNGI PISTIRMA: ${this.spawner.remaining() + 1}`);
      this.radio.play([
        { speaker: 'TARPEDA', text: 'Shtab! Kamerada ko\'rindi — Alini zirhli qora furgonda sanoat zonasi tomon olib ketishgan! Izidan ketyapmiz!', dur: 5.0 },
        { speaker: "SIROJ PO'LATOV", text: 'Tarpeda... Ali tirik-a, nima deb o\'ylaysan? U bizning akamizdek bo\'lib qolgan, uni qutqarmasak o\'zimni kechirmayman.', dur: 5.2 },
      ]);
    } else if (sector === 4) {
      this.coordsFound = false;
      this.spawner.spawnWave([
        { x: -8, z: -192, role: 'rusher' },  { x: 8, z: -194, role: 'rpg' },
        { x: -6, z: -206, role: 'heavy' },   { x: 6, z: -206, role: 'sniper' },
        { x: -10, z: -216, role: 'cqb' },    { x: 10, z: -216, role: 'cqb' },
        { x: -3, z: -224, role: 'heavy' },   { x: 3, z: -224, role: 'rifle' },
      ]);
      this.hud.setObjective('4-BOSQICH: DUSHMAN SHTAB PUNKTINI EGALLAB MAXFIY BUNKER KOORDINATALARINI OLING!');
      this.hud.setWaveCounter(`ALOQA PUNKTI: ${this.spawner.remaining()}`);
      this.radio.play([
        { speaker: 'MAYOR AKROM (SHTAB)', text: 'Oldindagi bunkerdan tog\'ga shifrlangan signal uzatilmoqda! Ichidagi noutbukni qo\'lga kiriting!', dur: 4.9 },
      ]);
    }
  }

  _checkSectorClear() {
    if (this.sector === 1 && this.gearedUp) {
      const rem = this.spawner.remaining();
      this.hud.setWaveCounter(rem > 0 ? `SHIFOXONA GURUHI: ${rem}` : null);
      if (rem === 0) {
        this.saveCheckpoint(2);
        this.sector = 2;
        this._onEnterSector(2);
      }
    } else if (this.sector === 3) {
      const rem = this.spawner.remaining() + this.vehicles.aliveEnemyVehicles().length;
      this.hud.setWaveCounter(rem > 0 ? `TUNGI PISTIRMA: ${rem}` : null);
      if (rem === 0) {
        this.saveCheckpoint(4);
        this.sector = 4;
        this._onEnterSector(4);
      }
    } else if (this.sector === 4) {
      const rem = this.spawner.remaining();
      this.hud.setWaveCounter(rem > 0 ? `ALOQA PUNKTI: ${rem}` : null);
      if (rem === 0 && !this.coordsFound) {
        this.hud.setObjective('BUNKER ICHIDAGI SHIFRLANGAN NOUTBUKDAN KOORDINATALARNI OLING [E]');
        this.addInteractable({
          pos: this.intelPos,
          radius: 3.6,
          label: 'MAXFIY BUNKER KOORDINATALARINI YUKLAB OLISH',
          onUse: () => {
            this.coordsFound = true;
            sound.objectiveComplete();
            this.hud.setObjective('9-QISM BAJARILDI — MAXFIY YER OSTI BUNKERI ANIQLANDI!');
            this.radio.play([
              { speaker: 'TARPEDA', text: 'O\'rtoq Mayor! Koordinatalar qo\'limizda — ular Kapitan Alini Qoratog\' ostidagi yirik yer osti bunkerida saqlashmoqda!', dur: 5.2 },
              { speaker: "SIROJ PO'LATOV", text: 'Tayyor tur, Kapitan Ali! OPER 707 kelmoqda — u bunkerni ularning boshiga qulatamiz!', dur: 4.8 },
            ]);
            this.completeMission(7.0, 'RAZVEDKA MA\'LUMOTI', 'MAXFIY YER OSTI BUNKERI KOORDINATASI TOPILDI');
          },
        });
      }
    }
  }
}
