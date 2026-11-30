import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { FXAAPass } from 'three/examples/jsm/postprocessing/FXAAPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { pbr } from './pbr.js';

const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uAO: { value: 1.0 },
    uTime: { value: 0.0 },
    uGradeStrength: { value: 1.0 },
    uDoF: { value: 0.0 },
    uBlurVec: { value: new THREE.Vector2(0, 0) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uAO;
    uniform float uTime;
    uniform float uGradeStrength;
    uniform float uDoF;
    uniform vec2 uBlurVec;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 col = texture2D(tDiffuse, vUv);

      // Kinematografik periferik Depth-of-Field (Menyu va Cutscene sahnalarida fokus chuqurligi)
      if (uDoF > 0.01) {
        vec2 centerDist = vUv - vec2(0.56, 0.48);
        float coc = smoothstep(0.24, 0.72, length(centerDist)) * uDoF * 0.0032;
        if (coc > 0.0002) {
          vec3 dofAcc = col.rgb * 0.28;
          dofAcc += texture2D(tDiffuse, clamp(vUv + vec2(coc, 0.0), 0.001, 0.999)).rgb * 0.18;
          dofAcc += texture2D(tDiffuse, clamp(vUv - vec2(coc, 0.0), 0.001, 0.999)).rgb * 0.18;
          dofAcc += texture2D(tDiffuse, clamp(vUv + vec2(0.0, coc), 0.001, 0.999)).rgb * 0.18;
          dofAcc += texture2D(tDiffuse, clamp(vUv - vec2(0.0, coc), 0.001, 0.999)).rgb * 0.18;
          col.rgb = dofAcc;
        }
      }

      // Kamera burchak tezligiga asoslangan directional Motion Blur
      float bLen = length(uBlurVec);
      if (bLen > 0.0004) {
        vec2 stepUv = clamp(uBlurVec, vec2(-0.018), vec2(0.018)) * 0.25;
        vec3 acc = col.rgb * 0.36;
        acc += texture2D(tDiffuse, clamp(vUv + stepUv * 1.0, 0.001, 0.999)).rgb * 0.22;
        acc += texture2D(tDiffuse, clamp(vUv - stepUv * 1.0, 0.001, 0.999)).rgb * 0.22;
        acc += texture2D(tDiffuse, clamp(vUv + stepUv * 2.0, 0.001, 0.999)).rgb * 0.10;
        acc += texture2D(tDiffuse, clamp(vUv - stepUv * 2.0, 0.001, 0.999)).rgb * 0.10;
        col.rgb = acc;
      }

      // Kontakt soyalar (Micro-AO) va mahalliy kontrast
      if (uAO > 0.5) {
        vec3 n1 = texture2D(tDiffuse, clamp(vUv + vec2(0.0022, 0.0022), 0.001, 0.999)).rgb;
        vec3 n2 = texture2D(tDiffuse, clamp(vUv - vec2(0.0022, 0.0022), 0.001, 0.999)).rgb;
        float lumCenter = dot(col.rgb, vec3(0.299, 0.587, 0.114));
        float lumAvg = dot((n1 + n2) * 0.5, vec3(0.299, 0.587, 0.114));
        float cavity = clamp((lumAvg - lumCenter) * 2.6, 0.0, 0.28);
        col.rgb *= (1.0 - cavity);
      }

      // Did bilan juda kam Film Grain + Kinematografik Color Grading + Vinyetka
      float grain = (hash12(vUv * 920.0 + fract(uTime) * 47.0) - 0.5) * mix(0.003, 0.009, uDoF);
      vec3 lit = max(vec3(0.0), col.rgb);
      float luminance = dot(lit, vec3(0.2126, 0.7152, 0.0722));
      float shadowWeight = 1.0 - smoothstep(0.02, 0.28, luminance);
      float highlightWeight = smoothstep(0.22, 0.95, luminance);
      vec3 balance = vec3(1.0)
        + shadowWeight * vec3(-0.035, 0.015, 0.055)
        + highlightWeight * vec3(0.045, 0.012, -0.032);
      col.rgb = mix(lit, lit * balance, uGradeStrength) + grain;

      vec2 d = vUv - 0.5;
      float vig = 1.0 - dot(d, d) * mix(0.18, 0.36, uDoF);
      col.rgb *= clamp(vig, 0.60, 1.0);

      gl_FragColor = vec4(col.rgb, col.a);
    }
  `,
};

/**
 * WALERON UZB — AAA Three.js Renderer:
 * PBR Environment Map, Dinamik soyalar (512..4096), EffectComposer (UnrealBloom, Motion Blur,
 * Micro-AO, FXAA/SMAA) va ikki bosqichli aniq First-Person Viewmodel renderi.
 */
export class Renderer {
  constructor(container) {
    this.webgl = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.webgl.toneMapping = THREE.ACESFilmicToneMapping;
    this.webgl.toneMappingExposure = 1.06;
    this.webgl.shadowMap.enabled = true;
    this.webgl.shadowMap.type = THREE.PCFSoftShadowMap;
    this.webgl.autoClear = false;
    container.appendChild(this.webgl.domElement);
    this.canvas = this.webgl.domElement;

    this.envMap = pbr.buildEnvironment(this.webgl);

    this.frameScale = 1;
    this.frameAverage = 0;
    this.framePressure = 0;
    this.frameHeadroom = 0;
    this.quality = 'HIGH';
    this.nvgActive = false;
    this.onResize = null;
    this.viewDistance = 420;

    this.gfx = {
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
    };

    this._initPostProcessing();

    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  _initPostProcessing() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);

    this.composer = new EffectComposer(this.webgl);
    this.renderPass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.32, 0.55, 0.82);
    this.gradePass = new ShaderPass(CinematicGradeShader);
    this.fxaaPass = new FXAAPass();
    this.smaaPass = new SMAAPass(w, h);
    this.smaaPass.enabled = false;
    this.outputPass = new OutputPass();

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.gradePass);
    this.composer.addPass(this.fxaaPass);
    this.composer.addPass(this.smaaPass);
    this.composer.addPass(this.outputPass);
  }

  applyGraphicsSettings(gfx, activeScene = null) {
    this.gfx = { ...this.gfx, ...gfx };
    this.frameScale = 1;
    this.frameAverage = 0;
    this.framePressure = 0;
    this.frameHeadroom = 0;
    const maxAniso = this.webgl.capabilities.getMaxAnisotropy?.() || 4;
    pbr.configureQuality(this.gfx.textureQuality, maxAniso);

    // Soyalar sifati va o'lchami
    const sq = this.gfx.shadowQuality;
    this.webgl.shadowMap.enabled = sq !== 'OFF';
    this.webgl.shadowMap.type = (sq === 'HIGH' || sq === 'ULTRA') ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;

    const shadowMapDim = sq === 'ULTRA' ? 2048 : sq === 'HIGH' ? 1536 : sq === 'MEDIUM' ? 1024 : 512;
    if (activeScene) {
      activeScene.traverse((obj) => {
        if (obj.isDirectionalLight && obj.castShadow) {
          if (obj.shadow.mapSize.x !== shadowMapDim) {
            obj.shadow.mapSize.set(shadowMapDim, shadowMapDim);
            obj.shadow.map?.dispose();
            obj.shadow.map = null;
          }
        }
      });
    }

    // Ko'rish masofasi (View Distance)
    const vdMap = { NEAR: 220, MEDIUM: 320, FAR: 440, ULTRA: 600 };
    this.viewDistance = vdMap[this.gfx.viewDistance] || 420;

    // Post-processing passlari
    this.bloomPass.enabled = !!this.gfx.bloom;
    this.gradePass.uniforms.uAO.value = this.gfx.ambientOcclusion ? 1.0 : 0.0;
    this.gradePass.uniforms.uGradeStrength.value = this.gfx.effectsQuality === 'HIGH' ? 0.85 : 0.55;
    this.fxaaPass.enabled = this.gfx.antiAliasing === 'FXAA';
    this.smaaPass.enabled = this.gfx.antiAliasing === 'SMAA';

    this.resize();
  }

  setMotionBlurVector(vx, vy) {
    if (!this.gfx.motionBlur) {
      this.gradePass.uniforms.uBlurVec.value.set(0, 0);
      return;
    }
    this.gradePass.uniforms.uBlurVec.value.set(vx, vy);
  }

  setQuality(q) {
    this.quality = q;
    this.applyGraphicsSettings(
      q === 'LOW'
        ? { resolutionScale: 0.8, shadowQuality: 'OFF', postProcessing: false, bloom: false, antiAliasing: 'OFF', ambientOcclusion: false }
        : { resolutionScale: 1.0, shadowQuality: 'HIGH', postProcessing: true, bloom: true, antiAliasing: 'FXAA', ambientOcclusion: true }
    );
  }

  setNVG(active) {
    this.nvgActive = active;
    this.webgl.toneMappingExposure = active ? 2.15 : 1.06;
    this.bloomPass.strength = active ? 0.48 : 0.32;
  }

  trackGameplayFrame(elapsedMs, fpsLimit) {
    if (elapsedMs <= 0 || elapsedMs > 250) return;
    const budget = 1000 / (fpsLimit > 0 ? Math.min(fpsLimit, 60) : 60);
    const previous = this.frameAverage || elapsedMs;
    this.frameAverage = previous + (elapsedMs - previous) * 0.1;
    const pressured = this.frameAverage > budget * 1.24;
    const headroom = this.frameAverage < budget * 1.06;
    this.framePressure = pressured ? this.framePressure + elapsedMs : 0;
    this.frameHeadroom = headroom ? this.frameHeadroom + elapsedMs : 0;
    let nextScale = this.frameScale;
    if (this.framePressure >= 1000) nextScale = Math.max(0.65, this.frameScale - 0.12);
    else if (this.frameHeadroom >= 6500) nextScale = Math.min(1, this.frameScale + 0.08);
    if (Math.abs(nextScale - this.frameScale) < 0.001) return;
    this.frameScale = nextScale;
    this.framePressure = 0;
    this.frameHeadroom = 0;
    this.resize(false);
  }

  resize(notify = true) {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const rawDpr = window.devicePixelRatio || 1;
    // Yuqori DPI (150%-200%) noutbuklarda 4K post-processing qotishini oldini olish uchun muvozanatli DPR
    const maxDpr = (this.gfx?.resolutionScale > 1.05) ? 1.75 : 1.35;
    const baseDpr = Math.min(rawDpr, maxDpr);
    const pr = Math.max(0.5, Math.min(1.75, baseDpr * (this.gfx?.resolutionScale || 1.0) * this.frameScale));

    this.webgl.setPixelRatio(pr);
    this.webgl.setSize(w, h);

    if (this.composer) {
      this.composer.setPixelRatio(pr);
      this.composer.setSize(w, h);
      // UnrealBloomPass halves its input size internally. Reduce its budget further on Medium.
      const bloomScale = { LOW: 0.5, MEDIUM: 0.65 }[this.gfx.effectsQuality] ?? 1;
      this.bloomPass.setSize(Math.max(2, Math.round(w * pr * bloomScale)), Math.max(2, Math.round(h * pr * bloomScale)));
      if (this.fxaaPass?.material?.uniforms?.resolution) {
        this.fxaaPass.material.uniforms.resolution.value.set(1 / (w * pr), 1 / (h * pr));
      }
    }
    if (notify) this.onResize?.(w, h);
  }

  render(worldScene, worldCamera, vmScene = null, vmCamera = null) {
    if (this.envMap) {
      if (worldScene.environment !== this.envMap) worldScene.environment = this.envMap;
      if (vmScene && vmScene.environment !== this.envMap) vmScene.environment = this.envMap;
    }
    if (worldCamera.far !== this.viewDistance && worldCamera.far > 80) {
      worldCamera.far = this.viewDistance;
      worldCamera.updateProjectionMatrix();
    }

    this.webgl.clear();
    if (this.gfx.postProcessing && this.composer) {
      this.gradePass.uniforms.uTime.value = (typeof performance !== 'undefined' ? performance.now() : 0) * 0.001;
      this.gradePass.uniforms.uDoF.value = vmScene ? 0.0 : 1.0;
      this.renderPass.scene = worldScene;
      this.renderPass.camera = worldCamera;
      this.composer.render();
    } else {
      this.webgl.render(worldScene, worldCamera);
    }

    if (vmScene && vmCamera) {
      this.webgl.clearDepth();
      this.webgl.render(vmScene, vmCamera);
    }
  }
}
