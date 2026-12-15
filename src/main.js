import { preparePhysics, clearFalls } from './engine/ragdoll.js';
import { LivingWorld } from './env/livingWorld.js';
import { PlayableOperator } from './player/PlayableOperator.js';
import * as THREE from 'three';
import { Renderer } from './engine/renderer.js';
import { ParticleSystem } from './engine/particles.js';
import { CheckpointManager } from './engine/checkpoint.js';
import {
  hasLineOfSight,
  raycastWorld,
  traceBallisticRay,
  getWeaponBallisticPower,
  getWeaponBallistics,
  computeBallisticRicochet,
} from './engine/physics.js';
import { disposeSceneGraph } from './engine/dispose.js';
import { InputManager } from './player/input.js';
import { Player } from './player/player.js';
import { setEnemyFactionTheme, preloadMissionCharacters } from './entities/characterGlbRig.js';
import { spawnBlastScorchMark } from './env/structuresBuilder.js';
import { FirstPersonWeapons } from './weapons/ak74.js';
import { GrenadeSystem } from './weapons/grenade.js';
import { WeaponPickupManager } from './weapons/weaponPickup.js';
import { SquadSystem } from './ai/squad.js';
import { buildCinematicMenuScene } from './level/menuScene.js';
import { buildGunsmithStudioScene } from './level/gunsmithScene.js';
import {
  completeMissionAndUnlockNext,
  markMissionPlayed,
  getMissionMeta,
  normalizeOper707Id,
  getOper707PartNum,
  formatOper707Id,
} from './campaign/missions.js';
import { settings } from './settings/settings.js';
import { sound } from './audio/sound.js';
import { HUD } from './ui/hud.js';
import { UIManager } from './ui/ui.js';
import { ObjectiveGuide } from './ui/objectiveGuide.js';
import { TacticalMap } from './ui/tacticalMap.js';

/**
 * WALERON — Dinamik ES-modul missiya yuklagichlari (Code-Splitting):
 *  - OPER 707 12 qismli kampaniyasi (`oper707_01` .. `oper707_12` + eski `101..112` mosligi)
 *  - Klassik operatsiyalar (`0` .. `5`) 100% saqlangan.
 */
const OPER_LOADERS = [
  () => import('./campaigns/oper707/mission1.js').then((m) => m.Oper707Mission1),
  () => import('./campaigns/oper707/mission2.js').then((m) => m.Oper707Mission2),
  () => import('./campaigns/oper707/mission3.js').then((m) => m.Oper707Mission3),
  () => import('./campaigns/oper707/mission4.js').then((m) => m.Oper707Mission4),
  () => import('./campaigns/oper707/mission5.js').then((m) => m.Oper707Mission5),
  () => import('./campaigns/oper707/mission6.js').then((m) => m.Oper707Mission6),
  () => import('./campaigns/oper707/mission7.js').then((m) => m.Oper707Mission7),
  () => import('./campaigns/oper707/mission8.js').then((m) => m.Oper707Mission8),
  () => import('./campaigns/oper707/mission9.js').then((m) => m.Oper707Mission9),
  () => import('./campaigns/oper707/mission10.js').then((m) => m.Oper707Mission10),
  () => import('./campaigns/oper707/mission11.js').then((m) => m.Oper707Mission11),
  () => import('./campaigns/oper707/mission12.js').then((m) => m.Oper707Mission12),
];

const MISSION_LOADERS = {
  0: () => import('./missions/mission0.js').then((m) => m.Mission0),
  1: () => import('./missions/mission1.js').then((m) => m.Mission1),
  2: () => import('./missions/mission2.js').then((m) => m.Mission2),
  3: () => import('./missions/mission3.js').then((m) => m.Mission3),
  4: () => import('./missions/mission4.js').then((m) => m.Mission4),
  5: () => import('./missions/mission5.js').then((m) => m.Mission5),
  oper707_prologue: () => import('./campaigns/oper707/prologue.js').then((m) => m.Oper707Prologue),
  100: () => import('./campaigns/oper707/prologue.js').then((m) => m.Oper707Prologue),
};
OPER_LOADERS.forEach((fn, idx) => {
  const part = idx + 1;
  MISSION_LOADERS[`oper707_${String(part).padStart(2, '0')}`] = fn;
  MISSION_LOADERS[100 + part] = fn;
});

const canvasContainer = document.getElementById('game-canvas');
const hudRoot = document.getElementById('hud-root');
const uiRoot = document.getElementById('ui-root');

const renderer = new Renderer(canvasContainer);
const input = new InputManager(renderer.canvas);
const hud = new HUD(hudRoot);
const ui = new UIManager(uiRoot);
const objectiveGuide = new ObjectiveGuide(hudRoot);
const tacticalMap = new TacticalMap();
const checkpoints = new CheckpointManager();

window.addEventListener('keydown', (e) => {
  if (state !== 'PLAYING') return;
  if (e.code === settings.current.controls.tacticalMap) {
    e.preventDefault();
    if (!e.repeat) objectiveGuide.showFor(performance.now());
  } else if (e.code === 'KeyM' && !e.repeat) {
    e.preventDefault();
    tacticalMap.setVisible(!tacticalMap.visible);
  }
});
window.addEventListener('blur', () => {
  objectiveGuide.hide();
  tacticalMap.setVisible(false);
});

ui.getSavedCheckpointInfo = (missionId) => {
  const norm = normalizeOper707Id(missionId);
  return checkpoints.getSavedCheckpointMeta(norm) || checkpoints.getSavedCheckpointMeta(missionId);
};

const scene = new THREE.Scene();
let menuBackdrop = buildCinematicMenuScene(scene);
const particles = new ParticleSystem(scene);
const weapons = new FirstPersonWeapons(scene);
weapons.onAmmoAutoSwitch = (nextName) => {
  hud.showToast(`O‘Q TUGADI — ${nextName} QO‘LGA OLINDI!`);
};
weapons.onAllAmmoEmpty = () => {
  // Barcha qurollarda o'q to'liq tugasa: zaxira PL-15 pistoleti beriladi yoki dushmandan qurol olish eslatiladi!
  const hasPistol = weapons.weapons.some((w) => w.id === 'pm');
  if (!hasPistol) {
    weapons.pickupOrSwapWeapon('pm', 14, 14);
    hud.showToast('⚠ O‘Q TUGADI! ZAXIRA PL-15 PISTOLET OLINDI — DUSHMANLARDAN QUROL OLING [E]!');
  } else {
    hud.showToast('⚠ BARCHA O‘QLAR TUGADI — YERDAGI DUSHMAN QUROLINI OLING [E] YOKI PICHOQ [V]!');
  }
};
if (renderer.envMap) {
  scene.environment = renderer.envMap;
  weapons.vmScene.environment = renderer.envMap;
}
const grenades = new GrenadeSystem(scene, particles);
grenades.attachViewModel(weapons);
const classicPickups = new WeaponPickupManager(scene);
const player = new Player(input, weapons, grenades);
const playableOperator = new PlayableOperator(scene);
const squad = new SquadSystem(scene, hud, particles);

const menuCamera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 380);
const gunsmithCamera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.05, 50);
let gunsmithScene = null;
let gunsmithParticles = null;
let gunsmithStudio = null;

function openGunsmithStudio(weaponId, catId) {
  if (!gunsmithScene) {
    gunsmithScene = new THREE.Scene();
    if (renderer.envMap) gunsmithScene.environment = renderer.envMap;
    gunsmithParticles = new ParticleSystem(gunsmithScene);
  }
  if (gunsmithStudio) {
    gunsmithStudio.dispose();
  }
  gunsmithStudio = buildGunsmithStudioScene(gunsmithScene);
  if (weaponId) gunsmithStudio.setWeapon(weaponId);
  if (catId) gunsmithStudio.setCategoryFocus(catId);
}

function closeGunsmithStudio() {
  if (gunsmithStudio) {
    gunsmithStudio.dispose();
    gunsmithStudio = null;
  }
  if (gunsmithParticles) {
    gunsmithParticles.clear();
  }
}

let activeMission = null;
let livingWorld;
let deathTime = 0;
function resetDeathView() {
  if (!deathTime) return;
  deathTime = 0;
  renderer.canvas.style.filter = '';
  sound.applyAudioSettings(settings.current.audio);
}
let currentMissionId = 'oper707_01';
let launchToken = 0;
let state = 'MENU'; // 'MENU' | 'BRIEFING' | 'INTRO' | 'PLAYING' | 'PAUSED' | 'DEAD' | 'VICTORY'
let worldTime = 0;
let barrelHeatTimer = 0;
let barrelSmokeTick = 0;

// Real FPS o'lchagich (faqat Tizim -> FPS Ko'rsatkichi yoqilganda ekranda ko'rinadi)
const fpsBadge = document.createElement('div');
fpsBadge.id = 'gameplay-fps-counter';
fpsBadge.className = 'gameplay-fps-counter hidden';
fpsBadge.textContent = '-- FPS';
document.body.appendChild(fpsBadge);
let _fpsFrames = 0;
let _fpsLastTs = performance.now();

function applyAllSettings(cfg = settings.current) {
  renderer.applyGraphicsSettings(cfg.graphics, scene);
  particles.setEffectsQuality(cfg.graphics.effectsQuality);
  activeMission?.volumetricAtmosphere?.setQuality(cfg.graphics.effectsQuality);
  player.applyGameplaySettings(cfg.gameplay);
  sound.applyAudioSettings(cfg.audio);
  if (hudRoot) {
    hudRoot.classList.toggle('hud-hidden-by-setting', cfg.gameplay?.hudVisibility === false);
  }
  fpsBadge.classList.toggle('hidden', !cfg.other?.fpsCounter);
  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.toggle('reduced-motion', !!cfg.other?.reducedMotion);
  }
}

applyAllSettings(settings.current);
settings.onChange((cfg) => applyAllSettings(cfg));

renderer.onResize = (w, h) => {
  player.resize(w, h);
  menuCamera.aspect = w / h;
  menuCamera.updateProjectionMatrix();
};

function clearActiveMission() {
  resetDeathView();
  clearFalls();
  playableOperator.hide();
  sound.stopBaseSiren();
  sound.stopGeneratorHum();
  sound.stopVehicleEngine();
  classicPickups.clear();
  if (activeMission) {
    livingWorld?.dispose();
    livingWorld = null;
    const oldRoot = activeMission.root;
    activeMission.dispose();
    if (oldRoot) disposeSceneGraph(oldRoot);
    activeMission = null;
  }
  particles.clear();
  grenades.reset(3);
  hud.clearFlash();
  renderer.setNVG(false);
  renderer.setMotionBlurVector(0, 0);
  weapons.setNVG(false);
  hud.setNVG(false);
  hud.setStopwatch(null);
  hud.setWaveCounter(null);
  hud.setInteractPrompt(null);
  hud.setCallsign('BURGUT-1');
  objectiveGuide.hide();
  tacticalMap.setVisible(false);
}

function ensureMenuBackdrop() {
  clearActiveMission();
  renderer.setChapterPalette(0);
  if (!menuBackdrop) {
    menuBackdrop = buildCinematicMenuScene(scene);
    renderer.applyGraphicsSettings(settings.current.graphics, scene);
  }
}

function removeMenuBackdrop() {
  if (menuBackdrop) {
    menuBackdrop.dispose();
    menuBackdrop = null;
  }
}

function handleMissionVictory(result) {
  const isFinalChapter = !!(result?.isOper707Finale || normalizeOper707Id(result?.missionId) === 'oper707_12');
  if (state === 'VICTORY' || state === 'LOADING') {
    return;
  }

  state = 'VICTORY';
  tacticalMap.setVisible(false);
  objectiveGuide.hide();
  input.enabled = false;
  const chapter = getOper707PartNum(result.missionId);
  if (isFinalChapter || chapter === null) input.unlock();
  sound.stopVehicleEngine();
  renderer.setMotionBlurVector(0, 0);

  completeMissionAndUnlockNext(result.missionId, {
    timeSec: result.timeSec,
    kills: player.stats.kills,
  });

  if (!isFinalChapter && chapter !== null) {
    hud.show(false);
    launchMission(formatOper707Id(chapter + 1), { withColdOpen: false, chapterTransition: true })
      .catch((error) => {
        console.error('Chapter load failed', error);
        ui.callbacks.onMainMenu();
        hud.showToast('Bobni yuklab bo‘lmadi. Kampaniyadan qayta tanlang.');
      });
    return;
  }

  if (isFinalChapter) {
    const reducedMotion =
      (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) ||
      document.body?.classList?.contains('reduced-motion');
    const fadeSec = reducedMotion ? 0 : 1.0;
    sound.fadeOutAllForSilence(fadeSec);
    ui.showAuthorFarewellScene({
      reducedMotion,
      onBlackoutComplete: () => {
        hud.show(false);
        sound.restoreMasterVolume();
        sound.playMemorialElegy();
      },
    });
    return;
  }

  hud.show(false);
  ui.showVictoryScreen({
    missionId: result.missionId,
    title: result.title,
    timeSec: result.timeSec,
    shots: player.stats.shots,
    hits: player.stats.hits,
    headshots: player.stats.headshots,
    kills: player.stats.kills,
    extraStatLabel: result.extraStatLabel,
    extraStatValue: result.extraStatValue,
  });
}

async function launchMission(rawMissionId, { fromSavedCheckpoint = false, withColdOpen = true, chapterTransition = false } = {}) {
  const missionId = normalizeOper707Id(rawMissionId);
  const loader = MISSION_LOADERS[missionId];
  if (!loader) return;
  const showOpeningCinema =
    (missionId === 'oper707_prologue' || missionId === 'oper707_01' || missionId === 0 || missionId === 1) &&
    withColdOpen &&
    !fromSavedCheckpoint;

  const myToken = ++launchToken;
  let progress;
  const paint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  if (chapterTransition) {
    state = 'LOADING';
    progress = ui.showChapterLoading(getMissionMeta(missionId)?.title || missionId);
    await paint();
  }
  closeGunsmithStudio();
  sound.init();
  sound.restoreMasterVolume();
  sound.preloadCoreTacticalVoices();
  sound.stopMenuMusic();
  sound.stopMemorialElegy();
  sound.stopWaleronTheme(0.35);
  sound.applyAudioSettings(settings.current.audio);
  if (!showOpeningCinema) markMissionPlayed(missionId);

  currentMissionId = missionId;
  checkpoints.setMissionContext(missionId);
  if (!fromSavedCheckpoint && !showOpeningCinema) {
    checkpoints.clear(true);
  }

  const [MissionCls] = await Promise.all([
    loader().then(module => { progress?.(35); return module; }),
    preloadMissionCharacters(missionId),
    preparePhysics(),
  ]);
  if (myToken !== launchToken) return;

  if (progress) { progress(75); await paint(); }
  removeMenuBackdrop();
  clearActiveMission();

  if (typeof missionId === 'number') {
    sound.setAcousticEnvironment('mountain');
    setEnemyFactionTheme('mountain');
  }

  activeMission = new MissionCls({
    scene,
    renderer,
    hud,
    ui,
    particles,
    player,
    squad,
    input,
    checkpoints,
    onVictory: handleMissionVictory,
    onDeployToMission1: () => {
      completeMissionAndUnlockNext(0, { timeSec: 0, kills: 0 });
      state = 'INTRO';
      input.enabled = false;
      hud.show(false);
      ui.playBlackFadeTransition(
        1400,
        () => launchMission(1, { withColdOpen: false }),
        "◈ SARIOSIYOGA YO'L OLINDI..."
      );
    },
  });

  activeMission.applyEnvironmentArt?.();
  renderer.applyGraphicsSettings(settings.current.graphics, scene);
  renderer.setChapterPalette(activeMission.partNum ?? 0);
  weapons.configureLoadout(activeMission.loadoutType || 'standard');
  player.applyGameplaySettings(settings.current.gameplay);
  hud.setMissionTitle(activeMission.title);
  hud.setCallsign(activeMission.callsign || 'BURGUT-1');

  if (fromSavedCheckpoint && checkpoints.hasCheckpoint(missionId)) {
    ui.hideAll();
    if (!checkpoints.resume(activeMission, player, squad)) activeMission.startFromSector(1);
    state = 'PLAYING';
    input.enabled = true;
    hud.show(true);
    sound.startNightWind();
    input.lock();
    return;
  }

  const startMissionFlow = () => {
    if (myToken !== launchToken || !activeMission) return;
    if (activeMission.partNum === 0 || activeMission.id === 'oper707_01' || missionId === 0 || missionId === 1) {
      const begin = () => {
        if (myToken !== launchToken || state === 'PLAYING') return;
        sound.stopWaleronTheme(0.85);
        if (showOpeningCinema) {
          checkpoints.clear(true);
          markMissionPlayed(missionId);
        }
        ui.hideAll();
        activeMission.startFromSector(1);
        if (missionId === 'oper707_01') ui.showChapterCaption(getMissionMeta(missionId));
        if (activeMission.partNum > 0) weapons.readyForDeployment();
        state = 'PLAYING';
        input.enabled = true;
        hud.show(true);
        sound.startNightWind();
        input.lock();
      };
      state = 'INTRO';
      if (showOpeningCinema) {
        input.enabled = false;
        hud.show(false);
        if (missionId === 'oper707_prologue') {
          ui.showSariosiyoIdent(begin);
          return;
        }
        const isPart1 = activeMission.id === 'oper707_01' || missionId === 1;
        ui.showWaleronLogoReveal({
          opening: true,
          playThemeAudio: true,
          durationMs: 15200,
          subtitle: isPart1 ? 'OPER 707 · 1-BOB: NOMA’LUM ASKAR' : 'OPER 707 · SARIOSIYO VA UZUN · 2000',
          quote: isPart1 ? 'Sariosiyo sarhadlari — burch va sadoqat sinovi.' : 'Uzun postidan aloqa uzildi.',
          onFinished: () => {
            ui.playBlackFadeTransition(
              650,
              begin,
              isPart1 ? '◈ 1-BOB BOSHLANMOQDA...' : '◈ SARIOSIYO HARBIY BAZASI · YOZ 2000...'
            );
          },
        });
      } else {
        begin();
      }
      return;
    }
    if (activeMission.has3DBriefing) {
      state = 'BRIEFING';
      input.enabled = false;
      input.unlock();
      activeMission.beginWithBriefing(() => {
        if (activeMission.partNum > 0) weapons.readyForDeployment();
        state = 'PLAYING';
        input.enabled = true;
        hud.show(true);
        sound.startNightWind();
        input.lock();
      });
    } else {
      state = 'INTRO';
      hud.show(false);
      ui.playIntroSequence(activeMission.introLines, () => {
        activeMission.startFromSector(1);
        state = 'PLAYING';
        input.enabled = true;
        hud.show(true);
        sound.startNightWind();
        input.lock();
      });
    }
  };

  if (progress) {
    progress(100);
    await new Promise(resolve => setTimeout(resolve, 280));
    ui.hideAll();
  }
  startMissionFlow();
}

function continueFromCheckpoint() {
  if (!activeMission || !checkpoints.hasCheckpoint(currentMissionId)) {
    launchMission(currentMissionId, { withColdOpen: false });
    return;
  }
  if (checkpoints.resume(activeMission, player, squad)) {
    ui.hideAll();
    state = 'PLAYING';
    input.enabled = true;
    hud.show(true);
    input.lock();
  } else {
    respawnAtDeathSpot();
  }
}

function respawnAtDeathSpot() {
  if (!activeMission) {
    launchMission(currentMissionId, { withColdOpen: false });
    return;
  }
  player.reviveAtCurrentSpot();
  ui.hideAll();
  state = 'PLAYING';
  input.enabled = true;
  hud.show(true);
  input.lock();
}

window.addEventListener('mousedown', (e) => {
  if (state === 'PLAYING' && !input.locked && !e.target.closest('#ui-root .screen')) {
    input.lock();
  }
});

input.onLockChange = (locked) => {
  if (state === 'PLAYING' && !locked) {
    if (activeMission?.finaleActive || activeMission?.cutsceneCamera || activeMission?.modalOpen) return;
    state = 'PAUSED';
    objectiveGuide.hide();
    tacticalMap.setVisible(false);
    hud.show(false);
    renderer.setMotionBlurVector(0, 0);
    ui.showPauseMenu();
  } else if (state === 'PAUSED' && locked) {
    state = 'PLAYING';
    ui.hideAll();
    hud.show(true);
  }
};

ui.callbacks = {
  onRequestPointerLock: () => {
    input.lock();
  },
  onMenuInteraction: () => {
    if (state === 'MENU') {
      sound.applyAudioSettings(settings.current.audio);
    }
  },
  onLaunchMission: (id, opts = {}) => launchMission(id, { fromSavedCheckpoint: false, withColdOpen: opts.withColdOpen !== false }),
  onResumeSavedCheckpoint: (id) => launchMission(id, { fromSavedCheckpoint: true, withColdOpen: false }),
  onNewCampaign: () => {
    checkpoints.clear(true);
    launchMission('oper707_prologue', { fromSavedCheckpoint: false, withColdOpen: true });
  },
  onOpenCampaign: () => {
    closeGunsmithStudio();
    input.enabled = false;
    input.unlock();
    sound.stopNightWind();
    sound.stopMemorialElegy();
    sound.stopWaleronTheme(0.5);
    hud.show(false);
    ensureMenuBackdrop();
    state = 'MENU';
    ui.showCampaignMenu();
  },
  onGunsmithStageLayout: (bounds) => {
    if (bounds.width <= 0 || bounds.height <= 0) return;
    gunsmithCamera.setViewOffset(bounds.width, bounds.height, -bounds.left, -bounds.top,
      window.innerWidth, window.innerHeight);
  },
  onOpenGunsmith: (weaponId, catId) => {
    input.enabled = false;
    input.unlock();
    openGunsmithStudio(weaponId, catId);
  },
  onCloseGunsmith: (returnTo) => {
    closeGunsmithStudio();
    if (returnTo === 'PAUSE') {
      weapons.refreshGunsmith();
    }
  },
  onGunsmithSelectWeapon: (weaponId) => {
    gunsmithStudio?.setWeapon(weaponId);
  },
  onGunsmithFocusCategory: (catId) => {
    gunsmithStudio?.setCategoryFocus(catId);
  },
  onGunsmithUpdateAttachments: () => {
    gunsmithStudio?.refreshAttachments();
  },
  onGunsmithRotate: (dx, dy) => {
    gunsmithStudio?.rotateBy(dx, dy);
  },
  onGunsmithZoom: (deltaY) => {
    gunsmithStudio?.zoomBy(deltaY);
  },
  onGunsmithResetView: () => {
    gunsmithStudio?.resetView();
  },
  onGunsmithToggleSpin: () => gunsmithStudio?.toggleAutoSpin() ?? false,
  onGunsmithTestFire: () => {
    gunsmithStudio?.testFire(gunsmithParticles);
  },
  onResume: () => {
    closeGunsmithStudio();
    ui.hideAll();
    state = 'PLAYING';
    hud.show(true);
    input.lock();
  },
  onContinueCheckpoint: () => continueFromCheckpoint(),
  onRespawnAtDeathSpot: () => {
    if (checkpoints.hasCheckpoint(currentMissionId)) continueFromCheckpoint();
    else respawnAtDeathSpot();
  },
  onRetry: () => launchMission(currentMissionId, { fromSavedCheckpoint: false, withColdOpen: false }),
  onMainMenu: () => {
    closeGunsmithStudio();
    clearActiveMission();
    input.enabled = false;
    input.unlock();
    sound.stopNightWind();
    sound.stopMemorialElegy();
    sound.stopWaleronTheme(0.5);
    sound.restoreMasterVolume();
    hud.show(false);
    ensureMenuBackdrop();
    state = 'MENU';
    sound.startMenuMusic();
    ui.showMainMenu();
  },
};

function spawnClassicEnemyDrop(enemy) {
  if (!activeMission || activeMission.pickups) return; // OPER 707 o'zining pickups menejeriga ega
  if (enemy && !enemy.weaponDropped && enemy.weaponId) {
    enemy.weaponDropped = true;
    classicPickups.spawnDroppedWeapon({
      weaponId: enemy.weaponId,
      pos: enemy.pos,
      yaw: enemy.yaw,
    });
  }
}

const _shotRight = new THREE.Vector3();
const _shotUp = new THREE.Vector3();
const _muzzleWorld = new THREE.Vector3();
const _ejectPos = new THREE.Vector3();

function handlePlayerShot(origin, dir, weapon, isExtraPellet = false) {
  if (!activeMission) return;
  if (!isExtraPellet) activeMission.onPlayerFired?.(weapon);

  if (!isExtraPellet) {
    const alertRadius = weapon.suppressed ? 7 : 65;
    const alertDistanceSq = alertRadius * alertRadius;
    for (const enemy of activeMission.enemies) {
      if (enemy.alive && enemy.pos.distanceToSquared(origin) < alertDistanceSq) enemy.alert();
    }
  }

  _shotRight.set(1, 0, 0).applyQuaternion(player.camera.quaternion);
  _shotUp.set(0, 1, 0).applyQuaternion(player.camera.quaternion);
  // O'q va RPG raketasi aynan faol qurol stvolining haqiqiy dunyo koordinatasidan chiqadi!
  weapons.getWorldMuzzlePosition(player.camera, _muzzleWorld);

  if (weapon.projectile === 'rpg') {
    // Nishon nuqtasiga qarab stvoldan parallax-to'g'rilangan yo'nalishda uchirish
    const aimCheck = raycastWorld(origin, dir, 220, activeMission.colliders, false);
    const targetPt = aimCheck ? aimCheck.point : origin.clone().addScaledVector(dir, 160);
    const rocketDir = targetPt.clone().sub(_muzzleWorld).normalize();
    grenades.launchRocket(_muzzleWorld, rocketDir);
    return;
  }

  if (!isExtraPellet) {
    barrelHeatTimer = Math.min(2.8, barrelHeatTimer + 0.34);
    if (!weapon.suppressed && (!weapon.auto || player.stats.shots % 3 === 1)) particles.spawnMuzzleSmoke(_muzzleWorld, dir);
    _ejectPos.copy(origin)
      .addScaledVector(dir, 0.42)
      .addScaledVector(_shotRight, 0.18)
      .addScaledVector(_shotUp, -0.08);
    particles.spawnShellCasing(_ejectPos, _shotRight, _shotUp);
  }

  const balSpec = getWeaponBallistics(weapon.id);
  const maxRange = balSpec.maxRange;
  const ballisticPower = weapon.apRounds
    ? Math.max(3, getWeaponBallisticPower(weapon.id) + 1)
    : getWeaponBallisticPower(weapon.id);
  // Uzoq masofada kalibrga mos haqiqiy o'q pasayishi (Bullet Drop): zeroDist ichida tekis, undan olisda parabolik egilish!
  const probeHit = raycastWorld(origin, dir, maxRange, activeMission.colliders, true);
  const estDist = probeHit ? probeHit.t : Math.min(maxRange, 95);
  const effectiveDir = dir.clone();
  if (estDist > balSpec.zeroDist && weapon.id !== 'shotgun') {
    const excessDist = estDist - balSpec.zeroDist;
    const flightTime = excessDist / Math.max(220, balSpec.muzzleSpeed);
    const dropMeters = 0.5 * 9.81 * flightTime * flightTime * balSpec.dropFactor;
    effectiveDir.y -= dropMeters / Math.max(12, estDist);
    effectiveDir.normalize();
  }

  const allyHit = squad.raycastAlly(origin, effectiveDir, maxRange);

  let closestEnemy = null;
  let closestHit = null;
  for (const e of activeMission.enemies) {
    const h = e.raycastHit(origin, effectiveDir, maxRange);
    if (h && (!closestHit || h.t < closestHit.t)) {
      closestHit = h;
      closestEnemy = e;
    }
  }

  const vehHit = activeMission.vehicles?.raycastEnemyVehicle?.(origin, effectiveDir, maxRange);
  const heliHit = activeMission.helis?.raycastEnemyHelicopter?.(origin, effectiveDir, maxRange);
  const firstActor = Math.min(maxRange, allyHit?.t ?? Infinity, closestHit?.t ?? Infinity,
    vehHit?.t ?? Infinity, heliHit?.t ?? Infinity);
  const ballistic = traceBallisticRay(origin, effectiveDir, firstActor, activeMission.colliders, {
    weaponPower: ballisticPower,
    checkCliffWalls: true,
    particles,
  });
  if (!isExtraPellet && ballistic.firstHit) activeMission.onRangeImpact?.(ballistic.firstHit.collider);
  if (ballistic.firstHit?.collider?.shootableLight?.shatter?.()) {
    particles.spawnImpact(ballistic.firstHit.point, 'glass', ballistic.firstHit.collider);
    sound.bulletImpact(ballistic.firstHit.point, 'glass');
    hud.triggerHitmarker(false, true);
    hud.showToast('✦ PROJEKTOR O‘CHIRILDI — YASHIRINISH USTUNLIGI!');
  }
  const worldHit = ballistic.blocked
    ? {
        t: ballistic.stopPoint ? origin.distanceTo(ballistic.stopPoint) : (ballistic.firstHit?.t ?? maxRange),
        point: ballistic.stopPoint || ballistic.firstHit?.point,
        tag: ballistic.stopTag || ballistic.firstHit?.tag || 'rock',
        collider: ballistic.stopCollider || ballistic.firstHit?.collider,
      }
    : ballistic.firstHit;
  const maxCheckDist = (ballistic.blocked && worldHit) ? worldHit.t : maxRange;

  // Har bir qurol turiga mos o'q tezligi, qalinligi va rangi
  const tracerSpeed = weapon.tracerSpeed || ((weapon.id === 'svd' || weapon.id === 'sniper' || weapon.id === 'orsis') ? 440 : weapon.id === 'pkm' || weapon.id === 'pkp' ? 320 : weapon.id === 'pm' ? 255 : 345);
  const tracerWidth = weapon.tracerWidth || ((weapon.id === 'svd' || weapon.id === 'sniper' || weapon.id === 'orsis') ? 0.022 : weapon.id === 'shotgun' ? 0.017 : (weapon.id === 'pkm' || weapon.id === 'pkp') ? 0.028 : 0.023);
  const tracerColor = weapon.suppressed ? 0xa8e6cf : (weapon.tracerColor || ((weapon.id === 'pkm' || weapon.id === 'pkp') ? 0xffb35c : 0xffe094));

  // Range targets change state when queried. Clip their ray to the first actor.
  const targetHit = activeMission.raycastTargets?.(origin, effectiveDir, Math.min(firstActor, maxCheckDist));
  if (targetHit) {
    if (!targetHit.friendly && !isExtraPellet) {
      player.stats.hits++;
      hud.triggerHitmarker(targetHit.headshot);
      sound.hitmarker(false);
    }
    particles.spawnImpact(targetHit.point, 'wood');
    particles.spawnTracer(_muzzleWorld, targetHit.point, tracerColor, tracerSpeed, tracerWidth);
    return;
  }

  if (allyHit && allyHit.t === firstActor && firstActor <= maxCheckDist) {
    if (!isExtraPellet) hud.showToast("O'z safdoshingizga o't ochmang!");
    return;
  }
  if (vehHit && vehHit.t === firstActor && firstActor <= maxCheckDist) {
    const canPen = weapon.id === 'pkm' || weapon.id === 'pkp' || weapon.id === 'svd' || weapon.id === 'orsis' || weapon.id === 'sniper' || weapon.id === 'sr3m' || weapon.apRounds;
    const isHeavyTank = vehHit.vehicle.type === 'tank' && vehHit.vehicle.variant !== 'tunguska';
    particles.spawnImpact(vehHit.point, 'metal');
    if (!isExtraPellet) {
      if (isHeavyTank && sound.tankArmorHit) sound.tankArmorHit(vehHit.point, canPen);
      else if (sound.apcArmorHit) sound.apcArmorHit(vehHit.point, canPen);
      else sound.bulletImpact(vehHit.point, 'metal');
    }
    particles.spawnTracer(_muzzleWorld, vehHit.point, tracerColor, tracerSpeed, tracerWidth);
    if (canPen) {
      const dmgMul = weapon.id === 'orsis' ? 0.45 : weapon.apRounds ? 0.34 : 0.28;
      const destroyed = vehHit.vehicle.takeDamage(weapon.damage * dmgMul, false);
      hud.triggerHitmarker(false, destroyed);
      if (destroyed) activeMission._onVehicleDestroyed?.(vehHit.vehicle);
    }
    return;
  }

  // Dushman vertolyotiga o't ochish (alohida dyuralyuminiy zirh ovozi + havoda urib tushirish!)
  if (heliHit && heliHit.t === firstActor && firstActor <= maxCheckDist) {
    particles.spawnImpact(heliHit.point, 'metal');
    if (!isExtraPellet) {
      if (sound.heliArmorHit) sound.heliArmorHit(heliHit.point);
      else sound.bulletImpact(heliHit.point, 'metal');
    }
    particles.spawnTracer(_muzzleWorld, heliHit.point, tracerColor, tracerSpeed, tracerWidth);
    const antiAirMul = (weapon.id === 'pkp' || weapon.id === 'pkm' || weapon.id === 'orsis' || weapon.id === 'svd' || weapon.apRounds) ? 1.15 : 0.65;
    const downed = activeMission.helis.damageHelicopter(heliHit.unit, weapon.damage * antiAirMul);
    hud.triggerHitmarker(false, downed);
    if (downed) {
      player.stats.kills++;
      sound.killConfirm(true);
      hud.showToast('✦ DUSHMAN VERTOLYOTI URIB TUSHIRILDI!');
    }
    return;
  }

  if (closestEnemy && closestHit.t <= maxCheckDist) {
    const hitPoint = origin.clone().addScaledVector(effectiveDir, closestHit.t);
    if (!isExtraPellet) player.stats.hits++;
    if (closestHit.headshot && !isExtraPellet) player.stats.headshots++;

    // Masofaga qarab energiya saqlanishi + Pana orqali penetratsiya + Anatomik a'zo koeffitsiyenti!
    const distAlpha = THREE.MathUtils.clamp(
      (closestHit.t - balSpec.optimalDist) / Math.max(10, balSpec.falloffEnd - balSpec.optimalDist),
      0,
      1
    );
    const distMul = weapon.apRounds ? THREE.MathUtils.lerp(1.0, Math.min(1.0, balSpec.minDmgMul + 0.14), distAlpha)
      : THREE.MathUtils.lerp(1.0, balSpec.minDmgMul, distAlpha);
    const hitThroughCover = !!(ballistic.firstHit && closestHit.t > ballistic.firstHit.t + 0.05);
    const penScale = hitThroughCover ? Math.max(0.35, ballistic.damageScale || 0.5) : 1.0;
    const zoneMul = closestHit.headshot ? 2.65
      : closestHit.zone === 'thorax' ? 1.15
      : closestHit.zone === 'limb_arm' ? 0.84
      : closestHit.zone === 'limb_leg' ? 0.80
      : 1.0;
    const dmg = weapon.damage * zoneMul * distMul * penScale;
    const killed = closestEnemy.takeDamage(dmg, effectiveDir, closestHit.zone || (closestHit.headshot ? 'head' : 'thorax'), balSpec.impulse);

    if (closestEnemy.lastHitBrokeArmor) {
      hud.triggerHitmarker(false, false, 'armor-break');
      sound.armorHitClang?.(hitPoint, true);
      particles.spawnArmorSparks(hitPoint, true);
      hud.showToast('✦ PO‘LAT ODAM ZIRHI SINDI — BOSHIGA OTING!');
    } else if (closestEnemy.lastHitWasArmor) {
      hud.triggerHitmarker(false, false, 'armor');
      if (!isExtraPellet) sound.armorHitClang?.(hitPoint, false);
      particles.spawnArmorSparks(hitPoint, false);
    } else {
      hud.triggerHitmarker(closestHit.headshot, killed);
      if (!isExtraPellet) {
        if (killed) {
          sound.killConfirm(closestHit.headshot);
          hud.showKillScore(closestHit.headshot);
        } else {
          sound.hitmarker(closestHit.headshot);
        }
      }
      particles.spawnBlood(hitPoint, closestHit.headshot);
      if (closestEnemy.role === 'heavy') {
        particles.spawnImpact(hitPoint, 'metal');
      }
    }
    particles.spawnTracer(_muzzleWorld, hitPoint, tracerColor, tracerSpeed, tracerWidth);

    if (killed) {
      player.stats.kills++;
      spawnClassicEnemyDrop(closestEnemy);
      activeMission.onEnemyKilled(closestEnemy, { headshot: closestHit.headshot, byPlayer: true });
    } else if (activeMission.id === 3 && !weapon.suppressed) {
      activeMission.triggerAlarm?.();
    }
  } else if (worldHit) {
    particles.spawnImpact(worldHit.point, worldHit.tag, worldHit.collider);
    if (!isExtraPellet) sound.bulletImpact(worldHit.point, worldHit.tag);
    particles.spawnTracer(_muzzleWorld, worldHit.point, tracerColor, tracerSpeed, tracerWidth);

    // Vayron bo'luvchi yog'och yashik va to'siqlar (Destructible Props)
    const wCol = worldHit.collider;
    if (wCol?.destructible && !wCol.broken) {
      wCol.hp = (wCol.hp ?? 70) - weapon.damage;
      if (wCol.hp <= 0) {
        wCol.broken = true;
        wCol.noSolid = true;
        wCol.noShoot = true;
        if (wCol.mesh) wCol.mesh.visible = false;
        sound.woodBreak?.(worldHit.point);
        for (let sp = 0; sp < 14; sp++) {
          particles.spawnOne({
            pos: worldHit.point,
            vel: new THREE.Vector3((Math.random() - 0.5) * 6.4, 1.4 + Math.random() * 4.2, (Math.random() - 0.5) * 6.4),
            life: 0.45 + Math.random() * 0.35,
            size: 0.068,
            grav: 17,
            color: sp % 2 === 0 ? 0x8b6239 : 0x5c3d22,
          });
        }
      }
    }

    if (worldHit.collider?.shootableLight?.shatter?.()) {
      particles.spawnImpact(worldHit.point, 'glass', worldHit.collider);
      sound.bulletImpact(worldHit.point, 'glass');
      hud.triggerHitmarker(false, true);
      hud.showToast('✦ PROJEKTOR O‘CHIRILDI — YASHIRINISH USTUNLIGI!');
    }

    if (worldHit.tag === 'barrel' && activeMission.barrels) {
      // O'q tekkanda yorqin temir uchqunlar otilib chiqadi!
      particles.spawnImpact(worldHit.point, 'metal', worldHit.collider);
      for (let sp = 0; sp < 6; sp++) {
        particles.spawnOne({
          pos: worldHit.point,
          vel: new THREE.Vector3((Math.random() - 0.5) * 6.5, 1.5 + Math.random() * 4.2, (Math.random() - 0.5) * 6.5),
          life: 0.28 + Math.random() * 0.22,
          size: 0.042,
          grav: 14,
          color: sp % 2 === 0 ? 0xffd166 : 0xff7b22,
        });
      }
      const barrel = activeMission.barrels.find((b) => b.col === worldHit.collider);
      if (barrel && barrel.alive) {
        barrel.hp -= weapon.damage;
        if (barrel.hp <= 0) detonateBarrel(barrel);
      }
    } else if (!isExtraPellet && weapon.id !== 'shotgun') {
      // Qiya burchakda qattiq tosh, beton yoki metall sirtga urilgan o'q uchqun chiqarib rikoshet beradi!
      const rico = computeBallisticRicochet(effectiveDir, worldHit.point, worldHit.collider, worldHit.tag);
      if (rico) {
        const ricoStart = worldHit.point.clone().addScaledVector(rico.normal, 0.04);
        for (let sp = 0; sp < 5; sp++) {
          particles.spawnOne({
            pos: ricoStart,
            vel: rico.dir.clone().multiplyScalar(8 + Math.random() * 7).add(new THREE.Vector3((Math.random() - 0.5) * 3, 1.2 + Math.random() * 2, (Math.random() - 0.5) * 3)),
            life: 0.22 + Math.random() * 0.16,
            size: 0.036,
            grav: 13,
            color: sp % 2 === 0 ? 0xfff0a8 : 0xff9233,
          });
        }
        const ricoRange = 36;
        const ricoWorld = raycastWorld(ricoStart, rico.dir, ricoRange, activeMission.colliders, false);
        const ricoMaxT = ricoWorld ? ricoWorld.t : ricoRange;
        let ricoEnemy = null;
        let ricoHit = null;
        for (const e of activeMission.enemies) {
          const rh = e.raycastHit(ricoStart, rico.dir, ricoMaxT);
          if (rh && (!ricoHit || rh.t < ricoHit.t)) {
            ricoHit = rh;
            ricoEnemy = e;
          }
        }
        if (ricoEnemy && ricoHit) {
          const rPt = ricoStart.clone().addScaledVector(rico.dir, ricoHit.t);
          particles.spawnTracer(ricoStart, rPt, 0xffbe5c, tracerSpeed * 0.62, tracerWidth * 0.85);
          particles.spawnBlood(rPt, ricoHit.headshot);
          const rKilled = ricoEnemy.takeDamage(weapon.damage * rico.energyScale * (ricoHit.headshot ? 2.0 : 1.0), rico.dir, ricoHit.zone || 'thorax', balSpec.impulse * 0.5);
          hud.triggerHitmarker(ricoHit.headshot, rKilled);
          if (rKilled) {
            player.stats.kills++;
            sound.killConfirm(ricoHit.headshot);
            hud.showKillScore(ricoHit.headshot);
            spawnClassicEnemyDrop(ricoEnemy);
            activeMission.onEnemyKilled(ricoEnemy, { headshot: ricoHit.headshot, byPlayer: true });
          } else {
            sound.hitmarker(false);
          }
        } else {
          const ricoEnd = ricoWorld ? ricoWorld.point : ricoStart.clone().addScaledVector(rico.dir, 26);
          particles.spawnTracer(ricoStart, ricoEnd, 0xffbe5c, tracerSpeed * 0.58, tracerWidth * 0.8);
          if (ricoWorld) particles.spawnImpact(ricoWorld.point, ricoWorld.tag, ricoWorld.collider);
        }
      }
    }
  } else {
    const farPoint = origin.clone().addScaledVector(effectiveDir, maxRange);
    particles.spawnTracer(_muzzleWorld, farPoint, tracerColor, tracerSpeed, tracerWidth);
  }
}

const _blastOrigin = new THREE.Vector3();
const _blastTarget = new THREE.Vector3();
const _blastDir = new THREE.Vector3();

function detonateFlash(center) {
  const { colliders, enemies } = activeMission;
  const camera = activeMission.getActiveCamera();
  const range = 14;
  _blastOrigin.copy(center).y += 0.18;
  const distance = camera.position.distanceTo(_blastOrigin);
  if (distance < range && hasLineOfSight(_blastOrigin, camera.position, colliders)) {
    _blastDir.subVectors(_blastOrigin, camera.position).normalize();
    camera.getWorldDirection(_blastTarget);
    const facing = THREE.MathUtils.smoothstep(_blastTarget.dot(_blastDir), -0.05, 0.85);
    hud.showFlash((1 - distance / range) * (0.18 + 0.82 * facing));
  }
  for (const enemy of enemies) {
    if (!enemy.alive || enemy.disposed || enemy.pos.distanceToSquared(center) >= range * range) continue;
    _blastTarget.copy(enemy.pos).y += 1.3;
    if (!hasLineOfSight(_blastOrigin, _blastTarget, colliders)) continue;
    enemy.fireCooldown = Math.max(enemy.fireCooldown, 2.2);
    enemy.suppressedTimer = Math.max(enemy.suppressedTimer, 2.2);
    enemy.burstLeft = 0;
  }
}

function detonateArea(center, radius, maxDamage, source) {
  if (!activeMission) return;
  activeMission.onExplosion?.(center, radius, source);
  activeMission.helis?.applyExplosionDamage?.(center, radius, maxDamage);
  if (activeMission.id === 3) activeMission.triggerAlarm?.();

  _blastOrigin.set(center.x, center.y + 0.65, center.z);

  const inVeh = !!activeMission.vehicles?.controlled;
  const distToPlayer = player.pos.distanceTo(center);
  if (distToPlayer < 28) player.addShake((1 - distToPlayer / 28) * 1.05);
  if (distToPlayer < 34) renderer.triggerShockwave((1 - distToPlayer / 34) * 1.15);

  if (!inVeh && distToPlayer < radius * 0.78) {
    _blastTarget.set(player.pos.x, player.pos.y + (player.crouched ? 0.85 : 1.35), player.pos.z);
    _blastDir.subVectors(_blastTarget, _blastOrigin);
    const pLen = _blastDir.length();
    let coverShield = 1.0;
    if (pLen > 0.25) {
      _blastDir.divideScalar(pLen);
      const bRay = traceBallisticRay(_blastOrigin, _blastDir, pLen - 0.15, activeMission.colliders, { weaponPower: 2 });
      if (bRay.blocked) coverShield = 0.20; // Beton devor / pana portlash zararining 80% ini to'sadi!
    }
    const pDmg = Math.round((1 - distToPlayer / (radius * 0.78)) * 58 * coverShield);
    if (pDmg > 1) player.takeDamage(pDmg);
  }

  for (const e of activeMission.enemies) {
    if (!e.alive || e.disposed) continue;
    const d = e.pos.distanceTo(center);
    if (d >= radius) continue;

    const falloff = 1 - d / radius;
    _blastTarget.set(e.pos.x, e.pos.y + 1.05, e.pos.z);
    _blastDir.subVectors(_blastTarget, _blastOrigin);
    const bLen = _blastDir.length() || 1;
    _blastDir.divideScalar(bLen);

    // Portlash yo'lida qalin beton/qoya devor bormi tekshiramiz (devor orqali askar uchib ketmaydi!)
    let obstructionMul = 1.0;
    if (bLen > 0.4) {
      const bCheck = traceBallisticRay(_blastOrigin, _blastDir, bLen - 0.2, activeMission.colliders, { weaponPower: 2 });
      if (bCheck.blocked) {
        obstructionMul = d < 3.0 ? 0.35 : 0.0;
      }
    }
    if (obstructionMul <= 0) continue;

    const pushHoriz = new THREE.Vector3(e.pos.x - center.x, 0, e.pos.z - center.z);
    if (pushHoriz.lengthSq() < 0.001) pushHoriz.set(0, 0, 1);
    else pushHoriz.normalize();

    // Juggernaut «PO‘LAT» og'ir zirhiga portlovchi bochka va granata zarbasi 1.45x kuchli ta'sir qiladi!
    const juggernautBonus = e.role === 'heavy' ? 1.45 : 1.0;
    const dmg = maxDamage * Math.pow(falloff, 0.82) * obstructionMul * juggernautBonus;
    const killed = e.takeDamage(dmg, null);
    e.applyExplosionForce(pushHoriz, falloff * obstructionMul, killed);

    if (killed) {
      player.stats.kills++;
      hud.triggerHitmarker(false, true);
      sound.killConfirm(false);
      hud.showKillScore(false);
      spawnClassicEnemyDrop(e);
      activeMission.onEnemyKilled(e, { headshot: false, byPlayer: true });
    }
  }

  if (activeMission.barrels) {
    for (const b of activeMission.barrels) {
      if (b.alive && b.pos.distanceTo(center) < radius * 0.85) {
        detonateBarrel(b);
      }
    }
  }
}

function detonateBarrel(barrel) {
  if (!barrel.alive) return;
  barrel.alive = false;
  barrel.mesh.visible = false;
  barrel.col.noSolid = true;
  barrel.col.noShoot = true;
  if (activeMission?.root) {
    spawnBlastScorchMark(activeMission.root, barrel.pos, 3.2);
  }
  particles.spawnExplosion(barrel.pos, 1.55);
  sound.explosion(barrel.pos);
  detonateArea(barrel.pos, 10.5, 225);
}

ui.showMainMenu();

let lastNow = performance.now();
let nextFrameAt = lastNow;
let lastFpsCap = 0;

function gameLoop(now) {
  requestAnimationFrame(gameLoop);

  if (state !== 'DEAD' && deathTime) resetDeathView();
  const fpsCap = settings.current.graphics.fpsLimit;
  const elapsedMs = now - lastNow;
  if (fpsCap !== lastFpsCap) {
    nextFrameAt = now;
    lastFpsCap = fpsCap;
  }
  if (fpsCap > 0) {
    const frameInterval = 1000 / fpsCap;
    if (now < nextFrameAt - 0.5) return;
    nextFrameAt = Math.max(now - frameInterval, nextFrameAt) + frameInterval;
  }

  const dt = Math.min(elapsedMs / 1000, 0.05);
  lastNow = now;
  worldTime += dt;

  // Real FPS hisoblagich
  _fpsFrames++;
  if (now - _fpsLastTs >= 450) {
    if (!fpsBadge.classList.contains('hidden')) {
      const measured = Math.round((_fpsFrames * 1000) / Math.max(1, now - _fpsLastTs));
      fpsBadge.textContent = `${measured} FPS`;
    }
    _fpsFrames = 0;
    _fpsLastTs = now;
  }

  particles.update(dt);

  // 3D Qurol Ustaxonasi ochiq bo'lganda asosiy yoki pauza sahnasini buzmasdan alohida 3D studiyani chizamiz!
  if (gunsmithStudio && gunsmithScene) {
    renderer.setMotionBlurVector(0, 0);
    gunsmithParticles?.update(dt);
    gunsmithStudio.update(dt, worldTime, gunsmithParticles, gunsmithCamera);
    renderer.render(gunsmithScene, gunsmithCamera);
    input.endFrame();
    return;
  }

  if (state === 'MENU' && ui.activeView === 'CAMPAIGN') return;
  if (state === 'INTRO' && ui.activeView === 'SARIOSIYO_IDENT') return;

  if (state === 'MENU' || state === 'INTRO') {
    renderer.setMotionBlurVector(0, 0);
    const fullOpaqueMenu = state === 'MENU' && (ui.activeView === 'MAIN' || ui.activeView === 'CAMPAIGN' || ui.activeView === 'SETTINGS');
    if (!fullOpaqueMenu) {
      if (menuBackdrop) menuBackdrop.update(dt, worldTime, particles, menuCamera);
      renderer.render(scene, menuCamera);
    }
    return;
  }

  if (state === 'BRIEFING' && activeMission) {
    renderer.setMotionBlurVector(0, 0);
    activeMission.update(dt, worldTime, {});
    hud.update(dt, player);
    renderer.render(scene, activeMission.getActiveCamera());
    input.endFrame();
    return;
  }

  const inVehicle = !!activeMission?.vehicles?.controlled;
  const inCutscene = !!activeMission?.cutsceneCamera;

  if (state === 'PLAYING' && activeMission) {
    if (barrelHeatTimer > 0) {
      barrelHeatTimer = Math.max(0, barrelHeatTimer - dt * 0.65);
      barrelSmokeTick -= dt;
      if (!inVehicle && !inCutscene && barrelHeatTimer > 0.7 && weapons.cooldown <= 0.03 && barrelSmokeTick <= 0) {
        barrelSmokeTick = 0.19;
        weapons.getWorldMuzzlePosition(player.camera, _muzzleWorld);
        particles.spawnBarrelHeatSmoke(_muzzleWorld);
      }
    }
    renderer.trackGameplayFrame(elapsedMs, fpsCap);
    if (!inCutscene && !inVehicle) {
      livingWorld ??= new LivingWorld(scene, renderer, activeMission, settings.current.graphics.effectsQuality === 'LOW');
      livingWorld.update(dt, activeMission, squad, player, hud, input);
    }
    if (!inVehicle && !inCutscene) {
      player.update(dt, activeMission.colliders, {
        fireDelta: Math.min(elapsedMs / 1000, 0.16),
        movementDelta: Math.min(elapsedMs / 1000, 0.10),
        onPlayerShot: handlePlayerShot,
        onTryThrowbackGrenade: () => {
          const aimDir = player.getAimDirection();
          const threwEnemy = activeMission.enemyRockets?.tryThrowbackGrenade?.(player.pos, aimDir, activeMission.colliders);
          const threwOwn = !threwEnemy && grenades.tryThrowbackGrenade(player.pos, aimDir, activeMission.colliders);
          if (threwEnemy || threwOwn) {
            hud.showToast('✦ GRANATA QAYTARIB OTILDI!');
            return true;
          }
          return false;
        },
        onFireModeChanged: (mode) => hud.showToast(`O‘T OCHISH REJIMI: ${mode === 'SINGLE' ? 'YAKKA (ANIQ)' : 'AVTOMATIK'}`),
        onArmorFeedback: (status, left) => {
          if (status === 'used') {
            hud.showToast(`◈ ZIRH PLASTINASI O‘RNATILDI (50) · QOLDI: ${left}/3`);
          } else if (status === 'full') hud.showToast('ZIRH TO‘LIQ (50/50)');
          else hud.showToast('ZIRH PLASTINASI QOLMAGAN (0/3)');
        },
        onStimFeedback: (status, leftCount) => {
          if (status === 'used') {
            hud.showToast(`✚ SOG‘LIQ TIKLANDI (100%) · UKOL QOLDI: ${leftCount}/3`);
          } else if (status === 'full') {
            hud.showToast('SOG‘LIQ TO‘LIQ (100%) — UKOL ISROF QILINMADI');
          } else if (status === 'empty') {
            hud.showToast('UKOL QOLMAGAN (0/3) — O‘Q QUTISIDAN TO‘LDIRING');
          }
        },
        onToggleNVG: (on) => {
          renderer.setNVG(on);
          weapons.setNVG(on);
          hud.setNVG(on);
        },
      });
      renderer.setMotionBlurVector(player.lastVelX * 0.00065, player.lastVelY * 0.00065);
    } else {
      renderer.setMotionBlurVector(0, 0);
    }

    grenades.update(
      dt,
      detonateArea,
      activeMission.colliders,
      activeMission.enemies,
      activeMission.vehicles,
      detonateFlash
    );
    if (grenades.active.length > 0 && activeMission.enemies) {
      for (const g of grenades.active) {
        if (g.kind === 'frag') {
          for (const e of activeMission.enemies) e.reactToGrenade?.(g.mesh.position);
        }
      }
    }

    activeMission.update(dt, worldTime, {
      onHitPlayer: (dmg, attackerPos) => {
        player.takeDamage(dmg);
        if (attackerPos) hud.showDamageDirection(attackerPos, player);
      },
      onSuppressSquad: () => squad.onEnemyShotNearSquad(),
    });

    if (!player.alive && state === 'PLAYING') {
      state = 'DEAD';
      tacticalMap.setVisible(false);
      renderer.setMotionBlurVector(0, 0);
      input.enabled = false;
      input.unlock();
      hud.show(false);
      deathTime = 0.001;
      if (sound.master && sound.ctx) {
        const gain = sound.master.gain;
        gain.cancelScheduledValues(sound.ctx.currentTime);
        gain.setTargetAtTime(0.03, sound.ctx.currentTime, 0.32);
      }
      input.endFrame();
      renderer.render(scene, player.camera);
      return;
    }

    // Klassik missiyalarda (1..5) yerdagi 3D qurollarni olish
    if (!activeMission.pickups && classicPickups.items.length > 0) {
      const promptAlreadyShown = !hud.el.interact.classList.contains('hidden');
      const pkPrompt = classicPickups.update(dt, player, input, hud, activeMission.colliders, !promptAlreadyShown);
      if (!promptAlreadyShown && pkPrompt) hud.setInteractPrompt(pkPrompt);
    }

    const activeCam = activeMission.getActiveCamera();
    sound.updateListener(activeCam.position, player.yaw);
    sound.updateGeneratorHum();
    sound.updateCriticalAudio(dt, player.hp, player.alive && !inCutscene);
    hud.update(dt, player, activeCam === activeMission.sightCamera ? activeMission.vehicles.controlled : null);
    const nearEnemyFrag = activeMission.enemyRockets?.getNearestLiveFrag?.(player.pos, 11.5);
    const nearOwnFrag = grenades.getNearestLiveFrag(player.pos, 11.5);
    const nearestFrag = (nearEnemyFrag && nearOwnFrag)
      ? (nearEnemyFrag.dist <= nearOwnFrag.dist ? nearEnemyFrag : nearOwnFrag)
      : (nearEnemyFrag || nearOwnFrag);
    hud.updateGrenadeDanger(player, !inVehicle && !inCutscene ? nearestFrag : null);
    if (!input.locked && !inCutscene) {
      hud.setInteractPrompt('[SICHQONCHA CHAP TUGMASINI BOSING] — NISHON VA HARAKATNI YOQISH');
    }
  } else if (state === 'DEAD' && activeMission) {
    player.update(dt, activeMission.colliders, {});
    if (deathTime < 1.55) {
      deathTime += dt;
      const fade = THREE.MathUtils.smoothstep(deathTime, 0.25, 1.55);
      renderer.canvas.style.filter = 'brightness(' + (1 - fade * 0.92) + ') blur(' + (fade * 5) + 'px)';
      if (deathTime >= 1.55) ui.showDeathScreen();
    }
  }

  const cam = activeMission ? activeMission.getActiveCamera() : player.camera;
  if (state === 'PLAYING' && player.alive && !inCutscene) {
    objectiveGuide.update(now, cam, player.pos, hud.objectivePos, hud.el.obj.textContent);
    if (tacticalMap.visible && activeMission) {
      tacticalMap.render({
        mission: activeMission,
        player,
        squad,
        objectivePos: hud.objectivePos,
        objectiveText: hud.el.obj.textContent,
        missionTitle: activeMission.title,
        time: worldTime,
      });
    }
  } else {
    objectiveGuide.hide();
    tacticalMap.setVisible(false);
  }
  const showVM = (state === 'PLAYING' || state === 'PAUSED') && player.alive && !inVehicle && !inCutscene;
  playableOperator.update(player, state === 'PLAYING' ? dt : 0,
    showVM && cam === player.camera && !activeMission?.btrRideActive && String(currentMissionId).startsWith('oper707_'));
  renderer.render(scene, cam, showVM ? weapons.vmScene : null, weapons.vmCamera);
  input.endFrame();
}

requestAnimationFrame(gameLoop);
