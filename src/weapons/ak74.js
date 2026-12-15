import { getCamoTexture } from '../entities/operatorCamo.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const rightElbow = new THREE.Vector3(0.16, -0.26, 0.36);
const leftElbow = new THREE.Vector3(-0.21, -0.26, 0.34);
const limbDirection = new THREE.Vector3();
const limbAxis = new THREE.Vector3(0, 0, 1);
import { assets } from '../engine/assets.js';
import { pbr } from '../engine/pbr.js';
import { sound } from '../audio/sound.js';
import { gunsmith, applyAttachments3D } from './gunsmith.js';

/**
 * WALERON — AAA Darajadagi PBR 3D Qurollar Arsenali va Taktik 1-Shaxs Viewmodel Tizimi:
 * Har bir qurol mustaqil realistik siluet, proporsiya va materiallarga ega (rang o'zgartirilgan nusxa EMAS):
 *  - AK-74 (5.45x39mm, bakelit magazin, 2-kamerali kompensator, laminat yog'och)
 *  - AKM (7.62x39mm, qovurg'ali egri po'lat magazin, qiya kompensator, to'q yong'oq yog'ochi)
 *  - M4A1 (5.56x45mm, Picatinny rels, teshikli tirsak, golografik kollimator nishoni, teleskopik qo'ndoq)
 *  - M590 Drobovik (12-kalibr, qo'shaloq stvol + ostki quvur, harakatlanuvchi pompa tirsagi, 8 ta sochma o'q)
 *  - SVD Dragunov & SV-98 Mergan (optik pritselli snayper miltiqlari)
 *  - PKM Pulemyot (100 o'qli korobka + 3D mis patronlar lentasi, soshka)
 *  - RPG-7 Granatomyot (PG-7V reaktiv kallagi + issiqlik qalqoni)
 *  - PM Makarov pistoleti
 *  - [I] Qurolni aylantirib ko'zdan kechirish (Inspect) animatsiyasi + Yerdan qurol almashtirish (Swap/Pickup)!
 */

function sharedWeaponMaterials() {
  const mTex = pbr.gunmetalTextures();
  const wTex = pbr.woodTextures(1, 1);
  return {
    steel: new THREE.MeshStandardMaterial({ color: 0x2a313a, bumpMap: mTex.bumpMap, bumpScale: 0.008, metalness: 0.88, roughness: 0.27 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x161a20, bumpMap: mTex.bumpMap, bumpScale: 0.006, metalness: 0.91, roughness: 0.24 }),
    polymer: new THREE.MeshStandardMaterial({ color: 0x1d2126, roughness: 0.68, metalness: 0.12 }),
    olivePoly: new THREE.MeshStandardMaterial({ color: 0x323f2f, roughness: 0.62, metalness: 0.14 }),
    tanPoly: new THREE.MeshStandardMaterial({ color: 0x7c6b52, roughness: 0.64, metalness: 0.12 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x8b4f24, map: wTex.map, metalness: 0.06, roughness: 0.52 }),
    darkWood: new THREE.MeshStandardMaterial({ color: 0x592e16, map: wTex.map, metalness: 0.06, roughness: 0.50 }),
    bakelite: new THREE.MeshStandardMaterial({ color: 0xb54c1b, metalness: 0.16, roughness: 0.39 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xa6b0ba, metalness: 0.95, roughness: 0.16 }),
    tritium: new THREE.MeshBasicMaterial({ color: 0x6dff8e }),
    holoRed: new THREE.MeshBasicMaterial({ color: 0xff3b3b }),
  };
}

export function createAK74Mesh(thirdPerson = false, suppressed = false) {
  const g = assets.create('ak74', () => {
    const grp = new THREE.Group();
    const { steel, darkSteel, wood, bakelite, chrome, tritium } = sharedWeaponMaterials();

    const box = (w, h, d, mat, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      grp.add(m);
      return m;
    };
    const cyl = (r1, r2, len, mat, x, y, z, seg = 12) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, seg), mat);
      m.rotation.x = Math.PI / 2;
      m.position.set(x, y, z);
      grp.add(m);
      return m;
    };

    box(0.043, 0.058, 0.265, steel, 0, -0.002, -0.04);
    cyl(0.021, 0.021, 0.245, darkSteel, 0, 0.032, -0.038, 12).scale.set(1, 0.72, 1);
    for (let r = 0; r < 4; r++) box(0.044, 0.006, 0.010, darkSteel, 0, 0.034, 0.03 - r * 0.045);
    box(0.005, 0.016, 0.105, darkSteel, 0.024, 0.005, -0.01).rotation.x = 0.08;

    const bolt = new THREE.Group();
    bolt.position.set(0.022, 0.024, -0.065);
    const boltCarrier = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.017, 0.082), chrome);
    const boltStem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.024, 8), darkSteel);
    boltStem.rotation.z = Math.PI / 2;
    boltStem.position.set(0.012, 0.002, 0.018);
    bolt.add(boltCarrier, boltStem);
    grp.add(bolt);

    const stock = box(0.038, 0.080, 0.255, wood, 0, -0.022, 0.21);
    stock.rotation.x = -0.075;
    box(0.032, 0.024, 0.12, wood, 0, 0.016, 0.16);
    box(0.040, 0.094, 0.015, darkSteel, 0, -0.031, 0.338);

    const grip = box(0.033, 0.106, 0.046, bakelite, 0, -0.076, 0.046);
    grip.rotation.x = 0.27;
    box(0.010, 0.026, 0.058, darkSteel, 0, -0.042, -0.006);
    box(0.005, 0.022, 0.008, darkSteel, 0, -0.038, 0.006).rotation.x = 0.35;

    box(0.046, 0.044, 0.188, wood, 0, -0.005, -0.265);
    cyl(0.020, 0.020, 0.162, wood, 0, 0.026, -0.255, 10);
    box(0.049, 0.010, 0.024, darkSteel, 0, 0.002, -0.36);

    cyl(0.0095, 0.0095, 0.18, darkSteel, 0, 0.029, -0.27, 10);
    cyl(0.010, 0.010, 0.35, darkSteel, 0, 0.002, -0.495, 12);
    cyl(0.0032, 0.0032, 0.33, steel, 0, -0.012, -0.48, 6);
    box(0.018, 0.036, 0.026, darkSteel, 0, 0.015, -0.38).rotation.x = -0.22;
    cyl(0.0145, 0.0145, 0.076, steel, 0, 0.002, -0.682, 12);
    box(0.030, 0.010, 0.024, darkSteel, 0, 0.002, -0.680);

    const suppressor = cyl(0.022, 0.022, 0.21, darkSteel, 0, 0.002, -0.77, 14);
    suppressor.visible = false;

    const mag = new THREE.Group();
    mag.position.set(0, -0.032, -0.13);
    const mTop = new THREE.Mesh(new THREE.BoxGeometry(0.033, 0.095, 0.056), bakelite);
    mTop.position.set(0, -0.048, -0.005); mTop.rotation.x = 0.18;
    const mBot = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.098, 0.054), bakelite);
    mBot.position.set(0, -0.128, -0.033); mBot.rotation.x = 0.37;
    mag.add(mTop, mBot);
    grp.add(mag);

    box(0.026, 0.015, 0.042, darkSteel, 0, 0.053, -0.15);
    box(0.007, 0.012, 0.008, darkSteel, -0.0085, 0.065, -0.145);
    box(0.007, 0.012, 0.008, darkSteel, 0.0085, 0.065, -0.145);
    box(0.013, 0.044, 0.020, darkSteel, 0, 0.028, -0.61);
    box(0.0032, 0.017, 0.004, darkSteel, 0, 0.058, -0.61);
    if (!thirdPerson) {
      box(0.0028, 0.0028, 0.002, tritium, -0.0075, 0.066, -0.140);
      box(0.0028, 0.0028, 0.002, tritium, 0.0075, 0.066, -0.140);
      box(0.0030, 0.0030, 0.003, tritium, 0, 0.066, -0.608);
    }

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.004, -0.73);
    grp.add(muzzle);

    grp.userData = { mag, bolt, muzzle, suppressor, sightY: 0.066 };
    return grp;
  });

  if (g.userData?.suppressor) {
    g.userData.suppressor.visible = suppressed;
    g.userData.muzzle.position.z = suppressed ? -0.89 : -0.73;
  }
  return g;
}

/** AKM 7.62x39mm — Qovurg'ali egri po'lat magazin, qiya kompensator va to'q yong'oq yog'ochi */
export function createAKMMesh(thirdPerson = false) {
  return assets.create('akm', () => {
    const grp = new THREE.Group();
    const { steel, darkSteel, darkWood, chrome, tritium } = sharedWeaponMaterials();

    const box = (w, h, d, mat, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      grp.add(m);
      return m;
    };
    const cyl = (r1, r2, len, mat, x, y, z, seg = 12) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, seg), mat);
      m.rotation.x = Math.PI / 2;
      m.position.set(x, y, z);
      grp.add(m);
      return m;
    };

    box(0.044, 0.060, 0.27, darkSteel, 0, -0.002, -0.04);
    cyl(0.022, 0.022, 0.248, steel, 0, 0.032, -0.038, 12).scale.set(1, 0.74, 1);

    const bolt = new THREE.Group();
    bolt.position.set(0.023, 0.024, -0.065);
    bolt.add(new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.018, 0.085), chrome));
    grp.add(bolt);

    const stock = box(0.040, 0.084, 0.26, darkWood, 0, -0.026, 0.21);
    stock.rotation.x = -0.095;
    box(0.034, 0.108, 0.046, darkWood, 0, -0.076, 0.048).rotation.x = 0.28;

    // Bo'rtma yog'och tirsak (palm swell) + 45° gaz bloki + qiya AKM uchligi
    box(0.048, 0.046, 0.192, darkWood, 0, -0.004, -0.265);
    cyl(0.021, 0.021, 0.165, darkWood, 0, 0.026, -0.255, 10);
    cyl(0.011, 0.011, 0.36, darkSteel, 0, 0.002, -0.495, 12);
    box(0.019, 0.038, 0.028, darkSteel, 0, 0.016, -0.375).rotation.x = -0.45;
    const slant = cyl(0.012, 0.013, 0.034, steel, 0, 0.003, -0.682, 10);
    slant.rotation.x = Math.PI / 2 + 0.18;

    // 7.62mm kuchli egilgan qovurg'ali po'lat magazin
    const mag = new THREE.Group();
    mag.position.set(0, -0.032, -0.13);
    const mTop = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.10, 0.060), steel);
    mTop.position.set(0, -0.048, -0.006); mTop.rotation.x = 0.24;
    const mBot = new THREE.Mesh(new THREE.BoxGeometry(0.033, 0.105, 0.058), steel);
    mBot.position.set(0, -0.130, -0.044); mBot.rotation.x = 0.48;
    for (let r = -1; r <= 1; r += 2) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.085, 0.010), darkSteel);
      rib.position.set(r * 0.018, -0.11, -0.03);
      rib.rotation.x = 0.42;
      mag.add(rib);
    }
    mag.add(mTop, mBot);
    grp.add(mag);

    box(0.026, 0.015, 0.042, darkSteel, 0, 0.054, -0.15);
    box(0.013, 0.045, 0.020, darkSteel, 0, 0.028, -0.62);
    box(0.0032, 0.018, 0.004, darkSteel, 0, 0.058, -0.62);
    if (!thirdPerson) box(0.0032, 0.0032, 0.003, tritium, 0, 0.066, -0.618);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.004, -0.71);
    grp.add(muzzle);

    grp.userData = { mag, bolt, muzzle, sightY: 0.066 };
    return grp;
  });
}

/** M4A1 Taktik Karbin (5.56x45mm) — Picatinny rels, teshikli RIS handguard, golografik kollimator va crane qo'ndoq */
export function createM4Mesh(thirdPerson = false) {
  return assets.create('m4', () => {
    const grp = new THREE.Group();
    const { steel, darkSteel, polymer, tanPoly, holoRed } = sharedWeaponMaterials();

    const box = (w, h, d, mat, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      grp.add(m);
      return m;
    };
    const cyl = (r1, r2, len, mat, x, y, z, seg = 12) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, seg), mat);
      m.rotation.x = Math.PI / 2;
      m.position.set(x, y, z);
      grp.add(m);
      return m;
    };

    // Upper & Lower Receiver + Picatinny rels tishlari
    box(0.044, 0.064, 0.23, darkSteel, 0, 0, -0.03);
    box(0.028, 0.010, 0.44, steel, 0, 0.038, -0.13);
    for (let t = 0; t < 12; t++) {
      box(0.030, 0.005, 0.012, darkSteel, 0, 0.045, 0.06 - t * 0.034);
    }

    // Teleskopik bufer trubasi va Crane SOPMOD qo'ndoq
    cyl(0.016, 0.016, 0.22, darkSteel, 0, 0.012, 0.19, 10);
    box(0.044, 0.095, 0.16, tanPoly, 0, -0.016, 0.23);
    box(0.046, 0.105, 0.018, polymer, 0, -0.020, 0.315);

    // Ergonomik polimer dasta + old vertikal taktik tutqich (foregrip)
    box(0.033, 0.105, 0.045, tanPoly, 0, -0.072, 0.042).rotation.x = 0.25;
    cyl(0.015, 0.014, 0.092, polymer, 0, -0.072, -0.26, 10).rotation.x = 0;

    // Silindrsimon Quad-Rail Handguard + M4 stvoli + A2 birdcage uchlik
    cyl(0.027, 0.027, 0.24, darkSteel, 0, 0.012, -0.265, 12);
    box(0.056, 0.014, 0.23, steel, 0, 0.012, -0.265);
    cyl(0.0095, 0.0095, 0.24, steel, 0, 0.012, -0.47, 12);
    cyl(0.013, 0.013, 0.052, darkSteel, 0, 0.012, -0.60, 10);

    // EOTech uslubidagi Golografik Kollimator Pritsel (Y = 0.076)
    const sightStart = grp.children.length;
    box(0.038, 0.018, 0.088, darkSteel, 0, 0.054, -0.05);
    for (const side of [-1, 1]) box(0.003, 0.036, 0.058, tanPoly, side * 0.019, 0.076, -0.05);
    box(0.041, 0.003, 0.058, tanPoly, 0, 0.094, -0.05);
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.028, 0.024),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
    );
    glass.position.set(0, 0.076, -0.05);
    grp.add(glass);
    const factorySight = new THREE.Group();
    factorySight.name = 'factory_reflex';
    factorySight.add(...grp.children.slice(sightStart));
    grp.add(factorySight);

    // STANAG 30 o'qli kulrang po'lat magazin
    const mag = new THREE.Group();
    mag.position.set(0, -0.032, -0.105);
    const stanag = new THREE.Mesh(new THREE.BoxGeometry(0.029, 0.155, 0.058), steel);
    stanag.position.set(0, -0.078, -0.010);
    stanag.rotation.x = 0.12;
    mag.add(stanag);
    grp.add(mag);

    const bolt = new THREE.Group();
    bolt.position.set(0.022, 0.016, -0.05);
    bolt.add(new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.018, 0.065), steel));
    grp.add(bolt);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.012, -0.63);
    grp.add(muzzle);

    grp.userData = { mag, bolt, muzzle, sightY: 0.076 };
    return grp;
  });
}

/** M590 12-Kalibrli Taktik Pompali Drobovik (qo'sh truba + harakatlanuvchi pompa tirsagi bilan) */
export function createShotgunMesh(thirdPerson = false) {
  return assets.create('shotgun', () => {
    const grp = new THREE.Group();
    const { steel, darkSteel, polymer, chrome, tritium } = sharedWeaponMaterials();

    const box = (w, h, d, mat, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      grp.add(m);
      return m;
    };
    const cyl = (r, len, mat, x, y, z, seg = 12) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
      m.rotation.x = Math.PI / 2;
      m.position.set(x, y, z);
      grp.add(m);
      return m;
    };

    box(0.044, 0.064, 0.24, darkSteel, 0, 0.005, -0.03);
    // Klassik yarim-egik taktik polimer qo'ndoq
    const stock = box(0.040, 0.082, 0.29, polymer, 0, -0.038, 0.21);
    stock.rotation.x = -0.18;
    box(0.042, 0.10, 0.022, polymer, 0, -0.058, 0.35);

    // Yuqori stvol + Ostki patron quvuri (tubular magazine) + issiqlik qalqoni
    cyl(0.0135, 0.54, darkSteel, 0, 0.022, -0.41, 14);
    cyl(0.0125, 0.50, steel, 0, -0.008, -0.39, 12);
    box(0.032, 0.038, 0.022, darkSteel, 0, 0.007, -0.61); // Barrel clamp

    // Yon patron ushlagichi (Side saddle — 5 ta qizil 12-gauge patron!)
    const shellRed = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45 });
    for (let s = 0; s < 5; s++) {
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.055, 8), shellRed);
      sh.position.set(-0.026, 0.008, 0.03 - s * 0.028);
      grp.add(sh);
    }

    // Harakatlanuvchi qovurg'ali pompa tirsagi (bolt sifatida ham orqaga-oldinga yuradi!)
    const bolt = new THREE.Group();
    bolt.position.set(0, -0.010, -0.30);
    const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.19, 12), polymer);
    pump.rotation.x = Math.PI / 2;
    bolt.add(pump);
    grp.add(bolt);

    const ejectPort = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.018, 0.072), chrome);
    ejectPort.position.set(0.021, 0.016, -0.045);
    grp.add(ejectPort);

    const mag = new THREE.Group();
    mag.position.set(0, -0.02, -0.10);
    grp.add(mag);

    // Ghost-ring temir nishon (Y = 0.052)
    box(0.020, 0.016, 0.022, darkSteel, 0, 0.045, 0.04);
    box(0.006, 0.016, 0.010, darkSteel, 0, 0.045, -0.65);
    if (!thirdPerson) box(0.0034, 0.0034, 0.003, tritium, 0, 0.052, -0.646);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.022, -0.69);
    grp.add(muzzle);

    grp.userData = { mag, bolt, muzzle, sightY: 0.052 };
    return grp;
  });
}

/** SVD Dragunov va SV-98 Mergan Miltig'i */
export function createSVDMesh(thirdPerson = false, tacticalGreen = false) {
  return assets.create(tacticalGreen ? 'sv98' : 'svd', () => {
    const g = new THREE.Group();
    const { steel, darkSteel, wood, olivePoly, polymer } = sharedWeaponMaterials();
    const stockMat = tacticalGreen ? olivePoly : wood;
    const scopeGrey = new THREE.MeshStandardMaterial({ color: tacticalGreen ? 0x22272e : 0x434b54, metalness: 0.75, roughness: 0.32 });
    const lensMat = new THREE.MeshStandardMaterial({ color: 0x1d4e66, metalness: 0.95, roughness: 0.06 });

    const box = (w, h, d, mat, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };
    const cyl = (r, len, mat, x, y, z, seg = 12) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
      m.rotation.x = Math.PI / 2;
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };

    box(0.042, 0.058, 0.315, steel, 0, 0, -0.05);
    box(0.038, 0.030, 0.30, stockMat, 0, 0.012, 0.24);
    box(0.042, 0.024, 0.11, polymer, 0, 0.034, 0.22);
    box(0.038, 0.026, 0.30, stockMat, 0, -0.052, 0.24);
    box(0.040, 0.10, 0.032, polymer, 0, -0.02, 0.385);
    box(0.034, 0.095, 0.042, stockMat, 0, -0.055, 0.06).rotation.x = 0.22;

    box(0.044, 0.048, 0.30, stockMat, 0, 0.002, -0.35);
    for (let s = 0; s < 5; s++) {
      box(0.047, 0.010, 0.026, polymer, 0, 0.010, -0.24 - s * 0.048);
    }
    cyl(0.010, 0.48, darkSteel, 0, 0.005, -0.71, 12);
    cyl(0.015, 0.095, darkSteel, 0, 0.005, -0.96, 10);

    // Yig'ilgan taktik soshka (bipod)
    if (tacticalGreen) {
      cyl(0.005, 0.22, darkSteel, -0.022, -0.028, -0.46, 8);
      cyl(0.005, 0.22, darkSteel, 0.022, -0.028, -0.46, 8);
    }

    const bolt = new THREE.Group();
    bolt.position.set(0.023, 0.022, -0.06);
    bolt.add(new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.016, 0.085), steel));
    g.add(bolt);

    const mag = new THREE.Group();
    mag.position.set(0, -0.032, -0.14);
    const mBox = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.096, 0.074), darkSteel);
    mBox.position.set(0, -0.045, -0.005);
    mBox.rotation.x = 0.12;
    mag.add(mBox);
    g.add(mag);

    box(0.014, 0.050, 0.095, scopeGrey, -0.014, 0.048, -0.06);
    cyl(0.022, 0.28, scopeGrey, 0, 0.078, -0.08, 14);
    cyl(0.028, 0.058, scopeGrey, 0, 0.078, -0.23, 14);
    cyl(0.024, 0.050, polymer, 0, 0.078, 0.068, 14);
    box(0.018, 0.022, 0.018, darkSteel, 0, 0.104, -0.08);
    if (!thirdPerson) {
      cyl(0.020, 0.006, lensMat, 0, 0.078, 0.094, 14);
    }

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.005, -1.00);
    g.add(muzzle);

    g.userData = { mag, bolt, muzzle, sightY: 0.078 };
    return g;
  });
}

export function createMakarovMesh(suppressed = false) {
  const g = new THREE.Group();
  const { steel, bakelite, tritium } = sharedWeaponMaterials();

  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.029, 0.034, 0.176), steel);
  slide.position.set(0, 0.024, -0.055);
  g.add(slide);

  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.022, 0.145), steel);
  frame.position.set(0, 0.001, -0.045);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.022, 0.046), steel);
  guard.position.set(0, -0.018, -0.032);
  g.add(frame, guard);

  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.029, 0.096, 0.043), bakelite);
  grip.position.set(0, -0.048, 0.012); grip.rotation.x = 0.22;
  g.add(grip);

  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.086, 0.034), steel);
  mag.position.set(0, -0.052, 0.013); mag.rotation.x = 0.22;
  g.add(mag);

  const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.135, 12), steel);
  suppressor.rotation.x = Math.PI / 2;
  suppressor.position.set(0, 0.024, -0.205);
  suppressor.visible = suppressed;
  g.add(suppressor);

  const rsL = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.008, 0.008), steel);
  rsL.position.set(-0.006, 0.045, 0.022);
  const rsR = rsL.clone(); rsR.position.x = 0.006;
  const fs = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.009, 0.006), steel);
  fs.position.set(0, 0.045, -0.132);
  const dot = new THREE.Mesh(new THREE.BoxGeometry(0.0028, 0.0028, 0.003), tritium);
  dot.position.set(0, 0.047, -0.130);
  g.add(rsL, rsR, fs, dot);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.024, suppressed ? -0.275 : -0.155);
  g.add(muzzle);

  g.userData = { mag, bolt: slide, muzzle, suppressor, sightY: 0.047 };
  return g;
}

export function createPKMMesh() {
  return assets.create('pkm', () => {
    const g = new THREE.Group();
    const { steel, wood, tritium } = sharedWeaponMaterials();
    const ammoGreen = new THREE.MeshStandardMaterial({ color: 0x344a2e, metalness: 0.42, roughness: 0.55 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xdca83a, metalness: 0.90, roughness: 0.24 });
    const copper = new THREE.MeshStandardMaterial({ color: 0xb86b35, metalness: 0.85, roughness: 0.28 });

    const box = (w, h, d, mat, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };
    const cyl = (r, len, mat, x, y, z, seg = 12) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
      m.rotation.x = Math.PI / 2;
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };

    box(0.056, 0.072, 0.34, steel, 0, 0, -0.06);
    box(0.052, 0.024, 0.30, steel, 0, 0.044, -0.06);
    box(0.040, 0.032, 0.28, wood, 0, 0.008, 0.24);
    box(0.040, 0.028, 0.28, wood, 0, -0.056, 0.24);
    box(0.042, 0.105, 0.032, wood, 0, -0.024, 0.38);
    box(0.036, 0.10, 0.046, wood, 0, -0.072, 0.06).rotation.x = 0.24;

    cyl(0.0125, 0.54, steel, 0, 0.008, -0.49, 12);
    cyl(0.016, 0.085, steel, 0, 0.008, -0.78, 10);
    cyl(0.011, 0.42, steel, 0, -0.022, -0.42, 10);
    box(0.018, 0.048, 0.085, wood, 0.026, 0.068, -0.26);
    cyl(0.006, 0.35, steel, -0.023, -0.032, -0.56, 8);
    cyl(0.006, 0.35, steel, 0.023, -0.032, -0.56, 8);

    const mag = new THREE.Group();
    mag.position.set(0, -0.042, -0.10);
    const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.136, 0.148), ammoGreen);
    boxMesh.position.set(0, -0.068, 0);
    mag.add(boxMesh);
    for (let b = 0; b < 6; b++) {
      const round = new THREE.Group();
      const caseM = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.006, 0.042, 8), brass);
      caseM.rotation.x = Math.PI / 2;
      const tipM = new THREE.Mesh(new THREE.ConeGeometry(0.0052, 0.018, 8), copper);
      tipM.rotation.x = -Math.PI / 2;
      tipM.position.z = -0.028;
      round.add(caseM, tipM);
      round.position.set(0.052 - b * 0.006, -0.008 + b * 0.011, -0.015);
      mag.add(round);
    }
    g.add(mag);

    const bolt = new THREE.Group();
    bolt.position.set(0.032, 0.015, -0.08);
    bolt.add(new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.018, 0.082), steel));
    g.add(bolt);

    box(0.032, 0.016, 0.032, steel, 0, 0.062, -0.16);
    box(0.009, 0.012, 0.008, steel, -0.009, 0.073, -0.16);
    box(0.009, 0.012, 0.008, steel, 0.009, 0.073, -0.16);
    box(0.012, 0.046, 0.018, steel, 0, 0.036, -0.71);
    box(0.0036, 0.018, 0.004, steel, 0, 0.066, -0.71);
    box(0.0032, 0.0032, 0.003, tritium, 0, 0.074, -0.708);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.008, -0.84);
    g.add(muzzle);

    g.userData = { mag, bolt, muzzle, sightY: 0.074 };
    return g;
  });
}

export function createRPG7Mesh() {
  return assets.create('rpg7', () => {
    const g = new THREE.Group();
    const { steel, wood } = sharedWeaponMaterials();
    const warheadGreen = new THREE.MeshStandardMaterial({ color: 0x3e5933, roughness: 0.48, metalness: 0.32 });

    const cyl = (r1, r2, len, mat, x, y, z, seg = 14) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, seg), mat);
      m.rotation.x = Math.PI / 2;
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };
    const box = (w, h, d, mat, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };

    cyl(0.025, 0.025, 0.43, steel, 0, 0, -0.22);
    cyl(0.031, 0.031, 0.34, wood, 0, 0, 0.14);
    cyl(0.0325, 0.0325, 0.018, steel, 0, 0, 0.02);
    cyl(0.0325, 0.0325, 0.018, steel, 0, 0, 0.25);
    cyl(0.023, 0.045, 0.19, steel, 0, 0, 0.405);

    box(0.032, 0.105, 0.042, wood, 0, -0.072, -0.08).rotation.x = 0.18;
    box(0.030, 0.095, 0.040, steel, 0, -0.068, -0.26).rotation.x = 0.12;
    box(0.032, 0.046, 0.008, steel, 0, 0.056, -0.36);
    box(0.004, 0.024, 0.006, steel, 0, 0.072, -0.36);
    box(0.026, 0.036, 0.008, steel, 0, 0.056, -0.06);

    const mag = new THREE.Group();
    mag.position.set(0, 0, -0.45);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 12), warheadGreen);
    stem.rotation.x = Math.PI / 2; stem.position.z = -0.06;
    const coneBack = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.018, 0.16, 14), warheadGreen);
    coneBack.rotation.x = Math.PI / 2; coneBack.position.z = -0.20;
    const coneFront = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.056, 0.21, 14), warheadGreen);
    coneFront.rotation.x = Math.PI / 2; coneFront.position.z = -0.385;
    const fuze = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.010, 0.035, 10), steel);
    fuze.rotation.x = Math.PI / 2; fuze.position.z = -0.505;
    mag.add(stem, coneBack, coneFront, fuze);
    g.add(mag);

    const bolt = new THREE.Object3D();
    g.add(bolt);
    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0, -0.92);
    g.add(muzzle);

    g.userData = { mag, bolt, muzzle, sightY: 0.078 };
    return g;
  });
}

const WORLD_GLB_SPECS = {
  aksu:   { key: 'weapon_enemy_aksu', targetLength: 0.72, rotY: 0,       offset: { x: 0, y: -0.015, z: -0.22 } },
  orsis:  { key: 'weapon_orsis',      targetLength: 1.15, rotY: 0,       offset: { x: 0, y: -0.010, z: -0.32 } },
  sniper: { key: 'weapon_orsis',      targetLength: 1.15, rotY: 0,       offset: { x: 0, y: -0.010, z: -0.32 } },
  rpg:    { key: 'weapon_enemy_rpg',  targetLength: 0.98, rotY: 0,       offset: { x: 0, y: -0.010, z: -0.22 } },
  pm:     { key: 'weapon_lebedev',    targetLength: 0.22, rotY: 0,       offset: { x: 0, y: -0.010, z: -0.05 } },
  sr3m:   { key: 'weapon_sr3m',       targetLength: 0.76, rotY: 0,       offset: { x: 0, y: -0.018, z: -0.22 } },
  vityaz: { key: 'weapon_vityaz',     targetLength: 0.70, rotY: 0,       offset: { x: 0, y: -0.015, z: -0.20 } },
  pkp:    { key: 'weapon_pkp',        targetLength: 1.06, rotY: Math.PI, offset: { x: 0, y: -0.020, z: -0.26 } },
  ak74:   { key: 'weapon_ak74',       targetLength: 0.86, rotY: 0,       offset: { x: 0, y: -0.020, z: -0.24 } },
  svd:    { key: 'weapon_svd',        targetLength: 1.08, rotY: Math.PI, offset: { x: 0, y: -0.015, z: -0.28 } },
  pkm:    { key: 'weapon_pkm',        targetLength: 1.02, rotY: 0,       offset: { x: 0, y: -0.020, z: -0.24 } },
};

/** 3-shaxs askarlari va Yerdan Qurol Olish (Weapon Pickup) tizimi uchun mos 3D model generatori (real GLB bilan!) */
export function createWorldWeaponMesh(weaponId = 'ak74') {
  let base;
  if (weaponId === 'akm') base = createAKMMesh(true);
  else if (weaponId === 'm4' || weaponId === 'vityaz') base = createM4Mesh(true);
  else if (weaponId === 'sr3m') base = createAK74Mesh(true, true);
  else if (weaponId === 'aksu') base = createAK74Mesh(true, false);
  else if (weaponId === 'shotgun') base = createShotgunMesh(true);
  else if (weaponId === 'svd') base = createSVDMesh(true, false);
  else if (weaponId === 'sniper' || weaponId === 'orsis') base = createSVDMesh(true, true);
  else if (weaponId === 'pkm' || weaponId === 'pkp') base = createPKMMesh();
  else if (weaponId === 'rpg') base = createRPG7Mesh();
  else if (weaponId === 'pm') base = createMakarovMesh(false);
  else base = createAK74Mesh(true, false);

  const spec = WORLD_GLB_SPECS[weaponId];
  if (spec) {
    assets.attachWhenReady(
      spec.key,
      { mode: 'weapon', targetLength: spec.targetLength, rotY: spec.rotY, offset: spec.offset },
      (glb) => {
        const muzzle = base.userData?.muzzle;
        for (const ch of base.children) {
          if (ch === muzzle) continue;
          ch.visible = false;
        }
        base.add(glb);
      }
    );
  }
  return base;
}

export const WEAPON_CATALOG = {
  ak74:    { name: 'AK-74',           caliber: '5.45×39MM',  defaultMag: 30,  defaultRes: 120 },
  aksu:    { name: 'AKS-74U',         caliber: '5.45×39MM',  defaultMag: 30,  defaultRes: 120 },
  sr3m:    { name: 'SR-3M VIKHR',     caliber: '9×39MM SP-6', defaultMag: 30, defaultRes: 150 },
  vityaz:  { name: 'PP-19 VITYAZ',    caliber: '9×19MM',     defaultMag: 30,  defaultRes: 150 },
  akm:     { name: 'AKM 7.62',        caliber: '7.62×39MM',  defaultMag: 30,  defaultRes: 90 },
  m4:      { name: 'M4A1 KARBIN',     caliber: '5.56×45MM',  defaultMag: 30,  defaultRes: 120 },
  shotgun: { name: 'M590 DROBOVIK',   caliber: '12-KALIBR',  defaultMag: 8,   defaultRes: 32 },
  svd:     { name: 'SVD DRAGUNOV',    caliber: '7.62×54R',   defaultMag: 10,  defaultRes: 40 },
  orsis:   { name: 'ORSIS T-5000M',   caliber: '.338 LAPUA', defaultMag: 5,   defaultRes: 25 },
  sniper:  { name: 'ORSIS T-5000M',   caliber: '.338 LAPUA', defaultMag: 5,   defaultRes: 25 },
  pkp:     { name: 'PKP PECHENEG',    caliber: '7.62×54R',   defaultMag: 100, defaultRes: 200 },
  pkm:     { name: 'PKM PULEMYOT',    caliber: '7.62×54R',   defaultMag: 100, defaultRes: 200 },
  rpg:     { name: 'RPG-7',           caliber: '40MM PG-7V', defaultMag: 1,   defaultRes: 3 },
  pm:      { name: 'PL-15 LEBEDEV',   caliber: '9×19MM',     defaultMag: 14,  defaultRes: 42 },
};

function buildTacticalHand(isLeft, gloveMat, guardMat, watchFaceMat) {
  const hand = new THREE.Group();
  const side = isLeft ? 1 : -1;

  const palm = new THREE.Mesh(new RoundedBoxGeometry(0.060, 0.032, 0.078, 2, 0.012), gloveMat);
  const knucklePlate = new THREE.Mesh(new RoundedBoxGeometry(0.054, 0.011, 0.026, 2, 0.004), guardMat);
  knucklePlate.position.set(0, 0.018, -0.022);
  hand.add(palm, knucklePlate);

  for (let f = 0; f < 4; f++) {
    const x = side * (-0.021 + f * 0.014);
    const length = [0.039, 0.043, 0.040, 0.033][f];
    const extended = !isLeft && f === 0;
    const path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, 0.001, -0.026),
      new THREE.Vector3(x, -0.003, -0.026 - length * 0.66),
      new THREE.Vector3(x + side * 0.003, extended ? -0.009 : -0.021, -0.026 - length),
      new THREE.Vector3(x + side * 0.006, extended ? -0.012 : -0.032, -0.026 - length * (extended ? 1.12 : 0.72)),
    ]);
    const finger = new THREE.Mesh(new THREE.TubeGeometry(path, 8, 0.0067, 8, false), gloveMat);
    const joint = new THREE.Group();
    joint.position.set(x, 0.001, -0.026);
    finger.position.copy(joint.position).negate();
    joint.add(finger);
    (hand.userData.fingers ??= []).push(joint);
    hand.add(joint);
  }
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0075, 0.028, 3, 6), gloveMat);
  thumb.position.set(side * 0.032, 0.006, -0.018);
  thumb.rotation.set(0.45, side * -0.45, side * 0.55);
  hand.add(thumb);

  if (isLeft) {
    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.022, 12), guardMat);
    strap.rotation.x = Math.PI / 2;
    strap.position.set(0, 0, 0.052);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.008, 12), guardMat);
    dial.position.set(0.018, 0.028, 0.052);
    dial.rotation.z = -0.45;
    const screen = new THREE.Mesh(new THREE.CircleGeometry(0.012, 10), watchFaceMat);
    screen.rotation.x = -Math.PI / 2;
    screen.position.y = 0.005;
    dial.add(screen);
    hand.add(strap, dial);
  }
  return hand;
}

/**
 * [L] 1-Shaxs 3D Taktik Avto-Injektor ("Ukol" shprisi):
 * Chap qo'lda ko'tarilib bosiladigan yashil zardobli harbiy tibbiy shpris.
 */
function buildStimInjectorMesh(sleeveMat, gloveMat, guardMat, watchFaceMat) {
  const root = new THREE.Group();
  root.name = 'vm_stim_injector';

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x333c48, metalness: 0.88, roughness: 0.26 });
  const darkCapMat = new THREE.MeshStandardMaterial({ color: 0x181c22, metalness: 0.45, roughness: 0.55 });
  const redCapMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.35, roughness: 0.42 });
  const needleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.96, roughness: 0.12 });
  const glassMat = new THREE.MeshBasicMaterial({ color: 0x86efac, transparent: true, opacity: 0.32 });
  const serumMat = new THREE.MeshBasicMaterial({ color: 0x22ff77 });

  const syringe = new THREE.Group();
  // Asosiy alyuminiy silindr korpus
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.145, 14), metalMat);
  const windowCut = new THREE.Mesh(new THREE.CylinderGeometry(0.0156, 0.0156, 0.068, 14), glassMat);
  windowCut.position.y = 0.008;
  const serumCore = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 0.062, 12), serumMat);
  serumCore.position.y = 0.008;

  // Tutqich halqalari
  const collarTop = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.017, 0.018, 14), darkCapMat);
  collarTop.position.y = 0.068;
  const collarBot = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.013, 0.022, 14), redCapMat);
  collarBot.position.y = -0.076;
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0008, 0.032, 8), needleMat);
  needle.position.y = -0.098;

  // Yuqori qizil porshen tugmasi (bosilganda pastga tushadi)
  const plunger = new THREE.Group();
  plunger.position.set(0, 0.092, 0);
  const pStem = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.028, 10), needleMat);
  const pButton = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.012, 12), redCapMat);
  pButton.position.y = 0.016;
  plunger.add(pStem, pButton);

  syringe.add(body, windowCut, serumCore, collarTop, collarBot, needle, plunger);
  syringe.rotation.set(0.24, -0.18, -0.28);
  root.add(syringe);

  // Shprisni ushlagan taktik qo'lqop va bilak
  const hand = buildTacticalHand(true, gloveMat, guardMat, watchFaceMat);
  hand.position.set(-0.016, -0.008, 0.028);
  hand.rotation.set(0.32, 0.48, -1.15);
  const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.36, 10), sleeveMat);
  forearm.rotation.set(0.55, 0.32, -0.45);
  forearm.position.set(-0.085, -0.135, 0.165);

  const glowLight = new THREE.PointLight(0x22ff77, 0, 1.2);
  glowLight.position.set(0.02, 0.02, 0.04);

  root.add(hand, forearm, glowLight);
  root.userData = { plunger, serumCore, glowLight };
  root.traverse((n) => {
    if (n.isMesh) n.frustumCulled = false;
  });
  return root;
}

export class FirstPersonWeapons {
  constructor(worldScene) {
    this.worldScene = worldScene;
    this.vmScene = new THREE.Scene();
    this.vmCamera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.02, 6);

    this.hemi = new THREE.HemisphereLight(0xb9c9da, 0x4a3e34, 1.40);
    this.dir = new THREE.DirectionalLight(0xfff4e2, 2.30);
    this.dir.position.set(1.6, 3.2, 2.2);
    this.rim = new THREE.DirectionalLight(0x9fc5ee, 1.05);
    this.rim.position.set(-2.0, 1.2, -1.5);
    this.vmScene.add(this.hemi, this.dir, this.rim);

    this.holder = new THREE.Group();
    this.vmScene.add(this.holder);

    const fab = pbr.fabricTextures(3, 3);
    // Tarpedaning rasmga mos Multicam yashil-xaki yengi va to'q zaytun taktik qo'lqopi!
    const sleeveCamoTex = getCamoTexture('multicam');

    const sleeveMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: sleeveCamoTex, bumpMap: fab.bumpMap, bumpScale: 0.014, roughness: 0.84 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x2d332b, bumpMap: fab.bumpMap, bumpScale: 0.009, roughness: 0.54, metalness: 0.14 });
    const guardMat = new THREE.MeshStandardMaterial({ color: 0x1e231e, roughness: 0.35, metalness: 0.72 });
    const watchFaceMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    const armGeo = new THREE.LatheGeometry([[0.032, -0.21], [0.035, -0.197], [0.034, -0.18], [0.041, -0.15], [0.039, -0.13], [0.047, -0.055], [0.044, -0.036], [0.048, 0.008], [0.045, 0.026], [0.049, 0.15], [0.047, 0.21]].map(([r, y]) => new THREE.Vector2(r, y)), 14);
    armGeo.rotateX(Math.PI / 2);
    this.rArm = new THREE.Mesh(armGeo, sleeveMat);
    this.lArm = new THREE.Mesh(armGeo, sleeveMat);
    this.rHand = buildTacticalHand(false, gloveMat, guardMat, watchFaceMat);
    this.lHand = buildTacticalHand(true, gloveMat, guardMat, watchFaceMat);

    this.armsGroup = new THREE.Group();
    this.armsGroup.add(this.rArm, this.lArm, this.rHand, this.lHand);
    this.holder.add(this.armsGroup);
    this.headBobEnabled = true;

    // [L] 1-shaxs 3D Taktik Ukol (shpris) modeli va taymeri
    this.stimInjector = buildStimInjectorMesh(sleeveMat, gloveMat, guardMat, watchFaceMat);
    this.stimInjector.visible = false;
    this.vmScene.add(this.stimInjector);
    this.stimT = 0;
    this.stimDuration = 0.84;

    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffd275, transparent: true, opacity: 0.94,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false,
    });
    this.flashMesh = new THREE.Group();
    const f1 = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), flashMat);
    const f2 = f1.clone(); f2.rotation.y = Math.PI / 2;
    const f3 = f1.clone(); f3.rotation.z = Math.PI / 4;
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
    );
    this.flashMesh.add(f1, f2, f3, core);
    this.flashMesh.visible = false;
    this.vmFlashLight = new THREE.PointLight(0xffa43b, 0, 3.4);
    this.vmScene.add(this.vmFlashLight);

    this.worldFlashLight = new THREE.PointLight(0xffa43b, 0, 16);
    this.worldScene.add(this.worldFlashLight);

    // Barcha qurollar 1-shaxs ko'rinishi modellari (OPER 707 + Dushman trofey qurollari)
    this.meshes = {
      ak74: createAK74Mesh(false, false),
      aksu: createAK74Mesh(false, false),
      sr3m: createAK74Mesh(false, true),
      vityaz: createM4Mesh(false),
      akm: createAKMMesh(false),
      m4: createM4Mesh(false),
      shotgun: createShotgunMesh(false),
      svd: createSVDMesh(false, false),
      orsis: createSVDMesh(false, true),
      sniper: createSVDMesh(false, true),
      pm: createMakarovMesh(false),
      pkp: createPKMMesh(),
      pkm: createPKMMesh(),
      rpg: createRPG7Mesh(),
    };
    for (const m of Object.values(this.meshes)) this.holder.add(m);

    // Real GLB qurol modellarini faqat qo'lga olinganda (lazy on-demand) yuklash!
    this._glbSpecs = {
      ak74:   { key: 'weapon_ak74',       targetLength: 0.86, rotY: 0,        offset: { x: 0, y: -0.025, z: -0.22 } },
      aksu:   { key: 'weapon_enemy_aksu', targetLength: 0.72, rotY: 0,        offset: { x: 0, y: -0.020, z: -0.19 } },
      sr3m:   { key: 'weapon_sr3m',       targetLength: 0.80, rotY: 0,        offset: { x: 0, y: -0.022, z: -0.21 } },
      vityaz: { key: 'weapon_vityaz',     targetLength: 0.74, rotY: 0,        offset: { x: 0, y: -0.020, z: -0.19 } },
      akm:    { key: 'weapon_ak74',       targetLength: 0.88, rotY: 0,        offset: { x: 0, y: -0.025, z: -0.22 } },
      svd:    { key: 'weapon_svd',        targetLength: 1.08, rotY: Math.PI,  offset: { x: 0, y: -0.020, z: -0.25 } },
      orsis:  { key: 'weapon_orsis',      targetLength: 1.14, rotY: 0,        offset: { x: 0, y: -0.018, z: -0.26 } },
      sniper: { key: 'weapon_orsis',      targetLength: 1.14, rotY: 0,        offset: { x: 0, y: -0.018, z: -0.26 } },
      pkp:    { key: 'weapon_pkp',        targetLength: 1.04, rotY: Math.PI,  offset: { x: 0, y: -0.022, z: -0.23 } },
      pkm:    { key: 'weapon_pkm',        targetLength: 1.02, rotY: 0,        offset: { x: 0, y: -0.025, z: -0.22 } },
      pm:     { key: 'weapon_lebedev',    targetLength: 0.22, rotY: 0,        offset: { x: 0, y: -0.008, z: -0.06 } },
      // MUHIM TUZATISH: rpg7.glb da Ojiva (jangovar kallak) -X da joylashgan -> rotY: Math.PI uni aniq -Z (oldinga) qaratadi!
      rpg:    { key: 'weapon_rpg',        targetLength: 1.05, rotY: Math.PI,  offset: { x: 0, y: -0.020, z: -0.20 } },
    };
    this._glbRequested = new Set();

    this.loadoutType = 'standard';
    this.configureLoadout('standard');
  }

  _ensureWeaponGLB(id) {
    if (this._glbRequested.has(id)) return;
    const s = this._glbSpecs?.[id];
    const targetGroup = this.meshes?.[id];
    if (!s || !targetGroup) return;
    this._glbRequested.add(id);

    assets.attachWhenReady(
      s.key,
      {
        mode: 'weapon',
        targetLength: s.targetLength,
        rotY: s.rotY,
        offset: s.offset,
        isViewmodel: true,
      },
      (glb) => {
        const muzzle = targetGroup.userData?.muzzle;
        const suppressor = targetGroup.userData?.suppressor;
        for (const ch of targetGroup.children) {
          if (ch === muzzle || ch === suppressor || ch.name === 'gunsmith_attachments_root') continue;
          ch.visible = false;
        }
        glb.name = `glb_${id}`;
        targetGroup.userData.hasGLB = true;
        // RPG-7 GLB ichidagi Ojiva (granata kallagi) tugaganda yashirinishi uchun bog'lab qo'yamiz
        targetGroup.add(glb);
        // GLB qurolning haqiqiy stvol uchini (minZ) hisoblab muzzle nuqtasini aniq stvol uchiga mahkamlaymiz!
        if (muzzle) {
          glb.updateMatrixWorld(true);
          targetGroup.updateMatrixWorld(true);
          const invParent = targetGroup.matrixWorld.clone().invert();
          const gBox = new THREE.Box3();
          const tmpBox = new THREE.Box3();
          glb.traverse((n) => {
            if (!n.isMesh || !n.geometry) return;
            n.geometry.computeBoundingBox();
            tmpBox.copy(n.geometry.boundingBox).applyMatrix4(n.matrixWorld).applyMatrix4(invParent);
            gBox.union(tmpBox);
          });
          if (!gBox.isEmpty() && isFinite(gBox.min.z)) {
            const supExtra = targetGroup.userData?.suppressor?.visible ? -0.14 : 0;
            const barrelY = THREE.MathUtils.clamp(gBox.min.y + (gBox.max.y - gBox.min.y) * 0.62, -0.015, 0.048);
            muzzle.position.set(0, barrelY, gBox.min.z - 0.012 + supExtra);
            // GLB qurolning aniq pritsel balandligi — ADS (metkalab otish) aynan ekran markaziga tushadi!
            targetGroup.userData.sightY = THREE.MathUtils.clamp(gBox.max.y - 0.008, 0.046, 0.108);
          }
        }
        if (id === 'rpg') {
          const warheadParts = [];
          glb.traverse((n) => {
            if (n.isMesh && /ojiva/i.test(n.name || '')) warheadParts.push(n);
          });
          targetGroup.userData.glbWarheadParts = warheadParts;
          targetGroup.userData.roundTracks = warheadParts.map(node => {
            const parent = node.parent;
            const from = parent.worldToLocal(targetGroup.localToWorld(new THREE.Vector3(-0.09, -0.12, -0.24)));
            const origin = parent.worldToLocal(targetGroup.localToWorld(new THREE.Vector3()));
            return { node, rest: node.position.clone(), offset: from.sub(origin) };
          });
          const curMag = this.weapons?.find((w) => w.id === 'rpg')?.mag ?? 1;
          for (const wp of warheadParts) wp.visible = curMag > 0;
        }
        const magazineName = id === 'vityaz' ? 'Mag' : id === 'sr3m' ? 'magaz' : null;
        const magazine = magazineName && glb.getObjectByName(magazineName);
        if (magazine) {
          const parent = magazine.parent;
          const worldOrigin = targetGroup.localToWorld(new THREE.Vector3());
          const worldDrop = targetGroup.localToWorld(new THREE.Vector3(0, -0.23, 0));
          const drop = parent.worldToLocal(worldDrop).sub(parent.worldToLocal(worldOrigin));
          targetGroup.userData.glbMagazine = { node: magazine, rest: magazine.position.clone(), drop };
        }
        const curSpec = this.weapons?.find((w) => w.id === id);
        applyAttachments3D(targetGroup, id, null, { forceSuppressed: !!curSpec?.suppressed });
      },
      () => this._glbRequested.delete(id)
    );
  }

  _buildWeaponSpec(id, suppressed = false) {
    const targetMesh = id === 'sniper' ? this.meshes.sniper : (this.meshes[id] || this.meshes.ak74);
    applyAttachments3D(targetMesh, id, null, { forceSuppressed: suppressed });
    const alignY = (mesh, fallback) => -(mesh?.userData?.sightY || fallback);
    let spec;

    if (id === 'sr3m') {
      spec = {
        id: 'sr3m', name: 'SR-3M VIKHR', caliber: '9×39MM SP-6', suppressed: true, scoped: false,
        adsFov: 48, auto: true, rpm: 780, damage: 43, pellets: 1,
        mag: 30, magMax: 30, reserve: 150, reserveMax: 210, reloadTime: 1.95,
        hipSpread: 0.016, adsSpread: 0.0014, recoilUp: 0.015, recoilSide: 0.005,
        hipPos: new THREE.Vector3(0.168, -0.158, -0.31),
        adsPos: new THREE.Vector3(0, alignY(this.meshes.sr3m, 0.066), -0.24),
        mesh: this.meshes.sr3m,
      };
    } else if (id === 'vityaz') {
      spec = {
        id: 'vityaz', name: 'PP-19 VITYAZ', caliber: '9×19MM 7N21', suppressed: false, scoped: false,
        adsFov: 52, auto: true, rpm: 820, damage: 34, pellets: 1,
        mag: 30, magMax: 30, reserve: 150, reserveMax: 210, reloadTime: 1.75,
        hipSpread: 0.014, adsSpread: 0.0016, recoilUp: 0.013, recoilSide: 0.0045,
        hipPos: new THREE.Vector3(0.165, -0.156, -0.30),
        adsPos: new THREE.Vector3(0, alignY(this.meshes.vityaz, 0.072), -0.23),
        mesh: this.meshes.vityaz,
      };
    } else if (id === 'aksu') {
      spec = {
        id: 'aksu', name: 'AKS-74U', caliber: '5.45×39MM', suppressed: false, scoped: false,
        adsFov: 52, auto: true, rpm: 700, damage: 36, pellets: 1,
        mag: 30, magMax: 30, reserve: 150, reserveMax: 210, reloadTime: 2.00,
        hipSpread: 0.022, adsSpread: 0.0022, recoilUp: 0.021, recoilSide: 0.0085,
        hipPos: new THREE.Vector3(0.172, -0.160, -0.31),
        adsPos: new THREE.Vector3(0, alignY(this.meshes.aksu, 0.066), -0.24),
        mesh: this.meshes.aksu,
      };
    } else if (id === 'akm') {
      spec = {
        id: 'akm', name: 'AKM 7.62', caliber: '7.62×39MM', suppressed: false, scoped: false,
        adsFov: 50, auto: true, rpm: 560, damage: 46, pellets: 1,
        mag: 30, magMax: 30, reserve: 120, reserveMax: 180, reloadTime: 2.35,
        hipSpread: 0.024, adsSpread: 0.0022, recoilUp: 0.023, recoilSide: 0.008,
        hipPos: new THREE.Vector3(0.176, -0.162, -0.33),
        adsPos: new THREE.Vector3(0, alignY(this.meshes.akm, 0.066), -0.26),
        mesh: this.meshes.akm,
      };
    } else if (id === 'm4') {
      spec = {
        id: 'm4', name: 'M4A1 KARBIN', caliber: '5.56×45MM', suppressed: false, scoped: false,
        adsFov: 48, auto: true, rpm: 740, damage: 36, pellets: 1,
        mag: 30, magMax: 30, reserve: 150, reserveMax: 210, reloadTime: 2.05,
        hipSpread: 0.018, adsSpread: 0.0015, recoilUp: 0.016, recoilSide: 0.0055,
        hipPos: new THREE.Vector3(0.172, -0.160, -0.32),
        adsPos: new THREE.Vector3(0, alignY(this.meshes.m4, 0.076), -0.24),
        mesh: this.meshes.m4,
      };
    } else if (id === 'shotgun') {
      spec = {
        id: 'shotgun', name: 'M590 DROBOVIK', caliber: '12-KALIBR', suppressed: false, scoped: false,
        adsFov: 54, auto: false, rpm: 92, damage: 24, pellets: 8,
        mag: 8, magMax: 8, reserve: 32, reserveMax: 48, reloadTime: 2.55,
        hipSpread: 0.050, adsSpread: 0.034, recoilUp: 0.052, recoilSide: 0.011,
        hipPos: new THREE.Vector3(0.180, -0.166, -0.32),
        adsPos: new THREE.Vector3(0, alignY(this.meshes.shotgun, 0.052), -0.25),
        mesh: this.meshes.shotgun,
      };
    } else if (id === 'svd' || id === 'orsis' || id === 'sniper') {
      const isOrsis = id === 'orsis' || id === 'sniper';
      const mesh = id === 'orsis' ? this.meshes.orsis : isOrsis ? this.meshes.sniper : this.meshes.svd;
      spec = {
        id, name: isOrsis ? 'ORSIS T-5000M' : 'SVD DRAGUNOV', caliber: isOrsis ? '.338 LAPUA' : '7.62×54R',
        suppressed: false, scoped: true,
        adsFov: isOrsis ? 14 : 19, auto: false, rpm: isOrsis ? 48 : 88, damage: isOrsis ? 185 : 135, pellets: 1,
        mag: isOrsis ? 5 : 10, magMax: isOrsis ? 5 : 10, reserve: isOrsis ? 30 : 50, reserveMax: isOrsis ? 45 : 70,
        reloadTime: isOrsis ? 2.75 : 2.65,
        hipSpread: 0.018, adsSpread: 0.00006, recoilUp: isOrsis ? 0.082 : 0.064, recoilSide: 0.006,
        tracerSpeed: isOrsis ? 520 : 460, tracerWidth: 0.024, tracerColor: 0xffe8a3,
        hipPos: new THREE.Vector3(0.182, -0.170, -0.35),
        adsPos: new THREE.Vector3(0, alignY(mesh, 0.078), -0.22),
        mesh,
      };
    } else if (id === 'pkp' || id === 'pkm') {
      const isPkp = id === 'pkp';
      const mesh = isPkp ? this.meshes.pkp : this.meshes.pkm;
      spec = {
        id, name: isPkp ? 'PKP PECHENEG' : 'PKM PULEMYOT', caliber: '7.62×54R', suppressed: false, scoped: false,
        adsFov: 51, auto: true, rpm: 650, damage: isPkp ? 48 : 44, pellets: 1,
        mag: 100, magMax: 100, reserve: 200, reserveMax: 300, reloadTime: 3.35,
        hipSpread: isPkp ? 0.025 : 0.030, adsSpread: isPkp ? 0.0028 : 0.0040, recoilUp: isPkp ? 0.018 : 0.021, recoilSide: 0.0085,
        hipPos: new THREE.Vector3(0.192, -0.176, -0.35),
        adsPos: new THREE.Vector3(0, alignY(mesh, 0.074), -0.27),
        mesh,
      };
    } else if (id === 'rpg') {
      spec = {
        id: 'rpg', name: 'RPG-7', caliber: '40MM PG-7V', suppressed: false, scoped: false, projectile: 'rpg',
        adsFov: 54, auto: false, rpm: 40, damage: 220, pellets: 1,
        mag: 1, magMax: 1, reserve: 5, reserveMax: 6, reloadTime: 3.05,
        hipSpread: 0.010, adsSpread: 0.001, recoilUp: 0.088, recoilSide: 0.014,
        hipPos: new THREE.Vector3(0.210, -0.168, -0.30),
        adsPos: new THREE.Vector3(0, alignY(this.meshes.rpg, 0.078), -0.25),
        mesh: this.meshes.rpg,
      };
    } else if (id === 'pm') {
      spec = {
        id: 'pm', name: suppressed ? 'PL-15 (GLUSHITEL)' : 'PL-15 LEBEDEV', caliber: '9×19MM',
        suppressed, scoped: false, adsFov: 55, auto: false, rpm: 360, damage: 36, pellets: 1,
        mag: 14, magMax: 14, reserve: 56, reserveMax: 84, reloadTime: 1.50,
        hipSpread: 0.016, adsSpread: 0.0022, recoilUp: 0.020, recoilSide: 0.005,
        hipPos: new THREE.Vector3(0.142, -0.145, -0.29),
        adsPos: new THREE.Vector3(0, alignY(this.meshes.pm, 0.047), -0.24),
        mesh: this.meshes.pm,
      };
    } else {
      spec = {
        id: 'ak74', name: suppressed ? 'AK-74 (GLUSHITEL)' : 'AK-74', caliber: '5.45×39MM',
        suppressed, scoped: false, adsFov: 50, auto: true, rpm: 600, damage: 39, pellets: 1,
        mag: 30, magMax: 30, reserve: 150, reserveMax: 210, reloadTime: 2.25,
        hipSpread: 0.020, adsSpread: 0.0018, recoilUp: 0.019, recoilSide: 0.007,
        hipPos: new THREE.Vector3(0.176, -0.162, -0.33),
        adsPos: new THREE.Vector3(0, alignY(this.meshes.ak74, 0.066), -0.26),
        mesh: this.meshes.ak74,
      };
    }

    return gunsmith.applyToWeaponSpec({
      ...spec,
      fireMode: spec.auto ? 'AUTO' : 'SINGLE',
      canToggleFireMode: !!spec.auto,
      heat: 0,
      overheated: false,
    }, suppressed);
  }

  configureLoadout(type = 'standard') {
    this.loadoutType = type;
    const suppressed = type === 'stealth';
    const pSlot = gunsmith.state.primarySlot || 'ak74';
    const sSlot = gunsmith.state.secondarySlot || 'svd';

    if (type === 'oper707') {
      // OPER 707 maxsus arsenali: O'yinchining 1- va 2-qurollari + PKP Pecheneg va RPG-7!
      const order = [];
      for (const wid of [pSlot, sSlot, 'pkp', 'rpg', 'sr3m', 'svd']) {
        if (!order.includes(wid) && order.length < 4) order.push(wid);
      }
      this.weapons = order.map((wid) => this._buildWeaponSpec(wid, false));
    } else if (type === 'sniper') {
      const backup = pSlot === 'svd' ? 'ak74' : pSlot;
      this.weapons = [this._buildWeaponSpec('svd', false), this._buildWeaponSpec(backup, false)];
    } else {
      const sec = sSlot === pSlot ? 'pm' : sSlot;
      this.weapons = [this._buildWeaponSpec(pSlot, suppressed), this._buildWeaponSpec(sec, suppressed)];
    }

    this.activeIdx = 0;
    this.adsT = 0;
    this.sprintT = 0;
    this.inspectT = 0;
    this.stimT = 0;
    if (this.stimInjector) this.stimInjector.visible = false;
    this.wasScoped = false;
    this.cooldown = 0;
    this.reloadLeft = 0;
    this.reloadStage = 0;
    this.readyTime = 0;
    this.switchT = 0;
    this.kickZ = 0;
    this.kickPitch = 0;
    this.kickRoll = 0;
    this.swayX = 0;
    this.swayY = 0;
    this.bobPhase = 0;
    this.flashTimer = 0;
    this._syncActiveMesh();
  }

  /**
   * Missiya davomida Pauza -> Ustaxonaga kirib qurol modifikatsiya qilinganda,
   * o'yinchining qo'lidagi qurollarni o'q nisbatini saqlagan holda jonli yangilaydi!
   */
  refreshGunsmith() {
    if (!this.weapons || this.weapons.length === 0) return;
    const forceStealth = this.loadoutType === 'stealth';
    this.weapons = this.weapons.map((oldW) => {
      const magRatio = oldW.magMax > 0 ? oldW.mag / oldW.magMax : 1;
      const resRatio = oldW.reserveMax > 0 ? oldW.reserve / oldW.reserveMax : 1;
      const fresh = this._buildWeaponSpec(oldW.id, forceStealth);
      fresh.mag = Math.max(oldW.mag > 0 ? 1 : 0, Math.min(fresh.magMax, Math.round(fresh.magMax * magRatio)));
      fresh.reserve = Math.min(fresh.reserveMax, Math.round(fresh.reserveMax * resRatio));
      return fresh;
    });
    this._syncActiveMesh();
  }

  /**
   * Call of Duty uslubidagi Yerdan Qurol Olish / Almashtirish:
   *  - Agar shu qurol o'yinchida allaqachon bor bo'lsa, o'q-dorisini to'ldiradi (`{ ammoOnly: true }`).
   *  - Agar bo'sh slot bo'lsa (<4), yangi slotga qo'shib unga o'tadi.
   *  - Aks holda faol qurolni yangi qurol bilan almashtiradi va eski qurolni yerga tushirish uchun qaytaradi!
   */
  pickupOrSwapWeapon(weaponId, magAmmo = null, reserveAmmo = null) {
    const existingIdx = this.weapons.findIndex((w) => w.id === weaponId);
    if (existingIdx !== -1) {
      const ew = this.weapons[existingIdx];
      const addAmmo = (magAmmo ?? ew.magMax) + Math.round((reserveAmmo ?? ew.magMax) * 0.5);
      ew.reserve = Math.min(ew.reserveMax, ew.reserve + addAmmo);
      sound.ammoResupply();
      return { ammoOnly: true, weaponName: ew.name, addedAmmo: addAmmo, droppedWeapon: null };
    }

    const newWep = this._buildWeaponSpec(weaponId, false);
    if (magAmmo !== null) newWep.mag = Math.min(newWep.magMax, magAmmo);
    if (reserveAmmo !== null) newWep.reserve = Math.min(newWep.reserveMax, reserveAmmo);

    let droppedWeapon = null;
    if (this.weapons.length < 4) {
      this.weapons.push(newWep);
      this.activeIdx = this.weapons.length - 1;
    } else {
      // RPG slotini (3-indeks) tasodifan yo'qotmaslik uchun asosiy o'tochar slotni almashtiramiz
      const replaceIdx = (this.current.id === 'rpg' && this.weapons.length > 1) ? 0 : this.activeIdx;
      const old = this.weapons[replaceIdx];
      droppedWeapon = { id: old.id, mag: old.mag, reserve: old.reserve };
      this.weapons[replaceIdx] = newWep;
      this.activeIdx = replaceIdx;
    }

    this.reloadLeft = 0;
    this.inspectT = 0;
    this.adsT = 0;
    this.switchT = 1.0;
    this._syncActiveMesh();
    sound.weaponPickup();
    return { ammoOnly: false, weaponName: newWep.name, droppedWeapon };
  }

  /** [I] tugmasi bosilganda qurolni qo'lda silliq aylantirib ko'rish animatsiyasi */
  startInspect() {
    if (this.reloadLeft > 0 || this.adsT > 0.2 || this.inspectT > 0.1 || this.stimT > 0) return;
    this.inspectT = 2.6;
    sound.weaponInspect();
  }

  /** [L] Taktik Tibbiy Ukol (1-shaxs shpris animatsiyasi + ovozi) */
  startStimAnim() {
    this.inspectT = 0;
    this.stimT = this.stimDuration;
    if (this.stimInjector) this.stimInjector.visible = true;
    sound.stimInject?.();
  }

  reset() {
    this.configureLoadout(this.loadoutType);
  }

  snapshot() {
    return {
      activeIdx: this.activeIdx,
      slots: this.weapons.map((w) => ({ id: w.id, suppressed: w.suppressed, mag: w.mag, reserve: w.reserve })),
    };
  }

  restoreSnapshot(snap) {
    if (!snap) return;
    if (Array.isArray(snap.slots)) {
      this.weapons = snap.slots.map((s) => {
        const w = this._buildWeaponSpec(s.id, !!s.suppressed);
        w.mag = s.mag;
        w.reserve = s.reserve;
        return w;
      });
    } else if (Array.isArray(snap.ammo)) {
      snap.ammo.forEach((a, i) => {
        if (this.weapons[i]) {
          this.weapons[i].mag = a.mag;
          this.weapons[i].reserve = a.reserve;
        }
      });
    }
    this.activeIdx = Math.min(snap.activeIdx || 0, this.weapons.length - 1);
    this.reloadLeft = 0;
    this.inspectT = 0;
    this._syncActiveMesh();
  }

  refillAllReserve() {
    for (const w of this.weapons) w.reserve = w.reserveMax;
  }

  get current() { return this.weapons[this.activeIdx]; }
  get isReloading() { return this.reloadLeft > 0; }
  get isScopeOverlayActive() { return this.current.scoped && this.adsT > 0.78; }

  /**
   * Faol qurolning haqiqiy stvol uchini (muzzle) vmCamera ekrandagi aniq pikselidan
   * worldCamera 3D dunyo fazosiga proyeksiyalab o'tkazadi — o'q va chaqnash AYNAN stvol uchidan chiqadi!
   */
  getWorldMuzzlePosition(worldCamera, out = new THREE.Vector3()) {
    const w = this.current;
    const isScoped = this.isScopeOverlayActive;
    worldCamera.updateMatrixWorld(true);
    if (isScoped) {
      out.set(0, -0.03, -0.78).applyMatrix4(worldCamera.matrixWorld);
      return out;
    }

    this.vmScene.updateMatrixWorld(true);
    this.vmCamera.updateMatrixWorld(true);
    const muzzle = w?.mesh?.userData?.muzzle;
    if (muzzle) {
      muzzle.getWorldPosition(out);
    } else {
      out.set(this.holder.position.x, this.holder.position.y, -0.72);
    }

    // vmCamera FOV (56°) bilan worldCamera FOV (74°/ADS) o'rtasidagi farqni 100% yo'qotish uchun NDC proyeksiya!
    const ndc = out.clone().project(this.vmCamera);
    const rayPoint = new THREE.Vector3(ndc.x, ndc.y, 0.5).unproject(worldCamera);
    const camPos = new THREE.Vector3().setFromMatrixPosition(worldCamera.matrixWorld);
    const rayDir = rayPoint.sub(camPos).normalize();
    return out.copy(camPos).addScaledVector(rayDir, 0.82);
  }

  resize(w, h) {
    this.vmCamera.aspect = w / h;
    this.vmCamera.updateProjectionMatrix();
  }

  setNVG(on) {
    this.hemi.color.setHex(on ? 0x7aff98 : 0xa4c2e8);
    this.hemi.intensity = on ? 2.05 : 1.35;
  }

  readyForDeployment() {
    this.readyTime = 0.86;
    this.switchT = 1;
  }

  switchTo(idx) {
    if (idx === this.activeIdx || !this.weapons[idx]) return;
    this.reloadLeft = 0;
    this.inspectT = 0;
    this.activeIdx = idx;
    this.switchT = 1.0;
    this.adsT = 0;
    this._syncActiveMesh();
    sound.reloadStep('in');
  }

  _syncActiveMesh() {
    const cur = this.current;
    for (const m of Object.values(this.meshes)) {
      m.visible = m === cur.mesh;
    }
    if (cur.id === 'rpg') {
      cur.mesh.userData.mag.visible = !cur.mesh.userData.hasGLB && cur.mag > 0;
      if (cur.mesh.userData.glbWarheadParts) {
        for (const wp of cur.mesh.userData.glbWarheadParts) wp.visible = cur.mag > 0;
      }
    }
    cur.mesh.userData.muzzle.add(this.flashMesh);
    this._ensureWeaponGLB(cur.id);
    this._placeHands(0, 0);
  }

  _limbBetween(mesh, a, b) {
    const dir = limbDirection.subVectors(b, a);
    const len = dir.length();
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(limbAxis, dir.normalize());
    mesh.scale.set(1, 1, len / 0.42);
  }

  _placeHands(magDrop = 0, boltReach = 0) {
    const id = this.current.id;
    const right = this.rHand.position;
    const left = this.lHand.position;
    const isPistol = id === 'pm';
    const rPos = isPistol
      ? right.set(0.006, -0.050, 0.018)
      : id === 'rpg'
        ? right.set(0.010, -0.068, -0.075)
        : right.set(0.008, -0.068, 0.048);

    const baseZ = (id === 'svd' || id === 'sniper' || id === 'pkm' || id === 'pkp' || id === 'orsis' || id === 'shotgun')
      ? -0.29
      : (id === 'aksu' || id === 'vityaz' || id === 'sr3m')
        ? -0.19
        : -0.24;
    const lPos = isPistol
      ? left.set(-0.012, -0.054 - magDrop * 0.16, 0.022 - boltReach * 0.08)
      : id === 'rpg'
        ? left.set(-0.010, -0.062 - magDrop * 0.16, -0.25 - magDrop * 0.14)
        : left.set(
            -0.010 - magDrop * 0.015 + boltReach * 0.040,
            -0.036 - magDrop * 0.20 + boltReach * 0.055,
            baseZ + magDrop * 0.11 + boltReach * 0.16
          );

    const grip = this.current.mesh.userData.supportGrip;
    const contact = (1 - magDrop) * (1 - boltReach);
    if (grip && !isPistol) {
      lPos.x += (grip.x - 0.010 - lPos.x) * contact;
      lPos.y += (grip.y - 0.046 - lPos.y) * contact;
      lPos.z += (grip.z + 0.012 - lPos.z) * contact;
    }

    // Tabiiy, sinmagan bilak va kaft burchaklari (o'ng qo'l dastada, chap qo'l tirsak/handguard ostida!)
    this.rHand.rotation.set(isPistol ? 0.18 : 0.22, -0.08, 0.14);
    this.lHand.rotation.set(
      0.14 - magDrop * 0.32 + boltReach * 0.12,
      0.18 + boltReach * 0.20,
      isPistol ? -0.35 : -0.44
    );
    this._limbBetween(this.rArm, rPos, rightElbow);
    const reach = Math.sin(Math.PI * Math.min(1, (this.interactTime || 0) / 0.54));
    if (reach > 0) {
      lPos.x -= 0.19 * reach;
      lPos.y += 0.095 * reach;
      lPos.z -= 0.18 * reach;
      this.lHand.rotation.z -= 0.75 * reach;
    }
    for (let i = 0; i < 4; i++) {
      const flex = (0.24 + i * 0.055) * (contact - 0.6);
      this.lHand.userData.fingers[i].rotation.x = flex - reach * (i ? -0.32 : 0.36);
      this.rHand.userData.fingers[i].rotation.x = i ? 0.08 : 0;
    }
    this._limbBetween(this.lArm, lPos, leftElbow);
  }

  toggleFireMode() {
    const w = this.current;
    if (!w || !w.canToggleFireMode) return null;
    w.fireMode = w.fireMode === 'AUTO' ? 'SINGLE' : 'AUTO';
    w.auto = w.fireMode === 'AUTO';
    sound.reloadStep('in');
    return w.fireMode;
  }

  startReload() {
    const w = this.current;
    if (this.reloadLeft > 0 || w.mag >= w.magMax || w.reserve <= 0) return false;
    this.inspectT = 0;
    // Call of Duty Taktik vs Bo'sh Reload: magazinda o'q qolgan bo'lsa zatvor tortilmaydi va 26% tezroq almashadi!
    this.isTacticalReload = w.mag > 0 && w.id !== 'rpg' && w.id !== 'shotgun';
    this.activeReloadDuration = this.isTacticalReload ? w.reloadTime * 0.74 : w.reloadTime;
    this.reloadLeft = this.activeReloadDuration;
    this.reloadStage = 0;
    sound.reloadStep('out');
    return true;
  }

  /** Zaxira va magazin to'liq bo'shaganda o'qli boshqa qurolga avtomatik o'tish */
  autoSwitchLoadedWeapon() {
    for (let i = 0; i < this.weapons.length; i++) {
      if (i === this.activeIdx) continue;
      const cand = this.weapons[i];
      if (cand && cand.id !== 'rpg' && (cand.mag > 0 || cand.reserve > 0)) {
        this.switchTo(i);
        return cand;
      }
    }
    return null;
  }

  tickFireCooldown(dt, carry) {
    const remaining = this.cooldown - dt;
    if (!carry || this.cooldown <= 0 || this.isReloading || this.switchT > 0.25 || this.stimT > 0.28) {
      this.cooldown = Math.max(0, remaining);
      return;
    }
    this.cooldown = Math.max(-0.14, remaining);
  }

  tryFire(worldCamPos, worldCamDir) {
    const w = this.current;
    if (this.readyTime > 0 || this.cooldown > 0 || this.reloadLeft > 0 || this.switchT > 0.25 || this.stimT > 0.28) return null;
    if (w.overheated) {
      this.cooldown = 0.20;
      sound.emptyClick();
      return null;
    }
    if (w.mag <= 0) {
      this.cooldown = 0.25;
      sound.emptyClick();
      if (w.reserve > 0) {
        this.startReload();
      } else {
        const switched = this.autoSwitchLoadedWeapon();
        if (switched) {
          this.onAmmoAutoSwitch?.(switched.name);
        } else {
          this.onAllAmmoEmpty?.();
        }
      }
      return null;
    }

    this.inspectT = 0; // Otish boshlanganda inspect darhol to'xtaydi
    w.mag--;
    if (w.id === 'pkp' || w.id === 'pkm') {
      w.heat = Math.min(1.0, (w.heat || 0) + 0.042);
      if (w.heat >= 1.0) {
        w.overheated = true;
        sound.emptyClick();
      }
    }
    const shotInterval = 60 / w.rpm;
    this.cooldown += shotInterval;
    const visualKick = THREE.MathUtils.clamp(w.recoilUp * 1.25, 0.02, 0.09);
    this.kickZ = Math.min(0.12, this.kickZ + visualKick);
    this.kickPitch = Math.min(0.20, this.kickPitch + visualKick * 0.85);
    this.kickRoll = (Math.random() - 0.5) * Math.min(0.085, w.recoilSide * 5);

    if (!w.suppressed) {
      this.flashTimer = 0.048;
      this.flashMesh.visible = true;
      this.flashMesh.rotation.z = Math.random() * Math.PI * 2;
      const fScale = (w.id === 'shotgun' ? 1.25 : 0.85) + Math.random() * 0.35;
      this.flashMesh.scale.setScalar(fScale);
      this.vmFlashLight.position.copy(this.holder.position).z -= 0.42;
      this.vmFlashLight.intensity = 6.2;
      this.worldFlashLight.position.copy(worldCamPos).addScaledVector(worldCamDir, 0.95);
      this.worldFlashLight.intensity = 16;
    }

    if (w.id === 'rpg') {
      sound.rpgFire();
      w.mesh.userData.mag.visible = false;
      if (w.mesh.userData.glbWarheadParts) {
        for (const wp of w.mesh.userData.glbWarheadParts) wp.visible = false;
      }
    } else if (w.id === 'pm') {
      sound.pistolShot(w.suppressed);
    } else if (w.id === 'sr3m') {
      sound.sr3mShot ? sound.sr3mShot(null, false) : sound.suppressedShot(null, false);
    } else if (w.suppressed) {
      sound.suppressedShot(null, false);
    } else if (w.id === 'orsis' || w.id === 'sniper') {
      sound.orsisShot ? sound.orsisShot(null, false) : sound.svdShot(null, false);
    } else if (w.id === 'svd') {
      sound.svdShot(null, false);
    } else if (w.id === 'pkp' || w.id === 'pkm') {
      sound.pkmShot(null, false);
    } else if (w.id === 'vityaz') {
      sound.vityazShot ? sound.vityazShot(null, false) : sound.m4Shot(null, false);
    } else if (w.id === 'aksu') {
      sound.aksuShot ? sound.aksuShot(null, false) : sound.ak74Shot(null, false);
    } else if (w.id === 'akm') {
      sound.akmShot(null, false);
    } else if (w.id === 'm4') {
      sound.m4Shot(null, false);
    } else if (w.id === 'shotgun') {
      sound.shotgunShot(null, false);
    } else {
      sound.ak74Shot(null, false);
    }

    if (w.id !== 'rpg') sound.shellCasingDrop(null);
    return w;
  }

  update(dt, { adsWanted, moveSpeed, onGround, sprinting, sliding = false, lookDX, lookDY }) {
    this.interactTime = Math.max(0, (this.interactTime || 0) - dt);
    const w = this.current;
    const previousReady = this.readyTime;
    this.readyTime = Math.max(0, this.readyTime - dt);
    if (previousReady > 0.32 && this.readyTime <= 0.32) sound.reloadStep('bolt');
    if (this.switchT > 0) this.switchT = Math.max(0, this.switchT - dt * 3.4);
    if (this.inspectT > 0) {
      if (adsWanted || sprinting) this.inspectT = 0;
      else this.inspectT = Math.max(0, this.inspectT - dt);
    }

    // Pulemyot stvoli sovishi
    if (w.heat > 0) {
      w.heat = Math.max(0, w.heat - dt * (w.overheated ? 0.34 : 0.22));
      if (w.overheated && w.heat <= 0.35) {
        w.overheated = false;
      }
    }

    let reloadProgress = -1;
    if (this.reloadLeft > 0) {
      this.reloadLeft -= dt;
      const rDur = this.activeReloadDuration || w.reloadTime;
      reloadProgress = 1 - Math.max(0, this.reloadLeft) / rDur;
      if (this.reloadStage === 0 && reloadProgress > (w.id === 'rpg' ? 0.72 : 0.62)) {
        this.reloadStage = 1;
        sound.reloadStep('in');
        // Yangi magazin joyiga o'tirgan lahzada o'q hisoblagichi animatsiya bilan sinxron yangilanadi!
        const needed = w.magMax - w.mag;
        const take = Math.min(needed, w.reserve);
        w.mag += take;
        w.reserve -= take;
      } else if (this.reloadStage === 1 && !this.isTacticalReload && reloadProgress > 0.80) {
        this.reloadStage = 2;
        if (w.id !== 'rpg') sound.reloadStep('bolt');
      }
      if (this.reloadLeft <= 0) {
        this.reloadLeft = 0;
        reloadProgress = -1;
      }
    }

    const canADS = adsWanted && this.reloadLeft <= 0 && !sprinting && this.switchT <= 0.1 && this.stimT <= 0.05;
    const adsSpeed = 15 * (w.adsSpeedMul || 1.0);
    this.adsT += ((canADS ? 1 : 0) - this.adsT) * (1 - Math.exp(-adsSpeed * dt));

    // [L] Taktik Ukol shpris taymeri
    let stimEnv = 0;
    let stimProgress = 0;
    if (this.stimT > 0) {
      this.stimT = Math.max(0, this.stimT - dt);
      stimProgress = 1 - this.stimT / this.stimDuration;
      stimEnv = Math.sin(stimProgress * Math.PI);
      if (this.stimT <= 0 && this.stimInjector) {
        this.stimInjector.visible = false;
        if (this.stimInjector.userData?.glowLight) this.stimInjector.userData.glowLight.intensity = 0;
      }
    }

    const wantSprintPose = sprinting && this.adsT < 0.2 && reloadProgress < 0;
    this.sprintT += ((wantSprintPose ? 1 : 0) - this.sprintT) * (1 - Math.exp(-11 * dt));

    const scopedNow = this.isScopeOverlayActive;
    if (scopedNow !== this.wasScoped) {
      this.wasScoped = scopedNow;
      sound.scopeClick(scopedNow);
    }
    this.holder.visible = !scopedNow;
    this.lHand.visible = this.stimT <= 0;
    this.lArm.visible = this.lHand.visible;

    this.kickZ *= Math.exp(-16 * dt);
    this.kickPitch *= Math.exp(-14 * dt);
    this.kickRoll *= Math.exp(-18 * dt);

    const targetSwayX = Math.max(-0.045, Math.min(0.045, -lookDX * 0.00072)) * (1 - this.adsT * 0.94);
    const targetSwayY = Math.max(-0.045, Math.min(0.045, lookDY * 0.00072)) * (1 - this.adsT * 0.94);
    this.swayX += (targetSwayX - this.swayX) * (1 - Math.exp(-11 * dt));
    this.swayY += (targetSwayY - this.swayY) * (1 - Math.exp(-11 * dt));

    const spdRatio = onGround ? Math.min(1.35, moveSpeed / 4.6) : 0.12;
    this.bobPhase += dt * (sprinting ? 13.0 : 8.6) * (0.28 + spdRatio);
    const bobScale = this.headBobEnabled ? 1.0 : 0.15;
    const bobAmp = spdRatio * 0.012 * bobScale * (1 - this.adsT * 0.88) * (1 + this.sprintT * 0.65);
    const bobX = Math.cos(this.bobPhase * 0.5) * bobAmp;
    const bobY = -Math.abs(Math.sin(this.bobPhase * 0.5)) * bobAmp;
    const breath = Math.sin(performance.now() * 0.0021) * 0.0016 * (1 - this.adsT * 0.75);

    this.slideT = (this.slideT || 0) + ((sliding ? 1 : 0) - (this.slideT || 0)) * (1 - Math.exp(-14 * dt));

    w.adsPos.y = -(w.mesh.userData.sightY ?? -w.adsPos.y);
    this.holder.position.lerpVectors(w.hipPos, w.adsPos, this.adsT);
    // MW2019 High-Ready Taktik Sprint + Slide Canted Aim + Barqaror ADS
    this.holder.position.x += bobX + this.swayX + this.sprintT * 0.045 - this.slideT * 0.045;
    this.holder.position.y += bobY + breath + this.swayY - this.switchT * 0.26 - this.sprintT * 0.075 - this.slideT * 0.025;
    this.holder.position.z += this.kickZ * (1 - this.adsT * 0.68) - this.sprintT * 0.047;

    const hipWeight = 1 - this.adsT;
    let rx = this.kickPitch * (1 - this.adsT * 0.68) + this.swayY * 1.4 - this.switchT * 0.65 + this.sprintT * 0.22;
    let ry = 0.032 * hipWeight + this.swayX * 1.6 + this.sprintT * 0.24 - this.slideT * 0.08;
    let rz = -0.022 * hipWeight - this.swayX * 0.95 + this.kickRoll + this.sprintT * 0.16 + this.slideT * 0.34 + bobX * 1.6;

    // [I] Qurolni ko'zdan kechirish (Inspect) silliq burchak animatsiyasi
    if (this.inspectT > 0) {
      const p = 1 - this.inspectT / 2.6;
      const env = Math.sin(p * Math.PI);
      this.holder.position.x -= env * 0.065;
      this.holder.position.y += env * 0.045;
      this.holder.position.z += env * 0.035;
      ry += Math.sin(p * Math.PI * 2) * 0.46 * env;
      rz += (p < 0.5 ? 0.52 : -0.36) * env;
      rx += 0.16 * env;
    }

    // [L] Taktik Ukol paytida qurol o'ng qo'lda chetga og'adi, chap qo'lda esa 3D shpris sanchiladi!
    if (this.stimT > 0 && stimEnv > 0.0001 && this.stimInjector) {
      this.holder.position.x += stimEnv * 0.088;
      this.holder.position.y -= stimEnv * 0.052;
      this.holder.position.z += stimEnv * 0.025;
      rx += stimEnv * 0.18;
      ry -= stimEnv * 0.16;
      rz -= stimEnv * 0.44;

      const plunge = stimProgress > 0.30 && stimProgress < 0.72
        ? Math.sin(((stimProgress - 0.30) / 0.42) * Math.PI)
        : 0;
      this.stimInjector.visible = true;
      this.stimInjector.position.set(
        -0.145 + stimEnv * 0.038,
        -0.29 + stimEnv * 0.175 - plunge * 0.046,
        -0.33 - plunge * 0.018
      );
      this.stimInjector.rotation.set(
        0.15 + plunge * 0.24,
        0.22 - stimEnv * 0.12,
        -0.18 + plunge * 0.12
      );
      const sud = this.stimInjector.userData;
      if (sud?.plunger) {
        const pressed = Math.min(1, Math.max(0, (stimProgress - 0.32) / 0.26));
        sud.plunger.position.y = 0.092 - pressed * 0.022;
      }
      if (sud?.serumCore) {
        const leftRatio = Math.max(0.12, 1 - Math.max(0, (stimProgress - 0.34) / 0.35));
        sud.serumCore.scale.y = leftRatio;
      }
      if (sud?.glowLight) {
        sud.glowLight.intensity = plunge * 2.8;
      }
    }

    const ud = w.mesh.userData;
    const magY0 = ud.magY0 ?? (ud.magY0 = ud.mag.position.y);
    const boltZ0 = ud.boltZ0 ?? (ud.boltZ0 = ud.bolt.position.z);

    if (w.id === 'rpg') {
      const moving = reloadProgress >= 0;
      const lift = moving ? Math.sin(Math.PI * reloadProgress) : 0;
      const offset = moving ? 1 - THREE.MathUtils.smoothstep(reloadProgress, 0.22, 0.72) : 0;
      const visible = moving ? reloadProgress >= 0.17 : w.mag > 0;
      for (const track of ud.roundTracks || []) {
        track.node.position.copy(track.rest).addScaledVector(track.offset, offset);
        track.node.visible = visible;
      }
      ud.mag.visible = !ud.hasGLB && visible;
      ud.mag.position.y = magY0 - offset * 0.12;
      ud.mag.position.z = -0.45 - offset * 0.24;
      this.holder.position.y -= lift * 0.035;
      rz += lift * 0.14;
      this._placeHands(lift, 0);
    } else if (reloadProgress >= 0) {
      // Call of Duty ko'p bosqichli taktik o'qlash xoreografiyasi!
      const p = reloadProgress;
      const inEase = THREE.MathUtils.smoothstep(p, 0.0, 0.16);
      const outEase = 1 - THREE.MathUtils.smoothstep(p, 0.84, 1.0);
      const holdCant = inEase * outEase;

      // 1) Qurolni ko'krakka yaqinlashtirib magazin oynasini ko'rinadigan burchakka burish
      this.holder.position.x -= holdCant * 0.038;
      this.holder.position.y -= holdCant * 0.048;
      this.holder.position.z += holdCant * 0.032;
      rx += holdCant * 0.24;
      ry -= holdCant * 0.18;
      rz += holdCant * 0.46;

      // 2) Magazinni sug'urib olish (0.14..0.34), taktik cho'ntakdan olish (0.34..0.52), kuch bilan urib joylash (0.52..0.70)
      let magDrop = 0;
      if (p < 0.14) {
        magDrop = 0;
      } else if (p < 0.34) {
        magDrop = THREE.MathUtils.smoothstep(p, 0.14, 0.34);
      } else if (p < 0.50) {
        magDrop = 1.0;
      } else if (p < 0.68) {
        magDrop = 1 - THREE.MathUtils.smoothstep(p, 0.50, 0.68);
      }

      // Magazin sug'urilganda pastga silkinish + yangi magazin urilganda yuqoriga "mag-slap" zarbasi!
      if (p >= 0.22 && p <= 0.36) {
        const pullKick = Math.sin(((p - 0.22) / 0.14) * Math.PI);
        this.holder.position.y -= pullKick * 0.016;
        rx -= pullKick * 0.045;
      } else if (p >= 0.62 && p <= 0.76) {
        const seatBump = Math.sin(((p - 0.62) / 0.14) * Math.PI);
        this.holder.position.y += seatBump * 0.028;
        this.holder.position.z -= seatBump * 0.012;
        rx += seatBump * 0.095;
        rz -= seatBump * 0.08;
      }

      // 3) Bo'sh reloadda zatvorni tortib qo'yib yuborish (0.74..0.94)
      let boltReach = 0;
      if (!this.isTacticalReload && p > 0.74 && p < 0.95) {
        boltReach = Math.sin(((p - 0.74) / 0.21) * Math.PI);
        ud.bolt.position.z = boltZ0 + boltReach * 0.085;
        this.holder.position.z += boltReach * 0.022;
        rz -= boltReach * 0.22;
        rx += boltReach * 0.07;
      } else {
        ud.bolt.position.z = boltZ0;
      }

      ud.mag.position.y = magY0 - magDrop * 0.24;
      ud.mag.visible = w.id === 'shotgun' ? true : !(p > 0.33 && p < 0.49);
      if (ud.glbMagazine) {
        const { node, rest, drop } = ud.glbMagazine;
        node.position.copy(rest).addScaledVector(drop, magDrop);
        node.visible = ud.mag.visible;
      }
      this._placeHands(magDrop, boltReach);
    } else {
      ud.mag.position.y = magY0;
      ud.mag.visible = w.id === 'rpg' ? w.mag > 0 : true;
      if (ud.glbMagazine) {
        ud.glbMagazine.node.position.copy(ud.glbMagazine.rest);
        ud.glbMagazine.node.visible = true;
      }
      ud.bolt.position.z = boltZ0 + Math.min(0.065, this.kickZ * 1.05);
      const reach = this.readyTime > 0 ? Math.sin(Math.PI * THREE.MathUtils.smoothstep(0.86 - this.readyTime, 0.18, 0.72)) : 0;
      ud.bolt.position.z += reach * 0.065;
      rz -= reach * 0.17;
      this._placeHands(0, reach);
    }

    this.holder.rotation.set(rx, ry, rz);

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.flashMesh.visible = false;
        this.vmFlashLight.intensity = 0;
        this.worldFlashLight.intensity = 0;
      }
    }
  }
}
