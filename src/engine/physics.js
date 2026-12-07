import * as THREE from 'three';

/**
 * WALERON — Relyef, Kapsula Harakat va Ballistik O'q To'siq / Penetratsiya Fizikasi:
 *  - Har bir to'siq (`collider.tag`) aniq ballistik xossaga ega:
 *    * `concrete`, `rock`, `cliff`, `bunker`, `ground` -> O'qni 100% TO'SADI (`damageScale = 0`).
 *    * `thick_metal`, `metal`, `armor` -> Standart va snayper o'qlarini TO'SADI (`damageScale = 0`).
 *    * `sandbag` -> Avtomat, pistolet va drobovik o'qlarini TO'SADI (`0`); faqat eng og'ir kalibrda (`power >= 3`) `0.25`.
 *    * `wood` -> Pistolet/drobovikni to'sadi (`0`); avtomat (`0.45`) va pulemyot/snayper (`0.68`) qisman teshib o'tadi.
 *    * `sheet_metal` -> Yupqa tunuka: pistoletni to'sadi (`0`), avtomat/pulemyotda `0.50` penetratsiya.
 *    * `glass` -> O'q tekkanda SINADI (`broken = true`, oyna obyekti yo'qoladi va shisha parchalari otiladi!).
 *  - Player va Dushman AI lari aynan bitta `traceBallisticRay` qoidasiga bo'ysunadi: beton devor ortidagi
 *    o'yinchiga dushman o'qi HECH QACHON o'tib ketmaydi!
 */
const defaultTerrain = {
  minZ: -242,
  maxZ: 22,
  freeBounds: null,
  centerX(z) {
    if (z > -20) return 0;
    return Math.sin((z + 20) * 0.032) * 5.5 + Math.sin((z + 20) * 0.075) * 2.2;
  },
  halfWidth(z) {
    if (z > -72 && z < -15) return 15.5;
    if (z <= -72 && z > -152) return 11.2;
    if (z <= -210) return 18.0;
    return 13.0;
  },
  height(x, z) {
    let h = 0;
    if (z < -150) {
      const t = Math.min(1, (-150 - z) / 62);
      h = t * t * (3 - 2 * t) * 13.5;
    }
    const edge = Math.min(1, Math.abs(x) / 14);
    const bumps = (Math.sin(x * 0.28 + z * 0.17) * 0.18 + Math.cos(x * 0.5 - z * 0.31) * 0.1) * (0.25 + edge * 0.75);
    return h + bumps;
  },
};

let activeTerrain = { ...defaultTerrain };

export function setActiveTerrain(cfg = {}) {
  activeTerrain = { ...defaultTerrain, ...cfg };
}

export function getActiveTerrainConfig() {
  return activeTerrain;
}

export function getTerrainHeight(x, z) {
  return activeTerrain.height(x, z);
}

export function getCanyonCenterX(z) {
  return activeTerrain.centerX(z);
}

export function getCanyonHalfWidth(z) {
  return activeTerrain.halfWidth(z);
}

export function getTerrainBoundsZ() {
  return { minZ: activeTerrain.minZ, maxZ: activeTerrain.maxZ };
}

export function makeBoxCollider(cx, cy, cz, w, h, d, tag = 'rock', meshRef = null) {
  return {
    minx: cx - w / 2, maxx: cx + w / 2,
    miny: cy - h / 2, maxy: cy + h / 2,
    minz: cz - d / 2, maxz: cz + d / 2,
    tag,
    mesh: meshRef,
    broken: false,
  };
}

const EPS = 0.001;

export function moveBody(pos, vel, dt, radius, height, colliders, gravity = 24, ignoreBounds = false) {
  vel.y -= gravity * dt;
  if (vel.y < -55) vel.y = -55;

  pos.x += vel.x * dt;
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (b.noSolid || b.broken) continue;
    if (pos.x + radius > b.minx && pos.x - radius < b.maxx &&
        pos.z + radius > b.minz && pos.z - radius < b.maxz &&
        pos.y + height > b.miny + EPS && pos.y < b.maxy - EPS) {
      if (b.maxy - pos.y <= 0.54) { pos.y = b.maxy; continue; }
      pos.x = vel.x > 0 ? b.minx - radius - EPS : b.maxx + radius + EPS;
      vel.x = 0;
    }
  }

  pos.z += vel.z * dt;
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (b.noSolid || b.broken) continue;
    if (pos.x + radius > b.minx && pos.x - radius < b.maxx &&
        pos.z + radius > b.minz && pos.z - radius < b.maxz &&
        pos.y + height > b.miny + EPS && pos.y < b.maxy - EPS) {
      if (b.maxy - pos.y <= 0.54) { pos.y = b.maxy; continue; }
      pos.z = vel.z > 0 ? b.minz - radius - EPS : b.maxz + radius + EPS;
      vel.z = 0;
    }
  }

  if (!ignoreBounds) {
    if (activeTerrain.freeBounds) {
      const fb = activeTerrain.freeBounds;
      if (pos.x < fb.minX + radius) { pos.x = fb.minX + radius; if (vel.x < 0) vel.x = 0; }
      if (pos.x > fb.maxX - radius) { pos.x = fb.maxX - radius; if (vel.x > 0) vel.x = 0; }
      if (pos.z < fb.minZ + radius) { pos.z = fb.minZ + radius; if (vel.z < 0) vel.z = 0; }
      if (pos.z > fb.maxZ - radius) { pos.z = fb.maxZ - radius; if (vel.z > 0) vel.z = 0; }
    } else {
      pos.z = Math.max(activeTerrain.minZ, Math.min(activeTerrain.maxZ, pos.z));
      const cx = getCanyonCenterX(pos.z);
      const hw = getCanyonHalfWidth(pos.z) - radius;
      if (pos.x < cx - hw) { pos.x = cx - hw; if (vel.x < 0) vel.x = 0; }
      if (pos.x > cx + hw) { pos.x = cx + hw; if (vel.x > 0) vel.x = 0; }
    }
  }

  const prevY = pos.y;
  pos.y += vel.y * dt;
  let onGround = false;

  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (b.noSolid || b.broken) continue;
    if (pos.x + radius > b.minx && pos.x - radius < b.maxx &&
        pos.z + radius > b.minz && pos.z - radius < b.maxz &&
        pos.y + height > b.miny + EPS && pos.y < b.maxy - EPS) {
      if (vel.y <= 0 && prevY >= b.maxy - 0.18) {
        pos.y = b.maxy;
        vel.y = 0;
        onGround = true;
      } else if (vel.y > 0) {
        pos.y = b.miny - height - EPS;
        vel.y = 0;
      }
    }
  }

  const groundY = getTerrainHeight(pos.x, pos.z);
  if (pos.y <= groundY) {
    pos.y = groundY;
    if (vel.y < 0) vel.y = 0;
    onGround = true;
  }

  return onGround;
}

export function rayAABB(ox, oy, oz, dx, dy, dz, b, maxT) {
  let tmin = 0;
  let tmax = maxT;

  if (Math.abs(dx) < 1e-8) {
    if (ox < b.minx || ox > b.maxx) return -1;
  } else {
    const invX = 1 / dx;
    let t1 = (b.minx - ox) * invX;
    let t2 = (b.maxx - ox) * invX;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }

  if (Math.abs(dy) < 1e-8) {
    if (oy < b.miny || oy > b.maxy) return -1;
  } else {
    const invY = 1 / dy;
    let t1 = (b.miny - oy) * invY;
    let t2 = (b.maxy - oy) * invY;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }

  if (Math.abs(dz) < 1e-8) {
    if (oz < b.minz || oz > b.maxz) return -1;
  } else {
    const invZ = 1 / dz;
    let t1 = (b.minz - oz) * invZ;
    let t2 = (b.maxz - oz) * invZ;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }

  return tmin;
}

export function raySphere(ox, oy, oz, dx, dy, dz, sx, sy, sz, r, maxT) {
  const lx = sx - ox, ly = sy - oy, lz = sz - oz;
  const tca = lx * dx + ly * dy + lz * dz;
  if (tca < 0) return -1;
  const d2 = lx * lx + ly * ly + lz * lz - tca * tca;
  if (d2 > r * r) return -1;
  const t = tca - Math.sqrt(r * r - d2);
  return t >= 0 && t <= maxT ? t : -1;
}

/** Qurol ID bo'yicha ballistik penetratsiya quvvati (1=yengil, 2=avtomat, 3=og'ir/snayper, 4=.338 Lapua) */
export function getWeaponBallisticPower(weaponId = 'ak74') {
  if (weaponId === 'pm' || weaponId === 'shotgun' || weaponId === 'vityaz') return 1;
  if (weaponId === 'orsis' || weaponId === 'sniper') return 4;
  if (weaponId === 'svd' || weaponId === 'pkm' || weaponId === 'pkp' || weaponId === 'sr3m') return 3;
  return 2;
}

/** Har bir qurol kalibri uchun real ballistik tezlik, nolga keltirish masofasi (zeroing), tortishish pasayishi va masofaviy quvvat profili */
export function getWeaponBallistics(weaponId = 'ak74') {
  switch (weaponId) {
    case 'orsis':
    case 'sniper':
      return { maxRange: 340, zeroDist: 120, muzzleSpeed: 910, dropFactor: 0.35, optimalDist: 180, falloffEnd: 330, minDmgMul: 0.90, impulse: 5.2 };
    case 'svd':
      return { maxRange: 310, zeroDist: 95, muzzleSpeed: 830, dropFactor: 0.48, optimalDist: 145, falloffEnd: 295, minDmgMul: 0.84, impulse: 3.8 };
    case 'pkp':
    case 'pkm':
      return { maxRange: 235, zeroDist: 75, muzzleSpeed: 825, dropFactor: 0.56, optimalDist: 95, falloffEnd: 220, minDmgMul: 0.74, impulse: 3.4 };
    case 'akm':
      return { maxRange: 195, zeroDist: 60, muzzleSpeed: 715, dropFactor: 0.72, optimalDist: 68, falloffEnd: 185, minDmgMul: 0.68, impulse: 3.0 };
    case 'sr3m':
      return { maxRange: 165, zeroDist: 45, muzzleSpeed: 295, dropFactor: 1.45, optimalDist: 52, falloffEnd: 150, minDmgMul: 0.64, impulse: 2.6 };
    case 'vityaz':
      return { maxRange: 135, zeroDist: 35, muzzleSpeed: 380, dropFactor: 1.20, optimalDist: 32, falloffEnd: 115, minDmgMul: 0.52, impulse: 1.8 };
    case 'pm':
      return { maxRange: 110, zeroDist: 25, muzzleSpeed: 355, dropFactor: 1.35, optimalDist: 22, falloffEnd: 95, minDmgMul: 0.48, impulse: 1.5 };
    case 'shotgun':
      return { maxRange: 52, zeroDist: 18, muzzleSpeed: 410, dropFactor: 0.95, optimalDist: 14, falloffEnd: 46, minDmgMul: 0.34, impulse: 4.5 };
    case 'aksu':
      return { maxRange: 165, zeroDist: 50, muzzleSpeed: 735, dropFactor: 0.78, optimalDist: 45, falloffEnd: 155, minDmgMul: 0.58, impulse: 2.1 };
    case 'm4':
    case 'ak74':
    default:
      return { maxRange: 205, zeroDist: 68, muzzleSpeed: 890, dropFactor: 0.58, optimalDist: 75, falloffEnd: 195, minDmgMul: 0.66, impulse: 2.4 };
  }
}

/** Materialning o'qni o'tkazish koeffitsiyenti (0 = to'liq to'sadi, >0 = qisman o'tkazadi) */
export function getMaterialTransmission(tag = 'rock', weaponPower = 2) {
  switch (tag) {
    case 'concrete':
    case 'rock':
    case 'cliff':
    case 'bunker':
    case 'ground':
    case 'thick_metal':
    case 'metal':
    case 'armor':
      return 0.0; // Beton, qoya va qalin po'lat zirh o'qni 100% to'sadi!
    case 'barrel':
      return 0.0;
    case 'sandbag':
      return weaponPower >= 4 ? 0.38 : weaponPower >= 3 ? 0.22 : 0.0;
    case 'sheet_metal':
    case 'thin_metal':
      return weaponPower <= 1 ? 0.0 : weaponPower >= 4 ? 0.68 : 0.52;
    case 'wood':
      if (weaponPower <= 1) return 0.0;
      return weaponPower >= 4 ? 0.78 : weaponPower >= 3 ? 0.68 : 0.48;
    case 'glass':
      return 0.88; // Oyna sinadi va o'q deyarli to'liq o'tadi
    default:
      return 0.0;
  }
}

const _surfNormal = new THREE.Vector3();

/** Urilgan sirt normalini hisoblaydi (rikoshet burchagi uchun) */
export function computeImpactSurfaceNormal(point, collider, tag = 'rock', out = _surfNormal) {
  if (tag === 'ground' || !collider || collider.minx === undefined) {
    const eps = 0.35;
    const hL = getTerrainHeight(point.x - eps, point.z);
    const hR = getTerrainHeight(point.x + eps, point.z);
    const hD = getTerrainHeight(point.x, point.z - eps);
    const hU = getTerrainHeight(point.x, point.z + eps);
    return out.set(hL - hR, 2 * eps, hD - hU).normalize();
  }
  const dMinX = Math.abs(point.x - collider.minx);
  const dMaxX = Math.abs(point.x - collider.maxx);
  const dMinY = Math.abs(point.y - collider.miny);
  const dMaxY = Math.abs(point.y - collider.maxy);
  const dMinZ = Math.abs(point.z - collider.minz);
  const dMaxZ = Math.abs(point.z - collider.maxz);
  const m = Math.min(dMinX, dMaxX, dMinY, dMaxY, dMinZ, dMaxZ);
  if (m === dMinX) return out.set(-1, 0, 0);
  if (m === dMaxX) return out.set(1, 0, 0);
  if (m === dMaxY) return out.set(0, 1, 0);
  if (m === dMinY) return out.set(0, -1, 0);
  if (m === dMinZ) return out.set(0, 0, -1);
  return out.set(0, 0, 1);
}

/** Qattiq sirtga (tosh, beton, po'lat, zamin) o'tkir burchak ostida urilganda haqiqiy ballistik rikoshet hisoblash */
export function computeBallisticRicochet(inDir, hitPoint, collider, tag = 'rock') {
  if (tag === 'wood' || tag === 'glass' || tag === 'sandbag' || tag === 'barrel') return null;
  const n = computeImpactSurfaceNormal(hitPoint, collider, tag, new THREE.Vector3());
  const cosInc = -inDir.dot(n);
  // Faqat yuzaki sirpanib urilganda (0.02 < cosInc < 0.34, ya'ni ~20° dan kichik qiya burchakda) rikoshet beradi!
  if (cosInc <= 0.015 || cosInc >= 0.34) return null;
  const refl = inDir.clone().addScaledVector(n, 2 * cosInc);
  refl.x += (Math.random() - 0.5) * 0.045;
  refl.y += Math.random() * 0.035;
  refl.z += (Math.random() - 0.5) * 0.045;
  refl.normalize();
  return {
    dir: refl,
    normal: n,
    energyScale: 0.42 * (1 - cosInc / 0.42),
  };
}

/** Oynani sindirish yordamchisi */
export function shatterGlassCollider(collider, hitPoint = null, particles = null) {
  if (!collider || collider.broken) return;
  collider.broken = true;
  collider.noSolid = true;
  collider.noShoot = true;
  if (collider.mesh) collider.mesh.visible = false;
  if (particles && hitPoint) {
    for (let i = 0; i < 10; i++) {
      particles.spawnOne({
        pos: hitPoint,
        vel: new THREE.Vector3((Math.random() - 0.5) * 5.2, Math.random() * 2.5, (Math.random() - 0.5) * 5.2),
        life: 0.45 + Math.random() * 0.25,
        size: 0.045,
        grav: 14,
        color: 0xcbeafe,
      });
    }
  }
}

/**
 * Ballistik nur tekshiruvi (Player va Enemy o'qlari uchun yagona cover/penetratsiya tizimi):
 *  - `origin` dan `dir` bo'ylab `maxDist` gacha bo'lgan barcha to'siqlarni tartib bilan tekshiradi.
 *  - Beton devor (`concrete`), tosh (`rock`), qalin metall (`metal`) bo'lsa `blocked: true, damageScale: 0` qaytaradi!
 *  - Yog'och (`wood`) yoki tunuka (`sheet_metal`) bo'lsa kalibrga qarab zararni kamaytiradi.
 *  - Oyna (`glass`) bo'lsa uni sindirib yo'lda davom etadi.
 */
export function traceBallisticRay(origin, dir, maxDist, colliders, {
  weaponPower = 2,
  checkCliffWalls = false,
  particles = null,
} = {}) {
  const hits = [];

  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (b.noShoot || b.broken) continue;
    const t = rayAABB(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, b, maxDist);
    if (t >= 0 && t < maxDist) {
      hits.push({ t, collider: b, tag: b.tag || 'rock' });
    }
  }

  // Relyef tepaliklari o'qni to'sishini ham aniq tekshirish
  const step = 1.1;
  for (let t = 0.9; t < maxDist; t += step) {
    const px = origin.x + dir.x * t;
    const py = origin.y + dir.y * t;
    const pz = origin.z + dir.z * t;
    if (checkCliffWalls && !activeTerrain.freeBounds) {
      const cx = getCanyonCenterX(pz);
      const hw = getCanyonHalfWidth(pz) + 18.0;
      if (Math.abs(px - cx) > hw) {
        hits.push({ t, collider: { tag: 'cliff' }, tag: 'cliff' });
        break;
      }
    }
    const gy = getTerrainHeight(px, pz);
    if (py <= gy) {
      hits.push({ t: Math.max(0.05, t - step * 0.4), collider: { tag: 'ground' }, tag: 'ground' });
      break;
    }
  }

  if (hits.length === 0) {
    return { blocked: false, damageScale: 1.0, firstHit: null, stopPoint: null };
  }

  hits.sort((a, b) => a.t - b.t);

  let damageScale = 1.0;
  let penetratedSolidLayers = 0;
  const firstHitInfo = {
    t: Math.max(0.05, hits[0].t),
    point: new THREE.Vector3().copy(origin).addScaledVector(dir, Math.max(0.05, hits[0].t)),
    tag: hits[0].tag,
    collider: hits[0].collider,
  };

  for (const h of hits) {
    const pt = new THREE.Vector3().copy(origin).addScaledVector(dir, Math.max(0.05, h.t));
    if (h.tag === 'glass') {
      shatterGlassCollider(h.collider, pt, particles);
      damageScale *= 0.88;
      continue;
    }

    const maxLayers = weaponPower >= 4 ? 2 : 1;
    const trans = getMaterialTransmission(h.tag, weaponPower);
    if (trans <= 0.01 || penetratedSolidLayers >= maxLayers) {
      return {
        blocked: true,
        damageScale: 0.0,
        firstHit: firstHitInfo,
        stopPoint: pt,
        stopTag: h.tag,
        stopCollider: h.collider,
      };
    }

    penetratedSolidLayers++;
    damageScale *= trans;
    if (particles) particles.spawnImpact(pt, h.tag, h.collider);
  }

  return {
    blocked: damageScale <= 0.05,
    damageScale,
    firstHit: firstHitInfo,
    stopPoint: null,
  };
}

/** Dunyo to'siqlari va relyef bilan birinchi nur kesishuvi */
export function raycastWorld(origin, dir, maxDist, colliders, checkCliffWalls = true) {
  let bestT = maxDist;
  let hitBox = null;

  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (b.noShoot || b.broken) continue;
    const t = rayAABB(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, b, bestT);
    if (t >= 0 && t < bestT) {
      bestT = t;
      hitBox = b;
    }
  }

  const step = 1.2;
  for (let t = 1.0; t < bestT; t += step) {
    const px = origin.x + dir.x * t;
    const py = origin.y + dir.y * t;
    const pz = origin.z + dir.z * t;
    if (checkCliffWalls && !activeTerrain.freeBounds) {
      const cx = getCanyonCenterX(pz);
      const hw = getCanyonHalfWidth(pz) + 18.0;
      if (Math.abs(px - cx) > hw) {
        bestT = t;
        hitBox = { tag: 'cliff' };
        break;
      }
    }
    const gy = getTerrainHeight(px, pz);
    if (py <= gy) {
      bestT = t - step * 0.5;
      hitBox = { tag: 'ground' };
      break;
    }
  }

  if (!hitBox) return null;
  return {
    t: Math.max(0.05, bestT),
    point: new THREE.Vector3().copy(origin).addScaledVector(dir, Math.max(0.05, bestT)),
    tag: hitBox.tag || 'rock',
    collider: hitBox,
  };
}

const _losDir = new THREE.Vector3();
export function hasLineOfSight(from, to, colliders) {
  _losDir.subVectors(to, from);
  const dist = _losDir.length();
  if (dist < 0.2) return true;
  _losDir.divideScalar(dist);
  // Oyna orqali ko'rish mumkin, ammo beton/tosh/qum qopi ko'rish chizig'ini to'sadi!
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (b.noShoot || b.broken || b.tag === 'glass') continue;
    const t = rayAABB(from.x, from.y, from.z, _losDir.x, _losDir.y, _losDir.z, b, dist - 0.2);
    if (t >= 0 && t < dist - 0.2) return false;
  }
  const step = 1.3;
  for (let t = 1.0; t < dist - 0.25; t += step) {
    const px = from.x + _losDir.x * t;
    const py = from.y + _losDir.y * t;
    const pz = from.z + _losDir.z * t;
    if (py <= getTerrainHeight(px, pz)) return false;
  }
  return true;
}
