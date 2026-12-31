// Project Love Fighter v3.7.0 — Palworld Stylized-PBR Parks, Coast, SDF Water, Quays & Living Nature
// Renders:
//  - 4K multi-blended Palworld terrain canvas (4096×2560) with sun-baked loam splats, tree dapples & PBR micro bumpMap
//  - 380×240 Polygon SDF shoreline DataTexture + 100% dot-free 3-octave FBM water shader with animated organic surf
//  - Watertight outward-wound 3D stone quays (Uferkais) & sloped sand/gravel/grass embankments (Uferböschungen)
//  - Dense wind-swaying 7-blade 3D grass carpets (4,500 instances) & 3-stem multi-petal wildflowers (900 instances)
//  - Quaternius 3D trees + soft ground AO discs, nature props (bushes, flower clumps, rocks & sea-stack clusters),
//    4 gentle bobbing harbor yachts, wood_planks PBR piers & ALL blueprint.streetFurniture (lamps, benches, fountains, parasols)

import * as THREE from 'three';
import * as HeightField from '../schema/heightField.js';
import {
  applyPalworldStyle,
  attachPalworldRimShader,
  createPath3DCurbMaterial,
  createSoftDirtSkirtMaterial,
  createSoftGroundAoDisc,
  ensureArchitecturalUVs,
  getPalworldSurfaceMaps,
} from './palworldMaterials.js';
import {
  buildArcLengthTable,
  createObb,
  distanceToPolygonEdge,
  obbContainsPoint,
  pointInPolygon,
  projectPointToPolyline,
  sampleByArcLength,
} from '../spline/splineMath.js';
import { HONEY_CLUTTER_LAYER } from '../honeyPostProcessing3D.js';
import {
  clearRegisteredHoneyStreetlamps,
  registerHoneyStreetlamp,
  getStreetlampFresnelConeMaterial,
  getStreetlampHdrBulbMaterial,
} from '../atmosphere3D.js';

const getBaseElev = (wx, wy, bp) =>
  typeof HeightField.getTerrainBaseElevation === 'function'
    ? HeightField.getTerrainBaseElevation(wx, wy, bp)
    : 0;

const getMeshElev = (wx, wy, bp) =>
  typeof HeightField.getTerrainMeshElevation === 'function'
    ? HeightField.getTerrainMeshElevation(wx, wy, bp)
    : getBaseElev(wx, wy, bp);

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

  // Hillside Cliff / Sandstone Contour Shading & Sunlit Chartreuse Ridge Highlights (Palworld 3D Hills)
  // Sample getBaseElev across a coarse grid BEFORE water cutouts so 3D hills (Schlosshügel Heidelberg,
  // Olympiaberg, Helmut, Werner & forest bluffs) show sculpted #b89b72 / #9c8362 rock flanks & sunlit ridges.
  {
    const SANDSTONE_WARM = '184,155,114'; // #b89b72
    const GRANITE_CLIFF = '156,131,98';   // #9c8362
    const NECKAR_SANDSTONE = '178,136,98';
    const RIDGE_CHARTREUSE = '166,222,92';
    const bpW = bp.width || WORLD_UNITS_W;
    const bpH = bp.height || WORLD_UNITS_H;
    const step = 0.28;
    const eps = 0.25;
    for (let gy = 0.28; gy < bpH - 0.28; gy += step) {
      for (let gx = 0.28; gx < bpW - 0.28; gx += step) {
        const wx = gx + (rand() - 0.5) * 0.12;
        const wy = gy + (rand() - 0.5) * 0.12;
        const eC = getBaseElev(wx, wy, bp);
        if (eC <= 0.02) continue;

        const eL = getBaseElev(wx - eps, wy, bp);
        const eR = getBaseElev(wx + eps, wy, bp);
        const eU = getBaseElev(wx, wy - eps, bp);
        const eD = getBaseElev(wx, wy + eps, bp);
        const dxE = eR - eL;
        const dyE = eD - eU;
        const slopeGrad = Math.hypot(dxE, dyE);

        if (slopeGrad > 0.35) {
          const contourAng = Math.atan2(dyE, dxE) + Math.PI * 0.5 + (rand() - 0.5) * 0.26;
          const cliffT = Math.min(1, (slopeGrad - 0.35) / 0.65);
          const isHeidelberg = wx < 9.5 && wy < 7.8;
          const isShadedFlank = dxE + dyE > 0.06 || wx > 26.5;
          let rockRgb = isShadedFlank
            ? (rand() < 0.65 ? GRANITE_CLIFF : SANDSTONE_WARM)
            : (rand() < 0.72 ? SANDSTONE_WARM : GRANITE_CLIFF);
          if (isHeidelberg && slopeGrad > 0.52 && rand() < 0.36) {
            rockRgb = NECKAR_SANDSTONE;
          }
          const rx = (0.34 + rand() * 0.30) * sx;
          const ry = (0.17 + rand() * 0.17) * sy;
          const alpha = (0.17 + cliffT * 0.26) * (0.84 + rand() * 0.28);
          splatRadial(ctx, wx * sx, wy * sy, rx, ry, contourAng, rockRgb, alpha, 0.54);
        } else if (slopeGrad > 0.16 && rand() < 0.38) {
          // Sun-dappled mid-slope transition mottling
          const sunFacing = dxE + dyE <= 0;
          const mr = (0.38 + rand() * 0.36) * sx;
          splatRadial(
            ctx,
            wx * sx,
            wy * sy,
            mr,
            mr * (0.66 + rand() * 0.32),
            rand() * Math.PI,
            sunFacing ? '148,210,88' : '58,118,50',
            0.12 + rand() * 0.10,
            0.5
          );
        }

        // Sunlit chartreuse ridge & hilltop highlights
        if (eC > 1.15 && slopeGrad < 0.64 && rand() < 0.58) {
          const ridgeT = Math.min(1, (eC - 1.15) / 2.5);
          const rr = (0.42 + rand() * 0.46) * sx;
          splatRadial(
            ctx,
            wx * sx,
            wy * sy,
            rr,
            rr * (0.68 + rand() * 0.34),
            rand() * Math.PI,
            RIDGE_CHARTREUSE,
            0.12 + ridgeT * 0.18,
            0.46
          );
        }
      }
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

  // Note: Park paths are rendered as true subdivided 3D cobble ribbons with granite curbs
  // in buildCurvedParkPaths3D, so we omit flat 2D cream strokes on groundCanvas to prevent hillside offset smears.

  // Mirror regional stone/cobble/sandstone footprints under ALL 24 plazas so distant LOD/edge seams
  // never bleed bright green grass beneath any civic, Heidelberg, Museumsinsel, or Algarve plaza.
  const paintNamedStonePlaza = (plzObj, fillCol, edgeRgba) => {
    const poly = plzObj?.polygon || plzObj;
    if (!poly) return;
    strokePolyPath(ctx, poly, sx, sy, 0.08 * sx, edgeRgba);
    if (tracePolyPath(ctx, poly, sx, sy)) {
      ctx.fillStyle = fillCol;
      ctx.fill();
    }
  };
  const plazaMetaByPoly = new Map();
  for (const lp of bp.landmarkPlazas || []) {
    if (lp?.polygon) plazaMetaByPoly.set(lp.polygon, lp);
  }
  for (const sb of bp.subwayBays || []) {
    if (sb?.polygon) plazaMetaByPoly.set(sb.polygon, sb);
  }
  const paintAllRegionalPlazaGroundTints = (onlyIslandsAndSouth = false) => {
    const seenPolys = new Set();
    const candidates = [
      ...(bp.landmarkPlazas || []),
      ...(bp.heidelbergCobblePlazas || []),
      ...(bp.subwayBays || []),
      bp.cafeSchwabingTerrace,
      bp.oktoberfestPlaza,
      ...(bp.plazas || []),
    ].filter(Boolean);
    for (const item of candidates) {
      const poly = item?.polygon || item;
      if (!poly || seenPolys.has(poly)) continue;
      seenPolys.add(poly);
      const meta = plazaMetaByPoly.get(poly) || item;
      const bounds = computePolyBounds(poly);
      const cy = Number.isFinite(meta?.cy) ? meta.cy : (bounds.minY + bounds.maxY) * 0.5;
      const cx = Number.isFinite(meta?.cx) ? meta.cx : (bounds.minX + bounds.maxX) * 0.5;
      const isIslandOrSouth =
        cy >= 16.5 || (wp.museumsInsel && pointInPolygon(cx, cy, wp.museumsInsel));
      if (onlyIslandsAndSouth && !isIslandOrSouth) continue;

      const surface = meta?.surface || poly?.surface || '';
      const id = String(meta?.id || '');
      if (surface === 'heidelberg_cobble' || id.includes('heidelberg') || id === 'schloss_plaza' || id === 'helmut_plaza') {
        paintNamedStonePlaza(poly, '#c9b79f', 'rgba(182, 162, 134, 0.45)');
      } else if (surface === 'coastal_sandstone' || cy >= 16.8) {
        paintNamedStonePlaza(poly, '#e6d2a4', 'rgba(206, 184, 134, 0.46)');
      } else if (surface === 'cafe_terrace' || id.includes('cafe_schwabing')) {
        paintNamedStonePlaza(poly, '#d8ccb8', 'rgba(196, 184, 164, 0.45)');
      } else if (id.includes('oktoberfest')) {
        paintNamedStonePlaza(poly, '#d2c2a3', 'rgba(188, 170, 138, 0.42)');
      } else {
        paintNamedStonePlaza(poly, '#dbd3c3', 'rgba(194, 184, 166, 0.42)');
      }
    }
  };
  paintAllRegionalPlazaGroundTints(false);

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
  paintAllRegionalPlazaGroundTints(true);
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
  let swapped = false;
  if (dot < 0) {
    [ax, bx] = [bx, ax];
    [az, bz] = [bz, az];
    swapped = true;
  }
  return { ax, az, bx, bz, nx: unx, nz: unz, segLenM: Math.hypot(bx - ax, bz - az), swapped };
}

function buildQuaysAndEmbankments(bp, groundBumpTex) {
  const grp = new THREE.Group();
  grp.name = 'ShorelineQuaysAndEmbankments';
  const disposables = [];
  const renderedQuaySegments = [];
  const wp = bp.waterPolygons || {};

  // v3.9 Modul 3.1: clip shoreline walls against EVERY road corridor (bridges + bridgehead roads such as
  // `algarve_prom`), not just bridges — a quay wall must never cross a carriageway or sidewalk.
  const bridgeRoads = (bp.roadSplines || []).filter(
    (r) => !r.isStairway && r._table?.points?.length > 1
  );
  const railBridgePts = bp.railBridgeSpan?.points || [];
  const gravelBanks = wp.isarGravelBanks || [];
  const piers = bp.piers || [];
  const isarPoly = wp.isar || null;
  const straitPoly = Array.isArray(wp.straitAndSea) ? wp.straitAndSea[0] : wp.straitAndSea;

  // Precompute exact bridgehead cutout envelopes: carriageway + both sidewalks + 0.025u (0.25m) flush abutment margin
  const bridgeCutSpecs = bridgeRoads.map((b) => {
    const pts = b._table.points;
    const cutDist = (b.halfWidth || 0.36) + (b.sidewalkWidth || 0) + 0.025;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.x - cutDist < minX) minX = p.x - cutDist;
      if (p.x + cutDist > maxX) maxX = p.x + cutDist;
      if (p.y - cutDist < minY) minY = p.y - cutDist;
      if (p.y + cutDist > maxY) maxY = p.y + cutDist;
    }
    return { id: b.id, pts, cutDist, minX, maxX, minY, maxY };
  });

  let railCutSpec = null;
  if (railBridgePts.length > 1) {
    const cutDist = 0.36;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < railBridgePts.length; i++) {
      const p = ptXY(railBridgePts[i]);
      if (p.x - cutDist < minX) minX = p.x - cutDist;
      if (p.x + cutDist > maxX) maxX = p.x + cutDist;
      if (p.y - cutDist < minY) minY = p.y - cutDist;
      if (p.y + cutDist > maxY) maxY = p.y + cutDist;
    }
    railCutSpec = { pts: railBridgePts, cutDist, minX, maxX, minY, maxY };
  }

  const isInExactBridgeCutout = (wx, wy) => {
    for (let i = 0; i < bridgeCutSpecs.length; i++) {
      const bs = bridgeCutSpecs[i];
      if (wx < bs.minX || wx > bs.maxX || wy < bs.minY || wy > bs.maxY) continue;
      if (projectPointToPolyline(wx, wy, bs.pts).dist < bs.cutDist) return true;
    }
    if (
      railCutSpec &&
      wx >= railCutSpec.minX &&
      wx <= railCutSpec.maxX &&
      wy >= railCutSpec.minY &&
      wy <= railCutSpec.maxY
    ) {
      if (projectPointToPolyline(wx, wy, railCutSpec.pts).dist < railCutSpec.cutDist) return true;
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
      if (
        Math.abs(lx) <= (pr.width || 0.3) * 0.5 + 0.10 &&
        Math.abs(lz) <= (pr.length || 1.0) * 0.5 + 0.12
      ) {
        return true;
      }
    }
    return false;
  };

  /**
   * True geometric segment-clipping helper: subdivides & clips ANY shoreline segment (p0, p1)
   * against all bridge corridors (and optional pier footprints) using <= 0.04u sub-stepping
   * + 16-iteration binary search (< 1e-4u precision) at entry/exit cut planes.
   */
  const clipQuaySegmentOutsideBridges = (p0, p1, includePiers = false) => {
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const segLen = Math.hypot(dx, dy);
    if (segLen < 1e-5) return [];

    const isBlocked = includePiers
      ? (wx, wy) => isInExactBridgeCutout(wx, wy) || isInPier(wx, wy)
      : isInExactBridgeCutout;

    const steps = Math.max(2, Math.ceil(segLen / 0.04));
    const refineBoundary = (tA, blockedA, tB) => {
      let lo = tA;
      let hi = tB;
      for (let it = 0; it < 16; it++) {
        const mid = (lo + hi) * 0.5;
        if (isBlocked(p0.x + dx * mid, p0.y + dy * mid) === blockedA) {
          lo = mid;
        } else {
          hi = mid;
        }
      }
      // Always pick the strictly unblocked side of the cut boundary
      return blockedA ? hi : lo;
    };

    const intervals = [];
    let prevT = 0;
    let prevBlocked = isBlocked(p0.x, p0.y);
    let activeStart = prevBlocked ? null : 0;
    let activeCapStart = false;

    if (!prevBlocked) {
      const ux = dx / segLen;
      const uy = dy / segLen;
      if (isBlocked(p0.x - ux * 0.015, p0.y - uy * 0.015)) {
        activeCapStart = true;
      }
    }

    for (let s = 1; s <= steps; s++) {
      const curT = s / steps;
      const curBlocked = isBlocked(p0.x + dx * curT, p0.y + dy * curT);
      if (curBlocked !== prevBlocked) {
        const tCut = refineBoundary(prevT, prevBlocked, curT);
        if (!prevBlocked && curBlocked) {
          // Exiting unblocked quay into bridge/pier cutout -> close interval with capEnd = true
          if (activeStart !== null && (tCut - activeStart) * segLen >= 0.015) {
            intervals.push({ t0: activeStart, t1: tCut, capP0: activeCapStart, capP1: true });
          }
          activeStart = null;
        } else {
          // Exiting bridge/pier cutout back onto unblocked shoreline -> open interval with capStart = true
          activeStart = tCut;
          activeCapStart = true;
        }
      }
      prevT = curT;
      prevBlocked = curBlocked;
    }

    if (activeStart !== null && (1.0 - activeStart) * segLen >= 0.015) {
      const ux = dx / segLen;
      const uy = dy / segLen;
      const capEnd = isBlocked(p1.x + ux * 0.015, p1.y + uy * 0.015);
      intervals.push({ t0: activeStart, t1: 1.0, capP0: activeCapStart, capP1: capEnd });
    }

    return intervals.map((iv) => ({
      p0: { x: p0.x + dx * iv.t0, y: p0.y + dy * iv.t0 },
      p1: { x: p0.x + dx * iv.t1, y: p0.y + dy * iv.t1 },
      capP0: iv.capP0,
      capP1: iv.capP1,
    }));
  };

  const isInGravelBank = (wx, wy) => {
    for (let i = 0; i < gravelBanks.length; i++) {
      if (pointInPolygon(wx, wy, gravelBanks[i])) return true;
      if (distanceToPolygonEdge(wx, wy, gravelBanks[i]) <= 0.18) return true;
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

  const pushQuaySegment = (p0, p1, waterDirX, waterDirY, capP0 = false, capP1 = false) => {
    const seg = orientSegmentTowardWater(p0, p1, waterDirX, waterDirY);
    if (!seg || seg.segLenM < 0.12) return;
    const { ax, az, bx, bz, nx, nz, segLenM, swapped } = seg;
    const capA = swapped ? capP1 : capP0;
    const capB = swapped ? capP0 : capP1;

    const utx = (bx - ax) / segLenM;
    const utz = (bz - az) / segLenM;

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
    // Top face (+Up)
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

    // Watertight vertical stone end-cap quads at bridgehead/pier cut planes (flush against outer sidewalk edge!)
    const uCapSpan = copeIn / ashlarRepeatM;
    if (capA) {
      quayWallBuilder.addQuad(
        [aix, yWallBot, aiz],
        [ax, yWallBot, az],
        [ax, yWallTop, az],
        [aix, yWallTop, aiz],
        [-utx, 0, -utz],
        [0, vBot, uCapSpan, vBot, uCapSpan, vTop, 0, vTop]
      );
      quayCopingBuilder.addQuad(
        [aix, -0.02, aiz],
        [aox, yWallTop, aoz],
        [aox, yCopeTop, aoz],
        [aix, yCopeTop, aiz],
        [-utx, 0, -utz],
        [0, 0, 0.16, 0, 0.16, 0.12, 0, 0.12]
      );
    }
    if (capB) {
      quayWallBuilder.addQuad(
        [bx, yWallBot, bz],
        [bix, yWallBot, biz],
        [bix, yWallTop, biz],
        [bx, yWallTop, bz],
        [utx, 0, utz],
        [0, vBot, uCapSpan, vBot, uCapSpan, vTop, 0, vTop]
      );
      quayCopingBuilder.addQuad(
        [box, yWallTop, boz],
        [bix, -0.02, biz],
        [bix, yCopeTop, biz],
        [box, yCopeTop, boz],
        [utx, 0, utz],
        [0, 0, 0.16, 0, 0.16, 0.12, 0, 0.12]
      );
    }

    renderedQuaySegments.push({
      ax: p0.x,
      ay: p0.y,
      bx: p1.x,
      by: p1.y,
      minX: Math.min(p0.x, p1.x),
      maxX: Math.max(p0.x, p1.x),
      minY: Math.min(p0.y, p1.y),
      maxY: Math.max(p0.y, p1.y),
    });
    quaySegments++;
  };

  // (a) Isar west & east stone quays (exact bridgehead & pier clipping, skip northern < -0.2, southern mouth > 15.05, gravel banks)
  if (isarPoly) {
    const pts = getPolyPts(isarPoly);
    for (let i = 0; i < pts.length; i++) {
      const p0 = ptXY(pts[i]);
      const p1 = ptXY(pts[(i + 1) % pts.length]);
      const mx = (p0.x + p1.x) * 0.5;
      const my = (p0.y + p1.y) * 0.5;
      if (my < -0.2 || my > 15.05) continue;
      if (isInGravelBank(mx, my)) continue;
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
      const clipped = clipQuaySegmentOutsideBridges(p0, p1, true);
      for (let c = 0; c < clipped.length; c++) {
        const sub = clipped[c];
        const smx = (sub.p0.x + sub.p1.x) * 0.5;
        const smy = (sub.p0.y + sub.p1.y) * 0.5;
        if (smy < -0.2 || smy > 15.05 || isInGravelBank(smx, smy)) continue;
        pushQuaySegment(sub.p0, sub.p1, nx, ny, sub.capP0, sub.capP1);
      }
    }
  }

  // (b) Museumsinsel perimeter quay framing Deutsches Museum (exact Ludwigsbrücke West & Ost cutouts)
  if (wp.museumsInsel) {
    const pts = getPolyPts(wp.museumsInsel);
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
      // Normal must point OUTWARD from the island into the Isar
      if (pointInPolygon(mx + nx * 0.06, my + ny * 0.06, wp.museumsInsel)) {
        nx = -nx;
        ny = -ny;
      }
      const clipped = clipQuaySegmentOutsideBridges(p0, p1, true);
      for (let c = 0; c < clipped.length; c++) {
        const sub = clipped[c];
        pushQuaySegment(sub.p0, sub.p1, nx, ny, sub.capP0, sub.capP1);
      }
    }
  }

  // (c) Northern mainland harbor wall of straitAndSea[0] (y in [14.8, 15.6], x in [5.45, 37.8])
  //     Clips 40m-long segments to 1e-4u precision right at east_coast_bridge's outer sidewalk edges!
  if (straitPoly) {
    const pts = getPolyPts(straitPoly);
    for (let i = 0; i < pts.length; i++) {
      const p0 = ptXY(pts[i]);
      const p1 = ptXY(pts[(i + 1) % pts.length]);
      const mx = (p0.x + p1.x) * 0.5;
      const my = (p0.y + p1.y) * 0.5;
      if (my < 14.8 || my > 15.6) continue;
      if (Math.max(p0.x, p1.x) < 5.45 || Math.min(p0.x, p1.x) > 37.8) continue;
      if (wp.westSandSpit && (pointInPolygon(mx, my, wp.westSandSpit) || distanceToPolygonEdge(mx, my, wp.westSandSpit) < 0.25)) continue;
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-5) continue;
      let nx = -dy / len;
      let ny = dx / len;
      if (!pointInPolygon(mx + nx * 0.12, my + ny * 0.12, straitPoly)) {
        nx = -nx;
        ny = -ny;
      }

      // First clip exact bridgehead & pier intervals along the full edge, then subdivide unblocked spans for even ashlar UVs
      const clipped = clipQuaySegmentOutsideBridges(p0, p1, true);
      for (let c = 0; c < clipped.length; c++) {
        const seg = clipped[c];
        const sdx = seg.p1.x - seg.p0.x;
        const sdy = seg.p1.y - seg.p0.y;
        const sLen = Math.hypot(sdx, sdy);
        if (sLen < 0.015) continue;
        const subCount = Math.max(1, Math.ceil(sLen / 0.85));
        for (let s = 0; s < subCount; s++) {
          const t0 = s / subCount;
          const t1 = (s + 1) / subCount;
          const sp0 = { x: seg.p0.x + sdx * t0, y: seg.p0.y + sdy * t0 };
          const sp1 = { x: seg.p0.x + sdx * t1, y: seg.p0.y + sdy * t1 };
          const smx = (sp0.x + sp1.x) * 0.5;
          const smy = (sp0.y + sp1.y) * 0.5;
          if (smx < 5.45 || smx > 37.8) continue;
          if (isarPoly && pointInPolygon(smx, smy + 0.04, isarPoly)) continue;
          if (wp.westSandSpit && (pointInPolygon(smx, smy, wp.westSandSpit) || distanceToPolygonEdge(smx, smy, wp.westSandSpit) < 0.25)) continue;
          pushQuaySegment(
            sp0,
            sp1,
            nx,
            ny,
            s === 0 ? seg.capP0 : false,
            s === subCount - 1 ? seg.capP1 : false
          );
        }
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
    if (!seg || seg.segLenM < 0.12) return;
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

  // (a) Algarve landmass & crescentBeach outer water-facing shores (exact east_coast_bridge south bridgehead clipping!)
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
      const clipped = clipQuaySegmentOutsideBridges(p0, p1, false);
      for (let c = 0; c < clipped.length; c++) {
        const sub = clipped[c];
        const smx = (sub.p0.x + sub.p1.x) * 0.5;
        const smy = (sub.p0.y + sub.p1.y) * 0.5;
        if (isAlgarveDry(smx + nx * 0.28, smy + ny * 0.28)) continue;
        const isNorthGrass = smy < 18.2 && smx > 3.2 && smx < 34.8;
        if (isNorthGrass) {
          pushEmbankmentSegment(sub.p0, sub.p1, nx, ny, 0x99bc62, 0xd4be7e, 0x9b8252, 1.35);
        } else {
          pushEmbankmentSegment(sub.p0, sub.p1, nx, ny, 0xf2d996, 0xd9b974, 0x9e8150, 1.45);
        }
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
      const clipped = clipQuaySegmentOutsideBridges(p0, p1, false);
      for (let c = 0; c < clipped.length; c++) {
        pushEmbankmentSegment(clipped[c].p0, clipped[c].p1, nx, ny, 0xf0d794, 0xd3b572, 0x9b8052, 1.35);
      }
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
      const clipped = clipQuaySegmentOutsideBridges(p0, p1, false);
      for (let c = 0; c < clipped.length; c++) {
        pushEmbankmentSegment(clipped[c].p0, clipped[c].p1, nx, ny, 0xdcd0b6, 0xbab096, 0x7e7663, 1.25);
      }
    }
  }

  // (d) Park lakes: Olympiasee & Westpark pond — Continuous 3D Natural Limestone/Granite
  //     Lake Promenade Coping Rim (+0.09m) & Sloped Pebble/Stone Shoreline Embankment (-0.53m)
  const isInLakePierTight = (wx, wy) => {
    for (let i = 0; i < piers.length; i++) {
      const pr = piers[i];
      const dx = wx - pr.x;
      const dy = wy - pr.y;
      const cy = Math.cos(-(pr.yaw || 0));
      const sy = Math.sin(-(pr.yaw || 0));
      const lx = dx * cy - dy * sy;
      const lz = dx * sy + dy * cy;
      if (
        Math.abs(lx) <= (pr.width || 0.28) * 0.5 + 0.04 &&
        Math.abs(lz) <= (pr.length || 0.9) * 0.5 + 0.07
      ) {
        return true;
      }
    }
    return false;
  };

  const lakeCopePos = [];
  const lakeCopeUv = [];
  const lakeCopeIdx = [];
  const lakeBankPos = [];
  const lakeBankUv = [];
  const lakeBankCol = [];
  const lakeBankIdx = [];
  let lakeShoreSegments = 0;

  const cPebbleTop = new THREE.Color(0xdfd3bc);
  const cPebbleMid = new THREE.Color(0xa69d87);
  const cPebbleDeep = new THREE.Color(0x5b6c67);

  for (const pond of [wp.olympiasee, wp.westparkPond]) {
    if (!pond) continue;
    const rawPts = getPolyPts(pond).map(ptXY);
    if (rawPts.length < 3) continue;

    const basePts = rawPts.slice();
    if (
      basePts.length > 3 &&
      Math.hypot(
        basePts[basePts.length - 1].x - basePts[0].x,
        basePts[basePts.length - 1].y - basePts[0].y
      ) < 1e-4
    ) {
      basePts.pop();
    }

    // Densify closed lake perimeter (~0.9m steps) for silky rounded curves & crisp pier gaps
    const dense = [];
    for (let i = 0; i < basePts.length; i++) {
      const a = basePts[i];
      const b = basePts[(i + 1) % basePts.length];
      const segL = Math.hypot(b.x - a.x, b.y - a.y);
      const subs = Math.max(1, Math.ceil(segL / 0.09));
      for (let s = 0; s < subs; s++) {
        const t = s / subs;
        dense.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
    }
    const n = dense.length;
    if (n < 4) continue;

    // Ensure polygon traversal has (-dy, +dx) pointing INTO the lake water
    let inwardVotes = 0;
    const voteSteps = [0, Math.floor(n / 3), Math.floor((2 * n) / 3)];
    for (const vi of voteSteps) {
      const a = dense[vi];
      const b = dense[(vi + 1) % n];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const l = Math.hypot(dx, dy) || 1;
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5;
      if (pointInPolygon(mx + (-dy / l) * 0.06, my + (dx / l) * 0.06, pond)) inwardVotes++;
    }
    if (inwardVotes < 2) dense.reverse();

    const segNorms = new Array(n);
    const segActive = new Array(n);
    for (let i = 0; i < n; i++) {
      const a = dense[i];
      const b = dense[(i + 1) % n];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const l = Math.hypot(dx, dy) || 1;
      segNorms[i] = { x: -dy / l, z: dx / l };
      segActive[i] = !isInLakePierTight((a.x + b.x) * 0.5, (a.y + b.y) * 0.5);
    }

    // Smooth mitered per-vertex water-facing normals for 100% crack-free closed rings
    const vNorms = new Array(n);
    const vElev = new Float32Array(n);
    const arcM = new Float32Array(n + 1);
    for (let i = 0; i < n; i++) {
      const nPrev = segNorms[(i - 1 + n) % n];
      const nNext = segNorms[i];
      const bx = nPrev.x + nNext.x;
      const bz = nPrev.z + nNext.z;
      const bLen = Math.hypot(bx, bz);
      const ux = bLen > 1e-5 ? bx / bLen : nNext.x;
      const uz = bLen > 1e-5 ? bz / bLen : nNext.z;
      const miter = Math.min(1.28, 1.0 / Math.max(0.65, ux * nNext.x + uz * nNext.z));
      vNorms[i] = { x: ux * miter, z: uz * miter };
      vElev[i] = Math.max(0, getBaseElev(dense[i].x, dense[i].y, bp));
      const nxt = dense[(i + 1) % n];
      arcM[i + 1] = arcM[i] + Math.hypot(nxt.x - dense[i].x, nxt.y - dense[i].y) * TILE;
    }

    // Coping cross-section: grass-side buried toe -> +0.09m rounded limestone coping -> water-side bullnose
    const COPE_STATIONS = 6;
    const copeD = [-0.44, -0.33, -0.18, 0.05, 0.15, 0.19];
    const copeV = [0.0, 0.16, 0.32, 0.55, 0.67, 0.86];
    const evalCopeY = (gY, k) => {
      if (k === 0) return gY - 0.048;
      if (k === 1) return gY + 0.064;
      if (k === 2) return gY + 0.092;
      if (k === 3) return gY + 0.084;
      if (k === 4) return gY + 0.022;
      return -0.16;
    };

    // Pebble/stone embankment cross-section: tucked under bullnose -> wave zone -> -0.53m lakebed
    const BANK_STATIONS = 3;
    const bankD = [0.12, 0.72, 1.48];
    const bankY = [-0.06, -0.28, -0.53];
    const bankV = [0.0, 0.65, 1.45];
    const bankCols = [
      [cPebbleTop.r, cPebbleTop.g, cPebbleTop.b],
      [cPebbleMid.r, cPebbleMid.g, cPebbleMid.b],
      [cPebbleDeep.r, cPebbleDeep.g, cPebbleDeep.b],
    ];

    const copeBaseVert = lakeCopePos.length / 3;
    const bankBaseVert = lakeBankPos.length / 3;
    const copeRepM = 1.45;
    const bankRepM = 2.1;

    // Emit n + 1 rings (ring n wraps vertex 0 with continuous arcM[n] UV!)
    for (let i = 0; i <= n; i++) {
      const vi = i % n;
      const vx = dense[vi].x * TILE;
      const vz = dense[vi].y * TILE;
      const vnx = vNorms[vi].x;
      const vnz = vNorms[vi].z;
      const gY = vElev[vi];
      const uCope = arcM[i] / copeRepM;
      const uBank = arcM[i] / bankRepM;

      for (let k = 0; k < COPE_STATIONS; k++) {
        const d = copeD[k];
        lakeCopePos.push(vx + vnx * d, evalCopeY(gY, k), vz + vnz * d);
        lakeCopeUv.push(uCope, copeV[k]);
      }
      for (let k = 0; k < BANK_STATIONS; k++) {
        const d = bankD[k];
        lakeBankPos.push(vx + vnx * d, bankY[k], vz + vnz * d);
        lakeBankUv.push(uBank, bankV[k]);
        lakeBankCol.push(bankCols[k][0], bankCols[k][1], bankCols[k][2]);
      }
    }

    for (let i = 0; i < n; i++) {
      if (!segActive[i]) continue;
      const rA = copeBaseVert + i * COPE_STATIONS;
      const rB = copeBaseVert + (i + 1) * COPE_STATIONS;
      for (let k = 0; k < COPE_STATIONS - 1; k++) {
        const a = rA + k;
        const b = rA + k + 1;
        const c = rB + k + 1;
        const d = rB + k;
        lakeCopeIdx.push(a, b, c, a, c, d);
      }

      const bA = bankBaseVert + i * BANK_STATIONS;
      const bB = bankBaseVert + (i + 1) * BANK_STATIONS;
      for (let k = 0; k < BANK_STATIONS - 1; k++) {
        const a = bA + k;
        const b = bA + k + 1;
        const c = bB + k + 1;
        const d = bB + k;
        lakeBankIdx.push(a, b, c, a, c, d);
      }

      // Watertight coping end-caps where wooden piers interrupt the loop
      const prevAct = segActive[(i - 1 + n) % n];
      const nextAct = segActive[(i + 1) % n];
      if (!prevAct) {
        for (let k = 1; k < COPE_STATIONS - 1; k++) {
          lakeCopeIdx.push(rA, rA + k + 1, rA + k);
        }
      }
      if (!nextAct) {
        for (let k = 1; k < COPE_STATIONS - 1; k++) {
          lakeCopeIdx.push(rB, rB + k, rB + k + 1);
        }
      }

      lakeShoreSegments++;
      embankmentSegments++;
    }
  }

  if (lakeCopeIdx.length > 0) {
    const flagMaps = getPalworldSurfaceMaps('cobble_flagstone');
    const lakeCopeGeo = new THREE.BufferGeometry();
    lakeCopeGeo.setAttribute('position', new THREE.Float32BufferAttribute(lakeCopePos, 3));
    lakeCopeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(lakeCopeUv, 2));
    lakeCopeGeo.setIndex(lakeCopeIdx);
    lakeCopeGeo.computeVertexNormals();

    const lakeCopeMat = new THREE.MeshStandardMaterial({
      color: 0xebe2d0,
      map: flagMaps?.map || ashlarMaps?.map || null,
      bumpMap: flagMaps?.bumpMap || ashlarMaps?.bumpMap || null,
      roughnessMap: flagMaps?.roughnessMap || ashlarMaps?.roughnessMap || null,
      bumpScale: 0.068,
      roughness: 0.85,
      metalness: 0.0,
    });
    attachPalworldRimShader(lakeCopeMat, { strength: 0.12, power: 2.8 });
    const lakeCopeMesh = new THREE.Mesh(lakeCopeGeo, lakeCopeMat);
    lakeCopeMesh.name = 'LakePromenadeCopingRims3D';
    lakeCopeMesh.castShadow = true;
    lakeCopeMesh.receiveShadow = true;
    grp.add(lakeCopeMesh);
    disposables.push(lakeCopeGeo, lakeCopeMat);
  }

  if (lakeBankIdx.length > 0) {
    const lakeBankGeo = new THREE.BufferGeometry();
    lakeBankGeo.setAttribute('position', new THREE.Float32BufferAttribute(lakeBankPos, 3));
    lakeBankGeo.setAttribute('uv', new THREE.Float32BufferAttribute(lakeBankUv, 2));
    lakeBankGeo.setAttribute('color', new THREE.Float32BufferAttribute(lakeBankCol, 3));
    lakeBankGeo.setIndex(lakeBankIdx);
    lakeBankGeo.computeVertexNormals();

    const lakeBankMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: ashlarMaps?.map || null,
      bumpMap: ashlarMaps?.bumpMap || groundBumpTex,
      roughnessMap: ashlarMaps?.roughnessMap || null,
      bumpScale: 0.055,
      roughness: 0.91,
      metalness: 0.0,
    });
    const lakeBankMesh = new THREE.Mesh(lakeBankGeo, lakeBankMat);
    lakeBankMesh.name = 'LakeSlopedPebbleStoneEmbankments3D';
    lakeBankMesh.receiveShadow = true;
    grp.add(lakeBankMesh);
    disposables.push(lakeBankGeo, lakeBankMat);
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

  return {
    group: grp,
    quaySegments,
    embankmentSegments,
    lakeShoreSegments,
    renderedQuaySegments,
    disposables,
  };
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
// 8. Curved 3D Park Pathways (`blueprint.parkPaths` + Lush Park Defaults)
// ---------------------------------------------------------------------------
function makeSafeCanvas(w, h) {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(w, h);
  }
  const noop = () => {};
  const grad = { addColorStop: noop };
  return {
    width: w,
    height: h,
    getContext: () => ({
      fillStyle: '#000',
      strokeStyle: '#000',
      lineWidth: 1,
      lineCap: 'round',
      lineJoin: 'round',
      globalAlpha: 1,
      fillRect: noop,
      clearRect: noop,
      strokeRect: noop,
      beginPath: noop,
      closePath: noop,
      moveTo: noop,
      lineTo: noop,
      arc: noop,
      ellipse: noop,
      roundRect: noop,
      fill: noop,
      stroke: noop,
      save: noop,
      restore: noop,
      createLinearGradient: () => grad,
      createRadialGradient: () => grad,
    }),
  };
}

function paintSeamlessCobbleField(aCtx, bCtx, size, xMin, xMax, rows, cols, seed) {
  const rand = makeRng(seed);
  const spanW = xMax - xMin;
  const rowH = size / rows;
  const colW = spanW / cols;

  // Warm compacted sand-lime mortar base
  aCtx.fillStyle = '#d7c7ac';
  aCtx.fillRect(xMin, 0, spanW, size);
  bCtx.fillStyle = 'rgb(74,74,74)';
  bCtx.fillRect(xMin, 0, spanW, size);

  // Vertically & horizontally wrapped warm stone-bed mottling
  const wrapX = xMin === 0 && xMax === size;
  for (let i = 0; i < 75; i++) {
    const px = xMin + rand() * spanW;
    const py = rand() * size;
    const rx = 14 + rand() * 28;
    const bright = rand() > 0.48;
    const oxList = wrapX ? [-size, 0, size] : [0];
    for (const ox of oxList) {
      for (const oy of [-size, 0, size]) {
        const cx = px + ox;
        const cy = py + oy;
        if (cx + rx < xMin || cx - rx > xMax || cy + rx < 0 || cy - rx > size) continue;
        const g = aCtx.createRadialGradient(cx, cy, 1, cx, cy, rx);
        g.addColorStop(0, bright ? 'rgba(255, 248, 234, 0.22)' : 'rgba(182, 160, 126, 0.22)');
        g.addColorStop(1, 'rgba(215, 199, 172, 0)');
        aCtx.fillStyle = g;
        aCtx.beginPath();
        aCtx.arc(cx, cy, rx, 0, Math.PI * 2);
        aCtx.fill();
      }
    }
  }

  // Multi-tone natural granite & warm sandstone cobble sett palette (10 rows × 12+ cols -> ~18-22cm world scale!)
  const stoneTones = ['#f0e6d3', '#e8dbc3', '#dfd0b5', '#ece1ce', '#d9c9ad', '#e4d6bc', '#eadec9'];

  for (let row = 0; row < rows; row++) {
    const yBase = row * rowH;
    const stagger = (row % 2) * (colW * 0.5);
    const cStart = wrapX ? -1 : 0;
    const cEnd = wrapX ? cols : cols - 1;

    for (let col = cStart; col <= cEnd; col++) {
      let sxRaw = xMin + col * colW + stagger;
      let swRaw = colW;
      if (!wrapX) {
        // Clip staggered edge half-setts cleanly inside curb margin
        if (row % 2 === 1 && col === cols - 1) {
          swRaw = colW * 0.5;
        }
      }
      const gapX = 2.6 + (rand() - 0.5) * 0.7;
      const gapY = 3.0 + (rand() - 0.5) * 0.8;
      const jx = (rand() - 0.5) * 1.4;
      const jy = (rand() - 0.5) * 1.4;
      const sx = sxRaw + gapX * 0.5 + jx;
      const sy = yBase + gapY * 0.5 + jy;
      const sw = Math.max(8, swRaw - gapX);
      const sh = Math.max(10, rowH - gapY);

      if (!wrapX && (sx < xMin + 1 || sx + sw > xMax - 1)) continue;

      const fillHex = stoneTones[Math.floor(rand() * stoneTones.length)];
      const bumpCrown = 186 + Math.floor((rand() - 0.5) * 30);
      const rad = Math.min(6.5, sw * 0.26, sh * 0.22);

      const oxList = wrapX ? [-size, 0, size] : [0];
      for (const ox of oxList) {
        for (const oy of [-size, 0, size]) {
          const dx = sx + ox;
          const dy = sy + oy;
          if (dx + sw < 0 || dx > size || dy + sh < 0 || dy > size) continue;

          // Subtle under-sett mortar contact shadow
          aCtx.fillStyle = 'rgba(122, 106, 84, 0.34)';
          aCtx.beginPath();
          aCtx.roundRect(dx + 0.6, dy + 1.1, sw, sh, rad);
          aCtx.fill();

          // Cobble sett body
          aCtx.fillStyle = fillHex;
          aCtx.beginPath();
          aCtx.roundRect(dx, dy, sw, sh, rad);
          aCtx.fill();

          // Soft sunlit upper crown highlight
          aCtx.fillStyle = 'rgba(255, 252, 244, 0.22)';
          aCtx.beginPath();
          aCtx.roundRect(dx + 1.6, dy + 1.4, Math.max(4, sw - 3.2), Math.max(4, sh * 0.46), Math.max(2, rad - 1.5));
          aCtx.fill();

          aCtx.strokeStyle = 'rgba(136, 118, 94, 0.38)';
          aCtx.lineWidth = 1.15;
          aCtx.beginPath();
          aCtx.roundRect(dx, dy, sw, sh, rad);
          aCtx.stroke();

          // Domed 3D cobble bump height
          bCtx.fillStyle = `rgb(${bumpCrown - 24},${bumpCrown - 24},${bumpCrown - 24})`;
          bCtx.beginPath();
          bCtx.roundRect(dx, dy, sw, sh, rad);
          bCtx.fill();

          bCtx.fillStyle = `rgb(${bumpCrown + 16},${bumpCrown + 16},${bumpCrown + 16})`;
          bCtx.beginPath();
          bCtx.roundRect(dx + 2, dy + 2, Math.max(3, sw - 4), Math.max(4, sh - 4), Math.max(2, rad - 1.5));
          bCtx.fill();
        }
      }
    }
  }

  // Fine mineral quartz grain speckles across stone faces
  for (let i = 0; i < 1100; i++) {
    const px = xMin + rand() * spanW;
    const py = rand() * size;
    const r = 0.7 + rand() * 1.3;
    const bright = rand() > 0.46;
    aCtx.fillStyle = bright ? 'rgba(255, 252, 244, 0.24)' : 'rgba(148, 130, 104, 0.20)';
    aCtx.fillRect(px, py, r, r);
  }
}

function createParkWalkwayMaterialSet() {
  const size = 512;
  const albedoC = makeSafeCanvas(size, size);
  const bumpC = makeSafeCanvas(size, size);
  const aCtx = albedoC.getContext('2d');
  const bCtx = bumpC.getContext('2d');

  // 1) Full-width 2D RepeatWrapping natural granite/sandstone cobble deck (curbs are now true 3D beveled stone meshes!)
  paintSeamlessCobbleField(aCtx, bCtx, size, 0, size, 10, 14, 0x4f91c2a7);

  const map = new THREE.CanvasTexture(albedoC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 8;
  bumpMap.needsUpdate = true;

  const mat = new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.052,
    roughness: 0.88,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // 2) Matching 2D RepeatWrapping fine cobble-sett material for level Paved Overlook Bays & Pergola Plateaus
  const bayAlbC = makeSafeCanvas(size, size);
  const bayBmpC = makeSafeCanvas(size, size);
  paintSeamlessCobbleField(
    bayAlbC.getContext('2d'),
    bayBmpC.getContext('2d'),
    size,
    0,
    size,
    10,
    14,
    0x7c38e15b
  );

  const bayMap = new THREE.CanvasTexture(bayAlbC);
  bayMap.colorSpace = THREE.SRGBColorSpace;
  bayMap.wrapS = THREE.RepeatWrapping;
  bayMap.wrapT = THREE.RepeatWrapping;
  bayMap.anisotropy = 8;
  bayMap.needsUpdate = true;

  const bayBump = new THREE.CanvasTexture(bayBmpC);
  bayBump.wrapS = THREE.RepeatWrapping;
  bayBump.wrapT = THREE.RepeatWrapping;
  bayBump.anisotropy = 8;
  bayBump.needsUpdate = true;

  const bayCobbleMat = new THREE.MeshStandardMaterial({
    map: bayMap,
    bumpMap: bayBump,
    bumpScale: 0.048,
    roughness: 0.88,
    metalness: 0.0,
  });

  // 3) Dedicated 3D beveled stone curb materials ('granite' & 'sandstone') + 0.48 m Soft Dirt/Grass Edge Skirt material
  const pathCurbGraniteMat = createPath3DCurbMaterial('granite');
  const pathCurbSandstoneMat = createPath3DCurbMaterial('sandstone');
  const pathSoftDirtSkirtMat = createSoftDirtSkirtMaterial({ side: THREE.DoubleSide });

  return {
    mat,
    bayCobbleMat,
    pathCurbGraniteMat,
    pathCurbSandstoneMat,
    pathSoftDirtSkirtMat,
    disposables: [
      map,
      bumpMap,
      mat,
      bayMap,
      bayBump,
      bayCobbleMat,
      pathCurbGraniteMat,
      pathCurbSandstoneMat,
      pathSoftDirtSkirtMat,
    ],
  };
}

function resolveParkPathDefs(blueprint) {
  const rawList = Array.isArray(blueprint.parkPaths) ? blueprint.parkPaths : [];
  const defs = [];

  for (let i = 0; i < rawList.length; i++) {
    const p = rawList[i];
    if (!p || p.isStairway === true || p.style === 'stairway') continue;
    const rawPts = p?.points || p?.controlPoints || p;
    if (!Array.isArray(rawPts) || rawPts.length < 2) continue;
    const id = p?.id || `park_path_${i + 1}`;
    let hw = 0.098;
    if (id === 'olympia_path') {
      hw = 0.105;
    } else if (typeof p?.halfWidth === 'number') {
      hw = Math.max(0.088, Math.min(0.118, p.halfWidth));
    } else if (typeof p?.width === 'number') {
      hw = Math.max(0.085, Math.min(0.115, p.width * 0.55));
    }
    const useSandstoneCurb =
      p?.style === 'cobble_walk' ||
      p?.style === 'sand_boardwalk' ||
      id.includes('heidelberg') ||
      id.includes('barranco');
    defs.push({
      id,
      style: p?.style || 'park_gravel',
      useSandstoneCurb,
      halfWidth: hw,
      isExplicit: true,
      rawPts: rawPts.map(ptXY),
    });
  }

  // Modul 2.1 & 2.3: When blueprint.parkPaths defines verified, seamlessly connected paths,
  // NEVER inject unverified default_* fallback duplicate worms!
  if (rawList.length > 0) {
    return defs;
  }

  const hasPathInBox = (x0, x1, y0, y1) =>
    defs.some((d) => d.rawPts.some((q) => q.x >= x0 && q.x <= x1 && q.y >= y0 && q.y <= y1));

  if (!hasPathInBox(7.0, 12.2, 0.4, 4.0)) {
    defs.push({
      id: 'default_olympiapark_walk',
      halfWidth: 0.105,
      isExplicit: false,
      rawPts: [
        { x: 7.55, y: 3.65 },
        { x: 7.75, y: 2.35 },
        { x: 9.35, y: 1.38 },
        { x: 11.35, y: 2.15 },
        { x: 11.75, y: 3.45 },
      ],
    });
  }
  if (!hasPathInBox(0.4, 4.15, 5.8, 9.0)) {
    defs.push({
      id: 'default_westpark_walk',
      halfWidth: 0.102,
      isExplicit: false,
      rawPts: [
        { x: 3.55, y: 6.55 },
        { x: 2.45, y: 6.45 },
        { x: 1.25, y: 6.85 },
        { x: 1.05, y: 8.05 },
        { x: 2.65, y: 8.55 },
        { x: 3.58, y: 8.35 },
      ],
    });
  }

  return defs;
}

function evalSmoothPathHillLift(baseE) {
  if (baseE <= 0.04) return 0.0;
  const t = Math.min(1.0, (baseE - 0.04) / 0.30);
  return t * t * (3.0 - 2.0 * t) * 0.016;
}

/**
 * Modul 2.1 True 3D Extruded Park Path Profile:
 *  1) Paved Crowned Center Deck (+0.044 m center -> +0.036 m inner curb seam, 1.15 m 3D arc-length UVs)
 *  2) Hard-Split 3D Beveled Stone Curb Chamfers (+0.048 m inner arris -> +0.046 m outer arris -> 45° chamfer +0.012 m -> -0.08 m buried skirt)
 *  3) 0.48 m (0.048 u) Soft Dirt/Grass Edge Skirt (tucked at ±(hw - 0.004 u) at +0.014 m out to ±(hw + 0.048 u) at +0.008 m, suppressed over roads/water)
 */
function buildParkRibbonGeometry(pts, normals, halfWidthUnits, blueprint, canEmitSkirtAt = null) {
  const n = pts.length;
  if (n < 2) return null;

  const baseHwM = halfWidthUnits * TILE;
  const curbWidthM = 0.14;

  // 1) Crowned Center Deck (5 lateral vertices per slice)
  const deckVertsPerSlice = 5;
  const deckPos = new Float32Array(n * deckVertsPerSlice * 3);
  const deckUv = new Float32Array(n * deckVertsPerSlice * 2);
  const deckIdx = [];

  // 2) Hard-Split 3D Beveled Stone Curb Builder (unshared face quads for razor-sharp 45° chamfer lighting!)
  const curbBuilder = makeGeoBuilder();

  // 3) 0.48 m Soft Dirt/Grass Edge Skirt (3 lateral stations per side: v=0 -> v=0.5 -> v=1.0)
  const skirtSideVerts = 3;
  const skirtLeftPos = new Float32Array(n * skirtSideVerts * 3);
  const skirtLeftUv = new Float32Array(n * skirtSideVerts * 2);
  const skirtRightPos = new Float32Array(n * skirtSideVerts * 3);
  const skirtRightUv = new Float32Array(n * skirtSideVerts * 2);
  const skirtLeftIdx = [];
  const skirtRightIdx = [];

  // Store per-slice left & right curb stations for hard-split quad emission
  const leftCurbRings = new Array(n);
  const rightCurbRings = new Array(n);
  const sliceArcsM = new Float32Array(n);
  const leftSkirtClear = new Uint8Array(n);
  const rightSkirtClear = new Uint8Array(n);

  let arcM = 0;
  let prevElev = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const nr = normals[i];
    const curElev = getBaseElev(p.x, p.y, blueprint);
    if (i > 0) {
      const prev = pts[i - 1];
      arcM += Math.hypot((p.x - prev.x) * TILE, curElev - prevElev, (p.y - prev.y) * TILE);
    }
    prevElev = curElev;
    sliceArcsM[i] = arcM;

    // Modul 2.3: Broad / gently flared mouth width (1.0 -> 1.12) at endpoints so paths join sidewalks,
    // piers, stairways, and plazas flush without ever pinching to a disconnected worm tip!
    const endDist = Math.min(i, n - 1 - i);
    const widthScale = endDist === 0 ? 1.12 : endDist === 1 ? 1.05 : endDist === 2 ? 1.015 : 1.0;

    const hwM = baseHwM * widthScale;
    const innerCurbM = Math.max(0.24, hwM - curbWidthM);
    const deckOuterM = innerCurbM + 0.014; // tucked 1.4 cm under inner stone curb face

    const deckOffsetsM = [-deckOuterM, -innerCurbM * 0.5, 0.0, innerCurbM * 0.5, deckOuterM];
    const deckLiftsM = [0.036, 0.042, 0.044, 0.042, 0.036];
    const vDeck = arcM / 1.15;

    for (let k = 0; k < deckVertsPerSlice; k++) {
      const offM = deckOffsetsM[k];
      const wx = p.x + nr.x * (offM / TILE);
      const wy = p.y + nr.y * (offM / TILE);
      const baseE = getBaseElev(wx, wy, blueprint);
      const y = baseE + deckLiftsM[k] + evalSmoothPathHillLift(baseE);

      const vi = (i * deckVertsPerSlice + k) * 3;
      deckPos[vi + 0] = wx * TILE;
      deckPos[vi + 1] = y;
      deckPos[vi + 2] = wy * TILE;

      const ui = (i * deckVertsPerSlice + k) * 2;
      deckUv[ui + 0] = (offM + baseHwM) / 1.15;
      deckUv[ui + 1] = vDeck;
    }

    if (i < n - 1) {
      const rowA = i * deckVertsPerSlice;
      const rowB = (i + 1) * deckVertsPerSlice;
      for (let k = 0; k < deckVertsPerSlice - 1; k++) {
        const a0 = rowA + k;
        const a1 = rowA + k + 1;
        const b0 = rowB + k;
        const b1 = rowB + k + 1;
        deckIdx.push(a0, a1, b0, a1, b1, b0);
      }
    }

    // Evaluate 5 curb profile stations per side (ordered monotonically from -nr to +nr):
    // Right (+nr): [innerLip(+0.032), innerArris(+0.048), outerArris(+0.046), chamferToe(+0.012), skirtBot(-0.080)]
    // Left (-nr):  [skirtBot(-0.080), chamferToe(+0.012), outerArris(+0.046), innerArris(+0.048), innerLip(+0.032)]
    const sampleCurbPt = (offM, liftM) => {
      const wx = p.x + nr.x * (offM / TILE);
      const wy = p.y + nr.y * (offM / TILE);
      const baseE = getBaseElev(wx, wy, blueprint);
      const hillLift = liftM > 0 ? evalSmoothPathHillLift(baseE) : 0.0;
      return [wx * TILE, baseE + liftM + hillLift, wy * TILE];
    };

    rightCurbRings[i] = [
      sampleCurbPt(innerCurbM - 0.015, 0.032),
      sampleCurbPt(innerCurbM, 0.048),
      sampleCurbPt(hwM - 0.034, 0.046),
      sampleCurbPt(hwM, 0.012),
      sampleCurbPt(hwM + 0.012, -0.080),
    ];

    leftCurbRings[i] = [
      sampleCurbPt(-(hwM + 0.012), -0.080),
      sampleCurbPt(-hwM, 0.012),
      sampleCurbPt(-(hwM - 0.034), 0.046),
      sampleCurbPt(-innerCurbM, 0.048),
      sampleCurbPt(-(innerCurbM - 0.015), 0.032),
    ];

    // 3) 0.48 m Soft Dirt/Grass Edge Skirt stations:
    //    Right (+nr): s0 = hwM - 0.04 (v=0, +0.014m), s1 = hwM + 0.22 (v=0.5, +0.011m), s2 = hwM + 0.48 (v=1, +0.008m)
    //    Left (-nr):  s0 = -(hwM + 0.48) (v=1, +0.008m), s1 = -(hwM + 0.22) (v=0.5, +0.011m), s2 = -(hwM - 0.04) (v=0, +0.014m)
    const uSkirt = arcM / 2.2;
    const rightOffs = [hwM - 0.04, hwM + 0.22, hwM + 0.48];
    const rightLifts = [0.014, 0.011, 0.008];
    const rightVs = [0.0, 0.5, 1.0];
    for (let k = 0; k < 3; k++) {
      const wx = p.x + nr.x * (rightOffs[k] / TILE);
      const wy = p.y + nr.y * (rightOffs[k] / TILE);
      const baseE = getBaseElev(wx, wy, blueprint);
      const vi = (i * 3 + k) * 3;
      skirtRightPos[vi + 0] = wx * TILE;
      skirtRightPos[vi + 1] = baseE + rightLifts[k];
      skirtRightPos[vi + 2] = wy * TILE;
      const ui = (i * 3 + k) * 2;
      skirtRightUv[ui + 0] = uSkirt;
      skirtRightUv[ui + 1] = rightVs[k];
    }

    const leftOffs = [-(hwM + 0.48), -(hwM + 0.22), -(hwM - 0.04)];
    const leftLifts = [0.008, 0.011, 0.014];
    const leftVs = [1.0, 0.5, 0.0];
    for (let k = 0; k < 3; k++) {
      const wx = p.x + nr.x * (leftOffs[k] / TILE);
      const wy = p.y + nr.y * (leftOffs[k] / TILE);
      const baseE = getBaseElev(wx, wy, blueprint);
      const vi = (i * 3 + k) * 3;
      skirtLeftPos[vi + 0] = wx * TILE;
      skirtLeftPos[vi + 1] = baseE + leftLifts[k];
      skirtLeftPos[vi + 2] = wy * TILE;
      const ui = (i * 3 + k) * 2;
      skirtLeftUv[ui + 0] = uSkirt;
      skirtLeftUv[ui + 1] = leftVs[k];
    }

    const rMidX = p.x + nr.x * ((hwM + 0.24) / TILE);
    const rMidY = p.y + nr.y * ((hwM + 0.24) / TILE);
    const rOutX = p.x + nr.x * ((hwM + 0.46) / TILE);
    const rOutY = p.y + nr.y * ((hwM + 0.46) / TILE);
    rightSkirtClear[i] =
      !canEmitSkirtAt || (canEmitSkirtAt(rMidX, rMidY) && canEmitSkirtAt(rOutX, rOutY)) ? 1 : 0;

    const lMidX = p.x - nr.x * ((hwM + 0.24) / TILE);
    const lMidY = p.y - nr.y * ((hwM + 0.24) / TILE);
    const lOutX = p.x - nr.x * ((hwM + 0.46) / TILE);
    const lOutY = p.y - nr.y * ((hwM + 0.46) / TILE);
    leftSkirtClear[i] =
      !canEmitSkirtAt || (canEmitSkirtAt(lMidX, lMidY) && canEmitSkirtAt(lOutX, lOutY)) ? 1 : 0;
  }

  // Emit hard-split 3D beveled stone curb quads & active soft dirt skirt triangles
  const curbRepM = 1.6;
  const rightFaceVs = [
    [0.0, 0.06],
    [0.06, 0.26],
    [0.26, 0.36],
    [0.36, 0.56],
  ];
  const leftFaceVs = [
    [0.56, 0.36],
    [0.36, 0.26],
    [0.26, 0.06],
    [0.06, 0.0],
  ];

  const computeQuadNormal = (a, b, d) => {
    // e1 = b - a, e2 = d - a -> e1 x e2
    const e1x = b[0] - a[0];
    const e1y = b[1] - a[1];
    const e1z = b[2] - a[2];
    const e2x = d[0] - a[0];
    const e2y = d[1] - a[1];
    const e2z = d[2] - a[2];
    const cx = e1y * e2z - e1z * e2y;
    const cy = e1z * e2x - e1x * e2z;
    const cz = e1x * e2y - e1y * e2x;
    const l = Math.hypot(cx, cy, cz) || 1;
    return [cx / l, cy / l, cz / l];
  };

  for (let i = 0; i < n - 1; i++) {
    const u0 = sliceArcsM[i] / curbRepM;
    const u1 = sliceArcsM[i + 1] / curbRepM;

    const rA = rightCurbRings[i];
    const rB = rightCurbRings[i + 1];
    for (let f = 0; f < 4; f++) {
      const a0 = rA[f];
      const a1 = rA[f + 1];
      const b0 = rB[f];
      const b1 = rB[f + 1];
      const nrm = computeQuadNormal(a0, a1, b0);
      const [v0, v1] = rightFaceVs[f];
      curbBuilder.addQuad(a0, a1, b1, b0, nrm, [u0, v0, u0, v1, u1, v1, u1, v0]);
    }

    const lA = leftCurbRings[i];
    const lB = leftCurbRings[i + 1];
    for (let f = 0; f < 4; f++) {
      const a0 = lA[f];
      const a1 = lA[f + 1];
      const b0 = lB[f];
      const b1 = lB[f + 1];
      const nrm = computeQuadNormal(a0, a1, b0);
      const [v0, v1] = leftFaceVs[f];
      curbBuilder.addQuad(a0, a1, b1, b0, nrm, [u0, v0, u0, v1, u1, v1, u1, v0]);
    }

    if (rightSkirtClear[i] && rightSkirtClear[i + 1]) {
      const sA = i * 3;
      const sB = (i + 1) * 3;
      for (let k = 0; k < 2; k++) {
        skirtRightIdx.push(sA + k, sA + k + 1, sB + k, sA + k + 1, sB + k + 1, sB + k);
      }
    }
    if (leftSkirtClear[i] && leftSkirtClear[i + 1]) {
      const sA = i * 3;
      const sB = (i + 1) * 3;
      for (let k = 0; k < 2; k++) {
        skirtLeftIdx.push(sA + k, sA + k + 1, sB + k, sA + k + 1, sB + k + 1, sB + k);
      }
    }
  }

  // Watertight curb end-caps at start (i = 0) and end (i = n - 1)
  {
    const r0 = rightCurbRings[0];
    const rN = rightCurbRings[n - 1];
    const l0 = leftCurbRings[0];
    const lN = leftCurbRings[n - 1];
    const nStartR = computeQuadNormal(r0[4], r0[1], r0[3]);
    curbBuilder.addQuad(r0[4], r0[1], r0[2], r0[3], nStartR, [0, 0, 0.2, 0, 0.2, 0.2, 0, 0.2]);
    const nEndR = computeQuadNormal(rN[1], rN[4], rN[2]);
    curbBuilder.addQuad(rN[1], rN[4], rN[3], rN[2], nEndR, [0, 0, 0.2, 0, 0.2, 0.2, 0, 0.2]);
    const nStartL = computeQuadNormal(l0[3], l0[0], l0[2]);
    curbBuilder.addQuad(l0[3], l0[0], l0[1], l0[2], nStartL, [0, 0, 0.2, 0, 0.2, 0.2, 0, 0.2]);
    const nEndL = computeQuadNormal(lN[0], lN[3], lN[1]);
    curbBuilder.addQuad(lN[0], lN[3], lN[2], lN[1], nEndL, [0, 0, 0.2, 0, 0.2, 0.2, 0, 0.2]);
  }

  const deckGeo = new THREE.BufferGeometry();
  deckGeo.setAttribute('position', new THREE.BufferAttribute(deckPos, 3));
  deckGeo.setAttribute('uv', new THREE.BufferAttribute(deckUv, 2));
  deckGeo.setIndex(deckIdx);
  deckGeo.computeVertexNormals();

  const curbGeo = curbBuilder.build();

  let skirtGeo = null;
  if (skirtLeftIdx.length > 0 || skirtRightIdx.length > 0) {
    const vertOffset = n * 3;
    const mergedPos = new Float32Array(vertOffset * 2 * 3);
    mergedPos.set(skirtLeftPos, 0);
    mergedPos.set(skirtRightPos, vertOffset * 3);
    const mergedUv = new Float32Array(vertOffset * 2 * 2);
    mergedUv.set(skirtLeftUv, 0);
    mergedUv.set(skirtRightUv, vertOffset * 2);
    const mergedIdx = [...skirtLeftIdx];
    for (let i = 0; i < skirtRightIdx.length; i++) {
      mergedIdx.push(skirtRightIdx[i] + vertOffset);
    }
    skirtGeo = new THREE.BufferGeometry();
    skirtGeo.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
    skirtGeo.setAttribute('uv', new THREE.BufferAttribute(mergedUv, 2));
    skirtGeo.setIndex(mergedIdx);
    skirtGeo.computeVertexNormals();
  }

  return { deckGeo, curbGeo, skirtGeo };
}

function buildCurvedParkPaths3D(blueprint, env) {
  const grp = new THREE.Group();
  grp.name = 'CurvedParkPathways3D';
  const {
    mat,
    bayCobbleMat,
    pathCurbGraniteMat,
    pathCurbSandstoneMat,
    pathSoftDirtSkirtMat,
    disposables,
  } = createParkWalkwayMaterialSet();
  const defs = resolveParkPathDefs(blueprint);
  const renderedRuns = [];
  let parkPathCount = 0;

  const stairways = blueprint.stairways3D || [];
  const isTouchingEndpointHub = (wx, wy) => {
    if (env.isOnAnyPier && env.isOnAnyPier(wx, wy, 0.05)) return true;
    if (env.isOnPlaza && env.isOnPlaza(wx, wy, 0.05)) return true;
    if (env.isNearRoadOrSidewalkExact && env.isNearRoadOrSidewalkExact(wx, wy, 0.05)) return true;
    for (let i = 0; i < stairways.length; i++) {
      const sw = stairways[i];
      if (!sw?.points?.length) continue;
      const hw = sw.halfWidth ?? (sw.width ? sw.width * 0.5 : 0.16);
      if (projectPointToPolyline(wx, wy, sw.points).dist <= hw + 0.05) return true;
    }
    return false;
  };

  const canEmitSkirtAt = (wx, wy) => {
    if (wx < 0.25 || wx > WORLD_UNITS_W - 0.25 || wy < 0.25 || wy > WORLD_UNITS_H - 0.25) return false;
    if (env.spatialField) {
      if (env.spatialField.isWaterExact(wx, wy)) return false;
      if (env.spatialField.isOnRoad(wx, wy) || env.spatialField.isSidewalk(wx, wy)) return false;
    }
    if (env.isInWaterExact && env.isInWaterExact(wx, wy)) return false;
    if (env.isNearLakeShoreCoping && env.isNearLakeShoreCoping(wx, wy, 0.05)) return false;
    if (env.isNearRoadOrSidewalkExact && env.isNearRoadOrSidewalkExact(wx, wy, 0.01)) return false;
    if (env.isOnPlaza && env.isOnPlaza(wx, wy, 0.0)) return false;
    if (env.isOnAnyPier && env.isOnAnyPier(wx, wy, 0.03)) return false;
    return true;
  };

  const isPathSampleClear = (wx, wy, nx, ny, hw, isExplicit = false, isEndpointSample = false) => {
    if (isExplicit) {
      // Modul 2.3: NEVER drop endpoint or near-endpoint samples that touch a pier, plaza, stairway, or sidewalk!
      if (isEndpointSample || isTouchingEndpointHub(wx, wy)) {
        if (env.isInsideAnyBuildingObb && env.isInsideAnyBuildingObb(wx, wy, -0.02)) return false;
        if (env.isNearRoadAsphaltExact && env.isNearRoadAsphaltExact(wx, wy, -0.03)) return false;
        return true;
      }
      // Interior explicit sample: only reject if [wx, wy] itself is strictly deep inside water (and not on a pier),
      // strictly inside a building OBB (margin = -0.02), or deep inside road asphalt (dist < road.halfWidth - 0.03).
      const onPier = env.isOnAnyPier && env.isOnAnyPier(wx, wy, 0.04);
      if (!onPier) {
        if (env.spatialField && env.spatialField.isWaterExact(wx, wy)) return false;
        if (env.isInWaterExact && env.isInWaterExact(wx, wy)) return false;
      }
      if (env.isInsideAnyBuildingObb && env.isInsideAnyBuildingObb(wx, wy, -0.02)) return false;
      if (env.isNearRoadAsphaltExact && env.isNearRoadAsphaltExact(wx, wy, -0.03)) return false;
      return true;
    }

    const probes = [
      [wx, wy],
      [wx - nx * hw, wy - ny * hw],
      [wx + nx * hw, wy + ny * hw],
    ];
    for (let i = 0; i < probes.length; i++) {
      const [px, py] = probes[i];
      if (px < 0.35 || px > WORLD_UNITS_W - 0.35 || py < 0.35 || py > WORLD_UNITS_H - 0.35) return false;
      if (env.spatialField) {
        if (env.spatialField.isWaterExact(px, py)) return false;
        if (env.spatialField.isOnRoad(px, py) || env.spatialField.isSidewalk(px, py)) return false;
        if (env.spatialField.containsAnyBuilding(px, py, 0.14)) return false;
      }
      if (env.isInWaterExact && env.isInWaterExact(px, py)) return false;
      if (env.isNearRoadOrSidewalkExact(px, py, 0.03)) return false;
      if (env.isOnRailBed(px, py, 0.34)) return false;
      if (env.isOnPlaza(px, py, 0.02)) return false;
      if (env.isOnAnyApron(px, py, 0.06)) return false;
    }
    return true;
  };

  for (const def of defs) {
    // Modul 2.3: NEVER drop or coarsen control points on def.isExplicit (blueprint.parkPaths)!
    // Preserve rawPts[0], all intermediate points (e.g. pier_olympiasee 9.32,1.74 & stair_olympiaberg_pergola 8.95,1.74),
    // and rawPts[last] verbatim within 0.000 u!
    let ctrl = def.rawPts;
    if (!def.isExplicit && ctrl.length > 14) {
      const step = Math.max(2, Math.floor(ctrl.length / 8));
      const slim = [ctrl[0]];
      for (let i = step; i < ctrl.length - 1; i += step) slim.push(ctrl[i]);
      slim.push(ctrl[ctrl.length - 1]);
      ctrl = slim;
    }
    const samplesPerSeg = def.isExplicit ? (ctrl.length >= 16 ? 2 : 6) : 14;
    const table = buildArcLengthTable(
      ctrl.map((q) => [q.x, q.y]),
      { closed: false, samplesPerSeg }
    );
    const minTotalLen = def.isExplicit ? 0.08 : 0.45;
    if (!table || table.totalLength < minTotalLen) continue;

    const sampleStep = def.isExplicit
      ? Math.min(0.11, Math.max(0.022, table.totalLength / 6))
      : 0.13;
    const count = Math.max(4, Math.ceil(table.totalLength / sampleStep));
    let curPts = [];
    let curNorms = [];

    const flushRun = () => {
      const minPts = def.isExplicit ? 3 : 4;
      const minRunLen = def.isExplicit ? 0.08 : 0.42;
      if (curPts.length >= minPts) {
        let runLen = 0;
        for (let k = 1; k < curPts.length; k++) {
          runLen += Math.hypot(curPts[k].x - curPts[k - 1].x, curPts[k].y - curPts[k - 1].y);
        }
        if (runLen >= minRunLen) {
          const built = buildParkRibbonGeometry(
            curPts,
            curNorms,
            def.halfWidth,
            blueprint,
            canEmitSkirtAt
          );
          if (built?.deckGeo) {
            const runIdx = parkPathCount + 1;
            const deckMesh = new THREE.Mesh(built.deckGeo, mat);
            deckMesh.receiveShadow = true;
            deckMesh.name = `park_path_${def.id}_${runIdx}`;
            grp.add(deckMesh);
            disposables.push(built.deckGeo);

            if (built.curbGeo) {
              const curbMesh = new THREE.Mesh(
                built.curbGeo,
                def.useSandstoneCurb ? pathCurbSandstoneMat : pathCurbGraniteMat
              );
              curbMesh.castShadow = true;
              curbMesh.receiveShadow = true;
              curbMesh.name = `park_path_${def.id}_${runIdx}_curb`;
              grp.add(curbMesh);
              disposables.push(built.curbGeo);
            }

            if (built.skirtGeo) {
              const skirtMesh = new THREE.Mesh(built.skirtGeo, pathSoftDirtSkirtMat);
              skirtMesh.receiveShadow = true;
              skirtMesh.renderOrder = 1;
              skirtMesh.name = `park_path_${def.id}_${runIdx}_dirt_skirt`;
              grp.add(skirtMesh);
              disposables.push(built.skirtGeo);
            }

            renderedRuns.push({
              id: def.id,
              halfWidth: def.halfWidth,
              points: curPts,
              normals: curNorms,
              length: runLen,
            });
            parkPathCount++;
          }
        }
      }
      curPts = [];
      curNorms = [];
    };

    const rawFirst = ctrl[0];
    const rawLast = ctrl[ctrl.length - 1];
    for (let i = 0; i <= count; i++) {
      const s = (table.totalLength * i) / count;
      const sp = sampleByArcLength(table, s);
      // Pin exact first & last sample coordinates to rawPts[0] / rawPts[last] within 0.000 u!
      const sx = def.isExplicit && i === 0 ? rawFirst.x : def.isExplicit && i === count ? rawLast.x : sp.x;
      const sy = def.isExplicit && i === 0 ? rawFirst.y : def.isExplicit && i === count ? rawLast.y : sp.y;
      const isEndpointSample = i <= 1 || i >= count - 1;
      if (isPathSampleClear(sx, sy, sp.nx, sp.ny, def.halfWidth, def.isExplicit, isEndpointSample)) {
        curPts.push({ x: sx, y: sy });
        curNorms.push({ x: sp.nx, y: sp.ny });
      } else {
        flushRun();
      }
    }
    flushRun();
  }

  return { group: grp, parkPathCount, renderedRuns, bayCobbleMat, disposables };
}

// ---------------------------------------------------------------------------
// 8b. Remediation 4.2 — Level Paved Park Bench Overlook Bays (`buildParkOverlookBays3D`)
// ---------------------------------------------------------------------------
function buildParkOverlookBays3D(blueprint, renderedRuns, bayCobbleMat) {
  const grp = new THREE.Group();
  grp.name = 'ParkOverlookBays3D';
  const disposables = [];
  const wp = blueprint.waterPolygons || {};

  const findNearestPathAnchor = (targetX, targetY, preferredPathId = null) => {
    let best = null;
    for (let i = 0; i < renderedRuns.length; i++) {
      const run = renderedRuns[i];
      if (preferredPathId && !String(run.id || '').includes(preferredPathId)) continue;
      const pr = projectPointToPolyline(targetX, targetY, run.points);
      if (!best || pr.dist < best.dist) {
        best = { ...pr, halfWidth: run.halfWidth, runId: run.id };
      }
    }
    if (!best && preferredPathId) {
      return findNearestPathAnchor(targetX, targetY, null);
    }
    return best;
  };

  const snapSpecToPathAndLake = (
    id,
    anchorX,
    anchorY,
    outDirTarget,
    preferredPathId,
    rawW = 0.54,
    rawD = 0.28,
    preserveCenter = false
  ) => {
    const rawWu = rawW >= 1.5 ? rawW / TILE : rawW;
    const rawDu = rawD >= 1.0 ? rawD / TILE : rawD;
    // Width runs parallel to parkPath (wider dimension ~5.2-5.6m); depth extends outward (~2.6-3.0m)
    const wUnits = Math.max(rawWu, rawDu);
    const dUnits = Math.min(rawWu, rawDu);
    const anchor = findNearestPathAnchor(anchorX, anchorY, preferredPathId);
    if (!anchor) {
      return { id, cx: anchorX, cy: anchorY, wUnits, dUnits, yaw: 0 };
    }
    let nx = anchor.nx;
    let ny = anchor.ny;
    const toOutX = (outDirTarget?.x ?? anchorX) - anchor.x;
    const toOutY = (outDirTarget?.y ?? anchorY) - anchor.y;
    if (nx * toOutX + ny * toOutY < 0) {
      nx = -nx;
      ny = -ny;
    }
    const nLen = Math.hypot(nx, ny) || 1;
    nx /= nLen;
    ny /= nLen;

    const hd = dUnits * 0.5;
    const pathHw = anchor.halfWidth || 0.13;
    let cx = anchorX;
    let cy = anchorY;
    const projOff = (anchorX - anchor.x) * nx + (anchorY - anchor.y) * ny;
    // Ensure back edge (-hd) always tucks inside the parkPath outer curb (zero grass gap!)
    if (!preserveCenter || projOff - hd > pathHw - 0.015 || projOff < 0.04) {
      const centerOff = Math.max(0.08, pathHw - 0.025) + hd;
      cx = anchor.x + nx * centerOff;
      cy = anchor.y + ny * centerOff;
    }
    const yaw = Math.atan2(nx, ny);
    return { id, cx, cy, wUnits, dUnits, yaw };
  };

  const rawList = Array.isArray(blueprint.parkOverlookBays) ? blueprint.parkOverlookBays : [];
  const baySpecs = [];

  for (let i = 0; i < rawList.length; i++) {
    const b = rawList[i];
    if (!b) continue;
    const bx = Number(b.cx ?? b.x ?? b.wx);
    const by = Number(b.cy ?? b.y ?? b.wy);
    if (!Number.isFinite(bx) || !Number.isFinite(by)) continue;
    if (Array.isArray(b.ensemble) && b.ensemble.length > 0 && Number.isFinite(Number(b.yaw))) {
      // v3.10 Single Source of Truth: worldBlueprint.js `buildFlushBenchBay` already computed exact
      // center, 0.05u tuck under sidewalk/path, +Z front yaw facing path/sidewalk/water, and ensemble!
      baySpecs.push({
        id: b.id || `overlook_bay_${i + 1}`,
        cx: bx,
        cy: by,
        wUnits: Number(b.width ?? b.w ?? 0.44),
        dUnits: Number(b.depth ?? b.d ?? 0.22),
        yaw: Number(b.yaw),
        anchorKind: b.anchorKind || (b.roadId ? 'road' : 'path'),
        ensemble: b.ensemble,
      });
    } else {
      const rawW = b.polyW ?? b.obb?.w ?? b.w ?? b.width ?? 0.44;
      const rawD = b.polyD ?? b.obb?.d ?? b.d ?? b.depth ?? 0.22;
      const snapped = snapSpecToPathAndLake(
        b.id || `overlook_bay_${i + 1}`,
        bx,
        by,
        { x: bx, y: by },
        b.pathId || null,
        rawW,
        rawD,
        true
      );
      baySpecs.push({ ...snapped, anchorKind: 'path', ensemble: null });
    }
  }

  const flagMaps = getPalworldSurfaceMaps('cobble_flagstone');
  const ashlarMaps = getPalworldSurfaceMaps('stone_ashlar');

  const curbMat = new THREE.MeshStandardMaterial({
    color: 0xeae1cf,
    map: flagMaps?.map || ashlarMaps?.map || null,
    bumpMap: flagMaps?.bumpMap || ashlarMaps?.bumpMap || null,
    roughnessMap: flagMaps?.roughnessMap || ashlarMaps?.roughnessMap || null,
    bumpScale: 0.055,
    roughness: 0.84,
    metalness: 0.0,
  });
  attachPalworldRimShader(curbMat, { strength: 0.12, power: 2.8 });

  const retainWallMat = new THREE.MeshStandardMaterial({
    color: 0xd8ccb6,
    map: ashlarMaps?.map || null,
    bumpMap: ashlarMaps?.bumpMap || null,
    roughnessMap: ashlarMaps?.roughnessMap || null,
    bumpScale: 0.085,
    roughness: 0.90,
    metalness: 0.0,
  });
  attachPalworldRimShader(retainWallMat, { strength: 0.11, power: 2.9 });
  disposables.push(curbMat, retainWallMat);

  const bays = [];
  const bayObbs = [];

  for (const spec of baySpecs) {
    const { id, cx, cy, wUnits, dUnits, yaw, anchorKind } = spec;
    const wM = wUnits * TILE; // ~4.4 m
    const dM = dUnits * TILE; // ~2.2 m
    const hwM = wM * 0.5;
    const hdM = dM * 0.5;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);

    const toWorldUnits = (lxM, lzM) => ({
      wx: cx + (lxM * cosY + lzM * sinY) / TILE,
      wy: cy + (-lxM * sinY + lzM * cosY) / TILE,
    });

    const centerGroundY = Math.max(0, getBaseElev(cx, cy, blueprint));
    // Tuck 2–3 mm cleanly under road sidewalk (+0.060 m) or park path (+0.042 m) for zero grass gap & zero Z-fighting!
    const deckY = centerGroundY + (anchorKind === 'road' ? 0.057 : 0.040);
    const skirtBotY = deckY - 0.25;

    const bayGroup = new THREE.Group();
    bayGroup.name = id;
    bayGroup.position.set(cx * TILE, 0, cy * TILE);
    bayGroup.rotation.y = yaw;

    // 1) Dead-level cobblestone/flagstone platform deck — square OPEN +Z front mouth (tucked under sidewalk/path),
    //    gently rounded REAR corners at (-hwM, -hdM) & (+hwM, -hdM)!
    const cornerR = 0.24;
    const deckGeo = new THREE.PlaneGeometry(wM, dM, 14, 8);
    deckGeo.rotateX(-Math.PI / 2);
    const dPos = deckGeo.attributes.position;
    const dUv = deckGeo.attributes.uv;
    const cxCorner = hwM - cornerR;
    const czRearCorner = -hdM + cornerR;

    for (let i = 0; i < dPos.count; i++) {
      let lx = dPos.getX(i);
      let lz = dPos.getZ(i);
      if (Math.abs(lx) > cxCorner && lz < czRearCorner) {
        const sgn = lx >= 0 ? 1 : -1;
        const dx = Math.abs(lx) - cxCorner;
        const dz = czRearCorner - lz;
        const r = Math.hypot(dx, dz);
        if (r > cornerR) {
          lx = sgn * (cxCorner + (dx / r) * cornerR);
          lz = czRearCorner - (dz / r) * cornerR;
        }
      }
      dPos.setXYZ(i, lx, deckY, lz);
      dUv.setXY(i, (lx + hwM) / 1.15, (lz + hdM) / 1.15);
    }
    dPos.needsUpdate = true;
    dUv.needsUpdate = true;
    deckGeo.computeVertexNormals();

    const deckMesh = new THREE.Mesh(deckGeo, bayCobbleMat);
    deckMesh.receiveShadow = true;
    deckMesh.name = `${id}_cobble_deck`;
    bayGroup.add(deckMesh);
    disposables.push(deckGeo);

    // 2) 3-sided granite U-curb ONLY along rear landward edges: -X left -> rear-left arc -> -Z rear -> rear-right arc -> +X right!
    //    Stops 0.45 m short of +hdM so the OPEN +Z front mouth merges cleanly into sidewalk/park path!
    const curbEndZ = hdM - 0.45;
    const uPts = [];
    const sideSteps = 5;
    const arcSteps = 4;
    const rearSteps = 8;

    for (let s = 0; s <= sideSteps; s++) {
      const z = curbEndZ + ((czRearCorner - curbEndZ) * s) / sideSteps;
      uPts.push({ x: -hwM, z, nx: -1, nz: 0 });
    }
    for (let s = 1; s <= arcSteps; s++) {
      const a = Math.PI + (Math.PI * 0.5 * s) / arcSteps;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      uPts.push({ x: -cxCorner + c * cornerR, z: czRearCorner + sn * cornerR, nx: c, nz: sn });
    }
    for (let s = 1; s < rearSteps; s++) {
      const x = -cxCorner + (2 * cxCorner * s) / rearSteps;
      uPts.push({ x, z: -hdM, nx: 0, nz: -1 });
    }
    for (let s = 0; s <= arcSteps; s++) {
      const a = Math.PI * 1.5 + (Math.PI * 0.5 * s) / arcSteps;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      uPts.push({ x: cxCorner + c * cornerR, z: czRearCorner + sn * cornerR, nx: c, nz: sn });
    }
    for (let s = 1; s <= sideSteps; s++) {
      const z = czRearCorner + ((curbEndZ - czRearCorner) * s) / sideSteps;
      uPts.push({ x: hwM, z, nx: 1, nz: 0 });
    }

    const curbPos = [];
    const curbUv = [];
    const curbIdx = [];
    const wallPos = [];
    const wallUv = [];
    const wallIdx = [];

    const CURB_K = 4;
    const curbD = [-0.16, -0.13, 0.06, 0.09];
    const curbLift = [-0.020, 0.044, 0.042, -0.018];
    const curbV = [0.0, 0.08, 0.31, 0.40];

    const WALL_K = 2;
    let uArcM = 0;
    for (let i = 0; i < uPts.length; i++) {
      const pt = uPts[i];
      if (i > 0) uArcM += Math.hypot(pt.x - uPts[i - 1].x, pt.z - uPts[i - 1].z);
      const uC = uArcM / 1.4;
      const uW = uArcM / 2.2;

      for (let k = 0; k < CURB_K; k++) {
        curbPos.push(pt.x + pt.nx * curbD[k], deckY + curbLift[k], pt.z + pt.nz * curbD[k]);
        curbUv.push(uC, curbV[k]);
      }

      wallPos.push(pt.x + pt.nx * 0.07, deckY - 0.005, pt.z + pt.nz * 0.07);
      wallUv.push(uW, 0.0);
      wallPos.push(pt.x + pt.nx * 0.14, skirtBotY, pt.z + pt.nz * 0.14);
      wallUv.push(uW, (deckY - skirtBotY) / 2.2);

      if (i < uPts.length - 1) {
        const cA = i * CURB_K;
        const cB = (i + 1) * CURB_K;
        for (let k = 0; k < CURB_K - 1; k++) {
          const a = cA + k;
          const b = cA + k + 1;
          const c = cB + k + 1;
          const d = cB + k;
          curbIdx.push(a, b, c, a, c, d);
        }

        const wA = i * WALL_K;
        const wB = (i + 1) * WALL_K;
        wallIdx.push(wA, wA + 1, wB + 1, wA, wB + 1, wB);
      }
    }

    const curbGeo = new THREE.BufferGeometry();
    curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPos, 3));
    curbGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curbUv, 2));
    curbGeo.setIndex(curbIdx);
    curbGeo.computeVertexNormals();

    const curbMesh = new THREE.Mesh(curbGeo, curbMat);
    curbMesh.castShadow = true;
    curbMesh.receiveShadow = true;
    curbMesh.name = `${id}_granite_curb`;
    bayGroup.add(curbMesh);
    disposables.push(curbGeo);

    const wallGeo = new THREE.BufferGeometry();
    wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(wallPos, 3));
    wallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wallUv, 2));
    wallGeo.setIndex(wallIdx);
    wallGeo.computeVertexNormals();

    const wallMesh = new THREE.Mesh(wallGeo, retainWallMat);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    wallMesh.name = `${id}_retaining_skirt`;
    bayGroup.add(wallMesh);
    disposables.push(wallGeo);

    grp.add(bayGroup);

    const obb = createObb(cx, cy, wUnits, dUnits, yaw, { id, deckY });
    bayObbs.push(obb);

    let ensembleItems;
    if (Array.isArray(spec.ensemble) && spec.ensemble.length > 0) {
      ensembleItems = spec.ensemble.map((it) => ({
        kind: it.modelKey || it.kind,
        x: it.x,
        y: it.y,
        yaw: it.yaw,
      }));
    } else {
      const benchWorld = toWorldUnits(0.0, -0.45);
      const binWorld = toWorldUnits(1.55, -0.25);
      const lampWorld = toWorldUnits(-1.60, -0.30);
      ensembleItems = [
        { kind: 'sp_park_bench', x: benchWorld.wx, y: benchWorld.wy, yaw },
        { kind: 'sp_trash_bin', x: binWorld.wx, y: binWorld.wy, yaw },
        { kind: 'sp_park_lamp', x: lampWorld.wx, y: lampWorld.wy, yaw },
      ];
    }
    bays.push({
      id,
      cx,
      cy,
      wUnits,
      dUnits,
      yaw,
      deckY,
      obb,
      ensemble: ensembleItems,
    });
  }

  return {
    group: grp,
    overlookBayCount: bays.length,
    bays,
    bayObbs,
    disposables,
  };
}

// ---------------------------------------------------------------------------
// 8c. Level Paved Stone Plateaus under Wooden Pergolas (`buildParkPergolaPlateaus3D`)
// ---------------------------------------------------------------------------
function buildParkPergolaPlateaus3D(blueprint, bayCobbleMat) {
  const grp = new THREE.Group();
  grp.name = 'ParkPergolaPlateaus3D';
  const disposables = [];

  const rawList =
    Array.isArray(blueprint.parkPergolaPlateaus) && blueprint.parkPergolaPlateaus.length > 0
      ? blueprint.parkPergolaPlateaus
      : [
          { id: 'pergola_olympiapark', parkId: 'olympiapark', name: 'Olympiaberg-Pergola', cx: 8.72, cy: 1.04, radius: 0.32 },
          { id: 'pergola_westpark', parkId: 'westpark', name: 'Westpark-Pergola', cx: 0.85, cy: 7.05, radius: 0.32 },
          { id: 'pergola_allianz', parkId: 'allianz_stadionpark', name: 'Allianz-Park-Pergola', cx: 25.55, cy: 13.72, radius: 0.32 },
        ];

  const flagMaps = getPalworldSurfaceMaps('cobble_flagstone');
  const ashlarMaps = getPalworldSurfaceMaps('stone_ashlar');

  const curbMat = new THREE.MeshStandardMaterial({
    color: 0xeae1cf,
    map: flagMaps?.map || ashlarMaps?.map || null,
    bumpMap: flagMaps?.bumpMap || ashlarMaps?.bumpMap || null,
    roughnessMap: flagMaps?.roughnessMap || ashlarMaps?.roughnessMap || null,
    bumpScale: 0.055,
    roughness: 0.84,
    metalness: 0.0,
  });
  attachPalworldRimShader(curbMat, { strength: 0.12, power: 2.8 });

  const retainWallMat = new THREE.MeshStandardMaterial({
    color: 0xd8ccb6,
    map: ashlarMaps?.map || null,
    bumpMap: ashlarMaps?.bumpMap || null,
    roughnessMap: ashlarMaps?.roughnessMap || null,
    bumpScale: 0.085,
    roughness: 0.90,
    metalness: 0.0,
  });
  attachPalworldRimShader(retainWallMat, { strength: 0.11, power: 2.9 });
  disposables.push(curbMat, retainWallMat);

  const plateaus = [];
  const SEGS = 16; // Smooth octagonal-rounded cobblestone patio ring

  for (let i = 0; i < rawList.length; i++) {
    const p = rawList[i];
    if (!p) continue;
    const cx = p.cx ?? p.x;
    const cy = p.cy ?? p.y;
    const radius = Number.isFinite(p.radius) ? p.radius : 0.32;
    if (!Number.isFinite(cx) || !Number.isFinite(cy)) continue;

    const id = p.id || `pergola_plateau_${i + 1}`;
    const rM = radius * TILE; // ~3.20 m radius (6.40 m diameter)
    const centerGroundY = Math.max(0, getBaseElev(cx, cy, blueprint));
    const deckY = centerGroundY + 0.075;
    const skirtBotY = deckY - 0.95; // -0.95 m retaining skirt so zero edge ever floats on hillside slopes!

    const pGroup = new THREE.Group();
    pGroup.name = id;
    pGroup.position.set(cx * TILE, 0, cy * TILE);

    // 1) Level 16-sided cobblestone stone patio cap with world-meter UVs matching bayCobbleMat
    const capGeo = new THREE.CircleGeometry(rM, SEGS);
    capGeo.rotateX(-Math.PI / 2);
    const cPos = capGeo.attributes.position;
    const cUv = capGeo.attributes.uv;
    for (let vi = 0; vi < cPos.count; vi++) {
      const lx = cPos.getX(vi);
      const lz = cPos.getZ(vi);
      cPos.setY(vi, deckY);
      cUv.setXY(vi, (lx + rM) / 1.15, (lz + rM) / 1.15);
    }
    cPos.needsUpdate = true;
    cUv.needsUpdate = true;
    capGeo.computeVertexNormals();

    const capMesh = new THREE.Mesh(capGeo, bayCobbleMat);
    capMesh.receiveShadow = true;
    capMesh.name = `${id}_cobble_patio`;
    pGroup.add(capMesh);
    disposables.push(capGeo);

    // 2) Closed rounded pale-granite coping curb ring (+0.048m proud) & -0.95m battered stone retaining skirt
    const curbPos = [];
    const curbUv = [];
    const curbIdx = [];
    const wallPos = [];
    const wallUv = [];
    const wallIdx = [];

    const CURB_K = 4;
    const curbD = [-0.18, -0.15, 0.06, 0.10];
    const curbLift = [-0.025, 0.050, 0.046, -0.020];
    const curbV = [0.0, 0.08, 0.31, 0.40];
    const WALL_K = 2;
    const ringLenM = 2 * Math.PI * rM;

    for (let s = 0; s <= SEGS; s++) {
      const ang = (s / SEGS) * Math.PI * 2;
      const nx = Math.cos(ang);
      const nz = Math.sin(ang);
      const px = nx * rM;
      const pz = nz * rM;
      const arcM = (s / SEGS) * ringLenM;
      const uC = arcM / 1.4;
      const uW = arcM / 2.2;

      for (let k = 0; k < CURB_K; k++) {
        curbPos.push(px + nx * curbD[k], deckY + curbLift[k], pz + nz * curbD[k]);
        curbUv.push(uC, curbV[k]);
      }

      // Retaining skirt top tucked inside curb lip -> battered base at deckY - 0.95m
      wallPos.push(px + nx * 0.07, deckY - 0.005, pz + nz * 0.07);
      wallUv.push(uW, 0.0);
      wallPos.push(px + nx * 0.20, skirtBotY, pz + nz * 0.20);
      wallUv.push(uW, (deckY - skirtBotY) / 2.2);

      if (s < SEGS) {
        const cA = s * CURB_K;
        const cB = (s + 1) * CURB_K;
        for (let k = 0; k < CURB_K - 1; k++) {
          curbIdx.push(cA + k, cB + k, cB + k + 1, cA + k, cB + k + 1, cA + k + 1);
        }
        const wA = s * WALL_K;
        const wB = (s + 1) * WALL_K;
        wallIdx.push(wA, wB, wB + 1, wA, wB + 1, wA + 1);
      }
    }

    const curbGeo = new THREE.BufferGeometry();
    curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPos, 3));
    curbGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curbUv, 2));
    curbGeo.setIndex(curbIdx);
    curbGeo.computeVertexNormals();

    const curbMesh = new THREE.Mesh(curbGeo, curbMat);
    curbMesh.castShadow = true;
    curbMesh.receiveShadow = true;
    curbMesh.name = `${id}_granite_curb`;
    pGroup.add(curbMesh);
    disposables.push(curbGeo);

    const wallGeo = new THREE.BufferGeometry();
    wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(wallPos, 3));
    wallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wallUv, 2));
    wallGeo.setIndex(wallIdx);
    wallGeo.computeVertexNormals();

    const wallMesh = new THREE.Mesh(wallGeo, retainWallMat);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    wallMesh.name = `${id}_retaining_skirt`;
    pGroup.add(wallMesh);
    disposables.push(wallGeo);

    grp.add(pGroup);
    plateaus.push({ id, parkId: p.parkId || null, cx, cy, radius, deckY });
  }

  return {
    group: grp,
    pergolaPlateauCount: plateaus.length,
    plateaus,
    disposables,
  };
}

// ---------------------------------------------------------------------------
// 8d. Modul 5.1 & 5.2 — All 24 Plazas (Civic, Heidelberg Cobble, Museumsinsel,
//     Olympia Campus & Algarve Coastal Sandstone) with +0.045 m Decks,
//     Hard-Split 3D Beveled Stone Curbs (-0.45 m Skirt) & 0.48 m Soft Dirt Skirts
// ---------------------------------------------------------------------------
function paintRegionalPaverCanvas(aCtx, bCtx, size, rows, cols, mortarHex, tones, roundFrac, seed) {
  const rand = makeRng(seed);
  const rowH = size / rows;
  const colW = size / cols;

  aCtx.fillStyle = mortarHex;
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(64,64,64)';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 64; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const rx = 16 + rand() * 34;
    const bright = rand() > 0.48;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const cx = px + ox;
        const cy = py + oy;
        if (cx + rx < 0 || cx - rx > size || cy + rx < 0 || cy - rx > size) continue;
        const g = aCtx.createRadialGradient(cx, cy, 1, cx, cy, rx);
        g.addColorStop(0, bright ? 'rgba(255, 251, 240, 0.20)' : 'rgba(148, 126, 98, 0.18)');
        g.addColorStop(1, 'rgba(200, 185, 160, 0)');
        aCtx.fillStyle = g;
        aCtx.beginPath();
        aCtx.arc(cx, cy, rx, 0, Math.PI * 2);
        aCtx.fill();
      }
    }
  }

  for (let row = 0; row < rows; row++) {
    const yBase = row * rowH;
    const stagger = (row % 2) * (colW * 0.5);
    for (let col = -1; col <= cols; col++) {
      const gap = 2.8 + (rand() - 0.5) * 0.8;
      const jx = (rand() - 0.5) * 1.3;
      const jy = (rand() - 0.5) * 1.2;
      const sx = col * colW + stagger + gap * 0.5 + jx;
      const sy = yBase + gap * 0.5 + jy;
      const sw = Math.max(8, colW - gap);
      const sh = Math.max(8, rowH - gap);
      const rad = Math.max(2.0, Math.min(sw, sh) * roundFrac);
      const fillHex = tones[Math.floor(rand() * tones.length)];
      const bumpCrown = 186 + Math.floor((rand() - 0.5) * 28);

      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          const dx = sx + ox;
          const dy = sy + oy;
          if (dx + sw < 0 || dx > size || dy + sh < 0 || dy > size) continue;

          aCtx.fillStyle = 'rgba(110, 94, 74, 0.30)';
          aCtx.beginPath();
          aCtx.roundRect(dx + 0.7, dy + 1.1, sw, sh, rad);
          aCtx.fill();

          aCtx.fillStyle = fillHex;
          aCtx.beginPath();
          aCtx.roundRect(dx, dy, sw, sh, rad);
          aCtx.fill();

          aCtx.fillStyle = 'rgba(255, 252, 245, 0.22)';
          aCtx.beginPath();
          aCtx.roundRect(
            dx + 1.8,
            dy + 1.5,
            Math.max(4, sw - 3.6),
            Math.max(4, sh * 0.44),
            Math.max(1.5, rad - 1.2)
          );
          aCtx.fill();

          aCtx.strokeStyle = 'rgba(126, 108, 86, 0.34)';
          aCtx.lineWidth = 1.1;
          aCtx.beginPath();
          aCtx.roundRect(dx, dy, sw, sh, rad);
          aCtx.stroke();

          bCtx.fillStyle = `rgb(${bumpCrown - 22},${bumpCrown - 22},${bumpCrown - 22})`;
          bCtx.beginPath();
          bCtx.roundRect(dx, dy, sw, sh, rad);
          bCtx.fill();

          bCtx.fillStyle = `rgb(${bumpCrown + 16},${bumpCrown + 16},${bumpCrown + 16})`;
          bCtx.beginPath();
          bCtx.roundRect(
            dx + 2.2,
            dy + 2.2,
            Math.max(3, sw - 4.4),
            Math.max(3, sh - 4.4),
            Math.max(1.5, rad - 1.2)
          );
          bCtx.fill();
        }
      }
    }
  }

  for (let i = 0; i < 900; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const r = 0.8 + rand() * 1.4;
    aCtx.fillStyle = rand() > 0.48 ? 'rgba(255, 252, 245, 0.22)' : 'rgba(136, 118, 94, 0.18)';
    aCtx.fillRect(px, py, r, r);
  }
}

function createRegionalPlazaMaterialSet() {
  const size = 512;
  const disposables = [];

  const buildDeckMat = (rows, cols, mortarHex, tones, roundFrac, seed, roughness = 0.86) => {
    const albC = makeSafeCanvas(size, size);
    const bmpC = makeSafeCanvas(size, size);
    paintRegionalPaverCanvas(
      albC.getContext('2d'),
      bmpC.getContext('2d'),
      size,
      rows,
      cols,
      mortarHex,
      tones,
      roundFrac,
      seed
    );
    const map = new THREE.CanvasTexture(albC);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 8;
    map.needsUpdate = true;

    const bumpMap = new THREE.CanvasTexture(bmpC);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.anisotropy = 8;
    bumpMap.needsUpdate = true;

    const mat = new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 0.048,
      roughness,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    attachPalworldRimShader(mat, { strength: 0.1, power: 2.9 });
    disposables.push(map, bumpMap, mat);
    return mat;
  };

  // 1) Crisp Munich / Olympia / Museumsinsel / Deggendorf granite & travertine flagstones
  const civicGraniteMat = buildDeckMat(
    7,
    6,
    '#bfb5a2',
    ['#eee8dc', '#e6ded0', '#dfd6c5', '#f3eee4', '#e3dacb', '#ebe4d6'],
    0.09,
    0x61a8b321,
    0.85
  );

  // 2) Warm Neckar Buntsandstein cobblestone setts for Heidelberg plazas (Schloss, Helmut, Altstadt)
  const heidelbergCobbleMat = buildDeckMat(
    10,
    12,
    '#977a65',
    ['#c99776', '#d6aa8b', '#b98465', '#dec0a5', '#c28f70', '#cfa081'],
    0.24,
    0x38d2e94f,
    0.88
  );

  // 3) Warm golden Algarve coastal limestone/sandstone pavers (6 Barranco beach/cliff terraces + Café Schwabing)
  const coastalSandstoneMat = buildDeckMat(
    7,
    7,
    '#c0a36c',
    ['#f0dda9', '#e7ce92', '#f5e6bc', '#dcc082', '#ebd59e', '#e3c78a'],
    0.12,
    0x94c17a53,
    0.86
  );

  // 4) Festive Bavarian warm sandstone-granite cobble for Oktoberfest Theresienwiese
  const oktoberfestCobbleMat = buildDeckMat(
    9,
    11,
    '#b19d7e',
    ['#e6d8be', '#dccbb0', '#efe3cd', '#d3c0a1', '#e2d2b7'],
    0.20,
    0x52f9a10c,
    0.87
  );

  const curbGraniteMat = createPath3DCurbMaterial('granite');
  const curbSandstoneMat = createPath3DCurbMaterial('sandstone');
  const softDirtSkirtMat = createSoftDirtSkirtMaterial({ side: THREE.DoubleSide });
  disposables.push(curbGraniteMat, curbSandstoneMat, softDirtSkirtMat);

  return {
    civicGraniteMat,
    heidelbergCobbleMat,
    coastalSandstoneMat,
    oktoberfestCobbleMat,
    curbGraniteMat,
    curbSandstoneMat,
    softDirtSkirtMat,
    disposables,
  };
}

function clipPlazaPolyAgainstHalfPlane(pts, evalFn) {
  const out = [];
  const n = pts.length;
  if (n === 0) return out;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const da = evalFn(a);
    const db = evalFn(b);
    const inA = da >= -1e-9;
    const inB = db >= -1e-9;
    if (inA && inB) {
      out.push(b);
    } else if (inA && !inB) {
      const t = da / (da - db || 1e-12);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    } else if (!inA && inB) {
      const t = da / (da - db || 1e-12);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      out.push(b);
    }
  }
  return out;
}

function clipPlazaPolyToCellRect(poly, cx0, cx1, cy0, cy1) {
  let res = clipPlazaPolyAgainstHalfPlane(poly, (p) => p.x - cx0);
  if (res.length < 3) return [];
  res = clipPlazaPolyAgainstHalfPlane(res, (p) => cx1 - p.x);
  if (res.length < 3) return [];
  res = clipPlazaPolyAgainstHalfPlane(res, (p) => p.y - cy0);
  if (res.length < 3) return [];
  res = clipPlazaPolyAgainstHalfPlane(res, (p) => cy1 - p.y);
  return res;
}

function buildGridSubdividedPlazaDeckGeo(poly, blueprint, yOffset = 0.045, uvRepeatM = 1.85, gridStep = 0.14) {
  if (!Array.isArray(poly) || poly.length < 3) return null;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const q = poly[i];
    if (q.x < minX) minX = q.x;
    if (q.x > maxX) maxX = q.x;
    if (q.y < minY) minY = q.y;
    if (q.y > maxY) maxY = q.y;
  }
  if (!Number.isFinite(minX) || maxX - minX < 1e-4 || maxY - minY < 1e-4) return null;

  const nx = Math.max(2, Math.ceil((maxX - minX) / gridStep));
  const ny = Math.max(2, Math.ceil((maxY - minY) / gridStep));
  const dx = (maxX - minX) / nx;
  const dy = (maxY - minY) / ny;
  const invRep = 1.0 / (uvRepeatM > 0 ? uvRepeatM : 1.85);

  const posArr = [];
  const uvArr = [];
  const idxArr = [];
  const vertMap = new Map();

  const getVertIdx = (wx, wy) => {
    const key = `${Math.round(wx * 100000)}_${Math.round(wy * 100000)}`;
    const hit = vertMap.get(key);
    if (hit !== undefined) return hit;
    const idx = posArr.length / 3;
    const vx = wx * TILE;
    const vz = wy * TILE;
    const vy = Math.max(0, getBaseElev(wx, wy, blueprint)) + yOffset;
    posArr.push(vx, vy, vz);
    uvArr.push(vx * invRep, vz * invRep);
    vertMap.set(key, idx);
    return idx;
  };

  for (let iy = 0; iy < ny; iy++) {
    const cy0 = minY + iy * dy;
    const cy1 = iy === ny - 1 ? maxY : minY + (iy + 1) * dy;
    for (let ix = 0; ix < nx; ix++) {
      const cx0 = minX + ix * dx;
      const cx1 = ix === nx - 1 ? maxX : minX + (ix + 1) * dx;
      const cellPoly = clipPlazaPolyToCellRect(poly, cx0, cx1, cy0, cy1);
      if (cellPoly.length < 3) continue;

      const clean = [];
      for (let k = 0; k < cellPoly.length; k++) {
        const cur = cellPoly[k];
        const prev = clean[clean.length - 1];
        if (!prev || Math.hypot(cur.x - prev.x, cur.y - prev.y) > 1e-6) {
          clean.push(cur);
        }
      }
      if (
        clean.length >= 2 &&
        Math.hypot(clean[0].x - clean[clean.length - 1].x, clean[0].y - clean[clean.length - 1].y) <= 1e-6
      ) {
        clean.pop();
      }
      if (clean.length < 3) continue;

      const i0 = getVertIdx(clean[0].x, clean[0].y);
      for (let k = 1; k < clean.length - 1; k++) {
        const pA = clean[0];
        const pB = clean[k];
        const pC = clean[k + 1];
        const crossY = (pB.y - pA.y) * (pC.x - pA.x) - (pB.x - pA.x) * (pC.y - pA.y);
        if (Math.abs(crossY) <= 1e-11) continue;
        const iB = getVertIdx(pB.x, pB.y);
        const iC = getVertIdx(pC.x, pC.y);
        if (crossY > 0) {
          idxArr.push(i0, iB, iC);
        } else {
          idxArr.push(i0, iC, iB);
        }
      }
    }
  }

  if (idxArr.length < 3) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
  geo.setIndex(idxArr);
  geo.computeVertexNormals();
  return geo;
}

function addOutwardSplitQuad(builder, a, b, c, d, desiredDir, uvs) {
  const e1x = b[0] - a[0];
  const e1y = b[1] - a[1];
  const e1z = b[2] - a[2];
  const e2x = d[0] - a[0];
  const e2y = d[1] - a[1];
  const e2z = d[2] - a[2];
  let nx = e1y * e2z - e1z * e2y;
  let ny = e1z * e2x - e1x * e2z;
  let nz = e1x * e2y - e1y * e2x;
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len;
  ny /= len;
  nz /= len;

  const dot = nx * desiredDir[0] + ny * desiredDir[1] + nz * desiredDir[2];
  if (dot >= 0) {
    builder.addQuad(a, b, c, d, [nx, ny, nz], uvs);
  } else {
    builder.addQuad(
      a,
      d,
      c,
      b,
      [-nx, -ny, -nz],
      [uvs[0], uvs[1], uvs[6], uvs[7], uvs[4], uvs[5], uvs[2], uvs[3]]
    );
  }
}

function buildPlazaCurbAndSoftSkirtGeometries(polyObj, rawPts, blueprint, canEmitPlazaSkirtAt) {
  if (!Array.isArray(rawPts) || rawPts.length < 3) return { curbGeo: null, skirtGeo: null };
  const basePts = rawPts.map(ptXY);
  if (
    basePts.length > 3 &&
    Math.hypot(
      basePts[0].x - basePts[basePts.length - 1].x,
      basePts[0].y - basePts[basePts.length - 1].y
    ) < 1e-5
  ) {
    basePts.pop();
  }
  if (basePts.length < 3) return { curbGeo: null, skirtGeo: null };

  let signedArea2 = 0;
  for (let i = 0; i < basePts.length; i++) {
    const a = basePts[i];
    const b = basePts[(i + 1) % basePts.length];
    signedArea2 += a.x * b.y - b.x * a.y;
  }
  const ccwSign = signedArea2 >= 0 ? 1 : -1;

  // Subdivide perimeter edges to <= 0.12 u (1.2 m) so curbs & 0.48 m soft dirt skirts hug hills cleanly
  const ring = [];
  for (let i = 0; i < basePts.length; i++) {
    const a = basePts[i];
    const b = basePts[(i + 1) % basePts.length];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(1, Math.ceil(segLen / 0.12));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      ring.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  if (ring.length < 3) return { curbGeo: null, skirtGeo: null };

  const curbBuilder = makeGeoBuilder();
  const skirtBuilder = makeGeoBuilder();
  let runM = 0;

  // 3D beveled stone perimeter curb profile (meters from polygon boundary along outward normal):
  //   d0 = -0.09 m (y = +0.040 m inner seam) -> d1 = -0.074 m (y = +0.053 m inner arris)
  //   -> d2 = +0.012 m (y = +0.051 m outer arris) -> d3 = +0.048 m (y = +0.015 m 45° chamfer)
  //   -> d4 = +0.068 m (y = -0.450 m buried stone foundation skirt!)
  const curbDM = [-0.09, -0.074, 0.012, 0.048, 0.068];
  const curbYM = [0.040, 0.053, 0.051, 0.015, -0.450];
  const curbVs = [
    [0.0, 0.06],
    [0.06, 0.25],
    [0.25, 0.36],
    [0.36, 0.85],
  ];

  // 0.48 m Soft Dirt/Grass Edge Skirt profile (meters from boundary along outward normal):
  //   s0 = +0.024 m (v = 0.0, +0.014 m) -> s1 = +0.25 m (v = 0.5, +0.011 m) -> s2 = +0.48 m (v = 1.0, +0.008 m)
  const skirtDM = [0.024, 0.25, 0.48];
  const skirtYM = [0.014, 0.011, 0.008];
  const skirtVs = [
    [0.0, 0.5],
    [0.5, 1.0],
  ];

  const evalPt3D = (baseP, outX, outY, offM, liftM) => {
    const wx = baseP.x + outX * (offM / TILE);
    const wy = baseP.y + outY * (offM / TILE);
    const e = Math.max(0, getBaseElev(wx, wy, blueprint));
    return [wx * TILE, e + liftM, wy * TILE];
  };

  for (let i = 0; i < ring.length; i++) {
    const p0 = ring[i];
    const p1 = ring[(i + 1) % ring.length];
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const segLenU = Math.hypot(dx, dy);
    if (segLenU <= 1e-6) continue;

    let outX = (dy / segLenU) * ccwSign;
    let outY = (-dx / segLenU) * ccwSign;
    const mx = (p0.x + p1.x) * 0.5;
    const my = (p0.y + p1.y) * 0.5;
    if (pointInPolygon(mx + outX * 0.025, my + outY * 0.025, polyObj)) {
      outX = -outX;
      outY = -outY;
    }

    const segLenM = segLenU * TILE;
    const u0C = runM / 1.6;
    const u1C = (runM + segLenM) / 1.6;
    const u0S = runM / 2.2;
    const u1S = (runM + segLenM) / 2.2;
    runM += segLenM;

    const c0 = curbDM.map((d, k) => evalPt3D(p0, outX, outY, d, curbYM[k]));
    const c1 = curbDM.map((d, k) => evalPt3D(p1, outX, outY, d, curbYM[k]));
    const curbDirs = [
      [-outX * 0.65, 0.75, -outY * 0.65],
      [0, 1, 0],
      [outX * 0.707, 0.707, outY * 0.707],
      [outX, 0, outY],
    ];
    for (let f = 0; f < 4; f++) {
      const [v0, v1] = curbVs[f];
      addOutwardSplitQuad(
        curbBuilder,
        c0[f],
        c1[f],
        c1[f + 1],
        c0[f + 1],
        curbDirs[f],
        [u0C, v0, u1C, v0, u1C, v1, u0C, v1]
      );
    }

    // Emit 0.48 m Soft Dirt/Grass Edge Skirt ONLY along dry grass/dune perimeter edges
    const midOutX = mx + outX * 0.026;
    const midOutY = my + outY * 0.026;
    const farOutX = mx + outX * 0.048;
    const farOutY = my + outY * 0.048;
    if (
      !canEmitPlazaSkirtAt ||
      (canEmitPlazaSkirtAt(midOutX, midOutY, polyObj) && canEmitPlazaSkirtAt(farOutX, farOutY, polyObj))
    ) {
      const s0 = skirtDM.map((d, k) => evalPt3D(p0, outX, outY, d, skirtYM[k]));
      const s1 = skirtDM.map((d, k) => evalPt3D(p1, outX, outY, d, skirtYM[k]));
      for (let f = 0; f < 2; f++) {
        const [v0, v1] = skirtVs[f];
        addOutwardSplitQuad(
          skirtBuilder,
          s0[f],
          s1[f],
          s1[f + 1],
          s0[f + 1],
          [0, 1, 0],
          [u0S, v0, u1S, v0, u1S, v1, u0S, v1]
        );
      }
    }
  }

  return {
    curbGeo: curbBuilder.build(),
    skirtGeo: skirtBuilder.build(),
  };
}

function buildAllLandmarkPlazas3D(blueprint, env) {
  const grp = new THREE.Group();
  grp.name = 'LandmarkAndCivicPlazas3D';

  const mats = createRegionalPlazaMaterialSet();
  const disposables = [...mats.disposables];

  // Index metadata across landmarkPlazas, heidelbergCobblePlazas, subwayBays & named blueprint fields
  const metaByPoly = new Map();
  const registerMeta = (item, fallbackSurface = null) => {
    if (!item) return;
    const poly = item.polygon || item;
    if (!poly) return;
    if (!metaByPoly.has(poly)) {
      metaByPoly.set(poly, {
        id: item.id || null,
        surface: item.surface || poly.surface || fallbackSurface,
        cx: item.cx,
        cy: item.cy,
      });
    }
  };
  for (const lp of blueprint.landmarkPlazas || []) registerMeta(lp);
  for (const hcp of blueprint.heidelbergCobblePlazas || []) registerMeta(hcp, 'heidelberg_cobble');
  for (const sb of blueprint.subwayBays || []) registerMeta(sb, 'subway_bay');
  registerMeta(blueprint.schlossPlaza, 'heidelberg_cobble');
  registerMeta(blueprint.helmutPlaza, 'heidelberg_cobble');
  registerMeta(blueprint.heidelbergAltstadtPlaza, 'heidelberg_cobble');
  registerMeta(blueprint.cafeSchwabingTerrace, 'cafe_terrace');
  registerMeta(blueprint.oktoberfestPlaza, 'oktoberfest');
  registerMeta(blueprint.allianzEsplanade, 'civic_granite');
  registerMeta(blueprint.olympiaCampusPlaza, 'civic_granite');
  registerMeta(blueprint.museumsInselPlaza, 'civic_granite');

  const uniqueEntries = [];
  const seenPolys = new Set();
  const seenIds = new Set();

  const candidateList = [
    ...(blueprint.plazas || []),
    ...(blueprint.landmarkPlazas || []),
    ...(blueprint.heidelbergCobblePlazas || []),
    ...(blueprint.subwayBays || []),
  ];

  for (let i = 0; i < candidateList.length; i++) {
    const item = candidateList[i];
    if (!item) continue;
    const poly = item.polygon || item;
    const pts = getPolyPts(poly);
    if (pts.length < 3 || seenPolys.has(poly)) continue;
    const meta = metaByPoly.get(poly) || item;
    const id = meta?.id || item?.id || `plaza_${uniqueEntries.length + 1}`;
    if (meta?.id && seenIds.has(meta.id)) continue;

    const bounds = computePolyBounds(poly);
    const cx = Number.isFinite(meta?.cx) ? meta.cx : (bounds.minX + bounds.maxX) * 0.5;
    const cy = Number.isFinite(meta?.cy) ? meta.cy : (bounds.minY + bounds.maxY) * 0.5;
    if (
      uniqueEntries.some(
        (e) =>
          Math.hypot(e.cx - cx, e.cy - cy) < 0.06 &&
          Math.abs(e.bounds.maxX - e.bounds.minX - (bounds.maxX - bounds.minX)) < 0.06
      )
    ) {
      continue;
    }

    seenPolys.add(poly);
    if (meta?.id) seenIds.add(meta.id);
    uniqueEntries.push({
      id,
      surface: meta?.surface || poly?.surface || 'civic_granite',
      poly,
      pts: pts.map(ptXY),
      bounds,
      cx,
      cy,
    });
  }

  const canEmitPlazaSkirtAt = (wx, wy, selfPoly) => {
    if (wx < 0.25 || wx > WORLD_UNITS_W - 0.25 || wy < 0.25 || wy > WORLD_UNITS_H - 0.25) return false;
    if (env.spatialField) {
      if (env.spatialField.isWaterExact(wx, wy)) return false;
      if (env.spatialField.isOnRoad(wx, wy) || env.spatialField.isSidewalk(wx, wy)) return false;
    }
    if (env.isInWaterExact && env.isInWaterExact(wx, wy)) return false;
    if (env.isNearLakeShoreCoping && env.isNearLakeShoreCoping(wx, wy, 0.05)) return false;
    if (env.isNearRoadOrSidewalkExact && env.isNearRoadOrSidewalkExact(wx, wy, 0.015)) return false;
    if (env.isOnAnyPier && env.isOnAnyPier(wx, wy, 0.03)) return false;
    for (let i = 0; i < uniqueEntries.length; i++) {
      const other = uniqueEntries[i];
      if (other.poly === selfPoly) continue;
      if (pointInPolyFast(wx, wy, other.poly, other.bounds)) return false;
    }
    return true;
  };

  let plazaRenderedCount = 0;
  for (let i = 0; i < uniqueEntries.length; i++) {
    const entry = uniqueEntries[i];
    if (typeof env.skipEntry === 'function' && env.skipEntry(entry)) continue;
    let effectivePts = entry.pts;
    let effectivePoly = entry.poly;

    // Tuck SCHLOSS_PLAZA westward under Schloss Heidelberg's eastern gatehouse wall (2.16) & eastward to grand stair landing (3.42)
    if (
      entry.id === 'schloss_plaza' ||
      (Math.abs(entry.cx - 2.78) < 0.3 && Math.abs(entry.cy - 3.35) < 0.25)
    ) {
      const sMinX = Math.min(entry.bounds.minX, 2.16);
      const sMaxX = Math.max(entry.bounds.maxX, 3.42);
      effectivePts = [
        { x: sMinX, y: entry.bounds.minY },
        { x: sMaxX, y: entry.bounds.minY },
        { x: sMaxX, y: entry.bounds.maxY },
        { x: sMinX, y: entry.bounds.maxY },
      ];
      effectivePoly = effectivePts;
    } else if (
      entry.id === 'allianz_esplanade' ||
      (Math.abs(entry.cx - 26.575) < 0.3 && Math.abs(entry.cy - 11.75) < 0.25)
    ) {
      const aMinX = Math.min(entry.bounds.minX, 25.92);
      const aMaxX = Math.max(entry.bounds.maxX, 27.0);
      effectivePts = [
        { x: aMinX, y: entry.bounds.minY },
        { x: aMaxX, y: entry.bounds.minY },
        { x: aMaxX, y: entry.bounds.maxY },
        { x: aMinX, y: entry.bounds.maxY },
      ];
      effectivePoly = effectivePts;
    }

    const idLower = String(entry.id || '').toLowerCase();
    const isHeidelbergCobble =
      entry.surface === 'heidelberg_cobble' ||
      idLower.includes('heidelberg') ||
      idLower === 'schloss_plaza' ||
      idLower === 'helmut_plaza';
    const isCoastalSandstone =
      entry.surface === 'coastal_sandstone' ||
      entry.surface === 'cafe_terrace' ||
      idLower.includes('barranco') ||
      idLower.includes('schmuggel') ||
      idLower.includes('strand_waffen') ||
      idLower.includes('ayahuasca') ||
      idLower.includes('spielplatz_sued') ||
      idLower.includes('cafe_schwabing');
    const isOktoberfest =
      entry.surface === 'oktoberfest' || idLower.includes('oktoberfest');

    let deckMat = mats.civicGraniteMat;
    let uvRepeatM = 1.85;
    let curbMat = mats.curbGraniteMat;
    if (isHeidelbergCobble) {
      deckMat = mats.heidelbergCobbleMat;
      uvRepeatM = 1.45;
      curbMat = mats.curbSandstoneMat;
    } else if (isCoastalSandstone) {
      deckMat = mats.coastalSandstoneMat;
      uvRepeatM = 1.75;
      curbMat = mats.curbSandstoneMat;
    } else if (isOktoberfest) {
      deckMat = mats.oktoberfestCobbleMat;
      uvRepeatM = 1.65;
      curbMat = mats.curbGraniteMat;
    }

    const pGroup = new THREE.Group();
    pGroup.name = `plaza3d_${entry.id}`;

    const deckGeo = buildGridSubdividedPlazaDeckGeo(effectivePts, blueprint, 0.045, uvRepeatM, 0.14);
    if (deckGeo) {
      const deckMesh = new THREE.Mesh(deckGeo, deckMat);
      deckMesh.receiveShadow = true;
      deckMesh.name = `${entry.id}_stone_deck`;
      pGroup.add(deckMesh);
      disposables.push(deckGeo);
    }

    const { curbGeo, skirtGeo } = buildPlazaCurbAndSoftSkirtGeometries(
      effectivePoly,
      effectivePts,
      blueprint,
      canEmitPlazaSkirtAt
    );
    if (curbGeo) {
      const curbMesh = new THREE.Mesh(curbGeo, curbMat);
      curbMesh.castShadow = true;
      curbMesh.receiveShadow = true;
      curbMesh.name = `${entry.id}_beveled_curb`;
      pGroup.add(curbMesh);
      disposables.push(curbGeo);
    }
    if (skirtGeo) {
      const skirtMesh = new THREE.Mesh(skirtGeo, mats.softDirtSkirtMat);
      skirtMesh.receiveShadow = true;
      skirtMesh.renderOrder = 1;
      skirtMesh.name = `${entry.id}_soft_dirt_skirt`;
      pGroup.add(skirtMesh);
      disposables.push(skirtGeo);
    }

    grp.add(pGroup);
    plazaRenderedCount++;
  }

  return {
    group: grp,
    plazaRenderedCount,
    entries: uniqueEntries,
    disposables,
  };
}

// ---------------------------------------------------------------------------
// 9. SimplePoly Urban Procedural Fallback Meshes + GLB Normalizers
// ---------------------------------------------------------------------------
function buildProceduralSimplePolyFence(kind = 'picket_fence') {
  const g = new THREE.Group();
  if (kind === 'trimmed_hedge') {
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x4aa33d, roughness: 0.86, metalness: 0.0 });
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x67c44c, roughness: 0.84, metalness: 0.0 });
    const soilMat = new THREE.MeshStandardMaterial({ color: 0x7c5c3c, roughness: 0.94, metalness: 0.0 });

    const soil = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.12, 0.44), soilMat);
    soil.position.y = 0.01;
    g.add(soil);

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.76, 0.50), leafMat);
    body.position.y = 0.42;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.16, 0.40), crownMat);
    crown.position.y = 0.84;
    crown.castShadow = true;
    crown.receiveShadow = true;
    g.add(crown);
  } else {
    // Crisp white/cream SimplePoly beveled wooden picket fence (unit 1.0m span along X)
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.82, metalness: 0.0 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0xe6dac4, roughness: 0.84, metalness: 0.0 });

    for (const px of [-0.47, 0.47]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.085, 1.02, 0.085), woodMat);
      post.position.set(px, 0.45, 0);
      post.castShadow = true;
      post.receiveShadow = true;
      g.add(post);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.09, 4), capMat);
      cap.rotation.y = Math.PI * 0.25;
      cap.position.set(px, 1.005, 0);
      g.add(cap);
    }

    for (const ry of [0.26, 0.68]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.065, 0.045), capMat);
      rail.position.set(0, ry, 0);
      rail.castShadow = true;
      g.add(rail);
    }

    const pickets = 6;
    for (let i = 0; i < pickets; i++) {
      const x = -0.35 + (0.70 * i) / (pickets - 1);
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.88, 0.028), woodMat);
      slat.position.set(x, 0.42, 0.024);
      slat.castShadow = true;
      slat.receiveShadow = true;
      g.add(slat);

      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.08, 4), woodMat);
      tip.rotation.y = Math.PI * 0.25;
      tip.scale.set(1.0, 1.0, 0.45);
      tip.position.set(x, 0.90, 0.024);
      g.add(tip);
    }
  }
  applyPalworldStyle(g, 'prop');
  return g;
}

function normalizeFenceProtoToUnitX(scene, targetHeight = 0.95) {
  const probe = scene.clone(true);
  probe.updateMatrixWorld(true);
  const box0 = new THREE.Box3().setFromObject(probe);
  const sz0 = box0.getSize(new THREE.Vector3());

  const inner = scene.clone(true);
  if (sz0.z > sz0.x * 1.15) {
    inner.rotation.y = Math.PI * 0.5;
  }
  inner.updateMatrixWorld(true);
  const box1 = new THREE.Box3().setFromObject(inner);
  const sz1 = box1.getSize(new THREE.Vector3());
  const ctr1 = box1.getCenter(new THREE.Vector3());

  const sx = sz1.x > 1e-4 ? 1.02 / sz1.x : 1.0;
  const sy = sz1.y > 1e-4 ? targetHeight / sz1.y : 1.0;
  const sz = sy;

  const wrapper = new THREE.Group();
  inner.scale.set(sx, sy, sz);
  inner.position.set(-ctr1.x * sx, -box1.min.y * sy - 0.03, -ctr1.z * sz);
  wrapper.add(inner);
  return wrapper;
}

function buildProceduralSimplePolyProp(kind) {
  const g = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2f3844, roughness: 0.42, metalness: 0.35 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0xc58b4e, roughness: 0.82, metalness: 0.0 });
  const graniteMat = new THREE.MeshStandardMaterial({ color: 0xd9d1c2, roughness: 0.88, metalness: 0.0 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.94, metalness: 0.0 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x4ea840, roughness: 0.85, metalness: 0.0 });

  if (kind === 'sp_park_bench') {
    // 1.85m wide SimplePoly timber-slat & cast-iron park bench facing +Z
    for (const lx of [-0.74, 0.74]) {
      const legF = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.08), ironMat);
      legF.position.set(lx, 0.20, 0.20);
      const legB = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.08), ironMat);
      legB.position.set(lx, 0.40, -0.22);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.50), ironMat);
      arm.position.set(lx, 0.62, -0.02);
      g.add(legF, legB, arm);
    }
    for (let s = 0; s < 3; s++) {
      const seatSlat = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.055, 0.13), timberMat);
      seatSlat.position.set(0, 0.45, -0.14 + s * 0.16);
      g.add(seatSlat);
    }
    for (let s = 0; s < 2; s++) {
      const backSlat = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.13, 0.05), timberMat);
      backSlat.position.set(0, 0.66 + s * 0.16, -0.22);
      g.add(backSlat);
    }
  } else if (kind === 'sp_trash_bin') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.14, 10), graniteMat);
    base.position.y = 0.03;
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.20, 0.64, 10), timberMat);
    drum.position.y = 0.40;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.08, 10), ironMat);
    rim.position.y = 0.74;
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.25, 0.14, 10), ironMat);
    dome.position.y = 0.85;
    g.add(base, drum, rim, dome);
  } else if (kind === 'sp_park_lamp') {
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.26, 0.46, 8), ironMat);
    plinth.position.y = 0.18;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.095, 2.95, 8), ironMat);
    pole.position.y = 1.84;
    const lanternGlow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.14, 0.42, 6),
      new THREE.MeshBasicMaterial({ color: 0xfff0b8 })
    );
    lanternGlow.name = 'lamp_bulb_glow';
    lanternGlow.position.y = 3.46;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.24, 6), ironMat);
    cap.position.y = 3.76;
    g.add(plinth, pole, lanternGlow, cap);
  } else if (kind === 'sp_flowerbed_round') {
    const curb = new THREE.Mesh(new THREE.CylinderGeometry(1.30, 1.36, 0.44, 18), graniteMat);
    curb.position.y = 0.16;
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 0.14, 16), soilMat);
    soil.position.y = 0.34;
    g.add(curb, soil);
    const bloomColors = [0xf472b6, 0xfacc15, 0xfb7185, 0x38bdf8, 0xc084fc];
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      const r = i === 0 ? 0 : 0.62;
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(i === 0 ? 0.40 : 0.30, 0), leafMat);
      bush.position.set(Math.cos(ang) * r, 0.50, Math.sin(ang) * r);
      const bloom = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.16, 0),
        new THREE.MeshStandardMaterial({ color: bloomColors[i % bloomColors.length], roughness: 0.72 })
      );
      bloom.position.set(Math.cos(ang) * r, 0.72, Math.sin(ang) * r);
      g.add(bush, bloom);
    }
  } else if (kind === 'sp_flowerbed_rect') {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(2.60, 0.44, 1.24), graniteMat);
    curb.position.y = 0.16;
    const soil = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.12, 0.96), soilMat);
    soil.position.y = 0.35;
    g.add(curb, soil);
    const bloomColors = [0xfacc15, 0xf43f5e, 0xa855f7, 0x38bdf8];
    for (let i = 0; i < 4; i++) {
      const ox = -0.82 + i * 0.55;
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), leafMat);
      bush.position.set(ox, 0.52, (i % 2 === 0 ? 1 : -1) * 0.10);
      const bloom = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.17, 0),
        new THREE.MeshStandardMaterial({ color: bloomColors[i], roughness: 0.72 })
      );
      bloom.position.set(ox, 0.74, 0);
      g.add(bush, bloom);
    }
  } else if (kind === 'sp_pergola_gazebo') {
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x4b778d, roughness: 0.78, metalness: 0.08 });
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.28, 0.30, 6), graniteMat);
    deck.position.y = 0.07;
    g.add(deck);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * 1.82;
      const pz = Math.sin(a) * 1.82;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 2.45, 8), timberMat);
      post.position.set(px, 1.38, pz);
      g.add(post);
      if (i !== 0 && i !== 3) {
        const na = ((i + 1) / 6) * Math.PI * 2;
        const mx = (px + Math.cos(na) * 1.82) * 0.5;
        const mz = (pz + Math.sin(na) * 1.82) * 0.5;
        const rail = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.09, 0.08), timberMat);
        rail.position.set(mx, 0.92, mz);
        rail.rotation.y = -a - Math.PI / 3;
        g.add(rail);
      }
    }
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, 0.16, 6), timberMat);
    ring.position.y = 2.62;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.42, 1.15, 6), roofMat);
    roof.position.y = 3.24;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), graniteMat);
    finial.position.y = 3.86;
    g.add(ring, roof, finial);
  } else if (kind === 'sp_drinking_fountain') {
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x38d9d0, roughness: 0.18, metalness: 0.1 });
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.22, 10), graniteMat);
    foot.position.y = 0.06;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 0.78, 10), graniteMat);
    ped.position.y = 0.52;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.20, 0.22, 12), graniteMat);
    bowl.position.y = 0.96;
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.04, 12), waterMat);
    pool.position.y = 1.06;
    const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.18, 6), ironMat);
    tap.position.set(0, 1.14, -0.06);
    g.add(foot, ped, bowl, pool, tap);
  } else if (kind === 'sp_park_bollard') {
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.16, 10), graniteMat);
    foot.position.y = 0.03;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.135, 0.72, 10), ironMat);
    body.position.y = 0.44;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.126, 0.126, 0.08, 10), bandMat);
    band.position.y = 0.66;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), ironMat);
    dome.position.y = 0.80;
    g.add(foot, body, band, dome);
  } else if (kind === 'sp_bus_shelter') {
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x8ad4f5,
      roughness: 0.18,
      metalness: 0.2,
      transparent: true,
      opacity: 0.48,
    });
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.14, 1.45), graniteMat);
    base.position.y = 0.01;
    for (const px of [-1.52, 1.52]) {
      for (const pz of [-0.56, 0.52]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.42, 0.10), ironMat);
        post.position.set(px, 1.24, pz);
        g.add(post);
      }
    }
    const backGlass = new THREE.Mesh(new THREE.BoxGeometry(2.96, 1.95, 0.05), glassMat);
    backGlass.position.set(0, 1.22, -0.56);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.52, 0.14, 1.68), ironMat);
    roof.position.set(0, 2.48, 0.02);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.10, 0.08, 0.42), timberMat);
    bench.position.set(0, 0.48, -0.30);
    g.add(base, backGlass, roof, bench);
  }

  applyPalworldStyle(g, 'prop');
  return g;
}

function normalizeSimplePolyPropProto(scene, kind, spec) {
  const probe = scene.clone(true);
  probe.updateMatrixWorld(true);
  const box0 = new THREE.Box3().setFromObject(probe);
  const sz0 = box0.getSize(new THREE.Vector3());

  const inner = scene.clone(true);
  const isWideOriented =
    kind === 'sp_park_bench' || kind === 'sp_flowerbed_rect' || kind === 'sp_bus_shelter';
  if (isWideOriented && sz0.z > sz0.x * 1.15) {
    inner.rotation.y = Math.PI * 0.5;
  }
  inner.updateMatrixWorld(true);
  const box1 = new THREE.Box3().setFromObject(inner);
  const sz1 = box1.getSize(new THREE.Vector3());
  const ctr1 = box1.getCenter(new THREE.Vector3());

  // Coordinate with Subagent 1's -0.80..-0.95m underground granite skirts (y = 0.0 exact ground datum!)
  const hasUndergroundSkirt = box1.min.y < -0.15;
  const aboveGroundH = hasUndergroundSkirt ? Math.max(0.1, box1.max.y) : sz1.y;

  let factor = 1.0;
  if (spec.height && aboveGroundH > 1e-4) {
    factor = spec.height / aboveGroundH;
  } else if (spec.width && Math.max(sz1.x, sz1.z) > 1e-4) {
    factor = spec.width / Math.max(sz1.x, sz1.z);
  }

  const groundOffsetY = hasUndergroundSkirt ? 0.0 : -box1.min.y * factor;
  const wrapper = new THREE.Group();
  inner.scale.setScalar(factor);
  inner.position.set(-ctr1.x * factor, groundOffsetY, -ctr1.z * factor);
  wrapper.add(inner);

  const outSize = new THREE.Vector3(sz1.x * factor, aboveGroundH * factor, sz1.z * factor);
  return { wrapper, size: outSize, hasUndergroundSkirt };
}

// ---------------------------------------------------------------------------
// 10. Phase 4.1 — Property Fences & Trimmed Hedges with 5-Point Road Guard
// ---------------------------------------------------------------------------
function synthesizeDefaultPropertyFences(blueprint, env) {
  const out = [];
  const houses = [
    ...(blueprint.residentialHouses || []),
    ...(blueprint.rowHouses || []),
  ];

  for (let i = 0; i < houses.length; i++) {
    const h = houses[i];
    const wx = h.wx ?? h.cx;
    const wy = h.wy ?? h.cy;
    if (!Number.isFinite(wx) || !Number.isFinite(wy)) continue;

    const reg = h.region || 'munich';
    const kind =
      reg === 'heidelberg' || reg === 'deggendorf_wald' || i % 3 === 0
        ? 'picket_fence'
        : 'trimmed_hedge';

    const yaw = h.yaw || 0;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const hw = (h.footprintW || 0.88) * 0.5 + 0.16;
    const hd = (h.footprintD || 0.62) * 0.5 + 0.16;

    const toWorld = (lx, lz) => ({
      x: wx + lx * cy + lz * sy,
      y: wy - lx * sy + lz * cy,
    });

    // Rear garden boundary (-Z in local house frame, opposite front entrance +Z) + rear-half side wings
    const pBL = toWorld(-hw, -hd);
    const pBR = toWorld(hw, -hd);
    const pML = toWorld(-hw, 0.05);
    const pMR = toWorld(hw, 0.05);

    if (!env.isNearAnyDoor(pBL.x, pBL.y, 0.35) && !env.isNearAnyDoor(pBR.x, pBR.y, 0.35)) {
      out.push({ x1: pBL.x, y1: pBL.y, x2: pBR.x, y2: pBR.y, kind });
    }
    if (!env.isNearAnyDoor(pML.x, pML.y, 0.35)) {
      out.push({ x1: pBL.x, y1: pBL.y, x2: pML.x, y2: pML.y, kind });
    }
    if (!env.isNearAnyDoor(pMR.x, pMR.y, 0.35)) {
      out.push({ x1: pBR.x, y1: pBR.y, x2: pMR.x, y2: pMR.y, kind });
    }
  }

  // Removed isolated open-grass hedge strips so no hedge ever floats without framing a parcel or bay.
  return out;
}

function expandRawFenceSpecs(rawFences) {
  const segs = [];
  for (const item of rawFences) {
    if (!item) continue;
    const rawKind = String(item.kind || 'picket_fence').toLowerCase();
    const kind = rawKind.includes('hedge') ? 'trimmed_hedge' : 'picket_fence';

    const pts = item.points || item.controlPoints;
    if (Array.isArray(pts) && pts.length >= 2) {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = ptXY(pts[i]);
        const b = ptXY(pts[i + 1]);
        segs.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, kind });
      }
      if (item.closed && pts.length >= 3) {
        const a = ptXY(pts[pts.length - 1]);
        const b = ptXY(pts[0]);
        segs.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, kind });
      }
      continue;
    }

    const x1 = item.x1 ?? item.ax ?? item.start?.[0] ?? item.start?.x ?? item.from?.[0] ?? item.from?.x;
    const y1 = item.y1 ?? item.ay ?? item.start?.[1] ?? item.start?.y ?? item.from?.[1] ?? item.from?.y;
    const x2 = item.x2 ?? item.bx ?? item.end?.[0] ?? item.end?.x ?? item.to?.[0] ?? item.to?.x;
    const y2 = item.y2 ?? item.by ?? item.end?.[1] ?? item.end?.y ?? item.to?.[1] ?? item.to?.y;
    if ([x1, y1, x2, y2].every(Number.isFinite)) {
      segs.push({ x1, y1, x2, y2, kind });
    }
  }
  return segs;
}

function buildPropertyFences3D(blueprint, gltfLoader, env) {
  const grp = new THREE.Group();
  grp.name = 'SimplePolyPropertyFences3D';

  const bpFences = Array.isArray(blueprint.propertyFences) && blueprint.propertyFences.length > 0
    ? expandRawFenceSpecs(blueprint.propertyFences)
    : synthesizeDefaultPropertyFences(blueprint, env);

  // CRITICAL PHASE 4.1 5-POINT ROAD & SIDEWALK SAFETY FILTER
  const isPointOnRoadOrSidewalk = (px, py) => {
    if (env.isOnAnyRoadExact(px, py, 0.08)) return true;
    if (env.isNearRoadOrSidewalkExact(px, py, 0.08)) return true;
    if (env.spatialField) {
      if (env.spatialField.isOnRoad(px, py) || env.spatialField.isSidewalk(px, py)) return true;
      for (const [ox, oy] of [[0.08, 0], [-0.08, 0], [0, 0.08], [0, -0.08]]) {
        if (env.spatialField.isOnRoad(px + ox, py + oy) || env.spatialField.isSidewalk(px + ox, py + oy)) {
          return true;
        }
      }
    }
    return false;
  };

  const isFencePanelSafe5Pt = (x1, y1, x2, y2) => {
    for (let k = 0; k <= 4; k++) {
      const t = k * 0.25;
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      if (px < 0.40 || px > WORLD_UNITS_W - 0.40 || py < 0.40 || py > WORLD_UNITS_H - 0.40) return false;
      if (isPointOnRoadOrSidewalk(px, py)) return false;
      if (env.spatialField) {
        if (env.spatialField.isWaterExact(px, py)) return false;
        if (env.spatialField.containsAnyBuilding(px, py, 0.04)) return false;
      }
      if (env.isOnRailBed(px, py, 0.36)) return false;
      if (env.isOnPlaza(px, py, 0.04)) return false;
      if (env.isOnAnyApron(px, py, 0.08)) return false;
      if (env.isOnParkPath(px, py, 0.08)) return false;
      if (env.isOnOverlookBay && env.isOnOverlookBay(px, py, 0.08)) return false;
      if (env.isNearAnyDoor(px, py, 0.34)) return false;
    }
    return true;
  };

  const fallbackProtos = {
    picket_fence: buildProceduralSimplePolyFence('picket_fence'),
    trimmed_hedge: buildProceduralSimplePolyFence('trimmed_hedge'),
  };

  const slotsByKind = { picket_fence: [], trimmed_hedge: [] };
  const placedPanels = [];
  const upVec = new THREE.Vector3(0, 1, 0);
  const tVec = new THREE.Vector3();
  const sVec = new THREE.Vector3();
  const uVec = new THREE.Vector3();
  const rotMat = new THREE.Matrix4();

  for (const seg of bpFences) {
    const totalUnits = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
    if (totalUnits < 0.12) continue;

    // Subdivide into ~0.22 unit (~2.2m) panels so long fences trim cleanly before roads & hug curved hills
    const panelCount = Math.max(1, Math.round(totalUnits / 0.22));
    for (let p = 0; p < panelCount; p++) {
      const t0 = p / panelCount;
      const t1 = (p + 1) / panelCount;
      const ax = seg.x1 + (seg.x2 - seg.x1) * t0;
      const ay = seg.y1 + (seg.y2 - seg.y1) * t0;
      const bx = seg.x1 + (seg.x2 - seg.x1) * t1;
      const by = seg.y1 + (seg.y2 - seg.y1) * t1;

      if (!isFencePanelSafe5Pt(ax, ay, bx, by)) continue;

      // Deduplicate nearly identical overlapping parcel edges between neighboring houses
      const mx = (ax + bx) * 0.5;
      const my = (ay + by) * 0.5;
      if (placedPanels.some((q) => Math.hypot(q.mx - mx, q.my - my) < 0.11)) continue;

      const y1 = getBaseElev(ax, ay, blueprint);
      const y2 = getBaseElev(bx, by, blueprint);
      const yMid = getBaseElev(mx, my, blueprint);
      const sagGuard = Math.max(0, (y1 + y2) * 0.5 - yMid);
      const sinkM = 0.035 + sagGuard;

      const axM = ax * TILE;
      const azM = ay * TILE;
      const bxM = bx * TILE;
      const bzM = by * TILE;
      const dxM = bxM - axM;
      const dzM = bzM - azM;
      const horizLen = Math.hypot(dxM, dzM);
      if (horizLen < 0.45) continue;

      const dyM = y2 - y1;
      const segLen3D = Math.hypot(horizLen, dyM);
      const pitch = Math.atan2(dyM, horizLen);

      tVec.set(dxM, dyM, dzM).normalize();
      sVec.crossVectors(tVec, upVec);
      if (sVec.lengthSq() < 1e-6) sVec.set(0, 0, 1);
      else sVec.normalize();
      uVec.crossVectors(sVec, tVec).normalize();
      rotMat.makeBasis(tVec, uVec, sVec);

      const panelSlot = new THREE.Group();
      panelSlot.position.set((axM + bxM) * 0.5, (y1 + y2) * 0.5 - sinkM, (azM + bzM) * 0.5);
      panelSlot.quaternion.setFromRotationMatrix(rotMat);
      panelSlot.scale.set(segLen3D, 1.0, 1.0);
      panelSlot.userData.fencePitch = pitch;
      panelSlot.userData.fenceKind = seg.kind;

      const fb = fallbackProtos[seg.kind].clone(true);
      panelSlot.add(fb);
      grp.add(panelSlot);

      slotsByKind[seg.kind].push(panelSlot);
      placedPanels.push({
        ax,
        ay,
        bx,
        by,
        mx,
        my,
        minX: Math.min(ax, bx),
        maxX: Math.max(ax, bx),
        minY: Math.min(ay, by),
        maxY: Math.max(ay, by),
        kind: seg.kind,
      });
    }
  }

  // Upgrade procedural panels seamlessly to Subagent A's SimplePoly Urban GLBs when available
  if (gltfLoader) {
    const fenceSpecs = [
      { kind: 'picket_fence', file: 'sp_picket_fence.glb', targetH: 0.96 },
      { kind: 'trimmed_hedge', file: 'sp_trimmed_hedge.glb', targetH: 0.92 },
    ];
    for (const fs of fenceSpecs) {
      const list = slotsByKind[fs.kind];
      if (!list || list.length === 0) continue;
      gltfLoader.load(
        `./assets/models/simplepoly_urban/${fs.file}`,
        (gltf) => {
          applyPalworldStyle(gltf.scene, 'prop');
          const unitProto = normalizeFenceProtoToUnitX(gltf.scene, fs.targetH);
          for (let i = 0; i < list.length; i++) {
            const slot = list[i];
            while (slot.children.length > 0) slot.remove(slot.children[0]);
            slot.add(unitProto.clone(true));
          }
        },
        undefined,
        () => {}
      );
    }
  }

  // Self-verify 5-point road/sidewalk clearance across every placed panel
  let fencesOnRoadOrSidewalk = 0;
  for (const pn of placedPanels) {
    let bad = false;
    for (let k = 0; k <= 4; k++) {
      const t = k * 0.25;
      const px = pn.ax + (pn.bx - pn.ax) * t;
      const py = pn.ay + (pn.by - pn.ay) * t;
      if (
        env.isOnAnyRoadExact(px, py, 0.08) ||
        (env.spatialField && (env.spatialField.isOnRoad(px, py) || env.spatialField.isSidewalk(px, py)))
      ) {
        bad = true;
        break;
      }
    }
    if (bad) fencesOnRoadOrSidewalk++;
  }

  return {
    group: grp,
    propertyFenceCount: placedPanels.length,
    fencesOnRoadOrSidewalk,
    placedPanels,
  };
}

// ---------------------------------------------------------------------------
// 11. Phase 4.3 & 4.4 + Remediation 2.2 — SimplePoly Urban Park Furniture,
//     8-Point Perimeter Seating, Procedural Granite Skirt Guard & Overlook Bays
// ---------------------------------------------------------------------------
const SIMPLEPOLY_PROP_SPECS = {
  sp_park_bench: {
    file: 'sp_park_bench.glb',
    width: 1.85,
    clearR: 0.20,
    exR: 0.20,
    obbW: 0.20,
    obbD: 0.10,
    curbed: false,
  },
  sp_trash_bin: {
    file: 'sp_trash_bin.glb',
    height: 0.90,
    clearR: 0.12,
    exR: 0.13,
    curbed: false,
  },
  sp_park_lamp: {
    file: 'sp_park_lamp.glb',
    height: 3.80,
    clearR: 0.12,
    exR: 0.13,
    hasBulb: true,
    curbed: false,
  },
  sp_flowerbed_round: {
    file: 'sp_flowerbed_round.glb',
    width: 2.60,
    clearR: 0.26,
    exR: 0.24,
    curbed: true,
  },
  sp_flowerbed_rect: {
    file: 'sp_flowerbed_rect.glb',
    width: 2.60,
    clearR: 0.26,
    exR: 0.24,
    obbW: 0.27,
    obbD: 0.13,
    curbed: true,
  },
  sp_pergola_gazebo: {
    file: 'sp_pergola_gazebo.glb',
    width: 4.30,
    clearR: 0.38,
    exR: 0.38,
    obbW: 0.44,
    obbD: 0.36,
    curbed: true,
  },
  sp_drinking_fountain: {
    file: 'sp_drinking_fountain.glb',
    height: 1.15,
    clearR: 0.16,
    exR: 0.13,
    curbed: true,
  },
  sp_park_bollard: {
    file: 'sp_park_bollard.glb',
    height: 0.88,
    clearR: 0.10,
    exR: 0.13,
    curbed: false,
  },
  sp_bus_shelter: {
    file: 'sp_bus_shelter.glb',
    width: 3.35,
    clearR: 0.26,
    exR: 0.28,
    obbW: 0.35,
    obbD: 0.15,
    curbed: true,
  },
};

function normalizeSimplePolyKind(rawKind) {
  const k = String(rawKind || '').toLowerCase().trim();
  if (SIMPLEPOLY_PROP_SPECS[k]) return k;
  const withPrefix = k.startsWith('sp_') ? k : `sp_${k}`;
  if (SIMPLEPOLY_PROP_SPECS[withPrefix]) return withPrefix;
  if (k.includes('bench')) return 'sp_park_bench';
  if (k.includes('trash') || k.includes('bin')) return 'sp_trash_bin';
  if (k.includes('lamp')) return 'sp_park_lamp';
  if (k.includes('flower') && k.includes('rect')) return 'sp_flowerbed_rect';
  if (k.includes('flower')) return 'sp_flowerbed_round';
  if (k.includes('pergola') || k.includes('gazebo')) return 'sp_pergola_gazebo';
  if (k.includes('fountain') || k.includes('drink')) return 'sp_drinking_fountain';
  if (k.includes('bollard')) return 'sp_park_bollard';
  if (k.includes('shelter') || k.includes('bus')) return 'sp_bus_shelter';
  return null;
}

function buildPropFoundationSkirtCollar(kind, yBot, skirtMat, terraceTopMat, disposables) {
  const collarGroup = new THREE.Group();
  collarGroup.name = `${kind}_granite_skirt_collar`;
  collarGroup.userData.isFoundationSkirt = true;

  const addSkirtMesh = (geo, mat, px = 0, py = 0, pz = 0, ry = 0) => {
    ensureArchitecturalUVs(geo, 1.0, 2.0);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    if (ry) m.rotation.y = ry;
    m.castShadow = true;
    m.receiveShadow = true;
    collarGroup.add(m);
    disposables.push(geo);
  };

  if (kind === 'sp_flowerbed_round') {
    // Matches sp_flowerbed_round.glb exact 8-sided octagonal pale-granite planter wall (rotation.y = PI / 8)
    const yTop = 0.18;
    const h = Math.max(0.25, yTop - yBot);
    const geo = new THREE.CylinderGeometry(1.385, 1.44, h, 8);
    addSkirtMesh(geo, skirtMat, 0, (yTop + yBot) * 0.5, 0, Math.PI / 8);
  } else if (kind === 'sp_flowerbed_rect') {
    const yTop = 0.18;
    const h = Math.max(0.25, yTop - yBot);
    const geo = new THREE.BoxGeometry(2.58, h, 1.08);
    addSkirtMesh(geo, skirtMat, 0, (yTop + yBot) * 0.5, 0);
  } else if (kind === 'sp_pergola_gazebo') {
    // 4 matching pale-granite corner pier skirts under the 4 pergola pillar bases + level stone pavilion terrace
    const yPierTop = 0.18;
    const hPier = Math.max(0.25, yPierTop - yBot);
    for (const sx of [-1.905, 1.905]) {
      for (const sz of [-1.463, 1.463]) {
        const pierGeo = new THREE.BoxGeometry(0.52, hPier, 0.52);
        addSkirtMesh(pierGeo, skirtMat, sx, (yPierTop + yBot) * 0.5, sz);
      }
    }
    const yTerrTop = 0.055;
    const hTerr = Math.max(0.22, yTerrTop - yBot);
    const terrGeo = new THREE.BoxGeometry(4.36, hTerr, 3.46);
    addSkirtMesh(terrGeo, terraceTopMat, 0, (yTerrTop + yBot) * 0.5, 0);
  } else if (kind === 'sp_bus_shelter') {
    const yTop = 0.16;
    const h = Math.max(0.24, yTop - yBot);
    const geo = new THREE.BoxGeometry(3.38, h, 1.28);
    addSkirtMesh(geo, skirtMat, 0, (yTop + yBot) * 0.5, -0.03);
  } else if (kind === 'sp_drinking_fountain') {
    const yTop = 0.18;
    const h = Math.max(0.24, yTop - yBot);
    const geo = new THREE.CylinderGeometry(0.41, 0.46, h, 8);
    addSkirtMesh(geo, skirtMat, 0, (yTop + yBot) * 0.5, 0, Math.PI / 8);
  } else if (kind === 'sp_park_bench') {
    const yTop = 0.045;
    const h = Math.max(0.20, yTop - yBot);
    const geo = new THREE.BoxGeometry(1.92, h, 0.82);
    addSkirtMesh(geo, terraceTopMat, 0, (yTop + yBot) * 0.5, -0.02);
  } else {
    // sp_park_lamp, sp_trash_bin, sp_park_bollard pedestal collar
    const baseR = kind === 'sp_park_bollard' ? 0.16 : 0.27;
    const yTop = 0.075;
    const h = Math.max(0.20, yTop - yBot);
    const geo = new THREE.CylinderGeometry(baseR, baseR + 0.05, h, 8);
    addSkirtMesh(geo, skirtMat, 0, (yTop + yBot) * 0.5, 0, Math.PI / 8);
  }

  return collarGroup;
}

function buildSimplePolyParkFurniture3D(blueprint, gltfLoader, env) {
  const grp = new THREE.Group();
  grp.name = 'SimplePolyUrbanParkFurniture3D';
  const disposables = [];

  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff0b5 });
  const bulbGeo = new THREE.SphereGeometry(0.095, 8, 6);

  const ashlarMaps = getPalworldSurfaceMaps('stone_ashlar');
  const flagMaps = getPalworldSurfaceMaps('cobble_flagstone');
  const skirtGraniteMat = new THREE.MeshStandardMaterial({
    color: 0xe7dfd2,
    map: ashlarMaps?.map || null,
    bumpMap: ashlarMaps?.bumpMap || null,
    roughnessMap: ashlarMaps?.roughnessMap || null,
    bumpScale: 0.065,
    roughness: 0.87,
    metalness: 0.0,
  });
  attachPalworldRimShader(skirtGraniteMat, { strength: 0.12, power: 2.8 });

  const skirtTerraceMat = new THREE.MeshStandardMaterial({
    color: 0xe3d8c5,
    map: flagMaps?.map || ashlarMaps?.map || null,
    bumpMap: flagMaps?.bumpMap || ashlarMaps?.bumpMap || null,
    roughnessMap: flagMaps?.roughnessMap || ashlarMaps?.roughnessMap || null,
    bumpScale: 0.055,
    roughness: 0.88,
    metalness: 0.0,
  });
  attachPalworldRimShader(skirtTerraceMat, { strength: 0.11, power: 2.8 });
  disposables.push(bulbMat, bulbGeo, skirtGraniteMat, skirtTerraceMat);

  const fallbackCache = new Map();
  const getFallback = (kind) => {
    if (!fallbackCache.has(kind)) {
      fallbackCache.set(kind, buildProceduralSimplePolyProp(kind));
    }
    return fallbackCache.get(kind);
  };

  const placed = [];
  let skirtGuardCount = 0;
  const slotsByKind = new Map();
  for (const k of Object.keys(SIMPLEPOLY_PROP_SPECS)) slotsByKind.set(k, []);

  const overlookBays = env.overlookBays || [];
  const isNearOverlookBay = (wx, wy, distUnits = 0.55) => {
    for (let i = 0; i < overlookBays.length; i++) {
      const b = overlookBays[i];
      if (Math.hypot(wx - b.cx, wy - b.cy) < distUnits) return true;
      if (obbContainsPoint(b.obb, wx, wy, 0.14)) return true;
    }
    return false;
  };

  const canPlaceParkItem = (
    wx,
    wy,
    kind,
    { allowPlaza = false, allowRoadEdge = false, allowOverlookBay = false, minSpacing = 0.24 } = {}
  ) => {
    const spec = SIMPLEPOLY_PROP_SPECS[kind];
    if (!spec) return false;
    if (wx < 0.45 || wx > WORLD_UNITS_W - 0.45 || wy < 0.45 || wy > WORLD_UNITS_H - 0.45) return false;
    if (!allowOverlookBay && isNearOverlookBay(wx, wy, kind === 'sp_park_bench' ? 0.80 : 0.48)) {
      return false;
    }
    if (!allowOverlookBay && env.isNearLakeShoreCoping && env.isNearLakeShoreCoping(wx, wy, spec.clearR + 0.06)) {
      return false;
    }
    if (env.spatialField) {
      if (!allowOverlookBay && env.spatialField.isWaterExact(wx, wy)) return false;
      if (env.spatialField.isOnRoad(wx, wy)) return false;
      if (!allowPlaza && !allowRoadEdge && env.spatialField.isSidewalk(wx, wy)) return false;
      if (env.spatialField.containsAnyBuilding(wx, wy, spec.clearR + 0.08)) return false;
    }
    if (!allowPlaza && !allowRoadEdge && env.isNearRoadOrSidewalkExact(wx, wy, 0.08)) return false;
    if (allowRoadEdge && env.isNearRoadAsphaltExact(wx, wy, (spec.clearR || 0.2) + 0.24)) return false;
    if (allowPlaza && env.isNearRoadAsphaltExact(wx, wy, 0.28)) return false;
    if (env.isOnRailBed(wx, wy, 0.38)) return false;
    if (env.isOnAnyApron(wx, wy, 0.14)) return false;
    if (env.isNearAnyDoor(wx, wy, 0.45)) return false;
    if (!allowOverlookBay && env.isOnParkPath(wx, wy, 0.05)) return false;
    if (!env.isPropClear(wx, wy, Math.max(0.24, spec.clearR), minSpacing)) return false;
    for (let i = 0; i < placed.length; i++) {
      if (Math.hypot(wx - placed[i].x, wy - placed[i].y) < minSpacing) return false;
    }
    return true;
  };

  const commitItem = (kind, wx, wy, yaw = 0, scale = 1.0, opts = {}) => {
    const spec = SIMPLEPOLY_PROP_SPECS[kind];
    if (!spec) return false;
    const onPlaza = Boolean(opts === true || opts?.onPlaza);
    const overlookBayY = Number.isFinite(opts?.overlookBayY) ? opts.overlookBayY : null;
    const pergolaPlateauY = Number.isFinite(opts?.pergolaPlateauY) ? opts.pergolaPlateauY : null;
    const levelDeckY = overlookBayY !== null ? overlookBayY : pergolaPlateauY;

    let seatY;
    let minPerimY;
    let maxPerimY;
    let elevSpread = 0;
    let benchRoll = 0;

    if (levelDeckY !== null) {
      // Flat, level seating directly on the Paved Overlook Bay or Pergola Stone Plateau deck
      seatY = levelDeckY;
      minPerimY = levelDeckY;
      maxPerimY = levelDeckY;
    } else {
      // Runtime 8-Point Perimeter Seating around the prop's horizontal radius
      const centerY = getBaseElev(wx, wy, blueprint);
      const rWorld = ((spec.width ? spec.width * 0.48 : 0.45) * scale) / TILE;
      minPerimY = centerY;
      maxPerimY = centerY;
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const pe = getBaseElev(wx + Math.cos(ang) * rWorld, wy + Math.sin(ang) * rWorld, blueprint);
        if (pe < minPerimY) minPerimY = pe;
        if (pe > maxPerimY) maxPerimY = pe;
      }
      elevSpread = maxPerimY - minPerimY;

      if (onPlaza) {
        seatY = centerY + 0.042;
      } else if (spec.curbed) {
        seatY = elevSpread > 0.04 ? Math.min(centerY, maxPerimY - 0.05) : centerY;
      } else {
        seatY = elevSpread > 0.04 ? Math.min(centerY, maxPerimY - 0.04) : centerY - 0.005;
      }

      // For sp_park_bench beside a sloped path, gently tilt along its long axis (<= 0.10 rad)
      if (kind === 'sp_park_bench' && !onPlaza) {
        const halfSpanU = (0.78 * scale) / TILE;
        const cy = Math.cos(yaw || 0);
        const sy = Math.sin(yaw || 0);
        const eLeft = getBaseElev(wx - halfSpanU * cy, wy + halfSpanU * sy, blueprint);
        const eRight = getBaseElev(wx + halfSpanU * cy, wy - halfSpanU * sy, blueprint);
        const rawRoll = Math.atan2(eRight - eLeft, 1.56 * scale);
        benchRoll = Math.max(-0.10, Math.min(0.10, rawRoll));
      }
    }

    const slot = new THREE.Group();
    slot.name = `${kind}_${placed.length + 1}`;
    slot.position.set(wx * TILE, seatY, wy * TILE);
    slot.rotation.order = 'YXZ';
    slot.rotation.y = yaw || 0;
    if (benchRoll !== 0) slot.rotation.z = benchRoll;
    if (scale !== 1.0) slot.scale.setScalar(scale);

    // Procedural Stone Foundation Skirt Guard whenever seatY - minPerimY > 0.03!
    // (Skipped on plazas, overlook bays, and pergola stone plateaus which have their own -0.95m retaining walls!)
    if (!onPlaza && levelDeckY === null && seatY - minPerimY > 0.03) {
      const ySkirtBot = -(seatY - minPerimY + 0.55) / Math.max(0.5, scale);
      const collar = buildPropFoundationSkirtCollar(
        kind,
        ySkirtBot,
        skirtGraniteMat,
        skirtTerraceMat,
        disposables
      );
      slot.add(collar);
      skirtGuardCount++;
    }

    // Separate modelHolder group so async GLB swap preserves the permanent foundation skirt collar!
    const modelHolder = new THREE.Group();
    modelHolder.name = `${kind}_model`;
    modelHolder.add(getFallback(kind).clone(true));
    slot.add(modelHolder);
    grp.add(slot);

    slotsByKind.get(kind).push(modelHolder);

    const obb =
      spec.obbW && spec.obbD
        ? createObb(wx, wy, spec.obbW * scale, spec.obbD * scale, yaw || 0)
        : null;
    placed.push({
      kind,
      x: wx,
      y: wy,
      yaw: yaw || 0,
      scale,
      exR: (spec.exR || 0.14) * scale,
      obb,
    });
    env.registerPlacedProp(wx, wy);
    return true;
  };

  const findMatchingOverlookBay = (item, wx, wy) => {
    if (item?.bayId) {
      const byId = overlookBays.find((b) => b.id === item.bayId);
      if (byId) return byId;
    }
    for (let i = 0; i < overlookBays.length; i++) {
      const b = overlookBays[i];
      if (obbContainsPoint(b.obb, wx, wy, item?.onOverlookBay ? 0.10 : 0.03)) return b;
    }
    return null;
  };

  const pergolaPlateaus = env.pergolaPlateaus || [];
  const findMatchingPergolaPlateau = (wx, wy) => {
    for (let i = 0; i < pergolaPlateaus.length; i++) {
      const pp = pergolaPlateaus[i];
      if (Math.hypot(wx - pp.cx, wy - pp.cy) <= (pp.radius || 0.32) + 0.16) return pp;
    }
    return null;
  };

  // 1) Explicit `blueprint.parkFurniture || []` (including curated `onOverlookBay: true` ensembles!)
  const populatedBayIds = new Set();
  const populatedPlateauIds = new Set();
  for (const item of blueprint.parkFurniture || []) {
    const kind = normalizeSimplePolyKind(item?.kind || item?.modelKey);
    const wx = item?.x ?? item?.wx ?? item?.cx;
    const wy = item?.y ?? item?.wy ?? item?.cy;
    if (!kind || !Number.isFinite(wx) || !Number.isFinite(wy)) continue;

    const matchedBay = findMatchingOverlookBay(item, wx, wy);
    if (matchedBay) {
      commitItem(kind, wx, wy, item.yaw || 0, item.scale || 1.0, { overlookBayY: matchedBay.deckY });
      if (kind === 'sp_park_bench') populatedBayIds.add(matchedBay.id);
      continue;
    }

    if (kind === 'sp_pergola_gazebo') {
      const matchedPlateau = findMatchingPergolaPlateau(wx, wy);
      if (matchedPlateau) {
        commitItem(kind, matchedPlateau.cx, matchedPlateau.cy, item.yaw || 0, item.scale || 1.0, {
          pergolaPlateauY: matchedPlateau.deckY,
        });
        populatedPlateauIds.add(matchedPlateau.id);
        continue;
      }
    }

    // Skip any lakeside bench/bin squeezed on a narrow grass strip next to water
    if (
      (kind === 'sp_park_bench' || kind === 'sp_trash_bin') &&
      env.isNearAnyWaterEdge &&
      env.isNearAnyWaterEdge(wx, wy, 0.26)
    ) {
      continue;
    }
    const onPlz = env.isOnPlaza(wx, wy, 0.02);
    if (canPlaceParkItem(wx, wy, kind, { allowPlaza: onPlz, allowRoadEdge: kind === 'sp_bus_shelter', minSpacing: 0.14 })) {
      commitItem(kind, wx, wy, item.yaw || 0, item.scale || 1.0, { onPlaza: onPlz });
    }
  }

  // 1b) Ensure EVERY Paved Overlook Bay has its flat paved bench + trash bin + park lamp ensemble!
  for (const bay of overlookBays) {
    if (populatedBayIds.has(bay.id)) continue;
    for (const item of bay.ensemble || []) {
      commitItem(item.kind, item.x, item.y, item.yaw, 1.0, { overlookBayY: bay.deckY });
    }
  }

  // 2) Ensure EVERY `parkPergolaPlateaus` stone patio has a wooden `sp_pergola_gazebo` centered dead-level on top
  const defaultPlateauYaws = {
    pergola_olympiapark: 0,
    pergola_westpark: Math.PI * 0.35,
    pergola_allianz: 0,
  };
  for (const pp of pergolaPlateaus) {
    if (populatedPlateauIds.has(pp.id)) continue;
    commitItem('sp_pergola_gazebo', pp.cx, pp.cy, defaultPlateauYaws[pp.id] ?? 0, 1.0, {
      pergolaPlateauY: pp.deckY,
    });
    populatedPlateauIds.add(pp.id);
  }

  // 3) Raised Granite-Curbed Flowerbeds (`sp_flowerbed_round` & `sp_flowerbed_rect`)
  //    in Olympiapark, Westpark, Marienplatz, Schlossgarten Heidelberg & Allianz-Stadionpark!
  const flowerbedCandidates = [
    // Olympiapark
    { kind: 'sp_flowerbed_rect', x: 9.68, y: 1.25, yaw: 0.16 },
    { kind: 'sp_flowerbed_round', x: 10.12, y: 1.42, yaw: 0 },
    // Westpark
    { kind: 'sp_flowerbed_round', x: 1.15, y: 7.45, yaw: 0 },
    { kind: 'sp_flowerbed_rect', x: 3.35, y: 8.15, yaw: -0.15 },
    // Marienplatz (pedestrian plaza flanking Frauenkirche & fountain)
    { kind: 'sp_flowerbed_round', x: 14.42, y: 7.98, yaw: 0, plaza: true },
    { kind: 'sp_flowerbed_round', x: 16.48, y: 7.98, yaw: 0, plaza: true },
    { kind: 'sp_flowerbed_rect', x: 15.45, y: 9.28, yaw: 0, plaza: true },
    // Schlossgarten Heidelberg
    { kind: 'sp_flowerbed_round', x: 3.85, y: 1.25, yaw: 0 },
    { kind: 'sp_flowerbed_rect', x: 1.62, y: 1.25, yaw: 0.12 },
    // Allianz-Stadionpark
    { kind: 'sp_flowerbed_round', x: 24.92, y: 10.12, yaw: 0 },
    { kind: 'sp_flowerbed_rect', x: 24.95, y: 12.98, yaw: Math.PI * 0.5 },
  ];
  for (const fb of flowerbedCandidates) {
    const onPlz = Boolean(fb.plaza || env.isOnPlaza(fb.x, fb.y, 0.02));
    if (canPlaceParkItem(fb.x, fb.y, fb.kind, { allowPlaza: onPlz, minSpacing: 0.34 })) {
      commitItem(fb.kind, fb.x, fb.y, fb.yaw, 1.0, { onPlaza: onPlz });
    }
  }

  // 4) Deterministic Path-Side Park Ensembles along Curved 3D Park Paths
  //    (Never on cramped waterfront strips — lakeside benches stand on Paved Overlook Bays!)
  for (let rIdx = 0; rIdx < env.parkPathRuns.length; rIdx++) {
    const run = env.parkPathRuns[rIdx];
    const pts = run.points;
    const norms = run.normals;
    if (pts.length < 5) continue;

    // Entrance bollards & drinking fountain near start of major park paths
    if (pts.length >= 6) {
      const pStart = pts[1];
      const nStart = norms[1];
      const bollOff = run.halfWidth + 0.09;
      for (const sgn of [-1, 1]) {
        const bx = pStart.x + nStart.x * bollOff * sgn;
        const by = pStart.y + nStart.y * bollOff * sgn;
        if (canPlaceParkItem(bx, by, 'sp_park_bollard', { minSpacing: 0.16 })) {
          commitItem('sp_park_bollard', bx, by, 0);
        }
      }
      const fntIdx = Math.min(pts.length - 2, 4);
      const pFnt = pts[fntIdx];
      const nFnt = norms[fntIdx];
      for (const sgn of [1, -1]) {
        const fx = pFnt.x + nFnt.x * (run.halfWidth + 0.14) * sgn;
        const fy = pFnt.y + nFnt.y * (run.halfWidth + 0.14) * sgn;
        if (rIdx % 2 === 0 && canPlaceParkItem(fx, fy, 'sp_drinking_fountain', { minSpacing: 0.22 })) {
          commitItem('sp_drinking_fountain', fx, fy, Math.atan2(pFnt.x - fx, pFnt.y - fy));
          break;
        }
      }
    }
    // v3.10: Unpadded grass-side bench loop removed — all park benches now sit on flush paved bays or plazas!
  }

  // 5) Scenic Transit `sp_bus_shelter` Stops neatly behind major boulevard outer sidewalks
  const shelterCandidates = [
    { x: 8.85, y: 3.44, yaw: 0.04 },            // Olympia-Allee park side facing boulevard
    { x: 26.62, y: 10.18, yaw: Math.PI * 0.5 }, // Ost-Allee / Allianz-Stadionpark facing east
    { x: 3.28, y: 7.42, yaw: Math.PI * 0.5 },   // Westpark-Allee park edge facing boulevard
    { x: 26.62, y: 6.25, yaw: Math.PI * 0.5 },  // Ost-Allee Isarauen facing east
  ];
  let sheltersPlaced = 0;
  for (const sh of shelterCandidates) {
    if (sheltersPlaced >= 3) break;
    if (canPlaceParkItem(sh.x, sh.y, 'sp_bus_shelter', { allowRoadEdge: true, minSpacing: 0.34 })) {
      commitItem('sp_bus_shelter', sh.x, sh.y, sh.yaw);
      sheltersPlaced++;
    }
  }

  // 6) Load real `SimplePoly Urban` Blender GLBs and swap them into each slot's modelHolder (preserving skirt collars!)
  if (gltfLoader) {
    for (const [kind, spec] of Object.entries(SIMPLEPOLY_PROP_SPECS)) {
      const holders = slotsByKind.get(kind);
      if (!holders || holders.length === 0) continue;
      gltfLoader.load(
        `./assets/models/simplepoly_urban/${spec.file}`,
        (gltf) => {
          applyPalworldStyle(gltf.scene, 'prop');
          const { wrapper, size } = normalizeSimplePolyPropProto(gltf.scene, kind, spec);
          if (spec.hasBulb) {
            const bulb = new THREE.Mesh(bulbGeo, getStreetlampHdrBulbMaterial());
            bulb.name = 'sp_park_lamp_bulb';
            bulb.position.set(0, size.y * 0.90, 0);
            wrapper.add(bulb);

            const parkConeGeo = new THREE.ConeGeometry(1.05, Math.max(1.8, size.y * 0.88), 12, 1, true);
            const parkCone = new THREE.Mesh(parkConeGeo, getStreetlampFresnelConeMaterial());
            parkCone.position.set(0, size.y * 0.46, 0);
            wrapper.add(parkCone);
            disposables.push(parkConeGeo);
          }
          for (let i = 0; i < holders.length; i++) {
            const holder = holders[i];
            while (holder.children.length > 0) holder.remove(holder.children[0]);
            holder.add(wrapper.clone(true));
          }
        },
        undefined,
        () => {}
      );
    }
  }

  return {
    group: grp,
    simplePolyPropsPlaced: placed.length,
    skirtGuardCount,
    placedItems: placed,
    disposables,
  };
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

  // 1.0 m cells (380×240) so lake beds, shore rims, and sloped path channels stay crisp with zero chording!
  const groundGeo = new THREE.PlaneGeometry(WORLD_W, WORLD_H, 380, 240);
  groundGeo.rotateX(-Math.PI / 2);
  let maxElev = 0;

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

  // 5. Shared Exclusion Precomputation for Paths, Overlook Bays, Fences, Props, Grass & Wildflowers
  const roadBoxes = (blueprint.roadSplines || []).map((r) => {
    const pts = r._table?.points || [];
    const pad = (r.halfWidth || 0.3) + (r.sidewalkWidth || 0.16) + 0.32;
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
    return {
      pts,
      asphaltHw: r.halfWidth || 0.3,
      exactSwHw: (r.halfWidth || 0.3) + (r.sidewalkWidth ?? 0),
      hw: (r.halfWidth || 0.3) + (r.sidewalkWidth || 0.16) + 0.06,
      minX,
      maxX,
      minY,
      maxY,
      isRoundabout: !!r.isRoundabout,
    };
  });

  const culdesacDiscs = [
    ...(blueprint.roundabouts || [])
      .filter((rb) => rb && rb.isSwmCuldesac && Number.isFinite(rb.cx ?? rb.x) && Number.isFinite(rb.cy ?? rb.y))
      .map((rb) => ({
        cx: rb.cx ?? rb.x,
        cy: rb.cy ?? rb.y,
        outerR: (rb.radius || 0.4) + (rb.halfWidth || 0.25) + (rb.sidewalkWidth || 0.14),
      })),
    ...(blueprint.culDeSacCircles || [])
      .filter((cd) => cd && Number.isFinite(cd.cx ?? cd.x) && Number.isFinite(cd.cy ?? cd.y))
      .map((cd) => ({
        cx: cd.cx ?? cd.x,
        cy: cd.cy ?? cd.y,
        outerR: (cd.radius || 0.52) + (cd.sidewalkWidth || 0.16),
      })),
  ];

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

  // Collect all plazas (MARIENPLATZ, Deggendorf, Schwabing, OKTOBERFEST_PLAZA, SCHLOSS_PLAZA, ALLIANZ_ESPLANADE, HEIDELBERG_COBBLE_PLAZAS, CAFE_SCHWABING_TERRACE)
  const rawPlazaPolys = [...(blueprint.plazas || [])];
  for (const namedPlz of [
    blueprint.schlossPlaza,
    blueprint.oktoberfestPlaza,
    blueprint.allianzEsplanade,
    blueprint.cafeSchwabingTerrace,
    ...(blueprint.heidelbergCobblePlazas || []),
  ]) {
    const p = namedPlz?.polygon || namedPlz;
    if (p && !rawPlazaPolys.includes(p)) rawPlazaPolys.push(p);
  }
  const plazas = rawPlazaPolys.filter(Boolean).map((p) => ({ poly: p, bounds: computePolyBounds(p) }));
  const heidelbergCobbleEntries = (blueprint.heidelbergCobblePlazas || [])
    .map((p) => p?.polygon || p)
    .filter(Boolean)
    .map((p) => ({ poly: p, bounds: computePolyBounds(p) }));

  const beachBounds = wp.crescentBeach ? computePolyBounds(wp.crescentBeach) : null;
  const spitBounds = wp.westSandSpit ? computePolyBounds(wp.westSandSpit) : null;
  const gravelEntries = (wp.isarGravelBanks || []).map((p) => ({ poly: p, bounds: computePolyBounds(p) }));
  const museumBounds = wp.museumsInsel ? computePolyBounds(wp.museumsInsel) : null;
  const algarveBounds = wp.algarveLand ? computePolyBounds(wp.algarveLand) : null;

  const lakeEntries = [wp.olympiasee, wp.westparkPond]
    .filter(Boolean)
    .map((p) => ({ poly: p, bounds: computePolyBounds(p) }));
  const riverAndSeaEntries = [
    wp.isar,
    ...(Array.isArray(wp.straitAndSea) ? wp.straitAndSea : wp.straitAndSea ? [wp.straitAndSea] : []),
  ]
    .filter(Boolean)
    .map((p) => ({ poly: p, bounds: computePolyBounds(p) }));

  const pierObbs = (blueprint.piers || [])
    .filter((pr) => Number.isFinite(pr?.x) && Number.isFinite(pr?.y))
    .map((pr) => createObb(pr.x, pr.y, pr.width || 0.34, pr.length || 1.2, pr.yaw || 0));

  const apronSource = blueprint.buildingAprons || blueprint.buildingEntrances || [];
  const apronObbs = apronSource.map((ap) =>
    createObb(ap.cx, ap.cy, ap.w || 0.4, ap.d || 0.4, ap.yaw || 0)
  );

  // Explicit OBBs for EVERY Special Building, Landmark, Residential House & Row House
  const allBuildingObbs = [];
  const registerBuildingList = (list, defW, defD, skipOffshore = false) => {
    for (const b of list || []) {
      if (!b) continue;
      if (skipOffshore && (b.isOffshore || b.id === 'barranco_sea_arch')) continue;
      const bx = b.wx ?? b.cx ?? b.x;
      const by = b.wy ?? b.cy ?? b.y;
      if (!Number.isFinite(bx) || !Number.isFinite(by)) continue;
      const fw = b.footprintW || defW;
      const fd = b.footprintD || defD;
      const yaw = b.yaw || 0;
      const rad = Math.hypot(fw, fd) * 0.5;
      allBuildingObbs.push({
        obb: createObb(bx, by, fw, fd, yaw),
        minX: bx - rad,
        maxX: bx + rad,
        minY: by - rad,
        maxY: by + rad,
      });
    }
  };
  registerBuildingList(blueprint.specialBuildings, 1.2, 0.95, false);
  registerBuildingList(blueprint.landmarks, 1.4, 1.0, true);
  registerBuildingList(blueprint.residentialHouses, 0.92, 0.7, false);
  registerBuildingList(blueprint.rowHouses, 0.92, 0.7, false);

  const isInsideAnyBuildingObb = (wx, wy, pad = 0.22) => {
    for (let i = 0; i < allBuildingObbs.length; i++) {
      const entry = allBuildingObbs[i];
      if (
        wx < entry.minX - pad ||
        wx > entry.maxX + pad ||
        wy < entry.minY - pad ||
        wy > entry.maxY + pad
      ) {
        continue;
      }
      if (obbContainsPoint(entry.obb, wx, wy, pad)) return true;
    }
    if (spatialField && spatialField.containsAnyBuilding(wx, wy, pad)) return true;
    return false;
  };

  const doorAndPortalPts = [];
  for (const b of blueprint.specialBuildings || []) {
    if (Number.isFinite(b.doorX) && Number.isFinite(b.doorY)) doorAndPortalPts.push({ x: b.doorX, y: b.doorY });
  }
  for (const h of blueprint.residentialHouses || []) {
    if (Number.isFinite(h.doorX) && Number.isFinite(h.doorY)) doorAndPortalPts.push({ x: h.doorX, y: h.doorY });
  }
  for (const p of blueprint.subwayPortals || []) {
    if (Number.isFinite(p.x) && Number.isFinite(p.y)) doorAndPortalPts.push({ x: p.x, y: p.y });
    if (Number.isFinite(p.arrivalX) && Number.isFinite(p.arrivalY)) {
      doorAndPortalPts.push({ x: p.arrivalX, y: p.arrivalY });
    }
  }

  const isNearAnyDoor = (wx, wy, pad = 0.42) => {
    for (let i = 0; i < doorAndPortalPts.length; i++) {
      if (Math.hypot(wx - doorAndPortalPts[i].x, wy - doorAndPortalPts[i].y) < pad) return true;
    }
    return false;
  };

  const isOnAnyApron = (wx, wy, pad = 0.15) => {
    for (let i = 0; i < apronObbs.length; i++) {
      if (obbContainsPoint(apronObbs[i], wx, wy, pad)) return true;
    }
    return false;
  };

  const isOnAnyPier = (wx, wy, pad = 0.08) => {
    for (let i = 0; i < pierObbs.length; i++) {
      if (obbContainsPoint(pierObbs[i], wx, wy, pad)) return true;
    }
    return false;
  };

  const isOnAnyRoadExact = (wx, wy, extra = 0) => {
    for (let i = 0; i < roadBoxes.length; i++) {
      const rb = roadBoxes[i];
      if (wx < rb.minX - extra || wx > rb.maxX + extra || wy < rb.minY - extra || wy > rb.maxY + extra) continue;
      if (projectPointToPolyline(wx, wy, rb.pts).dist <= rb.hw + extra) return true;
    }
    for (let i = 0; i < culdesacDiscs.length; i++) {
      const cd = culdesacDiscs[i];
      if (Math.hypot(wx - cd.cx, wy - cd.cy) <= cd.outerR + extra) return true;
    }
    return false;
  };

  const isNearRoadOrSidewalkExact = (wx, wy, extra = 0) => {
    for (let i = 0; i < roadBoxes.length; i++) {
      const rb = roadBoxes[i];
      if (wx < rb.minX - extra || wx > rb.maxX + extra || wy < rb.minY - extra || wy > rb.maxY + extra) continue;
      if (projectPointToPolyline(wx, wy, rb.pts).dist <= rb.exactSwHw + extra) return true;
    }
    for (let i = 0; i < culdesacDiscs.length; i++) {
      const cd = culdesacDiscs[i];
      if (Math.hypot(wx - cd.cx, wy - cd.cy) <= cd.outerR + extra) return true;
    }
    return false;
  };

  const isNearRoadAsphaltExact = (wx, wy, extra = 0) => {
    for (let i = 0; i < roadBoxes.length; i++) {
      const rb = roadBoxes[i];
      if (wx < rb.minX - extra || wx > rb.maxX + extra || wy < rb.minY - extra || wy > rb.maxY + extra) continue;
      if (projectPointToPolyline(wx, wy, rb.pts).dist <= rb.asphaltHw + extra) return true;
    }
    return false;
  };

  const isOnRailBed = (wx, wy, margin = 0.38) => {
    if (railPts.length < 2) return false;
    if (wx < railMinX - margin || wx > railMaxX + margin || wy < railMinY - margin || wy > railMaxY + margin) return false;
    return projectPointToPolyline(wx, wy, railPts).dist <= margin;
  };

  // True expanded-polygon plaza check (blocks interior AND outer margin <= pad!)
  const isOnPlaza = (wx, wy, pad = 0.12) => {
    for (let i = 0; i < plazas.length; i++) {
      const { poly, bounds } = plazas[i];
      if (
        wx < bounds.minX - pad ||
        wx > bounds.maxX + pad ||
        wy < bounds.minY - pad ||
        wy > bounds.maxY + pad
      ) {
        continue;
      }
      if (pointInPolygon(wx, wy, poly)) return true;
      if (pad > 0 && distanceToPolygonEdge(wx, wy, poly) <= pad) return true;
    }
    return false;
  };

  // Lake shoreline coping rim check (`olympiasee` & `westparkPond` interior + edge band < margin)
  const isNearLakeShoreCoping = (wx, wy, margin = 0.12) => {
    for (let i = 0; i < lakeEntries.length; i++) {
      const { poly, bounds } = lakeEntries[i];
      if (
        wx < bounds.minX - margin ||
        wx > bounds.maxX + margin ||
        wy < bounds.minY - margin ||
        wy > bounds.maxY + margin
      ) {
        continue;
      }
      if (pointInPolygon(wx, wy, poly)) return true;
      if (distanceToPolygonEdge(wx, wy, poly) < margin) return true;
    }
    return false;
  };

  const isOnDryIsland = (wx, wy) => {
    if (wp.museumsInsel && pointInPolyFast(wx, wy, wp.museumsInsel, museumBounds)) return true;
    if (wp.westSandSpit && pointInPolyFast(wx, wy, wp.westSandSpit, spitBounds)) return true;
    if (wp.algarveLand && pointInPolyFast(wx, wy, wp.algarveLand, algarveBounds)) return true;
    if (wp.crescentBeach && pointInPolyFast(wx, wy, wp.crescentBeach, beachBounds)) return true;
    for (let i = 0; i < gravelEntries.length; i++) {
      if (pointInPolyFast(wx, wy, gravelEntries[i].poly, gravelEntries[i].bounds)) return true;
    }
    return false;
  };

  const isNearAnyWaterEdge = (wx, wy, margin = 0.26) => {
    if (isNearLakeShoreCoping(wx, wy, margin)) return true;
    if (spatialField && spatialField.isWaterExact(wx, wy)) return true;
    for (let i = 0; i < riverAndSeaEntries.length; i++) {
      const { poly, bounds } = riverAndSeaEntries[i];
      if (
        wx < bounds.minX - margin ||
        wx > bounds.maxX + margin ||
        wy < bounds.minY - margin ||
        wy > bounds.maxY + margin
      ) {
        continue;
      }
      if (!isOnDryIsland(wx, wy) && pointInPolygon(wx, wy, poly)) return true;
      if (distanceToPolygonEdge(wx, wy, poly) < margin && !isOnDryIsland(wx, wy)) return true;
    }
    return false;
  };

  const isInWaterExact = (wx, wy) => {
    if (spatialField && spatialField.isWaterExact(wx, wy)) return true;
    for (let i = 0; i < lakeEntries.length; i++) {
      if (pointInPolyFast(wx, wy, lakeEntries[i].poly, lakeEntries[i].bounds)) return true;
    }
    if (!isOnDryIsland(wx, wy)) {
      for (let i = 0; i < riverAndSeaEntries.length; i++) {
        if (pointInPolyFast(wx, wy, riverAndSeaEntries[i].poly, riverAndSeaEntries[i].bounds)) return true;
      }
    }
    return false;
  };

  // 5b. Smooth Terrain-Conforming 3D Curved Park Pathways (1.9m-2.36m slimmed width, 3D arc-length cobble UVs)
  const parkPathsBuilt = buildCurvedParkPaths3D(blueprint, {
    spatialField,
    isInWaterExact,
    isInsideAnyBuildingObb,
    isNearRoadOrSidewalkExact,
    isNearRoadAsphaltExact,
    isOnRailBed,
    isOnPlaza: (x, y, p) => isOnPlaza(x, y, p),
    isOnAnyApron: (x, y, p) => isOnAnyApron(x, y, p),
  });
  group.add(parkPathsBuilt.group);
  disposables.push(...parkPathsBuilt.disposables);

  const parkPathBoxes = parkPathsBuilt.renderedRuns.map((run) => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const pad = run.halfWidth + 0.32;
    for (let i = 0; i < run.points.length; i++) {
      const p = run.points[i];
      if (p.x - pad < minX) minX = p.x - pad;
      if (p.x + pad > maxX) maxX = p.x + pad;
      if (p.y - pad < minY) minY = p.y - pad;
      if (p.y + pad > maxY) maxY = p.y + pad;
    }
    return { pts: run.points, hw: run.halfWidth, minX, maxX, minY, maxY };
  });

  const isOnParkPath = (wx, wy, extra = 0.11) => {
    for (let i = 0; i < parkPathBoxes.length; i++) {
      const pb = parkPathBoxes[i];
      if (wx < pb.minX - extra || wx > pb.maxX + extra || wy < pb.minY - extra || wy > pb.maxY + extra) continue;
      if (projectPointToPolyline(wx, wy, pb.pts).dist <= pb.hw + extra) return true;
    }
    return false;
  };

  // 5c. Level Paved Park Bench Overlook Bays (`buildParkOverlookBays3D`)
  const overlookBaysBuilt = buildParkOverlookBays3D(
    blueprint,
    parkPathsBuilt.renderedRuns,
    parkPathsBuilt.bayCobbleMat
  );
  group.add(overlookBaysBuilt.group);
  disposables.push(...overlookBaysBuilt.disposables);

  const bayObbs = overlookBaysBuilt.bayObbs;
  const bayBoundsList = overlookBaysBuilt.bays.map((b) => {
    const rad = Math.hypot(b.wUnits, b.dUnits) * 0.5 + 0.18;
    return { obb: b.obb, minX: b.cx - rad, maxX: b.cx + rad, minY: b.cy - rad, maxY: b.cy + rad };
  });
  const isOnOverlookBay = (wx, wy, pad = 0.12) => {
    for (let i = 0; i < bayObbs.length; i++) {
      if (obbContainsPoint(bayObbs[i], wx, wy, pad)) return true;
    }
    return false;
  };

  // 5c-bis. Level Octagonal/16-Sided Stone Plateaus under ALL Wooden Pergolas (`buildParkPergolaPlateaus3D`)
  const pergolaPlateausBuilt = buildParkPergolaPlateaus3D(blueprint, parkPathsBuilt.bayCobbleMat);
  group.add(pergolaPlateausBuilt.group);
  disposables.push(...pergolaPlateausBuilt.disposables);

  const pergolaPlateaus = pergolaPlateausBuilt.plateaus;
  const isOnPergolaPlateau = (wx, wy, pad = 0.12) => {
    for (let i = 0; i < pergolaPlateaus.length; i++) {
      const pp = pergolaPlateaus[i];
      const lim = (pp.radius || 0.32) + pad;
      const dx = wx - pp.cx;
      const dy = wy - pp.cy;
      if (dx * dx + dy * dy <= lim * lim) return true;
    }
    return false;
  };

  // 5c-ter. Displace High-Res 380×240 Terrain Mesh using getTerrainMeshElevation (-0.55m lake basins)
  //         + smooth subtle -0.035m channel depression directly underneath sloped parkPaths,
  //         overlookBays, pergolaPlateaus & heidelbergCobblePlazas so terrain triangles NEVER poke through!
  {
    const CHANNEL_DEPTH_M = 0.035;
    const FEATHER_U = 0.08;
    const smoothFalloff = (d, inner, outer) => {
      if (d <= inner) return 1.0;
      if (d >= outer) return 0.0;
      const t = (d - inner) / (outer - inner);
      return 1.0 - t * t * (3.0 - 2.0 * t);
    };

    const posAttr = groundGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const lx = posAttr.getX(i);
      const lz = posAttr.getZ(i);
      const wx = (lx + WORLD_W * 0.5) / TILE;
      const wy = (lz + WORLD_H * 0.5) / TILE;
      let elev = getMeshElev(wx, wy, blueprint);

      if (elev >= 0.0 && !isInWaterExact(wx, wy)) {
        let depress = 0.0;

        for (let k = 0; k < parkPathBoxes.length; k++) {
          const pb = parkPathBoxes[k];
          if (wx < pb.minX || wx > pb.maxX || wy < pb.minY || wy > pb.maxY) continue;
          const d = projectPointToPolyline(wx, wy, pb.pts).dist;
          const w = smoothFalloff(d, pb.hw, pb.hw + FEATHER_U);
          if (w > depress) depress = w;
        }
        if (depress < 1.0) {
          for (let k = 0; k < bayBoundsList.length; k++) {
            const bb = bayBoundsList[k];
            if (wx < bb.minX || wx > bb.maxX || wy < bb.minY || wy > bb.maxY) continue;
            if (obbContainsPoint(bb.obb, wx, wy, 0.02)) {
              depress = 1.0;
              break;
            }
            if (obbContainsPoint(bb.obb, wx, wy, 0.08) && depress < 0.55) depress = 0.55;
          }
        }
        if (depress < 1.0) {
          for (let k = 0; k < pergolaPlateaus.length; k++) {
            const pp = pergolaPlateaus[k];
            const d = Math.hypot(wx - pp.cx, wy - pp.cy);
            const r = pp.radius || 0.32;
            const w = smoothFalloff(d, r, r + 0.07);
            if (w > depress) depress = w;
          }
        }
        if (depress < 1.0) {
          for (let k = 0; k < heidelbergCobbleEntries.length; k++) {
            const he = heidelbergCobbleEntries[k];
            if (
              wx < he.bounds.minX - 0.08 ||
              wx > he.bounds.maxX + 0.08 ||
              wy < he.bounds.minY - 0.08 ||
              wy > he.bounds.maxY + 0.08
            ) {
              continue;
            }
            if (pointInPolygon(wx, wy, he.poly)) {
              depress = 1.0;
              break;
            }
            const edgeD = distanceToPolygonEdge(wx, wy, he.poly);
            const w = smoothFalloff(edgeD, 0.0, 0.08);
            if (w > depress) depress = w;
          }
        }

        if (depress > 0.0) {
          elev -= CHANNEL_DEPTH_M * depress;
        }
      }

      posAttr.setY(i, elev);
      if (elev > maxElev) maxElev = elev;
    }
    posAttr.needsUpdate = true;
    groundGeo.computeVertexNormals();
    groundGeo.computeBoundingSphere();
  }

  // 5d. Property Fences & Hedges + SimplePoly Urban Park Furniture (constructed BEFORE Section 6 grass/wildflowers!)
  let naturePropsLoaded = 0;
  const existingTreePts = (blueprint.trees || []).map((t) => ({ x: t.x ?? t.wx, y: t.y ?? t.wy }));
  const placedPropPts = [];
  for (const sf of blueprint.streetFurniture || []) {
    if (Number.isFinite(sf?.x) && Number.isFinite(sf?.y) && (sf.kind === 'fountain' || sf.kind === 'bench')) {
      placedPropPts.push({ x: sf.x, y: sf.y });
    }
  }

  const isPropClear = (wx, wy, minTree = 0.28, minProp = 0.36) => {
    for (let i = 0; i < existingTreePts.length; i++) {
      if (Math.hypot(wx - existingTreePts[i].x, wy - existingTreePts[i].y) < minTree) return false;
    }
    for (let i = 0; i < placedPropPts.length; i++) {
      if (Math.hypot(wx - placedPropPts[i].x, wy - placedPropPts[i].y) < minProp) return false;
    }
    return true;
  };

  const sharedParkEnv = {
    spatialField,
    isOnAnyRoadExact,
    isNearRoadOrSidewalkExact,
    isNearRoadAsphaltExact,
    isOnRailBed,
    isOnPlaza,
    isOnAnyApron,
    isOnParkPath: (x, y, extra = 0.05) => isOnParkPath(x, y, extra),
    isOnOverlookBay,
    isOnPergolaPlateau,
    isNearLakeShoreCoping,
    isNearAnyWaterEdge,
    isNearAnyDoor,
    isPropClear,
    parkPathRuns: parkPathsBuilt.renderedRuns,
    overlookBays: overlookBaysBuilt.bays,
    pergolaPlateaus,
    registerPlacedProp: (wx, wy) => {
      placedPropPts.push({ x: wx, y: wy });
    },
  };

  const propertyFencesBuilt = buildPropertyFences3D(blueprint, gltfLoader, sharedParkEnv);
  group.add(propertyFencesBuilt.group);

  // Modul 5: 3D forecourts for every landmark / special-building plaza (stone deck + beveled curb + soft skirt)
  const landmarkPlazasBuilt = buildAllLandmarkPlazas3D(blueprint, {
    spatialField,
    isNearLakeShoreCoping,
    isNearRoadOrSidewalkExact,
    isOnAnyPier,
    skipEntry: (e) => {
      const id = String(e.id || '').toLowerCase();
      return (
        e.surface === 'heidelberg_cobble' ||
        e.surface === 'cafe_terrace' ||
        e.surface === 'subway_bay' ||
        e.surface === 'oktoberfest' ||
        id.includes('oktoberfest') ||
        id.includes('cafe_schwabing') ||
        id.includes('subway_bay') ||
        id === 'schloss_plaza' ||
        id === 'helmut_plaza' ||
        id.includes('heidelberg')
      );
    },
  });
  group.add(landmarkPlazasBuilt.group);
  disposables.push(...landmarkPlazasBuilt.disposables);

  const simplePolyBuilt = buildSimplePolyParkFurniture3D(blueprint, gltfLoader, sharedParkEnv);
  group.add(simplePolyBuilt.group);
  disposables.push(...simplePolyBuilt.disposables);

  // 5e. Unified Strict Exclusion Zones for 3D Grass Tufts & Wildflowers
  const fencePanels = propertyFencesBuilt.placedPanels || [];
  const isNearAnyFenceSegment = (wx, wy, minDist = 0.11) => {
    const minDistSq = minDist * minDist;
    for (let i = 0; i < fencePanels.length; i++) {
      const fp = fencePanels[i];
      if (
        wx < fp.minX - minDist ||
        wx > fp.maxX + minDist ||
        wy < fp.minY - minDist ||
        wy > fp.maxY + minDist
      ) {
        continue;
      }
      const dx = fp.bx - fp.ax;
      const dy = fp.by - fp.ay;
      const lenSq = dx * dx + dy * dy;
      const t =
        lenSq > 1e-10
          ? Math.max(0, Math.min(1, ((wx - fp.ax) * dx + (wy - fp.ay) * dy) / lenSq))
          : 0;
      const px = fp.ax + dx * t;
      const py = fp.ay + dy * t;
      const dSq = (wx - px) * (wx - px) + (wy - py) * (wy - py);
      if (dSq < minDistSq) return true;
    }
    return false;
  };

  const propExclusions = [];
  for (const sp of simplePolyBuilt.placedItems || []) {
    const baseR = sp.exR || 0.13;
    const obbPad = 0.08;
    const boundR = sp.obb
      ? Math.max(baseR + 0.08, Math.hypot(sp.obb.w, sp.obb.d) * 0.5 + obbPad + 0.04)
      : baseR + 0.08;
    propExclusions.push({
      x: sp.x,
      y: sp.y,
      r: baseR + 0.08,
      boundR,
      obb: sp.obb || null,
      obbPad,
    });
  }
  for (const sf of blueprint.streetFurniture || []) {
    if (!sf || !Number.isFinite(sf.x) || !Number.isFinite(sf.y)) continue;
    let baseR = 0.13;
    if (sf.kind === 'fountain') baseR = 0.26;
    else if (sf.kind === 'beach_umbrella') baseR = 0.22;
    else if (sf.kind === 'bench') baseR = 0.20;
    const r = baseR + 0.08;
    propExclusions.push({ x: sf.x, y: sf.y, r, boundR: r, obb: null, obbPad: 0 });
  }
  for (const t of blueprint.trees || []) {
    const tx = t?.x ?? t?.wx;
    const ty = t?.y ?? t?.wy;
    if (!Number.isFinite(tx) || !Number.isFinite(ty)) continue;
    const r = Math.max(0.14, (t.radius || 0.10) + 0.08);
    propExclusions.push({ x: tx, y: ty, r, boundR: r, obb: null, obbPad: 0 });
  }

  const isInAnyPropExclusion = (wx, wy) => {
    for (let i = 0; i < propExclusions.length; i++) {
      const pe = propExclusions[i];
      const dx = wx - pe.x;
      const dy = wy - pe.y;
      if (Math.abs(dx) > pe.boundR || Math.abs(dy) > pe.boundR) continue;
      if (dx * dx + dy * dy < pe.r * pe.r) return true;
      if (pe.obb && obbContainsPoint(pe.obb, wx, wy, pe.obbPad)) return true;
    }
    return false;
  };

  const toXY = (p) => (Array.isArray(p) ? { x: p[0], y: p[1] } : { x: p?.x ?? p?.wx, y: p?.y ?? p?.wy });
  const renderedQuaysForGrass = shoreBuilt?.renderedQuaySegments || [];
  const tentPolyForGrass = getPolyPts(blueprint.olympiaTentExclusionPoly || []).map(toXY).filter((p) => Number.isFinite(p.x));
  const stairsForGrass = (blueprint.stairways3D || [])
    .filter((st) => Array.isArray(st.points) && st.points.length > 1)
    .map((st) => ({
      pts: getPolyPts(st.points).map(toXY),
      hw: (Number(st.halfWidth) || 0.2) + (Number(st.cheekWidth) || 0.046),
    }));
  const bastionsForGrass = (blueprint.heidelbergBastionWalls || [])
    .map((bw) => ({
      pts: getPolyPts(bw.points || bw.controlPoints || []).map(toXY).filter((p) => Number.isFinite(p.x)),
      halfT: (Number(bw.thickness) || 0.14) * 0.5,
    }))
    .filter((bw) => bw.pts.length > 1);

  // Exact check verifying ALL Strict Exclusion Zones (ZERO grass clipping anywhere!)
  const isInGrassExclusionZone = (wx, wy, { buildingPad = 0.22, roadMargin = 0.14 } = {}) => {
    if (spatialField) {
      if (spatialField.isWaterExact(wx, wy)) return true;
      if (spatialField.isOnRoad(wx, wy) || spatialField.isSidewalk(wx, wy)) return true;
    }
    // 1) Every roadSpline & culDeSacCircle (halfWidth/radius + sidewalkWidth + 0.14u >= 0.08u outside curb!)
    if (isNearRoadOrSidewalkExact(wx, wy, Math.max(0.14, roadMargin))) return true;
    // 2) Every rendered parkPath (halfWidth + 0.11u >= 0.08u outside path curb!)
    if (isOnParkPath(wx, wy, 0.11)) return true;
    // 3) Every parkOverlookBay OBB (+ 0.12u >= 0.09u margin) & EVERY parkPergolaPlateau (radius + 0.12u)
    if (isOnOverlookBay(wx, wy, 0.12)) return true;
    if (isOnPergolaPlateau(wx, wy, 0.12)) return true;
    // 4) Every plaza including heidelbergCobblePlazas, cafeSchwabingTerrace & oktoberfestPlaza (+ 0.12u >= 0.08u)
    if (isOnPlaza(wx, wy, 0.12)) return true;
    // 5) Every buildingApron / modeled 3D entrance walkway OBB (+ 0.15u >= 0.08u) + doorway threshold
    if (isOnAnyApron(wx, wy, 0.15)) return true;
    if (isNearAnyDoor(wx, wy, 0.22)) return true;
    // 6) Every placed SimplePoly park prop, streetFurniture item & tree trunk (+ 0.08u)
    if (isInAnyPropExclusion(wx, wy)) return true;
    // 7) Every propertyFence / trimmed_hedge segment (dist < 0.11u >= 0.08u)
    if (isNearAnyFenceSegment(wx, wy, 0.11)) return true;
    // 8) ALL waterPolygons + 0.14u (1.4m) shoreline coping rim safety buffer + piers
    if (isNearLakeShoreCoping(wx, wy, 0.14)) return true;
    if (isNearAnyWaterEdge(wx, wy, 0.14)) return true;
    if (isOnAnyPier(wx, wy, 0.08)) return true;
    // 9) Every Special Building, Landmark, Residential House & Row House OBB (+ 0.22u margin)
    if (isInsideAnyBuildingObb(wx, wy, Math.max(0.22, buildingPad))) return true;
    // 10) v3.9: rendered quay walls, Olympia Zeltdach podium, 3D stairways & Heidelberg bastion walls
    for (let i = 0; i < renderedQuaysForGrass.length; i++) {
      const q = renderedQuaysForGrass[i];
      if (wx < q.minX - 0.2 || wx > q.maxX + 0.2 || wy < q.minY - 0.2 || wy > q.maxY + 0.2) continue;
      const qdx = q.bx - q.ax;
      const qdy = q.by - q.ay;
      const ql = qdx * qdx + qdy * qdy;
      const qt = ql > 1e-10 ? Math.max(0, Math.min(1, ((wx - q.ax) * qdx + (wy - q.ay) * qdy) / ql)) : 0;
      if (Math.hypot(wx - (q.ax + qdx * qt), wy - (q.ay + qdy * qt)) < 0.18) return true;
    }
    if (tentPolyForGrass.length > 2 && pointInPolygon(wx, wy, tentPolyForGrass)) return true;
    for (const st of stairsForGrass) {
      if (projectPointToPolyline(wx, wy, st.pts).dist < st.hw + 0.12) return true;
    }
    for (const bw of bastionsForGrass) {
      if (projectPointToPolyline(wx, wy, bw.pts).dist < bw.halfT + 0.1) return true;
    }
    return false;
  };

  const isValidGreenLand = (wx, wy, { buildingPad = 0.22, roadExtra = 0.14, allowSpitEdge = false } = {}) => {
    if (wx < 0.35 || wx > WORLD_UNITS_W - 0.35 || wy < 0.35 || wy > WORLD_UNITS_H - 0.35) return false;
    if (isInGrassExclusionZone(wx, wy, { buildingPad, roadMargin: roadExtra })) return false;
    // Exclude river/sea water polygons even when spatialField is null
    for (let i = 0; i < riverAndSeaEntries.length; i++) {
      const { poly, bounds } = riverAndSeaEntries[i];
      if (!isOnDryIsland(wx, wy) && pointInPolyFast(wx, wy, poly, bounds)) return false;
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
    if (isOnRailBed(wx, wy, 0.38)) return false;
    return true;
  };

  // 6. Dense Wind-Swaying 7-Blade Grass Carpets (4,500) & 3-Stem Wildflowers (900)
  //    (Runs AFTER park paths, overlook bays, fences, SimplePoly furniture & lake shorelines!)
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
  grassInst.layers.set(HONEY_CLUTTER_LAYER);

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
  stemInst.layers.set(HONEY_CLUTTER_LAYER);
  petalInst.layers.set(HONEY_CLUTTER_LAYER);

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const flowerPalette = [0xf9a8d4, 0xfde047, 0xbae6fd, 0xe9d5ff].map((h) => new THREE.Color(h));
  const parkList = blueprint.parkZones || [];

  const placedFoliageCoords = [];
  let gi = 0;
  let fi = 0;
  const maxAttempts = 85000;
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

    if (!isValidGreenLand(wx, wy, { buildingPad: 0.22, roadExtra: 0.14, allowSpitEdge: true })) continue;

    // Subtle organic meadow clumpiness using value modulation
    const patch = Math.sin(wx * 0.72) * Math.cos(wy * 0.68);
    if (gi < grassTarget) {
      const sc = 0.84 + rand() * 0.56;
      dummy.position.set(wx * TILE, getBaseElev(wx, wy, blueprint), wy * TILE);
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
      placedFoliageCoords.push({ x: wx, y: wy });
      gi++;
    }

    // Natural meadow flower patches (re-verify jittered fwx/fwy against all strict exclusion zones!)
    const allowFlower =
      fi < flowerTarget &&
      rand() < (patch > 0.05 ? 0.30 : 0.14) &&
      !(wx > 31.5 && wy < 9.5 && rand() < 0.7);
    if (allowFlower) {
      const fsc = 0.86 + rand() * 0.44;
      const fwx = wx + (rand() - 0.5) * 0.06;
      const fwy = wy + (rand() - 0.5) * 0.06;
      if (isValidGreenLand(fwx, fwy, { buildingPad: 0.22, roadExtra: 0.14, allowSpitEdge: true })) {
        dummy.position.set(fwx * TILE, getBaseElev(fwx, fwy, blueprint), fwy * TILE);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.setScalar(fsc);
        dummy.updateMatrix();
        stemInst.setMatrixAt(fi, dummy.matrix);
        petalInst.setMatrixAt(fi, dummy.matrix);
        petalInst.setColorAt(fi, flowerPalette[(fi + (patch > 0 ? 1 : 0)) % flowerPalette.length]);
        placedFoliageCoords.push({ x: fwx, y: fwy });
        fi++;
      }
    }
  }

  // Audit every placed grass tuft & wildflower instance against strict exclusion zones
  let grassInExclusionZones = 0;
  for (let i = 0; i < placedFoliageCoords.length; i++) {
    const pt = placedFoliageCoords[i];
    if (isInGrassExclusionZone(pt.x, pt.y)) {
      grassInExclusionZones++;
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

  // 7. Real 3D Trees + Terrain-Conformed Soft Ground AO Discs
  let treeCount = 0;
  const treesByKey = new Map();
  for (const t of blueprint.trees || []) {
    const key = t.modelKey || 'tree_oak_1';
    if (!treesByKey.has(key)) treesByKey.set(key, []);
    treesByKey.get(key).push(t);
    const tx = t.x ?? t.wx;
    const ty = t.y ?? t.wy;
    if (Number.isFinite(tx) && Number.isFinite(ty)) {
      const tElev = getBaseElev(tx, ty, blueprint);
      const ao = createSoftGroundAoDisc(1.85, 1.85, 0.26);
      if (tElev > 0.04 && ao.geometry?.attributes?.position) {
        const aoPos = ao.geometry.attributes.position;
        for (let vi = 0; vi < aoPos.count; vi++) {
          const lx = aoPos.getX(vi);
          const lz = aoPos.getZ(vi);
          aoPos.setY(vi, getBaseElev(tx + lx / TILE, ty + lz / TILE, blueprint) - tElev + 0.035);
        }
        aoPos.needsUpdate = true;
        ao.position.set(tx * TILE, tElev, ty * TILE);
      } else {
        ao.position.set(tx * TILE, tElev + 0.035, ty * TILE);
      }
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
            const tx = it.x ?? it.wx;
            const ty = it.y ?? it.wy;
            const inst = proto.clone(true);
            const s = (it.scale || 1.0) * (modelKey.includes('palm') ? 1.08 : 1.0);
            inst.scale.setScalar(s);
            inst.position.set(tx * TILE, getBaseElev(tx, ty, blueprint), ty * TILE);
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

  // 8b. Nature Props (bush_flowers, flowers_clump, rock & offshore sea-stack clusters)

  // Seeded placement for bush_flowers (~85 total)
  const bushSpots = [];
  for (const rb of blueprint.roundabouts || []) {
    if (rb.isSwmCuldesac) continue;
    const cx = rb.cx ?? rb.x;
    const cy = rb.cy ?? rb.y;
    if (Number.isFinite(cx) && Number.isFinite(cy)) {
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + 0.4;
        const bx = cx + Math.cos(a) * 0.22;
        const by = cy + Math.sin(a) * 0.22;
        if (!isInsideAnyBuildingObb(bx, by, 0.1)) {
          bushSpots.push({ x: bx, y: by, scale: 0.9 + rand() * 0.35, yaw: rand() * Math.PI * 2, variant: k % 2 });
          placedPropPts.push({ x: bx, y: by });
        }
      }
    }
  }
  for (let attempt = 0; attempt < 18000 && bushSpots.length < 85; attempt++) {
    const wx = 0.5 + rand() * (WORLD_UNITS_W - 1.0);
    const wy = 0.5 + rand() * (WORLD_UNITS_H - 1.0);
    if (!isValidGreenLand(wx, wy, { buildingPad: 0.28, roadExtra: 0.16 })) continue;
    if (!isPropClear(wx, wy, 0.34, 0.65)) continue;
    bushSpots.push({ x: wx, y: wy, scale: 0.85 + rand() * 0.55, yaw: rand() * Math.PI * 2, variant: bushSpots.length % 2 });
    placedPropPts.push({ x: wx, y: wy });
  }

  // Seeded placement for flowers_clump (~90 total)
  const clumpSpots = [];
  for (let attempt = 0; attempt < 18000 && clumpSpots.length < 90; attempt++) {
    const wx = 0.5 + rand() * (WORLD_UNITS_W - 1.0);
    const wy = 0.5 + rand() * (WORLD_UNITS_H - 1.0);
    if (!isValidGreenLand(wx, wy, { buildingPad: 0.24, roadExtra: 0.14 })) continue;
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
          const pElev = getBaseElev(sp.x, sp.y, blueprint);
          inst.position.set(sp.x * TILE, pElev + (targetOpts.yOffset || 0), sp.y * TILE);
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
    const uElev = getBaseElev(it.x, it.y, blueprint);
    const umb = buildBeachUmbrellaSet(idx);
    umb.position.set(it.x * TILE, uElev, it.y * TILE);
    umb.rotation.y = it.yaw || 0;
    group.add(umb);
    const ao = createSoftGroundAoDisc(1.55, 1.55, 0.20);
    ao.position.set(it.x * TILE, uElev + 0.032, it.y * TILE);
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
          inst.position.set(it.x * TILE, getBaseElev(it.x, it.y, blueprint), it.y * TILE);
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

  clearRegisteredHoneyStreetlamps();
  for (const pit of simplePolyBuilt.placedItems || []) {
    if (pit?.kind === 'sp_park_lamp' && Number.isFinite(pit.x) && Number.isFinite(pit.y)) {
      registerHoneyStreetlamp(pit.x * TILE, getBaseElev(pit.x, pit.y, blueprint) + 2.55, pit.y * TILE);
    }
  }

  // Supplement Munich's main boulevards & streets with evenly spaced warm evening streetlamps
  // so wet asphalt puddles across Sendling, Ludwigstraße, Marienplatz & Südhafen reflect glowing lamps!
  const lampRoadIds = new Set([
    'sendling_north',
    'ludwig_blvd',
    'marien_ring',
    'olympia_ave',
    'south_harbor',
    'sendling_mid_link',
    'media_west_ns',
    'sendling_tor_str',
    'ost_allee',
    'tivoli_west_ave',
  ]);
  const allRoads = blueprint.roadSplines || [];
  const specialDoors = (blueprint.specialBuildings || []).map((b) => ({ x: b.doorX, y: b.doorY }));
  const existingLamps = [...sfByKind.streetlight, ...sfByKind.lantern];

  for (const rd of allRoads) {
    if (!lampRoadIds.has(rd.id) || rd.isBridge || !rd._table || rd._table.totalLength < 2.2) continue;
    const hw = rd.halfWidth || 0.36;
    const sw = rd.sidewalkWidth || 0.19;
    const lampOffset = hw + Math.max(0.08, sw - 0.045);
    const stepU = 2.45;
    let sideToggle = 1;
    for (let s = 1.25; s < rd._table.totalLength - 1.15; s += stepU) {
      const smp = sampleByArcLength(rd._table, s);
      const side = sideToggle;
      sideToggle *= -1;
      const lx = smp.x + smp.nx * lampOffset * side;
      const ly = smp.y + smp.ny * lampOffset * side;
      if (spatialField && (spatialField.isOnRoad(lx, ly) || spatialField.isWaterExact(lx, ly) || spatialField.containsAnyBuilding(lx, ly, 0.12))) {
        continue;
      }
      // Keep well clear of other road centerlines (intersections), doors, and existing lamps
      let blocked = false;
      for (const otherRd of allRoads) {
        if (otherRd.id === rd.id || !otherRd._table?.points?.length) continue;
        const pr = projectPointToPolyline(lx, ly, otherRd._table.points);
        if (pr.dist < (otherRd.halfWidth || 0.36) + (otherRd.sidewalkWidth || 0.18) + 0.18) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      for (const dr of specialDoors) {
        if (Math.hypot(lx - dr.x, ly - dr.y) < 0.72) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      for (const ex of existingLamps) {
        if (Math.hypot(lx - ex.x, ly - ex.y) < 1.35) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      const yaw = Math.atan2(smp.x - lx, smp.y - ly) - Math.PI * 0.5;
      const newLamp = { kind: 'streetlight', x: Number(lx.toFixed(3)), y: Number(ly.toFixed(3)), yaw };
      sfByKind.streetlight.push(newLamp);
      existingLamps.push(newLamp);
    }
  }

  const hdrBulbMat = getStreetlampHdrBulbMaterial();
  const fresnelConeMat = getStreetlampFresnelConeMaterial();
  const glowGeo = new THREE.SphereGeometry(0.088, 10, 8);
  const streetConeGeo = new THREE.ConeGeometry(1.42, 3.35, 14, 1, true);
  const lanternConeGeo = new THREE.ConeGeometry(1.08, 2.45, 12, 1, true);
  const fountainWaterMat = new THREE.MeshStandardMaterial({
    color: 0x3ed8cf,
    roughness: 0.16,
    metalness: 0.08,
    transparent: true,
    opacity: 0.86,
  });
  disposables.push(glowGeo, streetConeGeo, lanternConeGeo, fountainWaterMat);

  loadFurnitureBatch('streetlight', 'streetlight.glb', { height: 3.6 }, (inst, size, it) => {
    const bx = -size.x * 0.10;
    const by = size.y * 0.946;
    const bulb = new THREE.Mesh(glowGeo, hdrBulbMat);
    bulb.scale.set(1.25, 0.55, 0.95);
    bulb.position.set(bx, by, 0);
    inst.add(bulb);

    const cone = new THREE.Mesh(streetConeGeo, fresnelConeMat);
    cone.position.set(bx, by - 1.68, 0);
    inst.add(cone);

    const baseElev = getBaseElev(it.x, it.y, blueprint);
    registerHoneyStreetlamp(it.x * TILE, baseElev + by, it.y * TILE);
  });

  loadFurnitureBatch('lantern', 'lantern.glb', { height: 2.7 }, (inst, size, it) => {
    const by = size.y * 0.92;
    const bulb = new THREE.Mesh(glowGeo, hdrBulbMat);
    bulb.scale.setScalar(0.95);
    bulb.position.set(0, by, 0);
    inst.add(bulb);

    const cone = new THREE.Mesh(lanternConeGeo, fresnelConeMat);
    cone.position.set(0, by - 1.22, 0);
    inst.add(cone);

    const baseElev = getBaseElev(it.x, it.y, blueprint);
    registerHoneyStreetlamp(it.x * TILE, baseElev + by, it.y * TILE);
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

  const stats = {
    parkPathCount: parkPathsBuilt.parkPathCount,
    overlookBayCount: overlookBaysBuilt.overlookBayCount,
    pergolaPlateauCount: pergolaPlateausBuilt.pergolaPlateauCount,
    lakeShoreSegments: shoreBuilt.lakeShoreSegments,
    grassInExclusionZones,
    simplePolyPropsPlaced: simplePolyBuilt.simplePolyPropsPlaced,
    simplePolySkirtGuardCount: simplePolyBuilt.skirtGuardCount,
    propertyFenceCount: propertyFencesBuilt.propertyFenceCount,
    fencesOnRoadOrSidewalk: propertyFencesBuilt.fencesOnRoadOrSidewalk,
    grassTufts: gi,
    wildflowers: fi,
    totalTrees: (blueprint.trees || []).length,
    getLoadedTrees: () => treeCount,
    quaySegments: shoreBuilt.quaySegments,
    embankmentSegments: shoreBuilt.embankmentSegments,
    getStreetFurnitureLoaded: () => streetFurnitureLoaded,
    getNaturePropsLoaded: () => naturePropsLoaded,
    maxTerrainElevationM: Number(maxElev.toFixed(2)),
  };

  return {
    group,
    update,
    stats,
    counts: stats,
    dispose,
  };
}
