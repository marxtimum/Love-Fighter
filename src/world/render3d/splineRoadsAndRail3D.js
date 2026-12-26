// Project Love Fighter v3.5.0 — Extruded 3D Spline Roads, Arched Bridges, Munich S-Bahn & Glowing GPS Ribbon
// Builds continuous smooth 3D asphalt ribbons, raised cream sidewalks / country shoulders,
// rounded junction aprons, dashed curve markings, ornate stone Isar bridges, curved S-Bahn rail tracks
// with a live moving 3D `sbahn_munich.glb`, blue `[U]` subway portals, and an animated 3D cyan GPS ribbon.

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

  // Sunlit Palworld slate-blue road asphalt
  ctx.fillStyle = isHighway ? '#465164' : '#566275';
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
    const baseElev = isBridge ? Math.max(0.02, getGroundElevation(p.x, p.y, blueprint)) : 0.0;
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
 * Extrudes a stone bridge parapet wall along a polyline offset.
 */
function buildBridgeParapetGeometry(pts, normals, sideOffset, wallHeight, wallThick, blueprint) {
  const n = pts.length;
  if (n < 2) return null;
  const hw = wallThick * 0.5;
  const positions = [];
  const indices = [];
  const pushQuad = (a, b, c, d) => {
    const base = positions.length / 3;
    positions.push(...a, ...b, ...c, ...d);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const n0 = normals[i];
    const n1 = normals[i + 1];
    const y0b = Math.max(0, getGroundElevation(p0.x, p0.y, blueprint)) - 0.55;
    const y1b = Math.max(0, getGroundElevation(p1.x, p1.y, blueprint)) - 0.55;
    const y0t = Math.max(0, getGroundElevation(p0.x, p0.y, blueprint)) + wallHeight;
    const y1t = Math.max(0, getGroundElevation(p1.x, p1.y, blueprint)) + wallHeight;

    const i0 = [(p0.x + n0.x * (sideOffset - hw)) * TILE, (p0.y + n0.y * (sideOffset - hw)) * TILE];
    const o0 = [(p0.x + n0.x * (sideOffset + hw)) * TILE, (p0.y + n0.y * (sideOffset + hw)) * TILE];
    const i1 = [(p1.x + n1.x * (sideOffset - hw)) * TILE, (p1.y + n1.y * (sideOffset - hw)) * TILE];
    const o1 = [(p1.x + n1.x * (sideOffset + hw)) * TILE, (p1.y + n1.y * (sideOffset + hw)) * TILE];

    // Top cap
    pushQuad([i0[0], y0t, i0[1]], [i1[0], y1t, i1[1]], [o1[0], y1t, o1[1]], [o0[0], y0t, o0[1]]);
    // Inner face
    pushQuad([i0[0], y0b, i0[1]], [i1[0], y1b, i1[1]], [i1[0], y1t, i1[1]], [i0[0], y0t, i0[1]]);
    // Outer face
    pushQuad([o1[0], y1b, o1[1]], [o0[0], y0b, o0[1]], [o0[0], y0t, o0[1]], [o1[0], y1t, o1[1]]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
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
  disposables.push(roadTex, hwyTex, countryTex, sidewalkTex, gpsTex);

  const asphaltMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: 0.86,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const hwyMat = new THREE.MeshStandardMaterial({
    map: hwyTex,
    roughness: 0.84,
    metalness: 0.05,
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
  const junctionMat = new THREE.MeshStandardMaterial({
    color: 0x525e70,
    roughness: 0.86,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const parapetMat = new THREE.MeshStandardMaterial({
    color: 0xd6cfc2,
    roughness: 0.82,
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
  });
  disposables.push(asphaltMat, hwyMat, countryMat, sidewalkMat, shoulderMat, junctionMat, parapetMat, underDeckMat, plazaMat);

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

  // 2) Continuous Extruded 3D Road Splines
  const splines = blueprint?.roadSplines || [];
  let roadMeshCount = 0;
  let bridgeCount = 0;
  for (const sp of splines) {
    const table = sp._table;
    if (!table || !table.points?.length) continue;
    const pts = table.points;
    const norms = table.normals;
    const isBridge = Boolean(sp.isBridge);
    const isCountry = sp.style === 'country';
    const isHwy = sp.style === 'highway' || sp.style === 'boulevard';
    const hw = sp.halfWidth ?? 0.34;
    const sw = sp.sidewalkWidth ?? 0.16;

    // Raised sidewalk / dirt shoulder under ribbon
    const outerGeo = buildFlatRibbonGeometry(pts, norms, hw + sw, isBridge ? 0.09 : 0.06, 0.7, blueprint, isBridge);
    if (outerGeo) {
      const outer = new THREE.Mesh(outerGeo, isCountry ? shoulderMat : sidewalkMat);
      outer.receiveShadow = true;
      group.add(outer);
      disposables.push(outerGeo);
    }

    // Main curved asphalt ribbon
    const roadGeo = buildFlatRibbonGeometry(pts, norms, hw, isBridge ? 0.12 : 0.095, 0.85, blueprint, isBridge);
    if (roadGeo) {
      const mat = isCountry ? countryMat : isHwy ? hwyMat : asphaltMat;
      const mesh = new THREE.Mesh(roadGeo, mat);
      mesh.receiveShadow = true;
      group.add(mesh);
      disposables.push(roadGeo);
      roadMeshCount++;
    }

    // Arched bridge side parapets, under-deck & stone piers
    if (isBridge) {
      bridgeCount++;
      for (const side of [-1, 1]) {
        const pGeo = buildBridgeParapetGeometry(pts, norms, side * (hw + sw * 0.62), 0.92, 0.55, blueprint);
        if (pGeo) {
          const wall = new THREE.Mesh(pGeo, parapetMat);
          wall.castShadow = true;
          wall.receiveShadow = true;
          group.add(wall);
          disposables.push(pGeo);
        }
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
        const pier = new THREE.Mesh(
          new THREE.CylinderGeometry(0.95, 1.25, 2.2, 8),
          underDeckMat
        );
        pier.position.set(sample.x * TILE, -0.85, sample.y * TILE);
        pier.receiveShadow = true;
        group.add(pier);
      }
    }
  }

  // 3) Smooth Rounded Intersection Aprons at every RoadGraph node
  const nodes = roadGraph?.nodes || blueprint?.roadNodes || [];
  const apronGeo = new THREE.CylinderGeometry(1, 1, 0.04, 24);
  const sideApronGeo = new THREE.CylinderGeometry(1, 1, 0.035, 24);
  disposables.push(apronGeo, sideApronGeo);
  for (const nd of nodes) {
    const nx = nd.x ?? nd[0];
    const ny = nd.y ?? nd[1];
    const deg = roadGraph?.adjacency?.get(nd.id)?.length || 2;
    if (deg < 2) continue;
    const elev = getGroundElevation(nx, ny, blueprint);
    const isCountryNode = nx > 28 && ny < 12;
    const radius = deg >= 3 ? 4.4 : 3.55;
    const swApron = new THREE.Mesh(sideApronGeo, isCountryNode ? shoulderMat : sidewalkMat);
    swApron.scale.set(radius + 1.5, 1, radius + 1.5);
    swApron.position.set(nx * TILE, Math.max(0.0, elev) + 0.045, ny * TILE);
    swApron.receiveShadow = true;
    const rdApron = new THREE.Mesh(apronGeo, isCountryNode ? countryMat : junctionMat);
    rdApron.scale.set(radius, 1, radius);
    rdApron.position.set(nx * TILE, Math.max(0.0, elev) + 0.082, ny * TILE);
    rdApron.receiveShadow = true;
    group.add(swApron, rdApron);
  }

  // 4) Curved Munich S-Bahn Track Bed (ballast, sleepers, twin steel rails) + live 3D S-Bahn train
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
