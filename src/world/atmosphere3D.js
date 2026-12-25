// Project Love Fighter v3.2.0 — Golden-Afternoon Atmosphere, Sky Dome, Clouds & Shadow Rig
// Aesthetic: GTA San Andreas × crisp Neo-Retro Pop-Art cel-shading

import * as THREE from 'three';

const WORLD_W = 380;
const WORLD_H = 240;
const SHADOW_HALF_EXTENT = 55;
const SHADOW_MAP_SIZE = 1024;
const SUN_DISTANCE = 135;

// Warm golden-afternoon sun direction (matching sky disc & directional shadow light)
const SUN_DIR = new THREE.Vector3(0.58, 0.44, 0.42).normalize();
const RIM_DIR = new THREE.Vector3(-0.72, 0.34, -0.58).normalize();

function createSkyDomeMaterial(sunDir) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSunDir: { value: sunDir.clone().normalize() },
      uHorizonColor: { value: new THREE.Color('#fde8c0') },
      uMidSkyColor: { value: new THREE.Color('#87cef2') },
      uZenithColor: { value: new THREE.Color('#3b82d4') },
      uSunCoreColor: { value: new THREE.Color('#fff9dc') },
      uSunGlowColor: { value: new THREE.Color('#ffd082') },
      uBelowColor: { value: new THREE.Color('#ebd5b0') },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uHorizonColor;
      uniform vec3 uMidSkyColor;
      uniform vec3 uZenithColor;
      uniform vec3 uSunCoreColor;
      uniform vec3 uSunGlowColor;
      uniform vec3 uBelowColor;
      uniform float uTime;

      varying vec3 vWorldDir;

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, -1.0, 1.0);

        // Smooth golden-afternoon gradient: warm cream-gold horizon -> soft cyan -> crisp azure zenith
        vec3 sky;
        if (h < 0.0) {
          float belowT = smoothstep(0.0, -0.28, h);
          sky = mix(uHorizonColor, uBelowColor, belowT);
        } else {
          float tMid = smoothstep(0.0, 0.24, h);
          float tTop = smoothstep(0.22, 0.88, h);
          sky = mix(uHorizonColor, uMidSkyColor, tMid);
          sky = mix(sky, uZenithColor, tTop);
        }

        // Subtle warm golden atmospheric scattering near the sun azimuth along horizon
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float horizonMask = 1.0 - smoothstep(-0.06, 0.42, h);
        float warmScatter = pow(sunDot, 3.0) * horizonMask * 0.45;
        sky = mix(sky, uSunGlowColor, clamp(warmScatter, 0.0, 0.55));

        // Soft Mie glow halo + crisp glowing afternoon sun disc
        float glow = pow(sunDot, 16.0) * 0.52 + pow(sunDot, 64.0) * 0.45;
        float disc = smoothstep(0.9965, 0.9984, sunDot);
        sky += uSunGlowColor * glow;
        sky = mix(sky, uSunCoreColor, clamp(disc, 0.0, 1.0));

        // Gentle subtle horizon mist shimmer
        float pulse = 0.015 * sin(uTime * 0.35 + dir.x * 3.0);
        sky += uHorizonColor * max(0.0, horizonMask - 0.5) * pulse;

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
}

function hash01(seed) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function createCloudClusterMaterial() {
  return new THREE.ShaderMaterial({
    fog: false,
    transparent: false,
    uniforms: {
      uSunDir: { value: SUN_DIR.clone() },
      uLitColor: { value: new THREE.Color('#fffdf7') },
      uMidColor: { value: new THREE.Color('#f7efe2') },
      uShadowColor: { value: new THREE.Color('#cddbf0') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      void main() {
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uLitColor;
      uniform vec3 uMidColor;
      uniform vec3 uShadowColor;
      varying vec3 vNormalW;

      void main() {
        vec3 n = normalize(vNormalW);
        float ndl = dot(n, normalize(uSunDir)) * 0.5 + 0.5;
        float up = n.y * 0.5 + 0.5;
        float shade = mix(ndl, up, 0.45);

        // Soft 3-band stylized Pop-Art cloud cel shading
        vec3 col = mix(uShadowColor, uMidColor, smoothstep(0.28, 0.42, shade));
        col = mix(col, uLitColor, smoothstep(0.56, 0.68, shade));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function buildFluffyClouds(count = 24) {
  const cloudsGroup = new THREE.Group();
  cloudsGroup.name = 'GoldenAfternoonClouds';

  const puffGeo = new THREE.IcosahedronGeometry(1, 1);
  // Gently flatten bottom silhouette for classic stylized cumulus clouds
  const posAttr = puffGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    if (y < 0) posAttr.setY(i, y * 0.56);
  }
  puffGeo.computeVertexNormals();

  const cloudMat = createCloudClusterMaterial();
  const cloudItems = [];

  for (let i = 0; i < count; i++) {
    const s = `cloud_${i}`;
    const cluster = new THREE.Group();
    const x = -110 + hash01(`${s}_x`) * (WORLD_W + 220);
    const y = 78 + hash01(`${s}_y`) * 20;
    const z = -90 + hash01(`${s}_z`) * (WORLD_H + 180);
    const scale = 0.85 + hash01(`${s}_sc`) * 0.95;
    const speed = 1.4 + hash01(`${s}_sp`) * 1.9;

    const puffCount = 5 + Math.floor(hash01(`${s}_pc`) * 4);
    for (let p = 0; p < puffCount; p++) {
      const ps = `${s}_p_${p}`;
      const px = (p - (puffCount - 1) * 0.5) * (4.1 + hash01(`${ps}_dx`) * 1.8);
      const py = Math.sin((p / Math.max(1, puffCount - 1)) * Math.PI) * 2.2 + (hash01(`${ps}_dy`) - 0.35) * 1.4;
      const pz = (hash01(`${ps}_dz`) - 0.5) * 4.4;
      const rx = 4.2 + hash01(`${ps}_rx`) * 3.4;
      const ry = 2.6 + hash01(`${ps}_ry`) * 2.2;
      const rz = 3.6 + hash01(`${ps}_rz`) * 2.8;

      const puff = new THREE.Mesh(puffGeo, cloudMat);
      puff.position.set(px, py, pz);
      puff.scale.set(rx, ry, rz);
      puff.rotation.y = hash01(`${ps}_rot`) * Math.PI * 2;
      puff.castShadow = false;
      puff.receiveShadow = false;
      cluster.add(puff);
    }

    cluster.position.set(x, y, z);
    cluster.scale.setScalar(scale);
    cloudsGroup.add(cluster);
    cloudItems.push({ group: cluster, baseX: x, speed });
  }

  return { cloudsGroup, cloudItems, puffGeo, cloudMat };
}

/**
 * Sets up the sunny GTA-San-Andreas golden-afternoon sky dome, drifting cel-shaded clouds,
 * camera-following texel-snapped sun shadow rig, hemisphere fill, golden rim light, and fog.
 */
export function buildAtmosphere3D(scene, renderer) {
  if (renderer?.shadowMap) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
  }

  // Atmospheric backdrop & distant golden-blue haze
  scene.background = new THREE.Color(0x9ed3f5);
  scene.fog = new THREE.Fog(0xdbeefe, 125, 340);

  // 1. Sky Dome
  const skyGeo = new THREE.SphereGeometry(480, 32, 20);
  const skyMat = createSkyDomeMaterial(SUN_DIR);
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.name = 'GoldenAfternoonSkyDome';
  skyDome.position.set(WORLD_W * 0.5, 0, WORLD_H * 0.5);
  skyDome.frustumCulled = false;
  skyDome.renderOrder = -10;
  scene.add(skyDome);

  // 2. Fluffy stylized cel-shaded clouds
  const { cloudsGroup, cloudItems, puffGeo, cloudMat } = buildFluffyClouds(24);
  scene.add(cloudsGroup);

  // 3. Camera-following warm directional sun light with texel-snapped shadows
  const sunLight = new THREE.DirectionalLight(0xfff4d6, 1.85);
  sunLight.name = 'AfternoonSunLight';
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 280;
  sunLight.shadow.camera.left = -SHADOW_HALF_EXTENT;
  sunLight.shadow.camera.right = SHADOW_HALF_EXTENT;
  sunLight.shadow.camera.top = SHADOW_HALF_EXTENT;
  sunLight.shadow.camera.bottom = -SHADOW_HALF_EXTENT;
  sunLight.shadow.bias = -0.00055;
  sunLight.shadow.normalBias = 0.045;

  const initTarget = new THREE.Vector3(WORLD_W * 0.5, 0, WORLD_H * 0.5);
  sunLight.target.position.copy(initTarget);
  sunLight.position.copy(initTarget).addScaledVector(SUN_DIR, SUN_DISTANCE);
  scene.add(sunLight.target);
  scene.add(sunLight);

  // 4. Warm sky / cool harbor-blue ground hemisphere bounce fill
  const hemiLight = new THREE.HemisphereLight(0xfef9e7, 0x3b6078, 1.25);
  hemiLight.name = 'AfternoonHemiLight';
  scene.add(hemiLight);

  // 5. Subtle warm golden backlight rim light
  const rimLight = new THREE.DirectionalLight(0xffb36b, 0.42);
  rimLight.name = 'GoldenRimLight';
  rimLight.position.copy(initTarget).addScaledVector(RIM_DIR, 120);
  rimLight.castShadow = false;
  scene.add(rimLight);

  // Precomputed orthonormal shadow camera basis for shimmer-free texel snapping
  const _lightFwd = SUN_DIR.clone().negate().normalize();
  const _lightRight = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), _lightFwd).normalize();
  const _lightUp = new THREE.Vector3().crossVectors(_lightFwd, _lightRight).normalize();
  const _snappedTarget = new THREE.Vector3();
  const texelWorldSize = (SHADOW_HALF_EXTENT * 2) / SHADOW_MAP_SIZE;
  const minCloudX = -130;
  const cloudSpanX = WORLD_W + 260;

  function update(tSec = 0, camTarget = null) {
    skyMat.uniforms.uTime.value = tSec;

    if (camTarget) {
      const tx = Number.isFinite(camTarget.x) ? camTarget.x : WORLD_W * 0.5;
      const tz = Number.isFinite(camTarget.z) ? camTarget.z : WORLD_H * 0.5;

      // Keep sky dome centered on viewer target so horizon stays infinitely distant
      skyDome.position.set(tx, 0, tz);

      // Snap shadow camera center to exact texel grid in light-space to eliminate shadow shimmer
      const rawCenterX = tx;
      const rawCenterZ = tz;
      _snappedTarget.set(rawCenterX, 0, rawCenterZ);

      const u = _snappedTarget.dot(_lightRight);
      const v = _snappedTarget.dot(_lightUp);
      const w = _snappedTarget.dot(_lightFwd);

      const snappedU = Math.round(u / texelWorldSize) * texelWorldSize;
      const snappedV = Math.round(v / texelWorldSize) * texelWorldSize;

      _snappedTarget
        .set(0, 0, 0)
        .addScaledVector(_lightRight, snappedU)
        .addScaledVector(_lightUp, snappedV)
        .addScaledVector(_lightFwd, w);

      sunLight.target.position.copy(_snappedTarget);
      sunLight.target.updateMatrixWorld();
      sunLight.position.copy(_snappedTarget).addScaledVector(SUN_DIR, SUN_DISTANCE);
    }

    // Gently drift clouds across the golden sky
    for (let i = 0; i < cloudItems.length; i++) {
      const c = cloudItems[i];
      let nextX = c.baseX + tSec * c.speed;
      nextX = minCloudX + (((nextX - minCloudX) % cloudSpanX) + cloudSpanX) % cloudSpanX;
      c.group.position.x = nextX;
    }
  }

  function dispose() {
    scene.remove(skyDome);
    scene.remove(cloudsGroup);
    scene.remove(sunLight);
    scene.remove(sunLight.target);
    scene.remove(hemiLight);
    scene.remove(rimLight);

    skyGeo.dispose();
    skyMat.dispose();
    puffGeo.dispose();
    cloudMat.dispose();
    sunLight.dispose?.();
    hemiLight.dispose?.();
    rimLight.dispose?.();
  }

  return {
    skyDome,
    sunLight,
    hemiLight,
    rimLight,
    cloudsGroup,
    update,
    dispose,
  };
}
