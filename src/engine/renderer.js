import { CinematicGradeShader } from './GraphicsPostFX.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { FXAAPass } from 'three/examples/jsm/postprocessing/FXAAPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { pbr } from './pbr.js';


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
    this.webgl.outputColorSpace = THREE.SRGBColorSpace;
    this.webgl.toneMapping = THREE.ACESFilmicToneMapping;
    this.webgl.toneMappingExposure = 1.06;
    this.webgl.shadowMap.enabled = true;
    this.webgl.shadowMap.type = THREE.PCFShadowMap;
    this.webgl.autoClear = false;
    container.appendChild(this.webgl.domElement);
    this.canvas = this.webgl.domElement;

    this.envMap = pbr.buildEnvironment(this.webgl);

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
    const maxAniso = this.webgl.capabilities.getMaxAnisotropy?.() || 4;
    pbr.configureQuality(this.gfx.textureQuality, maxAniso);

    // Soyalar sifati va o'lchami
    const sq = this.gfx.shadowQuality;
    this.webgl.shadowMap.enabled = sq !== 'OFF';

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

  resize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const rawDpr = window.devicePixelRatio || 1;
    // Yuqori DPI (150%-200%) noutbuklarda 4K post-processing qotishini oldini olish uchun muvozanatli DPR
    const maxDpr = (this.gfx?.resolutionScale > 1.05) ? 1.75 : 1.35;
    const baseDpr = Math.min(rawDpr, maxDpr);
    const pr = Math.max(0.5, Math.min(1.75, baseDpr * (this.gfx?.resolutionScale || 1.0)));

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
    this.onResize?.(w, h);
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
