import {
  OPER707_MISSIONS,
  loadOper707Progress,
  getOper707StatsSummary,
  isOper707MissionId,
  getOper707PartNum,
  normalizeOper707Id,
  formatOper707Id,
  getMissionMeta,
  isMissionUnlocked,
} from '../campaign/missions.js';
import { settings, formatKeyCode } from '../settings/settings.js';
import { sound } from '../audio/sound.js';
import { getMissionPreviewDataUrl, campaign3D } from './missionPreview.js';
import { gunsmith, GUNSMITH_WEAPONS, GUNSMITH_CATEGORIES, GUNSMITH_OPTIONS } from '../weapons/gunsmith.js';

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function parseMissionId(raw) {
  if (!raw) return 'oper707_01';
  if (raw.startsWith('oper707_')) return raw;
  const n = Number(raw);
  return Number.isNaN(n) ? raw : n;
}

function drawSirojMemorialCanvas(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = (canvas.width = 420);
  const h = (canvas.height = 480);

  const bg = ctx.createRadialGradient(w / 2, h * 0.42, 20, w / 2, h * 0.48, 250);
  bg.addColorStop(0, '#2e241b');
  bg.addColorStop(0.55, '#131215');
  bg.addColorStop(1, '#050608');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(217, 119, 6, 0.50)';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  // Cho'l-qum rangli taktik forma (Siroj Po'latov rasmiga mos!)
  ctx.fillStyle = '#a88a60';
  ctx.beginPath();
  ctx.moveTo(78, h - 38);
  ctx.lineTo(118, 290);
  ctx.lineTo(302, 290);
  ctx.lineTo(342, h - 38);
  ctx.closePath();
  ctx.fill();

  // Coyote jilet va 4 ta magazin cho'ntagi + diagonal patron tasmasi
  ctx.fillStyle = '#8c6f48';
  ctx.fillRect(136, 306, 148, 134);
  ctx.strokeStyle = '#dca83a';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(148, 292);
  ctx.lineTo(272, 412);
  ctx.stroke();

  // Bo'yin atrofidagi cho'l sharfi (Shemagh)
  ctx.fillStyle = '#bfa178';
  ctx.beginPath();
  ctx.ellipse(w / 2, 276, 68, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Yuz
  ctx.fillStyle = '#d4a37a';
  ctx.beginPath();
  ctx.arc(w / 2, 198, 54, 0, Math.PI * 2);
  ctx.fill();

  // Qora taktik quyosh ko'zoynagi (Siroj visor)
  ctx.fillStyle = '#111419';
  ctx.fillRect(158, 174, 104, 26);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.strokeRect(158, 174, 104, 26);

  ctx.strokeStyle = '#7c4a32';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w / 2, 224, 15, 0.15, Math.PI - 0.15);
  ctx.stroke();

  // Quyi-qum rangli FAST shlem + old NVG kronshteyni
  ctx.fillStyle = '#ba9c74';
  ctx.beginPath();
  ctx.moveTo(146, 174);
  ctx.quadraticCurveTo(210, 106, 274, 174);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#181b20';
  ctx.fillRect(198, 136, 24, 22);
}

function drawOper707PosterCanvas(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = (canvas.width = 760);
  const h = (canvas.height = 320);

  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#070b12');
  sky.addColorStop(0.55, '#1e1b24');
  sky.addColorStop(1, '#3b211c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#12161f';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, 210);
  ctx.lineTo(130, 145);
  ctx.lineTo(265, 198);
  ctx.lineTo(410, 128);
  ctx.lineTo(565, 190);
  ctx.lineTo(690, 142);
  ctx.lineTo(w, 195);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  const drawOperator = (cx, scale, hasGhost, isCenter) => {
    ctx.save();
    ctx.translate(cx, h - 12);
    ctx.scale(scale, scale);
    ctx.fillStyle = isCenter ? '#161b24' : '#0b0e14';
    ctx.beginPath();
    ctx.moveTo(-48, 0);
    ctx.lineTo(-38, -120);
    ctx.lineTo(38, -120);
    ctx.lineTo(48, 0);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -152, 24, 0, Math.PI * 2);
    ctx.fill();
    if (hasGhost) {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.fillRect(-10, -156, 20, 14);
    }
    ctx.restore();
  };

  drawOperator(235, 0.96, true, false);
  drawOperator(525, 0.96, false, false);
  drawOperator(380, 1.08, false, true);
}

const KEYBIND_LABELS = [
  ['moveForward', 'Oldinga yurish'],
  ['moveBackward', 'Orqaga yurish'],
  ['moveLeft', 'Chapga yurish'],
  ['moveRight', "O'ngga yurish"],
  ['sprint', 'Sprint / Nafas ushlash'],
  ['crouch', "Cho'kkalash (Pana)"],
  ['jump', 'Sakrash'],
  ['reload', "Qurolni o'qlash"],
  ['stim', 'Taktik ukol (jon to‘ldirish) [L]'],
  ['inspect', "Qurolni ko'zdan kechirish"],
  ['grenade', 'F-1 Granata otish'],
  ['interact', 'Harakat / Qurol va texnika [E]'],
  ['tacticalMap', 'Taktik Xarita [TAB]'],
  ['weapon1', '1-Qurol sloti'],
  ['weapon2', '2-Qurol sloti'],
  ['weapon3', '3-Qurol sloti'],
  ['weapon4', '4-Qurol sloti'],
  ['cmdAttack', 'Otryad: Hujumga!'],
  ['cmdCover', 'Otryad: Meni yoping!'],
  ['nvg', "Tungi ko'rish (NVG)"],
];

/**
 * WALERON — AAA Kinematografik Interfeys:
 *  1) Asosiy Menyu: FAQAT 3 ta tugma — CAMPAIGN, CONTINUE, SETTINGS (ortiqcha matn va ma'lumot yo'q)
 *  2) MISSIONS Karuseli: FAQAT 12 ta asosiy missiya, chapdan-o'ngga silliq Call of Duty navigatsiyasi
 *     (Chap/O'ng strelka, Mouse Wheel, Drag, Enter, Esc; har bir kartada faqat Nom + Artwork + Holat!)
 *  3) Har bir qism oldidan professional 15–35s Kinematografik Brifing (o'tkazib yuborish tugmasi bilan)
 *  4) Halok bo'lganda 3 soniyalik avtomatik oxirgi nazorat nuqtasidan qayta tiklanish.
 */
export class UIManager {
  constructor(root) {
    this.root = root;
    this.callbacks = {};
    this._timers = [];
    this._intervals = [];
    this._spaceHandler = null;
    this._menuKeyHandler = null;
    this._wheelHandler = null;
    this._dragCleanup = null;
    this._rebindHandler = null;

    this.activeView = 'MAIN';
    this.menuFocusIdx = 0;
    this.carouselIndex = 0; // 0..11 (12 ta asosiy missiya)
    this.settingsTab = 'graphics';
    this.settingsReturnTo = 'MAIN';
    this.gunsmithReturnTo = 'MAIN';
    this.gunsmithWeaponId = gunsmith.state.primarySlot || 'ak74';
    this.gunsmithCatId = 'optic';
    this.draftSettings = null;
    this.rebindingAction = null;
    this.getSavedCheckpointInfo = null;

    this.root.addEventListener('mouseover', (e) => {
      if (e.target.closest('button:not(:disabled)') || e.target.closest('.cod-card')) {
        sound.uiHover();
      }
    });
    this.root.addEventListener('click', (e) => this._handleClick(e));
    this.root.addEventListener('input', (e) => this._handleInput(e));
    this.root.addEventListener('change', (e) => this._handleInput(e));
  }

  clearTimers() {
    campaign3D.stopLive();
    for (const t of this._timers) clearTimeout(t);
    this._timers = [];
    for (const iv of this._intervals) clearInterval(iv);
    this._intervals = [];
    if (this._spaceHandler) {
      window.removeEventListener('keydown', this._spaceHandler);
      this._spaceHandler = null;
    }
    if (this._menuKeyHandler) {
      window.removeEventListener('keydown', this._menuKeyHandler);
      this._menuKeyHandler = null;
    }
    if (this._wheelHandler) {
      window.removeEventListener('wheel', this._wheelHandler);
      this._wheelHandler = null;
    }
    if (this._dragCleanup) {
      this._dragCleanup();
      this._dragCleanup = null;
    }
    if (this._rebindHandler) {
      window.removeEventListener('keydown', this._rebindHandler, true);
      this._rebindHandler = null;
      this.rebindingAction = null;
    }
  }

  hideAll() {
    this.clearTimers();
    this.root.innerHTML = '';
  }

  // =====================================================================
  // 1. WALERON — AAA HARBIY FPS ASOSIY MENYU (MODERN WARFARE USLUBIDA)
  // =====================================================================
  showMainMenu() {
    this.clearTimers();
    this.activeView = 'MAIN';

    const navItems = [
      { action: 'campaign', code: '01', label: 'KAMPANIYA', sub: 'ASOSIY HIKOYA REJIMI' },
      { action: 'continue-direct', code: '02', label: 'DAVOM ETTIRISH', sub: 'OXIRGI NUQTADAN BOSHLASH' },
      { action: 'open-gunsmith', code: '03', label: 'QUROL USTAXONASI', sub: '3D QUROLLAR · OPTIKA · LAZER · GLUSHITEL' },
      { action: 'open-settings', code: '04', label: 'SOZLAMALAR', sub: 'GRAFIKA · BOSHQARUV · AUDIO' },
    ];

    if (this.menuFocusIdx >= navItems.length) this.menuFocusIdx = 0;

    this.root.innerHTML = `
      <div class="screen waleron-aaa-menu anim-enter" id="waleron-main-screen">
        <div class="waleron-menu-banner" id="waleron-menu-banner"></div>
        <div class="waleron-menu-gradient"></div>
        <div class="waleron-tac-corners" aria-hidden="true">
          <span class="tc-tl"></span><span class="tc-tr"></span>
          <span class="tc-bl"></span><span class="tc-br"></span>
        </div>
        <div class="waleron-bottom-crimson-bar" aria-hidden="true"></div>

        <div class="waleron-top-telemetry">
          <div class="wtel-pill"><i class="wtel-dot"></i> TIZIM TAYYOR</div>
          <div class="wtel-pill">REJIM: <b>YAKKAXON KAMPANIYA</b></div>
        </div>

        <div class="waleron-menu-rail">
          <header class="waleron-hero-brand">
            <div class="waleron-overline">HARBIY TAKTIK FPS</div>
            <div class="waleron-title-lockup">
              <svg class="waleron-emblem" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                <path d="M32 4 L57 13 V33 C57 47 45 56 32 61 C19 56 7 47 7 33 V13 Z" stroke="#ef4444" stroke-width="3.2" fill="rgba(10,13,19,0.88)"/>
                <path d="M32 10 L51 17 V32 C51 43 41 50 32 55 C23 50 13 43 13 32 V17 Z" stroke="rgba(255,255,255,0.25)" stroke-width="1.3" fill="none"/>
                <path d="M19 22 L25.5 41 L32 27.5 L38.5 41 L45 22" stroke="#f8fafc" stroke-width="3.8" stroke-linecap="square" stroke-linejoin="miter"/>
              </svg>
              <h1 class="waleron-monument-title">WALER<em class="w-red-o">O</em>N</h1>
            </div>
            <div class="waleron-crimson-rule"></div>
          </header>

          <nav class="waleron-aaa-nav" role="menu" aria-label="WALERON Main Menu">
            ${navItems.map((it, idx) => `
              <button class="waleron-nav-btn waleron-nav-card ${idx === this.menuFocusIdx ? 'focused' : ''}"
                      data-action="${it.action}" data-nav-idx="${idx}">
                <span class="wnc-code">${it.code}</span>
                <span class="wnc-body">
                  <span class="wnc-title">${it.label}</span>
                  <span class="wnc-sub">${it.sub}</span>
                </span>
                <span class="wnc-arrow">›</span>
              </button>
            `).join('')}
          </nav>

          <footer class="waleron-menu-foot">
            <span>[↑↓] TANLASH</span>
            <span><b class="foot-red">[ENTER]</b> BOSHLASH</span>
            <span>[F11] TO‘LIQ EKRAN</span>
          </footer>
        </div>

        <div class="waleron-version-tag">v2.0.0</div>
      </div>
    `;

    // Banner jonli parallax effekti (sichqoncha harakatiga silliq moslashuv)
    const bannerEl = this.root.querySelector('#waleron-menu-banner');
    if (bannerEl && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const onMove = (ev) => {
        const nx = (ev.clientX / Math.max(1, window.innerWidth)) - 0.5;
        const ny = (ev.clientY / Math.max(1, window.innerHeight)) - 0.5;
        bannerEl.style.setProperty('--bmx', `${(-nx * 14).toFixed(1)}px`);
        bannerEl.style.setProperty('--bmy', `${(-ny * 9).toFixed(1)}px`);
      };
      window.addEventListener('pointermove', onMove, { passive: true });
      this._dragCleanup = () => window.removeEventListener('pointermove', onMove);
    }

    this._bindMenuKeyboard(navItems.length, 'MAIN');
  }

  _bindMenuKeyboard(itemCount, mode = 'MAIN') {
    this._menuKeyHandler = (e) => {
      if (this.rebindingAction) return;

      if (mode === 'CAROUSEL') {
        if (e.code === 'Escape') {
          e.preventDefault();
          sound.uiClick();
          this.showMainMenu();
        } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          this._stepCarousel(-1);
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          this._stepCarousel(1);
        } else if (e.code === 'Enter' || e.code === 'Space') {
          if (e.target instanceof HTMLButtonElement) return;
          e.preventDefault();
          const m = OPER707_MISSIONS[this.carouselIndex];
          if (m && isMissionUnlocked(m.id)) {
            sound.uiClick();
            this.callbacks.onRequestPointerLock?.();
            this.callbacks.onLaunchMission?.(m.id);
          }
        }
        return;
      }

      if (e.code === 'Escape' && mode !== 'MAIN') {
        e.preventDefault();
        sound.uiClick();
        if (mode === 'PAUSE') {
          this.callbacks.onResume?.();
        } else if (this.activeView === 'GUNSMITH') {
          this._closeGunsmith();
        } else if (this.activeView === 'SETTINGS' && this.settingsReturnTo === 'PAUSE') {
          this.showPauseMenu();
        } else {
          this.showMainMenu();
        }
        return;
      }

      if (mode !== 'MAIN' && mode !== 'PAUSE') return;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        this.menuFocusIdx = (this.menuFocusIdx + 1) % itemCount;
        sound.uiHover();
        this._syncNavFocus();
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        this.menuFocusIdx = (this.menuFocusIdx - 1 + itemCount) % itemCount;
        sound.uiHover();
        this._syncNavFocus();
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        const btn = this.root.querySelector(`.waleron-nav-btn[data-nav-idx="${this.menuFocusIdx}"]`);
        btn?.click();
      }
    };
    window.addEventListener('keydown', this._menuKeyHandler);
  }

  _syncNavFocus() {
    this.root.querySelectorAll('.waleron-nav-btn').forEach((el, i) => {
      el.classList.toggle('focused', i === this.menuFocusIdx);
    });
  }

  // =====================================================================
  // 2. CALL OF DUTY USLUBIDAGI CHAPDAN-O'NGGA 12 MISSIYA TANLASH KARUSELI
  // =====================================================================
  showCampaignMenu() {
    this.clearTimers();
    this.activeView = 'CAMPAIGN';

    const sum = getOper707StatsSummary();
    if (this.carouselIndex < 0 || this.carouselIndex >= OPER707_MISSIONS.length) {
      const foundIdx = OPER707_MISSIONS.findIndex((m) => m.id === sum.continueId);
      this.carouselIndex = foundIdx >= 0 ? foundIdx : 0;
    }

    const activeMeta = OPER707_MISSIONS[this.carouselIndex] || OPER707_MISSIONS[0];
    const heroPreview = getMissionPreviewDataUrl(activeMeta);

    this.root.innerHTML = `
      <div class="screen cod-carousel-screen anim-enter" style="--hero-bg: url('${heroPreview}')">
        <div class="cod-carousel-backdrop"></div>

        <header class="cod-top-bar">
          <div class="cod-brand-row">
            <span class="cod-brand-logo">WALERON</span>
            <span class="cod-brand-sep"></span>
            <span class="cod-brand-sub">KAMPANIYA · ${sum.completedCount}/${sum.totalCount} BOB YAKUNLANGAN</span>
          </div>
          <button class="tac-btn ghost small" data-action="back-main">[ESC] ORQAGA</button>
        </header>

        <div class="cod-stage-viewport" id="cod-viewport">
          <button class="cod-arrow-btn prev" data-carousel-step="-1" aria-label="Oldingi missiya">‹</button>
          <div class="cod-track" id="cod-track">
            ${OPER707_MISSIONS.map((m, idx) => {
              const unlocked = isMissionUnlocked(m.id);
              const numStr = (m.isPrologue || m.partNum === 0) ? 'PROLOG' : String(m.partNum).padStart(2, '0');
              return `
                <article class="cod-card ${idx === this.carouselIndex ? 'is-center' : ''}"
                         data-card-idx="${idx}" data-mission-id="${m.id}">
                  <div class="cod-card-art"></div>
                  <canvas class="cod-card-live"></canvas>
                  <div class="cod-card-shade"></div>
                  <span class="cod-card-status ${!unlocked ? 'locked' : idx === this.carouselIndex ? 'selected' : ''}">
                    ${!unlocked ? 'YOPIQ' : idx === this.carouselIndex ? 'TANLANGAN' : 'OCHIQ'}
                  </span>
                  <div class="cod-card-bottom">
                    <div>
                      <span class="cod-card-num">${numStr}</span>
                      <h3 class="cod-card-title">${m.title}</h3>
                    </div>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
          <button class="cod-arrow-btn next" data-carousel-step="1" aria-label="Keyingi missiya">›</button>
        </div>

        <footer class="cod-bottom-bar">
          <div class="cod-dots">
            ${OPER707_MISSIONS.map((m, idx) => `
              <button class="cod-dot ${idx === this.carouselIndex ? 'active' : ''}" data-dot-idx="${idx}" aria-label="${m.partNum === 0 ? 'Prolog' : `${m.partNum}-bob`}"></button>
            `).join('')}
          </div>
          <button class="tac-btn primary" data-launch="${activeMeta.id}">MISSIYANI BOSHLASH</button>
        </footer>
      </div>
    `;

    this._layoutCarouselCards();
    this._mountCarouselLive3D();
    this._bindMenuKeyboard(0, 'CAROUSEL');
    this._bindCarouselWheelAndDrag();
  }

  _stepCarousel(delta) {
    const next = Math.max(0, Math.min(OPER707_MISSIONS.length - 1, this.carouselIndex + delta));
    if (next === this.carouselIndex) return;
    this.carouselIndex = next;
    sound.uiHover();
    this._layoutCarouselCards();
    this._mountCarouselLive3D();
  }

  _setCarouselIndex(idx) {
    const clamped = Math.max(0, Math.min(OPER707_MISSIONS.length - 1, idx));
    if (clamped === this.carouselIndex) return;
    this.carouselIndex = clamped;
    sound.uiHover();
    this._layoutCarouselCards();
    this._mountCarouselLive3D();
  }

  _layoutCarouselCards() {
    const cards = this.root.querySelectorAll('.cod-card');
    const screen = this.root.querySelector('.cod-carousel-screen');
    const activeMeta = OPER707_MISSIONS[this.carouselIndex];
    if (screen && activeMeta) {
      screen.style.setProperty('--hero-bg', `url('${getMissionPreviewDataUrl(activeMeta)}')`);
      const launch = screen.querySelector('[data-launch]');
      const unlocked = isMissionUnlocked(activeMeta.id);
      launch.dataset.launch = activeMeta.id;
      launch.disabled = !unlocked;
      launch.textContent = unlocked ? 'MISSIYANI BOSHLASH' : 'MISSIYA YOPIQ';
    }

    cards.forEach((card, idx) => {
      const diff = idx - this.carouselIndex;
      const abs = Math.abs(diff);
      const isCenter = diff === 0;
      const mission = OPER707_MISSIONS[idx];
      const unlocked = isMissionUnlocked(mission.id);
      const art = card.querySelector('.cod-card-art');
      if (abs <= 1 && art && !art.style.backgroundImage) {
        art.style.backgroundImage = `url('${getMissionPreviewDataUrl(mission)}')`;
      }

      card.classList.toggle('is-center', isCenter);
      const statusEl = card.querySelector('.cod-card-status');
      if (statusEl) {
        statusEl.className = `cod-card-status ${!unlocked ? 'locked' : isCenter ? 'selected' : ''}`;
        statusEl.textContent = !unlocked ? 'YOPIQ' : isCenter ? 'TANLANGAN' : 'OCHIQ';
      }

      if (abs > 3) {
        card.style.opacity = '0';
        card.style.pointerEvents = 'none';
        card.style.transform = `translate3d(${diff * 460}px, 0, 0) scale(0.68)`;
        card.style.zIndex = '1';
      } else {
        const shiftX = diff * 470 - (diff > 0 ? (abs - 1) * 45 : diff < 0 ? -(abs - 1) * 45 : 0);
        const scale = isCenter ? 1.0 : Math.max(0.72, 0.84 - (abs - 1) * 0.08);
        const opacity = isCenter ? 1.0 : Math.max(0.28, 0.68 - (abs - 1) * 0.22);
        card.style.opacity = String(opacity);
        card.style.pointerEvents = 'auto';
        card.style.transform = `translate3d(${shiftX}px, 0, 0) scale(${scale})`;
        card.style.filter = isCenter ? 'brightness(1)' : 'brightness(0.62)';
        card.style.zIndex = String(10 - abs);
      }
    });

    this.root.querySelectorAll('.cod-dot').forEach((d, idx) => {
      d.classList.toggle('active', idx === this.carouselIndex);
    });
  }

  _mountCarouselLive3D() {
    const centerCard = this.root.querySelector('.cod-card.is-center .cod-card-live');
    if (!centerCard) return;
    campaign3D.startLive({
      heroCanvas: centerCard,
      getSelectedMission: () => OPER707_MISSIONS[this.carouselIndex] || OPER707_MISSIONS[0],
      getHoveredCard: () => null,
    });
  }

  _bindCarouselWheelAndDrag() {
    let wheelLock = 0;
    this._wheelHandler = (e) => {
      if (this.activeView !== 'CAMPAIGN') return;
      const now = performance.now();
      if (now - wheelLock < 140) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 12) return;
      wheelLock = now;
      this._stepCarousel(delta > 0 ? 1 : -1);
    };
    window.addEventListener('wheel', this._wheelHandler, { passive: true });

    const viewport = this.root.querySelector('#cod-viewport');
    if (!viewport) return;

    let dragging = false;
    let startX = 0;
    let moved = false;

    const onDown = (e) => {
      if (e.target.closest('button')) return;
      dragging = true;
      moved = false;
      startX = e.clientX;
    };
    const onMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 58) {
        moved = true;
        startX = e.clientX;
        this._stepCarousel(dx < 0 ? 1 : -1);
      }
    };
    const onUp = () => {
      if (moved) {
        this._suppressNextCardClick = true;
        setTimeout(() => { this._suppressNextCardClick = false; }, 80);
      }
      dragging = false;
    };

    viewport.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    this._dragCleanup = () => {
      viewport.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }

  // =====================================================================
  // 3. KINO DARAJASIDAGI MISSIYA BRIFING OVERLAYI (15–35s JONLI 3D SAHNA USTIDA)
  // =====================================================================
  showBriefingOverlay({
    title = '',
    location = '',
    operation = 'OPER 707',
    objective = '',
    squad = 'TARPEDA · KAPITAN ALI · SIROJ PO‘LATOV',
    lines = null,
    onLaunchPressed,
  }) {
    this.clearTimers();
    const resolvedTitle = title || (Array.isArray(lines) ? (lines[1] || lines[0] || 'WALERON') : 'WALERON');
    const resolvedLoc = location || (Array.isArray(lines) ? (lines[0] && lines[1] ? lines[0] : (lines[2] || 'MAXSUS HUDUD')) : 'MAXSUS HUDUD');
    const resolvedObj = objective || (Array.isArray(lines) ? (lines[3] || lines[2] || 'HUDUDNI TOZALANG VA TOPSHIRIQNI BAJARING') : 'HUDUDNI TOZALANG');
    this.root.innerHTML = `
      <div class="screen cine-briefing-overlay">
        <div class="cine-letterbox-top">
          <span class="cine-brand-tag">WALERON <i>//</i> ${operation}</span>
          <span class="cine-rec-tag">● SAT-FEED LIVE</span>
        </div>

        <div class="cine-dossier-card">
          <div class="cdc-header">WALERON · ${operation}</div>
          <h2 class="cdc-mission">${resolvedTitle}</h2>
          <div class="cdc-grid">
            <div class="cdc-row"><span>HUDUD:</span> <b>${resolvedLoc}</b></div>
            <div class="cdc-row"><span>OPERATSIYA:</span> <b>${operation}</b></div>
            <div class="cdc-row cdc-obj"><span>ASOSIY VAZIFA:</span> <b>${resolvedObj}</b></div>
            <div class="cdc-row"><span>OTRYAD:</span> <b>${squad}</b></div>
          </div>
        </div>

        <div class="cine-bottom-bar">
          <button id="brief-deploy-btn" class="wco-skip-btn">[SPACE / ENTER] O‘TKAZIB YUBORISH VA JANGGA KIRISH ›</button>
        </div>
      </div>
    `;

    const trigger = () => {
      this.callbacks.onRequestPointerLock?.();
      onLaunchPressed?.();
    };
    this.root.querySelector('#brief-deploy-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      sound.uiClick();
      trigger();
    });
    this._spaceHandler = (e) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
        e.preventDefault();
        sound.uiClick();
        trigger();
      }
    };
    window.addEventListener('keydown', this._spaceHandler);
  }

  playIntroSequence(lines, onFinished) {
    this.clearTimers();
    const title = lines?.[1] || lines?.[0] || 'WALERON';
    const loc = lines?.[2] || '';
    const obj = lines?.[3] || '';
    this.showBriefingOverlay({
      title,
      location: loc,
      objective: obj,
      onLaunchPressed: onFinished,
    });
    this._timers.push(setTimeout(() => onFinished?.(), 5500));
  }

  playBlackFadeTransition(holdMs = 700, onMidpoint = null, caption = '') {
    let fade = document.getElementById('global-black-fade');
    if (!fade) {
      fade = document.createElement('div');
      fade.id = 'global-black-fade';
      fade.className = 'global-black-fade';
      document.body.appendChild(fade);
    }
    fade.innerHTML = caption ? `<div class="fade-caption">${caption}</div>` : '';
    fade.classList.add('visible');
    setTimeout(() => {
      onMidpoint?.();
      setTimeout(() => fade.classList.remove('visible'), 420);
    }, holdMs);
  }

  /** Prolog yakuni va 12-bob yakuni uchun qorong'u, salobatli WALERON logotip sahnasi */
  showWaleronLogoReveal({ subtitle = '', quote = '', durationMs = 4600, onFinished } = {}) {
    this.clearTimers();
    this.activeView = 'LOGO_REVEAL';
    sound.logoImpact?.();

    this.root.innerHTML = `
      <div class="screen anim-enter" style="background:radial-gradient(circle at 50% 46%, rgba(30,12,14,0.88) 0%, rgba(7,9,13,0.97) 58%, #020305 100%);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:32px;z-index:80;">
        <div style="display:flex;flex-direction:column;align-items:center;gap:16px;max-width:780px;">
          <svg width="86" height="86" viewBox="0 0 64 64" fill="none" aria-hidden="true" style="filter:drop-shadow(0 0 24px rgba(220,38,38,0.45));">
            <polygon points="32,3 59,15 54,45 32,61 10,45 5,15" stroke="#dc2626" stroke-width="2.6" fill="rgba(10,12,18,0.88)"/>
            <polygon points="32,11 50,19 46,41 32,52 18,41 14,19" stroke="rgba(255,255,255,0.24)" stroke-width="1.2" fill="none"/>
            <path d="M19 23 L25 41 L32 29 L39 41 L45 23" stroke="#f8fafc" stroke-width="3.8" stroke-linecap="square" stroke-linejoin="miter"/>
            <rect x="27" y="45" width="10" height="3" fill="#dc2626"/>
          </svg>
          <h1 style="font-size:clamp(48px,7vw,92px);font-weight:900;letter-spacing:0.34em;margin:0 0 0 0.34em;color:#f8fafc;text-shadow:0 6px 38px rgba(0,0,0,0.95), 0 0 36px rgba(220,38,38,0.32);">WALERON</h1>
          <div style="width:240px;height:2px;background:linear-gradient(90deg,transparent,#dc2626,transparent);"></div>
          ${subtitle ? `<div style="font-size:14px;letter-spacing:0.28em;color:#94a3b8;text-transform:uppercase;margin-top:4px;">${subtitle}</div>` : ''}
          ${quote ? `<div style="font-size:22px;letter-spacing:0.14em;color:#e2e8f0;font-weight:600;margin-top:14px;">${quote}</div>` : ''}
        </div>
        <button id="logo-skip-btn" class="wco-skip-btn" style="position:absolute;bottom:28px;right:32px;">[SPACE] DAVOM ETISH ›</button>
      </div>
    `;

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      this.clearTimers();
      onFinished?.();
    };
    this.root.querySelector('#logo-skip-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      finish();
    });
    this._spaceHandler = (e) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        finish();
      }
    };
    window.addEventListener('keydown', this._spaceHandler);
    this._timers.push(setTimeout(finish, durationMs));
  }

  /** 3-Bob (Chimyon: Maxfiy xat) uchun Qora va Qizil rangdagi Maxfiy Xat hujjati oynasi */
  showSecretLetterModal({ onClose } = {}) {
    this.clearTimers();
    this.activeView = 'SECRET_LETTER';
    sound.uiClick();

    this.root.innerHTML = `
      <div class="screen overlay-screen anim-enter" style="background:rgba(4,5,8,0.86);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:24px;">
        <div style="width:min(620px,94vw);background:linear-gradient(165deg,#09090c 0%,#140709 55%,#070709 100%);border:2px solid #dc2626;box-shadow:0 24px 70px rgba(0,0,0,0.92), inset 0 0 42px rgba(185,28,28,0.18);padding:34px 38px;color:#f1f5f9;position:relative;">
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(220,38,38,0.45);padding-bottom:12px;margin-bottom:22px;">
            <span style="color:#ef4444;font-weight:800;letter-spacing:0.22em;font-size:12px;">◈ MAXFIY HUJJAT // O‘TA MAXFIY</span>
            <span style="background:#991b1b;color:#fff;font-size:11px;font-weight:700;padding:3px 9px;letter-spacing:0.14em;">CHIMYON SHELTER</span>
          </div>

          <div style="font-size:18px;line-height:1.78;color:#f8fafc;font-weight:500;letter-spacing:0.02em;padding:8px 4px;">
            <p style="margin:0 0 16px 0;color:#fca5a5;font-weight:700;">"ARGIDON yaxshi saqlanmoqda.</p>
            <p style="margin:0 0 16px 0;">Uni xavfsiz saqlash uchun bizga tanklar va BTRlar kerak bo‘ladi.</p>
            <p style="margin:0 0 22px 0;">Sizlar bilan shartnoma tuzishga tayyormiz."</p>
          </div>

          <div style="background:rgba(127,29,29,0.22);border:1px solid rgba(239,68,68,0.55);padding:14px 16px;margin-bottom:24px;">
            <div style="font-size:11px;letter-spacing:0.18em;color:#f87171;margin-bottom:6px;">SHIFRLANGAN KOORDINATA KODI:</div>
            <div style="font-family:monospace;font-size:17px;font-weight:800;letter-spacing:0.12em;color:#fecaca;">45.12.89.175.00.13.56.89.12.56.89</div>
          </div>

          <div style="display:flex;justify-content:flex-end;">
            <button id="close-secret-letter" class="tac-btn primary">[E / SPACE] XATNI OLISH VA DAVOM ETISH ›</button>
          </div>
        </div>
      </div>
    `;

    let closed = false;
    const finish = () => {
      if (closed) return;
      closed = true;
      this.hideAll();
      this.callbacks.onRequestPointerLock?.();
      onClose?.();
    };
    this.root.querySelector('#close-secret-letter')?.addEventListener('click', (e) => {
      e.stopPropagation();
      sound.uiClick();
      finish();
    });
    this._spaceHandler = (e) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE' || e.code === 'Escape') {
        e.preventDefault();
        sound.uiClick();
        finish();
      }
    };
    window.addEventListener('keydown', this._spaceHandler);
  }

  // =====================================================================
  // 4. SOZLAMALAR — TO'LIQ 5-BO'LIMLI SETTINGS PANELI
  // =====================================================================
  showSettingsMenu(returnTo = this.settingsReturnTo || 'MAIN') {
    this.clearTimers();
    this.activeView = 'SETTINGS';
    this.settingsReturnTo = returnTo;
    if (!this.draftSettings) this.draftSettings = settings.clone();

    const s = this.draftSettings;
    const tabs = [
      { id: 'graphics', label: 'GRAFIKA' },
      { id: 'gameplay', label: "O'YIN JARAYONI" },
      { id: 'audio', label: 'AUDIO VA OVOZ' },
      { id: 'controls', label: 'BOSHQARUV' },
      { id: 'other', label: 'TIZIM' },
    ];

    this.root.innerHTML = `
      <div class="screen subpage-screen anim-enter">
        <div class="subpage-container settings-shell">
          <div class="subpage-header">
            <div>
              <div class="brand-kicker">WALERON · KONFIGURATSIYA</div>
              <h2>SOZLAMALAR</h2>
            </div>
            <button class="tac-btn ghost small" data-action="settings-cancel">‹ ORQAGA [ESC]</button>
          </div>

          <div class="settings-tabs">
            ${tabs.map((t) => `
              <button class="stab-btn ${this.settingsTab === t.id ? 'active' : ''}" data-stab="${t.id}">${t.label}</button>
            `).join('')}
          </div>

          <div class="settings-body">
            ${this._renderSettingsTabContent(s)}
          </div>

          <div class="settings-footer">
            <button class="tac-btn ghost" data-action="settings-reset">STANDART HOLATGA QAYTARISH</button>
            <div class="settings-footer-right">
              <button class="tac-btn" data-action="settings-cancel">BEKOR QILISH</button>
              <button class="tac-btn primary" data-action="settings-save">SAQLASH VA QO'LLASH</button>
            </div>
          </div>
        </div>
      </div>
    `;
    this._bindMenuKeyboard(0, 'SUBPAGE');
  }

  _renderSettingsTabContent(s) {
    if (this.settingsTab === 'graphics') {
      const g = s.graphics;
      return `
        <div class="settings-grid">
          <label class="s-row">
            <span>Umumiy grafik sifat</span>
            <select data-skey="graphics.qualityPreset">
              <option value="LOW" ${g.qualityPreset === 'LOW' ? 'selected' : ''}>PAST (LOW)</option>
              <option value="MEDIUM" ${g.qualityPreset === 'MEDIUM' ? 'selected' : ''}>O'RTA (MEDIUM)</option>
              <option value="HIGH" ${g.qualityPreset === 'HIGH' ? 'selected' : ''}>YUQORI (HIGH)</option>
              <option value="ULTRA" ${g.qualityPreset === 'ULTRA' ? 'selected' : ''}>MAKSIMAL (ULTRA)</option>
            </select>
          </label>
          <label class="s-row">
            <span>Render Masshtabi: <b id="lbl-res">${Math.round(g.resolutionScale * 100)}%</b></span>
            <input type="range" min="0.6" max="1.25" step="0.05" value="${g.resolutionScale}" data-skey="graphics.resolutionScale" data-num="1" />
          </label>
          <label class="s-row">
            <span>Soyalar sifati</span>
            <select data-skey="graphics.shadowQuality">
              <option value="OFF" ${g.shadowQuality === 'OFF' ? 'selected' : ''}>O'CHIRILGAN</option>
              <option value="LOW" ${g.shadowQuality === 'LOW' ? 'selected' : ''}>PAST</option>
              <option value="MEDIUM" ${g.shadowQuality === 'MEDIUM' ? 'selected' : ''}>O'RTA</option>
              <option value="HIGH" ${g.shadowQuality === 'HIGH' ? 'selected' : ''}>YUQORI</option>
              <option value="ULTRA" ${g.shadowQuality === 'ULTRA' ? 'selected' : ''}>ULTRA</option>
            </select>
          </label>
          <label class="s-row">
            <span>Tekstura sifati</span>
            <select data-skey="graphics.textureQuality">
              <option value="LOW" ${g.textureQuality === 'LOW' ? 'selected' : ''}>PAST</option>
              <option value="MEDIUM" ${g.textureQuality === 'MEDIUM' ? 'selected' : ''}>O'RTA</option>
              <option value="HIGH" ${g.textureQuality === 'HIGH' ? 'selected' : ''}>YUQORI</option>
              <option value="ULTRA" ${g.textureQuality === 'ULTRA' ? 'selected' : ''}>ULTRA</option>
            </select>
          </label>
          <label class="s-row">
            <span>Anti-Aliasing</span>
            <select data-skey="graphics.antiAliasing">
              <option value="OFF" ${g.antiAliasing === 'OFF' ? 'selected' : ''}>O'CHIQ</option>
              <option value="FXAA" ${g.antiAliasing === 'FXAA' ? 'selected' : ''}>FXAA</option>
              <option value="SMAA" ${g.antiAliasing === 'SMAA' ? 'selected' : ''}>SMAA</option>
            </select>
          </label>
          <label class="s-row">
            <span>Effektlar va zarrachalar</span>
            <select data-skey="graphics.effectsQuality">
              <option value="LOW" ${g.effectsQuality === 'LOW' ? 'selected' : ''}>PAST</option>
              <option value="MEDIUM" ${g.effectsQuality === 'MEDIUM' ? 'selected' : ''}>O'RTA</option>
              <option value="HIGH" ${g.effectsQuality === 'HIGH' ? 'selected' : ''}>YUQORI</option>
              <option value="ULTRA" ${g.effectsQuality === 'ULTRA' ? 'selected' : ''}>ULTRA</option>
            </select>
          </label>
          <label class="s-row">
            <span>Ambient Occlusion</span>
            <input type="checkbox" ${g.ambientOcclusion ? 'checked' : ''} data-skey="graphics.ambientOcclusion" data-bool="1" />
          </label>
          <label class="s-row">
            <span>Post-Processing va Bloom</span>
            <input type="checkbox" ${g.postProcessing ? 'checked' : ''} data-skey="graphics.postProcessing" data-bool="1" />
          </label>
        </div>
      `;
    }

    if (this.settingsTab === 'gameplay') {
      const gp = s.gameplay;
      return `
        <div class="settings-grid">
          <label class="s-row">
            <span>Qiyinchilik darajasi</span>
            <select data-skey="gameplay.difficulty">
              <option value="EASY" ${gp.difficulty === 'EASY' ? 'selected' : ''}>OSON</option>
              <option value="NORMAL" ${gp.difficulty === 'NORMAL' ? 'selected' : ''}>O'RTA</option>
              <option value="HARD" ${gp.difficulty === 'HARD' ? 'selected' : ''}>QIYIN</option>
              <option value="REALISTIC" ${gp.difficulty === 'REALISTIC' ? 'selected' : ''}>REALISTIK</option>
            </select>
          </label>
          <label class="s-row">
            <span>Sichqoncha sezgirligi: <b id="lbl-sens">${gp.mouseSensitivity.toFixed(2)}</b></span>
            <input type="range" min="0.25" max="2.5" step="0.05" value="${gp.mouseSensitivity}" data-skey="gameplay.mouseSensitivity" data-num="1" />
          </label>
          <label class="s-row">
            <span>ADS nishon sezgirligi: <b id="lbl-ads">${gp.adsSensitivity.toFixed(2)}</b></span>
            <input type="range" min="0.25" max="1.25" step="0.05" value="${gp.adsSensitivity}" data-skey="gameplay.adsSensitivity" data-num="1" />
          </label>
          <label class="s-row">
            <span>Ko'rish burchagi (FOV): <b id="lbl-fov">${gp.fov}°</b></span>
            <input type="range" min="65" max="100" step="1" value="${gp.fov}" data-skey="gameplay.fov" data-num="1" />
          </label>
          <label class="s-row">
            <span>O'zbekcha subtitrlar</span>
            <input type="checkbox" ${gp.subtitles ? 'checked' : ''} data-skey="gameplay.subtitles" data-bool="1" />
          </label>
          <label class="s-row">
            <span>Hitmarker ko'rsatkichi</span>
            <input type="checkbox" ${gp.hitmarker ? 'checked' : ''} data-skey="gameplay.hitmarker" data-bool="1" />
          </label>
        </div>
      `;
    }

    if (this.settingsTab === 'audio') {
      const a = s.audio;
      return `
        <div class="settings-grid">
          <label class="s-row">
            <span>Umumiy ovoz: <b id="lbl-am">${Math.round(a.master * 100)}%</b></span>
            <input type="range" min="0" max="1" step="0.05" value="${a.master}" data-skey="audio.master" data-num="1" />
          </label>
          <label class="s-row">
            <span>Musiqa ovozi: <b id="lbl-amu">${Math.round(a.music * 100)}%</b></span>
            <input type="range" min="0" max="1" step="0.05" value="${a.music}" data-skey="audio.music" data-num="1" />
          </label>
          <label class="s-row">
            <span>Qurol ovozlari: <b id="lbl-aw">${Math.round(a.weapons * 100)}%</b></span>
            <input type="range" min="0" max="1" step="0.05" value="${a.weapons}" data-skey="audio.weapons" data-num="1" />
          </label>
          <label class="s-row">
            <span>Dialog va ratsiya: <b id="lbl-av">${Math.round(a.voice * 100)}%</b></span>
            <input type="range" min="0" max="1" step="0.05" value="${a.voice}" data-skey="audio.voice" data-num="1" />
          </label>
          <label class="s-row">
            <span>Atrof-muhit ovozlari: <b id="lbl-aa">${Math.round(a.ambient * 100)}%</b></span>
            <input type="range" min="0" max="1" step="0.05" value="${a.ambient}" data-skey="audio.ambient" data-num="1" />
          </label>
        </div>
      `;
    }

    if (this.settingsTab === 'controls') {
      const kb = s.controls;
      return `
        <p class="rebind-hint">Kerakli harakat qarshisidagi tugmani bosing va yangi klavishni kiriting.</p>
        <div class="keybind-list">
          ${KEYBIND_LABELS.map(([key, label]) => `
            <div class="kb-row">
              <span>${label}</span>
              <button class="kb-btn ${this.rebindingAction === key ? 'listening' : ''}" data-rebind="${key}">
                ${this.rebindingAction === key ? 'TUGMANI BOSING...' : formatKeyCode(kb[key])}
              </button>
            </div>
          `).join('')}
        </div>
      `;
    }

    const other = s.other;
    return `
      <div class="settings-grid">
        <label class="s-row">
          <span>To'liq ekran rejimi</span>
          <button class="tac-btn small" data-action="toggle-fullscreen">TO'LIQ EKRAN [F11]</button>
        </label>
        <label class="s-row">
          <span>FPS va telemetriya hisoblagichi</span>
          <input type="checkbox" ${other.fpsCounter ? 'checked' : ''} data-skey="other.fpsCounter" data-bool="1" />
        </label>
      </div>
    `;
  }

  _startKeyRebind(actionKey) {
    if (this._rebindHandler) window.removeEventListener('keydown', this._rebindHandler, true);
    this.rebindingAction = actionKey;
    this.showSettingsMenu(this.settingsReturnTo);

    this._rebindHandler = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code !== 'Escape') {
        this.draftSettings.controls[actionKey] = e.code;
        sound.uiClick();
      }
      window.removeEventListener('keydown', this._rebindHandler, true);
      this._rebindHandler = null;
      this.rebindingAction = null;
      this.showSettingsMenu(this.settingsReturnTo);
    };
    window.addEventListener('keydown', this._rebindHandler, true);
  }

  // =====================================================================
  // 4B. UNIVERSAL 3D QUROL USTAXONASI (GUNSMITH STUDIO INTERFEYSI)
  // =====================================================================
  showGunsmithMenu(returnTo = 'MAIN') {
    this.clearTimers();
    this.activeView = 'GUNSMITH';
    this.gunsmithReturnTo = returnTo;
    if (!this.gunsmithWeaponId) {
      this.gunsmithWeaponId = gunsmith.state.primarySlot || 'ak74';
    }
    const meta = gunsmith.getWeaponMeta(this.gunsmithWeaponId);
    if (!meta.allowedCats.includes(this.gunsmithCatId)) {
      this.gunsmithCatId = meta.allowedCats[0] || 'camo';
    }

    this.callbacks.onOpenGunsmith?.(this.gunsmithWeaponId, this.gunsmithCatId);

    this.root.innerHTML = `
      <div class="screen gunsmith-screen anim-enter">
        <div class="gs-vignette"></div>

        <!-- Yuqori Qurol Tanlash va Ekipirovka Paneli -->
        <header class="gs-top-bar">
          <div class="gs-brand-block">
            <span class="gs-kicker">WALERON // QUROLSOZ STENDI</span>
            <h2 class="gs-main-title">QUROL USTAXONASI</h2>
          </div>

          <div id="gs-loadout-summary" class="gs-loadout-summary"></div>

          <button class="tac-btn ghost small" data-action="gs-close">‹ ORQAGA [ESC]</button>
        </header>

        <div id="gs-weapon-strip" class="gs-weapon-strip" role="tablist" aria-label="Qurollar ro'yxati"></div>

        <!-- Asosiy 3-ustunli Ustaxona Maydoni: Chap modullar | Markaziy 360° 3D sahna | O'ng ballistika -->
        <div class="gs-workspace">
          <aside id="gs-left-panel" class="gs-left-panel"></aside>

          <div id="gs-stage" class="gs-center-stage" title="Sichqoncha bilan ushlab 360° aylantiring · G'ildirak bilan yaqinlashtiring">
            <div class="gs-stage-hint">
              <span>🖱 TORTIB 360° AYLANTIRING</span>
              <span>⚙ SCROLL — YAQINLASHTIRISH</span>
              <span>[SPACE] — JONLI OTIB KO‘RISH</span>
            </div>

            <div class="gs-stage-toolbar">
              <button class="gs-tool-btn fire" data-action="gs-fire">🔥 OTIB KO‘RISH [SPACE]</button>
              <button class="gs-tool-btn" data-action="gs-spin">↻ 360° AVTO</button>
              <button class="gs-tool-btn" data-action="gs-reset-cam">⌖ RAKURSNI TIKLASH</button>
            </div>
          </div>

          <aside id="gs-right-panel" class="gs-right-panel"></aside>
        </div>
      </div>
    `;

    this._refreshGunsmithDOM();
    this._bindGunsmithStageControls();
    this._bindMenuKeyboard(0, 'SUBPAGE');

    this._spaceHandler = (e) => {
      if (this.activeView !== 'GUNSMITH') return;
      if (e.code === 'Space') {
        e.preventDefault();
        this.callbacks.onGunsmithTestFire?.();
      }
    };
    window.addEventListener('keydown', this._spaceHandler);
  }

  _closeGunsmith() {
    const ret = this.gunsmithReturnTo;
    this.callbacks.onCloseGunsmith?.(ret);
    if (ret === 'PAUSE') this.showPauseMenu();
    else this.showMainMenu();
  }

  _bindGunsmithStageControls() {
    const stage = this.root.querySelector('#gs-stage');
    if (!stage) return;

    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onDown = (e) => {
      if (e.target.closest('button')) return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      stage.classList.add('dragging');
    };
    const onMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      this.callbacks.onGunsmithRotate?.(dx, dy);
    };
    const onUp = () => {
      dragging = false;
      stage.classList.remove('dragging');
    };
    const onWheel = (e) => {
      if (!e.target.closest('#gs-stage')) return;
      e.preventDefault();
      this.callbacks.onGunsmithZoom?.(e.deltaY);
    };

    stage.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('wheel', onWheel, { passive: false });

    this._wheelHandler = onWheel;
    this._dragCleanup = () => {
      stage.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('wheel', onWheel);
    };
  }

  _refreshGunsmithDOM() {
    const wId = this.gunsmithWeaponId;
    const meta = gunsmith.getWeaponMeta(wId);
    const cfg = gunsmith.getConfig(wId);
    const { base, final } = gunsmith.computeWeaponStats(wId);
    const pSlot = gunsmith.state.primarySlot;
    const sSlot = gunsmith.state.secondarySlot;
    const pMeta = gunsmith.getWeaponMeta(pSlot);
    const sMeta = gunsmith.getWeaponMeta(sSlot);

    const sumEl = this.root.querySelector('#gs-loadout-summary');
    if (sumEl) {
      sumEl.innerHTML = `
        <div class="gs-slot-pill"><span>[1] ASOSIY:</span> <b>${pMeta.name}</b></div>
        <div class="gs-slot-pill"><span>[2] QO‘SHIMCHA:</span> <b>${sMeta.name}</b></div>
      `;
    }

    const stripEl = this.root.querySelector('#gs-weapon-strip');
    if (stripEl) {
      stripEl.innerHTML = GUNSMITH_WEAPONS.map((w) => {
        const isAct = w.id === wId;
        const slotBadge = w.id === pSlot ? '1-SLOT' : (w.id === sSlot ? '2-SLOT' : '');
        const modCount = Object.entries(gunsmith.getConfig(w.id)).filter(([k, v]) => {
          const defVal = { optic: 'iron', muzzle: 'standard', underbarrel: 'none', mag: 'std_mag', camo: 'factory' }[k];
          return v && v !== defVal;
        }).length;
        return `
          <button class="gs-wep-tab ${isAct ? 'active' : ''}" data-gs-weapon="${w.id}">
            <span class="gwt-top">
              <span class="gwt-role">${w.caliber}</span>
              ${slotBadge ? `<span class="gwt-slot">${slotBadge}</span>` : modCount > 0 ? `<span class="gwt-mods">+${modCount}</span>` : ''}
            </span>
            <span class="gwt-name">${w.name}</span>
          </button>
        `;
      }).join('');
    }

    const leftEl = this.root.querySelector('#gs-left-panel');
    if (leftEl) {
      const availCats = GUNSMITH_CATEGORIES.filter((c) => meta.allowedCats.includes(c.id));
      const options = gunsmith.getOptionsForWeapon(wId, this.gunsmithCatId);
      const selectedOptId = cfg[this.gunsmithCatId];

      leftEl.innerHTML = `
        <div class="gs-cat-tabs">
          ${availCats.map((c) => `
            <button class="gs-cat-btn ${c.id === this.gunsmithCatId ? 'active' : ''}" data-gs-cat="${c.id}">
              <span class="gcb-title">${c.label}</span>
              <span class="gcb-sub">${c.sub}</span>
            </button>
          `).join('')}
        </div>

        <div class="gs-options-list">
          ${options.map((opt) => {
            const equipped = opt.id === selectedOptId;
            const swatchHtml = opt.swatch
              ? `<span class="gs-camo-swatch" style="background: linear-gradient(135deg, ${opt.swatch[0]} 50%, ${opt.swatch[1]} 50%)"></span>`
              : '';
            return `
              <button class="gs-opt-card ${equipped ? 'equipped' : ''}" data-gs-opt="${opt.id}">
                <div class="goc-head">
                  <div class="goc-title-wrap">
                    ${swatchHtml}
                    <span class="goc-name">${opt.name}</span>
                  </div>
                  <span class="goc-badge ${equipped ? 'on' : ''}">${equipped ? '✓ O‘RNATILGAN' : opt.badge}</span>
                </div>
                <p class="goc-desc">${opt.desc}</p>
                ${(opt.pros?.length || opt.cons?.length) ? `
                  <div class="goc-tags">
                    ${(opt.pros || []).map((p) => `<span class="goc-pro">▲ ${p}</span>`).join('')}
                    ${(opt.cons || []).map((c) => `<span class="goc-con">▼ ${c}</span>`).join('')}
                  </div>
                ` : ''}
              </button>
            `;
          }).join('')}
        </div>
      `;
    }

    const rightEl = this.root.querySelector('#gs-right-panel');
    if (rightEl) {
      const statRows = [
        { key: 'damage', label: 'ZARAR KUCHI' },
        { key: 'accuracy', label: 'ANIQLIK VA MASOFA' },
        { key: 'control', label: 'TEPKI NAZORATI' },
        { key: 'mobility', label: 'CHAQQONLIK / ADS' },
      ];
      const findOptName = (cat) => {
        if (!meta.allowedCats.includes(cat)) return '—';
        const o = (GUNSMITH_OPTIONS[cat] || []).find((x) => x.id === cfg[cat]);
        return o ? o.name : 'STANDART';
      };
      const isSlot1 = pSlot === wId;
      const isSlot2 = sSlot === wId;
      const magDiff = final.mag - base.mag;

      rightEl.innerHTML = `
        <div class="gs-spec-header">
          <div class="gsh-role">${meta.role} · ${meta.caliber}</div>
          <h3 class="gsh-title">${meta.fullName}</h3>
          <p class="gsh-desc">${meta.desc}</p>
        </div>

        <div class="gs-stat-list">
          ${statRows.map((sr) => {
            const bVal = base[sr.key];
            const fVal = final[sr.key];
            const diff = fVal - bVal;
            const diffCls = diff > 0 ? 'pos' : diff < 0 ? 'neg' : '';
            const diffTxt = diff > 0 ? `+${diff}` : diff < 0 ? `${diff}` : '';
            return `
              <div class="gs-stat-row">
                <div class="gsr-top">
                  <span>${sr.label}</span>
                  <b>${fVal} ${diffTxt ? `<em class="${diffCls}">(${diffTxt})</em>` : ''}</b>
                </div>
                <div class="gsr-bar">
                  <div class="gsr-fill ${diffCls}" style="width:${fVal}%"></div>
                </div>
              </div>
            `;
          }).join('')}

          <div class="gs-stat-row mag-row">
            <div class="gsr-top">
              <span>MAGAZIN SIG‘IMI</span>
              <b>${final.mag} TA O‘Q ${magDiff > 0 ? `<em class="pos">(+${magDiff})</em>` : (cfg.mag === 'ext_mag' && wId === 'rpg' ? '<em class="pos">(+3 ZAXIRA)</em>' : '')}</b>
            </div>
          </div>
        </div>

        <div class="gs-installed-box">
          <div class="gib-title">O‘RNATILGAN MODULLAR</div>
          <div class="gib-row"><span>Optika:</span><b>${findOptName('optic')}</b></div>
          <div class="gib-row"><span>Stvol:</span><b>${findOptName('muzzle')}</b></div>
          <div class="gib-row"><span>Ostki modul:</span><b>${findOptName('underbarrel')}</b></div>
          <div class="gib-row"><span>O‘q / Magazin:</span><b>${findOptName('mag')}</b></div>
          <div class="gib-row"><span>Qoplama:</span><b>${findOptName('camo')}</b></div>
        </div>

        <div class="gs-slot-actions">
          <button class="tac-btn small ${isSlot1 ? 'primary' : ''}" data-action="gs-slot-1">
            ${isSlot1 ? '✓ [1] ASOSIY QUROL TANLANGAN' : '[1] ASOSIY QUROL QILISH'}
          </button>
          <button class="tac-btn small ${isSlot2 ? 'primary' : ''}" data-action="gs-slot-2">
            ${isSlot2 ? '✓ [2] QO‘SHIMCHA TANLANGAN' : '[2] QO‘SHIMCHA QUROL QILISH'}
          </button>
          <button class="tac-btn ghost small" data-action="gs-reset-weapon">↺ ZAVOD HOLATIGA QAYTARISH</button>
        </div>
      `;
    }
  }

  // =====================================================================
  // 5. PAUZA, 3-SONIYALIK AVTO-RESPAWN, G'ALABA VA XOTIRA EKRANLARI
  // =====================================================================
  showPauseMenu() {
    this.clearTimers();
    this.activeView = 'PAUSE';
    this.menuFocusIdx = 0;

    const pauseItems = [
      { action: 'resume', code: '01', label: 'DAVOM ETTIRISH', primary: true },
      { action: 'pause-gunsmith', code: '02', label: 'QUROL USTAXONASI (3D)', primary: false },
      { action: 'pause-settings', code: '03', label: 'SOZLAMALAR', primary: false },
      { action: 'retry', code: '04', label: 'MISSIYANI QAYTA BOSHLASH', primary: false },
      { action: 'menu', code: '05', label: 'ASOSIY MENYUGA QAYTISH', ghost: true },
    ];

    this.root.innerHTML = `
      <div class="screen overlay-screen pause-overlay anim-enter">
        <div class="tac-modal pause-modal">
          <div class="pause-header">
            <div class="brand-kicker">WALERON // PAUZA</div>
            <h2>O‘YIN TO‘XTATILDI</h2>
          </div>
          <div class="pause-actions" role="menu" aria-label="Pause Menu">
            ${pauseItems.map((it, idx) => `
              <button class="tac-btn pause-item-btn waleron-nav-btn ${it.primary ? 'primary' : ''} ${it.ghost ? 'ghost' : ''} ${idx === 0 ? 'focused' : ''}"
                      data-action="${it.action}" data-nav-idx="${idx}">
                <span class="pib-code">${it.code}</span>
                <span class="pib-label">${it.label}</span>
                <span class="pib-arrow">›</span>
              </button>
            `).join('')}
          </div>
          <div class="pause-foot-hint">[ESC] O‘YINGA QAYTISH · [↑↓] TANLASH · [ENTER] TASDIQLASH</div>
        </div>
      </div>
    `;

    this._bindMenuKeyboard(pauseItems.length, 'PAUSE');
  }

  /**
   * O'yinchi halok bo'lganda ortiqcha tanlov oynasisiz 3 soniyalik taymer bilan
   * avtomatik oxirgi nazorat nuqtasidan (yoki missiya boshidan) davom etadi!
   */
  showDeathScreen(hasCheckpoint, callsign = 'Tarpeda') {
    this.clearTimers();
    this.activeView = 'DEAD';
    let secLeft = 3;

    this.root.innerHTML = `
      <div class="screen death-screen anim-enter">
        <div class="tac-modal center">
          <div class="brand-kicker">WALERON</div>
          <h1 class="death-title">SAFDAN CHIQDINGIZ</h1>
          <p class="death-sub">${callsign} og‘ir yaralandi.</p>
          <div id="respawn-countdown" class="auto-respawn-timer">3</div>
          <p class="death-sub">
            ${hasCheckpoint
              ? 'Oxirgi nazorat nuqtasidan tiklanmoqda...'
              : 'Operatsiya boshlanish nuqtasidan tiklanmoqda...'}
          </p>
        </div>
      </div>
    `;

    const iv = setInterval(() => {
      secLeft -= 1;
      const el = this.root.querySelector('#respawn-countdown');
      if (el && secLeft > 0) el.textContent = String(secLeft);
    }, 1000);
    this._intervals.push(iv);

    this._timers.push(setTimeout(() => {
      this.clearTimers();
      this.callbacks.onContinueCheckpoint?.();
    }, 3000));
  }

  showVictoryScreen({ missionId, title, timeSec, shots, hits, headshots, kills, extraStatLabel, extraStatValue }) {
    this.clearTimers();
    const acc = shots > 0 ? Math.round((hits / shots) * 100) : 0;

    let nextMeta = null;
    if (isOper707MissionId(missionId)) {
      const part = getOper707PartNum(missionId);
      if (part !== null && part < 12) nextMeta = getMissionMeta(formatOper707Id(part + 1));
    }
    const canPlayNext = !!(nextMeta && nextMeta.playable && nextMeta.id !== missionId);

    this.root.innerHTML = `
      <div class="screen victory-screen anim-enter">
        <div class="tac-modal wide center">
          <div class="brand-kicker">WALERON · TOPSHIRIQ BAJARILDI</div>
          <h1 class="victory-title">${title || 'OPERATSIYA YAKUNLANDI'}</h1>
          <div class="stats-grid">
            <div class="stat-item"><span>VAQT</span><b>${formatTime(timeSec)}</b></div>
            <div class="stat-item"><span>ZARARSIZLANTIRILDI</span><b>${kills}</b></div>
            <div class="stat-item"><span>ANIQLIK</span><b>${acc}%</b></div>
            <div class="stat-item"><span>HEADSHOT</span><b>${headshots}</b></div>
            ${extraStatLabel ? `<div class="stat-item full"><span>${extraStatLabel}</span><b>${extraStatValue}</b></div>` : ''}
          </div>
          <div class="pause-actions">
            ${canPlayNext ? `<button class="tac-btn primary" data-launch="${nextMeta.id}">KEYINGI QISM: ${nextMeta.title.toUpperCase()} ›</button>` : ''}
            <button class="tac-btn ${canPlayNext ? '' : 'primary'}" data-action="campaign">CAMPAIGN</button>
            <button class="tac-btn ghost" data-action="menu">MAIN MENU</button>
          </div>
        </div>
      </div>
    `;
  }

  showOper707MemorialScreen({ timeSec, kills }) {
    this.clearTimers();
    this.activeView = 'MEMORIAL';

    this.root.innerHTML = `
      <div class="screen memorial-screen anim-enter" style="background:#020305;">
        <div id="mem-solo" class="memorial-stage-solo">
          <canvas id="mem-solo-canvas" class="memorial-solo-canvas"></canvas>
          <h2 class="memorial-solo-name">SIROJ PO‘LATOV</h2>
          <div class="memorial-solo-sub">MARDLIK VA SADOQAT TIMSOLI · 2000</div>
        </div>

        <div id="mem-poster" class="memorial-stage-poster hidden" style="text-align:center;">
          <img src="/images/oper707_squad.jpg" alt="OPER 707" style="width:min(760px,90vw);max-height:42vh;object-fit:cover;border:1px solid rgba(220,38,38,0.55);border-radius:4px;box-shadow:0 20px 65px rgba(0,0,0,0.92), 0 0 38px rgba(220,38,38,0.22);margin-bottom:16px;" />
          <h1 class="memorial-headline" style="letter-spacing:0.32em;margin-left:0.32em;">WALERON</h1>
          <div style="width:220px;height:2px;background:linear-gradient(90deg,transparent,#dc2626,transparent);margin:8px auto 14px;"></div>
          <div class="memorial-motto-2" style="font-size:clamp(22px,3vw,32px);letter-spacing:0.12em;color:#f8fafc;">Qahramonlar unutilmaydi.</div>
          <div class="memorial-motto-1" style="margin-top:8px;opacity:0.82;">OPER 707 · TARPEDA · KAPITAN ALI · SIROJ PO‘LATOV · MAYOR AKROM</div>
          <div class="memorial-completed-tag" style="margin-top:12px;">KAMPANIYA YAKUNLANDI · ${formatTime(timeSec)} · ${kills} ZARARSIZLANTIRILDI</div>
          <div class="memorial-actions" style="margin-top:18px;">
            <button class="tac-btn primary" data-action="menu">ASOSIY MENYU</button>
          </div>
        </div>
      </div>
    `;

    drawSirojMemorialCanvas(this.root.querySelector('#mem-solo-canvas'));

    this._timers.push(setTimeout(() => {
      sound.logoImpact?.();
      const solo = this.root.querySelector('#mem-solo');
      const poster = this.root.querySelector('#mem-poster');
      if (solo && poster) {
        solo.classList.add('hidden');
        poster.classList.remove('hidden');
      }
    }, 5800));

    // Hissiyotli musiqa sekin-asta so'nib sukutga cho'madi
    this._timers.push(setTimeout(() => {
      sound.stopMemorialElegy?.();
    }, 18500));
  }

  // =====================================================================
  // INTERAKSIYALAR
  // =====================================================================
  _handleClick(e) {
    sound.init();
    this.callbacks.onMenuInteraction?.();

    const stepBtn = e.target.closest('[data-carousel-step]');
    if (stepBtn) {
      sound.uiClick();
      this._stepCarousel(Number(stepBtn.dataset.carouselStep));
      return;
    }

    const dotBtn = e.target.closest('[data-dot-idx]');
    if (dotBtn) {
      sound.uiClick();
      this._setCarouselIndex(Number(dotBtn.dataset.dotIdx));
      return;
    }

    const cardEl = e.target.closest('.cod-card');
    if (cardEl) {
      if (this._suppressNextCardClick) return;
      const idx = Number(cardEl.dataset.cardIdx);
      const mid = parseMissionId(cardEl.dataset.missionId);
      if (idx !== this.carouselIndex) {
        this._setCarouselIndex(idx);
      } else if (isMissionUnlocked(mid)) {
        sound.uiClick();
        this.callbacks.onRequestPointerLock?.();
        this.callbacks.onLaunchMission?.(mid);
      }
      return;
    }

    const launchBtn = e.target.closest('[data-launch]');
    if (launchBtn) {
      sound.uiClick();
      const id = parseMissionId(launchBtn.dataset.launch);
      if (!isMissionUnlocked(id)) return;
      this.callbacks.onRequestPointerLock?.();
      this.callbacks.onLaunchMission?.(id);
      return;
    }

    const rebindBtn = e.target.closest('[data-rebind]');
    if (rebindBtn) {
      sound.uiClick();
      this._startKeyRebind(rebindBtn.dataset.rebind);
      return;
    }

    const stabBtn = e.target.closest('[data-stab]');
    if (stabBtn) {
      sound.uiClick();
      this.settingsTab = stabBtn.dataset.stab;
      this.showSettingsMenu(this.settingsReturnTo);
      return;
    }

    const gsWepBtn = e.target.closest('[data-gs-weapon]');
    if (gsWepBtn) {
      sound.uiClick();
      const nextWep = gsWepBtn.dataset.gsWeapon;
      if (nextWep && nextWep !== this.gunsmithWeaponId) {
        this.gunsmithWeaponId = nextWep;
        const meta = gunsmith.getWeaponMeta(nextWep);
        if (!meta.allowedCats.includes(this.gunsmithCatId)) {
          this.gunsmithCatId = meta.allowedCats[0] || 'camo';
        }
        this.callbacks.onGunsmithSelectWeapon?.(nextWep);
        this.callbacks.onGunsmithFocusCategory?.(this.gunsmithCatId);
        this._refreshGunsmithDOM();
      }
      return;
    }

    const gsCatBtn = e.target.closest('[data-gs-cat]');
    if (gsCatBtn) {
      sound.uiClick();
      const nextCat = gsCatBtn.dataset.gsCat;
      if (nextCat && nextCat !== this.gunsmithCatId) {
        this.gunsmithCatId = nextCat;
        this.callbacks.onGunsmithFocusCategory?.(nextCat);
        this._refreshGunsmithDOM();
      }
      return;
    }

    const gsOptBtn = e.target.closest('[data-gs-opt]');
    if (gsOptBtn) {
      const optId = gsOptBtn.dataset.gsOpt;
      gunsmith.setAttachment(this.gunsmithWeaponId, this.gunsmithCatId, optId);
      this.callbacks.onGunsmithUpdateAttachments?.();
      this._refreshGunsmithDOM();
      return;
    }

    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    sound.uiClick();
    const act = btn.dataset.action;

    if (act === 'campaign') {
      this.callbacks.onOpenCampaign?.();
    } else if (act === 'open-gunsmith') {
      this.showGunsmithMenu('MAIN');
    } else if (act === 'pause-gunsmith') {
      this.showGunsmithMenu('PAUSE');
    } else if (act === 'gs-close') {
      this._closeGunsmith();
    } else if (act === 'gs-fire') {
      this.callbacks.onGunsmithTestFire?.();
    } else if (act === 'gs-spin') {
      const spinning = this.callbacks.onGunsmithToggleSpin?.();
      btn.classList.toggle('active', !!spinning);
    } else if (act === 'gs-reset-cam') {
      this.callbacks.onGunsmithResetView?.();
    } else if (act === 'gs-reset-weapon') {
      gunsmith.resetWeapon(this.gunsmithWeaponId);
      this.callbacks.onGunsmithUpdateAttachments?.();
      this._refreshGunsmithDOM();
    } else if (act === 'gs-slot-1') {
      gunsmith.setLoadoutSlot(1, this.gunsmithWeaponId);
      this._refreshGunsmithDOM();
    } else if (act === 'gs-slot-2') {
      gunsmith.setLoadoutSlot(2, this.gunsmithWeaponId);
      this._refreshGunsmithDOM();
    } else if (act === 'continue-direct') {
      const sum = getOper707StatsSummary();
      const targetId = sum.continueId || 'oper707_01';
      this.callbacks.onRequestPointerLock?.();
      if (this.getSavedCheckpointInfo?.(targetId)) {
        this.callbacks.onResumeSavedCheckpoint?.(targetId);
      } else {
        this.callbacks.onLaunchMission?.(targetId);
      }
    } else if (act === 'back-main') {
      this.showMainMenu();
    } else if (act === 'open-settings') {
      this.draftSettings = settings.clone();
      this.showSettingsMenu('MAIN');
    } else if (act === 'pause-settings') {
      this.draftSettings = settings.clone();
      this.showSettingsMenu('PAUSE');
    } else if (act === 'settings-save') {
      settings.replaceAll(this.draftSettings);
      this.draftSettings = null;
      if (this.settingsReturnTo === 'PAUSE') this.showPauseMenu();
      else this.showMainMenu();
    } else if (act === 'settings-cancel') {
      this.draftSettings = null;
      if (this.settingsReturnTo === 'PAUSE') this.showPauseMenu();
      else this.showMainMenu();
    } else if (act === 'settings-reset') {
      settings.resetToDefaults();
      this.draftSettings = settings.clone();
      this.showSettingsMenu(this.settingsReturnTo);
    } else if (act === 'toggle-fullscreen') {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    } else if (act === 'resume') {
      this.callbacks.onRequestPointerLock?.();
      this.callbacks.onResume?.();
    } else if (act === 'checkpoint') {
      this.callbacks.onRequestPointerLock?.();
      this.callbacks.onContinueCheckpoint?.();
    } else if (act === 'retry') {
      this.callbacks.onRequestPointerLock?.();
      this.callbacks.onRetry?.();
    } else if (act === 'menu') {
      (this.callbacks.onReturnMenu || this.callbacks.onMainMenu)?.();
    }
  }

  _handleInput(e) {
    const el = e.target;
    const skey = el.dataset?.skey;
    if (!skey || !this.draftSettings) return;

    const [sec, prop] = skey.split('.');
    let val = el.value;
    if (el.dataset.bool) val = el.checked;
    else if (el.dataset.num) val = Number(el.value);

    if (sec === 'graphics' && prop === 'qualityPreset') {
      settings.applyPresetToDraft(this.draftSettings, val);
      this.showSettingsMenu(this.settingsReturnTo);
      return;
    }

    this.draftSettings[sec][prop] = val;

    const lblMap = {
      'graphics.resolutionScale': ['#lbl-res', (v) => `${Math.round(v * 100)}%`],
      'gameplay.mouseSensitivity': ['#lbl-sens', (v) => v.toFixed(2)],
      'gameplay.adsSensitivity': ['#lbl-ads', (v) => v.toFixed(2)],
      'gameplay.fov': ['#lbl-fov', (v) => `${v}°`],
      'audio.master': ['#lbl-am', (v) => `${Math.round(v * 100)}%`],
      'audio.music': ['#lbl-amu', (v) => `${Math.round(v * 100)}%`],
      'audio.weapons': ['#lbl-aw', (v) => `${Math.round(v * 100)}%`],
      'audio.voice': ['#lbl-av', (v) => `${Math.round(v * 100)}%`],
      'audio.ambient': ['#lbl-aa', (v) => `${Math.round(v * 100)}%`],
    };
    if (lblMap[skey]) {
      const [sel, fn] = lblMap[skey];
      const lbl = this.root.querySelector(sel);
      if (lbl) lbl.textContent = fn(val);
    }
    if (sec === 'audio') {
      sound.applyAudioSettings(this.draftSettings.audio);
    }
  }
}
