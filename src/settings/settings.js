const SETTINGS_KEY = 'waleron_uzb_settings';

function detectRecommendedPreset() {
  const cores = typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency || 4) : 4;
  const isMobile = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 820px)').matches;
  if (isMobile || cores <= 2) return 'LOW';
  if (cores <= 4) return 'MEDIUM';
  return 'HIGH';
}

export const GRAPHICS_PRESETS = {
  LOW: {
    resolutionScale: 0.75,
    shadowQuality: 'OFF',
    textureQuality: 'LOW',
    antiAliasing: 'OFF',
    ambientOcclusion: false,
    viewDistance: 'NEAR',
    effectsQuality: 'LOW',
    postProcessing: false,
    motionBlur: false,
    bloom: false,
    vsync: true,
    fpsLimit: 60,
  },
  MEDIUM: {
    resolutionScale: 0.9,
    shadowQuality: 'LOW',
    textureQuality: 'MEDIUM',
    antiAliasing: 'FXAA',
    ambientOcclusion: false,
    viewDistance: 'MEDIUM',
    effectsQuality: 'MEDIUM',
    postProcessing: true,
    motionBlur: false,
    bloom: true,
    vsync: true,
    fpsLimit: 60,
  },
  HIGH: {
    resolutionScale: 1.0,
    shadowQuality: 'HIGH',
    textureQuality: 'HIGH',
    antiAliasing: 'FXAA',
    ambientOcclusion: true,
    viewDistance: 'FAR',
    effectsQuality: 'HIGH',
    postProcessing: true,
    motionBlur: true,
    bloom: true,
    vsync: true,
    fpsLimit: 0,
  },
  ULTRA: {
    resolutionScale: 1.2,
    shadowQuality: 'ULTRA',
    textureQuality: 'HIGH',
    antiAliasing: 'SMAA',
    ambientOcclusion: true,
    viewDistance: 'ULTRA',
    effectsQuality: 'ULTRA',
    postProcessing: true,
    motionBlur: true,
    bloom: true,
    vsync: true,
    fpsLimit: 0,
  },
};

export const DEFAULT_KEYBINDS = {
  moveForward: 'KeyW',
  moveBack: 'KeyS',
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  sprint: 'ShiftLeft',
  crouch: 'KeyC',
  jump: 'Space',
  reload: 'KeyR',
  grenade: 'KeyG',
  flash: 'KeyQ',
  interact: 'KeyE',
  weapon1: 'Digit1',
  weapon2: 'Digit2',
  weapon3: 'Digit3',
  weapon4: 'Digit4',
  cmdAttack: 'KeyH',
  cmdCover: 'KeyF',
  nvg: 'KeyN',
  inspect: 'KeyI',
  stim: 'KeyL',
  tacticalMap: 'Tab',
};

export function createDefaultSettings() {
  const preset = detectRecommendedPreset();
  return {
    language: 'uz', // 'uz' | 'en'
    graphics: {
      preset,
      ...GRAPHICS_PRESETS[preset],
    },
    gameplay: {
      mouseSensitivity: 1.0,
      adsSensitivity: 0.65,
      invertY: false,
      fov: 75,
      crosshairStyle: 'DYNAMIC', // 'DYNAMIC' | 'STATIC' | 'DOT' | 'OFF'
      crosshairColor: '#ffffff',
      cameraShake: 1.0,
      headBob: true,
      hitmarker: true,
      subtitles: true,
      difficulty: 'NORMAL', // 'EASY' | 'NORMAL' | 'HARD' | 'VETERAN'
    },
    audio: {
      masterVolume: 0.82,
      musicVolume: 0.55,
      sfxVolume: 0.85,
      weaponVolume: 0.90,
      envVolume: 0.75,
      voiceVolume: 0.95,
    },
    controls: { ...DEFAULT_KEYBINDS },
  };
}

class SettingsManager {
  constructor() {
    this.current = this.load();
    this.listeners = new Set();
  }

  load() {
    const def = createDefaultSettings();
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw);
      const controls = { ...parsed.controls };
      if (!controls.flash) {
        if (controls.grenade === 'KeyQ') delete controls.grenade;
        if (controls.cmdAttack === 'KeyG') delete controls.cmdAttack;
      }
      return {
        language: parsed.language || def.language,
        graphics: { ...def.graphics, ...(parsed.graphics || {}) },
        gameplay: { ...def.gameplay, ...(parsed.gameplay || {}) },
        audio: { ...def.audio, ...(parsed.audio || {}) },
        controls: { ...def.controls, ...controls },
      };
    } catch {
      return def;
    }
  }

  save(nextSettings = this.current) {
    this.current = JSON.parse(JSON.stringify(nextSettings));
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.current));
    } catch {}
    for (const fn of this.listeners) fn(this.current);
    return this.current;
  }

  applyPreset(presetName) {
    const p = GRAPHICS_PRESETS[presetName];
    if (!p) return;
    this.current.graphics = { preset: presetName, qualityPreset: presetName, ...p };
  }

  applyPresetToDraft(draft, presetName) {
    const p = GRAPHICS_PRESETS[presetName];
    if (!p || !draft) return;
    draft.graphics = { ...draft.graphics, preset: presetName, qualityPreset: presetName, ...p };
  }

  replaceAll(nextSettings) {
    return this.save(nextSettings);
  }

  resetToDefaults() {
    const def = createDefaultSettings();
    return this.save(def);
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  clone() {
    return JSON.parse(JSON.stringify(this.current));
  }
}

export const settings = new SettingsManager();

export function formatKeyCode(code) {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  const map = {
    ShiftLeft: 'L-SHIFT',
    ShiftRight: 'R-SHIFT',
    ControlLeft: 'L-CTRL',
    ControlRight: 'R-CTRL',
    Space: 'SPACE',
    AltLeft: 'L-ALT',
    Tab: 'TAB',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
  };
  return map[code] || code.toUpperCase();
}
