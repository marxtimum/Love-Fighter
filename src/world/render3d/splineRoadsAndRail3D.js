// Project Love Fighter v3.6.0 — Extruded 3D Spline Roads, Watertight Arched Bridges, Roundabouts, Rail Crossings & S-Bahnhof Viehhof
// Builds continuous smooth 3D asphalt ribbons, raised cream sidewalks / sandy shoulders with wooden guardrails,
// flush unified junction fillers, roundabouts, building entrance aprons, watertight outward-wound stone Isar bridges,
// steel truss railway bridge span, 3D railroad crossings, S-Bahnhof Viehhof, blue `[U]` subway portals, and cyan GPS ribbon.

import * as THREE from 'three';
import { getGroundElevation } from '../schema/heightField.js';
import { sampleByArcLength, offsetPolyline } from '../spline/splineMath.js';
import { applyPalworldStyle } from './palworldMaterials.js';

const TILE = 10;

function createAsphaltRibbonTexture(isHighway = false) {
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Sunlit Palworld slate-blue road asphalt (unified across roads, highways & junctions)
  ctx.fillStyle = '#566275';
  ctx.fillRect(0, 0, w, h);

  // Soft painterly variation (zero harsh pixel noise)
  for (let i = 0; i < 36; i++) {
    const x = (i * 73) % w;
    const y = (i * 139) % h;
    const r = 24 + (i % 5) * 10;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(148,168,196,0.08)' : 'rgba(34,42,56,0.10)');
    g.addColorStop(1, 'rgba(86,98,117,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp edge lines
  ctx.fillStyle = 'rgba(248, 250, 252, 0.82)';
  ctx.fillRect(10, 0, 5, h);
  ctx.fillRect(w - 15, 0, 5, h);

  // Crisp dashed center divider
  ctx.fillStyle = isHighway ? '#fef08a' : '#f8fafc';
  for (let y = 14; y < h; y += 64) {
    ctx.fillRect(w * 0.5 - 4, y, 8, 34);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createCountryLaneTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#6c6862';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(148,136,112,0.12)' : 'rgba(64,58,52,0.12)';
    ctx.beginPath();
    ctx.arc((i * 59) % 256, (i * 113) % 256, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(235, 224, 198, 0.45)';
  ctx.fillRect(14, 0, 4, 256);
  ctx.fillRect(238, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createSidewalkRibbonTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e5ded0';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(120, 112, 98, 0.25)';
  ctx.lineWidth = 3;
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createGpsRibbonTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(6, 182, 212, 0.36)';
  ctx.fillRect(14, 0, 100, 128);
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(30, 86);
  ctx.lineTo(64, 34);
  ctx.lineTo(98, 86);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createBarrierStripeTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 32;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#ef4444' : '#f8fafc';
    ctx.fillRect(i * 32, 0, 32, 32);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSBahnCubeSignTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, 232, 232);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 170px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('S', 128, 138);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createCrossingPadTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8b7355';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = 'rgba(56, 42, 28, 0.35)';
  for (let y = 0; y < 256; y += 32) {
    ctx.fillRect(0, y, 256, 4);
  }
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 68, 256, 14);
  ctx.fillRect(0, 174, 256, 14);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Computes unit normals perpendicular to a 2D polyline (matches splineMath convention: (-ty, tx)).
 */
function computePolylineNormals(pts) {
  const norms = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(n - 1, i + 1)];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    norms.push({ x: -ty / len, y: tx / len });
  }
  return norms;
}

/**
 * Extrudes a flat ribbon following a polyline (world units) with smooth elevation sampling from heightField.
 */
function buildFlatRibbonGeometry(pts, normals, halfWidth, yOffset, uvRepeatPerUnit = 0.55, blueprint = null, isBridge = false) {
  const n = pts.length;
  if (n < 2) return null;
  const positions = new Float32Array(n * 2 * 3);
  const uvs = new Float32Array(n * 2 * 2);
  const indices = [];

  let accum = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const nr = normals[i] || { x: 0, y: 1 };
    if (i > 0) {
      accum += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
    }
    const baseElev = isBridge ? Math.max(0.0, getGroundElevation(p.x, p.y, blueprint)) : 0.0;
    const y = baseElev + yOffset;

    const lx = (p.x - nr.x * halfWidth) * TILE;
    const lz = (p.y - nr.y * halfWidth) * TILE;
    const rx = (p.x + nr.x * halfWidth) * TILE;
    const rz = (p.y + nr.y * halfWidth) * TILE;

    const vIdx = i * 6;
    positions[vIdx + 0] = lx;
    positions[vIdx + 1] = y;
    positions[vIdx + 2] = lz;
    positions[vIdx + 3] = rx;
    positions[vIdx + 4] = y;
    positions[vIdx + 5] = rz;

    const uIdx = i * 4;
    const vCoord = accum * uvRepeatPerUnit;
    uvs[uIdx + 0] = 0;
    uvs[uIdx + 1] = vCoord;
    uvs[uIdx + 2] = 1;
    uvs[uIdx + 3] = vCoord;

    if (i < n - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Appends a quad (a, b, c, d) with triangle winding mathematically guaranteed
 * to face `desiredNormal` ((b - a) × (c - a) · desiredNormal >= 0).
 */
function pushQuadOutward(positions, indices, a, b, c, d, desiredNormal) {
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const abz = b[2] - a[2];
  const acx = c[0] - a[0];
  const acy = c[1] - a[1];
  const acz = c[2] - a[2];
  const nx = aby * acz - abz * acy;
  const ny = abz * acx - abx * acz;
  const nz = abx * acy - aby * acx;
  const dot = nx * desiredNormal[0] + ny * desiredNormal[1] + nz * desiredNormal[2];
  const base = positions.length / 3;
  positions.push(
    a[0], a[1], a[2],
    b[0], b[1], b[2],
    c[0], c[1], c[2],
    d[0], d[1], d[2]
  );
  if (dot >= 0) {
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  } else {
    indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
}

/**
 * Extrudes a watertight, gap-free stone bridge parapet wall along a polyline offset.
 * All 6 faces (top, bottom, inner, outer, start cap, end cap) use mathematically verified
 * outward-facing CCW winding for BOTH side = -1 and side = +1.
 */
function buildBridgeParapetGeometry(pts, normals, sideOffset, wallHeight, wallThick, blueprint) {
  const n = pts.length;
  if (n < 2) return null;
  const halfThick = wallThick * 0.5;
  const sideSign = sideOffset >= 0 ? 1 : -1;
  const innerOff = sideOffset - sideSign * halfThick;
  const outerOff = sideOffset + sideSign * halfThick;

  const positions = [];
  const indices = [];

  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const n0 = normals[i] || { x: 0, y: 1 };
    const n1 = normals[i + 1] || n0;

    const e0 = Math.max(0, getGroundElevation(p0.x, p0.y, blueprint));
    const e1 = Math.max(0, getGroundElevation(p1.x, p1.y, blueprint));
    const y0b = Math.min(-0.45, e0 - 0.55);
    const y1b = Math.min(-0.45, e1 - 0.55);
    const y0t = e0 + wallHeight;
    const y1t = e1 + wallHeight;

    const i0x = (p0.x + n0.x * innerOff) * TILE;
    const i0z = (p0.y + n0.y * innerOff) * TILE;
    const o0x = (p0.x + n0.x * outerOff) * TILE;
    const o0z = (p0.y + n0.y * outerOff) * TILE;

    const i1x = (p1.x + n1.x * innerOff) * TILE;
    const i1z = (p1.y + n1.y * innerOff) * TILE;
    const o1x = (p1.x + n1.x * outerOff) * TILE;
    const o1z = (p1.y + n1.y * outerOff) * TILE;

    const i0b = [i0x, y0b, i0z];
    const o0b = [o0x, y0b, o0z];
    const i0t = [i0x, y0t, i0z];
    const o0t = [o0x, y0t, o0z];

    const i1b = [i1x, y1b, i1z];
    const o1b = [o1x, y1b, o1z];
    const i1t = [i1x, y1t, i1z];
    const o1t = [o1x, y1t, o1z];

    const avgNx = (n0.x + n1.x) * 0.5;
    const avgNy = (n0.y + n1.y) * 0.5;
    const outLen = Math.hypot(avgNx, avgNy) || 1;
    const outN = [(avgNx / outLen) * sideSign, 0, (avgNy / outLen) * sideSign];
    const inN = [-outN[0], 0, -outN[2]];

    // 1) Top cap (+Y)
    pushQuadOutward(positions, indices, i0t, i1t, o1t, o0t, [0, 1, 0]);
    // 2) Bottom cap (-Y)
    pushQuadOutward(positions, indices, i0b, o0b, o1b, i1b, [0, -1, 0]);
    // 3) Inner face (toward roadway)
    pushQuadOutward(positions, indices, i0b, i1b, i1t, i0t, inN);
    // 4) Outer face (toward water/air)
    pushQuadOutward(positions, indices, o0b, o0t, o1t, o1b, outN);

    const tx = p1.x - p0.x;
    const tz = p1.y - p0.y;
    const tLen = Math.hypot(tx, tz) || 1;
    // 5) Start cap
    if (i === 0) {
      pushQuadOutward(positions, indices, i0b, i0t, o0t, o0b, [-tx / tLen, 0, -tz / tLen]);
    }
    // 6) End cap
    if (i === n - 2) {
      pushQuadOutward(positions, indices, i1b, o1b, o1t, i1t, [tx / tLen, 0, tz / tLen]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Places a slender oriented beam between two 3D points (used for wooden sand-road guardrails & rail truss members).
 */
function createBeamBetween(pA, pB, thicknessW, thicknessH, material) {
  const dir = new THREE.Vector3().subVectors(pB, pA);
  const len = dir.length();
  if (len < 1e-4) return null;
  const geo = new THREE.BoxGeometry(thicknessW, thicknessH, len);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.addVectors(pA, pB).multiplyScalar(0.5);
  mesh.lookAt(pB);
  return mesh;
}

/**
 * Graceful mini palm placeholder for Algarve roundabouts when no blueprint tree occupies the island.
 */
function createMiniPalmPlaceholder(trunkMat, frondMat) {
  const palm = new THREE.Group();
  const trunkH = 3.2;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.19, trunkH, 7), trunkMat);
  trunk.position.y = trunkH * 0.5;
  trunk.rotation.z = 0.08;
  trunk.castShadow = true;
  palm.add(trunk);

  const crown = new THREE.Group();
  crown.position.set(-0.12, trunkH, 0);
  const frondGeo = new THREE.ConeGeometry(0.32, 1.85, 5);
  frondGeo.translate(0, 0.92, 0);
  frondGeo.scale(1, 1, 0.25);
  for (let i = 0; i < 6; i++) {
    const f = new THREE.Mesh(frondGeo, frondMat);
    f.rotation.y = (i / 6) * Math.PI * 2;
    f.rotation.x = 1.12;
    f.castShadow = true;
    crown.add(f);
  }
  palm.add(crown);
  return palm;
}

export function buildSplineRoadsAndRail3D(blueprint, roadGraph, gltfLoader) {
  const group = new THREE.Group();
  group.name = 'Stage2SplineRoadsAndRail3D';
  const disposables = [];

  const roadTex = createAsphaltRibbonTexture(false);
  const hwyTex = createAsphaltRibbonTexture(true);
  const countryTex = createCountryLaneTexture();
  const sidewalkTex = createSidewalkRibbonTexture();
  const gpsTex = createGpsRibbonTexture();
  const barrierStripeTex = createBarrierStripeTexture();
  const sbahnSignTex = createSBahnCubeSignTexture();
  const crossingPadTex = createCrossingPadTexture();
  disposables.push(roadTex, hwyTex, countryTex, sidewalkTex, gpsTex, barrierStripeTex, sbahnSignTex, crossingPadTex);

  const asphaltMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.86,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const hwyMat = new THREE.MeshStandardMaterial({
    map: hwyTex,
    roughness: 0.86,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const countryMat = new THREE.MeshStandardMaterial({
    map: countryTex,
    roughness: 0.94,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex,
    roughness: 0.88,
    metalness: 0.0,
  });
  const shoulderMat = new THREE.MeshStandardMaterial({
    color: 0xb9aa84,
    roughness: 0.95,
    metalness: 0.0,
  });
  const sandShoulderMat = new THREE.MeshStandardMaterial({
    color: 0xe8d59c,
    roughness: 0.95,
    metalness: 0.0,
  });
  const woodRailMat = new THREE.MeshStandardMaterial({
    color: 0xa47148,
    roughness: 0.88,
    metalness: 0.02,
  });
  const parapetMat = new THREE.MeshStandardMaterial({
    color: 0xd6cfc2,
    roughness: 0.82,
    metalness: 0.02,
  });
  const abutmentMat = new THREE.MeshStandardMaterial({
    color: 0xc2b9a9,
    roughness: 0.85,
    metalness: 0.02,
  });
  const underDeckMat = new THREE.MeshStandardMaterial({
    color: 0x7b756b,
    roughness: 0.9,
  });
  const plazaMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex,
    color: 0xefe7d6,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });
  const curbStoneMat = new THREE.MeshStandardMaterial({
    color: 0xe2ddd2,
    roughness: 0.82,
    metalness: 0.02,
  });
  const islandGrassMat = new THREE.MeshStandardMaterial({
    color: 0x5eb848,
    roughness: 0.9,
    metalness: 0.0,
  });
  const palmTrunkMat = new THREE.MeshStandardMaterial({
    color: 0x9c6e44,
    roughness: 0.9,
  });
  const palmFrondMat = new THREE.MeshStandardMaterial({
    color: 0x3ea84b,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  disposables.push(
    asphaltMat,
    hwyMat,
    countryMat,
    sidewalkMat,
    shoulderMat,
    sandShoulderMat,
    woodRailMat,
    parapetMat,
    abutmentMat,
    underDeckMat,
    plazaMat,
    curbStoneMat,
    islandGrassMat,
    palmTrunkMat,
    palmFrondMat
  );

  // 1) Paved Civic Plazas (Marienplatz, Olympiapark apron, Bleriotstr. 45 forecourt)
  const plazas = blueprint?.plazas || [];
  for (const pl of plazas) {
    const rawPts = pl.polygon?.points || pl.points || [];
    if (rawPts.length < 3) continue;
    const shape = new THREE.Shape();
    rawPts.forEach((p, idx) => {
      const px = (p.x ?? p[0]) * TILE;
      const py = -(p.y ?? p[1]) * TILE;
      if (idx === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    });
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    geo.computeVertexNormals();
    const normAttr = geo.attributes.normal;
    if (normAttr && normAttr.count > 0 && normAttr.getY(0) < 0) {
      const idxAttr = geo.index;
      if (idxAttr) {
        for (let i = 0; i < idxAttr.count; i += 3) {
          const b = idxAttr.getX(i + 1);
          const c = idxAttr.getX(i + 2);
          idxAttr.setX(i + 1, c);
          idxAttr.setX(i + 2, b);
        }
        idxAttr.needsUpdate = true;
      }
      geo.computeVertexNormals();
    }
    // Normalize UVs for tiled paving
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, pos.getX(i) * 0.08, pos.getZ(i) * 0.08);
    }
    const mesh = new THREE.Mesh(geo, plazaMat);
    mesh.position.y = 0.04;
    mesh.receiveShadow = true;
    group.add(mesh);
    disposables.push(geo);
  }

  // 1b) Building Entrance Aprons connecting front doors cleanly to sidewalks
  const buildingAprons = blueprint?.buildingAprons || [];
  for (const ap of buildingAprons) {
    const ax = ap.x ?? ap.wx;
    const ay = ap.y ?? ap.wy;
    if (!Number.isFinite(ax) || !Number.isFinite(ay)) continue;
    const aw = (ap.w ?? ap.width ?? 0.55) * TILE;
    const ad = (ap.d ?? ap.depth ?? 0.35) * TILE;
    const yaw = ap.yaw ?? ap.rotation ?? 0;
    const geo = new THREE.PlaneGeometry(aw, ad);
    geo.rotateX(-Math.PI / 2);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * aw * 0.08, uv.getY(i) * ad * 0.08);
    }
    const apron = new THREE.Mesh(geo, plazaMat);
    apron.position.set(ax * TILE, 0.052, ay * TILE);
    apron.rotation.y = yaw;
    apron.receiveShadow = true;
    group.add(apron);
    disposables.push(geo);
  }

  // 2) Continuous Extruded 3D Road Splines
  const splines = blueprint?.roadSplines || [];
  const splineById = new Map();
  for (const sp of splines) {
    if (sp?.id) splineById.set(sp.id, sp);
  }

  const pierGeoShared = new THREE.CylinderGeometry(0.95, 1.25, 2.2, 8);
  const abutmentGeoShared = new THREE.BoxGeometry(0.85, 1.15, 0.85);
  const woodPostGeoShared = new THREE.CylinderGeometry(0.11, 0.13, 0.72, 6);
  disposables.push(pierGeoShared, abutmentGeoShared, woodPostGeoShared);

  let roadMeshCount = 0;
  let bridgeCount = 0;
  for (const sp of splines) {
    const table = sp._table;
    if (!table || !table.points?.length) continue;
    const pts = table.points;
    const norms = table.normals;
    const isSandRoad = sp.style === 'sand_road';
    const isBridge = Boolean(sp.isBridge) && !isSandRoad;
    const isCountry = sp.style === 'country';
    const isHwy = sp.style === 'highway' || sp.style === 'boulevard';
    const hw = sp.halfWidth ?? 0.34;
    const sw = sp.sidewalkWidth ?? 0.16;

    // Raised sidewalk / dirt shoulder / warm sandy shoulder under ribbon
    const outerOffsetY = isSandRoad ? 0.055 : 0.06;
    const outerGeo = buildFlatRibbonGeometry(pts, norms, hw + sw, outerOffsetY, 0.7, blueprint, isBridge);
    if (outerGeo) {
      const outerMat = isSandRoad ? sandShoulderMat : isCountry ? shoulderMat : sidewalkMat;
      const outer = new THREE.Mesh(outerGeo, outerMat);
      outer.receiveShadow = true;
      group.add(outer);
      disposables.push(outerGeo);
    }

    // Main curved asphalt ribbon (matched seamlessly at yOffset = 0.095 across land & bridges)
    const roadGeo = buildFlatRibbonGeometry(pts, norms, hw, 0.095, 0.85, blueprint, isBridge);
    if (roadGeo) {
      const mat = isCountry ? countryMat : isHwy ? hwyMat : asphaltMat;
      const mesh = new THREE.Mesh(roadGeo, mat);
      mesh.receiveShadow = true;
      group.add(mesh);
      disposables.push(roadGeo);
      roadMeshCount++;
    }

    // Low stylized wooden guardrail posts & rails along both outer edges of sand_road
    if (isSandRoad) {
      const postStep = Math.max(0.75, Math.min(1.05, table.totalLength / Math.max(4, Math.round(table.totalLength / 0.88))));
      const railSamples = [];
      for (let s = 0; s < table.totalLength; s += postStep) {
        railSamples.push(sampleByArcLength(table, s));
      }
      if (table.totalLength > 0.05) {
        railSamples.push(sampleByArcLength(table, table.totalLength));
      }
      const railOff = hw + sw * 0.86;
      for (const side of [-1, 1]) {
        let prevTop = null;
        let prevMid = null;
        for (let k = 0; k < railSamples.length; k++) {
          const sm = railSamples[k];
          const px = (sm.x + sm.nx * side * railOff) * TILE;
          const pz = (sm.y + sm.ny * side * railOff) * TILE;
          const baseY = 0.055;

          const post = new THREE.Mesh(woodPostGeoShared, woodRailMat);
          post.position.set(px, baseY + 0.34, pz);
          post.castShadow = true;
          post.receiveShadow = true;
          group.add(post);

          const curTop = new THREE.Vector3(px, baseY + 0.56, pz);
          const curMid = new THREE.Vector3(px, baseY + 0.31, pz);
          if (prevTop && prevMid) {
            const topBeam = createBeamBetween(prevTop, curTop, 0.14, 0.12, woodRailMat);
            const midBeam = createBeamBetween(prevMid, curMid, 0.12, 0.1, woodRailMat);
            if (topBeam) {
              topBeam.castShadow = true;
              group.add(topBeam);
              disposables.push(topBeam.geometry);
            }
            if (midBeam) {
              midBeam.castShadow = true;
              group.add(midBeam);
              disposables.push(midBeam.geometry);
            }
          }
          prevTop = curTop;
          prevMid = curMid;
        }
      }
    }

    // Watertight arched bridge side parapets, abutment pillars, under-deck & stone piers
    if (isBridge) {
      bridgeCount++;
      const startPt = pts[0];
      const startNext = pts[Math.min(1, pts.length - 1)];
      const endPt = pts[pts.length - 1];
      const endPrev = pts[Math.max(0, pts.length - 2)];
      const startYaw = -Math.atan2(startNext.y - startPt.y, startNext.x - startPt.x);
      const endYaw = -Math.atan2(endPt.y - endPrev.y, endPt.x - endPrev.x);
      const startElev = Math.max(0, getGroundElevation(startPt.x, startPt.y, blueprint));
      const endElev = Math.max(0, getGroundElevation(endPt.x, endPt.y, blueprint));

      for (const side of [-1, 1]) {
        const sideOffset = side * (hw + sw + 0.015);
        const pGeo = buildBridgeParapetGeometry(pts, norms, sideOffset, 0.92, 0.065, blueprint);
        if (pGeo) {
          const wall = new THREE.Mesh(pGeo, parapetMat);
          wall.castShadow = true;
          wall.receiveShadow = true;
          group.add(wall);
          disposables.push(pGeo);
        }

        // Solid stone bridge abutment pillars (Brückenköpfe) at start & end of each parapet wall
        const nStart = norms[0] || { x: 0, y: 1 };
        const nEnd = norms[norms.length - 1] || nStart;
        const startAbut = new THREE.Mesh(abutmentGeoShared, abutmentMat);
        startAbut.position.set(
          (startPt.x + nStart.x * sideOffset) * TILE,
          startElev + 0.455,
          (startPt.y + nStart.y * sideOffset) * TILE
        );
        startAbut.rotation.y = startYaw;
        startAbut.castShadow = true;
        startAbut.receiveShadow = true;
        group.add(startAbut);

        const endAbut = new THREE.Mesh(abutmentGeoShared, abutmentMat);
        endAbut.position.set(
          (endPt.x + nEnd.x * sideOffset) * TILE,
          endElev + 0.455,
          (endPt.y + nEnd.y * sideOffset) * TILE
        );
        endAbut.rotation.y = endYaw;
        endAbut.castShadow = true;
        endAbut.receiveShadow = true;
        group.add(endAbut);
      }
      const deckGeo = buildFlatRibbonGeometry(pts, norms, hw + sw, -0.35, 0.4, blueprint, true);
      if (deckGeo) {
        const deck = new THREE.Mesh(deckGeo, underDeckMat);
        group.add(deck);
        disposables.push(deckGeo);
      }
      // Stone bridge piers descending into river/strait
      const pierStep = Math.max(2.2, table.totalLength / 4);
      for (let s = pierStep * 0.5; s < table.totalLength - 0.5; s += pierStep) {
        const sample = sampleByArcLength(table, s);
        const pier = new THREE.Mesh(pierGeoShared, underDeckMat);
        pier.position.set(sample.x * TILE, -0.85, sample.y * TILE);
        pier.receiveShadow = true;
        group.add(pier);
      }
    }
  }

  // 2b) Roundabouts (`west_roundabout`, `east_roundabout`, `swm_culdesac`)
  const roundabouts = blueprint?.roundabouts || [];
  const roundaboutSkipNodes = new Set();
  const blueprintTrees = blueprint?.trees || [];
  for (const rb of roundabouts) {
    const cx = rb.x ?? rb.cx ?? rb.wx;
    const cy = rb.y ?? rb.cy ?? rb.wy;
    if (!Number.isFinite(cx) || !Number.isFinite(cy)) continue;
    const islandR = rb.islandRadius ?? rb.innerRadius ?? 0.55;
    const islandRm = Math.max(1.2, islandR * TILE);
    if (Array.isArray(rb.nodeIds)) {
      for (const id of rb.nodeIds) roundaboutSkipNodes.add(id);
    }

    // Raised pale stone curb ring (flush at y = 0.08..0.18)
    const curbOuter = islandRm + 0.34;
    const curbInner = Math.max(0.3, islandRm - 0.24);
    const curbShape = new THREE.Shape();
    curbShape.absarc(0, 0, curbOuter, 0, Math.PI * 2, false);
    const curbHole = new THREE.Path();
    curbHole.absarc(0, 0, curbInner, 0, Math.PI * 2, true);
    curbShape.holes.push(curbHole);
    const curbGeo = new THREE.ExtrudeGeometry(curbShape, {
      depth: 0.14,
      bevelEnabled: false,
      curveSegments: 32,
    });
    curbGeo.rotateX(-Math.PI / 2);
    const curbMesh = new THREE.Mesh(curbGeo, curbStoneMat);
    curbMesh.position.set(cx * TILE, 0.04, cy * TILE);
    curbMesh.receiveShadow = true;
    curbMesh.castShadow = true;
    group.add(curbMesh);
    disposables.push(curbGeo);

    // Slightly raised emerald grass center island
    const islandGeo = new THREE.CylinderGeometry(Math.max(0.5, islandRm - 0.18), Math.max(0.6, islandRm - 0.08), 0.12, 32);
    const islandMesh = new THREE.Mesh(islandGeo, islandGrassMat);
    islandMesh.position.set(cx * TILE, 0.11, cy * TILE);
    islandMesh.receiveShadow = true;
    group.add(islandMesh);
    disposables.push(islandGeo);

    // Add graceful mini palm placeholder on the two Algarve islands if not already covered by `blueprint.trees`
    const hasNearbyTree = blueprintTrees.some((t) => {
      const tx = t.x ?? t.wx;
      const ty = t.y ?? t.wy;
      return Number.isFinite(tx) && Number.isFinite(ty) && Math.hypot(tx - cx, ty - cy) <= islandR + 0.35;
    });
    const isAlgarveRoundabout =
      rb.id === 'west_roundabout' || rb.id === 'east_roundabout' || rb.biome === 'algarve' || rb.hasPalm || cy > 16;
    if (!hasNearbyTree) {
      if (isAlgarveRoundabout) {
        const palm = createMiniPalmPlaceholder(palmTrunkMat, palmFrondMat);
        palm.position.set(cx * TILE, 0.16, cy * TILE);
        palm.traverse((o) => {
          if (o.isMesh && o.geometry) disposables.push(o.geometry);
        });
        group.add(palm);
      } else {
        const bushGeo = new THREE.DodecahedronGeometry(Math.min(1.15, islandRm * 0.36), 1);
        const bush = new THREE.Mesh(bushGeo, palmFrondMat);
        bush.scale.set(1.1, 0.72, 1.1);
        bush.position.set(cx * TILE, 0.56, cy * TILE);
        bush.castShadow = true;
        bush.receiveShadow = true;
        group.add(bush);
        disposables.push(bushGeo);
      }
    }
  }

  // 3) Flush Unified Inner Junction Fillers (NO oversized dark discs!)
  const nodes = roadGraph?.nodes || blueprint?.roadNodes || [];
  const innerFillGeo = new THREE.CircleGeometry(1, 24);
  innerFillGeo.rotateX(-Math.PI / 2);
  // Sample solid asphalt center pixels (u=0.25, v=0.5) so unified `asphaltMat` shows ZERO stretched lane stripes
  const innerUv = innerFillGeo.attributes.uv;
  for (let i = 0; i < innerUv.count; i++) {
    innerUv.setXY(i, 0.25, 0.5);
  }
  const sideFillGeo = new THREE.CircleGeometry(1, 24);
  sideFillGeo.rotateX(-Math.PI / 2);
  const sideUv = sideFillGeo.attributes.uv;
  for (let i = 0; i < sideUv.count; i++) {
    sideUv.setXY(i, 0.25, 0.125);
  }
  disposables.push(innerFillGeo, sideFillGeo);

  for (const nd of nodes) {
    const nx = nd.x ?? nd[0];
    const ny = nd.y ?? nd[1];
    if (!Number.isFinite(nx) || !Number.isFinite(ny)) continue;
    const adjList = roadGraph?.adjacency?.get(nd.id) || [];
    const deg = adjList.length;
    if (deg < 2) continue;

    // Skip junction discs on roundabout ring nodes where the ring spline itself is continuous
    if (roundaboutSkipNodes.has(nd.id)) continue;
    let onRoundaboutRing = false;
    for (const rb of roundabouts) {
      const rx = rb.x ?? rb.cx ?? rb.wx;
      const ry = rb.y ?? rb.cy ?? rb.wy;
      const islandR = rb.islandRadius ?? rb.innerRadius ?? 0.55;
      const ringOuter = rb.outerRadius ?? rb.radius ?? islandR + 0.95;
      const d = Math.hypot(nx - rx, ny - ry);
      if (d >= islandR * 0.75 && d <= ringOuter + 0.45) {
        onRoundaboutRing = true;
        break;
      }
    }
    if (onRoundaboutRing) continue;

    let minHalfW = Infinity;
    let minOuterW = Infinity;
    let allCountry = adjList.length > 0;
    let allSand = adjList.length > 0;
    for (const adj of adjList) {
      const edge = roadGraph?.edgeMap?.get(adj.edgeId);
      const sp = edge ? splineById.get(edge.roadId) : null;
      const hw = sp?.halfWidth ?? edge?.halfWidth ?? 0.34;
      const sw = sp?.sidewalkWidth ?? 0.16;
      const style = sp?.style ?? edge?.style ?? '';
      if (hw < minHalfW) minHalfW = hw;
      if (hw + sw < minOuterW) minOuterW = hw + sw;
      if (style !== 'country') allCountry = false;
      if (style !== 'sand_road') allSand = false;
    }
    if (!Number.isFinite(minHalfW)) minHalfW = 0.30;
    if (!Number.isFinite(minOuterW)) minOuterW = 0.46;

    const elev = Math.max(0.0, getGroundElevation(nx, ny, blueprint));
    const swRadius = minOuterW * TILE * 0.98;
    const rdRadius = minHalfW * TILE * 0.98;

    const swApron = new THREE.Mesh(sideFillGeo, allSand ? sandShoulderMat : allCountry ? shoulderMat : sidewalkMat);
    swApron.scale.set(swRadius, 1, swRadius);
    swApron.position.set(nx * TILE, elev + 0.055, ny * TILE);
    swApron.receiveShadow = true;

    const rdApron = new THREE.Mesh(innerFillGeo, allCountry ? countryMat : asphaltMat);
    rdApron.scale.set(rdRadius, 1, rdRadius);
    rdApron.position.set(nx * TILE, elev + 0.095, ny * TILE);
    rdApron.receiveShadow = true;
    group.add(swApron, rdApron);
  }

  // 4) Curved Munich S-Bahn Track Bed (ballast, sleepers, twin steel rails) + steel truss bridge + crossings + Viehhof station + live 3D S-Bahn train
  const railTable = blueprint?.railSpline?._table;
  let sbahnMesh = null;
  if (railTable && railTable.points?.length > 1) {
    const ballastMat = new THREE.MeshStandardMaterial({ color: 0x7c7b77, roughness: 0.96 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.85 });
    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x5d4632, roughness: 0.9 });
    disposables.push(ballastMat, railMat, sleeperMat);

    const ballastGeo = buildFlatRibbonGeometry(railTable.points, railTable.normals, 0.24, 0.06, 1.0, blueprint, false);
    if (ballastGeo) {
      const ballast = new THREE.Mesh(ballastGeo, ballastMat);
      ballast.receiveShadow = true;
      group.add(ballast);
      disposables.push(ballastGeo);
    }

    for (const off of [-0.075, 0.075]) {
      const railPts = offsetPolyline(railTable.points, railTable.normals, off);
      const rGeo = buildFlatRibbonGeometry(railPts, railTable.normals, 0.018, 0.145, 1.0, blueprint, false);
      if (rGeo) {
        group.add(new THREE.Mesh(rGeo, railMat));
        disposables.push(rGeo);
      }
    }

    const sleeperCount = Math.floor(railTable.totalLength * 5.2);
    const sleeperGeo = new THREE.BoxGeometry(2.6, 0.08, 0.36);
    const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, Math.max(1, sleeperCount));
    sleepers.receiveShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < sleeperCount; i++) {
      const sp = sampleByArcLength(railTable, (i / Math.max(1, sleeperCount - 1)) * railTable.totalLength);
      dummy.position.set(sp.x * TILE, 0.095, sp.y * TILE);
      dummy.rotation.set(0, -sp.angle + Math.PI * 0.5, 0);
      dummy.updateMatrix();
      sleepers.setMatrixAt(i, dummy.matrix);
    }
    sleepers.instanceMatrix.needsUpdate = true;
    sleepers.frustumCulled = false;
    group.add(sleepers);
    disposables.push(sleeperGeo);

    // Load articulated Munich S-Bahn twin railcar GLB
    if (gltfLoader) {
      gltfLoader.load(
        './assets/models/transit/sbahn_munich.glb',
        (gltf) => {
          sbahnMesh = gltf.scene;
          applyPalworldStyle(sbahnMesh, 'car', { rimStrength: 0.18 });
          sbahnMesh.scale.setScalar(0.86);
          group.add(sbahnMesh);
        },
        undefined,
        () => {}
      );
    }
  }

  // 4b) Steel Truss Railway Bridge Span over Isar (`blueprint.railBridgeSpan`)
  const railBridgeRawPts = blueprint?.railBridgeSpan?.points || blueprint?.railBridgeSpan?.controlPoints || [];
  if (railBridgeRawPts.length > 1) {
    const rbPts = railBridgeRawPts.map((p) => ({ x: p.x ?? p[0], y: p.y ?? p[1] }));
    const rbNorms =
      Array.isArray(blueprint.railBridgeSpan.normals) && blueprint.railBridgeSpan.normals.length === rbPts.length
        ? blueprint.railBridgeSpan.normals
        : computePolylineNormals(rbPts);

    const steelDeckMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.56, metalness: 0.65 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.72 });
    const trussAccentMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.48, metalness: 0.42 });
    disposables.push(steelDeckMat, steelMat, trussAccentMat);

    // Dark slate-blue steel deck ribbon beneath the track
    const deckGeo = buildFlatRibbonGeometry(rbPts, rbNorms, 0.30, 0.015, 0.8, blueprint, false);
    if (deckGeo) {
      const deckMesh = new THREE.Mesh(deckGeo, steelDeckMat);
      deckMesh.receiveShadow = true;
      group.add(deckMesh);
      disposables.push(deckGeo);
    }
    const underGeo = buildFlatRibbonGeometry(rbPts, rbNorms, 0.30, -0.34, 0.5, blueprint, false);
    if (underGeo) {
      const underMesh = new THREE.Mesh(underGeo, steelDeckMat);
      group.add(underMesh);
      disposables.push(underGeo);
    }

    // Side steel girder walls (watertight outward winding)
    for (const side of [-1, 1]) {
      const girderGeo = buildBridgeParapetGeometry(rbPts, rbNorms, side * 0.30, 0.14, 0.045, blueprint);
      if (girderGeo) {
        const girder = new THREE.Mesh(girderGeo, steelDeckMat);
        girder.castShadow = true;
        girder.receiveShadow = true;
        group.add(girder);
        disposables.push(girderGeo);
      }
    }

    // Angled side truss beams with bold red-orange top chord accents
    const trussOff = 0.32;
    const deckY = 0.06;
    const topY = 1.62;
    for (const side of [-1, 1]) {
      for (let i = 0; i < rbPts.length - 1; i++) {
        const p0 = rbPts[i];
        const p1 = rbPts[i + 1];
        const n0 = rbNorms[i];
        const n1 = rbNorms[i + 1];

        const b0 = new THREE.Vector3((p0.x + n0.x * side * trussOff) * TILE, deckY, (p0.y + n0.y * side * trussOff) * TILE);
        const b1 = new THREE.Vector3((p1.x + n1.x * side * trussOff) * TILE, deckY, (p1.y + n1.y * side * trussOff) * TILE);
        const t0 = new THREE.Vector3(b0.x, topY, b0.z);
        const t1 = new THREE.Vector3(b1.x, topY, b1.z);

        const members = [
          createBeamBetween(b0, b1, 0.22, 0.22, steelMat),
          createBeamBetween(t0, t1, 0.26, 0.24, trussAccentMat),
          createBeamBetween(b0, t0, 0.18, 0.18, steelMat),
          createBeamBetween(i % 2 === 0 ? b0 : t0, i % 2 === 0 ? t1 : b1, 0.15, 0.15, steelMat),
        ];
        if (i === rbPts.length - 2) {
          members.push(createBeamBetween(b1, t1, 0.18, 0.18, steelMat));
        }
        for (const m of members) {
          if (!m) continue;
          m.castShadow = true;
          group.add(m);
          disposables.push(m.geometry);
        }
      }
    }

    // Two stone piers beneath the railway bridge span
    for (const frac of [0.3, 0.7]) {
      const idx = Math.min(rbPts.length - 1, Math.round(frac * (rbPts.length - 1)));
      const p = rbPts[idx];
      const pier = new THREE.Mesh(pierGeoShared, underDeckMat);
      pier.position.set(p.x * TILE, -0.88, p.y * TILE);
      pier.receiveShadow = true;
      group.add(pier);
    }
  }

  // 4c) 3D Railroad Crossings (`blueprint.railCrossings`)
  const railCrossings = blueprint?.railCrossings || [];
  if (railCrossings.length > 0) {
    const padMat = new THREE.MeshStandardMaterial({
      map: crossingPadTex,
      roughness: 0.9,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.65 });
    const barrierArmMat = new THREE.MeshStandardMaterial({ map: barrierStripeTex, roughness: 0.48 });

    const padGeo = new THREE.PlaneGeometry(5.8, 4.4);
    padGeo.rotateX(-Math.PI / 2);
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.09, 2.25, 8);
    const barrierPostGeo = new THREE.BoxGeometry(0.24, 1.35, 0.24);
    const barrierArmGeo = new THREE.BoxGeometry(3.2, 0.14, 0.1);
    barrierArmGeo.translate(-1.5, 0, 0);
    const crossBarGeo = new THREE.BoxGeometry(1.15, 0.16, 0.06);
    const crossTipGeo = new THREE.BoxGeometry(0.22, 0.17, 0.07);
    disposables.push(
      padMat,
      whiteMat,
      redMat,
      darkMetalMat,
      barrierArmMat,
      padGeo,
      poleGeo,
      barrierPostGeo,
      barrierArmGeo,
      crossBarGeo,
      crossTipGeo
    );

    for (const rc of railCrossings) {
      const rx = rc.x ?? rc.wx;
      const ry = rc.y ?? rc.wy;
      if (!Number.isFinite(rx) || !Number.isFinite(ry)) continue;
      const roadAngle = rc.roadAngle ?? 0;
      const railAngle = rc.railAngle ?? roadAngle + Math.PI * 0.5;

      const cg = new THREE.Group();
      cg.position.set(rx * TILE, 0, ry * TILE);

      // Flat flush timber/concrete crossing plank pad at y = 0.11
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.y = 0.11;
      pad.rotation.y = -railAngle;
      pad.receiveShadow = true;
      cg.add(pad);

      // Two red-and-white striped barrier posts + St. Andrew's cross signs facing oncoming traffic
      const roadGroup = new THREE.Group();
      roadGroup.rotation.y = -roadAngle;
      for (const side of [-1, 1]) {
        const anchor = new THREE.Group();
        anchor.position.set(side * 3.15, 0, -side * 3.1);
        // Orient local +Z toward oncoming traffic on this side; local -X reaches across the road
        anchor.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;

        // Barrier post housing
        const bPost = new THREE.Mesh(barrierPostGeo, whiteMat);
        bPost.position.set(0.25, 0.72, 0);
        bPost.castShadow = true;
        anchor.add(bPost);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.28), redMat);
        cap.position.set(0.25, 1.42, 0);
        anchor.add(cap);
        disposables.push(cap.geometry);

        // Raised / slightly angled red-and-white striped barrier arm reaching toward road center
        const arm = new THREE.Mesh(barrierArmGeo, barrierArmMat);
        arm.position.set(0.2, 1.18, 0.08);
        arm.rotation.z = -0.52;
        arm.castShadow = true;
        anchor.add(arm);

        // St. Andrew's Cross (Andreaskreuz) facing oncoming traffic
        const signPole = new THREE.Mesh(poleGeo, darkMetalMat);
        signPole.position.set(-0.45, 1.12, 0);
        signPole.castShadow = true;
        anchor.add(signPole);

        const crossWrap = new THREE.Group();
        crossWrap.position.set(-0.45, 2.02, 0.09);
        for (const rotZ of [Math.PI * 0.25, -Math.PI * 0.25]) {
          const bar = new THREE.Mesh(crossBarGeo, whiteMat);
          bar.rotation.z = rotZ;
          crossWrap.add(bar);
          for (const tipEnd of [-0.48, 0.48]) {
            const tip = new THREE.Mesh(crossTipGeo, redMat);
            tip.position.set(Math.cos(rotZ) * tipEnd, Math.sin(rotZ) * tipEnd, 0.005);
            tip.rotation.z = rotZ;
            crossWrap.add(tip);
          }
        }
        anchor.add(crossWrap);
        roadGroup.add(anchor);
      }
      cg.add(roadGroup);
      group.add(cg);
    }
  }

  // 4d) S-Bahnhof Viehhof (`blueprint.sbahnStation`)
  const st = blueprint?.sbahnStation;
  if (st && Number.isFinite(st.x) && Number.isFinite(st.y)) {
    const platLen = (st.length ?? 1.45) * TILE;
    const platW = (st.width ?? 0.42) * TILE;
    const stGroup = new THREE.Group();
    stGroup.name = 'SBahnhofViehhof';
    stGroup.position.set(st.x * TILE, 0, st.y * TILE);
    stGroup.rotation.y = Number.isFinite(st.angle) ? -st.angle : st.yaw ?? 0;

    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.82 });
    const safetyStripeMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.7 });
    const colMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.7 });
    const canopyGlassMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.56,
      roughness: 0.16,
      metalness: 0.14,
      side: THREE.DoubleSide,
    });
    const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0xb0723b, roughness: 0.84 });
    const signSideMat = new THREE.MeshStandardMaterial({ map: sbahnSignTex, roughness: 0.35, metalness: 0.1 });
    const signTopMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 });
    disposables.push(concreteMat, safetyStripeMat, colMat, canopyGlassMat, benchWoodMat, signSideMat, signTopMat);

    // Raised concrete platform (y = 0.0..0.38)
    const platGeo = new THREE.BoxGeometry(platLen, 0.38, platW);
    const plat = new THREE.Mesh(platGeo, concreteMat);
    plat.position.y = 0.19;
    plat.castShadow = true;
    plat.receiveShadow = true;
    stGroup.add(plat);
    disposables.push(platGeo);

    // Subtle yellow safety stripe along platform track edge
    const stripeGeo = new THREE.BoxGeometry(platLen - 0.3, 0.02, 0.16);
    const stripe = new THREE.Mesh(stripeGeo, safetyStripeMat);
    stripe.position.set(0, 0.385, -platW * 0.5 + 0.38);
    stGroup.add(stripe);
    disposables.push(stripeGeo);

    // Slender steel columns supporting sky-blue glass canopy roof
    const canopyLen = platLen * 0.68;
    const canopyW = platW + 0.55;
    const colGeo = new THREE.CylinderGeometry(0.08, 0.1, 2.85, 8);
    disposables.push(colGeo);
    for (let i = 0; i < 4; i++) {
      const cx = -canopyLen * 0.42 + (i / 3) * (canopyLen * 0.84);
      const col = new THREE.Mesh(colGeo, colMat);
      col.position.set(cx, 0.38 + 1.425, 0.15);
      col.castShadow = true;
      stGroup.add(col);
    }

    // Translucent sky-blue gently slanted glass canopy roof + sleek edge beams
    const roofGeo = new THREE.BoxGeometry(canopyLen, 0.08, canopyW);
    const roof = new THREE.Mesh(roofGeo, canopyGlassMat);
    roof.position.set(0, 3.28, 0.08);
    roof.rotation.x = -0.14;
    stGroup.add(roof);
    disposables.push(roofGeo);

    const beamGeo = new THREE.BoxGeometry(canopyLen + 0.12, 0.14, 0.14);
    disposables.push(beamGeo);
    for (const edgeZ of [-canopyW * 0.5, canopyW * 0.5]) {
      const beam = new THREE.Mesh(beamGeo, colMat);
      beam.position.set(0, 3.28 - Math.sin(-0.14) * edgeZ, 0.08 + Math.cos(-0.14) * edgeZ);
      stGroup.add(beam);
    }

    // Wooden bench on platform
    const benchSeatGeo = new THREE.BoxGeometry(2.1, 0.1, 0.56);
    const benchBackGeo = new THREE.BoxGeometry(2.1, 0.46, 0.08);
    const benchLegGeo = new THREE.BoxGeometry(0.1, 0.44, 0.48);
    const seat = new THREE.Mesh(benchSeatGeo, benchWoodMat);
    seat.position.set(-canopyLen * 0.14, 0.82, 0.82);
    seat.castShadow = true;
    const back = new THREE.Mesh(benchBackGeo, benchWoodMat);
    back.position.set(-canopyLen * 0.14, 1.08, 1.08);
    back.rotation.x = 0.12;
    stGroup.add(seat, back);
    for (const lx of [-0.82, 0.82]) {
      const leg = new THREE.Mesh(benchLegGeo, colMat);
      leg.position.set(-canopyLen * 0.14 + lx, 0.6, 0.82);
      stGroup.add(leg);
    }
    disposables.push(benchSeatGeo, benchBackGeo, benchLegGeo);

    // Crisp blue [S] cube sign on slender pole
    const signPoleGeo = new THREE.CylinderGeometry(0.06, 0.075, 3.2, 8);
    const signPole = new THREE.Mesh(signPoleGeo, colMat);
    signPole.position.set(platLen * 0.44, 0.38 + 1.6, 0.72);
    signPole.castShadow = true;
    stGroup.add(signPole);

    const cubeGeo = new THREE.BoxGeometry(0.95, 0.95, 0.95);
    const cubeMats = [signSideMat, signSideMat, signTopMat, signTopMat, signSideMat, signSideMat];
    const signCube = new THREE.Mesh(cubeGeo, cubeMats);
    signCube.position.set(platLen * 0.44, 0.38 + 3.55, 0.72);
    signCube.castShadow = true;
    stGroup.add(signCube);
    disposables.push(signPoleGeo, cubeGeo);

    group.add(stGroup);
  }

  // 5) Iconic Munich Blue `[U]` Subway Portals
  const subwayPortals = blueprint?.subwayPortals || [];
  let portalCount = 0;
  if (gltfLoader && subwayPortals.length > 0) {
    gltfLoader.load(
      './assets/models/transit/ubahn_portal.glb',
      (gltf) => {
        for (const sp of subwayPortals) {
          const inst = gltf.scene.clone(true);
          applyPalworldStyle(inst, 'building', { rimStrength: 0.18 });
          inst.scale.setScalar(0.9);
          inst.position.set(sp.x * TILE, 0.05, sp.y * TILE);
          group.add(inst);
          portalCount++;
        }
      },
      undefined,
      () => {}
    );
  }

  // 6) Dynamic Animated 3D Cyan GPS Route Ribbon along road splines
  let gpsMesh = null;
  let lastGpsHash = '';
  const gpsMat = new THREE.MeshBasicMaterial({
    map: gpsTex,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  disposables.push(gpsMat);

  function updateGpsRoute(routePoints) {
    const hash =
      Array.isArray(routePoints) && routePoints.length > 1
        ? `${routePoints.length}_${routePoints[0].x.toFixed(1)}_${routePoints[0].y.toFixed(1)}_${routePoints[routePoints.length - 1].x.toFixed(1)}_${routePoints[routePoints.length - 1].y.toFixed(1)}`
        : '';
    if (hash === lastGpsHash) return;
    lastGpsHash = hash;
    if (gpsMesh) {
      group.remove(gpsMesh);
      gpsMesh.geometry?.dispose?.();
      gpsMesh = null;
    }
    if (!Array.isArray(routePoints) || routePoints.length < 2) return;
    const pts = [];
    const norms = [];
    for (let i = 0; i < routePoints.length; i++) {
      const p = routePoints[i];
      const prev = routePoints[Math.max(0, i - 1)];
      const next = routePoints[Math.min(routePoints.length - 1, i + 1)];
      const tx = next.x - prev.x;
      const ty = next.y - prev.y;
      const len = Math.hypot(tx, ty) || 1;
      pts.push({ x: p.x, y: p.y });
      norms.push({ x: -ty / len, y: tx / len });
    }
    const geo = buildFlatRibbonGeometry(pts, norms, 0.14, 0.22, 0.95, blueprint, true);
    if (geo) {
      gpsMesh = new THREE.Mesh(geo, gpsMat);
      gpsMesh.renderOrder = 8;
      group.add(gpsMesh);
    }
  }

  function update(tSec = 0) {
    gpsTex.offset.y = -tSec * 1.45;
    if (sbahnMesh && railTable && railTable.totalLength > 0.1) {
      const cycle = (tSec * 0.055) % 2;
      const u = cycle < 1 ? cycle : 2 - cycle;
      const s = Math.max(0.8, Math.min(railTable.totalLength - 0.8, u * railTable.totalLength));
      const sp = sampleByArcLength(railTable, s);
      sbahnMesh.position.set(sp.x * TILE, 0.24, sp.y * TILE);
      sbahnMesh.rotation.y = -sp.angle + (cycle < 1 ? 0 : Math.PI);
    }
  }

  function dispose() {
    if (gpsMesh) {
      gpsMesh.geometry?.dispose?.();
      gpsMesh = null;
    }
    for (const d of disposables) d.dispose?.();
  }

  return {
    group,
    update,
    updateGpsRoute,
    stats: { roadMeshCount, bridgeCount, portalCount },
    dispose,
  };
}
