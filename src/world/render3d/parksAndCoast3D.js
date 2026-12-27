// Project Love Fighter v3.5.0 — Palworld Lush Parks, Coastal Crescent Bay, Multi-Scale Ground & 3D Nature
// Renders:
//  - Crisp high-resolution ground canvas with seamless grass/sand/gravel/cobble detail visible close-up in chase3d
//  - Palworld turquoise-to-sapphire water shader with animated shoreline foam along curved Isar, Olympiasee, Westpark & Barranco Bay
//  - Park zones, gravel footpaths, wooden piers & organic offshore rock islets (ZERO boxy beach cliffs!)
//  - GPU-instanced wind-swaying 3D grass tufts & wildflowers across parks, courtyards & coastal dunes (`frustumCulled=false`)
//  - Quaternius Ultimate Stylized Nature 3D trees & palms placed strictly from `worldBlueprint.trees`

import * as THREE from 'three';
import { applyPalworldStyle, getSeamlessDetailTexture } from './palworldMaterials.js';
import { pointInPolygon } from '../spline/splineMath.js';

const TILE = 10;
const WORLD_W = 380;
const WORLD_H = 240;

function ptXY(p) {
  return Array.isArray(p) ? { x: p[0], y: p[1] } : { x: p.x, y: p.y };
}

function tracePolyPath(ctx, rawPts, scaleX, scaleY) {
  const pts = rawPts?.points || rawPts;
  if (!Array.isArray(pts) || pts.length < 3) return false;
  ctx.beginPath();
  pts.forEach((p, i) => {
    const q = ptXY(p);
    if (i === 0) ctx.moveTo(q.x * scaleX, q.y * scaleY);
    else ctx.lineTo(q.x * scaleX, q.y * scaleY);
  });
  ctx.closePath();
  return true;
}

/**
 * Generates a clean 2048x1280 high-resolution ground biome map synced 1:1 with `worldBlueprint`
 * (meadow grass, forests, parks, gravel paths, sandy crescent beach, riverbanks — NO painted roads/water).
 */
function buildPalworldGroundCanvas(bp) {
  const cw = 2048;
  const ch = 1280;
  const sx = cw / (bp.width || 38);
  const sy = ch / (bp.height || 24);

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');

  // 1. Vibrant sunlit Palworld emerald meadow base
  ctx.fillStyle = '#6ec350';
  ctx.fillRect(0, 0, cw, ch);

  // Subtle regional warmth shifts (Heidelberg sunny olive, Bavarian forest deep pine)
  const hdGrad = ctx.createRadialGradient(3.5 * sx, 2.5 * sy, 20, 3.5 * sx, 2.5 * sy, 8.5 * sx);
  hdGrad.addColorStop(0, '#72c557');
  hdGrad.addColorStop(1, 'rgba(110,195,80,0)');
  ctx.fillStyle = hdGrad;
  ctx.fillRect(0, 0, cw, ch);

  const bwGrad = ctx.createRadialGradient(33 * sx, 6.5 * sy, 40, 33 * sx, 6.5 * sy, 10 * sx);
  bwGrad.addColorStop(0, '#4f9940');
  bwGrad.addColorStop(1, 'rgba(110,195,80,0)');
  ctx.fillStyle = bwGrad;
  ctx.fillRect(0, 0, cw, ch);

  // Soft sunlit meadow patch mottling
  for (let i = 0; i < 160; i++) {
    const px = ((i * 397) % cw);
    const py = ((i * 227) % ch);
    const r = 38 + (i % 7) * 18;
    const g = ctx.createRadialGradient(px, py, 4, px, py, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(154, 224, 96, 0.16)' : 'rgba(66, 152, 54, 0.14)');
    g.addColorStop(1, 'rgba(110, 195, 80, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Park zones & rich gardens
  for (const pz of bp.parkZones || []) {
    if (tracePolyPath(ctx, pz.polygon, sx, sy)) {
      ctx.fillStyle = pz.biome === 'forest' ? '#498f3f' : pz.biome === 'beach' ? '#ecd493' : '#5cb94a';
      ctx.fill();
    }
  }

  // 3. Algarve Land & Open Golden Crescent Beach (`Praia do Barranco`)
  const wp = bp.waterPolygons || {};
  if (tracePolyPath(ctx, wp.algarveLand, sx, sy)) {
    const algGrad = ctx.createLinearGradient(0, 17.9 * sy, 0, 21.5 * sy);
    algGrad.addColorStop(0, '#8ec262');
    algGrad.addColorStop(0.32, '#d5c97a');
    algGrad.addColorStop(0.65, '#ebd290');
    algGrad.addColorStop(1, '#f3dfa1');
    ctx.fillStyle = algGrad;
    ctx.fill();
  }
  if (tracePolyPath(ctx, wp.crescentBeach, sx, sy)) {
    const sg = ctx.createLinearGradient(0, 19.0 * sy, 0, 21.55 * sy);
    sg.addColorStop(0, '#ebd28c');
    sg.addColorStop(0.5, '#f6e4aa');
    sg.addColorStop(1, '#e9ca7e');
    ctx.fillStyle = sg;
    ctx.fill();
  }
  if (tracePolyPath(ctx, wp.westSandSpit, sx, sy)) {
    ctx.save();
    const wsGrad = ctx.createLinearGradient(0, 16.5 * sy, 0, 20.5 * sy);
    wsGrad.addColorStop(0, '#ebd28c');
    wsGrad.addColorStop(0.55, '#f5e2a8');
    wsGrad.addColorStop(1, '#ebd28c');
    ctx.strokeStyle = 'rgba(146, 198, 98, 0.72)';
    ctx.lineWidth = 10;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.fillStyle = wsGrad;
    ctx.fill();
    ctx.restore();
  }

  // 4. Pale Isar pebble gravel banks + Museumsinsel
  for (const gb of wp.isarGravelBanks || []) {
    if (tracePolyPath(ctx, gb, sx, sy)) {
      ctx.fillStyle = '#ded3ba';
      ctx.fill();
    }
  }
  if (tracePolyPath(ctx, wp.museumsInsel, sx, sy)) {
    ctx.fillStyle = '#d4c9af';
    ctx.fill();
  }

  // 5. Winding cream gravel park paths
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const pathObj of bp.parkPaths || []) {
    const pts = pathObj.points || pathObj.controlPoints || pathObj;
    if (!Array.isArray(pts) || pts.length < 2) continue;
    ctx.strokeStyle = 'rgba(138, 122, 92, 0.34)';
    ctx.lineWidth = (pathObj.width || 0.2) * sx + 4;
    ctx.beginPath();
    pts.forEach((p, idx) => {
      const q = ptXY(p);
      if (idx === 0) ctx.moveTo(q.x * sx, q.y * sy);
      else ctx.lineTo(q.x * sx, q.y * sy);
    });
    ctx.stroke();

    ctx.strokeStyle = '#e7dcc2';
    ctx.lineWidth = (pathObj.width || 0.2) * sx;
    ctx.stroke();
  }

  // 6. Soft cobblestone pads under special building courtyards (sendling, bleriot, autohaus, etc.)
  for (const b of bp.specialBuildings || []) {
    const bw = (b.footprintW || 1.1) * sx * 1.15;
    const bd = (b.footprintD || 0.9) * sy * 1.15;
    ctx.save();
    ctx.translate(b.wx * sx, b.wy * sy);
    ctx.rotate(-b.yaw);
    ctx.fillStyle =
      b.archRegion === 'algarve'
        ? 'rgba(232, 206, 146, 0.72)'
        : b.archRegion === 'deggendorf_wald'
          ? 'rgba(164, 152, 128, 0.5)'
          : 'rgba(218, 210, 194, 0.65)';
    ctx.beginPath();
    ctx.roundRect(-bw * 0.5, -bd * 0.5, bw, bd, 14);
    ctx.fill();
    ctx.restore();
  }

  // 7. Punch crisp alpha holes where water basins sit so recessed 3D water shines cleanly!
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  // Note: `wp.straitAndSea` is an array of 2 polygons (coastal strait + open Atlantic south sea)
  const seaPolys = Array.isArray(wp.straitAndSea)
    ? wp.straitAndSea
    : wp.straitAndSea
      ? [wp.straitAndSea]
      : [];
  for (const seaPoly of seaPolys) {
    if (tracePolyPath(ctx, seaPoly, sx, sy)) {
      ctx.fillStyle = '#000';
      ctx.fill();
    }
  }
  if (tracePolyPath(ctx, wp.isar, sx, sy)) {
    ctx.fillStyle = '#000';
    ctx.fill();
  }
  if (tracePolyPath(ctx, wp.olympiasee, sx, sy)) {
    ctx.fillStyle = '#000';
    ctx.fill();
  }
  if (tracePolyPath(ctx, wp.westparkPond, sx, sy)) {
    ctx.fillStyle = '#000';
    ctx.fill();
  }
  // Restore Algarve land & crescent beach over strait cutout!
  ctx.globalCompositeOperation = 'source-over';
  if (tracePolyPath(ctx, wp.algarveLand, sx, sy)) {
    const algGrad2 = ctx.createLinearGradient(0, 17.9 * sy, 0, 21.5 * sy);
    algGrad2.addColorStop(0, '#a3cb68');
    algGrad2.addColorStop(0.28, '#dacd7d');
    algGrad2.addColorStop(0.62, '#eed594');
    algGrad2.addColorStop(1, '#f4e0a3');
    ctx.fillStyle = algGrad2;
    ctx.fill();
  }
  if (tracePolyPath(ctx, wp.crescentBeach, sx, sy)) {
    const sg2 = ctx.createLinearGradient(0, 19.0 * sy, 0, 21.55 * sy);
    sg2.addColorStop(0, '#ebd28c');
    sg2.addColorStop(0.5, '#f6e4aa');
    sg2.addColorStop(1, '#e8ca7f');
    ctx.fillStyle = sg2;
    ctx.fill();
  }
  if (tracePolyPath(ctx, wp.westSandSpit, sx, sy)) {
    ctx.save();
    const wsGrad2 = ctx.createLinearGradient(0, 16.5 * sy, 0, 20.5 * sy);
    wsGrad2.addColorStop(0, '#ebd28c');
    wsGrad2.addColorStop(0.55, '#f5e2a8');
    wsGrad2.addColorStop(1, '#ebd28c');
    ctx.strokeStyle = 'rgba(146, 198, 98, 0.72)';
    ctx.lineWidth = 10;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.fillStyle = wsGrad2;
    ctx.fill();
    ctx.restore();
  }
  // Restore Museumsinsel inside Isar
  if (tracePolyPath(ctx, wp.museumsInsel, sx, sy)) {
    ctx.fillStyle = '#d6cbb2';
    ctx.fill();
  }
  ctx.restore();

  return canvas;
}

function createPalworldWaterMaterial() {
  return new THREE.ShaderMaterial({
    transparent: false,
    uniforms: {
      uTime: { value: 0 },
      uShallowColor: { value: new THREE.Color('#2cd8cf') },
      uMidColor: { value: new THREE.Color('#139ac2') },
      uDeepColor: { value: new THREE.Color('#0c5d94') },
      uFoamColor: { value: new THREE.Color('#eefcff') },
      uSunDir: { value: new THREE.Vector3(0.54, 0.56, 0.42).normalize() },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float w1 = sin(wp.x * 0.14 + uTime * 1.4) * cos(wp.z * 0.11 + uTime * 1.1) * 0.16;
        float w2 = sin((wp.x * 0.22 - wp.z * 0.18) + uTime * 2.1) * 0.08;
        wp.y += w1 + w2;
        vWave = w1 + w2;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uShallowColor;
      uniform vec3 uMidColor;
      uniform vec3 uDeepColor;
      uniform vec3 uFoamColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      varying float vWave;

      void main() {
        float depthFactor = smoothstep(145.0, 232.0, vWorldPos.z);
        vec3 col = mix(uShallowColor, uMidColor, smoothstep(0.0, 0.55, depthFactor));
        col = mix(col, uDeepColor, smoothstep(0.42, 1.0, depthFactor));

        // Soft drifting wave caustic bands
        float ripple = sin(vWorldPos.x * 0.36 + uTime * 1.8) * cos(vWorldPos.z * 0.31 - uTime * 1.3);
        float sparkle = smoothstep(0.76, 0.96, ripple);
        col = mix(col, uFoamColor, sparkle * 0.26);

        // Coastal crest highlight
        float crest = smoothstep(0.11, 0.23, vWave);
        col = mix(col, uFoamColor, crest * 0.42);

        // Soft horizon tint in far south ocean
        float farFade = smoothstep(230.0, 380.0, vWorldPos.z);
        col = mix(col, vec3(0.68, 0.87, 0.98), farFade * 0.45);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function buildFoamRibbonFromPoly(poly, y = -0.14) {
  const pts = poly?.points || poly;
  if (!Array.isArray(pts) || pts.length < 3) return null;
  const v = pts.map((p) => {
    const q = ptXY(p);
    return new THREE.Vector3(q.x * TILE, y, q.y * TILE);
  });
  v.push(v[0].clone());
  const curve = new THREE.CatmullRomCurve3(v, true);
  return new THREE.TubeGeometry(curve, Math.min(180, pts.length * 4), 0.34, 5, true);
}

export function buildParksAndCoast3D(blueprint, gltfLoader, spatialField = null) {
  const group = new THREE.Group();
  group.name = 'Stage2ParksAndCoast3D';
  const disposables = [];

  // 1. High-resolution Palworld terrain mesh + crisp close-up grass overlay
  const groundCanvas = buildPalworldGroundCanvas(blueprint);
  const groundTex = new THREE.CanvasTexture(groundCanvas);
  groundTex.colorSpace = THREE.SRGBColorSpace;
  groundTex.anisotropy = 8;
  groundTex.needsUpdate = true;

  const groundGeo = new THREE.PlaneGeometry(WORLD_W, WORLD_H, 1, 1);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    roughness: 0.92,
    metalness: 0.0,
    alphaTest: 0.4,
    transparent: false,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.position.set(WORLD_W * 0.5, 0.0, WORLD_H * 0.5);
  ground.receiveShadow = true;
  group.add(ground);
  disposables.push(groundTex, groundGeo, groundMat);

  // Subtle close-up tiling detail layer (kept faint so park/sand colors shine clearly)
  const microTex = getSeamlessDetailTexture('meadow', 36, 24);
  const microGeo = new THREE.PlaneGeometry(WORLD_W, WORLD_H);
  microGeo.rotateX(-Math.PI / 2);
  const microMat = new THREE.MeshBasicMaterial({
    map: microTex,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  const microMesh = new THREE.Mesh(microGeo, microMat);
  microMesh.position.set(WORLD_W * 0.5, 0.012, WORLD_H * 0.5);
  group.add(microMesh);
  disposables.push(microGeo, microMat);

  // 2. Palworld Turquoise-to-Sapphire Water Basin + Animated Waves
  const waterGeo = new THREE.PlaneGeometry(WORLD_W + 420, WORLD_H + 340, 84, 62);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = createPalworldWaterMaterial();
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(WORLD_W * 0.5, -0.34, WORLD_H * 0.5 + 88);
  group.add(waterMesh);
  disposables.push(waterGeo, waterMat);

  // Crisp white shoreline foam outlines along curved Algarve bay, Isar & Olympiasee
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xeefcff, transparent: true, opacity: 0.72 });
  disposables.push(foamMat);
  const wp = blueprint.waterPolygons || {};
  for (const poly of [wp.crescentBeach, wp.westSandSpit, wp.olympiasee, wp.westparkPond, ...(wp.offshoreRocks || [])]) {
    const fGeo = buildFoamRibbonFromPoly(poly, -0.18);
    if (fGeo) {
      group.add(new THREE.Mesh(fGeo, foamMat));
      disposables.push(fGeo);
    }
  }

  // 3. Wooden Piers (Olympiasee, Praia do Barranco, etc.)
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb4743e, roughness: 0.85 });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x7a4c26, roughness: 0.9 });
  disposables.push(woodMat, postMat);
  for (const pr of blueprint.piers || []) {
    const pg = new THREE.Group();
    const len = (pr.length || 1.2) * TILE;
    const wid = (pr.width || 0.34) * TILE;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(wid, 0.3, len), woodMat);
    deck.position.y = 0.25;
    deck.castShadow = true;
    deck.receiveShadow = true;
    pg.add(deck);
    for (const sx of [-wid * 0.44, wid * 0.44]) {
      for (const sz of [-len * 0.38, 0, len * 0.38]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 1.5, 6), postMat);
        post.position.set(sx, -0.2, sz);
        post.castShadow = true;
        pg.add(post);
      }
    }
    pg.position.set(pr.x * TILE, 0, pr.y * TILE);
    pg.rotation.y = pr.yaw || 0;
    group.add(pg);
  }

  // 4. Organic Offshore Rock Islets in Deep Sea (NO beach clutter!)
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xc98d52, roughness: 0.9 });
  const rockGeo = new THREE.DodecahedronGeometry(1, 2);
  disposables.push(rockMat, rockGeo);
  for (const rk of wp.offshoreRocks || []) {
    const pts = rk.points || rk;
    if (!Array.isArray(pts) || pts.length < 3) continue;
    let cx = 0;
    let cy = 0;
    let rx = 0;
    let ry = 0;
    for (const p of pts) {
      const q = ptXY(p);
      cx += q.x;
      cy += q.y;
    }
    cx /= pts.length;
    cy /= pts.length;
    for (const p of pts) {
      const q = ptXY(p);
      rx = Math.max(rx, Math.abs(q.x - cx));
      ry = Math.max(ry, Math.abs(q.y - cy));
    }
    const rock = new THREE.Mesh(rockGeo, rockMat);
    rock.scale.set(Math.max(2.2, rx * TILE * 0.85), 2.8 + (cx % 3) * 1.1, Math.max(1.8, ry * TILE * 0.85));
    rock.position.set(cx * TILE, 0.65, cy * TILE);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  }

  // 5. GPU-Instanced Wind-Swaying Soft Palworld 3D Grass Tufts & Wildflowers across Parks & Meadows (`frustumCulled=false`)
  const grassCount = 900;
  const flowerCount = 220;
  // Soft low-poly crossed grass blade cluster (3 angled gentle arcs — zero harsh pointy cones!)
  const tuftPositions = [];
  const tuftNormals = [];
  const tuftUvs = [];
  const tuftIndices = [];
  const bladeCount = 3;
  for (let b = 0; b < bladeCount; b++) {
    const ang = (b / bladeCount) * Math.PI;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const hw = 0.24;
    const h = 0.36;
    const base = b * 4;
    tuftPositions.push(
      -ca * hw, 0, -sa * hw,
      ca * hw, 0, sa * hw,
      -ca * hw * 0.55, h, -sa * hw * 0.55,
      ca * hw * 0.55, h, sa * hw * 0.55
    );
    for (let k = 0; k < 4; k++) tuftNormals.push(0, 1, 0);
    tuftUvs.push(0, 0, 1, 0, 0.2, 1, 0.8, 1);
    tuftIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }
  const tuftGeo = new THREE.BufferGeometry();
  tuftGeo.setAttribute('position', new THREE.Float32BufferAttribute(tuftPositions, 3));
  tuftGeo.setAttribute('normal', new THREE.Float32BufferAttribute(tuftNormals, 3));
  tuftGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tuftUvs, 2));
  tuftGeo.setIndex(tuftIndices);
  const grassUniforms = { uTime: { value: 0 } };
  const tuftMat = new THREE.MeshStandardMaterial({
    color: 0x62be47,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  tuftMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
float _sway = sin(uTime * 2.1 + instanceMatrix[3][0] * 0.14 + instanceMatrix[3][2] * 0.11) * 0.14;
transformed.x += _sway * position.y;`
      );
  };

  const grassInst = new THREE.InstancedMesh(tuftGeo, tuftMat, grassCount);
  grassInst.frustumCulled = false;
  grassInst.receiveShadow = true;

  const flowerGeo = new THREE.DodecahedronGeometry(0.14, 0);
  flowerGeo.translate(0, 0.28, 0);
  const flowerMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  flowerInst.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const parkList = blueprint.parkZones || [];
  let gi = 0;
  let fi = 0;
  let seed = 0x55aa1234;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const flowerColors = [0xfef08a, 0xfda4af, 0xe0f2fe, 0xfbbf24, 0xd8b4fe].map((h) => new THREE.Color(h));

  for (let attempt = 0; attempt < 12000 && gi < grassCount; attempt++) {
    const pz = parkList[attempt % Math.max(1, parkList.length)];
    const poly = pz?.polygon;
    const pts = poly?.points || poly;
    if (!poly || !Number.isFinite(poly.minX) || !Array.isArray(pts) || pts.length < 3) continue;
    const wx = poly.minX + rand() * (poly.maxX - poly.minX);
    const wy = poly.minY + rand() * (poly.maxY - poly.minY);
    if (!pointInPolygon(wx, wy, pts)) continue;
    if (spatialField) {
      if (
        spatialField.isWaterExact(wx, wy) ||
        spatialField.isOnRoad(wx, wy) ||
        spatialField.isSidewalk(wx, wy) ||
        spatialField.containsAnyBuilding(wx, wy, 0.24)
      ) {
        continue;
      }
    }
    if (pz.biome === 'beach' && rand() > 0.25) continue;
    const sc = 0.78 + rand() * 0.62;
    dummy.position.set(wx * TILE, 0, wy * TILE);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(sc, sc * (0.78 + rand() * 0.35), sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(gi++, dummy.matrix);

    if (fi < flowerCount && rand() < 0.22 && pz.biome !== 'beach') {
      dummy.scale.setScalar(0.82 + rand() * 0.45);
      dummy.updateMatrix();
      flowerInst.setMatrixAt(fi, dummy.matrix);
      flowerInst.setColorAt(fi, flowerColors[fi % flowerColors.length]);
      fi++;
    }
  }
  grassInst.count = gi;
  grassInst.instanceMatrix.needsUpdate = true;
  flowerInst.count = fi;
  flowerInst.instanceMatrix.needsUpdate = true;
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  group.add(grassInst, flowerInst);
  disposables.push(tuftGeo, tuftMat, flowerGeo, flowerMat);

  // 6. Real Quaternius Stylized Nature 3D Trees & Palms from `worldBlueprint.trees`
  let treeCount = 0;
  const treesByKey = new Map();
  for (const t of blueprint.trees || []) {
    const key = t.modelKey || 'tree_oak_1';
    if (!treesByKey.has(key)) treesByKey.set(key, []);
    treesByKey.get(key).push(t);
  }
  if (gltfLoader) {
    for (const [modelKey, items] of treesByKey.entries()) {
      gltfLoader.load(
        `./assets/models/nature/${modelKey}.glb`,
        (gltf) => {
          const proto = gltf.scene;
          applyPalworldStyle(proto, 'nature', { rimStrength: 0.14 });
          for (const it of items) {
            const inst = proto.clone(true);
            const s = (it.scale || 1.0) * (modelKey.includes('palm') ? 1.08 : 1.0);
            inst.scale.setScalar(s);
            inst.position.set((it.x ?? it.wx) * TILE, 0, (it.y ?? it.wy) * TILE);
            inst.rotation.y = it.yaw || 0;
            group.add(inst);
            treeCount++;
          }
        },
        undefined,
        () => {}
      );
    }
  }

  function update(tSec = 0) {
    waterMat.uniforms.uTime.value = tSec;
    grassUniforms.uTime.value = tSec;
  }

  function dispose() {
    for (const d of disposables) d.dispose?.();
  }

  return {
    group,
    update,
    counts: { grassTufts: gi, wildflowers: fi, totalTrees: (blueprint.trees || []).length, getLoadedTrees: () => treeCount },
    dispose,
  };
}
