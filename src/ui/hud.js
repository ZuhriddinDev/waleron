import './vehicleSight.css';
import { sound } from '../audio/sound.js';
import { settings, formatKeyCode } from '../settings/settings.js';
import { EQUIPMENT_SVGS, getWeaponSilhouetteSVG } from './weaponIcons.js';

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
      <div id="critical-tunnel" class="critical-tunnel"></div>
      <div id="stim-vignette" class="stim-vignette"></div>
      <div id="adrenaline-clarity" class="adrenaline-clarity"></div>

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

        <!-- Yashirin razvedka (Stealth), Zarba Yo'nalishi (Damage Arc) va 360° Granata Xavf Indikatori -->
        <div id="stealth-arc" class="stealth-arc hidden"></div>
        <div id="damage-arc" class="damage-arc hidden"></div>
        <div id="hud-grenade-danger" class="grenade-danger hidden" aria-hidden="true">
          <div id="hud-gd-orbit" class="gd-orbit">
            <div class="gd-badge">
              <span class="gd-arrow">▲</span>
              <span class="gd-icon">${EQUIPMENT_SVGS.frag}</span>
              <span id="hud-gd-dist" class="gd-dist">4m</span>
            </div>
          </div>
          <div id="hud-gd-throwback" class="gd-throwback hidden">[G] QAYTARIB OTISH</div>
        </div>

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
        <div id="hud-critical-prompt" class="critical-prompt hidden">[L] ADRENALIN UKOLI — OG‘IR AHVOL!</div>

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

        <!-- Pastki o'ng: AAA Battlefield / Call of Duty Taktik Qurol va Jihozlar HUD -->
        <div id="hud-tac-weapon-dock" class="tac-weapon-dock hud-reload-panel">
          <!-- 1. YUQORI JIHOZLAR QATORI: Frag Granata + Tutun Bombasi -->
          <div class="tac-eq-row">
            <div id="hud-eq-frag" class="tac-eq-item">
              <span id="hud-eq-frag-key" class="tac-keycap">G</span>
              <span class="tac-eq-icon">${EQUIPMENT_SVGS.frag}</span>
              <span id="hud-eq-frag-count" class="tac-eq-count">3</span>
            </div>
            <div id="hud-eq-smoke" class="tac-eq-item">
              <span id="hud-eq-smoke-key" class="tac-keycap">V</span>
              <span class="tac-eq-icon">${EQUIPMENT_SVGS.smoke}</span>
              <span id="hud-eq-smoke-count" class="tac-eq-count">2</span>
            </div>
          </div>

          <!-- 2. ASOSIY FAOL QUROL PANELI (Oq L-shaklli taktik burchaklar bilan) -->
          <div id="hud-primary-box" class="tac-primary-box">
            <i class="tac-corner tl" aria-hidden="true"></i>
            <i class="tac-corner tr" aria-hidden="true"></i>
            <i class="tac-corner bl" aria-hidden="true"></i>
            <i class="tac-corner br" aria-hidden="true"></i>

            <div class="tac-primary-left">
              <div id="hud-primary-svg" class="tac-weapon-svg">${getWeaponSilhouetteSVG('ak74')}</div>
              <div class="tac-weapon-meta">
                <span id="hud-primary-slot" class="tac-slot-tag">[1]</span>
                <span id="hud-wep-name" class="tac-wep-name">AK-74</span>
                <span id="hud-wep-cal" class="tac-fire-mode">AVTO</span>
              </div>
            </div>

            <div class="tac-primary-right">
              <div class="tac-ammo-readout">
                <span id="hud-ammo-mag" class="tac-ammo-mag">30</span>
                <span class="tac-ammo-res-wrap"><span class="tac-ammo-slash">/</span><span id="hud-ammo-res" class="tac-ammo-res">150</span></span>
              </div>
              <div id="hud-reload-hint" class="tac-reload-hint hidden">[R] O‘QLASH</div>
            </div>

            <div class="tac-reload-bar" aria-hidden="true"><i></i></div>
          </div>

          <!-- 3. QO'SHIMCHA IXCHAM QUROL PANELI (Pistolet / Zaxira slot) -->
          <div id="hud-secondary-bar" class="tac-secondary-bar">
            <div class="tac-sec-left">
              <span id="hud-sec-slot" class="tac-slot-tag">[2]</span>
              <div id="hud-sec-svg" class="tac-sec-svg">${getWeaponSilhouetteSVG('pm')}</div>
            </div>
            <div id="hud-sec-ammo" class="tac-sec-ammo">14 / 56</div>
          </div>

          <!-- Eski moslik uchun yashirin elementlar -->
          <div id="hud-grenades" class="hidden"></div>
          <div id="hud-slot-hint" class="hidden"></div>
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
      criticalTunnel: q('#critical-tunnel'),
      stimVignette: q('#stim-vignette'),
      adrenalineClarity: q('#adrenaline-clarity'),
      criticalPrompt: q('#hud-critical-prompt'),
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
      grenadeDanger: q('#hud-grenade-danger'),
      gdOrbit: q('#hud-gd-orbit'),
      gdDist: q('#hud-gd-dist'),
      gdThrowback: q('#hud-gd-throwback'),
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
      eqFrag: q('#hud-eq-frag'),
      eqFragKey: q('#hud-eq-frag-key'),
      eqFragCount: q('#hud-eq-frag-count'),
      eqSmoke: q('#hud-eq-smoke'),
      eqSmokeKey: q('#hud-eq-smoke-key'),
      eqSmokeCount: q('#hud-eq-smoke-count'),
      primaryBox: q('#hud-primary-box'),
      primarySvg: q('#hud-primary-svg'),
      primarySlot: q('#hud-primary-slot'),
      reloadHint: q('#hud-reload-hint'),
      secondaryBar: q('#hud-secondary-bar'),
      secSlot: q('#hud-sec-slot'),
      secSvg: q('#hud-sec-svg'),
      secAmmo: q('#hud-sec-ammo'),
    };
    this._lastWeaponIdx = -1;
    this._lastPrimaryId = null;
    this._lastSecId = null;
    this._lastMagValue = null;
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

  /** Call of Duty uslubidagi 360° yaqin granata xavf indikatori + [G] Qaytarib otish ko'rsatmasi */
  updateGrenadeDanger(player, nearestFrag = null) {
    if (!this.el.grenadeDanger) return;
    if (!nearestFrag || !player?.alive || this.minimalMode) {
      this.el.grenadeDanger.classList.add('hidden');
      return;
    }
    const { pos, dist, grenade } = nearestFrag;
    const dx = pos.x - player.pos.x;
    const dz = pos.z - player.pos.z;
    const fwd = dx * -Math.sin(player.yaw) + dz * -Math.cos(player.yaw);
    const rgt = dx * Math.cos(player.yaw) + dz * -Math.sin(player.yaw);
    const angDeg = (Math.atan2(rgt, fwd) * 180) / Math.PI;

    this.el.grenadeDanger.classList.remove('hidden');
    this.el.grenadeDanger.classList.toggle('is-critical', dist < 5.0 || (grenade?.fuse ?? 2) < 1.15);
    if (this.el.gdOrbit) {
      this.el.gdOrbit.style.transform = `translate(-50%, -50%) rotate(${angDeg.toFixed(1)}deg)`;
    }
    if (this.el.gdDist) {
      const mTxt = `${Math.max(1, Math.round(dist))}m`;
      if (this.el.gdDist.textContent !== mTxt) this.el.gdDist.textContent = mTxt;
    }
    if (this.el.gdThrowback) {
      const canThrowback = dist <= 2.95;
      this.el.gdThrowback.classList.toggle('hidden', !canThrowback);
      if (canThrowback) {
        const gKey = formatKeyCode(settings.current.controls.grenade || 'KeyG');
        const tbTxt = `[${gKey}] GRANATANI QAYTARIB OTISH`;
        if (this.el.gdThrowback.textContent !== tbTxt) this.el.gdThrowback.textContent = tbTxt;
      }
    }
  }

  triggerHitmarker(headshot = false, killed = false, kind = null) {
    if (settings.current.gameplay.hitmarker === false) return;
    const hm = this.el.hitmarker;
    hm.classList.remove('head', 'active', 'armor', 'armor-break');
    void hm.offsetWidth;
    hm.classList.add('active');
    if (kind === 'armor-break') hm.classList.add('armor-break');
    else if (kind === 'armor') hm.classList.add('armor');
    else if (headshot || killed) hm.classList.add('head');
    this.hitTimer = (headshot || killed || kind === 'armor-break') ? 0.26 : 0.14;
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
    const { grenade } = settings.current.controls;
    const fragCnt = player.grenades.count ?? 0;
    const smokeCnt = player.grenades.smokeCount ?? 0;
    const fragKey = formatKeyCode(grenade);
    if (this.el.eqFragKey && this.el.eqFragKey.textContent !== fragKey) this.el.eqFragKey.textContent = fragKey;
    if (this.el.eqFragCount && this.el.eqFragCount.textContent !== String(fragCnt)) this.el.eqFragCount.textContent = String(fragCnt);
    if (this.el.eqFrag) this.el.eqFrag.classList.toggle('is-empty', fragCnt <= 0);
    if (this.el.eqSmokeCount && this.el.eqSmokeCount.textContent !== String(smokeCnt)) this.el.eqSmokeCount.textContent = String(smokeCnt);
    if (this.el.eqSmoke) this.el.eqSmoke.classList.toggle('is-empty', smokeCnt <= 0);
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
      if (this.hitTimer <= 0) this.el.hitmarker.classList.remove('active', 'head', 'armor', 'armor-break');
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

    // Qon vinyetkasi, HP <= 15% Tunnel-Ko'rish (Qon bosimi) va [L] Adrenalin keskin tiniqlashuvi!
    const missingHp = (100 - player.hp) / 100;
    const hitFlash = player.timeSinceHit < 0.45 ? (1 - player.timeSinceHit / 0.45) * 0.45 : 0;
    const pulse = player.hp < 45 ? (Math.sin(performance.now() * 0.009) * 0.12 + 0.12) : 0;
    this.el.blood.style.opacity = Math.min(0.95, missingHp * 0.78 + hitFlash + pulse).toFixed(2);

    const isCritical = player.alive && player.hp > 0 && player.hp <= 15 && player.stimActiveTimer <= 0;
    if (this.el.criticalTunnel) {
      if (isCritical) {
        const sev = 1 - Math.max(0, player.hp) / 15;
        const hbWave = Math.pow(Math.max(0, Math.sin(performance.now() * 0.0062)), 3);
        const op = Math.min(1, 0.56 + sev * 0.34 + hbWave * 0.14);
        this.el.criticalTunnel.style.opacity = op.toFixed(3);
      } else {
        this.el.criticalTunnel.style.opacity = '0';
      }
    }
    if (this.el.criticalPrompt) {
      const showCritPrompt = isCritical && (player.stims ?? 0) > 0;
      this.el.criticalPrompt.classList.toggle('hidden', !showCritPrompt);
      if (showCritPrompt) {
        const sKey = formatKeyCode(settings.current.controls.stim || 'KeyL');
        const txt = `[${sKey}] ADRENALIN UKOLI — OG‘IR AHVOL!`;
        if (this.el.criticalPrompt.textContent !== txt) this.el.criticalPrompt.textContent = txt;
      }
    }
    if (this.el.stimVignette) {
      const sBurst = player.stimActiveTimer > 0 ? Math.sin((player.stimActiveTimer / 0.78) * Math.PI) * 0.58 : 0;
      const sAdr = player.adrenalineTimer > 0 ? Math.min(0.24, player.adrenalineTimer * 0.06) : 0;
      this.el.stimVignette.style.opacity = Math.min(0.72, sBurst + sAdr).toFixed(2);
    }
    if (this.el.adrenalineClarity) {
      const clarityFlash = player.stimActiveTimer > 0
        ? Math.sin((player.stimActiveTimer / 0.78) * Math.PI) * 0.65
        : (player.adrenalineTimer > 0 ? Math.min(0.18, player.adrenalineTimer * 0.04) : 0);
      this.el.adrenalineClarity.style.opacity = clarityFlash.toFixed(3);
    }

    const kb = settings.current.controls;
    const weapons = player.weapons.weapons || [];
    const activeIdx = player.weapons.activeIdx || 0;
    const w = player.weapons.current;
    const reloading = player.weapons.isReloading;

    // Qurol almashganda silliq dinamik animatsiya (Slot 1 <-> Slot 2/3/4)
    if (this._lastWeaponIdx !== activeIdx) {
      if (this._lastWeaponIdx !== -1 && this.el.primaryBox && this.el.secondaryBar) {
        this.el.primaryBox.classList.remove('swap-in');
        this.el.secondaryBar.classList.remove('swap-shift');
        void this.el.primaryBox.offsetWidth;
        this.el.primaryBox.classList.add('swap-in');
        this.el.secondaryBar.classList.add('swap-shift');
      }
      this._lastWeaponIdx = activeIdx;
      this._lastMagValue = w.mag;
    }

    // Har o'q uzilganda raqamda qisqa taktik puls (shot-kick)
    if (this._lastMagValue !== null && w.mag < this._lastMagValue && this.el.ammoMag) {
      this.el.ammoMag.classList.remove('shot-kick');
      void this.el.ammoMag.offsetWidth;
      this.el.ammoMag.classList.add('shot-kick');
    }
    this._lastMagValue = w.mag;

    // 1. Asosiy faol qurol paneli yangilanishi
    this.el.reloadPanel.classList.toggle('is-reloading', reloading);
    if (this._lastPrimaryId !== w.id && this.el.primarySvg) {
      this._lastPrimaryId = w.id;
      this.el.primarySvg.innerHTML = getWeaponSilhouetteSVG(w.id);
    }
    const slotTag = `[${activeIdx + 1}]`;
    if (this.el.primarySlot && this.el.primarySlot.textContent !== slotTag) this.el.primarySlot.textContent = slotTag;
    if (this.el.wepName.textContent !== w.name) this.el.wepName.textContent = w.name;
    const modeTag = w.overheated
      ? 'QIZIB KETDI!'
      : reloading
        ? 'O‘QLANMOQDA'
        : (w.canToggleFireMode ? (w.fireMode === 'SINGLE' ? 'YAKKA' : 'AVTO') : 'YAKKA');
    if (this.el.wepCal.textContent !== modeTag) this.el.wepCal.textContent = modeTag;
    this.el.wepCal.classList.toggle('is-warn', !!w.overheated || reloading);

    const magStr = String(w.mag);
    const resStr = String(w.reserve);
    if (this.el.ammoMag.textContent !== magStr) this.el.ammoMag.textContent = magStr;
    if (this.el.ammoRes.textContent !== resStr) this.el.ammoRes.textContent = resStr;

    const isLowAmmo = w.magMax > 0 && (w.mag / w.magMax) <= 0.25;
    this.el.ammoMag.classList.toggle('is-low', isLowAmmo);

    if (this.el.reloadHint) {
      const showReloadHint = !reloading && w.mag === 0 && w.reserve > 0;
      this.el.reloadHint.classList.toggle('hidden', !showReloadHint);
      if (showReloadHint) {
        const rKey = formatKeyCode(kb.reload || 'KeyR');
        const hintTxt = `[${rKey}] O‘QLASH`;
        if (this.el.reloadHint.textContent !== hintTxt) this.el.reloadHint.textContent = hintTxt;
      }
    }

    if (reloading) {
      this.el.reloadPanel.style.setProperty(
        '--reload-progress',
        String(Math.max(0, Math.min(1, 1 - player.weapons.reloadLeft / (player.weapons.activeReloadDuration || w.reloadTime))))
      );
    }

    // 2. Qo'shimcha ixcham panel (Pistolet / keyingi qurol sloti)
    if (this.el.secondaryBar) {
      let secIdx = -1;
      if (weapons.length > 1) {
        // Agar pistolet (pm) bo'lsa va faol bo'lmasa uni birinchi navbatda ko'rsatamiz, aks holda keyingi slotni
        const pmIdx = weapons.findIndex((item, idx) => idx !== activeIdx && item.id === 'pm');
        secIdx = pmIdx !== -1 ? pmIdx : (activeIdx === 0 ? 1 : 0);
      }
      if (secIdx !== -1 && weapons[secIdx]) {
        const sw = weapons[secIdx];
        this.el.secondaryBar.classList.remove('hidden');
        const sTag = `[${secIdx + 1}]`;
        if (this.el.secSlot.textContent !== sTag) this.el.secSlot.textContent = sTag;
        if (this._lastSecId !== sw.id) {
          this._lastSecId = sw.id;
          this.el.secSvg.innerHTML = getWeaponSilhouetteSVG(sw.id);
        }
        const secAmmoTxt = `${sw.mag} / ${sw.reserve}`;
        if (this.el.secAmmo.textContent !== secAmmoTxt) this.el.secAmmo.textContent = secAmmoTxt;
      } else {
        this.el.secondaryBar.classList.add('hidden');
      }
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

    // AAA Call of Duty Markaziy Nishonlagich (Dinamik / Statik / Nuqta / O'chiq + Harakat va tepki kengayishi!)
    const ads = player.weapons.adsT;
    const gp = settings.current.gameplay || {};
    const chStyle = gp.crosshairStyle || 'DYNAMIC';
    const chColor = gp.crosshairColor || '#ffffff';
    const hideCh = chStyle === 'OFF' || scoped || ads > 0.35 || !!optic || !player.alive;
    this.el.crosshair.style.opacity = hideCh ? '0' : String(Math.max(0, 1 - ads * 2.6).toFixed(2));
    this.el.crosshair.style.visibility = hideCh ? 'hidden' : 'visible';
    this.el.crosshair.style.setProperty('--ch-color', chColor);
    this.el.crosshair.classList.toggle('dot-only', chStyle === 'DOT');
    this.el.crosshair.classList.toggle('is-shotgun', w.id === 'shotgun');
    if (!hideCh && chStyle !== 'DOT') {
      const baseGap = w.id === 'shotgun' ? 18 : (w.id === 'svd' || w.id === 'orsis' || w.id === 'sniper') ? 13 : (w.id === 'pm' ? 7.5 : 8.5);
      let gap = baseGap;
      if (chStyle === 'DYNAMIC') {
        const moveSpd = Math.hypot(player.vel?.x || 0, player.vel?.z || 0);
        const crouchTight = player.prone ? -4.5 : player.crouched ? -3.0 : 0;
        const airSpread = player.onGround === false ? 9.5 : 0;
        const bloomSpread = (player.burstBloom || 0) * 340 + (player.weapons.kickZ || 0) * 135;
        gap = Math.max(5, Math.min(34, baseGap + moveSpd * 1.45 + crouchTight + airSpread + bloomSpread));
      }
      this.el.crosshair.style.setProperty('--gap', `${gap.toFixed(1)}px`);
    }
    const holoEl = this.root.querySelector('#hud-holo-sight');
    if (holoEl) {
      const showHolo = !scoped && !optic && ads > 0.45 && player.alive;
      holoEl.dataset.iron = String(w.opticType === 'iron' && w.id !== 'm4');
      holoEl.style.opacity = showHolo ? Math.min(1, (ads - 0.42) * 2.4).toFixed(2) : '0';
      holoEl.classList.toggle('reddot-only', w.opticType === 'reddot' || (w.opticType === 'iron' && w.id !== 'm4'));
    }
    // Taktik kompas
    let heading = ((-player.yaw * 180) / Math.PI) % 360;
    if (heading < 0) heading += 360;
    const dirName = COMPASS_POINTS[Math.round(heading / 45) % 8].label;
    const roundedHeading = Math.round(heading) % 360;
    const objectiveAngle = (Math.atan2(this.objectiveX - player.pos.x, -(this.objectiveZ - player.pos.z)) * 180) / Math.PI;
    const compassKey = `${!!this.objectivePos}:${roundedHeading}:${Math.round(objectiveAngle)}`;
    if (compassKey === this.lastCompass) return;
    this.lastCompass = compassKey;
    this.el.compassDeg.textContent = `${String(roundedHeading).padStart(3, '0')}° ${dirName}`;

    // Reuse compass nodes while turning instead of parsing HTML every frame.
    const strip = this.el.compassStrip;
    if (strip !== this.compassHost) {
      this.compassHost = strip;
      const mark = (cls, text) => {
        const node = document.createElement('span');
        node.className = cls;
        node.textContent = text;
        return node;
      };
      this.marks = COMPASS_POINTS.map(cp => mark('c-mark', cp.label));
      this.goalMark = mark('c-obj', '\u25c6');
      strip.replaceChildren(...this.marks, this.goalMark);
    }
    for (let i = 0; i < this.marks.length; i++) {
      const diff = ((COMPASS_POINTS[i].deg - heading + 540) % 360) - 180;
      const node = this.marks[i];
      node.style.display = Math.abs(diff) <= 95 ? '' : 'none';
      if (Math.abs(diff) <= 95) node.style.left = (140 + diff * 1.45) + 'px';
    }
    const diff = ((objectiveAngle - heading + 540) % 360) - 180;
    this.goalMark.style.display = this.objectivePos ? '' : 'none';
    this.goalMark.style.left = (140 + Math.max(-92, Math.min(92, diff)) * 1.45) + 'px';
  }
}
