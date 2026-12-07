import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

/**
 * WALERON — Modular AssetRegistry (3D GLB/GLTF modellar + Audio/Voice-Over fayllar uchun).
 *  - public/models/*.glb modellarini asinxron va xatosiz yuklaydi (kesh + deduplikatsiya).
 *  - Sketchfab/FBX/OBJ dan eksport qilingan har xil o'lcham va o'qdagi GLB modellarni
 *    real Box3 orqali avtomatik normallashtiradi (o'lcham, markaz, yer tekisligi y=0, yo'nalish).
 *  - SkinnedMesh modellarni SkeletonUtils.clone orqali xavfsiz klonlaydi.
 *  - Model yuklanib bo'lishi bilan protsedural model o'rniga uzluksiz (hot-swap) ulanadi.
 */
class AssetRegistry {
  constructor() {
    this.loader = new GLTFLoader();
    this.cache = new Map();        // key -> THREE.Group (original loaded gltf.scene)
    this.pending = new Map();      // key -> Promise<THREE.Group|null>
    this.urls = new Map();         // key -> '/models/...'
    this.audioBuffers = new Map(); // key -> AudioBuffer
    this.audioUrls = new Map();    // key -> '/audio/...'
    this.voiceUrls = new Map();    // dialogueId -> '/audio/voices/...'

    // 1. OPER 707 Qurollari va Harbiy Texnikalari (modellar/ -> public/models/)
    this.registerModel('weapon_ak74', '/models/ak74.glb');
    this.registerModel('weapon_svd', '/models/svd.glb');
    this.registerModel('weapon_pkm', '/models/pkm.glb');
    this.registerModel('weapon_pkp', '/models/pkp.glb');
    this.registerModel('weapon_vityaz', '/models/vityaz.glb');
    this.registerModel('weapon_sr3m', '/models/sr3m.glb');
    this.registerModel('weapon_rpg', '/models/rpg7.glb');
    this.registerModel('vehicle_btr80', '/models/btr80.glb');
    this.registerModel('vehicle_btr80ak', '/models/btr80ak.glb');
    this.registerModel('vehicle_mrap', '/models/mrap.glb');
    this.registerModel('vehicle_xm8_tank', '/models/xm8_tank.glb');
    this.registerModel('aircraft_mi35m', '/models/mi35m.glb');

    // 2. Dushman Qurollari, F-1 Granatasi va Og'ir Zirhli Texnikalari (dushman/ -> public/models/)
    this.registerModel('weapon_enemy_aksu', '/models/enemy_aksu.glb');
    this.registerModel('weapon_orsis', '/models/orsis_t5000.glb');
    this.registerModel('weapon_lebedev', '/models/lebedev_pistol.glb');
    this.registerModel('weapon_enemy_rpg', '/models/enemy_rpg7.glb');
    this.registerModel('proj_f1_grenade', '/models/f1_grenade.glb');
    this.registerModel('vehicle_enemy_tank', '/models/enemy_type10_tank.glb');
    this.registerModel('vehicle_enemy_tunguska', '/models/enemy_tunguska.glb');

    // 3. Personajlar — OPER 707 Qahramonlari, Sariosiyo Harbiylari, Tog' Jangarilari va Azam Kartel Guruhi (15 ta real GLB!)
    this.registerModel('char_tarpeda', '/models/characters/tarpeda.glb');
    this.registerModel('char_kapitan_ali', '/models/characters/kapitan_ali.glb');
    this.registerModel('char_siroj_pulatov', '/models/characters/siroj_pulatov.glb');
    this.registerModel('char_mayor_akrom', '/models/characters/mayor_akrom.glb');
    this.registerModel('char_azam_kartel', '/models/characters/azam_kartel.glb');
    this.registerModel('char_kartel_juggernaut', '/models/characters/kartel_juggernaut.glb');
    this.registerModel('char_militant_commander', '/models/characters/militant_commander.glb');
    this.registerModel('char_kartel_elite', '/models/characters/kartel_elite.glb');
    this.registerModel('char_kartel_assault', '/models/characters/kartel_assault.glb');
    this.registerModel('char_kartel_sniper', '/models/characters/kartel_sniper.glb');
    this.registerModel('char_sariosiyo_assault', '/models/characters/sariosiyo_assault.glb');
    this.registerModel('char_sariosiyo_officer', '/models/characters/sariosiyo_officer.glb');
    this.registerModel('char_sariosiyo_recon', '/models/characters/sariosiyo_recon.glb');
    this.registerModel('char_militant_rpg', '/models/characters/militant_rpg.glb');
    this.registerModel('char_militant_assault', '/models/characters/militant_assault.glb');

    // 4. Harbiy Muhit Obyektlari (personaj/oqdori qutisi.glb -> public/models/ammo_crate.glb)
    this.registerModel('prop_ammo_crate', '/models/ammo_crate.glb');
  }

  /** 3D GLB model manzilini ro'yxatdan o'tkazish */
  register(key, url) {
    this.urls.set(key, url);
  }

  registerModel(key, url) {
    this.urls.set(key, url);
  }

  /** Qurol yoki atrof-muhit audio namunasini ro'yxatdan o'tkazish */
  registerAudio(key, url) {
    this.audioUrls.set(key, url);
  }

  /** O'zbek tilidagi yozib olingan personaj ovoz replikasini ro'yxatdan o'tkazish */
  registerVoice(lineId, url) {
    this.voiceUrls.set(lineId, url);
  }

  hasModel(key) {
    return this.cache.has(key);
  }

  hasAudio(key) {
    return this.audioBuffers.has(key);
  }

  hasVoice(lineId) {
    return this.audioBuffers.has(`voice:${lineId}`);
  }

  getAudioBuffer(key) {
    return this.audioBuffers.get(key) || null;
  }

  getVoiceBuffer(lineId) {
    return this.audioBuffers.get(`voice:${lineId}`) || null;
  }

  /** Bitta GLB modelni xavfsiz va keshlangan holda yuklash */
  loadModel(key) {
    if (this.cache.has(key)) return Promise.resolve(this.cache.get(key));
    if (this.pending.has(key)) return this.pending.get(key);

    const url = this.urls.get(key);
    if (!url) return Promise.resolve(null);

    const p = new Promise((resolve) => {
      try {
        this.loader.load(
          url,
          (gltf) => {
            const root = gltf?.scene || null;
            if (root) {
              this._sanitizeLoadedScene(root);
              this.cache.set(key, root);
            }
            this.pending.delete(key);
            resolve(root);
          },
          undefined,
          (err) => {
            console.warn(`[WALERON Assets] GLB yuklanmadi (${key}: ${url}):`, err?.message || err);
            this.pending.delete(key);
            resolve(null);
          }
        );
      } catch {
        this.pending.delete(key);
        resolve(null);
      }
    });

    this.pending.set(key, p);
    return p;
  }

  _downscaleTextureIfHuge(tex, maxDim = 1024) {
    if (!tex || !tex.image || tex.userData?._downscaled) return;
    const img = tex.image;
    const w = img.width || img.videoWidth || 0;
    const h = img.height || img.videoHeight || 0;
    if (w <= maxDim && h <= maxDim) return;
    try {
      const scale = maxDim / Math.max(w, h);
      const nw = Math.max(64, Math.round(w * scale));
      const nh = Math.max(64, Math.round(h * scale));
      const c = document.createElement('canvas');
      c.width = nw;
      c.height = nh;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0, nw, nh);
      tex.image = c;
      tex.userData = { ...(tex.userData || {}), _downscaled: true };
      tex.needsUpdate = true;
    } catch {
      // Xavfsiz fallback
    }
  }

  _sanitizeLoadedScene(root) {
    const seenTex = new Set();
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (obj.isSkinnedMesh) {
        obj.frustumCulled = false;
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        // 4K Sketchfab teksturalarini 1024px gacha optimallashtirib, VRAM va qotishni 80% kamaytirish
        for (const tKey of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) {
          const t = m[tKey];
          if (t && !seenTex.has(t)) {
            seenTex.add(t);
            this._downscaleTextureIfHuge(t, 1024);
          }
        }
        if (typeof m.metalness === 'number' && m.metalness > 0.85) {
          m.metalness = 0.72;
        }
        if (typeof m.roughness === 'number' && m.roughness < 0.15) {
          m.roughness = 0.25;
        }
        if ('envMapIntensity' in m) {
          m.envMapIntensity = 1.1;
        }
        m.needsUpdate = true;
      }
    });
  }

  /**
   * Yuklangan GLB modelni real o'yin o'lchami va yo'nalishiga normallashtirib klonlaydi:
   *  - mode: 'weapon'    -> stvolni -Z o'qiga buradi, targetLength ga keltiradi, ko'rinishni sozlaydi
   *  - mode: 'vehicle'   -> uzun o'qni Z ga buradi, targetLength ga keltiradi, g'ildiraklar y=0 da
   *  - mode: 'character' -> balandlikni targetHeight (1.82m) ga keltiradi, oyoqlar y=0 da
   */
  cloneNormalized(key, {
    mode = 'generic',
    targetLength = 1.0,
    targetHeight = 1.82,
    rotY = 0,
    rotX = 0,
    offset = null,
    isViewmodel = false,
  } = {}) {
    const src = this.cache.get(key);
    if (!src) return null;

    const clone = cloneSkinned(src);
    clone.updateMatrixWorld(true);

    const wrapper = new THREE.Group();
    const pivot = new THREE.Group();
    pivot.add(clone);
    wrapper.add(pivot);

    // 1. Dastlabki Box3 orqali uzun o'qni aniqlash
    let box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    box.getSize(size);

    if (size.x < 1e-5 && size.y < 1e-5 && size.z < 1e-5) {
      return null;
    }

    if (mode === 'weapon') {
      // Agar qurol X o'qi bo'ylab cho'zilgan bo'lsa, uni -Z (old) o'qiga 90° buramiz
      if (size.x > size.z * 1.15) {
        pivot.rotation.y = Math.PI / 2 + rotY;
      } else {
        pivot.rotation.y = rotY;
      }
      if (rotX) pivot.rotation.x = rotX;
    } else if (mode === 'vehicle') {
      // Transport uzun o'qini Z ga moslash
      if (size.x > size.z * 1.15) {
        pivot.rotation.y = Math.PI / 2 + rotY;
      } else {
        pivot.rotation.y = rotY;
      }
    } else if (mode === 'character') {
      // Agar personaj Z o'qida yotgan holda eksport qilingan bo'lsa (masalan enemy_csgo.glb), tik turg'azamiz
      if (size.z > size.y * 1.35) {
        pivot.rotation.x = -Math.PI / 2;
      } else if (rotX) {
        pivot.rotation.x = rotX;
      }
      pivot.rotation.y = rotY;
    }

    wrapper.updateMatrixWorld(true);
    wrapper.traverse((o) => {
      if (o.isSkinnedMesh && o.skeleton) o.skeleton.update();
    });
    box = new THREE.Box3().setFromObject(pivot);
    box.getSize(size);
    const center = new THREE.Vector3();
    box.getCenter(center);

    // 2. Masshtablash
    let scale = 1;
    if (mode === 'character') {
      scale = size.y > 1e-4 ? (targetHeight / size.y) : 1;
    } else if (mode === 'weapon' || mode === 'vehicle') {
      const horizMax = Math.max(size.x, size.z, size.y * 0.5);
      scale = horizMax > 1e-4 ? (targetLength / horizMax) : 1;
    } else if (targetLength && targetLength !== 1.0) {
      const maxDim = Math.max(size.x, size.y, size.z);
      scale = maxDim > 1e-4 ? (targetLength / maxDim) : 1;
    }
    pivot.scale.setScalar(scale);

    // 3. Markazlash va y=0 ga o'rnatish
    wrapper.updateMatrixWorld(true);
    wrapper.traverse((o) => {
      if (o.isSkinnedMesh && o.skeleton) o.skeleton.update();
    });
    box = new THREE.Box3().setFromObject(pivot);
    box.getCenter(center);

    if (mode === 'character' || mode === 'vehicle') {
      pivot.position.set(-center.x, -box.min.y, -center.z);
    } else {
      pivot.position.set(-center.x, -center.y, -center.z);
    }

    if (offset) {
      wrapper.position.set(offset.x || 0, offset.y || 0, offset.z || 0);
    }

    if (isViewmodel) {
      wrapper.traverse((o) => {
        if (o.isMesh) {
          o.frustumCulled = false;
          o.castShadow = false;
          o.receiveShadow = false;
        }
      });
    }

    return wrapper;
  }

  /**
   * Model yuklanishini kutib, tayyor bo'lganda normallashtirilgan klonni callback orqali qaytaradi.
   * Keshda bor bo'lsa darhol sinxron ishlaydi.
   */
  attachWhenReady(key, opts, onReady, onUnavailable) {
    if (this.cache.has(key)) {
      const m = this.cloneNormalized(key, opts);
      if (m) onReady(m);
      else onUnavailable?.();
      return;
    }
    this.loadModel(key).then((loaded) => {
      const m = loaded ? this.cloneNormalized(key, opts) : null;
      if (m) onReady(m);
      else onUnavailable?.();
    });
  }

  /**
   * Faqat audio namunalarni oldindan yuklaydi; og'ir GLB modellar esa kerak bo'lganda
   * (on-demand) yuklanib, sahna ochilishini sekinlashtirmaydi.
   */
  async preloadAll(audioCtx = null) {
    const tasks = [];

    // BTR-80 menyuda darhol ko'ringani uchun birinchi navbatda yuklanadi
    this.loadModel('vehicle_btr80');

    if (audioCtx && typeof fetch === 'function') {
      const decodeEntry = async (storeKey, url) => {
        if (this.audioBuffers.has(storeKey)) return;
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          const buf = await audioCtx.decodeAudioData(arr);
          this.audioBuffers.set(storeKey, buf);
        } catch {
          // Audio fayl topilmasa xavfsiz Web Audio sinteziga qaytiladi
        }
      };

      for (const [key, url] of this.audioUrls.entries()) {
        tasks.push(decodeEntry(key, url));
      }
      for (const [lineId, url] of this.voiceUrls.entries()) {
        tasks.push(decodeEntry(`voice:${lineId}`, url));
      }
    }

    await Promise.all(tasks);
  }

  create(key, proceduralBuilder) {
    if (this.cache.has(key)) {
      return cloneSkinned(this.cache.get(key));
    }
    return proceduralBuilder();
  }
}

export const assets = new AssetRegistry();
