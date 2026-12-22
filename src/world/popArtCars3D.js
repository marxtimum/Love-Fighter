// Project Love Fighter — Pop-Art Cel-Shaded 3D Vehicles (XIII / Auto-Modellista / GTA Comic style)
// Pure procedural silhouettes with MeshToonMaterial, crisp #090d16 comic ink edge outlines,
// glossy diagonal white cartoon glass highlights, emissive lights, and 4 (or 2 for bicycle)
// real spinning & steering 3D wheels.
//
// Coordinate contract:
// - Forward axis: +X (game heading = 0 faces +X)
// - Up axis: +Y, ground contact at y = 0
// - Width axis: Z (left = -Z, right = +Z)

import * as THREE from 'three';

const INK_HEX = 0x090d16;
const GLASS_CYAN_HEX = 0x38bdf8;
const GLASS_TINT_HEX = 0x1e3a5f;
const CHROME_HEX = 0xe2e8f0;
const DARK_TRIM_HEX = 0x1e293b;
const TIRE_HEX = 0x111827;
const BRAKE_RED_HEX = 0xef4444;
const HEADLIGHT_HEX = 0xfef08a;
const TAILLIGHT_HEX = 0xef4444;
const AMBER_HEX = 0xf59e0b;

const SUPERCAR_IDS = new Set([
  'porsche_911',
  'ferrari_f40',
  'lamborghini_diablo',
  'audi_etron_gt_rs',
  'lotus_esprit_v8',
  'ferrari_testarossa',
  'jaguar_ftype',
]);

const HATCHBACK_IDS = new Set(['opel_corsa_b', 'vw_golf_3', 'fiat_panda']);
const ROADSTER_IDS = new Set(['mazda_mx5']);
const MUSCLE_IDS = new Set(['dodge_challenger']);
const POLICE_IDS = new Set(['police', 'polizei', 'cop', 'police_car']);

function parseColorHex(value, fallback) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim().length > 0) {
    try {
      return new THREE.Color(value).getHex();
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function makeToonMat(colorHex, gradientMap, opts = {}) {
  const matOpts = {
    color: colorHex,
    ...opts,
  };
  if (gradientMap) matOpts.gradientMap = gradientMap;
  return new THREE.MeshToonMaterial(matOpts);
}

function makeEmissiveMat(colorHex, intensity = 0.85, gradientMap = null) {
  return makeToonMat(colorHex, gradientMap, {
    emissive: colorHex,
    emissiveIntensity: intensity,
  });
}

function addInkEdges(mesh, thresholdAngle = 24, opacity = 0.88, color = INK_HEX) {
  try {
    const edges = new THREE.EdgesGeometry(mesh.geometry, thresholdAngle);
    const lineMat = new THREE.LineBasicMaterial({
      color,
      transparent: opacity < 1,
      opacity,
    });
    const lines = new THREE.LineSegments(edges, lineMat);
    mesh.add(lines);
  } catch {
    // Ignore edge generation errors on unusual geometries
  }
  return mesh;
}

function addBox(parent, w, h, d, x, y, z, mat, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  if (opts.rx) mesh.rotation.x = opts.rx;
  if (opts.ry) mesh.rotation.y = opts.ry;
  if (opts.rz) mesh.rotation.z = opts.rz;
  if (opts.castShadow !== false) mesh.castShadow = true;
  if (opts.receiveShadow !== false) mesh.receiveShadow = true;
  if (opts.ink !== false) {
    addInkEdges(mesh, opts.edgeAngle ?? 26, opts.edgeOpacity ?? 0.88, opts.edgeColor ?? INK_HEX);
  }
  parent.add(mesh);
  return mesh;
}

function addCyl(parent, rt, rb, h, segs, x, y, z, mat, opts = {}) {
  const geo = new THREE.CylinderGeometry(rt, rb, h, segs);
  if (opts.axis === 'z') geo.rotateX(Math.PI / 2);
  if (opts.axis === 'x') geo.rotateZ(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  if (opts.rx) mesh.rotation.x = opts.rx;
  if (opts.ry) mesh.rotation.y = opts.ry;
  if (opts.rz) mesh.rotation.z = opts.rz;
  if (opts.castShadow !== false) mesh.castShadow = true;
  if (opts.receiveShadow !== false) mesh.receiveShadow = true;
  if (opts.ink) {
    addInkEdges(mesh, opts.edgeAngle ?? 32, opts.edgeOpacity ?? 0.82);
  }
  parent.add(mesh);
  return mesh;
}

function createExtrudedShape(shape, depth, mat, opts = {}) {
  const bevelEnabled = opts.bevel !== false;
  const bevelThickness = bevelEnabled ? (opts.bevelThickness ?? 0.04) : 0;
  const bevelSize = bevelEnabled ? (opts.bevelSize ?? 0.03) : 0;
  const innerDepth = Math.max(0.05, depth - bevelThickness * 2);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled,
    bevelThickness,
    bevelSize,
    bevelSegments: opts.bevelSegments ?? 1,
    curveSegments: opts.curveSegments ?? 10,
  });
  geo.translate(0, 0, -innerDepth * 0.5);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = opts.castShadow !== false;
  mesh.receiveShadow = opts.receiveShadow !== false;
  if (opts.ink !== false) {
    addInkEdges(mesh, opts.edgeAngle ?? 23, opts.edgeOpacity ?? 0.9, opts.edgeColor ?? INK_HEX);
  }
  return mesh;
}

/**
 * Starts a 2D side-profile Shape along the lower edge going from rear (-X) to front (+X),
 * carving clean semicircular wheel arches so spinning tires tuck cleanly into dark wells.
 */
function startBodyProfileWithArches(shape, rearX, frontX, bottomY, rearAxleX, frontAxleX, archR, archCenterY) {
  const dy = bottomY - archCenterY;
  const sinA = THREE.MathUtils.clamp(dy / archR, -0.78, 0.78);
  const angRight = Math.asin(sinA);
  const angLeft = Math.PI - angRight;
  const dx = Math.sqrt(Math.max(0.001, archR * archR - dy * dy));

  shape.moveTo(rearX, bottomY + 0.04);
  shape.lineTo(rearAxleX - dx, bottomY);
  shape.absarc(rearAxleX, archCenterY, archR, angLeft, angRight, true);
  shape.lineTo(frontAxleX - dx, bottomY);
  shape.absarc(frontAxleX, archCenterY, archR, angLeft, angRight, true);
  shape.lineTo(frontX, bottomY + 0.03);
}

/** Adds dark inner wheel-well liners behind the arch cutouts so wheels never see through the car. */
function addWheelWells(parent, rearAxleX, frontAxleX, archCenterY, archR, bodyWidth, wellDepth = 0.36) {
  const wellMat = new THREE.MeshBasicMaterial({ color: INK_HEX, side: THREE.DoubleSide });
  const halfInner = bodyWidth * 0.5 - wellDepth * 0.5 - 0.01;
  for (const ax of [rearAxleX, frontAxleX]) {
    for (const side of [-1, 1]) {
      const linerGeo = new THREE.CylinderGeometry(archR * 0.98, archR * 0.98, wellDepth, 12, 1, true, 0, Math.PI);
      linerGeo.rotateX(Math.PI / 2);
      linerGeo.rotateZ(Math.PI / 2);
      const liner = new THREE.Mesh(linerGeo, wellMat);
      liner.position.set(ax, archCenterY, side * halfInner);
      parent.add(liner);

      const backGeo = new THREE.CircleGeometry(archR * 0.96, 12, 0, Math.PI);
      const back = new THREE.Mesh(backGeo, wellMat);
      back.position.set(ax, archCenterY, side * (bodyWidth * 0.5 - wellDepth));
      if (side > 0) back.rotation.y = 0;
      else back.rotation.y = Math.PI;
      parent.add(back);
    }
  }
}

/**
 * Adds a flush angled glass panel (front or rear windshield) spanning exactly from
 * (xBottom, yBottom) to (xTop, yTop), complete with crisp cartoon diagonal white highlight stripes.
 */
function addSlopedGlass(parent, xBottom, yBottom, xTop, yTop, widthZ, glassMat, opts = {}) {
  const tx = xTop - xBottom;
  const ty = yTop - yBottom;
  const len = Math.max(0.05, Math.hypot(tx, ty));
  const facingFront = opts.facingFront !== false;
  const thickness = opts.thickness ?? 0.04;

  // Outward normal in X-Y plane
  const nx = facingFront ? ty / len : -ty / len;
  const ny = facingFront ? -tx / len : tx / len;
  const angleZ = Math.atan2(ny, nx);

  const g = new THREE.Group();
  g.position.set((xBottom + xTop) * 0.5, (yBottom + yTop) * 0.5, 0);
  g.rotation.z = angleZ;

  const pane = new THREE.Mesh(new THREE.BoxGeometry(thickness, len, widthZ), glassMat);
  if (opts.ink !== false) addInkEdges(pane, 24, 0.92);
  g.add(pane);

  // Glossy diagonal white cartoon reflection stripes sitting proud on the outer (+X) face
  if (opts.stripes !== false) {
    const stripeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: opts.stripeOpacity ?? 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const xFace = thickness * 0.5 + 0.012;
    const s1 = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(widthZ * 0.22, 0.26), len * 0.88), stripeMat);
    s1.rotation.y = Math.PI / 2;
    s1.rotation.x = 0.42;
    s1.position.set(xFace, 0, widthZ * 0.16);
    g.add(s1);

    const s2 = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(widthZ * 0.09, 0.1), len * 0.76), stripeMat);
    s2.rotation.y = Math.PI / 2;
    s2.rotation.x = 0.42;
    s2.position.set(xFace, -len * 0.02, -widthZ * 0.04);
    g.add(s2);
  }

  parent.add(g);
  return g;
}

/**
 * Adds a glossy side window with optional diagonal white cartoon highlight stripe.
 */
function addSideWindow(parent, pts, zPos, mat, opts = {}) {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.z = zPos;
  if (opts.flipSide) {
    // Flip normals cleanly while preserving world orientation using side: DoubleSide
    mesh.material = mat.clone();
    mesh.material.side = THREE.DoubleSide;
  }
  parent.add(mesh);

  if (opts.ink !== false) {
    const edgePts = pts.map(([px, py]) => new THREE.Vector3(px, py, zPos + (opts.flipSide ? -0.004 : 0.004)));
    edgePts.push(edgePts[0].clone());
    const border = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(edgePts),
      new THREE.LineBasicMaterial({ color: INK_HEX })
    );
    parent.add(border);
  }

  if (opts.stripe !== false) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [px, py] of pts) {
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const h = Math.max(0.08, maxY - minY);
    const stripeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const st = new THREE.Mesh(new THREE.PlaneGeometry(0.11, h * 0.9), stripeMat);
    st.position.set(cx + (maxX - minX) * 0.14, cy, zPos + (opts.flipSide ? -0.008 : 0.008));
    st.rotation.z = -0.35;
    parent.add(st);
  }

  return mesh;
}

/**
 * Builds one spinning/steering 3D wheel centered at (x, radius, z) so bottom rests at y = 0.
 * Tire + spokes rotate around Z; front pivot steers around Y; brake caliper stays upright on pivot!
 */
function createCarWheel(x, z, radius, width, front, gradientMap, opts = {}) {
  const pivot = new THREE.Group();
  pivot.position.set(x, radius, z);
  const spin = new THREE.Group();
  pivot.add(spin);

  const sideSign = z >= 0 ? 1 : -1;
  const rimRadius = radius * (opts.rimRatio ?? 0.62);
  const tireMat = makeToonMat(TIRE_HEX, gradientMap);
  const rimMat = makeToonMat(opts.rimColor ?? CHROME_HEX, gradientMap);
  const barrelMat = makeToonMat(0x0b1020, gradientMap);

  // Outer rubber tire
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 16);
  tireGeo.rotateX(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  addInkEdges(tire, 28, 0.85);
  spin.add(tire);

  // Sidewall comic ink ring
  const ringGeo = new THREE.RingGeometry(rimRadius * 0.98, radius * 0.97, 16);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x1f2937, side: THREE.DoubleSide });
  const sideRing = new THREE.Mesh(ringGeo, ringMat);
  sideRing.position.z = sideSign * (width * 0.5 + 0.003);
  spin.add(sideRing);

  // Dark inner rim barrel
  const barrelGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, width + 0.012, 14);
  barrelGeo.rotateX(Math.PI / 2);
  spin.add(new THREE.Mesh(barrelGeo, barrelMat));

  // Optional brake rotor disc + stationary red caliper (non-spinning inside pivot!)
  if (opts.brakeCaliper !== false) {
    const rotorColor = 0x64748b;
    const rotorGeo = new THREE.CylinderGeometry(rimRadius * 0.78, rimRadius * 0.78, 0.04, 14);
    rotorGeo.rotateX(Math.PI / 2);
    const rotor = new THREE.Mesh(rotorGeo, makeToonMat(rotorColor, gradientMap));
    rotor.position.z = sideSign * (width * 0.28);
    spin.add(rotor);

    if (opts.caliperColor) {
      const cal = new THREE.Mesh(
        new THREE.BoxGeometry(rimRadius * 0.42, rimRadius * 0.62, 0.09),
        makeToonMat(opts.caliperColor, gradientMap)
      );
      cal.position.set(front ? -rimRadius * 0.44 : rimRadius * 0.44, rimRadius * 0.14, sideSign * (width * 0.34));
      addInkEdges(cal, 28, 0.85);
      pivot.add(cal);
    }
  }

  // Rim outer lip
  const lipGeo = new THREE.TorusGeometry(rimRadius * 0.94, radius * 0.06, 6, 16);
  const lip = new THREE.Mesh(lipGeo, rimMat);
  lip.position.z = sideSign * (width * 0.46);
  addInkEdges(lip, 40, 0.65);
  spin.add(lip);

  const rimStyle = opts.rimStyle ?? '5spoke';
  if (rimStyle === 'slick') {
    const dish = new THREE.Mesh(
      new THREE.CylinderGeometry(rimRadius * 0.86, rimRadius * 0.86, 0.04, 12).rotateX(Math.PI / 2),
      rimMat
    );
    dish.position.z = sideSign * (width * 0.4);
    addInkEdges(dish, 30, 0.8);
    spin.add(dish);
  } else if (rimStyle === 'aero') {
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(rimRadius * 0.9, rimRadius * 0.9, 0.04, 14).rotateX(Math.PI / 2),
      makeToonMat(0x334155, gradientMap)
    );
    disc.position.z = sideSign * (width * 0.44);
    addInkEdges(disc, 26, 0.8);
    spin.add(disc);
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(rimRadius * 0.85, radius * 0.09, 0.035), rimMat);
      blade.position.set(
        Math.cos(ang) * rimRadius * 0.42,
        Math.sin(ang) * rimRadius * 0.42,
        sideSign * (width * 0.475)
      );
      blade.rotation.z = ang + 0.18;
      spin.add(blade);
    }
  } else {
    // Classic crisp 5-spoke silver alloy rim
    const spokes = rimStyle === '6spoke' ? 6 : 5;
    for (let s = 0; s < spokes; s++) {
      const ang = (s / spokes) * Math.PI * 2;
      const spk = new THREE.Mesh(
        new THREE.BoxGeometry(rimRadius * 0.92, radius * 0.12, 0.045),
        rimMat
      );
      spk.position.set(
        Math.cos(ang) * rimRadius * 0.45,
        Math.sin(ang) * rimRadius * 0.45,
        sideSign * (width * 0.45)
      );
      spk.rotation.z = ang;
      addInkEdges(spk, 35, 0.72);
      spin.add(spk);
    }
  }

  // Hub center cap
  const hubGeo = new THREE.CylinderGeometry(radius * 0.14, radius * 0.14, 0.06, 8);
  hubGeo.rotateX(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, makeToonMat(opts.hubColor ?? 0x0f172a, gradientMap));
  hub.position.z = sideSign * (width * 0.47);
  spin.add(hub);

  return { pivot, spin, front };
}

function addSideMirrors(parent, x, y, halfBodyW, bodyMat, gradientMap) {
  for (const side of [-1, 1]) {
    addBox(parent, 0.12, 0.075, 0.1, x, y, side * (halfBodyW + 0.055), bodyMat, {
      edgeAngle: 26,
      edgeOpacity: 0.85,
    });
    // Mirror reflective strip on rear face (-X)
    const mirrorGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.085, 0.052),
      new THREE.MeshBasicMaterial({ color: GLASS_CYAN_HEX })
    );
    mirrorGlass.rotation.y = -Math.PI / 2;
    mirrorGlass.position.set(x - 0.062, y, side * (halfBodyW + 0.058));
    parent.add(mirrorGlass);
    // Tiny stalk
    addBox(parent, 0.05, 0.04, 0.045, x + 0.015, y - 0.025, side * (halfBodyW + 0.018), makeToonMat(INK_HEX, gradientMap), {
      ink: false,
    });
  }
}

function addLicensePlate(parent, x, y, facingFront, bgHex = 0xf8fafc, borderHex = 0x2563eb, gradientMap = null) {
  const g = new THREE.Group();
  g.position.set(x, y, 0);
  g.rotation.y = facingFront ? Math.PI / 2 : -Math.PI / 2;

  const backing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.025), makeToonMat(bgHex, gradientMap));
  addInkEdges(backing, 30, 0.9);
  g.add(backing);

  const euroBar = new THREE.Mesh(new THREE.PlaneGeometry(0.065, 0.1), new THREE.MeshBasicMaterial({ color: borderHex }));
  euroBar.position.set(-0.19, 0, 0.015);
  g.add(euroBar);

  // Stylized comic plate glyphs (dark horizontal bar dashes)
  const glyphMat = new THREE.MeshBasicMaterial({ color: INK_HEX });
  for (const gx of [-0.08, 0.02, 0.13]) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.065, 0.032), glyphMat);
    dash.position.set(gx, 0, 0.015);
    g.add(dash);
  }
  parent.add(g);
  return g;
}

/**
 * Creates subtle, proportional headlight light cones inside a toggleable Group.
 * Cone length defaults to ~5.0 units with soft opacity 0.16 so it never overwhelms the compact cars.
 */
function createHeadlightCones(lensX, yPos, zOffsets, gradientMap = null, opts = {}) {
  const hlGroup = new THREE.Group();
  const coneLen = opts.coneLength ?? 5.0;
  const coneRadius = opts.coneRadius ?? 0.62;
  const opacity = opts.opacity ?? 0.16;

  // ConeGeometry tip is at +Y; rotateZ(+PI/2) aims tip at -X (at lens) and wide flare toward +X.
  const coneGeo = new THREE.ConeGeometry(coneRadius, coneLen, 14, 1, true);
  coneGeo.rotateZ(Math.PI / 2);
  const coneMat = new THREE.MeshBasicMaterial({
    color: opts.color ?? HEADLIGHT_HEX,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  for (const zOff of zOffsets) {
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(lensX + coneLen * 0.5, yPos - 0.12, zOff);
    cone.rotation.z = -0.05;
    hlGroup.add(cone);
  }

  // Optional subtle ground splash ellipses under cones
  if (opts.groundGlow !== false) {
    const splashGeo = new THREE.PlaneGeometry(coneLen * 0.85, Math.max(0.95, Math.abs(zOffsets[0] || 0.5) * 2.4));
    splashGeo.rotateX(-Math.PI / 2);
    const splashMat = new THREE.MeshBasicMaterial({
      color: opts.color ?? HEADLIGHT_HEX,
      transparent: true,
      opacity: opacity * 0.42,
      depthWrite: false,
    });
    const splash = new THREE.Mesh(splashGeo, splashMat);
    splash.position.set(lensX + coneLen * 0.52, 0.03, 0);
    hlGroup.add(splash);
  }

  // Unused gradientMap kept in signature for symmetry
  void gradientMap;
  return hlGroup;
}

function addWheelPair(parent, wheels, frontX, rearX, halfTrack, frontR, frontW, rearR, rearW, gradientMap, opts = {}) {
  for (const side of [1, -1]) {
    wheels.push(createCarWheel(frontX, side * halfTrack, frontR, frontW, true, gradientMap, opts));
  }
  for (const side of [1, -1]) {
    wheels.push(createCarWheel(rearX, side * halfTrack, rearR, rearW, false, gradientMap, opts));
  }
  for (const w of wheels) parent.add(w.pivot);
}

// ---------------------------------------------------------------------------
// 1. FORD MUSTANG GT — Tobis glossy black fastback with amber twin stripes
// ---------------------------------------------------------------------------
function buildFordMustang(vehicleSpec, gradientMap, withHeadlights) {
  const group = new THREE.Group();
  const halfLength = 1.9; // total ~3.80
  const halfWidth = 0.87; // total ~1.74
  const bodyW = 1.54;
  const frontAxleX = 1.14;
  const rearAxleX = -1.12;
  const wheelR = 0.34;
  const archR = 0.39;

  const bodyHex = parseColorHex(vehicleSpec?.bodyColor, 0x111827);
  const bodyMat = makeToonMat(bodyHex === 0x090b10 ? 0x111827 : bodyHex, gradientMap);
  const stripeMat = makeToonMat(parseColorHex(vehicleSpec?.accentColor, AMBER_HEX), gradientMap);
  const trimMat = makeToonMat(INK_HEX, gradientMap);
  const slateMat = makeToonMat(DARK_TRIM_HEX, gradientMap);
  const chromeMat = makeToonMat(CHROME_HEX, gradientMap);
  const glassMat = makeToonMat(GLASS_TINT_HEX, gradientMap, { transparent: true, opacity: 0.9 });
  const tailGlowMat = makeEmissiveMat(TAILLIGHT_HEX, 0.95, gradientMap);
  const headGlowMat = makeEmissiveMat(HEADLIGHT_HEX, 0.95, gradientMap);

  // Fastback silhouette
  const profile = new THREE.Shape();
  startBodyProfileWithArches(profile, -1.8, 1.78, 0.21, rearAxleX, frontAxleX, archR, wheelR);
  // Aggressive shark-nose front leaning forward at upper lip
  profile.lineTo(1.85, 0.34);
  profile.lineTo(1.83, 0.62);
  profile.lineTo(1.77, 0.72);
  // Long muscular hood
  profile.lineTo(0.66, 0.78);
  // Steeply raked windshield
  profile.lineTo(0.16, 1.18);
  // Sweeping fastback roof straight down to chopped Kamm tail
  profile.lineTo(-0.44, 1.2);
  profile.lineTo(-1.32, 0.87);
  profile.lineTo(-1.77, 0.81);
  // Chopped rear deck & tail panel
  profile.lineTo(-1.82, 0.68);
  profile.lineTo(-1.8, 0.25);
  profile.closePath();

  group.add(createExtrudedShape(profile, bodyW, bodyMat, { bevelThickness: 0.04, bevelSize: 0.025, edgeAngle: 22 }));
  addWheelWells(group, rearAxleX, frontAxleX, wheelR, archR, bodyW, 0.36);

  // Subtle muscular flared fender lips over all 4 wheels
  for (const ax of [rearAxleX, frontAxleX]) {
    for (const side of [-1, 1]) {
      const flare = new THREE.Mesh(
        new THREE.TorusGeometry(archR + 0.015, 0.045, 6, 14, Math.PI),
        bodyMat
      );
      flare.position.set(ax, wheelR, side * (bodyW * 0.5 + 0.01));
      addInkEdges(flare, 36, 0.7);
      group.add(flare);
    }
  }

  // Aggressive lower front splitter + side rocker skirts + rear diffuser
  addBox(group, 0.24, 0.07, bodyW + 0.04, 1.79, 0.19, 0, trimMat, { edgeOpacity: 0.9 });
  addBox(group, 0.22, 0.025, bodyW + 0.05, 1.8, 0.23, 0, stripeMat, { ink: false }); // amber splitter line
  for (const side of [-1, 1]) {
    addBox(group, 1.48, 0.08, 0.07, 0.01, 0.2, side * (bodyW * 0.5 + 0.018), slateMat);
  }
  addBox(group, 0.18, 0.18, 1.32, -1.77, 0.26, 0, trimMat);
  // Dual chrome quad exhaust tips
  for (const ez of [-0.48, -0.34, 0.34, 0.48]) {
    addCyl(group, 0.048, 0.048, 0.14, 10, -1.85, 0.24, ez, chromeMat, { axis: 'x', ink: true });
  }

  // Twin amber/gold racing stripes (#f59e0b) running nose → hood → roof → fastback → tail
  for (const sz of [-0.16, 0.16]) {
    // Nose vertical stripe
    addBox(group, 0.04, 0.24, 0.17, 1.83, 0.59, sz, stripeMat, { ink: false });
    // Hood stripe
    addBox(group, 1.12, 0.024, 0.17, 1.22, 0.768, sz, stripeMat, { rz: 0.05, ink: false });
    // Roof stripe
    addBox(group, 0.62, 0.024, 0.17, -0.14, 1.202, sz, stripeMat, { rz: 0.03, ink: false });
    // Fastback deck stripe (behind rear glass)
    addBox(group, 0.5, 0.024, 0.17, -1.56, 0.855, sz, stripeMat, { rz: -0.13, ink: false });
  }

  // Sculpted hood scoop with dark vent mouth & amber lip
  addBox(group, 0.6, 0.09, 0.5, 1.08, 0.815, 0, bodyMat, { rz: 0.04, edgeAngle: 20 });
  addBox(group, 0.08, 0.06, 0.42, 1.37, 0.81, 0, trimMat, { ink: false });
  addBox(group, 0.09, 0.018, 0.44, 1.37, 0.84, 0, stripeMat, { ink: false });

  // Recessed shark-nose front grille + silver pony emblem bar
  addBox(group, 0.12, 0.24, 0.9, 1.82, 0.51, 0, trimMat);
  addBox(group, 0.06, 0.05, 0.2, 1.875, 0.51, 0, chromeMat, { ink: false }); // center pony bar
  addBox(group, 0.08, 0.11, 0.82, 1.83, 0.29, 0, trimMat); // lower radiator intake

  // Rear ducktail spoiler with ink edges
  addBox(group, 0.22, 0.075, 1.5, -1.78, 0.88, 0, bodyMat, { rz: -0.46, edgeAngle: 20 });
  addBox(group, 0.23, 0.02, 0.17, -1.78, 0.905, -0.16, stripeMat, { rz: -0.46, ink: false });
  addBox(group, 0.23, 0.02, 0.17, -1.78, 0.905, 0.16, stripeMat, { rz: -0.46, ink: false });

  // Front windshield & fastback rear glass with crisp diagonal white cartoon highlights
  addSlopedGlass(group, 0.67, 0.78, 0.16, 1.18, 1.3, glassMat, { facingFront: true, stripeOpacity: 0.76 });
  addSlopedGlass(group, -1.3, 0.87, -0.45, 1.2, 1.26, glassMat, { facingFront: false, stripeOpacity: 0.65 });

  // Side cabin windows + rear quarter louvers (classic Mustang signature)
  for (const side of [-1, 1]) {
    const zW = side * (bodyW * 0.5 + 0.004);
    const flip = side < 0;
    addSideWindow(
      group,
      [
        [0.56, 0.81],
        [0.12, 1.13],
        [-0.42, 1.14],
        [-0.84, 0.84],
      ],
      zW,
      glassMat,
      { flipSide: flip, stripe: true }
    );
    // Louver slats on C-pillar
    for (let lv = 0; lv < 3; lv++) {
      addBox(
        group,
        0.04,
        0.16 - lv * 0.03,
        0.03,
        -0.96 - lv * 0.095,
        0.95 - lv * 0.035,
        side * (bodyW * 0.5 + 0.015),
        slateMat,
        { rz: 0.45, ink: false }
      );
    }
    // Lower side C-scoop vent
    addBox(group, 0.4, 0.16, 0.035, -0.6, 0.48, side * (bodyW * 0.5 + 0.012), slateMat);
  }

  // Aggressive glowing twin headlamps with tri-bar brow
  for (const side of [-1, 1]) {
    const zH = side * 0.58;
    addBox(group, 0.1, 0.16, 0.32, 1.81, 0.56, zH, trimMat);
    addBox(group, 0.08, 0.11, 0.26, 1.85, 0.56, zH, headGlowMat, { ink: false });
    // Iconic tri-bar DRL fins
    for (const dx of [-0.075, 0, 0.075]) {
      addBox(group, 0.03, 0.12, 0.025, 1.87, 0.56, zH + dx, trimMat, { ink: false });
    }
  }

  // Iconic TRIPLE-BAR red sequential taillights inside dark tail panel!
  addBox(group, 0.08, 0.27, 1.44, -1.8, 0.62, 0, trimMat);
  for (const side of [-1, 1]) {
    for (let bar = 0; bar < 3; bar++) {
      const bz = side * (0.39 + bar * 0.135);
      addBox(group, 0.05, 0.19, 0.08, -1.845, 0.62, bz, tailGlowMat, { ink: false });
    }
  }
  // Rear license plate
  addLicensePlate(group, -1.845, 0.43, false, 0xf8fafc, 0x2563eb, gradientMap);

  addSideMirrors(group, 0.46, 0.85, bodyW * 0.5, bodyMat, gradientMap);

  // 4 real spinning/steering 5-spoke silver alloy wheels with red brake calipers!
  const wheels = [];
  addWheelPair(group, wheels, frontAxleX, rearAxleX, 0.72, wheelR, 0.24, wheelR, 0.26, gradientMap, {
    rimStyle: '5spoke',
    rimColor: CHROME_HEX,
    caliperColor: BRAKE_RED_HEX,
    hubColor: AMBER_HEX,
  });

  let headlightGroup = null;
  if (withHeadlights) {
    headlightGroup = createHeadlightCones(1.86, 0.56, [-0.58, 0.58], gradientMap, {
      coneLength: 5.0,
      coneRadius: 0.62,
      opacity: 0.16,
    });
    group.add(headlightGroup);
  }

  return { group, wheels, headlightGroup, halfLength, halfWidth };
}

// ---------------------------------------------------------------------------
// 2. VW EOS CABRIO — Annis steel-blue open-top convertible with cozy interior
// ---------------------------------------------------------------------------
function buildVwEos(vehicleSpec, gradientMap, withHeadlights) {
  const group = new THREE.Group();
  const halfLength = 1.85; // total 3.70
  const halfWidth = 0.85; // total 1.70
  const bodyW = 1.54;
  const frontAxleX = 1.1;
  const rearAxleX = -1.1;
  const wheelR = 0.31;
  const archR = 0.36;

  // Steel-blue metallic convertible body (#64748b / #7c93aa range)
  const rawHex = parseColorHex(vehicleSpec?.bodyColor, 0x728aa3);
  const bodyHex = rawHex === 0x7dd3fc ? 0x6f88a3 : rawHex;
  const bodyMat = makeToonMat(bodyHex, gradientMap);
  const chromeMat = makeToonMat(CHROME_HEX, gradientMap);
  const trimMat = makeToonMat(INK_HEX, gradientMap);
  const interiorMat = makeToonMat(0x1f2937, gradientMap);
  const tanSeatMat = makeToonMat(0xc08250, gradientMap);
  const darkSeatMat = makeToonMat(0x334155, gradientMap);
  const pinkAccentMat = makeToonMat(0xec4899, gradientMap);
  const glassMat = makeToonMat(GLASS_CYAN_HEX, gradientMap, { transparent: true, opacity: 0.68 });
  const tailGlowMat = makeEmissiveMat(TAILLIGHT_HEX, 0.95, gradientMap);
  const headGlowMat = makeEmissiveMat(HEADLIGHT_HEX, 0.92, gradientMap);

  // Lower body shell (NO roof!) with arched wheel cutouts
  const lower = new THREE.Shape();
  startBodyProfileWithArches(lower, -1.8, 1.78, 0.2, rearAxleX, frontAxleX, archR, wheelR);
  lower.lineTo(1.85, 0.38);
  lower.lineTo(1.8, 0.64);
  lower.lineTo(1.56, 0.72);
  lower.lineTo(0.76, 0.76);
  // Open-top beltline sloping slightly back toward the trunk deck
  lower.lineTo(-0.98, 0.78);
  lower.lineTo(-1.74, 0.79);
  lower.lineTo(-1.84, 0.68);
  lower.lineTo(-1.8, 0.26);
  lower.closePath();

  // Outer left/right side walls so the cabin interior tub is genuinely recessed & visible!
  const sideThickness = 0.22;
  for (const side of [-1, 1]) {
    const wall = createExtrudedShape(lower, sideThickness, bodyMat, {
      bevelThickness: 0.025,
      bevelSize: 0.02,
      edgeAngle: 24,
    });
    wall.position.z = side * (bodyW * 0.5 - sideThickness * 0.5);
    group.add(wall);
  }

  // Front engine bay block + hood
  addBox(group, 1.12, 0.52, bodyW - 0.14, 1.24, 0.48, 0, bodyMat, { edgeAngle: 22 });
  // Smooth sloped hood lid
  addBox(group, 0.96, 0.12, bodyW - 0.08, 1.18, 0.71, 0, bodyMat, { rz: -0.06, edgeAngle: 24 });

  // Rear trunk deck + tonneau cover behind cockpit
  addBox(group, 0.88, 0.56, bodyW - 0.12, -1.36, 0.5, 0, bodyMat, { edgeAngle: 22 });
  // Cute subtle pink accent trunk trim line & rear badge
  addBox(group, 0.05, 0.035, 0.84, -1.8, 0.73, 0, pinkAccentMat, { ink: false });
  addCyl(group, 0.065, 0.065, 0.04, 10, -1.81, 0.65, 0, pinkAccentMat, { axis: 'x' });

  // Recessed dark cockpit floor tub
  addBox(group, 1.66, 0.14, bodyW - 0.28, -0.1, 0.26, 0, interiorMat);
  // Subtle yellow towel accent? Keep crisp tan/dark bucket seats per spec
  // Center console + gear shifter
  addBox(group, 1.32, 0.26, 0.26, 0.04, 0.43, 0, interiorMat, { edgeAngle: 26 });
  addBox(group, 0.72, 0.04, 0.2, -0.22, 0.57, 0, tanSeatMat, { ink: false }); // armrest pad
  addCyl(group, 0.025, 0.02, 0.18, 6, 0.28, 0.63, 0, chromeMat); // shifter stalk
  addCyl(group, 0.045, 0.045, 0.06, 8, 0.28, 0.72, 0, pinkAccentMat); // cute pink shift knob

  // Cozy dashboard
  addBox(group, 0.36, 0.36, bodyW - 0.32, 0.6, 0.59, 0, interiorMat, { edgeAngle: 26 });
  addBox(group, 0.12, 0.06, 0.38, 0.52, 0.78, -0.34, darkSeatMat); // instrument binnacle

  // Steering wheel (LHD driver on -Z side!)
  addCyl(group, 0.032, 0.032, 0.24, 6, 0.4, 0.67, -0.34, darkSeatMat, { rz: 1.15 });
  const swRing = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.024, 6, 14), trimMat);
  swRing.position.set(0.32, 0.74, -0.34);
  swRing.rotation.y = Math.PI / 2;
  swRing.rotation.x = -0.38;
  group.add(swRing);

  // Two cozy sculpted tan & dark bucket seats + headrests
  for (const side of [-1, 1]) {
    const sz = side * 0.36;
    // Lower cushion
    addBox(group, 0.46, 0.14, 0.42, -0.1, 0.4, sz, tanSeatMat, { edgeAngle: 26 });
    // Dark side bolsters
    addBox(group, 0.44, 0.17, 0.07, -0.1, 0.42, sz - 0.21, darkSeatMat, { ink: false });
    addBox(group, 0.44, 0.17, 0.07, -0.1, 0.42, sz + 0.21, darkSeatMat, { ink: false });
    // Angled backrest
    addBox(group, 0.14, 0.54, 0.4, -0.32, 0.66, sz, tanSeatMat, { rz: 0.22, edgeAngle: 24 });
    // Headrest
    addBox(group, 0.11, 0.18, 0.24, -0.39, 0.99, sz, darkSeatMat, { rz: 0.18, edgeAngle: 24 });
    // Chrome roll-bar safety hoop behind each seat
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.028, 6, 12, Math.PI), chromeMat);
    hoop.position.set(-0.66, 0.8, sz);
    hoop.rotation.y = Math.PI / 2;
    group.add(hoop);
  }

  // Rear cozy mini-bench cushion
  addBox(group, 0.34, 0.16, 1.12, -0.78, 0.48, 0, tanSeatMat, { edgeAngle: 28 });

  // Tilted open-top windshield frame with bright cyan-blue comic glass & diagonal white highlight stripe
  const wsBottomX = 0.72;
  const wsBottomY = 0.76;
  const wsTopX = 0.24;
  const wsTopY = 1.18;
  addSlopedGlass(group, wsBottomX, wsBottomY, wsTopX, wsTopY, 1.28, glassMat, {
    facingFront: true,
    thickness: 0.036,
    stripeOpacity: 0.82,
  });
  // Left & right A-pillars + chrome-trimmed top header bar
  const wsLen = Math.hypot(wsTopX - wsBottomX, wsTopY - wsBottomY);
  const wsAngle = Math.atan2(-(wsTopX - wsBottomX), wsTopY - wsBottomY);
  for (const side of [-1, 1]) {
    addBox(group, 0.075, wsLen + 0.04, 0.07, (wsBottomX + wsTopX) * 0.5, (wsBottomY + wsTopY) * 0.5, side * 0.67, bodyMat, {
      rz: wsAngle,
      edgeAngle: 24,
    });
  }
  addBox(group, 0.085, 0.06, 1.42, wsTopX, wsTopY, 0, chromeMat, { rz: wsAngle, edgeAngle: 26 });
  // Tiny interior rear-view mirror hanging from header bar
  addBox(group, 0.045, 0.055, 0.18, wsTopX + 0.02, wsTopY - 0.11, 0, trimMat, { ink: false });

  addWheelWells(group, rearAxleX, frontAxleX, wheelR, archR, bodyW, 0.34);

  // Chrome VW-style front grille strip with round chrome emblem
  addBox(group, 0.09, 0.2, 0.88, 1.81, 0.49, 0, trimMat);
  for (const gy of [0.54, 0.44]) {
    addBox(group, 0.05, 0.026, 0.84, 1.855, gy, 0, chromeMat, { ink: false });
  }
  addBox(group, 0.06, 0.09, 1.18, 1.82, 0.31, 0, trimMat); // lower bumper intake
  // Round chrome VW-style ring badge centered on grille
  const badge = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 6, 14), chromeMat);
  badge.rotation.y = Math.PI / 2;
  badge.position.set(1.865, 0.5, 0);
  group.add(badge);
  const badgeCore = new THREE.Mesh(new THREE.CircleGeometry(0.07, 12), trimMat);
  badgeCore.rotation.y = Math.PI / 2;
  badgeCore.position.set(1.86, 0.5, 0);
  group.add(badgeCore);

  // Sleek swept headlamps
  for (const side of [-1, 1]) {
    addBox(group, 0.11, 0.15, 0.32, 1.79, 0.55, side * 0.59, chromeMat);
    addBox(group, 0.07, 0.11, 0.26, 1.835, 0.55, side * 0.59, headGlowMat, { ink: false });
  }

  // Sporty DUAL ROUND red taillights on both sides!
  for (const side of [-1, 1]) {
    for (const tz of [0.46, 0.66]) {
      addCyl(group, 0.092, 0.092, 0.06, 12, -1.82, 0.61, side * tz, trimMat, { axis: 'x' });
      addCyl(group, 0.068, 0.068, 0.07, 12, -1.83, 0.61, side * tz, tailGlowMat, { axis: 'x' });
    }
    // Single sporty chrome exhaust tip pair on rear left/right
    addCyl(group, 0.044, 0.044, 0.12, 10, -1.84, 0.25, side * 0.44, chromeMat, { axis: 'x', ink: true });
  }

  // Pink accent license plates front & rear!
  addLicensePlate(group, 1.855, 0.35, true, 0xfdf2f8, 0xec4899, gradientMap);
  addLicensePlate(group, -1.845, 0.41, false, 0xfdf2f8, 0xec4899, gradientMap);

  addSideMirrors(group, 0.52, 0.82, bodyW * 0.5, bodyMat, gradientMap);

  // 4 sporty silver alloy wheels
  const wheels = [];
  addWheelPair(group, wheels, frontAxleX, rearAxleX, 0.69, wheelR, 0.23, wheelR, 0.23, gradientMap, {
    rimStyle: '5spoke',
    rimColor: CHROME_HEX,
    hubColor: 0xec4899,
    caliperColor: 0xec4899,
  });

  let headlightGroup = null;
  if (withHeadlights) {
    headlightGroup = createHeadlightCones(1.85, 0.55, [-0.59, 0.59], gradientMap, {
      coneLength: 5.0,
      coneRadius: 0.6,
      opacity: 0.16,
    });
    group.add(headlightGroup);
  }

  return { group, wheels, headlightGroup, halfLength, halfWidth };
}

// ---------------------------------------------------------------------------
// 3. SUPERCAR WEDGE — Porsche 911 / Ferrari F40 / Diablo / e-tron GT / Esprit
// ---------------------------------------------------------------------------
function buildSupercar(vehicleId, vehicleSpec, gradientMap, withHeadlights) {
  const group = new THREE.Group();
  const isEv = vehicleId === 'audi_etron_gt_rs';
  const is911 = vehicleId === 'porsche_911';
  const isF40 = vehicleId === 'ferrari_f40';
  const isDiablo = vehicleId === 'lamborghini_diablo';
  const isLotus = vehicleId === 'lotus_esprit_v8';

  const halfLength = 1.9; // total ~3.80
  const halfWidth = 0.89; // total ~1.78
  const bodyW = 1.56;
  const frontAxleX = 1.14;
  const rearAxleX = -1.12;
  const frontR = 0.32;
  const rearR = 0.34;
  const archR = 0.38;

  const bodyHex = parseColorHex(vehicleSpec?.bodyColor, isF40 ? 0xf1f5f9 : isDiablo ? 0xeab308 : 0x3b82c4);
  const accentHex = parseColorHex(vehicleSpec?.accentColor, 0x0f172a);
  const bodyMat = makeToonMat(bodyHex, gradientMap);
  const accentMat = makeToonMat(accentHex, gradientMap);
  const trimMat = makeToonMat(INK_HEX, gradientMap);
  const slateMat = makeToonMat(DARK_TRIM_HEX, gradientMap);
  const chromeMat = makeToonMat(CHROME_HEX, gradientMap);
  const glassMat = makeToonMat(0x0f2942, gradientMap, { transparent: true, opacity: 0.9 });
  const tailGlowMat = makeEmissiveMat(TAILLIGHT_HEX, 0.95, gradientMap);
  const headGlowMat = makeEmissiveMat(HEADLIGHT_HEX, 0.95, gradientMap);

  const profile = new THREE.Shape();
  startBodyProfileWithArches(profile, -1.8, 1.78, 0.17, rearAxleX, frontAxleX, archR, 0.33);
  if (is911) {
    profile.lineTo(1.85, 0.32);
    profile.lineTo(1.8, 0.56);
    profile.lineTo(1.58, 0.67);
    profile.lineTo(0.8, 0.68);
    profile.lineTo(0.26, 1.07);
    profile.lineTo(-0.36, 1.1);
    profile.lineTo(-1.36, 0.78);
    profile.lineTo(-1.8, 0.72);
  } else if (isEv) {
    profile.lineTo(1.85, 0.32);
    profile.lineTo(1.82, 0.54);
    profile.lineTo(1.66, 0.65);
    profile.lineTo(0.72, 0.74);
    profile.lineTo(0.16, 1.1);
    profile.lineTo(-0.54, 1.1);
    profile.lineTo(-1.38, 0.8);
    profile.lineTo(-1.81, 0.75);
  } else {
    // Classic razor-low mid-engine wedge (F40 / Diablo / Lotus / Testarossa)
    profile.lineTo(1.85, 0.25);
    profile.lineTo(1.76, 0.44);
    profile.lineTo(0.88, 0.64);
    profile.lineTo(0.14, 1.04);
    profile.lineTo(-0.44, 1.05);
    profile.lineTo(-1.32, 0.78);
    profile.lineTo(-1.8, 0.76);
  }
  profile.lineTo(-1.83, 0.26);
  profile.closePath();

  group.add(createExtrudedShape(profile, bodyW, bodyMat, { bevelThickness: 0.035, bevelSize: 0.025, edgeAngle: 20 }));
  addWheelWells(group, rearAxleX, frontAxleX, 0.33, archR, bodyW, 0.38);

  // Side accent aero skirts & intake scoops
  for (const side of [-1, 1]) {
    addBox(group, 1.48, 0.075, 0.08, 0.02, 0.18, side * (bodyW * 0.5 + 0.025), accentMat);
    // Side engine air intake scoop
    addBox(group, 0.52, 0.24, 0.055, -0.6, 0.53, side * (bodyW * 0.5 + 0.015), trimMat);
    if (isLotus || isF40) {
      addBox(group, 1.52, 0.04, 0.028, 0.0, 0.52, side * (bodyW * 0.5 + 0.018), accentMat, { ink: false });
    }
  }

  // Aggressive wide rear diffuser with vertical fins
  addBox(group, 0.2, 0.2, bodyW - 0.12, -1.78, 0.24, 0, trimMat);
  for (const fz of [-0.5, -0.25, 0, 0.25, 0.5]) {
    addBox(group, 0.18, 0.16, 0.038, -1.82, 0.21, fz, slateMat, { ink: false });
  }
  // Exhaust tips (omitted for silent EV Audi e-tron GT RS!)
  if (!isEv) {
    const tips = isF40 ? [-0.13, 0, 0.13] : [-0.42, -0.28, 0.28, 0.42];
    for (const tz of tips) {
      addCyl(group, 0.042, 0.042, 0.12, 8, -1.86, 0.27, tz, chromeMat, { axis: 'x', ink: true });
    }
  }

  // Front splitter & aero chin
  addBox(group, 0.22, 0.055, bodyW + 0.05, 1.81, 0.16, 0, trimMat);
  addBox(group, 0.1, 0.16, 1.04, 1.79, 0.29, 0, trimMat);

  // Rear wing (distinct per exotic!)
  if (isEv) {
    // Sleek integrated ducktail lip
    addBox(group, 0.2, 0.055, 1.48, -1.78, 0.81, 0, accentMat, { rz: -0.35 });
  } else {
    const wingH = isF40 ? 1.14 : isDiablo ? 1.07 : is911 ? 0.96 : 0.98;
    const wingW = isF40 || isDiablo ? 1.62 : 1.54;
    const wingX = -1.7;
    const wingMat = is911 ? accentMat : bodyMat;
    addBox(group, 0.3, 0.065, wingW, wingX, wingH, 0, wingMat, { rz: -0.1, edgeAngle: 20 });
    for (const side of [-1, 1]) {
      // Struts / F40 integrated tall endplates
      addBox(group, isF40 ? 0.36 : 0.19, wingH - 0.72, 0.055, wingX, (wingH + 0.72) * 0.5, side * (isF40 ? wingW * 0.48 : 0.44), isF40 ? bodyMat : trimMat);
      if (!isF40) {
        addBox(group, 0.32, 0.18, 0.032, wingX, wingH + 0.02, side * (wingW * 0.5), accentMat);
      }
    }
  }

  // Windshield + rear louvered engine cover glass
  if (isEv) {
    addSlopedGlass(group, 0.72, 0.74, 0.16, 1.1, 1.3, glassMat, { facingFront: true, stripeOpacity: 0.78 });
    addSlopedGlass(group, -1.36, 0.81, -0.54, 1.1, 1.28, glassMat, { facingFront: false, stripeOpacity: 0.6 });
  } else {
    addSlopedGlass(group, 0.87, 0.65, 0.14, 1.04, 1.3, glassMat, { facingFront: true, stripeOpacity: 0.8 });
    // Rear engine bay dark slats/louvers
    for (let lv = 0; lv < 4; lv++) {
      addBox(group, 0.14, 0.035, 1.04, -0.66 - lv * 0.19, 0.95 - lv * 0.045, 0, trimMat, { rz: -0.22 });
    }
  }

  // Side windows
  for (const side of [-1, 1]) {
    addSideWindow(
      group,
      isEv
        ? [
            [0.62, 0.77],
            [0.12, 1.04],
            [-0.52, 1.04],
            [-1.06, 0.82],
          ]
        : [
            [0.68, 0.69],
            [0.1, 0.99],
            [-0.42, 0.99],
            [-0.82, 0.76],
          ],
      side * (bodyW * 0.5 + 0.004),
      glassMat,
      { flipSide: side < 0, stripe: true }
    );
  }

  // Signature headlights
  if (is911) {
    // Classic round Porsche frog-eye headlights
    for (const side of [-1, 1]) {
      addCyl(group, 0.12, 0.12, 0.09, 12, 1.68, 0.61, side * 0.57, chromeMat, { axis: 'x', ink: true });
      addCyl(group, 0.095, 0.095, 0.1, 12, 1.71, 0.61, side * 0.57, headGlowMat, { axis: 'x' });
    }
  } else {
    for (const side of [-1, 1]) {
      addBox(group, 0.18, 0.085, 0.32, 1.73, 0.44, side * 0.56, headGlowMat, { rz: -0.25, ink: false });
      addBox(group, 0.2, 0.11, 0.34, 1.71, 0.44, side * 0.56, trimMat, { rz: -0.25 });
      addBox(group, 0.1, 0.06, 0.28, 1.79, 0.43, side * 0.56, headGlowMat, { ink: false });
    }
  }

  // Signature taillights
  if (isEv) {
    // Continuous glowing EV LED tail lightbar
    addBox(group, 0.06, 0.11, 1.44, -1.82, 0.62, 0, tailGlowMat, { ink: false });
  } else {
    // Recessed dark rear grille + quad round supercar taillights
    addBox(group, 0.07, 0.24, 1.46, -1.81, 0.59, 0, trimMat);
    for (const side of [-1, 1]) {
      for (const tz of [0.42, 0.59]) {
        addCyl(group, 0.072, 0.072, 0.06, 12, -1.845, 0.6, side * tz, tailGlowMat, { axis: 'x' });
      }
    }
  }

  // Optional center racing accent stripe (for Diablo/Lotus/Porsche flair)
  if (!isF40 && !isEv && !isLotus) {
    addBox(group, 0.92, 0.02, 0.22, 1.26, 0.56, 0, accentMat, { rz: 0.21, ink: false });
  }

  addSideMirrors(group, 0.48, 0.74, bodyW * 0.5, bodyMat, gradientMap);
  addLicensePlate(group, -1.845, 0.4, false, 0xf8fafc, 0x2563eb, gradientMap);

  const wheels = [];
  addWheelPair(group, wheels, frontAxleX, rearAxleX, 0.72, frontR, 0.22, rearR, 0.26, gradientMap, {
    rimStyle: isEv ? 'aero' : '5spoke',
    rimColor: isDiablo ? 0xfef08a : CHROME_HEX,
    caliperColor: isF40 ? BRAKE_RED_HEX : isDiablo ? BRAKE_RED_HEX : AMBER_HEX,
    hubColor: accentHex,
  });

  let headlightGroup = null;
  if (withHeadlights) {
    headlightGroup = createHeadlightCones(1.85, 0.45, [-0.56, 0.56], gradientMap, {
      coneLength: 5.0,
      coneRadius: 0.62,
      opacity: 0.16,
    });
    group.add(headlightGroup);
  }

  return { group, wheels, headlightGroup, halfLength, halfWidth };
}

// ---------------------------------------------------------------------------
// 4. GO-KART — Open tubular frame racing kart with fat slicks & side pods
// ---------------------------------------------------------------------------
function buildGoKart(vehicleSpec, gradientMap, withHeadlights) {
  const group = new THREE.Group();
  const halfLength = 1.32; // compact open racing kart ~2.64 units
  const halfWidth = 0.78; // wide slick stance ~1.56 units
  const frontAxleX = 0.82;
  const rearAxleX = -0.82;
  const frontR = 0.22;
  const rearR = 0.27;

  const bodyHex = parseColorHex(vehicleSpec?.bodyColor, 0xf97316);
  const accentHex = parseColorHex(vehicleSpec?.accentColor, 0x111827);
  const bodyMat = makeToonMat(bodyHex, gradientMap);
  const accentMat = makeToonMat(accentHex, gradientMap);
  const frameMat = makeToonMat(0x334155, gradientMap);
  const metalMat = makeToonMat(0x94a3b8, gradientMap);
  const chromeMat = makeToonMat(CHROME_HEX, gradientMap);
  const redMat = makeEmissiveMat(BRAKE_RED_HEX, 0.85, gradientMap);
  const headMat = makeEmissiveMat(HEADLIGHT_HEX, 0.92, gradientMap);

  // Open floor pan & tubular steel side rails
  addBox(group, 1.88, 0.08, 0.76, -0.02, 0.17, 0, frameMat);
  for (const side of [-1, 1]) {
    addCyl(group, 0.038, 0.038, 1.85, 8, -0.02, 0.22, side * 0.4, metalMat, { axis: 'x', ink: true });
  }
  // Rear axle shaft
  addCyl(group, 0.035, 0.035, 1.48, 8, rearAxleX, rearR, 0, chromeMat, { axis: 'z' });
  // Front axle tie-rod bar
  addCyl(group, 0.03, 0.03, 1.34, 8, frontAxleX, frontR, 0, chromeMat, { axis: 'z' });

  // Sculpted side pods (classic racing kart silhouette!)
  for (const side of [-1, 1]) {
    addBox(group, 1.12, 0.24, 0.26, -0.04, 0.27, side * 0.56, bodyMat, { edgeAngle: 22 });
    addBox(group, 0.74, 0.055, 0.28, -0.04, 0.34, side * 0.57, accentMat, { ink: false });
  }

  // Front nose fairing & wrap-around racing bumper
  const nose = new THREE.Shape();
  nose.moveTo(0.32, 0.2);
  nose.lineTo(1.24, 0.2);
  nose.lineTo(1.28, 0.34);
  nose.lineTo(0.84, 0.46);
  nose.lineTo(0.36, 0.58);
  nose.lineTo(0.28, 0.42);
  nose.closePath();
  group.add(createExtrudedShape(nose, 0.62, bodyMat, { bevelThickness: 0.03, bevelSize: 0.02, edgeAngle: 22 }));
  // White racing number badge on nose
  addBox(group, 0.26, 0.025, 0.28, 0.78, 0.505, 0, chromeMat, { rz: -0.24, ink: false });
  // Front rubberized hoop bumper
  addBox(group, 0.14, 0.11, 1.24, 1.25, 0.23, 0, accentMat);
  // Rear bumper guard
  addBox(group, 0.12, 0.14, 1.36, -1.24, 0.27, 0, accentMat);

  // Driver bucket seat
  addBox(group, 0.42, 0.12, 0.46, -0.14, 0.26, 0, accentMat);
  addBox(group, 0.12, 0.52, 0.46, -0.34, 0.5, 0, accentMat, { rz: 0.28 });
  for (const side of [-1, 1]) {
    addBox(group, 0.36, 0.26, 0.07, -0.18, 0.39, side * 0.24, bodyMat);
  }

  // Tall sturdy roll hoop behind driver seat!
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.042, 8, 16, Math.PI), metalMat);
  hoop.position.set(-0.46, 0.7, 0);
  hoop.rotation.y = Math.PI / 2;
  addInkEdges(hoop, 34, 0.85);
  group.add(hoop);
  for (const side of [-1, 1]) {
    addCyl(group, 0.042, 0.042, 0.54, 8, -0.46, 0.44, side * 0.32, metalMat, { ink: true });
    // Diagonal rear braces
    addCyl(group, 0.032, 0.032, 0.68, 6, -0.72, 0.52, side * 0.28, metalMat, { rz: 0.68 });
  }

  // Steering column + racing steering wheel
  addCyl(group, 0.028, 0.028, 0.52, 6, 0.34, 0.52, 0, metalMat, { rz: 0.78 });
  const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.026, 6, 12), accentMat);
  steerWheel.position.set(0.16, 0.7, 0);
  steerWheel.rotation.y = Math.PI / 2;
  steerWheel.rotation.x = -0.68;
  group.add(steerWheel);

  // Exposed rear-right finned engine block + chrome exhaust + red intake pod
  addBox(group, 0.38, 0.32, 0.32, -0.7, 0.38, 0.32, metalMat);
  addBox(group, 0.4, 0.04, 0.34, -0.7, 0.44, 0.32, frameMat, { ink: false });
  addBox(group, 0.4, 0.04, 0.34, -0.7, 0.36, 0.32, frameMat, { ink: false });
  addCyl(group, 0.065, 0.055, 0.14, 10, -0.58, 0.56, 0.32, redMat); // air filter pod
  addCyl(group, 0.042, 0.042, 0.48, 8, -0.96, 0.44, 0.26, chromeMat, { axis: 'x', rz: 0.2, ink: true }); // exhaust pipe

  // Tiny nose headlamps & rear rain light
  for (const side of [-1, 1]) {
    addCyl(group, 0.065, 0.065, 0.06, 10, 1.24, 0.38, side * 0.22, headMat, { axis: 'x' });
  }
  addBox(group, 0.06, 0.1, 0.18, -1.3, 0.31, 0, redMat, { ink: false });

  // 4 exposed fat slick racing tires!
  const wheels = [];
  addWheelPair(group, wheels, frontAxleX, rearAxleX, 0.64, frontR, 0.2, rearR, 0.28, gradientMap, {
    rimStyle: 'slick',
    rimColor: 0xfacc15,
    rimRatio: 0.52,
    brakeCaliper: false,
    hubColor: accentHex,
  });

  let headlightGroup = null;
  if (withHeadlights) {
    headlightGroup = createHeadlightCones(1.26, 0.38, [-0.22, 0.22], gradientMap, {
      coneLength: 4.5,
      coneRadius: 0.52,
      opacity: 0.16,
    });
    group.add(headlightGroup);
  }

  return { group, wheels, headlightGroup, halfLength, halfWidth };
}

// ---------------------------------------------------------------------------
// 5. FAHRRAD — Cute stylized Pop-Art bicycle with basket & 2 spoked wheels
// ---------------------------------------------------------------------------
function addBikeTube(parent, p1, p2, radius, mat) {
  const v1 = new THREE.Vector3(p1[0], p1[1], p1[2]);
  const v2 = new THREE.Vector3(p2[0], p2[1], p2[2]);
  const dir = new THREE.Vector3().subVectors(v2, v1);
  const len = dir.length();
  if (len < 0.001) return null;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 8), mat);
  mesh.position.copy(v1).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  addInkEdges(mesh, 38, 0.65);
  parent.add(mesh);
  return mesh;
}

function createSpokedBikeWheel(x, radius, front, gradientMap, rimHex = CHROME_HEX) {
  const pivot = new THREE.Group();
  pivot.position.set(x, radius, 0);
  const spin = new THREE.Group();
  pivot.add(spin);

  const tireMat = makeToonMat(TIRE_HEX, gradientMap);
  const rimMat = makeToonMat(rimHex, gradientMap);
  const spokeMat = makeToonMat(0xdbeafe, gradientMap);

  const tire = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.042, 0.042, 8, 24), tireMat);
  tire.castShadow = true;
  addInkEdges(tire, 40, 0.7);
  spin.add(tire);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.08, 0.018, 6, 20), rimMat);
  spin.add(rim);

  // 8 crisp radiating metal spokes in X-Y plane so rotation.z spins cleanly
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.BoxGeometry((radius - 0.08) * 1.92, 0.012, 0.012), spokeMat);
    sp.rotation.z = ang;
    spin.add(sp);
  }

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.14, 10).rotateX(Math.PI / 2),
    rimMat
  );
  spin.add(hub);

  return { pivot, spin, front };
}

function buildFahrrad(vehicleSpec, gradientMap, withHeadlights) {
  const group = new THREE.Group();
  const halfLength = 1.05; // compact bike ~2.10
  const halfWidth = 0.39; // handlebar width ~0.78
  const wheelR = 0.36;
  const frontX = 0.66;
  const rearX = -0.66;

  const frameMat = makeToonMat(parseColorHex(vehicleSpec?.bodyColor, 0x0f766e), gradientMap);
  const basketMat = makeToonMat(parseColorHex(vehicleSpec?.accentColor, AMBER_HEX), gradientMap);
  const chromeMat = makeToonMat(CHROME_HEX, gradientMap);
  const leatherMat = makeToonMat(0x92400e, gradientMap);
  const redMat = makeEmissiveMat(TAILLIGHT_HEX, 0.9, gradientMap);
  const headMat = makeEmissiveMat(HEADLIGHT_HEX, 0.95, gradientMap);

  const bb = [-0.1, 0.34, 0]; // bottom bracket
  const seatCluster = [-0.26, 0.78, 0];
  const headBottom = [0.44, 0.72, 0];
  const headTop = [0.39, 0.88, 0];

  // Classic stylish frame tubes
  addBikeTube(group, bb, seatCluster, 0.032, frameMat); // seat tube
  addBikeTube(group, bb, headBottom, 0.034, frameMat); // down tube
  addBikeTube(group, seatCluster, headTop, 0.03, frameMat); // top tube
  addBikeTube(group, headBottom, headTop, 0.036, frameMat); // head tube
  for (const side of [-1, 1]) {
    addBikeTube(group, bb, [rearX, wheelR, side * 0.07], 0.02, frameMat); // chain stay
    addBikeTube(group, seatCluster, [rearX, wheelR, side * 0.07], 0.018, frameMat); // seat stay
    addBikeTube(group, headBottom, [frontX, wheelR, side * 0.07], 0.022, frameMat); // front fork
  }

  // Painted curved fenders over rear & front wheels
  for (const fx of [rearX, frontX]) {
    const fender = new THREE.Mesh(
      new THREE.TorusGeometry(wheelR + 0.025, 0.034, 6, 14, Math.PI * 0.82),
      frameMat
    );
    fender.position.set(fx, wheelR, 0);
    fender.rotation.z = Math.PI * 0.09;
    addInkEdges(fender, 36, 0.72);
    group.add(fender);
  }

  // Seat post + cute tan leather saddle
  addBikeTube(group, seatCluster, [-0.3, 0.94, 0], 0.022, chromeMat);
  addBox(group, 0.28, 0.07, 0.16, -0.32, 0.96, 0, leatherMat, { edgeAngle: 26 });

  // Stem & curved city handlebars with tan rubber grips + little bell
  addBikeTube(group, headTop, [0.35, 1.07, 0], 0.022, chromeMat);
  addBikeTube(group, [0.35, 1.07, -0.32], [0.35, 1.07, 0.32], 0.022, chromeMat);
  for (const side of [-1, 1]) {
    addBikeTube(group, [0.35, 1.07, side * 0.32], [0.22, 1.06, side * 0.36], 0.022, chromeMat);
    addCyl(group, 0.034, 0.034, 0.14, 8, 0.2, 1.06, side * 0.36, leatherMat, { axis: 'x' });
  }
  addCyl(group, 0.04, 0.04, 0.03, 10, 0.35, 1.11, -0.18, basketMat); // cute brass bell

  // Cute front basket mounted ahead of head tube!
  const bx = 0.62;
  const by = 0.88;
  addBox(group, 0.26, 0.22, 0.34, bx, by, 0, basketMat, { edgeAngle: 22 });
  // Open dark interior illusion on basket top
  addBox(group, 0.2, 0.04, 0.28, bx, by + 0.105, 0, makeToonMat(0x78350f, gradientMap), { ink: false });
  // Cute colorful comic parcel / tote peeking out
  addBox(group, 0.14, 0.13, 0.16, bx - 0.01, by + 0.14, 0.03, makeToonMat(0xf472b6, gradientMap), { rz: 0.14 });
  // Basket support strut
  addBikeTube(group, headBottom, [bx - 0.08, by - 0.1, 0], 0.014, chromeMat);

  // Rear luggage rack + cute red taillight
  addBox(group, 0.42, 0.035, 0.18, -0.68, 0.78, 0, chromeMat);
  addBox(group, 0.05, 0.07, 0.09, -0.9, 0.78, 0, redMat, { ink: false });

  // Crankset / chainring + tiny pedals
  addCyl(group, 0.11, 0.11, 0.025, 12, bb[0], bb[1], 0.08, chromeMat, { axis: 'z', ink: true });
  addBikeTube(group, [bb[0], bb[1], 0.09], [bb[0] + 0.12, bb[1] - 0.12, 0.11], 0.014, chromeMat);
  addBox(group, 0.09, 0.03, 0.08, bb[0] + 0.12, bb[1] - 0.12, 0.15, makeToonMat(TIRE_HEX, gradientMap));

  // Round retro chrome front lamp on basket front
  addCyl(group, 0.06, 0.045, 0.1, 10, 0.78, 0.85, 0, chromeMat, { axis: 'x', ink: true });
  addCyl(group, 0.05, 0.05, 0.03, 10, 0.835, 0.85, 0, headMat, { axis: 'x' });

  // 2 spoked wheels
  const wheels = [
    createSpokedBikeWheel(frontX, wheelR, true, gradientMap),
    createSpokedBikeWheel(rearX, wheelR, false, gradientMap),
  ];
  for (const w of wheels) group.add(w.pivot);

  let headlightGroup = null;
  if (withHeadlights) {
    headlightGroup = createHeadlightCones(0.84, 0.85, [0], gradientMap, {
      coneLength: 4.5,
      coneRadius: 0.52,
      opacity: 0.15,
    });
    group.add(headlightGroup);
  }

  return { group, wheels, headlightGroup, halfLength, halfWidth };
}

// ---------------------------------------------------------------------------
// 6. POLICE — Navy/white Bavarian Polizei sedan with blue/red flashing lightbar
// ---------------------------------------------------------------------------
function buildPoliceCar(vehicleSpec, gradientMap, withHeadlights) {
  const res = buildCompactCarBase('sedan', {
    bodyColor: 0x0f2c59, // Polizei deep Bavarian navy
    accentColor: 0xfacc15, // reflective yellow pinstripe
  }, gradientMap, withHeadlights, {
    roofHeight: 1.24,
    withLightbar: true,
    policeLivery: true,
  });

  // Push bar on front bumper for unmistakable patrol car silhouette
  const pushMat = makeToonMat(INK_HEX, gradientMap);
  addBox(res.group, 0.1, 0.32, 0.055, 1.83, 0.41, -0.3, pushMat);
  addBox(res.group, 0.1, 0.32, 0.055, 1.83, 0.41, 0.3, pushMat);
  addBox(res.group, 0.07, 0.055, 0.68, 1.87, 0.51, 0, pushMat);
  addBox(res.group, 0.07, 0.055, 0.68, 1.87, 0.31, 0, pushMat);

  void vehicleSpec;
  return res;
}

// ---------------------------------------------------------------------------
// 7. COMPACT CAR BASE — Hatchback / Roadster / Muscle / Sedan fallback
// ---------------------------------------------------------------------------
function buildCompactCarBase(style, vehicleSpec, gradientMap, withHeadlights, extra = {}) {
  const group = new THREE.Group();
  const isHatch = style === 'hatchback';
  const isRoadster = style === 'roadster';
  const isMuscle = style === 'muscle';
  const isPolice = Boolean(extra.policeLivery);

  const halfLength = isHatch ? 1.78 : isRoadster ? 1.8 : isMuscle ? 1.86 : 1.8;
  const halfWidth = isMuscle ? 0.87 : 0.85;
  const bodyW = isMuscle ? 1.56 : 1.52;
  const frontAxleX = isHatch ? 1.06 : 1.1;
  const rearAxleX = isHatch ? -1.08 : -1.1;
  const wheelR = isMuscle ? 0.34 : 0.31;
  const archR = wheelR + 0.05;

  const bodyHex = parseColorHex(vehicleSpec?.bodyColor, 0x3b82f6);
  const accentHex = parseColorHex(vehicleSpec?.accentColor, 0x1e293b);
  const bodyMat = makeToonMat(bodyHex, gradientMap);
  const accentMat = makeToonMat(accentHex, gradientMap);
  const chromeMat = makeToonMat(CHROME_HEX, gradientMap);
  const trimMat = makeToonMat(INK_HEX, gradientMap);
  const glassMat = makeToonMat(GLASS_CYAN_HEX, gradientMap, { transparent: true, opacity: 0.82 });
  const tailGlowMat = makeEmissiveMat(TAILLIGHT_HEX, 0.92, gradientMap);
  const headGlowMat = makeEmissiveMat(HEADLIGHT_HEX, 0.94, gradientMap);
  const amberMat = makeEmissiveMat(AMBER_HEX, 0.85, gradientMap);

  const profile = new THREE.Shape();
  startBodyProfileWithArches(profile, -halfLength + 0.06, halfLength - 0.06, 0.2, rearAxleX, frontAxleX, archR, wheelR);
  profile.lineTo(halfLength - 0.02, 0.34);
  profile.lineTo(halfLength - 0.04, 0.64);
  profile.lineTo(halfLength - 0.14, 0.72);

  if (isRoadster) {
    profile.lineTo(0.68, 0.76);
    profile.lineTo(-1.0, 0.77);
    profile.lineTo(-halfLength + 0.12, 0.75);
  } else if (isHatch) {
    profile.lineTo(0.7, 0.76);
    profile.lineTo(0.18, 1.24);
    profile.lineTo(-1.1, 1.25);
    profile.lineTo(-1.62, 0.82);
    profile.lineTo(-halfLength + 0.06, 0.72);
  } else if (isMuscle) {
    profile.lineTo(0.6, 0.79);
    profile.lineTo(0.14, 1.22);
    profile.lineTo(-0.66, 1.22);
    profile.lineTo(-1.22, 0.86);
    profile.lineTo(-halfLength + 0.08, 0.84);
  } else {
    // Classic clean compact sedan (bmw_e36, jaguar_xe, police, traffic)
    profile.lineTo(0.72, 0.76);
    profile.lineTo(0.2, 1.21);
    profile.lineTo(-0.72, 1.21);
    profile.lineTo(-1.24, 0.82);
    profile.lineTo(-halfLength + 0.08, 0.77);
  }
  profile.lineTo(-halfLength + 0.02, 0.26);
  profile.closePath();

  group.add(createExtrudedShape(profile, bodyW, bodyMat, { bevelThickness: 0.035, bevelSize: 0.025, edgeAngle: 22 }));
  addWheelWells(group, rearAxleX, frontAxleX, wheelR, archR, bodyW, 0.34);

  // Chrome bumpers front & rear (signature crisp comic retro look!)
  const bumperMat = isPolice || isMuscle ? trimMat : chromeMat;
  addBox(group, 0.15, 0.16, bodyW + 0.05, halfLength - 0.03, 0.3, 0, bumperMat);
  addBox(group, 0.15, 0.16, bodyW + 0.05, -halfLength + 0.03, 0.3, 0, bumperMat);

  // Side accent trim stripe / Polizei white doors!
  if (isPolice) {
    const whiteMat = makeToonMat(0xf8fafc, gradientMap);
    for (const side of [-1, 1]) {
      // Crisp white Bavarian Polizei door panels
      addBox(group, 1.34, 0.44, 0.035, -0.02, 0.51, side * (bodyW * 0.5 + 0.014), whiteMat, { edgeAngle: 28 });
      // Neon-yellow reflective waist stripe
      addBox(group, 2.22, 0.06, 0.042, 0.0, 0.61, side * (bodyW * 0.5 + 0.018), accentMat, { ink: false });
      // Door handle accent
      addBox(group, 0.15, 0.03, 0.04, -0.25, 0.68, side * (bodyW * 0.5 + 0.024), trimMat, { ink: false });
    }
    // White hood center patch
    addBox(group, 0.74, 0.025, 0.9, 1.2, 0.75, 0, whiteMat, { rz: -0.04, ink: false });
    // White trunk lid top
    addBox(group, 0.4, 0.025, 1.04, -1.48, 0.805, 0, whiteMat, { rz: -0.08, ink: false });
  } else {
    for (const side of [-1, 1]) {
      addBox(group, 1.46, 0.055, 0.03, 0, 0.52, side * (bodyW * 0.5 + 0.012), accentMat, { ink: false });
    }
  }

  // Cabin glass & roof/interior details
  if (isRoadster) {
    // Open-top Mazda MX-5 style cockpit
    addBox(group, 1.3, 0.18, 1.18, -0.2, 0.71, 0, makeToonMat(0x1f2937, gradientMap));
    for (const side of [-1, 1]) {
      addBox(group, 0.14, 0.3, 0.36, -0.44, 0.88, side * 0.32, makeToonMat(0x111827, gradientMap), { rz: 0.22 });
    }
    addSlopedGlass(group, 0.66, 0.76, 0.24, 1.13, 1.26, glassMat, { facingFront: true, stripeOpacity: 0.78 });
    addBox(group, 0.07, 0.055, 1.36, 0.24, 1.13, 0, bodyMat);
  } else {
    const wsTopX = isHatch ? 0.18 : isMuscle ? 0.14 : 0.2;
    const wsTopY = isHatch ? 1.24 : isMuscle ? 1.22 : 1.21;
    addSlopedGlass(group, 0.7, 0.76, wsTopX, wsTopY, bodyW - 0.22, glassMat, { facingFront: true, stripeOpacity: 0.78 });

    if (isHatch) {
      addSlopedGlass(group, -1.61, 0.82, -1.1, 1.25, bodyW - 0.24, glassMat, { facingFront: false, stripeOpacity: 0.66 });
    } else if (isMuscle) {
      addSlopedGlass(group, -1.21, 0.86, -0.66, 1.22, bodyW - 0.24, glassMat, { facingFront: false, stripeOpacity: 0.62 });
    } else {
      addSlopedGlass(group, -1.23, 0.82, -0.72, 1.21, bodyW - 0.24, glassMat, { facingFront: false, stripeOpacity: 0.64 });
    }

    for (const side of [-1, 1]) {
      const zW = side * (bodyW * 0.5 + 0.005);
      addSideWindow(
        group,
        isHatch
          ? [
              [0.56, 0.81],
              [0.14, 1.17],
              [-1.06, 1.18],
              [-1.4, 0.85],
            ]
          : isMuscle
            ? [
                [0.48, 0.83],
                [0.12, 1.16],
                [-0.64, 1.16],
                [-1.0, 0.88],
              ]
            : [
                [0.56, 0.81],
                [0.16, 1.15],
                [-0.7, 1.15],
                [-1.08, 0.85],
              ],
        zW,
        glassMat,
        { flipSide: side < 0, stripe: true }
      );
      // B-pillar divider line
      addBox(group, 0.07, 0.35, 0.03, -0.25, 0.99, side * (bodyW * 0.5 + 0.008), trimMat, { ink: false });
    }
  }

  // Muscle hood stripe & spoiler
  if (isMuscle) {
    addBox(group, 0.88, 0.025, 0.4, 1.18, 0.77, 0, accentMat, { rz: -0.04, ink: false });
    addBox(group, 0.2, 0.06, 1.48, -1.72, 0.88, 0, accentMat, { rz: -0.28 });
  }

  // Iconic Polizei blue/red roof lightbar!
  if (extra.withLightbar) {
    const barY = 1.255;
    const barX = -0.24;
    // Black mounting feet & chrome center housing
    addBox(group, 0.22, 0.05, 1.0, barX, barY - 0.03, 0, trimMat);
    addBox(group, 0.2, 0.085, 0.2, barX, barY + 0.02, 0, chromeMat);
    const blueGlowMat = makeEmissiveMat(0x2563eb, 1.25, gradientMap);
    const redGlowMat = makeEmissiveMat(0xef4444, 1.25, gradientMap);
    const blueDome = addBox(group, 0.22, 0.1, 0.4, barX, barY + 0.03, -0.31, blueGlowMat);
    const redDome = addBox(group, 0.22, 0.1, 0.4, barX, barY + 0.03, 0.31, redGlowMat);
    // Compact soft lightbar halo blooms
    const blueHalo = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.34, depthWrite: false })
    );
    blueHalo.scale.set(1.3, 0.65, 2.0);
    blueHalo.position.set(barX, barY + 0.03, -0.31);
    const redHalo = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.34, depthWrite: false })
    );
    redHalo.scale.set(1.3, 0.65, 2.0);
    redHalo.position.set(barX, barY + 0.03, 0.31);
    group.add(blueHalo, redHalo);
    group.userData.policeLightbar = { blue: blueDome, red: redDome, blueHalo, redHalo };
  }

  // Front grille + headlights + amber corner indicators
  addBox(group, 0.09, 0.2, 0.72, halfLength - 0.02, 0.52, 0, trimMat);
  addBox(group, 0.05, 0.03, 0.68, halfLength + 0.025, 0.52, 0, chromeMat, { ink: false });
  for (const side of [-1, 1]) {
    addBox(group, 0.09, 0.15, 0.24, halfLength - 0.01, 0.54, side * 0.52, headGlowMat, { ink: false });
    addBox(group, 0.07, 0.13, 0.075, halfLength - 0.02, 0.54, side * 0.68, amberMat, { ink: false });
    // Rear taillights + amber corner
    addBox(group, 0.08, 0.17, 0.28, -halfLength + 0.01, 0.56, side * 0.52, tailGlowMat, { ink: false });
    addBox(group, 0.07, 0.15, 0.09, -halfLength + 0.015, 0.56, side * 0.7, amberMat, { ink: false });
  }
  addCyl(group, 0.04, 0.04, 0.12, 8, -halfLength - 0.02, 0.24, 0.38, chromeMat, { axis: 'x', ink: true });

  addLicensePlate(group, halfLength + 0.04, 0.31, true, 0xf8fafc, 0x2563eb, gradientMap);
  addLicensePlate(group, -halfLength - 0.03, 0.44, false, 0xf8fafc, 0x2563eb, gradientMap);

  addSideMirrors(group, 0.5, 0.82, bodyW * 0.5, bodyMat, gradientMap);

  const wheels = [];
  addWheelPair(group, wheels, frontAxleX, rearAxleX, bodyW * 0.46, wheelR, 0.21, wheelR, isMuscle ? 0.25 : 0.21, gradientMap, {
    rimStyle: '5spoke',
    rimColor: CHROME_HEX,
    caliperColor: isPolice ? 0x2563eb : isMuscle ? BRAKE_RED_HEX : 0x64748b,
  });

  let headlightGroup = null;
  if (withHeadlights) {
    headlightGroup = createHeadlightCones(halfLength, 0.54, [-0.56, 0.56], gradientMap, {
      coneLength: 5.0,
      coneRadius: 0.62,
      opacity: 0.16,
    });
    group.add(headlightGroup);
  }

  return { group, wheels, headlightGroup, halfLength, halfWidth };
}

/**
 * Factory for hand-crafted cartoon Pop-Art cel-shaded 3D vehicles.
 *
 * @param {string} vehicleId
 * @param {object} vehicleSpec - e.g. { bodyColor, accentColor }
 * @param {THREE.Texture|null} gradientMap - Shared toon gradient ramp texture
 * @param {object} [opts]
 * @param {boolean} [opts.withHeadlights=true]
 * @returns {{ group: THREE.Group, wheels: Array<{ pivot: THREE.Group, spin: THREE.Group, front: boolean }>, headlightGroup: THREE.Group|null, halfLength: number, halfWidth: number }}
 */
export function createPopArtCar3D(vehicleId, vehicleSpec, gradientMap, opts = { withHeadlights: true }) {
  const id = String(vehicleId || '').toLowerCase();
  const spec = vehicleSpec || {};
  const withHeadlights = opts?.withHeadlights !== false;

  if (id === 'ford_mustang') {
    return buildFordMustang(spec, gradientMap, withHeadlights);
  }
  if (id === 'vw_eos') {
    return buildVwEos(spec, gradientMap, withHeadlights);
  }
  if (SUPERCAR_IDS.has(id)) {
    return buildSupercar(id, spec, gradientMap, withHeadlights);
  }
  if (id === 'go_kart') {
    return buildGoKart(spec, gradientMap, withHeadlights);
  }
  if (id === 'fahrrad') {
    return buildFahrrad(spec, gradientMap, withHeadlights);
  }
  if (POLICE_IDS.has(id) || id.includes('police') || id.includes('polizei')) {
    return buildPoliceCar(spec, gradientMap, withHeadlights);
  }
  if (HATCHBACK_IDS.has(id)) {
    return buildCompactCarBase('hatchback', spec, gradientMap, withHeadlights);
  }
  if (ROADSTER_IDS.has(id)) {
    return buildCompactCarBase('roadster', spec, gradientMap, withHeadlights);
  }
  if (MUSCLE_IDS.has(id)) {
    return buildCompactCarBase('muscle', spec, gradientMap, withHeadlights);
  }
  return buildCompactCarBase('sedan', spec, gradientMap, withHeadlights);
}
