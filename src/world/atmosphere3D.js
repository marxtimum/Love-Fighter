// Project Love Fighter v3.3.0 — Palworld Stylized Daylight Atmosphere, Sky Dome, Rolling Hills & Bavarian Alps Horizon
// Aesthetic: Palworld / Breath of the Wild — luminous sky, airy lavender-blue shadow fill,
// warm golden sunlight, fluffy cumulus clouds, and continuous green meadow hills + distant Alps
// around North/West/East (eliminating abrupt ocean behind Munich & Heidelberg!).

import * as THREE from 'three';

const WORLD_W = 380;
const WORLD_H = 240;
const SHADOW_HALF_EXTENT = 46;
const SHADOW_MAP_SIZE = 2048;
const SUN_DISTANCE = 140;

const SUN_DIR = new THREE.Vector3(0.54, 0.56, 0.42).normalize();
const RIM_DIR = new THREE.Vector3(-0.70, 0.38, -0.58).normalize();

function createSkyDomeMaterial(sunDir) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSunDir: { value: sunDir.clone().normalize() },
      uHorizonColor: { value: new THREE.Color('#eef8ff') },
      uWarmHorizonColor: { value: new THREE.Color('#fff0d2') },
      uMidSkyColor: { value: new THREE.Color('#6dc4f7') },
      uZenithColor: { value: new THREE.Color('#2774d4') },
      uSunCoreColor: { value: new THREE.Color('#fffdf0') },
      uSunGlowColor: { value: new THREE.Color('#ffe09e') },
      uBelowColor: { value: new THREE.Color('#cde7f8') },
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
        vec3 horCol = mix(uHorizonColor, uWarmHorizonColor, pow(sunDot, 2.0) * 0.72);

        vec3 sky;
        if (h < 0.0) {
          sky = mix(horCol, uBelowColor, smoothstep(0.0, -0.25, h));
        } else {
          float tMid = smoothstep(0.0, 0.22, h);
          float tTop = smoothstep(0.18, 0.85, h);
          sky = mix(horCol, uMidSkyColor, tMid);
          sky = mix(sky, uZenithColor, tTop);
        }

        float horizonMask = 1.0 - smoothstep(-0.04, 0.36, h);
        sky = mix(sky, uSunGlowColor, clamp(pow(sunDot, 3.2) * horizonMask * 0.38, 0.0, 0.45));

        float glow = pow(sunDot, 18.0) * 0.45 + pow(sunDot, 72.0) * 0.42;
        float disc = smoothstep(0.9968, 0.9986, sunDot);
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
      uSunDir: { value: SUN_DIR.clone() },
      uLitColor: { value: new THREE.Color('#ffffff') },
      uMidColor: { value: new THREE.Color('#f4f7fc') },
      uShadowColor: { value: new THREE.Color('#c8dcf4') },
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
        float shade = mix(ndl, up, 0.48);
        vec3 col = mix(uShadowColor, uMidColor, smoothstep(0.26, 0.44, shade));
        col = mix(col, uLitColor, smoothstep(0.54, 0.70, shade));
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
    // Strictly keep all clouds in the outer horizon ring (never directly over Munich / central playable world)
    // Bands: 0/1 = North (z < -65), 2 = West (x < -85), 3 = East (x > WORLD_W + 85)
    const bandRoll = i % 4;
    let band = 'north';
    let x = 0;
    let z = 0;
    if (bandRoll === 2) {
      band = 'west';
      x = -96 - hash01(`${s}_x`) * 105; // strictly < -85 (even accounting for puff radius)
      z = -60 + hash01(`${s}_z`) * (WORLD_H + 90);
    } else if (bandRoll === 3) {
      band = 'east';
      x = WORLD_W + 96 + hash01(`${s}_x`) * 105; // strictly > WORLD_W + 85
      z = -60 + hash01(`${s}_z`) * (WORLD_H + 90);
    } else {
      band = 'north';
      x = -140 + hash01(`${s}_x`) * (WORLD_W + 280);
      z = -78 - hash01(`${s}_z`) * 115; // strictly < -65
    }
    const y = 98 + hash01(`${s}_y`) * 38; // 98..136 m
    const scale = 0.9 + hash01(`${s}_sc`) * 1.05;
    const speed = 1.2 + hash01(`${s}_sp`) * 1.6;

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
    // Subtle layered alpine slate strata & sunlit facets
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
    // Painterly sunlit meadow variation for rolling hills & countryside apron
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

/**
 * Builds lush Palworld meadow outskirts, rolling hills, instanced ridge pines, and distant snow-tipped Alps
 * around North, West, and East so Munich, Sendling, Heidelberg, and Bayerischer Wald blend seamlessly
 * into green countryside instead of abrupt water. South (z >= 158) remains open for the Algarve ocean coast.
 */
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

  // 1. Outskirt green meadow aprons covering the water plane outside N / W / E land borders (above WATER_Y = -0.26)
  const addApron = (w, d, cx, cz) => {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    disposables.push(g);
    const m = new THREE.Mesh(g, meadowMat);
    m.position.set(cx, -0.06, cz);
    m.receiveShadow = true;
    horizonGroup.add(m);
  };
  // North countryside apron (extends 260m north of y=0)
  addApron(WORLD_W + 560, 260, WORLD_W * 0.5, -130);
  // West countryside apron (Heidelberg / Helmut hills, z from -10 to 156)
  addApron(280, 170, -140, 83);
  // East Bayerischer Wald apron (z from -10 to 148)
  addApron(280, 162, WORLD_W + 140, 79);

  // 2. Smooth rolling Palworld green hills (squashed spheres) along N, W, and E perimeters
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

  // North rolling hills
  for (let i = 0; i < 18; i++) {
    const s = `nh_${i}`;
    const x = -110 + (i / 17) * (WORLD_W + 220) + (hash01(`${s}_x`) - 0.5) * 18;
    const z = -34 - hash01(`${s}_z`) * 42;
    placeHill(x, z, 28 + hash01(`${s}_rx`) * 24, 9 + hash01(`${s}_ry`) * 11, 22 + hash01(`${s}_rz`) * 18, i % 2 === 0 ? hillNearMat : hillFarMat, 'north');
  }
  // West Heidelberg & Alpine foothill mounds (z = -20 .. 148)
  for (let i = 0; i < 10; i++) {
    const s = `wh_${i}`;
    const z = -15 + (i / 9) * 155;
    const x = -32 - hash01(`${s}_x`) * 38;
    placeHill(x, z, 24 + hash01(`${s}_rx`) * 20, 10 + hash01(`${s}_ry`) * 13, 24 + hash01(`${s}_rz`) * 18, hillNearMat, 'west');
  }
  // East Bayerischer Wald wooded ridges (z = -20 .. 140)
  for (let i = 0; i < 10; i++) {
    const s = `eh_${i}`;
    const z = -15 + (i / 9) * 148;
    const x = WORLD_W + 34 + hash01(`${s}_x`) * 38;
    placeHill(x, z, 24 + hash01(`${s}_rx`) * 22, 11 + hash01(`${s}_ry`) * 14, 24 + hash01(`${s}_rz`) * 18, hillFarMat, 'east');
  }

  // 2b. ~36 low-cost instanced pine tree silhouettes grounded along the near N/W/E rolling hill ridges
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

  // 3. Distant Majestic Snow-Tipped Bavarian Alps Panorama along far North/Northwest/Northeast horizon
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

  // Airy Palworld daylight horizon haze (adaptive in update() for map overview vs gameplay)
  scene.background = new THREE.Color(0x8fd2fa);
  scene.fog = new THREE.Fog(0xdcf0ff, 140, 395);

  // 1. Sky Dome
  const skyGeo = new THREE.SphereGeometry(520, 32, 20);
  const skyMat = createSkyDomeMaterial(SUN_DIR);
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.name = 'PalworldSkyDome';
  skyDome.position.set(WORLD_W * 0.5, 0, WORLD_H * 0.5);
  skyDome.frustumCulled = false;
  skyDome.renderOrder = -10;
  scene.add(skyDome);

  // 2. Fluffy Clouds
  const { cloudsGroup, cloudItems, puffGeo, cloudMat } = buildFluffyClouds(26);
  scene.add(cloudsGroup);

  // 3. Rolling Palworld Hills & Bavarian Alps Horizon Ring
  const horizon = buildPalworldHorizonHills();
  scene.add(horizon.horizonGroup);

  // 4. Warm Golden-Daylight Sun with texel-snapped 2048px PCFSoft shadows
  const sunLight = new THREE.DirectionalLight(0xfff3d6, 2.12);
  sunLight.name = 'PalworldSunLight';
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
  sunLight.shadow.radius = 2.6;
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 290;
  sunLight.shadow.camera.left = -SHADOW_HALF_EXTENT;
  sunLight.shadow.camera.right = SHADOW_HALF_EXTENT;
  sunLight.shadow.camera.top = SHADOW_HALF_EXTENT;
  sunLight.shadow.camera.bottom = -SHADOW_HALF_EXTENT;
  sunLight.shadow.bias = -0.0003;
  sunLight.shadow.normalBias = 0.025;

  const initTarget = new THREE.Vector3(WORLD_W * 0.5, 0, WORLD_H * 0.5);
  sunLight.target.position.copy(initTarget);
  sunLight.position.copy(initTarget).addScaledVector(SUN_DIR, SUN_DISTANCE);
  scene.add(sunLight.target);
  scene.add(sunLight);

  // 5. Airy Sky-Blue / Warm Meadow-Green Palworld Hemisphere Fill
  const hemiLight = new THREE.HemisphereLight(0xdff2ff, 0x8fb074, 1.46);
  hemiLight.name = 'PalworldHemiLight';
  scene.add(hemiLight);

  // 6. Sunlit Rim Backlight for Palworld silhouette pop
  const rimLight = new THREE.DirectionalLight(0xffe0a3, 0.56);
  rimLight.name = 'PalworldRimLight';
  rimLight.position.copy(initTarget).addScaledVector(RIM_DIR, 125);
  rimLight.castShadow = false;
  scene.add(rimLight);

  const _lightFwd = SUN_DIR.clone().negate().normalize();
  const _lightRight = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), _lightFwd).normalize();
  const _lightUp = new THREE.Vector3().crossVectors(_lightFwd, _lightRight).normalize();
  const _snappedTarget = new THREE.Vector3();
  const texelWorldSize = (SHADOW_HALF_EXTENT * 2) / SHADOW_MAP_SIZE;
  const minCloudX = -155;
  const cloudSpanX = WORLD_W + 310;
  const minCloudZ = -65;
  const cloudSpanZ = WORLD_H + 100;

  function update(tSec = 0, camTarget = null, camPosY = 20) {
    skyMat.uniforms.uTime.value = tSec;
    cloudsGroup.visible = camPosY < 75;

    if (scene.fog) {
      if (camPosY >= 75) {
        scene.fog.near = 460;
        scene.fog.far = 1050;
      } else {
        scene.fog.near = 140;
        scene.fog.far = 395;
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
      sunLight.position.copy(_snappedTarget).addScaledVector(SUN_DIR, SUN_DISTANCE);
    }

    for (let i = 0; i < cloudItems.length; i++) {
      const c = cloudItems[i];
      if (c.band === 'north') {
        let nextX = c.baseX + tSec * c.speed;
        nextX = minCloudX + (((nextX - minCloudX) % cloudSpanX) + cloudSpanX) % cloudSpanX;
        c.group.position.x = nextX;
      } else {
        // West (x < -85) and East (x > WORLD_W + 85) drift strictly along Z so they never cross central Munich
        let nextZ = c.baseZ + tSec * c.speed;
        nextZ = minCloudZ + (((nextZ - minCloudZ) % cloudSpanZ) + cloudSpanZ) % cloudSpanZ;
        c.group.position.z = nextZ;
      }
    }
  }

  function dispose() {
    scene.remove(skyDome);
    scene.remove(cloudsGroup);
    scene.remove(horizon.horizonGroup);
    scene.remove(sunLight);
    scene.remove(sunLight.target);
    scene.remove(hemiLight);
    scene.remove(rimLight);

    skyGeo.dispose();
    skyMat.dispose();
    puffGeo.dispose();
    cloudMat.dispose();
    horizon.dispose();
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
    horizonGroup: horizon.horizonGroup,
    update,
    dispose,
  };
}
