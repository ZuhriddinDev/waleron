import * as THREE from 'three';
import { setActiveTerrain, getTerrainHeight, getCanyonCenterX } from '../../engine/physics.js';
import { createMapHelpers } from '../../level/mapBuilder.js';
import { Oper707MissionBase } from './shared/oper707Shared.js';
import {
  createStoryCharacter3D,
  buildBarracksAndCommandHQ,
  buildMi8InteriorCabin,
} from './shared/worldKit.js';
import { buildMi8TransportMesh } from '../../entities/helicopter.js';
import { updateSoldierAnimation } from '../../entities/characterRig.js';
import { sound } from '../../audio/sound.js';

/**
 * WALERON — 1-BOB: "NOMA’LUM ASKAR" (ID: oper707_01)
 *  1) Sokin harbiy kazarmada uyg‘onish -> Siroj Po‘latov suhbati -> Mayor Akrom shtabida brifing
 *     (2000-yil tajribaviy razvedka droni ma’lumotlari + Kapitan Ali bilan tanishuv)
 *  2) Mi-8 vertolyotiga chiqish -> Salon ichidagi parvoz -> Arqonda (fast-rope) chegara darasiga tushish
 *  3) Sokin razvedka -> Kutilmagan RPG portlashi bilan jang boshlanishi -> Chegara postini tozalash va razvedka hujjatini olish [E].
 */
export class Oper707Mission1 extends Oper707MissionBase {
  constructor(ctx) {
    super(ctx, {
      id: 'oper707_01',
      partNum: 1,
      title: 'Noma’lum askar',
      loadoutType: 'oper707',
      includeAliInSquad: true,
      deployCaption: '◈ 1-BOB: NOMA’LUM ASKAR · HARBIY KAZARMA...',
      briefingLines: [
        '1-BOB: NOMA’LUM ASKAR',
        'Hudud: Harbiy baza kazarmasi va janubiy chegara posti · Yoz 2000',
        'Qo‘mondon: Mayor Akrom · Guruh: Kapitan Ali, Tarpeda, Siroj Po‘latov',
        'Vazifa: Shtabda topshiriq oling, vertolyotda chegaraga tushing va razvedka ma’lumotlarini qo‘lga kiriting.',
      ],
      briefingDialogues: [
        { speaker: 'SIROJ PO‘LATOV', text: '"Tarpeda, bizni oldinda ko‘p ishlar kutmoqda."', dur: 4.0 },
      ],
    });

    this.has3DBriefing = false; // Bevosita sokin kazarmada uyg'onish sahnasi bilan ochiladi!

    setActiveTerrain({
      minZ: -345,
      maxZ: 72,
      freeBounds: { minX: -36, maxX: 36, minZ: -340, maxZ: 68 },
      centerX(z) {
        if (z > 12) return 0; // Kazarma va vertolyot maydonchasi
        return Math.sin(z * 0.025) * 6.5;
      },
      halfWidth(z) {
        if (z > 12) return 32;
        if (z > -190) return 15;
        return 19;
      },
      height(x, z) {
        if (z > 12) return 0;
        let h = 0;
        if (z < -215) {
          const t = Math.min(1, (-215 - z) / 95);
          h = t * t * (3 - 2 * t) * 11.5;
        } else if (z < -60) {
          h = Math.sin((-60 - z) * 0.03) * 1.8;
        }
        return h + Math.sin(x * 0.22 + z * 0.16) * 0.18;
      },
    });

    this.wakeAnimTime = 0;
    this.wakeDone = false;
    this.briefingStarted = false;
    this.briefingDone = false;
    this.cabinFlightActive = false;
    this.cabinTime = 0;
    this.ambushTriggered = false;
    this.intelCollected = false;
    this.dustTimer = 0;
    this.dustPosition = new THREE.Vector3();
    this.dustWind = new THREE.Vector3(0.9, 0.12, -0.25);
    this.sirojMove = new THREE.Vector3();
    this.sirojBriefingPos = new THREE.Vector3(4.4, 0, 53.5);

    this._buildEnvironment();
  }

  _buildEnvironment() {
    this.scene.background = new THREE.Color(0xa6bac9);
    this.scene.fog = new THREE.FogExp2(0xa6bac9, 0.0048);

    const hemi = new THREE.HemisphereLight(0xa7c9e8, 0x5c4b40, 1.20);
    const sun = new THREE.DirectionalLight(0xffd5a4, 2.85);
    sun.position.set(82, 58, 42);
    sun.shadow.normalBias = 0.035;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -98; sc.right = 98; sc.top = 98; sc.bottom = -98; sc.near = 5; sc.far = 280;
    this.root.add(hemi, sun);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(270, 20, 12), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        horizon: { value: this.scene.fog.color },
        zenith: { value: new THREE.Color(0x436a90) },
        glow: { value: new THREE.Color(0xffbb79) },
        sunDirection: { value: sun.position.clone().normalize() },
      },
      vertexShader: `
        varying vec3 skyPoint;
        void main() {
          skyPoint = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position.z = gl_Position.w * 0.99999;
        }
      `,
      fragmentShader: `
        uniform vec3 horizon, zenith, glow, sunDirection;
        varying vec3 skyPoint;
        void main() {
          vec3 ray = normalize(skyPoint - cameraPosition);
          vec3 color = mix(horizon, zenith, smoothstep(0.0, 0.78, ray.y));
          color = mix(color, glow, 0.48 * pow(max(0.0, dot(ray, sunDirection)), 12.0));
          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    }));
    sky.frustumCulled = false;
    sky.renderOrder = -1;
    sky.onBeforeRender = (_renderer, _scene, camera) => {
      camera.getWorldPosition(sky.position);
      sky.updateMatrixWorld();
    };
    this.root.add(sky);

    this.map = createMapHelpers(this.root, this.colliders, {
      rockColor: 0x4f5866,
      cliffColor: 0x39424f,
      leafColor: 0x1e3b27,
    });
    this.barrels = this.map.barrels;

    this.map.buildTerrainMesh({
      width: 120,
      length: 435,
      zCenter: -135,
      segX: 88,
      segZ: 280,
      groundColor: 0x485145,
      cliffRise: 2.45,
    });
    this.map.buildCanyonCliffs(10, -340, 7.5);

    // 1. Sokin Kazarma + Mayor Akrom Shtabi (z = 52)
    this.hq = buildBarracksAndCommandHQ(this.root, this.colliders, 52);

    this.mayorActor = createStoryCharacter3D('mayor');
    this.mayorActor.position.copy(this.hq.mayorPos);
    this.mayorActor.rotation.y = 0; // Janubga (-Z emas, +Z.. stol oldidagi askarlarga qaraydi: Math.PI emas, z=55.6 dan z=51.5 ga -> -Z, rotation.y = 0!)
    this.root.add(this.mayorActor);

    this.aliHQActor = createStoryCharacter3D('ali');
    this.aliHQActor.position.copy(this.hq.aliPos);
    this.aliHQActor.rotation.y = 0.65;
    this.root.add(this.aliHQActor);

    this.sirojHQActor = createStoryCharacter3D('siroj');
    this.sirojHQActor.position.copy(this.hq.sirojBarracksPos);
    this.sirojHQActor.rotation.y = Math.PI / 2;
    this.root.add(this.sirojHQActor);

    // 2. Vertolyot maydonchasi (z = 26, x = 8) va Mi-8 Transport Vertolyoti + Salon Interyeri
    const padMat = new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.85 });
    const helipad = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.5, 0.14, 24), padMat);
    helipad.position.set(8, 0.07, 26);
    helipad.receiveShadow = true;
    this.root.add(helipad);

    this.parkedMi8 = buildMi8TransportMesh('ally');
    this.parkedMi8.position.set(8, 1.35, 26);
    this.root.add(this.parkedMi8);
    this.mi8BoardPos = new THREE.Vector3(8, 0, 31.5);

    this.cabinRig = buildMi8InteriorCabin(this.root);
    this.cabinRig.cabin.visible = false;

    // 3. Chegara Darasi va Chegara Posti (z = -40 .. -315)
    for (let z = -25; z >= -305; z -= 18) {
      const cx = getCanyonCenterX(z);
      this.map.addBoulder(cx + ((z % 36 === 0) ? -5.0 : 5.2), z, 1.9, 1.5, 1.8);
      this.map.addTree(cx - 9.8, z - 3, 1.05);
      this.map.addTree(cx + 9.8, z + 4, 0.98);
    }

    // Oldingi kuzatuv nuqtasi (z = -125 — uzoqdan RPG kelib uriladigan joy!)
    const ambCx = getCanyonCenterX(-125);
    this.ambushBlastPos = new THREE.Vector3(ambCx + 2.8, getTerrainHeight(ambCx + 2.8, -125) + 0.8, -125);
    this.map.addSandbagWall(ambCx - 3.0, -122, 4.2, 0.08);
    this.map.addSandbagWall(ambCx + 3.2, -126, 4.2, -0.08);
    this.map.addCrate(ambCx + 2.8, -125, 1.5, 1.2, 1.5, 0.2);
    this.ammoCrates.addCrate(ambCx - 2.2, -120);

    // O'rta marra (z = -198)
    const midCx = getCanyonCenterX(-198);
    this.map.addWatchtower(midCx - 6.5, -202, 5.2);
    this.map.addSandbagWall(midCx + 3.5, -195, 4.4, -0.1);
    this.map.addBarrel(midCx + 4.2, -198);
    this.ammoCrates.addCrate(midCx + 2.0, -194);

    // Asosiy Chegara Posti va Razvedka Shtabi (z = -286)
    const postCx = getCanyonCenterX(-286);
    const postY = getTerrainHeight(postCx, -286);
    this.map.addBunker(postCx, -288);
    this.map.addWatchtower(postCx + 8.2, -280, 5.5);
    this.map.addSandbagWall(postCx - 4.8, -272, 4.6, 0.14);
    this.map.addSandbagWall(postCx + 4.8, -272, 4.6, -0.14);
    this.map.addBarrel(postCx - 3.6, -278);
    this.ammoCrates.addCrate(postCx - 2.4, -282);

    // Bunker ichida dushman razvedka ma'lumotlari solingan portfel va xarita stoli
    const desk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.92, 1.1), this.map.mats.wood);
    desk.position.set(postCx, postY + 0.46, -289.2);
    const folder = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.34), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5 }));
    folder.position.set(postCx, postY + 0.96, -289.2);
    this.root.add(desk, folder);
    this.intelFolder = folder;
    this.intelPos = new THREE.Vector3(postCx, postY + 0.95, -289.2);

    const relayZ = -315;
    const relayX = getCanyonCenterX(relayZ) + 5;
    const relayY = getTerrainHeight(relayX, relayZ);
    this.relayPos = new THREE.Vector3(relayX, relayY, relayZ);
    const relay = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 1.22, 0.48),
      new THREE.MeshStandardMaterial({ color: 0x394349, metalness: 0.45, roughness: 0.58 }),
    );
    relay.position.set(relayX, relayY + 0.61, relayZ);
    relay.castShadow = true;
    relay.receiveShadow = true;
    this.relayLamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.13, 0.13, 0.04),
      new THREE.MeshBasicMaterial({ color: 0xff9a43 }),
    );
    this.relayLamp.position.set(relayX + 0.16, relayY + 1, relayZ + 0.25);
    this.root.add(relay, this.relayLamp);
  }

  _onEnterSector(sector) {
    this.interactables = [];

    if (sector === 1) {
      // 1-BOSQICH: Sokin kazarmada uyg'onish -> Siroj suhbati -> Mayor Akrom brifingi va Kapitan Ali!
      this.squad.dispose();
      this.mayorActor.visible = true;
      this.aliHQActor.visible = true;
      this.sirojHQActor.visible = true;
      this.parkedMi8.visible = true;
      this.cabinRig.cabin.visible = false;

      this.wakeAnimTime = 0;
      this.wakeDone = false;
      this.briefingStarted = false;
      this.briefingDone = false;

      this.player.reset(this.hq.bedWakePos, -Math.PI / 2);
      this.cutsceneCamera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 320);

      this.hud.showToast('1-BOB: NOMA’LUM ASKAR · HARBIY KAZARMA');
      this.hud.setObjective('SIROJ BILAN MAYOR AKROM SHTABIGA BORING', this.hq.briefSpotPos);

      this.radio.play([
        { delay: 900, speaker: 'SIROJ PO‘LATOV', text: '"Tarpeda, bizni oldinda ko‘p ishlar kutmoqda."', dur: 4.2 },
        { delay: 5500, speaker: 'SIROJ PO‘LATOV', text: '"Anjomlaring tayyor. Yur, Mayor Akrom bizni shtab xonasida kutyapti."', dur: 4.2 },
      ]);

      this.addInteractable({
        pos: this.hq.briefSpotPos,
        radius: 4.5,
        label: 'MAYOR AKROM BRIFINGINI TINGLASH',
        onUse: () => this._startAkromBriefing(),
      });
      return;
    }

    if (sector === 2) {
      // 2-BOSQICH: Mi-8 Vertolyoti Salonida Parvoz va Arqonda Tushish (Rope Insertion)!
      this.mayorActor.visible = false;
      this.aliHQActor.visible = false;
      this.sirojHQActor.visible = false;
      this.parkedMi8.visible = false;
      this.cabinRig.cabin.visible = true;

      this.cabinFlightActive = true;
      this.cabinTime = 0;
      this.rappelSoundPlayed = false;
      this.cutsceneCamera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.08, 380);

      this.hud.setObjective('MI-8 VERTOLYOTIDA PARVOZ — [SPACE] O‘TKAZIB YUBORISH');
      this.hud.showToast('OPER 707 CHEGARA HUDUDIGA UCHMOQDA...');

      this.radio.play([
        { delay: 500, speaker: 'SIROJ PO‘LATOV', text: '"Tog‘lar ustida tuman quyuqlashyapti... SVD optikasini shamolga moslab oldim."', dur: 4.4 },
        { delay: 5300, speaker: 'KAPITAN ALI', text: '"Mayor Akrom aloqada: dron tasvirida chegara postida harakat bor. Arqonlarni tayyorlang!"', dur: 4.8 },
        { delay: 10600, speaker: 'KAPITAN ALI', text: '"Manzilga keldik. Arqon bo‘ylab pastga — tushamiz!"', dur: 3.6 },
      ]);
      return;
    }

    if (sector === 3) {
      // 3-BOSQICH: Chegara darasiga tushish, razvedka va kutilmagan RPG zarbasi bilan jang boshlanishi!
      this.cabinRig.cabin.visible = false;
      this.cabinFlightActive = false;
      this.cutsceneCamera = null;
      this.ambushTriggered = false;

      const dropCx = getCanyonCenterX(-42);
      this.player.reset(new THREE.Vector3(dropCx, getTerrainHeight(dropCx, -42), -42), 0);
      this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true, onlyTwoStealth: true });

      // Havodan ketayotgan Mi-8 vertolyoti
      this.helis.spawnTroopDropMi8({
        approachFrom: new THREE.Vector3(dropCx, getTerrainHeight(dropCx, -42) + 8, -42),
        lzPos: new THREE.Vector3(dropCx, getTerrainHeight(dropCx, -42), -46),
        exitTo: new THREE.Vector3(dropCx + 45, 48, 35),
        faction: 'ally',
      });

      this.hud.showToast('CHEGARA HUDUDI · SOKIN RAZVEDKA');
      this.hud.setObjective('CHEGARA DARASINI EHTIYOTKORLIK BILAN TEKSHIRING', this.ambushBlastPos);

      this.radio.play([
        { delay: 500, speaker: 'KAPITAN ALI', text: '"OPER 707, shovqin chiqarmay daraga kiramiz. Siroj — yuqori qoyalarni kuzat, Tarpeda — men bilan oldinda."', dur: 5.0 },
      ]);
      return;
    }

    if (sector === 4) {
      // 4-BOSQICH: Asosiy Chegara Postini Tozalash va Muhim Ma'lumotlarni Qo'lga Kiritish [E]
      this.cabinRig.cabin.visible = false;
      this.cutsceneCamera = null;
      this.intelCollected = false;
      this._intelPromptAdded = false;
      this.relayLamp.material.color.setHex(0xff9a43);
      this.intelFolder.visible = true;

      const midCx = getCanyonCenterX(-195);
      if (this.player.pos.z > -165) {
        this.player.reset(new THREE.Vector3(midCx, getTerrainHeight(midCx, -195), -195), 0);
      }
      if (this.squad.members.length === 0) {
        this.squad.deploy(this.player.pos, { rosterType: 'oper707', includeAli: true });
      }
      this.squad.setStealthHoldFire(false);

      const postCx = getCanyonCenterX(-286);
      this.spawner.spawnWave([
        { x: postCx - 5.5, z: -236, role: 'assault' },
        { x: postCx + 5.2, z: -242, role: 'rpg' },
        { x: postCx - 7.0, z: -258, role: 'sniper' },
        { x: postCx + 3.5, z: -266, role: 'heavy' },
        { x: postCx - 3.2, z: -276, role: 'assault' },
        { x: postCx + 6.5, z: -280, role: 'sniper' },
        { x: postCx, z: -286, role: 'leader' },
        { x: postCx - 4.0, z: -292, role: 'assault' },
      ]);

      this.hud.showToast('ASOSIY CHEGARA POSTI SHTURMI');
      this.hud.setObjective('CHEGARA POSTIDAGI DUSHMANLARNI ZARARSIZLANTIRING', this.intelPos);

      this.radio.play([
        { delay: 300, speaker: 'KAPITAN ALI', text: '"Oldinda egallab olingan chegara posti! Bunkerni tozalab, ularning aloqa hujjatlarini olamiz!"', dur: 4.8 },
        { delay: 5400, speaker: 'SIROJ PO‘LATOV', text: '"Tarpeda, minoradagi snayperni men olaman — bunkerga yorib kir!"', dur: 4.2 },
      ]);
    }
  }

  _startAkromBriefing() {
    if (this.briefingStarted) return;
    this.briefingStarted = true;
    this.hud.setObjective('MAYOR AKROM VA KAPITAN ALI BILAN SUHBAT');

    this.radio.clear();
    this.radio.play([
      {
        delay: 200,
        speaker: 'MAYOR AKROM',
        text: '"Tajribaviy razvedka dronimiz olgan tasvirlarga qarang — chegara posti yaqinida jangarilar o‘rnashib olgan."',
        dur: 5.0,
      },
      {
        delay: 5500,
        speaker: 'MAYOR AKROM',
        text: '"Chegara hududidagi vaziyat tinch emas. Biz olgan ma’lumotlarga ko‘ra, jangarilar davlat chegarasini buzib o‘tgan. Sizlarning vazifangiz — hududni tekshirish, dushmanlarni zararsizlantirish va muhim ma’lumotlarni qo‘lga kiritish."',
        dur: 8.2,
      },
      {
        delay: 14100,
        speaker: 'MAYOR AKROM',
        text: '"Tanishing — dala komandiringiz Kapitan Ali. Amaliyotni maydonda u boshqaradi."',
        dur: 4.2,
      },
      {
        delay: 18600,
        speaker: 'KAPITAN ALI',
        text: '"Vazifa tayyormi?"',
        dur: 2.2,
      },
      {
        delay: 21100,
        speaker: 'TARPEDA',
        text: '"Ha, kapitan."',
        dur: 2.2,
      },
      {
        delay: 23600,
        speaker: 'KAPITAN ALI',
        text: '"Unda harakatga! Tashqaridagi Mi-8 vertolyotiga chiqing!"',
        dur: 3.6,
      },
    ]);

    const unlockHelipad = () => {
      if (this.briefingDone || this.sector !== 1) return;
      this.briefingDone = true;
      sound.objectiveComplete();
      this.hud.showToast('TASHQARIDAGI MI-8 VERTOLYOTIGA CHIQING!');
      this.hud.setObjective('VERTOLYOT MAYDONCHASIGA BORIB BORTGA CHIQING [E]', this.mi8BoardPos);

      this.addInteractable({
        pos: this.mi8BoardPos,
        radius: 5.5,
        label: 'MI-8 VERTOLYOTIGA CHIQISH',
        onUse: () => {
          this.saveCheckpoint(2);
          this.ui.playBlackFadeTransition(550, () => this.startFromSector(2), '◈ VERTOLYOT BORTIGA CHIQILDI...');
        },
      });
    };

    // O'yinchi xohlasa darhol vertolyotga ham chiqa oladi yoki brifing yakunida avtomatik ko'rsatiladi
    this.radio.after(6500, unlockHelipad);
  }

  _checkSectorClear() {
    if (this.sector === 3 && this.ambushTriggered && this.spawner.remaining() === 0) {
      sound.objectiveComplete();
      this.saveCheckpoint(4);
      this.startFromSector(4);
      return;
    }

    if (this.sector === 4 && this.spawner.remaining() === 0 && !this.intelCollected && !this._intelPromptAdded) {
      this._intelPromptAdded = true;
      sound.objectiveComplete();
      this.hud.showToast('HUDUD TOZALANDI — BUNKERDAGI MA’LUMOTLARNI OLING!');
      this.hud.setObjective('DUSHMAN POZITSIYASIDAN MUHIM MA’LUMOTLARNI QO‘LGA KIRITING [E]', this.intelPos);

      this.radio.play([
        { delay: 300, speaker: 'KAPITAN ALI', text: '"Chegara posti tozalandi! Tarpeda, bunker ichidagi dushman shtab hujjatlarini tekshir!"', dur: 4.5 },
      ]);

      this.addInteractable({
        pos: this.intelPos,
        radius: 4.2,
        label: 'DUSHMAN RAZVEDKA MA’LUMOTLARINI OLISH',
        onUse: () => {
          this.intelCollected = true;
          this.intelFolder.visible = false;
          sound.objectiveComplete();
          this.hud.showToast('MAXFIY XARITA VA ALOQA KODLARI QO‘LGA KIRITILDI!');
          this.hud.setObjective('XARITANI TOG‘DAGI ALOQA TERMINALIDAN YUBORING', this.relayPos);

          this.radio.play([
            { delay: 250, speaker: 'TARPEDA', text: 'Hujjatlar qo‘limda. Dara ichida aloqa uzilib qoldi.', dur: 3.8 },
            { delay: 4200, speaker: 'KAPITAN ALI', text: 'Qoya ustidagi terminal ishlayapti. Xarita nusxasini Akromga o‘sha yerdan yubor.', dur: 4.8 },
          ]);
          this.addInteractable({
            pos: this.relayPos,
            radius: 2.4,
            label: 'XARITANI SHTABGA YUBORISH',
            onUse: () => {
              this.relayLamp.material.color.setHex(0x94f6a4);
              sound.objectiveComplete();
              this.hud.setObjective('XARITA SHTABGA YUBORILDI');
              this.radio.clear();
              this.radio.play([
                { delay: 200, speaker: 'MAYOR AKROM (ALOQA)', text: 'Xarita qabul qilindi. Endi keyingi post qayerda ekanini bilamiz. OPER 707, qaytish tayyorgarligini boshlang.', dur: 5.4 },
              ]);
              this.completeMission(6.2, 'RAZVEDKA MA’LUMOTLARI', 'CHEGARA XARITASI SHTABGA YUBORILDI');
            },
          });
        },
      });
    }
  }

  _onUpdateMission(dt, worldTime) {
    if (this.sector >= 3 && (this.dustTimer -= dt) <= 0) {
      this.dustTimer = 0.19;
      const { x, z } = this.player.pos;
      const dustX = x + (Math.random() - 0.5) * 18;
      const dustZ = z - Math.random() * 16;
      this.dustPosition.set(dustX, getTerrainHeight(dustX, dustZ) + 0.15, dustZ);
      this.particles.spawnOne({
        pos: this.dustPosition, vel: this.dustWind, life: 1.4, size: 0.025, grow: 0.6,
        grav: 0, color: 0xb39b77,
      });
    }

    // 1-BOSQICH: Kazarmada karavotdan turish (2.8s silliq 1-shaxs kamera uyg'onishi) va NPC jonliligi
    if (this.sector === 1) {
      const spk = String(this.hud.activeSpeaker || '').toUpperCase();
      updateSoldierAnimation(this.mayorActor.userData, { dt, speed: 0, talking: spk.includes('AKROM'), idleSeed: 0.4 });
      updateSoldierAnimation(this.aliHQActor.userData, { dt, speed: 0, aiming: true, talking: spk.includes('ALI'), idleSeed: 1.7 });

      // Siroj kazarmadan shtabga Tarpeda bilan birga o'tadi
      const sirojTarget = this.player.pos.x > -1.5 ? this.sirojBriefingPos : this.hq.sirojBarracksPos;
      const sDist = this.sirojHQActor.position.distanceTo(sirojTarget);
      if (sDist > 0.35) {
        const sDir = this.sirojMove.subVectors(sirojTarget, this.sirojHQActor.position).normalize();
        this.sirojHQActor.position.addScaledVector(sDir, Math.min(sDist, dt * 3.8));
        const yaw = Math.atan2(-sDir.x, -sDir.z);
        const turn = yaw - this.sirojHQActor.rotation.y;
        this.sirojHQActor.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-9 * dt));
      }
      updateSoldierAnimation(this.sirojHQActor.userData, {
        dt,
        speed: sDist > 0.35 ? 3.5 : 0,
        walkPhase: worldTime * 4.2,
        talking: spk.includes('SIROJ'),
        idleSeed: 2.3,
      });

      if (this.parkedMi8?.userData?.mainRotor) {
        this.parkedMi8.userData.mainRotor.rotation.y += dt * (this.briefingDone ? 18 : 2.5);
        this.parkedMi8.userData.tailRotor.rotation.x += dt * (this.briefingDone ? 24 : 3.0);
      }

      if (!this.wakeDone && this.cutsceneCamera) {
        this.wakeAnimTime += dt;
        const p = Math.min(1, this.wakeAnimTime / 2.8);
        const s = p * p * (3 - 2 * p);
        this.cutsceneCamera.aspect = window.innerWidth / window.innerHeight;
        this.cutsceneCamera.updateProjectionMatrix();
        this.cutsceneCamera.position.set(
          THREE.MathUtils.lerp(-9.6, this.hq.bedWakePos.x, s),
          THREE.MathUtils.lerp(0.92, 1.65, s),
          this.hq.bedWakePos.z
        );
        this.cutsceneCamera.lookAt(-5.5, THREE.MathUtils.lerp(1.25, 1.52, s), 52.2);
        if (p >= 1 || this.input.wasPressed('Space')) {
          this.wakeDone = true;
          this.cutsceneCamera = null;
        }
        return;
      }

      // O'yinchi Mayor Akrom yoniga yaqinlashishi bilan brifing tabiiy ravishda boshlanadi!
      if (!this.briefingStarted && this.player.pos.distanceTo(this.hq.briefSpotPos) < 4.2) {
        this._startAkromBriefing();
      }
      return;
    }

    // 2-BOSQICH: Mi-8 Vertolyot Saloni Ichida 1-Shaxs Parvoz + Arqonda Tushish!
    if (this.sector === 2 && this.cabinFlightActive && this.cutsceneCamera) {
      this.cabinTime += dt;
      const t = this.cabinTime;
      this.cutsceneCamera.aspect = window.innerWidth / window.innerHeight;
      this.cutsceneCamera.updateProjectionMatrix();

      // Salon ichidagi Siroj va Kapitan Ali jonli harakati
      const spk = String(this.hud.activeSpeaker || '').toUpperCase();
      updateSoldierAnimation(this.cabinRig.siroj.userData, { dt, speed: 0, aiming: true, talking: spk.includes('SIROJ'), idleSeed: 1.1 });
      updateSoldierAnimation(this.cabinRig.ali.userData, { dt, speed: 0, aiming: true, talking: spk.includes('ALI'), idleSeed: 2.4 });

      sound.tickHeliRotor(this.cutsceneCamera.position, dt, 1.0);

      // Kabina yengil tebranishi (real vertolyot titrashi)
      const vibX = Math.sin(worldTime * 27) * 0.012;
      const vibY = Math.cos(worldTime * 33) * 0.014;

      if (t < 11.2) {
        // O'rindiqda o'tirib salon ichini, Sirojni, Alini va ochiq eshikdan tog'larni ko'rish!
        this.cabinRig.cabin.position.set(Math.sin(t * 0.4) * 8, 95, -20 - t * 6.5);
        const camWorld = this.cabinRig.cabin.position.clone().add(new THREE.Vector3(-0.62 + vibX, 1.26 + vibY, 0.95));
        this.cutsceneCamera.position.copy(camWorld);
        const lookYaw = Math.sin(t * 0.55) * 0.65;
        this.cutsceneCamera.lookAt(
          this.cabinRig.cabin.position.x + Math.sin(lookYaw) * 3.5 + 0.6,
          this.cabinRig.cabin.position.y + 1.22,
          this.cabinRig.cabin.position.z - 2.2
        );
      } else {
        // Arqonda pastga sirg'alib tushish (Rope Rappel Descent)!
        if (!this.rappelSoundPlayed) {
          this.rappelSoundPlayed = true;
          sound.ropeRappel?.();
          this.hud.showToast('ARQON BO‘YLAB PASTGA TUSHILMOQDA...');
        }
        const rp = Math.min(1, (t - 11.2) / 3.2);
        const dropCx = getCanyonCenterX(-42);
        const groundY = getTerrainHeight(dropCx, -42);
        this.cabinRig.cabin.position.set(dropCx - 1.4, groundY + 16.5, -42);
        this.cutsceneCamera.position.set(
          dropCx + vibX,
          THREE.MathUtils.lerp(groundY + 16.2, groundY + 1.65, rp * rp),
          -42.7
        );
        this.cutsceneCamera.lookAt(dropCx, groundY + 1.4, -56);
      }

      if ((t > 0.5 && this.input.wasPressed('Space')) || t >= 14.5) {
        this.cabinFlightActive = false;
        this.saveCheckpoint(3);
        this.ui.playBlackFadeTransition(420, () => this.startFromSector(3), '◈ CHEGARA HUDUDIGA TUSHILDI...');
      }
      return;
    }

    // 3-BOSQICH: Sokin razvedka paytida uzoqdan RPG zarbasi tushib jang boshlanishi!
    if (this.sector === 3 && !this.ambushTriggered) {
      if (this.player.pos.z < -92) {
        this.ambushTriggered = true;
        this.squad.setStealthHoldFire(false);

        // Uzoq qoyadan RPG raketasi portlab jangni boshlab beradi!
        sound.rocketLaunch(this.ambushBlastPos.clone().add(new THREE.Vector3(0, 8, -35)));
        this.particles.spawnExplosion(this.ambushBlastPos, 2.5, 'rpg');
        sound.explosion(this.ambushBlastPos);
        this.player.addShake(0.85);

        const cx1 = getCanyonCenterX(-142);
        const cx2 = getCanyonCenterX(-172);
        this.spawner.spawnWave([
          { x: cx1 - 4.2, z: -136, role: 'rpg' },
          { x: cx1 + 4.5, z: -142, role: 'assault' },
          { x: cx1 - 1.5, z: -152, role: 'assault' },
          { x: cx2 + 5.6, z: -166, role: 'sniper' },
          { x: cx2 - 4.4, z: -174, role: 'heavy' },
          { x: cx2 + 1.8, z: -182, role: 'assault' },
        ]);

        this.hud.showToast('RPG ZARBASI! PANAGA O‘TING VA JAVOB O‘TI OCHING!');
        this.hud.setObjective('PISTIRMADAGI DUSHMAN GURUHINI YO‘Q QILING', new THREE.Vector3(cx1, getTerrainHeight(cx1, -150), -150));

        this.radio.play([
          { delay: 100, speaker: 'KAPITAN ALI', text: '"RPG!! Panaga o‘tinglar — bizni sezishdi! O‘t ochishga ruxsat!"', dur: 4.0 },
          { delay: 4400, speaker: 'SIROJ PO‘LATOV', text: '"Tarpeda, chap qoyaga yashirin — granatomyotchini SVD bilan nishonga olyapman!"', dur: 4.4 },
        ]);
      }
    }
  }
}
