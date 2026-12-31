// Project Love Fighter v4.0 (Wave 2) — „Honey After-Rain“ Evening Atmosphere & Classic Daylight Preset Engine
// - PMREMGenerator Honey-Dusk & Classic-Day HDRI Environment Maps (`scene.environment`)
// - Warm Honey Evening Sky Dome (#FFB84D / #FFD485 horizon, warm dusk clouds, FogExp2 evening haze)
// - Low Golden Abendsonne with texel-snapped soft shadows (acne-free)
// - Dynamic 8-Light Camera-Nearest Streetlamp PointLight Pool + Translucent Downward Fresnel Light Cones

import * as THREE from 'three';
import {
  HONEY_SHARED_UNIFORMS,
  getHoneyGraphicsState,
  onHoneyGraphicsChange,
} from './honeyPostProcessing3D.js';

const WORLD_W = 380;
const WORLD_H = 240;
const SHADOW_HALF_EXTENT = 48;
const SHADOW_MAP_SIZE = 2048;
const SUN_DISTANCE = 145;

const SUN_DIR_DUSK = new THREE.Vector3(-0.63, 0.27, 0.72).normalize();
const SUN_DIR_DAY = new THREE.Vector3(0.54, 0.56, 0.42).normalize();
const RIM_DIR = new THREE.Vector3(0.68, 0.34, -0.64).normalize();

// Global registry of streetlamp head positions (in Three.js meters) for the Dynamic 8-PointLight Pool
const _registeredStreetlamps = [];

export function clearRegisteredHoneyStreetlamps() {
  _registeredStreetlamps.length = 0;
}

export function registerHoneyStreetlamp(worldX, worldY, worldZ) {
  if (!Number.isFinite(worldX) || !Number.isFinite(worldY) || !Number.isFinite(worldZ)) return;
  _registeredStreetlamps.push({ x: worldX, y: worldY, z: worldZ });
}

let _sharedLampConeMat = null;
export function getStreetlampFresnelConeMaterial() {
  if (_sharedLampConeMat) return _sharedLampConeMat;
  _sharedLampConeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: {
      uCityLights: HONEY_SHARED_UNIFORMS.uCityLights,
      uConeColor: { value: new THREE.Color('#ffc46b') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDirV;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDirV = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uCityLights;
      uniform vec3 uConeColor;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDirV;

      void main() {
        if (uCityLights <= 0.02) discard;
        // Soft center-weighted volumetric beam (fades smoothly at cone sides and toward pavement)
        float ndv = abs(dot(normalize(vNormalV), normalize(vViewDirV)));
        float fresnelSoft = pow(ndv, 1.45);
        float verticalFade = smoothstep(0.0, 0.88, vUv.y) * (1.0 - smoothstep(0.90, 1.0, vUv.y));
        float alpha = fresnelSoft * verticalFade * 0.165 * clamp(uCityLights, 0.0, 1.4);
        if (alpha <= 0.003) discard;
        gl_FragColor = vec4(uConeColor * 1.15, alpha);
      }
    `,
  });
  return _sharedLampConeMat;
}

let _sharedLampBulbMat = null;
export function getStreetlampHdrBulbMaterial() {
  if (_sharedLampBulbMat) return _sharedLampBulbMat;
  _sharedLampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d1,
    emissive: new THREE.Color(0xffbe4d),
    emissiveIntensity: 2.95,
    roughness: 0.15,
    metalness: 0.0,
  });
  onHoneyGraphicsChange((st) => {
    if (_sharedLampBulbMat) {
      _sharedLampBulbMat.emissiveIntensity = 0.25 + 2.75 * Math.max(0, Number(st.cityLights) || 0);
    }
  });
  return _sharedLampBulbMat;
}

function createProceduralEnvMap(renderer, isDusk = true) {
  if (!renderer) return null;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(isDusk ? 0x4b3f5c : 0xbad7f2);

    // Upper sky dome
    const domeGeo = new THREE.SphereGeometry(22, 20, 14);
    const domeMat = new THREE.MeshBasicMaterial({
      color: isDusk ? 0x5c4a68 : 0xfff8e7,
      side: THREE.BackSide,
    });
    envScene.add(new THREE.Mesh(domeGeo, domeMat));

    // Warm glowing Honey horizon cylinder band (key for car clearcoat & wet asphalt reflections!)
    const horizonGeo = new THREE.CylinderGeometry(19, 19, 8.5, 28, 1, true);
    const horizonMat = new THREE.MeshBasicMaterial({
      color: isDusk ? 0xffb84d : 0x7dd3fc,
      side: THREE.BackSide,
    });
    const horizonBand = new THREE.Mesh(horizonGeo, horizonMat);
    horizonBand.position.y = 1.6;
    envScene.add(horizonBand);

    // Secondary golden upper horizon band
    const midBandGeo = new THREE.CylinderGeometry(19.5, 19.5, 6.0, 28, 1, true);
    const midBandMat = new THREE.MeshBasicMaterial({
      color: isDusk ? 0xf59e56 : 0xbbe6ff,
      side: THREE.BackSide,
    });
    const midBand = new THREE.Mesh(midBandGeo, midBandMat);
    midBand.position.y = 6.2;
    envScene.add(midBand);

    // Ground bounce plane
    const groundMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(44, 44).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: isDusk ? 0x2c2433 : 0x64748b })
    );
    groundMesh.position.y = -4;
    envScene.add(groundMesh);

    // Bright sunset / daylight sun disc for crisp clearcoat specular highlight
    const sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(isDusk ? 3.2 : 2.6, 12, 8),
      new THREE.MeshBasicMaterial({ color: isDusk ? 0xffe09e : 0xffffff })
    );
    const sDir = isDusk ? SUN_DIR_DUSK : SUN_DIR_DAY;
    sunDisc.position.copy(sDir).multiplyScalar(15);
    envScene.add(sunDisc);

    const rt = pmrem.fromScene(envScene, 0.035);
    domeGeo.dispose();
    domeMat.dispose();
    horizonGeo.dispose();
    horizonMat.dispose();
    midBandGeo.dispose();
    midBandMat.dispose();
    groundMesh.geometry.dispose();
    groundMesh.material.dispose();
    sunDisc.geometry.dispose();
    sunDisc.material.dispose();
    pmrem.dispose();
    return rt;
  } catch {
    return null;
  }
}

function createSkyDomeMaterial(sunDir) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSunDir: { value: sunDir.clone().normalize() },
      uHorizonColor: { value: new THREE.Color('#f7c37e') },
      uWarmHorizonColor: { value: new THREE.Color('#ffd485') },
      uMidSkyColor: { value: new THREE.Color('#c97d5b') },
      uZenithColor: { value: new THREE.Color('#3b3556') },
      uSunCoreColor: { value: new THREE.Color('#fff7dc') },
      uSunGlowColor: { value: new THREE.Color('#ffb84d') },
      uBelowColor: { value: new THREE.Color('#78554c') },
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
      uniform vec3 uWarmHorizonColor;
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
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        vec3 horCol = mix(uHorizonColor, uWarmHorizonColor, pow(sunDot, 1.6) * 0.84);

        vec3 sky;
        if (h < 0.0) {
          sky = mix(horCol, uBelowColor, smoothstep(0.0, -0.25, h));
        } else {
          float tMid = smoothstep(0.0, 0.24, h);
          float tTop = smoothstep(0.18, 0.82, h);
          sky = mix(horCol, uMidSkyColor, tMid);
          sky = mix(sky, uZenithColor, tTop);
        }

        float horizonMask = 1.0 - smoothstep(-0.04, 0.42, h);
        sky = mix(sky, uSunGlowColor, clamp(pow(sunDot, 2.6) * horizonMask * 0.52, 0.0, 0.58));

        float glow = pow(sunDot, 14.0) * 0.54 + pow(sunDot, 64.0) * 0.48;
        float disc = smoothstep(0.9962, 0.9985, sunDot);
        sky += uSunGlowColor * glow;
        sky = mix(sky, uSunCoreColor, clamp(disc, 0.0, 1.0));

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
      uSunDir: { value: SUN_DIR_DUSK.clone() },
      uLitColor: { value: new THREE.Color('#ffd89b') },
      uMidColor: { value: new THREE.Color('#d9946c') },
      uShadowColor: { value: new THREE.Color('#6a5574') },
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
        float shade = mix(ndl, up, 0.44);
        vec3 col = mix(uShadowColor, uMidColor, smoothstep(0.24, 0.46, shade));
        col = mix(col, uLitColor, smoothstep(0.54, 0.74, shade));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function buildFluffyClouds(count = 26) {
  const cloudsGroup = new THREE.Group();
  cloudsGroup.name = 'PalworldFluffyClouds';

  const puffGeo = new THREE.IcosahedronGeometry(1, 2);
  const posAttr = puffGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    if (y < 0) posAttr.setY(i, y * 0.52);
  }
  puffGeo.computeVertexNormals();

  const cloudMat = createCloudClusterMaterial();
  const cloudItems = [];

  for (let i = 0; i < count; i++) {
    const s = `cloud_${i}`;
    const cluster = new THREE.Group();
    const bandRoll = i % 4;
    let band = 'north';
    let x = 0;
    let z = 0;
    if (bandRoll === 2) {
      band = 'west';
      x = -96 - hash01(`${s}_x`) * 105;
      z = -60 + hash01(`${s}_z`) * (WORLD_H + 90);
    } else if (bandRoll === 3) {
      band = 'east';
      x = WORLD_W + 96 + hash01(`${s}_x`) * 105;
      z = -60 + hash01(`${s}_z`) * (WORLD_H + 90);
    } else {
      band = 'north';
      x = -140 + hash01(`${s}_x`) * (WORLD_W + 280);
      z = -78 - hash01(`${s}_z`) * 115;
    }
    const y = 94 + hash01(`${s}_y`) * 38;
    const scale = 0.92 + hash01(`${s}_sc`) * 1.08;
    const speed = 1.1 + hash01(`${s}_sp`) * 1.5;

    const puffCount = 5 + Math.floor(hash01(`${s}_pc`) * 4);
    for (let p = 0; p < puffCount; p++) {
      const ps = `${s}_p_${p}`;
      const px = (p - (puffCount - 1) * 0.5) * (4.2 + hash01(`${ps}_dx`) * 1.8);
      const py = Math.sin((p / Math.max(1, puffCount - 1)) * Math.PI) * 2.4 + (hash01(`${ps}_dy`) - 0.35) * 1.3;
      const pz = (hash01(`${ps}_dz`) - 0.5) * 4.5;
      const rx = 4.5 + hash01(`${ps}_rx`) * 3.4;
      const ry = 2.8 + hash01(`${ps}_ry`) * 2.2;
      const rz = 3.8 + hash01(`${ps}_rz`) * 2.8;

      const puff = new THREE.Mesh(puffGeo, cloudMat);
      puff.position.set(px, py, pz);
      puff.scale.set(rx, ry, rz);
      puff.rotation.y = hash01(`${ps}_rot`) * Math.PI * 2;
      cluster.add(puff);
    }

    cluster.position.set(x, y, z);
    cluster.scale.setScalar(scale);
    cloudsGroup.add(cluster);
    cloudItems.push({ group: cluster, band, baseX: x, baseZ: z, speed });
  }

  return { cloudsGroup, cloudItems, puffGeo, cloudMat };
}

function createHorizonVariationTexture(kind = 'meadow', size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (kind === 'rock') {
    ctx.fillStyle = '#8aa1b8';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 48; i++) {
      const s = `hr_${i}`;
      const y = hash01(`${s}_y`) * size;
      const h = 6 + hash01(`${s}_h`) * 24;
      const light = hash01(`${s}_l`) > 0.48;
      ctx.fillStyle = light ? 'rgba(182, 206, 228, 0.16)' : 'rgba(72, 92, 114, 0.18)';
      ctx.fillRect(0, y, size, h);
    }
    for (let i = 0; i < 160; i++) {
      const s = `hrs_${i}`;
      ctx.fillStyle = hash01(`${s}_t`) > 0.5 ? 'rgba(220, 236, 250, 0.14)' : 'rgba(58, 74, 94, 0.16)';
      ctx.fillRect(hash01(`${s}_x`) * size, hash01(`${s}_y`) * size, 6 + hash01(`${s}_w`) * 22, 2 + hash01(`${s}_h`) * 6);
    }
  } else {
    const isFar = kind === 'hillFar';
    const isNear = kind === 'hillNear';
    ctx.fillStyle = isFar ? '#66a46c' : isNear ? '#5eb347' : '#6dc050';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 36; i++) {
      const s = `hm_${kind}_${i}`;
      const px = hash01(`${s}_x`) * size;
      const py = hash01(`${s}_y`) * size;
      const rad = 20 + hash01(`${s}_r`) * 44;
      const bright = hash01(`${s}_b`) > 0.46;
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          const cx = px + ox * size;
          const cy = py + oy * size;
          const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
          if (bright) {
            g.addColorStop(0, isFar ? 'rgba(136, 198, 128, 0.24)' : 'rgba(156, 224, 98, 0.24)');
          } else {
            g.addColorStop(0, isFar ? 'rgba(66, 124, 80, 0.22)' : 'rgba(62, 134, 46, 0.20)');
          }
          g.addColorStop(1, 'rgba(100, 175, 80, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 140; i++) {
      const s = `hg_${kind}_${i}`;
      const x = hash01(`${s}_x`) * size;
      const y = hash01(`${s}_y`) * size;
      ctx.strokeStyle = hash01(`${s}_t`) > 0.5 ? 'rgba(176, 232, 118, 0.22)' : 'rgba(54, 116, 44, 0.18)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (hash01(`${s}_dx`) - 0.5) * 5, y - 4 - hash01(`${s}_dy`) * 6);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function buildPalworldHorizonHills() {
  const horizonGroup = new THREE.Group();
  horizonGroup.name = 'PalworldHorizonHillsAndAlps';

  const disposables = [];

  const meadowTex = createHorizonVariationTexture('meadow', 256);
  meadowTex.repeat.set(16, 8);
  const hillNearTex = createHorizonVariationTexture('hillNear', 256);
  hillNearTex.repeat.set(3, 2);
  const hillFarTex = createHorizonVariationTexture('hillFar', 256);
  hillFarTex.repeat.set(3, 2);
  const rockTex = createHorizonVariationTexture('rock', 256);
  rockTex.repeat.set(2, 2);
  disposables.push(meadowTex, hillNearTex, hillFarTex, rockTex);

  const meadowMat = new THREE.MeshStandardMaterial({ map: meadowTex, color: 0xf4fae8, roughness: 0.92, metalness: 0.0 });
  const hillNearMat = new THREE.MeshStandardMaterial({ map: hillNearTex, color: 0xf2fae4, roughness: 0.92, metalness: 0.0 });
  const hillFarMat = new THREE.MeshStandardMaterial({ map: hillFarTex, color: 0xebf6ea, roughness: 0.92, metalness: 0.0 });
  const alpRockMat = new THREE.MeshStandardMaterial({ map: rockTex, color: 0xe6eff8, roughness: 0.88, metalness: 0.02 });
  const alpSnowMat = new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: 0.82, metalness: 0.0 });
  const pineTrunkMat = new THREE.MeshStandardMaterial({ color: 0x6e4c30, roughness: 0.94, metalness: 0.0 });
  const pineFoliageMat = new THREE.MeshStandardMaterial({ color: 0x2f7d3d, roughness: 0.9, metalness: 0.0 });
  disposables.push(meadowMat, hillNearMat, hillFarMat, alpRockMat, alpSnowMat, pineTrunkMat, pineFoliageMat);

  const addApron = (w, d, cx, cz) => {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    disposables.push(g);
    const m = new THREE.Mesh(g, meadowMat);
    m.position.set(cx, -0.06, cz);
    m.receiveShadow = true;
    horizonGroup.add(m);
  };
  addApron(WORLD_W + 560, 260, WORLD_W * 0.5, -130);
  addApron(280, 170, -140, 83);
  addApron(280, 162, WORLD_W + 140, 79);

  const hillGeo = new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
  disposables.push(hillGeo);
  const placedHills = [];

  const placeHill = (x, z, rx, ry, rz, mat, band) => {
    const h = new THREE.Mesh(hillGeo, mat);
    h.position.set(x, -0.4, z);
    h.scale.set(rx, ry, rz);
    h.receiveShadow = true;
    horizonGroup.add(h);
    placedHills.push({ x, z, rx, ry, rz, band });
  };

  for (let i = 0; i < 18; i++) {
    const s = `nh_${i}`;
    const x = -110 + (i / 17) * (WORLD_W + 220) + (hash01(`${s}_x`) - 0.5) * 18;
    const z = -34 - hash01(`${s}_z`) * 42;
    placeHill(x, z, 28 + hash01(`${s}_rx`) * 24, 9 + hash01(`${s}_ry`) * 11, 22 + hash01(`${s}_rz`) * 18, i % 2 === 0 ? hillNearMat : hillFarMat, 'north');
  }
  for (let i = 0; i < 10; i++) {
    const s = `wh_${i}`;
    const z = -15 + (i / 9) * 155;
    const x = -32 - hash01(`${s}_x`) * 38;
    placeHill(x, z, 24 + hash01(`${s}_rx`) * 20, 10 + hash01(`${s}_ry`) * 13, 24 + hash01(`${s}_rz`) * 18, hillNearMat, 'west');
  }
  for (let i = 0; i < 10; i++) {
    const s = `eh_${i}`;
    const z = -15 + (i / 9) * 148;
    const x = WORLD_W + 34 + hash01(`${s}_x`) * 38;
    placeHill(x, z, 24 + hash01(`${s}_rx`) * 22, 11 + hash01(`${s}_ry`) * 14, 24 + hash01(`${s}_rz`) * 18, hillFarMat, 'east');
  }

  const northHills = placedHills.filter((h) => h.band === 'north');
  const westHills = placedHills.filter((h) => h.band === 'west');
  const eastHills = placedHills.filter((h) => h.band === 'east');
  const pineTargets = [];
  const sampleBandPines = (list, count, prefix) => {
    for (let i = 0; i < count; i++) {
      const hill = list[Math.floor((i / count) * list.length) % list.length];
      const s = `${prefix}_pine_${i}`;
      const ang = hash01(`${s}_a`) * Math.PI * 2;
      const dist = 0.08 + hash01(`${s}_d`) * 0.42;
      const u = Math.cos(ang) * dist;
      const v = Math.sin(ang) * dist;
      const px = hill.x + u * hill.rx;
      const pz = hill.z + v * hill.rz;
      const py = -0.4 + hill.ry * Math.sqrt(Math.max(0.05, 1 - u * u - v * v)) - 0.22;
      const sc = 0.85 + hash01(`${s}_sc`) * 0.65;
      const rotY = hash01(`${s}_r`) * Math.PI * 2;
      pineTargets.push({ x: px, y: py, z: pz, sc, rotY, tone: hash01(`${s}_t`) });
    }
  };
  sampleBandPines(northHills, 16, 'n');
  sampleBandPines(westHills, 10, 'w');
  sampleBandPines(eastHills, 10, 'e');

  const pineCount = pineTargets.length;
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 2.2, 5);
  trunkGeo.translate(0, 1.1, 0);
  const tierLowGeo = new THREE.ConeGeometry(2.1, 4.4, 6);
  tierLowGeo.translate(0, 3.6, 0);
  const tierHighGeo = new THREE.ConeGeometry(1.45, 3.6, 6);
  tierHighGeo.translate(0, 5.8, 0);
  disposables.push(trunkGeo, tierLowGeo, tierHighGeo);

  const trunks = new THREE.InstancedMesh(trunkGeo, pineTrunkMat, pineCount);
  const tiersLow = new THREE.InstancedMesh(tierLowGeo, pineFoliageMat, pineCount);
  const tiersHigh = new THREE.InstancedMesh(tierHighGeo, pineFoliageMat, pineCount);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  for (let i = 0; i < pineCount; i++) {
    const pt = pineTargets[i];
    dummy.position.set(pt.x, pt.y, pt.z);
    dummy.rotation.set(0, pt.rotY, 0);
    dummy.scale.setScalar(pt.sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    tiersLow.setMatrixAt(i, dummy.matrix);
    tiersHigh.setMatrixAt(i, dummy.matrix);

    cTmp.setHex(pt.tone > 0.65 ? 0x3b8e48 : pt.tone > 0.3 ? 0x2f7d3d : 0x276838);
    tiersLow.setColorAt(i, cTmp);
    tiersHigh.setColorAt(i, cTmp.clone().offsetHSL(0, 0.02, 0.04));
  }
  trunks.instanceMatrix.needsUpdate = true;
  tiersLow.instanceMatrix.needsUpdate = true;
  tiersHigh.instanceMatrix.needsUpdate = true;
  if (tiersLow.instanceColor) tiersLow.instanceColor.needsUpdate = true;
  if (tiersHigh.instanceColor) tiersHigh.instanceColor.needsUpdate = true;
  horizonGroup.add(trunks, tiersLow, tiersHigh);

  const peakGeo = new THREE.ConeGeometry(1, 1, 7);
  const capGeo = new THREE.ConeGeometry(0.44, 0.42, 7);
  disposables.push(peakGeo, capGeo);

  for (let i = 0; i < 16; i++) {
    const s = `alp_${i}`;
    const x = -170 + (i / 15) * (WORLD_W + 340) + (hash01(`${s}_jx`) - 0.5) * 22;
    const z = -125 - hash01(`${s}_jz`) * 55;
    const rad = 34 + hash01(`${s}_r`) * 26;
    const h = 42 + hash01(`${s}_h`) * 36;

    const peak = new THREE.Group();
    const base = new THREE.Mesh(peakGeo, alpRockMat);
    base.scale.set(rad, h, rad * 0.82);
    base.position.y = h * 0.5 - 1;
    const snow = new THREE.Mesh(capGeo, alpSnowMat);
    snow.scale.set(rad * 1.02, h * 1.02, rad * 0.84);
    snow.position.y = h * 0.79 - 1;
    peak.add(base, snow);
    peak.position.set(x, 0, z);
    peak.rotation.y = hash01(`${s}_ry`) * Math.PI;
    horizonGroup.add(peak);
  }

  return {
    horizonGroup,
    dispose() {
      for (const d of disposables) d.dispose?.();
    },
  };
}

export function buildAtmosphere3D(scene, renderer) {
  if (renderer?.shadowMap) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  const duskEnvRT = createProceduralEnvMap(renderer, true);
  const dayEnvRT = createProceduralEnvMap(renderer, false);
  const activeSunDir = SUN_DIR_DUSK.clone();

  // Soft warm Honey-Evening FogExp2 (adaptive density in update() for high-altitude 3D map overview)
  const fogDusk = new THREE.FogExp2(0xd89c6c, 0.0029);
  const fogDay = new THREE.Fog(0xdcf0ff, 145, 410);
  scene.background = new THREE.Color(0xd89c6c);
  scene.fog = fogDusk;
  if (duskEnvRT?.texture) scene.environment = duskEnvRT.texture;

  // 1. Sky Dome
  const skyGeo = new THREE.SphereGeometry(520, 32, 20);
  const skyMat = createSkyDomeMaterial(activeSunDir);
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.name = 'HoneySkyDome';
  skyDome.position.set(WORLD_W * 0.5, 0, WORLD_H * 0.5);
  skyDome.frustumCulled = false;
  skyDome.renderOrder = -10;
  scene.add(skyDome);

  // 2. Fluffy Evening / Daylight Clouds
  const { cloudsGroup, cloudItems, puffGeo, cloudMat } = buildFluffyClouds(26);
  scene.add(cloudsGroup);

  // 3. Rolling Hills & Bavarian Alps Horizon Ring
  const horizon = buildPalworldHorizonHills();
  scene.add(horizon.horizonGroup);

  // 4. Low Golden Abendsonne with texel-snapped 2048px PCFSoft shadows (zero shadow acne!)
  const sunLight = new THREE.DirectionalLight(0xffb85c, 2.05);
  sunLight.name = 'HoneySunLight';
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  sunLight.shadow.radius = 3.4;
  sunLight.shadow.camera.near = 18;
  sunLight.shadow.camera.far = 310;
  sunLight.shadow.camera.left = -SHADOW_HALF_EXTENT;
  sunLight.shadow.camera.right = SHADOW_HALF_EXTENT;
  sunLight.shadow.camera.top = SHADOW_HALF_EXTENT;
  sunLight.shadow.camera.bottom = -SHADOW_HALF_EXTENT;
  sunLight.shadow.bias = -0.00034;
  sunLight.shadow.normalBias = 0.028;

  const initTarget = new THREE.Vector3(WORLD_W * 0.5, 0, WORLD_H * 0.5);
  sunLight.target.position.copy(initTarget);
  sunLight.position.copy(initTarget).addScaledVector(activeSunDir, SUN_DISTANCE);
  scene.add(sunLight.target);
  scene.add(sunLight);

  // 5. Warm Dusk / Daylight Hemisphere Fill
  const hemiLight = new THREE.HemisphereLight(0xf6c28b, 0x4c3f4f, 1.18);
  hemiLight.name = 'HoneyHemiLight';
  scene.add(hemiLight);

  // 6. Warm Rim Backlight
  const rimLight = new THREE.DirectionalLight(0xffcf82, 0.52);
  rimLight.name = 'HoneyRimLight';
  rimLight.position.copy(initTarget).addScaledVector(RIM_DIR, 125);
  rimLight.castShadow = false;
  scene.add(rimLight);

  // 7. Dynamic 8-Light Camera-Nearest Streetlamp PointLight Pool (real warm local illumination, 0 shadow overhead!)
  const LAMP_POOL_COUNT = 8;
  const lampPool = [];
  const lampPoolGroup = new THREE.Group();
  lampPoolGroup.name = 'DynamicHoneyStreetlampPool';
  for (let i = 0; i < LAMP_POOL_COUNT; i++) {
    const pl = new THREE.PointLight(0xffb454, 2.8, 19.5, 1.65);
    pl.castShadow = false;
    pl.position.set(0, -50, 0);
    lampPoolGroup.add(pl);
    lampPool.push(pl);
  }
  scene.add(lampPoolGroup);

  const _lightFwd = new THREE.Vector3();
  const _lightRight = new THREE.Vector3();
  const _lightUp = new THREE.Vector3();
  const _snappedTarget = new THREE.Vector3();
  const texelWorldSize = (SHADOW_HALF_EXTENT * 2) / SHADOW_MAP_SIZE;

  function recomputeLightFrame() {
    _lightFwd.copy(activeSunDir).negate().normalize();
    _lightRight.crossVectors(new THREE.Vector3(0, 1, 0), _lightFwd).normalize();
    _lightUp.crossVectors(_lightFwd, _lightRight).normalize();
  }
  recomputeLightFrame();

  let currentIsDusk = true;
  let currentCityLights = 1.0;

  function applyAtmosphereTheme(gfxState) {
    currentIsDusk = Boolean(gfxState.isDusk);
    currentCityLights = Math.max(0, Number(gfxState.cityLights) || 0);

    if (currentIsDusk) {
      activeSunDir.copy(SUN_DIR_DUSK);
      scene.background = new THREE.Color(0xd89c6c);
      scene.fog = fogDusk;
      if (duskEnvRT?.texture) scene.environment = duskEnvRT.texture;

      skyMat.uniforms.uSunDir.value.copy(SUN_DIR_DUSK);
      skyMat.uniforms.uHorizonColor.value.set('#f7c37e');
      skyMat.uniforms.uWarmHorizonColor.value.set('#ffd485');
      skyMat.uniforms.uMidSkyColor.value.set('#c97d5b');
      skyMat.uniforms.uZenithColor.value.set('#3b3556');
      skyMat.uniforms.uSunCoreColor.value.set('#fff7dc');
      skyMat.uniforms.uSunGlowColor.value.set('#ffb84d');
      skyMat.uniforms.uBelowColor.value.set('#78554c');

      cloudMat.uniforms.uSunDir.value.copy(SUN_DIR_DUSK);
      cloudMat.uniforms.uLitColor.value.set('#ffd89b');
      cloudMat.uniforms.uMidColor.value.set('#d9946c');
      cloudMat.uniforms.uShadowColor.value.set('#6a5574');

      sunLight.color.setHex(0xffb85c);
      sunLight.intensity = 2.02;
      sunLight.shadow.radius = 3.4;

      hemiLight.color.setHex(0xf6c28b);
      hemiLight.groundColor.setHex(0x4c3f4f);
      hemiLight.intensity = 1.18;

      rimLight.color.setHex(0xffcf82);
      rimLight.intensity = 0.52;
    } else {
      activeSunDir.copy(SUN_DIR_DAY);
      scene.background = new THREE.Color(0x8fd2fa);
      scene.fog = fogDay;
      if (dayEnvRT?.texture) scene.environment = dayEnvRT.texture;

      skyMat.uniforms.uSunDir.value.copy(SUN_DIR_DAY);
      skyMat.uniforms.uHorizonColor.value.set('#eef8ff');
      skyMat.uniforms.uWarmHorizonColor.value.set('#fff0d2');
      skyMat.uniforms.uMidSkyColor.value.set('#6dc4f7');
      skyMat.uniforms.uZenithColor.value.set('#2774d4');
      skyMat.uniforms.uSunCoreColor.value.set('#fffdf0');
      skyMat.uniforms.uSunGlowColor.value.set('#ffe09e');
      skyMat.uniforms.uBelowColor.value.set('#cde7f8');

      cloudMat.uniforms.uSunDir.value.copy(SUN_DIR_DAY);
      cloudMat.uniforms.uLitColor.value.set('#ffffff');
      cloudMat.uniforms.uMidColor.value.set('#f4f7fc');
      cloudMat.uniforms.uShadowColor.value.set('#c8dcf4');

      sunLight.color.setHex(0xfff3d6);
      sunLight.intensity = 2.12;
      sunLight.shadow.radius = 2.6;

      hemiLight.color.setHex(0xdff2ff);
      hemiLight.groundColor.setHex(0x8fb074);
      hemiLight.intensity = 1.46;

      rimLight.color.setHex(0xffe0a3);
      rimLight.intensity = 0.56;
    }
    recomputeLightFrame();
  }

  const unsub = onHoneyGraphicsChange(applyAtmosphereTheme);
  applyAtmosphereTheme(getHoneyGraphicsState());

  const minCloudX = -155;
  const cloudSpanX = WORLD_W + 310;
  const minCloudZ = -65;
  const cloudSpanZ = WORLD_H + 100;
  let lastLampAssignTime = -99;

  function updateLampPool(tx, tz, tSec, camPosY) {
    if (currentCityLights <= 0.03 || camPosY >= 92 || _registeredStreetlamps.length === 0) {
      for (let i = 0; i < LAMP_POOL_COUNT; i++) lampPool[i].intensity = 0;
      return;
    }
    // Re-rank nearest 8 lamps every 0.14s to keep CPU overhead near 0.00ms
    if (tSec - lastLampAssignTime < 0.14) return;
    lastLampAssignTime = tSec;

    const bestIdx = [-1, -1, -1, -1, -1, -1, -1, -1];
    const bestDistSq = [1e9, 1e9, 1e9, 1e9, 1e9, 1e9, 1e9, 1e9];

    for (let i = 0; i < _registeredStreetlamps.length; i++) {
      const lm = _registeredStreetlamps[i];
      const dx = lm.x - tx;
      const dz = lm.z - tz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= bestDistSq[LAMP_POOL_COUNT - 1] || d2 > 4200) continue;
      let pos = LAMP_POOL_COUNT - 1;
      while (pos > 0 && d2 < bestDistSq[pos - 1]) {
        bestDistSq[pos] = bestDistSq[pos - 1];
        bestIdx[pos] = bestIdx[pos - 1];
        pos--;
      }
      bestDistSq[pos] = d2;
      bestIdx[pos] = i;
    }

    const baseInt = 3.1 * Math.min(1.4, currentCityLights);
    for (let k = 0; k < LAMP_POOL_COUNT; k++) {
      const pl = lampPool[k];
      const idx = bestIdx[k];
      if (idx < 0) {
        pl.intensity = 0;
      } else {
        const lm = _registeredStreetlamps[idx];
        pl.position.set(lm.x, lm.y, lm.z);
        pl.intensity = baseInt;
      }
    }
  }

  function update(tSec = 0, camTarget = null, camPosY = 20) {
    skyMat.uniforms.uTime.value = tSec;
    cloudsGroup.visible = camPosY < 75;

    if (currentIsDusk) {
      fogDusk.density = camPosY >= 75 ? 0.00045 : 0.0028;
    } else if (scene.fog && scene.fog.isFog) {
      if (camPosY >= 75) {
        scene.fog.near = 460;
        scene.fog.far = 1050;
      } else {
        scene.fog.near = 145;
        scene.fog.far = 410;
      }
    }

    if (camTarget) {
      const tx = Number.isFinite(camTarget.x) ? camTarget.x : WORLD_W * 0.5;
      const tz = Number.isFinite(camTarget.z) ? camTarget.z : WORLD_H * 0.5;
      skyDome.position.set(tx, 0, tz);

      _snappedTarget.set(tx, 0, tz);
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
      sunLight.position.copy(_snappedTarget).addScaledVector(activeSunDir, SUN_DISTANCE);

      updateLampPool(tx, tz, tSec, camPosY);
    }

    for (let i = 0; i < cloudItems.length; i++) {
      const c = cloudItems[i];
      if (c.band === 'north') {
        let nextX = c.baseX + tSec * c.speed;
        nextX = minCloudX + (((nextX - minCloudX) % cloudSpanX) + cloudSpanX) % cloudSpanX;
        c.group.position.x = nextX;
      } else {
        let nextZ = c.baseZ + tSec * c.speed;
        nextZ = minCloudZ + (((nextZ - minCloudZ) % cloudSpanZ) + cloudSpanZ) % cloudSpanZ;
        c.group.position.z = nextZ;
      }
    }
  }

  function dispose() {
    unsub();
    scene.remove(skyDome);
    scene.remove(cloudsGroup);
    scene.remove(horizon.horizonGroup);
    scene.remove(sunLight);
    scene.remove(sunLight.target);
    scene.remove(hemiLight);
    scene.remove(rimLight);
    scene.remove(lampPoolGroup);

    skyGeo.dispose();
    skyMat.dispose();
    puffGeo.dispose();
    cloudMat.dispose();
    horizon.dispose();
    duskEnvRT?.dispose?.();
    dayEnvRT?.dispose?.();
    sunLight.dispose?.();
    hemiLight.dispose?.();
    rimLight.dispose?.();
  }

  return {
    skyDome,
    sunLight,
    hemiLight,
    rimLight,
    lampPool,
    cloudsGroup,
    horizonGroup: horizon.horizonGroup,
    update,
    dispose,
  };
}
