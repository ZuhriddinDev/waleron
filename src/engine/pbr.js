import * as THREE from 'three';

/**
 * WALERON UZB — Yuqori sifatli Protsedural PBR Tekstura, Material va Geologik Tog'/Qoya Geometriyasi kutubxonasi.
 */
class PBRLibrary {
  constructor() {
    this.texCache = new Map();
    this.geoCache = new Map();
    this.matCache = new Map();
    this.anisotropy = 8;
    this.texSize = 512;
    this.envTexture = null;
  }

  configureQuality(textureQuality = 'HIGH', maxAniso = 8) {
    const targetSize = textureQuality === 'LOW' ? 128 : textureQuality === 'MEDIUM' ? 256 : 512;
    this.anisotropy = textureQuality === 'LOW' ? 1 : textureQuality === 'MEDIUM' ? Math.min(4, maxAniso) : Math.min(8, maxAniso);
    if (targetSize !== this.texSize) {
      this.texSize = targetSize;
      for (const tex of this.texCache.values()) {
        tex.anisotropy = this.anisotropy;
        tex.needsUpdate = true;
      }
    }
  }

  buildEnvironment(webglRenderer) {
    if (this.envTexture) return this.envTexture;
    try {
      const pmrem = new THREE.PMREMGenerator(webglRenderer);
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0x161f2b);

      const skyDome = new THREE.Mesh(
        new THREE.SphereGeometry(20, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0x4a607a, side: THREE.BackSide })
      );
      const groundHalf = new THREE.Mesh(
        new THREE.SphereGeometry(19.5, 16, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
        new THREE.MeshBasicMaterial({ color: 0x1a1c18, side: THREE.BackSide })
      );
      const keyStrip = new THREE.Mesh(
        new THREE.PlaneGeometry(15, 5),
        new THREE.MeshBasicMaterial({ color: 0xffe3bd, side: THREE.DoubleSide })
      );
      keyStrip.position.set(9, 11, -8);
      keyStrip.lookAt(0, 0, 0);

      const coolStrip = new THREE.Mesh(
        new THREE.PlaneGeometry(12, 4),
        new THREE.MeshBasicMaterial({ color: 0x9ec5ff, side: THREE.DoubleSide })
      );
      coolStrip.position.set(-10, 7, 8);
      coolStrip.lookAt(0, 0, 0);

      envScene.add(skyDome, groundHalf, keyStrip, coolStrip);
      this.envTexture = pmrem.fromScene(envScene, 0.04).texture;
      pmrem.dispose();
    } catch {
      this.envTexture = null;
    }
    return this.envTexture;
  }

  _getCanvasTex(key, repeatX, repeatY, isSRGB, painter, size = 512) {
    const fullKey = `${key}_${repeatX}_${repeatY}_${size}`;
    if (this.texCache.has(fullKey)) return this.texCache.get(fullKey);

    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    painter(g, size);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = this.anisotropy;
    if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
    this.texCache.set(fullKey, tex);
    return tex;
  }

  /** Qatlamli granit va singan tog' jinsi (Albedo + Bump + Roughness) */
  rockTextures(repX = 2, repY = 2) {
    const map = this._getCanvasTex('rock_v2_alb', repX, repY, true, (g, s) => {
      g.fillStyle = '#686f78';
      g.fillRect(0, 0, s, s);
      // Gorizontal geologik tog' qatlamlari (strata)
      for (let y = 0; y < s; y += 4) {
        const band = Math.sin(y * 0.055) * 18 + Math.cos(y * 0.17) * 9;
        const v = Math.max(48, Math.min(148, Math.round(98 + band)));
        g.fillStyle = `rgba(${v},${v + 2},${v + 5},0.48)`;
        g.fillRect(0, y, s, 4);
      }
      // Tosh donalari va lishaynik dog'lari
      for (let i = 0; i < 4200; i++) {
        const x = (i * 131) % s;
        const y = (i * 79 + Math.floor(i / 64) * 11) % s;
        const w = 2 + (i % 10);
        const h = 2 + (i % 5);
        const v = 64 + ((i * 37) % 82);
        g.fillStyle = i % 19 === 0
          ? 'rgba(84,96,74,0.32)'
          : `rgba(${v},${v + 2},${v + 6},0.55)`;
        g.fillRect(x, y, w, h);
      }
      // Chuqur tosh yoriqlari
      g.strokeStyle = 'rgba(18,21,26,0.62)';
      g.lineWidth = 2.0;
      for (let k = 0; k < 28; k++) {
        g.beginPath();
        let cx = (k * 67) % s, cy = (k * 97) % s;
        g.moveTo(cx, cy);
        for (let st = 0; st < 7; st++) {
          cx += 16 + ((k * 3 + st * 7) % 18);
          cy += ((k * 5 + st * 11) % 22) - 10;
          g.lineTo(cx, cy);
        }
        g.stroke();
      }
    });

    const bump = this._getCanvasTex('rock_v2_bmp', repX, repY, false, (g, s) => {
      g.fillStyle = '#808080';
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 4800; i++) {
        const v = 38 + ((i * 53) % 180);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect((i * 109) % s, (i * 73) % s, 2 + (i % 7), 2 + (i % 5));
      }
      g.strokeStyle = '#181818';
      g.lineWidth = 2.2;
      for (let k = 0; k < 24; k++) {
        g.beginPath();
        let cx = (k * 67) % s, cy = (k * 97) % s;
        g.moveTo(cx, cy);
        for (let st = 0; st < 6; st++) {
          cx += 18 + ((k + st) % 14);
          cy += ((k * st) % 18) - 9;
          g.lineTo(cx, cy);
        }
        g.stroke();
      }
    });
    return { map, bumpMap: bump };
  }

  surfaceRoughness(key, repX, repY, base, variation) {
    return this._getCanvasTex(`rough_${key}`, repX, repY, false, (g, size) => {
      g.fillStyle = `rgb(${base},${base},${base})`;
      g.fillRect(0, 0, size, size);
      for (let i = 0; i < 1450; i++) {
        const value = base - ((i * 27) % variation);
        g.fillStyle = `rgb(${value},${value},${value})`;
        g.fillRect((i * 97) % size, (i * 127) % size, 2 + (i % 5), 2);
      }
    }, 128);
  }

  /** Haqiqiy tog' tuprog'i, shag'al va g'ildirak izli yo'l teksturasi */
  groundTextures(repX = 18, repY = 64) {
    const map = this._getCanvasTex('soil_v2_alb', repX, repY, true, (g, s) => {
      g.fillStyle = '#787568';
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 6500; i++) {
        const x = (i * 83) % s, y = (i * 139) % s;
        const r = 1 + (i % 5);
        g.fillStyle = i % 4 === 0
          ? 'rgba(146,138,120,0.48)'
          : i % 3 === 0
            ? 'rgba(56,58,52,0.50)'
            : 'rgba(108,102,86,0.38)';
        g.fillRect(x, y, r, r);
      }
      // Mayda toshchalar (pebbles)
      for (let p = 0; p < 340; p++) {
        const px = (p * 149) % s, py = (p * 211) % s;
        const pr = 2 + (p % 4);
        g.fillStyle = p % 2 === 0 ? 'rgba(165,162,152,0.55)' : 'rgba(42,44,40,0.5)';
        g.beginPath();
        g.arc(px, py, pr, 0, Math.PI * 2);
        g.fill();
      }
    });

    const bump = this._getCanvasTex('soil_v2_bmp', repX, repY, false, (g, s) => {
      g.fillStyle = '#808080';
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 5500; i++) {
        const v = 45 + ((i * 61) % 165);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect((i * 89) % s, (i * 127) % s, 2 + (i % 4), 2 + (i % 4));
      }
    });
    return { map, bumpMap: bump, roughnessMap: this.surfaceRoughness('soil', repX, repY, 250, 38) };
  }

  woodTextures(repX = 1, repY = 1) {
    const map = this._getCanvasTex('wood_v2_alb', repX, repY, true, (g, s) => {
      g.fillStyle = '#824c25';
      g.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        const wave = Math.sin(y * 0.09) * 16 + Math.cos(y * 0.27) * 6;
        const shade = Math.floor(108 + Math.sin(y * 0.24 + wave * 0.18) * 30);
        g.fillStyle = `rgba(${shade + 32}, ${Math.floor(shade * 0.58)}, ${Math.floor(shade * 0.28)}, 0.62)`;
        g.fillRect(0, y, s, 2);
      }
    }, 256);
    return { map };
  }

  concreteTextures(repX = 2, repY = 2) {
    const map = this._getCanvasTex('conc_v2_alb', repX, repY, true, (g, s) => {
      g.fillStyle = '#787f88';
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 3200; i++) {
        const v = 86 + ((i * 31) % 68);
        g.fillStyle = `rgba(${v},${v + 2},${v + 4},0.52)`;
        g.fillRect((i * 83) % s, (i * 47) % s, 2 + (i % 5), 2 + (i % 5));
      }
      g.strokeStyle = 'rgba(32,36,42,0.45)';
      g.lineWidth = 2;
      g.strokeRect(3, 3, s - 6, s - 6);
      g.beginPath(); g.moveTo(0, s / 2); g.lineTo(s, s / 2); g.stroke();
    }, 256);
    return {
      map,
      bumpMap: this.surfaceRoughness('concrete_grain', repX, repY, 170, 42),
      roughnessMap: this.surfaceRoughness('concrete', repX, repY, 242, 30),
    };
  }

  fabricTextures(repX = 2, repY = 2) {
    const bump = this._getCanvasTex('fab_v2_bmp', repX, repY, false, (g, s) => {
      g.fillStyle = '#808080';
      g.fillRect(0, 0, s, s);
      g.fillStyle = '#a2a2a2';
      for (let y = 0; y < s; y += 4) g.fillRect(0, y, s, 2);
      g.fillStyle = '#5e5e5e';
      for (let x = 0; x < s; x += 4) g.fillRect(x, 0, 2, s);
    }, 256);
    return { bumpMap: bump };
  }

  gunmetalTextures() {
    const bump = this._getCanvasTex('metal_v2_bmp', 2, 2, false, (g, s) => {
      g.fillStyle = '#808080';
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 1400; i++) {
        const v = 98 + (i % 56);
        g.fillStyle = `rgba(${v},${v},${v},0.42)`;
        g.fillRect((i * 53) % s, (i * 97) % s, 18, 1);
      }
    }, 256);
    return { bumpMap: bump, roughnessMap: this.surfaceRoughness('gunmetal', 2, 2, 244, 68) };
  }

  /**
   * Murakkab qirrali tabiiy tog' qoyasi va xarsangtosh geometriyasi (oddiy shar/dodekaedr emas!).
   * Ko'p oktavali ridge-shovqin + qatlamli pog'onalar bilan haqiqiy singan qoya shaklini beradi.
   */
  getRockGeometry(variant = 0, detail = 2) {
    const key = `rock_geo_${variant}_${detail}`;
    if (this.geoCache.has(key)) return this.geoCache.get(key);

    const base = new THREE.IcosahedronGeometry(1, detail);
    const geo = base.index ? base.toNonIndexed() : base;
    if (geo !== base) base.dispose();

    const pos = geo.attributes.position;
    const s1 = 1.7 + variant * 1.13;
    const s2 = 2.9 + variant * 0.71;

    // Har bir uchburchak cho'qqisini deterministik 3D maydon bo'yicha siljitish
    const displace = (x, y, z) => {
      const ridge1 = 1.0 - Math.abs(Math.sin(x * 2.1 + s1) * Math.cos(z * 1.9 - s2));
      const ridge2 = Math.sin(x * 4.3 - y * 3.1 + s2) * 0.16;
      const strata = Math.floor((y + 1.2) * 3.5) * 0.045; // Gorizontal tosh pog'onasi
      const flatBottom = y < -0.45 ? (y + 0.45) * 0.55 : 0;
      const scale = 0.76 + ridge1 * 0.36 + ridge2 + strata;
      return [
        x * scale,
        (y * scale) + flatBottom,
        z * scale,
      ];
    };

    for (let i = 0; i < pos.count; i++) {
      const [nx, ny, nz] = displace(pos.getX(i), pos.getY(i), pos.getZ(i));
      pos.setXYZ(i, nx, ny, nz);
    }
    geo.computeVertexNormals();
    this.geoCache.set(key, geo);
    return geo;
  }

  /** Uzoq tog' tizmalari uchun o'tkir qirrali cho'qqi geometriyasi (qorli/toshli vertex ranglari bilan) */
  getMountainPeakGeometry(variant = 0) {
    const key = `peak_geo_${variant}`;
    if (this.geoCache.has(key)) return this.geoCache.get(key);

    const radial = 14;
    const heightSegs = 8;
    const base = new THREE.ConeGeometry(1, 1, radial, heightSegs, true);
    const geo = base.toNonIndexed();
    base.dispose();

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const seed = variant * 2.3 + 1.1;

    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i) + 0.5; // 0..1
      let z = pos.getZ(i);

      const ang = Math.atan2(z, x);
      const ridge = Math.abs(Math.cos(ang * 3 + seed)) * 0.28 + Math.sin(ang * 5 - seed) * 0.12;
      const radMul = 1.0 + ridge * (1.0 - y * 0.65);
      x *= radMul;
      z *= radMul;
      y += Math.sin(ang * 4 + y * 6 + seed) * 0.04 * (1 - y);

      pos.setXYZ(i, x, y, z);

      // Balandlik bo'yicha qoya -> qor/tuman vertex rangi
      const snowMix = Math.max(0, Math.min(1, (y - 0.58) / 0.34 + ridge * 0.25));
      const cLow = [0.22, 0.26, 0.32];
      const cHigh = [0.82, 0.87, 0.93];
      colors[i * 3] = cLow[0] + (cHigh[0] - cLow[0]) * snowMix;
      colors[i * 3 + 1] = cLow[1] + (cHigh[1] - cLow[1]) * snowMix;
      colors[i * 3 + 2] = cLow[2] + (cHigh[2] - cLow[2]) * snowMix;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    this.geoCache.set(key, geo);
    return geo;
  }
}

export const pbr = new PBRLibrary();
