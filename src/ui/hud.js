import './vehicleSight.css';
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
    this.lastCompass = null;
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
          <svg class="scope-center" viewBox="-20 -20 40 40" aria-hidden="true">
            <path class="scope-chevron" d="M-6 7 L0 0 L6 7"/>
            <path class="scope-fine" d="M-18 0h14 M4 0h14 M0 -18v14 M0 4v14"/>
            <circle r="1"/>
          </svg>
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
          <div class="squad-cmd-hint">[M] XARITA</div>
        </div>

        <!-- Yashirin razvedka (Stealth) va Zarba Yo'nalishi (Damage Arc) yoylari -->
        <div id="stealth-arc" class="stealth-arc hidden"></div>
        <div id="damage-arc" class="damage-arc hidden"></div>

        <div class="vehicle-sight" aria-hidden="true">
          <svg viewBox="0 0 160 160" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M18 80h43m38 0h43M80 20v37m0 46v36"/>
            <path class="vs-tank" d="M70 85l10-9 10 9m-19 13h18m-14 8h10"/>
            <circle class="vs-btr" cx="80" cy="80" r="10"/>
            <circle cx="80" cy="80" r="1.6" fill="currentColor"/>
          </svg>
        </div>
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
            <span id="hud-armor-text">[T] ZIRH: 50 (2/3)</span>
            <span>[B] REJIM · [C] PANA</span>
          </div>
        </div>

        <!-- Pastki o'ng: Qurol, Kalibr, O'q-dori va Granata -->
        <div class="hud-bottom-right hud-reload-panel">
          <div class="wep-head-row">
            <span id="hud-wep-cal" class="wep-cal">5.45×39MM</span>
            <span id="hud-wep-name" class="wep-name">AK-74</span>
          </div>
          <div class="ammo-row">
            <span id="hud-ammo-mag" class="ammo-mag">30</span>
            <span class="ammo-sep">/</span>
            <span id="hud-ammo-res" class="ammo-res">120</span>
          </div>
          <div id="hud-grenades" class="grenade-badge">[G] GRANATA · [Q] FLESH</div>
          <div id="hud-reload-msg" class="reload-msg">O‘QLANMOQDA</div>
          <div class="hud-reload-progress" aria-hidden="true"><i></i></div>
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
    const flash = document.createElement('div');
    flash.className = 'hud-flash-overlay';
    flash.setAttribute('aria-hidden', 'true');
    this.root.append(flash);

    this.el = {
      flash,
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
      armorText: q('#hud-armor-text'),
      stance: q('#hud-stance'),
      grenades: q('#hud-grenades'),
      wepCal: q('#hud-wep-cal'),
      wepName: q('#hud-wep-name'),
      ammoMag: q('#hud-ammo-mag'),
      ammoRes: q('#hud-ammo-res'),
      reloadPanel: q('.hud-reload-panel'),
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

  setObjective(text, targetZ, targetX = 0) {
    this.el.obj.textContent = `VAZIFA: ${text}`;
    const point = typeof targetZ === 'object' && targetZ !== null ? targetZ : { x: targetX, z: targetZ };
    this.objectivePos = Number.isFinite(point.x) && Number.isFinite(point.z) ? point : null;
    this.objectiveX = this.objectivePos?.x ?? 0;
    this.objectiveZ = this.objectivePos?.z ?? -100;
    this.lastCompass = null;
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

  showRadio(speaker, text, duration = 5.2) {
    if (!text) return;
    this.activeSpeaker = speaker || '';
    const sp = String(speaker || '').toUpperCase();
    let tone = 'ally';
    if (sp.includes('KARTEL') || sp.includes('DUSHMAN') || sp.includes('JANGARI') || sp.includes('SNAYPER')) {
      tone = 'enemy';
    } else if (sp.includes('GENERAL') || sp.includes('POLKOVNIK') || sp.includes('MAYOR') || sp.includes('SHTAB')) {
      tone = 'command';
    } else if (sp.includes('XRONIKA') || sp.includes('ALOQA') || sp.includes('POST')) {
      tone = 'chronicle';
    }
    this.el.radio.dataset.tone = tone;
    const cleanText = String(text).replace(/^[«"“]+|[»"”]+$/g, '').trim();
    this.el.radioSpeaker.textContent = speaker ? `${speaker}:` : '';
    this.el.radioText.textContent = cleanText;
    this.el.radio.classList.remove('hidden');
    this.radioTimer = Math.max(2.6, duration);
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

  showFlash(strength) {
    this.flashStrength = Math.max(this.flashStrength || 0, Math.min(1, strength * 1.35));
    this.flashRemaining = 0.4 + this.flashStrength * 1.9;
    this.flashDuration = this.flashRemaining;
  }

  clearFlash() {
    this.flashRemaining = 0;
    this.flashStrength = 0;
    this.el.flash.style.opacity = '0';
  }

  update(dt, player, sight = null) {
    const optic = sight?.type || '';
    if (this.root.dataset.vehicleSight !== optic) this.root.dataset.vehicleSight = optic;
    if (this.flashRemaining > 0) {
      this.flashRemaining = Math.max(0, this.flashRemaining - dt);
      const fade = this.flashRemaining / this.flashDuration;
      this.el.flash.style.opacity = (this.flashStrength * fade ** 1.6).toFixed(3);
      if (this.flashRemaining === 0) this.clearFlash();
    }
    const { grenade, flash } = settings.current.controls;
    const badge = `[${formatKeyCode(grenade)}] GRANATA: ${player.grenades.count} · [${formatKeyCode(flash)}] FLESH: ${player.grenades.flashCount} · [V] TUTUN: ${player.grenades.smokeCount ?? 0}`;
    if (this.el.grenades.textContent !== badge) this.el.grenades.textContent = badge;
    if (this.el.armorText) {
      const aTxt = `[T] ZIRH: ${Math.ceil(player.armor ?? 0)} (${player.armorPlates ?? 0}/${player.maxArmorPlates ?? 3})`;
      if (this.el.armorText.textContent !== aTxt) this.el.armorText.textContent = aTxt;
    }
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
    const w = player.weapons.current;
    const reloading = player.weapons.isReloading;
    this.el.reloadPanel.classList.toggle('is-reloading', reloading);
    const modeTag = w.overheated ? 'QIZIB KETDI!' : (w.canToggleFireMode ? (w.fireMode === 'SINGLE' ? 'YAKKA' : 'AVTO') : '');
    const calFull = modeTag ? `${w.caliber || ''} · ${modeTag}` : (w.caliber || '');
    if (this.el.wepCal.textContent !== calFull) this.el.wepCal.textContent = calFull;
    if (reloading) {
      this.el.wepName.textContent = w.name;
      this.el.ammoMag.textContent = w.mag;
      this.el.ammoRes.textContent = w.reserve;
      this.el.reloadPanel.style.setProperty('--reload-progress',
        String(Math.max(0, Math.min(1, 1 - player.weapons.reloadLeft / (player.weapons.activeReloadDuration || w.reloadTime)))));
    }

    const scoped = player.weapons.isScopeOverlayActive;
    this.el.psoScope.classList.toggle('hidden', !scoped);
    this.el.psoScope.dataset.optic = w.opticType === 'acog' ? 'acog' : 'precision';
    if (scoped) {
      const bPct = Math.round((player.breathLeft / 4.0) * 100);
      this.el.psoBreath.textContent = player.holdingBreath
        ? `NAFAS USHLANMOQDA (${bPct}%)`
        : `[${formatKeyCode(kb.sprint)}] — NAFASNI USHLAB TURISH (${bPct}%)`;
    }

    // Crosshair (Dinamik / Statik / Nuqta / O'chiq + Rang tanlovi) va Holo Red-Dot ADS
    const ads = player.weapons.adsT;
    this.el.crosshair.style.visibility = ads > 0.35 ? 'hidden' : '';
    const holoEl = this.root.querySelector('#hud-holo-sight');
    if (holoEl) {
      const showHolo = !scoped && ads > 0.55;
      holoEl.dataset.iron = String(w.opticType === 'iron' && w.id !== 'm4');
      holoEl.style.opacity = showHolo ? Math.min(1, (ads - 0.35) * 2.2).toFixed(2) : '0';
      holoEl.classList.toggle('reddot-only', w.opticType === 'reddot' || (w.opticType === 'iron' && w.id !== 'm4'));
    }
    // Taktik kompas
    let heading = ((-player.yaw * 180) / Math.PI) % 360;
    if (heading < 0) heading += 360;
    const dirName = COMPASS_POINTS[Math.round(heading / 45) % 8].label;
    const roundedHeading = Math.round(heading) % 360;
    const objectiveAngle = (Math.atan2(this.objectiveX - player.pos.x, -(this.objectiveZ - player.pos.z)) * 180) / Math.PI;
    const compassKey = `${roundedHeading}:${Math.round(objectiveAngle)}`;
    if (compassKey === this.lastCompass) return;
    this.lastCompass = compassKey;
    this.el.compassDeg.textContent = `${String(roundedHeading).padStart(3, '0')}° ${dirName}`;

    let html = '';
    for (const cp of COMPASS_POINTS) {
      const diff = ((cp.deg - heading + 540) % 360) - 180;
      if (Math.abs(diff) <= 95) {
        html += `<span class="c-mark" style="left:${140 + diff * 1.45}px">${cp.label}</span>`;
      }
    }
    let objDiff = ((objectiveAngle - heading + 540) % 360) - 180;
    objDiff = Math.max(-92, Math.min(92, objDiff));
    if (this.objectivePos) html += `<span class="c-obj" style="left:${140 + objDiff * 1.45}px">◆</span>`;
    this.el.compassStrip.innerHTML = html;
  }
}
