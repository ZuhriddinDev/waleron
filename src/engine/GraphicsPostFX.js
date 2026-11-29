import * as THREE from 'three';

export const CinematicGradeShader = {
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
