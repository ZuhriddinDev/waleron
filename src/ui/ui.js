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
  resetOper707Campaign,
} from '../campaign/missions.js';
import { settings, formatKeyCode, detectMatchingPreset } from '../settings/settings.js';
import { sound } from '../audio/sound.js';
import { getMissionPreviewDataUrl, campaign3D } from './missionPreview.js';
import {
  gunsmith,
  GUNSMITH_WEAPONS,
  GUNSMITH_CATEGORIES,
  GUNSMITH_OPTIONS,
  WEAPON_CLASSES,
  WEAPON_CLASS_MAP,
  getAttachmentIconSVG,
} from '../weapons/gunsmith.js';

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
  ['moveBack', 'Orqaga yurish'],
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
const CAMPAIGN_ART = {
  0: 'sariosiyo-briefing',
  1: 'briefing-frontier',
  2: 'briefing-frontier',
  3: 'briefing-chimyon',
  7: 'briefing-airport',
  8: 'briefing-airport',
};

function campaignArtwork(mission) {
  const art = CAMPAIGN_ART[mission.partNum];
  return art ? `/images/${art}.webp` : getMissionPreviewDataUrl(mission);
}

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
    this.gunsmithClassId = WEAPON_CLASS_MAP[this.gunsmithWeaponId] || 'assault';
    this.gunsmithLeftTab = 'catalog'; // 'catalog' | 'mods'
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
              <div class="waleron-pierced-wrap" aria-label="WALERON">
                <h1 class="waleron-monument-title wpt-base">WALER<em class="w-red-o">O</em>N</h1>
                <span class="waleron-monument-title wpt-top" aria-hidden="true">WALER<em class="w-red-o">O</em>N</span>
                <span class="waleron-monument-title wpt-bot" aria-hidden="true">WALER<em class="w-red-o">O</em>N</span>
                <div class="wpt-tracer-track" aria-hidden="true">
                  <span class="wpt-scar-line"></span>
                  <span class="wpt-bullet-runner">
                    <span class="wpt-tracer-tail"></span>
                    <svg class="wpt-bullet-svg" viewBox="0 0 64 18" fill="none">
                      <defs>
                        <linearGradient id="wBulletBrass" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stop-color="#92400e"/>
                          <stop offset="45%" stop-color="#f59e0b"/>
                          <stop offset="78%" stop-color="#fde68a"/>
                          <stop offset="100%" stop-color="#dc2626"/>
                        </linearGradient>
                      </defs>
                      <path d="M2 5 H36 L44 3.5 C52 3.5 59 6.5 63 9 C59 11.5 52 14.5 44 14.5 L36 13 H2 Z" fill="url(#wBulletBrass)"/>
                      <rect x="28" y="4.5" width="3" height="9" fill="#78350f" opacity="0.7"/>
                      <path d="M50 6.5 L61 9 L50 11.5" stroke="#fff7ed" stroke-width="1.2" opacity="0.85"/>
                    </svg>
                  </span>
                  <span class="wpt-exit-spark s1"></span>
                  <span class="wpt-exit-spark s2"></span>
                  <span class="wpt-exit-spark s3"></span>
                </div>
              </div>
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

        <div class="waleron-bottom-bar" aria-hidden="true">
          <div class="waleron-bottom-left">
            <span class="waleron-age-badge">16+</span>
          </div>
          <div class="waleron-bottom-center">
            <img class="waleron-zs-logo" src="/banner/zs_games.jpg" alt="ZS GAMES" draggable="false" />
          </div>
          <div class="waleron-bottom-right">
            <span class="waleron-version-tag">v2.0.0</span>
            <img class="waleron-oper-badge" src="/banner/oper707.jpg" alt="OPER 707" draggable="false" />
          </div>
        </div>
      </div>
    `;

    // Banner jonli parallax effekti (sichqoncha harakatiga silliq moslashuv)
    const bannerEl = this.root.querySelector('#waleron-menu-banner');
    if (bannerEl) {
      const onMove = (ev) => {
        const nx = (ev.clientX / Math.max(1, window.innerWidth)) - 0.5;
        const ny = (ev.clientY / Math.max(1, window.innerHeight)) - 0.5;
        bannerEl.style.setProperty('--bmx', `${(-nx * 6).toFixed(1)}px`);
        bannerEl.style.setProperty('--bmy', `${(-ny * 4).toFixed(1)}px`);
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
  // 2. KAMPANIYA ARXIVI — OPER 707 MAXFIY OPERATSIYALAR JADVALI (PROLOG + 12 BOB)
  // =====================================================================
  showPrologueBriefing(onStart, onBack) {
    this.clearTimers();
    this.activeView = 'PROLOGUE_BRIEFING';
    this.root.innerHTML = `
      <section class="screen prologue-debrief" aria-labelledby="prologue-briefing-title">
        <div class="prologue-debrief-content">
          <header>WALERON / KAMPANIYA</header>
          <main>
            <p class="prologue-debrief-period">PROLOG / 2000-YIL YOZI</p>
            <h1 id="prologue-briefing-title">Sariosiyo yo‘li</h1>
            <p class="prologue-debrief-lead">Uzun postidan xabar uzildi.</p>
            <p>Radio jumlasi yarim yo‘lda qoldi. Javobni topish uchun daraga tushing.</p>
            <button id="prologue-start" type="button">PROLOGNI BOSHLASH <kbd>Enter</kbd></button>
          </main>
          <button id="prologue-back" type="button">KAMPANIYAGA QAYTISH <kbd>Esc</kbd></button>
        </div>
      </section>`;
    const start = this.root.querySelector('#prologue-start');
    const back = this.root.querySelector('#prologue-back');
    start.addEventListener('click', onStart);
    back.addEventListener('click', onBack);
    this._spaceHandler = (event) => {
      if (event.repeat) return;
      if (event.code === 'Escape') {
        event.preventDefault();
        back.click();
      } else if (event.code === 'Enter' && !event.target.closest?.('button')) {
        event.preventDefault();
        start.click();
      }
    };
    window.addEventListener('keydown', this._spaceHandler);
  }

  showCampaignMenu() {
    this.clearTimers();
    this.activeView = 'CAMPAIGN';

    const sum = getOper707StatsSummary();
    if (this.carouselIndex < 0 || this.carouselIndex >= OPER707_MISSIONS.length) {
      const foundIdx = OPER707_MISSIONS.findIndex((m) => m.id === sum.continueId);
      this.carouselIndex = foundIdx >= 0 ? foundIdx : 0;
    }

    const activeMeta = OPER707_MISSIONS[this.carouselIndex] || OPER707_MISSIONS[0];
    const heroPreview = campaignArtwork(activeMeta);
    const prog = loadOper707Progress();
    const completedIds = Array.isArray(prog.completed)
      ? prog.completed
      : Object.keys(prog.completed || {}).filter((k) => prog.completed[k]);
    const completedSet = new Set(completedIds);

    this.root.innerHTML = `
      <div class="screen archive-screen anim-enter" id="archive-screen">
        <div class="archive-hero" id="archive-hero" style="background-image:url('${heroPreview}')"></div>
        <div class="archive-vignette"></div>

        <header class="archive-top-bar">
          <div class="archive-brand">
            <span class="archive-kicker">OPER 707 // MAXFIY OPERATSIYALAR ARXIVI</span>
            <h2 class="archive-heading">KAMPANIYA TANLASH</h2>
          </div>
          <div class="archive-top-meta">
            <span class="archive-pill">YAKUNLANGAN: <b>${sum.completedCount} / ${sum.totalCount}</b></span>
            <span class="archive-pill">PROLOG + 12 BOB</span>
            <button class="tac-btn ghost small" data-action="back-main">‹ ORQAGA [ESC]</button>
          </div>
        </header>

        <nav class="archive-timeline-wrap" aria-label="Kampaniya boblari">
          <div class="archive-timeline-head">
            <span class="archive-timeline-label">BOBLAR</span>
          </div>
          <div class="archive-strip-row">
            <div class="archive-filmstrip" id="archive-filmstrip">
              ${OPER707_MISSIONS.map((m, idx) => {
                const unlocked = isMissionUnlocked(m.id);
                const done = completedSet.has(m.id);
                const code = (m.isPrologue || m.partNum === 0) ? 'PROLOG' : String(m.partNum).padStart(2, '0');
                const shortTitle = m.title.replace(/^PROLOGUE\s*[—-]\s*/i, '').replace(/^\d+\s*[—-]\s*/, '');
                return `
                  <button class="archive-strip-card ${idx === this.carouselIndex ? 'active' : ''} ${!unlocked ? 'locked' : ''} ${done ? 'done' : ''}"
                          data-archive-idx="${idx}" data-mission-id="${m.id}" type="button">
                    <div class="asc-top">
                      <span class="asc-code">${code}</span>
                      <span class="asc-badge">${!unlocked ? 'YOPIQ' : done ? '✓' : 'OCHIQ'}</span>
                    </div>
                    <div class="asc-title">${shortTitle}</div>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        </nav>
        <main class="archive-main">
          <section class="archive-dossier" id="archive-dossier"></section>
        </main>
      </div>
    `;

    this._renderArchiveSelection();
    this._bindMenuKeyboard(0, 'CAROUSEL');
  }

  _stepCarousel(delta) {
    const next = Math.max(0, Math.min(OPER707_MISSIONS.length - 1, this.carouselIndex + delta));
    if (next === this.carouselIndex) return;
    this.carouselIndex = next;
    sound.uiHover();
    this._renderArchiveSelection();
  }

  _setCarouselIndex(idx) {
    const clamped = Math.max(0, Math.min(OPER707_MISSIONS.length - 1, idx));
    if (clamped === this.carouselIndex) return;
    this.carouselIndex = clamped;
    sound.uiHover();
    this._renderArchiveSelection();
  }

  _renderArchiveSelection() {
    const activeMeta = OPER707_MISSIONS[this.carouselIndex] || OPER707_MISSIONS[0];
    if (!activeMeta) return;

    const heroEl = this.root.querySelector('#archive-hero');
    if (heroEl) {
      const artwork = campaignArtwork(activeMeta);
      heroEl.style.backgroundImage = `url('${artwork}')`;
      this.root.querySelector('#archive-screen').classList.toggle('archive-prologue', Boolean(CAMPAIGN_ART[activeMeta.partNum]));
    }

    const prog = loadOper707Progress();
    const completedIds = Array.isArray(prog.completed)
      ? prog.completed
      : Object.keys(prog.completed || {}).filter((k) => prog.completed[k]);
    const completedSet = new Set(completedIds);
    const unlocked = isMissionUnlocked(activeMeta.id);
    const done = completedSet.has(activeMeta.id);
    const cpInfo = this.getSavedCheckpointInfo?.(activeMeta.id);
    const diffLabels = { EASY: 'OSON', NORMAL: 'O‘RTA (TAVSIYA)', HARD: 'QIYIN (VETERAN)' };
    const diffLabel = diffLabels[settings.current.gameplay.difficulty] || 'O‘RTA';
    const chapterTag = (activeMeta.isPrologue || activeMeta.partNum === 0)
      ? 'PROLOG · KIRISH QISMI'
      : `${String(activeMeta.partNum).padStart(2, '0')}-BOB · OPERATSIYA`;

    const statusClass = !unlocked ? 'locked' : done ? 'done' : 'open';
    const statusText = !unlocked ? 'YOPIQ — OLDINGI BOBNI YAKUNLANG' : done ? 'YAKUNLANGAN' : 'FAOL / OCHIQ';

    const dossierEl = this.root.querySelector('#archive-dossier');
    if (dossierEl) {
      dossierEl.innerHTML = `
        <div class="ad-top-badges">
          <span class="ad-chapter-tag">${chapterTag}</span>
          <span class="ad-status-tag ${statusClass}">${statusText}</span>
          ${cpInfo ? `<span class="ad-cp-tag">● SAQLANGAN NAZORAT NUQTASI</span>` : ''}
        </div>

        <h1 class="ad-title">${activeMeta.title}</h1>
        <p class="ad-briefing">${activeMeta.partNum === 0 ? 'Uzun postidan xabar uzildi. Javobni topish uchun daraga tushing.' : (activeMeta.briefing || '')}</p>

        <div class="ad-meta-grid">
          <div class="ad-meta-cell">
            <span>HUDUD</span>
            <b>${activeMeta.region || 'SURXONDARYO'}</b>
          </div>
          <div class="ad-meta-cell">
            <span>OTRYAD</span>
            <b>${activeMeta.squad || 'OPER 707'}</b>
          </div>
          <div class="ad-meta-cell">
            <span>QIYINLIK</span>
            <b>${diffLabel}</b>
          </div>
        </div>

        <div class="ad-actions">
          ${unlocked ? `
            ${cpInfo ? `
              <button class="tac-btn primary" data-resume-cp="${activeMeta.id}">NAZORAT NUQTASIDAN DAVOM</button>
              <button class="tac-btn" data-launch="${activeMeta.id}">BOBNI BOSHIDAN BOSHLASH</button>
            ` : `
              <button class="tac-btn primary" data-launch="${activeMeta.id}">${activeMeta.partNum === 0 ? 'PROLOGNI BOSHLASH' : 'OPERATSIYANI BOSHLASH'} [ENTER]</button>
            `}
          ` : `
            <button class="tac-btn ghost" disabled>BOB YOPIQ</button>
          `}
          <button class="tac-btn ghost" data-action="continue-direct">OXIRGI NUQTADAN DAVOM</button>
          <button class="tac-btn danger small" data-action="new-campaign">YANGI KAMPANIYA</button>
        </div>
      `;
    }

    this.root.querySelectorAll('.archive-strip-card').forEach((card, idx) => {
      const isAct = idx === this.carouselIndex;
      card.classList.toggle('active', isAct);
      card.setAttribute('aria-current', isAct ? 'true' : 'false');
      if (isAct && typeof card.scrollIntoView === 'function') {
        card.scrollIntoView({ inline: 'nearest', block: 'nearest' });
      }
    });
  }

  // =====================================================================
  // 3. KINO DARAJASIDAGI MISSIYA BRIFING OVERLAYI (15–35s JONLI 3D SAHNA USTIDA)
  // =====================================================================
  showChapterCaption(chapter) {
    const caption = document.createElement('div');
    caption.className = 'chapter-locator';
    caption.setAttribute('role', 'img');
    caption.setAttribute('aria-label', chapter.time + ', ' + chapter.region);
    this.root.append(caption);
    const instant = document.body.classList.contains('reduced-motion') ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let delay = 350;
    for (const value of [chapter.time, chapter.region]) {
      const line = document.createElement('div');
      line.setAttribute('aria-hidden', 'true');
      caption.append(line);
      if (instant) {
        line.textContent = value;
        continue;
      }
      for (const letter of value) {
        this._timers.push(setTimeout(() => line.append(letter), delay));
        delay += 38;
      }
      delay += 180;
    }
    this._timers.push(setTimeout(() => caption.classList.add('ending'), delay + 2200));
    this._timers.push(setTimeout(() => caption.remove(), delay + 2950));
  }

  showBriefingOverlay({
    chapter = null,
    title = '',
    location = '',
    operation = 'OPER 707',
    objective = '',
    squad = 'TARPEDA · KAPITAN ALI · SIROJ PO‘LATOV',
    lines = null,
    onLaunchPressed,
  }) {
    this.clearTimers();
    if (chapter) {
      this.root.innerHTML = `<button class="chapter-skip" id="brief-deploy-btn" type="button">O‘tkazish [Space]</button>`;
      this.showChapterCaption(chapter);
    } else {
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

    }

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

  /**
   * 1-Qism/Prolog boshlanishidan avvalgi QORA FONDAN ASTA-SEKIN CHIQADIGAN KINO DARAJASIDAGI WALERON TULQINI
   * (`public/audio/waleron_theme.mp3` musiqasiga 100% moslangan).
   */
  showWaleronLogoReveal({
    subtitle = '',
    quote = '',
    durationMs = 15200,
    opening = false,
    playThemeAudio = true,
    onFinished,
  } = {}) {
    this.clearTimers();
    this.activeView = 'LOGO_REVEAL';

    let done = false;
    const finish = (skipped = false) => {
      if (done) return;
      done = true;
      if (skipped) sound.stopWaleronTheme?.(0.75);
      this.clearTimers();
      onFinished?.();
    };

    if (playThemeAudio) {
      sound.playWaleronTheme?.({
        loop: false,
        fadeInSec: 1.4,
        onEnded: () => finish(false),
      });
    } else {
      sound.logoImpact?.();
    }

    this.root.innerHTML = `
      <div class="screen waleron-cinema-intro ${opening ? 'waleron-opening' : ''}" style="background:#000000;position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:32px;z-index:95;overflow:hidden;">
        <canvas id="cinema-ember-canvas" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0.85;"></canvas>
        <div id="cinema-aura" style="position:absolute;width:min(860px,92vw);height:320px;border-radius:50%;background:radial-gradient(circle, rgba(220,38,38,0.20) 0%, rgba(180,83,9,0.08) 42%, rgba(0,0,0,0) 72%);opacity:0;transition:opacity 3.6s ease;pointer-events:none;"></div>

        <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:18px;max-width:860px;">
          <svg id="cinema-emblem" width="84" height="84" viewBox="0 0 64 64" fill="none" aria-hidden="true"
               style="opacity:0;transform:scale(0.90) translateY(8px);filter:blur(8px) drop-shadow(0 0 28px rgba(220,38,38,0.55));transition:opacity 3.2s cubic-bezier(0.22,1,0.36,1), transform 3.8s cubic-bezier(0.22,1,0.36,1), filter 3.2s ease;">
            <polygon points="32,3 59,15 54,45 32,61 10,45 5,15" stroke="#dc2626" stroke-width="2.6" fill="rgba(8,10,15,0.92)"/>
            <polygon points="32,11 50,19 46,41 32,52 18,41 14,19" stroke="rgba(255,255,255,0.24)" stroke-width="1.2" fill="none"/>
            <path d="M19 23 L25 41 L32 29 L39 41 L45 23" stroke="#f8fafc" stroke-width="3.8" stroke-linecap="square" stroke-linejoin="miter"/>
            <rect x="27" y="45" width="10" height="3" fill="#dc2626"/>
          </svg>

          <h1 id="cinema-wordmark"
              style="font-size:clamp(50px,7.8vw,98px);font-weight:900;letter-spacing:0.56em;margin:0 0 0 0.56em;color:#f8fafc;opacity:0;transform:scale(0.94);filter:blur(12px);text-shadow:0 8px 44px rgba(0,0,0,0.98), 0 0 42px rgba(220,38,38,0.38);transition:opacity 4.4s cubic-bezier(0.16,1,0.3,1), letter-spacing 5.2s cubic-bezier(0.16,1,0.3,1), margin-left 5.2s cubic-bezier(0.16,1,0.3,1), transform 5.2s cubic-bezier(0.16,1,0.3,1), filter 4.0s ease;">
            WALER<span style="color:#ef4444;">O</span>N
          </h1>

          <div id="cinema-flare-line"
               style="width:0px;height:2px;opacity:0;background:linear-gradient(90deg,transparent,rgba(248,113,113,0.95),#dc2626,rgba(248,113,113,0.95),transparent);box-shadow:0 0 18px rgba(220,38,38,0.75);transition:width 3.2s cubic-bezier(0.22,1,0.36,1), opacity 2.4s ease;"></div>

          ${subtitle ? `<div id="cinema-subtitle" style="font-size:13px;letter-spacing:0.32em;color:#cbd5e1;text-transform:uppercase;margin-top:4px;opacity:0;transform:translateY(8px);transition:opacity 2.6s ease, transform 2.6s ease;">${subtitle}</div>` : ''}
          ${quote ? `<div id="cinema-quote" style="font-size:clamp(18px,2.2vw,23px);letter-spacing:0.12em;color:#f1f5f9;font-weight:500;margin-top:10px;opacity:0;transform:translateY(10px);transition:opacity 2.8s ease, transform 2.8s ease;">${quote}</div>` : ''}
        </div>

        <button id="logo-skip-btn" class="wco-skip-btn" style="position:absolute;bottom:28px;right:32px;opacity:0;transition:opacity 1.2s ease;z-index:4;">[SPACE] O‘TKAZIB YUBORISH ›</button>
      </div>
    `;

    this._startCinemaEmberCanvas(this.root.querySelector('#cinema-ember-canvas'));

    // Bosqichma-bosqich qora fondan asta-sekin kino darajasida paydo bo'lishi:
    this._timers.push(setTimeout(() => {
      const aura = this.root.querySelector('#cinema-aura');
      const emb = this.root.querySelector('#cinema-emblem');
      const word = this.root.querySelector('#cinema-wordmark');
      if (aura) aura.style.opacity = '1';
      if (emb) {
        emb.style.opacity = '1';
        emb.style.transform = 'scale(1) translateY(0)';
        emb.style.filter = 'blur(0px) drop-shadow(0 0 28px rgba(220,38,38,0.55))';
      }
      if (word) {
        word.style.opacity = '1';
        word.style.letterSpacing = '0.34em';
        word.style.marginLeft = '0.34em';
        word.style.transform = 'scale(1)';
        word.style.filter = 'blur(0px)';
      }
    }, 1350));

    this._timers.push(setTimeout(() => {
      const line = this.root.querySelector('#cinema-flare-line');
      const skip = this.root.querySelector('#logo-skip-btn');
      if (line) {
        line.style.width = '300px';
        line.style.opacity = '1';
      }
      if (skip) skip.style.opacity = '0.72';
    }, 4200));

    this._timers.push(setTimeout(() => {
      const sub = this.root.querySelector('#cinema-subtitle');
      const q = this.root.querySelector('#cinema-quote');
      if (sub) {
        sub.style.opacity = '0.9';
        sub.style.transform = 'translateY(0)';
      }
      if (q) {
        q.style.opacity = '0.95';
        q.style.transform = 'translateY(0)';
      }
    }, 6200));

    // Yakun oldidan qora fonga mayin so'nish
    if (durationMs > 4500) {
      this._timers.push(setTimeout(() => {
        const wrap = this.root.querySelector('.waleron-cinema-intro');
        if (wrap) {
          wrap.style.transition = 'opacity 1.3s ease';
          wrap.style.opacity = '0';
        }
      }, Math.max(3200, durationMs - 1400)));
    }

    this.root.querySelector('#logo-skip-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      finish(true);
    });
    this._spaceHandler = (e) => {
      if (!e.repeat && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        finish(true);
      }
    };
    window.addEventListener('keydown', this._spaceHandler);
    this._timers.push(setTimeout(() => finish(false), durationMs));
  }

  _startCinemaEmberCanvas(canvas) {
    if (!canvas || typeof requestAnimationFrame !== 'function') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = Math.max(320, window.innerWidth || 1280);
      canvas.height = Math.max(240, window.innerHeight || 720);
    };
    resize();

    const embers = Array.from({ length: 44 }, (_, i) => ({
      x: ((i * 97) % 100) / 100 * canvas.width,
      y: ((i * 53) % 100) / 100 * canvas.height,
      r: 0.9 + (i % 4) * 0.65,
      vy: -(0.22 + (i % 5) * 0.12),
      vx: ((i % 7) - 3) * 0.08,
      a: 0.16 + (i % 5) * 0.12,
      warm: i % 3 === 0,
    }));

    let rafId = 0;
    const draw = () => {
      if (!canvas.isConnected) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of embers) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -10) {
          p.y = canvas.height + 10;
          p.x = Math.random() * canvas.width;
        }
        if (p.x < -10) p.x = canvas.width + 10;
        if (p.x > canvas.width + 10) p.x = -10;
        ctx.beginPath();
        ctx.fillStyle = p.warm ? `rgba(239,68,68,${p.a})` : `rgba(251,191,36,${p.a * 0.85})`;
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);
    const prevCleanup = this._dragCleanup;
    this._dragCleanup = () => {
      cancelAnimationFrame(rafId);
      prevCleanup?.();
    };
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
  // 4. PROFESSIONAL CONTROL CENTER — 5-BO'LIMLI SOZLAMALAR MARKAZI
  // =====================================================================
  showSettingsMenu(returnTo = this.settingsReturnTo || 'MAIN') {
    this.clearTimers();
    this.activeView = 'SETTINGS';
    this.settingsReturnTo = returnTo;
    if (!this.draftSettings) this.draftSettings = settings.clone();

    const s = this.draftSettings;
    const matchedPreset = detectMatchingPreset(s.graphics);
    s.graphics.preset = matchedPreset;
    s.graphics.qualityPreset = matchedPreset;

    const tabs = [
      { id: 'graphics', code: '01', label: 'GRAFIKA', sub: 'SIFAT · SOYA · FPS' },
      { id: 'gameplay', code: '02', label: 'O‘YIN JARAYONI', sub: 'FOV · HUD · QIYINCHILIK' },
      { id: 'audio',    code: '03', label: 'AUDIO VA OVOZ', sub: '7 KANALLI MIKSHER' },
      { id: 'controls', code: '04', label: 'BOSHQARUV', sub: 'KLAVIATURA · SICHQONCHA' },
      { id: 'other',    code: '05', label: 'TIZIM', sub: 'EKRAN · TELEMETRIYA' },
    ];

    this.root.innerHTML = `
      <div class="screen subpage-screen settings-cc-screen anim-enter">
        <div class="subpage-container settings-cc-shell">
          <div class="subpage-header settings-cc-header">
            <div>
              <div class="brand-kicker">WALERON // BOSHQARUV MARKAZI</div>
              <h2>SOZLAMALAR</h2>
            </div>
            <div class="scc-header-right">
              <div class="scc-fps-pill"><span>JONLI FPS:</span> <b id="settings-live-fps">--</b></div>
              <button class="tac-btn ghost small" data-action="settings-cancel">‹ ORQAGA [ESC]</button>
            </div>
          </div>

          <div class="scc-layout">
            <nav class="scc-sidebar" role="tablist">
              ${tabs.map((t) => `
                <button class="scc-tab-btn ${this.settingsTab === t.id ? 'active' : ''}" data-stab="${t.id}">
                  <span class="scc-tab-code">${t.code}</span>
                  <span class="scc-tab-meta">
                    <b>${t.label}</b>
                    <small>${t.sub}</small>
                  </span>
                </button>
              `).join('')}
            </nav>

            <div class="scc-content">
              ${this._renderSettingsTabContent(s)}
            </div>
          </div>

          <div class="settings-footer">
            <button class="tac-btn ghost" data-action="settings-reset">STANDART HOLATGA QAYTARISH</button>
            <div class="settings-footer-right">
              <button class="tac-btn" data-action="settings-cancel">BEKOR QILISH</button>
              <button class="tac-btn primary" data-action="settings-save">SAQLASH VA QO‘LLASH</button>
            </div>
          </div>
        </div>
      </div>
    `;

    // Haqiqiy requestAnimationFrame asosida real FPS o'lchovi (to'qima raqam ishlatilmaydi!)
    let frames = 0;
    let lastT = performance.now();
    let fpsRaf = 0;
    const measureFps = (now) => {
      if (this.activeView !== 'SETTINGS') return;
      frames++;
      const dtMs = now - lastT;
      if (dtMs >= 500) {
        const realFps = Math.round((frames * 1000) / dtMs);
        const el = this.root.querySelector('#settings-live-fps');
        if (el) el.textContent = `${realFps}`;
        frames = 0;
        lastT = now;
      }
      fpsRaf = requestAnimationFrame(measureFps);
    };
    fpsRaf = requestAnimationFrame(measureFps);
    const prevCleanup = this._dragCleanup;
    this._dragCleanup = () => {
      cancelAnimationFrame(fpsRaf);
      prevCleanup?.();
    };

    this._bindMenuKeyboard(0, 'SUBPAGE');
  }

  _renderSettingsTabContent(s) {
    if (this.settingsTab === 'graphics') {
      const g = s.graphics;
      const curPreset = g.preset || detectMatchingPreset(g);
      return `
        <div class="scc-section-head">
          <h3>GRAFIKA VA RENDER SOZLAMALARI</h3>
          <span>Preset tanlang yoki har bir parametrni alohida (CUSTOM) sozlang</span>
        </div>
        <div class="settings-grid">
          <label class="s-row s-row-accent">
            <span>Umumiy grafik profil (Preset)</span>
            <select id="sel-gfx-preset" data-skey="graphics.preset">
              <option value="LOW" ${curPreset === 'LOW' ? 'selected' : ''}>PAST (LOW)</option>
              <option value="MEDIUM" ${curPreset === 'MEDIUM' ? 'selected' : ''}>O‘RTA (MEDIUM)</option>
              <option value="HIGH" ${curPreset === 'HIGH' ? 'selected' : ''}>YUQORI (HIGH)</option>
              <option value="ULTRA" ${curPreset === 'ULTRA' ? 'selected' : ''}>MAKSIMAL (ULTRA)</option>
              <option value="CUSTOM" ${curPreset === 'CUSTOM' ? 'selected' : ''}>MAXSUS (CUSTOM)</option>
            </select>
          </label>
          <label class="s-row">
            <span>Render masshtabi: <b id="lbl-res">${Math.round((g.resolutionScale ?? 1) * 100)}%</b></span>
            <input type="range" min="0.6" max="1.25" step="0.05" value="${g.resolutionScale ?? 1}" data-skey="graphics.resolutionScale" data-num="1" />
          </label>
          <label class="s-row">
            <span>Soyalar sifati</span>
            <select data-skey="graphics.shadowQuality">
              <option value="OFF" ${g.shadowQuality === 'OFF' ? 'selected' : ''}>O‘CHIRILGAN</option>
              <option value="LOW" ${g.shadowQuality === 'LOW' ? 'selected' : ''}>PAST</option>
              <option value="MEDIUM" ${g.shadowQuality === 'MEDIUM' ? 'selected' : ''}>O‘RTA</option>
              <option value="HIGH" ${g.shadowQuality === 'HIGH' ? 'selected' : ''}>YUQORI</option>
              <option value="ULTRA" ${g.shadowQuality === 'ULTRA' ? 'selected' : ''}>ULTRA</option>
            </select>
          </label>
          <label class="s-row">
            <span>Tekstura sifati</span>
            <select data-skey="graphics.textureQuality">
              <option value="LOW" ${g.textureQuality === 'LOW' ? 'selected' : ''}>PAST</option>
              <option value="MEDIUM" ${g.textureQuality === 'MEDIUM' ? 'selected' : ''}>O‘RTA</option>
              <option value="HIGH" ${g.textureQuality === 'HIGH' ? 'selected' : ''}>YUQORI</option>
              <option value="ULTRA" ${g.textureQuality === 'ULTRA' ? 'selected' : ''}>ULTRA</option>
            </select>
          </label>
          <label class="s-row">
            <span>Anti-Aliasing (Silliqlash)</span>
            <select data-skey="graphics.antiAliasing">
              <option value="OFF" ${g.antiAliasing === 'OFF' ? 'selected' : ''}>O‘CHIQ</option>
              <option value="FXAA" ${g.antiAliasing === 'FXAA' ? 'selected' : ''}>FXAA</option>
              <option value="SMAA" ${g.antiAliasing === 'SMAA' ? 'selected' : ''}>SMAA</option>
            </select>
          </label>
          <label class="s-row">
            <span>Zarrachalar va effektlar</span>
            <select data-skey="graphics.effectsQuality">
              <option value="LOW" ${g.effectsQuality === 'LOW' ? 'selected' : ''}>PAST</option>
              <option value="MEDIUM" ${g.effectsQuality === 'MEDIUM' ? 'selected' : ''}>O‘RTA</option>
              <option value="HIGH" ${g.effectsQuality === 'HIGH' ? 'selected' : ''}>YUQORI</option>
              <option value="ULTRA" ${g.effectsQuality === 'ULTRA' ? 'selected' : ''}>ULTRA</option>
            </select>
          </label>
          <label class="s-row">
            <span>Ko‘rinish masofasi (Draw Distance)</span>
            <select data-skey="graphics.viewDistance">
              <option value="NEAR" ${g.viewDistance === 'NEAR' ? 'selected' : ''}>YAQIN</option>
              <option value="MEDIUM" ${g.viewDistance === 'MEDIUM' ? 'selected' : ''}>O‘RTA</option>
              <option value="FAR" ${g.viewDistance === 'FAR' ? 'selected' : ''}>UZOQ</option>
              <option value="ULTRA" ${g.viewDistance === 'ULTRA' ? 'selected' : ''}>MAKSIMAL</option>
            </select>
          </label>
          <label class="s-row">
            <span>FPS chegarasi</span>
            <select data-skey="graphics.fpsLimit" data-num="1">
              <option value="0" ${Number(g.fpsLimit) === 0 ? 'selected' : ''}>CHEKLANMAGAN</option>
              <option value="30" ${Number(g.fpsLimit) === 30 ? 'selected' : ''}>30 FPS</option>
              <option value="60" ${Number(g.fpsLimit) === 60 ? 'selected' : ''}>60 FPS</option>
              <option value="120" ${Number(g.fpsLimit) === 120 ? 'selected' : ''}>120 FPS</option>
            </select>
          </label>
          <label class="s-row">
            <span>Ambient Occlusion</span>
            <input type="checkbox" ${g.ambientOcclusion ? 'checked' : ''} data-skey="graphics.ambientOcclusion" data-bool="1" />
          </label>
          <label class="s-row">
            <span>Bloom (Yorug‘lik nurlanishi)</span>
            <input type="checkbox" ${g.bloom ? 'checked' : ''} data-skey="graphics.bloom" data-bool="1" />
          </label>
          <label class="s-row">
            <span>To‘liq ekran rejimi</span>
            <button class="tac-btn small" data-action="toggle-fullscreen">TO‘LIQ EKRAN [F11]</button>
          </label>
        </div>
      `;
    }

    if (this.settingsTab === 'gameplay') {
      const gp = s.gameplay;
      return `
        <div class="scc-section-head">
          <h3>O‘YIN JARAYONI VA TAKTIK INTERFEYS</h3>
          <span>Ko‘rish burchagi, qiyinchilik, nishon va kinematik sahnalar</span>
        </div>
        <div class="settings-grid">
          <label class="s-row">
            <span>Qiyinchilik darajasi</span>
            <select data-skey="gameplay.difficulty">
              <option value="EASY" ${gp.difficulty === 'EASY' ? 'selected' : ''}>OSON</option>
              <option value="NORMAL" ${gp.difficulty === 'NORMAL' ? 'selected' : ''}>O‘RTA</option>
              <option value="HARD" ${gp.difficulty === 'HARD' ? 'selected' : ''}>QIYIN</option>
              <option value="VETERAN" ${gp.difficulty === 'VETERAN' ? 'selected' : ''}>VETERAN</option>
            </select>
          </label>
          <label class="s-row">
            <span>Ko‘rish burchagi (FOV): <b id="lbl-fov">${gp.fov ?? 75}°</b></span>
            <input type="range" min="65" max="100" step="1" value="${gp.fov ?? 75}" data-skey="gameplay.fov" data-num="1" />
          </label>
          <label class="s-row">
            <span>Kamera silkinishi: <b id="lbl-shake">${Math.round((gp.cameraShake ?? 1) * 100)}%</b></span>
            <input type="range" min="0" max="1.5" step="0.1" value="${gp.cameraShake ?? 1}" data-skey="gameplay.cameraShake" data-num="1" />
          </label>
          <label class="s-row">
            <span>Nishon (Crosshair) uslubi</span>
            <select data-skey="gameplay.crosshairStyle">
              <option value="DYNAMIC" ${gp.crosshairStyle === 'DYNAMIC' ? 'selected' : ''}>DINAMIK</option>
              <option value="STATIC" ${gp.crosshairStyle === 'STATIC' ? 'selected' : ''}>STATIK</option>
              <option value="DOT" ${gp.crosshairStyle === 'DOT' ? 'selected' : ''}>MARKAZIY NUQTA</option>
              <option value="OFF" ${gp.crosshairStyle === 'OFF' ? 'selected' : ''}>O‘CHIRILGAN</option>
            </select>
          </label>
          <label class="s-row">
            <span>O‘zbekcha subtitrlar</span>
            <input type="checkbox" ${gp.subtitles !== false ? 'checked' : ''} data-skey="gameplay.subtitles" data-bool="1" />
          </label>
          <label class="s-row">
            <span>HUD ko‘rinishi</span>
            <input type="checkbox" ${gp.hudVisibility !== false ? 'checked' : ''} data-skey="gameplay.hudVisibility" data-bool="1" />
          </label>
          <label class="s-row">
            <span>Kinematik sahnalarni o‘tkazib yuborish [SPACE]</span>
            <input type="checkbox" ${gp.cinematicSkip !== false ? 'checked' : ''} data-skey="gameplay.cinematicSkip" data-bool="1" />
          </label>
          <label class="s-row">
            <span>Hitmarker ko‘rsatkichi</span>
            <input type="checkbox" ${gp.hitmarker !== false ? 'checked' : ''} data-skey="gameplay.hitmarker" data-bool="1" />
          </label>
        </div>
      `;
    }

    if (this.settingsTab === 'audio') {
      const a = s.audio;
      const pct = (v, def = 0.8) => Math.round((v ?? def) * 100);
      return `
        <div class="scc-section-head">
          <h3>AUDIO VA 7 KANALLI OVOZ MIKSHERI</h3>
          <span>Har bir kanal alohida WebAudio kuchaytirgichiga ulangan</span>
        </div>
        <div class="settings-grid">
          <label class="s-row s-row-accent">
            <span>Umumiy ovoz (Master): <b id="lbl-am">${pct(a.masterVolume, 0.82)}%</b></span>
            <input type="range" min="0" max="1" step="0.05" value="${a.masterVolume ?? 0.82}" data-skey="audio.masterVolume" data-num="1" />
          </label>
          <label class="s-row">
            <span>Musiqa: <b id="lbl-amu">${pct(a.musicVolume, 0.55)}%</b></span>
            <input type="range" min="0" max="1" step="0.05" value="${a.musicVolume ?? 0.55}" data-skey="audio.musicVolume" data-num="1" />
          </label>
          <label class="s-row">
            <span>Dialoglar: <b id="lbl-av">${pct(a.voiceVolume, 0.95)}%</b></span>
            <input type="range" min="0" max="1" step="0.05" value="${a.voiceVolume ?? 0.95}" data-skey="audio.voiceVolume" data-num="1" />
          </label>
          <label class="s-row">
            <span>Qurollar va effektlar: <b id="lbl-aw">${pct(a.weaponVolume, 0.90)}%</b></span>
            <input type="range" min="0" max="1" step="0.05" value="${a.weaponVolume ?? 0.90}" data-skey="audio.weaponVolume" data-num="1" />
          </label>
          <label class="s-row">
            <span>Texnikalar va vertolyotlar: <b id="lbl-aveh">${pct(a.vehicleVolume, 0.85)}%</b></span>
            <input type="range" min="0" max="1" step="0.05" value="${a.vehicleVolume ?? 0.85}" data-skey="audio.vehicleVolume" data-num="1" />
          </label>
          <label class="s-row">
            <span>Atrof-muhit ovozlari: <b id="lbl-aa">${pct(a.envVolume, 0.75)}%</b></span>
            <input type="range" min="0" max="1" step="0.05" value="${a.envVolume ?? 0.75}" data-skey="audio.envVolume" data-num="1" />
          </label>
          <label class="s-row">
            <span>Ratsiya aloqasi: <b id="lbl-arad">${pct(a.radioVolume, 0.92)}%</b></span>
            <input type="range" min="0" max="1" step="0.05" value="${a.radioVolume ?? 0.92}" data-skey="audio.radioVolume" data-num="1" />
          </label>
        </div>
      `;
    }

    if (this.settingsTab === 'controls') {
      const kb = s.controls;
      const gp = s.gameplay;
      // Ziddiyatli (bir xil klavishga ulangan) tugmalarni aniqlash
      const codeCounts = {};
      for (const [k] of KEYBIND_LABELS) {
        const c = kb[k];
        if (c) codeCounts[c] = (codeCounts[c] || 0) + 1;
      }
      const conflictCount = Object.values(codeCounts).filter((n) => n > 1).length;

      return `
        <div class="scc-section-head">
          <h3>SICHQONCHA VA KLAVIATURA BOSHQARUVI</h3>
          <span>${conflictCount > 0 ? `<b class="kb-conflict-banner">⚠ ${conflictCount} TA KLAVISH ZIDDIYATI ANIQLANDI</b>` : 'Tugmani bosing va yangi klavishni kiriting'}</span>
        </div>
        <div class="settings-grid" style="margin-bottom:14px;">
          <label class="s-row">
            <span>Sichqoncha sezgirligi: <b id="lbl-sens">${(gp.mouseSensitivity ?? 1).toFixed(2)}</b></span>
            <input type="range" min="0.25" max="2.5" step="0.05" value="${gp.mouseSensitivity ?? 1}" data-skey="gameplay.mouseSensitivity" data-num="1" />
          </label>
          <label class="s-row">
            <span>ADS nishon sezgirligi: <b id="lbl-ads">${(gp.adsSensitivity ?? 0.65).toFixed(2)}</b></span>
            <input type="range" min="0.25" max="1.25" step="0.05" value="${gp.adsSensitivity ?? 0.65}" data-skey="gameplay.adsSensitivity" data-num="1" />
          </label>
          <label class="s-row">
            <span>Sichqoncha Y o‘qini teskari qilish</span>
            <input type="checkbox" ${gp.invertY ? 'checked' : ''} data-skey="gameplay.invertY" data-bool="1" />
          </label>
        </div>
        <div class="keybind-list">
          ${KEYBIND_LABELS.map(([key, label]) => {
            const code = kb[key];
            const isConflict = code && codeCounts[code] > 1;
            return `
              <div class="kb-row ${isConflict ? 'conflict' : ''}">
                <span>${label} ${isConflict ? '<em class="kb-conflict-tag">⚠ ZIDDIYAT</em>' : ''}</span>
                <button class="kb-btn ${this.rebindingAction === key ? 'listening' : ''} ${isConflict ? 'conflict' : ''}" data-rebind="${key}">
                  ${this.rebindingAction === key ? 'TUGMANI BOSING...' : formatKeyCode(code)}
                </button>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }

    const other = s.other || { fpsCounter: false, reducedMotion: false };
    return `
      <div class="scc-section-head">
        <h3>TIZIM VA QULAYLIK SOZLAMALARI</h3>
        <span>Ekran, telemetriya va animatsiya boshqaruvi</span>
      </div>
      <div class="settings-grid">
        <label class="s-row">
          <span>To‘liq ekran rejimi</span>
          <button class="tac-btn small" data-action="toggle-fullscreen">TO‘LIQ EKRAN [F11]</button>
        </label>
        <label class="s-row">
          <span>O‘yin ichida FPS ko‘rsatkichi</span>
          <input type="checkbox" ${other.fpsCounter ? 'checked' : ''} data-skey="other.fpsCounter" data-bool="1" />
        </label>
        <label class="s-row">
          <span>Kamaytirilgan animatsiya (Reduced Motion)</span>
          <input type="checkbox" ${other.reducedMotion ? 'checked' : ''} data-skey="other.reducedMotion" data-bool="1" />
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
  // 4B. PREMIUM ARMORY — OPER 707 YER OSTI QUROL USTAXONASI
  // =====================================================================
  showGunsmithMenu(returnTo = 'MAIN') {
    this.clearTimers();
    this.activeView = 'GUNSMITH';
    this.gunsmithReturnTo = returnTo;
    if (!this.gunsmithWeaponId) {
      this.gunsmithWeaponId = gunsmith.state.primarySlot || 'ak74';
    }
    this.gunsmithClassId = 'all';
    const meta = gunsmith.getWeaponMeta(this.gunsmithWeaponId);
    if (!meta.allowedCats.includes(this.gunsmithCatId)) {
      this.gunsmithCatId = meta.allowedCats[0] || 'camo';
    }

    this.callbacks.onOpenGunsmith?.(this.gunsmithWeaponId, this.gunsmithLeftTab === 'mods' ? this.gunsmithCatId : null);

    this.root.innerHTML = `
      <div class="screen gunsmith-screen armory-screen anim-enter" data-sheet="catalog">
        <div class="gs-vignette"></div>

        <header class="armory-top-bar">
          <div class="armory-brand-block">
            <span class="armory-kicker">OPER 707 / QUROL KATALOGI</span>
            <h2 class="armory-main-title">QUROL USTAXONASI</h2>
          </div>

          <div id="gs-loadout-summary" class="gs-loadout-summary"></div>

          <button class="tac-btn ghost small" data-action="gs-close">‹ ORQAGA [ESC]</button>
        </header>

        <div class="armory-workspace">
          <aside id="gs-left-panel" class="armory-panel armory-left"></aside>

          <div id="gs-stage" class="armory-center-stage">
            <header class="inspection-heading">
              <span id="gs-stage-caliber"></span>
              <h3 id="gs-stage-title"></h3>
            </header>
            <button class="inspection-toggle" data-action="gs-inspect" aria-pressed="false">Keng ko‘rish</button>
            <div class="inspection-controls">
              <button data-action="gs-zoom-out" aria-label="Uzoqlashtirish">−</button>
              <button data-action="gs-reset-cam" aria-label="Boshlang‘ich rakurs">↺</button>
              <button data-action="gs-zoom-in" aria-label="Yaqinlashtirish">+</button>
            </div>
          </div>
          <nav class="armory-sheet-switch" aria-label="Ustaxona panellari">
            <button data-sheet-view="catalog" aria-pressed="true">Tanlash</button>
            <button data-sheet-view="specs" aria-pressed="false">Xususiyatlar</button>
          </nav>

          <aside id="gs-right-panel" class="armory-panel armory-right"></aside>
        </div>

        <footer id="gs-bottom-dock" class="armory-bottom-dock"></footer>
      </div>
    `;

    this._refreshGunsmithDOM();
    this._bindGunsmithStageControls();
    this._bindMenuKeyboard(0, 'SUBPAGE');

    this._spaceHandler = (e) => {
      if (this.activeView !== 'GUNSMITH') return;
      if (e.code === 'Space' && !e.target.closest?.('button, input, select')) {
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

    const syncLayout = () => this.callbacks.onGunsmithStageLayout?.(stage.getBoundingClientRect());
    const observer = new ResizeObserver(syncLayout);
    observer.observe(stage);
    window.addEventListener('resize', syncLayout);
    syncLayout();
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

    stage.addEventListener('pointercancel', onUp);
    stage.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('wheel', onWheel, { passive: false });

    this._wheelHandler = onWheel;
    this._dragCleanup = () => {
      observer.disconnect();
      window.removeEventListener('resize', syncLayout);
      stage.removeEventListener('pointercancel', onUp);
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
    const stageTitle = this.root.querySelector('#gs-stage-title');
    if (stageTitle) stageTitle.textContent = meta.name;
    this.root.querySelector('#gs-stage-caliber').textContent = meta.role + ' · ' + meta.caliber;
    const { base, final } = gunsmith.computeWeaponStats(wId);
    const pSlot = gunsmith.state.primarySlot;
    const sSlot = gunsmith.state.secondarySlot;
    const pMeta = gunsmith.getWeaponMeta(pSlot);
    const sMeta = gunsmith.getWeaponMeta(sSlot);
    const isSlot1 = pSlot === wId;
    const isSlot2 = sSlot === wId;

    const sumEl = this.root.querySelector('#gs-loadout-summary');
    if (sumEl) {
      sumEl.innerHTML = `
        <div class="gs-slot-pill"><span>[1] ASOSIY:</span> <b>${pMeta.name}</b></div>
        <div class="gs-slot-pill"><span>[2] QO‘SHIMCHA:</span> <b>${sMeta.name}</b></div>
      `;
    }

    const leftEl = this.root.querySelector('#gs-left-panel');
    if (leftEl) {
      const modeTabs = `
        <div class="armory-mode-switch">
          <button class="armory-mode-btn ${this.gunsmithLeftTab === 'catalog' ? 'active' : ''}" data-gs-left-tab="catalog">QUROL KATALOGI</button>
          <button class="armory-mode-btn ${this.gunsmithLeftTab === 'mods' ? 'active' : ''}" data-gs-left-tab="mods">MODIFIKATSIYA</button>
        </div>
      `;

      if (this.gunsmithLeftTab === 'catalog') {
        const classWeapons = this.gunsmithClassId === 'all'
          ? GUNSMITH_WEAPONS
          : GUNSMITH_WEAPONS.filter((w) => (WEAPON_CLASS_MAP[w.id] || 'assault') === this.gunsmithClassId);
        leftEl.innerHTML = `
          ${modeTabs}
          <div class="armory-class-grid">
            <button class="armory-class-btn ${this.gunsmithClassId === 'all' ? 'active' : ''}" data-gs-class="all">
              BARCHASI
            </button>
            ${WEAPON_CLASSES.map((c) => `
              <button class="armory-class-btn ${c.id === this.gunsmithClassId ? 'active' : ''}" data-gs-class="${c.id}">
                ${c.short}
              </button>
            `).join('')}
          </div>
          <div class="armory-weapon-list">
            ${classWeapons.map((w) => {
              const isAct = w.id === wId;
              const slotBadge = w.id === pSlot ? '1-ASOSIY' : (w.id === sSlot ? '2-QO‘SHIMCHA' : '');
              const modCount = Object.entries(gunsmith.getConfig(w.id)).filter(([k, v]) => {
                const defVal = { optic: 'iron', muzzle: 'standard', underbarrel: 'none', mag: 'std_mag', camo: 'factory' }[k];
                return v && v !== defVal;
              }).length;
              return `
                <button class="armory-wep-card ${isAct ? 'active' : ''}" data-gs-weapon="${w.id}">
                  <div class="aw-head">
                    <span class="aw-name">${w.name}</span>
                    <span class="aw-badges">
                      ${slotBadge ? `<span class="aw-slot">${slotBadge}</span>` : modCount > 0 ? `<span class="gwt-mods">+${modCount}</span>` : ''}
                    </span>
                  </div>
                  <div class="aw-foot">
                    <span>${w.caliber}</span>
                  </div>
                </button>
              `;
            }).join('')}
          </div>
        `;
      } else {
        const availCats = GUNSMITH_CATEGORIES.filter((c) => meta.allowedCats.includes(c.id));
        const options = gunsmith.getOptionsForWeapon(wId, this.gunsmithCatId);
        const selectedOptId = cfg[this.gunsmithCatId];

        leftEl.innerHTML = `
          ${modeTabs}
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
              const iconHtml = opt.swatch
                ? `<span class="gs-camo-swatch" style="background: linear-gradient(135deg, ${opt.swatch[0]} 50%, ${opt.swatch[1]} 50%)"></span>`
                : `<span class="armory-att-icon">${getAttachmentIconSVG(this.gunsmithCatId, opt.id)}</span>`;
              return `
                <button class="gs-opt-card ${equipped ? 'equipped' : ''}" data-gs-opt="${opt.id}">
                  <div class="goc-head">
                    <div class="goc-title-wrap">
                      ${iconHtml}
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
      const magDiff = final.mag - base.mag;

      rightEl.innerHTML = `
        <div class="gs-spec-header">
          <div class="gsh-role">${meta.role} · ${meta.caliber}</div>
          <h3 class="gsh-title">XUSUSIYATLAR</h3>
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
          ${GUNSMITH_CATEGORIES.filter(cat => meta.allowedCats.includes(cat.id)).map(cat => `
            <button class="installed-module" data-gs-cat="${cat.id}">
              <span>${cat.label}</span><strong>${findOptName(cat.id)}</strong><i aria-hidden="true">›</i>
            </button>`).join('')}

        </div>
      `;
    }

    const dockEl = this.root.querySelector('#gs-bottom-dock');
    if (dockEl) {
      dockEl.innerHTML = `
        <div class="armory-dock-group">
          <button class="gs-tool-btn fire" data-action="gs-fire">OTIB KO‘RISH [SPACE]</button>
          <button class="gs-tool-btn" data-action="gs-spin">↻ 360° AYLANTIRISH</button>

          <button class="gs-tool-btn" data-action="gs-reset-weapon">↺ ZAVOD HOLATI</button>
        </div>
        <div class="armory-dock-group">
          <button class="tac-btn small ${isSlot1 ? 'primary' : ''}" data-action="gs-slot-1">
            ${isSlot1 ? '✓ [1] ASOSIY QUROL' : '[1] ASOSIY QILISH'}
          </button>
          <button class="tac-btn small ${isSlot2 ? 'primary' : ''}" data-action="gs-slot-2">
            ${isSlot2 ? '✓ [2] QO‘SHIMCHA QUROL' : '[2] QO‘SHIMCHA QILISH'}
          </button>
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
   * O'yinchi halok bo'lganda qonli sahna paydo bo'ladi, hech qanday sanoq ko'rinmaydi,
   * WALERON nomi va logotipi chiqadi va 3 soniyadan so'ng aynan o'lgan joyidan davom etadi!
   */
  showDeathScreen() {
    this.clearTimers();
    this.activeView = 'DEAD';

    this.root.innerHTML = `
      <div class="screen death-blood-screen">
        <div class="death-blood-vignette" aria-hidden="true"></div>
        <svg class="death-blood-splatter" viewBox="0 0 1920 1080" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <radialGradient id="dbSpl1" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#991b1b" stop-opacity="0.92"/>
              <stop offset="65%" stop-color="#7f1d1d" stop-opacity="0.55"/>
              <stop offset="100%" stop-color="#450a0a" stop-opacity="0"/>
            </radialGradient>
            <radialGradient id="dbSpl2" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#b91c1c" stop-opacity="0.88"/>
              <stop offset="70%" stop-color="#450a0a" stop-opacity="0.4"/>
              <stop offset="100%" stop-color="#220404" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <ellipse cx="140" cy="120" rx="260" ry="180" fill="url(#dbSpl1)"/>
          <ellipse cx="1790" cy="150" rx="290" ry="210" fill="url(#dbSpl1)"/>
          <ellipse cx="190" cy="950" rx="340" ry="220" fill="url(#dbSpl2)"/>
          <ellipse cx="1720" cy="940" rx="360" ry="240" fill="url(#dbSpl2)"/>
          <circle cx="320" cy="240" r="36" fill="#7f1d1d" opacity="0.65"/>
          <circle cx="375" cy="275" r="14" fill="#991b1b" opacity="0.72"/>
          <circle cx="1540" cy="260" r="44" fill="#7f1d1d" opacity="0.62"/>
          <circle cx="1480" cy="310" r="18" fill="#b91c1c" opacity="0.68"/>
          <circle cx="440" cy="840" r="28" fill="#7f1d1d" opacity="0.58"/>
          <circle cx="1490" cy="810" r="34" fill="#991b1b" opacity="0.6"/>
          <path d="M210 0 L226 0 L222 195 C220 220 212 220 210 195 Z" fill="#7f1d1d" opacity="0.75"/>
          <path d="M510 0 L520 0 L517 130 C516 146 511 146 510 130 Z" fill="#991b1b" opacity="0.62"/>
          <path d="M1360 0 L1374 0 L1371 175 C1369 198 1362 198 1360 175 Z" fill="#7f1d1d" opacity="0.7"/>
          <path d="M1685 0 L1702 0 L1698 235 C1695 262 1688 262 1685 235 Z" fill="#991b1b" opacity="0.76"/>
        </svg>
        <div class="death-blood-darken" aria-hidden="true"></div>

        <div class="death-waleron-logo-wrap" id="death-waleron-logo">
          <svg class="death-waleron-emblem" viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <path d="M32 4 L57 13 V33 C57 47 45 56 32 61 C19 56 7 47 7 33 V13 Z" stroke="#dc2626" stroke-width="3.2" fill="rgba(10,12,16,0.92)"/>
            <path d="M32 10 L51 17 V32 C51 43 41 50 32 55 C23 50 13 43 13 32 V17 Z" stroke="rgba(255,255,255,0.22)" stroke-width="1.3" fill="none"/>
            <path d="M19 22 L25.5 41 L32 27.5 L38.5 41 L45 22" stroke="#f8fafc" stroke-width="3.8" stroke-linecap="square" stroke-linejoin="miter"/>
          </svg>
          <div class="death-waleron-wordmark">WALER<em class="w-red-o">O</em>N</div>
          <div class="death-waleron-rule"></div>
        </div>
      </div>
    `;

    this._timers.push(setTimeout(() => {
      sound.logoImpact?.();
      const logoEl = this.root.querySelector('#death-waleron-logo');
      if (logoEl) logoEl.classList.add('visible');
    }, 680));

    this._timers.push(setTimeout(() => {
      this.clearTimers();
      if (this.callbacks.onRespawnAtDeathSpot) {
        this.callbacks.onRespawnAtDeathSpot();
      } else {
        this.callbacks.onContinueCheckpoint?.();
      }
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

    sound.stopMemorialElegy?.();
    sound.playWaleronTheme?.({
      loop: false,
      fadeInSec: 1.6,
    });

    this.root.innerHTML = `
      <div class="screen memorial-screen" style="background:#000000;position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:32px;z-index:95;overflow:hidden;">
        <canvas id="memorial-ember-canvas" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0.88;"></canvas>
        <div id="mem-aura" style="position:absolute;width:min(900px,94vw);height:360px;border-radius:50%;background:radial-gradient(circle, rgba(220,38,38,0.22) 0%, rgba(180,83,9,0.08) 45%, rgba(0,0,0,0) 74%);opacity:0;transition:opacity 4.2s ease;pointer-events:none;"></div>

        <div style="position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;max-width:880px;">
          <svg id="mem-emblem" width="84" height="84" viewBox="0 0 64 64" fill="none" aria-hidden="true"
               style="opacity:0;transform:scale(0.88) translateY(10px);filter:blur(10px) drop-shadow(0 0 28px rgba(220,38,38,0.52));transition:opacity 3.6s cubic-bezier(0.16,1,0.3,1), transform 4.2s cubic-bezier(0.16,1,0.3,1), filter 3.6s ease;margin-bottom:14px;">
            <polygon points="32,3 59,15 54,45 32,61 10,45 5,15" stroke="#dc2626" stroke-width="2.6" fill="rgba(8,10,15,0.92)"/>
            <polygon points="32,11 50,19 46,41 32,52 18,41 14,19" stroke="rgba(255,255,255,0.24)" stroke-width="1.2" fill="none"/>
            <path d="M19 23 L25 41 L32 29 L39 41 L45 23" stroke="#f8fafc" stroke-width="3.8" stroke-linecap="square" stroke-linejoin="miter"/>
            <rect x="27" y="45" width="10" height="3" fill="#dc2626"/>
          </svg>

          <h1 id="mem-wordmark"
              style="font-size:clamp(52px,8vw,102px);font-weight:900;letter-spacing:0.58em;margin:0 0 0 0.58em;color:#f8fafc;opacity:0;transform:scale(0.93);filter:blur(14px);text-shadow:0 10px 48px rgba(0,0,0,0.98), 0 0 44px rgba(220,38,38,0.40);transition:opacity 4.8s cubic-bezier(0.16,1,0.3,1), letter-spacing 5.6s cubic-bezier(0.16,1,0.3,1), margin-left 5.6s cubic-bezier(0.16,1,0.3,1), transform 5.6s cubic-bezier(0.16,1,0.3,1), filter 4.4s ease;">
            WALER<span style="color:#ef4444;">O</span>N
          </h1>

          <div id="mem-divider"
               style="width:0px;height:2px;opacity:0;margin:18px auto 22px;background:linear-gradient(90deg,transparent,rgba(248,113,113,0.95),#dc2626,rgba(248,113,113,0.95),transparent);box-shadow:0 0 18px rgba(220,38,38,0.75);transition:width 3.4s cubic-bezier(0.22,1,0.36,1), opacity 2.6s ease;"></div>

          <div id="mem-motto"
               style="font-size:clamp(24px,3.4vw,38px);font-weight:700;letter-spacing:0.16em;color:#f8fafc;opacity:0;transform:translateY(14px);filter:blur(6px);text-shadow:0 4px 28px rgba(0,0,0,0.95), 0 0 24px rgba(220,38,38,0.28);transition:opacity 3.6s cubic-bezier(0.16,1,0.3,1), transform 3.6s cubic-bezier(0.16,1,0.3,1), filter 3.2s ease;">
            Qahramonlar unutilmaydi.
          </div>

          <div id="mem-dedication"
               style="margin-top:16px;font-size:13px;letter-spacing:0.24em;color:#cbd5e1;opacity:0;transform:translateY(10px);transition:opacity 3.0s ease, transform 3.0s ease;">
            SIROJ PO‘LATOV · TARPEDA · KAPITAN ALI · MAYOR AKROM · SARIOSIYO 2000
          </div>

          <div id="mem-stats"
               style="margin-top:12px;font-size:12px;letter-spacing:0.20em;color:#94a3b8;opacity:0;transition:opacity 2.6s ease;">
            KAMPANIYA YAKUNLANDI · ${formatTime(timeSec)} · ${kills} ZARARSIZLANTIRILDI
          </div>

          <div id="mem-actions" class="memorial-actions" style="margin-top:28px;opacity:0;transform:translateY(8px);transition:opacity 2.2s ease, transform 2.2s ease;">
            <button class="tac-btn primary" data-action="menu">ASOSIY MENYU</button>
          </div>
        </div>
      </div>
    `;

    this._startCinemaEmberCanvas(this.root.querySelector('#memorial-ember-canvas'));

    // 1) Qora fondan asta-sekin WALERON so'zi va timsoli suzib chiqadi:
    this._timers.push(setTimeout(() => {
      const aura = this.root.querySelector('#mem-aura');
      const emb = this.root.querySelector('#mem-emblem');
      const word = this.root.querySelector('#mem-wordmark');
      if (aura) aura.style.opacity = '1';
      if (emb) {
        emb.style.opacity = '1';
        emb.style.transform = 'scale(1) translateY(0)';
        emb.style.filter = 'blur(0px) drop-shadow(0 0 28px rgba(220,38,38,0.52))';
      }
      if (word) {
        word.style.opacity = '1';
        word.style.letterSpacing = '0.34em';
        word.style.marginLeft = '0.34em';
        word.style.transform = 'scale(1)';
        word.style.filter = 'blur(0px)';
      }
    }, 1500));

    // 2) Qizil kino nuri chizig'i kengayadi:
    this._timers.push(setTimeout(() => {
      const div = this.root.querySelector('#mem-divider');
      if (div) {
        div.style.width = '320px';
        div.style.opacity = '1';
      }
    }, 4800));

    // 3) WALERON tagida "Qahramonlar unutilmaydi." asta-sekin paydo bo'ladi:
    this._timers.push(setTimeout(() => {
      const motto = this.root.querySelector('#mem-motto');
      sound.playVoiceFile?.('memorial_motto');
      if (motto) {
        motto.style.opacity = '1';
        motto.style.transform = 'translateY(0)';
        motto.style.filter = 'blur(0px)';
      }
    }, 6400));

    // 4) Xotira bag'ishlovi va yakuniy tugma sokin chiqadi:
    this._timers.push(setTimeout(() => {
      const ded = this.root.querySelector('#mem-dedication');
      const st = this.root.querySelector('#mem-stats');
      if (ded) {
        ded.style.opacity = '0.88';
        ded.style.transform = 'translateY(0)';
      }
      if (st) st.style.opacity = '0.72';
    }, 9800));

    this._timers.push(setTimeout(() => {
      const act = this.root.querySelector('#mem-actions');
      if (act) {
        act.style.opacity = '1';
        act.style.transform = 'translateY(0)';
      }
    }, 12600));
  }

  /**
   * OXIRGI BOB YAKUNI — MUALLIFNING SHAXSIY XAYRLASHUV SAHNASI
   * Qora ekran (~1s) → 0.5s jimlik → WALERON asl logotipi → xatboshilar ketma-ket → ZS GAMES → "Asosiy menyuga qaytish"
   */
  showChapterLoading(title) {
    this.hideAll();
    this.activeView = 'CHAPTER_LOADING';
    this.root.innerHTML = `<section class="screen chapter-loading">
      <div><span>KEYINGI BOB</span><h2></h2><progress max="100" value="0" aria-label="Yuklanmoqda"></progress>
      <output>0%</output></div></section>`;
    this.root.querySelector('h2').textContent = title;
    const bar = this.root.querySelector('progress');
    const label = this.root.querySelector('output');
    return (percent) => {
      bar.value = percent;
      label.textContent = percent + '%';
    };
  }

  showAuthorFarewellScene({ reducedMotion = false, onBlackoutComplete = null } = {}) {
    if (this.activeView === 'FAREWELL') return;
    this.clearTimers();
    this.activeView = 'FAREWELL';

    const instant =
      !!reducedMotion ||
      (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) ||
      document.body?.classList?.contains('reduced-motion');

    this.root.innerHTML = `
      <section class="screen author-farewell-screen ${instant ? 'is-instant is-blackout' : ''}"
               id="author-farewell-screen"
               role="dialog"
               aria-modal="true"
               aria-label="WALERON yakuniy xati">
        <div class="author-farewell-scroll">
          <div class="author-farewell-stage ${instant ? 'show-logo has-letter' : ''}" id="af-stage">
            <div class="author-farewell-logo" id="af-logo">
              <svg class="author-farewell-emblem" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                <path d="M32 4 L57 13 V33 C57 47 45 56 32 61 C19 56 7 47 7 33 V13 Z" stroke="#ef4444" stroke-width="3.2" fill="rgba(10,13,19,0.92)"/>
                <path d="M32 10 L51 17 V32 C51 43 41 50 32 55 C23 50 13 43 13 32 V17 Z" stroke="rgba(255,255,255,0.25)" stroke-width="1.3" fill="none"/>
                <path d="M19 22 L25.5 41 L32 27.5 L38.5 41 L45 22" stroke="#f8fafc" stroke-width="3.8" stroke-linecap="square" stroke-linejoin="miter"/>
              </svg>
              <span class="author-farewell-wordmark">WALER<em class="w-red-o">O</em>N</span>
            </div>

            <article class="author-farewell-letter" id="af-letter">
              <p class="af-line af-greeting ${instant ? 'is-visible' : ''}" data-af-step="1">Assalomu Alaykum</p>

              <p class="af-line ${instant ? 'is-visible' : ''}" data-af-step="2">
                mening WALERON o'yinimni o'ynaganiz uchun raxmat.<br />
                men bu o'yin uchun unversitetni tashladim.
              </p>

              <p class="af-line ${instant ? 'is-visible' : ''}" data-af-step="3">
                men hayotda yutqazgan bo'lsam ham<br />
                o'yinda yutdim deb o'ylayman.
              </p>

              <p class="af-line ${instant ? 'is-visible' : ''}" data-af-step="4">
                raxmat hammaga<br />
                raxmat
              </p>

              <p class="af-line af-signature ${instant ? 'is-visible' : ''}" data-af-step="5">ZS GAMES</p>
            </article>

            <div class="author-farewell-actions ${instant ? 'is-visible' : ''}" id="af-actions">
              <button class="author-farewell-return-btn" id="af-return-btn" type="button" data-action="menu" ${instant ? '' : 'disabled'}>
                Asosiy menyuga qaytish
              </button>
            </div>
          </div>
        </div>
      </section>
    `;

    const screenEl = this.root.querySelector('#author-farewell-screen');
    const stageEl = this.root.querySelector('#af-stage');
    const actionsEl = this.root.querySelector('#af-actions');
    const returnBtn = this.root.querySelector('#af-return-btn');

    let canReturn = instant;
    const enableReturn = () => {
      canReturn = true;
      if (actionsEl) actionsEl.classList.add('is-visible');
      if (returnBtn) {
        returnBtn.disabled = false;
        try { returnBtn.focus({ preventScroll: true }); } catch {}
      }
    };

    this._spaceHandler = (e) => {
      if (!canReturn || e.repeat) return;
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape') {
        if (document.activeElement === returnBtn && (e.code === 'Enter' || e.code === 'Space')) {
          return; // Tugmaning o'z native click hodisasi ishlaydi
        }
        e.preventDefault();
        returnBtn?.click();
      }
    };
    window.addEventListener('keydown', this._spaceHandler);

    if (instant) {
      onBlackoutComplete?.();
      enableReturn();
      return;
    }

    // 1) Taxminan 1 soniyada butunlay qoraga o'tish (HUD va 3D sahna birga so'nadi)
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        screenEl?.classList.add('is-blackout');
      });
    });

    this._timers.push(setTimeout(() => {
      onBlackoutComplete?.();
    }, 1000));

    // 2) Qora ekranda 0.5 soniya jimlikdan so'ng (1500ms) WALERON logosi sekin chiqadi
    this._timers.push(setTimeout(() => {
      stageEl?.classList.add('show-logo');
    }, 1500));

    // 3) Logo bir lahza yolg'iz turgach, ostida muallif xati uchun joy ochiladi
    this._timers.push(setTimeout(() => {
      stageEl?.classList.add('has-letter');
    }, 3300));

    // 4) Har bir xatboshi sekin paydo bo'ladi, avvalgi satrlar ekranda qoladi
    const revealSteps = [
      { step: 1, delay: 4200 },
      { step: 2, delay: 6100 },
      { step: 3, delay: 9000 },
      { step: 4, delay: 11800 },
      { step: 5, delay: 14100 }, // ZS GAMES alohida imzo
    ];
    for (const item of revealSteps) {
      this._timers.push(setTimeout(() => {
        const el = this.root.querySelector(`[data-af-step="${item.step}"]`);
        el?.classList.add('is-visible');
      }, item.delay));
    }

    // 5) Imzodan keyin pastda kichik "Asosiy menyuga qaytish" tugmasi chiqadi (avtomatik yopilmaydi)
    this._timers.push(setTimeout(() => {
      enableReturn();
    }, 15700));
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

    const archiveCard = e.target.closest('[data-archive-idx]');
    if (archiveCard) {
      const idx = Number(archiveCard.dataset.archiveIdx);
      const mid = parseMissionId(archiveCard.dataset.missionId);
      if (idx !== this.carouselIndex) {
        this._setCarouselIndex(idx);
      } else if (isMissionUnlocked(mid)) {
        sound.uiClick();
        this.callbacks.onRequestPointerLock?.();
        this.callbacks.onLaunchMission?.(mid);
      }
      return;
    }

    const resumeCpBtn = e.target.closest('[data-resume-cp]');
    if (resumeCpBtn) {
      sound.uiClick();
      const id = parseMissionId(resumeCpBtn.dataset.resumeCp);
      if (!isMissionUnlocked(id)) return;
      this.callbacks.onRequestPointerLock?.();
      if (this.getSavedCheckpointInfo?.(id)) {
        this.callbacks.onResumeSavedCheckpoint?.(id);
      } else {
        this.callbacks.onLaunchMission?.(id);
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

    const sheetButton = e.target.closest('[data-sheet-view]');
    if (sheetButton) {
      const screen = sheetButton.closest('.armory-screen');
      screen.dataset.sheet = sheetButton.dataset.sheetView;
      for (const tab of screen.querySelectorAll('[data-sheet-view]')) tab.setAttribute('aria-pressed', String(tab === sheetButton));
      return;
    }

    const gsLeftTabBtn = e.target.closest('[data-gs-left-tab]');
    if (gsLeftTabBtn) {
      sound.uiClick();
      this.gunsmithLeftTab = gsLeftTabBtn.dataset.gsLeftTab;
      if (this.gunsmithLeftTab === 'mods') {
        this.callbacks.onGunsmithFocusCategory?.(this.gunsmithCatId);
      } else {
        this.callbacks.onGunsmithResetView?.();
      }
      this._refreshGunsmithDOM();
      return;
    }

    const gsClassBtn = e.target.closest('[data-gs-class]');
    if (gsClassBtn) {
      sound.uiClick();
      this.gunsmithClassId = gsClassBtn.dataset.gsClass;
      if (this.gunsmithClassId !== 'all') {
        const firstInClass = GUNSMITH_WEAPONS.find((w) => (WEAPON_CLASS_MAP[w.id] || 'assault') === this.gunsmithClassId);
        if (firstInClass && firstInClass.id !== this.gunsmithWeaponId) {
          this.gunsmithWeaponId = firstInClass.id;
          const meta = gunsmith.getWeaponMeta(firstInClass.id);
          if (!meta.allowedCats.includes(this.gunsmithCatId)) {
            this.gunsmithCatId = meta.allowedCats[0] || 'camo';
          }
          this.callbacks.onGunsmithSelectWeapon?.(firstInClass.id);
        }
      }
      this._refreshGunsmithDOM();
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
        this.callbacks.onGunsmithResetView?.();
        this._refreshGunsmithDOM();
      }
      return;
    }

    const gsCatBtn = e.target.closest('[data-gs-cat]');
    if (gsCatBtn) {
      sound.uiClick();
      const nextCat = gsCatBtn.dataset.gsCat;
      if (nextCat && (nextCat !== this.gunsmithCatId || this.gunsmithLeftTab !== 'mods' || gsCatBtn.matches('.installed-module'))) {
        this.gunsmithLeftTab = 'mods';
        if (gsCatBtn.matches('.installed-module')) this.root.querySelector('[data-sheet-view=catalog]').click();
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
    } else if (act === 'gs-inspect') {
      const expanded = btn.closest('.armory-screen').classList.toggle('inspecting');
      btn.setAttribute('aria-pressed', String(expanded));
      btn.textContent = expanded ? 'Panellarni ochish' : 'Keng ko‘rish';
    } else if (act === 'gs-zoom-in' || act === 'gs-zoom-out') {
      this.callbacks.onGunsmithZoom?.(act === 'gs-zoom-in' ? -1 : 1);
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
      const targetId = sum.continueId || 'oper707_prologue';
      this.callbacks.onRequestPointerLock?.();
      if (this.getSavedCheckpointInfo?.(targetId)) {
        this.callbacks.onResumeSavedCheckpoint?.(targetId);
      } else {
        this.callbacks.onLaunchMission?.(targetId);
      }
    } else if (act === 'new-campaign') {
      if (btn.dataset.confirm !== '1') {
        btn.dataset.confirm = '1';
        btn.textContent = 'TASDIQLASH: YANGI KAMPANIYA?';
        return;
      }
      resetOper707Campaign();
      this.carouselIndex = 0;
      this.callbacks.onRequestPointerLock?.();
      if (this.callbacks.onNewCampaign) {
        this.callbacks.onNewCampaign();
      } else {
        this.callbacks.onLaunchMission?.('oper707_prologue');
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
      sound.applyAudioSettings(settings.current.audio);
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

    if (sec === 'graphics' && (prop === 'preset' || prop === 'qualityPreset')) {
      if (val !== 'CUSTOM') {
        settings.applyPresetToDraft(this.draftSettings, val);
      } else {
        this.draftSettings.graphics.preset = 'CUSTOM';
        this.draftSettings.graphics.qualityPreset = 'CUSTOM';
      }
      this.showSettingsMenu(this.settingsReturnTo);
      return;
    }

    if (!this.draftSettings[sec]) this.draftSettings[sec] = {};
    this.draftSettings[sec][prop] = val;

    if (sec === 'graphics') {
      if (prop === 'bloom') this.draftSettings.graphics.postProcessing = !!val || this.draftSettings.graphics.antiAliasing !== 'OFF';
      const nextPreset = detectMatchingPreset(this.draftSettings.graphics);
      this.draftSettings.graphics.preset = nextPreset;
      this.draftSettings.graphics.qualityPreset = nextPreset;
      const presetSel = this.root.querySelector('#sel-gfx-preset');
      if (presetSel) presetSel.value = nextPreset;
    }

    const lblMap = {
      'graphics.resolutionScale': ['#lbl-res', (v) => `${Math.round(v * 100)}%`],
      'gameplay.mouseSensitivity': ['#lbl-sens', (v) => v.toFixed(2)],
      'gameplay.adsSensitivity': ['#lbl-ads', (v) => v.toFixed(2)],
      'gameplay.fov': ['#lbl-fov', (v) => `${v}°`],
      'gameplay.cameraShake': ['#lbl-shake', (v) => `${Math.round(v * 100)}%`],
      'audio.masterVolume': ['#lbl-am', (v) => `${Math.round(v * 100)}%`],
      'audio.musicVolume': ['#lbl-amu', (v) => `${Math.round(v * 100)}%`],
      'audio.weaponVolume': ['#lbl-aw', (v) => `${Math.round(v * 100)}%`],
      'audio.vehicleVolume': ['#lbl-aveh', (v) => `${Math.round(v * 100)}%`],
      'audio.voiceVolume': ['#lbl-av', (v) => `${Math.round(v * 100)}%`],
      'audio.envVolume': ['#lbl-aa', (v) => `${Math.round(v * 100)}%`],
      'audio.radioVolume': ['#lbl-arad', (v) => `${Math.round(v * 100)}%`],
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
