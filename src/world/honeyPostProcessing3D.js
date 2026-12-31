// Project Love Fighter v4.0 (Wave 2) — „Honey After-Rain“ Post-Processing, Planar Reflector,
// Depth-Occluded Post-FX-Free 3D Label Pass & Live Graphics Preset Controller.

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

export const HONEY_LABEL_LAYER = 2;
export const HONEY_CLUTTER_LAYER = 1;

export const HONEY_PRESET_ORDER = ['honey_after_rain', 'honey_dusk', 'classic_day'];

export const HONEY_PRESETS = {
  honey_after_rain: {
    id: 'honey_after_rain',
    label: '🍯🌧️ Honey After-Rain',
    shortLabel: 'Honey After-Rain',
    wetness: 0.90,
    reflections: 0.85,
    honeyFilter: 0.86,
    ao: 0.76,
    bloom: 0.78,
    cityLights: 1.0,
    isDusk: true,
  },
  honey_dusk: {
    id: 'honey_dusk',
    label: '🍯🌅 Honey Dusk',
    shortLabel: 'Honey Dusk',
    wetness: 0.0,
    reflections: 0.0,
    honeyFilter: 0.84,
    ao: 0.72,
    bloom: 0.66,
    cityLights: 0.92,
    isDusk: true,
  },
  classic_day: {
    id: 'classic_day',
    label: '☀️ Klassik Tag',
    shortLabel: 'Klassik Tag',
    wetness: 0.0,
    reflections: 0.0,
    honeyFilter: 0.0,
    ao: 0.32,
    bloom: 0.16,
    cityLights: 0.0,
    isDusk: false,
  },
};

// 1x1 white depth fallback texture & 1x1 black reflection fallback texture
function make1x1Texture(r, g, b, a = 255) {
  const tex = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

const _dummyDepthTex = make1x1Texture(255, 255, 255, 255);
const _dummyReflectTex = make1x1Texture(22, 18, 24, 255);

// Global reactive uniforms shared across wet roads, depth-occluded 3D badges, windows & lamp cones
export const HONEY_SHARED_UNIFORMS = {
  uWetness: { value: HONEY_PRESETS.honey_after_rain.wetness },
  uReflectionIntensity: { value: HONEY_PRESETS.honey_after_rain.reflections },
  uCityLights: { value: HONEY_PRESETS.honey_after_rain.cityLights },
  uHoneyFilter: { value: HONEY_PRESETS.honey_after_rain.honeyFilter },
  uSceneDepthTex: { value: _dummyDepthTex },
  uSceneDepthRes: { value: new THREE.Vector2(1280, 720) },
  uUseSceneDepth: { value: 0.0 },
  uPlanarReflectionTex: { value: _dummyReflectTex },
  uPlanarTextureMatrix: { value: new THREE.Matrix4() },
  uHasPlanarReflection: { value: 0.0 },
  uReflectPlaneY: { value: 0.065 },
};

const _graphicsState = {
  preset: 'honey_after_rain',
  wetness: HONEY_PRESETS.honey_after_rain.wetness,
  reflections: HONEY_PRESETS.honey_after_rain.reflections,
  honeyFilter: HONEY_PRESETS.honey_after_rain.honeyFilter,
  ao: HONEY_PRESETS.honey_after_rain.ao,
  bloom: HONEY_PRESETS.honey_after_rain.bloom,
  cityLights: HONEY_PRESETS.honey_after_rain.cityLights,
  isDusk: true,
};

const _listeners = new Set();

function notifyGraphicsListeners() {
  HONEY_SHARED_UNIFORMS.uWetness.value = _graphicsState.wetness;
  HONEY_SHARED_UNIFORMS.uReflectionIntensity.value = _graphicsState.reflections;
  HONEY_SHARED_UNIFORMS.uCityLights.value = _graphicsState.cityLights;
  HONEY_SHARED_UNIFORMS.uHoneyFilter.value = _graphicsState.honeyFilter;
  for (const fn of _listeners) {
    try {
      fn({ ..._graphicsState });
    } catch {
      // Ignore listener errors
    }
  }
}

export function getHoneyGraphicsState() {
  return { ..._graphicsState };
}

export function onHoneyGraphicsChange(listener) {
  if (typeof listener !== 'function') return () => {};
  _listeners.add(listener);
  return () => _listeners.delete(listener);
}

export function setHoneyGraphicsPreset(presetId) {
  const p = HONEY_PRESETS[presetId];
  if (!p) return getHoneyGraphicsState();
  _graphicsState.preset = p.id;
  _graphicsState.wetness = p.wetness;
  _graphicsState.reflections = p.reflections;
  _graphicsState.honeyFilter = p.honeyFilter;
  _graphicsState.ao = p.ao;
  _graphicsState.bloom = p.bloom;
  _graphicsState.cityLights = p.cityLights;
  _graphicsState.isDusk = p.isDusk;
  notifyGraphicsListeners();
  return getHoneyGraphicsState();
}

export function cycleHoneyGraphicsPreset() {
  const idx = HONEY_PRESET_ORDER.indexOf(_graphicsState.preset);
  const nextId = HONEY_PRESET_ORDER[(idx + 1) % HONEY_PRESET_ORDER.length];
  return setHoneyGraphicsPreset(nextId);
}

export function setHoneyGraphicsParams(partial = {}) {
  const clampParam = (v, max = 1.5) => Math.max(0, Math.min(max, Number(v) || 0));
  if (partial.preset && HONEY_PRESETS[partial.preset]) {
    setHoneyGraphicsPreset(partial.preset);
  }
  if (partial.wetness !== undefined) _graphicsState.wetness = clampParam(partial.wetness, 1.35);
  if (partial.reflections !== undefined) _graphicsState.reflections = clampParam(partial.reflections, 1.5);
  if (partial.honeyFilter !== undefined) _graphicsState.honeyFilter = clampParam(partial.honeyFilter, 1.5);
  if (partial.ao !== undefined) _graphicsState.ao = clampParam(partial.ao, 1.5);
  if (partial.bloom !== undefined) _graphicsState.bloom = clampParam(partial.bloom, 1.6);
  if (partial.cityLights !== undefined) _graphicsState.cityLights = clampParam(partial.cityLights, 1.5);
  if (partial.isDusk !== undefined) _graphicsState.isDusk = Boolean(partial.isDusk);
  notifyGraphicsListeners();
  return getHoneyGraphicsState();
}

/**
 * Upgrades a Three.js SpriteMaterial so it renders cleanly in the Post-FX-free Layer 2 overlay pass
 * while still testing against `uSceneDepthTex` from the main 3D scene pass!
 * Result: 3D location pills stay razor-sharp & color-true (no Bloom/Fog/Honey blur) AND occlude behind tall buildings!
 */
export function makeSpriteDepthOccluded(sprite) {
  if (!sprite || !sprite.material) return sprite;
  sprite.layers.set(HONEY_LABEL_LAYER);
  const mat = sprite.material;
  mat.fog = false;
  mat.toneMapped = false;
  mat.depthTest = false;
  mat.depthWrite = false;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSceneDepthTex = HONEY_SHARED_UNIFORMS.uSceneDepthTex;
    shader.uniforms.uSceneDepthRes = HONEY_SHARED_UNIFORMS.uSceneDepthRes;
    shader.uniforms.uUseSceneDepth = HONEY_SHARED_UNIFORMS.uUseSceneDepth;
    shader.fragmentShader =
      `uniform sampler2D uSceneDepthTex;\nuniform vec2 uSceneDepthRes;\nuniform float uUseSceneDepth;\n` +
      shader.fragmentShader.replace(
        '#include <alphatest_fragment>',
        `#include <alphatest_fragment>
        if (uUseSceneDepth > 0.5) {
          vec2 screenUv = gl_FragCoord.xy / max(uSceneDepthRes, vec2(1.0));
          float sceneDepth = texture2D(uSceneDepthTex, screenUv).x;
          if (gl_FragCoord.z > sceneDepth + 0.00028) {
            discard;
          }
        }`
      );
  };
  mat.customProgramCacheKey = () => 'plf_depth_occluded_badge_v4';
  mat.needsUpdate = true;
  return sprite;
}

// ---------------------------------------------------------------------------
// Screen-Space Depth Horizon Ambient Occlusion Pass (GTAO / N8AO-inspired)
// ---------------------------------------------------------------------------
const HoneyDepthAOShader = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: _dummyDepthTex },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uCameraNear: { value: 0.4 },
    uCameraFar: { value: 880.0 },
    uAoStrength: { value: 0.76 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    #include <packing>
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform vec2 uResolution;
    uniform float uCameraNear;
    uniform float uCameraFar;
    uniform float uAoStrength;
    varying vec2 vUv;

    float readViewZ(const in vec2 uv) {
      float fragCoordZ = texture2D(tDepth, uv).x;
      if (fragCoordZ >= 0.99995) return 1e6;
      return -perspectiveDepthToViewZ(fragCoordZ, uCameraNear, uCameraFar);
    }

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      if (uAoStrength <= 0.01) {
        gl_FragColor = base;
        return;
      }

      float centerZ = readViewZ(vUv);
      if (centerZ > uCameraFar * 0.88) {
        gl_FragColor = base;
        return;
      }

      vec2 texel = 1.0 / max(uResolution, vec2(1.0));
      // Distance-adaptive screen radius: strong contact shadows under car tires, curbs & walls
      float radiusPx = clamp(26.0 / max(1.0, centerZ * 0.12), 2.5, 16.0);
      float rot = hash12(gl_FragCoord.xy) * 6.2831853;
      float c = cos(rot);
      float s = sin(rot);
      mat2 rotMat = mat2(c, -s, s, c);

      float occ = 0.0;
      const int SAMPLES = 12;
      for (int i = 0; i < SAMPLES; i++) {
        float fi = float(i);
        float ring = (fi + 1.0) / float(SAMPLES);
        float ang = fi * 2.3999632; // Golden angle spiral
        vec2 dir = rotMat * vec2(cos(ang), sin(ang));
        vec2 sampleUv = clamp(vUv + dir * texel * radiusPx * (0.28 + 0.72 * ring), vec2(0.001), vec2(0.999));
        float sampleZ = readViewZ(sampleUv);
        float dz = centerZ - sampleZ;
        // Count occlusion only within realistic local contact range (0.04m .. 2.35m) to avoid sky halos
        float rangeCheck = smoothstep(0.035, 0.18, dz) * (1.0 - smoothstep(1.15, 2.65, dz));
        occ += rangeCheck * (1.15 - 0.35 * ring);
      }

      occ = clamp((occ / float(SAMPLES)) * 2.25 * uAoStrength, 0.0, 0.62);
      // Warm evening contact-shadow tint (#221a28) so AO feels cohesive with Honey Dusk
      vec3 aoTint = mix(vec3(1.0), vec3(0.24, 0.19, 0.27), occ);
      gl_FragColor = vec4(base.rgb * aoTint, base.a);
    }
  `,
};

// ---------------------------------------------------------------------------
// Filmic AgX/ACES Highlight Roll-Off + „Honey“ Split-Toning & Vignette Pass
// ---------------------------------------------------------------------------
const HoneyColorGradingShader = {
  uniforms: {
    tDiffuse: { value: null },
    uHoneyAmount: { value: 0.86 },
    uExposure: { value: 1.06 },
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
    uniform float uHoneyAmount;
    uniform float uExposure;
    varying vec2 vUv;

    // Smooth AgX-inspired filmic curve: soft shoulder on bright emissive lamps/taillights without clipping
    vec3 filmicAgX(vec3 x) {
      x = max(vec3(0.0), x);
      vec3 a = x * (2.42 * x + 0.055);
      vec3 b = x * (2.35 * x + 0.56) + 0.135;
      return clamp(a / b, 0.0, 1.0);
    }

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = texel.rgb * uExposure;

      // Filmic HDR -> SDR compression
      col = filmicAgX(col);

      // Convert linear -> sRGB perceptual space for split-toning
      col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));

      float h = clamp(uHoneyAmount, 0.0, 1.5);
      if (h > 0.005) {
        float lum = dot(col, vec3(0.299, 0.587, 0.114));

        // 1. Honey-Amber Highlights (#FFB84D / #FFD485) & Gold-Creamy Midtones
        vec3 honeyHi = vec3(1.00, 0.81, 0.49);
        vec3 honeyMid = vec3(1.00, 0.91, 0.75);
        vec3 duskShadow = vec3(0.22, 0.18, 0.27);

        float shadowMask = (1.0 - smoothstep(0.02, 0.46, lum));
        float midMask = sin(clamp(lum, 0.0, 1.0) * 3.14159265);
        float hiMask = smoothstep(0.42, 0.96, lum);

        vec3 graded = col;
        // Gently warm midtones & golden highlights while preserving vivid Pop-Art reds/yellows/blues
        graded = mix(graded, graded * vec3(1.07, 0.99, 0.87) + honeyMid * 0.035, midMask * 0.52 * min(1.0, h));
        graded = mix(graded, mix(graded, honeyHi, 0.24) * vec3(1.05, 0.98, 0.88), hiMask * 0.58 * min(1.15, h));
        graded = mix(graded, mix(graded, duskShadow + graded * 0.68, 0.34), shadowMask * 0.48 * min(1.0, h));

        // Subtle crisp S-curve contrast + warm saturation boost
        graded = mix(graded, smoothstep(-0.025, 1.025, graded), 0.22 * min(1.0, h));
        float gLum = dot(graded, vec3(0.299, 0.587, 0.114));
        graded = mix(vec3(gLum), graded, 1.0 + 0.11 * min(1.0, h));

        // Subtle warm evening vignette framing the city
        vec2 centered = vUv - 0.5;
        float vig = 1.0 - dot(centered, centered) * (0.44 * min(1.1, h));
        graded *= clamp(vig, 0.74, 1.0);

        col = clamp(graded, 0.0, 1.0);
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

// ---------------------------------------------------------------------------
// Half-Resolution Planar Reflector for Wet Munich Roads & Puddles
// ---------------------------------------------------------------------------
export function createHoneyPlanarReflector(renderer, scene) {
  const planeY = 0.065;
  HONEY_SHARED_UNIFORMS.uReflectPlaneY.value = planeY;

  const reflectorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY);
  const clipPlane = new THREE.Vector4();
  const q = new THREE.Vector4();
  const virtualCamera = new THREE.PerspectiveCamera();
  const textureMatrix = new THREE.Matrix4();

  const camWorldPos = new THREE.Vector3();
  const lookAtPos = new THREE.Vector3();
  const view = new THREE.Vector3();
  const target = new THREE.Vector3();
  const normal = new THREE.Vector3(0, 1, 0);
  const planeOrigin = new THREE.Vector3(0, planeY, 0);
  const rotMat = new THREE.Matrix4();

  let rtWidth = 512;
  let rtHeight = 288;
  const renderTarget = new THREE.WebGLRenderTarget(rtWidth, rtHeight, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    type: THREE.HalfFloatType,
    depthBuffer: true,
    stencilBuffer: false,
  });

  function setSize(cssW, cssH, pixelRatio = 1) {
    const scale = 0.5 * Math.min(2, Math.max(1, pixelRatio));
    const nw = Math.max(256, Math.round(cssW * scale));
    const nh = Math.max(144, Math.round(cssH * scale));
    if (nw !== rtWidth || nh !== rtHeight) {
      rtWidth = nw;
      rtHeight = nh;
      renderTarget.setSize(rtWidth, rtHeight);
    }
  }

  function update(camera, skyDome = null) {
    const active =
      _graphicsState.wetness > 0.03 &&
      _graphicsState.reflections > 0.03 &&
      camera &&
      camera.position.y > planeY + 0.35 &&
      camera.position.y < 105;

    if (!active) {
      HONEY_SHARED_UNIFORMS.uHasPlanarReflection.value = 0.0;
      return;
    }

    camera.updateMatrixWorld(true);
    camWorldPos.setFromMatrixPosition(camera.matrixWorld);

    // Mirror camera position across horizontal road plane y = planeY
    view.subVectors(planeOrigin, camWorldPos);
    view.reflect(normal).negate();
    view.add(planeOrigin);

    rotMat.extractRotation(camera.matrixWorld);
    lookAtPos.set(0, 0, -1).applyMatrix4(rotMat).add(camWorldPos);
    target.subVectors(planeOrigin, lookAtPos);
    target.reflect(normal).negate();
    target.add(planeOrigin);

    virtualCamera.position.copy(view);
    virtualCamera.up.set(0, 1, 0).applyMatrix4(rotMat).reflect(normal);
    virtualCamera.lookAt(target);
    virtualCamera.near = camera.near;
    virtualCamera.far = Math.min(camera.far, 420);
    virtualCamera.fov = camera.fov;
    virtualCamera.aspect = camera.aspect;
    virtualCamera.updateMatrixWorld(true);
    virtualCamera.updateProjectionMatrix();

    // Build world -> reflection UV projection matrix
    textureMatrix.set(
      0.5, 0.0, 0.0, 0.5,
      0.0, 0.5, 0.0, 0.5,
      0.0, 0.0, 0.5, 0.5,
      0.0, 0.0, 0.0, 1.0
    );
    textureMatrix.multiply(virtualCamera.projectionMatrix);
    textureMatrix.multiply(virtualCamera.matrixWorldInverse);

    // Oblique near-plane clipping so underground geometry below road plane never leaks into reflection
    reflectorPlane.set(normal, -planeY);
    reflectorPlane.applyMatrix4(virtualCamera.matrixWorldInverse);
    clipPlane.set(
      reflectorPlane.normal.x,
      reflectorPlane.normal.y,
      reflectorPlane.normal.z,
      reflectorPlane.constant
    );
    const proj = virtualCamera.projectionMatrix;
    q.x = (Math.sign(clipPlane.x) + proj.elements[8]) / proj.elements[0];
    q.y = (Math.sign(clipPlane.y) + proj.elements[9]) / proj.elements[5];
    q.z = -1.0;
    q.w = (1.0 + proj.elements[10]) / proj.elements[14];
    clipPlane.multiplyScalar(2.0 / clipPlane.dot(q));
    proj.elements[2] = clipPlane.x;
    proj.elements[6] = clipPlane.y;
    proj.elements[10] = clipPlane.z + 1.0 - 0.0025;
    proj.elements[14] = clipPlane.w;

    // Exclude small Layer 1 clutter (grass tufts/wildflowers) & Layer 2 text badges from reflection pass!
    virtualCamera.layers.set(0);

    // Temporarily disable planar reflection sampling & unbind renderTarget.texture to prevent WebGL2 FBO feedback loop!
    HONEY_SHARED_UNIFORMS.uHasPlanarReflection.value = 0.0;
    HONEY_SHARED_UNIFORMS.uPlanarReflectionTex.value = _dummyReflectTex;
    const prevTarget = renderer.getRenderTarget();
    const prevXr = renderer.xr.enabled;
    const prevShadowAuto = renderer.shadowMap.autoUpdate;
    const prevToneMapping = renderer.toneMapping;
    let prevSkyY = 0;
    if (skyDome) {
      prevSkyY = skyDome.position.y;
      skyDome.position.y = view.y;
    }

    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.toneMapping = THREE.NoToneMapping;

    renderer.setRenderTarget(renderTarget);
    renderer.state.buffers.depth.setMask(true);
    if (renderer.autoClear === false) renderer.clear();
    renderer.render(scene, virtualCamera);

    renderer.toneMapping = prevToneMapping;
    renderer.shadowMap.autoUpdate = prevShadowAuto;
    renderer.xr.enabled = prevXr;
    renderer.setRenderTarget(prevTarget);
    if (skyDome) skyDome.position.y = prevSkyY;

    HONEY_SHARED_UNIFORMS.uPlanarReflectionTex.value = renderTarget.texture;
    HONEY_SHARED_UNIFORMS.uPlanarTextureMatrix.value.copy(textureMatrix);
    HONEY_SHARED_UNIFORMS.uHasPlanarReflection.value = 1.0;
  }

  function dispose() {
    HONEY_SHARED_UNIFORMS.uHasPlanarReflection.value = 0.0;
    HONEY_SHARED_UNIFORMS.uPlanarReflectionTex.value = _dummyReflectTex;
    renderTarget.dispose();
  }

  return { setSize, update, dispose, renderTarget };
}

// ---------------------------------------------------------------------------
// Main Post-Processing Pipeline + Depth-Tested Post-FX-Free Label Overlay Pass
// ---------------------------------------------------------------------------
export function createHoneyPostProcessor(renderer, scene, camera) {
  const pixelRatio = renderer.getPixelRatio();
  const size = new THREE.Vector2();
  renderer.getSize(size);
  const effW = Math.max(320, Math.round(size.x * pixelRatio));
  const effH = Math.max(240, Math.round(size.y * pixelRatio));

  const depthTexture = new THREE.DepthTexture(effW, effH, THREE.UnsignedIntType);
  depthTexture.minFilter = THREE.NearestFilter;
  depthTexture.magFilter = THREE.NearestFilter;

  // Dedicated 3D Beauty + Depth target: never used as an EffectComposer ping-pong writeBuffer,
  // so post-processing fullscreen quads never overwrite depthTexture!
  const sceneTarget = new THREE.WebGLRenderTarget(effW, effH, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    type: THREE.HalfFloatType,
    depthBuffer: true,
    stencilBuffer: false,
    depthTexture,
  });

  const pingPongTarget = new THREE.WebGLRenderTarget(effW, effH, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    type: THREE.HalfFloatType,
    depthBuffer: false,
    stencilBuffer: false,
  });

  const composer = new EffectComposer(renderer, pingPongTarget);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(size.x, size.y);

  const aoPass = new ShaderPass(HoneyDepthAOShader);
  aoPass.needsSwap = true;
  // Seed tDiffuse directly from sceneTarget.texture instead of readBuffer
  aoPass.textureID = null;
  aoPass.uniforms.tDiffuse.value = sceneTarget.texture;
  aoPass.uniforms.tDepth.value = depthTexture;
  aoPass.uniforms.uResolution.value.set(effW, effH);
  composer.addPass(aoPass);

  // Selective Bloom: high threshold (~1.02) so ONLY HDR emissives (streetlamps, red car taillights,
  // headlights, glowing building windows, neon signs & their puddle reflections) emit a warm halo!
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.48, 0.52, 1.02);
  composer.addPass(bloomPass);

  const gradingPass = new ShaderPass(HoneyColorGradingShader);
  composer.addPass(gradingPass);

  const smaaPass = new SMAAPass(effW, effH);
  composer.addPass(smaaPass);

  const planarReflector = createHoneyPlanarReflector(renderer, scene);

  HONEY_SHARED_UNIFORMS.uSceneDepthTex.value = _dummyDepthTex;
  HONEY_SHARED_UNIFORMS.uSceneDepthRes.value.set(effW, effH);

  function syncUniformsFromState() {
    aoPass.uniforms.uAoStrength.value = _graphicsState.ao;
    bloomPass.strength = 0.62 * _graphicsState.bloom;
    bloomPass.threshold = _graphicsState.isDusk ? 1.02 : 1.25;
    bloomPass.radius = 0.54;
    gradingPass.uniforms.uHoneyAmount.value = _graphicsState.honeyFilter;
    gradingPass.uniforms.uExposure.value = _graphicsState.isDusk ? 1.08 : 1.03;
  }

  const unsub = onHoneyGraphicsChange(syncUniformsFromState);
  syncUniformsFromState();

  function setSize(cssW, cssH) {
    const pr = renderer.getPixelRatio();
    const bw = Math.max(320, Math.round(cssW * pr));
    const bh = Math.max(240, Math.round(cssH * pr));
    sceneTarget.setSize(bw, bh);
    composer.setPixelRatio(pr);
    composer.setSize(cssW, cssH);
    aoPass.uniforms.tDiffuse.value = sceneTarget.texture;
    aoPass.uniforms.tDepth.value = depthTexture;
    aoPass.uniforms.uResolution.value.set(bw, bh);
    HONEY_SHARED_UNIFORMS.uSceneDepthRes.value.set(bw, bh);
    planarReflector.setSize(cssW, cssH, pr);
  }

  let shadowMapPrimed = false;

  function renderFrame(skyDome = null) {
    // 1. Update Half-Res Planar Reflection for wet road puddles (only after frame 0 has primed sunLight.shadow.map!)
    if (shadowMapPrimed) {
      planarReflector.update(camera, skyDome);
    } else {
      HONEY_SHARED_UNIFORMS.uHasPlanarReflection.value = 0.0;
      HONEY_SHARED_UNIFORMS.uPlanarReflectionTex.value = _dummyReflectTex;
    }

    // 2. Sync camera near/far for Depth AO reconstruction
    aoPass.uniforms.uCameraNear.value = camera.near;
    aoPass.uniforms.uCameraFar.value = camera.far;
    aoPass.uniforms.tDiffuse.value = sceneTarget.texture;
    aoPass.uniforms.tDepth.value = depthTexture;

    // 3. Render main 3D world into dedicated sceneTarget (Layer 0 + Layer 1; exclude Layer 2 3D labels from Post-FX!)
    camera.layers.enable(0);
    camera.layers.enable(HONEY_CLUTTER_LAYER);
    camera.layers.disable(HONEY_LABEL_LAYER);

    const prevToneMapping = renderer.toneMapping;
    const prevAutoClear = renderer.autoClear;
    // HoneyGradingPass performs filmic AgX compression + sRGB encoding, so disable double tone-mapping in sceneTarget
    renderer.toneMapping = THREE.NoToneMapping;
    HONEY_SHARED_UNIFORMS.uUseSceneDepth.value = 0.0;
    HONEY_SHARED_UNIFORMS.uSceneDepthTex.value = _dummyDepthTex;

    renderer.setRenderTarget(sceneTarget);
    renderer.autoClear = true;
    renderer.clear(true, true, false);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    shadowMapPrimed = true;

    // Run Post-FX chain (Depth AO -> Selective HDR Bloom -> Honey AgX Color-Grading -> SMAA -> screen)
    composer.render();

    // 4. Mandatory Correction A4: Post-FX-free 3D Label Overlay Pass (Layer 2) with exact scene Depth-Buffer occlusion!
    HONEY_SHARED_UNIFORMS.uSceneDepthTex.value = depthTexture;
    HONEY_SHARED_UNIFORMS.uUseSceneDepth.value = 1.0;

    const prevBackground = scene.background;
    renderer.setRenderTarget(null);
    renderer.autoClear = false;
    scene.background = null;
    camera.layers.set(HONEY_LABEL_LAYER);

    renderer.render(scene, camera);

    // Restore camera layers (0, 1, 2 enabled for raycasting) & renderer state
    camera.layers.enable(0);
    camera.layers.enable(HONEY_CLUTTER_LAYER);
    camera.layers.enable(HONEY_LABEL_LAYER);
    scene.background = prevBackground;
    renderer.autoClear = prevAutoClear;
    renderer.toneMapping = prevToneMapping;
    HONEY_SHARED_UNIFORMS.uUseSceneDepth.value = 0.0;
    HONEY_SHARED_UNIFORMS.uSceneDepthTex.value = _dummyDepthTex;
  }

  function dispose() {
    unsub();
    HONEY_SHARED_UNIFORMS.uUseSceneDepth.value = 0.0;
    HONEY_SHARED_UNIFORMS.uSceneDepthTex.value = _dummyDepthTex;
    planarReflector.dispose();
    composer.dispose();
    sceneTarget.dispose();
    pingPongTarget.dispose();
    depthTexture.dispose();
  }

  return {
    composer,
    planarReflector,
    setSize,
    renderFrame,
    dispose,
  };
}
