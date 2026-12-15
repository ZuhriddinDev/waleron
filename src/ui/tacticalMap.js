import { getTerrainHeight } from '../engine/physics.js';

/**
 * WALERON — [M] 2D Topografik Taktik Xarita (Real-time Top-Down Combat Map)
 *  - Relyef balandlik izoliniyalari (Topographic Contour Lines)
 *  - O'yinchi (Tarpeda) joylashuvi va ko'rish konusi (FOV)
 *  - Otryad safdoshlari (Kapitan Ali, Siroj Po'latov)
 *  - Aniqlangan dushmanlar + Snayper nuqtalari + Portlovchi yonilg'i bochkalari
 *  - Xarita binolari, beton to'siqlar va faol missiya nishoni (Objective)
 */
export class TacticalMap {
  constructor() {
    this.visible = false;
    this.el = document.createElement('div');
    this.el.className = 'tactical-map-overlay hidden';
    this.el.innerHTML = `
      <div class="tacmap-frame">
        <div class="tacmap-head">
          <span id="tacmap-title">TOPOGRAFIK XARITA // OPER 707</span>
          <span id="tacmap-obj">VAZIFA: —</span>
        </div>
        <canvas class="tacmap-canvas" width="780" height="440"></canvas>
        <div class="tacmap-legend">
          <span><b style="color:#ffffff">▲</b> TARPEDA</span>
          <span><b style="color:#4ade80">●</b> SAFDOSHLAR</span>
          <span><b style="color:#ef4444">●</b> DUSHMAN</span>
          <span><b style="color:#f97316">⬢</b> BOCHKA</span>
          <span><b style="color:#facc15">◆</b> NISHON</span>
          <span style="opacity:0.75">[M] YOPISH</span>
        </div>
      </div>
    `;
    document.body.appendChild(this.el);

    this.titleEl = this.el.querySelector('#tacmap-title');
    this.objEl = this.el.querySelector('#tacmap-obj');
    this.canvas = this.el.querySelector('.tacmap-canvas');
    this.ctx = this.canvas.getContext('2d');
  }

  setVisible(show) {
    if (this.visible === show) return;
    this.visible = show;
    this.el.classList.toggle('hidden', !show);
  }

  render({ mission, player, squad, objectivePos = null, objectiveText = '', missionTitle = '', time = 0 }) {
    if (!this.visible || !mission || !player) return;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    if (this.titleEl) {
      this.titleEl.textContent = `TAKTIK XARITA // ${(missionTitle || 'OPER 707').toUpperCase()}`;
    }
    if (this.objEl) {
      let distStr = '';
      if (objectivePos) {
        const d = Math.round(Math.hypot(objectivePos.x - player.pos.x, objectivePos.z - player.pos.z));
        distStr = ` (${d}M)`;
      }
      this.objEl.textContent = `VAZIFA: ${(objectiveText || 'JANGOVAR TOPSHIRIQ').toUpperCase()}${distStr}`;
    }

    // Fon va taktik to'r
    ctx.fillStyle = '#071018';
    ctx.fillRect(0, 0, w, h);

    // Xarita masshtabi: o'yinchi markazda, 1 metr = 4.2 piksel (~185m x 105m ko'rinish)
    const scale = mission.valley ? Math.min(w,h)/535 : 4.2;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const px = mission.valley ? 0 : player.pos.x;
    const pz = mission.valley ? -80 : player.pos.z;

    const toScreenX = (wx) => cx + (wx - px) * scale;
    const toScreenY = (wz) => cy + (wz - pz) * scale;

    // 1. Taktik koordinata to'ri (har 10 metrda)
    const gridStep = 10;
    const startX = Math.floor((px - w / (2 * scale)) / gridStep) * gridStep;
    const endX = px + w / (2 * scale);
    const startZ = Math.floor((pz - h / (2 * scale)) / gridStep) * gridStep;
    const endZ = pz + h / (2 * scale);

    ctx.strokeStyle = 'rgba(74, 222, 128, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = startX; gx <= endX; gx += gridStep) {
      const sx = toScreenX(gx);
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, h);
    }
    for (let gz = startZ; gz <= endZ; gz += gridStep) {
      const sy = toScreenY(gz);
      ctx.moveTo(0, sy);
      ctx.lineTo(w, sy);
    }
    ctx.stroke();

    // Masofa halqalari (25m, 50m)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    for (const rMeters of [25, 50]) {
      ctx.beginPath();
      ctx.arc(toScreenX(player.pos.x), toScreenY(player.pos.z), rMeters * scale, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 1.5 Topografik balandlik izoliniyalari (Elevation Contours)
    const stepW = mission.valley ? 15 : 6;
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.11)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gz = startZ; gz < endZ; gz += stepW) {
      for (let gx = startX; gx < endX; gx += stepW) {
        const h0 = Math.floor(getTerrainHeight(gx, gz) / 2.2);
        const hR = Math.floor(getTerrainHeight(gx + stepW, gz) / 2.2);
        const hD = Math.floor(getTerrainHeight(gx, gz + stepW) / 2.2);
        const sx = toScreenX(gx);
        const sy = toScreenY(gz);
        if (h0 !== hR) {
          ctx.moveTo(sx + stepW * scale * 0.5, sy);
          ctx.lineTo(sx + stepW * scale * 0.5, sy + stepW * scale);
        }
        if (h0 !== hD) {
          ctx.moveTo(sx, sy + stepW * scale * 0.5);
          ctx.lineTo(sx + stepW * scale, sy + stepW * scale * 0.5);
        }
      }
    }
    ctx.stroke();

    // 2. Xarita to'siqlari va binolar (AABB colliders — minx/maxx va minX/maxX mosligi)
    const colliders = mission.colliders || [];
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (!c || c.noSolid || c.broken) continue;
      const minX = c.minx ?? c.minX;
      const maxX = c.maxx ?? c.maxX;
      const minY = c.miny ?? c.minY;
      const maxY = c.maxy ?? c.maxY;
      const minZ = c.minz ?? c.minZ;
      const maxZ = c.maxz ?? c.maxZ;
      if (minX === undefined || maxX === undefined) continue;
      const bw = (maxX - minX);
      const bd = (maxZ - minZ);
      const bh = (maxY - minY);
      if (bh < 0.45 || bw > 140 || bd > 140) continue;

      const sx = toScreenX(minX);
      const sy = toScreenY(minZ);
      const sw = bw * scale;
      const sh = bd * scale;
      if (sx + sw < 0 || sx > w || sy + sh < 0 || sy > h) continue;

      if (c.tag === 'barrel') {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.65)';
      } else if (c.tag === 'metal' || c.tag === 'thick_metal') {
        ctx.fillStyle = 'rgba(100, 116, 139, 0.55)';
      } else if (bh > 3.2) {
        ctx.fillStyle = 'rgba(51, 65, 85, 0.72)';
      } else {
        ctx.fillStyle = 'rgba(71, 85, 105, 0.48)';
      }
      ctx.fillRect(sx, sy, Math.max(2, sw), Math.max(2, sh));
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.strokeRect(sx, sy, Math.max(2, sw), Math.max(2, sh));
    }

    // 3. Faol nishon (Objective)
    if (mission.valley) {
      ctx.save();
      ctx.strokeStyle = '#9b8663';
      ctx.lineWidth = 2;
      for (const road of mission.valley.roads) {
        ctx.beginPath();
        for (const [x,z] of road) ctx.lineTo(toScreenX(x),toScreenY(z));
        ctx.stroke();
      }
      ctx.strokeStyle = '#3687ac';
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let z=-260;z<=100;z+=4) ctx.lineTo(toScreenX(66+5*Math.sin(z*0.034)),toScreenY(z));
      ctx.stroke();
      ctx.font='bold 13px monospace';
      ctx.textAlign='center';
      for (const site of mission.valley.sites) {
        const x=toScreenX(site.x),y=toScreenY(site.z);
        ctx.fillStyle=site.seen?'#68ebaa':'#ffb538';
        ctx.fillRect(x-4,y-4,8,8);
        ctx.fillText(site.name,x,y-10);
      }
      ctx.restore();
    }
    if (objectivePos) {
      let ox = toScreenX(objectivePos.x);
      let oy = toScreenY(objectivePos.z);
      const clamped = ox < 18 || ox > w - 18 || oy < 18 || oy > h - 18;
      ox = Math.max(18, Math.min(w - 18, ox));
      oy = Math.max(18, Math.min(h - 18, oy));

      const pulse = 1 + Math.sin(time * 5.5) * 0.25;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 11 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = clamped ? '#fbbf24' : '#facc15';
      ctx.fillRect(-5, -5, 10, 10);
      ctx.restore();
    }

    // 3.5 Portlovchi yonilg'i bochkalari (Tactical Hazards)
    const barrels = mission.barrels || [];
    for (let i = 0; i < barrels.length; i++) {
      const b = barrels[i];
      if (!b || !b.alive || !b.pos) continue;
      const bx = toScreenX(b.pos.x);
      const by = toScreenY(b.pos.z);
      if (bx < 6 || bx > w - 6 || by < 6 || by > h - 6) continue;
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(254, 215, 170, 0.7)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // 4. Dushmanlar (+ Snayper va Boss belgilari)
    const enemies = mission.enemies || [];
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e || !e.alive) continue;
      const ex = toScreenX(e.pos.x);
      const ey = toScreenY(e.pos.z);
      if (ex < -10 || ex > w + 10 || ey < -10 || ey > h + 10) continue;

      const isAlert = e.state === 'combat' || e.state === 'alert' || e.state === 'flank';
      const isSniper = e.role === 'sniper' || e.weaponId === 'svd' || e.weaponId === 'sniper';
      ctx.fillStyle = isSniper ? '#f43f5e' : isAlert ? '#ef4444' : 'rgba(239, 68, 68, 0.65)';
      if (isSniper) {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-4, -4, 8, 8);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(ex, ey, e.isBoss ? 6 : 4, 0, Math.PI * 2);
        ctx.fill();
      }
      if (isAlert) {
        ctx.strokeStyle = 'rgba(252, 165, 165, 0.65)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(ex, ey, 7, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 5. Otryad safdoshlari
    const members = squad?.members || [];
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i < members.length; i++) {
      const m = members[i];
      if (!m || !m.alive) continue;
      const mx = toScreenX(m.pos.x);
      const my = toScreenY(m.pos.z);
      if (mx < 8 || mx > w - 8 || my < 8 || my > h - 8) continue;

      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(mx, my, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#bbf7d0';
      ctx.fillText(m.name || 'OPER', mx, my - 8);
    }

    // 6. O'yinchi (Tarpeda) va uning ko'rish konusi
    ctx.save();
    ctx.translate(toScreenX(player.pos.x), toScreenY(player.pos.z));
    // Three.js da yaw=0 -> -Z (xaritada yuqoriga)
    ctx.rotate(-player.yaw);

    // Ko'rish konusi
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, 56);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 56, -Math.PI * 0.5 - 0.55, -Math.PI * 0.5 + 0.55);
    ctx.closePath();
    ctx.fill();

    // O'yinchi uchburchagi
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -7.5);
    ctx.lineTo(5.5, 6);
    ctx.lineTo(0, 3.2);
    ctx.lineTo(-5.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Kompas belgilari
    ctx.fillStyle = 'rgba(203, 213, 225, 0.6)';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('N', w * 0.5, 16);
    ctx.fillText('S', w * 0.5, h - 8);
    ctx.fillText('W', 14, h * 0.5 + 4);
    ctx.fillText('E', w - 14, h * 0.5 + 4);
  }
}
