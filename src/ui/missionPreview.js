import * as THREE from 'three';
import { pbr } from '../engine/pbr.js';

/**
 * WALERON UZB — Haqiqiy 3D Three.js Kampaniya Preview Dvigateli (20 ta missiya + Prolog).
 * Yagona umumiy WebGLRenderer yordamida har bir missiyaning o'ziga xos 3D tog' relyefi,
 * harbiy inshootlari, texnikasi, yoritilishi va jonli 60 FPS atmosferasini render qiladi
 * (WebGL kontekst cheklovlarisiz va yuqori samaradorlikda!).
 */
const SCENE_PRESETS = {
  0:  { sky: 0x5c94c8, fog: 0x7cb0dc, fogD: 0.012, sun: 0xfff3d6, sunI: 2.5, hemi: 0xcbe6ff, ground: 0x6b6f5c, prop: 'bootcamp' },
  1:  { sky: 0x060c16, fog: 0x0a1526, fogD: 0.022, sun: 0x9ec4f5, sunI: 1.7, hemi: 0x3f5e8a, ground: 0x2d3540, prop: 'night-bunker' },
  2:  { sky: 0x2b3b52, fog: 0x4b586e, fogD: 0.018, sun: 0xffa858, sunI: 2.4, hemi: 0xffcca3, ground: 0x4b5446, prop: 'dawn-bridge' },
  3:  { sky: 0x03070d, fog: 0x060d16, fogD: 0.026, sun: 0x6688b8, sunI: 0.8, hemi: 0x243852, ground: 0x242a30, prop: 'stealth-village' },
  4:  { sky: 0x558ec9, fog: 0x7aaee0, fogD: 0.011, sun: 0xfff6e5, sunI: 2.6, hemi: 0xd9f0ff, ground: 0x626a5e, prop: 'sniper-peak' },
  5:  { sky: 0x161d2e, fog: 0x2b2433, fogD: 0.017, sun: 0xff9d52, sunI: 2.2, hemi: 0x8a7996, ground: 0x464b48, prop: 'comm-tower' },
  6:  { sky: 0x242636, fog: 0x3b3342, fogD: 0.017, sun: 0xff8c42, sunI: 2.3, hemi: 0xc49a84, ground: 0x4a4842, prop: 'heli-strike' },
  7:  { sky: 0x3a5573, fog: 0x546e8a, fogD: 0.015, sun: 0xffe8c2, sunI: 2.2, hemi: 0xa8c6e6, ground: 0x525852, prop: 'aa-ridge' },
  8:  { sky: 0x48647a, fog: 0x657d90, fogD: 0.015, sun: 0xffdfad, sunI: 2.3, hemi: 0xbad4eb, ground: 0x5b5b4d, prop: 'convoy' },
  9:  { sky: 0x1b1520, fog: 0x2e1f28, fogD: 0.020, sun: 0xff6b3d, sunI: 1.9, hemi: 0x7d525c, ground: 0x3b3536, prop: 'airstrike' },
  10: { sky: 0x181926, fog: 0x292333, fogD: 0.020, sun: 0xff7c5c, sunI: 1.6, hemi: 0x695d78, ground: 0x393c3a, prop: 'medevac' },
  11: { sky: 0x6d8aa6, fog: 0x9ab3c9, fogD: 0.019, sun: 0xf0f7ff, sunI: 2.4, hemi: 0xdceeff, ground: 0xdce6f0, prop: 'snow-pass' },
  12: { sky: 0x0c1017, fog: 0x141a24, fogD: 0.025, sun: 0x8aa4c4, sunI: 1.1, hemi: 0x384659, ground: 0x2e333b, prop: 'caves' },
  13: { sky: 0x383432, fog: 0x524943, fogD: 0.018, sun: 0xffb36b, sunI: 2.2, hemi: 0xb8a390, ground: 0x544b42, prop: 'rpg-gorge' },
  14: { sky: 0x1a0e10, fog: 0x331818, fogD: 0.022, sun: 0xff6a2b, sunI: 2.1, hemi: 0x8f4638, ground: 0x3b3230, prop: 'artillery' },
  15: { sky: 0x2c3e59, fog: 0x59525e, fogD: 0.014, sun: 0xffbd59, sunI: 2.7, hemi: 0xffd9a6, ground: 0x52574e, prop: 'victory-peak' },
  16: { sky: 0x3b5875, fog: 0x557391, fogD: 0.014, sun: 0xfff0d4, sunI: 2.3, hemi: 0xb8d4f0, ground: 0x585e66, prop: 'modern-base' },
  17: { sky: 0x7d5a38, fog: 0xa6794b, fogD: 0.024, sun: 0xffcc7a, sunI: 2.4, hemi: 0xffe0ad, ground: 0x9c7a4c, prop: 'desert-storm' },
  18: { sky: 0x050a14, fog: 0x091324, fogD: 0.022, sun: 0x5ca8ff, sunI: 1.2, hemi: 0x1e3f66, ground: 0x1e2633, prop: 'night-ops' },
  19: { sky: 0x080910, fog: 0x12131f, fogD: 0.024, sun: 0x94a3b8, sunI: 1.0, hemi: 0x2e364f, ground: 0x262932, prop: 'hostage' },
  20: { sky: 0x1c1624, fog: 0x3b2630, fogD: 0.015, sun: 0xffb84d, sunI: 2.6, hemi: 0xffcfa3, ground: 0x45474a, prop: 'memorial' },
  // WALERON — Kinematik Prolog (100) + 12 Bobli Asosiy Kampaniya (101..112) uchun 3D sahnalar:
  100: { sky: 0x6ba3d6, fog: 0x9abedb, fogD: 0.012, sun: 0xffefd2, sunI: 2.8, hemi: 0xdef0ff, ground: 0x626852, prop: 'bootcamp' },
  101: { sky: 0x6ba3d6, fog: 0x95bedf, fogD: 0.012, sun: 0xfff5de, sunI: 2.8, hemi: 0xdcf0ff, ground: 0x5c6650, prop: 'sniper-peak' },
  102: { sky: 0x7da8c9, fog: 0xa4bfd4, fogD: 0.013, sun: 0xffebd0, sunI: 2.7, hemi: 0xe2f0fc, ground: 0x676956, prop: 'heli-strike' },
  103: { sky: 0x78b0df, fog: 0xa8ceee, fogD: 0.013, sun: 0xffffff, sunI: 2.9, hemi: 0xebf6ff, ground: 0xe2edf7, prop: 'snow-pass' },
  104: { sky: 0x0b1624, fog: 0x132436, fogD: 0.020, sun: 0x8cb8e8, sunI: 1.7, hemi: 0x486e96, ground: 0x28382c, prop: 'night-bunker' },
  105: { sky: 0x688ba8, fog: 0x8fa9bf, fogD: 0.015, sun: 0xffe8c8, sunI: 2.5, hemi: 0xd6e8f8, ground: 0x4e5948, prop: 'convoy' },
  106: { sky: 0x5c94c8, fog: 0x84b4de, fogD: 0.012, sun: 0xfff4da, sunI: 2.8, hemi: 0xd8eeff, ground: 0x686c58, prop: 'bootcamp' },
  107: { sky: 0x586878, fog: 0x748290, fogD: 0.015, sun: 0xffcfa0, sunI: 2.4, hemi: 0xc8d8e8, ground: 0x50565e, prop: 'modern-base' },
  108: { sky: 0x161d28, fog: 0x222b38, fogD: 0.020, sun: 0xa8c4e0, sunI: 1.8, hemi: 0x5a708a, ground: 0x343b46, prop: 'hostage' },
  109: { sky: 0x0f1a2c, fog: 0x18263d, fogD: 0.019, sun: 0x94bcff, sunI: 1.7, hemi: 0x4e6e9c, ground: 0x2e3642, prop: 'night-ops' },
  110: { sky: 0x131d2c, fog: 0x1d2a3d, fogD: 0.021, sun: 0xa4c8f5, sunI: 1.7, hemi: 0x5c799c, ground: 0x3b434f, prop: 'caves' },
  111: { sky: 0xc87d4e, fog: 0xd69870, fogD: 0.014, sun: 0xffa64d, sunI: 2.7, hemi: 0xffd7b0, ground: 0x66584a, prop: 'dawn-bridge' },
  112: { sky: 0x261d2a, fog: 0x422a34, fogD: 0.015, sun: 0xffad52, sunI: 2.6, hemi: 0xffcda0, ground: 0x4b5048, prop: 'victory-peak' },
};

class Campaign3DPreviewManager {
  constructor() {
    this.webgl = null;
    this.thumbCache = new Map();
    this.dioramas = new Map();
    this.shared = null;

    this.rafId = 0;
    this.heroCanvas = null;
    this.hoverCanvas = null;
    this.selectedMissionId = 1;
    this.hoveredMissionId = null;
    this.startTime = performance.now();
  }

  _ensureRenderer() {
    if (this.webgl) return;
    this.webgl = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.webgl.setPixelRatio(1);
    this.webgl.setSize(640, 360, false);
    this.webgl.toneMapping = THREE.ACESFilmicToneMapping;
    this.webgl.toneMappingExposure = 1.12;
    this.webgl.shadowMap.enabled = true;
    this.webgl.shadowMap.type = THREE.PCFSoftShadowMap;

    const rTex = pbr.rockTextures(2, 2);
    const cTex = pbr.concreteTextures(2, 2);
    const wTex = pbr.woodTextures(1, 1);

    this.shared = {
      rockGeo0: pbr.getRockGeometry(0, 2),
      rockGeo1: pbr.getRockGeometry(2, 2),
      peakGeo: pbr.getMountainPeakGeometry(1),
      rockMat: new THREE.MeshStandardMaterial({ color: 0x5b636e, map: rTex.map, bumpMap: rTex.bumpMap, bumpScale: 0.16, roughness: 0.88 }),
      snowRockMat: new THREE.MeshStandardMaterial({ color: 0xdbe5f0, bumpMap: rTex.bumpMap, bumpScale: 0.12, roughness: 0.82 }),
      sandRockMat: new THREE.MeshStandardMaterial({ color: 0x9c784c, bumpMap: rTex.bumpMap, bumpScale: 0.10, roughness: 0.90 }),
      concMat: new THREE.MeshStandardMaterial({ color: 0x68707a, map: cTex.map, roughness: 0.82 }),
      woodMat: new THREE.MeshStandardMaterial({ color: 0x7c512d, map: wTex.map, roughness: 0.75 }),
      steelMat: new THREE.MeshStandardMaterial({ color: 0x2c3440, metalness: 0.85, roughness: 0.30 }),
      camoMat: new THREE.MeshStandardMaterial({ color: 0x35472f, metalness: 0.28, roughness: 0.65 }),
      peakMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
      redGlow: new THREE.MeshBasicMaterial({ color: 0xef4444 }),
      amberGlow: new THREE.MeshBasicMaterial({ color: 0xff9f2e }),
      cyanGlow: new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
      greenGlow: new THREE.MeshBasicMaterial({ color: 0x4ade80 }),
    };
  }

  _buildMiniHeli() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.95, 3.1), this.shared.camoMat);
    body.castShadow = true;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 2.8), this.shared.camoMat);
    tail.position.set(0, 0.18, 2.7);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.55), this.shared.camoMat);
    wing.position.set(0, 0.1, -0.2);
    const rotor = new THREE.Group();
    rotor.position.y = 0.62;
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.04, 0.18), this.shared.steelMat);
    const b2 = b1.clone(); b2.rotation.y = Math.PI / 2;
    rotor.add(b1, b2);
    g.add(body, tail, wing, rotor);
    g.userData.rotor = rotor;
    return g;
  }

  _buildMiniTruck() {
    const g = new THREE.Group();
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 2.1), this.shared.camoMat);
    bed.position.set(0, 0.68, 0.45); bed.castShadow = true;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 0.95), this.shared.camoMat);
    cab.position.set(0, 0.62, -1.05); cab.castShadow = true;
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), this.shared.amberGlow);
    hl.position.set(-0.38, 0.48, -1.55);
    const hr = hl.clone(); hr.position.x = 0.38;
    g.add(bed, cab, hl, hr);
    return g;
  }

  _buildCommTower(height = 9.5) {
    const g = new THREE.Group();
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, height, 6), this.shared.steelMat);
      leg.position.set(sx * 0.65, height / 2, sz * 0.65);
      leg.rotation.z = sx * 0.05;
      leg.rotation.x = -sz * 0.05;
      leg.castShadow = true;
      g.add(leg);
    }
    for (let y = 2; y < height; y += 2.2) {
      const s = 1.4 - (y / height) * 0.65;
      const ring = new THREE.Mesh(new THREE.BoxGeometry(s, 0.08, s), this.shared.steelMat);
      ring.position.y = y;
      g.add(ring);
    }
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), this.shared.redGlow);
    beacon.position.y = height + 0.5;
    g.add(beacon);
    g.userData.beacon = beacon;
    return g;
  }

  _getOrCreateDiorama(mission) {
    const id = mission.id;
    if (this.dioramas.has(id)) return this.dioramas.get(id);
    this._ensureRenderer();

    const presetId = typeof mission.previewId === 'number' ? mission.previewId : (typeof id === 'number' ? id : 101);
    const cfg = SCENE_PRESETS[presetId] || SCENE_PRESETS[1];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(cfg.sky);
    scene.fog = new THREE.FogExp2(cfg.fog, cfg.fogD);

    const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.2, 180);

    const hemi = new THREE.HemisphereLight(cfg.hemi, 0x151920, 1.15);
    const sun = new THREE.DirectionalLight(cfg.sun, cfg.sunI);
    sun.position.set(18 + (presetId % 3) * 6, 24, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera;
    sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 2; sc.far = 75;
    scene.add(hemi, sun);

    // 3D Relyef (yo'l + qoya yonbag'irlari bilan)
    const tGeo = new THREE.PlaneGeometry(58, 58, 44, 44);
    tGeo.rotateX(-Math.PI / 2);
    const pos = tGeo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const baseC = new THREE.Color(cfg.ground);
    const roadC = baseC.clone().lerp(new THREE.Color(0x8a7e6b), 0.45);
    const rockC = baseC.clone().lerp(new THREE.Color(0x363c45), 0.55);
    const seed = (presetId + 2) * 1.41;

    const getH = (x, z) => {
      const roadDist = Math.abs(x - Math.sin(z * 0.09 + seed) * 2.5);
      const canyonRise = Math.max(0, roadDist - 4.2) * 0.72;
      const noise = Math.sin(x * 0.28 + seed) * Math.cos(z * 0.24 - seed) * 0.65;
      return canyonRise + noise * Math.min(1, roadDist / 3.5);
    };

    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vz = pos.getZ(i);
      const vy = getH(vx, vz);
      pos.setY(i, vy);
      const roadDist = Math.abs(vx - Math.sin(vz * 0.09 + seed) * 2.5);
      if (vy > 2.4) tmp.copy(baseC).lerp(rockC, Math.min(1, (vy - 2.4) / 5));
      else if (roadDist < 2.4) tmp.copy(baseC).lerp(roadC, 1 - roadDist / 2.4);
      else tmp.copy(baseC);
      cols[i * 3] = tmp.r; cols[i * 3 + 1] = tmp.g; cols[i * 3 + 2] = tmp.b;
    }
    tGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    tGeo.computeVertexNormals();

    const gTex = pbr.groundTextures(10, 10);
    const terrain = new THREE.Mesh(
      tGeo,
      new THREE.MeshStandardMaterial({
        vertexColors: true, map: gTex.map, bumpMap: gTex.bumpMap, bumpScale: 0.09, roughness: 0.92,
      })
    );
    terrain.receiveShadow = true;
    scene.add(terrain);

    // Yon 3D qirrali qoyalar va uzoq cho'qqilar
    const activeRockMat = (presetId === 11 || presetId === 107) ? this.shared.snowRockMat : (presetId === 17 || presetId === 108) ? this.shared.sandRockMat : this.shared.rockMat;
    for (let r = 0; r < 12; r++) {
      const side = r % 2 === 0 ? -1 : 1;
      const rz = -18 + r * 3.2;
      const rx = side * (7.5 + (r % 3) * 2.4);
      const rock = new THREE.Mesh(r % 2 === 0 ? this.shared.rockGeo0 : this.shared.rockGeo1, activeRockMat);
      rock.position.set(rx, getH(rx, rz) + 1.2, rz);
      rock.scale.set(2.4 + (r % 3) * 0.8, 2.2 + (r % 4) * 1.1, 2.4);
      rock.rotation.set(0.1 * side, r * 1.1, 0);
      rock.castShadow = rock.receiveShadow = true;
      scene.add(rock);
    }
    for (let p = 0; p < 7; p++) {
      const pk = new THREE.Mesh(this.shared.peakGeo, this.shared.peakMat);
      pk.position.set(-42 + p * 14, -2, -46 - (p % 2) * 8);
      pk.scale.set(14, 24 + (p % 3) * 7, 12);
      scene.add(pk);
    }

    // Atmosferik suzuvchi zarrachalar (chang / qor / cho'g')
    const pCount = 90;
    const pArr = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pArr[i * 3] = (Math.random() - 0.5) * 26;
      pArr[i * 3 + 1] = 0.5 + Math.random() * 9;
      pArr[i * 3 + 2] = -16 + Math.random() * 26;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
    const pColor = (presetId === 11 || presetId === 107) ? 0xffffff : (presetId === 14 || presetId === 5 || presetId === 1 || presetId === 106) ? 0xff7b3b : 0xcbd5e1;
    const points = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({ color: pColor, size: (presetId === 11 || presetId === 107) ? 0.18 : 0.11, transparent: true, opacity: 0.75 })
    );
    scene.add(points);

    // Missiyaga xos markaziy 3D kompozitsiya va animatsiya obyekti
    const anim = { helis: [], beacons: [], lights: [], spotlight: null, beam: null };

    const addBunkerBlock = (bx, bz) => {
      const by = getH(bx, bz);
      const b = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.8, 3.4), this.shared.concMat);
      b.position.set(bx, by + 0.9, bz);
      b.castShadow = b.receiveShadow = true;
      scene.add(b);
      return by;
    };

    if (cfg.prop === 'bootcamp') {
      addBunkerBlock(-2.5, -5);
      for (let t = 0; t < 4; t++) {
        const tgt = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.95, 0.08), this.shared.redGlow);
        tgt.position.set(-2.5 + t * 1.6, getH(0, -2) + 0.5, -1.5);
        scene.add(tgt);
      }
      const h = this._buildMiniHeli();
      h.position.set(3.2, getH(3.2, -7) + 0.5, -7);
      scene.add(h);
      anim.helis.push(h);
    } else if (cfg.prop === 'night-bunker' || cfg.prop === 'comm-tower') {
      const by = addBunkerBlock(1.8, -6.5);
      const tw = this._buildCommTower(cfg.prop === 'comm-tower' ? 11.5 : 8.5);
      tw.position.set(-2.2, getH(-2.2, -7.5), -7.5);
      scene.add(tw);
      anim.beacons.push(tw.userData.beacon);
      const fireLight = new THREE.PointLight(0xff6b22, 18, 16);
      fireLight.position.set(1.2, by + 1.2, -2.5);
      scene.add(fireLight);
      anim.lights.push(fireLight);
    } else if (cfg.prop === 'dawn-bridge') {
      const river = new THREE.Mesh(
        new THREE.PlaneGeometry(5.5, 42),
        new THREE.MeshStandardMaterial({ color: 0x3882b8, metalness: 0.85, roughness: 0.12 })
      );
      river.rotation.x = -Math.PI / 2;
      river.position.set(0.5, 0.35, -6);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.28, 2.8), this.shared.woodMat);
      bridge.position.set(0.5, 1.05, -4.5);
      bridge.castShadow = true;
      scene.add(river, bridge);
    } else if (cfg.prop === 'stealth-village' || cfg.prop === 'night-ops' || cfg.prop === 'hostage') {
      addBunkerBlock(-2.8, -5.5);
      addBunkerBlock(3.2, -7.5);
      const tw = this._buildCommTower(6.5);
      tw.position.set(0, getH(0, -9), -9);
      scene.add(tw);
      const beamMat = new THREE.MeshBasicMaterial({
        color: cfg.prop === 'night-ops' ? 0x38bdf8 : 0xdbeafe,
        transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
      });
      const beam = new THREE.Mesh(new THREE.ConeGeometry(3.2, 11, 14, 1, true), beamMat);
      beam.position.set(0, 4.2, -5.5);
      beam.rotation.x = 0.55;
      scene.add(beam);
      anim.beam = beam;
    } else if (cfg.prop === 'heli-strike' || cfg.prop === 'medevac') {
      addBunkerBlock(0, -7);
      const h1 = this._buildMiniHeli();
      h1.position.set(-2.2, 4.8, -4.5);
      h1.rotation.set(0.16, -0.35, 0.18);
      const h2 = this._buildMiniHeli();
      h2.position.set(3.0, 5.8, -8.5);
      h2.rotation.set(0.14, -0.3, 0.12);
      scene.add(h1, h2);
      anim.helis.push(h1, h2);
      const flare = new THREE.PointLight(0xef4444, 22, 18);
      flare.position.set(0.5, 1.5, -3.5);
      scene.add(flare);
      anim.lights.push(flare);
    } else if (cfg.prop === 'convoy' || cfg.prop === 'desert-storm') {
      for (let k = 0; k < 2; k++) {
        const tr = this._buildMiniTruck();
        const tz = -2.5 - k * 4.8;
        const tx = Math.sin(tz * 0.09 + seed) * 1.4;
        tr.position.set(tx, getH(tx, tz), tz);
        tr.rotation.y = 0.12;
        scene.add(tr);
      }
      if (cfg.prop === 'desert-storm') {
        const tw = this._buildCommTower(7);
        tw.position.set(4.2, getH(4.2, -8), -8);
        scene.add(tw);
      }
    } else {
      // Snayper cho'qqisi, Zenit, Artilleriya, G'orlar, G'alaba va Xotira yodgorligi
      const by = addBunkerBlock(-1.6, -6.2);
      const monument = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.75, cfg.prop === 'memorial' ? 6.5 : 3.8, 6),
        this.shared.concMat
      );
      monument.position.set(2.0, getH(2.0, -5.5) + 2.2, -5.5);
      monument.castShadow = true;
      scene.add(monument);
      if (cfg.prop === 'artillery' || cfg.prop === 'airstrike' || cfg.prop === 'memorial') {
        const glow = new THREE.PointLight(0xff6b1a, 26, 20);
        glow.position.set(1.8, by + 1.5, -4.2);
        scene.add(glow);
        anim.lights.push(glow);
      }
    }

    const entry = {
      id,
      scene,
      camera,
      points,
      anim,
      camSeed: (presetId % 5) * 0.45,
      updatePose(t) {
        const orbit = Math.sin(t * 0.38 + this.camSeed) * 1.65;
        this.camera.position.set(
          orbit + (presetId % 2 === 0 ? 1.1 : -1.1),
          3.4 + Math.sin(t * 0.27) * 0.25,
          6.8 + Math.cos(t * 0.22) * 0.85
        );
        this.camera.lookAt(0, 1.9, -5.8);

        for (const h of this.anim.helis) {
          h.userData.rotor.rotation.y += 0.42;
          h.position.y += Math.sin(t * 2.5) * 0.006;
        }
        for (const b of this.anim.beacons) {
          b.visible = Math.sin(t * 5.0) > -0.15;
        }
        for (const l of this.anim.lights) {
          l.intensity = 18 + Math.sin(t * 11) * 5;
        }
        if (this.anim.beam) {
          this.anim.beam.rotation.z = Math.sin(t * 0.8) * 0.38;
        }
        const pa = this.points.geometry.attributes.position;
        for (let i = 0; i < pa.count; i++) {
          let py = pa.getY(i) + ((presetId === 11 || presetId === 107) ? -0.04 : 0.02);
          if (py > 9.5) py = 0.5;
          if (py < 0.3) py = 9.2;
          pa.setY(i, py);
        }
        pa.needsUpdate = true;
      },
    };

    entry.updatePose(1.4 + presetId * 0.7);
    this.dioramas.set(id, entry);
    return entry;
  }

  /** Karta fonlari uchun haqiqiy Three.js 3D sahnadan render qilingan yuqori aniqlikdagi tasvir */
  getMissionPreviewDataUrl(mission) {
    const key = `3d_v3_${mission.id}`;
    if (this.thumbCache.has(key)) return this.thumbCache.get(key);

    const dio = this._getOrCreateDiorama(mission);
    this.webgl.setSize(512, 288, false);
    dio.camera.aspect = 512 / 288;
    dio.camera.updateProjectionMatrix();
    const pNum = typeof mission.previewId === 'number' ? mission.previewId : 1;
    dio.updatePose(2.1 + pNum * 0.8);
    this.webgl.render(dio.scene, dio.camera);

    const url = this.webgl.domElement.toDataURL('image/jpeg', 0.88);
    this.thumbCache.set(key, url);
    return url;
  }

  /** Tanlangan yirik 3D oyna va hover qilingan karta ustida jonli 60 FPS 3D render oqimini ishga tushiradi */
  startLive({ heroCanvas, getSelectedMission, getHoveredCard }) {
    this.stopLive();
    this.heroCanvas = heroCanvas;

    const tick = (now) => {
      if (!this.heroCanvas || !this.heroCanvas.isConnected) {
        this.stopLive();
        return;
      }
      this.rafId = requestAnimationFrame(tick);
      const t = (now - this.startTime) * 0.001;

      const selMission = getSelectedMission?.();
      if (selMission && this.heroCanvas) {
        const dio = this._getOrCreateDiorama(selMission);
        dio.updatePose(t);
        this._blitToCanvas(dio, this.heroCanvas, 640, 360);
      }

      const hov = getHoveredCard?.();
      if (hov && hov.mission && hov.canvas && hov.mission.id !== selMission?.id) {
        const hDio = this._getOrCreateDiorama(hov.mission);
        hDio.updatePose(t + 1.2);
        this._blitToCanvas(hDio, hov.canvas, 420, 236);
      }
    };

    this.rafId = requestAnimationFrame(tick);
  }

  _blitToCanvas(dio, targetCanvas, w, h) {
    if (targetCanvas.width !== w || targetCanvas.height !== h) {
      targetCanvas.width = w;
      targetCanvas.height = h;
    }
    if (this.webgl.domElement.width !== w || this.webgl.domElement.height !== h) {
      this.webgl.setSize(w, h, false);
    }
    dio.camera.aspect = w / h;
    dio.camera.updateProjectionMatrix();
    this.webgl.render(dio.scene, dio.camera);

    const ctx = targetCanvas.getContext('2d');
    if (ctx) ctx.drawImage(this.webgl.domElement, 0, 0, w, h);
  }

  stopLive() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    this.heroCanvas = null;
  }
}

export const campaign3D = new Campaign3DPreviewManager();

export function getMissionPreviewDataUrl(mission) {
  return campaign3D.getMissionPreviewDataUrl(mission);
}
