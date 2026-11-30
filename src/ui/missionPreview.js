/**
 * WALERON — Deterministic High-Contrast Cinematic Mission Artwork Engine (Zero-WebGL, Zero Black-Screen!)
 * Har bir bob (PROLOG + 01..12) uchun o'ziga xos atmosfera, landshaft, yorug'lik va harbiy siluetli
 * yuqori sifatli 960x540 original san'at asarini yaratadi va xotirada keshlaydi.
 * Ikkinchi WebGLRenderer va parallel RAF sikli butunlay olib tashlangan — GPU yuklamasi 0%!
 */

const ART_CACHE = new Map();

function seededRand(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s & 0xffff) / 65536;
  };
}

function drawMountainRange(ctx, w, h, baseY, amp, color, seed, peaks = 9) {
  const rand = seededRand(seed);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, baseY);
  const step = w / peaks;
  for (let i = 1; i <= peaks; i++) {
    const px = i * step;
    const py = baseY - (0.35 + rand() * 0.65) * amp;
    ctx.lineTo(px - step * 0.45, py);
    ctx.lineTo(px, baseY - rand() * amp * 0.28);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
}

function drawHeliSilhouette(ctx, cx, cy, scale = 1, glowColor = '#ef4444') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#090c12';
  // Rotor blur
  ctx.fillRect(-58, -16, 116, 2.5);
  ctx.fillRect(-3, -16, 6, 8);
  // Fuselage + tail
  ctx.beginPath();
  ctx.moveTo(-26, -6);
  ctx.lineTo(20, -9);
  ctx.lineTo(54, -4);
  ctx.lineTo(58, -14);
  ctx.lineTo(62, -14);
  ctx.lineTo(60, 0);
  ctx.lineTo(18, 8);
  ctx.lineTo(-22, 8);
  ctx.lineTo(-32, 2);
  ctx.closePath();
  ctx.fill();
  // Nav beacon
  ctx.fillStyle = glowColor;
  ctx.beginPath();
  ctx.arc(-22, 3, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBTRSilhouette(ctx, cx, cy, scale = 1, headlights = true) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#0c1016';
  ctx.beginPath();
  ctx.moveTo(-64, 8);
  ctx.lineTo(-50, -14);
  ctx.lineTo(44, -14);
  ctx.lineTo(64, 4);
  ctx.lineTo(60, 14);
  ctx.lineTo(-60, 14);
  ctx.closePath();
  ctx.fill();
  // Turret + barrel
  ctx.fillRect(-16, -26, 28, 13);
  ctx.fillRect(-52, -23, 38, 4);
  // 4 wheels
  for (const wx of [-40, -14, 14, 40]) {
    ctx.beginPath();
    ctx.arc(wx, 14, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  if (headlights) {
    const beam = ctx.createLinearGradient(-60, 0, -185, 16);
    beam.addColorStop(0, 'rgba(255, 224, 150, 0.55)');
    beam.addColorStop(1, 'rgba(255, 224, 150, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-60, -2);
    ctx.lineTo(-185, -18);
    ctx.lineTo(-185, 28);
    ctx.lineTo(-60, 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawWatchtower(ctx, x, y, hScale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(hScale, hScale);
  ctx.strokeStyle = '#0e131b';
  ctx.fillStyle = '#0e131b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-18, 0); ctx.lineTo(-11, -85);
  ctx.moveTo(18, 0); ctx.lineTo(11, -85);
  ctx.moveTo(-15, -24); ctx.lineTo(13, -55);
  ctx.moveTo(15, -24); ctx.lineTo(-13, -55);
  ctx.stroke();
  ctx.fillRect(-18, -104, 36, 20);
  ctx.fillRect(-23, -108, 46, 5);
  ctx.fillStyle = 'rgba(255, 232, 178, 0.85)';
  ctx.fillRect(-10, -98, 20, 6);
  ctx.restore();
}

function drawPineForest(ctx, w, baseY, count, seed, color = '#0a120f', maxH = 72) {
  const rand = seededRand(seed);
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const tx = rand() * w;
    const th = maxH * (0.45 + rand() * 0.55);
    const tw = th * 0.32;
    ctx.beginPath();
    ctx.moveTo(tx, baseY - th);
    ctx.lineTo(tx - tw, baseY + 12);
    ctx.lineTo(tx + tw, baseY + 12);
    ctx.closePath();
    ctx.fill();
  }
}

function renderMissionArtwork(mission) {
  const pid = typeof mission?.previewId === 'number' ? mission.previewId : (Number(mission?.partNum) >= 0 ? 100 + Number(mission.partNum) : 100);
  const c = document.createElement('canvas');
  const w = (c.width = 960);
  const h = (c.height = 540);
  const ctx = c.getContext('2d');
  if (!ctx) return 'data:image/png;base64,AA==';

  // Palettes per mission (100 = Prologue, 101..112 = Chapters 1..12)
  const palettes = {
    100: ['#111c2b', '#4d3632', '#c26c3b', '#1a1b1e'], // Prologue: Sariosiyo mountain base golden dusk
    101: ['#14263d', '#3e6282', '#d4a373', '#1d241f'], // Ch.1: Morning canyon border
    102: ['#18293b', '#52687a', '#c9884f', '#22221c'], // Ch.2: Fortified rocky border outpost
    103: ['#18293d', '#4c6d8c', '#c8dff2', '#9fb4c7'], // Ch.3: Snowy Chimyon mountains
    104: ['#050b14', '#0e1d30', '#1c3242', '#0a1210'], // Ch.4: Classified night forest facility
    105: ['#121b26', '#3d4d59', '#9c5c34', '#161b18'], // Ch.5: Armored chase forest road
    106: ['#142c47', '#3f6c96', '#d1b588', '#252922'], // Ch.6: OPER 707 training facility
    107: ['#151a24', '#383d4a', '#995332', '#171a20'], // Ch.7: Airport exterior assault
    108: ['#0c121c', '#1c2838', '#334861', '#141922'], // Ch.8: Airport terminal interior
    109: ['#060b14', '#132238', '#253954', '#0d121a'], // Ch.9: Azam Kartel outskirts HQ
    110: ['#080c14', '#1b202b', '#69241b', '#101318'], // Ch.10: Industrial Company breach
    111: ['#1a1624', '#6b3b30', '#d97b3e', '#1e1915'], // Ch.11: Remote dusk mountain village
    112: ['#120e1a', '#4f2428', '#d4793b', '#161418'], // Ch.12: Final operation cliffside dawn
  };
  const [skyTop, skyMid, skyHoriz, groundCol] = palettes[pid] || palettes[100];

  // 1. Atmospheric Sky Gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  sky.addColorStop(0, skyTop);
  sky.addColorStop(0.55, skyMid);
  sky.addColorStop(1, skyHoriz);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Subtle Sun / Moon Atmospheric Glow
  const sunX = pid === 103 ? w * 0.72 : pid % 2 === 0 ? w * 0.68 : w * 0.34;
  const sunY = h * 0.42;
  const glow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 340);
  glow.addColorStop(0, pid === 104 || pid === 109 ? 'rgba(148, 197, 255, 0.28)' : 'rgba(255, 214, 153, 0.36)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // 2. Scene-Specific Environmental Architecture & Storytelling Silhouettes
  if (pid === 108) {
    // 08 — AEROPORT: TERMINAL (Interior vaulted ceiling, skylights, flight board, security arches)
    ctx.fillStyle = '#0d1420';
    ctx.fillRect(0, 0, w, h * 0.24);
    for (let i = 0; i < 6; i++) {
      const lx = 90 + i * 160;
      ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
      ctx.fillRect(lx, 32, 92, 16);
      const cone = ctx.createLinearGradient(lx + 46, 48, lx + 46, h * 0.82);
      cone.addColorStop(0, 'rgba(186, 230, 253, 0.14)');
      cone.addColorStop(1, 'rgba(186, 230, 253, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(lx, 48); ctx.lineTo(lx + 92, 48); ctx.lineTo(lx + 150, h * 0.85); ctx.lineTo(lx - 58, h * 0.85);
      ctx.closePath();
      ctx.fill();
    }
    // Check-in & Departure board
    ctx.fillStyle = '#090d14';
    ctx.fillRect(290, 140, 380, 74);
    ctx.fillStyle = '#f59e0b';
    for (let r = 0; r < 4; r++) {
      ctx.fillRect(312, 155 + r * 14, 180 + (r % 2) * 85, 5);
      ctx.fillRect(585, 155 + r * 14, 62, 5);
    }
    // Floor + pillars + security gates
    ctx.fillStyle = '#1b2432';
    ctx.fillRect(0, h * 0.64, w, h * 0.36);
    ctx.fillStyle = '#0e141e';
    for (const px of [120, 310, 650, 840]) ctx.fillRect(px, 60, 28, h * 0.62);
    for (const gx of [410, 480, 550]) {
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 6;
      ctx.strokeRect(gx - 22, h * 0.48, 44, h * 0.22);
    }
  } else if (pid === 107) {
    // 07 — AEROPORT: HUJUM (Terminal facade, ATC Control Tower, burning smoke)
    drawMountainRange(ctx, w, h, h * 0.56, 65, 'rgba(24,30,42,0.55)', 707, 7);
    // Wide glass Terminal facade
    ctx.fillStyle = '#141c28';
    ctx.fillRect(80, h * 0.38, 620, h * 0.32);
    ctx.fillStyle = '#1e334a';
    for (let wx = 98; wx < 680; wx += 44) ctx.fillRect(wx, h * 0.42, 34, h * 0.22);
    ctx.fillStyle = '#0c1017';
    ctx.fillRect(60, h * 0.36, 660, 18); // Canopy
    // ATC Control Tower
    ctx.fillRect(765, h * 0.16, 26, h * 0.54);
    ctx.fillRect(742, h * 0.12, 72, 34);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(748, h * 0.15, 60, 14);
    // Fire & Smoke Plumes
    const fire = ctx.createRadialGradient(340, h * 0.64, 8, 340, h * 0.58, 165);
    fire.addColorStop(0, 'rgba(255, 120, 34, 0.72)');
    fire.addColorStop(0.45, 'rgba(180, 45, 20, 0.32)');
    fire.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fire;
    ctx.fillRect(140, h * 0.28, 420, h * 0.48);
    ctx.fillStyle = groundCol;
    ctx.fillRect(0, h * 0.68, w, h * 0.32);
    drawBTRSilhouette(ctx, 210, h * 0.72, 1.05, true);
  } else if (pid === 109 || pid === 110) {
    // 09 — AZAM KARTEL / 10 — MAXFIY KOMPANIYA (Outskirts Industrial Company HQ & Breach)
    drawMountainRange(ctx, w, h, h * 0.58, 50, '#0c121e', pid * 13, 8);
    ctx.fillStyle = '#101622';
    ctx.fillRect(170, h * 0.30, 560, h * 0.40);
    ctx.fillStyle = '#192233';
    for (let r = 0; r < 3; r++) {
      for (let col = 0; col < 10; col++) {
        ctx.fillStyle = ((r + col + pid) % 4 === 0) ? 'rgba(251, 191, 36, 0.42)' : '#1a2538';
        ctx.fillRect(195 + col * 52, h * 0.34 + r * 44, 34, 22);
      }
    }
    drawWatchtower(ctx, 110, h * 0.70, 0.95);
    drawWatchtower(ctx, 830, h * 0.70, 0.95);
    if (pid === 109) drawHeliSilhouette(ctx, 270, h * 0.20, 1.0, '#38bdf8');
    if (pid === 110) {
      // Breaching charge blast glow at main entrance!
      const blast = ctx.createRadialGradient(450, h * 0.62, 6, 450, h * 0.62, 130);
      blast.addColorStop(0, 'rgba(255, 195, 95, 0.92)');
      blast.addColorStop(0.4, 'rgba(220, 38, 38, 0.48)');
      blast.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = blast;
      ctx.fillRect(300, h * 0.42, 300, 220);
    }
    ctx.fillStyle = groundCol;
    ctx.fillRect(0, h * 0.68, w, h * 0.32);
  } else {
    // Mountain, Snow, Forest, Chase, Training, Village & Cliffside Finale Landscapes
    drawMountainRange(ctx, w, h, h * 0.58, 165, pid === 103 ? '#7c9cb8' : 'rgba(18, 24, 34, 0.58)', pid * 7 + 1, 8);
    drawMountainRange(ctx, w, h, h * 0.64, 125, pid === 103 ? '#567591' : 'rgba(14, 18, 26, 0.80)', pid * 11 + 3, 10);

    if (pid === 104 || pid === 105) {
      drawPineForest(ctx, w, h * 0.68, 48, pid * 19, '#08110e', 88);
    } else if (pid === 103) {
      drawPineForest(ctx, w, h * 0.70, 34, 303, '#172b28', 74);
    }

    // Ground plane
    ctx.fillStyle = groundCol;
    ctx.fillRect(0, h * 0.66, w, h * 0.34);

    if (pid === 100) {
      // Prologue: Mountain base, twin Mi-24 gunships, watchtower, BTR convoy
      drawWatchtower(ctx, 165, h * 0.70, 1.0);
      drawBTRSilhouette(ctx, 360, h * 0.72, 1.05, true);
      drawBTRSilhouette(ctx, 560, h * 0.73, 0.85, false);
      drawHeliSilhouette(ctx, 640, h * 0.24, 1.15);
      drawHeliSilhouette(ctx, 790, h * 0.32, 0.82);
    } else if (pid === 101) {
      // Ch.1: Border canyon + Mi-8 heli + watchtower
      drawWatchtower(ctx, 730, h * 0.68, 0.9);
      drawHeliSilhouette(ctx, 520, h * 0.24, 1.12);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.38)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(520, h * 0.26); ctx.lineTo(520, h * 0.62); ctx.stroke();
    } else if (pid === 102) {
      // Ch.2: Fortified Border Post bunker + BTR + tracer streaks
      ctx.fillStyle = '#181c22';
      ctx.fillRect(540, h * 0.54, 180, 68);
      drawWatchtower(ctx, 760, h * 0.67, 0.95);
      drawBTRSilhouette(ctx, 350, h * 0.71, 0.95, true);
      ctx.strokeStyle = 'rgba(255, 200, 90, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(160, h * 0.68); ctx.lineTo(590, h * 0.56); ctx.stroke();
    } else if (pid === 103) {
      // Ch.3: Snowy Chimyon cabin with warm window + falling snow!
      ctx.fillStyle = '#1e2830';
      ctx.fillRect(545, h * 0.54, 145, 76);
      ctx.fillStyle = '#e2eef8';
      ctx.beginPath(); ctx.moveTo(530, h * 0.55); ctx.lineTo(618, h * 0.46); ctx.lineTo(706, h * 0.55); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(580, h * 0.60, 26, 22);
      ctx.fillRect(632, h * 0.60, 26, 22);
      const snowRand = seededRand(999);
      ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
      for (let i = 0; i < 160; i++) {
        ctx.beginPath();
        ctx.arc(snowRand() * w, snowRand() * h, 1.2 + snowRand() * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (pid === 104) {
      // Ch.4: Classified Forest Underground Bunker Portal + red beacon
      ctx.fillStyle = '#121820';
      ctx.fillRect(360, h * 0.46, 240, 120);
      ctx.fillStyle = '#06090e';
      ctx.fillRect(425, h * 0.52, 110, 88);
      const redG = ctx.createRadialGradient(480, h * 0.50, 4, 480, h * 0.50, 110);
      redG.addColorStop(0, 'rgba(239, 68, 68, 0.85)');
      redG.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = redG;
      ctx.fillRect(350, h * 0.36, 260, 210);
    } else if (pid === 105) {
      // Ch.5: Armored BTR chase + explosion + helicopter pursuit
      drawBTRSilhouette(ctx, 430, h * 0.72, 1.25, true);
      drawHeliSilhouette(ctx, 730, h * 0.25, 1.05, '#ef4444');
      const exp = ctx.createRadialGradient(690, h * 0.64, 8, 690, h * 0.62, 130);
      exp.addColorStop(0, 'rgba(255, 178, 72, 0.85)');
      exp.addColorStop(0.5, 'rgba(220, 38, 38, 0.38)');
      exp.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = exp;
      ctx.fillRect(540, h * 0.40, 300, 230);
    } else if (pid === 106) {
      // Ch.6: OPER 707 training base — tank, BTR, watchtowers, heli
      drawWatchtower(ctx, 180, h * 0.68, 0.92);
      drawWatchtower(ctx, 780, h * 0.68, 0.92);
      drawBTRSilhouette(ctx, 480, h * 0.72, 1.15, false);
      drawHeliSilhouette(ctx, 320, h * 0.26, 0.95, '#22c55e');
    } else if (pid === 111) {
      // Ch.11: Terraced remote mountain village at dusk
      ctx.fillStyle = '#1f1916';
      for (const [vx, vy, vw, vh] of [[180, 310, 96, 54], [320, 290, 110, 62], [520, 278, 120, 68], [690, 302, 102, 58]]) {
        ctx.fillRect(vx, vy, vw, vh);
        ctx.fillStyle = 'rgba(251, 146, 60, 0.72)';
        ctx.fillRect(vx + 22, vy + 18, 16, 16);
        ctx.fillStyle = '#1f1916';
      }
    } else if (pid === 112) {
      // Ch.12: Cliffside fortified residence at crimson dawn (spoiler-free)
      ctx.fillStyle = '#121016';
      ctx.fillRect(310, h * 0.40, 340, 140);
      ctx.fillRect(260, h * 0.56, 440, 52);
      ctx.fillStyle = 'rgba(255, 196, 118, 0.55)';
      for (const wx of [350, 415, 480, 545, 600]) ctx.fillRect(wx, h * 0.45, 24, 34);
    }
  }

  // 3. Cinematic Vignette & Subtle Film Grain Banding
  const vig = ctx.createRadialGradient(w * 0.55, h * 0.45, w * 0.20, w * 0.5, h * 0.5, w * 0.68);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(4, 6, 10, 0.78)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // Bottom crimson tactical edge line
  ctx.fillStyle = 'rgba(185, 28, 28, 0.65)';
  ctx.fillRect(0, h - 3, w, 3);

  return c.toDataURL('image/jpeg', 0.90);
}

export function getMissionPreviewDataUrl(mission) {
  if (!mission) return '';
  const key = `art_v4_${mission.id}_${mission.previewId}`;
  if (ART_CACHE.has(key)) return ART_CACHE.get(key);
  const url = renderMissionArtwork(mission);
  ART_CACHE.set(key, url);
  return url;
}

// Backward-compatible no-op stub (ikkinchi WebGLRenderer va parallel RAF sikli butunlay olib tashlandi!)
export const campaign3D = {
  startLive() {},
  stopLive() {},
  getMissionPreviewDataUrl,
};
