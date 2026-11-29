import * as THREE from 'three';
import { sound } from '../audio/sound.js';
import { settings, formatKeyCode } from '../settings/settings.js';

const COMPASS_POINTS = [
  { deg: 0, label: 'SH' },
  { deg: 45, label: 'SH-SHQ' },
  { deg: 90, label: 'SHQ' },
  { deg: 135, label: 'J-SHQ' },
  { deg: 180, label: 'J' },
  { deg: 225, label: "J-G'" },
  { deg: 270, label: "G'" },
  { deg: 315, label: "SH-G'" },
];

const _proj = new THREE.Vector3();

export class HUD {
  constructor(root) {
    this.root = root;
    this.objectiveX = 0;
    this.objectiveZ = -45;
    this.radioTimer = 0;
    this.toastTimer = 0;
    this.cpTimer = 0;
    this.hitTimer = 0;
    this.stealthTimer = 0;
    this.dmgArcTimer = 0;
    this.hpTrail = 100;
    this.minimalMode = false;

    this.root.innerHTML = `
      <div id="nvg-overlay" class="nvg-overlay hidden"></div>
      <div id="blood-vignette" class="blood-vignette"></div>
      <div id="stim-vignette" class="stim-vignette"></div>

      <!-- SVD PSO-1 Snayper Optik Pritseli -->
      <div id="pso-scope" class="pso-scope hidden">
        <div class="pso-lens">
          <div class="pso-h-left"></div>
          <div class="pso-h-right"></div>
          <div class="pso-v-bot"></div>
          <div class="pso-chevrons"><span>^</span><span>^</span><span>^</span></div>
        </div>
        <div id="pso-breath" class="pso-breath">[SHIFT] — NAFASNI USHLAB TURISH</div>
      </div>

      <!-- Otryad ("Burgut" guruhi) 3D ism belgilari qatlami -->
      <div id="ally-markers" class="ally-markers"></div>

      <!-- Yuqori markaz: Taktik kompas va Checkpoint xabari -->
      <div id="hud-main-group">
        <div class="hud-compass-wrap">
          <div class="compass-center-tick">▼</div>
          <div id="compass-strip" class="compass-strip"></div>
          <div id="compass-deg" class="compass-deg">000° SH</div>
        </div>

        <div id="hud-checkpoint" class="checkpoint-banner hidden">✦ NAZORAT NUQTASI SAQLANDI</div>
        <div id="hud-stopwatch" class="stopwatch-box hidden">⏱ 00.0s</div>

        <!-- Yuqori chap: Vazifa, NVG va Otryad buyruqlari -->
        <div class="hud-top-left">
          <div id="hud-op-label" class="obj-label">WALERON</div>
          <div id="hud-objective" class="obj-text">VAZIFA: Kuzatuv postini tozalang</div>
          <div id="hud-wave-badge" class="nvg-badge on hidden"></div>
          <div id="hud-nvg-badge" class="nvg-badge">[N] TUNGI KO'RISH: O'CHIQ</div>
          <div class="squad-cmd-hint">[G] HUJUMGA! · [F] YOPING! · [L] UKOL · [I] QUROL</div>
        </div>

        <!-- Yashirin razvedka (Stealth) va Zarba Yo'nalishi (Damage Arc) yoylari -->
        <div id="stealth-arc" class="stealth-arc hidden"></div>
        <div id="damage-arc" class="damage-arc hidden"></div>

        <!-- Markaziy Crosshair va Hitmarker -->
        <div id="hud-crosshair" class="crosshair">
          <span class="ch-line ch-top"></span>
          <span class="ch-line ch-bottom"></span>
          <span class="ch-line ch-left"></span>
          <span class="ch-line ch-right"></span>
          <span class="ch-dot"></span>
        </div>
        <div id="hud-hitmarker" class="hitmarker">
          <i></i><i></i><i></i><i></i>
        </div>

        <!-- MW2019 Red-Dot / Holo ADS Reticle + CoD Kill Score Popup -->
        <div id="hud-holo-sight" class="holo-sight">
          <span class="holo-ring"></span>
          <span class="holo-dot"></span>
        </div>
        <div id="hud-kill-score" class="kill-score hidden"></div>

        <!-- Interaktiv [E] tugmasi ko'rsatmasi -->
        <div id="hud-interact" class="interact-prompt hidden"></div>

        <div id="hud-toast" class="hud-toast hidden"></div>

        <!-- Pastki chap: Holat -->
        <div class="hud-bottom-left">
          <div class="hp-status">
            <span id="hud-callsign" class="hp-title">BURGUT-1</span>
            <div class="hp-bar">
              <div id="hud-hp-trail" class="hp-trail"></div>
              <div id="hud-hp-fill"></div>
            </div>
            <span id="hud-hp-num">100</span>
          </div>
          <div id="hud-stim-row" class="stim-row">
            <span class="stim-cross">✚</span>
            <span id="hud-stim-label" class="stim-label">[L] UKOL:</span>
            <span id="hud-stim-pips" class="stim-pips"><i class="on"></i><i class="on"></i><i class="on"></i></span>
            <span id="hud-stim-count" class="stim-count">3/3</span>
          </div>
          <div class="gear-row">
            <span id="hud-stance">TIK</span>
            <span>[C] PANA · [SHIFT] SPRINT</span>
          </div>
        </div>

        <!-- Pastki o'ng: Qurol, Kalibr, O'q-dori va Granata -->
        <div class="hud-bottom-right">
          <div class="wep-head-row">
            <span id="hud-wep-cal" class="wep-cal">5.45×39MM</span>
            <span id="hud-wep-name" class="wep-name">AK-74</span>
          </div>
          <div class="ammo-row">
            <span id="hud-ammo-mag" class="ammo-mag">30</span>
            <span class="ammo-sep">/</span>
            <span id="hud-ammo-res" class="ammo-res">120</span>
          </div>
          <div id="hud-grenades" class="grenade-badge">[Q] GRANATA: 3</div>
          <div id="hud-reload-msg" class="reload-msg hidden">O'QLANMOQDA...</div>
          <div id="hud-slot-hint" class="slot-hint">[1] ASOSIY · [2] QO'SHIMCHA</div>
        </div>
      </div>

      <!-- Pastki markaz: Ratsiya dialogi (Brifingda ham ko'rinadi) -->
      <div id="hud-radio" class="radio-box hidden">
        <span class="radio-wave">◉ ALOQA</span>
        <span id="radio-speaker" class="radio-speaker">[Komandir]:</span>
        <span id="radio-text" class="radio-text"></span>
      </div>
    `;

    const q = (s) => root.querySelector(s);
    this.el = {
      mainGroup: q('#hud-main-group'),
      nvg: q('#nvg-overlay'),
      blood: q('#blood-vignette'),
      stimVignette: q('#stim-vignette'),
      psoScope: q('#pso-scope'),
      psoBreath: q('#pso-breath'),
      allyMarkers: q('#ally-markers'),
      compassStrip: q('#compass-strip'),
      compassDeg: q('#compass-deg'),
      checkpoint: q('#hud-checkpoint'),
      stopwatch: q('#hud-stopwatch'),
      opLabel: q('#hud-op-label'),
      obj: q('#hud-objective'),
      waveBadge: q('#hud-wave-badge'),
      nvgBadge: q('#hud-nvg-badge'),
      callsign: q('#hud-callsign'),
      stealthArc: q('#stealth-arc'),
      damageArc: q('#damage-arc'),
      crosshair: q('#hud-crosshair'),
      hitmarker: q('#hud-hitmarker'),
      interact: q('#hud-interact'),
      radio: q('#hud-radio'),
      radioSpeaker: q('#radio-speaker'),
      radioText: q('#radio-text'),
      toast: q('#hud-toast'),
      hpTrail: q('#hud-hp-trail'),
      hpFill: q('#hud-hp-fill'),
      hpNum: q('#hud-hp-num'),
      stimRow: q('#hud-stim-row'),
      stimLabel: q('#hud-stim-label'),
      stimPips: q('#hud-stim-pips'),
      stimCount: q('#hud-stim-count'),
      stance: q('#hud-stance'),
      grenades: q('#hud-grenades'),
      wepCal: q('#hud-wep-cal'),
      wepName: q('#hud-wep-name'),
      ammoMag: q('#hud-ammo-mag'),
      ammoRes: q('#hud-ammo-res'),
      reloadMsg: q('#hud-reload-msg'),
      slotHint: q('#hud-slot-hint'),
    };
  }

  show(visible) {
    this.root.classList.toggle('hidden', !visible);
  }

  setMinimalRadioOnly(minimal) {
    this.minimalMode = minimal;
    this.el.mainGroup.classList.toggle('hidden', minimal);
    this.el.allyMarkers.classList.toggle('hidden', minimal);
  }

  setMissionTitle(title) {
    this.el.opLabel.textContent = title;
  }

  setCallsign(name = 'BURGUT-1') {
    if (this.el.callsign) this.el.callsign.textContent = name;
  }

  setWaveCounter(text) {
    if (!this.el.waveBadge) return;
    if (text) {
      this.el.waveBadge.textContent = text;
      this.el.waveBadge.classList.remove('hidden');
    } else {
      this.el.waveBadge.classList.add('hidden');
    }
  }

  setNVG(on) {
    this.el.nvg.classList.toggle('hidden', !on);
    this.el.nvgBadge.textContent = on ? 'NVG: YOQILGAN [N]' : "[N] TUNGI KO'RISH: O'CHIQ";
    this.el.nvgBadge.classList.toggle('on', on);
  }

  setObjective(text, targetZ = -100, targetX = 0) {
    this.el.obj.textContent = `VAZIFA: ${text}`;
    this.objectiveZ = targetZ;
    this.objectiveX = targetX;
  }

  setInteractPrompt(text) {
    if (text) {
      this.el.interact.textContent = text;
      this.el.interact.classList.remove('hidden');
    } else {
      this.el.interact.classList.add('hidden');
    }
  }

  showCheckpointBanner(text = 'NAZORAT NUQTASI SAQLANDI') {
    this.el.checkpoint.textContent = `✦ ${text}`;
    this.el.checkpoint.classList.remove('hidden');
    this.cpTimer = 3.0;
  }

  setStopwatch(text) {
    if (text) {
      this.el.stopwatch.textContent = text;
      this.el.stopwatch.classList.remove('hidden');
    } else {
      this.el.stopwatch.classList.add('hidden');
    }
  }

  showRadio(speaker, text, duration = 5.2, voiceId = null, worldPos = null) {
    this.activeSpeaker = speaker || '';
    sound.radioSquelch(speaker, voiceId, worldPos);
    if (settings.current.gameplay.subtitles === false) return;
    this.el.radioSpeaker.textContent = `[${speaker}]:`;
    this.el.radioText.textContent = text;
    this.el.radio.classList.remove('hidden');
    this.radioTimer = duration;
  }

  showToast(msg) {
    this.el.toast.textContent = msg;
    this.el.toast.classList.remove('hidden');
    this.toastTimer = 2.6;
  }

  setStealthWarning(enemyPos, player, level) {
    const dx = enemyPos.x - player.pos.x;
    const dz = enemyPos.z - player.pos.z;
    const fwd = dx * -Math.sin(player.yaw) + dz * -Math.cos(player.yaw);
    const rgt = dx * Math.cos(player.yaw) + dz * -Math.sin(player.yaw);
    const ang = (Math.atan2(rgt, fwd) * 180) / Math.PI;
    this.el.stealthArc.style.transform = `translate(-50%, -50%) rotate(${ang}deg)`;
    this.el.stealthArc.style.opacity = Math.min(1, level * 1.3).toFixed(2);
    this.el.stealthArc.classList.remove('hidden');
    this.stealthTimer = 0.25;
  }

  showDamageDirection(attackerPos, player) {
    if (!attackerPos || !this.el.damageArc) return;
    const dx = attackerPos.x - player.pos.x;
    const dz = attackerPos.z - player.pos.z;
    const fwd = dx * -Math.sin(player.yaw) + dz * -Math.cos(player.yaw);
    const rgt = dx * Math.cos(player.yaw) + dz * -Math.sin(player.yaw);
    const ang = (Math.atan2(rgt, fwd) * 180) / Math.PI;
    this.el.damageArc.style.transform = `translate(-50%, -50%) rotate(${ang}deg)`;
    this.el.damageArc.classList.remove('hidden');
    this.dmgArcTimer = 0.75;
  }

  triggerHitmarker(headshot = false, killed = false) {
    if (settings.current.gameplay.hitmarker === false) return;
    const hm = this.el.hitmarker;
    hm.classList.remove('head', 'active');
    void hm.offsetWidth;
    hm.classList.add('active');
    if (headshot || killed) hm.classList.add('head');
    this.hitTimer = (headshot || killed) ? 0.24 : 0.14;
  }

  showKillScore(headshot = false) {
    const el = this.root.querySelector('#hud-kill-score');
    if (!el) return;
    el.textContent = headshot ? '+150 BOSHGA ANIQ ZARBA' : '+100 YO‘Q QILINDI';
    el.classList.remove('hidden', 'headshot', 'pop');
    void el.offsetWidth;
    if (headshot) el.classList.add('headshot');
    el.classList.add('pop');
    this.killScoreTimer = 1.15;
  }

  update(dt, player, squad, aimingAtAlly = false) {
    if (this.radioTimer > 0) {
      this.radioTimer -= dt;
      if (this.radioTimer <= 0) this.el.radio.classList.add('hidden');
    }
    if (this.minimalMode) return;

    if (this.hitTimer > 0) {
      this.hitTimer -= dt;
      if (this.hitTimer <= 0) this.el.hitmarker.classList.remove('active', 'head');
    }
    if (this.killScoreTimer > 0) {
      this.killScoreTimer -= dt;
      if (this.killScoreTimer <= 0) {
        const ks = this.root.querySelector('#hud-kill-score');
        if (ks) ks.classList.add('hidden');
      }
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.el.toast.classList.add('hidden');
    }
    if (this.cpTimer > 0) {
      this.cpTimer -= dt;
      if (this.cpTimer <= 0) this.el.checkpoint.classList.add('hidden');
    }
    if (this.stealthTimer > 0) {
      this.stealthTimer -= dt;
      if (this.stealthTimer <= 0) this.el.stealthArc.classList.add('hidden');
    }
    if (this.dmgArcTimer > 0) {
      this.dmgArcTimer -= dt;
      this.el.damageArc.style.opacity = Math.min(1, this.dmgArcTimer * 1.6).toFixed(2);
      if (this.dmgArcTimer <= 0) this.el.damageArc.classList.add('hidden');
    }

    // Qon vinyetkasi va [L] Taktik Ukol yashil tibbiy vinyetkasi
    const missingHp = (100 - player.hp) / 100;
    const hitFlash = player.timeSinceHit < 0.45 ? (1 - player.timeSinceHit / 0.45) * 0.45 : 0;
    const pulse = player.hp < 45 ? (Math.sin(performance.now() * 0.009) * 0.12 + 0.12) : 0;
    this.el.blood.style.opacity = Math.min(0.95, missingHp * 0.78 + hitFlash + pulse).toFixed(2);
    if (this.el.stimVignette) {
      const sBurst = player.stimActiveTimer > 0 ? Math.sin((player.stimActiveTimer / 0.78) * Math.PI) * 0.55 : 0;
      const sAdr = player.adrenalineTimer > 0 ? Math.min(0.22, player.adrenalineTimer * 0.06) : 0;
      this.el.stimVignette.style.opacity = Math.min(0.7, sBurst + sAdr).toFixed(2);
    }

    const kb = settings.current.controls;
    const gp = settings.current.gameplay;
    const hpInt = Math.ceil(player.hp);
    this.hpTrail += (player.hp - this.hpTrail) * Math.min(1, dt * 4.5);
    this.el.hpNum.textContent = hpInt;
    this.el.hpFill.style.width = `${hpInt}%`;
    if (this.el.hpTrail) this.el.hpTrail.style.width = `${Math.max(hpInt, Math.ceil(this.hpTrail))}%`;
    this.el.hpFill.style.background = player.adrenalineTimer > 0
      ? 'linear-gradient(90deg, #10b981, #34d399)'
      : (hpInt < 35 ? '#ef4444' : '#4ade80');
    this.el.stance.textContent = player.crouched ? "CHO'KKALAGAN" : (player.sprinting ? 'SPRINT' : 'TIK');
    this.el.grenades.textContent = `GRANATA: ${player.grenades.count} [${formatKeyCode(kb.grenade)}]`;

    // [L] Taktik Ukol (3 ta shpris) holati
    if (this.el.stimRow) {
      const stims = player.stims ?? 3;
      const maxStims = player.maxStims ?? 3;
      const stimKey = formatKeyCode(kb.stim || 'KeyL');
      const urgent = hpInt < 60 && stims > 0 && player.stimActiveTimer <= 0;
      this.el.stimLabel.textContent = urgent ? `[${stimKey}] UKOL BOSING!` : `[${stimKey}] UKOL:`;
      this.el.stimCount.textContent = `${stims}/${maxStims}`;
      this.el.stimRow.classList.toggle('urgent', urgent);
      this.el.stimRow.classList.toggle('empty', stims <= 0);
      this.el.stimRow.classList.toggle('active', (player.adrenalineTimer || 0) > 0);
      if (this.el.stimPips && this._lastRenderedStims !== stims) {
        this._lastRenderedStims = stims;
        let pipHtml = '';
        for (let i = 0; i < maxStims; i++) {
          pipHtml += `<i class="${i < stims ? 'on' : ''}"></i>`;
        }
        this.el.stimPips.innerHTML = pipHtml;
      }
    }

    // Qurol, Kalibr, O'q-dori va PSO-1 Optika
    const w = player.weapons.current;
    const allW = player.weapons.weapons;
    const calMap = { ak74: '5.45×39MM', akm: '7.62×39MM', m4: '5.56×45MM', shotgun: '12-KALIBR', svd: '7.62×54R', sniper: '7.62×54R', pkm: '7.62×54R LENTA', rpg: 'PG-7V 85MM', pm: '9×18MM PM' };
    if (this.el.wepCal) this.el.wepCal.textContent = w.caliber || calMap[w.id] || 'HARBIY';
    this.el.wepName.textContent = w.name;
    this.el.ammoMag.textContent = w.mag;
    this.el.ammoRes.textContent = w.reserve;
    this.el.ammoMag.classList.toggle('low', w.mag <= Math.ceil(w.magMax * 0.25));
    this.el.reloadMsg.classList.toggle('hidden', !player.weapons.isReloading);
    const slotKeys = [kb.weapon1, kb.weapon2, kb.weapon3, kb.weapon4];
    this.el.slotHint.textContent = allW
      .slice(0, 4)
      .map((item, idx) => `[${formatKeyCode(slotKeys[idx])}] ${item.name.split(' ')[0]}`)
      .join(' · ');

    const scoped = player.weapons.isScopeOverlayActive;
    this.el.psoScope.classList.toggle('hidden', !scoped);
    if (scoped) {
      const bPct = Math.round((player.breathLeft / 4.0) * 100);
      this.el.psoBreath.textContent = player.holdingBreath
        ? `NAFAS USHLANMOQDA (${bPct}%)`
        : `[${formatKeyCode(kb.sprint)}] — NAFASNI USHLAB TURISH (${bPct}%)`;
    }

    // Crosshair (Dinamik / Statik / Nuqta / O'chiq + Rang tanlovi) va Holo Red-Dot ADS
    const ads = player.weapons.adsT;
    const holoEl = this.root.querySelector('#hud-holo-sight');
    if (holoEl) {
      const showHolo = !scoped && ads > 0.35;
      holoEl.style.opacity = showHolo ? Math.min(1, (ads - 0.35) * 2.2).toFixed(2) : '0';
      holoEl.classList.toggle('reddot-only', w.opticType === 'reddot' || (w.opticType === 'iron' && w.id !== 'm4'));
    }
    const chStyle = gp.crosshairStyle || 'DYNAMIC';
    if (chStyle === 'OFF' || ads > 0.35) {
      this.el.crosshair.style.opacity = '0';
    } else {
      this.el.crosshair.style.opacity = (1 - ads * 2.5).toFixed(2);
    }
    this.el.crosshair.classList.toggle('ally', aimingAtAlly);
    this.el.crosshair.classList.toggle('dot-only', chStyle === 'DOT');
    this.el.crosshair.style.setProperty('--ch-color', aimingAtAlly ? '#4ade80' : (gp.crosshairColor || '#ffffff'));
    const gap = chStyle === 'STATIC' ? 9 : Math.min(36, Math.round(player.getCrosshairSpread()));
    this.el.crosshair.style.setProperty('--gap', `${gap}px`);

    // "Burgut" guruhi askarlari ustida suzuvchi yashil markerlar (▼ Kapitan Temur, Sardor, Jasur)
    if (squad && squad.members.length > 0) {
      const sw = window.innerWidth, sh = window.innerHeight;
      let mHtml = '';
      for (const ally of squad.members) {
        const dist = player.pos.distanceTo(ally.pos);
        if (dist > 160) continue;
        _proj.set(ally.pos.x, ally.pos.y + 2.08, ally.pos.z).project(player.camera);
        if (_proj.z > 0 && _proj.z < 1) {
          const sx = (_proj.x * 0.5 + 0.5) * sw;
          const sy = (-_proj.y * 0.5 + 0.5) * sh;
          if (sx > 20 && sx < sw - 20 && sy > 20 && sy < sh - 20) {
            mHtml += `<div class="ally-tag" style="left:${sx}px;top:${sy}px"><span class="chev">▼</span> ${ally.name}</div>`;
          }
        }
      }
      this.el.allyMarkers.innerHTML = mHtml;
    } else {
      this.el.allyMarkers.innerHTML = '';
    }

    // Taktik kompas
    let heading = ((-player.yaw * 180) / Math.PI) % 360;
    if (heading < 0) heading += 360;
    const dirName = COMPASS_POINTS[Math.round(heading / 45) % 8].label;
    this.el.compassDeg.textContent = `${String(Math.round(heading)).padStart(3, '0')}° ${dirName}`;

    let html = '';
    for (const cp of COMPASS_POINTS) {
      const diff = ((cp.deg - heading + 540) % 360) - 180;
      if (Math.abs(diff) <= 95) {
        html += `<span class="c-mark" style="left:${140 + diff * 1.45}px">${cp.label}</span>`;
      }
    }
    const objAngle = (Math.atan2(this.objectiveX - player.pos.x, -(this.objectiveZ - player.pos.z)) * 180) / Math.PI;
    let objDiff = ((objAngle - heading + 540) % 360) - 180;
    objDiff = Math.max(-92, Math.min(92, objDiff));
    html += `<span class="c-obj" style="left:${140 + objDiff * 1.45}px">◆</span>`;
    this.el.compassStrip.innerHTML = html;
  }
}
