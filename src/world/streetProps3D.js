// Project Love Fighter v3.2.0 — Instanced Street Props, Utility Lines, Cliffs & Parked Cars
// Aesthetic: GTA San Andreas × crisp Neo-Retro Pop-Art cel-shading (golden afternoon)

import * as THREE from 'three';

const TILE_SIZE = 10;
const SIDEWALK_Y = 0.14;
const WATER_Y = -0.26;

function hash01(seed) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function resolveWorldPos(item, defaultY = 0) {
  if (!item) return null;
  if (Array.isArray(item)) {
    if (item.length >= 3) return { x: item[0], y: item[1], z: item[2] };
    return { x: item[0], y: defaultY, z: item[1] };
  }
  if (typeof item.z === 'number') {
    return {
      x: Number.isFinite(item.x) ? item.x : (item.wx ?? 0),
      y: Number.isFinite(item.y) ? item.y : defaultY,
      z: item.z,
    };
  }
  if (typeof item.wz === 'number') {
    return {
      x: Number.isFinite(item.wx) ? item.wx : (item.x ?? 0),
      y: Number.isFinite(item.wy) ? item.wy : (Number.isFinite(item.y) ? item.y : defaultY),
      z: item.wz,
    };
  }
  if (typeof item.tileX === 'number' && typeof item.tileY === 'number') {
    const cx = Number.isInteger(item.tileX) ? item.tileX + 0.5 : item.tileX;
    const cy = Number.isInteger(item.tileY) ? item.tileY + 0.5 : item.tileY;
    return { x: cx * TILE_SIZE, y: defaultY, z: cy * TILE_SIZE };
  }
  if (typeof item.tx === 'number' && typeof item.ty === 'number') {
    const cx = Number.isInteger(item.tx) ? item.tx + 0.5 : item.tx;
    const cy = Number.isInteger(item.ty) ? item.ty + 0.5 : item.ty;
    return { x: cx * TILE_SIZE, y: defaultY, z: cy * TILE_SIZE };
  }
  if (typeof item.x === 'number' && typeof item.y === 'number') {
    if (item.x <= 40 && item.y <= 26) {
      return { x: item.x * TILE_SIZE, y: defaultY, z: item.y * TILE_SIZE };
    }
    return { x: item.x, y: defaultY, z: item.y };
  }
  return null;
}

function resolveYaw(item, fallback = 0) {
  if (!item) return fallback;
  if (typeof item.rotY === 'number') return item.rotY;
  if (typeof item.yaw === 'number') return item.yaw;
  if (typeof item.rotation === 'number') return item.rotation;
  if (typeof item.heading === 'number') return -item.heading;
  if (typeof item.angle === 'number') return -item.angle;
  return fallback;
}

function resolveSegment(seg, defaultY = 0) {
  if (!seg) return null;
  if (seg.from && seg.to) {
    const a = resolveWorldPos(seg.from, defaultY);
    const b = resolveWorldPos(seg.to, defaultY);
    return a && b ? { a, b } : null;
  }
  if (seg.start && seg.end) {
    const a = resolveWorldPos(seg.start, defaultY);
    const b = resolveWorldPos(seg.end, defaultY);
    return a && b ? { a, b } : null;
  }
  if (seg.p0 && seg.p1) {
    const a = resolveWorldPos(seg.p0, defaultY);
    const b = resolveWorldPos(seg.p1, defaultY);
    return a && b ? { a, b } : null;
  }
  if (seg.a && seg.b) {
    const a = resolveWorldPos(seg.a, defaultY);
    const b = resolveWorldPos(seg.b, defaultY);
    return a && b ? { a, b } : null;
  }
  if (typeof seg.x0 === 'number' && typeof seg.x1 === 'number') {
    const z0 = seg.z0 ?? seg.y0 ?? 0;
    const z1 = seg.z1 ?? seg.y1 ?? 0;
    const y0 = typeof seg.z0 === 'number' ? (seg.y0 ?? defaultY) : defaultY;
    const y1 = typeof seg.z1 === 'number' ? (seg.y1 ?? defaultY) : defaultY;
    return { a: { x: seg.x0, y: y0, z: z0 }, b: { x: seg.x1, y: y1, z: z1 } };
  }
  const segLen = typeof seg.length === 'number' ? seg.length : typeof seg.len === 'number' ? seg.len : null;
  if (segLen !== null) {
    const c = resolveWorldPos(seg, defaultY);
    if (!c) return null;
    const yaw = resolveYaw(seg, 0);
    const half = segLen * 0.5;
    const dx = Math.cos(yaw) * half;
    const dz = -Math.sin(yaw) * half;
    return {
      a: { x: c.x - dx, y: c.y, z: c.z - dz },
      b: { x: c.x + dx, y: c.y, z: c.z + dz },
    };
  }
  return null;
}

function makeToonMat(colorHex, gradientMap, extra = {}) {
  return new THREE.MeshToonMaterial({
    color: colorHex,
    gradientMap: gradientMap || undefined,
    ...extra,
  });
}

function makeInstanced(geo, mat, matrices, colors, name, opts = {}) {
  if (!matrices || matrices.length === 0) return null;
  const mesh = new THREE.InstancedMesh(geo, mat, matrices.length);
  mesh.name = name;
  mesh.castShadow = opts.castShadow ?? true;
  mesh.receiveShadow = opts.receiveShadow ?? true;
  for (let i = 0; i < matrices.length; i++) {
    mesh.setMatrixAt(i, matrices[i]);
    if (colors && colors[i]) mesh.setColorAt(i, colors[i]);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.frustumCulled = false;
  mesh.computeBoundingSphere?.();
  return mesh;
}

/**
 * Creates a rounded chamfered box for soft Pop-Art hedges, benches, and housings.
 */
function createBeveledHedgeGeo() {
  const shape = new THREE.Shape();
  const hw = 0.5;
  const hh = 0.48;
  const r = 0.16;
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.96,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 5,
  });
  geo.translate(0, hh, -0.48);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sleek curved gooseneck streetlamp arm geometry oriented along +X.
 */
function createCurvedLampArmGeo() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 6.2, 0),
    new THREE.Vector3(0.18, 6.95, 0),
    new THREE.Vector3(0.95, 7.28, 0),
    new THREE.Vector3(1.85, 7.12, 0),
  ]);
  return new THREE.TubeGeometry(curve, 10, 0.075, 6, false);
}

/**
 * Sculpted terraced Algarve limestone rock slab (faceted sandstone strata, NO boxes!).
 */
function createLimestoneTierGeo(radiusTop, radiusBottom, height, segs, seed) {
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segs, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.001) continue;
    const ang = Math.atan2(z, x);
    const band = Math.sin(y * 1.35 + seed) * 0.08;
    const facet = 0.86 + 0.24 * hash01(`rk_${seed}_${Math.round(ang * 10)}`) + band;
    // Slight angular cragginess along strata layers
    const wobble = Math.sin(ang * 3 + seed * 1.7) * 0.09 + Math.cos(ang * 5 - seed) * 0.05;
    const factor = facet + wobble;
    pos.setX(i, x * factor);
    pos.setZ(i, z * factor);
  }
  geo.computeVertexNormals();
  const nonIdx = geo.toNonIndexed();
  nonIdx.computeVertexNormals();
  geo.dispose();
  return nonIdx;
}

/**
 * Builds a golden-ochre terraced Algarve cliff headland, sea stack, or natural sea arch.
 */
function buildCoastalCliffMesh(item, idx, mats, trackGeo) {
  const kindRaw = String(item.kind || item.type || item.style || 'cliff').toLowerCase();
  const isArch = kindRaw.includes('arch');
  const isStack = kindRaw.includes('stack');
  const cliffGroup = new THREE.Group();
  const seed = idx * 13.7 + 3.1;
  const sc = item.scale ?? 1.0;
  const h = (item.height ?? item.h ?? (isStack ? 12.2 : isArch ? 10.6 : 8.8)) * sc;
  const w = (item.width ?? item.w ?? (isArch ? 15.5 : isStack ? 5.6 : 11.2)) * sc;
  const d = (item.depth ?? item.d ?? (isStack ? 5.2 : 8.4)) * sc;

  const ochreMats = mats.ochreTiers;

  if (isArch) {
    // Iconic Algarve natural sea arch (two splayed terraced piers + curved layered sandstone span!)
    const span = w * 0.5;
    for (const side of [-1, 1]) {
      const tiers = 4;
      for (let t = 0; t < tiers; t++) {
        const frac = t / tiers;
        const th = (h * 0.72) / tiers;
        const rBot = (2.8 - frac * 0.55) * sc * (side < 0 ? 1.08 : 0.94);
        const rTop = (2.5 - frac * 0.55) * sc * (side < 0 ? 1.06 : 0.92);
        const g = trackGeo(createLimestoneTierGeo(rTop, rBot, th * 1.12, 9, seed + t * 5 + side * 11));
        const m = new THREE.Mesh(g, ochreMats[(t + (side > 0 ? 1 : 0)) % ochreMats.length]);
        const archLean = side * (1 - frac * 0.42);
        m.position.set(
          archLean * span * 0.78,
          WATER_Y + th * (t + 0.45),
          (hash01(`az_${idx}_${side}_${t}`) - 0.5) * 0.7 * sc
        );
        m.scale.set(1.05, 1, d / (rBot * 2.1));
        m.castShadow = true;
        m.receiveShadow = true;
        cliffGroup.add(m);
      }
    }

    // Sweeping stone arch bridge crown (7 terraced limestone blocks along an arch curve)
    const archSteps = 7;
    for (let s = 0; s < archSteps; s++) {
      const u = (s / (archSteps - 1)) * 2 - 1; // -1 .. +1
      const ax = u * span * 0.72;
      const ay = WATER_Y + h * 0.64 + (1 - u * u) * h * 0.22;
      const blockH = (h * 0.28) * (0.78 + 0.28 * (1 - Math.abs(u) * 0.4));
      const g = trackGeo(createLimestoneTierGeo(2.3 * sc, 2.55 * sc, blockH, 8, seed + 40 + s * 3));
      const m = new THREE.Mesh(g, ochreMats[s % ochreMats.length]);
      m.position.set(ax, ay, 0);
      m.rotation.z = -u * 0.24;
      m.scale.set(1.18, 1, Math.max(0.85, d * 0.23 / sc));
      m.castShadow = true;
      m.receiveShadow = true;
      cliffGroup.add(m);

      // Sunlit scrub-green top ledge across the arch roof
      const capGeo = trackGeo(createLimestoneTierGeo(2.05 * sc, 2.25 * sc, 0.72 * sc, 8, seed + 80 + s));
      const cap = new THREE.Mesh(capGeo, mats.cliffGrassCap);
      cap.position.set(ax, ay + blockH * 0.52, 0);
      cap.rotation.z = -u * 0.16;
      cap.scale.set(1.12, 1, Math.max(0.8, d * 0.2 / sc));
      cap.receiveShadow = true;
      cliffGroup.add(cap);
    }
  } else if (isStack) {
    // Dramatic Algarve sea stack with wave-eroded base waist
    const tiers = 5;
    const widths = [0.88, 0.72, 1.05, 0.94, 0.74];
    let curY = WATER_Y - 0.15;
    for (let t = 0; t < tiers; t++) {
      const th = (h / tiers) * (t === 2 ? 1.18 : 0.98);
      const rB = (w * 0.5) * widths[t];
      const rT = (w * 0.5) * (widths[Math.min(tiers - 1, t + 1)] * (t === tiers - 1 ? 0.85 : 1.0));
      const g = trackGeo(createLimestoneTierGeo(rT, rB, th * 1.1, 9, seed + t * 7));
      const m = new THREE.Mesh(g, ochreMats[t % ochreMats.length]);
      m.position.set(
        (hash01(`sx_${idx}_${t}`) - 0.5) * 0.65 * sc,
        curY + th * 0.5,
        (hash01(`sz_${idx}_${t}`) - 0.5) * 0.55 * sc
      );
      m.scale.set(1, 1, d / Math.max(1, w));
      m.castShadow = true;
      m.receiveShadow = true;
      cliffGroup.add(m);
      curY += th * 0.92;
    }
    const capGeo = trackGeo(createLimestoneTierGeo(w * 0.28, w * 0.36, 0.75 * sc, 8, seed + 55));
    const cap = new THREE.Mesh(capGeo, mats.cliffGrassCap);
    cap.position.set(0, curY + 0.15 * sc, 0);
    cap.scale.set(1, 1, d / Math.max(1, w));
    cap.receiveShadow = true;
    cliffGroup.add(cap);
  } else {
    // Terraced Algarve limestone headland cliff with horizontal strata & grassy rim
    const tiers = 4;
    let curY = WATER_Y - 0.15;
    for (let t = 0; t < tiers; t++) {
      const frac = t / tiers;
      const th = (h / tiers) * (1.06 - frac * 0.08);
      const rB = (w * 0.52) * (1.04 - frac * 0.12);
      const rT = (w * 0.52) * (0.98 - frac * 0.14);
      const g = trackGeo(createLimestoneTierGeo(rT, rB, th * 1.12, 10, seed + t * 9));
      const m = new THREE.Mesh(g, ochreMats[t % ochreMats.length]);
      m.position.set(
        (hash01(`cx_${idx}_${t}`) - 0.5) * 0.9 * sc,
        curY + th * 0.5,
        (hash01(`cz_${idx}_${t}`) - 0.5) * 0.7 * sc
      );
      m.scale.set(1, 1, d / Math.max(1, w));
      m.castShadow = true;
      m.receiveShadow = true;
      cliffGroup.add(m);
      curY += th * 0.94;
    }
    const capGeo = trackGeo(createLimestoneTierGeo(w * 0.4, w * 0.43, 0.68 * sc, 10, seed + 77));
    const cap = new THREE.Mesh(capGeo, mats.cliffGrassCap);
    cap.position.set(0, curY + 0.1 * sc, 0);
    cap.scale.set(1, 1, d / Math.max(1, w));
    cap.receiveShadow = true;
    cliffGroup.add(cap);
  }

  return cliffGroup;
}

/**
 * Builds all street props: utility poles + sagging cables, Munich streetlights & ornate bridge
 * lanterns, cantilevered traffic lights, yellow diamond priority signs, hedges, garden fences,
 * Algarve coastal wooden guardrails, terraced limestone cliffs/sea stack/sea arch, curb-parked
 * cars (via createCarFn), and street furniture.
 */
export function buildStreetProps3D(layout = {}, gradientMap = null, createCarFn = null) {
  const group = new THREE.Group();
  group.name = 'StreetProps3D';

  const disposableGeos = [];
  const disposableMats = [];
  const trackGeo = (g) => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = (m) => {
    disposableMats.push(m);
    return m;
  };

  const counts = {
    utilityPoles: 0,
    overheadCables: 0,
    streetlights: 0,
    bridgeLanterns: 0,
    trafficLights: 0,
    roadSigns: 0,
    hedges: 0,
    fences: 0,
    coastalGuardrails: 0,
    coastalCliffs: 0,
    parkedCars: 0,
    streetFurniture: 0,
  };

  const dummy = new THREE.Object3D();
  const mat4 = () => dummy.matrix.clone();

  // Shared cel-shaded materials
  const woodPoleMat = trackMat(makeToonMat(0x705136, gradientMap));
  const darkIronMat = trackMat(makeToonMat(0x273342, gradientMap));
  const steelPostMat = trackMat(makeToonMat(0x94a3b8, gradientMap));
  const insulatorMat = trackMat(makeToonMat(0xdbeeee, gradientMap));
  const cableMat = trackMat(makeToonMat(0x1e293b, gradientMap));
  const warmAmberGlowMat = trackMat(
    makeToonMat(0xffe194, gradientMap, { emissive: 0xffb84d, emissiveIntensity: 1.55 })
  );
  const lampHeadGlowMat = trackMat(
    makeToonMat(0xfff1c4, gradientMap, { emissive: 0xffd275, emissiveIntensity: 1.3 })
  );
  const hedgeMat = trackMat(makeToonMat(0xffffff, gradientMap));
  const coastalWoodMat = trackMat(makeToonMat(0x8c623d, gradientMap));
  const gardenWoodMat = trackMat(makeToonMat(0xa47449, gradientMap));
  const redEmissiveMat = trackMat(
    makeToonMat(0xff4d4f, gradientMap, { emissive: 0xff2d20, emissiveIntensity: 1.8 })
  );
  const amberEmissiveMat = trackMat(
    makeToonMat(0xffcc33, gradientMap, { emissive: 0xffaa00, emissiveIntensity: 1.65 })
  );
  const greenEmissiveMat = trackMat(
    makeToonMat(0x4ade80, gradientMap, { emissive: 0x22c55e, emissiveIntensity: 1.65 })
  );
  const whiteSignMat = trackMat(makeToonMat(0xf8fafc, gradientMap));
  const yellowSignMat = trackMat(makeToonMat(0xfacc15, gradientMap));
  const redSignMat = trackMat(makeToonMat(0xdc2626, gradientMap));
  const benchWoodMat = trackMat(makeToonMat(0xb07442, gradientMap));
  const binMat = trackMat(makeToonMat(0x334155, gradientMap));
  const binAccentMat = trackMat(makeToonMat(0xe2e8f0, gradientMap));
  const mailboxBlueMat = trackMat(makeToonMat(0x2563eb, gradientMap));
  const mailboxYellowMat = trackMat(makeToonMat(0xfacc15, gradientMap));

  const cliffMats = {
    ochreTiers: [
      trackMat(makeToonMat(0xd9a466, gradientMap)),
      trackMat(makeToonMat(0xe4b87c, gradientMap)),
      trackMat(makeToonMat(0xc88d52, gradientMap)),
      trackMat(makeToonMat(0xba7a47, gradientMap)),
    ],
    cliffGrassCap: trackMat(makeToonMat(0x7e9444, gradientMap)),
  };

  // =========================================================================
  // 1) WOODEN UTILITY POLES + SAGGING OVERHEAD POWER LINES
  // =========================================================================
  const poleList = Array.isArray(layout?.utilityPoles) ? layout.utilityPoles : [];
  const polePositions = [];
  const poleShaftM = [];
  const poleCrossM = [];
  const poleBraceM = [];
  const poleInsulatorM = [];

  for (let i = 0; i < poleList.length; i++) {
    const item = poleList[i];
    const p = resolveWorldPos(item, SIDEWALK_Y);
    if (!p) continue;
    const yaw = resolveYaw(item, 0);
    const h = item.height ?? 6.75;
    polePositions.push({ x: p.x, y: p.y, z: p.z, yaw, h });

    // Tapered shaft
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, h / 6.75, 1);
    dummy.updateMatrix();
    poleShaftM.push(mat4());

    // T-crossarm near top (perpendicular to wire axis; matches cable y=6.25 at z±0.52)
    const armY = p.y + h - 0.78;
    dummy.position.set(p.x, armY, p.z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleCrossM.push(mat4());

    // Small V-brace struts supporting crossarm
    for (const side of [-1, 1]) {
      const bz = side * 0.34;
      const dx = Math.sin(yaw) * bz;
      const dz = Math.cos(yaw) * bz;
      dummy.position.set(p.x + dx, armY - 0.28, p.z + dz);
      dummy.rotation.set(side * 0.68, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleBraceM.push(mat4());
    }

    // 2 outer ceramic insulator nubs aligned with ±0.52 cables (+ center support nub)
    for (const iz of [-0.52, 0, 0.52]) {
      const dx = Math.sin(yaw) * iz;
      const dz = Math.cos(yaw) * iz;
      dummy.position.set(p.x + dx, armY + 0.16, p.z + dz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInsulatorM.push(mat4());
    }

    counts.utilityPoles++;
  }

  if (poleShaftM.length > 0) {
    const shaftGeo = trackGeo(new THREE.CylinderGeometry(0.13, 0.2, 6.75, 7));
    shaftGeo.translate(0, 3.375, 0);
    group.add(makeInstanced(shaftGeo, woodPoleMat, poleShaftM, null, 'UtilityPoleShafts'));

    const crossGeo = trackGeo(new THREE.BoxGeometry(0.15, 0.16, 1.56));
    group.add(makeInstanced(crossGeo, woodPoleMat, poleCrossM, null, 'UtilityPoleCrossarms'));

    const braceGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.7, 0.055));
    group.add(makeInstanced(braceGeo, darkIronMat, poleBraceM, null, 'UtilityPoleBraces'));

    const insGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.08, 0.2, 6));
    group.add(makeInstanced(insGeo, insulatorMat, poleInsulatorM, null, 'UtilityPoleInsulators'));
  }

  // Sagging overhead cables via CatmullRomCurve3 tubes
  const cableList = Array.isArray(layout?.overheadCables) ? layout.overheadCables : [];
  const cablesGroup = new THREE.Group();
  cablesGroup.name = 'OverheadPowerLines';

  const addCableSpan = (a, b, sag = 0.85, radius = 0.036) => {
    const mid = new THREE.Vector3((a.x + b.x) * 0.5, (a.y + b.y) * 0.5 - sag, (a.z + b.z) * 0.5);
    const p1 = new THREE.Vector3(a.x, a.y, a.z).lerp(mid, 0.52);
    p1.y -= sag * 0.22;
    const p2 = new THREE.Vector3(b.x, b.y, b.z).lerp(mid, 0.52);
    p2.y -= sag * 0.22;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(a.x, a.y, a.z),
      p1,
      mid,
      p2,
      new THREE.Vector3(b.x, b.y, b.z),
    ]);
    const tube = trackGeo(new THREE.TubeGeometry(curve, 12, radius, 4, false));
    const mesh = new THREE.Mesh(tube, cableMat);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    cablesGroup.add(mesh);
    counts.overheadCables++;
  };

  for (let i = 0; i < cableList.length; i++) {
    const c = cableList[i];
    if (!c) continue;
    // Reference poles by index
    if (typeof c.fromIndex === 'number' && typeof c.toIndex === 'number') {
      const pa = polePositions[c.fromIndex];
      const pb = polePositions[c.toIndex];
      if (!pa || !pb) continue;
      const dist = Math.hypot(pb.x - pa.x, pb.z - pa.z);
      const sag = c.sag ?? Math.min(1.6, 0.35 + dist * 0.042);
      const wireOffsets = Array.isArray(c.offsets) ? c.offsets : [-0.95, 0, 0.95];
      for (const oz of wireOffsets) {
        addCableSpan(
          { x: pa.x + Math.sin(pa.yaw) * oz, y: pa.y + pa.h - 0.5, z: pa.z + Math.cos(pa.yaw) * oz },
          { x: pb.x + Math.sin(pb.yaw) * oz, y: pb.y + pb.h - 0.5, z: pb.z + Math.cos(pb.yaw) * oz },
          sag
        );
      }
      continue;
    }
    // Polyline of points
    if (Array.isArray(c.points) && c.points.length >= 2) {
      for (let k = 0; k < c.points.length - 1; k++) {
        const a = resolveWorldPos(c.points[k], SIDEWALK_Y + 7.6);
        const b = resolveWorldPos(c.points[k + 1], SIDEWALK_Y + 7.6);
        if (a && b) {
          const dist = Math.hypot(b.x - a.x, b.z - a.z);
          addCableSpan(a, b, c.sag ?? Math.min(1.5, 0.35 + dist * 0.04));
        }
      }
      continue;
    }
    // Explicit segment
    const seg = resolveSegment(c, SIDEWALK_Y + 7.6);
    if (seg) {
      const dist = Math.hypot(seg.b.x - seg.a.x, seg.b.z - seg.a.z);
      const sag = c.sag ?? Math.min(1.6, 0.35 + dist * 0.042);
      const wires = c.multiWire ? [-0.95, 0.95] : [0];
      const dx = seg.b.x - seg.a.x;
      const dz = seg.b.z - seg.a.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len;
      const nz = dx / len;
      for (const wo of wires) {
        addCableSpan(
          { x: seg.a.x + nx * wo, y: seg.a.y, z: seg.a.z + nz * wo },
          { x: seg.b.x + nx * wo, y: seg.b.y, z: seg.b.z + nz * wo },
          sag
        );
      }
    }
  }
  if (cablesGroup.children.length > 0) group.add(cablesGroup);

  // =========================================================================
  // 2) STREETLIGHTS & ORNATE BRIDGE LANTERNS
  // =========================================================================
  const lightList = Array.isArray(layout?.streetlights) ? layout.streetlights : [];
  const avPoleM = [];
  const avArmM = [];
  const avHeadM = [];
  const avGlowM = [];
  const lanBaseM = [];
  const lanPostM = [];
  const lanCageM = [];
  const lanGlowM = [];
  const lanCapM = [];

  for (let i = 0; i < lightList.length; i++) {
    const l = lightList[i];
    const p = resolveWorldPos(l, SIDEWALK_Y);
    if (!p) continue;
    const yaw = resolveYaw(l, 0);
    const kind = String(l.kind || l.type || l.style || '').toLowerCase();
    const isBridge =
      Boolean(l.onBridge) ||
      kind.includes('bridge') ||
      kind.includes('lantern') ||
      kind.includes('ornate') ||
      kind.includes('vintage') ||
      kind.includes('isar');

    if (isBridge) {
      // Classic ornate dark-iron bridge lantern with glowing warm-amber glass
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      lanBaseM.push(mat4());

      dummy.position.set(p.x, p.y + 0.55, p.z);
      dummy.updateMatrix();
      lanPostM.push(mat4());

      dummy.position.set(p.x, p.y + 3.65, p.z);
      dummy.updateMatrix();
      lanGlowM.push(mat4());

      dummy.position.set(p.x, p.y + 3.65, p.z);
      dummy.updateMatrix();
      lanCageM.push(mat4());

      dummy.position.set(p.x, p.y + 4.18, p.z);
      dummy.updateMatrix();
      lanCapM.push(mat4());

      counts.bridgeLanterns++;
    } else {
      // Sleek curved Munich avenue streetlight
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      avPoleM.push(mat4());
      avArmM.push(mat4());

      const hx = Math.cos(yaw) * 1.92;
      const hz = -Math.sin(yaw) * 1.92;
      dummy.position.set(p.x + hx, p.y + 7.08, p.z + hz);
      dummy.updateMatrix();
      avHeadM.push(mat4());

      dummy.position.set(p.x + hx, p.y + 6.99, p.z + hz);
      dummy.updateMatrix();
      avGlowM.push(mat4());

      counts.streetlights++;
    }
  }

  if (avPoleM.length > 0) {
    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.16, 6.3, 8));
    poleGeo.translate(0, 3.15, 0);
    group.add(makeInstanced(poleGeo, darkIronMat, avPoleM, null, 'AvenueLightPoles'));

    const armGeo = trackGeo(createCurvedLampArmGeo());
    group.add(makeInstanced(armGeo, darkIronMat, avArmM, null, 'AvenueLightArms'));

    const headGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.16, 0.36));
    group.add(makeInstanced(headGeo, darkIronMat, avHeadM, null, 'AvenueLightHeads'));

    const glowGeo = trackGeo(new THREE.BoxGeometry(0.5, 0.06, 0.24));
    group.add(makeInstanced(glowGeo, lampHeadGlowMat, avGlowM, null, 'AvenueLightGlows', { castShadow: false }));
  }

  if (lanBaseM.length > 0) {
    const bGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.32, 0.65, 8));
    bGeo.translate(0, 0.325, 0);
    group.add(makeInstanced(bGeo, darkIronMat, lanBaseM, null, 'BridgeLanternBases'));

    const pGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.12, 2.95, 8));
    pGeo.translate(0, 1.475, 0);
    group.add(makeInstanced(pGeo, darkIronMat, lanPostM, null, 'BridgeLanternPosts'));

    const gGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.18, 0.56, 6));
    group.add(makeInstanced(gGeo, warmAmberGlowMat, lanGlowM, null, 'BridgeLanternGlass', { castShadow: false }));

    const cageGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.24, 0.12, 6));
    cageGeo.translate(0, 0.29, 0);
    group.add(makeInstanced(cageGeo, darkIronMat, lanCageM, null, 'BridgeLanternCages'));

    const capGeo = trackGeo(new THREE.ConeGeometry(0.34, 0.42, 6));
    group.add(makeInstanced(capGeo, darkIronMat, lanCapM, null, 'BridgeLanternCaps'));
  }

  // =========================================================================
  // 3) CANTILEVERED TRAFFIC LIGHTS & YELLOW DIAMOND PRIORITY ROAD SIGNS
  // =========================================================================
  const tlList = Array.isArray(layout?.trafficLights) ? layout.trafficLights : [];
  const tlPoleM = [];
  const tlArmM = [];
  const tlBoxM = [];
  const tlRedM = [];
  const tlAmbM = [];
  const tlGrnM = [];

  for (let i = 0; i < tlList.length; i++) {
    const t = tlList[i];
    const p = resolveWorldPos(t, SIDEWALK_Y);
    if (!p) continue;
    const yaw = resolveYaw(t, 0);
    const armLen = t.armLength ?? 3.9;

    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    tlPoleM.push(mat4());

    const fx = Math.cos(yaw);
    const fz = -Math.sin(yaw);
    dummy.position.set(p.x + fx * (armLen * 0.5), p.y + 5.75, p.z + fz * (armLen * 0.5));
    dummy.scale.set(armLen, 1, 1);
    dummy.updateMatrix();
    tlArmM.push(mat4());

    const bx = p.x + fx * (armLen * 0.84);
    const bz = p.z + fz * (armLen * 0.84);
    dummy.position.set(bx, p.y + 5.25, bz);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    tlBoxM.push(mat4());

    // Emissive lenses facing perpendicular/both ways slightly out of housing face
    const lensOffsets = [
      { y: 0.34, arr: tlRedM },
      { y: 0.0, arr: tlAmbM },
      { y: -0.34, arr: tlGrnM },
    ];
    for (const side of [-1, 1]) {
      const lx = bx + Math.sin(yaw) * (0.21 * side);
      const lz = bz + Math.cos(yaw) * (0.21 * side);
      for (const lo of lensOffsets) {
        dummy.position.set(lx, p.y + 5.25 + lo.y, lz);
        dummy.rotation.set(Math.PI / 2, 0, -yaw);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lo.arr.push(mat4());
      }
    }

    counts.trafficLights++;
  }

  if (tlPoleM.length > 0) {
    const tlpGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.16, 6.0, 8));
    tlpGeo.translate(0, 3.0, 0);
    group.add(makeInstanced(tlpGeo, darkIronMat, tlPoleM, null, 'TrafficLightPoles'));

    const tlaGeo = trackGeo(new THREE.BoxGeometry(1, 0.14, 0.14));
    group.add(makeInstanced(tlaGeo, darkIronMat, tlArmM, null, 'TrafficLightArms'));

    const tlbGeo = trackGeo(new THREE.BoxGeometry(0.42, 1.15, 0.38));
    group.add(makeInstanced(tlbGeo, darkIronMat, tlBoxM, null, 'TrafficLightHousings'));

    const lensGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 10));
    group.add(makeInstanced(lensGeo, redEmissiveMat, tlRedM, null, 'TrafficLightRed', { castShadow: false }));
    group.add(makeInstanced(lensGeo, amberEmissiveMat, tlAmbM, null, 'TrafficLightAmber', { castShadow: false }));
    group.add(makeInstanced(lensGeo, greenEmissiveMat, tlGrnM, null, 'TrafficLightGreen', { castShadow: false }));
  }

  // Yellow diamond priority road signs (+ stop/yield support)
  const signList = Array.isArray(layout?.roadSigns) ? layout.roadSigns : [];
  const signPostM = [];
  const prioOuterM = [];
  const prioInnerM = [];
  const stopPlateM = [];
  const yieldOuterM = [];
  const speedOuterM = [];
  const speedInnerM = [];

  for (let i = 0; i < signList.length; i++) {
    const s = signList[i];
    const p = resolveWorldPos(s, SIDEWALK_Y);
    if (!p) continue;
    const yaw = resolveYaw(s, 0);
    const type = String(s.kind || s.type || 'priority').toLowerCase();

    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    signPostM.push(mat4());

    if (type.includes('stop')) {
      dummy.position.set(p.x, p.y + 2.95, p.z);
      dummy.rotation.set(Math.PI / 2, yaw, Math.PI / 8);
      dummy.updateMatrix();
      stopPlateM.push(mat4());
    } else if (type.includes('yield') || type.includes('vorfahrt_gewaehren')) {
      dummy.position.set(p.x, p.y + 2.95, p.z);
      dummy.rotation.set(Math.PI / 2, yaw, Math.PI);
      dummy.updateMatrix();
      yieldOuterM.push(mat4());
    } else if (type.includes('speed')) {
      dummy.position.set(p.x, p.y + 2.95, p.z);
      dummy.rotation.set(Math.PI / 2, 0, yaw);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      speedOuterM.push(mat4());

      dummy.position.set(p.x, p.y + 2.95, p.z);
      dummy.rotation.set(Math.PI / 2, 0, yaw);
      dummy.scale.set(0.76, 1.35, 0.76);
      dummy.updateMatrix();
      speedInnerM.push(mat4());
    } else {
      // Iconic German yellow diamond priority sign (Vorfahrtsstraße)
      dummy.position.set(p.x, p.y + 2.98, p.z);
      dummy.rotation.set(0, yaw, Math.PI / 4);
      dummy.updateMatrix();
      prioOuterM.push(mat4());

      dummy.position.set(p.x, p.y + 2.98, p.z);
      dummy.rotation.set(0, yaw, Math.PI / 4);
      dummy.scale.set(0.72, 0.72, 1.35);
      dummy.updateMatrix();
      prioInnerM.push(mat4());
    }
    counts.roadSigns++;
  }

  if (signPostM.length > 0) {
    const spGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.055, 2.95, 6));
    spGeo.translate(0, 1.475, 0);
    group.add(makeInstanced(spGeo, steelPostMat, signPostM, null, 'RoadSignPosts'));

    if (prioOuterM.length > 0) {
      const outerGeo = trackGeo(new THREE.BoxGeometry(0.72, 0.72, 0.06));
      group.add(makeInstanced(outerGeo, whiteSignMat, prioOuterM, null, 'PrioritySignOuter'));
      group.add(makeInstanced(outerGeo, yellowSignMat, prioInnerM, null, 'PrioritySignInner'));
    }
    if (speedOuterM.length > 0) {
      const spdGeo = trackGeo(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 14));
      group.add(makeInstanced(spdGeo, redSignMat, speedOuterM, null, 'SpeedSignOuter'));
      group.add(makeInstanced(spdGeo, whiteSignMat, speedInnerM, null, 'SpeedSignInner'));
    }
    if (stopPlateM.length > 0) {
      const stopGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 8));
      group.add(makeInstanced(stopGeo, redSignMat, stopPlateM, null, 'StopSigns'));
    }
    if (yieldOuterM.length > 0) {
      const yGeo = trackGeo(new THREE.CylinderGeometry(0.44, 0.44, 0.06, 3));
      group.add(makeInstanced(yGeo, redSignMat, yieldOuterM, null, 'YieldSigns'));
    }
  }

  // =========================================================================
  // 4) TRIMMED HEDGES, WOODEN GARDEN FENCES & ALGARVE COASTAL GUARDRAILS
  // =========================================================================
  const hedgeList = Array.isArray(layout?.hedges) ? layout.hedges : [];
  const hedgeM = [];
  const hedgeColors = [];
  const hedgeFlowerM = [];
  const hedgeFlowerColors = [];
  const hedgePalette = [
    new THREE.Color('#4a8f3a'),
    new THREE.Color('#579e43'),
    new THREE.Color('#3e7e34'),
    new THREE.Color('#64a84b'),
  ];
  const hedgeFlowerPalette = [
    new THREE.Color('#f9a8d4'),
    new THREE.Color('#fef9c3'),
    new THREE.Color('#fda4af'),
    new THREE.Color('#fbcfe8'),
  ];

  for (let i = 0; i < hedgeList.length; i++) {
    const h = hedgeList[i];
    const seg = resolveSegment(h, SIDEWALK_Y * 0.5);
    const height = h.height ?? 1.15;
    const width = h.width ?? h.d ?? 0.92;
    if (seg) {
      const dx = seg.b.x - seg.a.x;
      const dz = seg.b.z - seg.a.z;
      const len = Math.max(0.6, Math.hypot(dx, dz));
      const yaw = -Math.atan2(dz, dx);
      const cx = (seg.a.x + seg.b.x) * 0.5;
      const cy = (seg.a.y + seg.b.y) * 0.5;
      const cz = (seg.a.z + seg.b.z) * 0.5;
      dummy.position.set(cx, cy, cz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(len, height, width);
      dummy.updateMatrix();
      hedgeM.push(mat4());
      hedgeColors.push(h.color ? new THREE.Color(h.color) : hedgePalette[i % hedgePalette.length]);
      counts.hedges++;
    } else {
      const p = resolveWorldPos(h, SIDEWALK_Y * 0.5);
      if (!p) continue;
      const len = h.length ?? h.w ?? 2.4;
      const yaw = resolveYaw(h, 0);
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(len, height, width);
      dummy.updateMatrix();
      hedgeM.push(mat4());
      hedgeColors.push(h.color ? new THREE.Color(h.color) : hedgePalette[i % hedgePalette.length]);

      if (h.hasFlowers) {
        const dots = Math.min(8, Math.max(3, Math.round(len * 0.95)));
        const fx = Math.cos(yaw);
        const fz = -Math.sin(yaw);
        const nx = Math.sin(yaw);
        const nz = Math.cos(yaw);
        for (let k = 0; k < dots; k++) {
          const along = ((k + 0.5) / dots - 0.5) * len * 0.85;
          const across = (hash01(`hfa_${i}_${k}`) - 0.5) * width * 0.65;
          dummy.position.set(p.x + fx * along + nx * across, p.y + height * 0.96, p.z + fz * along + nz * across);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(0.9 + hash01(`hfs_${i}_${k}`) * 0.45);
          dummy.updateMatrix();
          hedgeFlowerM.push(mat4());
          hedgeFlowerColors.push(hedgeFlowerPalette[(i + k) % hedgeFlowerPalette.length]);
        }
      }
      counts.hedges++;
    }
  }
  if (hedgeM.length > 0) {
    const hGeo = trackGeo(createBeveledHedgeGeo());
    group.add(makeInstanced(hGeo, hedgeMat, hedgeM, hedgeColors, 'TrimmedHedges'));
  }
  if (hedgeFlowerM.length > 0) {
    const hfGeo = trackGeo(new THREE.SphereGeometry(0.11, 5, 4));
    group.add(makeInstanced(hfGeo, hedgeMat, hedgeFlowerM, hedgeFlowerColors, 'HedgeFlowers', { castShadow: false }));
  }

  // Fences & Algarve Coastal Wooden Guardrails
  const fenceList = Array.isArray(layout?.fences) ? layout.fences : [];
  const coastalPostM = [];
  const coastalRailM = [];
  const gardenPostM = [];
  const gardenRailM = [];
  const gardenPicketM = [];

  for (let i = 0; i < fenceList.length; i++) {
    const f = fenceList[i];
    const seg = resolveSegment(f, 0);
    if (!seg) continue;
    const dx = seg.b.x - seg.a.x;
    const dz = seg.b.z - seg.a.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.25) continue;
    const yaw = -Math.atan2(dz, dx);
    const midY = (seg.a.y + seg.b.y) * 0.5;
    const midX = (seg.a.x + seg.b.x) * 0.5;
    const midZ = (seg.a.z + seg.b.z) * 0.5;

    const kind = String(f.kind || f.type || f.style || '').toLowerCase();
    const isCoastal =
      kind.includes('coastal') ||
      kind.includes('guardrail') ||
      kind.includes('algarve') ||
      kind.includes('cliff') ||
      kind.includes('beach') ||
      midZ >= 180;

    if (isCoastal) {
      // Double-rail rustic brown wooden coastal fence running along Algarve cliffside road
      const postSpacing = 2.6;
      const postCount = Math.max(2, Math.round(len / postSpacing) + 1);
      for (let k = 0; k < postCount; k++) {
        const t = postCount === 1 ? 0 : k / (postCount - 1);
        dummy.position.set(seg.a.x + dx * t, seg.a.y + (seg.b.y - seg.a.y) * t, seg.a.z + dz * t);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        coastalPostM.push(mat4());
      }
      for (const railY of [0.56, 0.98]) {
        dummy.position.set(midX, midY + railY, midZ);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(len + 0.14, 1, 1);
        dummy.updateMatrix();
        coastalRailM.push(mat4());
      }
      counts.coastalGuardrails++;
    } else {
      // Wooden garden fence with posts, rails & pickets
      const postSpacing = 2.4;
      const postCount = Math.max(2, Math.round(len / postSpacing) + 1);
      for (let k = 0; k < postCount; k++) {
        const t = postCount === 1 ? 0 : k / (postCount - 1);
        dummy.position.set(seg.a.x + dx * t, seg.a.y + (seg.b.y - seg.a.y) * t, seg.a.z + dz * t);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        gardenPostM.push(mat4());
      }
      for (const railY of [0.34, 0.78]) {
        dummy.position.set(midX, midY + railY, midZ);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(len, 1, 1);
        dummy.updateMatrix();
        gardenRailM.push(mat4());
      }
      const picketCount = Math.max(3, Math.floor(len / 0.42));
      for (let p = 0; p < picketCount; p++) {
        const t = (p + 0.5) / picketCount;
        dummy.position.set(seg.a.x + dx * t, midY + 0.04, seg.a.z + dz * t);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        gardenPicketM.push(mat4());
      }
      counts.fences++;
    }
  }

  if (coastalPostM.length > 0) {
    const cpGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 1.24, 6));
    cpGeo.translate(0, 0.62, 0);
    group.add(makeInstanced(cpGeo, coastalWoodMat, coastalPostM, null, 'CoastalGuardrailPosts'));

    const crGeo = trackGeo(new THREE.BoxGeometry(1, 0.14, 0.1));
    group.add(makeInstanced(crGeo, coastalWoodMat, coastalRailM, null, 'CoastalGuardrailRails'));
  }

  if (gardenPostM.length > 0) {
    const gpGeo = trackGeo(new THREE.BoxGeometry(0.14, 1.12, 0.14));
    gpGeo.translate(0, 0.56, 0);
    group.add(makeInstanced(gpGeo, coastalWoodMat, gardenPostM, null, 'GardenFencePosts'));

    const grGeo = trackGeo(new THREE.BoxGeometry(1, 0.09, 0.07));
    group.add(makeInstanced(grGeo, gardenWoodMat, gardenRailM, null, 'GardenFenceRails'));

    const pkGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.96, 0.05));
    pkGeo.translate(0, 0.48, 0);
    group.add(makeInstanced(pkGeo, gardenWoodMat, gardenPicketM, null, 'GardenFencePickets'));
  }

  // =========================================================================
  // 5) GOLDEN-OCHRE ALGARVE LIMESTONE CLIFFS, SEA STACK & NATURAL SEA ARCH
  // =========================================================================
  const cliffList = Array.isArray(layout?.coastalCliffs) ? layout.coastalCliffs : [];
  if (cliffList.length > 0) {
    const cliffsGroup = new THREE.Group();
    cliffsGroup.name = 'AlgarveCoastalCliffs';
    for (let i = 0; i < cliffList.length; i++) {
      const c = cliffList[i];
      if (String(c?.kind || c?.type || '').toLowerCase() === 'agave') continue;
      const p = resolveWorldPos(c, WATER_Y);
      if (!p) continue;
      const cliffMesh = buildCoastalCliffMesh(c, i, cliffMats, trackGeo);
      cliffMesh.position.set(p.x, 0, p.z);
      cliffMesh.rotation.y = resolveYaw(c, 0);
      cliffsGroup.add(cliffMesh);
      counts.coastalCliffs++;
    }
    group.add(cliffsGroup);
  }

  // =========================================================================
  // 6) CURB-PARKED STYLIZED CARS (via injected createCarFn — zero circular import)
  // =========================================================================
  const parkedList = Array.isArray(layout?.parkedCars) ? layout.parkedCars : [];
  if (parkedList.length > 0 && typeof createCarFn === 'function') {
    const parkedGroup = new THREE.Group();
    parkedGroup.name = 'ParkedCars';
    const defaultIds = ['vw_golf_gti', 'fiat_punto_gt', 'renault_logan', 'bmw_e36_m3', 'mazda_rx7_fd', 'mustang_fastback'];
    const variantToId = {
      sedan: 'bmw_e36_m3',
      hatchback: 'vw_golf_gti',
      roadster: 'mazda_rx7_fd',
      muscle: 'mustang_fastback',
      wagon: 'renault_logan',
      compact: 'fiat_punto_gt',
      vw_beetle: 'vw_beetle',
      mustang_fastback: 'mustang_fastback',
    };
    const defaultColors = [
      '#e11d48',
      '#f59e0b',
      '#2563eb',
      '#10b981',
      '#f8fafc',
      '#7c3aed',
      '#0ea5e9',
      '#f97316',
      '#eab308',
    ];

    for (let i = 0; i < parkedList.length; i++) {
      const pc = parkedList[i];
      const p = resolveWorldPos(pc, 0);
      if (!p) continue;
      const variantKey = String(pc.variant || '').toLowerCase();
      const vId = pc.vehicleId || pc.model || variantToId[variantKey] || defaultIds[i % defaultIds.length];
      const bodyColor = pc.bodyColor || pc.colorHex || pc.color || defaultColors[i % defaultColors.length];
      const accentColor = pc.accentColor || '#090d16';
      try {
        const carObj = createCarFn(
          vId,
          { bodyColor, accentColor },
          gradientMap,
          { withHeadlights: false }
        );
        if (!carObj?.group) continue;
        carObj.group.position.set(p.x, p.y, p.z);
        carObj.group.rotation.y = resolveYaw(pc, 0);
        carObj.group.scale.setScalar(pc.scale ?? 0.92);
        parkedGroup.add(carObj.group);
        counts.parkedCars++;
      } catch {
        // Skip invalid car factory call gracefully
      }
    }
    group.add(parkedGroup);
  }

  // =========================================================================
  // 7) STREET FURNITURE (benches, hydrants, bins, mailboxes, umbrellas, bollards)
  // =========================================================================
  const furnList = Array.isArray(layout?.streetFurniture) ? layout.streetFurniture : [];
  const benchSeatM = [];
  const benchBackM = [];
  const benchLegM = [];
  const hydrantBodyM = [];
  const hydrantCapM = [];
  const binBodyM = [];
  const binRimM = [];
  const boxBlueM = [];
  const boxYellowM = [];
  const boxPostM = [];
  const bollardM = [];
  const bollardCapM = [];
  const umbPoleM = [];
  const umbCanopyM = [];
  const umbCanopyCols = [];
  const umbPalette = [
    new THREE.Color('#ef4444'),
    new THREE.Color('#0ea5e9'),
    new THREE.Color('#f59e0b'),
    new THREE.Color('#ec4899'),
    new THREE.Color('#10b981'),
  ];

  for (let i = 0; i < furnList.length; i++) {
    const f = furnList[i];
    const p = resolveWorldPos(f, SIDEWALK_Y);
    if (!p) continue;
    const yaw = resolveYaw(f, 0);
    const kind = String(f.kind || f.type || f.prop || 'bench').toLowerCase();

    if (kind.includes('bench')) {
      dummy.position.set(p.x, p.y + 0.48, p.z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      benchSeatM.push(mat4());

      const bx = -Math.sin(yaw) * -0.22;
      const bz = -Math.cos(yaw) * -0.22;
      dummy.position.set(p.x + bx, p.y + 0.84, p.z + bz);
      dummy.rotation.set(-0.22, yaw, 0);
      dummy.updateMatrix();
      benchBackM.push(mat4());

      for (const side of [-0.72, 0.72]) {
        const lx = Math.cos(yaw) * side;
        const lz = -Math.sin(yaw) * side;
        dummy.position.set(p.x + lx, p.y + 0.24, p.z + lz);
        dummy.rotation.set(0, yaw, 0);
        dummy.updateMatrix();
        benchLegM.push(mat4());
      }
    } else if (kind.includes('hydrant')) {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      hydrantBodyM.push(mat4());

      dummy.position.set(p.x, p.y + 0.72, p.z);
      dummy.updateMatrix();
      hydrantCapM.push(mat4());
    } else if (kind.includes('bin') || kind.includes('trash') || kind.includes('waste')) {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      binBodyM.push(mat4());

      dummy.position.set(p.x, p.y + 0.88, p.z);
      dummy.updateMatrix();
      binRimM.push(mat4());
    } else if (kind.includes('mail') || kind.includes('postbox')) {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      boxPostM.push(mat4());

      dummy.position.set(p.x, p.y + 1.05, p.z);
      dummy.updateMatrix();
      if (kind.includes('yellow') || f.color === 'yellow' || f.german) {
        boxYellowM.push(mat4());
      } else {
        boxBlueM.push(mat4());
      }
    } else if (kind.includes('umbrella')) {
      const tilt = (hash01(`ut_${i}`) - 0.5) * 0.2;
      const uy = f.y ?? 0;
      dummy.position.set(p.x, uy, p.z);
      dummy.rotation.set(tilt, yaw, tilt * 0.6);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      umbPoleM.push(mat4());

      dummy.position.set(p.x + Math.sin(tilt * 0.6) * 2.15, uy + 2.38, p.z + Math.sin(tilt) * 2.15);
      dummy.updateMatrix();
      umbCanopyM.push(mat4());
      umbCanopyCols.push(f.color ? new THREE.Color(f.color) : umbPalette[i % umbPalette.length]);
    } else if (kind.includes('bollard')) {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bollardM.push(mat4());

      dummy.position.set(p.x, p.y + 0.84, p.z);
      dummy.updateMatrix();
      bollardCapM.push(mat4());
    }
    counts.streetFurniture++;
  }

  if (benchSeatM.length > 0) {
    // Slatted wooden park bench (3 seat slats + 2 backrest slats + curved iron side frames)
    const slatSeatGeo = trackGeo(new THREE.BoxGeometry(1.9, 0.06, 0.14));
    for (const sz of [-0.18, 0.0, 0.18]) {
      const shifted = benchSeatM.map((m) => {
        const off = new THREE.Matrix4().makeTranslation(0, 0.02, sz);
        return m.clone().multiply(off);
      });
      group.add(makeInstanced(slatSeatGeo, benchWoodMat, shifted, null, 'ParkBenchSeatSlats'));
    }
    const slatBackGeo = trackGeo(new THREE.BoxGeometry(1.9, 0.13, 0.065));
    for (const sy of [-0.1, 0.11]) {
      const shifted = benchBackM.map((m) => {
        const off = new THREE.Matrix4().makeTranslation(0, sy, 0);
        return m.clone().multiply(off);
      });
      group.add(makeInstanced(slatBackGeo, benchWoodMat, shifted, null, 'ParkBenchBackSlats'));
    }
    group.add(makeInstanced(trackGeo(new THREE.BoxGeometry(0.11, 0.48, 0.52)), darkIronMat, benchLegM, null, 'ParkBenchLegs'));
  }
  if (hydrantBodyM.length > 0) {
    const hbGeo = trackGeo(new THREE.CylinderGeometry(0.17, 0.22, 0.72, 8));
    hbGeo.translate(0, 0.36, 0);
    group.add(makeInstanced(hbGeo, redSignMat, hydrantBodyM, null, 'FireHydrants'));
    group.add(makeInstanced(trackGeo(new THREE.SphereGeometry(0.18, 8, 6)), redSignMat, hydrantCapM, null, 'FireHydrantCaps'));
  }
  if (binBodyM.length > 0) {
    const bbGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.24, 0.88, 8));
    bbGeo.translate(0, 0.44, 0);
    group.add(makeInstanced(bbGeo, binMat, binBodyM, null, 'TrashBins'));
    group.add(makeInstanced(trackGeo(new THREE.TorusGeometry(0.27, 0.04, 6, 10).rotateX(Math.PI / 2)), binAccentMat, binRimM, null, 'TrashBinRims'));
  }
  if (boxPostM.length > 0) {
    const bpGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 0.85, 6));
    bpGeo.translate(0, 0.425, 0);
    group.add(makeInstanced(bpGeo, darkIronMat, boxPostM, null, 'MailboxPosts'));
    const mbGeo = trackGeo(new THREE.BoxGeometry(0.56, 0.64, 0.44));
    if (boxBlueM.length > 0) group.add(makeInstanced(mbGeo, mailboxBlueMat, boxBlueM, null, 'BlueMailboxes'));
    if (boxYellowM.length > 0) group.add(makeInstanced(mbGeo, mailboxYellowMat, boxYellowM, null, 'YellowMailboxes'));
  }
  if (umbPoleM.length > 0) {
    const upGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.07, 2.55, 6));
    upGeo.translate(0, 1.275, 0);
    group.add(makeInstanced(upGeo, coastalWoodMat, umbPoleM, null, 'UmbrellaPoles'));
    const ucGeo = trackGeo(new THREE.ConeGeometry(1.9, 0.68, 8));
    let stripeTex = null;
    if (typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 64;
      const ctx = c.getContext('2d');
      const stripes = 8;
      for (let s = 0; s < stripes; s++) {
        ctx.fillStyle = s % 2 === 0 ? '#ffffff' : '#64748b';
        ctx.fillRect((s / stripes) * c.width, 0, c.width / stripes + 1, c.height);
      }
      stripeTex = new THREE.CanvasTexture(c);
      stripeTex.colorSpace = THREE.SRGBColorSpace;
      stripeTex.wrapS = THREE.RepeatWrapping;
      stripeTex.needsUpdate = true;
    }
    const umbMat = trackMat(makeToonMat(0xffffff, gradientMap, stripeTex ? { map: stripeTex } : {}));
    group.add(makeInstanced(ucGeo, umbMat, umbCanopyM, umbCanopyCols, 'UmbrellaCanopies'));
  }
  if (bollardM.length > 0) {
    const boGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.17, 0.88, 8));
    boGeo.translate(0, 0.44, 0);
    group.add(makeInstanced(boGeo, coastalWoodMat, bollardM, null, 'SidewalkBollards'));
    group.add(makeInstanced(trackGeo(new THREE.SphereGeometry(0.145, 8, 5)), amberEmissiveMat, bollardCapM, null, 'SidewalkBollardCaps', { castShadow: false }));
  }

  function dispose() {
    for (const g of disposableGeos) g.dispose();
    for (const m of disposableMats) {
      if (m.map) m.map.dispose();
      m.dispose();
    }
  }

  return { group, counts, dispose };
}
