// Project Love Fighter – Shared Retro-Pop-Art Top-Down Apartment Renderer
// Faithfully modeled after Sendling's Razzia 2.4 aesthetic (src/features/razziaV2.js):
// warm wood-plank / herringbone parquet, glazed ceramic tiles, terrazzo/stone,
// crisp #1e1b24 dark plaster walls with bevels & baseboards, sunlit window shafts,
// framed geometric rugs/runners, grounded drop shadows, detailed top-down furniture,
// and auto-measured cream pill labels (zero text truncation).

export const ART_INK = '#090d16';
export const WALL_INK = '#1e1b24';

const patternCache = new Map();

// ---------------------------------------------------------------------------
// Core Drawing & Measurement Primitives
// ---------------------------------------------------------------------------

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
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

export function drawInkRect(ctx, x, y, w, h, r, fill, stroke = ART_INK, lw = 2.4) {
  roundRectPath(ctx, x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke && lw > 0) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

export function getHalftonePattern(ctx, color = 'rgba(9,13,22,0.1)', spacing = 12, radius = 1.4) {
  if (typeof document === 'undefined' || !ctx?.createPattern) return null;
  const key = `${color}|${spacing}|${radius}`;
  if (patternCache.has(key)) return patternCache.get(key);
  const off = document.createElement('canvas');
  off.width = spacing;
  off.height = spacing;
  const octx = off.getContext('2d');
  if (!octx) return null;
  octx.fillStyle = color;
  octx.beginPath();
  octx.arc(spacing * 0.25, spacing * 0.25, radius, 0, Math.PI * 2);
  octx.arc(spacing * 0.75, spacing * 0.75, radius, 0, Math.PI * 2);
  octx.fill();
  const pat = ctx.createPattern(off, 'repeat');
  patternCache.set(key, pat);
  return pat;
}

/**
 * Draw a crisp cream pill label whose width is accurately measured with ctx.measureText.
 * Scales font down only if needed to fit maxWidth; never slices or truncates text.
 */
export function drawFittedPillLabel(ctx, text, cx, cy, opts = {}) {
  const str = String(text ?? '');
  if (!str) return null;
  const {
    bg = 'rgba(248, 245, 236, 0.94)',
    color = ART_INK,
    borderColor = ART_INK,
    fontSize = 8.5,
    minFontSize = 6.5,
    fontWeight = 900,
    fontFamily = '"Space Grotesk", system-ui, sans-serif',
    padX = 6,
    height = 13.5,
    radius = 4.5,
    lineWidth = 1.5,
    maxWidth = null,
    clampBounds = null,
    shadow = false,
  } = opts;

  ctx.save();
  let chosenSize = fontSize;
  ctx.font = `${fontWeight} ${chosenSize}px ${fontFamily}`;
  let textW = ctx.measureText(str).width;

  if (maxWidth && maxWidth > padX * 2 + 8) {
    while (textW + padX * 2 > maxWidth && chosenSize > minFontSize) {
      chosenSize = Math.max(minFontSize, chosenSize - 0.5);
      ctx.font = `${fontWeight} ${chosenSize}px ${fontFamily}`;
      textW = ctx.measureText(str).width;
    }
  }

  const pillW = Math.ceil(textW + padX * 2);
  const pillH = Math.max(height, Math.ceil(chosenSize + 5));
  let px = cx - pillW / 2;
  let py = cy - pillH / 2;

  if (clampBounds) {
    const minX = clampBounds.minX ?? 4;
    const maxX = clampBounds.maxX ?? 816;
    const minY = clampBounds.minY ?? 4;
    const maxY = clampBounds.maxY ?? 466;
    px = clamp(px, minX, Math.max(minX, maxX - pillW));
    py = clamp(py, minY, Math.max(minY, maxY - pillH));
  }

  if (shadow) {
    ctx.fillStyle = 'rgba(9, 13, 22, 0.28)';
    roundRectPath(ctx, px + 1.5, py + 2, pillW, pillH, radius);
    ctx.fill();
  }

  drawInkRect(ctx, px, py, pillW, pillH, radius, bg, borderColor, lineWidth);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, px + pillW / 2, py + pillH / 2 + 0.5);
  ctx.restore();

  return { x: px, y: py, w: pillW, h: pillH, fontSize: chosenSize };
}

// ---------------------------------------------------------------------------
// Ambient Backdrop, Floor Textures, Rugs & Lighting
// ---------------------------------------------------------------------------

export function drawBlueprintBackdrop(ctx, w, h, bgColor = '#1b2435', gridColor = 'rgba(148, 163, 184, 0.08)') {
  ctx.save();
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 1;
  for (let gx = 0; gx < w; gx += 32) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h);
    ctx.stroke();
  }
  for (let gy = 0; gy < h; gy += 32) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(w, gy);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawWoodParquet(ctx, x, y, w, h, opts = {}) {
  const {
    baseColor = '#dfb17e',
    lineColor = 'rgba(92, 52, 24, 0.22)',
    plankH = 16,
    plankW = 64,
    herringbone = false,
  } = typeof opts === 'string' ? { baseColor: opts } : opts;

  ctx.save();
  ctx.fillStyle = baseColor;
  ctx.fillRect(x, y, w, h);
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  if (herringbone) {
    const step = 18;
    const len = 34;
    for (let gy = y - len; gy < y + h + len; gy += step) {
      for (let gx = x - len; gx < x + w + len; gx += step) {
        const odd = (Math.floor((gx - x) / step) + Math.floor((gy - y) / step)) % 2 === 0;
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(odd ? Math.PI / 4 : -Math.PI / 4);
        ctx.fillStyle = odd ? 'rgba(255, 248, 232, 0.08)' : 'rgba(92, 52, 24, 0.06)';
        ctx.fillRect(0, 0, len, step * 0.65);
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 1;
        ctx.strokeRect(0, 0, len, step * 0.65);
        ctx.restore();
      }
    }
  } else {
    let row = 0;
    for (let py = y; py < y + h; py += plankH, row++) {
      // Subtle alternating plank warmth
      ctx.fillStyle = row % 3 === 0 ? 'rgba(255,248,232,0.09)' : row % 2 === 0 ? 'rgba(92,52,24,0.05)' : 'rgba(0,0,0,0)';
      ctx.fillRect(x, py, w, plankH);

      // Subtle wood grain lines
      ctx.strokeStyle = 'rgba(92, 52, 24, 0.07)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x, py + plankH * 0.36);
      ctx.lineTo(x + w, py + plankH * 0.36);
      ctx.moveTo(x, py + plankH * 0.72);
      ctx.lineTo(x + w, py + plankH * 0.72);
      ctx.stroke();

      // Horizontal seam
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x, py);
      ctx.lineTo(x + w, py);
      ctx.stroke();

      // Staggered vertical plank joints
      const offset = (row % 2 === 0 ? 0 : Math.floor(plankW * 0.5)) + ((row * 17) % 14);
      for (let px = x + offset; px < x + w; px += plankW) {
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, py + plankH);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

export function drawCeramicTiles(ctx, x, y, w, h, opts = {}) {
  const {
    tileSize = 18,
    c1 = '#dbeafe',
    c2 = '#bfdbfe',
    groutColor = 'rgba(15, 23, 42, 0.16)',
  } = opts;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (let ty = y; ty < y + h; ty += tileSize) {
    for (let tx = x; tx < x + w; tx += tileSize) {
      const even = (Math.floor((tx - x) / tileSize) + Math.floor((ty - y) / tileSize)) % 2;
      ctx.fillStyle = even === 0 ? c1 : c2;
      ctx.fillRect(tx, ty, tileSize, tileSize);
      // Glazed top-left corner sheen
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(tx + 1, ty + 1, tileSize - 4, 2);
      ctx.strokeStyle = groutColor;
      ctx.lineWidth = 1;
      ctx.strokeRect(tx, ty, tileSize, tileSize);
    }
  }
  ctx.restore();
}

export function drawStoneFloor(ctx, x, y, w, h, opts = {}) {
  const {
    baseColor = '#d8d2c7',
    slabW = 36,
    slabH = 36,
    speckle = true,
  } = typeof opts === 'string' ? { baseColor: opts } : opts;

  ctx.save();
  ctx.fillStyle = baseColor;
  ctx.fillRect(x, y, w, h);
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // Slab joints
  ctx.strokeStyle = 'rgba(30, 27, 36, 0.12)';
  ctx.lineWidth = 1;
  for (let sy = y; sy < y + h; sy += slabH) {
    const off = (Math.floor((sy - y) / slabH) % 2) * Math.floor(slabW * 0.5);
    ctx.beginPath();
    ctx.moveTo(x, sy);
    ctx.lineTo(x + w, sy);
    ctx.stroke();
    for (let sx = x + off; sx < x + w; sx += slabW) {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx, sy + slabH);
      ctx.stroke();
    }
  }

  // Terrazzo / concrete mineral speckles
  if (speckle) {
    const patDark = getHalftonePattern(ctx, 'rgba(30, 27, 36, 0.08)', 14, 1.3);
    if (patDark) {
      ctx.fillStyle = patDark;
      ctx.fillRect(x, y, w, h);
    }
    const patLight = getHalftonePattern(ctx, 'rgba(255, 252, 240, 0.16)', 19, 1.2);
    if (patLight) {
      ctx.fillStyle = patLight;
      ctx.fillRect(x + 4, y + 3, w, h);
    }
  }
  ctx.restore();
}

export function drawRug(ctx, rug, opts = {}) {
  if (!rug) return;
  const { x, y, w, h } = rug;
  const outer = rug.color || '#9f1239';
  const border = rug.border || '#fbbf24';
  const inner = rug.innerColor || (outer === '#9f1239' || outer === '#be123c' || outer === '#7f1d1d' || outer === '#991b1b' ? '#1e3a5f' : 'rgba(9,13,22,0.18)');
  const vertical = h > w * 1.35;

  ctx.save();
  // Soft grounded carpet edge shadow
  ctx.fillStyle = 'rgba(9, 13, 22, 0.16)';
  roundRectPath(ctx, x + 2, y + 2, w, h, 5);
  ctx.fill();

  // Woven outer rug base
  drawInkRect(ctx, x, y, w, h, 5, outer, ART_INK, 2.2);

  // Subtle woven halftone grain
  const pat = getHalftonePattern(ctx, 'rgba(255, 255, 255, 0.09)', 10, 1.2);
  if (pat) {
    ctx.save();
    roundRectPath(ctx, x + 2, y + 2, w - 4, h - 4, 4);
    ctx.clip();
    ctx.fillStyle = pat;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  // Gold / accent inner border
  const inset = Math.min(8, Math.floor(Math.min(w, h) * 0.1));
  if (w > inset * 3 && h > inset * 3) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + inset, y + inset, w - inset * 2, h - inset * 2);

    ctx.fillStyle = inner;
    ctx.fillRect(x + inset + 6, y + inset + 6, Math.max(0, w - (inset + 6) * 2), Math.max(0, h - (inset + 6) * 2));

    // Geometric diamond medallions along main axis
    const cx = x + w / 2;
    const cy = y + h / 2;
    const span = vertical ? h : w;
    const dCount = span >= 165 ? 3 : span >= 100 ? 2 : 1;
    const dRad = clamp(Math.min(w, h) * 0.15, 8, 16);
    for (let i = 0; i < dCount; i++) {
      const frac = dCount === 1 ? 0.5 : (i + 1) / (dCount + 1);
      const dx = vertical ? cx : x + inset + 12 + (w - (inset + 12) * 2) * frac;
      const dy = vertical ? y + inset + 12 + (h - (inset + 12) * 2) * frac : cy;
      ctx.fillStyle = outer;
      ctx.beginPath();
      ctx.moveTo(dx, dy - dRad);
      ctx.lineTo(dx + dRad * 0.9, dy);
      ctx.lineTo(dx, dy + dRad);
      ctx.lineTo(dx - dRad * 0.9, dy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
  }

  // Woven cream fringe tassels on short ends
  if (opts.fringes !== false) {
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 1.7;
    if (vertical) {
      for (let fx = x + 8; fx <= x + w - 8; fx += 9) {
        ctx.beginPath();
        ctx.moveTo(fx, y);
        ctx.lineTo(fx, y - 5);
        ctx.moveTo(fx, y + h);
        ctx.lineTo(fx, y + h + 5);
        ctx.stroke();
      }
    } else {
      for (let fy = y + 8; fy <= y + h - 8; fy += 9) {
        ctx.beginPath();
        ctx.moveTo(x, fy);
        ctx.lineTo(x - 5, fy);
        ctx.moveTo(x + w, fy);
        ctx.lineTo(x + w + 5, fy);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

export function drawDoorwayMat(ctx, x, y, w, h, vertical = false) {
  ctx.save();
  ctx.fillStyle = 'rgba(9, 13, 22, 0.2)';
  roundRectPath(ctx, x + 2, y + 2, w, h, 3);
  ctx.fill();
  drawInkRect(ctx, x, y, w, h, 3, '#a47148', ART_INK, 1.8);
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.2;
  if (vertical) {
    for (let ly = y + 6; ly < y + h - 4; ly += 6) {
      ctx.beginPath();
      ctx.moveTo(x + 4, ly);
      ctx.lineTo(x + w - 4, ly);
      ctx.stroke();
    }
  } else {
    for (let lx = x + 6; lx < x + w - 4; lx += 6) {
      ctx.beginPath();
      ctx.moveTo(lx, y + 4);
      ctx.lineTo(lx, y + h - 4);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawLampPool(ctx, x, y, radius = 58, color = 'rgba(254, 240, 138, 0.28)') {
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 4, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function resolveRoomPalette(room) {
  const lbl = String(room.label || '').toUpperCase();
  if (/BAD|WC|BATH/.test(lbl)) {
    return { kind: 'tile', c1: '#dbeafe', c2: '#bfdbfe', tileSize: 18 };
  }
  if (/POOL|DACHTERRASSE/.test(lbl)) {
    return { kind: 'tile', c1: '#cffafe', c2: '#bae6fd', tileSize: 20 };
  }
  if (/KÜCHE|SPEISE|BAR|COCKTAIL/.test(lbl)) {
    return { kind: 'tile', c1: '#fef9e7', c2: '#f3e5c2', tileSize: 20 };
  }
  if (/BALKON|VERANDA/.test(lbl)) {
    return { kind: 'parquet', baseColor: '#b57b4a', lineColor: 'rgba(54, 28, 10, 0.30)', plankH: 14, plankW: 52 };
  }
  if (/BÜRO|BIBLIOTHEK|ATELIER|OFFICE/.test(lbl)) {
    return { kind: 'parquet', baseColor: '#cfa06e', lineColor: 'rgba(72, 42, 20, 0.24)', herringbone: true };
  }
  if (/SCHLAF|SUITE|ANKLEIDE/.test(lbl)) {
    return { kind: 'parquet', baseColor: '#d9b086', lineColor: 'rgba(84, 48, 22, 0.21)', plankH: 16, plankW: 66 };
  }
  if (/FLUR|HALL|FOYER|KELLER|WERKSTATT|WINTERGARTEN|GALERIE/.test(lbl) && room.style !== 'parquet') {
    return { kind: 'stone', baseColor: room.floor || '#d8d2c7' };
  }
  if (room.style === 'tile') {
    return { kind: 'tile', c1: room.floor || '#e8eef5', c2: '#dde5ef', tileSize: 20 };
  }
  if (room.style === 'terrazzo' || room.style === 'stone') {
    return { kind: 'stone', baseColor: room.floor || '#dcd4c8' };
  }
  return { kind: 'parquet', baseColor: '#dfb17e', lineColor: 'rgba(92, 52, 24, 0.22)', plankH: 16, plankW: 64 };
}

export function drawApartmentFloor(ctx, room) {
  const pal = resolveRoomPalette(room);
  ctx.save();
  if (pal.kind === 'tile') {
    drawCeramicTiles(ctx, room.x, room.y, room.w, room.h, {
      tileSize: pal.tileSize,
      c1: pal.c1,
      c2: pal.c2,
    });
  } else if (pal.kind === 'stone') {
    drawStoneFloor(ctx, room.x, room.y, room.w, room.h, {
      baseColor: pal.baseColor,
    });
  } else {
    drawWoodParquet(ctx, room.x, room.y, room.w, room.h, {
      baseColor: pal.baseColor,
      lineColor: pal.lineColor,
      plankH: pal.plankH,
      plankW: pal.plankW,
      herringbone: Boolean(pal.herringbone),
    });
  }

  // Subtle recessed baseboard ambient shadow around room perimeter
  const edgeShade = 6;
  ctx.fillStyle = 'rgba(30, 27, 36, 0.08)';
  ctx.fillRect(room.x, room.y, room.w, edgeShade);
  ctx.fillRect(room.x, room.y, edgeShade, room.h);
  ctx.fillStyle = 'rgba(30, 27, 36, 0.05)';
  ctx.fillRect(room.x, room.y + room.h - edgeShade, room.w, edgeShade);
  ctx.fillRect(room.x + room.w - edgeShade, room.y, edgeShade, room.h);

  // Framed woven rug / Läufer if present
  if (room.rug) {
    drawRug(ctx, room.rug);
  }

  // Crisp subtle floorplan label watermark matching razziaV2.js
  if (room.label) {
    ctx.font = '900 10px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(9, 13, 22, 0.56)';
    ctx.fillText(room.label, room.x + 12, room.y + 19);
    if (room.area) {
      ctx.font = '700 8px "Space Grotesk", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(9, 13, 22, 0.42)';
      ctx.fillText(room.area, room.x + 12, room.y + 29);
    }
  }
  ctx.restore();
}

export function drawSunlightShafts(ctx, windows = []) {
  if (!windows.length) return;
  ctx.save();
  for (const win of windows) {
    const len = win.shaftLen || 96;
    const skew = win.skew ?? 28;
    ctx.beginPath();
    if (win.side === 'top') {
      const g = ctx.createLinearGradient(0, win.y, 0, win.y + len);
      g.addColorStop(0, 'rgba(254, 249, 195, 0.34)');
      g.addColorStop(0.6, 'rgba(254, 243, 199, 0.14)');
      g.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.moveTo(win.x, win.y);
      ctx.lineTo(win.x + win.w, win.y);
      ctx.lineTo(win.x + win.w + skew, win.y + len);
      ctx.lineTo(win.x + skew, win.y + len);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
    } else if (win.side === 'bottom') {
      const g = ctx.createLinearGradient(0, win.y, 0, win.y - len);
      g.addColorStop(0, 'rgba(254, 249, 195, 0.28)');
      g.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.moveTo(win.x, win.y);
      ctx.lineTo(win.x + win.w, win.y);
      ctx.lineTo(win.x + win.w + skew * 0.6, win.y - len);
      ctx.lineTo(win.x + skew * 0.6, win.y - len);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
    } else if (win.side === 'right') {
      const g = ctx.createLinearGradient(win.x, 0, win.x - len, 0);
      g.addColorStop(0, 'rgba(254, 249, 195, 0.34)');
      g.addColorStop(0.6, 'rgba(254, 243, 199, 0.14)');
      g.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.moveTo(win.x, win.y);
      ctx.lineTo(win.x, win.y + win.h);
      ctx.lineTo(win.x - len, win.y + win.h + skew * 0.6);
      ctx.lineTo(win.x - len, win.y + skew * 0.6);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
    } else {
      const g = ctx.createLinearGradient(win.x, 0, win.x + len, 0);
      g.addColorStop(0, 'rgba(254, 249, 195, 0.30)');
      g.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.moveTo(win.x, win.y);
      ctx.lineTo(win.x, win.y + win.h);
      ctx.lineTo(win.x + len, win.y + win.h + skew * 0.6);
      ctx.lineTo(win.x + len, win.y + skew * 0.6);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
    }
  }
  ctx.restore();
}

export function getDefaultOuterWindows(CW = 820, CH = 470) {
  return [
    { side: 'top', x: 118, y: 30, w: 72, h: 10, shaftLen: 92, skew: 26 },
    { side: 'top', x: 540, y: 30, w: 84, h: 10, shaftLen: 98, skew: 24 },
    { side: 'right', x: CW - 30, y: 112, w: 10, h: 66, shaftLen: 96, skew: 22 },
    { side: 'right', x: CW - 30, y: 288, w: 10, h: 68, shaftLen: 96, skew: 22 },
    { side: 'bottom', x: 288, y: CH - 30, w: 74, h: 10, shaftLen: 64, skew: 16 },
  ];
}

export function drawApartmentWallsAndWindows(ctx, walls = [], opts = {}) {
  const { windows = [], showBaseboard = true } = opts;

  ctx.save();
  // 1. Structural wall shadows first
  for (const w of walls) {
    if (w.kind && w.kind !== 'wall') continue;
    ctx.fillStyle = 'rgba(9, 13, 22, 0.25)';
    ctx.fillRect(w.x + 3, w.y + 3, w.w, w.h);
  }

  // 2. Crisp dark plaster walls with warm inner bevel top
  for (const w of walls) {
    if (w.kind && w.kind !== 'wall') continue;
    ctx.fillStyle = WALL_INK;
    ctx.fillRect(w.x, w.y, w.w, w.h);

    // Warm plaster top cap inset inside the dark ink frame
    if (w.w >= 6 && w.h >= 6) {
      ctx.fillStyle = '#3f3836';
      ctx.fillRect(w.x + 2, w.y + 2, w.w - 4, w.h - 4);
      if (showBaseboard) {
        ctx.fillStyle = 'rgba(248, 240, 224, 0.16)';
        ctx.fillRect(w.x + 2, w.y + 2, w.w - 4, Math.min(2, w.h - 4));
      }
    }

    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(w.x, w.y, w.w, w.h);
  }

  // 3. Outer windows with sky-blue glass panes & warm wood sills
  for (const win of windows) {
    if (win.side === 'top' || win.side === 'bottom') {
      const wy = win.side === 'top' ? win.y - 10 : win.y;
      // Warm interior sill
      ctx.fillStyle = '#f5ebe0';
      ctx.fillRect(win.x - 2, win.side === 'top' ? wy + 8 : wy - 2, win.w + 4, 4);
      // Glass pane
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(win.x, wy + 1, win.w, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(win.x + 3, wy + 2, win.w - 6, 2.5);
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(win.x, wy + 1, win.w, 8);
      // Mullion divider
      ctx.beginPath();
      ctx.moveTo(win.x + win.w / 2, wy + 1);
      ctx.lineTo(win.x + win.w / 2, wy + 9);
      ctx.stroke();
    } else {
      const wx = win.side === 'right' ? win.x : win.x - 10;
      ctx.fillStyle = '#f5ebe0';
      ctx.fillRect(win.side === 'right' ? wx - 2 : wx + 8, win.y - 2, 4, win.h + 4);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(wx + 1, win.y, 8, win.h);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(wx + 2, win.y + 3, 2.5, win.h - 6);
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(wx + 1, win.y, 8, win.h);
      ctx.beginPath();
      ctx.moveTo(wx + 1, win.y + win.h / 2);
      ctx.lineTo(wx + 9, win.y + win.h / 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Detailed Top-Down Furniture Renderer (zero flat colored rectangles!)
// ---------------------------------------------------------------------------

export function inferFurnitureKind(item) {
  const k = String(item?.kind || '').toLowerCase();
  if (k && k !== 'wall') return k;
  const hay = `${item?.id || ''} ${item?.label || ''}`.toLowerCase();
  if (/sofa|couch|daybed|lounge|chesterfield|bank/.test(hay)) return 'sofa';
  if (/bett|matratze|boxspring|himmelbett|diwan/.test(hay)) return 'bed';
  if (/kueche|küche|spuele|spüle|bar|tiki|espresso|kochinsel|theke/.test(hay)) return 'kitchen';
  if (/klo|spuelkasten|spülkasten|wc|toilet/.test(hay)) return 'toilet';
  if (/wanne|bath/.test(hay)) return 'bath';
  if (/kuehl|kühl|fridge|wein.*kühler/.test(hay)) return 'fridge';
  if (/pflanz|palme|monstera|kübel/.test(hay)) return 'plant';
  if (/buecher|bücher|comic|regal|schuh|farbdose|kunstwand|vorräte|shelf/.test(hay)) return 'shelf';
  if (/gemälde|gemalde|vitrine|skulptur|bild/.test(hay)) return 'vitrine';
  if (/safe|tresor|vault|koffer|truhe/.test(hay)) return 'safe';
  if (/klavier|flügel|fluegel|steinway|piano/.test(hay)) return 'piano';
  if (/pool/.test(hay)) return 'pool';
  if (/fass|weinfass|bierfass/.test(hay)) return 'barrel';
  if (/keks/.test(hay)) return 'cookie';
  if (/wasch/.test(hay)) return 'washer';
  if (/kamin|kachelofen|hearth|säule|saeule/.test(hay)) return 'hearth';
  if (/schrank|garderobe|spind|wardrobe/.test(hay)) return 'wardrobe';
  if (/tv|sideboard|console/.test(hay)) return 'tv_console';
  if (/roll|pult|wagen|werkbank|schmink|desk|kiste/.test(hay)) return 'desk';
  if (/tisch|tafel|table/.test(hay)) return 'table';
  if (/schirm/.test(hay)) return 'umbrella';
  return 'wardrobe';
}

export function drawDetailedFurniture(ctx, item, opts = {}) {
  const { x, y, w, h } = item;
  const kind = opts.kind || inferFurnitureKind(item);
  const accent = opts.color || item.color || '#0284c7';
  const showShadow = opts.shadow !== false;
  const isRolling = Boolean(opts.isRolling);
  const isMoving = Boolean(opts.isMoving);
  const strokeCol = opts.strokeColor || ART_INK;
  const strokeW = opts.strokeWidth || 2.3;

  ctx.save();

  // Optional warm lamp / active highlight glow under piece
  if (isMoving) {
    ctx.fillStyle = 'rgba(251, 191, 36, 0.36)';
    roundRectPath(ctx, x - 5, y - 5, w + 10, h + 10, 9);
    ctx.fill();
  } else if (opts.highlightColor) {
    ctx.fillStyle = opts.highlightColor;
    roundRectPath(ctx, x - 4, y - 4, w + 8, h + 8, 9);
    ctx.fill();
  }

  // Grounded ambient drop shadow under EVERY piece of furniture
  if (showShadow) {
    ctx.fillStyle = 'rgba(9, 13, 22, 0.25)';
    roundRectPath(ctx, x + 3.5, y + 4.5, w, h, Math.min(7, w * 0.2, h * 0.2));
    ctx.fill();
  }

  // Rolling caster wheels protruding from corners
  if (isRolling) {
    for (const [wx, wy] of [
      [x + 4, y + 2],
      [x + w - 4, y + 2],
      [x + 4, y + h - 2],
      [x + w - 4, y + h - 2],
    ]) {
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(wx, wy, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(wx, wy, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (kind === 'sofa') {
    // Rich sofa frame + backrest + stitched seat cushions + throw pillows
    drawInkRect(ctx, x, y, w, h, 8, '#334155', strokeCol, strokeW);
    const backH = Math.max(10, Math.min(14, h * 0.3));
    drawInkRect(ctx, x + 6, y + 3, w - 12, backH, 4, accent, ART_INK, 1.7);
    // Armrests
    const armW = Math.min(10, w * 0.12);
    drawInkRect(ctx, x + 2, y + 4, armW, h - 7, 4, accent, ART_INK, 1.6);
    drawInkRect(ctx, x + w - armW - 2, y + 4, armW, h - 7, 4, accent, ART_INK, 1.6);
    // Seat cushions
    const seatX = x + armW + 2;
    const seatW = Math.max(12, w - (armW + 2) * 2);
    const seatY = y + backH + 2;
    const seatH = Math.max(10, h - backH - 6);
    const cushionCount = seatW >= 78 ? 3 : 2;
    const cw = seatW / cushionCount;
    for (let i = 0; i < cushionCount; i++) {
      drawInkRect(ctx, seatX + i * cw + 1, seatY, cw - 2, seatH, 4, accent, ART_INK, 1.4);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(seatX + i * cw + 4, seatY + 3, Math.max(0, cw - 8), 3);
    }
    // Warm throw pillows
    if (w >= 64 && h >= 32) {
      drawInkRect(ctx, seatX + 3, seatY - 3, 13, 13, 3, '#fbbf24', ART_INK, 1.3);
      drawInkRect(ctx, seatX + seatW - 16, seatY - 3, 13, 13, 3, '#fef3c7', ART_INK, 1.3);
    }
  } else if (kind === 'bed') {
    // Double bed with wood headboard, crisp white sheet, plump pillows & folded duvet
    const horiz = w > h * 1.25;
    drawInkRect(ctx, x, y, w, h, 7, '#f8fafc', strokeCol, strokeW);
    if (horiz) {
      // Headboard on left
      drawInkRect(ctx, x, y, 8, h, 3, '#78350f', ART_INK, 1.8);
      // Pillows
      const pH = (h - 16) / 2;
      drawInkRect(ctx, x + 10, y + 6, 17, pH, 4, '#e2e8f0', ART_INK, 1.5);
      drawInkRect(ctx, x + 10, y + 10 + pH, 17, pH, 4, '#e2e8f0', ART_INK, 1.5);
      // Folded duvet
      drawInkRect(ctx, x + 30, y + 3, w - 33, h - 6, 5, accent, ART_INK, 1.8);
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.fillRect(x + 31, y + 5, 9, h - 10);
    } else {
      // Headboard on top
      drawInkRect(ctx, x, y, w, 8, 3, '#78350f', ART_INK, 1.8);
      const pW = (w - 18) / 2;
      drawInkRect(ctx, x + 6, y + 10, pW, 16, 4, '#e2e8f0', ART_INK, 1.5);
      drawInkRect(ctx, x + 12 + pW, y + 10, pW, 16, 4, '#e2e8f0', ART_INK, 1.5);
      // Folded duvet
      drawInkRect(ctx, x + 3, y + 29, w - 6, Math.max(12, h - 32), 5, accent, ART_INK, 1.8);
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      ctx.fillRect(x + 5, y + 30, w - 10, Math.min(10, h * 0.14));
      ctx.strokeStyle = 'rgba(255,255,255,0.38)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 42);
      ctx.lineTo(x + w - 8, y + 42);
      ctx.stroke();
    }
  } else if (kind === 'desk') {
    // Oak rolling / office desk with laptop/monitor, keyboard, notepad + sticky, coffee mug
    const wood = isRolling ? '#d4a373' : '#cfa06e';
    drawInkRect(ctx, x, y, w, h, 5, wood, strokeCol, strokeW);
    ctx.strokeStyle = '#9c6644';
    ctx.lineWidth = 1.3;
    ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);

    // Laptop / monitor
    const lw = clamp(w * 0.36, 16, 26);
    const lh = clamp(h * 0.44, 12, 18);
    drawInkRect(ctx, x + 7, y + 7, lw, lh, 2, '#334155', ART_INK, 1.4);
    drawInkRect(ctx, x + 9, y + 9, lw - 4, Math.max(5, lh - 7), 1, '#38bdf8', ART_INK, 0.9);
    // Tiny keyboard strip below monitor if tall
    if (h >= 34) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x + 8, y + lh + 9, lw - 2, 4);
    }
    // Notepad + yellow sticky note
    if (w >= 48) {
      const nx = x + lw + 12;
      drawInkRect(ctx, nx, y + 6, Math.min(16, w - lw - 18), Math.min(19, h - 12), 1.5, '#f8fafc', ART_INK, 1.1);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(nx + 2, y + 9, Math.min(9, w - lw - 22), 5);
    }
    // Red coffee mug
    if (w >= 52 && h >= 32) {
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(x + w - 11, y + h - 9, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Accent stripe for easy role readability on rolling desks
    if (isRolling && accent) {
      ctx.fillStyle = accent;
      ctx.fillRect(x + 3, y + h - 5, w - 6, 2.8);
    }
  } else if (kind === 'kitchen') {
    // Countertop with recessed stainless sink, faucet & 4-burner glass stovetop
    drawInkRect(ctx, x, y, w, h, 4, '#f1f5f9', strokeCol, strokeW);
    // Subtle marble vein
    ctx.strokeStyle = 'rgba(148,163,184,0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + 6, y + h - 6);
    ctx.lineTo(x + w * 0.45, y + 5);
    ctx.stroke();

    const stoveW = Math.min(44, w * 0.4);
    const stoveH = Math.max(16, h - 12);
    drawInkRect(ctx, x + 6, y + 6, stoveW, stoveH, 3, '#1e293b', ART_INK, 1.6);
    // Burners
    const cols = stoveW >= 34 ? [0.3, 0.72] : [0.5];
    const rows = stoveH >= 20 ? [0.32, 0.7] : [0.5];
    for (const cxF of cols) {
      for (const cyF of rows) {
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(x + 6 + stoveW * cxF, y + 6 + stoveH * cyF, 3.6, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    // Stainless sink basin
    const sinkX = x + stoveW + 12;
    const sinkW = Math.max(14, w - stoveW - 18);
    if (sinkW >= 18) {
      drawInkRect(ctx, sinkX, y + 6, sinkW, stoveH, 3, '#cbd5e1', ART_INK, 1.5);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(sinkX + sinkW / 2, y + 6 + stoveH / 2, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'table') {
    // Dining table with tucked chairs around perimeter & centerpiece vase
    const chairCol = '#9a6b43';
    if (w >= 64 && h >= 36) {
      const cStep = w >= 120 ? 38 : 30;
      for (let cx = x + 14; cx <= x + w - 26; cx += cStep) {
        drawInkRect(ctx, cx, y - 8, 17, 9, 3, chairCol, ART_INK, 1.6);
        drawInkRect(ctx, cx, y + h - 1, 17, 9, 3, chairCol, ART_INK, 1.6);
      }
    }
    drawInkRect(ctx, x, y, w, h, 6, '#e8d5bc', strokeCol, strokeW);
    ctx.strokeStyle = 'rgba(120, 72, 34, 0.25)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
    // Centerpiece ceramic bowl / plant
    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, Math.min(7.5, h * 0.16), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(x + w / 2 - 2, y + h / 2 - 1, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'tv_console') {
    // Walnut sideboard with angled flatscreen TV + plant
    drawInkRect(ctx, x, y, w, h, 4, '#6b4226', strokeCol, strokeW);
    drawInkRect(ctx, x + 5, y + 6, Math.max(6, w - 10), Math.max(10, h - 12), 2, '#0f172a', ART_INK, 1.5);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (h > w) {
      ctx.moveTo(x + w / 2, y + 10);
      ctx.lineTo(x + w / 2, y + h - 10);
    } else {
      ctx.moveTo(x + 10, y + h / 2);
      ctx.lineTo(x + w - 10, y + h / 2);
    }
    ctx.stroke();
  } else if (kind === 'shelf') {
    // Bookshelf filled with colorful book spines / records
    drawInkRect(ctx, x, y, w, h, 4, '#7c4a26', strokeCol, strokeW);
    const spineCols = ['#38bdf8', '#f43f5e', '#facc15', '#34d399', '#c084fc', '#fb923c', '#f8fafc'];
    const horizontal = w >= h;
    if (horizontal) {
      const innerH = h - 8;
      let bx = x + 5;
      let idx = 0;
      while (bx + 7 < x + w - 4) {
        const bw = 6 + ((idx * 3) % 4);
        drawInkRect(ctx, bx, y + 4, bw, innerH, 1.5, spineCols[idx % spineCols.length], ART_INK, 1.1);
        bx += bw + 1.5;
        idx++;
      }
    } else {
      const innerW = w - 8;
      let by = y + 5;
      let idx = 0;
      while (by + 7 < y + h - 4) {
        const bh = 6 + ((idx * 3) % 4);
        drawInkRect(ctx, x + 4, by, innerW, bh, 1.5, spineCols[idx % spineCols.length], ART_INK, 1.1);
        by += bh + 1.5;
        idx++;
      }
    }
  } else if (kind === 'wardrobe') {
    // Paneled wood wardrobe with double doors & brass handles
    drawInkRect(ctx, x, y, w, h, 4, accent || '#7f5539', strokeCol, strokeW);
    ctx.strokeStyle = 'rgba(255, 240, 210, 0.16)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + 2);
    ctx.lineTo(x + w / 2, y + h - 2);
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(x + w / 2 - 6, y + h - 9, 3.5, 5);
    ctx.fillRect(x + w / 2 + 2.5, y + h - 9, 3.5, 5);
  } else if (kind === 'fridge') {
    // Rounded appliance with glass door / metallic sheen & magnet note
    drawInkRect(ctx, x, y, w, h, 6, '#e2e8f0', strokeCol, strokeW);
    drawInkRect(ctx, x + 4, y + 4, w - 8, h - 8, 4, accent === '#14b8a6' ? '#99f6e4' : '#f8fafc', ART_INK, 1.4);
    ctx.fillStyle = '#475569';
    ctx.fillRect(x + w - 9, y + 9, 3.5, h - 18);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(x + 8, y + 9, 7, 5);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(x + 18, y + 12, 6, 5);
  } else if (kind === 'bath') {
    drawInkRect(ctx, x, y, w, h, 6, '#f8fafc', strokeCol, strokeW);
    drawInkRect(ctx, x + 5, y + 5, w - 10, h - 10, 10, '#bae6fd', '#38bdf8', 1.7);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h - 12, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'toilet') {
    drawInkRect(ctx, x, y, w, h, 5, '#f1f5f9', strokeCol, strokeW);
    drawInkRect(ctx, x + w * 0.2, y + 3, w * 0.6, 10, 2, '#cbd5e1', ART_INK, 1.4);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h * 0.62, Math.min(11, w * 0.34), Math.min(12, h * 0.32), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'plant') {
    // Terracotta planter + lush layered monstera/palm leaves
    drawInkRect(ctx, x + 3, y + 3, w - 6, h - 6, 8, '#c2410c', strokeCol, strokeW);
    const cx = x + w / 2;
    const cy = y + h / 2;
    const baseR = Math.min(w, h) * 0.32;
    const leafColors = ['#15803d', '#16a34a', '#22c55e', '#4ade80'];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.3;
      const lx = cx + Math.cos(ang) * baseR * 0.55;
      const ly = cy + Math.sin(ang) * baseR * 0.55;
      ctx.fillStyle = leafColors[i % leafColors.length];
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(lx, ly, baseR * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#86efac';
    ctx.beginPath();
    ctx.arc(cx - 2, cy - 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'safe') {
    // Heavy riveted steel safe with brass dial wheel & lever
    const unlocked = Boolean(opts.unlocked);
    drawInkRect(ctx, x, y, w, h, 7, unlocked ? '#059669' : '#475569', strokeCol, strokeW + 0.2);
    drawInkRect(ctx, x + 5, y + 5, w - 10, h - 10, 4, unlocked ? '#10b981' : '#334155', unlocked ? '#fde047' : '#cbd5e1', 1.6);
    const cx = x + w / 2;
    const cy = y + h / 2;
    const dr = clamp(Math.min(w, h) * 0.22, 6, 12);
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, dr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * dr, cy + Math.sin(a) * dr);
      ctx.stroke();
    }
  } else if (kind === 'vitrine') {
    // Gilded frame / glass display vitrine with diagonal shine sheen
    drawInkRect(ctx, x, y, w, h, 5, '#b45309', strokeCol, strokeW);
    drawInkRect(ctx, x + 5, y + 5, w - 10, h - 10, 3, '#e0f2fe', ART_INK, 1.4);
    ctx.fillStyle = 'rgba(255,255,255,0.58)';
    ctx.beginPath();
    ctx.moveTo(x + 9, y + h - 7);
    ctx.lineTo(x + 19, y + 7);
    ctx.lineTo(x + 28, y + 7);
    ctx.lineTo(x + 18, y + h - 7);
    ctx.closePath();
    ctx.fill();
    // Velvet jewel cushion inside
    ctx.fillStyle = accent === '#7c3aed' ? '#7c3aed' : '#e11d48';
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, Math.min(7, h * 0.22), 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'piano') {
    drawInkRect(ctx, x, y, w, h, 12, '#0f172a', strokeCol, strokeW + 0.2);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRectPath(ctx, x + 8, y + 6, w - 20, 10, 5);
    ctx.fill();
    drawInkRect(ctx, x + 10, y + h - 15, w - 20, 11, 2, '#f8fafc', ART_INK, 1.4);
    ctx.fillStyle = ART_INK;
    for (let kx = x + 15; kx < x + w - 18; kx += 9) {
      ctx.fillRect(kx, y + h - 15, 4, 6.5);
    }
  } else if (kind === 'pool') {
    drawInkRect(ctx, x - 3, y - 3, w + 6, h + 6, 12, '#f1f5f9', ART_INK, 2);
    drawInkRect(ctx, x, y, w, h, 9, '#0ea5e9', '#0369a1', 2.2);
    ctx.strokeStyle = 'rgba(255,255,255,0.48)';
    ctx.lineWidth = 2;
    for (let py = y + 24; py < y + h - 16; py += 34) {
      ctx.beginPath();
      ctx.moveTo(x + 12, py);
      ctx.quadraticCurveTo(x + w / 2, py - 9, x + w - 12, py);
      ctx.stroke();
    }
    // Pool ladder rails
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x + w - 18, y + 2);
    ctx.lineTo(x + w - 18, y + 16);
    ctx.moveTo(x + w - 10, y + 2);
    ctx.lineTo(x + w - 10, y + 16);
    ctx.stroke();
  } else if (kind === 'hearth') {
    const isPillar = /säule|saeule/.test(String(item.label || '').toLowerCase());
    if (isPillar) {
      drawInkRect(ctx, x, y, w, h, 5, '#475569', strokeCol, strokeW);
      drawInkRect(ctx, x + 5, y + 5, w - 10, h - 10, 3, '#64748b', ART_INK, 1.4);
    } else {
      drawInkRect(ctx, x, y, w, h, 6, '#57534e', strokeCol, strokeW);
      drawInkRect(ctx, x + 7, y + 7, w - 14, h - 14, 4, '#292524', ART_INK, 1.5);
      // Warm ember glow
      const cx = x + w / 2;
      const cy = y + h / 2;
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, Math.max(12, Math.min(w, h) * 0.42));
      g.addColorStop(0, '#fef08a');
      g.addColorStop(0.5, '#f97316');
      g.addColorStop(1, 'rgba(239,68,68,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(12, Math.min(w, h) * 0.42), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'barrel') {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const rad = Math.min(w, h) * 0.45;
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = strokeW;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, rad - 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.arc(cx - rad * 0.25, cy - rad * 0.2, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'cookie') {
    drawInkRect(ctx, x, y, w, h, 8, '#f59e0b', strokeCol, strokeW);
    const cx = x + w / 2;
    const cy = y + h / 2;
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(w, h) * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#78350f';
    for (const [ox, oy] of [[-4, -2], [4, 1], [-1, 5]]) {
      ctx.beginPath();
      ctx.arc(cx + ox, cy + oy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'washer') {
    drawInkRect(ctx, x, y, w, h, 5, '#f8fafc', strokeCol, strokeW);
    ctx.fillStyle = '#0ea5e9';
    ctx.strokeStyle = ART_INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2 + 2, Math.min(11, Math.min(w, h) * 0.3), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'umbrella') {
    drawInkRect(ctx, x, y, w, h, 6, '#334155', strokeCol, strokeW);
    const cx = x + w / 2;
    const cy = y + h / 2;
    for (const [ox, oy, c] of [[-8, -4, '#ef4444'], [7, 4, '#38bdf8'], [0, -6, '#facc15']]) {
      ctx.fillStyle = c;
      ctx.strokeStyle = ART_INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx + ox, cy + oy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // Rich paneled cabinet fallback (still never a flat rectangle!)
    drawInkRect(ctx, x, y, w, h, 5, accent, strokeCol, strokeW);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
  }

  ctx.restore();
}
