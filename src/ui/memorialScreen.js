/**
 * OPER 707 — 12-QISM EMOTSIONAL XOTIRA EKRANI VA JAMOA POSTERI
 * 1-sahna: Qop-qora fonda Siroj Po'latovning yakkaxon yodgorlik portreti.
 * 2-sahna: OPER 707 jamoaviy posteri (Mayor Akrom, Tarpeda, Kapitan Ali, Siroj Po'latov) va muqaddas shiorlar.
 */

function drawMilitaryPortraitFigure(ctx, cx, baseY, scale, opts) {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);

  // Yelka va taktik forma silueti
  const uniGrad = ctx.createLinearGradient(0, -175, 0, 0);
  uniGrad.addColorStop(0, opts.uniformTop || '#33462f');
  uniGrad.addColorStop(1, '#121814');
  ctx.fillStyle = uniGrad;
  ctx.beginPath();
  ctx.moveTo(-78, 0);
  ctx.quadraticCurveTo(-72, -82, -36, -98);
  ctx.lineTo(36, -98);
  ctx.quadraticCurveTo(72, -82, 78, 0);
  ctx.closePath();
  ctx.fill();

  // Zirhli jilet (Plate carrier) va razgruzka chiziqlari
  ctx.fillStyle = opts.vest || '#1d251d';
  ctx.beginPath();
  ctx.roundRect(-44, -90, 88, 88, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1.6;
  for (let y = -72; y <= -24; y += 16) {
    ctx.beginPath();
    ctx.moveTo(-34, y);
    ctx.lineTo(34, y);
    ctx.stroke();
  }

  // Mayor Akrom uchun pogon yulduzi
  if (opts.role === 'mayor') {
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.arc(-48, -88, 4, 0, Math.PI * 2);
    ctx.arc(48, -88, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bo'yin
  ctx.fillStyle = opts.masked ? '#181d1a' : '#bf8b67';
  ctx.fillRect(-15, -118, 30, 24);

  // Bosh shakli
  ctx.fillStyle = '#cf9a74';
  ctx.beginPath();
  ctx.ellipse(0, -144, 28, 34, 0, 0, Math.PI * 2);
  ctx.fill();

  if (opts.masked) {
    // TARPEDA: Taktik qora balaklava va qoraytirilgan ko'zoynak (yuzi va ismi abadiy sir!)
    ctx.fillStyle = '#171c1a';
    ctx.beginPath();
    ctx.ellipse(0, -144, 29, 35, 0, 0, Math.PI * 2);
    ctx.fill();

    // Taktik ko'zoynak (visor)
    const visGrad = ctx.createLinearGradient(-22, -154, 22, -142);
    visGrad.addColorStop(0, '#0f172a');
    visGrad.addColorStop(0.5, '#334155');
    visGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = visGrad;
    ctx.beginPath();
    ctx.roundRect(-22, -155, 44, 14, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(239,68,68,0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  } else {
    // Qoshlar, mardona nigoh va yuz chiziqlari
    ctx.fillStyle = '#231f20';
    ctx.fillRect(-18, -154, 12, 3);
    ctx.fillRect(6, -154, 12, 3);

    ctx.fillStyle = '#1e1b18';
    ctx.beginPath();
    ctx.arc(-11, -147, 2.6, 0, Math.PI * 2);
    ctx.arc(11, -147, 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Siroj uchun samimiy iliq tabassum, Mayor va Ali uchun jiddiy irodali chiziq
    ctx.strokeStyle = '#7c4d34';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    if (opts.role === 'siroj') {
      ctx.arc(0, -133, 8, 0.15 * Math.PI, 0.85 * Math.PI);
    } else {
      ctx.moveTo(-7, -129);
      ctx.lineTo(7, -129);
    }
    ctx.stroke();
  }

  // Bosh kiyimi: Mayor furajkasi / Beret / Taktik dubulg'a
  if (opts.role === 'mayor') {
    ctx.fillStyle = '#1e3324';
    ctx.beginPath();
    ctx.moveTo(-34, -165);
    ctx.lineTo(34, -165);
    ctx.lineTo(40, -182);
    ctx.lineTo(-40, -182);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#111619';
    ctx.fillRect(-30, -166, 60, 6);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(0, -173, 4.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = opts.helmet || '#2b3b28';
    ctx.beginPath();
    ctx.arc(0, -154, 31, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1c241b';
    ctx.fillRect(-31, -157, 62, 6);
  }

  // Oltin kontur yorug'ligi (Rim light)
  ctx.strokeStyle = 'rgba(255, 208, 138, 0.35)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-74, -6);
  ctx.quadraticCurveTo(-68, -82, -36, -98);
  ctx.stroke();

  // Ism lavhasi
  if (opts.label) {
    ctx.fillStyle = 'rgba(12, 16, 22, 0.86)';
    ctx.fillRect(-66, -24, 132, 22);
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-66, -24, 132, 22);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(opts.label, 0, -9);
  }

  ctx.restore();
}

export function drawSirojMemorialCanvas(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = (canvas.width = 460);
  const h = (canvas.height = 520);

  ctx.fillStyle = '#030406';
  ctx.fillRect(0, 0, w, h);

  // Sokin oltin-kumush nur doirasi
  const glow = ctx.createRadialGradient(w / 2, h * 0.42, 18, w / 2, h * 0.42, 220);
  glow.addColorStop(0, 'rgba(251, 191, 36, 0.22)');
  glow.addColorStop(0.55, 'rgba(56, 78, 98, 0.10)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  drawMilitaryPortraitFigure(ctx, w / 2, h * 0.78, 1.65, {
    role: 'siroj',
    uniformTop: '#384f33',
    vest: '#222d20',
    helmet: '#2f422b',
    masked: false,
  });

  // Ramka va xotira lentasi
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, w - 32, h - 32);

  // Pastki burchakda qora-oltin motam tasmasi
  ctx.fillStyle = '#090b0e';
  ctx.beginPath();
  ctx.moveTo(w - 110, h - 16);
  ctx.lineTo(w - 16, h - 110);
  ctx.lineTo(w - 16, h - 76);
  ctx.lineTo(w - 76, h - 16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function drawOper707PosterCanvas(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = (canvas.width = 920);
  const h = (canvas.height = 420);

  // Shafaq tog' osmoni
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#090d16');
  sky.addColorStop(0.55, '#1e1b29');
  sky.addColorStop(0.85, '#4b2824');
  sky.addColorStop(1, '#0b0e13');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Quyosh nuri jilosi
  const sunGlow = ctx.createRadialGradient(w / 2, h * 0.65, 20, w / 2, h * 0.65, 360);
  sunGlow.addColorStop(0, 'rgba(245, 158, 11, 0.32)');
  sunGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, h);

  // Tog' tizmalari silueti
  ctx.fillStyle = '#12161f';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, 265);
  ctx.lineTo(130, 185);
  ctx.lineTo(260, 245);
  ctx.lineTo(430, 162);
  ctx.lineTo(610, 238);
  ctx.lineTo(770, 178);
  ctx.lineTo(w, 255);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // OPER 707 4 QAHRAMONI YONMA-YON: Mayor Akrom, Tarpeda, Kapitan Ali, Siroj Po'latov
  drawMilitaryPortraitFigure(ctx, 165, 392, 1.24, {
    role: 'mayor',
    uniformTop: '#263b28',
    vest: '#19261b',
    label: 'MAYOR AKROM',
  });
  drawMilitaryPortraitFigure(ctx, 365, 392, 1.30, {
    role: 'tarpeda',
    uniformTop: '#232b26',
    vest: '#141817',
    helmet: '#1b221f',
    masked: true,
    label: 'TARPEDA',
  });
  drawMilitaryPortraitFigure(ctx, 565, 392, 1.28, {
    role: 'ali',
    uniformTop: '#354a30',
    vest: '#202b1f',
    helmet: '#2a3b26',
    label: 'KAPITAN ALI',
  });
  drawMilitaryPortraitFigure(ctx, 760, 392, 1.26, {
    role: 'siroj',
    uniformTop: '#3a5034',
    vest: '#232e21',
    helmet: '#2e4129',
    label: "SIROJ PO'LATOV",
  });

  // Yuqori "OPER 707" emblemasi chizig'i
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, w - 28, h - 28);
}
