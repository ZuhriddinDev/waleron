import * as THREE from 'three';
import { getCanyonCenterX, getTerrainHeight, makeBoxCollider } from '../../../engine/physics.js';
import { pbr } from '../../../engine/pbr.js';
import { envPBR } from '../../../env/pbrTextures.js';

/**
 * WALERON (OPER 707) — AAA Call of Duty / Battlefield Level Architecture Kit
 * Barcha 12 ta bobni to'g'ri koridordan chiqarib, quyidagi taktik elementlar bilan boyitadi:
 *  1) L va S shaklidagi ko'cha burilishlari (Chicane Corners) — har burchakda taktik tozalash!
 *  2) Zinapoyali 2-qavat baland otish platformalari (Climbable High-Ground Decks, +2.4m)!
 *  3) Chap va o'ng qanotdan aylanib o'tish yo'laklari (Side-Alley Flanking Pockets)!
 *  4) Ko'cha ustidan o'tuvchi osma ko'prik / arkalar (Overhead Tactical Bridges & Gantries)!
 *  - Barcha bloklar bitta InstancedMesh/batched materiallarda yig'iladi -> 60 FPS barqaror!
 */

const PALETTES = {
  concrete: { color: 0x7d827e, tex: 'concrete', tag: 'concrete', roughness: 0.88, metalness: 0.06 },
  stone:    { color: 0x8d816f, tex: 'rock',     tag: 'rock',     roughness: 0.92, metalness: 0.04 },
  sandbag:  { color: 0x9b8c6b, tex: 'rock',     tag: 'sandbag',  roughness: 0.95, metalness: 0.02 },
  steel:    { color: 0x45515c, tex: null,       tag: 'metal',    roughness: 0.48, metalness: 0.72 },
  darkSteel:{ color: 0x262d34, tex: null,       tag: 'metal',    roughness: 0.42, metalness: 0.78 },
  wood:     { color: 0x7c5a3a, tex: 'wood',     tag: 'wood',     roughness: 0.84, metalness: 0.04 },
  rust:     { color: 0x6e4230, tex: null,       tag: 'metal',    roughness: 0.65, metalness: 0.55 },
  snowStone:{ color: 0x9aa4ad, tex: 'rock',     tag: 'rock',     roughness: 0.85, metalness: 0.05 },
  marble:   { color: 0xb8b2a6, tex: 'concrete', tag: 'concrete', roughness: 0.68, metalness: 0.08 },
};

const CHAPTER_ARENAS = {
  // 1-BOB: Chegara darasi — S-burilishli dara, 2 ta baland qoya-platforma va qanot yo'laklari
  1: {
    followCanyon: true,
    wallMat: 'stone',
    deckMat: 'wood',
    chicanes: [
      { z: -222, side: -1, w: 6.2 },
      { z: -252, side: 1,  w: 6.4 },
      { z: -282, side: -1, w: 5.8 },
    ],
    decks: [
      { z: -238, side: 1,  offset: 11.5 },
      { z: -272, side: -1, offset: 12.0 },
    ],
    flanks: [
      { z: -235, side: -1, offset: 13.5, len: 18 },
      { z: -268, side: 1,  offset: 13.5, len: 18 },
    ],
    bridges: [
      { z: -245, span: 22 },
    ],
  },

  // 2-BOB: Chuqur chegara istehkomi — 3 pog'onali L/S qal'a, bunker balkonlari va xandaq qanotlari
  2: {
    followCanyon: true,
    wallMat: 'concrete',
    deckMat: 'concrete',
    chicanes: [
      { z: -48,  side: -1, w: 7.2 },
      { z: -84,  side: 1,  w: 7.4 },
      { z: -138, side: -1, w: 7.0 },
      { z: -178, side: 1,  w: 7.2 },
      { z: -232, side: -1, w: 7.5 },
    ],
    decks: [
      { z: -66,  side: 1,  offset: 12.0 },
      { z: -158, side: -1, offset: 11.8 },
      { z: -252, side: 1,  offset: 13.0 },
    ],
    flanks: [
      { z: -65,  side: -1, offset: 14.0, len: 20 },
      { z: -156, side: 1,  offset: 13.5, len: 22 },
      { z: -246, side: -1, offset: 15.0, len: 20 },
    ],
    bridges: [
      { z: -112, span: 24 },
      { z: -210, span: 26 },
    ],
  },

  // 3-BOB: Chimyon qorli dovoni — qorli qoya burilishlari, yashirin yog'och qanot va snayper balkoni
  3: {
    followCanyon: true,
    wallMat: 'snowStone',
    deckMat: 'wood',
    chicanes: [
      { z: -58,  side: 1,  w: 6.5 },
      { z: -108, side: -1, w: 6.8 },
      { z: -162, side: 1,  w: 6.5 },
    ],
    decks: [
      { z: -86,  side: -1, offset: 11.5 },
      { z: -178, side: 1,  offset: 12.2 },
    ],
    flanks: [
      { z: -135, side: -1, offset: 13.5, len: 20 },
      { z: -195, side: 1,  offset: 14.0, len: 18 },
    ],
    bridges: [
      { z: -130, span: 23 },
    ],
  },

  // 4-BOB: Maxfiy baza tashqi o'rmoni — kirishda L-burilishli postlar va baland kuzatuv platformasi
  4: {
    followCanyon: false,
    wallMat: 'concrete',
    deckMat: 'steel',
    chicanes: [
      { z: 22,  side: -1, w: 6.5 },
      { z: -10, side: 1,  w: 6.8 },
    ],
    decks: [
      { z: 6,   side: 1,  offset: 12.5 },
      { z: -24, side: -1, offset: 12.5 },
    ],
    flanks: [
      { z: -6,  side: -1, offset: 15.5, len: 22 },
      { z: -14, side: 1,  offset: 15.5, len: 20 },
    ],
    bridges: [
      { z: -32, span: 26 },
    ],
  },

  // 5-BOB: O'rmondan qochish (BTR trassasi) — yo'l chetidagi ulkan ko'priklar va yon postlar (markaz BTR uchun ochiq!)
  5: {
    followCanyon: true,
    wallMat: 'concrete',
    deckMat: 'steel',
    chicanes: [],
    decks: [
      { z: -110, side: -1, offset: 15.5 },
      { z: -215, side: 1,  offset: 15.5 },
    ],
    flanks: [
      { z: -145, side: -1, offset: 17.5, len: 22 },
      { z: -245, side: 1,  offset: 17.5, len: 22 },
    ],
    bridges: [
      { z: -85,  span: 28 },
      { z: -175, span: 28 },
      { z: -265, span: 28 },
    ],
  },

  // 6-BOB: OPER 707 Poligon — yon tomonda CQB mashq labirinti va ko'tariladigan instruktor minorasi
  6: {
    followCanyon: false,
    wallMat: 'concrete',
    deckMat: 'steel',
    chicanes: [],
    decks: [
      { z: 8,   side: -1, offset: 18.5 },
      { z: -12, side: 1,  offset: 36.5 },
    ],
    flanks: [
      { z: -8,  side: -1, offset: 20.5, len: 20 },
    ],
    bridges: [
      { z: 32, span: 30 },
    ],
  },

  // 7-BOB: Xalqaro aeroport perimetri — S-shaklli shahar bulvari, 2 ta osma galereya va yon xizmat ko'chalari
  7: {
    followCanyon: false,
    wallMat: 'concrete',
    deckMat: 'steel',
    chicanes: [
      { z: -42,  side: -1, w: 6.4 },
      { z: -96,  side: 1,  w: 6.8 },
      { z: -142, side: -1, w: 6.4 },
      { z: -182, side: 1,  w: 6.2 },
    ],
    decks: [
      { z: -64,  side: 1,  offset: 14.5 },
      { z: -158, side: -1, offset: 14.5 },
    ],
    flanks: [
      { z: -66,  side: -1, offset: 16.5, len: 24 },
      { z: -132, side: 1,  offset: 16.5, len: 24 },
      { z: -186, side: -1, offset: 16.5, len: 20 },
    ],
    bridges: [
      { z: -74,  span: 32 },
      { z: -168, span: 32 },
    ],
  },

  // 8-BOB: Aeroport terminali ichida — L-shaklli zal to'siqlari va ikki yondagi duty-free flank yo'laklari
  8: {
    followCanyon: false,
    wallMat: 'marble',
    deckMat: 'steel',
    chicanes: [
      { z: -28,  side: -1, w: 4.8 },
      { z: -102, side: 1,  w: 5.0 },
      { z: -188, side: -1, w: 4.8 },
    ],
    decks: [],
    flanks: [
      { z: -42,  side: 1,  offset: 11.2, len: 16 },
      { z: -124, side: -1, offset: 11.2, len: 18 },
      { z: -198, side: 1,  offset: 11.2, len: 16 },
    ],
    bridges: [
      { z: -60,  span: 24 },
      { z: -155, span: 24 },
    ],
  },

  // 9-BOB: Azam Kartel kompaniya hovlisi — konteyner L/S burilishlari, yuk estakadalari va kran ko'priklari
  9: {
    followCanyon: false,
    wallMat: 'rust',
    deckMat: 'steel',
    chicanes: [
      { z: -28,  side: 1,  w: 6.2 },
      { z: -62,  side: -1, w: 6.4 },
      { z: -104, side: 1,  w: 6.5 },
      { z: -138, side: -1, w: 6.2 },
    ],
    decks: [
      { z: -50,  side: 1,  offset: 12.8 },
      { z: -126, side: -1, offset: 12.8 },
    ],
    flanks: [
      { z: -52,  side: -1, offset: 15.0, len: 22 },
      { z: -128, side: 1,  offset: 15.0, len: 22 },
    ],
    bridges: [
      { z: -72,  span: 28 },
      { z: -145, span: 28 },
    ],
  },

  // 10-BOB: Kartel Bosh binosi — ichki CQB L-burilishli bo'linmalar va arxiv qanot yo'laklari
  10: {
    followCanyon: false,
    wallMat: 'concrete',
    deckMat: 'steel',
    chicanes: [
      { z: -190, side: -1, w: 4.2 },
      { z: -201, side: 1,  w: 4.2 },
    ],
    decks: [],
    flanks: [
      { z: -196, side: -1, offset: 9.2, len: 14 },
      { z: -196, side: 1,  offset: 9.2, len: 14 },
    ],
    bridges: [],
  },

  // 11-BOB: Chekka tog' qishlog'i — keskin L/S qishloq ko'chalari, tomga chiqish zinapoyalari va tosh arkalar!
  11: {
    followCanyon: true,
    wallMat: 'stone',
    deckMat: 'wood',
    chicanes: [
      { z: -38,  side: -1, w: 7.0 },
      { z: -78,  side: 1,  w: 7.2 },
      { z: -126, side: -1, w: 7.0 },
      { z: -172, side: 1,  w: 7.4 },
      { z: -222, side: -1, w: 7.0 },
      { z: -258, side: 1,  w: 6.8 },
    ],
    decks: [
      { z: -62,  side: 1,  offset: 12.0 },
      { z: -148, side: -1, offset: 12.2 },
      { z: -238, side: 1,  offset: 12.8 },
    ],
    flanks: [
      { z: -64,  side: -1, offset: 14.5, len: 22 },
      { z: -152, side: 1,  offset: 14.5, len: 22 },
      { z: -242, side: -1, offset: 15.5, len: 20 },
    ],
    bridges: [
      { z: -96,  span: 24 },
      { z: -196, span: 26 },
    ],
  },

  // 12-BOB: Azam Kartel qarorgohi — marmar-beton L/S mudofaa hovlisi, 2 ta qanot bastion va tantanali arka!
  12: {
    followCanyon: false,
    wallMat: 'marble',
    deckMat: 'concrete',
    chicanes: [
      { z: -182, side: -1, w: 6.2 },
      { z: -206, side: 1,  w: 6.4 },
    ],
    decks: [
      { z: -194, side: 1,  offset: 13.5 },
      { z: -218, side: -1, offset: 13.5 },
    ],
    flanks: [
      { z: -196, side: -1, offset: 16.0, len: 22 },
      { z: -216, side: 1,  offset: 16.0, len: 20 },
    ],
    bridges: [
      { z: -212, span: 30 },
    ],
  },
};

export function buildAaaTacticalArena(root, colliders, partNum) {
  const cfg = CHAPTER_ARENAS[partNum];
  if (!cfg) return null;

  const group = new THREE.Group();
  group.name = `chapter_${partNum}_aaa_tactical_arena`;
  const batches = new Map();

  function addBox(matKey, x, y, z, w, h, d, solid = true) {
    if (!batches.has(matKey)) batches.set(matKey, []);
    batches.get(matKey).push([x, y, z, w, h, d]);
    if (solid) {
      const p = PALETTES[matKey] || PALETTES.concrete;
      colliders.push(makeBoxCollider(x, y, z, w, h, d, p.tag));
    }
  }

  const centerAt = (z) => (cfg.followCanyon ? getCanyonCenterX(z) : 0);

  // 1. L va S SHAKLIDAGI KO'CHA BURILISH TO'SIQLARI (Chicane Corners)
  // To'g'ri koridorni vizual va taktik jihatdan kesib, chap -> o'ng -> chap shturm yaratadi!
  for (const ch of cfg.chicanes || []) {
    const cx = centerAt(ch.z);
    const s = ch.side; // -1 chapdan markazga, +1 o'ngdan markazga
    const x0 = cx + s * (ch.w * 0.55);
    const y = getTerrainHeight(x0, ch.z);

    // Asosiy L-devor (balandligi 2.8m — o'qni 100% to'sadi va ko'rish chizig'ini buradi!)
    addBox(cfg.wallMat, x0, y + 1.45, ch.z, ch.w, 2.9, 0.72, true);
    // L-burilish qanoti (old/orqa tomonga 3.4m qayrilgan)
    addBox(cfg.wallMat, x0 - s * (ch.w * 0.45), y + 1.45, ch.z - 1.6, 0.72, 2.9, 3.4, true);
    // Burchak oldida ko'krak baravar qum qopi / beton pana (otish pozitsiyasi!)
    addBox('sandbag', x0 - s * (ch.w * 0.62), y + 0.58, ch.z + 1.25, 2.2, 1.16, 0.78, true);
    // Yuqori taktik po'lat to'sin (AAA harbiy estetika)
    addBox('darkSteel', x0, y + 2.95, ch.z, ch.w + 0.25, 0.14, 0.84, false);
  }

  // 2. ZINAPOYALI 2-QAVATLI BALAND OTISH PLATFORMALARI (Climbable High-Ground Decks, +2.4m)
  // `moveBody` 0.54m pog'onaga sakramasdan silliq chiqadi — 7 ta 0.34m pog'ona!
  for (const dk of cfg.decks || []) {
    const cx = centerAt(dk.z);
    const s = dk.side;
    const dx = cx + s * dk.offset;
    const baseY = getTerrainHeight(dx, dk.z);
    const deckH = 2.38;
    const deckW = 4.6;
    const deckL = 7.4;

    // Platforma tayanch ustunlari (4 burchak)
    for (const ox of [-deckW * 0.42, deckW * 0.42]) {
      for (const oz of [-deckL * 0.42, deckL * 0.42]) {
        addBox('darkSteel', dx + ox, baseY + deckH * 0.5, dk.z + oz, 0.34, deckH, 0.34, true);
      }
    }

    // Asosiy 2-qavat poli (ustida bemalol yurish va otish uchun qalin mustahkam plita)
    addBox(cfg.deckMat, dx, baseY + deckH - 0.14, dk.z, deckW, 0.28, deckL, true);

    // Old (ko'chaga qaragan) va oldingi yon tomonda ko'krak baravar himoya devori (+1.05m)
    const streetSide = -s;
    addBox(cfg.wallMat, dx + streetSide * (deckW * 0.46), baseY + deckH + 0.54, dk.z, 0.34, 1.08, deckL, true);
    addBox('sandbag', dx, baseY + deckH + 0.52, dk.z - deckL * 0.46, deckW - 0.4, 1.04, 0.42, true);

    // Orqa tomondan (o'yinchi keladigan +Z tarafdan) silliq chiqish zinapoyasi (7 ta 0.34m pog'ona)
    const steps = 7;
    const stepH = deckH / steps;
    const stepD = 0.62;
    for (let st = 0; st < steps; st++) {
      const sy = baseY + (st + 1) * stepH;
      const sz = dk.z + deckL * 0.5 + (steps - st) * stepD;
      addBox('steel', dx, sy - stepH * 0.5, sz, 2.2, stepH, stepD + 0.08, true);
    }
    // Zinapoya yon panjaralari
    addBox('darkSteel', dx - 1.15, baseY + deckH * 0.55, dk.z + deckL * 0.5 + steps * stepD * 0.5, 0.10, 0.14, steps * stepD, false);
    addBox('darkSteel', dx + 1.15, baseY + deckH * 0.55, dk.z + deckL * 0.5 + steps * stepD * 0.5, 0.10, 0.14, steps * stepD, false);
  }

  // 3. YON QANOTDAN AYLANIB O'TISH YO'LAKLARI (Side-Alley Flanking Corridors)
  for (const fl of cfg.flanks || []) {
    const cx = centerAt(fl.z);
    const s = fl.side;
    const wallX = cx + s * (fl.offset - 2.6);
    const y = getTerrainHeight(wallX, fl.z);
    const segLen = fl.len * 0.36;

    // Asosiy ko'cha bilan flank yo'lagi orasidagi 2 qismli ajratuvchi devor (o'rtasida kirish/otish tuynugi bilan!)
    addBox(cfg.wallMat, wallX, y + 1.45, fl.z + fl.len * 0.28, 0.62, 2.9, segLen, true);
    addBox(cfg.wallMat, wallX, y + 1.45, fl.z - fl.len * 0.28, 0.62, 2.9, segLen, true);
    // Tuynuk ichida past pana (deraza / o't ochish uyasi)
    addBox('sandbag', wallX, y + 0.54, fl.z, 0.72, 1.08, fl.len * 0.22, true);
    // Flank yo'lagi ichidagi o'qdan parchalanadigan (Destructible!) yog'och yashiklar
    const crateMat = new THREE.MeshStandardMaterial({
      color: PALETTES.wood.color,
      map: (envPBR.wood?.() || pbr.woodTextures(1, 1))?.map || null,
      roughness: 0.84,
      metalness: 0.04,
    });
    for (const [ox, oz, cw, ch, cd] of [[0.6, 2.4, 1.5, 1.18, 1.35], [0.2, -3.2, 1.35, 1.08, 1.65]]) {
      const cxPos = cx + s * (fl.offset + ox);
      const czPos = fl.z + oz;
      const cyPos = y + ch * 0.5;
      const crateMesh = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), crateMat);
      crateMesh.position.set(cxPos, cyPos, czPos);
      crateMesh.castShadow = true;
      crateMesh.receiveShadow = true;
      group.add(crateMesh);
      const col = makeBoxCollider(cxPos, cyPos, czPos, cw, ch, cd, 'wood', crateMesh);
      col.destructible = true;
      col.hp = 68;
      colliders.push(col);
    }
  }

  // 4. KO'CHA USTIDAN O'TUVCHI OSMA KO'PRIKLAR / ARKALAR (Overhead Bridges & Gantries, +4.8m balandlik!)
  for (const br of cfg.bridges || []) {
    const cx = centerAt(br.z);
    const yL = getTerrainHeight(cx - br.span * 0.5, br.z);
    const yR = getTerrainHeight(cx + br.span * 0.5, br.z);
    const deckY = Math.max(yL, yR) + 4.9;

    // Ikki chetdagi ulkan tayanch ustunlar
    addBox(cfg.wallMat, cx - br.span * 0.5, yL + 2.6, br.z, 1.4, 5.2, 1.8, true);
    addBox(cfg.wallMat, cx + br.span * 0.5, yR + 2.6, br.z, 1.4, 5.2, 1.8, true);
    // Ko'cha ustidan o'tuvchi ko'prik to'sini (BTR/Tank bemalol tagidan o'tadi)
    addBox('steel', cx, deckY, br.z, br.span + 1.4, 0.45, 2.8, false);
    addBox('darkSteel', cx, deckY + 0.68, br.z - 1.32, br.span + 1.4, 0.92, 0.16, false);
    addBox('darkSteel', cx, deckY + 0.68, br.z + 1.32, br.span + 1.4, 0.92, 0.16, false);
  }

  // Batched InstancedMesh yaratish — yuzlab taktik bloklar atigi 5-7 draw call da chiziladi!
  const unitGeo = new THREE.BoxGeometry(1, 1, 1);
  const dummy = new THREE.Object3D();
  for (const [matKey, list] of batches) {
    const p = PALETTES[matKey] || PALETTES.concrete;
    let map = null;
    if (p.tex) {
      map = (envPBR[p.tex]?.() || pbr.concreteTextures(1, 1))?.map || null;
    }
    const mat = new THREE.MeshStandardMaterial({
      color: p.color,
      map,
      roughness: p.roughness,
      metalness: p.metalness,
    });
    const inst = new THREE.InstancedMesh(unitGeo, mat, list.length);
    inst.castShadow = list.length < 70;
    inst.receiveShadow = true;
    list.forEach(([x, y, z, w, h, d], idx) => {
      dummy.position.set(x, y, z);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    group.add(inst);
  }

  root.add(group);
  return group;
}
