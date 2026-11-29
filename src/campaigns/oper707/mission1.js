import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, getCanyonCenterX } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import { sound } from '../../audio/sound.js';

/**
 * OPER 707 — 1-QISM: "SARIOSIYO: QONLI SARHAD" (ID: 101)
 * Taxminan 50 nafar qurolli jangari guruhi chegara darasidan yorib kirgan.
 * 4 bosqich: 1) Chegara razvedkasi · 2) Kuzatuv postlarini himoya qilish ·
 *            3) Tungi dara pistirmasidan chiqish · 4) Balandlik redutini qaytarib olish.
 */
export class Oper707Mission1 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 101,
      partNum: 1,
      title: 'Sariosiyo: Qonli Sarhad',
      includeAliInSquad: true,
      deployCaption: '◈ SARIOSIYO CHEGARA DARASI · 04:20 — OPER 707 TUSHIRILMOQDA...',
      briefingLines: [
        'OPER 707 — 1-QISM: "SARIOSIYO: QONLI SARHAD"',
        'Hudud: Janubiy tog\' sarhadi · Vaqt: 04:20 · Dushman kuchi: ~50 nafar jangari',
        'Komandir: Mayor Akrom · Guruh: Kapitan Ali, Tarpeda, Siroj Po\'latov',
        'Vazifa: Razvedka o\'tkazing, postlarni saqlab qoling va chegara balandligini ozod eting.',
      ],
      briefingDialogues: [
        { speaker: 'MAYOR AKROM (SHTAB)', text: 'OPER 707, diqqat! Chegara darasiga 50 ga yaqin qurolli guruh yashirincha suqilib kirdi.', dur: 5.2 },
        { speaker: 'KAPITAN ALI', text: 'Tushunarli, o\'rtoq Mayor! Tarpeda oldingi razvedkada, Siroj PKM bilan qanotni yopadi.', dur: 4.8 },
        { speaker: "SIROJ PO'LATOV", text: 'Tarpeda, do\'stim, yana birga jangga kiryapmiz! Orqangdan o\'zim qarayman, xavotir olma.', dur: 4.8 },
      ],
    });

    setActiveTerrain({
      minZ: -365,
      maxZ: 26,
      freeBounds: null,
      centerX(z) {
        return Math.sin(z * 0.026) * 6.8 + Math.cos(z * 0.055) * 2.4;
      },
      halfWidth(z) {
        if (z > -85) return 15.5;
        if (z > -205) return 13.5;
        if (z > -285) return 12.0;
        return 18.5;
      },
      height(x, z) {
        let h = 0;
        if (z < -245) {
          const t = Math.min(1, (-245 - z) / 95);
          h = t * t * (3 - 2 * t) * 14.5;
        } else if (z < -95) {
          h = Math.sin((-95 - z) * 0.03) * 2.2;
        }
        const bumps = Math.sin(x * 0.25 + z * 0.18) * 0.22 + Math.cos(x * 0.42 - z * 0.27) * 0.12;
        return h + bumps;
      },
    });

    this._buildEnvironment();
    this.flareLit = false;
    this.stageTargetKills = 0;
  }

  _buildEnvironment() {
    // 1-QISM: Tog' dovoni — yorqin, tiniq tonggi kunduzgi yorug'lik
    this.scene.background = new THREE.Color(0x8cb8dc);
    this.scene.fog = new THREE.FogExp2(0xa4c6e0, 0.0046);

    const hemi = new THREE.HemisphereLight(0xdceeff, 0x3b4439, 1.4);
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.65);
    sun.position.set(52, 86, 36);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -95; sc.right = 95; sc.top = 95; sc.bottom = -95; sc.near = 5; sc.far = 260;
    this.root.add(hemi, sun);

    this.map = createMapHelpers(this.root, this.colliders, {
      rockColor: 0x4f5866,
      cliffColor: 0x39424f,
      leafColor: 0x1e3b27,
    });
    this.barrels = this.map.barrels;

    this.map.buildTerrainMesh({
      width: 120,
      length: 410,
      zCenter: -175,
      segX: 88,
      segZ: 280,
      groundColor: 0x454d44,
      cliffRise: 2.5,
    });
    this.map.buildCanyonCliffs(24, -360, 7.5);

    // 1-Kuzatuv posti (z = -82) va 2-Kuzatuv posti (z = -155)
    for (const pz of [-82, -155]) {
      const cx = getCanyonCenterX(pz);
      this.map.addWatchtower(cx - 6.5, pz - 4, 5.2);
      this.map.addSandbagWall(cx - 2.8, pz + 3.5, 4.2, 0.08);
      this.map.addSandbagWall(cx + 3.6, pz + 2.5, 4.2, -0.10);
      this.map.addCrate(cx + 5.2, pz - 2.0, 1.4, 1.2, 1.4, 0.2);
      this.map.addBarrel(cx - 4.2, pz + 1.2);
      this.map.addCampfire(cx + 1.5, pz - 3.2, 14);
      this.ammoCrates.addCrate(cx + 2.4, pz - 1.2);
    }

    // Dara pistirma toshlari, beton barrikadalar, yonayotgan harbiy texnika qoldiqlari va archalar
    this.smokeEmitters = [];
    for (let z = -20; z >= -340; z -= 16) {
      const cx = getCanyonCenterX(z);
      this.map.addBoulder(cx + ((z % 32 === 0) ? -5.2 : 5.4), z, 1.9, 1.5, 1.8);
      this.map.addTree(cx - 9.5, z - 4, 1.05);
      this.map.addTree(cx + 9.8, z + 3, 0.95);
    }

    // Modern Warfare uslubidagi jangovar muhit: yonayotgan konvoy qoldiqlari va beton barrikadalar
    const charredMat = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.88, metalness: 0.45 });
    const barrierMat = new THREE.MeshStandardMaterial({ color: 0x7b8086, roughness: 0.92, metalness: 0.06 });
    for (const [wz, side] of [[-44, -1], [-118, 1], [-212, -1], [-286, 1]]) {
      const wx = getCanyonCenterX(wz) + side * 4.4;
      const wy = getTerrainHeight(wx, wz);
      const wreck = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.25, 5.2), charredMat);
      body.position.y = 0.72;
      body.castShadow = body.receiveShadow = true;
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.95, 1.8), charredMat);
      cab.position.set(0, 1.48, -1.35);
      wreck.add(body, cab);
      wreck.position.set(wx, wy, wz);
      wreck.rotation.y = side * 0.42;
      wreck.rotation.z = side * 0.09;
      this.root.add(wreck);

      // Faqat eng yaqin konvoy qoldig'ida real-time PointLight ishlatamiz (ortiqcha fragment yuklamasiz!)
      let fireLight = null;
      if (wz === -44 || wz === -212) {
        fireLight = new THREE.PointLight(0xff6b22, 8.5, 15);
        fireLight.position.set(wx, wy + 1.8, wz);
        this.root.add(fireLight);
      }
      this.smokeEmitters.push({ pos: new THREE.Vector3(wx, wy + 1.5, wz), light: fireLight, acc: Math.random() * 0.2 });

      // Beton Jersey barrikadasi (taktik pana — fizika tizimiga 100% mos minx/maxx)
      const bx = getCanyonCenterX(wz + 8) - side * 2.6;
      const by = getTerrainHeight(bx, wz + 8);
      const barrier = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.15, 0.65), barrierMat);
      barrier.position.set(bx, by + 0.58, wz + 8);
      barrier.rotation.y = side * 0.18;
      barrier.castShadow = barrier.receiveShadow = true;
      this.root.add(barrier);
      this.colliders.push({
        minx: bx - 1.7, maxx: bx + 1.7,
        miny: by, maxy: by + 1.2,
        minz: wz + 7.5, maxz: wz + 8.5,
        tag: 'concrete',
        broken: false,
      });
    }
    this.ammoCrates.addCrate(getCanyonCenterX(-232) - 2.2, -232);

    // 4-bosqich: Balandlikdagi Chegara Reduti (z = -332)
    const rx = getCanyonCenterX(-332);
    this.map.addBunker(rx, -334);
    this.map.addWatchtower(rx + 8.5, -326, 5.6);
    this.map.addSandbagWall(rx - 5.2, -316, 4.6, 0.15);
    this.map.addSandbagWall(rx + 4.8, -316, 4.6, -0.15);
    this.map.addBarrel(rx - 3.5, -322);
    this.map.addBarrel(rx + 3.8, -324);
    this.map.addCampfire(rx, -325, 16);
    this.ammoCrates.addCrate(rx - 2.2, -328);

    // Signal mayoq nuqtasi
    const ry = getTerrainHeight(rx, -333);
    const flareStand = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.1, 10), this.map.mats.steel);
    flareStand.position.set(rx, ry + 0.55, -333);
    this.flareBulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    this.flareBulb.position.set(rx, ry + 1.18, -333);
    this.flareBulb.visible = false;
    this.root.add(flareStand, this.flareBulb);
    this.redoubtPos = new THREE.Vector3(rx, ry, -333);
  }

  _spawnStageWave(zFrom, zTo, count, roles = ['rifle', 'rusher', 'rifle', 'heavy']) {
    const defs = [];
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) : 0.5;
      const z = zFrom + (zTo - zFrom) * t + (Math.random() - 0.5) * 6;
      const cx = getCanyonCenterX(z);
      const x = cx + (i % 2 === 0 ? -1 : 1) * (2.5 + (i % 4) * 2.1);
      defs.push({
        x,
        z,
        role: roles[i % roles.length],
        patrolRadius: 6,
      });
    }
    this.spawner.spawnWave(defs);
  }

  _onEnterSector(sector) {
    this.interactables = [];

    if (sector === 1) {
      const sx = getCanyonCenterX(18);
      this.player.reset(new THREE.Vector3(sx, getTerrainHeight(sx, 18), 18), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      this._spawnStageWave(-24, -76, 12, ['rifle', 'rifle', 'rusher', 'sniper']);
      this.hud.setObjective('1-BOSQICH: DARA BO\'YLAB RAZVEDKA QILING VA 1-KUZATUV POSTIGA YETING');
      this.hud.setWaveCounter(`DUSHMAN: ${this.spawner.remaining()}`);
      this.radio.play([
        { speaker: 'KAPITAN ALI', text: 'OPER 707, jimgina va aniq harakat qilamiz. Oldinda dushmanning ilg\'or razvedka guruhi bor.', dur: 4.8 },
        { speaker: "SIROJ PO'LATOV", text: 'Tarpeda, esingdami o\'tgan safar kim ko\'p nishon urgandi? Bugun hisobni tenglashtiramiz, oshna!', dur: 4.8 },
        { speaker: 'TARPEDA', text: 'Gapni kamaytir, Po\'latov. Chap qoyada harakat bor — ko\'zingni uzma.', dur: 4.3 },
      ]);
    } else if (sector === 2) {
      const sx = getCanyonCenterX(-78);
      if (this.player.pos.z > -60) {
        this.player.pos.set(sx, getTerrainHeight(sx, -78), -78);
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }
      this._spawnStageWave(-105, -168, 14, ['rusher', 'rifle', 'heavy', 'rifle', 'rpg']);
      this.hud.setObjective('2-BOSQICH: KUZATUV POSTLARINI DUSHMAN HUJUMIDAN HIMOYA QILING');
      this.hud.setWaveCounter(`HUJUM TO'LQINI: ${this.spawner.remaining()}`);
      this.radio.play([
        { speaker: 'MAYOR AKROM (SHTAB)', text: 'Tarpeda, Ali! Ikkinchi kuzatuv posti tomondan yirik guruh yaqinlashmoqda. Chiziqni ushlab turing!', dur: 5.0 },
        { speaker: "SIROJ PO'LATOV", text: 'PKM qizib oldi! Qani, yaqinroq kelaveringlar, OPER 707 shu yerda!', dur: 4.5 },
      ]);
    } else if (sector === 3) {
      const sx = getCanyonCenterX(-160);
      if (this.player.pos.z > -140) {
        this.player.pos.set(sx, getTerrainHeight(sx, -160), -160);
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }
      this._spawnStageWave(-192, -258, 14, ['sniper', 'rusher', 'rpg', 'rifle', 'heavy']);
      this.hud.setObjective('3-BOSQICH: TOR DARADAGI PISTIRMADAN YORIB CHIQING');
      this.hud.setWaveCounter(`PISTIRMA: ${this.spawner.remaining()}`);
      sound.explosion(new THREE.Vector3(sx + 4, getTerrainHeight(sx, -182), -182));
      this.particles.spawnExplosion(new THREE.Vector3(sx + 4, getTerrainHeight(sx, -182) + 0.5, -182), 1.4);
      this.player.addShake(0.65);
      this.radio.play([
        { speaker: 'KAPITAN ALI', text: 'DIQQAT, PISTIRMA! Ikki qoyadan snayper va granatomyotchilar o\'t ochmoqda! Toshlar ortiga o\'ting!', dur: 4.9 },
        { speaker: "SIROJ PO'LATOV", text: 'Tarpeda, chap qanotdagi RPG o\'qchisini SVD bilan ol, men pastdagilarni bosib turaman!', dur: 4.6 },
      ]);
    } else if (sector === 4) {
      const sx = getCanyonCenterX(-262);
      if (this.player.pos.z > -245) {
        this.player.pos.set(sx, getTerrainHeight(sx, -262), -262);
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }
      this._spawnStageWave(-288, -338, 12, ['heavy', 'sniper', 'rpg', 'rifle', 'rusher']);
      this.hud.setObjective('4-BOSQICH: CHEGARA BALANDLIGIDAGI REDUTNI QAYTARIB OLING');
      this.hud.setWaveCounter(`REDUT MUDOFAASI: ${this.spawner.remaining()}`);
      this.radio.play([
        { speaker: 'MAYOR AKROM (SHTAB)', text: 'Yigitlar, oxirgi marra — balandlikdagi chegara reduti! Uni qaytarib olsak, dara to\'liq yopiladi.', dur: 5.0 },
        { speaker: 'TARPEDA', text: 'Ali, Siroj — shturmga tayyorlaning. Balandlikni tozalab, yashil signal yoqamiz!', dur: 4.5 },
      ]);
    }
  }

  _onUpdate(dt, time) {
    if (!this.smokeEmitters || !this.particles) return;
    for (const em of this.smokeEmitters) {
      if (em.light) {
        em.light.intensity = 7.5 + Math.sin(time * 13 + em.pos.z) * 2.4 + Math.cos(time * 23) * 1.1;
      }
      em.acc -= dt;
      if (em.acc <= 0) {
        em.acc = 0.14;
        if (this.player.pos.distanceToSquared(em.pos) < 120 * 120) {
          this.particles.spawnOne({
            pos: new THREE.Vector3(
              em.pos.x + (Math.random() - 0.5) * 1.2,
              em.pos.y + Math.random() * 0.4,
              em.pos.z + (Math.random() - 0.5) * 1.2
            ),
            vel: new THREE.Vector3((Math.random() - 0.5) * 0.7, 2.2 + Math.random() * 1.4, (Math.random() - 0.5) * 0.7),
            life: 2.4 + Math.random() * 1.2,
            size: 0.75 + Math.random() * 0.65,
            grow: 1.4,
            grav: -0.35,
            color: 0x22252a,
          });
        }
      }
    }
  }

  _checkSectorClear() {
    const rem = this.spawner.remaining();
    if (rem > 0) {
      this.hud.setWaveCounter(`DUSHMAN: ${rem}`);
      return;
    }
    this.hud.setWaveCounter(null);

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
    } else if (this.sector === 4 && !this.flareLit) {
      this.hud.setObjective('REDUT MARKAZIDAGI SIGNAL MAYOG\'INI YOQING [E]');
      this.addInteractable({
        pos: this.redoubtPos,
        radius: 3.8,
        label: 'CHEGARA SIGNAL MAYOG\'INI YOQISH',
        onUse: () => {
          this.flareLit = true;
          this.flareBulb.visible = true;
          sound.objectiveComplete();
          this.hud.setObjective('1-QISM YAKUNLANDI — CHEGARA BALANDLIGI OZOD ETILDI!');
          this.radio.play([
            { speaker: "SIROJ PO'LATOV", text: 'Ellikta jangarini to\'xtatdik-a, Tarpeda! Sening yoningda jang qilish baribir boshqacha!', dur: 4.8 },
            { speaker: 'MAYOR AKROM (SHTAB)', text: 'Barakalla, OPER 707! Ammo xursand bo\'lishga erta — qo\'shni harbiy bazadan SOS signali kelmoqda!', dur: 5.2 },
          ]);
          this.completeMission(6.5, 'CHEGARA AMALIYOTI', '~50 JANGARI ZARARSIZLANTIRILDI');
        },
      });
    }
  }
}
