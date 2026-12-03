import * as THREE from 'three';
import { assets } from '../engine/assets.js';
import { VOICE_FILES, NORMALIZED_VOICE_MAP, normalizeVoiceLookupText } from './voiceManifest.js';

/**
 * WALERON — Ko'p qatlamli Fazoviy Audio va Harbiy Akustika Dvigateli:
 *  1) Qurol ovozlari 4 qatlamdan iborat:
 *     - Supersonic Crack / Muzzle Blast (to'yingan zarba to'lqini)
 *     - Low-End Punch (ko'krakka uriluvchi past chastotali to'lqin)
 *     - Mechanical Action (zatvor, prujina va gilza chiqish metall jaranggi)
 *     - Environment Tail & Convolver Echo (tog', shahar, bino ichi va yer osti bunkeriga mos haqiqiy aks-sado!)
 *  2) Har bir o'qda tabiiy Pitch va Volume variatsiyasi ishlatiladi (robotdek bir xil takrorlanmaydi).
 *  3) Modular Voice-Over & Radio tizimi:
 *     - Agar `assets` orqali haqiqiy O'zbekcha voice-over fayli ulangan bo'lsa, uni 3D fazoviy radio filtr orqali ijro etadi;
 *     - Fayl hali ulanmagan bo'lsa, g'alati sun'iy ovoz chiqarmasdan, har bir personajga xos toza harbiy PTT-ratsiya
 *       signali va subtitr sinxronizatsiyasini ishlatadi.
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.buses = {};
    this.reverbSend = null;
    this.convolver = null;
    this.punchCurve = null;
    this.environmentType = 'mountain'; // 'mountain' | 'urban' | 'indoor' | 'bunker'

    this.volumes = {
      masterVolume: 0.85,
      musicVolume: 0.55,
      sfxVolume: 0.88,
      weaponVolume: 0.95,
      envVolume: 0.75,
      voiceVolume: 0.95,
    };

    this.noiseBuf = null;
    this.windNodes = null;
    this.citySirensTimer = null;
    this.musicNodes = null;
    this.musicBeatTimer = null;
    this.sirenNodes = null;
    this.genNodes = null;
    this.vehNodes = null;
    this.elegyTimer = null;
    this.waleronThemeAudio = null;
    this.waleronThemeFadeRaf = 0;
    this.waleronThemeEndCb = null;

    this._lastPlay = new Map();
    this._remoteShotTimes = [];
    this.listenerPos = new THREE.Vector3();
    this.listenerYaw = 0;
    this.hbTimer = 0;
    this.rotorTimer = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();

    this.master = this.ctx.createGain();
    this.master.gain.value = this.volumes.masterVolume;

    this.buses = {
      music: this.ctx.createGain(),
      sfx: this.ctx.createGain(),
      weapon: this.ctx.createGain(),
      vehicle: this.ctx.createGain(),
      env: this.ctx.createGain(),
      voice: this.ctx.createGain(),
      radio: this.ctx.createGain(),
    };
    for (const b of Object.values(this.buses)) b.connect(this.master);

    // Kontuziya (Shell-Shock) uchun dinamik Low-Pass filtr (oddiy holatda 20000 Hz ochiq)
    this.masterFilter = this.ctx.createBiquadFilter();
    this.masterFilter.type = 'lowpass';
    this.masterFilter.frequency.value = 20000;
    this.masterFilter.Q.value = 0.7;

    // Dinamik kompressor — kuchli otishmalarda ovoz chirsillab (clip) ketmasdan zich chiqishi uchun
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 12;
    comp.ratio.value = 5;
    if (comp.attack) comp.attack.value = 0.002;
    if (comp.release) comp.release.value = 0.18;
    this.master.connect(this.masterFilter);
    this.masterFilter.connect(comp);
    comp.connect(this.ctx.destination);

    // Oq shovqin buferi (2.5 soniya)
    const len = Math.floor(this.ctx.sampleRate * 2.5);
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    // Qurol zarbini boyituvchi yumshoq analog saturatsiya egri chizig'i
    this.punchCurve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = (i / 127.5) - 1;
      this.punchCurve[i] = Math.tanh(x * 2.6);
    }

    // Muhitga mos Convolver aks-sado (Reverb/Echo) shini
    if (this.ctx.createConvolver) {
      this.convolver = this.ctx.createConvolver();
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.34;
      this.convolver.connect(this.reverbSend);
      this.reverbSend.connect(this.buses.weapon);
      this.setAcousticEnvironment(this.environmentType);
    }

    this._syncBusGains();
    assets.preloadAll(this.ctx);
  }

  /**
   * Xarita turiga qarab qurol va portlash aks-sadosini (Impulse Response) moslashtiradi:
   *  - 'mountain': tog' darasida uzoq, keng qoyadan qaytuvchi aks-sado (1.5s)
   *  - 'urban': ko'cha va ko'p qavatli binolar orasidagi keskin slapback aks-sado (0.95s)
   *  - 'bunker': yer osti tunneli temir-beton gumburlashi (1.1s)
   *  - 'indoor': xona va koridor ichidagi qisqa zich aks-sado (0.45s)
   */
  setAcousticEnvironment(envType = 'mountain') {
    this.environmentType = envType;
    if (!this.ctx || !this.convolver || !this.ctx.createBuffer) return;

    const cfg = {
      mountain: { dur: 1.45, decay: 2.6, slapAt: 0.16, slapGain: 0.42, wet: 0.36 },
      urban:    { dur: 0.95, decay: 3.4, slapAt: 0.085, slapGain: 0.50, wet: 0.32 },
      bunker:   { dur: 1.15, decay: 2.9, slapAt: 0.045, slapGain: 0.58, wet: 0.44 },
      indoor:   { dur: 0.48, decay: 4.8, slapAt: 0.028, slapGain: 0.45, wet: 0.26 },
    }[envType] || { dur: 1.2, decay: 3.0, slapAt: 0.12, slapGain: 0.38, wet: 0.32 };

    const rate = this.ctx.sampleRate;
    const frames = Math.max(256, Math.floor(rate * cfg.dur));
    const ir = this.ctx.createBuffer(2, frames, rate);
    const slapIdx = Math.floor(rate * cfg.slapAt);

    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < frames; i++) {
        const t = i / frames;
        let env = Math.pow(1 - t, cfg.decay);
        if (Math.abs(i - slapIdx) < rate * 0.025) {
          env += cfg.slapGain * (1 - Math.abs(i - slapIdx) / (rate * 0.025));
        }
        d[i] = (Math.random() * 2 - 1) * env * 0.55;
      }
    }
    try {
      this.convolver.buffer = ir;
      if (this.reverbSend) this.reverbSend.gain.value = cfg.wet;
    } catch {}
  }

  _syncBusGains() {
    if (!this.master) return;
    this.master.gain.value = this.volumes.masterVolume ?? 0.82;
    this.buses.music.gain.value = this.volumes.musicVolume ?? 0.55;
    this.buses.sfx.gain.value = this.volumes.sfxVolume ?? 0.85;
    this.buses.weapon.gain.value = this.volumes.weaponVolume ?? 0.90;
    if (this.buses.vehicle) this.buses.vehicle.gain.value = this.volumes.vehicleVolume ?? 0.85;
    this.buses.env.gain.value = this.volumes.envVolume ?? 0.75;
    this.buses.voice.gain.value = this.volumes.voiceVolume ?? 0.95;
    if (this.buses.radio) this.buses.radio.gain.value = this.volumes.radioVolume ?? 0.92;
    if (this.waleronThemeAudio && !this.waleronThemeAudio.paused) {
      const mVol = this.volumes.masterVolume ?? 0.85;
      const musVol = Math.max(0.65, this.volumes.musicVolume ?? 0.75);
      this.waleronThemeAudio.volume = Math.max(0, Math.min(1, mVol * musVol));
    }
  }

  applyAudioSettings(audioCfg = {}) {
    this.volumes = { ...this.volumes, ...audioCfg };
    this._syncBusGains();
  }

  _canTrigger(tag, minGapMs = 24) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const last = this._lastPlay.get(tag) || 0;
    if (now - last < minGapMs) return false;
    this._lastPlay.set(tag, now);
    return true;
  }

  /**
   * Priority Audio Mixer & AI Polyphony Cap:
   *  - O'yinchi o'qlari (!isRemote) har doim 1-darajali ustuvorlikka ega.
   *  - AI (dushman/safdosh) o'qlari 110ms ichida ko'pi bilan 4 ta bir vaqtda chalinadi
   *    va 95 metrdan uzoq o'qlar audio kanalini to'ldirmasligi uchun filtrlanadi.
   */
  _allowRemoteWeapon(worldPos) {
    if (worldPos) {
      const dist = this.listenerPos.distanceTo(worldPos);
      if (dist > 95) return false;
    }
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    while (this._remoteShotTimes.length && now - this._remoteShotTimes[0] > 110) {
      this._remoteShotTimes.shift();
    }
    if (this._remoteShotTimes.length >= 4) return false;
    this._remoteShotTimes.push(now);
    return true;
  }

  updateListener(pos, yaw) {
    this.listenerPos.copy(pos);
    this.listenerYaw = yaw;
  }

  _spatialOut(worldPos, baseGain = 1, channel = 'sfx', sendReverb = 0) {
    const targetBus = this.buses[channel] || this.master;
    const g = this.ctx.createGain();
    let att = 1;
    let pan = 0;
    let dist = 0;

    if (worldPos) {
      const dx = worldPos.x - this.listenerPos.x;
      const dy = worldPos.y - this.listenerPos.y;
      const dz = worldPos.z - this.listenerPos.z;
      dist = Math.hypot(dx, dy, dz);
      att = 1 / (1 + dist * dist * 0.0014);
      const rx = Math.cos(this.listenerYaw);
      const rz = -Math.sin(this.listenerYaw);
      pan = dist > 0.2 ? Math.max(-1, Math.min(1, (dx * rx + dz * rz) / dist)) : 0;
    }

    g.gain.value = baseGain * att;

    let finalNode = g;
    // Uzoqdagi o'q tovushlari tabiiy ravishda bo'g'iqroq eshitiladi (Distance Air Absorption)
    if (dist > 18 && this.ctx.createBiquadFilter) {
      const airFilter = this.ctx.createBiquadFilter();
      airFilter.type = 'lowpass';
      airFilter.frequency.value = Math.max(950, 7800 - dist * 42);
      g.connect(airFilter);
      finalNode = airFilter;
    }

    if (this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = pan;
      finalNode.connect(p);
      p.connect(targetBus);
      if (sendReverb > 0 && this.convolver) {
        const revGain = this.ctx.createGain();
        revGain.gain.value = sendReverb;
        p.connect(revGain);
        revGain.connect(this.convolver);
      }
    } else {
      finalNode.connect(targetBus);
      if (sendReverb > 0 && this.convolver) {
        finalNode.connect(this.convolver);
      }
    }
    return g;
  }

  _playRegisteredSample(key, out, pitchVar = 1.0, gainMul = 1.0) {
    const buf = assets.getAudioBuffer(key);
    if (!buf || !this.ctx) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    if (src.playbackRate) src.playbackRate.value = pitchVar;
    const g = this.ctx.createGain();
    g.gain.value = gainMul;
    src.connect(g);
    g.connect(out);
    src.start();
    return true;
  }

  _burstNoise(out, freq, q, dur, gain, type = 'lowpass', delay = 0, endFreq = null, saturate = false) {
    const c = this.ctx;
    const t = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;

    const flt = c.createBiquadFilter();
    flt.type = type;
    flt.frequency.setValueAtTime(Math.max(20, freq), t);
    if (endFreq) flt.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    flt.Q.value = q;

    const g = c.createGain();
    g.gain.setValueAtTime(Math.max(0.001, gain), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    src.connect(flt);
    if (saturate && c.createWaveShaper && this.punchCurve) {
      const shaper = c.createWaveShaper();
      shaper.curve = this.punchCurve;
      flt.connect(shaper);
      shaper.connect(g);
    } else {
      flt.connect(g);
    }
    g.connect(out);
    src.start(t, Math.random() * 1.4);
    src.stop(t + dur + 0.04);
  }

  _tone(out, fStart, fEnd, dur, gain, type = 'sine', delay = 0) {
    const c = this.ctx;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(16, fStart), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(14, fEnd), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(Math.max(0.001, gain), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  // =========================================================================
  // KO'P QATLAMLI HAQIQIY HARBIY QUROL OVOZLARI (Shot + Mech + Sub + Tail)
  // =========================================================================

  /** AK-74 (5.45x39mm): Keskin supersonic shaqillash + gaz porsheni zarbi + dara aks-sadosi */
  ak74Shot(worldPos = null, isRemote = false) {
    if (!this.ctx || !this._canTrigger(isRemote ? 'ak_rem' : 'ak_loc', isRemote ? 38 : 18)) return;
    if (isRemote && !this._allowRemoteWeapon(worldPos)) return;
    const pv = 0.94 + Math.random() * 0.12;
    const vv = 0.93 + Math.random() * 0.14;
    const out = this._spatialOut(worldPos, (isRemote ? 0.92 : 1.28) * vv, 'weapon', isRemote ? 0.55 : 0.72);
    if (this._playRegisteredSample('ak74_shot', out, pv, 1.0)) return;

    // 1. Supersonic Crack (o'q uchish qamchisi)
    this._burstNoise(out, 4800 * pv, 1.1, 0.045, 0.95, 'bandpass', 0, 1800, true);
    // 2. Asosiy Porox portlashi (Body Blast)
    this._burstNoise(out, 2600 * pv, 0.65, 0.24, 1.35, 'lowpass', 0, 220, true);
    // 3. Ko'krakka uruvchi Sub-Bass Thump
    this._tone(out, 178 * pv, 36, 0.15, 1.25, 'sine');
    this._tone(out, 98 * pv, 28, 0.19, 0.85, 'triangle');
    // 4. Metall zatvor jaranggi (faqat 1-shaxsda aniq eshitiladi)
    if (!isRemote) {
      this._tone(out, 2450 * pv, 1680, 0.042, 0.34, 'triangle', 0.018);
      this._burstNoise(out, 5800, 3.2, 0.035, 0.28, 'bandpass', 0.025);
    }
    // 5. Tashqi muhit dum tovushi (Tail)
    this._burstNoise(out, 920, 0.55, 0.58, isRemote ? 0.24 : 0.34, 'lowpass', 0.07, 160);
  }

  /** AKM (7.62x39mm): Og'irroq, yo'g'on va qudratli zarba + metall zatvor shaqir-shuquri */
  akmShot(worldPos = null, isRemote = false) {
    if (!this.ctx || !this._canTrigger(isRemote ? 'akm_rem' : 'akm_loc', isRemote ? 42 : 20)) return;
    if (isRemote && !this._allowRemoteWeapon(worldPos)) return;
    const pv = 0.90 + Math.random() * 0.12;
    const out = this._spatialOut(worldPos, isRemote ? 0.98 : 1.38, 'weapon', 0.80);
    if (this._playRegisteredSample('akm_shot', out, pv, 1.0)) return;

    this._burstNoise(out, 3900 * pv, 0.9, 0.055, 0.95, 'bandpass', 0, 1400, true);
    this._burstNoise(out, 2100 * pv, 0.6, 0.30, 1.48, 'lowpass', 0, 175, true);
    this._tone(out, 148 * pv, 30, 0.20, 1.42, 'sine');
    this._tone(out, 85 * pv, 24, 0.22, 0.95, 'sawtooth');
    if (!isRemote) {
      this._tone(out, 1980 * pv, 1250, 0.05, 0.38, 'square', 0.022);
    }
    this._burstNoise(out, 780, 0.5, 0.72, 0.38, 'lowpass', 0.08, 135);
  }

  /** M4 Taktik Karbini (5.56x45mm): Tiniq, keskin zamonaviy stvol zarbi va bufer prujinasi */
  m4Shot(worldPos = null, isRemote = false) {
    if (!this.ctx || !this._canTrigger(isRemote ? 'm4_rem' : 'm4_loc', isRemote ? 36 : 16)) return;
    if (isRemote && !this._allowRemoteWeapon(worldPos)) return;
    const pv = 0.96 + Math.random() * 0.10;
    const out = this._spatialOut(worldPos, isRemote ? 0.88 : 1.24, 'weapon', 0.68);
    if (this._playRegisteredSample('m4_shot', out, pv, 1.0)) return;

    this._burstNoise(out, 5600 * pv, 1.2, 0.038, 1.02, 'bandpass', 0, 2200, true);
    this._burstNoise(out, 2950 * pv, 0.75, 0.20, 1.28, 'lowpass', 0, 260, true);
    this._tone(out, 192 * pv, 42, 0.13, 1.15, 'sine');
    if (!isRemote) {
      this._tone(out, 3100 * pv, 2400, 0.045, 0.26, 'sine', 0.015);
    }
    this._burstNoise(out, 1050, 0.6, 0.48, 0.28, 'lowpass', 0.06, 190);
  }

  /** M590 12-Kalibrli Taktik Drobovik: Juda kuchli yaqin masofa gumburlashi + zatvor tortish (pump) */
  shotgunShot(worldPos = null, isRemote = false) {
    if (!this.ctx || !this._canTrigger('sg_shot', 60)) return;
    if (isRemote && !this._allowRemoteWeapon(worldPos)) return;
    const pv = 0.93 + Math.random() * 0.12;
    const out = this._spatialOut(worldPos, isRemote ? 1.15 : 1.55, 'weapon', 0.92);
    if (this._playRegisteredSample('shotgun_shot', out, pv, 1.0)) return;

    this._burstNoise(out, 3200 * pv, 0.6, 0.075, 1.35, 'bandpass', 0, 900, true);
    this._burstNoise(out, 1750 * pv, 0.55, 0.38, 1.65, 'lowpass', 0, 120, true);
    this._tone(out, 128 * pv, 24, 0.28, 1.55, 'sine');
    this._tone(out, 72 * pv, 20, 0.30, 1.10, 'triangle');
    this._burstNoise(out, 640, 0.5, 0.85, 0.45, 'lowpass', 0.09, 110);

    // Pompa (pump-action) shaqillashi 0.28s dan keyin
    if (!isRemote) {
      this._burstNoise(out, 3400, 2.8, 0.055, 0.42, 'bandpass', 0.26);
      this._tone(out, 620, 410, 0.045, 0.35, 'square', 0.27);
      this._burstNoise(out, 3900, 2.8, 0.055, 0.45, 'bandpass', 0.38);
      this._tone(out, 480, 760, 0.045, 0.38, 'square', 0.39);
    }
  }

  /** Glushitelli (PBS-4 / Taktik Suppressor) — haqiqiy subsonik gaz chiqishi va zatvor kliki */
  suppressedShot(worldPos = null, isRemote = false) {
    if (!this.ctx || !this._canTrigger('sup_shot', 22)) return;
    const pv = 0.95 + Math.random() * 0.10;
    const out = this._spatialOut(worldPos, isRemote ? 0.42 : 0.82, 'weapon', 0.14);
    if (this._playRegisteredSample('suppressed_shot', out, pv, 1.0)) return;

    this._burstNoise(out, 1750 * pv, 1.9, 0.072, 0.85, 'bandpass', 0, 460, true);
    this._tone(out, 210 * pv, 58, 0.065, 0.72, 'triangle');
    this._burstNoise(out, 4600, 3.0, 0.032, 0.42, 'bandpass', 0.012);
  }

  /** SVD Dragunov / SV-98 Og'ir Snayper — keskin miltiq qamchisi va uzoq tog' aks-sadosi */
  svdShot(worldPos = null, isRemote = false) {
    if (!this.ctx || !this._canTrigger('svd_shot', 38)) return;
    const pv = 0.94 + Math.random() * 0.10;
    const out = this._spatialOut(worldPos, isRemote ? 1.12 : 1.48, 'weapon', 1.05);
    if (this._playRegisteredSample('svd_shot', out, pv, 1.0)) return;

    this._burstNoise(out, 6200 * pv, 0.8, 0.05, 1.15, 'highpass', 0, null, true);
    this._burstNoise(out, 2100 * pv, 0.6, 0.42, 1.45, 'lowpass', 0, 160, true);
    this._tone(out, 138 * pv, 26, 0.32, 1.42, 'sine');
    this._burstNoise(out, 780, 0.55, 1.25, 0.44, 'lowpass', 0.12, 120);
    this._burstNoise(out, 480, 0.5, 1.05, 0.25, 'lowpass', 0.38, 90);
  }

  /** PKM / PKP Pecheneg 7.62x54R Pulemyot — og'ir zarba + patron lentasi jaranggi */
  pkmShot(worldPos = null, isRemote = false) {
    if (!this.ctx || !this._canTrigger('pkm_shot', 22)) return;
    const pv = 0.92 + Math.random() * 0.12;
    const out = this._spatialOut(worldPos, isRemote ? 0.95 : 1.36, 'weapon', 0.82);
    if (this._playRegisteredSample('pkm_shot', out, pv, 1.0)) return;

    this._burstNoise(out, 4900 * pv, 0.8, 0.045, 0.92, 'highpass', 0, null, true);
    this._burstNoise(out, 2250 * pv, 0.68, 0.28, 1.38, 'lowpass', 0, 195, true);
    this._tone(out, 142 * pv, 32, 0.22, 1.32, 'sine');
    if (!isRemote) {
      this._tone(out, 3600 * pv, 2900, 0.032, 0.24, 'triangle', 0.02); // Zanjir lenta ovozi
    }
    this._burstNoise(out, 820, 0.55, 0.65, 0.32, 'lowpass', 0.09, 145);
  }

  /** SR-3M Vikhr 9x39mm SP-6 (OPER 707 maxsus tovushsiz avtomati — bo'g'iq gaz + og'ir zatvor) */
  sr3mShot(worldPos = null, isRemote = false) {
    if (!this.ctx || !this._canTrigger('sr3m_shot', 24)) return;
    const pv = 0.96 + Math.random() * 0.08;
    const out = this._spatialOut(worldPos, isRemote ? 0.55 : 0.92, 'weapon', 0.28);
    this._burstNoise(out, 1550 * pv, 1.6, 0.075, 0.78, 'bandpass', 0, 420);
    this._tone(out, 185 * pv, 58, 0.085, 0.88, 'sine');
    this._tone(out, 2650 * pv, 1820, 0.028, 0.35, 'triangle', 0.012); // Zatvor metall jaranggi
  }

  /** PP-19-01 Vityaz-SN 9x19mm (OPER 707 tezkor taktik SMG) */
  vityazShot(worldPos = null, isRemote = false) {
    if (!this.ctx || !this._canTrigger('vityaz_shot', 22)) return;
    const pv = 0.96 + Math.random() * 0.10;
    const out = this._spatialOut(worldPos, isRemote ? 0.78 : 1.12, 'weapon', 0.52);
    this._burstNoise(out, 4200 * pv, 1.0, 0.12, 0.95, 'lowpass', 0, 380, true);
    this._tone(out, 215 * pv, 56, 0.10, 0.90, 'sine');
    this._burstNoise(out, 1150, 0.7, 0.28, 0.22, 'lowpass', 0.05, 220);
  }

  /** AKS-74U ("Ksyuxa") qisqa stvolli keskin dushman avtomati */
  aksuShot(worldPos = null, isRemote = false) {
    if (!this.ctx || !this._canTrigger('aksu_shot', 24)) return;
    const pv = 0.95 + Math.random() * 0.12;
    const out = this._spatialOut(worldPos, isRemote ? 0.90 : 1.26, 'weapon', 0.78);
    this._burstNoise(out, 3850 * pv, 0.82, 0.19, 1.18, 'lowpass', 0, 290, true);
    this._tone(out, 178 * pv, 46, 0.14, 1.05, 'sawtooth');
    this._burstNoise(out, 980, 0.6, 0.45, 0.28, 'lowpass', 0.07, 170);
  }

  /** ORSIS T-5000M .338 Lapua Magnum og'ir mergan miltig'i + zatvor qayta tortilishi */
  orsisShot(worldPos = null, isRemote = false) {
    if (!this.ctx || !this._canTrigger('orsis_shot', 90)) return;
    const pv = 0.94 + Math.random() * 0.08;
    const out = this._spatialOut(worldPos, isRemote ? 1.28 : 1.62, 'weapon', 1.08);
    this._burstNoise(out, 5200 * pv, 0.75, 0.06, 1.15, 'highpass', 0, null, true);
    this._burstNoise(out, 2100 * pv, 0.58, 0.44, 1.48, 'lowpass', 0, 120, true);
    this._tone(out, 126 * pv, 26, 0.38, 1.45, 'sine');
    this._burstNoise(out, 680, 0.5, 1.45, 0.48, 'lowpass', 0.14, 95);
    if (!isRemote) {
      // Bolt-action: 0.36s dan keyin silliq metall zatvor tortilishi!
      this._burstNoise(out, 3200, 2.6, 0.055, 0.42, 'bandpass', 0.36);
      this._tone(out, 1180, 820, 0.04, 0.32, 'triangle', 0.38);
      this._burstNoise(out, 2900, 2.5, 0.065, 0.46, 'bandpass', 0.50);
    }
  }

  pistolShot(suppressed = false) {
    if (suppressed) return this.suppressedShot(null, false);
    if (!this.ctx) return;
    const pv = 0.95 + Math.random() * 0.10;
    const out = this._spatialOut(null, 1.05, 'weapon', 0.55);
    this._burstNoise(out, 3900 * pv, 0.95, 0.15, 0.98, 'lowpass', 0, 320, true);
    this._tone(out, 205 * pv, 54, 0.12, 0.92, 'sine');
    this._burstNoise(out, 980, 0.6, 0.38, 0.22, 'lowpass', 0.07, 190);
  }

  /** RPG-7 granatomyot otilishi */
  rpgFire() {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 1.45, 'weapon', 0.95);
    this._burstNoise(out, 1950, 0.65, 0.72, 1.35, 'bandpass', 0, 290, true);
    this._tone(out, 152, 32, 0.42, 1.28, 'sawtooth');
    this._burstNoise(out, 3800, 1.1, 0.28, 0.75, 'highpass');
  }

  /** Mis gilza yerga tushib jiringlashi */
  shellCasingDrop(worldPos = null) {
    if (!this.ctx || !this._canTrigger('casing_clink', 55)) return;
    const pv = 0.92 + Math.random() * 0.22;
    const out = this._spatialOut(worldPos, 0.22, 'weapon');
    this._tone(out, 4850 * pv, 4400 * pv, 0.055, 0.34, 'sine', 0.22);
    this._tone(out, 6120 * pv, 5800 * pv, 0.045, 0.22, 'triangle', 0.33);
  }

  /** Yerdan qurol ko'tarib olish (Weapon Pickup) mexanik tovushi */
  weaponPickup() {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.58, 'weapon');
    this._burstNoise(out, 2400, 2.4, 0.06, 0.48, 'bandpass', 0);
    this._tone(out, 540, 820, 0.06, 0.44, 'square', 0.04);
    this._burstNoise(out, 3300, 2.8, 0.07, 0.52, 'bandpass', 0.12);
  }

  /** Qurolni ko'zdan kechirish (Inspect) yengil harakat ovozi */
  weaponInspect() {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.32, 'weapon');
    this._burstNoise(out, 1600, 2.2, 0.08, 0.28, 'bandpass', 0);
    this._tone(out, 920, 1180, 0.04, 0.22, 'triangle', 0.06);
  }

  scopeClick(zoomIn = true) {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.38, 'weapon');
    this._tone(out, zoomIn ? 920 : 1220, zoomIn ? 1380 : 820, 0.042, 0.34, 'triangle');
  }

  breathHold(start = true) {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.38, 'env');
    if (start) {
      this._burstNoise(out, 650, 1.5, 0.32, 0.38, 'bandpass', 0, 420);
      this._tone(out, 65, 34, 0.14, 0.55, 'sine', 0.25);
    } else {
      this._burstNoise(out, 550, 1.2, 0.38, 0.35, 'lowpass', 0, 220);
    }
  }

  playHeliTransition(duration = 2.5) {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.88, 'env');
    const beats = Math.floor(duration / 0.095);
    for (let i = 0; i < beats; i++) {
      const k = Math.sin((i / beats) * Math.PI);
      const t0 = i * 0.095;
      this._burstNoise(out, 210 + k * 90, 1.4, 0.075, 0.65 * (0.25 + k * 0.75), 'lowpass', t0, 95);
      this._tone(out, 58, 36, 0.065, 0.45 * k, 'sine', t0);
    }
  }

  tickHeliRotor(worldPos, dt, pitchMul = 1.0) {
    if (!this.ctx) return;
    this.rotorTimer -= dt;
    if (this.rotorTimer <= 0) {
      this.rotorTimer = 0.082 / pitchMul;
      const out = this._spatialOut(worldPos, 1.25, 'env');
      this._burstNoise(out, 260 * pitchMul, 1.3, 0.07, 0.75, 'lowpass', 0, 110);
      this._tone(out, 66 * pitchMul, 42, 0.06, 0.52, 'sine');
    }
  }

  rocketLaunch(worldPos = null) {
    if (!this.ctx) return;
    const out = this._spatialOut(worldPos, 1.32, 'weapon', 0.75);
    this._burstNoise(out, 2800, 1.1, 0.55, 0.98, 'bandpass', 0, 620, true);
    this._tone(out, 420, 150, 0.45, 0.68, 'sawtooth');
  }

  reloadStep(step) {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.62, 'weapon');
    if (step === 'out') {
      this._tone(out, 780, 410, 0.055, 0.48, 'square');
      this._burstNoise(out, 2200, 3.0, 0.065, 0.42, 'bandpass', 0.03);
    } else if (step === 'in') {
      this._burstNoise(out, 2600, 3.2, 0.055, 0.54, 'bandpass');
      this._tone(out, 510, 910, 0.06, 0.54, 'square', 0.03);
    } else if (step === 'bolt') {
      this._burstNoise(out, 3500, 2.4, 0.07, 0.62, 'bandpass');
      this._tone(out, 1120, 740, 0.045, 0.40, 'triangle', 0.02);
      this._burstNoise(out, 3000, 2.4, 0.08, 0.62, 'bandpass', 0.11);
    }
  }

  emptyClick() {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.48, 'weapon');
    this._tone(out, 1550, 760, 0.032, 0.48, 'square');
  }

  hitmarker(headshot = false) {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.75, 'sfx');
    if (headshot) {
      this._tone(out, 2150, 1750, 0.075, 0.58, 'triangle');
      this._tone(out, 3200, 2600, 0.11, 0.46, 'sine', 0.025);
    } else {
      this._tone(out, 1280, 860, 0.052, 0.52, 'triangle');
    }
  }

  /** Modern Warfare uslubidagi qoniqarli Kill-Confirm ovozi (past thud + metallik chk) */
  killConfirm(headshot = false) {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.92, 'sfx');
    this._tone(out, 155, 52, 0.14, 0.85, 'sine');
    this._burstNoise(out, 3400, 2.2, 0.045, 0.55, 'bandpass', 0.01);
    if (headshot) {
      this._tone(out, 2650, 1950, 0.12, 0.65, 'triangle', 0.015);
      this._tone(out, 3850, 3100, 0.14, 0.50, 'sine', 0.045);
    } else {
      this._tone(out, 1480, 920, 0.085, 0.55, 'triangle', 0.02);
    }
  }

  bulletImpact(worldPos, tag = 'rock') {
    if (!this.ctx) return;
    const out = this._spatialOut(worldPos, 0.54, 'sfx', 0.25);
    if (tag === 'metal' || tag === 'barrel') {
      this._tone(out, 2700 + Math.random() * 800, 1050, 0.15, 0.42, 'triangle');
      this._burstNoise(out, 4200, 2.5, 0.045, 0.35, 'highpass');
    } else if (tag === 'wood') {
      this._tone(out, 380 + Math.random() * 120, 140, 0.08, 0.48, 'sine');
      this._burstNoise(out, 1600, 2.0, 0.06, 0.44, 'bandpass');
    } else {
      this._burstNoise(out, 2300, 1.8, 0.08, 0.52, 'bandpass', 0, 580);
    }
  }

  /** 1) BTR / MRAP / Tunguska o'rta po'lat zirhiga o'q tegishi (bo'shliq po'lat zarbi + uchqun) */
  apcArmorHit(worldPos, penetrated = false) {
    if (!this.ctx || !this._canTrigger('apc_hit', 28)) return;
    const pv = 0.92 + Math.random() * 0.16;
    const out = this._spatialOut(worldPos, 0.85, 'sfx', 0.35);
    this._tone(out, 1480 * pv, 540, 0.16, 0.62, 'triangle');
    this._tone(out, 310 * pv, 115, 0.11, 0.58, 'sine');
    this._burstNoise(out, 4400, 2.4, 0.05, 0.48, 'highpass');
    if (penetrated) {
      // Zirhteshuvchi o'q zirhni teshib kirganidagi keskin "CRACK"
      this._tone(out, 2400 * pv, 920, 0.09, 0.55, 'sawtooth', 0.015);
    }
  }

  /** 2) Tank qalin kompozit zirhiga o'q tegishi (og'ir cho'yan zarbi + kinematografik rikoshet hushtagi!) */
  tankArmorHit(worldPos, penetrated = false) {
    if (!this.ctx || !this._canTrigger('tank_hit', 35)) return;
    const pv = 0.90 + Math.random() * 0.20;
    const out = this._spatialOut(worldPos, 0.96, 'sfx', 0.45);
    // Qalin 60 tonnalik zirh "DO'Q" zarbi
    this._tone(out, 240 * pv, 68, 0.16, 0.85, 'sine');
    this._burstNoise(out, 5200, 3.0, 0.04, 0.52, 'highpass');
    if (penetrated) {
      this._tone(out, 1850 * pv, 620, 0.18, 0.68, 'sawtooth', 0.01);
    } else {
      // Haqiqiy rikoshet chiyillashi (o'q zirhdan qaytib havoni kesib ketadi!)
      this._tone(out, 2650 * pv, 4950 * pv, 0.08, 0.44, 'sine', 0.01);
      this._tone(out, 4950 * pv, 1520 * pv, 0.22, 0.38, 'sine', 0.085);
    }
  }

  /** 3) Vertolyot dyuralyuminiy korpusi va parraklariga o'q tegishi */
  heliArmorHit(worldPos) {
    if (!this.ctx || !this._canTrigger('heli_hit', 30)) return;
    const pv = 0.94 + Math.random() * 0.14;
    const out = this._spatialOut(worldPos, 0.90, 'sfx', 0.35);
    this._tone(out, 980 * pv, 410, 0.14, 0.60, 'triangle');
    this._burstNoise(out, 3800 * pv, 2.2, 0.075, 0.55, 'bandpass');
    this._tone(out, 3300 * pv, 2100, 0.09, 0.34, 'sine', 0.02);
  }

  explosion(worldPos = null) {
    if (!this.ctx) return;
    const out = this._spatialOut(worldPos, 1.65, 'sfx', 1.1);
    this._burstNoise(out, 1200, 0.5, 1.5, 1.38, 'lowpass', 0, 50, true);
    this._tone(out, 98, 22, 1.0, 1.42, 'sine');
    this._burstNoise(out, 520, 0.5, 1.9, 0.54, 'lowpass', 0.20, 85);
  }

  /** BTR / MRAP / Tunguska portlashi: asosiy portlash + ichki o'q-dori paqillashi (cook-off) + temir parchalari */
  apcExplosion(worldPos = null) {
    if (!this.ctx) return;
    const out = this._spatialOut(worldPos, 1.85, 'sfx', 1.25);
    this._burstNoise(out, 1450, 0.55, 1.65, 1.48, 'lowpass', 0, 52, true);
    this._tone(out, 108, 24, 1.15, 1.50, 'sine');
    this._tone(out, 620, 210, 0.28, 0.55, 'sawtooth', 0.02); // Zirh yorilishi
    // Ikkilamchi patronlar qutisi ketma-ket portlashi (pop-pop-bang!)
    for (const [delay, freq] of [[0.18, 2400], [0.33, 2850], [0.51, 2150]]) {
      this._burstNoise(out, freq, 1.4, 0.14, 0.68, 'bandpass', delay, 260, true);
      this._tone(out, 185, 48, 0.12, 0.62, 'sine', delay);
    }
    // Shina/gidravlika pishillashi va temir tushishi
    this._burstNoise(out, 3400, 1.8, 0.65, 0.34, 'highpass', 0.42);
    this._tone(out, 1680, 740, 0.18, 0.32, 'triangle', 0.82);
  }

  /** Tank halokatli portlashi: ichki zarba -> o'q-dori alangasi -> ULKAN 120mm/125mm DETONATSIYA + uchgan minora gumburlashi! */
  tankExplosion(worldPos = null) {
    if (!this.ctx) return;
    const out = this._spatialOut(worldPos, 2.10, 'sfx', 1.45);
    // 1. Korpus ichidan bo'g'iq zarba va o'q-dori vijillashi
    this._tone(out, 72, 28, 0.24, 1.15, 'sine', 0);
    this._burstNoise(out, 3600, 2.0, 0.20, 0.52, 'bandpass', 0.05);
    // 2. Asosiy boyekomplekt portlashi (minora osmonga otiladi!)
    this._burstNoise(out, 1100, 0.45, 2.35, 1.72, 'lowpass', 0.18, 38, true);
    this._tone(out, 88, 17, 1.85, 1.75, 'sine', 0.18);
    this._tone(out, 740, 260, 0.45, 0.62, 'sawtooth', 0.20); // Po'lat minora uzilish jaranggi
    this._burstNoise(out, 460, 0.48, 2.6, 0.68, 'lowpass', 0.48, 65);
    // 3. Otilgan og'ir minora yerga qulashi (1.08s)
    this._tone(out, 135, 32, 0.36, 0.78, 'sine', 1.08);
    this._tone(out, 980, 420, 0.22, 0.42, 'triangle', 1.08);
  }

  /** Vertolyot urib tushirilganda turbina chiyillab aylanib qulashi (Mayday Tailspin) */
  heliMaydaySiren(worldPos = null) {
    if (!this.ctx) return;
    const out = this._spatialOut(worldPos, 1.55, 'sfx', 0.95);
    this._tone(out, 2350, 340, 1.25, 0.72, 'sawtooth', 0);
    this._tone(out, 1680, 240, 1.25, 0.55, 'triangle', 0.04);
    this._burstNoise(out, 1900, 1.6, 0.24, 0.85, 'bandpass', 0, 320, true); // Dum rotori sinishi
  }

  /** Vertolyot havoda aviakerosin alangasi bilan portlashi */
  heliExplosion(worldPos = null) {
    if (!this.ctx) return;
    const out = this._spatialOut(worldPos, 1.95, 'sfx', 1.35);
    this._burstNoise(out, 1350, 0.52, 1.95, 1.58, 'lowpass', 0, 46, true);
    this._tone(out, 102, 21, 1.45, 1.55, 'sine');
    this._tone(out, 1450, 390, 0.55, 0.48, 'sawtooth', 0.04); // Turbina va parraklar parchalanishi
    this._burstNoise(out, 620, 0.5, 2.2, 0.58, 'lowpass', 0.28, 82);
  }

  /**
   * Personajlarga xos harbiy ratsiya va Voice-Over tizimi:
   *  - Agar `voiceLineId` uchun haqiqiy audio fayl mavjud bo'lsa, uni harbiy ratsiya filtridan o'tkazib 3D eshittiradi;
   *  - Aks holda personaj roliga mos toza harbiy PTT-ratsiya signalini uzatadi (buzilgan sun'iy ovoz chiqarmaydi!).
   */
  prologueCue() {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.3);
    this._tone(out, 82, 55, 2.6, 0.33, 'sine');
    this._tone(out, 110, 106, 3.4, 0.15, 'sine', 0.28);
    this._tone(out, 165, 147, 2.8, 0.11, 'triangle', 0.7);
    this._burstNoise(out, 310, 0.7, 2.4, 0.13, 'bandpass');
  }

  radioSquelch(speakerName = '', voiceLineId = null, worldPos = null) {
    if (!this.ctx || !this._canTrigger('radio_sq', 70)) return;
    const out = this._spatialOut(worldPos, 0.44, 'voice');

    // Haqiqiy yozilgan voice-over mavjud bo'lsa, ratsiya effektida ijro etish
    if (voiceLineId && assets.hasVoice(voiceLineId)) {
      const buf = assets.getVoiceBuffer(voiceLineId);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const radioFilter = this.ctx.createBiquadFilter();
      radioFilter.type = 'bandpass';
      radioFilter.frequency.value = 1450;
      radioFilter.Q.value = 0.85;
      src.connect(radioFilter);
      radioFilter.connect(out);
      src.start(this.ctx.currentTime + 0.09);
    }

    // Personaj roliga mos nozik PTT chaqiruv ohangi
    const sp = String(speakerName).toUpperCase();
    let pttFreq = 1650;
    if (sp.includes('MAYOR')) pttFreq = 1320;      // Komandir kanali (vazmin pastroq chastota)
    else if (sp.includes('ALI')) pttFreq = 1520;   // Taktik yetakchi kanali
    else if (sp.includes('SIROJ')) pttFreq = 1780; // Otryad yaqin aloqa kanali
    else if (sp.includes('TARPEDA')) pttFreq = 1440;
    else if (sp.includes('DUSHMAN') || sp.includes('KOMANDIR')) pttFreq = 1080;

    this._burstNoise(out, 2700, 2.2, 0.075, 0.40, 'bandpass');
    this._tone(out, pttFreq, pttFreq * 1.04, 0.045, 0.24, 'sine', 0.035);
  }

  /** Dushman askari o'yinchini ko'rganda otryadiga ratsiya orqali trevoga berishi */
  enemyRadioCallout(worldPos) {
    if (!this.ctx || !this._canTrigger('enemy_callout', 2400)) return;
    const out = this._spatialOut(worldPos, 0.52, 'voice');
    this._burstNoise(out, 1900, 2.8, 0.11, 0.45, 'bandpass', 0);
    this._tone(out, 980, 780, 0.08, 0.30, 'sawtooth', 0.04);
    this._burstNoise(out, 2100, 2.8, 0.09, 0.38, 'bandpass', 0.16);
  }

  /** WALERON 5-soniyalik kinematografik kirish logotipi uchun chuqur zarba (Braaam + Anvil) */
  playLogoSting() {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.92, 'music', 0.65);
    this._tone(out, 55.0, 36.71, 2.4, 0.95, 'sawtooth', 0);
    this._tone(out, 110.0, 55.0, 2.2, 0.65, 'triangle', 0.04);
    this._burstNoise(out, 320, 0.9, 1.8, 0.55, 'lowpass', 0, 75, true);
    this._tone(out, 1320, 660, 0.65, 0.18, 'sine', 0.08);
  }

  nvgToggle(on) {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.36);
    if (on) this._tone(out, 950, 4800, 0.42, 0.32, 'sine');
    else this._tone(out, 3200, 600, 0.18, 0.25, 'sine');
  }

  footstep(sprint = false) {
    if (!this.ctx) return;
    const pv = 0.9 + Math.random() * 0.2;
    const out = this._spatialOut(null, sprint ? 0.34 : 0.22, 'env');
    this._burstNoise(out, (sprint ? 950 : 680) * pv, 1.2, 0.068, 0.56, 'lowpass', 0, 175);
  }

  hurt() {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.62);
    this._burstNoise(out, 360, 1, 0.16, 0.6, 'lowpass');
    this._tone(out, 160, 75, 0.16, 0.5, 'sawtooth');
  }

  tickHeartbeat(dt, hp) {
    if (!this.ctx || hp >= 48 || hp <= 0) { this.hbTimer = 0; return; }
    this.hbTimer -= dt;
    if (this.hbTimer <= 0) {
      this.hbTimer = 0.72 + (hp / 50) * 0.35;
      const out = this._spatialOut(null, 0.55 * (1 - hp / 55));
      this._tone(out, 68, 36, 0.12, 0.85, 'sine', 0);
      this._tone(out, 62, 32, 0.14, 0.65, 'sine', 0.18);
    }
  }

  ammoResupply() {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.58);
    this._tone(out, 420, 760, 0.06, 0.45, 'square', 0);
    this._burstNoise(out, 2800, 2.5, 0.08, 0.48, 'bandpass', 0.07);
    this._tone(out, 680, 1080, 0.09, 0.42, 'triangle', 0.16);
  }

  /** [L] Taktik Avto-Injektor ("Ukol") ovozi: qopqoq ochilishi + pnevmatik "pssht" + tibbiy tiklanish impulsi */
  stimInject() {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.72);
    // 1. Qopqoq chiqillashi
    this._tone(out, 1450, 2200, 0.045, 0.42, 'triangle', 0.02);
    // 2. Igna va pnevmatik bosim ("psssht")
    this._burstNoise(out, 3200, 2.2, 0.24, 0.55, 'bandpass', 0.22);
    this._tone(out, 320, 140, 0.14, 0.48, 'sine', 0.22);
    // 3. Adrenalin / sog'liq tiklanish silliq bio-ohangi
    this._tone(out, 520, 880, 0.28, 0.32, 'sine', 0.34);
    this._tone(out, 780, 1175, 0.32, 0.26, 'sine', 0.44);
  }

  ammoPickup() {
    this.ammoResupply();
  }

  intelPickup() {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.5);
    this._burstNoise(out, 3400, 1.8, 0.12, 0.38, 'bandpass');
    this._tone(out, 740, 1180, 0.14, 0.35, 'sine', 0.08);
  }

  grenadePin() {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.44);
    this._tone(out, 2400, 3200, 0.06, 0.36, 'triangle');
    this._burstNoise(out, 1800, 2, 0.08, 0.3, 'bandpass', 0.05);
  }

  flashBurst(worldPos) {
    if (!this.ctx) return;
    const out = this._spatialOut(worldPos, 0.7);
    this._burstNoise(out, 4400, 1.1, 0.10, 0.72, 'bandpass');
    this._tone(out, 220, 95, 0.12, 0.26, 'sine');
  }

  grenadeBounce(worldPos) {
    if (!this.ctx) return;
    const out = this._spatialOut(worldPos, 0.38);
    this._tone(out, 980 + Math.random() * 250, 520, 0.05, 0.40, 'triangle');
  }

  alarmTriggered() {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.55);
    this._tone(out, 620, 880, 0.28, 0.42, 'sawtooth', 0);
    this._tone(out, 620, 880, 0.28, 0.42, 'sawtooth', 0.34);
  }

  targetClack(worldPos = null) {
    if (!this.ctx) return;
    const out = this._spatialOut(worldPos, 0.65);
    this._burstNoise(out, 1900, 2.2, 0.06, 0.65, 'bandpass', 0, 520);
    this._tone(out, 460, 180, 0.075, 0.55, 'triangle');
  }

  friendlyPenalty() {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.55);
    this._tone(out, 240, 180, 0.22, 0.48, 'sawtooth');
  }

  stopwatchBeep(finish = false) {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.52);
    if (finish) {
      this._tone(out, 880, 880, 0.09, 0.42, 'sine', 0);
      this._tone(out, 1320, 1320, 0.18, 0.45, 'sine', 0.11);
    } else {
      this._tone(out, 1040, 1040, 0.11, 0.45, 'sine');
    }
  }

  startBaseSiren() {
    if (!this.ctx || this.sirenNodes) return;
    const c = this.ctx;
    const osc = c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 540;

    const lfo = c.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.45;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 210;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const flt = c.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 1450;

    const g = c.createGain();
    g.gain.value = 0.15;

    osc.connect(flt); flt.connect(g); g.connect(this.master);
    osc.start(); lfo.start();
    this.sirenNodes = { osc, lfo, g };
  }

  stopBaseSiren() {
    if (!this.sirenNodes) return;
    try { this.sirenNodes.osc.stop(); this.sirenNodes.lfo.stop(); } catch {}
    this.sirenNodes = null;
  }

  radioRestore() {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.55, 'voice');
    this._burstNoise(out, 2400, 2.0, 0.18, 0.4, 'bandpass');
    this._tone(out, 660, 880, 0.10, 0.38, 'sine', 0.16);
    this._tone(out, 1040, 1320, 0.16, 0.42, 'sine', 0.28);
  }

  mysteryStatic() {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.58, 'voice');
    this._burstNoise(out, 1600, 3.5, 0.65, 0.55, 'bandpass', 0, 720);
    this._tone(out, 290, 185, 0.55, 0.32, 'sawtooth', 0.08);
  }

  startGeneratorHum(worldPos) {
    if (!this.ctx || this.genNodes) return;
    const c = this.ctx;
    const osc = c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 58;
    const flt = c.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 190;
    const g = c.createGain();
    g.gain.value = 0.06;
    osc.connect(flt); flt.connect(g); g.connect(this.buses.env || this.master);
    osc.start();
    this.genNodes = { osc, g, pos: worldPos ? worldPos.clone() : null };
  }

  updateGeneratorHum() {
    if (!this.genNodes || !this.genNodes.pos) return;
    const d = this.genNodes.pos.distanceTo(this.listenerPos);
    const att = 1 / (1 + d * d * 0.008);
    this.genNodes.g.gain.value = 0.11 * att;
  }

  stopGeneratorHum() {
    if (!this.genNodes) return;
    try { this.genNodes.osc.stop(); } catch {}
    this.genNodes = null;
  }

  startNightWind() {
    if (!this.ctx || this.windNodes) return;
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const flt = c.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = this.environmentType === 'bunker' ? 140 : this.environmentType === 'urban' ? 240 : 340;
    flt.Q.value = 1.4;

    const lfo = c.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = c.createGain();
    lfoGain.gain.value = 120;
    lfo.connect(lfoGain);
    lfoGain.connect(flt.frequency);

    const g = c.createGain();
    g.gain.value = this.environmentType === 'bunker' ? 0.048 : 0.072;
    src.connect(flt); flt.connect(g); g.connect(this.buses.env || this.master);
    src.start(); lfo.start();
    this.windNodes = { src, lfo, g };

    // Shahar muhitida uzoqdan eshitiluvchi sokin sirena/shovqin atmosferasi
    if (this.environmentType === 'urban' && !this.citySirensTimer) {
      this.citySirensTimer = setInterval(() => {
        if (!this.ctx || this.environmentType !== 'urban') return;
        const out = this._spatialOut(null, 0.07, 'env');
        this._tone(out, 520, 680, 1.4, 0.25, 'sine', 0);
        this._tone(out, 680, 490, 1.6, 0.22, 'sine', 1.4);
      }, 11500);
    }
  }

  stopNightWind() {
    if (this.citySirensTimer) {
      clearInterval(this.citySirensTimer);
      this.citySirensTimer = null;
    }
    if (!this.windNodes) return;
    try { this.windNodes.src.stop(); this.windNodes.lfo.stop(); } catch {}
    this.windNodes = null;
  }

  uiHover() {
    if (!this.ctx || !this._canTrigger('ui_hover', 45)) return;
    const out = this._spatialOut(null, 0.15, 'sfx');
    this._tone(out, 1380, 1680, 0.020, 0.22, 'triangle');
  }

  uiClick() {
    if (!this.ctx || !this._canTrigger('ui_click', 45)) return;
    const out = this._spatialOut(null, 0.32, 'sfx');
    this._tone(out, 580, 980, 0.038, 0.34, 'triangle');
    this._burstNoise(out, 3000, 3.0, 0.022, 0.18, 'bandpass', 0.01);
  }

  /** Asosiy menyuda ortiqcha fon musiqasi o'chirilgan (100% sokin kirish) */
  startMenuMusic() {
    this.stopMenuMusic();
  }

  stopMenuMusic() {
    if (this.musicBeatTimer) {
      clearInterval(this.musicBeatTimer);
      this.musicBeatTimer = null;
    }
    if (this.musicNodes) {
      try {
        this.musicNodes.osc1.stop();
        this.musicNodes.osc2.stop();
        this.musicNodes.lfo.stop();
      } catch {}
      this.musicNodes = null;
    }
  }

  objectiveComplete() {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.52, 'sfx');
    this._tone(out, 587.33, 587.33, 0.14, 0.38, 'triangle', 0);
    this._tone(out, 880.00, 880.00, 0.28, 0.42, 'triangle', 0.12);
  }

  /** Tank to'pi gumburlashi (XM8 105mm keskin yuqori impulsli vs Type-10/T-72 120-125mm yer titratuvchi zarba!) */
  tankCannon(worldPos = null, isLightXM8 = false) {
    if (!this.ctx) return;
    const out = this._spatialOut(worldPos, 1.72, 'weapon', 1.15);
    if (isLightXM8) {
      this._burstNoise(out, 2400, 0.65, 1.05, 1.45, 'lowpass', 0, 75, true);
      this._tone(out, 145, 26, 0.72, 1.42, 'sine');
      this._tone(out, 1180, 540, 0.14, 0.44, 'triangle', 0.04); // Avto-yuklagich metall jaranggi
      this._burstNoise(out, 680, 0.5, 1.45, 0.46, 'lowpass', 0.18, 95);
    } else {
      this._burstNoise(out, 1500, 0.52, 1.45, 1.52, 'lowpass', 0, 52, true);
      this._tone(out, 118, 19, 0.98, 1.55, 'sine');
      this._tone(out, 860, 410, 0.16, 0.38, 'triangle', 0.05);
      this._burstNoise(out, 540, 0.5, 1.85, 0.52, 'lowpass', 0.22, 78);
    }
  }

  /** BTR-80 / BTR-80AK 14.5mm–30mm 2A72 avtopushka zarbi */
  btrAutocannon(worldPos = null) {
    if (!this.ctx || !this._canTrigger('btr_kpvt', 50)) return;
    const pv = 0.94 + Math.random() * 0.12;
    const out = this._spatialOut(worldPos, 1.25, 'weapon', 0.88);
    this._burstNoise(out, 2750 * pv, 0.7, 0.21, 1.20, 'lowpass', 0, 175, true);
    this._tone(out, 112 * pv, 28, 0.18, 1.22, 'sawtooth');
    this._burstNoise(out, 4600, 1.2, 0.04, 0.62, 'highpass');
  }

  /** MRAP 12.7mm Kord / .50 BMG yirik kalibrli pulemyoti */
  mrapHeavyMG(worldPos = null) {
    if (!this.ctx || !this._canTrigger('mrap_mg', 48)) return;
    const pv = 0.95 + Math.random() * 0.10;
    const out = this._spatialOut(worldPos, 1.18, 'weapon', 0.80);
    this._burstNoise(out, 3200 * pv, 0.75, 0.17, 1.12, 'lowpass', 0, 210, true);
    this._tone(out, 134 * pv, 34, 0.15, 1.10, 'sine');
    this._tone(out, 3800 * pv, 2900, 0.03, 0.28, 'triangle', 0.02);
  }

  /** Dushman 2K22 Tunguska qo'shaloq 30mm 2A38M zenit-avtopushkasi ("BRRRRRRT!" dahshatli arra ovozi!) */
  tunguskaAutocannon(worldPos = null) {
    if (!this.ctx || !this._canTrigger('tunguska_30mm', 38)) return;
    const pv = 0.96 + Math.random() * 0.08;
    const out = this._spatialOut(worldPos, 1.42, 'weapon', 0.96);
    this._tone(out, 84 * pv, 68 * pv, 0.14, 1.18, 'sawtooth'); // Guvillovchi qo'sh stvol rezonansi
    this._burstNoise(out, 3400 * pv, 0.85, 0.15, 1.25, 'bandpass', 0, 260, true);
    this._burstNoise(out, 5200, 1.3, 0.035, 0.72, 'highpass');
  }

  /** Mi-35M / Hujum vertolyoti 23mm GSh-23L qo'sh stvolli aviatsiya pushkasi */
  heliAutocannon(worldPos = null) {
    if (!this.ctx || !this._canTrigger('heli_23mm', 45)) return;
    const pv = 0.95 + Math.random() * 0.10;
    const out = this._spatialOut(worldPos, 1.28, 'weapon', 0.85);
    this._burstNoise(out, 3100 * pv, 0.8, 0.16, 1.15, 'bandpass', 0, 290, true);
    this._tone(out, 148 * pv, 42, 0.12, 0.95, 'sawtooth');
  }

  startVehicleEngine(isTank = false) {
    if (!this.ctx || this.vehNodes) return;
    const c = this.ctx;
    const osc = c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = isTank ? 42 : 54;
    const sub = c.createOscillator();
    sub.type = 'triangle';
    sub.frequency.value = isTank ? 21 : 27;
    const flt = c.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = isTank ? 165 : 210;
    const g = c.createGain();
    g.gain.value = 0.12;
    osc.connect(flt); sub.connect(flt); flt.connect(g);
    g.connect(this.buses.env || this.master);
    osc.start(); sub.start();
    this.vehNodes = { osc, sub, flt, g, isTank };
  }

  updateVehicleEngine(speedRatio = 0) {
    if (!this.vehNodes || !this.ctx) return;
    const k = Math.min(1.4, Math.abs(speedRatio));
    const base = this.vehNodes.isTank ? 42 : 54;
    this.vehNodes.osc.frequency.value = base + k * 34;
    this.vehNodes.sub.frequency.value = (base * 0.5) + k * 17;
    this.vehNodes.flt.frequency.value = (this.vehNodes.isTank ? 165 : 210) + k * 190;
    this.vehNodes.g.gain.value = 0.11 + k * 0.09;
  }

  stopVehicleEngine() {
    if (!this.vehNodes) return;
    try { this.vehNodes.osc.stop(); this.vehNodes.sub.stop(); } catch {}
    this.vehNodes = null;
  }

  medicalMonitorBeep(weak = false) {
    if (!this.ctx) return;
    const out = this._spatialOut(null, weak ? 0.22 : 0.35, 'env');
    this._tone(out, 980, 980, weak ? 0.16 : 0.09, weak ? 0.25 : 0.38, 'sine');
  }

  c4Beep(armed = true) {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.45, 'sfx');
    this._tone(out, armed ? 1420 : 880, armed ? 1420 : 1240, 0.08, 0.4, 'sine');
  }

  /** Replika matnidan ElevenLabs MP3 identifikatorini topadi (voiceManifest.js) */
  resolveVoiceId(text) {
    if (!text) return null;
    return NORMALIZED_VOICE_MAP.get(normalizeVoiceLookupText(text)) || null;
  }

  /** Personajga mos chuqur, jiddiy katta yoshli harbiy ovoz tembri va EQ profili */
  _getVoicePitchProfile(id = '', speakerName = '') {
    const key = `${id} ${speakerName}`.toLowerCase();
    if (
      key.includes('general') ||
      key.includes('mayor') ||
      key.includes('akrom') ||
      key.includes('kartel') ||
      key.includes('xronika') ||
      key.includes('chronicle') ||
      key.includes('prol_01') ||
      key.includes('prol_02') ||
      key.includes('prol_03') ||
      key.includes('prol_06') ||
      key.includes('m12_06')
    ) {
      return { pitch: 0.82, bassDb: 6.5 };
    }
    if (key.includes('enemy_') || key.includes('jangari') || key.includes('dushman')) {
      return { pitch: 0.84, bassDb: 6.0 };
    }
    if (key.includes('fuqaro')) {
      return { pitch: 0.90, bassDb: 3.5 };
    }
    return { pitch: 0.86, bassDb: 5.5 };
  }

  /** Ovoz faylini oldindan RAM buferiga yuklab dekodlaydi (0ms kechikishsiz ijro uchun) */
  preloadVoiceFile(id) {
    const url = VOICE_FILES[id];
    if (!url || typeof fetch === 'undefined') return Promise.resolve(null);
    if (!this._voiceBufferCache) this._voiceBufferCache = new Map();
    if (!this._voiceInFlight) this._voiceInFlight = new Map();

    if (this._voiceBufferCache.has(id)) {
      return Promise.resolve(this._voiceBufferCache.get(id));
    }
    if (this._voiceInFlight.has(id)) {
      return this._voiceInFlight.get(id);
    }

    const p = fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((arr) => {
        if (!arr || !this.ctx) return null;
        return this.ctx.decodeAudioData(arr.slice(0));
      })
      .then((buf) => {
        if (buf) this._voiceBufferCache.set(id, buf);
        this._voiceInFlight.delete(id);
        return buf || null;
      })
      .catch(() => {
        this._voiceInFlight.delete(id);
        return null;
      });

    this._voiceInFlight.set(id, p);
    return p;
  }

  preloadVoiceIds(ids = []) {
    if (!this.ctx) return;
    const seen = new Set();
    for (const id of ids) {
      if (!id || seen.has(id) || !VOICE_FILES[id]) continue;
      seen.add(id);
      this.preloadVoiceFile(id);
    }
  }

  preloadCoreTacticalVoices() {
    this.preloadVoiceIds([
      'tac_tarpeda_attack',
      'tac_tarpeda_cover',
      'tac_tarpeda_burgut_atk',
      'tac_tarpeda_reload',
      'tac_tarpeda_stim',
      'tac_tarpeda_ammo',
      'tac_tarpeda_airstrike',
      'tac_ali_ack_attack',
      'tac_ali_clear',
      'tac_siroj_ack_cover',
      'tac_siroj_focus',
      'enemy_spot_1',
      'enemy_spot_2',
      'enemy_grenade',
      'enemy_surrender',
      'prol_roar',
      'prol_01_chronicle',
      'prol_02_gen_speech',
      'm01_siroj_open',
      'm01_tarpeda_yes',
    ]);
  }

  _stopActiveVoiceNode(isCombat = false) {
    const key = isCombat ? '_combatVoiceSource' : '_voiceSource';
    const src = this[key];
    if (src) {
      try {
        src.onended = null;
        src.stop();
      } catch {}
      this[key] = null;
    }
    const htmlKey = isCombat ? '_combatVoiceAudio' : '_voiceAudio';
    if (this[htmlKey]) {
      try {
        this[htmlKey].pause();
        this[htmlKey].currentTime = 0;
      } catch {}
      this[htmlKey] = null;
    }
  }

  _isStoryVoicePlaying() {
    if (this._voiceSource) return true;
    if (this._voiceAudio && !this._voiceAudio.paused && !this._voiceAudio.ended) return true;
    return false;
  }

  _playVoiceBuffer(buf, { pitch = 0.86, bassDb = 5.5, gainMul = 1.12, isCombat = false } = {}) {
    if (!this.ctx || !buf) return null;
    if (this.ctx.state === 'suspended') {
      try { this.ctx.resume(); } catch {}
    }
    this._stopActiveVoiceNode(isCombat);
    if (!isCombat) this._stopActiveVoiceNode(true);

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = pitch;

    // Chuqur erkakcha harbiy ko'krak rezonansi + ingichka yuqori chastotalarni yumshatish
    const bass = this.ctx.createBiquadFilter();
    bass.type = 'lowshelf';
    bass.frequency.value = 175;
    bass.gain.value = bassDb;

    const presence = this.ctx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = 2100;
    presence.Q.value = 1.05;
    presence.gain.value = 2.0;

    const deHarsh = this.ctx.createBiquadFilter();
    deHarsh.type = 'highshelf';
    deHarsh.frequency.value = 5400;
    deHarsh.gain.value = -5.5;

    const g = this.ctx.createGain();
    g.gain.value = gainMul;

    src.connect(bass);
    bass.connect(presence);
    presence.connect(deHarsh);
    deHarsh.connect(g);
    g.connect(this.buses.voice || this.master);

    const slot = isCombat ? '_combatVoiceSource' : '_voiceSource';
    this[slot] = src;
    src.onended = () => {
      if (this[slot] === src) this[slot] = null;
    };
    src.start(0);
    return src;
  }

  /** Statik ElevenLabs o'zbekcha ovoz faylini chuqur harbiy tembrda kechikishsiz ijro etadi */
  playVoiceFile(id, speakerName = '') {
    const url = VOICE_FILES[id];
    if (!url) return null;
    const profile = this._getVoicePitchProfile(id, speakerName);
    this._voicePlayToken = (this._voicePlayToken || 0) + 1;
    const myToken = this._voicePlayToken;

    if (this.ctx) {
      if (!this._voiceBufferCache) this._voiceBufferCache = new Map();
      const cached = this._voiceBufferCache.get(id);
      if (cached) {
        return this._playVoiceBuffer(cached, { ...profile, gainMul: 1.15, isCombat: false });
      }
      this._stopActiveVoiceNode(false);
      this._stopActiveVoiceNode(true);
      this.preloadVoiceFile(id).then((buf) => {
        if (!buf || myToken !== this._voicePlayToken) return;
        this._playVoiceBuffer(buf, { ...profile, gainMul: 1.15, isCombat: false });
      });
      return true;
    }

    if (typeof Audio === 'undefined') return null;
    try {
      this._stopActiveVoiceNode(false);
      this._stopActiveVoiceNode(true);
      const a = new Audio(url);
      if ('preservesPitch' in a) a.preservesPitch = false;
      if ('mozPreservesPitch' in a) a.mozPreservesPitch = false;
      if ('webkitPreservesPitch' in a) a.webkitPreservesPitch = false;
      a.playbackRate = profile.pitch;
      const mv = this.volumes.masterVolume ?? 0.85;
      const vv = this.volumes.voiceVolume ?? 0.95;
      a.volume = Math.max(0, Math.min(1, mv * vv));
      this._voiceAudio = a;
      a.play().catch(() => {});
      return a;
    } catch {
      return null;
    }
  }

  /**
   * Jangovar qichqiriqlar va taktik ovozlar (o'qlash, ukol, granata ogohlantirishi, dushman aniqlanishi):
   *  - Asosiy syujet/ratsiya dialogini HECH QACHON uzib qo'ymaydi!
   *  - Oldindan keshlangan Web Audio buferi orqali 0ms kechikish bilan chuqur harbiy ovozda chalinadi.
   */
  playCombatCallout(id, worldPos = null, cooldownMs = 6000) {
    const url = VOICE_FILES[id];
    if (!url) return null;
    if (this._isStoryVoicePlaying()) return null;

    let att = 1.0;
    if (worldPos) {
      const dist = this.listenerPos.distanceTo(worldPos);
      if (dist > 58) return null;
      att = 1 / (1 + dist * dist * 0.0018);
    }

    if (!this._canTrigger(`combat_vo_${id}`, cooldownMs)) return null;
    if (!this._canTrigger('combat_vo_any', 1650)) return null;

    const profile = this._getVoicePitchProfile(id, '');
    if (this.ctx) {
      if (!this._voiceBufferCache) this._voiceBufferCache = new Map();
      const cached = this._voiceBufferCache.get(id);
      if (cached) {
        return this._playVoiceBuffer(cached, { ...profile, gainMul: Math.max(0.18, att * 1.05), isCombat: true });
      }
      this.preloadVoiceFile(id).then((buf) => {
        if (!buf || this._isStoryVoicePlaying()) return;
        this._playVoiceBuffer(buf, { ...profile, gainMul: Math.max(0.18, att * 1.05), isCombat: true });
      });
      return true;
    }

    if (typeof Audio === 'undefined') return null;
    try {
      this._stopActiveVoiceNode(true);
      const a = new Audio(url);
      if ('preservesPitch' in a) a.preservesPitch = false;
      a.playbackRate = profile.pitch;
      const mv = this.volumes.masterVolume ?? 0.85;
      const vv = this.volumes.voiceVolume ?? 0.95;
      a.volume = Math.max(0.05, Math.min(1, mv * vv * att * 0.92));
      this._combatVoiceAudio = a;
      a.play().catch(() => {});
      return a;
    } catch {
      return null;
    }
  }

  playTacticalVoice(id) {
    return this.playCombatCallout(id, null, 2500);
  }

  /** Prolog 1-sahna: 60 nafar askarning tog' bazasida gumburlagan "O'ZBEKISTON BUYUK!" hayqirig'i */
  platoonRoar() {
    this.playVoiceFile('prol_roar');
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.92, 'voice');
    // Ko'krak rezonansli ko'p ovozli xor qatlamlari ("O'-ZBE-KIS-TON — BU-YUK!")
    const freqs = [108, 122, 136, 162, 184];
    for (const f of freqs) {
      this._tone(out, f * 0.96, f * 1.06, 0.48, 0.22, 'sawtooth', 0.0);
      this._tone(out, f * 1.12, f * 0.92, 0.56, 0.26, 'sawtooth', 0.52);
    }
    this._burstNoise(out, 780, 1.4, 0.45, 0.42, 'bandpass', 0.02, 420);
    this._burstNoise(out, 860, 1.3, 0.54, 0.48, 'bandpass', 0.52, 480);
    // Tog' darasi aks-sadosi
    this._burstNoise(out, 520, 1.1, 0.65, 0.20, 'bandpass', 1.02, 310);
  }

  /** Vertolyotdan arqon (fast-rope) orqali pastga sirg'alib tushish tovushi */
  ropeRappel() {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.55, 'sfx');
    this._burstNoise(out, 1650, 2.2, 1.35, 0.36, 'bandpass', 0.0, 920);
    this._tone(out, 320, 140, 1.25, 0.16, 'triangle', 0.05);
  }

  /** 10-bob: Eshikka portlovchi zaryad o'rnatish va kuchli shturm portlashi */
  breachChargePlant() {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 0.55, 'sfx');
    this._burstNoise(out, 1200, 1.8, 0.14, 0.32, 'bandpass', 0);
    this._tone(out, 980, 980, 0.07, 0.36, 'sine', 0.18);
    this._tone(out, 1320, 1320, 0.07, 0.38, 'sine', 0.34);
    this._tone(out, 1760, 1760, 0.12, 0.45, 'sine', 0.50);
  }

  doorBreachBlast(worldPos = null) {
    if (!this.ctx) return;
    const out = this._spatialOut(worldPos, 1.55, 'weapon', 1.0);
    this._burstNoise(out, 1800, 0.65, 1.15, 1.38, 'lowpass', 0, 65, true);
    this._tone(out, 128, 24, 0.78, 1.42, 'sine');
    this._burstNoise(out, 3400, 1.5, 0.32, 0.58, 'bandpass', 0.06, 900);
  }

  /** 12-bob: Sirojning so'nggi kuchi bilan pichoq zarbasi */
  knifeStrike(worldPos = null) {
    if (!this.ctx) return;
    const out = this._spatialOut(worldPos, 0.85, 'sfx');
    this._tone(out, 2800, 1150, 0.11, 0.34, 'triangle', 0);
    this._burstNoise(out, 3800, 2.4, 0.14, 0.48, 'bandpass', 0.02, 1200);
    this._tone(out, 165, 58, 0.18, 0.52, 'sine', 0.04);
  }

  /**
   * Yaqin RPG / BTR pistirma portlashida haqiqiy kontuziya (Shell-Shock) effekti:
   *  - Barcha tashqi tovushlar vaqtincha bo'g'iladi (340 Hz low-pass -> asta 20000 Hz ga ochiladi)
   *  - Quloqda ingichka chiyillash (tinnitus) va og'ir yurak urishi (lub-dub) eshitiladi
   */
  shellShock(durationSec = 3.5) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterFilter) {
      const f = this.masterFilter.frequency;
      f.cancelScheduledValues(now);
      f.setValueAtTime(320, now);
      f.exponentialRampToValueAtTime(950, now + durationSec * 0.45);
      f.exponentialRampToValueAtTime(20000, now + durationSec);
    }

    // Ingichka quloq chiyillashi (Tinnitus — 3850 Hz)
    const tinOsc = this.ctx.createOscillator();
    const tinGain = this.ctx.createGain();
    tinOsc.type = 'sine';
    tinOsc.frequency.setValueAtTime(3860, now);
    tinGain.gain.setValueAtTime(0.0001, now);
    tinGain.gain.linearRampToValueAtTime(0.095, now + 0.08);
    tinGain.gain.exponentialRampToValueAtTime(0.0008, now + durationSec * 0.95);
    tinOsc.connect(tinGain);
    tinGain.connect(this.ctx.destination);
    tinOsc.start(now);
    tinOsc.stop(now + durationSec);

    // Ko'krakda og'ir yurak urishi (3 marta lub-dub)
    const sfxOut = this.buses.sfx || this.master;
    for (let i = 0; i < 3; i++) {
      const t0 = now + 0.22 + i * 0.88;
      this._tone(sfxOut, 68, 34, 0.18, 0.62, 'sine', t0 - now);
      this._tone(sfxOut, 56, 28, 0.22, 0.46, 'sine', (t0 - now) + 0.24);
    }
  }

  /** Qorong'u va salobatli WALERON logotipi chiqish zarbi */
  logoImpact() {
    if (!this.ctx) return;
    const out = this._spatialOut(null, 1.15, 'music');
    this._tone(out, 92, 28, 2.6, 0.92, 'sine', 0);
    this._tone(out, 65.41, 65.41, 3.2, 0.36, 'sawtooth', 0.08);
    this._tone(out, 130.81, 128.0, 2.9, 0.24, 'triangle', 0.12);
    this._burstNoise(out, 420, 0.7, 1.8, 0.42, 'lowpass', 0, 95);
  }

  /** 12-Qism Finali va Xotira Ekrani uchun Original Qayg'uli Orkestr Elegiyasi */
  playMemorialElegy() {
    if (!this.ctx || this.elegyTimer) return;
    this.stopMenuMusic();
    const chords = [
      [146.83, 220.00, 293.66, 349.23],
      [116.54, 174.61, 233.08, 293.66],
      [130.81, 196.00, 261.63, 329.63],
      [110.00, 164.81, 220.00, 277.18],
    ];
    let step = 0;

    const playChord = () => {
      if (!this.ctx) return;
      const notes = chords[step % chords.length];
      step++;
      const c = this.ctx;
      const now = c.currentTime;
      for (const freq of notes) {
        const osc = c.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);

        const str = c.createOscillator();
        str.type = 'triangle';
        str.frequency.setValueAtTime(freq * 1.002, now);

        const flt = c.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.value = 620;

        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.055, now + 1.6);
        g.gain.exponentialRampToValueAtTime(0.001, now + 4.6);

        osc.connect(flt); str.connect(flt);
        flt.connect(g);
        g.connect(this.buses.music || this.master);
        osc.start(now); str.start(now);
        osc.stop(now + 4.7); str.stop(now + 4.7);
      }
    };

    playChord();
    this.elegyTimer = setInterval(playChord, 4200);
  }

  stopMemorialElegy() {
    if (this.elegyTimer) {
      clearInterval(this.elegyTimer);
      this.elegyTimer = null;
    }
  }

  /**
   * `intro/` papkasidan o'rnatilgan original WALERON kinematografik musiqasini (`/audio/waleron_theme.mp3`)
   * silliq fade-in bilan ijro etadi (1-qism/Prolog boshlanishi va 12-bob yakuni uchun).
   */
  playWaleronTheme({ loop = false, fadeInSec = 1.35, onEnded = null } = {}) {
    this.stopMenuMusic();
    this.stopMemorialElegy();
    this.stopWaleronTheme(0);

    if (typeof Audio === 'undefined') {
      if (onEnded) setTimeout(onEnded, 4200);
      return null;
    }

    try {
      const audio = new Audio('/audio/waleron_theme.mp3');
      audio.preload = 'auto';
      audio.loop = !!loop;
      audio.volume = 0;
      this.waleronThemeAudio = audio;
      this.waleronThemeEndCb = onEnded;

      const mVol = this.volumes.masterVolume ?? 0.85;
      const musVol = Math.max(0.68, this.volumes.musicVolume ?? 0.78);
      const targetVol = Math.max(0, Math.min(1, mVol * musVol));

      const handleEnd = () => {
        if (this.waleronThemeAudio !== audio) return;
        const cb = this.waleronThemeEndCb;
        this.waleronThemeEndCb = null;
        cb?.();
      };
      audio.addEventListener('ended', handleEnd, { once: true });

      const startFade = () => {
        if (this.waleronThemeAudio !== audio) return;
        const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const durMs = Math.max(120, fadeInSec * 1000);
        const step = () => {
          if (this.waleronThemeAudio !== audio || audio.paused) return;
          const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
          const k = Math.min(1, (now - t0) / durMs);
          audio.volume = targetVol * (k * k * (3 - 2 * k));
          if (k < 1 && typeof requestAnimationFrame === 'function') {
            this.waleronThemeFadeRaf = requestAnimationFrame(step);
          }
        };
        if (typeof requestAnimationFrame === 'function') {
          this.waleronThemeFadeRaf = requestAnimationFrame(step);
        } else {
          audio.volume = targetVol;
        }
      };

      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(startFade).catch(() => {
          // Brauzer avto-ijroni bloklagan bo'lsa birinchi klik/klavishda darhol yoqiladi
          const unlock = () => {
            if (this.waleronThemeAudio === audio) {
              audio.play().then(startFade).catch(() => {});
            }
          };
          window.addEventListener('pointerdown', unlock, { once: true });
          window.addEventListener('keydown', unlock, { once: true });
        });
      } else {
        startFade();
      }
      return audio;
    } catch {
      if (onEnded) setTimeout(onEnded, 4500);
      return null;
    }
  }

  stopWaleronTheme(fadeOutSec = 0.7) {
    if (this.waleronThemeFadeRaf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.waleronThemeFadeRaf);
      this.waleronThemeFadeRaf = 0;
    }
    this.waleronThemeEndCb = null;
    const audio = this.waleronThemeAudio;
    if (!audio) return;
    this.waleronThemeAudio = null;

    if (fadeOutSec <= 0.02 || audio.paused || typeof requestAnimationFrame !== 'function') {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {}
      return;
    }

    const startVol = audio.volume;
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const durMs = fadeOutSec * 1000;
    const fadeOut = () => {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const k = Math.min(1, (now - t0) / durMs);
      try {
        audio.volume = Math.max(0, startVol * (1 - k));
        if (k < 1) {
          requestAnimationFrame(fadeOut);
        } else {
          audio.pause();
          audio.currentTime = 0;
        }
      } catch {}
    };
    requestAnimationFrame(fadeOut);
  }
  /**
   * Final xayrlashuv sahnasi uchun barcha jang, shamol, radio va musiqa tovushlarini
   * silliq so'ndirib to'liq jimlik holatiga o'tkazadi.
   */
  fadeOutAllForSilence(fadeSec = 1.0) {
    this.stopMenuMusic();
    this.stopMemorialElegy();
    this.stopNightWind();
    this.stopBaseSiren();
    this.stopGeneratorHum();
    this.stopVehicleEngine();
    this.stopWaleronTheme(Math.min(0.6, fadeSec));

    this._voicePlayToken = (this._voicePlayToken || 0) + 1;
    this._stopActiveVoiceNode(false);
    this._stopActiveVoiceNode(true);

    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      const g = this.master.gain;
      try {
        g.cancelScheduledValues(now);
        g.setValueAtTime(Math.max(0.0001, g.value), now);
        if (fadeSec > 0.02) {
          g.exponentialRampToValueAtTime(0.0001, now + fadeSec);
        } else {
          g.setValueAtTime(0.0001, now);
        }
      } catch {}
    }
  }

  /** Asosiy menyuga yoki yangi missiyaga qaytganda master ovozni tiklaydi */
  restoreMasterVolume() {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const target = this.volumes.masterVolume ?? 0.85;
    try {
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(target, now);
    } catch {
      this.master.gain.value = target;
    }
    this._syncBusGains();
  }
}

export const sound = new SoundEngine();
