// Project Love Fighter v3.7.0 — Palworld Stylized-PBR Parks, Coast, SDF Water, Quays & Living Nature
// Renders:
//  - 4K multi-blended Palworld terrain canvas (4096×2560) with sun-baked loam splats, tree dapples & PBR micro bumpMap
//  - 380×240 Polygon SDF shoreline DataTexture + 100% dot-free 3-octave FBM water shader with animated organic surf
//  - Watertight outward-wound 3D stone quays (Uferkais) & sloped sand/gravel/grass embankments (Uferböschungen)
//  - Dense wind-swaying 7-blade 3D grass carpets (4,500 instances) & 3-stem multi-petal wildflowers (900 instances)
//  - Quaternius 3D trees + soft ground AO discs, nature props (bushes, flower clumps, rocks & sea-stack clusters),
//    4 gentle bobbing harbor yachts, wood_planks PBR piers & ALL blueprint.streetFurniture (lamps, benches, fountains, parasols)

import * as THREE from 'three';
import {
  applyPalworldStyle,
  createSoftGroundAoDisc,
  getPalworldSurfaceMaps,
} from './palworldMaterials.js';
import {
  distanceToPolygonEdge,
  obbContainsPoint,
  pointInPolygon,
  projectPointToPolyline,
} from '../spline/splineMath.js';

const TILE = 10;
const WORLD_UNITS_W = 38;
const WORLD_UNITS_H = 24;
const WORLD_W = 380;
const WORLD_H = 240;

function ptXY(p) {
  return Array.isArray(p) ? { x: p[0], y: p[1] } : { x: p.x, y: p.y };
}

function getPolyPts(poly) {
  const pts = poly?.points || poly;
  return Array.isArray(pts) ? pts : [];
}

function computePolyBounds(poly) {
  const pts = getPolyPts(poly);
  if (poly && Number.isFinite(poly.minX) && Number.isFinite(poly.maxX)) {
    return { minX: poly.minX, maxX: poly.maxX, minY: poly.minY, maxY: poly.maxY };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const q = ptXY(pts[i]);
    if (q.x < minX) minX = q.x;
    if (q.x > maxX) maxX = q.x;
    if (q.y < minY) minY = q.y;
    if (q.y > maxY) maxY = q.y;
  }
  return { minX, maxX, minY, maxY };
}

function pointInPolyFast(x, y, poly, bounds, pad = 0) {
  if (!poly) return false;
  if (bounds && (x < bounds.minX - pad || x > bounds.maxX + pad || y < bounds.minY - pad || y > bounds.maxY + pad)) {
    return false;
  }
  return pointInPolygon(x, y, poly);
}

function tracePolyPath(ctx, rawPts, scaleX, scaleY) {
  const pts = getPolyPts(rawPts);
  if (pts.length < 3) return false;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const q = ptXY(pts[i]);
    if (i === 0) ctx.moveTo(q.x * scaleX, q.y * scaleY);
    else ctx.lineTo(q.x * scaleX, q.y * scaleY);
  }
  ctx.closePath();
  return true;
}

function strokePolyPath(ctx, rawPts, scaleX, scaleY, lineWidth, strokeStyle) {
  if (!tracePolyPath(ctx, rawPts, scaleX, scaleY)) return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = strokeStyle;
  ctx.stroke();
  ctx.restore();
}

function makeRng(seedInit = 0x7331a5b9) {
  let s = seedInit >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function splatRadial(ctx, cx, cy, rx, ry, angle, rgb, alpha, midStop = 0.52) {
  if (rx <= 0.5 || ry <= 0.5 || alpha <= 0) return;
  ctx.save();
  ctx.translate(cx, cy);
  if (angle) ctx.rotate(angle);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, rx * 0.06, 0, 0, rx);
  g.addColorStop(0, `rgba(${rgb}, ${alpha.toFixed(3)})`);
  g.addColorStop(midStop, `rgba(${rgb}, ${(alpha * 0.52).toFixed(3)})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 1. 4K Multi-Blended Palworld Terrain + Tiling Micro Bump Map
// ---------------------------------------------------------------------------
function buildPalworldGroundCanvas(bp) {
  const cw = 4096;
  const ch = 2560;
  const sx = cw / (bp.width || WORLD_UNITS_W);
  const sy = ch / (bp.height || WORLD_UNITS_H);
  const rand = makeRng(0x37010926);

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');

  // Rich painterly Palworld grass base (#67b848)
  ctx.fillStyle = '#67b848';
  ctx.fillRect(0, 0, cw, ch);

  // Broad regional biome shifts: sunlit golden-chartreuse meadows & deep Bavarian forest floor
  splatRadial(ctx, 4.4 * sx, 3.0 * sy, 7.6 * sx, 5.2 * sy, -0.25, '139,207,86', 0.42, 0.48); // Heidelberg sunny meadow
  splatRadial(ctx, 13.5 * sx, 6.2 * sy, 8.8 * sx, 6.0 * sy, 0.1, '139,207,86', 0.28, 0.5); // Central sunlit meadow
  splatRadial(ctx, 8.8 * sx, 11.4 * sy, 6.5 * sx, 4.6 * sy, 0.2, '139,207,86', 0.34, 0.5); // Theresienwiese glow
  splatRadial(ctx, 16.5 * sx, 12.6 * sy, 6.4 * sx, 3.8 * sy, -0.1, '74,148,60', 0.26, 0.55); // Cool south-central clover
  splatRadial(ctx, 32.8 * sx, 5.8 * sy, 8.6 * sx, 7.2 * sy, -0.2, '61,123,54', 0.72, 0.54); // Bavarian forest deep floor
  splatRadial(ctx, 34.4 * sx, 11.6 * sy, 5.8 * sx, 4.4 * sy, 0.18, '61,123,54', 0.56, 0.52); // East woods floor
  splatRadial(ctx, 21.8 * sx, 6.8 * sy, 5.5 * sx, 9.0 * sy, 0.05, '74,148,60', 0.30, 0.55); // Cool Isar valley clover

  // Painterly multi-scale sunlit golden-chartreuse / cool clover mottling
  for (let i = 0; i < 280; i++) {
    const px = rand() * cw;
    const py = rand() * ch;
    const rx = (0.8 + rand() * 2.1) * sx;
    const ry = rx * (0.65 + rand() * 0.55);
    const ang = rand() * Math.PI;
    const pick = rand();
    if (pick < 0.44) {
      splatRadial(ctx, px, py, rx, ry, ang, '139,207,86', 0.12 + rand() * 0.10, 0.48);
    } else if (pick < 0.80) {
      splatRadial(ctx, px, py, rx, ry, ang, '74,148,60', 0.12 + rand() * 0.11, 0.52);
    } else {
      splatRadial(ctx, px, py, rx, ry, ang, '166,214,96', 0.09 + rand() * 0.07, 0.45);
    }
  }

  // Park zones with soft feathered borders
  for (const pz of bp.parkZones || []) {
    if (pz.biome === 'beach') continue;
    let fillCol = '#5db444';
    let edgeRgb = '93,180,68';
    if (pz.biome === 'forest') {
      fillCol = '#3d7b36';
      edgeRgb = '61,123,54';
    } else if (pz.biome === 'meadow') {
      fillCol = '#7ac34e';
      edgeRgb = '139,207,86';
    } else if (pz.biome === 'river') {
      fillCol = '#54a644';
      edgeRgb = '74,148,60';
    }
    strokePolyPath(ctx, pz.polygon, sx, sy, 0.55 * sx, `rgba(${edgeRgb}, 0.28)`);
    strokePolyPath(ctx, pz.polygon, sx, sy, 0.24 * sx, `rgba(${edgeRgb}, 0.55)`);
    if (tracePolyPath(ctx, pz.polygon, sx, sy)) {
      ctx.fillStyle = fillCol;
      ctx.fill();
    }
    // Internal sunlit meadow / cool clover dapple per park
    const bounds = computePolyBounds(pz.polygon);
    const dappleCount = pz.biome === 'forest' ? 18 : 12;
    for (let k = 0; k < dappleCount; k++) {
      const dx = bounds.minX + rand() * (bounds.maxX - bounds.minX);
      const dy = bounds.minY + rand() * (bounds.maxY - bounds.minY);
      if (!pointInPolygon(dx, dy, pz.polygon)) continue;
      const rr = (0.45 + rand() * 1.1) * sx;
      const isWarm = pz.biome === 'meadow' ? rand() < 0.7 : rand() < 0.35;
      splatRadial(
        ctx,
        dx * sx,
        dy * sy,
        rr,
        rr * (0.72 + rand() * 0.45),
        rand() * Math.PI,
        isWarm ? '139,207,86' : pz.biome === 'forest' ? '44,94,40' : '74,148,60',
        0.16 + rand() * 0.14
      );
    }
  }

  // Warm Sun-Baked Earth/Loam Splatting (#c8a46a / #b48e57, alpha 0.18..0.38)
  const LOAM_LIGHT = '200,164,106';
  const LOAM_DARK = '180,142,87';

  // (a) Country roads (bav_forest, spur_helmut) + sandy trail (spur_ayahuasca)
  for (const rd of bp.roadSplines || []) {
    if (rd.id !== 'bav_forest' && rd.id !== 'spur_helmut' && rd.id !== 'spur_ayahuasca') continue;
    const pts = rd._table?.points || [];
    const baseW = (rd.halfWidth || 0.25) + 0.34;
    for (let i = 0; i < pts.length; i += 2) {
      const p = pts[i];
      const jitterX = (rand() - 0.5) * 0.18;
      const jitterY = (rand() - 0.5) * 0.18;
      const rx = (baseW + rand() * 0.42) * sx;
      const ry = (baseW * (0.75 + rand() * 0.35)) * sy;
      const alpha = rd.id === 'spur_ayahuasca' ? 0.22 + rand() * 0.14 : 0.19 + rand() * 0.16;
      splatRadial(
        ctx,
        (p.x + jitterX) * sx,
        (p.y + jitterY) * sy,
        rx,
        ry,
        rand() * Math.PI,
        rand() < 0.55 ? LOAM_LIGHT : LOAM_DARK,
        alpha
      );
    }
  }

  // (b) S-Bahn rail embankment loam corridor
  const railPts = bp.railSpline?._table?.points || [];
  for (let i = 0; i < railPts.length; i += 2) {
    const p = railPts[i];
    const rx = (0.58 + rand() * 0.22) * sx;
    const ry = (0.52 + rand() * 0.20) * sy;
    splatRadial(
      ctx,
      p.x * sx,
      p.y * sy,
      rx,
      ry,
      rand() * Math.PI,
      rand() < 0.5 ? LOAM_DARK : LOAM_LIGHT,
      0.22 + rand() * 0.14
    );
  }

  // (c) Forest clearings with warm sun-baked earth/loam
  for (const pz of bp.parkZones || []) {
    if (pz.biome !== 'forest') continue;
    const b = computePolyBounds(pz.polygon);
    const numClearings = pz.id === 'bavarian_forest_east' ? 7 : pz.id === 'bavarian_forest_north' ? 6 : 4;
    for (let c = 0; c < numClearings; c++) {
      for (let tries = 0; tries < 10; tries++) {
        const cx = b.minX + 0.4 + rand() * Math.max(0.2, b.maxX - b.minX - 0.8);
        const cy = b.minY + 0.4 + rand() * Math.max(0.2, b.maxY - b.minY - 0.8);
        if (!pointInPolygon(cx, cy, pz.polygon)) continue;
        const rad = (0.55 + rand() * 0.72) * sx;
        splatRadial(ctx, cx * sx, cy * sy, rad, rad * (0.7 + rand() * 0.35), rand() * Math.PI, LOAM_LIGHT, 0.22 + rand() * 0.12);
        splatRadial(ctx, (cx + (rand() - 0.5) * 0.35) * sx, (cy + (rand() - 0.5) * 0.35) * sy, rad * 0.65, rad * 0.58, rand() * Math.PI, LOAM_DARK, 0.19 + rand() * 0.11);
        break;
      }
    }
  }

  // (d) Building yards, playgrounds & festival grounds (soft loam splats + subtle regional pads)
  for (const b of bp.specialBuildings || []) {
    const bw = (b.footprintW || 1.1) * sx * 1.24;
    const bd = (b.footprintD || 0.9) * sy * 1.24;
    const isLoamYard =
      b.category === 'playground' ||
      b.category === 'event' ||
      b.category === 'market' ||
      b.category === 'endboss' ||
      b.archRegion === 'deggendorf_wald';
    if (isLoamYard) {
      const rMain = Math.max(bw, bd) * 0.85;
      splatRadial(
        ctx,
        b.wx * sx,
        b.wy * sy,
        rMain,
        Math.min(bw, bd) * 0.82,
        -b.yaw,
        rand() < 0.6 ? LOAM_LIGHT : LOAM_DARK,
        b.category === 'playground' || b.category === 'event' ? 0.34 : 0.24
      );
      for (let k = 0; k < 3; k++) {
        splatRadial(
          ctx,
          b.wx * sx + (rand() - 0.5) * bw * 0.65,
          b.wy * sy + (rand() - 0.5) * bd * 0.65,
          rMain * (0.35 + rand() * 0.28),
          rMain * (0.28 + rand() * 0.22),
          rand() * Math.PI,
          LOAM_DARK,
          0.18 + rand() * 0.11
        );
      }
    }
    ctx.save();
    ctx.translate(b.wx * sx, b.wy * sy);
    ctx.rotate(-b.yaw);
    ctx.fillStyle =
      b.archRegion === 'algarve'
        ? 'rgba(232, 206, 146, 0.56)'
        : b.archRegion === 'deggendorf_wald'
          ? 'rgba(182, 150, 102, 0.34)'
          : b.category === 'playground'
            ? 'rgba(214, 178, 118, 0.52)'
            : 'rgba(216, 208, 192, 0.52)';
    ctx.beginPath();
    ctx.roundRect(-bw * 0.48, -bd * 0.48, bw * 0.96, bd * 0.96, 22);
    ctx.fill();
    ctx.restore();
  }

  // Helper to paint feathered sandy land, dune grass, beach, gravel banks & Museumsinsel
  const wp = bp.waterPolygons || {};
  function paintAlgarveAndIslands() {
    if (wp.algarveLand) {
      // Feathered transition into dune grass & golden sand
      strokePolyPath(ctx, wp.algarveLand, sx, sy, 0.44 * sx, 'rgba(138, 192, 92, 0.32)');
      strokePolyPath(ctx, wp.algarveLand, sx, sy, 0.20 * sx, 'rgba(176, 198, 106, 0.55)');
      if (tracePolyPath(ctx, wp.algarveLand, sx, sy)) {
        const algGrad = ctx.createLinearGradient(0, 17.55 * sy, 0, 21.55 * sy);
        algGrad.addColorStop(0, '#8ec25e');
        algGrad.addColorStop(0.24, '#b8ca6f');
        algGrad.addColorStop(0.48, '#e3cf86');
        algGrad.addColorStop(0.75, '#eed795');
        algGrad.addColorStop(1, '#f4e0a3');
        ctx.fillStyle = algGrad;
        ctx.fill();
      }
      // Subtle Algarve dune grass pockets along northern strip
      for (let i = 0; i < 24; i++) {
        const dx = 3.6 + rand() * 30.8;
        const dy = 17.85 + rand() * 1.45;
        splatRadial(ctx, dx * sx, dy * sy, (0.55 + rand() * 0.95) * sx, (0.35 + rand() * 0.45) * sy, (rand() - 0.5) * 0.4, '124,182,78', 0.20 + rand() * 0.14);
      }
    }

    if (wp.crescentBeach) {
      strokePolyPath(ctx, wp.crescentBeach, sx, sy, 0.52 * sx, 'rgba(218, 192, 118, 0.28)');
      strokePolyPath(ctx, wp.crescentBeach, sx, sy, 0.24 * sx, 'rgba(236, 210, 134, 0.55)');
      if (tracePolyPath(ctx, wp.crescentBeach, sx, sy)) {
        const sg = ctx.createLinearGradient(0, 19.35 * sy, 0, 21.55 * sy);
        sg.addColorStop(0, '#e8cb80');
        sg.addColorStop(0.45, '#f6e4aa');
        sg.addColorStop(0.82, '#f0d894');
        sg.addColorStop(1, '#e1be6f');
        ctx.fillStyle = sg;
        ctx.fill();
      }
      // Soft wind-rippled golden beach variation
      for (let i = 0; i < 36; i++) {
        const bx = 3.0 + rand() * 31.8;
        const by = 19.65 + rand() * 1.65;
        if (!pointInPolygon(bx, by, wp.crescentBeach)) continue;
        splatRadial(
          ctx,
          bx * sx,
          by * sy,
          (0.65 + rand() * 1.2) * sx,
          (0.28 + rand() * 0.35) * sy,
          (rand() - 0.5) * 0.2,
          rand() < 0.5 ? '252,240,192' : '212,174,98',
          0.16 + rand() * 0.12
        );
      }
    }

    if (wp.westSandSpit) {
      strokePolyPath(ctx, wp.westSandSpit, sx, sy, 0.42 * sx, 'rgba(138, 192, 92, 0.28)');
      strokePolyPath(ctx, wp.westSandSpit, sx, sy, 0.18 * sx, 'rgba(222, 200, 128, 0.62)');
      if (tracePolyPath(ctx, wp.westSandSpit, sx, sy)) {
        const wsGrad = ctx.createLinearGradient(0, 14.9 * sy, 0, 18.45 * sy);
        wsGrad.addColorStop(0, '#e7cb82');
        wsGrad.addColorStop(0.5, '#f5e2a8');
        wsGrad.addColorStop(1, '#e8cb80');
        ctx.fillStyle = wsGrad;
        ctx.fill();
      }
    }

    // Feathered pebble gravel banks in Isar
    for (const gb of wp.isarGravelBanks || []) {
      strokePolyPath(ctx, gb, sx, sy, 0.22 * sx, 'rgba(196, 186, 158, 0.42)');
      if (tracePolyPath(ctx, gb, sx, sy)) {
        ctx.fillStyle = '#ddd1b6';
        ctx.fill();
      }
    }

    // Museumsinsel stone/gravel court framing Deutsches Museum
    if (wp.museumsInsel) {
      strokePolyPath(ctx, wp.museumsInsel, sx, sy, 0.18 * sx, 'rgba(192, 182, 160, 0.45)');
      if (tracePolyPath(ctx, wp.museumsInsel, sx, sy)) {
        ctx.fillStyle = '#d8ceba';
        ctx.fill();
      }
      // Subtle garden rim along Museumsinsel north/south tips
      splatRadial(ctx, 22.2 * sx, 8.75 * sy, 0.72 * sx, 0.34 * sy, 0.05, '106,174,78', 0.26);
      splatRadial(ctx, 22.2 * sx, 10.48 * sy, 0.72 * sx, 0.34 * sy, -0.05, '106,174,78', 0.26);
    }
  }

  paintAlgarveAndIslands();

  // Feathered river/lake shore transition tint (warm pebble loam along banks)
  for (const bankPoly of [wp.isar, wp.olympiasee, wp.westparkPond]) {
    if (!bankPoly) continue;
    strokePolyPath(ctx, bankPoly, sx, sy, 0.56 * sx, 'rgba(186, 158, 108, 0.18)');
    strokePolyPath(ctx, bankPoly, sx, sy, 0.26 * sx, 'rgba(208, 192, 150, 0.32)');
  }

  // Winding cream/warm-loam gravel park paths
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const pathObj of bp.parkPaths || []) {
    const pts = pathObj.points || pathObj.controlPoints || pathObj;
    if (!Array.isArray(pts) || pts.length < 2) continue;
    const lw = (pathObj.width || 0.2) * sx;
    ctx.beginPath();
    for (let idx = 0; idx < pts.length; idx++) {
      const q = ptXY(pts[idx]);
      if (idx === 0) ctx.moveTo(q.x * sx, q.y * sy);
      else ctx.lineTo(q.x * sx, q.y * sy);
    }
    ctx.strokeStyle = 'rgba(148, 120, 78, 0.30)';
    ctx.lineWidth = lw + 12;
    ctx.stroke();

    ctx.strokeStyle = '#e6d8ba';
    ctx.lineWidth = lw;
    ctx.stroke();
  }

  // Soft warm root-earth & cool canopy dapple discs under every bp.trees coordinate
  const paintTreeDapples = (filterFn = null) => {
    for (const t of bp.trees || []) {
      const tx = t.x ?? t.wx;
      const ty = t.y ?? t.wy;
      if (!Number.isFinite(tx) || !Number.isFinite(ty)) continue;
      if (filterFn && !filterFn(tx, ty)) continue;
      const sc = t.scale || 1.0;
      const isPalm = String(t.modelKey || '').includes('palm');
      const canopyR = (isPalm ? 0.56 : 0.68) * sc * sx;
      const rootR = (isPalm ? 0.22 : 0.28) * sc * sx;
      // Cool canopy dapple
      splatRadial(ctx, tx * sx, ty * sy, canopyR, canopyR * 0.92, rand() * Math.PI, isPalm ? '84,104,64' : '32,68,26', isPalm ? 0.14 : 0.23, 0.46);
      // Warm root-earth soil disc
      splatRadial(ctx, tx * sx, ty * sy, rootR, rootR * 0.9, rand() * Math.PI, isPalm ? '210,174,106' : LOAM_DARK, isPalm ? 0.22 : 0.28, 0.45);
    }
  };
  paintTreeDapples();

  // Water alpha-punch cutouts (destination-out) matching v3.6.0 cleanly
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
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
  for (const basin of [wp.isar, wp.olympiasee, wp.westparkPond]) {
    if (tracePolyPath(ctx, basin, sx, sy)) {
      ctx.fillStyle = '#000';
      ctx.fill();
    }
  }

  // Restore Algarve land, beach, west sand spit, gravel banks & Museumsinsel over cutouts
  ctx.globalCompositeOperation = 'source-over';
  paintAlgarveAndIslands();
  paintTreeDapples((tx, ty) => ty >= 14.5 || (wp.museumsInsel && pointInPolygon(tx, ty, wp.museumsInsel)));
  ctx.restore();

  return canvas;
}

/**
 * Generates a subtle seamless 512×512 grayscale grass/soil micro-grain bump texture
 * applied directly to `groundMat` so shadows stay crisp and sand is never tinted green.
 */
function createGroundMicroBumpTexture(repeatX = 56, repeatY = 36) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = makeRng(0x9a55b009);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Seamless soft soil undulation blotches
  for (let i = 0; i < 160; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const r = 10 + rand() * 34;
    const bright = rand() > 0.5;
    const val = bright ? 168 + Math.floor(rand() * 44) : 48 + Math.floor(rand() * 44);
    const alpha = 0.08 + rand() * 0.12;
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const cx = px + ox * size;
        const cy = py + oy * size;
        if (cx + r < 0 || cx - r > size || cy + r < 0 || cy - r > size) continue;
        const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
        g.addColorStop(0, `rgba(${val},${val},${val},${alpha.toFixed(3)})`);
        g.addColorStop(1, `rgba(128,128,128,0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Fine pebble / soil grain speckles
  for (let i = 0; i < 2600; i++) {
    const v = rand() > 0.5 ? 190 + Math.floor(rand() * 55) : 30 + Math.floor(rand() * 55);
    const sz = 1 + rand() * 2.4;
    ctx.fillStyle = `rgba(${v},${v},${v},0.24)`;
    ctx.fillRect(rand() * size, rand() * size, sz, sz);
  }

  // Tiny grass-fiber strokes wrapped across tile edges
  ctx.lineWidth = 1.1;
  ctx.lineCap = 'round';
  for (let i = 0; i < 520; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const dx = (rand() - 0.5) * 6;
    const dy = -4 - rand() * 7;
    const v = rand() > 0.45 ? 215 : 52;
    ctx.strokeStyle = `rgba(${v},${v},${v},0.22)`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// 2. Fast Exact 2D Euclidean Distance Transform -> 380×240 SDF Shoreline DataTexture
// ---------------------------------------------------------------------------
function edt1D(f, d, v, z, n) {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    const fq = f[q] + q * q;
    let s = (fq - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (fq - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const diff = q - v[k];
    d[q] = diff * diff + f[v[k]];
  }
}

function computeExactEdt2D(grid, width, height) {
  const maxDim = Math.max(width, height);
  const f = new Float32Array(maxDim);
  const d = new Float32Array(maxDim);
  const v = new Int32Array(maxDim);
  const z = new Float64Array(maxDim + 1);

  // Columns
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) f[y] = grid[y * width + x];
    edt1D(f, d, v, z, height);
    for (let y = 0; y < height; y++) grid[y * width + x] = d[y];
  }
  // Rows
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) f[x] = grid[row + x];
    edt1D(f, d, v, z, width);
    for (let x = 0; x < width; x++) grid[row + x] = d[x];
  }
}

function rasterizePolyToMask(poly, mask, W, H, scaleX, scaleY, val = 1) {
  const pts = getPolyPts(poly);
  const n = pts.length;
  if (n < 3) return;
  const xs = [];
  const bounds = computePolyBounds(poly);
  const rMin = Math.max(0, Math.floor(bounds.minY / scaleY - 0.5));
  const rMax = Math.min(H - 1, Math.ceil(bounds.maxY / scaleY + 0.5));
  for (let r = rMin; r <= rMax; r++) {
    const wy = (r + 0.5) * scaleY;
    xs.length = 0;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const pi = ptXY(pts[i]);
      const pj = ptXY(pts[j]);
      if ((pi.y > wy) !== (pj.y > wy)) {
        xs.push(pi.x + ((wy - pi.y) * (pj.x - pi.x)) / (pj.y - pi.y));
      }
    }
    if (xs.length < 2) continue;
    xs.sort((a, b) => a - b);
    const row = r * W;
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const c0 = Math.max(0, Math.ceil(xs[k] / scaleX - 0.5));
      const c1 = Math.min(W - 1, Math.floor(xs[k + 1] / scaleX - 0.5));
      for (let c = c0; c <= c1; c++) mask[row + c] = val;
    }
  }
}

function buildShoreSdfTexture(bp) {
  const W = WORLD_W; // 380 -> 1 pixel = 1 meter = 0.1 blueprint unit
  const H = WORLD_H; // 240
  const N = W * H;
  const wp = bp.waterPolygons || {};

  const seaPolys = Array.isArray(wp.straitAndSea)
    ? wp.straitAndSea
    : wp.straitAndSea
      ? [wp.straitAndSea]
      : [];
  const waterPolys = [wp.isar, wp.olympiasee, wp.westparkPond, ...seaPolys].filter(Boolean);
  const landIslands = [wp.museumsInsel, wp.westSandSpit, wp.algarveLand, wp.crescentBeach].filter(Boolean);
  const sandyPolys = [wp.crescentBeach, wp.westSandSpit, ...(wp.isarGravelBanks || [])].filter(Boolean);
  const offshoreRocks = (wp.offshoreRocks || []).filter((rk) => Number.isFinite(rk?.x) && Number.isFinite(rk?.y));

  const scaleX = (bp.width || WORLD_UNITS_W) / W;
  const scaleY = (bp.height || WORLD_UNITS_H) / H;

  const isWaterMask = new Uint8Array(N);
  const isIslandMask = new Uint8Array(N);
  const isSandyMask = new Uint8Array(N);

  for (let i = 0; i < waterPolys.length; i++) {
    rasterizePolyToMask(waterPolys[i], isWaterMask, W, H, scaleX, scaleY, 1);
  }
  for (let i = 0; i < landIslands.length; i++) {
    rasterizePolyToMask(landIslands[i], isIslandMask, W, H, scaleX, scaleY, 1);
  }
  for (let i = 0; i < sandyPolys.length; i++) {
    rasterizePolyToMask(sandyPolys[i], isSandyMask, W, H, scaleX, scaleY, 1);
  }

  // Stamp offshore sea-stack rock footprints as land so surf foam hugs them tightly
  for (let i = 0; i < offshoreRocks.length; i++) {
    const rk = offshoreRocks[i];
    const rx = Math.max(0.25, rk.rx || 0.6);
    const ry = Math.max(0.25, rk.ry || 0.45);
    const rMin = Math.max(0, Math.floor((rk.y - ry) / scaleY));
    const rMax = Math.min(H - 1, Math.ceil((rk.y + ry) / scaleY));
    const cMin = Math.max(0, Math.floor((rk.x - rx) / scaleX));
    const cMax = Math.min(W - 1, Math.ceil((rk.x + rx) / scaleX));
    for (let r = rMin; r <= rMax; r++) {
      const dy = ((r + 0.5) * scaleY - rk.y) / ry;
      const row = r * W;
      for (let c = cMin; c <= cMax; c++) {
        const dx = ((c + 0.5) * scaleX - rk.x) / rx;
        if (dx * dx + dy * dy <= 0.85) isIslandMask[row + c] = 1;
      }
    }
  }

  const INF = 1e9;
  const landDistSq = new Float32Array(N);
  const sandyDistSq = new Float32Array(N);

  for (let i = 0; i < N; i++) {
    const water = isWaterMask[i] && !isIslandMask[i] && !isSandyMask[i];
    isWaterMask[i] = water ? 1 : 0;
    landDistSq[i] = water ? INF : 0;
    sandyDistSq[i] = isSandyMask[i] ? 0 : INF;
  }

  computeExactEdt2D(landDistSq, W, H);
  computeExactEdt2D(sandyDistSq, W, H);

  const data = new Uint8Array(N * 4);
  const smooth = (e0, e1, x) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  for (let r = 0; r < H; r++) {
    const wy = (r + 0.5) * scaleY;
    const biome = smooth(13.6, 15.8, wy);
    const biomeByte = Math.round(biome * 255);
    const row = r * W;
    for (let c = 0; c < W; c++) {
      const idx = row + c;
      const o = idx * 4;
      const shoreMeters = isWaterMask[idx] ? Math.sqrt(landDistSq[idx]) : 0;
      const shoreNorm = Math.max(0, Math.min(1, shoreMeters / 16.0));
      const sandyMeters = Math.sqrt(sandyDistSq[idx]);
      const sandyGlow = 1.0 - smooth(0.0, 20.0, sandyMeters);

      data[o] = Math.round(shoreNorm * 255);
      data[o + 1] = biomeByte;
      data[o + 2] = Math.round(sandyGlow * 255);
      data[o + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.flipY = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// 3. 100% Dot-Free Multi-Octave FBM Water Shader
// ---------------------------------------------------------------------------
function createPalworldWaterMaterial(shoreSdfTex) {
  return new THREE.ShaderMaterial({
    transparent: false,
    uniforms: {
      uTime: { value: 0 },
      uShoreSdf: { value: shoreSdfTex },
      uWorldSize: { value: new THREE.Vector2(WORLD_W, WORLD_H) },
      uSandyShallow: { value: new THREE.Color('#4ce6d8') },
      uIsarMid: { value: new THREE.Color('#1f9c8e') },
      uIsarDeep: { value: new THREE.Color('#126c76') },
      uSeaMid: { value: new THREE.Color('#179ec4') },
      uSeaDeep: { value: new THREE.Color('#0b538a') },
      uFoamColor: { value: new THREE.Color('#f2fcff') },
      uSkyColor: { value: new THREE.Color('#a6dcf7') },
      uSunDir: { value: new THREE.Vector3(0.54, 0.58, 0.42).normalize() },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        // Smooth directional swell waves (zero sin(x)*cos(z) checkerboard!)
        float p1 = dot(wp.xz, vec2(0.11, 0.085)) + uTime * 1.15;
        float p2 = dot(wp.xz, vec2(-0.075, 0.14)) - uTime * 0.92;
        float p3 = dot(wp.xz, vec2(0.17, -0.06)) + uTime * 1.55;
        float w = (sin(p1) * 0.09 + sin(p2) * 0.07 + sin(p3) * 0.04);
        wp.y += w;
        vWave = w;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D uShoreSdf;
      uniform vec2 uWorldSize;
      uniform vec3 uSandyShallow;
      uniform vec3 uIsarMid;
      uniform vec3 uIsarDeep;
      uniform vec3 uSeaMid;
      uniform vec3 uSeaDeep;
      uniform vec3 uFoamColor;
      uniform vec3 uSkyColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      varying float vWave;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      const mat2 ROT = mat2(0.80, 0.60, -0.60, 0.80);

      float fbm3(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 3; i++) {
          v += amp * vnoise(p);
          p = ROT * p * 2.03 + vec2(13.7, 7.3);
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 sdfUv = clamp(vWorldPos.xz / uWorldSize, 0.0, 1.0);
        vec4 sdf = texture2D(uShoreSdf, sdfUv);
        float shore = sdf.r;      // 0 at shoreline -> 1 at >= 16m offshore
        float seaBiome = sdf.g;   // 0 Isar/lakes -> 1 Algarve sea
        float sandyGlow = sdf.b;  // 1 near sandy beaches & gravel banks

        // Domain-warped organic multi-octave FBM ripples & caustics
        vec2 p = vWorldPos.xz * 0.075;
        float warpA = fbm3(p + vec2(uTime * 0.09, -uTime * 0.06));
        float warpB = fbm3(p * 1.35 + vec2(-uTime * 0.07, uTime * 0.11) + warpA * 0.85);
        float causticField = fbm3(p * 2.15 + vec2(warpA, warpB) * 1.15 - vec2(uTime * 0.08, uTime * 0.05));
        float causticLines = smoothstep(0.56, 0.86, causticField);

        // Depth-graded palette: sandy shallows -> Isar emerald / Algarve cerulean -> deep sapphire
        vec3 midCol = mix(uIsarMid, uSeaMid, seaBiome);
        vec3 deepCol = mix(uIsarDeep, uSeaDeep, seaBiome);
        vec3 shallowCol = mix(uIsarMid * 1.18 + vec3(0.06, 0.14, 0.12), uSandyShallow, clamp(0.45 + sandyGlow * 0.55 + seaBiome * 0.2, 0.0, 1.0));

        float shallowBlend = smoothstep(0.0, 0.52, shore);
        float deepBlend = smoothstep(0.32, 1.0, shore);
        vec3 col = mix(shallowCol, midCol, shallowBlend);
        col = mix(col, deepCol, deepBlend);

        // Shallow turquoise caustics & warm sunlight bed shimmer
        float shallowMask = (1.0 - smoothstep(0.05, 0.78, shore)) * (0.45 + sandyGlow * 0.65);
        col += mix(vec3(0.16, 0.56, 0.52), vec3(0.44, 0.90, 0.88), seaBiome) * (causticLines * shallowMask * 0.42);

        // Smooth FBM water normal for sky Fresnel & soft sun glints
        float eps = 0.22;
        float hC = fbm3(vWorldPos.xz * 0.14 + vec2(uTime * 0.12, -uTime * 0.08));
        float hX = fbm3((vWorldPos.xz + vec2(eps, 0.0)) * 0.14 + vec2(uTime * 0.12, -uTime * 0.08));
        float hZ = fbm3((vWorldPos.xz + vec2(0.0, eps)) * 0.14 + vec2(uTime * 0.12, -uTime * 0.08));
        vec3 N = normalize(vec3((hC - hX) * 2.2, 1.0, (hC - hZ) * 2.2));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0, 1.0), 3.4);
        col = mix(col, uSkyColor, fresnel * 0.44);

        // Soft organic FBM sun glints (zero periodic dots!)
        vec3 Hvec = normalize(uSunDir + V);
        float spec = pow(max(dot(N, Hvec), 0.0), 38.0);
        float glintMask = smoothstep(0.48, 0.82, warpB);
        col += vec3(1.0, 0.97, 0.88) * (spec * (0.35 + glintMask * 0.65) * 0.72);

        // Organic animated FBM shoreline surf/foam hugging shore SDF
        float foamNoise = fbm3(vWorldPos.xz * 0.34 + vec2(uTime * 0.14, uTime * 0.09) + warpA * 0.6);
        float edgeFoam = 1.0 - smoothstep(0.015, 0.13 + foamNoise * 0.09, shore);
        float surfBandWave = sin(shore * 24.0 - uTime * 2.2 + foamNoise * 4.4);
        float surfRibbon = smoothstep(0.58, 0.92, surfBandWave) * (1.0 - smoothstep(0.06, 0.42, shore)) * smoothstep(0.28, 0.68, foamNoise);
        float crestFoam = smoothstep(0.11, 0.21, vWave) * smoothstep(0.52, 0.84, warpA) * 0.32;
        float foamAmt = clamp(edgeFoam * 0.84 + surfRibbon * (0.48 + 0.32 * seaBiome) + crestFoam, 0.0, 1.0);
        col = mix(col, uFoamColor, foamAmt * 0.88);

        // Soft horizon blend far outside the 380×240 map
        float edgeSouth = smoothstep(235.0, 440.0, vWorldPos.z);
        float edgeSide = smoothstep(220.0, 440.0, max(abs(vWorldPos.x - 190.0), abs(vWorldPos.z - 120.0) * 1.15));
        float farFade = clamp(max(edgeSouth, edgeSide * 0.7), 0.0, 1.0);
        col = mix(col, vec3(0.66, 0.86, 0.97), farFade * 0.56);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

// ---------------------------------------------------------------------------
// 4. Watertight 3D Stone Quays (Uferkais) & Sloped Sand/Earth Embankments
// ---------------------------------------------------------------------------
function makeGeoBuilder() {
  const pos = [];
  const norm = [];
  const uv = [];
  const col = [];
  const idx = [];
  const addQuad = (a, b, c, d, n, uvs, cols) => {
    const base = pos.length / 3;
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    for (let i = 0; i < 4; i++) norm.push(n[0], n[1], n[2]);
    if (uvs) uv.push(...uvs);
    else uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    if (cols) col.push(...cols);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  const build = () => {
    if (idx.length === 0) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    if (col.length > 0) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    return g;
  };
  return { addQuad, build };
}

/**
 * Given a segment (p0 -> p1) in blueprint coords, returns Three.js endpoints A, B (meters)
 * and unit outward normal N = (nx, nz) guaranteed to satisfy (B - A) × Up = +N.
 */
function orientSegmentTowardWater(p0, p1, nx, ny) {
  let ax = p0.x * TILE;
  let az = p0.y * TILE;
  let bx = p1.x * TILE;
  let bz = p1.y * TILE;
  const len = Math.hypot(nx, ny);
  if (len < 1e-6) return null;
  const unx = nx / len;
  const unz = ny / len;
  const tx = bx - ax;
  const tz = bz - az;
  // Cross(T, Up=(0,1,0)) = (-tz, 0, tx)
  const dot = -tz * unx + tx * unz;
  if (dot < 0) {
    [ax, bx] = [bx, ax];
    [az, bz] = [bz, az];
  }
  return { ax, az, bx, bz, nx: unx, nz: unz, segLenM: Math.hypot(bx - ax, bz - az) };
}

function buildQuaysAndEmbankments(bp, groundBumpTex) {
  const grp = new THREE.Group();
  grp.name = 'ShorelineQuaysAndEmbankments';
  const disposables = [];
  const wp = bp.waterPolygons || {};

  const bridgeRoads = (bp.roadSplines || []).filter((r) => r.isBridge && r._table?.points?.length > 1);
  const railBridgePts = bp.railBridgeSpan?.points || [];
  const gravelBanks = wp.isarGravelBanks || [];
  const piers = bp.piers || [];
  const isarPoly = wp.isar || null;
  const straitPoly = Array.isArray(wp.straitAndSea) ? wp.straitAndSea[0] : wp.straitAndSea;

  const isInBridgeCrossing = (wx, wy, extraPad = 0.14) => {
    for (let i = 0; i < bridgeRoads.length; i++) {
      const r = bridgeRoads[i];
      const proj = projectPointToPolyline(wx, wy, r._table.points);
      if (proj.dist <= (r.halfWidth || 0.3) + (r.sidewalkWidth || 0.14) + extraPad) return true;
    }
    if (railBridgePts.length > 1) {
      const proj = projectPointToPolyline(wx, wy, railBridgePts);
      if (proj.dist <= 0.36) return true;
    }
    return false;
  };

  const isInGravelBank = (wx, wy) => {
    for (let i = 0; i < gravelBanks.length; i++) {
      if (pointInPolygon(wx, wy, gravelBanks[i])) return true;
      if (distanceToPolygonEdge(wx, wy, gravelBanks[i]) <= 0.18) return true;
    }
    return false;
  };

  const isInPier = (wx, wy) => {
    for (let i = 0; i < piers.length; i++) {
      const pr = piers[i];
      const dx = wx - pr.x;
      const dy = wy - pr.y;
      const cy = Math.cos(-(pr.yaw || 0));
      const sy = Math.sin(-(pr.yaw || 0));
      const lx = dx * cy - dy * sy;
      const lz = dx * sy + dy * cy;
      if (Math.abs(lx) <= (pr.width || 0.3) * 0.5 + 0.28 && Math.abs(lz) <= (pr.length || 1.0) * 0.5 + 0.28) {
        return true;
      }
    }
    return false;
  };

  const ashlarMaps = getPalworldSurfaceMaps('stone_ashlar');
  const ashlarRepeatM = ashlarMaps?.repeatMeters || 3.2;

  const quayWallBuilder = makeGeoBuilder();
  const quayCopingBuilder = makeGeoBuilder();
  let quaySegments = 0;

  const yWallBot = -0.46;
  const yWallTop = 0.10;
  const yCopeTop = 0.165;
  const copeIn = 0.36;
  const copeOut = 0.06;
  let arcU = 0;

  const pushQuaySegment = (p0, p1, waterDirX, waterDirY) => {
    const seg = orientSegmentTowardWater(p0, p1, waterDirX, waterDirY);
    if (!seg || seg.segLenM < 0.15) return;
    const { ax, az, bx, bz, nx, nz, segLenM } = seg;
    const u0 = arcU / ashlarRepeatM;
    const u1 = (arcU + segLenM) / ashlarRepeatM;
    arcU += segLenM;
    const vBot = 0;
    const vTop = (yWallTop - yWallBot) / ashlarRepeatM;

    // Front vertical masonry wall facing water (+N)
    quayWallBuilder.addQuad(
      [ax, yWallBot, az],
      [bx, yWallBot, bz],
      [bx, yWallTop, bz],
      [ax, yWallTop, az],
      [nx, 0, nz],
      [u0, vBot, u1, vBot, u1, vTop, u0, vTop]
    );

    // Coping lip: top, front edge, inner back edge (watertight!)
    const aox = ax + nx * copeOut;
    const aoz = az + nz * copeOut;
    const box = bx + nx * copeOut;
    const boz = bz + nz * copeOut;
    const aix = ax - nx * copeIn;
    const aiz = az - nz * copeIn;
    const bix = bx - nx * copeIn;
    const biz = bz - nz * copeIn;

    const cu0 = u0 * 0.8;
    const cu1 = u1 * 0.8;
    // Top face (+Up) — note winding verified earlier: (v0, v2, v1)
    quayCopingBuilder.addQuad(
      [aox, yCopeTop, aoz],
      [aix, yCopeTop, aiz],
      [bix, yCopeTop, biz],
      [box, yCopeTop, boz],
      [0, 1, 0],
      [cu0, 0, cu0, 0.25, cu1, 0.25, cu1, 0]
    );
    // Front coping face (+N)
    quayCopingBuilder.addQuad(
      [aox, yWallTop, aoz],
      [box, yWallTop, boz],
      [box, yCopeTop, boz],
      [aox, yCopeTop, aoz],
      [nx, 0, nz],
      [cu0, 0, cu1, 0, cu1, 0.08, cu0, 0.08]
    );
    // Back coping face (-N, drops to y = -0.02 so ground contact is watertight)
    quayCopingBuilder.addQuad(
      [bix, -0.02, biz],
      [aix, -0.02, aiz],
      [aix, yCopeTop, aiz],
      [bix, yCopeTop, biz],
      [-nx, 0, -nz],
      [cu1, 0, cu0, 0, cu0, 0.14, cu1, 0.14]
    );
    // Underside overhang lip (-Up)
    quayCopingBuilder.addQuad(
      [ax, yWallTop, az],
      [bx, yWallTop, bz],
      [box, yWallTop, boz],
      [aox, yWallTop, aoz],
      [0, -1, 0],
      [cu0, 0, cu1, 0, cu1, 0.05, cu0, 0.05]
    );

    quaySegments++;
  };

  // (a) Isar west & east stone quays (skip northern < -0.2, southern mouth > 15.05, bridges, gravel banks, piers)
  if (isarPoly) {
    const pts = getPolyPts(isarPoly);
    for (let i = 0; i < pts.length; i++) {
      const p0 = ptXY(pts[i]);
      const p1 = ptXY(pts[(i + 1) % pts.length]);
      const mx = (p0.x + p1.x) * 0.5;
      const my = (p0.y + p1.y) * 0.5;
      if (my < -0.2 || my > 15.05) continue;
      if (isInBridgeCrossing(mx, my)) continue;
      if (isInGravelBank(mx, my)) continue;
      if (isInPier(mx, my)) continue;
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-5) continue;
      let nx = -dy / len;
      let ny = dx / len;
      // Normal must point INTO the Isar water polygon
      if (!pointInPolygon(mx + nx * 0.06, my + ny * 0.06, isarPoly)) {
        nx = -nx;
        ny = -ny;
      }
      pushQuaySegment(p0, p1, nx, ny);
    }
  }

  // (b) Museumsinsel perimeter quay framing Deutsches Museum
  if (wp.museumsInsel) {
    const pts = getPolyPts(wp.museumsInsel);
    for (let i = 0; i < pts.length; i++) {
      const p0 = ptXY(pts[i]);
      const p1 = ptXY(pts[(i + 1) % pts.length]);
      const mx = (p0.x + p1.x) * 0.5;
      const my = (p0.y + p1.y) * 0.5;
      if (isInBridgeCrossing(mx, my, 0.12)) continue;
      if (isInPier(mx, my)) continue;
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-5) continue;
      let nx = -dy / len;
      let ny = dx / len;
      // Normal must point OUTWARD from the island into the Isar
      if (pointInPolygon(mx + nx * 0.06, my + ny * 0.06, wp.museumsInsel)) {
        nx = -nx;
        ny = -ny;
      }
      pushQuaySegment(p0, p1, nx, ny);
    }
  }

  // (c) Northern mainland harbor wall of straitAndSea[0] (y in [14.8, 15.6], x in [5.45, 37.8])
  if (straitPoly) {
    const pts = getPolyPts(straitPoly);
    for (let i = 0; i < pts.length; i++) {
      const p0 = ptXY(pts[i]);
      const p1 = ptXY(pts[(i + 1) % pts.length]);
      const mx = (p0.x + p1.x) * 0.5;
      const my = (p0.y + p1.y) * 0.5;
      if (my < 14.8 || my > 15.6) continue;
      if (mx < 5.45 || mx > 37.8) continue;
      if (isarPoly && pointInPolygon(mx, my + 0.04, isarPoly)) continue;
      if (wp.westSandSpit && (pointInPolygon(mx, my, wp.westSandSpit) || distanceToPolygonEdge(mx, my, wp.westSandSpit) < 0.25)) continue;
      if (isInBridgeCrossing(mx, my, 0.16)) continue;
      if (isInPier(mx, my)) continue;
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-5) continue;
      // Split long straight shoreline edges into ~2.5-unit segments for even texture & skipping accuracy
      const subCount = Math.max(1, Math.ceil(len / 1.4));
      for (let s = 0; s < subCount; s++) {
        const t0 = s / subCount;
        const t1 = (s + 1) / subCount;
        const sp0 = { x: p0.x + dx * t0, y: p0.y + dy * t0 };
        const sp1 = { x: p0.x + dx * t1, y: p0.y + dy * t1 };
        const smx = (sp0.x + sp1.x) * 0.5;
        const smy = (sp0.y + sp1.y) * 0.5;
        if (smx < 5.45 || smx > 37.8) continue;
        if (isarPoly && pointInPolygon(smx, smy + 0.04, isarPoly)) continue;
        if (isInBridgeCrossing(smx, smy, 0.16)) continue;
        if (isInPier(smx, smy)) continue;
        let nx = -dy / len;
        let ny = dx / len;
        if (!pointInPolygon(smx + nx * 0.12, smy + ny * 0.12, straitPoly)) {
          nx = -nx;
          ny = -ny;
        }
        pushQuaySegment(sp0, sp1, nx, ny);
      }
    }
  }

  const quayWallGeo = quayWallBuilder.build();
  if (quayWallGeo) {
    const quayMat = new THREE.MeshStandardMaterial({
      color: 0xe6dcc8,
      map: ashlarMaps?.map || null,
      bumpMap: ashlarMaps?.bumpMap || null,
      roughnessMap: ashlarMaps?.roughnessMap || null,
      bumpScale: ashlarMaps?.bumpScale ?? 0.06,
      roughness: 0.90,
      metalness: 0.0,
    });
    const wallMesh = new THREE.Mesh(quayWallGeo, quayMat);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    grp.add(wallMesh);
    disposables.push(quayWallGeo, quayMat);
  }

  const quayCopingGeo = quayCopingBuilder.build();
  if (quayCopingGeo) {
    const copingMat = new THREE.MeshStandardMaterial({
      color: 0xf2ebdc,
      bumpMap: ashlarMaps?.bumpMap || null,
      bumpScale: 0.025,
      roughness: 0.84,
      metalness: 0.0,
    });
    const copeMesh = new THREE.Mesh(quayCopingGeo, copingMat);
    copeMesh.castShadow = true;
    copeMesh.receiveShadow = true;
    grp.add(copeMesh);
    disposables.push(quayCopingGeo, copingMat);
  }

  // Smooth Sloped 3D Sand / Gravel / Grassy-Earth Embankments
  const embBuilder = makeGeoBuilder();
  let embankmentSegments = 0;

  const isAlgarveDry = (wx, wy) =>
    (wp.algarveLand && pointInPolygon(wx, wy, wp.algarveLand)) ||
    (wp.crescentBeach && pointInPolygon(wx, wy, wp.crescentBeach));

  const pushEmbankmentSegment = (p0, p1, waterDirX, waterDirY, dryHex, midHex, wetHex, slopeOutM = 1.35) => {
    const seg = orientSegmentTowardWater(p0, p1, waterDirX, waterDirY);
    if (!seg || seg.segLenM < 0.14) return;
    const { ax, az, bx, bz, nx, nz } = seg;

    // 2-strip curved slope from tucked dry bank (+0.02) -> shoreline (-0.18) -> submerged bed (-0.48)
    const d0 = -0.22;
    const d1 = slopeOutM * 0.48;
    const d2 = slopeOutM;
    const y0 = 0.02;
    const y1 = -0.18;
    const y2 = -0.48;

    const cDry = new THREE.Color(dryHex);
    const cMid = new THREE.Color(midHex);
    const cWet = new THREE.Color(wetHex);

    const nUp1 = new THREE.Vector3(nx * 0.28, 0.96, nz * 0.28).normalize();
    const nUp2 = new THREE.Vector3(nx * 0.36, 0.93, nz * 0.36).normalize();

    const p0a = [ax + nx * d0, y0, az + nz * d0];
    const p0b = [bx + nx * d0, y0, bz + nz * d0];
    const p1a = [ax + nx * d1, y1, az + nz * d1];
    const p1b = [bx + nx * d1, y1, bz + nz * d1];
    const p2a = [ax + nx * d2, y2, az + nz * d2];
    const p2b = [bx + nx * d2, y2, bz + nz * d2];

    const c0 = [cDry.r, cDry.g, cDry.b];
    const c1 = [cMid.r, cMid.g, cMid.b];
    const c2 = [cWet.r, cWet.g, cWet.b];

    // Upper slope (upward & outward toward water)
    embBuilder.addQuad(
      p1a, p0a, p0b, p1b,
      [nUp1.x, nUp1.y, nUp1.z],
      [0, 0.5, 0, 0, 1, 0, 1, 0.5],
      [...c1, ...c0, ...c0, ...c1]
    );
    // Lower submerged slope
    embBuilder.addQuad(
      p2a, p1a, p1b, p2b,
      [nUp2.x, nUp2.y, nUp2.z],
      [0, 1, 0, 0.5, 1, 0.5, 1, 1],
      [...c2, ...c1, ...c1, ...c2]
    );
    embankmentSegments++;
  };

  // (a) Algarve landmass & crescentBeach outer water-facing shores
  for (const poly of [wp.algarveLand, wp.crescentBeach]) {
    if (!poly) continue;
    const pts = getPolyPts(poly);
    for (let i = 0; i < pts.length; i++) {
      const p0 = ptXY(pts[i]);
      const p1 = ptXY(pts[(i + 1) % pts.length]);
      const mx = (p0.x + p1.x) * 0.5;
      const my = (p0.y + p1.y) * 0.5;
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-5) continue;
      let nx = -dy / len;
      let ny = dx / len;
      if (pointInPolygon(mx + nx * 0.08, my + ny * 0.08, poly)) {
        nx = -nx;
        ny = -ny;
      }
      // Skip internal seam edges where the other Algarve land/beach polygon sits on the outside
      if (isAlgarveDry(mx + nx * 0.28, my + ny * 0.28)) continue;
      if (isInBridgeCrossing(mx, my, 0.12)) continue;
      const isNorthGrass = my < 18.2 && mx > 3.2 && mx < 34.8;
      if (isNorthGrass) {
        pushEmbankmentSegment(p0, p1, nx, ny, 0x99bc62, 0xd4be7e, 0x9b8252, 1.35);
      } else {
        pushEmbankmentSegment(p0, p1, nx, ny, 0xf2d996, 0xd9b974, 0x9e8150, 1.45);
      }
    }
  }

  // (b) West Sand Spit dry dune slope
  if (wp.westSandSpit) {
    const pts = getPolyPts(wp.westSandSpit);
    for (let i = 0; i < pts.length; i++) {
      const p0 = ptXY(pts[i]);
      const p1 = ptXY(pts[(i + 1) % pts.length]);
      const mx = (p0.x + p1.x) * 0.5;
      const my = (p0.y + p1.y) * 0.5;
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-5) continue;
      let nx = -dy / len;
      let ny = dx / len;
      if (pointInPolygon(mx + nx * 0.08, my + ny * 0.08, wp.westSandSpit)) {
        nx = -nx;
        ny = -ny;
      }
      if (isAlgarveDry(mx + nx * 0.22, my + ny * 0.22)) continue;
      pushEmbankmentSegment(p0, p1, nx, ny, 0xf0d794, 0xd3b572, 0x9b8052, 1.35);
    }
  }

  // (c) Isar pebble gravel banks
  for (const gb of gravelBanks) {
    const pts = getPolyPts(gb);
    for (let i = 0; i < pts.length; i++) {
      const p0 = ptXY(pts[i]);
      const p1 = ptXY(pts[(i + 1) % pts.length]);
      const mx = (p0.x + p1.x) * 0.5;
      const my = (p0.y + p1.y) * 0.5;
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-5) continue;
      let nx = -dy / len;
      let ny = dx / len;
      if (pointInPolygon(mx + nx * 0.06, my + ny * 0.06, gb)) {
        nx = -nx;
        ny = -ny;
      }
      pushEmbankmentSegment(p0, p1, nx, ny, 0xdcd0b6, 0xbab096, 0x7e7663, 1.25);
    }
  }

  // (d) Park lakes: Olympiasee & Westpark pond (grassy earth banks sloping gently into pond)
  for (const pond of [wp.olympiasee, wp.westparkPond]) {
    if (!pond) continue;
    const pts = getPolyPts(pond);
    for (let i = 0; i < pts.length; i++) {
      const p0 = ptXY(pts[i]);
      const p1 = ptXY(pts[(i + 1) % pts.length]);
      const mx = (p0.x + p1.x) * 0.5;
      const my = (p0.y + p1.y) * 0.5;
      if (isInPier(mx, my)) continue;
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-5) continue;
      let nx = -dy / len;
      let ny = dx / len;
      // Normal must point INTO the pond water
      if (!pointInPolygon(mx + nx * 0.06, my + ny * 0.06, pond)) {
        nx = -nx;
        ny = -ny;
      }
      pushEmbankmentSegment(p0, p1, nx, ny, 0x6ab34b, 0xa28c62, 0x5c5b48, 1.3);
    }
  }

  const embGeo = embBuilder.build();
  if (embGeo) {
    const embMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.95,
      metalness: 0.0,
      bumpMap: groundBumpTex,
      bumpScale: 0.022,
    });
    const embMesh = new THREE.Mesh(embGeo, embMat);
    embMesh.receiveShadow = true;
    grp.add(embMesh);
    disposables.push(embGeo, embMat);
  }

  return { group: grp, quaySegments, embankmentSegments, disposables };
}

// ---------------------------------------------------------------------------
// 5. Dense 7-Blade Grass Carpets & 3-Stem Multi-Petal Wildflowers
// ---------------------------------------------------------------------------
function createArchedGrassTuftGeometry() {
  const pos = [];
  const norm = [];
  const col = [];
  const idx = [];
  const cRoot = new THREE.Color('#357a2e');
  const cMid = new THREE.Color('#5ea83f');
  const cTip = new THREE.Color('#bae864');
  const tmpC = new THREE.Color();

  const bladeCount = 7;
  const segs = 3;

  for (let b = 0; b < bladeCount; b++) {
    const ang = (b / bladeCount) * Math.PI * 2 + ((b * 1.618) % 0.65);
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const px = -sa;
    const pz = ca;

    const rOff = 0.03 + (b % 3) * 0.045;
    const ox = ca * rOff;
    const oz = sa * rOff;
    const h = 0.44 + ((b * 37) % 10) * 0.028; // 0.44 .. 0.69 m
    const lean = 0.14 + ((b * 17) % 5) * 0.038;
    const baseW = 0.068 + (b % 2) * 0.016;

    // Soft upward-blended normal (Palworld / BOTW foliage shading)
    const nVec = new THREE.Vector3(0.24 * ca, 0.94, 0.24 * sa).normalize();

    const startVert = pos.length / 3;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const arch = t * t * lean;
      const y = h * (t - 0.10 * t * t);
      const w = baseW * (1 - t * 0.90);
      const cx = ox + ca * arch;
      const cz = oz + sa * arch;

      if (t < 0.5) tmpC.lerpColors(cRoot, cMid, t * 2);
      else tmpC.lerpColors(cMid, cTip, (t - 0.5) * 2);

      pos.push(cx - px * w, y, cz - pz * w);
      pos.push(cx + px * w, y, cz + pz * w);
      norm.push(nVec.x, nVec.y, nVec.z, nVec.x, nVec.y, nVec.z);
      col.push(tmpC.r, tmpC.g, tmpC.b, tmpC.r, tmpC.g, tmpC.b);
    }
    for (let s = 0; s < segs; s++) {
      const a = startVert + s * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

function createWildflowerClusterGeometries() {
  const sPos = [];
  const sNorm = [];
  const sIdx = [];
  const pPos = [];
  const pNorm = [];
  const pIdx = [];

  const stems = [
    { ang: 0.2, lean: 0.16, h: 0.42 },
    { ang: 2.3, lean: 0.19, h: 0.50 },
    { ang: 4.35, lean: 0.14, h: 0.36 },
  ];

  for (const st of stems) {
    const ca = Math.cos(st.ang);
    const sa = Math.sin(st.ang);
    const px = -sa;
    const pz = ca;
    const bx = ca * 0.05;
    const bz = sa * 0.05;
    const tx = bx + ca * st.lean;
    const tz = bz + sa * st.lean;
    const hw = 0.014;
    const sb = sPos.length / 3;
    sPos.push(
      bx - px * hw, 0, bz - pz * hw,
      bx + px * hw, 0, bz + pz * hw,
      tx + px * hw * 0.7, st.h, tz + pz * hw * 0.7,
      tx - px * hw * 0.7, st.h, tz - pz * hw * 0.7
    );
    for (let k = 0; k < 4; k++) sNorm.push(0.2 * ca, 0.96, 0.2 * sa);
    sIdx.push(sb, sb + 1, sb + 2, sb, sb + 2, sb + 3);

    // 5-petal radial blossom sitting softly tilted atop each stem
    const petals = 5;
    const rOut = 0.115;
    const rIn = 0.025;
    const cy = st.h + 0.015;
    for (let k = 0; k < petals; k++) {
      const a0 = (k / petals) * Math.PI * 2 + st.ang;
      const aL = a0 - 0.42;
      const aR = a0 + 0.42;
      const pb = pPos.length / 3;
      pPos.push(
        tx + Math.cos(a0) * rIn, cy, tz + Math.sin(a0) * rIn,
        tx + Math.cos(aL) * rOut * 0.78, cy + 0.026, tz + Math.sin(aL) * rOut * 0.78,
        tx + Math.cos(a0) * rOut, cy + 0.016, tz + Math.sin(a0) * rOut,
        tx + Math.cos(aR) * rOut * 0.78, cy + 0.026, tz + Math.sin(aR) * rOut * 0.78
      );
      for (let m = 0; m < 4; m++) pNorm.push(0.18 * Math.cos(a0), 0.97, 0.18 * Math.sin(a0));
      pIdx.push(pb, pb + 1, pb + 2, pb, pb + 2, pb + 3);
    }
  }

  const stemGeo = new THREE.BufferGeometry();
  stemGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  stemGeo.setAttribute('normal', new THREE.Float32BufferAttribute(sNorm, 3));
  stemGeo.setIndex(sIdx);

  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
  petalGeo.setAttribute('normal', new THREE.Float32BufferAttribute(pNorm, 3));
  petalGeo.setIndex(pIdx);

  return { stemGeo, petalGeo };
}

// ---------------------------------------------------------------------------
// 6. Procedural Striped Beach Parasol + Twin Loungers & Towels
// ---------------------------------------------------------------------------
const _parasolTexCache = [];
function getParasolStripeTexture(paletteIdx) {
  const palettes = [
    ['#ef5b5b', '#fff8ec'], // coral / cream
    ['#36a3d9', '#f7fbff'], // azure / white
    ['#f5c23d', '#fffdf2'], // lemon / white
    ['#2fb896', '#f4fffb'], // mint / white
    ['#e67e45', '#fff6eb'], // terracotta / cream
  ];
  const key = paletteIdx % palettes.length;
  if (_parasolTexCache[key]) return _parasolTexCache[key];
  const [c1, c2] = palettes[key];
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? c1 : c2;
    ctx.fillRect((i / stripes) * 256, 0, Math.ceil(256 / stripes), 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  _parasolTexCache[key] = tex;
  return tex;
}

function buildBeachUmbrellaSet(idx) {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x8f6239, roughness: 0.82 });
  const canopyMat = new THREE.MeshStandardMaterial({
    map: getParasolStripeTexture(idx),
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xc28f57, roughness: 0.85 });
  const towelPalette = [0xf87171, 0x38bdf8, 0xfacc15, 0x34d399, 0xa78bfa];
  const towelMat = new THREE.MeshStandardMaterial({
    color: towelPalette[idx % towelPalette.length],
    roughness: 0.94,
  });
  const towelMat2 = new THREE.MeshStandardMaterial({
    color: towelPalette[(idx + 2) % towelPalette.length],
    roughness: 0.94,
  });

  // Pole & finial
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.55, 8), poleMat);
  pole.position.y = 1.25;
  pole.castShadow = true;
  g.add(pole);

  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.65, 0.62, 12, 1, true), canopyMat);
  canopy.position.y = 2.38;
  canopy.rotation.z = 0.08 * (idx % 2 === 0 ? 1 : -1);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  g.add(canopy);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), woodMat);
  finial.position.y = 2.71;
  g.add(finial);

  // Twin wooden beach loungers with colorful beach towels
  for (const side of [-1, 1]) {
    const lg = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 1.82), woodMat);
    frame.position.y = 0.28;
    frame.castShadow = true;
    frame.receiveShadow = true;
    lg.add(frame);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.10, 0.68), woodMat);
    back.position.set(0, 0.50, -0.72);
    back.rotation.x = 0.62;
    back.castShadow = true;
    lg.add(back);
    for (const lx of [-0.28, 0.28]) {
      for (const lz of [-0.72, 0.72]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.08), poleMat);
        leg.position.set(lx, 0.14, lz);
        lg.add(leg);
      }
    }
    const towel = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 1.15), side < 0 ? towelMat : towelMat2);
    towel.position.set(0, 0.37, 0.20);
    lg.add(towel);
    lg.position.set(side * 1.05, 0, 0.32);
    lg.rotation.y = side * -0.10;
    g.add(lg);
  }

  return g;
}

// ---------------------------------------------------------------------------
// 7. Stylized 3D Harbor Boats & Yachts (moored at South Harbor & Isar Bay)
// ---------------------------------------------------------------------------
function buildHarborBoat(variant = 0) {
  const g = new THREE.Group();
  const hullColors = [0xf7f5ef, 0x1d4e78, 0xe8e4da, 0xd85a4a];
  const stripeColors = [0x1e5c8e, 0xe9eef4, 0x2b8a78, 0xf8f3e8];
  const isSail = variant % 2 === 0;

  const hullMat = new THREE.MeshStandardMaterial({ color: hullColors[variant % hullColors.length], roughness: 0.36, metalness: 0.06 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: stripeColors[variant % stripeColors.length], roughness: 0.42 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xc2935b, roughness: 0.80 });
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0xfbf9f4, roughness: 0.40 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x3b86b0, roughness: 0.16, metalness: 0.25 });
  const mastMat = new THREE.MeshStandardMaterial({ color: 0xd9dee5, roughness: 0.45, metalness: 0.35 });
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.86, side: THREE.DoubleSide });

  // Tapered boat hull extruded upward from 2D top silhouette
  const halfLen = isSail ? 3.9 : 4.4;
  const halfWid = isSail ? 1.25 : 1.48;
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, halfLen);
  hullShape.quadraticCurveTo(halfWid, halfLen * 0.42, halfWid * 0.94, -halfLen * 0.72);
  hullShape.lineTo(halfWid * 0.62, -halfLen);
  hullShape.lineTo(-halfWid * 0.62, -halfLen);
  hullShape.lineTo(-halfWid * 0.94, -halfLen * 0.72);
  hullShape.quadraticCurveTo(-halfWid, halfLen * 0.42, 0, halfLen);

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 1.05,
    bevelEnabled: true,
    bevelThickness: 0.16,
    bevelSize: 0.10,
    bevelSegments: 2,
  });
  hullGeo.rotateX(Math.PI / 2);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 0.68;
  hull.castShadow = true;
  hull.receiveShadow = true;
  g.add(hull);

  // Decorative accent sheer stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(halfWid * 1.98, 0.22, halfLen * 1.25), stripeMat);
  stripe.position.set(0, 0.42, -0.35);
  g.add(stripe);

  // Warm teak deck inset
  const deckGeo = new THREE.ShapeGeometry(hullShape);
  deckGeo.rotateX(Math.PI / 2);
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.scale.set(0.86, 1, 0.88);
  deck.position.y = 0.86;
  deck.receiveShadow = true;
  g.add(deck);

  // Cabin deckhouse & tinted windshield
  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(isSail ? 1.55 : 2.0, isSail ? 0.72 : 1.02, isSail ? 2.4 : 3.2),
    cabinMat
  );
  cab.position.set(0, isSail ? 1.20 : 1.36, isSail ? -0.35 : -0.15);
  cab.castShadow = true;
  g.add(cab);

  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(isSail ? 1.46 : 1.88, 0.36, 0.14),
    glassMat
  );
  windshield.position.set(0, isSail ? 1.34 : 1.56, isSail ? 0.86 : 1.46);
  windshield.rotation.x = -0.32;
  g.add(windshield);

  if (isSail) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 7.6, 8), mastMat);
    mast.position.set(0, 4.6, 0.35);
    mast.castShadow = true;
    g.add(mast);

    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 3.2, 7), mastMat);
    boom.rotation.x = Math.PI / 2;
    boom.position.set(0, 1.95, -1.25);
    g.add(boom);

    // Furled mainsail silhouette
    const furled = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.1, 8), sailMat);
    furled.rotation.x = Math.PI / 2;
    furled.position.set(0, 2.08, -1.2);
    g.add(furled);

    // Soft jib pennant at bow
    const flagGeo = new THREE.BufferGeometry();
    flagGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([0, 8.2, 0.35, 0, 7.55, 0.35, 0, 7.85, -1.2], 3)
    );
    flagGeo.computeVertexNormals();
    const flag = new THREE.Mesh(flagGeo, stripeMat);
    g.add(flag);
  } else {
    // Cruiser radar arch & roof canopy
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 2.2), cabinMat);
    roof.position.set(0, 2.22, -0.55);
    roof.castShadow = true;
    g.add(roof);
    for (const sx of [-0.82, 0.82]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.9, 6), mastMat);
      strut.position.set(sx, 1.85, -1.35);
      strut.rotation.x = 0.25;
      g.add(strut);
    }
  }

  return g;
}

// ---------------------------------------------------------------------------
// Utility: Measure GLB Prototype & Normalize Height/Width Seated on y = 0
// ---------------------------------------------------------------------------
function normalizeAndSeatProto(scene, target = {}) {
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  let factor = 1.0;
  if (target.height && size.y > 1e-4) {
    factor = target.height / size.y;
  } else if (target.width && Math.max(size.x, size.z) > 1e-4) {
    factor = target.width / Math.max(size.x, size.z);
  }
  const wrapper = new THREE.Group();
  const inner = scene.clone(true);
  inner.scale.setScalar(factor);
  inner.position.set(-center.x * factor, -box.min.y * factor, -center.z * factor);
  wrapper.add(inner);
  return { wrapper, size: size.multiplyScalar(factor) };
}

// ---------------------------------------------------------------------------
// Main Export
// ---------------------------------------------------------------------------
export function buildParksAndCoast3D(blueprint, gltfLoader, spatialField = null) {
  const group = new THREE.Group();
  group.name = 'Stage2ParksAndCoast3D';
  const disposables = [];
  const wp = blueprint.waterPolygons || {};
  const rand = makeRng(0x55aa1234);

  // 1. 4K Multi-Blended Palworld Terrain + PBR Micro BumpMap (NO unlit microMesh overlay!)
  const groundCanvas = buildPalworldGroundCanvas(blueprint);
  const groundTex = new THREE.CanvasTexture(groundCanvas);
  groundTex.colorSpace = THREE.SRGBColorSpace;
  groundTex.anisotropy = 8;
  groundTex.needsUpdate = true;

  const groundBumpTex = createGroundMicroBumpTexture(56, 36);

  const groundGeo = new THREE.PlaneGeometry(WORLD_W, WORLD_H, 1, 1);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    bumpMap: groundBumpTex,
    bumpScale: 0.028,
    roughness: 0.94,
    metalness: 0.0,
    alphaTest: 0.4,
    transparent: false,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.position.set(WORLD_W * 0.5, 0.0, WORLD_H * 0.5);
  ground.receiveShadow = true;
  group.add(ground);
  disposables.push(groundTex, groundBumpTex, groundGeo, groundMat);

  // 2. 380×240 Polygon SDF Shoreline DataTexture + Dot-Free Multi-Octave FBM Water
  const shoreSdfTex = buildShoreSdfTexture(blueprint);
  const waterGeo = new THREE.PlaneGeometry(WORLD_W + 640, WORLD_H + 540, 110, 82);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = createPalworldWaterMaterial(shoreSdfTex);
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(WORLD_W * 0.5, -0.34, WORLD_H * 0.5 + 145);
  group.add(waterMesh);
  disposables.push(shoreSdfTex, waterGeo, waterMat);

  // 3. Watertight 3D Stone Quays & Sloped Sand/Earth Embankments
  const shoreBuilt = buildQuaysAndEmbankments(blueprint, groundBumpTex);
  group.add(shoreBuilt.group);
  disposables.push(...shoreBuilt.disposables);

  // 4. Wooden Piers (wood_planks PBR!)
  const woodMaps = getPalworldSurfaceMaps('wood_planks');
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xc28a52,
    map: woodMaps?.map || null,
    bumpMap: woodMaps?.bumpMap || null,
    roughnessMap: woodMaps?.roughnessMap || null,
    bumpScale: woodMaps?.bumpScale ?? 0.045,
    roughness: 0.86,
    metalness: 0.0,
  });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x6f4725, roughness: 0.92, metalness: 0.0 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd6c39a, roughness: 0.94, metalness: 0.0 });
  disposables.push(woodMat, postMat, ropeMat);

  for (const pr of blueprint.piers || []) {
    const pg = new THREE.Group();
    const len = (pr.length || 1.2) * TILE;
    const wid = (pr.width || 0.34) * TILE;
    const deckGeo = new THREE.BoxGeometry(wid, 0.3, len);
    // Meter-scaled UVs for crisp wood planks
    const uvAttr = deckGeo.attributes.uv;
    const repM = woodMaps?.repeatMeters || 2.4;
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setXY(i, uvAttr.getX(i) * (wid / repM), uvAttr.getY(i) * (len / repM));
    }
    const deck = new THREE.Mesh(deckGeo, woodMat);
    deck.position.y = 0.25;
    deck.castShadow = true;
    deck.receiveShadow = true;
    pg.add(deck);
    disposables.push(deckGeo);

    for (const sxOff of [-wid * 0.44, wid * 0.44]) {
      for (const szOff of [-len * 0.4, 0, len * 0.4]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 1.85, 7), postMat);
        post.position.set(sxOff, 0.02, szOff);
        post.castShadow = true;
        pg.add(post);
      }
      // Low handrail stringer between posts
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, len * 0.80, 6), ropeMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(sxOff, 0.84, 0);
      pg.add(rail);
    }
    pg.position.set(pr.x * TILE, 0, pr.y * TILE);
    pg.rotation.y = pr.yaw || 0;
    group.add(pg);
  }

  // 5. Shared Exclusion Precomputation for Grass, Wildflowers & Nature Props
  const roadBoxes = (blueprint.roadSplines || []).map((r) => {
    const pts = r._table?.points || [];
    const pad = (r.halfWidth || 0.3) + (r.sidewalkWidth || 0.16) + 0.18;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.x - pad < minX) minX = p.x - pad;
      if (p.x + pad > maxX) maxX = p.x + pad;
      if (p.y - pad < minY) minY = p.y - pad;
      if (p.y + pad > maxY) maxY = p.y + pad;
    }
    return { pts, hw: (r.halfWidth || 0.3) + (r.sidewalkWidth || 0.16) + 0.06, minX, maxX, minY, maxY, isRoundabout: !!r.isRoundabout };
  });

  const railPts = blueprint.railSpline?._table?.points || [];
  let railMinX = Infinity;
  let railMaxX = -Infinity;
  let railMinY = Infinity;
  let railMaxY = -Infinity;
  for (let i = 0; i < railPts.length; i++) {
    const p = railPts[i];
    if (p.x < railMinX) railMinX = p.x;
    if (p.x > railMaxX) railMaxX = p.x;
    if (p.y < railMinY) railMinY = p.y;
    if (p.y > railMaxY) railMaxY = p.y;
  }

  const plazas = (blueprint.plazas || []).map((p) => ({ poly: p, bounds: computePolyBounds(p) }));
  const beachBounds = wp.crescentBeach ? computePolyBounds(wp.crescentBeach) : null;
  const spitBounds = wp.westSandSpit ? computePolyBounds(wp.westSandSpit) : null;
  const gravelEntries = (wp.isarGravelBanks || []).map((p) => ({ poly: p, bounds: computePolyBounds(p) }));
  const museumBounds = wp.museumsInsel ? computePolyBounds(wp.museumsInsel) : null;

  const apronObbs = (blueprint.buildingAprons || []).map((ap) => {
    const cy = Math.cos(ap.yaw || 0);
    const sy = Math.sin(ap.yaw || 0);
    return {
      cx: ap.cx,
      cy: ap.cy,
      hw: (ap.w || 0.4) * 0.5,
      hd: (ap.d || 0.4) * 0.5,
      ux: cy,
      uy: -sy,
      vx: sy,
      vy: cy,
      yaw: ap.yaw || 0,
    };
  });

  const isOnAnyApron = (wx, wy, pad = 0.12) => {
    for (let i = 0; i < apronObbs.length; i++) {
      if (obbContainsPoint(apronObbs[i], wx, wy, pad)) return true;
    }
    return false;
  };

  const isOnAnyRoadExact = (wx, wy, extra = 0) => {
    for (let i = 0; i < roadBoxes.length; i++) {
      const rb = roadBoxes[i];
      if (wx < rb.minX - extra || wx > rb.maxX + extra || wy < rb.minY - extra || wy > rb.maxY + extra) continue;
      if (projectPointToPolyline(wx, wy, rb.pts).dist <= rb.hw + extra) return true;
    }
    return false;
  };

  const isOnRailBed = (wx, wy, margin = 0.38) => {
    if (railPts.length < 2) return false;
    if (wx < railMinX - margin || wx > railMaxX + margin || wy < railMinY - margin || wy > railMaxY + margin) return false;
    return projectPointToPolyline(wx, wy, railPts).dist <= margin;
  };

  const isOnPlaza = (wx, wy, pad = 0.08) => {
    for (let i = 0; i < plazas.length; i++) {
      if (pointInPolyFast(wx, wy, plazas[i].poly, plazas[i].bounds, pad)) return true;
    }
    return false;
  };

  const isValidGreenLand = (wx, wy, { buildingPad = 0.20, roadExtra = 0.02, allowSpitEdge = false } = {}) => {
    if (wx < 0.35 || wx > WORLD_UNITS_W - 0.35 || wy < 0.35 || wy > WORLD_UNITS_H - 0.35) return false;
    if (spatialField) {
      if (spatialField.isWaterExact(wx, wy)) return false;
      if (spatialField.isOnRoad(wx, wy) || spatialField.isSidewalk(wx, wy)) return false;
      if (spatialField.containsAnyBuilding(wx, wy, buildingPad)) return false;
    }
    // Exclude open crescent beach sand
    if (wp.crescentBeach && pointInPolyFast(wx, wy, wp.crescentBeach, beachBounds)) return false;
    // Exclude open west sand spit interior (optionally allow tiny dune grass rim)
    if (wp.westSandSpit && pointInPolyFast(wx, wy, wp.westSandSpit, spitBounds)) {
      if (!allowSpitEdge || distanceToPolygonEdge(wx, wy, wp.westSandSpit) > 0.28) return false;
    }
    // Exclude pebble gravel banks & museum paved court
    for (let i = 0; i < gravelEntries.length; i++) {
      if (pointInPolyFast(wx, wy, gravelEntries[i].poly, gravelEntries[i].bounds)) return false;
    }
    if (wp.museumsInsel && pointInPolyFast(wx, wy, wp.museumsInsel, museumBounds)) {
      if (wy > 8.95 && wy < 10.3) return false;
    }
    if (isOnPlaza(wx, wy, 0.08)) return false;
    if (isOnAnyApron(wx, wy, 0.12)) return false;
    if (isOnRailBed(wx, wy, 0.38)) return false;
    if (isOnAnyRoadExact(wx, wy, roadExtra)) return false;
    return true;
  };

  // 6. Dense Wind-Swaying 7-Blade Grass Carpets (4,500) & 3-Stem Wildflowers (900)
  const grassTarget = 4500;
  const flowerTarget = 900;

  const tuftGeo = createArchedGrassTuftGeometry();
  const grassUniforms = { uTime: { value: 0 } };
  const tuftMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  tuftMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
float _wx = instanceMatrix[3][0];
float _wz = instanceMatrix[3][2];
float _bend = pow(max(position.y, 0.0), 1.35);
transformed.x += sin(uTime * 1.9 + _wx * 0.14 + _wz * 0.11) * 0.16 * _bend;
transformed.z += cos(uTime * 1.4 + _wx * 0.09 - _wz * 0.13) * 0.09 * _bend;`
      );
  };

  const grassInst = new THREE.InstancedMesh(tuftGeo, tuftMat, grassTarget);
  grassInst.frustumCulled = false;
  grassInst.receiveShadow = true;

  const { stemGeo, petalGeo } = createWildflowerClusterGeometries();
  const stemMat = new THREE.MeshStandardMaterial({
    color: 0x459238,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const petalMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const stemInst = new THREE.InstancedMesh(stemGeo, stemMat, flowerTarget);
  const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, flowerTarget);
  stemInst.frustumCulled = false;
  petalInst.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const flowerPalette = [0xf9a8d4, 0xfde047, 0xbae6fd, 0xe9d5ff].map((h) => new THREE.Color(h));
  const parkList = blueprint.parkZones || [];

  let gi = 0;
  let fi = 0;
  const maxAttempts = 55000;
  for (let attempt = 0; attempt < maxAttempts && (gi < grassTarget || fi < flowerTarget); attempt++) {
    let wx;
    let wy;
    if (attempt % 4 === 0 && parkList.length > 0) {
      const pz = parkList[attempt % parkList.length];
      if (pz.biome === 'beach') continue;
      const pb = computePolyBounds(pz.polygon);
      wx = pb.minX + rand() * (pb.maxX - pb.minX);
      wy = pb.minY + rand() * (pb.maxY - pb.minY);
      if (!pointInPolyFast(wx, wy, pz.polygon, pb)) continue;
    } else {
      wx = 0.4 + rand() * (WORLD_UNITS_W - 0.8);
      wy = 0.4 + rand() * (WORLD_UNITS_H - 0.8);
    }

    if (!isValidGreenLand(wx, wy, { buildingPad: 0.20, roadExtra: 0.02, allowSpitEdge: true })) continue;

    // Subtle organic meadow clumpiness using value modulation
    const patch = Math.sin(wx * 0.72) * Math.cos(wy * 0.68);
    if (gi < grassTarget) {
      const sc = 0.84 + rand() * 0.56;
      dummy.position.set(wx * TILE, 0, wy * TILE);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(sc, sc * (0.88 + rand() * 0.32), sc);
      dummy.updateMatrix();
      grassInst.setMatrixAt(gi, dummy.matrix);

      // Gentle per-instance Palworld meadow tinting (deep forest cool vs sunlit chartreuse)
      const isForestEast = wx > 27.5 && wy < 11.5;
      if (isForestEast) {
        tmpColor.setRGB(0.76 + rand() * 0.14, 0.84 + rand() * 0.12, 0.74 + rand() * 0.12);
      } else if (patch > 0.25) {
        tmpColor.setRGB(1.0 + rand() * 0.10, 0.98 + rand() * 0.10, 0.84 + rand() * 0.10);
      } else {
        tmpColor.setRGB(0.86 + rand() * 0.16, 0.92 + rand() * 0.12, 0.84 + rand() * 0.14);
      }
      grassInst.setColorAt(gi, tmpColor);
      gi++;
    }

    // Natural meadow flower patches (avoid dense forest interior)
    const allowFlower = fi < flowerTarget && rand() < (patch > 0.05 ? 0.30 : 0.14) && !(wx > 31.5 && wy < 9.5 && rand() < 0.7);
    if (allowFlower) {
      const fsc = 0.86 + rand() * 0.44;
      dummy.position.set((wx + (rand() - 0.5) * 0.06) * TILE, 0, (wy + (rand() - 0.5) * 0.06) * TILE);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(fsc);
      dummy.updateMatrix();
      stemInst.setMatrixAt(fi, dummy.matrix);
      petalInst.setMatrixAt(fi, dummy.matrix);
      petalInst.setColorAt(fi, flowerPalette[(fi + (patch > 0 ? 1 : 0)) % flowerPalette.length]);
      fi++;
    }
  }

  grassInst.count = gi;
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  stemInst.count = fi;
  stemInst.instanceMatrix.needsUpdate = true;
  petalInst.count = fi;
  petalInst.instanceMatrix.needsUpdate = true;
  if (petalInst.instanceColor) petalInst.instanceColor.needsUpdate = true;

  group.add(grassInst, stemInst, petalInst);
  disposables.push(tuftGeo, tuftMat, stemGeo, stemMat, petalGeo, petalMat);

  // 7. Real 3D Trees + Soft Ground AO Discs
  let treeCount = 0;
  const treesByKey = new Map();
  for (const t of blueprint.trees || []) {
    const key = t.modelKey || 'tree_oak_1';
    if (!treesByKey.has(key)) treesByKey.set(key, []);
    treesByKey.get(key).push(t);
    const tx = t.x ?? t.wx;
    const ty = t.y ?? t.wy;
    if (Number.isFinite(tx) && Number.isFinite(ty)) {
      const ao = createSoftGroundAoDisc(1.85, 1.85, 0.28);
      ao.position.set(tx * TILE, 0.035, ty * TILE);
      group.add(ao);
    }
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

  // 8. Nature Props (bush_flowers, flowers_clump, rock & offshore sea-stack clusters)
  let naturePropsLoaded = 0;
  const existingTreePts = (blueprint.trees || []).map((t) => ({ x: t.x ?? t.wx, y: t.y ?? t.wy }));
  const placedPropPts = [];

  const isPropClear = (wx, wy, minTree = 0.28, minProp = 0.36) => {
    for (let i = 0; i < existingTreePts.length; i++) {
      if (Math.hypot(wx - existingTreePts[i].x, wy - existingTreePts[i].y) < minTree) return false;
    }
    for (let i = 0; i < placedPropPts.length; i++) {
      if (Math.hypot(wx - placedPropPts[i].x, wy - placedPropPts[i].y) < minProp) return false;
    }
    return true;
  };

  // Seeded placement for bush_flowers (~85 total)
  const bushSpots = [];
  for (const rb of blueprint.roundabouts || []) {
    const cx = rb.cx ?? rb.x;
    const cy = rb.cy ?? rb.y;
    if (Number.isFinite(cx) && Number.isFinite(cy)) {
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + 0.4;
        const bx = cx + Math.cos(a) * 0.32;
        const by = cy + Math.sin(a) * 0.32;
        if (!spatialField?.containsAnyBuilding(bx, by, 0.1)) {
          bushSpots.push({ x: bx, y: by, scale: 0.9 + rand() * 0.35, yaw: rand() * Math.PI * 2, variant: k % 2 });
          placedPropPts.push({ x: bx, y: by });
        }
      }
    }
  }
  for (let attempt = 0; attempt < 18000 && bushSpots.length < 85; attempt++) {
    const wx = 0.5 + rand() * (WORLD_UNITS_W - 1.0);
    const wy = 0.5 + rand() * (WORLD_UNITS_H - 1.0);
    if (!isValidGreenLand(wx, wy, { buildingPad: 0.28, roadExtra: 0.14 })) continue;
    if (!isPropClear(wx, wy, 0.34, 0.65)) continue;
    bushSpots.push({ x: wx, y: wy, scale: 0.85 + rand() * 0.55, yaw: rand() * Math.PI * 2, variant: bushSpots.length % 2 });
    placedPropPts.push({ x: wx, y: wy });
  }

  // Seeded placement for flowers_clump (~90 total)
  const clumpSpots = [];
  for (let attempt = 0; attempt < 18000 && clumpSpots.length < 90; attempt++) {
    const wx = 0.5 + rand() * (WORLD_UNITS_W - 1.0);
    const wy = 0.5 + rand() * (WORLD_UNITS_H - 1.0);
    if (!isValidGreenLand(wx, wy, { buildingPad: 0.22, roadExtra: 0.08 })) continue;
    if (!isPropClear(wx, wy, 0.24, 0.42)) continue;
    clumpSpots.push({ x: wx, y: wy, scale: 0.85 + rand() * 0.6, yaw: rand() * Math.PI * 2, variant: clumpSpots.length % 2 });
    placedPropPts.push({ x: wx, y: wy });
  }

  // Seeded placement for land rocks (~50 total in Bavarian Forest, Heidelberg slopes, park edges & capes)
  const rockSpots = [];
  for (let attempt = 0; attempt < 18000 && rockSpots.length < 50; attempt++) {
    let wx;
    let wy;
    const mode = attempt % 4;
    if (mode === 0) {
      // Bavarian Forest
      wx = 28.0 + rand() * 9.0;
      wy = 0.8 + rand() * 12.2;
    } else if (mode === 1) {
      // Heidelberg slopes
      wx = 0.6 + rand() * 6.5;
      wy = 0.6 + rand() * 5.2;
    } else if (mode === 2) {
      // Algarve coastal capes
      wx = rand() < 0.5 ? 2.4 + rand() * 2.2 : 33.4 + rand() * 2.0;
      wy = 17.7 + rand() * 2.6;
    } else {
      // Park edges across city
      const pz = parkList[attempt % Math.max(1, parkList.length)];
      if (!pz || pz.biome === 'beach') continue;
      const pb = computePolyBounds(pz.polygon);
      wx = pb.minX + rand() * (pb.maxX - pb.minX);
      wy = pb.minY + rand() * (pb.maxY - pb.minY);
      if (!pointInPolyFast(wx, wy, pz.polygon, pb)) continue;
    }
    if (!isValidGreenLand(wx, wy, { buildingPad: 0.34, roadExtra: 0.18 })) continue;
    if (!isPropClear(wx, wy, 0.32, 0.72)) continue;
    const isCape = wy > 17.5;
    rockSpots.push({
      x: wx,
      y: wy,
      scale: isCape ? 1.35 + rand() * 0.9 : 0.75 + rand() * 0.85,
      yaw: rand() * Math.PI * 2,
      kind: isCape ? 'rock_coast' : rockSpots.length % 2 === 0 ? 'rock_1' : 'rock_2',
    });
    placedPropPts.push({ x: wx, y: wy });
  }

  const placeNatureBatch = (modelKey, spots, targetOpts) => {
    if (!gltfLoader || spots.length === 0) return;
    gltfLoader.load(
      `./assets/models/nature/${modelKey}.glb`,
      (gltf) => {
        applyPalworldStyle(gltf.scene, 'nature', { rimStrength: 0.14 });
        const { wrapper } = normalizeAndSeatProto(gltf.scene, targetOpts);
        for (const sp of spots) {
          const inst = wrapper.clone(true);
          inst.position.set(sp.x * TILE, targetOpts.yOffset || 0, sp.y * TILE);
          inst.rotation.y = sp.yaw;
          inst.scale.setScalar(sp.scale);
          group.add(inst);
          naturePropsLoaded++;
        }
      },
      undefined,
      () => {}
    );
  };

  placeNatureBatch('bush_flowers_1', bushSpots.filter((s) => s.variant === 0), { height: 1.25 });
  placeNatureBatch('bush_flowers_2', bushSpots.filter((s) => s.variant === 1), { height: 1.15 });
  placeNatureBatch('flowers_clump_1', clumpSpots.filter((s) => s.variant === 0), { height: 0.55 });
  placeNatureBatch('flowers_clump_2', clumpSpots.filter((s) => s.variant === 1), { height: 0.52 });
  placeNatureBatch('rock_1', rockSpots.filter((s) => s.kind === 'rock_1'), { height: 1.15, yOffset: -0.06 });
  placeNatureBatch('rock_2', rockSpots.filter((s) => s.kind === 'rock_2'), { height: 1.0, yOffset: -0.06 });
  placeNatureBatch('rock_coast', rockSpots.filter((s) => s.kind === 'rock_coast'), { height: 1.85, yOffset: -0.14 });

  // Offshore sea-stack & sea-arch multi-rock coastal clusters (replaces single blob dodecahedrons!)
  const offshoreList = (wp.offshoreRocks || []).filter((rk) => Number.isFinite(rk?.x) && Number.isFinite(rk?.y));
  if (gltfLoader && offshoreList.length > 0) {
    gltfLoader.load(
      './assets/models/nature/rock_coast.glb',
      (gltf) => {
        applyPalworldStyle(gltf.scene, 'nature', { rimStrength: 0.16 });
        const { wrapper } = normalizeAndSeatProto(gltf.scene, { height: 1.0 });
        for (let i = 0; i < offshoreList.length; i++) {
          const rk = offshoreList[i];
          const cg = new THREE.Group();
          const spanX = Math.max(4.5, (rk.rx || 0.7) * TILE * 1.45);
          const spanZ = Math.max(3.8, (rk.ry || 0.5) * TILE * 1.45);
          const peakH = Math.max(5.5, rk.height || 7.5);

          if (rk.kind === 'sea_arch') {
            // Twin pillars + spanning weathered limestone arch bridge
            for (const side of [-1, 1]) {
              const pillar = wrapper.clone(true);
              pillar.scale.set(spanX * 0.42, peakH * 0.96, spanZ * 0.65);
              pillar.position.set(side * spanX * 0.34, -1.2, side * 0.5);
              pillar.rotation.y = side * 0.8 + i * 0.5;
              cg.add(pillar);
            }
            const lintel = wrapper.clone(true);
            lintel.scale.set(spanX * 0.92, peakH * 0.34, spanZ * 0.52);
            lintel.position.set(0, peakH * 0.58, 0);
            lintel.rotation.z = 0.06;
            cg.add(lintel);
            naturePropsLoaded += 3;
          } else {
            // Multi-rock cluster (3 overlapping varied coastal spires)
            const parts = [
              { ox: 0, oz: 0, sx: 0.58, sy: 1.0, sz: 0.58, ry: i * 1.1 },
              { ox: spanX * 0.28, oz: -spanZ * 0.16, sx: 0.44, sy: 0.68, sz: 0.42, ry: i * 2.1 + 1.2 },
              { ox: -spanX * 0.26, oz: spanZ * 0.18, sx: 0.40, sy: 0.56, sz: 0.44, ry: i * 0.7 + 2.5 },
            ];
            for (const pt of parts) {
              const rock = wrapper.clone(true);
              rock.scale.set(spanX * pt.sx, peakH * pt.sy, spanZ * pt.sz);
              rock.position.set(pt.ox, -1.1, pt.oz);
              rock.rotation.y = pt.ry;
              cg.add(rock);
              naturePropsLoaded++;
            }
          }
          cg.position.set(rk.x * TILE, 0, rk.y * TILE);
          group.add(cg);
        }
      },
      undefined,
      () => {}
    );
  }

  // 9. ALL blueprint.streetFurniture (streetlight, lantern, bench, fountain + water disc, beach_umbrella)
  let streetFurnitureLoaded = 0;
  const fountainDiscs = [];
  const sfItems = blueprint.streetFurniture || [];

  const sfByKind = { streetlight: [], lantern: [], bench: [], fountain: [], beach_umbrella: [] };
  for (const it of sfItems) {
    if (sfByKind[it.kind]) sfByKind[it.kind].push(it);
  }

  // Procedural striped parasols + twin loungers immediately visible
  sfByKind.beach_umbrella.forEach((it, idx) => {
    const umb = buildBeachUmbrellaSet(idx);
    umb.position.set(it.x * TILE, 0, it.y * TILE);
    umb.rotation.y = it.yaw || 0;
    group.add(umb);
    const ao = createSoftGroundAoDisc(1.55, 1.55, 0.20);
    ao.position.set(it.x * TILE, 0.032, it.y * TILE);
    group.add(ao);
    streetFurnitureLoaded++;
  });

  const loadFurnitureBatch = (kind, fileName, normOpts, decorateFn = null) => {
    const list = sfByKind[kind];
    if (!gltfLoader || !list || list.length === 0) return;
    gltfLoader.load(
      `./assets/models/props/${fileName}`,
      (gltf) => {
        applyPalworldStyle(gltf.scene, 'building', { rimStrength: 0.12 });
        const { wrapper, size } = normalizeAndSeatProto(gltf.scene, normOpts);
        for (const it of list) {
          const inst = wrapper.clone(true);
          inst.position.set(it.x * TILE, 0, it.y * TILE);
          inst.rotation.y = it.yaw || 0;
          if (decorateFn) decorateFn(inst, size, it);
          group.add(inst);
          streetFurnitureLoaded++;
        }
      },
      undefined,
      () => {}
    );
  };

  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffefb8 });
  const glowGeo = new THREE.SphereGeometry(0.068, 8, 6);
  const fountainWaterMat = new THREE.MeshStandardMaterial({
    color: 0x3ed8cf,
    roughness: 0.16,
    metalness: 0.08,
    transparent: true,
    opacity: 0.86,
  });
  disposables.push(glowMat, glowGeo, fountainWaterMat);

  loadFurnitureBatch('streetlight', 'streetlight.glb', { height: 3.6 }, (inst, size) => {
    const bulb = new THREE.Mesh(glowGeo, glowMat);
    bulb.scale.set(1.15, 0.45, 0.85);
    bulb.position.set(-size.x * 0.10, size.y * 0.946, 0);
    inst.add(bulb);
  });

  loadFurnitureBatch('lantern', 'lantern.glb', { height: 2.7 }, (inst, size) => {
    const bulb = new THREE.Mesh(glowGeo, glowMat);
    bulb.scale.setScalar(0.82);
    bulb.position.set(0, size.y * 0.92, 0);
    inst.add(bulb);
  });

  loadFurnitureBatch('bench', 'bench.glb', { width: 1.65 });

  loadFurnitureBatch('fountain', 'fountain.glb', { width: 3.8 }, (inst, size, it) => {
    const discGeo = new THREE.CircleGeometry(1.38, 24);
    discGeo.rotateX(-Math.PI / 2);
    const disc = new THREE.Mesh(discGeo, fountainWaterMat);
    disc.position.y = Math.max(0.55, size.y * 0.34);
    inst.add(disc);
    fountainDiscs.push({ mesh: disc, baseY: disc.position.y, phase: (it.x || 0) * 0.7 });
    disposables.push(discGeo);
  });

  // 10. 4 Gentle Bobbing Stylized 3D Harbor Boats / Yachts
  const boatConfigs = [
    { x: 11.15, y: 22.05, yaw: 0.38, variant: 0 },  // moored near Algarve-Steg West
    { x: 26.45, y: 22.05, yaw: -0.46, variant: 1 }, // moored near Algarve-Steg Ost (clear of east_coast_bridge & rocks)
    { x: 14.35, y: 16.55, yaw: 1.52, variant: 2 },  // calm Isar bay strait
    { x: 19.15, y: 22.65, yaw: 2.05, variant: 3 },  // open south sea bay
  ];
  const boats = [];
  for (let i = 0; i < boatConfigs.length; i++) {
    const bc = boatConfigs[i];
    const boat = buildHarborBoat(bc.variant);
    boat.position.set(bc.x * TILE, -0.34, bc.y * TILE);
    boat.rotation.y = bc.yaw;
    group.add(boat);
    boats.push({ mesh: boat, baseY: -0.34, baseYaw: bc.yaw, phase: i * 1.65 });
  }

  function update(tSec = 0) {
    waterMat.uniforms.uTime.value = tSec;
    grassUniforms.uTime.value = tSec;
    for (let i = 0; i < boats.length; i++) {
      const b = boats[i];
      b.mesh.position.y = b.baseY + Math.sin(tSec * 1.15 + b.phase) * 0.14;
      b.mesh.rotation.z = Math.sin(tSec * 0.92 + b.phase * 1.3) * 0.045;
      b.mesh.rotation.x = Math.cos(tSec * 0.78 + b.phase * 0.8) * 0.03;
    }
    for (let i = 0; i < fountainDiscs.length; i++) {
      const fd = fountainDiscs[i];
      fd.mesh.position.y = fd.baseY + Math.sin(tSec * 3.1 + fd.phase) * 0.025;
      const sc = 1.0 + Math.sin(tSec * 2.4 + fd.phase) * 0.02;
      fd.mesh.scale.set(sc, 1, sc);
    }
  }

  function dispose() {
    for (const d of disposables) d.dispose?.();
  }

  return {
    group,
    update,
    counts: {
      grassTufts: gi,
      wildflowers: fi,
      totalTrees: (blueprint.trees || []).length,
      getLoadedTrees: () => treeCount,
      quaySegments: shoreBuilt.quaySegments,
      embankmentSegments: shoreBuilt.embankmentSegments,
      getStreetFurnitureLoaded: () => streetFurnitureLoaded,
      getNaturePropsLoaded: () => naturePropsLoaded,
    },
    dispose,
  };
}
