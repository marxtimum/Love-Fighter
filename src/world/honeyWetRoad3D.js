// Project Love Fighter v4.0 (Wave 2) — Procedural Wet Summer-Rain Asphalt, Puddle Mask & Real Planar Scene Reflections
// Extends Three.js MeshStandardMaterial for roads, junctions, collars, cobble streets, plazas & sidewalks via onBeforeCompile:
// 1. Multi-octave 2D Simplex/Perlin wetness & puddle mask in world-space meters
// 2. Organic 32–44% wet asphalt albedo darkening
// 3. Dynamic roughness: mirror puddles (0.06–0.13), silky damp tar (0.34–0.47), rougher tracks/sidewalks (0.66–0.84)
// 4. Procedural micro-grain asphalt bump flattened smoothly inside standing water puddles
// 5. Real Half-Res Planar Reflection blend (red taillights, cars, headlights, streetlamps & lit windows!)

import { HONEY_SHARED_UNIFORMS } from './honeyPostProcessing3D.js';

/**
 * Attaches the Honey After-Rain procedural wetness, puddle & planar-reflection shader to a MeshStandardMaterial.
 * @param {import('three').MeshStandardMaterial} material
 * @param {'asphalt' | 'junction' | 'sidewalk' | 'cobble' | 'plaza'} surfaceRole
 */
export function attachHoneyWetRoadShader(material, surfaceRole = 'asphalt') {
  if (!material || material.userData?.hasHoneyWetShader) return material;
  material.userData = material.userData || {};
  material.userData.hasHoneyWetShader = true;

  const isSidewalk = surfaceRole === 'sidewalk';
  const isPlaza = surfaceRole === 'plaza' || surfaceRole === 'cobble';
  const puddleBias = isSidewalk ? -0.26 : isPlaza ? -0.08 : 0.08;
  const maxDarken = isSidewalk ? 0.25 : isPlaza ? 0.34 : 0.43;
  const minPuddleRough = isSidewalk ? 0.22 : isPlaza ? 0.11 : 0.07;
  const midWetRough = isSidewalk ? 0.66 : isPlaza ? 0.44 : 0.38;
  const dryTrackRough = isSidewalk ? 0.84 : isPlaza ? 0.76 : 0.69;

  const prevOnBeforeCompile = material.onBeforeCompile;

  material.onBeforeCompile = (shader, renderer) => {
    if (typeof prevOnBeforeCompile === 'function') {
      prevOnBeforeCompile(shader, renderer);
    }

    shader.uniforms.uHoneyWetness = HONEY_SHARED_UNIFORMS.uWetness;
    shader.uniforms.uHoneyReflIntensity = HONEY_SHARED_UNIFORMS.uReflectionIntensity;
    shader.uniforms.uPlanarReflectionTex = HONEY_SHARED_UNIFORMS.uPlanarReflectionTex;
    shader.uniforms.uPlanarTextureMatrix = HONEY_SHARED_UNIFORMS.uPlanarTextureMatrix;
    shader.uniforms.uHasPlanarReflection = HONEY_SHARED_UNIFORMS.uHasPlanarReflection;
    shader.uniforms.uReflectPlaneY = HONEY_SHARED_UNIFORMS.uReflectPlaneY;

    // 1. Vertex shader: pass world position + projected planar reflection clip coords
    shader.vertexShader =
      `varying vec3 vHoneyWorldPos;\n` +
      shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 honeyWp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          honeyWp = instanceMatrix * honeyWp;
        #endif
        honeyWp = modelMatrix * honeyWp;
        vHoneyWorldPos = honeyWp.xyz;`
      );

    // 2. Fragment shader: 2D Simplex/Gradient noise + puddle mask + roughness/albedo/normal + planar reflection
    const helperGlsl = /* glsl */ `
      varying vec3 vHoneyWorldPos;
      uniform float uHoneyWetness;
      uniform float uHoneyReflIntensity;
      uniform sampler2D uPlanarReflectionTex;
      uniform mat4 uPlanarTextureMatrix;
      uniform float uHasPlanarReflection;
      uniform float uReflectPlaneY;

      vec2 honeyHash22(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
      }

      float honeyGradNoise2D(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(dot(honeyHash22(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0)),
              dot(honeyHash22(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),
          mix(dot(honeyHash22(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)),
              dot(honeyHash22(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float honeyFbm2D(vec2 p) {
        float v = 0.0;
        float a = 0.54;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += a * honeyGradNoise2D(p);
          p = rot * p * 2.07 + vec2(17.3, 9.1);
          a *= 0.5;
        }
        return v;
      }

      // Returns vec3(wetDampMask, puddlePoolMask, puddleEdgeCore)
      vec3 computeHoneyWetMasks(vec2 worldXZ, float wetCtrl) {
        if (wetCtrl <= 0.005) return vec3(0.0);
        float macro = honeyFbm2D(worldXZ * 0.085) * 0.5 + 0.5;
        float meso  = honeyFbm2D(worldXZ * 0.27 + vec2(41.2, -18.7)) * 0.5 + 0.5;
        float detail = honeyGradNoise2D(worldXZ * 1.15) * 0.5 + 0.5;
        float combined = macro * 0.54 + meso * 0.34 + detail * 0.12 + (${puddleBias.toFixed(3)});
        float shift = (wetCtrl - 0.85) * 0.36;
        float dampMask = smoothstep(0.24 - shift, 0.56 - shift, combined) * clamp(wetCtrl, 0.0, 1.25);
        float puddleMask = smoothstep(0.51 - shift, 0.68 - shift, combined) * clamp(wetCtrl * 1.08, 0.0, 1.0);
        float puddleCore = smoothstep(0.58 - shift, 0.75 - shift, combined) * clamp(wetCtrl, 0.0, 1.0);
        return clamp(vec3(dampMask, puddleMask, puddleCore), 0.0, 1.0);
      }
    `;

    shader.fragmentShader =
      helperGlsl +
      shader.fragmentShader
        // A. Organic 30–45% wet asphalt & puddle albedo darkening
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          vec3 honeyWet = computeHoneyWetMasks(vHoneyWorldPos.xz, uHoneyWetness);
          if (uHoneyWetness > 0.005) {
            float darkenAmt = clamp(honeyWet.x * 0.72 + honeyWet.y * 0.38, 0.0, 1.0) * (${maxDarken.toFixed(3)});
            diffuseColor.rgb *= (1.0 - darkenAmt);
            // Subtle warm sky-amber tint in wet film so dark asphalt never turns dead-grey
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.95, 0.94, 1.02), honeyWet.y * 0.35);
          }`
        )
        // B. Dynamic Roughness Map (puddles 0.06–0.14, damp tar 0.34–0.48, tracks/sidewalks 0.65–0.85)
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          if (uHoneyWetness > 0.005) {
            float dryR = mix(roughnessFactor, ${dryTrackRough.toFixed(3)}, 0.55);
            float wetR = mix(dryR, ${midWetRough.toFixed(3)}, honeyWet.x);
            wetR = mix(wetR, ${minPuddleRough.toFixed(3)}, honeyWet.y);
            roughnessFactor = clamp(mix(roughnessFactor, wetR, clamp(uHoneyWetness, 0.0, 1.0)), 0.05, 0.96);
          }`
        )
        // C. Fine Asphalt Micro-Grain Bump flattened completely inside standing puddles!
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          if (uHoneyWetness > 0.005) {
            float grainX = honeyGradNoise2D(vHoneyWorldPos.xz * 13.5);
            float grainZ = honeyGradNoise2D(vHoneyWorldPos.xz * 13.5 + vec2(31.7, 19.4));
            float grainAmp = 0.055 * (1.0 - honeyWet.z) * clamp(uHoneyWetness, 0.0, 1.0);
            vec3 worldUpView = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
            vec3 worldXView  = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
            vec3 worldZView  = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
            normal = normalize(normal + (worldXView * grainX + worldZView * grainZ) * grainAmp);
            // Flatten normal completely inside standing puddle cores for mirror reflections!
            normal = normalize(mix(normal, worldUpView, honeyWet.z * 0.88));
          }`
        )
        // D. Blend real Half-Res Planar Scene Reflections (red taillights, cars, lamps, buildings!)
        .replace(
          '#include <dithering_fragment>',
          `if (uHasPlanarReflection > 0.5 && uHoneyWetness > 0.02 && uHoneyReflIntensity > 0.02) {
            float planeDist = abs(vHoneyWorldPos.y - uReflectPlaneY);
            float planeFade = 1.0 - smoothstep(0.14, 0.62, planeDist);
            float reflMask = (honeyWet.y * 0.86 + honeyWet.x * 0.24) * planeFade;
            if (reflMask > 0.006) {
              vec4 projUv = uPlanarTextureMatrix * vec4(vHoneyWorldPos, 1.0);
              if (projUv.w > 0.05) {
                vec2 rUv = projUv.xy / projUv.w;
                // Micro-ripple distortion on damp asphalt, ultra-smooth inside puddle cores
                float ripAmt = mix(0.0075, 0.0011, honeyWet.z);
                vec2 ripple = vec2(
                  honeyGradNoise2D(vHoneyWorldPos.xz * 4.2),
                  honeyGradNoise2D(vHoneyWorldPos.xz * 4.2 + vec2(11.3, 27.9))
                ) * ripAmt;
                vec2 baseUv = clamp(rUv + ripple, vec2(0.003), vec2(0.997));

                // 5-tap roughness-adaptive blur so damp tar has soft glossy streaks and puddles stay crisp
                float blurStep = mix(0.0046, 0.0008, honeyWet.z);
                vec3 reflCol = texture2D(uPlanarReflectionTex, baseUv).rgb * 0.40;
                reflCol += texture2D(uPlanarReflectionTex, clamp(baseUv + vec2(blurStep, blurStep), vec2(0.003), vec2(0.997))).rgb * 0.15;
                reflCol += texture2D(uPlanarReflectionTex, clamp(baseUv + vec2(-blurStep, blurStep), vec2(0.003), vec2(0.997))).rgb * 0.15;
                reflCol += texture2D(uPlanarReflectionTex, clamp(baseUv + vec2(blurStep, -blurStep), vec2(0.003), vec2(0.997))).rgb * 0.15;
                reflCol += texture2D(uPlanarReflectionTex, clamp(baseUv + vec2(-blurStep, -blurStep), vec2(0.003), vec2(0.997))).rgb * 0.15;

                vec3 viewDirV = normalize(vViewPosition);
                float fresnel = 0.24 + 0.76 * pow(1.0 - clamp(dot(normal, viewDirV), 0.0, 1.0), 2.8);
                float reflWeight = clamp(reflMask * fresnel * uHoneyReflIntensity * 0.84, 0.0, 0.82);

                // Preserve bright HDR red taillight & streetlamp reflection energy so selective Bloom catches puddles!
                gl_FragColor.rgb = mix(gl_FragColor.rgb, reflCol * 1.08, reflWeight);
              }
            }
          }
          #include <dithering_fragment>`
        );
  };

  material.customProgramCacheKey = () => `plf_honey_wet_road_${surfaceRole}_v4`;
  material.needsUpdate = true;
  return material;
}
