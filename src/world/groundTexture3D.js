// Project Love Fighter v3.0.0 — Clean Neo-Retro Pop-Art 3D Ground Surface Texture
// Generates a high-resolution offscreen canvas (2660x1680 for the 38x24 grid at 70px/tile)
// containing ONLY flat terrain, organic water bodies, golden sand, plazas, roads, sidewalks,
// crosswalks, bridges, and airport aprons.
// ZERO 2D buildings, trees, palms, umbrellas, towels, vehicles, icons, or text labels.

const DEFAULT_TILE_PX = 70;
const INK_COLOR = '#090d16';

// Neo-Retro Pop-Art Palette (matched to 02_Neo_Retro_UI_Mockup_Stadtkarte)
const PALETTE = {
  grassHi: [144, 214, 98],      // sunlit Palworld lime-emerald meadow highlight
  grassBase: [118, 198, 86],    // vibrant Palworld meadow green
  grassMid: [104, 182, 76],     // lush clover midtone
  grassDeep: [90, 166, 66],     // rich shaded turf
  hillDeep: [78, 150, 60],      // elevated Bavarian meadow

  sandDry: [250, 232, 178],     // sunny golden Algarve beach sand
  sandWarm: [242, 218, 154],    // warm beach midtone
  sandWet: [212, 184, 120],     // wet shoreline sand

  bankPebble: [228, 216, 186],  // warm limestone Isar riverbank
  bankWet: [176, 164, 138],     // damp bank edge

  riverDeep: [24, 134, 120],
  riverMid: [36, 164, 148],
  riverLight: [56, 196, 176],

  oceanShallow: [56, 206, 248],
  oceanMid: [14, 148, 218],
  oceanDeep: [8, 112, 178],

  asphaltRoad: '#5b677a',
  asphaltHighway: '#4d5869',
  asphaltBridge: '#647084',
  asphaltBridgeHwy: '#546073',
  asphaltRunway: '#4b5566',

  sidewalk: '#ebe3d3',
  sidewalkJoint: 'rgba(138, 124, 104, 0.24)',
  sidewalkHighlight: 'rgba(255, 253, 248, 0.48)',

  plazaBase: '#e6decb',
  plazaSand: '#efe4c8',
  plazaMortar: 'rgba(134, 120, 98, 0.22)',
  plazaLight: 'rgba(255, 252, 244, 0.40)',

  bridgeParapet: '#ded7c8',
  bridgeParapetShade: '#bfb7a6',

  laneWhite: '#f4f6f9',
  laneAmber: '#f5b025',
  runwayYellow: '#f4b732',
};

/**
 * Safely returns the ASCII tile type from a 2D map grid.
 * Out-of-bounds coordinates return '~' (surrounding water boundary).
 */
export function getTileType(grid, x, y) {
  if (!grid || !grid.length) return '~';
  if (y < 0 || y >= grid.length) return '~';
  const row = grid[y];
  if (!row || x < 0 || x >= row.length) return '~';
  return row[x];
}

// Clamped tile lookup used internally so borders stay visually seamless.
function sampleClamped(grid, x, y) {
  const rows = grid.length;
  const cols = grid[0].length;
  const cx = Math.max(0, Math.min(cols - 1, x));
  const cy = Math.max(0, Math.min(rows - 1, y));
  return grid[cy][cx];
}

function isWaterTile(ch) {
  return ch === '~' || ch === '=';
}

function isRoadLike(ch) {
  return ch === '#' || ch === 'H' || ch === '=' || ch === 'U';
}

function isLandRoad(ch) {
  return ch === '#' || ch === 'H' || ch === 'U';
}

function isHighwayLike(ch) {
  return ch === 'H';
}

function isIsarTile(x, y) {
  // Isar River flows through Munich (y < 15, x in 15..28) before meeting the Atlantic.
  return y < 15 && x >= 15 && x <= 28;
}

// --- Deterministic Math / Smooth Noise Helpers ---

function hash2(ix, iy) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixRgb(c1, c2, t) {
  const k = clamp01(t);
  return [
    Math.round(c1[0] + (c2[0] - c1[0]) * k),
    Math.round(c1[1] + (c2[1] - c1[1]) * k),
    Math.round(c1[2] + (c2[2] - c1[2]) * k),
  ];
}

function valueNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);
  const v00 = hash2(ix, iy);
  const v10 = hash2(ix + 1, iy);
  const v01 = hash2(ix, iy + 1);
  const v11 = hash2(ix + 1, iy + 1);
  return lerp(lerp(v00, v10, fx), lerp(v01, v11, fx), fy);
}

function fbm(x, y) {
  return (
    valueNoise(x, y) * 0.56 +
    valueNoise(x * 2.07 + 11.3, y * 2.07 + 5.7) * 0.29 +
    valueNoise(x * 4.13 + 23.1, y * 4.13 + 17.9) * 0.15
  );
}

// Bilinear sampler on a tile-centered binary or scalar field.
function sampleFieldBilinear(grid, cols, rows, tx, ty, pred) {
  const fx = tx - 0.5;
  const fy = ty - 0.5;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const u = smoothstep(fx - ix);
  const v = smoothstep(fy - iy);
  const v00 = pred(ix, iy, sampleClamped(grid, ix, iy));
  const v10 = pred(ix + 1, iy, sampleClamped(grid, ix + 1, iy));
  const v01 = pred(ix, iy + 1, sampleClamped(grid, ix, iy + 1));
  const v11 = pred(ix + 1, iy + 1, sampleClamped(grid, ix + 1, iy + 1));
  return lerp(lerp(v00, v10, u), lerp(v01, v11, u), v);
}

// Fast 2-pass chamfer Euclidean-ish distance transform (in field pixels).
function computeDistanceField(binaryMask, w, h) {
  const INF = 1e6;
  const dist = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    dist[i] = binaryMask[i] ? 0 : INF;
  }
  const DIAG = 1.41421356;

  // Forward pass
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      let d = dist[idx];
      if (d === 0) continue;
      if (x > 0 && dist[idx - 1] + 1 < d) d = dist[idx - 1] + 1;
      if (y > 0) {
        const prev = idx - w;
        if (dist[prev] + 1 < d) d = dist[prev] + 1;
        if (x > 0 && dist[prev - 1] + DIAG < d) d = dist[prev - 1] + DIAG;
        if (x < w - 1 && dist[prev + 1] + DIAG < d) d = dist[prev + 1] + DIAG;
      }
      dist[idx] = d;
    }
  }

  // Backward pass
  for (let y = h - 1; y >= 0; y--) {
    const row = y * w;
    for (let x = w - 1; x >= 0; x--) {
      const idx = row + x;
      let d = dist[idx];
      if (d === 0) continue;
      if (x < w - 1 && dist[idx + 1] + 1 < d) d = dist[idx + 1] + 1;
      if (y < h - 1) {
        const next = idx + w;
        if (dist[next] + 1 < d) d = dist[next] + 1;
        if (x > 0 && dist[next - 1] + DIAG < d) d = dist[next - 1] + DIAG;
        if (x < w - 1 && dist[next + 1] + DIAG < d) d = dist[next + 1] + DIAG;
      }
      dist[idx] = d;
    }
  }
  return dist;
}

// Compute mask indicating whether each tile is a dry structure tile where shoreline noise must stay tame.
function buildAnchorMask(grid, cols, rows) {
  const anchor = new Uint8Array(cols * rows);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const ch = grid[y][x];
      if (ch === '#' || ch === 'H' || ch === 'U' || ch === 'A' || ch === '=') {
        anchor[y * cols + x] = 1;
      }
    }
  }
  return anchor;
}

function getNeighborAnchorInfluence(anchor, cols, rows, tx, ty) {
  const ix = Math.floor(tx);
  const iy = Math.floor(ty);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = ix + dx;
      const ny = iy + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (anchor[ny * cols + nx]) {
        const d = Math.hypot(tx - (nx + 0.5), ty - (ny + 0.5));
        if (d < 0.72) return 1.0;
        if (d < 1.25) return Math.max(0, 1 - (d - 0.72) / 0.53);
      }
    }
  }
  return 0;
}

// --- Offscreen Seamless Terrain Synthesis (Grass, Hills, Sand, Isar River, Atlantic Ocean) ---

function renderSeamlessTerrain(ctx, grid, cols, rows, tilePx) {
  const width = cols * tilePx;
  const height = rows * tilePx;

  // Sub-sample at 10 texels per tile (380x240) for silky organic coastlines & zero tile seams.
  const sub = 10;
  const fw = cols * sub;
  const fh = rows * sub;
  const anchor = buildAnchorMask(grid, cols, rows);

  const waterMask = new Uint8Array(fw * fh);
  const landMask = new Uint8Array(fw * fh);
  const sandRaw = new Float32Array(fw * fh);
  const riverBlendArr = new Float32Array(fw * fh);
  const hillRaw = new Float32Array(fw * fh);
  const warpNoise = new Float32Array(fw * fh);

  for (let py = 0; py < fh; py++) {
    const ty = (py + 0.5) / sub;
    for (let px = 0; px < fw; px++) {
      const tx = (px + 0.5) / sub;
      const idx = py * fw + px;

      const anchorInf = getNeighborAnchorInfluence(anchor, cols, rows, tx, ty);
      const damp = 1 - anchorInf * 0.85;

      // Subtle organic domain warp so riverbanks and beaches curve naturally.
      const nX = (fbm(tx * 0.52 + 1.4, ty * 0.52 + 8.1) - 0.5) * 0.48 * damp;
      const nY = (fbm(tx * 0.52 + 9.2, ty * 0.52 + 2.7) - 0.5) * 0.42 * damp;
      const wtx = tx + nX;
      const wty = ty + nY;

      const wVal = sampleFieldBilinear(grid, cols, rows, wtx, wty, (_x, _y, ch) => (isWaterTile(ch) ? 1 : 0));
      const rVal = sampleFieldBilinear(grid, cols, rows, wtx, wty, (x, y, ch) =>
        isWaterTile(ch) && isIsarTile(x, y) ? 1 : 0
      );
      const sVal = sampleFieldBilinear(grid, cols, rows, wtx, wty, (_x, _y, ch) => (ch === ',' ? 1 : 0));
      const hVal = sampleFieldBilinear(grid, cols, rows, wtx, wty, (_x, _y, ch) => (ch === '^' ? 1 : 0));

      // Gentle bias on river mouth transition (y=14.4..16.2) for silky Isar -> Atlantic color blend
      const riverBias = clamp01((15.4 - ty) / 1.8) * (tx >= 14 && tx <= 29 ? 1 : 0);
      const riverFrac = wVal > 0.01 ? clamp01(Math.max(rVal / Math.max(0.05, wVal), riverBias * 0.92)) : riverBias;

      // Fine-grain contour noise for ripples, foam, meadow layers
      const nFine = fbm(tx * 1.15 + 3.7, ty * 1.15 + 6.4);
      warpNoise[idx] = nFine;
      sandRaw[idx] = sVal;
      hillRaw[idx] = hVal;
      riverBlendArr[idx] = clamp01(riverFrac);

      const isWet = wVal >= 0.5;
      waterMask[idx] = isWet ? 1 : 0;
      landMask[idx] = isWet ? 0 : 1;
    }
  }

  // Compute exact distances from shore in tile units (divide pixel dist by `sub`).
  const distIntoWater = computeDistanceField(landMask, fw, fh);
  const distIntoLand = computeDistanceField(waterMask, fw, fh);

  const terrainCanvas = document.createElement('canvas');
  terrainCanvas.width = fw;
  terrainCanvas.height = fh;
  const tctx = terrainCanvas.getContext('2d');
  const img = tctx.createImageData(fw, fh);
  const data = img.data;

  for (let py = 0; py < fh; py++) {
    const ty = (py + 0.5) / sub;
    for (let px = 0; px < fw; px++) {
      const tx = (px + 0.5) / sub;
      const idx = py * fw + px;
      const di = idx * 4;

      const isWet = waterMask[idx] === 1;
      const riverFrac = riverBlendArr[idx];
      const sandFrac = sandRaw[idx];
      const hillFrac = hillRaw[idx];
      const nFine = warpNoise[idx];
      const nBroad = fbm(tx * 0.36 + 15.2, ty * 0.36 + 4.8);
      const nStripe = Math.sin((tx + ty * 0.42) * 3.1 + nBroad * 0.8) * 0.5 + 0.5;

      let rgb;

      if (isWet) {
        const dShore = distIntoWater[idx] / sub; // distance from shoreline inside water (tiles)

        // Isar River emerald-teal depth gradient
        const rT = clamp01(dShore / 1.45);
        const rShallow = mixRgb(PALETTE.riverMid, PALETTE.riverLight, 0.35 + nFine * 0.5);
        const rDeep = mixRgb(PALETTE.riverDeep, PALETTE.riverMid, 0.3 + nBroad * 0.45);
        let riverRgb = mixRgb(rShallow, rDeep, rT);
        // Subtle darker bank edge contact right next to land
        if (dShore < 0.22) {
          riverRgb = mixRgb([16, 88, 76], riverRgb, dShore / 0.22);
        }

        // Algarve Atlantic Ocean sunlit turquoise -> azure depth gradient
        const oDepth = clamp01(dShore / 3.6 + (nBroad - 0.5) * 0.16);
        let oceanRgb;
        if (oDepth < 0.42) {
          oceanRgb = mixRgb(PALETTE.oceanShallow, PALETTE.oceanMid, oDepth / 0.42);
        } else {
          oceanRgb = mixRgb(PALETTE.oceanMid, PALETTE.oceanDeep, (oDepth - 0.42) / 0.58);
        }

        // Soft curved white shoreline foam ribbons lapping smoothly against shore
        const waveShift = (nFine - 0.5) * 0.26 + Math.sin(tx * 2.3 + ty * 1.1) * 0.06;
        const fd = dShore + waveShift;
        if (fd < 0.18) {
          oceanRgb = mixRgb([244, 252, 255], oceanRgb, clamp01(fd / 0.18) * 0.45);
        } else if (fd > 0.38 && fd < 0.54 && riverFrac < 0.55) {
          const ribbon = 1 - Math.abs(fd - 0.46) / 0.08;
          oceanRgb = mixRgb(oceanRgb, [224, 246, 255], clamp01(ribbon) * 0.42);
        } else if (fd > 0.78 && fd < 0.90 && riverFrac < 0.45 && nFine > 0.44) {
          const ribbon2 = 1 - Math.abs(fd - 0.84) / 0.06;
          oceanRgb = mixRgb(oceanRgb, [196, 238, 255], clamp01(ribbon2) * 0.28);
        }

        rgb = mixRgb(oceanRgb, riverRgb, riverFrac);
      } else {
        const dLand = distIntoLand[idx] / sub; // distance from shoreline inside land (tiles)

        // Base rich layered Bavarian meadow grass (NO garish neon lime!)
        const mowBand = Math.sin((tx * 1.0 + ty * 0.42) * 3.8 + nBroad * 0.45) * 0.5 + 0.5;
        const grassMix = clamp01(nBroad * 0.56 + nFine * 0.28 + nStripe * 0.16);
        let grassRgb = mixRgb(PALETTE.grassDeep, PALETTE.grassBase, clamp01(grassMix * 1.3));
        grassRgb = mixRgb(grassRgb, PALETTE.grassMid, clamp01((nStripe - 0.22) * 0.55));
        grassRgb = mixRgb(grassRgb, PALETTE.grassHi, mowBand * 0.14);
        if (grassMix > 0.62) {
          grassRgb = mixRgb(grassRgb, PALETTE.grassHi, (grassMix - 0.62) * 0.8);
        }

        // Subtle stepped contour elevation tint on '^' hills
        if (hillFrac > 0.02) {
          const contourStep = Math.floor((hillFrac + nBroad * 0.25) * 3.5) / 3.5;
          const hillRgb = mixRgb(PALETTE.grassMid, PALETTE.hillDeep, clamp01(contourStep * 0.85));
          grassRgb = mixRgb(grassRgb, hillRgb, clamp01(hillFrac * 0.85));
        }

        // Soft cream/sandstone pebble riverbank along Isar River edges
        if (riverFrac > 0.25 && dLand < 0.48 && sandFrac < 0.4) {
          const bankT = clamp01((0.48 - dLand) / 0.36);
          const bankTone = dLand < 0.16 ? mixRgb(PALETTE.bankWet, PALETTE.bankPebble, dLand / 0.16) : PALETTE.bankPebble;
          grassRgb = mixRgb(grassRgb, bankTone, bankT * 0.88 * clamp01((riverFrac - 0.2) * 1.6));
        } else if (riverFrac <= 0.25 && dLand < 0.26 && sandFrac < 0.35) {
          // Thin warm sandy edge where coastal grass meets Atlantic cliff/water
          const cliffT = clamp01((0.26 - dLand) / 0.26);
          grassRgb = mixRgb(grassRgb, PALETTE.sandWet, cliffT * 0.65);
        }

        // Golden Algarve beach sand with subtle wet-sand darkening near ocean
        let sandRgb = mixRgb(PALETTE.sandWarm, PALETTE.sandDry, clamp01(nFine * 0.7 + nBroad * 0.3));
        const wetEdge = 0.58 + (nFine - 0.5) * 0.18;
        if (dLand < wetEdge) {
          const wt = clamp01(1 - dLand / wetEdge);
          sandRgb = mixRgb(sandRgb, PALETTE.sandWet, wt * wt * 0.78);
        }

        const sandBlend = clamp01((sandFrac - 0.18) / 0.56);
        rgb = mixRgb(grassRgb, sandRgb, smoothstep(sandBlend));
      }

      data[di] = rgb[0];
      data[di + 1] = rgb[1];
      data[di + 2] = rgb[2];
      data[di + 3] = 255;
    }
  }

  tctx.putImageData(img, 0, 0);

  // Upscale smoothly onto full 2660x1680 target canvas
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(terrainCanvas, 0, 0, width, height);
  ctx.restore();

  // Pass 2: Crisp Neo-Retro Pop-Art surface details (strictly flat: halftone stippling,
  // gentle lawn stripes, pebbles, river current streaks, ocean glints, sand ripples).
  addTerrainSurfaceDetails(ctx, grid, cols, rows, tilePx, waterMask, riverBlendArr, sandRaw, distIntoWater, distIntoLand, fw, fh, sub);
}

function addTerrainSurfaceDetails(
  ctx,
  grid,
  cols,
  rows,
  tilePx,
  waterMask,
  riverBlendArr,
  sandRaw,
  distIntoWater,
  distIntoLand,
  fw,
  fh,
  sub
) {
  const width = cols * tilePx;
  const height = rows * tilePx;

  const sampleField = (arr, px, py) => {
    const fx = Math.max(0, Math.min(fw - 1, Math.floor((px / width) * fw)));
    const fy = Math.max(0, Math.min(fh - 1, Math.floor((py / height) * fh)));
    return arr[fy * fw + fx];
  };

  // Water current & foam glints (zero checkerboard!)
  ctx.save();
  ctx.lineCap = 'round';
  // Isar River current streaks curving smoothly S-SW along river flow
  for (let i = 0; i < 165; i++) {
    const rx = (hash2(i, 101) * 14 + 14.5) * tilePx;
    const ry = hash2(i, 202) * 14.8 * tilePx;
    const isWet = sampleField(waterMask, rx, ry) === 1;
    const isRiver = sampleField(riverBlendArr, rx, ry) > 0.52;
    const dShore = sampleField(distIntoWater, rx, ry) / sub;
    if (!isWet || !isRiver || dShore < 0.25) continue;

    const len = 26 + hash2(i, 303) * 44;
    const driftX = -0.34;
    const driftY = 0.94;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(209, 250, 229, 0.34)' : 'rgba(153, 246, 228, 0.24)';
    ctx.lineWidth = 2 + (i % 3) * 0.9;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.quadraticCurveTo(
      rx + driftX * len * 0.5 + (hash2(i, 404) - 0.5) * 9,
      ry + driftY * len * 0.5,
      rx + driftX * len,
      ry + driftY * len
    );
    ctx.stroke();
  }

  // Atlantic Ocean gentle wave glint arcs
  for (let i = 0; i < 240; i++) {
    const ox = hash2(i, 505) * width;
    const oy = hash2(i, 606) * height;
    const isWet = sampleField(waterMask, ox, oy) === 1;
    const isRiver = sampleField(riverBlendArr, ox, oy) > 0.5;
    const dShore = sampleField(distIntoWater, ox, oy) / sub;
    if (!isWet || isRiver || dShore < 0.38) continue;

    const wLen = 22 + hash2(i, 707) * 34;
    const bright = hash2(i, 808);
    ctx.strokeStyle =
      bright > 0.65
        ? 'rgba(224, 242, 254, 0.32)'
        : bright > 0.3
        ? 'rgba(125, 211, 252, 0.22)'
        : 'rgba(3, 85, 134, 0.22)';
    ctx.lineWidth = 2.2 + bright * 1.4;
    ctx.beginPath();
    ctx.moveTo(ox - wLen * 0.5, oy);
    ctx.quadraticCurveTo(ox, oy - 4.5, ox + wLen * 0.5, oy + 0.5);
    ctx.stroke();
  }
  ctx.restore();

  // Subtle flat Neo-Retro Ben-Day halftone dots on meadow grass & golden beach sand
  ctx.save();
  const spacing = 18;
  for (let y = spacing * 0.5; y < height; y += spacing) {
    const rowShift = (Math.round(y / spacing) % 2) * (spacing * 0.5);
    for (let x = spacing * 0.5 + rowShift; x < width; x += spacing) {
      const n = hash2(Math.round(x), Math.round(y));
      if (n < 0.42) continue;

      const isWet = sampleField(waterMask, x, y) === 1;
      if (isWet) {
        // Subtle Pop-Art halftone shimmer only in deeper ocean
        const isRiver = sampleField(riverBlendArr, x, y) > 0.5;
        const dShore = sampleField(distIntoWater, x, y) / sub;
        if (!isRiver && dShore > 2.2 && n > 0.62) {
          ctx.fillStyle = 'rgba(2, 62, 108, 0.10)';
          ctx.beginPath();
          ctx.arc(x, y, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        continue;
      }

      const sandVal = sampleField(sandRaw, x, y);
      const riverVal = sampleField(riverBlendArr, x, y);
      const dLand = sampleField(distIntoLand, x, y) / sub;

      if (sandVal > 0.55) {
        // Warm golden halftone stipple on dry & damp Algarve sand
        ctx.fillStyle = dLand < 0.55 ? 'rgba(138, 96, 36, 0.14)' : 'rgba(176, 128, 48, 0.12)';
        ctx.beginPath();
        ctx.arc(x, y, 1.45 + (n - 0.42) * 1.1, 0, Math.PI * 2);
        ctx.fill();
      } else if (riverVal > 0.3 && dLand < 0.42) {
        // Tiny sandstone riverbank pebbles (flat texture!)
        if (n > 0.56) {
          ctx.fillStyle = n > 0.78 ? 'rgba(245, 238, 220, 0.45)' : 'rgba(116, 106, 86, 0.35)';
          ctx.beginPath();
          ctx.ellipse(x, y, 2.2 + n * 1.5, 1.5 + n * 0.9, n * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Soft lush Bavarian meadow halftone dot
        ctx.fillStyle = n > 0.72 ? 'rgba(202, 236, 146, 0.13)' : 'rgba(34, 78, 28, 0.10)';
        ctx.beginPath();
        ctx.arc(x, y, 1.5 + (n - 0.42) * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();

  // Subtle wind-swept flat sand ripples on dry Algarve beach
  ctx.save();
  ctx.strokeStyle = 'rgba(196, 152, 72, 0.18)';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  for (let i = 0; i < 110; i++) {
    const sx = hash2(i, 911) * width;
    const sy = hash2(i, 922) * height;
    const isWet = sampleField(waterMask, sx, sy) === 1;
    const sandVal = sampleField(sandRaw, sx, sy);
    const dLand = sampleField(distIntoLand, sx, sy) / sub;
    if (isWet || sandVal < 0.65 || dLand < 0.5) continue;

    const len = 18 + hash2(i, 933) * 26;
    ctx.beginPath();
    ctx.moveTo(sx - len * 0.5, sy);
    ctx.quadraticCurveTo(sx, sy - 3, sx + len * 0.5, sy + 1);
    ctx.stroke();
  }
  ctx.restore();

  // Subtle flat Isar River thin ink shoreline contour where water meets bank
  ctx.save();
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (grid[y][x] === '^') {
        // Subtle hill contour ring lines (strictly flat topographic art detail)
        const cx = (x + 0.5) * tilePx;
        const cy = (y + 0.5) * tilePx;
        ctx.strokeStyle = 'rgba(54, 108, 44, 0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx + (hash2(x, y) - 0.5) * 14, cy + (hash2(y, x) - 0.5) * 10, 26, 15, -0.3, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

// --- Plaza / Building Courtyard Pads ---

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawBuildingPlazas(ctx, grid, cols, rows, tilePx, buildings) {
  if (!Array.isArray(buildings) || buildings.length === 0) return;

  ctx.save();
  for (const b of buildings) {
    if (!b) continue;
    const tx = b.tileX ?? b.x;
    const ty = b.tileY ?? b.y;
    if (typeof tx !== 'number' || typeof ty !== 'number') continue;
    if (tx < 0 || ty < 0 || tx >= cols || ty >= rows) continue;

    const ch = grid[ty][tx];
    if (isWaterTile(ch)) continue;

    const tw = Math.max(1, Math.round(b.tilesW ?? b.w ?? 1));
    const th = Math.max(1, Math.round(b.tilesH ?? b.h ?? 1));
    const pad = 4;
    const x = tx * tilePx + pad;
    const y = ty * tilePx + pad;
    const w = tw * tilePx - pad * 2;
    const h = th * tilePx - pad * 2;
    const radius = 8;

    const onSand = ch === ',';

    // Subtle soft ambient-occlusion shadow under plaza border
    drawRoundedRectPath(ctx, x - 3, y - 2, w + 6, h + 7, radius + 3);
    ctx.fillStyle = 'rgba(9, 13, 22, 0.14)';
    ctx.fill();

    // Small walkway aprons reaching toward neighboring roads so plazas connect smoothly
    const cx = (tx + tw * 0.5) * tilePx;
    const cy = (ty + th * 0.5) * tilePx;
    const dirs = [
      { dx: 0, dy: -1 },
      { dx: 0, dy: 1 },
      { dx: -1, dy: 0 },
      { dx: 1, dy: 0 },
    ];
    for (const d of dirs) {
      const nx = tx + d.dx;
      const ny = ty + d.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!isLandRoad(grid[ny][nx])) continue;
      ctx.fillStyle = INK_COLOR;
      if (d.dx === 0) {
        const wy = d.dy < 0 ? ty * tilePx - 6 : (ty + th) * tilePx - 6;
        ctx.fillRect(cx - 17, wy, 34, 12);
        ctx.fillStyle = onSand ? PALETTE.plazaSand : PALETTE.plazaBase;
        ctx.fillRect(cx - 14.5, wy, 29, 12);
      } else {
        const wx = d.dx < 0 ? tx * tilePx - 6 : (tx + tw) * tilePx - 6;
        ctx.fillRect(wx, cy - 17, 12, 34);
        ctx.fillStyle = onSand ? PALETTE.plazaSand : PALETTE.plazaBase;
        ctx.fillRect(wx, cy - 14.5, 12, 29);
      }
    }

    // Main warm courtyard cobblestone / sidewalk pad
    drawRoundedRectPath(ctx, x, y, w, h, radius);
    ctx.fillStyle = onSand ? PALETTE.plazaSand : PALETTE.plazaBase;
    ctx.fill();

    // Clipped subtle running-bond cobblestone / flagstone pattern
    ctx.save();
    drawRoundedRectPath(ctx, x, y, w, h, radius);
    ctx.clip();

    const stoneW = 12;
    const stoneH = 9;
    let rIdx = 0;
    for (let sy = y; sy < y + h; sy += stoneH) {
      const off = (rIdx % 2) * (stoneW * 0.5);
      for (let sx = x - stoneW; sx < x + w + stoneW; sx += stoneW) {
        const n = hash2(Math.round(sx) + tx * 7, Math.round(sy) + ty * 13);
        if (n > 0.68) {
          ctx.fillStyle = onSand ? 'rgba(255, 248, 225, 0.25)' : 'rgba(255, 252, 244, 0.18)';
          ctx.fillRect(sx + off + 0.5, sy + 0.5, stoneW - 1, stoneH - 1);
        } else if (n < 0.28) {
          ctx.fillStyle = onSand ? 'rgba(148, 124, 78, 0.12)' : 'rgba(72, 68, 60, 0.11)';
          ctx.fillRect(sx + off + 0.5, sy + 0.5, stoneW - 1, stoneH - 1);
        }
      }
      rIdx++;
    }

    // Crisp subtle mortar lines
    ctx.strokeStyle = PALETTE.plazaMortar;
    ctx.lineWidth = 1;
    rIdx = 0;
    for (let sy = y + stoneH; sy < y + h; sy += stoneH) {
      ctx.beginPath();
      ctx.moveTo(x, sy);
      ctx.lineTo(x + w, sy);
      ctx.stroke();
      const off = (rIdx % 2) * (stoneW * 0.5);
      for (let sx = x - stoneW + off; sx < x + w + stoneW; sx += stoneW) {
        ctx.beginPath();
        ctx.moveTo(sx, sy - stoneH);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }
      rIdx++;
    }

    // Subtle inset courtyard framing ring
    drawRoundedRectPath(ctx, x + 5, y + 5, w - 10, h - 10, Math.max(3, radius - 3));
    ctx.strokeStyle = PALETTE.plazaLight;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Crisp Neo-Retro dark-ink border
    drawRoundedRectPath(ctx, x, y, w, h, radius);
    ctx.strokeStyle = INK_COLOR;
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }
  ctx.restore();
}

// --- Roads, Sidewalks, Crosswalks, Highways & Bridges ---

function getTileRoadInfo(grid, cols, rows, x, y) {
  const ch = grid[y][x];
  const n = y > 0 && isRoadLike(grid[y - 1][x]);
  const s = y < rows - 1 && isRoadLike(grid[y + 1][x]);
  const w = x > 0 && isRoadLike(grid[y][x - 1]);
  const e = x < cols - 1 && isRoadLike(grid[y][x + 1]);
  const count = (n ? 1 : 0) + (s ? 1 : 0) + (w ? 1 : 0) + (e ? 1 : 0);

  const neighborHwy =
    (n && isHighwayLike(grid[y - 1][x])) ||
    (s && isHighwayLike(grid[y + 1][x])) ||
    (w && isHighwayLike(grid[y][x - 1])) ||
    (e && isHighwayLike(grid[y][x + 1]));

  const isHwy = ch === 'H' || (ch === '=' && neighborHwy);
  const asphaltW = isHwy ? 46 : 40;
  const curbW = asphaltW + 4.5;
  const sidewalkW = isHwy ? 62 : 58;
  const outerInkW = sidewalkW + 4.8;
  const shadowW = outerInkW + 7;

  return { ch, n, s, e, w, count, isHwy, neighborHwy, asphaltW, curbW, sidewalkW, outerInkW, shadowW };
}

function createAsphaltGrainPattern(ctx, baseHex, grainAlpha = 0.08) {
  const p = document.createElement('canvas');
  p.width = 64;
  p.height = 64;
  const pctx = p.getContext('2d');
  pctx.fillStyle = baseHex;
  pctx.fillRect(0, 0, 64, 64);

  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const v = hash2(x * 3 + 7, y * 5 + 13);
      if (v > 0.62) {
        pctx.fillStyle = `rgba(226, 232, 240, ${grainAlpha})`;
        pctx.fillRect(x, y, 2, 2);
      } else if (v < 0.34) {
        pctx.fillStyle = `rgba(9, 13, 22, ${grainAlpha * 1.45})`;
        pctx.fillRect(x, y, 2, 2);
      }
    }
  }
  return ctx.createPattern(p, 'repeat') || baseHex;
}

function drawRoadNetworkPass(ctx, grid, cols, rows, tilePx, infos, styleFn) {
  const half = tilePx * 0.5;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const info = infos[y * cols + x];
      if (!info || !isLandRoad(info.ch)) continue;

      const { width, fill } = styleFn(info);
      const cx = (x + 0.5) * tilePx;
      const cy = (y + 0.5) * tilePx;
      const hw = width * 0.5;

      ctx.strokeStyle = fill;
      ctx.fillStyle = fill;
      ctx.lineWidth = width;

      // Central hub (subtle rounded corners when turning, sharp square on straight/intersections)
      const isCorner = info.count === 2 && !(info.n && info.s) && !(info.e && info.w);
      if (isCorner || info.count <= 1) {
        drawRoundedRectPath(ctx, cx - hw, cy - hw, width, width, Math.min(8, width * 0.2));
        ctx.fill();
      } else {
        ctx.fillRect(cx - hw, cy - hw, width, width);
      }

      // Outgoing arms straight to tile edges (seamless join with neighbors including bridges!)
      if (info.n) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, cy - half - 0.5);
        ctx.stroke();
      }
      if (info.s) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, cy + half + 0.5);
        ctx.stroke();
      }
      if (info.w) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx - half - 0.5, cy);
        ctx.stroke();
      }
      if (info.e) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + half + 0.5, cy);
        ctx.stroke();
      }
    }
  }
}

function drawRoadsAndSidewalks(ctx, grid, cols, rows, tilePx, infos) {
  const half = tilePx * 0.5;

  // 1. Subtle darker shaded ambient-occlusion strip right beside road curbs
  drawRoadNetworkPass(ctx, grid, cols, rows, tilePx, infos, (i) => ({
    width: i.shadowW,
    fill: 'rgba(18, 32, 16, 0.20)',
  }));

  // 2. Crisp dark-ink outer sidewalk border
  drawRoadNetworkPass(ctx, grid, cols, rows, tilePx, infos, (i) => ({
    width: i.outerInkW,
    fill: INK_COLOR,
  }));

  // 3. Warm cream/stone sidewalks framing every road edge
  drawRoadNetworkPass(ctx, grid, cols, rows, tilePx, infos, (i) => ({
    width: i.sidewalkW,
    fill: PALETTE.sidewalk,
  }));

  // 3b. Subtle sidewalk paving joint lines perpendicular to every arm
  ctx.save();
  ctx.strokeStyle = PALETTE.sidewalkJoint;
  ctx.lineWidth = 1.4;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const info = infos[y * cols + x];
      if (!info || !isLandRoad(info.ch)) continue;
      const cx = (x + 0.5) * tilePx;
      const cy = (y + 0.5) * tilePx;
      const swHalf = info.sidewalkW * 0.5;

      const drawTickV = (px) => {
        ctx.beginPath();
        ctx.moveTo(px, cy - swHalf);
        ctx.lineTo(px, cy + swHalf);
        ctx.stroke();
      };
      const drawTickH = (py) => {
        ctx.beginPath();
        ctx.moveTo(cx - swHalf, py);
        ctx.lineTo(cx + swHalf, py);
        ctx.stroke();
      };

      if (info.n) {
        drawTickH(cy - 20);
        drawTickH(cy - 34);
      }
      if (info.s) {
        drawTickH(cy + 20);
        drawTickH(cy + 34);
      }
      if (info.w) {
        drawTickV(cx - 20);
        drawTickV(cx - 34);
      }
      if (info.e) {
        drawTickV(cx + 20);
        drawTickV(cx + 34);
      }
    }
  }
  ctx.restore();

  // 4. Inner curb dark-ink edge
  drawRoadNetworkPass(ctx, grid, cols, rows, tilePx, infos, (i) => ({
    width: i.curbW,
    fill: INK_COLOR,
  }));

  // 5. Rich dark-slate asphalt with subtle aggregate grain
  const roadPattern = createAsphaltGrainPattern(ctx, PALETTE.asphaltRoad, 0.085);
  const hwyPattern = createAsphaltGrainPattern(ctx, PALETTE.asphaltHighway, 0.09);

  drawRoadNetworkPass(ctx, grid, cols, rows, tilePx, infos, (i) => ({
    width: i.asphaltW,
    fill: i.isHwy ? hwyPattern : roadPattern,
  }));

  // 5b. Subtle granite paved accent square under 'U' connector tiles (flat stone plaza hub, zero icons!)
  ctx.save();
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (grid[y][x] !== 'U') continue;
      const cx = (x + 0.5) * tilePx;
      const cy = (y + 0.5) * tilePx;
      ctx.fillStyle = 'rgba(214, 211, 201, 0.14)';
      drawRoundedRectPath(ctx, cx - 16, cy - 16, 32, 32, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
  ctx.restore();

  // 6. Subtle lane markings & edge shoulders
  ctx.save();
  ctx.lineCap = 'butt';
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const info = infos[y * cols + x];
      if (!info || !isLandRoad(info.ch)) continue;

      const cx = (x + 0.5) * tilePx;
      const cy = (y + 0.5) * tilePx;
      const isIntersection = info.count >= 3;
      const hubStop = info.isHwy ? 24 : 21;
      const startOff = isIntersection ? hubStop + 9.5 : 0;

      const drawEdgeLines = (dx, dy, len) => {
        if (!info.isHwy || len < 6) return;
        const shoulder = info.asphaltW * 0.5 - 3.6;
        ctx.strokeStyle = 'rgba(244, 246, 249, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([]);
        for (const side of [-1, 1]) {
          const px = -dy * shoulder * side;
          const py = dx * shoulder * side;
          ctx.beginPath();
          ctx.moveTo(cx + dx * startOff + px, cy + dy * startOff + py);
          ctx.lineTo(cx + dx * half + px, cy + dy * half + py);
          ctx.stroke();
        }
      };

      const drawCenterMark = (dx, dy) => {
        const len = half - startOff;
        if (len < 3) return;
        drawEdgeLines(dx, dy, len);

        if (info.isHwy) {
          // Double amber-gold divider on highways!
          ctx.strokeStyle = PALETTE.laneAmber;
          ctx.lineWidth = 2.0;
          ctx.setLineDash([]);
          for (const side of [-1, 1]) {
            const ox = -dy * 2.4 * side;
            const oy = dx * 2.4 * side;
            ctx.beginPath();
            ctx.moveTo(cx + dx * startOff + ox, cy + dy * startOff + oy);
            ctx.lineTo(cx + dx * (half + 0.5) + ox, cy + dy * (half + 0.5) + oy);
            ctx.stroke();
          }
        } else {
          // Crisp white dashed centerline dividers on regular streets
          ctx.strokeStyle = PALETTE.laneWhite;
          ctx.lineWidth = 2.4;
          ctx.setLineDash([10, 9]);
          ctx.lineDashOffset = isIntersection ? 2 : 0;
          ctx.beginPath();
          ctx.moveTo(cx + dx * startOff, cy + dy * startOff);
          ctx.lineTo(cx + dx * half, cy + dy * half);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      };

      // Avoid double-drawing centerline over corner hubs; straight or intersection arms look crisp.
      const isCorner = info.count === 2 && !(info.n && info.s) && !(info.e && info.w);
      if (isCorner) {
        // Draw smooth curved corner centerline for clean road flow
        const sx = info.w ? -1 : 1;
        const sy = info.n ? -1 : 1;
        const drawCurve = (radiusOffset, color, lineW, dash) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = lineW;
          ctx.setLineDash(dash);
          ctx.beginPath();
          ctx.moveTo(cx + sx * half, cy);
          ctx.quadraticCurveTo(cx + radiusOffset * 0, cy + radiusOffset * 0, cx, cy + sy * half);
          ctx.stroke();
          ctx.setLineDash([]);
        };
        if (info.isHwy) {
          drawCurve(0, PALETTE.laneAmber, 5.8, []);
          drawCurve(0, PALETTE.asphaltHighway, 1.8, []);
        } else {
          drawCurve(0, PALETTE.laneWhite, 2.4, [10, 8]);
        }
      } else {
        if (info.n) drawCenterMark(0, -1);
        if (info.s) drawCenterMark(0, 1);
        if (info.w) drawCenterMark(-1, 0);
        if (info.e) drawCenterMark(1, 0);
      }

      // 7. Automatic Zebra Crosswalks at intersections (>= 3 road neighbors)
      if (isIntersection) {
        const stripeStart = hubStop + 1;
        const stripeLen = 8.2;
        const span = info.asphaltW - 6;
        const drawCrosswalk = (dx, dy, neighborChar) => {
          if (neighborChar === '=') return; // keep bridge approaches crisp without cramped overlap
          const perpX = -dy;
          const perpY = dx;
          const stripeW = 3.6;
          const gap = 3.8;
          const pitch = stripeW + gap;
          const count = Math.floor((span + gap) / pitch);
          const totalW = count * stripeW + (count - 1) * gap;
          const startS = -totalW * 0.5 + stripeW * 0.5;

          ctx.fillStyle = PALETTE.laneWhite;
          for (let s = 0; s < count; s++) {
            const offset = startS + s * pitch;
            ctx.save();
            ctx.translate(cx + dx * (stripeStart + stripeLen * 0.5) + perpX * offset, cy + dy * (stripeStart + stripeLen * 0.5) + perpY * offset);
            if (dx !== 0) {
              ctx.fillRect(-stripeLen * 0.5, -stripeW * 0.5, stripeLen, stripeW);
            } else {
              ctx.fillRect(-stripeW * 0.5, -stripeLen * 0.5, stripeW, stripeLen);
            }
            ctx.restore();
          }

          // Subtle crisp stop bar just outside crosswalk
          ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
          ctx.lineWidth = 2.0;
          const barDist = stripeStart + stripeLen + 2.2;
          if (barDist < half) {
            ctx.beginPath();
            ctx.moveTo(cx + dx * barDist - perpX * (span * 0.5), cy + dy * barDist - perpY * (span * 0.5));
            ctx.lineTo(cx + dx * barDist + perpX * (span * 0.5), cy + dy * barDist + perpY * (span * 0.5));
            ctx.stroke();
          }
        };

        if (info.n) drawCrosswalk(0, -1, grid[y - 1][x]);
        if (info.s) drawCrosswalk(0, 1, grid[y + 1][x]);
        if (info.w) drawCrosswalk(-1, 0, grid[y][x - 1]);
        if (info.e) drawCrosswalk(1, 0, grid[y][x + 1]);
      }
    }
  }
  ctx.restore();
}

// --- Stone / Concrete Bridges Over Water ('=') ---

function drawBridges(ctx, grid, cols, rows, tilePx, infos) {
  const half = tilePx * 0.5;
  const deckPattern = createAsphaltGrainPattern(ctx, PALETTE.asphaltBridge, 0.065);
  const deckHwyPattern = createAsphaltGrainPattern(ctx, PALETTE.asphaltBridgeHwy, 0.075);

  const bridgeTiles = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (grid[y][x] === '=') {
        bridgeTiles.push({ x, y, info: infos[y * cols + x] });
      }
    }
  }
  if (!bridgeTiles.length) return;

  // Determine orientation for each bridge tile
  const orient = (info) => (info.e || info.w) && !(info.n && info.s) ? 'h' : 'v';

  // Pass 1: Soft directional shadow cast onto water beneath the bridge
  ctx.save();
  for (const { x, y, info } of bridgeTiles) {
    const cx = (x + 0.5) * tilePx;
    const cy = (y + 0.5) * tilePx;
    const deckW = info.outerInkW;
    ctx.fillStyle = 'rgba(6, 32, 46, 0.34)';
    if (orient(info) === 'h') {
      ctx.fillRect(cx - half - 1, cy - deckW * 0.5 + 8, tilePx + 2, deckW + 2);
    } else {
      ctx.fillRect(cx - deckW * 0.5 + 8, cy - half - 1, deckW + 2, tilePx + 2);
    }
  }
  ctx.restore();

  // Pass 2: Outer dark-ink border & stone/concrete parapet walls
  for (const { x, y, info } of bridgeTiles) {
    const cx = (x + 0.5) * tilePx;
    const cy = (y + 0.5) * tilePx;
    const o = orient(info);
    const outerW = info.outerInkW;
    const parapetW = info.sidewalkW;

    ctx.fillStyle = INK_COLOR;
    if (o === 'h') {
      ctx.fillRect(cx - half - 0.5, cy - outerW * 0.5, tilePx + 1, outerW);
      ctx.fillStyle = PALETTE.bridgeParapet;
      ctx.fillRect(cx - half - 0.5, cy - parapetW * 0.5, tilePx + 1, parapetW);
      // Slight bottom bevel shadow on concrete parapet
      ctx.fillStyle = PALETTE.bridgeParapetShade;
      ctx.fillRect(cx - half - 0.5, cy + parapetW * 0.5 - 3.5, tilePx + 1, 3.5);
    } else {
      ctx.fillRect(cx - outerW * 0.5, cy - half - 0.5, outerW, tilePx + 1);
      ctx.fillStyle = PALETTE.bridgeParapet;
      ctx.fillRect(cx - parapetW * 0.5, cy - half - 0.5, parapetW, tilePx + 1);
      ctx.fillStyle = PALETTE.bridgeParapetShade;
      ctx.fillRect(cx + parapetW * 0.5 - 3.5, cy - half - 0.5, 3.5, tilePx + 1);
    }
  }

  // Pass 3: Concrete/asphalt deck + expansion joints + parapet pillar caps
  ctx.save();
  for (const { x, y, info } of bridgeTiles) {
    const cx = (x + 0.5) * tilePx;
    const cy = (y + 0.5) * tilePx;
    const o = orient(info);
    const curbW = info.curbW;
    const deckW = info.asphaltW;
    const parapetW = info.sidewalkW;
    const fill = info.isHwy ? deckHwyPattern : deckPattern;

    if (o === 'h') {
      ctx.fillStyle = INK_COLOR;
      ctx.fillRect(cx - half - 0.5, cy - curbW * 0.5, tilePx + 1, curbW);
      ctx.fillStyle = fill;
      ctx.fillRect(cx - half - 0.5, cy - deckW * 0.5, tilePx + 1, deckW);

      // Subtle concrete deck slab sheen & expansion joints
      ctx.strokeStyle = 'rgba(20, 24, 32, 0.42)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(cx - half, cy - deckW * 0.5);
      ctx.lineTo(cx - half, cy + deckW * 0.5);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(226, 232, 240, 0.16)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - deckW * 0.5);
      ctx.lineTo(cx, cy + deckW * 0.5);
      ctx.stroke();

      // Stone parapet post caps along north/south rails
      for (const side of [-1, 1]) {
        const py = cy + side * (parapetW * 0.5 - 3.2);
        for (const ox of [-23, 0, 23]) {
          ctx.fillStyle = INK_COLOR;
          ctx.fillRect(cx + ox - 3.5, py - 3.2, 7, 6.4);
          ctx.fillStyle = '#e5e0d4';
          ctx.fillRect(cx + ox - 2.3, py - 2.1, 4.6, 4.2);
        }
      }

      // Bridge lane markings
      if (info.isHwy) {
        ctx.strokeStyle = 'rgba(244, 246, 249, 0.55)';
        ctx.lineWidth = 1.6;
        for (const side of [-1, 1]) {
          const sy = cy + side * (deckW * 0.5 - 3.6);
          ctx.beginPath();
          ctx.moveTo(cx - half, sy);
          ctx.lineTo(cx + half, sy);
          ctx.stroke();
        }
        ctx.strokeStyle = PALETTE.laneAmber;
        ctx.lineWidth = 2.0;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx - half - 0.5, cy + side * 2.4);
          ctx.lineTo(cx + half + 0.5, cy + side * 2.4);
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = PALETTE.laneWhite;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([10, 9]);
        ctx.beginPath();
        ctx.moveTo(cx - half, cy);
        ctx.lineTo(cx + half, cy);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else {
      ctx.fillStyle = INK_COLOR;
      ctx.fillRect(cx - curbW * 0.5, cy - half - 0.5, curbW, tilePx + 1);
      ctx.fillStyle = fill;
      ctx.fillRect(cx - deckW * 0.5, cy - half - 0.5, deckW, tilePx + 1);

      // Expansion joints
      ctx.strokeStyle = 'rgba(20, 24, 32, 0.42)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(cx - deckW * 0.5, cy - half);
      ctx.lineTo(cx + deckW * 0.5, cy - half);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(226, 232, 240, 0.16)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx - deckW * 0.5, cy);
      ctx.lineTo(cx + deckW * 0.5, cy);
      ctx.stroke();

      // Stone parapet post caps along west/east rails
      for (const side of [-1, 1]) {
        const px = cx + side * (parapetW * 0.5 - 3.2);
        for (const oy of [-23, 0, 23]) {
          ctx.fillStyle = INK_COLOR;
          ctx.fillRect(px - 3.2, cy + oy - 3.5, 6.4, 7);
          ctx.fillStyle = '#e5e0d4';
          ctx.fillRect(px - 2.1, cy + oy - 2.3, 4.2, 4.6);
        }
      }

      // Bridge lane markings
      if (info.isHwy) {
        ctx.strokeStyle = 'rgba(244, 246, 249, 0.55)';
        ctx.lineWidth = 1.6;
        for (const side of [-1, 1]) {
          const sx = cx + side * (deckW * 0.5 - 3.6);
          ctx.beginPath();
          ctx.moveTo(sx, cy - half);
          ctx.lineTo(sx, cy + half);
          ctx.stroke();
        }
        ctx.strokeStyle = PALETTE.laneAmber;
        ctx.lineWidth = 2.0;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx + side * 2.4, cy - half - 0.5);
          ctx.lineTo(cx + side * 2.4, cy + half + 0.5);
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = PALETTE.laneWhite;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([10, 9]);
        ctx.beginPath();
        ctx.moveTo(cx, cy - half);
        ctx.lineTo(cx, cy + half);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }
  ctx.restore();
}

// --- Airport Runway / Apron Tiles ('A') ---

function drawAirportRunways(ctx, grid, cols, rows, tilePx) {
  const runwayPattern = createAsphaltGrainPattern(ctx, PALETTE.asphaltRunway, 0.08);
  ctx.save();
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (grid[y][x] !== 'A') continue;

      const pad = 3;
      const rx = x * tilePx + pad;
      const ry = y * tilePx + pad;
      const rw = tilePx - pad * 2;
      const rh = tilePx - pad * 2;
      const cy = ry + rh * 0.5;

      // Soft outer shadow
      drawRoundedRectPath(ctx, rx - 2, ry - 1, rw + 4, rh + 5, 8);
      ctx.fillStyle = 'rgba(9, 13, 22, 0.22)';
      ctx.fill();

      // Dark asphalt apron
      drawRoundedRectPath(ctx, rx, ry, rw, rh, 6);
      ctx.fillStyle = runwayPattern;
      ctx.fill();
      ctx.strokeStyle = INK_COLOR;
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // Yellow taxiway border frame lines
      ctx.strokeStyle = PALETTE.runwayYellow;
      ctx.lineWidth = 2.2;
      drawRoundedRectPath(ctx, rx + 5.5, ry + 5.5, rw - 11, rh - 11, 3);
      ctx.stroke();

      // Crisp white runway threshold piano-key stripes at west & east edges
      ctx.fillStyle = PALETTE.laneWhite;
      for (const side of [0, 1]) {
        const sx = side === 0 ? rx + 10 : rx + rw - 18;
        for (let k = -2; k <= 2; k++) {
          ctx.fillRect(sx, cy + k * 9 - 2.1, 8, 4.2);
        }
      }

      // Dashed white centerline
      ctx.strokeStyle = PALETTE.laneWhite;
      ctx.lineWidth = 3.2;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(rx + 21, cy);
      ctx.lineTo(rx + rw - 21, cy);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  ctx.restore();
}

// --- Public Entrypoint ---

/**
 * Generates an offscreen HTML `<canvas>` (2660x1680 for 38x24 grid at 70px/tile)
 * containing only clean flat Neo-Retro Pop-Art terrain, water, sand, plazas, roads,
 * sidewalks, crosswalks, bridges, and runway aprons.
 *
 * @param {string[]} grid - 2D array of single-character ASCII map rows (e.g. FROZEN_MAP_GRID)
 * @param {object} [options] - Optional configuration
 * @param {number} [options.tilePx=70] - Pixels per map tile
 * @param {Array} [options.buildings] - Optional building descriptors ({ tileX, tileY, tilesW?, tilesH? }) for courtyard plaza pads
 * @param {HTMLCanvasElement} [options.canvas] - Optional pre-existing canvas to draw into
 * @returns {HTMLCanvasElement}
 */
export function buildClean3DGroundCanvas(grid, options = {}) {
  const safeGrid = Array.isArray(grid) && grid.length > 0 ? grid : [''];
  const rows = safeGrid.length;
  const cols = safeGrid[0].length || 38;
  const tilePx = Number(options.tilePx) > 0 ? Number(options.tilePx) : DEFAULT_TILE_PX;

  const canvas = options.canvas || document.createElement('canvas');
  canvas.width = cols * tilePx;
  canvas.height = rows * tilePx;
  const ctx = canvas.getContext('2d');

  // Layer 1: Seamless organic grass, hills, golden Algarve sand, Isar River & Atlantic Ocean
  renderSeamlessTerrain(ctx, safeGrid, cols, rows, tilePx);

  // Precompute road neighbor topology once
  const roadInfos = new Array(cols * rows);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (isRoadLike(safeGrid[y][x])) {
        roadInfos[y * cols + x] = getTileRoadInfo(safeGrid, cols, rows, x, y);
      }
    }
  }

  // Layer 2: Warm paved courtyard cobblestone / sidewalk pads under buildings
  drawBuildingPlazas(ctx, safeGrid, cols, rows, tilePx, options.buildings);

  // Layer 3: Asphalt roads, highways, cream sidewalks, paving joints & zebra crosswalks
  drawRoadsAndSidewalks(ctx, safeGrid, cols, rows, tilePx, roadInfos);

  // Layer 4: Stone/concrete bridges over Isar River & Atlantic Strait (with water shadow)
  drawBridges(ctx, safeGrid, cols, rows, tilePx, roadInfos);

  // Layer 5: Airport runway / apron pads
  drawAirportRunways(ctx, safeGrid, cols, rows, tilePx);

  return canvas;
}
