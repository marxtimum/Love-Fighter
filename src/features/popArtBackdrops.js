// Project Love Fighter – Neo-Retro Pop-Art Minigame Backdrops
// Pure Canvas2D ES module with zero external dependencies.
// Aesthetic: crisp #090d16 ink outlines, subtle cached halftone dots, architectural depth, atmospheric lighting.
// Strictly pure illustration: zero comic onomatopoeia, zero speech bubbles, zero text drawing calls.

const INK = '#090d16';

// Cached tiny halftone pattern tiles keyed by style parameters (used when DOM canvas + createPattern exist)
const _halftoneCache = new Map();

function normalizeTime(sec) {
  return Number.isFinite(sec) ? sec : 0;
}

function isValidFrame(ctx, w, h) {
  return Boolean(ctx && Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function seededRand(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function safeLineDash(ctx, segments) {
  if (typeof ctx.setLineDash === 'function') {
    ctx.setLineDash(segments);
  }
}

function safeRoundRect(ctx, x, y, w, h, r = 0) {
  const rw = Math.max(0, w);
  const rh = Math.max(0, h);
  const rad = Math.max(0, Math.min(Number.isFinite(r) ? r : 0, rw * 0.5, rh * 0.5));
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, rw, rh, rad);
    return;
  }
  ctx.beginPath();
  if (rad <= 0) {
    ctx.rect(x, y, rw, rh);
    return;
  }
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + rw - rad, y);
  ctx.quadraticCurveTo(x + rw, y, x + rw, y + rad);
  ctx.lineTo(x + rw, y + rh - rad);
  ctx.quadraticCurveTo(x + rw, y + rh, x + rw - rad, y + rh);
  ctx.lineTo(x + rad, y + rh);
  ctx.quadraticCurveTo(x, y + rh, x, y + rh - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function safeEllipse(ctx, x, y, rx, ry, rotation = 0, start = 0, end = Math.PI * 2) {
  if (rx <= 0 || ry <= 0) return;
  if (typeof ctx.ellipse === 'function') {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rotation, start, end);
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  if (rotation) ctx.rotate(rotation);
  ctx.scale(rx, ry);
  ctx.beginPath();
  ctx.arc(0, 0, 1, start, end);
  ctx.restore();
}

function safeLinearGrad(ctx, x0, y0, x1, y1, stops, fallback) {
  if (typeof ctx.createLinearGradient === 'function') {
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    if (grad && typeof grad.addColorStop === 'function') {
      for (const [offset, color] of stops) {
        grad.addColorStop(clamp(offset, 0, 1), color);
      }
      return grad;
    }
  }
  return fallback || (stops[0] ? stops[0][1] : INK);
}

function safeRadialGrad(ctx, x0, y0, r0, x1, y1, r1, stops, fallback) {
  if (typeof ctx.createRadialGradient === 'function') {
    const grad = ctx.createRadialGradient(x0, y0, Math.max(0, r0), x1, y1, Math.max(0.01, r1));
    if (grad && typeof grad.addColorStop === 'function') {
      for (const [offset, color] of stops) {
        grad.addColorStop(clamp(offset, 0, 1), color);
      }
      return grad;
    }
  }
  return fallback || (stops[0] ? stops[0][1] : 'rgba(0,0,0,0)');
}

function getHalftonePattern(ctx, color = '#090d16', spacing = 12, dotRadius = 1.6) {
  if (typeof ctx.createPattern !== 'function') return null;
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
  const key = `${color}|${spacing}|${dotRadius}`;
  let tile = _halftoneCache.get(key);
  if (!tile) {
    tile = document.createElement('canvas');
    tile.width = spacing * 2;
    tile.height = spacing * 2;
    const tctx = tile.getContext('2d');
    if (!tctx) return null;
    tctx.fillStyle = color;
    const pts = [
      [spacing * 0.5, spacing * 0.5],
      [spacing * 1.5, spacing * 1.5],
    ];
    for (const [px, py] of pts) {
      tctx.beginPath();
      tctx.arc(px, py, dotRadius, 0, Math.PI * 2);
      tctx.fill();
    }
    _halftoneCache.set(key, tile);
  }
  try {
    return ctx.createPattern(tile, 'repeat');
  } catch {
    return null;
  }
}

function drawHalftoneOverlay(ctx, w, h, color = '#000000', alpha = 0.08, spacing = 12, dotRadius = 1.5) {
  const pat = getHalftonePattern(ctx, color, spacing, dotRadius);
  ctx.save();
  ctx.globalAlpha = alpha;
  if (pat) {
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    return;
  }
  // Lightweight corner dot fallback when offscreen canvas / createPattern is unavailable
  ctx.fillStyle = color;
  const step = Math.max(10, spacing);
  const reachX = Math.min(120, w * 0.22);
  const reachY = Math.min(90, h * 0.24);
  const corners = [
    [0, 0, 1, 1],
    [w, 0, -1, 1],
    [0, h, 1, -1],
    [w, h, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    for (let ix = 0; ix < reachX; ix += step) {
      for (let iy = 0; iy < reachY; iy += step) {
        const d = Math.hypot(ix / reachX, iy / reachY);
        if (d > 1) continue;
        ctx.globalAlpha = alpha * (1 - d * 0.7);
        ctx.beginPath();
        ctx.arc(cx + dx * (ix + 6), cy + dy * (iy + 6), dotRadius * (1 - d * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawHalftoneCorners(ctx, w, h, color = '#090d16', alpha = 0.14) {
  ctx.save();
  ctx.fillStyle = color;
  const step = 12;
  const reachX = Math.min(128, w * 0.22);
  const reachY = Math.min(92, h * 0.25);
  const corners = [
    [0, 0, 1, 1],
    [w, 0, -1, 1],
    [0, h, 1, -1],
    [w, h, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    for (let ix = 0; ix < reachX; ix += step) {
      for (let iy = 0; iy < reachY; iy += step) {
        const d = Math.hypot(ix / reachX, iy / reachY);
        if (d > 1) continue;
        const r = (1 - d) * 2.8;
        if (r < 0.55) continue;
        ctx.globalAlpha = alpha * (1 - d * 0.6);
        ctx.beginPath();
        ctx.arc(cx + dx * (ix + 6), cy + dy * (iy + 6), r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawReadabilityScrim(ctx, w, h, centerAlpha = 0.2, edgeAlpha = 0.45, tintRgb = '9, 13, 22') {
  ctx.save();
  const cx = w * 0.5;
  const cy = h * 0.5;
  const rOuter = Math.hypot(w, h) * 0.58;
  const grad = safeRadialGrad(
    ctx,
    cx,
    cy,
    Math.min(w, h) * 0.08,
    cx,
    cy,
    rOuter,
    [
      [0, `rgba(${tintRgb}, ${centerAlpha})`],
      [0.62, `rgba(${tintRgb}, ${(centerAlpha + edgeAlpha) * 0.36})`],
      [1, `rgba(${tintRgb}, ${edgeAlpha})`],
    ],
    `rgba(${tintRgb}, ${centerAlpha})`
  );
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function drawHazardStrip(ctx, x, y, w, h, c1 = '#eab308', c2 = '#161b26', stripeW = 16) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = c2;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = c1;
  for (let sx = x - h; sx < x + w + h; sx += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(sx, y + h);
    ctx.lineTo(sx + stripeW, y + h);
    ctx.lineTo(sx + stripeW + h, y);
    ctx.lineTo(sx + h, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(x, y, w, h);
}

function drawRadialGlow(ctx, x, y, r, innerColor, outerColor = 'rgba(0,0,0,0)') {
  ctx.save();
  ctx.fillStyle = safeRadialGrad(
    ctx,
    x,
    y,
    0,
    x,
    y,
    r,
    [
      [0, innerColor],
      [1, outerColor],
    ],
    innerColor
  );
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFrauenkircheSilhouette(ctx, cx, baseY, scale = 1, bodyColor = '#141a2b', domeColor = '#1f293b', stroke = INK) {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);

  // Nave body
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.rect(-36, -68, 72, 68);
  ctx.fill();
  ctx.stroke();

  // Pitched nave roof
  ctx.beginPath();
  ctx.moveTo(-39, -68);
  ctx.lineTo(-26, -86);
  ctx.lineTo(26, -86);
  ctx.lineTo(39, -68);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Twin tall towers + iconic onion domes (Zwiebeltürme)
  for (const tx of [-21, 21]) {
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.rect(tx - 11, -138, 22, 138);
    ctx.fill();
    ctx.stroke();

    // Small lantern collar
    ctx.fillStyle = domeColor;
    ctx.beginPath();
    ctx.rect(tx - 12.5, -142, 25, 6);
    ctx.fill();
    ctx.stroke();

    // Onion dome profile
    ctx.beginPath();
    ctx.moveTo(tx - 11, -142);
    ctx.bezierCurveTo(tx - 16, -155, tx - 10, -166, tx - 2, -172);
    ctx.lineTo(tx, -179);
    ctx.lineTo(tx + 2, -172);
    ctx.bezierCurveTo(tx + 10, -166, tx + 16, -155, tx + 11, -142);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle arched tower window slits
    ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
    for (const wy of [-124, -104]) {
      ctx.beginPath();
      ctx.rect(tx - 2.5, wy, 5, 10);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawHeizkraftwerkSilhouette(ctx, cx, baseY, scale = 1, bodyColor = '#161b29', stripeColor = '#b91c1c', lightStripe = '#cbd5e1', stroke = INK) {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);

  // Main turbine hall block
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.rect(-46, -54, 92, 54);
  ctx.fill();
  ctx.stroke();

  // Stepped boiler house
  ctx.beginPath();
  ctx.rect(-28, -74, 56, 20);
  ctx.fill();
  ctx.stroke();

  // Twin tall SWM chimneys with subtle aviation stripes
  for (const chX of [-20, 18]) {
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.moveTo(chX - 8, -54);
    ctx.lineTo(chX - 5.5, -168);
    ctx.lineTo(chX + 5.5, -168);
    ctx.lineTo(chX + 8, -54);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Alternating red/white aviation bands near top
    const bands = [
      [-168, -158, stripeColor],
      [-158, -149, lightStripe],
      [-149, -139, stripeColor],
      [-139, -131, lightStripe],
    ];
    for (const [y0, y1, col] of bands) {
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.72;
      const t0 = (y0 + 168) / 114;
      const t1 = (y1 + 168) / 114;
      const w0 = 5.5 + t0 * 2.5;
      const w1 = 5.5 + t1 * 2.5;
      ctx.beginPath();
      ctx.moveTo(chX - w0, y0);
      ctx.lineTo(chX + w0, y0);
      ctx.lineTo(chX + w1, y1);
      ctx.lineTo(chX - w1, y1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(chX - 8, -54);
    ctx.lineTo(chX - 5.5, -168);
    ctx.lineTo(chX + 5.5, -168);
    ctx.lineTo(chX + 8, -54);
    ctx.stroke();
  }
  ctx.restore();
}

function drawToolSilhouette(ctx, type, x, y, size = 28, color = '#1e293b') {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;

  if (type === 'wrench') {
    ctx.rotate(-0.22);
    ctx.beginPath();
    ctx.rect(-3.5, -size * 0.55, 7, size * 1.1);
    ctx.fill();
    ctx.stroke();
    // Open jaw top
    ctx.beginPath();
    ctx.arc(0, -size * 0.58, 9, Math.PI * 0.28, Math.PI * 1.72, false);
    ctx.lineTo(0, -size * 0.58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Ring bottom
    ctx.beginPath();
    ctx.arc(0, size * 0.56, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, size * 0.56, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'clamp') {
    // C-clamp frame
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.42, Math.PI * 0.35, Math.PI * 1.65, false);
    ctx.arc(0, 0, size * 0.24, Math.PI * 1.65, Math.PI * 0.35, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Screw bar
    ctx.fillRect(size * 0.14, -size * 0.65, 5, size * 1.05);
    ctx.strokeRect(size * 0.14, -size * 0.65, 5, size * 1.05);
    // T-handle
    ctx.fillRect(size * 0.02, -size * 0.67, size * 0.29, 4.5);
    ctx.strokeRect(size * 0.02, -size * 0.67, size * 0.29, 4.5);
  } else if (type === 'hacksaw') {
    ctx.rotate(0.1);
    // Frame arch
    ctx.beginPath();
    ctx.moveTo(-size * 0.72, -size * 0.05);
    ctx.lineTo(-size * 0.72, -size * 0.38);
    ctx.lineTo(size * 0.55, -size * 0.38);
    ctx.lineTo(size * 0.55, -size * 0.05);
    ctx.lineTo(size * 0.44, -size * 0.05);
    ctx.lineTo(size * 0.44, -size * 0.26);
    ctx.lineTo(-size * 0.61, -size * 0.26);
    ctx.lineTo(-size * 0.61, -size * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Handle
    safeRoundRect(ctx, -size * 0.92, -size * 0.15, size * 0.26, size * 0.42, 4);
    ctx.fill();
    ctx.stroke();
    // Blade
    ctx.fillStyle = '#475569';
    ctx.fillRect(-size * 0.66, -size * 0.08, size * 1.18, 4.5);
    ctx.strokeRect(-size * 0.66, -size * 0.08, size * 1.18, 4.5);
  } else if (type === 'hammer') {
    ctx.rotate(0.08);
    ctx.fillRect(-3.2, -size * 0.45, 6.4, size * 1.05);
    ctx.strokeRect(-3.2, -size * 0.45, 6.4, size * 1.05);
    ctx.beginPath();
    ctx.moveTo(-size * 0.38, -size * 0.58);
    ctx.lineTo(size * 0.35, -size * 0.58);
    ctx.lineTo(size * 0.42, -size * 0.42);
    ctx.lineTo(-size * 0.38, -size * 0.36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Screwdriver
    safeRoundRect(ctx, -6, -size * 0.62, 12, size * 0.42, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#475569';
    ctx.fillRect(-2, -size * 0.2, 4, size * 0.72);
    ctx.strokeRect(-2, -size * 0.2, 4, size * 0.72);
  }

  ctx.restore();
}

// ============================================================================
// 1. LASER HEIST — Juwelier Marble Gallery
// ============================================================================
export function drawLaserHeistBackdrop(ctx, w, h, sec = 0) {
  if (!isValidFrame(ctx, w, h)) return;
  const t = normalizeTime(sec);
  ctx.save();
  try {
    const horizonY = h * 0.5;
    const vanishX = w * 0.5;
    const vanishY = h * 0.32;

    // Gallery walls (cool twilight marble-slate)
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      0,
      0,
      horizonY,
      [
        [0, '#141a2b'],
        [0.58, '#1e273f'],
        [1, '#1a2033'],
      ],
      '#1a2033'
    );
    ctx.fillRect(0, 0, w, horizonY);

    // Subtle upper cornice & wainscot molding
    ctx.fillStyle = '#25304a';
    ctx.fillRect(0, 0, w, Math.max(18, h * 0.045));
    ctx.fillStyle = '#8b6f38';
    ctx.fillRect(0, Math.max(18, h * 0.045), w, 4);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, Math.max(18, h * 0.045) + 4);
    ctx.lineTo(w, Math.max(18, h * 0.045) + 4);
    ctx.stroke();

    // Wainscot baseboard band
    const baseY = horizonY - Math.max(14, h * 0.06);
    ctx.fillStyle = '#151b2b';
    ctx.fillRect(0, baseY, w, horizonY - baseY);
    ctx.fillStyle = '#735b2e';
    ctx.fillRect(0, baseY, w, 3);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    ctx.lineTo(w, baseY);
    ctx.stroke();

    // Wall pilasters dividing the gallery
    const pilasterFracs = [0.06, 0.28, 0.72, 0.94];
    for (const pf of pilasterFracs) {
      const px = w * pf;
      const pw = Math.max(14, w * 0.028);
      ctx.fillStyle = '#252e46';
      ctx.fillRect(px - pw * 0.5, h * 0.045 + 4, pw, horizonY - (h * 0.045 + 4));
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(px - pw * 0.5, h * 0.045 + 4, pw, horizonY - (h * 0.045 + 4));
      // Fluted ink lines
      ctx.strokeStyle = 'rgba(9, 13, 22, 0.4)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(px - pw * 0.16, h * 0.08);
      ctx.lineTo(px - pw * 0.16, baseY);
      ctx.moveTo(px + pw * 0.16, h * 0.08);
      ctx.lineTo(px + pw * 0.16, baseY);
      ctx.stroke();
    }

    // Arched velvet display alcoves (flanking left, center-left, center-right, right)
    const alcoveXs = [w * 0.17, w * 0.39, w * 0.61, w * 0.83];
    const alcoveW = Math.min(w * 0.145, 138);
    const alcoveTop = h * 0.15;
    const alcoveBot = baseY - 4;
    for (let i = 0; i < alcoveXs.length; i++) {
      const ax = alcoveXs[i];
      const hw = alcoveW * 0.5;
      const isOuter = i === 0 || i === 3;
      const archR = hw;
      const archCy = alcoveTop + archR * 0.85;

      // Brass outer arch trim
      ctx.fillStyle = '#6d572c';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(ax - hw - 5, alcoveBot);
      ctx.lineTo(ax - hw - 5, archCy);
      ctx.arc(ax, archCy, hw + 5, Math.PI, 0, false);
      ctx.lineTo(ax + hw + 5, alcoveBot);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Deep velvet interior
      ctx.fillStyle = safeLinearGrad(
        ctx,
        ax,
        alcoveTop,
        ax,
        alcoveBot,
        isOuter
          ? [
              [0, '#2a0f22'],
              [0.65, '#3b152b'],
              [1, '#1d0a16'],
            ]
          : [
              [0, '#161b2f'],
              [0.65, '#251733'],
              [1, '#120e1f'],
            ],
        '#2a1122'
      );
      ctx.beginPath();
      ctx.moveTo(ax - hw, alcoveBot);
      ctx.lineTo(ax - hw, archCy);
      ctx.arc(ax, archCy, hw, Math.PI, 0, false);
      ctx.lineTo(ax + hw, alcoveBot);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle velvet display pedestal & jewel silhouette
      const pedW = alcoveW * 0.36;
      const pedH = (alcoveBot - archCy) * 0.42;
      const pedY = alcoveBot - pedH;
      ctx.fillStyle = '#1f293d';
      ctx.fillRect(ax - pedW * 0.5, pedY, pedW, pedH);
      ctx.strokeRect(ax - pedW * 0.5, pedY, pedW, pedH);

      // Glass cloche silhouette
      ctx.fillStyle = 'rgba(148, 197, 255, 0.08)';
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.25)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(ax - pedW * 0.4, pedY);
      ctx.lineTo(ax - pedW * 0.4, pedY - pedW * 0.42);
      ctx.arc(ax, pedY - pedW * 0.42, pedW * 0.4, Math.PI, 0, false);
      ctx.lineTo(ax + pedW * 0.4, pedY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Tiny diamond/crown silhouette glint inside
      const pulse = 0.25 + 0.12 * Math.sin(t * 2 + i * 1.3);
      ctx.fillStyle = `rgba(253, 230, 138, ${pulse})`;
      ctx.beginPath();
      ctx.moveTo(ax, pedY - pedW * 0.48);
      ctx.lineTo(ax + pedW * 0.16, pedY - pedW * 0.26);
      ctx.lineTo(ax, pedY - pedW * 0.1);
      ctx.lineTo(ax - pedW * 0.16, pedY - pedW * 0.26);
      ctx.closePath();
      ctx.fill();
    }

    // Brass sconces with warm radial glow
    for (let i = 0; i < pilasterFracs.length; i++) {
      const sx = w * pilasterFracs[i];
      const sy = h * 0.26;
      const glowPulse = 0.2 + 0.05 * Math.sin(t * 2.4 + i * 1.7);
      drawRadialGlow(ctx, sx, sy - 6, Math.min(w, h) * 0.15, `rgba(251, 191, 36, ${glowPulse})`, 'rgba(251, 191, 36, 0)');

      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.fillStyle = '#927234';
      ctx.fillRect(sx - 5, sy - 2, 10, 16);
      ctx.strokeRect(sx - 5, sy - 2, 10, 16);

      // Sconce bulb shade
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.moveTo(sx - 9, sy - 2);
      ctx.lineTo(sx - 5.5, sy - 14);
      ctx.lineTo(sx + 5.5, sy - 14);
      ctx.lineTo(sx + 9, sy - 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Veined marble floor with perspective grid
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      horizonY,
      0,
      h,
      [
        [0, '#141a2a'],
        [0.45, '#1d2538'],
        [1, '#0e1320'],
      ],
      '#182032'
    );
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // Subtle alternating marble floor checker bands in perspective
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, horizonY, w, h - horizonY);
    ctx.clip();

    const rows = 7;
    const cols = 10;
    for (let r = 0; r < rows; r++) {
      const f0 = Math.pow(r / rows, 1.45);
      const f1 = Math.pow((r + 1) / rows, 1.45);
      const y0 = horizonY + (h - horizonY) * f0;
      const y1 = horizonY + (h - horizonY) * f1;
      for (let c = -2; c < cols + 2; c++) {
        const u0 = (c / cols - 0.5) * 2.2;
        const u1 = ((c + 1) / cols - 0.5) * 2.2;
        const s0 = 0.36 + f0 * 0.95;
        const s1 = 0.36 + f1 * 0.95;
        const x00 = vanishX + u0 * w * 0.5 * s0;
        const x10 = vanishX + u1 * w * 0.5 * s0;
        const x11 = vanishX + u1 * w * 0.5 * s1;
        const x01 = vanishX + u0 * w * 0.5 * s1;
        const isLight = (r + c + 10) % 2 === 0;
        ctx.fillStyle = isLight ? 'rgba(203, 213, 225, 0.08)' : 'rgba(9, 13, 22, 0.24)';
        ctx.beginPath();
        ctx.moveTo(x00, y0);
        ctx.lineTo(x10, y0);
        ctx.lineTo(x11, y1);
        ctx.lineTo(x01, y1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(9, 13, 22, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Deterministic marble vein diagonal across some light tiles
        if (isLight && seededRand(r * 19 + c * 7) > 0.32) {
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.07)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(x00 + (x10 - x00) * 0.2, y0 + 2);
          ctx.quadraticCurveTo(
            (x00 + x11) * 0.5 + (seededRand(r + c) - 0.5) * 14,
            (y0 + y1) * 0.5,
            x11 - (x11 - x01) * 0.25,
            y1 - 2
          );
          ctx.stroke();
        }
      }
    }
    ctx.restore();

    // Horizon floor/wall ink seam
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(w, horizonY);
    ctx.stroke();

    // Subtle chandelier silhouette at top center
    const chandY = Math.min(h * 0.14, 72);
    ctx.save();
    ctx.translate(w * 0.5, 0);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.fillStyle = '#6d572c';
    ctx.fillRect(-2.5, 0, 5, chandY * 0.58);
    ctx.strokeRect(-2.5, 0, 5, chandY * 0.58);
    drawRadialGlow(ctx, 0, chandY * 0.72, Math.min(w, h) * 0.22, 'rgba(253, 230, 138, 0.14)', 'rgba(253, 230, 138, 0)');
    // Arms
    for (const armX of [-74, -42, -16, 16, 42, 74]) {
      const dip = Math.abs(armX) * 0.16;
      ctx.strokeStyle = '#6d572c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, chandY * 0.56);
      ctx.quadraticCurveTo(armX * 0.5, chandY * 0.96, armX, chandY * 0.7 + dip * 0.3);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Tiny glowing bulb
      ctx.fillStyle = 'rgba(254, 243, 199, 0.78)';
      ctx.beginPath();
      ctx.arc(armX, chandY * 0.64 + dip * 0.3, 3.2, 0, Math.PI * 2);
      ctx.fill();
      // Crystal teardrop below
      ctx.fillStyle = 'rgba(226, 232, 240, 0.24)';
      ctx.beginPath();
      ctx.moveTo(armX, chandY * 0.8 + dip * 0.3);
      ctx.lineTo(armX + 3, chandY * 0.92 + dip * 0.3);
      ctx.lineTo(armX, chandY * 1.02 + dip * 0.3);
      ctx.lineTo(armX - 3, chandY * 0.92 + dip * 0.3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Mounted corner security cameras with subtle panning & blinking red LED
    for (const side of [-1, 1]) {
      const mountX = side < 0 ? 18 : w - 18;
      const mountY = Math.max(28, h * 0.075);
      const panAngle = side < 0 ? 0.36 + Math.sin(t * 0.65) * 0.14 : Math.PI - 0.36 - Math.sin(t * 0.65 + 1.1) * 0.14;
      ctx.save();
      ctx.translate(mountX, mountY);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.fillStyle = '#334155';
      ctx.fillRect(-6, -6, 12, 12);
      ctx.strokeRect(-6, -6, 12, 12);
      ctx.rotate(panAngle);
      ctx.fillStyle = '#cbd5e1';
      safeRoundRect(ctx, -4, -7, 32, 14, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(25, -5.5, 5, 11);
      ctx.strokeRect(25, -5.5, 5, 11);
      // Blinking red LED
      const ledOn = Math.sin(t * 3.8 + (side > 0 ? 1.5 : 0)) > 0.1;
      if (ledOn) {
        drawRadialGlow(ctx, 18, -3, 10, 'rgba(239, 68, 68, 0.72)', 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = '#ef4444';
      } else {
        ctx.fillStyle = '#7f1d1d';
      }
      ctx.beginPath();
      ctx.arc(18, -3, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawHalftoneCorners(ctx, w, h, INK, 0.15);
    drawReadabilityScrim(ctx, w, h, 0.16, 0.42, '9, 13, 22');
  } finally {
    ctx.restore();
  }
}

// ============================================================================
// 2. WIRETAP — Spy Briefcase & CRT Scope Housing
// ============================================================================
export function drawWiretapBackdrop(ctx, w, h, sec = 0) {
  if (!isValidFrame(ctx, w, h)) return;
  const t = normalizeTime(sec);
  ctx.save();
  try {
    const outerPad = Math.max(14, Math.min(w, h) * 0.045);
    const sideBezel = Math.max(52, Math.min(w * 0.12, 104));
    const vertBezel = Math.max(28, Math.min(h * 0.085, 52));

    // Stitched dark leather briefcase outer body
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      0,
      w,
      h,
      [
        [0, '#2c1f19'],
        [0.5, '#1f1612'],
        [1, '#140f0c'],
      ],
      '#1f1612'
    );
    ctx.fillRect(0, 0, w, h);

    // Subtle leather grain halftone dots
    drawHalftoneOverlay(ctx, w, h, '#000000', 0.14, 9, 1.3);

    // Stitched perimeter seam
    ctx.save();
    ctx.strokeStyle = 'rgba(217, 179, 130, 0.42)';
    ctx.lineWidth = 1.6;
    safeLineDash(ctx, [6, 5]);
    safeRoundRect(ctx, outerPad * 0.55, outerPad * 0.55, w - outerPad * 1.1, h - outerPad * 1.1, 12);
    ctx.stroke();
    safeLineDash(ctx, []);
    ctx.restore();

    // Brushed aluminum frame housing
    const fx = outerPad;
    const fy = outerPad;
    const fw = w - outerPad * 2;
    const fh = h - outerPad * 2;
    ctx.fillStyle = safeLinearGrad(
      ctx,
      fx,
      fy,
      fx,
      fy + fh,
      [
        [0, '#475569'],
        [0.2, '#334155'],
        [0.82, '#273244'],
        [1, '#1e293b'],
      ],
      '#334155'
    );
    safeRoundRect(ctx, fx, fy, fw, fh, 12);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Corner aluminum brackets with rivets
    const rivetOffsets = [
      [fx + 14, fy + 14],
      [fx + fw - 14, fy + 14],
      [fx + 14, fy + fh - 14],
      [fx + fw - 14, fy + fh - 14],
      [fx + 14, fy + fh * 0.5],
      [fx + fw - 14, fy + fh * 0.5],
    ];
    for (const [rx, ry] of rivetOffsets) {
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(rx, ry, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(rx - 1.3, ry - 1.3, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Side analog bezel controls (left & right flanking dials — zero text!)
    const leftBezelCx = fx + sideBezel * 0.48;
    const rightBezelCx = fx + fw - sideBezel * 0.48;
    for (const [bx, side] of [
      [leftBezelCx, -1],
      [rightBezelCx, 1],
    ]) {
      // Recessed dial panel plate
      const pw = Math.min(sideBezel * 0.68, 60);
      const ph = Math.min(fh * 0.72, 320);
      ctx.fillStyle = '#1b2434';
      safeRoundRect(ctx, bx - pw * 0.5, h * 0.5 - ph * 0.5, pw, ph, 7);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Analog rotary knobs with tick marks
      const knobYs = [h * 0.34, h * 0.52];
      for (let k = 0; k < knobYs.length; k++) {
        const ky = knobYs[k];
        const kr = Math.min(pw * 0.33, 18);
        // Scale ticks
        for (let a = 0; a < 9; a++) {
          const ang = Math.PI * 0.75 + (a / 8) * Math.PI * 1.5;
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(bx + Math.cos(ang) * (kr + 2.5), ky + Math.sin(ang) * (kr + 2.5));
          ctx.lineTo(bx + Math.cos(ang) * (kr + 6), ky + Math.sin(ang) * (kr + 6));
          ctx.stroke();
        }
        // Knob body
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(bx, ky, kr, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(bx, ky, kr * 0.72, 0, Math.PI * 2);
        ctx.fill();
        // Indicator line rotating subtly
        const indAng = -1.2 + k * 0.9 + Math.sin(t * (0.8 + k * 0.4) + side) * 0.25;
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx, ky);
        ctx.lineTo(bx + Math.cos(indAng) * (kr * 0.65), ky + Math.sin(indAng) * (kr * 0.65));
        ctx.stroke();
      }

      // Small VU bar indicators near bottom of bezel
      const vuY = h * 0.66;
      const bars = 6;
      for (let b = 0; b < bars; b++) {
        const level = 0.35 + 0.55 * Math.abs(Math.sin(t * 2.5 + b * 0.7 + side));
        const lit = b / bars < level;
        ctx.fillStyle = lit ? (b > 4 ? '#f59e0b' : '#22c55e') : '#162030';
        ctx.globalAlpha = lit ? 0.6 : 0.9;
        ctx.fillRect(bx - pw * 0.28, vuY + (bars - 1 - b) * 7, pw * 0.56, 4.5);
      }
      ctx.globalAlpha = 1;
    }

    // Inner recessed CRT oscilloscope housing
    const sx = fx + sideBezel;
    const sy = fy + vertBezel;
    const sw = Math.max(80, fw - sideBezel * 2);
    const sh = Math.max(80, fh - vertBezel * 2);

    ctx.fillStyle = '#0f172a';
    safeRoundRect(ctx, sx - 6, sy - 6, sw + 12, sh + 12, 16);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Phosphor screen surface
    ctx.save();
    safeRoundRect(ctx, sx, sy, sw, sh, 12);
    ctx.clip();

    ctx.fillStyle = safeRadialGrad(
      ctx,
      sx + sw * 0.5,
      sy + sh * 0.5,
      Math.min(sw, sh) * 0.08,
      sx + sw * 0.5,
      sy + sh * 0.5,
      Math.hypot(sw, sh) * 0.55,
      [
        [0, '#092420'],
        [0.65, '#061a18'],
        [1, '#030d0d'],
      ],
      '#061a18'
    );
    ctx.fillRect(sx, sy, sw, sh);

    // Subtle oscilloscope phosphor grid
    const gridStep = Math.max(26, Math.min(sw, sh) * 0.1);
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.11)';
    ctx.lineWidth = 1;
    for (let gx = sx + gridStep; gx < sx + sw; gx += gridStep) {
      ctx.beginPath();
      ctx.moveTo(gx, sy);
      ctx.lineTo(gx, sy + sh);
      ctx.stroke();
    }
    for (let gy = sy + gridStep; gy < sy + sh; gy += gridStep) {
      ctx.beginPath();
      ctx.moveTo(sx, gy);
      ctx.lineTo(sx + sw, gy);
      ctx.stroke();
    }

    // Center crosshair axes with measurement ticks
    const rcx = sx + sw * 0.5;
    const rcy = sy + sh * 0.5;
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.2)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sx, rcy);
    ctx.lineTo(sx + sw, rcy);
    ctx.moveTo(rcx, sy);
    ctx.lineTo(rcx, sy + sh);
    ctx.stroke();

    // Concentric faint radar rings
    const maxRad = Math.min(sw, sh) * 0.44;
    for (let ri = 1; ri <= 3; ri++) {
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.12)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(rcx, rcy, (maxRad * ri) / 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Faint Munich skyline silhouette inside scope bottom
    const skyBaseY = sy + sh - 4;
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#0f3d35';
    ctx.beginPath();
    ctx.moveTo(sx, skyBaseY);
    const roofPts = [
      [0, -18],
      [0.12, -18],
      [0.14, -40],
      [0.2, -40],
      [0.22, -26],
      [0.34, -26],
      [0.36, -52],
      [0.41, -52],
      [0.43, -22],
      [0.57, -22],
      [0.6, -46],
      [0.64, -46],
      [0.66, -28],
      [0.78, -28],
      [0.8, -56],
      [0.85, -56],
      [0.87, -24],
      [1, -24],
    ];
    for (const [fxp, fyp] of roofPts) {
      ctx.lineTo(sx + sw * fxp, skyBaseY + fyp);
    }
    ctx.lineTo(sx + sw, skyBaseY);
    ctx.closePath();
    ctx.fill();
    // Frauenkirche subtle silhouette inside radar horizon
    drawFrauenkircheSilhouette(ctx, sx + sw * 0.5, skyBaseY, 0.48, '#114b41', '#186255', 'rgba(52, 211, 153, 0.22)');
    ctx.restore();

    // Rotating radar sweep wedge & crisp leading beam
    const sweepAngle = t * 0.85;
    ctx.save();
    ctx.translate(rcx, rcy);
    ctx.rotate(sweepAngle);
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      0,
      maxRad,
      0,
      [
        [0, 'rgba(52, 211, 153, 0.14)'],
        [1, 'rgba(52, 211, 153, 0.04)'],
      ],
      'rgba(52, 211, 153, 0.08)'
    );
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, maxRad * 1.15, -0.45, 0, false);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.34)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(maxRad * 1.15, 0);
    ctx.stroke();
    ctx.restore();

    // Subtle radar ping dot
    const pingAlpha = clamp(1 - ((t * 0.85) % (Math.PI * 2)) / 2.2, 0, 0.55);
    if (pingAlpha > 0.02) {
      drawRadialGlow(ctx, rcx + maxRad * 0.46, rcy - maxRad * 0.22, 12, `rgba(110, 231, 183, ${pingAlpha})`, 'rgba(110, 231, 183, 0)');
    }

    // Subtle CRT horizontal scanlines
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    for (let ly = sy; ly < sy + sh; ly += 4) {
      ctx.fillRect(sx, ly, sw, 1.4);
    }

    ctx.restore();

    // Screen specular diagonal glass hint
    ctx.save();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.08)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(sx + sw * 0.08, sy + sh * 0.32);
    ctx.lineTo(sx + sw * 0.28, sy + sh * 0.08);
    ctx.stroke();
    ctx.restore();

    drawReadabilityScrim(ctx, w, h, 0.1, 0.32, '3, 12, 12');
  } finally {
    ctx.restore();
  }
}

// ============================================================================
// 3. COUNTERFEIT PRESS — Underground Printshop
// ============================================================================
export function drawCounterfeitPressBackdrop(ctx, w, h, sec = 0) {
  if (!isValidFrame(ctx, w, h)) return;
  const t = normalizeTime(sec);
  ctx.save();
  try {
    // Tiled basement concrete wall
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      0,
      0,
      h,
      [
        [0, '#141926'],
        [0.5, '#1d2434'],
        [1, '#111520'],
      ],
      '#1a2130'
    );
    ctx.fillRect(0, 0, w, h);

    // Concrete block tiling pattern
    const tileW = 64;
    const tileH = 34;
    ctx.strokeStyle = 'rgba(9, 13, 22, 0.52)';
    ctx.lineWidth = 1.6;
    for (let row = 0; row * tileH < h; row++) {
      const y = row * tileH;
      const offset = (row % 2) * (tileW * 0.5);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      for (let x = -offset; x < w; x += tileW) {
        if (seededRand(row * 13 + x) > 0.72) {
          ctx.fillStyle = 'rgba(203, 213, 225, 0.025)';
          ctx.fillRect(x + 2, y + 2, tileW - 4, tileH - 4);
        }
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + tileH);
        ctx.stroke();
      }
    }

    // Ceiling structural steel conduit pipes
    for (const py of [16, 30]) {
      ctx.fillStyle = '#2c364b';
      ctx.fillRect(0, py, w, 7);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(0, py, w, 7);
    }

    // Overhead industrial UV hood light + violet-cyan cone glow
    const hoodW = Math.min(w * 0.42, 340);
    const hoodX = w * 0.5;
    const hoodY = 34;
    ctx.save();
    ctx.fillStyle = safeLinearGrad(
      ctx,
      hoodX,
      hoodY,
      hoodX,
      h * 0.9,
      [
        [0, 'rgba(139, 92, 246, 0.24)'],
        [0.45, 'rgba(56, 189, 248, 0.09)'],
        [1, 'rgba(139, 92, 246, 0)'],
      ],
      'rgba(139, 92, 246, 0.08)'
    );
    ctx.beginPath();
    ctx.moveTo(hoodX - hoodW * 0.44, hoodY + 14);
    ctx.lineTo(hoodX + hoodW * 0.44, hoodY + 14);
    ctx.lineTo(hoodX + hoodW * 1.15, h);
    ctx.lineTo(hoodX - hoodW * 1.15, h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // UV hood fixture body
    ctx.fillStyle = '#273043';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(hoodX - hoodW * 0.48, hoodY + 18);
    ctx.lineTo(hoodX - hoodW * 0.36, hoodY - 12);
    ctx.lineTo(hoodX + hoodW * 0.36, hoodY - 12);
    ctx.lineTo(hoodX + hoodW * 0.48, hoodY + 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing UV tube strip
    const uvFlicker = 0.72 + 0.1 * Math.sin(t * 9.3);
    ctx.fillStyle = `rgba(196, 181, 253, ${uvFlicker})`;
    ctx.fillRect(hoodX - hoodW * 0.4, hoodY + 12, hoodW * 0.8, 5.5);

    // Clothesline of hanging freshly printed blank/patterned sheets gently swaying
    const lineY = h * 0.2;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-10, lineY - 10);
    ctx.quadraticCurveTo(w * 0.5, lineY + 26, w + 10, lineY - 6);
    ctx.stroke();

    const sheetCount = Math.max(5, Math.min(9, Math.floor(w / 108)));
    for (let i = 0; i < sheetCount; i++) {
      const u = (i + 0.5) / sheetCount;
      // Leave slight visual breathing room near center beam
      if (Math.abs(u - 0.5) < 0.08) continue;
      const sx = u * w;
      // Quadratic Bezier point along catenary
      const sy = (1 - u) * (1 - u) * (lineY - 10) + 2 * (1 - u) * u * (lineY + 26) + u * u * (lineY - 6);
      const sway = Math.sin(t * 1.45 + i * 1.15) * 0.09;
      const sw = 44;
      const sh = 60;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(sway);

      // Fresh banknote-green/cream sheet (pure abstract geometric border, NO text)
      ctx.fillStyle = i % 2 === 0 ? '#cddbc9' : '#c6d6cd';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.fillRect(-sw * 0.5, 4, sw, sh);
      ctx.strokeRect(-sw * 0.5, 4, sw, sh);

      // Inner abstract engraved print frame
      ctx.strokeStyle = 'rgba(22, 101, 52, 0.38)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-sw * 0.38, 10, sw * 0.76, sh - 12);
      ctx.beginPath();
      ctx.arc(0, 34, 10, 0, Math.PI * 2);
      ctx.stroke();

      // Tiny wooden clothespin
      ctx.fillStyle = '#a16207';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.fillRect(-3.5, -3, 7, 13);
      ctx.strokeRect(-3.5, -3, 7, 13);

      ctx.restore();
    }

    // Rotating steel printing cylinders / press rollers along lower back & flanks
    const pressY = h * 0.74;
    // Heavy side press frames
    for (const side of [-1, 1]) {
      const px = side < 0 ? w * 0.08 : w * 0.92;
      ctx.fillStyle = '#252f42';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      ctx.fillRect(px - 22, pressY - 82, 44, h - pressY + 88);
      ctx.strokeRect(px - 22, pressY - 82, 44, h - pressY + 88);

      // Side brass gear silhouette rotating with time
      const gearR = 30;
      ctx.save();
      ctx.translate(px, pressY - 22);
      ctx.rotate(t * (side < 0 ? 1.1 : -1.1));
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      const teeth = 10;
      ctx.beginPath();
      for (let ti = 0; ti < teeth * 2; ti++) {
        const ang = (ti / (teeth * 2)) * Math.PI * 2;
        const r = ti % 2 === 0 ? gearR : gearR - 6;
        const gx = Math.cos(ang) * r;
        const gy = Math.sin(ang) * r;
        if (ti === 0) ctx.moveTo(gx, gy);
        else ctx.lineTo(gx, gy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Main horizontal rotating steel rollers
    const rollers = [
      { y: pressY - 46, r: 22, dir: 1 },
      { y: pressY + 4, r: 26, dir: -1 },
    ];
    for (const roll of rollers) {
      const rx = w * 0.08 + 20;
      const rw = w * 0.84 - 40;
      ctx.fillStyle = safeLinearGrad(
        ctx,
        0,
        roll.y - roll.r,
        0,
        roll.y + roll.r,
        [
          [0, '#475569'],
          [0.32, '#94a3b8'],
          [0.68, '#334155'],
          [1, '#1e293b'],
        ],
        '#475569'
      );
      ctx.fillRect(rx, roll.y - roll.r, rw, roll.r * 2);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.strokeRect(rx, roll.y - roll.r, rw, roll.r * 2);

      // Moving engraved plate seams on cylinder surface to convey rotation
      const phase = ((t * 0.7 * roll.dir) % 1 + 1) % 1;
      for (let s = 0; s < 3; s++) {
        const sy = roll.y - roll.r + ((phase + s / 3) % 1) * (roll.r * 2);
        ctx.strokeStyle = 'rgba(9, 13, 22, 0.35)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(rx + 4, sy);
        ctx.lineTo(rx + rw - 4, sy);
        ctx.stroke();
      }
    }

    // Subtle ink-bath base deck
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, h * 0.86, w, h * 0.14);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.86);
    ctx.lineTo(w, h * 0.86);
    ctx.stroke();

    drawHalftoneCorners(ctx, w, h, INK, 0.16);
    drawReadabilityScrim(ctx, w, h, 0.18, 0.42, '9, 13, 22');
  } finally {
    ctx.restore();
  }
}

// ============================================================================
// 4. POSTZUG — High-Speed Alpine / Munich Armored Post Train
// ============================================================================
export function drawPostzugBackdrop(ctx, w, h, sec = 0) {
  if (!isValidFrame(ctx, w, h)) return;
  const t = normalizeTime(sec);
  ctx.save();
  try {
    const horizonY = h * 0.44;

    // Twilight Alpine sky gradient
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      0,
      0,
      horizonY,
      [
        [0, '#0c1229'],
        [0.45, '#1e2249'],
        [0.8, '#4a2c59'],
        [1, '#b85c6b'],
      ],
      '#1e2249'
    );
    ctx.fillRect(0, 0, w, horizonY + 8);

    // Subtle twilight stars
    ctx.fillStyle = 'rgba(241, 245, 249, 0.52)';
    for (let i = 0; i < 22; i++) {
      const sx = seededRand(i * 3.1) * w;
      const sy = seededRand(i * 7.7) * horizonY * 0.55;
      const sr = 0.8 + seededRand(i * 2.3) * 1.1;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant scrolling Alpine mountain ridge (slow parallax)
    const farSpan = 260;
    const farScroll = (t * 26) % farSpan;
    ctx.fillStyle = '#25264a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-farSpan, horizonY + 4);
    for (let x = -farSpan - farScroll; x <= w + farSpan; x += farSpan * 0.5) {
      const idx = Math.round((x + farScroll) / (farSpan * 0.5));
      const peakH = 52 + seededRand(idx * 5.9 + 11) * 58;
      ctx.lineTo(x + farSpan * 0.25, horizonY - peakH);
      ctx.lineTo(x + farSpan * 0.5, horizonY - 12 - seededRand(idx * 3.3) * 20);
    }
    ctx.lineTo(w + farSpan, horizonY + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Snow-cap sheen along mountain peaks
    ctx.fillStyle = 'rgba(241, 245, 249, 0.2)';
    for (let x = -farSpan - farScroll; x <= w + farSpan; x += farSpan * 0.5) {
      const idx = Math.round((x + farScroll) / (farSpan * 0.5));
      const peakH = 52 + seededRand(idx * 5.9 + 11) * 58;
      const px = x + farSpan * 0.25;
      const py = horizonY - peakH;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + 20, py + 22);
      ctx.lineTo(px + 6, py + 17);
      ctx.lineTo(px - 4, py + 23);
      ctx.lineTo(px - 18, py + 19);
      ctx.closePath();
      ctx.fill();
    }

    // Midground scrolling viaduct arches
    const viaductTop = horizonY - 14;
    const viaductBot = horizonY + h * 0.16;
    const archSpan = 92;
    const viaductScroll = (t * 115) % archSpan;
    ctx.fillStyle = '#1d2236';
    ctx.fillRect(0, viaductTop, w, viaductBot - viaductTop);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, viaductTop);
    ctx.lineTo(w, viaductTop);
    ctx.stroke();

    // Carved viaduct arches revealing dusky gorge glow
    for (let ax = -viaductScroll - archSpan; ax < w + archSpan; ax += archSpan) {
      const aw = archSpan * 0.62;
      const archR = aw * 0.5;
      const cx = ax + archSpan * 0.5;
      ctx.fillStyle = '#121325';
      ctx.beginPath();
      ctx.moveTo(cx - archR, viaductBot);
      ctx.lineTo(cx - archR, viaductTop + 26 + archR);
      ctx.arc(cx, viaductTop + 26 + archR, archR, Math.PI, 0, false);
      ctx.lineTo(cx + archR, viaductBot);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Lower trackbed & gravel ballast
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      horizonY + 24,
      0,
      h,
      [
        [0, '#181c28'],
        [1, '#0c0f18'],
      ],
      '#141824'
    );
    ctx.fillRect(0, horizonY + 24, w, h - horizonY);

    // Rushing railroad ties along left & right flanks
    const tieSpacing = 48;
    const tieScroll = (t * 360) % tieSpacing;
    for (let tx = -tieSpacing; tx < w + tieSpacing; tx += tieSpacing) {
      const drawX = tx - tieScroll;
      ctx.fillStyle = '#2d221c';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      // Left edge perspective tie
      ctx.fillRect(drawX, h * 0.56, 14, h * 0.44);
      ctx.strokeRect(drawX, h * 0.56, 14, h * 0.44);
    }

    // Riveted armored post train roof deck spanning central track
    const deckTop = h * 0.48;
    const deckBot = h;
    const deckHalfTop = w * 0.44;
    const deckHalfBot = w * 0.49;
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      deckTop,
      0,
      deckBot,
      [
        [0, '#2a3447'],
        [0.45, '#1f2838'],
        [1, '#141a26'],
      ],
      '#1f2838'
    );
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - deckHalfTop, deckTop);
    ctx.lineTo(w * 0.5 + deckHalfTop, deckTop);
    ctx.lineTo(w * 0.5 + deckHalfBot, deckBot);
    ctx.lineTo(w * 0.5 - deckHalfBot, deckBot);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Subtle yellow postal trim stripe along roof edges
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - deckHalfTop + 10, deckTop + 4);
    ctx.lineTo(w * 0.5 - deckHalfBot + 10, deckBot - 2);
    ctx.moveTo(w * 0.5 + deckHalfTop - 10, deckTop + 4);
    ctx.lineTo(w * 0.5 + deckHalfBot - 10, deckBot - 2);
    ctx.stroke();

    // Scrolling armored roof plate seams, rivets & vent hatches
    const panelStep = 140;
    const panelScroll = (t * 220) % panelStep;
    for (let px = -panelStep; px < w + panelStep; px += panelStep) {
      const seamX = px - panelScroll;
      if (seamX < w * 0.08 || seamX > w * 0.92) continue;
      ctx.strokeStyle = 'rgba(9, 13, 22, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(seamX, deckTop + 4);
      ctx.lineTo(seamX, deckBot);
      ctx.stroke();

      // Subtle rivet dots alongside seam
      ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
      for (let ry = deckTop + 22; ry < deckBot - 12; ry += 28) {
        ctx.beginPath();
        ctx.arc(seamX - 6, ry, 1.8, 0, Math.PI * 2);
        ctx.arc(seamX + 6, ry, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Roof vent hatch box
      const hx = seamX + 40;
      if (hx > w * 0.14 && hx < w * 0.84) {
        ctx.fillStyle = '#182030';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        ctx.fillRect(hx, deckTop + 24, 52, 22);
        ctx.strokeRect(hx, deckTop + 24, 52, 22);
        // Vent louvers
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.lineWidth = 1.2;
        for (let lv = 6; lv < 48; lv += 8) {
          ctx.beginPath();
          ctx.moveTo(hx + lv, deckTop + 28);
          ctx.lineTo(hx + lv, deckTop + 42);
          ctx.stroke();
        }
      }
    }

    // Passing overhead catenary / light poles zipping rapidly across background
    const poleSpan = 340;
    const poleScroll = (t * 420) % poleSpan;
    for (let px = w + poleSpan - poleScroll; px > -poleSpan; px -= poleSpan) {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(px, h * 0.06);
      ctx.lineTo(px, deckTop + 6);
      ctx.stroke();
      // Bracket arm
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(px, h * 0.12);
      ctx.lineTo(px - 26, h * 0.12);
      ctx.stroke();
      // Passing warm amber halo
      drawRadialGlow(ctx, px - 24, h * 0.14, 38, 'rgba(251, 191, 36, 0.34)', 'rgba(251, 191, 36, 0)');
    }

    // Subtle speed-line streaks on upper twilight air
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.08)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) {
      const sy = h * (0.1 + seededRand(i * 4.7) * 0.34);
      const sx = w - ((t * 520 + i * 190) % (w + 180));
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 78, sy);
      ctx.stroke();
    }

    drawHalftoneCorners(ctx, w, h, INK, 0.14);
    drawReadabilityScrim(ctx, w, h, 0.14, 0.38, '9, 13, 22');
  } finally {
    ctx.restore();
  }
}

// ============================================================================
// 5. WELDING — Siggis Metal Workshop Bay
// ============================================================================
export function drawWeldingBackdrop(ctx, w, h, sec = 0) {
  if (!isValidFrame(ctx, w, h)) return;
  const t = normalizeTime(sec);
  ctx.save();
  try {
    const benchY = h * 0.72;

    // Dark corrugated steel workshop wall
    ctx.fillStyle = '#181e29';
    ctx.fillRect(0, 0, w, benchY);

    const ribW = 24;
    for (let x = 0; x < w; x += ribW) {
      ctx.fillStyle = safeLinearGrad(
        ctx,
        x,
        0,
        x + ribW,
        0,
        [
          [0, '#131822'],
          [0.42, '#242c3b'],
          [0.72, '#1b2230'],
          [1, '#10141c'],
        ],
        '#1b2230'
      );
      ctx.fillRect(x, 0, ribW, benchY);
      ctx.strokeStyle = 'rgba(9, 13, 22, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, benchY);
      ctx.stroke();
    }

    // Wall-mounted pegboard panels flanking left & right with tool silhouettes
    const pegW = Math.min(w * 0.24, 210);
    const pegH = Math.min(benchY * 0.66, 250);
    const pegTop = benchY - pegH - 18;
    for (const px of [18, w - pegW - 18]) {
      ctx.fillStyle = '#252c38';
      safeRoundRect(ctx, px, pegTop, pegW, pegH, 6);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Pegboard perforations
      ctx.fillStyle = 'rgba(9, 13, 22, 0.55)';
      for (let gx = px + 14; gx < px + pegW - 10; gx += 16) {
        for (let gy = pegTop + 14; gy < pegTop + pegH - 10; gy += 16) {
          ctx.beginPath();
          ctx.arc(gx, gy, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Illustrated silhouettes of wrenches, clamps, hacksaw
      drawToolSilhouette(ctx, 'wrench', px + pegW * 0.24, pegTop + pegH * 0.34, 34, '#3a4659');
      drawToolSilhouette(ctx, 'wrench', px + pegW * 0.44, pegTop + pegH * 0.36, 26, '#334155');
      drawToolSilhouette(ctx, 'clamp', px + pegW * 0.72, pegTop + pegH * 0.34, 30, '#3a4659');
      drawToolSilhouette(ctx, 'hacksaw', px + pegW * 0.48, pegTop + pegH * 0.74, 48, '#2d3748');
    }

    // Overhead warm bay lamp fixture & soft amber glow cone
    const lampX = w * 0.5;
    const lampY = 30;
    const flicker = 0.22 + 0.025 * Math.sin(t * 14.5) + 0.015 * Math.sin(t * 3.1);
    ctx.save();
    ctx.fillStyle = safeLinearGrad(
      ctx,
      lampX,
      lampY,
      lampX,
      benchY + 60,
      [
        [0, `rgba(251, 191, 36, ${flicker})`],
        [0.5, `rgba(245, 158, 11, ${flicker * 0.38})`],
        [1, 'rgba(245, 158, 11, 0)'],
      ],
      'rgba(251, 191, 36, 0.08)'
    );
    ctx.beginPath();
    ctx.moveTo(lampX - 42, lampY + 18);
    ctx.lineTo(lampX + 42, lampY + 18);
    ctx.lineTo(lampX + w * 0.4, h);
    ctx.lineTo(lampX - w * 0.4, h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Industrial dome shade
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(lampX - 4, 0);
    ctx.lineTo(lampX + 4, 0);
    ctx.lineTo(lampX + 4, lampY - 8);
    ctx.lineTo(lampX - 4, lampY - 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(lampX - 50, lampY + 20);
    ctx.quadraticCurveTo(lampX, lampY - 22, lampX + 50, lampY + 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(lampX - 28, lampY + 16, 56, 5);

    // Heavy scarred steel workbench top
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      benchY,
      0,
      h,
      [
        [0, '#3a4454'],
        [0.18, '#2b3340'],
        [0.72, '#1f2632'],
        [1, '#141922'],
      ],
      '#28303d'
    );
    ctx.fillRect(0, benchY, w, h - benchY);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, benchY);
    ctx.lineTo(w, benchY);
    ctx.stroke();

    // Deterministic welding scars / scratches on workbench steel
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.14)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 18; i++) {
      const sx = seededRand(i * 4.1) * w;
      const sy = benchY + 10 + seededRand(i * 9.3) * (h - benchY - 40);
      const len = 18 + seededRand(i * 2.7) * 44;
      const ang = (seededRand(i * 6.3) - 0.5) * 0.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
      ctx.stroke();
    }

    // Subtle bench vise silhouette on bottom-left corner
    const viseX = 28;
    const viseY = benchY + 6;
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.fillRect(viseX, viseY, 54, 24);
    ctx.strokeRect(viseX, viseY, 54, 24);
    ctx.fillRect(viseX + 8, viseY - 14, 16, 14);
    ctx.strokeRect(viseX + 8, viseY - 14, 16, 14);
    ctx.fillRect(viseX + 34, viseY - 14, 16, 14);
    ctx.strokeRect(viseX + 34, viseY - 14, 16, 14);

    // Hazard chevron strip along front edge of workbench
    const stripH = Math.max(18, Math.min(28, h * 0.055));
    drawHazardStrip(ctx, 0, h - stripH, w, stripH, '#eab308', '#141821', 18);

    drawHalftoneCorners(ctx, w, h, INK, 0.16);
    drawReadabilityScrim(ctx, w, h, 0.15, 0.4, '9, 13, 22');
  } finally {
    ctx.restore();
  }
}

// ============================================================================
// 6. POLICE CHASE — High-Speed Munich Night Boulevard
// ============================================================================
export function drawPoliceChaseBackdrop(ctx, w, h, sec = 0) {
  if (!isValidFrame(ctx, w, h)) return;
  const t = normalizeTime(sec);
  ctx.save();
  try {
    const horizonY = h * 0.42;
    const vanishX = w * 0.5;

    // Night twilight sky
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      0,
      0,
      horizonY,
      [
        [0, '#070b1a'],
        [0.52, '#111938'],
        [0.85, '#1f254f'],
        [1, '#2b2447'],
      ],
      '#111938'
    );
    ctx.fillRect(0, 0, w, horizonY + 4);

    // Alternating subtle red / blue police strobe horizon wash
    const strobeRed = 0.08 + 0.18 * Math.max(0, Math.sin(t * 7.5));
    const strobeBlue = 0.08 + 0.18 * Math.max(0, Math.sin(t * 7.5 + Math.PI));
    drawRadialGlow(ctx, w * 0.22, horizonY - 8, w * 0.42, `rgba(239, 68, 68, ${strobeRed})`, 'rgba(239, 68, 68, 0)');
    drawRadialGlow(ctx, w * 0.78, horizonY - 8, w * 0.42, `rgba(59, 130, 246, ${strobeBlue})`, 'rgba(59, 130, 246, 0)');

    // Scrolling Munich night skyline silhouettes
    const blockSpan = 560;
    const skyScroll = (t * 24) % blockSpan;
    for (let baseX = -blockSpan - skyScroll; baseX < w + blockSpan; baseX += blockSpan) {
      // Low Bavarian apartment rooftops silhouette
      ctx.fillStyle = '#0f1629';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      const bldgs = [
        [0, 74, 48],
        [72, 62, 66],
        [132, 82, 42],
        [244, 68, 56],
        [310, 62, 44],
        [458, 102, 50],
      ];
      for (const [ox, bw, bh] of bldgs) {
        const bx = baseX + ox;
        ctx.fillRect(bx, horizonY - bh, bw, bh + 4);
        ctx.strokeRect(bx, horizonY - bh, bw, bh + 4);
        // Subtle warm lit windows
        ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
        for (let wy = horizonY - bh + 10; wy < horizonY - 8; wy += 12) {
          for (let wx = bx + 8; wx < bx + bw - 10; wx += 14) {
            if (seededRand(wx * 0.3 + wy * 0.7) > 0.45) {
              ctx.fillRect(wx, wy, 5, 6);
            }
          }
        }
        ctx.fillStyle = '#0f1629';
      }

      // Iconic Frauenkirche twin onion domes
      drawFrauenkircheSilhouette(ctx, baseX + 206, horizonY + 2, 0.72, '#131b31', '#1f2b48', INK);

      // Iconic SWM Heizkraftwerk twin chimneys
      drawHeizkraftwerkSilhouette(ctx, baseX + 412, horizonY + 2, 0.68, '#131b31', '#dc2626', '#cbd5e1', INK);
    }

    // Night boulevard grassy/concrete verge flanking highway
    ctx.fillStyle = '#0d1321';
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // Perspective asphalt highway
    const roadTopHW = w * 0.14;
    const roadBotHW = w * 0.56;
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      horizonY,
      0,
      h,
      [
        [0, '#1a1f2e'],
        [0.4, '#141926'],
        [1, '#0c0f18'],
      ],
      '#141926'
    );
    ctx.beginPath();
    ctx.moveTo(vanishX - roadTopHW, horizonY);
    ctx.lineTo(vanishX + roadTopHW, horizonY);
    ctx.lineTo(vanishX + roadBotHW, h);
    ctx.lineTo(vanishX - roadBotHW, h);
    ctx.closePath();
    ctx.fill();

    // Subtle alternating highway curb blocks receding into perspective
    const curbSegs = 12;
    const curbPhase = (t * 4.2) % 1;
    for (let i = 0; i < curbSegs; i++) {
      const f0 = Math.pow(clamp((i + curbPhase) / curbSegs, 0, 1), 1.9);
      const f1 = Math.pow(clamp((i + curbPhase + 0.55) / curbSegs, 0, 1), 1.9);
      const y0 = horizonY + (h - horizonY) * f0;
      const y1 = horizonY + (h - horizonY) * f1;
      const hw0 = roadTopHW + (roadBotHW - roadTopHW) * f0;
      const hw1 = roadTopHW + (roadBotHW - roadTopHW) * f1;
      const cw0 = 4 + f0 * 14;
      const cw1 = 4 + f1 * 14;

      ctx.fillStyle = i % 2 === 0 ? '#475569' : '#1e293b';
      // Left curb
      ctx.beginPath();
      ctx.moveTo(vanishX - hw0 - cw0, y0);
      ctx.lineTo(vanishX - hw0, y0);
      ctx.lineTo(vanishX - hw1, y1);
      ctx.lineTo(vanishX - hw1 - cw1, y1);
      ctx.closePath();
      ctx.fill();
      // Right curb
      ctx.beginPath();
      ctx.moveTo(vanishX + hw0, y0);
      ctx.lineTo(vanishX + hw0 + cw0, y0);
      ctx.lineTo(vanishX + hw1 + cw1, y1);
      ctx.lineTo(vanishX + hw1, y1);
      ctx.closePath();
      ctx.fill();
    }

    // Crisp perspective road edge lines
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.34)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(vanishX - roadTopHW, horizonY);
    ctx.lineTo(vanishX - roadBotHW, h);
    ctx.moveTo(vanishX + roadTopHW, horizonY);
    ctx.lineTo(vanishX + roadBotHW, h);
    ctx.stroke();

    // Scrolling dashed lane dividers (3 lanes)
    for (const laneU of [-0.34, 0.34]) {
      const dashes = 9;
      const phase = (t * 4.2) % 1;
      for (let i = 0; i < dashes; i++) {
        const f0 = Math.pow(clamp((i + phase) / dashes, 0, 1), 1.9);
        const f1 = Math.pow(clamp((i + phase + 0.42) / dashes, 0, 1), 1.9);
        if (f1 <= f0) continue;
        const y0 = horizonY + (h - horizonY) * f0;
        const y1 = horizonY + (h - horizonY) * f1;
        const x0 = vanishX + (roadTopHW + (roadBotHW - roadTopHW) * f0) * laneU;
        const x1 = vanishX + (roadTopHW + (roadBotHW - roadTopHW) * f1) * laneU;
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
        ctx.lineWidth = 1.6 + f0 * 4.2;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
    }

    // Passing streetlights along both sides of boulevard
    const lamps = 5;
    const lampPhase = (t * 1.9) % 1;
    for (let i = 0; i < lamps; i++) {
      const f = Math.pow(clamp((i + lampPhase) / lamps, 0, 1), 2.1);
      if (f < 0.04) continue;
      const groundY = horizonY + (h - horizonY) * f;
      const hw = roadTopHW + (roadBotHW - roadTopHW) * f + (14 + f * 30);
      const poleH = 26 + f * (h * 0.56);
      const armLen = 8 + f * 26;

      for (const side of [-1, 1]) {
        const px = vanishX + side * hw;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2 + f * 4;
        ctx.beginPath();
        ctx.moveTo(px, groundY);
        ctx.lineTo(px, groundY - poleH);
        ctx.lineTo(px - side * armLen, groundY - poleH);
        ctx.stroke();

        // Warm sodium glow halo
        drawRadialGlow(
          ctx,
          px - side * armLen,
          groundY - poleH + 3,
          12 + f * 44,
          `rgba(251, 191, 36, ${0.14 + f * 0.2})`,
          'rgba(251, 191, 36, 0)'
        );
      }
    }

    // Faint horizon ink seam
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(w, horizonY);
    ctx.stroke();

    drawHalftoneCorners(ctx, w, h, INK, 0.14);
    drawReadabilityScrim(ctx, w, h, 0.12, 0.36, '7, 11, 26');
  } finally {
    ctx.restore();
  }
}

// ============================================================================
// 7. TETRIS — Mode-Aware Backdrop ('lab_synthesis' | 'smuggle_boat' | 'default')
// ============================================================================
export function drawTetrisBackdrop(ctx, w, h, mode = 'default', sec = 0) {
  if (!isValidFrame(ctx, w, h)) return;
  const t = normalizeTime(sec);
  const resolvedMode = mode === 'lab_synthesis' || mode === 'smuggle_boat' ? mode : 'default';
  ctx.save();
  try {
    if (resolvedMode === 'lab_synthesis') {
      // Brauküche / chemistry glazed ceramic lab tile wall
      ctx.fillStyle = safeLinearGrad(
        ctx,
        0,
        0,
        0,
        h,
        [
          [0, '#0c2123'],
          [0.55, '#122f30'],
          [1, '#09181a'],
        ],
        '#112c2d'
      );
      ctx.fillRect(0, 0, w, h);

      const tw = 44;
      const th = 26;
      for (let row = 0; row * th < h; row++) {
        const y = row * th;
        const off = (row % 2) * (tw * 0.5);
        for (let x = -off; x < w; x += tw) {
          ctx.fillStyle = seededRand(row * 17 + x) > 0.65 ? 'rgba(153, 246, 228, 0.055)' : 'rgba(20, 184, 166, 0.025)';
          ctx.fillRect(x + 2, y + 2, tw - 4, th - 4);
          ctx.strokeStyle = 'rgba(9, 13, 22, 0.45)';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(x, y, tw, th);
        }
      }

      // Copper & brass pressure pipes running along top and flanks
      const pipeColor = '#b45309';
      const pipeHighlight = '#f59e0b';
      // Top horizontal pipe
      ctx.fillStyle = safeLinearGrad(
        ctx,
        0,
        24,
        0,
        42,
        [
          [0, '#78350f'],
          [0.35, pipeHighlight],
          [1, '#451a03'],
        ],
        pipeColor
      );
      ctx.fillRect(0, 24, w, 16);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.strokeRect(0, 24, w, 16);

      // Vertical flanking pipes
      for (const px of [Math.max(18, w * 0.08), w - Math.max(34, w * 0.08 + 16)]) {
        ctx.fillStyle = safeLinearGrad(
          ctx,
          px,
          0,
          px + 16,
          0,
          [
            [0, '#78350f'],
            [0.35, pipeHighlight],
            [1, '#451a03'],
          ],
          pipeColor
        );
        ctx.fillRect(px, 24, 16, h);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.strokeRect(px, 24, 16, h);

        // Pipe flanges
        for (const fy of [76, h * 0.48, h * 0.78]) {
          ctx.fillStyle = '#92400e';
          ctx.fillRect(px - 4, fy, 24, 9);
          ctx.strokeRect(px - 4, fy, 24, 9);
        }

        // Brass pressure gauge mounted on upper flange
        const gx = px + 8;
        const gy = 112;
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.arc(gx, gy, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.arc(gx, gy, 13, 0, Math.PI * 2);
        ctx.fill();
        const needleAng = -0.8 + Math.sin(t * 2.1 + px) * 0.45;
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + Math.cos(needleAng) * 10, gy + Math.sin(needleAng) * 10);
        ctx.stroke();
      }

      // Flanking shelves with glowing amber/emerald flasks & bubbling beakers
      const shelfY = h * 0.72;
      for (const [side, liquid, glow] of [
        [-1, '#f59e0b', 'rgba(251, 191, 36, 0.25)'],
        [1, '#10b981', 'rgba(16, 185, 129, 0.25)'],
      ]) {
        const fx = side < 0 ? Math.max(70, w * 0.17) : w - Math.max(70, w * 0.17);
        // Shelf plank
        ctx.fillStyle = '#292524';
        ctx.fillRect(fx - 46, shelfY, 92, 10);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.strokeRect(fx - 46, shelfY, 92, 10);

        // Glow behind flask
        drawRadialGlow(ctx, fx, shelfY - 36, 68, glow, 'rgba(0,0,0,0)');

        // Erlenmeyer flask silhouette
        ctx.fillStyle = 'rgba(204, 251, 241, 0.14)';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(fx - 9, shelfY - 76);
        ctx.lineTo(fx - 9, shelfY - 52);
        ctx.lineTo(fx - 30, shelfY);
        ctx.lineTo(fx + 30, shelfY);
        ctx.lineTo(fx + 9, shelfY - 52);
        ctx.lineTo(fx + 9, shelfY - 76);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glowing bubbling liquid inside
        const bob = Math.sin(t * 2.2 + side) * 2.5;
        ctx.fillStyle = liquid;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.moveTo(fx - 17, shelfY - 30 + bob);
        ctx.lineTo(fx + 17, shelfY - 30 - bob);
        ctx.lineTo(fx + 27, shelfY - 2);
        ctx.lineTo(fx - 27, shelfY - 2);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;

        // Rising bubbles inside flask
        for (let bi = 0; bi < 4; bi++) {
          const bp = (t * 0.65 + bi * 0.25) % 1;
          const by = shelfY - 6 - bp * 26;
          const bx = fx + Math.sin(bp * 8 + bi) * 8;
          ctx.fillStyle = 'rgba(255,255,255,0.48)';
          ctx.beginPath();
          ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Gentle steam wisps rising from neck
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.18)';
        ctx.lineWidth = 3;
        for (let wi = 0; wi < 2; wi++) {
          const woff = Math.sin(t * 1.4 + wi * 2 + side) * 8;
          ctx.beginPath();
          ctx.moveTo(fx + (wi - 0.5) * 6, shelfY - 78);
          ctx.quadraticCurveTo(fx + woff, shelfY - 108, fx - woff * 0.7, shelfY - 138);
          ctx.stroke();
        }
      }
    } else if (resolvedMode === 'smuggle_boat') {
      // Harbor dusk sky & rippling deep-teal water
      const waterY = h * 0.76;
      ctx.fillStyle = safeLinearGrad(
        ctx,
        0,
        0,
        0,
        waterY,
        [
          [0, '#0a1428'],
          [0.55, '#132a3e'],
          [0.88, '#1f4452'],
          [1, '#31545c'],
        ],
        '#132a3e'
      );
      ctx.fillRect(0, 0, w, waterY);

      // Harbor gantry crane silhouette in midground
      const craneX = w * 0.18;
      ctx.strokeStyle = '#0f1d2e';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(craneX - 24, waterY);
      ctx.lineTo(craneX - 8, h * 0.16);
      ctx.lineTo(craneX + 18, h * 0.16);
      ctx.lineTo(craneX + 34, waterY);
      // Long angled harbor boom
      ctx.moveTo(craneX - 58, h * 0.24);
      ctx.lineTo(craneX + 165, h * 0.13);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(craneX - 8, h * 0.16);
      ctx.lineTo(craneX + 165, h * 0.13);
      ctx.moveTo(craneX + 122, h * 0.15);
      ctx.lineTo(craneX + 122, h * 0.36);
      ctx.stroke();

      // Stacked cargo container silhouettes on left & right piers
      const containers = [
        [w * 0.02, waterY - 82, 108, 42, '#7c2d12'],
        [w * 0.02, waterY - 40, 118, 40, '#1e3a5f'],
        [w * 0.84, waterY - 86, 118, 44, '#0f4c5c'],
        [w * 0.82, waterY - 42, 128, 42, '#854d0e'],
      ];
      for (const [cx, cy, cw, ch, col] of containers) {
        ctx.fillStyle = col;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.fillRect(cx, cy, cw, ch);
        ctx.strokeRect(cx, cy, cw, ch);
        ctx.strokeStyle = 'rgba(9, 13, 22, 0.38)';
        ctx.lineWidth = 1.6;
        for (let rx = cx + 10; rx < cx + cw - 6; rx += 10) {
          ctx.beginPath();
          ctx.moveTo(rx, cy + 4);
          ctx.lineTo(rx, cy + ch - 4);
          ctx.stroke();
        }
      }

      // Deep-teal rippling harbor water at bottom
      ctx.fillStyle = safeLinearGrad(
        ctx,
        0,
        waterY,
        0,
        h,
        [
          [0, '#0f3d4c'],
          [0.5, '#092a36'],
          [1, '#041720'],
        ],
        '#092a36'
      );
      ctx.fillRect(0, waterY, w, h - waterY);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, waterY);
      ctx.lineTo(w, waterY);
      ctx.stroke();

      // Animated water shimmer ripples
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.22)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 16; i++) {
        const ry = waterY + 12 + seededRand(i * 5.2) * (h - waterY - 18);
        const rx = ((seededRand(i * 8.1) * w + Math.sin(t * 1.4 + i) * 18) + w) % w;
        const rw = 24 + seededRand(i * 2.9) * 34;
        ctx.beginPath();
        ctx.moveTo(rx - rw * 0.5, ry);
        ctx.lineTo(rx + rw * 0.5, ry);
        ctx.stroke();
      }

      // Timber dock pilings framing bottom corners
      for (const px of [24, 62, w - 82, w - 44]) {
        const py = waterY - 52 + seededRand(px) * 18;
        ctx.fillStyle = '#3b291e';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.fillRect(px, py, 20, h - py);
        ctx.strokeRect(px, py, 20, h - py);
        // Piling top bevel
        ctx.fillStyle = '#573d2c';
        safeEllipse(ctx, px + 10, py, 10, 4);
        ctx.fill();
        ctx.stroke();
      }
    } else {
      // Default: Sendling workshop — warm pegboard, stacked wooden shipping crates, pendant lamp
      ctx.fillStyle = safeLinearGrad(
        ctx,
        0,
        0,
        0,
        h,
        [
          [0, '#1e1918'],
          [0.55, '#2b221e'],
          [1, '#171210'],
        ],
        '#231c19'
      );
      ctx.fillRect(0, 0, w, h);

      // Warm pegboard wall flanking sides
      const pegW = Math.min(w * 0.22, 190);
      const pegH = h * 0.54;
      for (const px of [16, w - pegW - 16]) {
        ctx.fillStyle = '#3a2d24';
        safeRoundRect(ctx, px, h * 0.14, pegW, pegH, 6);
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.fillStyle = 'rgba(9, 13, 22, 0.48)';
        for (let gx = px + 14; gx < px + pegW - 10; gx += 16) {
          for (let gy = h * 0.14 + 14; gy < h * 0.14 + pegH - 10; gy += 16) {
            ctx.beginPath();
            ctx.arc(gx, gy, 1.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        drawToolSilhouette(ctx, 'hammer', px + pegW * 0.34, h * 0.3, 30, '#4f3e32');
        drawToolSilhouette(ctx, 'wrench', px + pegW * 0.68, h * 0.32, 32, '#4f3e32');
      }

      // Hanging pendant lamp & warm cone
      const lx = w * 0.5;
      const ly = 36;
      ctx.save();
      ctx.fillStyle = safeLinearGrad(
        ctx,
        lx,
        ly,
        lx,
        h,
        [
          [0, 'rgba(251, 191, 36, 0.24)'],
          [0.55, 'rgba(245, 158, 11, 0.08)'],
          [1, 'rgba(245, 158, 11, 0)'],
        ],
        'rgba(251, 191, 36, 0.08)'
      );
      ctx.beginPath();
      ctx.moveTo(lx - 26, ly + 18);
      ctx.lineTo(lx + 26, ly + 18);
      ctx.lineTo(lx + w * 0.36, h);
      ctx.lineTo(lx - w * 0.36, h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, ly);
      ctx.stroke();
      ctx.fillStyle = '#3f3f46';
      ctx.beginPath();
      ctx.moveTo(lx - 34, ly + 20);
      ctx.quadraticCurveTo(lx, ly - 16, lx + 34, ly + 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(lx, ly + 19, 8, 0, Math.PI, false);
      ctx.fill();

      // Stacked wooden shipping crates on bottom flanks
      const crates = [
        [10, h - 86, 86, 86],
        [92, h - 62, 66, 62],
        [24, h - 154, 68, 68],
        [w - 98, h - 88, 88, 88],
        [w - 162, h - 60, 66, 60],
        [w - 90, h - 154, 66, 66],
      ];
      for (const [cx, cy, cw, ch] of crates) {
        ctx.fillStyle = '#6c492c';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.fillRect(cx, cy, cw, ch);
        ctx.strokeRect(cx, cy, cw, ch);
        // Inner border & diagonal cross brace
        ctx.fillStyle = '#563921';
        ctx.fillRect(cx + 8, cy + 8, cw - 16, ch - 16);
        ctx.strokeRect(cx + 8, cy + 8, cw - 16, ch - 16);
        ctx.beginPath();
        ctx.moveTo(cx + 8, cy + 8);
        ctx.lineTo(cx + cw - 8, cy + ch - 8);
        ctx.moveTo(cx + cw - 8, cy + 8);
        ctx.lineTo(cx + 8, cy + ch - 8);
        ctx.stroke();
      }
    }

    drawHalftoneCorners(ctx, w, h, INK, 0.14);
    drawReadabilityScrim(ctx, w, h, 0.16, 0.42, '9, 13, 22');
  } finally {
    ctx.restore();
  }
}

// ============================================================================
// 8. FRIEND QUEST — Mode-Aware Pop-Art Scenes ('bakery'|'rooftop'|'stage'|'park')
// ============================================================================
export function drawFriendQuestBackdrop(ctx, w, h, kind = 'park', sec = 0) {
  if (!isValidFrame(ctx, w, h)) return;
  const t = normalizeTime(sec);
  const resolved =
    kind === 'bakery' || kind === 'rooftop' || kind === 'stage' ? kind : 'park';
  ctx.save();
  try {
    if (resolved === 'bakery') {
      // Portuguese azulejo blue-white tiled wall
      const counterY = h * 0.72;
      ctx.fillStyle = '#2d1c14';
      ctx.fillRect(0, 0, w, h);

      const tile = 38;
      for (let y = 0; y < counterY; y += tile) {
        for (let x = 0; x < w; x += tile) {
          // Warm cream tile base (muted for good foreground readability)
          ctx.fillStyle = '#b9c4d1';
          ctx.fillRect(x, y, tile, tile);
          // Azulejo cobalt diamond quatrefoil motif
          ctx.strokeStyle = 'rgba(29, 78, 216, 0.45)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(x + tile * 0.5, y + 4);
          ctx.lineTo(x + tile - 4, y + tile * 0.5);
          ctx.lineTo(x + tile * 0.5, y + tile - 4);
          ctx.lineTo(x + 4, y + tile * 0.5);
          ctx.closePath();
          ctx.stroke();

          ctx.fillStyle = 'rgba(30, 64, 175, 0.42)';
          ctx.beginPath();
          ctx.arc(x + tile * 0.5, y + tile * 0.5, 5, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = 'rgba(9, 13, 22, 0.35)';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(x, y, tile, tile);
        }
      }

      // Central arched brick baking oven with warm ember glow
      const ox = w * 0.5;
      const ovenW = Math.min(w * 0.4, 300);
      const ovenTop = h * 0.24;
      const archR = ovenW * 0.5;
      const archCy = ovenTop + archR * 0.85;

      // Brick outer surround
      ctx.fillStyle = '#7c2d12';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ox - archR, counterY);
      ctx.lineTo(ox - archR, archCy);
      ctx.arc(ox, archCy, archR, Math.PI, 0, false);
      ctx.lineTo(ox + archR, counterY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner dark hearth arch
      const inR = archR * 0.72;
      ctx.fillStyle = '#1c0f0a';
      ctx.beginPath();
      ctx.moveTo(ox - inR, counterY);
      ctx.lineTo(ox - inR, archCy + 8);
      ctx.arc(ox, archCy + 8, inR, Math.PI, 0, false);
      ctx.lineTo(ox + inR, counterY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Warm pulsing ember glow inside oven
      const ember = 0.42 + 0.12 * Math.sin(t * 3.1);
      drawRadialGlow(ctx, ox, counterY - 22, inR * 1.15, `rgba(249, 115, 22, ${ember})`, 'rgba(249, 115, 22, 0)');
      drawRadialGlow(ctx, ox, counterY - 10, inR * 0.65, `rgba(253, 224, 71, ${ember * 0.8})`, 'rgba(251, 146, 60, 0)');

      // Hanging copper pans from top iron rack
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 26);
      ctx.lineTo(w * 0.28, 26);
      ctx.moveTo(w * 0.72, 26);
      ctx.lineTo(w, 26);
      ctx.stroke();

      const panXs = [w * 0.08, w * 0.17, w * 0.83, w * 0.92];
      for (let i = 0; i < panXs.length; i++) {
        const px = panXs[i];
        const r = i % 2 === 0 ? 22 : 17;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(px, 26);
        ctx.lineTo(px, 64);
        ctx.stroke();
        ctx.fillStyle = safeRadialGrad(
          ctx,
          px - r * 0.25,
          64 + r - r * 0.25,
          2,
          px,
          64 + r,
          r,
          [
            [0, '#fdba74'],
            [0.6, '#b45309'],
            [1, '#7c2d12'],
          ],
          '#b45309'
        );
        ctx.beginPath();
        ctx.arc(px, 64 + r, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Wooden pastry counter foreground
      ctx.fillStyle = safeLinearGrad(
        ctx,
        0,
        counterY,
        0,
        h,
        [
          [0, '#854d0e'],
          [0.14, '#713f12'],
          [1, '#3b210b'],
        ],
        '#5c3415'
      );
      ctx.fillRect(0, counterY, w, h - counterY);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, counterY);
      ctx.lineTo(w, counterY);
      ctx.stroke();
    } else if (resolved === 'rooftop') {
      // Munich golden-hour sunset skyline
      const parapetY = h * 0.72;
      ctx.fillStyle = safeLinearGrad(
        ctx,
        0,
        0,
        0,
        parapetY,
        [
          [0, '#1b1d42'],
          [0.4, '#6d2d57'],
          [0.72, '#c25949'],
          [1, '#e8a258'],
        ],
        '#6d2d57'
      );
      ctx.fillRect(0, 0, w, parapetY);

      // Soft low golden sun halo
      drawRadialGlow(ctx, w * 0.64, parapetY - 40, Math.min(w, h) * 0.34, 'rgba(254, 243, 199, 0.32)', 'rgba(251, 146, 60, 0)');

      // Distant Munich skyline featuring Frauenkirche twin onion domes
      ctx.fillStyle = '#2d1c36';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, parapetY);
      const roofs = [
        [0, -44],
        [0.08, -68],
        [0.16, -42],
        [0.24, -42],
        [0.26, -78],
        [0.34, -78],
        [0.36, -50],
        [0.48, -50],
        [0.52, -72],
        [0.6, -52],
        [0.74, -52],
        [0.78, -86],
        [0.86, -86],
        [0.88, -54],
        [1, -48],
      ];
      for (const [fxp, fyp] of roofs) {
        ctx.lineTo(w * fxp, parapetY + fyp);
      }
      ctx.lineTo(w, parapetY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      drawFrauenkircheSilhouette(ctx, w * 0.68, parapetY + 6, 0.72, '#341e3d', '#492a54', INK);

      // Overhead festoon string lights
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.quadraticCurveTo(w * 0.5, h * 0.22, w, 14);
      ctx.stroke();
      const bulbs = 11;
      for (let i = 1; i < bulbs; i++) {
        const u = i / bulbs;
        const bx = u * w;
        const by = (1 - u) * (1 - u) * 18 + 2 * (1 - u) * u * (h * 0.22) + u * u * 14;
        const twinkle = 0.55 + 0.2 * Math.sin(t * 2.3 + i * 1.4);
        drawRadialGlow(ctx, bx, by + 6, 22, `rgba(253, 224, 71, ${twinkle * 0.48})`, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = `rgba(254, 243, 199, ${twinkle})`;
        ctx.beginPath();
        ctx.arc(bx, by + 5, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Terrace parapet railing & floor
      ctx.fillStyle = '#20192b';
      ctx.fillRect(0, parapetY, w, h - parapetY);
      ctx.fillStyle = '#3b2c47';
      ctx.fillRect(0, parapetY, w, 14);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.strokeRect(0, parapetY, w, 14);

      // Potted terrace plants on left & right edges
      for (const side of [-1, 1]) {
        const px = side < 0 ? 48 : w - 48;
        const py = parapetY + 6;
        const sway = Math.sin(t * 1.2 + side) * 0.04;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(sway);
        ctx.fillStyle = '#1f4f3c';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        for (const [lx, ly, lr] of [
          [-16, -28, 16],
          [14, -32, 17],
          [0, -48, 18],
        ]) {
          ctx.beginPath();
          ctx.arc(lx, ly, lr, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
        // Terracotta pot
        ctx.fillStyle = '#9a3412';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(px - 18, py - 4);
        ctx.lineTo(px + 18, py - 4);
        ctx.lineTo(px + 12, py + 32);
        ctx.lineTo(px - 12, py + 32);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (resolved === 'stage') {
      // Careteria live music stage
      const floorY = h * 0.72;
      ctx.fillStyle = safeLinearGrad(
        ctx,
        0,
        0,
        0,
        floorY,
        [
          [0, '#0f071c'],
          [0.6, '#1b0d2e'],
          [1, '#120820'],
        ],
        '#140a24'
      );
      ctx.fillRect(0, 0, w, floorY);

      // Angled colorful spotlight beams sweeping softly
      const beams = [
        { x: w * 0.2, col: 'rgba(232, 121, 249, 0.2)', off: 0 },
        { x: w * 0.5, col: 'rgba(251, 191, 36, 0.16)', off: 1.5 },
        { x: w * 0.8, col: 'rgba(34, 211, 238, 0.2)', off: 3.1 },
      ];
      for (const b of beams) {
        const swing = Math.sin(t * 0.85 + b.off) * w * 0.14;
        ctx.save();
        ctx.fillStyle = safeLinearGrad(
          ctx,
          b.x,
          24,
          b.x + swing,
          floorY + 30,
          [
            [0, b.col],
            [1, 'rgba(0,0,0,0)'],
          ],
          b.col
        );
        ctx.beginPath();
        ctx.moveTo(b.x - 16, 24);
        ctx.lineTo(b.x + 16, 24);
        ctx.lineTo(b.x + swing + 95, floorY + 36);
        ctx.lineTo(b.x + swing - 95, floorY + 36);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Velvet stage curtains framing left & right
      const curW = Math.min(w * 0.16, 126);
      for (const side of [-1, 1]) {
        const sx = side < 0 ? 0 : w - curW;
        ctx.fillStyle = '#4c0d24';
        ctx.fillRect(sx, 0, curW, floorY + 18);
        const folds = 4;
        const fw = curW / folds;
        for (let f = 0; f < folds; f++) {
          ctx.fillStyle = f % 2 === 0 ? 'rgba(136, 19, 55, 0.65)' : 'rgba(36, 4, 16, 0.5)';
          ctx.fillRect(sx + f * fw, 0, fw, floorY + 18);
        }
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.6;
        ctx.strokeRect(sx, 0, curW, floorY + 18);
      }

      // Overhead lighting truss rig
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(w, 14);
      ctx.moveTo(0, 30);
      ctx.lineTo(w, 30);
      ctx.stroke();
      ctx.lineWidth = 1.6;
      for (let tx = 0; tx < w; tx += 28) {
        ctx.beginPath();
        ctx.moveTo(tx, 14);
        ctx.lineTo(tx + 14, 30);
        ctx.lineTo(tx + 28, 14);
        ctx.stroke();
      }

      // Wooden stage planks foreground
      ctx.fillStyle = safeLinearGrad(
        ctx,
        0,
        floorY,
        0,
        h,
        [
          [0, '#3a221b'],
          [1, '#1c100d'],
        ],
        '#2b1914'
      );
      ctx.fillRect(0, floorY, w, h - floorY);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, floorY);
      ctx.lineTo(w, floorY);
      ctx.stroke();

      // Subtle perspective wood plank seams
      ctx.strokeStyle = 'rgba(9, 13, 22, 0.5)';
      ctx.lineWidth = 1.6;
      for (let i = -5; i <= 5; i++) {
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + i * (w * 0.08), floorY);
        ctx.lineTo(w * 0.5 + i * (w * 0.14), h);
        ctx.stroke();
      }
    } else {
      // Default: 'park' — Englischer Garten canopy trees, sunlit meadow hill, winding gravel path, park lamps, drifting leaves
      const hillY = h * 0.56;
      ctx.fillStyle = safeLinearGrad(
        ctx,
        0,
        0,
        0,
        hillY + 30,
        [
          [0, '#234263'],
          [0.52, '#4a768e'],
          [1, '#8ba89c'],
        ],
        '#3d647c'
      );
      ctx.fillRect(0, 0, w, hillY + 40);

      // Sunlit meadow hill layers
      ctx.fillStyle = '#2d5c45';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, hillY + 18);
      ctx.quadraticCurveTo(w * 0.3, hillY - 38, w * 0.62, hillY + 8);
      ctx.quadraticCurveTo(w * 0.85, hillY + 26, w, hillY - 12);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1f4534';
      ctx.beginPath();
      ctx.moveTo(0, hillY + 44);
      ctx.quadraticCurveTo(w * 0.5, hillY + 10, w, hillY + 48);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // Winding gravel path receding into park
      ctx.fillStyle = '#78716c';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w * 0.44, hillY + 16);
      ctx.quadraticCurveTo(w * 0.36, h * 0.78, w * 0.24, h);
      ctx.lineTo(w * 0.74, h);
      ctx.quadraticCurveTo(w * 0.62, h * 0.78, w * 0.52, hillY + 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Layered Englischer Garten canopy trees framing left & right
      const trees = [
        { x: w * 0.08, y: hillY + 28, r: 58, col: '#183a2c' },
        { x: w * 0.22, y: hillY + 10, r: 44, col: '#224f3a' },
        { x: w * 0.8, y: hillY + 14, r: 48, col: '#224f3a' },
        { x: w * 0.94, y: hillY + 26, r: 62, col: '#183a2c' },
      ];
      for (const tr of trees) {
        // Trunk
        ctx.fillStyle = '#3b291e';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.fillRect(tr.x - 10, tr.y - 34, 20, 62);
        ctx.strokeRect(tr.x - 10, tr.y - 34, 20, 62);
        // Scalloped canopy clusters
        ctx.fillStyle = tr.col;
        for (const [ox, oy, rr] of [
          [-tr.r * 0.45, -tr.r * 0.95, tr.r * 0.6],
          [tr.r * 0.42, -tr.r * 0.92, tr.r * 0.58],
          [0, -tr.r * 1.25, tr.r * 0.72],
        ]) {
          ctx.beginPath();
          ctx.arc(tr.x + ox, tr.y + oy, rr, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // Warm wrought-iron park lamp posts
      for (const lx of [w * 0.28, w * 0.72]) {
        const ly = hillY + 56;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(lx, ly + 42);
        ctx.lineTo(lx, ly - 56);
        ctx.stroke();
        drawRadialGlow(ctx, lx, ly - 64, 48, 'rgba(253, 224, 71, 0.24)', 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = '#fef3c7';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(lx, ly - 62, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Subtle drifting leaf shapes
      ctx.fillStyle = 'rgba(134, 239, 172, 0.35)';
      for (let i = 0; i < 8; i++) {
        const lx = ((seededRand(i * 6.3) * w + t * (16 + i * 2.5)) % (w + 40)) - 20;
        const ly = (seededRand(i * 4.1) * h + t * 14 + Math.sin(t * 2 + i) * 14) % h;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(t * 0.9 + i);
        safeEllipse(ctx, 0, 0, 5.5, 2.8);
        ctx.fill();
        ctx.restore();
      }
    }

    drawHalftoneCorners(ctx, w, h, INK, 0.14);
    drawReadabilityScrim(ctx, w, h, 0.16, 0.4, '9, 13, 22');
  } finally {
    ctx.restore();
  }
}

// Local helper for Munich Olympiaturm silhouette (used by Rooftop Skee)
function drawOlympiaturmSilhouette(ctx, cx, baseY, scale = 1, bodyColor = '#251a33', accentColor = '#3f2852', beaconAlpha = 0.85) {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);

  // Tapered concrete shaft
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-11, 0);
  ctx.quadraticCurveTo(-6, -78, -4.5, -148);
  ctx.lineTo(4.5, -148);
  ctx.quadraticCurveTo(6, -78, 11, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lower observation basket pod
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.moveTo(-9, -110);
  ctx.lineTo(-19, -124);
  ctx.lineTo(-22, -134);
  ctx.lineTo(22, -134);
  ctx.lineTo(19, -124);
  ctx.lineTo(9, -110);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Upper revolving restaurant ring
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.rect(-15, -144, 30, 10);
  ctx.fill();
  ctx.stroke();

  // Warm window slits inside pod
  ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
  for (let wx = -14; wx <= 10; wx += 6) {
    ctx.fillRect(wx, -131, 3.5, 4);
  }

  // Upper collar & slender antenna mast
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.moveTo(-10, -144);
  ctx.lineTo(-4, -154);
  ctx.lineTo(4, -154);
  ctx.lineTo(10, -144);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = bodyColor;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, -154);
  ctx.lineTo(0, -214);
  ctx.stroke();

  // Red aviation beacon tip
  if (beaconAlpha > 0.05) {
    drawRadialGlow(ctx, 0, -214, 14, `rgba(248, 113, 113, ${beaconAlpha * 0.6})`, 'rgba(248, 113, 113, 0)');
    ctx.fillStyle = `rgba(254, 202, 202, ${beaconAlpha})`;
    ctx.beginPath();
    ctx.arc(0, -214, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// ============================================================================
// 9. ACOUSTIC VAULT — Brushed Steel Bank Vault & Safety Deposit Boxes
// ============================================================================
export function drawAcousticVaultBackdrop(ctx, w, h, nowMs = 0, dangerPulse = 0) {
  if (!isValidFrame(ctx, w, h)) return;
  const t = normalizeTime(nowMs) * 0.001;
  const pulse = clamp(Number.isFinite(dangerPulse) ? dangerPulse : 0, 0, 1);

  ctx.save();
  try {
    // Deep brushed steel vault wall gradient
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      0,
      0,
      h,
      [
        [0, '#18202c'],
        [0.42, '#273244'],
        [0.72, '#1e2736'],
        [1, '#0e131d'],
      ],
      '#1e2736'
    );
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal brushed-steel grain streaks
    ctx.save();
    for (let i = 0; i < 42; i++) {
      const sy = seededRand(i * 11.3) * h;
      const len = w * (0.28 + seededRand(i * 7.1) * 0.55);
      const sx = seededRand(i * 19.7) * (w - len * 0.5);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(226, 232, 240, 0.045)' : 'rgba(9, 13, 22, 0.14)';
      ctx.fillRect(sx, sy, len, 1.5);
    }
    ctx.restore();

    // Reinforced floor deck horizon
    const floorY = h * 0.8;
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      floorY,
      0,
      h,
      [
        [0, '#141a25'],
        [1, '#090d16'],
      ],
      '#101622'
    );
    ctx.fillRect(0, floorY, w, h - floorY);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.lineTo(w, floorY);
    ctx.stroke();

    // Hazard safety strip hugging the vault threshold
    drawHazardStrip(ctx, 0, floorY, w, Math.max(10, h * 0.024), '#d97706', '#161b26', 18);

    // Peripheral safety deposit box banks (left & right shadows)
    const bankW = clamp(w * 0.19, 88, 172);
    const bankTop = h * 0.1;
    const bankH = floorY - bankTop - 10;
    const boxRows = 7;
    const boxCols = 3;
    for (const side of [-1, 1]) {
      const bx = side < 0 ? 10 : w - bankW - 10;
      ctx.fillStyle = '#151c27';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      safeRoundRect(ctx, bx, bankTop, bankW, bankH, 6);
      ctx.fill();
      ctx.stroke();

      const cellW = (bankW - 16) / boxCols;
      const cellH = (bankH - 18) / boxRows;
      for (let r = 0; r < boxRows; r++) {
        for (let c = 0; c < boxCols; c++) {
          const cx = bx + 8 + c * cellW;
          const cy = bankTop + 9 + r * cellH;
          const isGold = seededRand((side + 2) * 31 + r * 13 + c * 5) > 0.62;
          ctx.fillStyle = isGold ? '#5c461a' : '#242e3f';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.6;
          ctx.fillRect(cx + 2, cy + 2, cellW - 4, cellH - 4);
          ctx.strokeRect(cx + 2, cy + 2, cellW - 4, cellH - 4);

          if (isGold) {
            // Subtle bullion sheen diagonal
            ctx.fillStyle = 'rgba(253, 224, 71, 0.2)';
            ctx.beginPath();
            ctx.moveTo(cx + 4, cy + 4);
            ctx.lineTo(cx + cellW * 0.58, cy + 4);
            ctx.lineTo(cx + 4, cy + cellH * 0.65);
            ctx.closePath();
            ctx.fill();
          }

          // Brass keyhole dot
          ctx.fillStyle = isGold ? '#fbbf24' : '#94a3b8';
          ctx.beginPath();
          ctx.arc(cx + cellW - 9, cy + cellH * 0.52, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = INK;
          ctx.fillRect(cx + cellW - 10, cy + cellH * 0.52, 2, 4);
        }
      }

      // Shadow overlay toward outer edges for depth
      ctx.fillStyle = safeLinearGrad(
        ctx,
        side < 0 ? bx : bx + bankW,
        0,
        side < 0 ? bx + bankW : bx,
        0,
        [
          [0, 'rgba(9, 13, 22, 0.58)'],
          [1, 'rgba(9, 13, 22, 0.08)'],
        ],
        'rgba(9, 13, 22, 0.3)'
      );
      ctx.fillRect(bx, bankTop, bankW, bankH);
    }

    // Central brushed-steel circular bank vault door frame
    const vcx = w * 0.5;
    const vcy = h * 0.44;
    const vr = Math.min(w * 0.28, h * 0.34, 210);

    // Recessed concrete/steel archway
    ctx.fillStyle = '#111722';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(vcx, vcy, vr + 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Brushed steel door plate ring
    ctx.fillStyle = safeLinearGrad(
      ctx,
      vcx - vr,
      vcy - vr,
      vcx + vr,
      vcy + vr,
      [
        [0, '#475569'],
        [0.45, '#334155'],
        [0.75, '#1e293b'],
        [1, '#0f172a'],
      ],
      '#334155'
    );
    ctx.beginPath();
    ctx.arc(vcx, vcy, vr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner recessed bevel ring
    ctx.fillStyle = '#243041';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(vcx, vcy, vr * 0.78, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Steel plate cross seams & brass rivets around perimeter
    ctx.strokeStyle = 'rgba(9, 13, 22, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(vcx - vr, vcy);
    ctx.lineTo(vcx + vr, vcy);
    ctx.moveTo(vcx, vcy - vr);
    ctx.lineTo(vcx, vcy + vr);
    ctx.stroke();

    const rivetCount = 16;
    for (let i = 0; i < rivetCount; i++) {
      const ang = (i / rivetCount) * Math.PI * 2;
      const rx = vcx + Math.cos(ang) * (vr * 0.89);
      const ry = vcy + Math.sin(ang) * (vr * 0.89);
      // Heavy locking lug every 45 deg
      if (i % 2 === 0) {
        ctx.save();
        ctx.translate(vcx + Math.cos(ang) * (vr * 1.02), vcy + Math.sin(ang) * (vr * 1.02));
        ctx.rotate(ang);
        ctx.fillStyle = '#94a3b8';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        ctx.fillRect(-10, -5.5, 20, 11);
        ctx.strokeRect(-10, -5.5, 20, 11);
        ctx.restore();
      }
      // Brass rivet head
      ctx.fillStyle = '#b45309';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(rx, ry, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(rx - 1.2, ry - 1.2, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Central vault handwheel silhouette (very subtly drifting)
    ctx.save();
    ctx.translate(vcx, vcy);
    ctx.rotate(Math.sin(t * 0.35) * 0.06);
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, vr * 0.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2;
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * (vr * 0.29), Math.sin(a) * (vr * 0.29));
      ctx.stroke();
    }
    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, vr * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Overhead cool vault lamp & brass sconce glows
    drawRadialGlow(ctx, vcx, h * 0.06, Math.min(w, h) * 0.42, 'rgba(186, 230, 253, 0.16)', 'rgba(186, 230, 253, 0)');
    for (const sx of [w * 0.24, w * 0.76]) {
      drawRadialGlow(ctx, sx, h * 0.18, Math.min(w, h) * 0.2, 'rgba(251, 191, 36, 0.12)', 'rgba(251, 191, 36, 0)');
    }

    // Halftone comic shading
    drawHalftoneOverlay(ctx, w, h, INK, 0.09, 13, 1.5);
    drawHalftoneCorners(ctx, w, h, INK, 0.16);
    drawReadabilityScrim(ctx, w, h, 0.16, 0.44, '9, 13, 22');

    // Pulsing red alarm vignette when dangerPulse > 0
    if (pulse > 0) {
      const alarmWave = 0.6 + 0.4 * Math.sin(t * 9.5);
      const a = clamp(pulse * alarmWave, 0, 1);
      ctx.save();
      ctx.fillStyle = safeRadialGrad(
        ctx,
        vcx,
        vcy,
        Math.min(w, h) * 0.16,
        vcx,
        vcy,
        Math.hypot(w, h) * 0.62,
        [
          [0, `rgba(220, 38, 38, ${a * 0.06})`],
          [0.58, `rgba(220, 38, 38, ${a * 0.24})`],
          [1, `rgba(185, 28, 28, ${a * 0.56})`],
        ],
        `rgba(220, 38, 38, ${a * 0.2})`
      );
      ctx.fillRect(0, 0, w, h);
      // Warning beacon flash along top edge
      drawRadialGlow(ctx, w * 0.5, 8, Math.min(w, h) * 0.34, `rgba(248, 113, 113, ${a * 0.42})`, 'rgba(248, 113, 113, 0)');
      ctx.restore();
    }
  } finally {
    ctx.restore();
  }
}

// ============================================================================
// 10. LOCKPICK — Mahogany & Steel Security Door Frame with Flashlight Cone
// ============================================================================
export function drawLockpickBackdrop(ctx, w, h, nowMs = 0, accentColor = '#fde047') {
  if (!isValidFrame(ctx, w, h)) return;
  const t = normalizeTime(nowMs) * 0.001;
  const accent = typeof accentColor === 'string' && accentColor.trim() ? accentColor : '#fde047';

  ctx.save();
  try {
    // Dark mahogany interior door slab backdrop
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      0,
      w,
      h,
      [
        [0, '#2b130e'],
        [0.45, '#471e15'],
        [0.75, '#36160f'],
        [1, '#1d0b08'],
      ],
      '#36160f'
    );
    ctx.fillRect(0, 0, w, h);

    // Subtle vertical mahogany wood grain striations
    ctx.save();
    for (let i = 0; i < 46; i++) {
      const gx = (i / 46) * w + (seededRand(i * 5.7) - 0.5) * 14;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(180, 90, 48, 0.14)' : 'rgba(9, 13, 22, 0.24)';
      ctx.lineWidth = 1.4 + seededRand(i * 2.9) * 1.8;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.bezierCurveTo(
        gx + (seededRand(i * 3.1) - 0.5) * 18,
        h * 0.33,
        gx + (seededRand(i * 6.3) - 0.5) * 18,
        h * 0.66,
        gx + (seededRand(i * 8.9) - 0.5) * 12,
        h
      );
      ctx.stroke();
    }
    ctx.restore();

    // Heavy brushed steel security door frame (left/right jambs + header)
    const jambW = clamp(w * 0.085, 34, 78);
    const headH = clamp(h * 0.095, 28, 56);
    ctx.fillStyle = safeLinearGrad(ctx, 0, 0, jambW, 0, [[0, '#1e293b'], [0.7, '#334155'], [1, '#0f172a']], '#1e293b');
    ctx.fillRect(0, 0, jambW, h);
    ctx.fillStyle = safeLinearGrad(ctx, w - jambW, 0, w, 0, [[0, '#0f172a'], [0.3, '#334155'], [1, '#1e293b']], '#1e293b');
    ctx.fillRect(w - jambW, 0, jambW, h);
    ctx.fillStyle = safeLinearGrad(ctx, 0, 0, 0, headH, [[0, '#1e293b'], [0.7, '#334155'], [1, '#0f172a']], '#1e293b');
    ctx.fillRect(0, 0, w, headH);

    // Steel frame ink outlines & security bolt heads
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, jambW, h);
    ctx.strokeRect(w - jambW, 0, jambW, h);
    ctx.strokeRect(0, 0, w, headH);

    // Heavy deadbolt hinges on left jamb
    for (const hy of [h * 0.25, h * 0.52, h * 0.79]) {
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      safeRoundRect(ctx, jambW - 14, hy - 22, 24, 44, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(jambW - 4, hy - 18, 6, 36);
    }

    // Recessed mahogany coffered panels framed by ornate brass escutcheon trim
    const innerX = jambW + 16;
    const innerW = w - (jambW + 16) * 2;
    const panelGap = 16;
    const upperY = headH + 18;
    const upperH = (h - upperY - 22 - panelGap) * 0.44;
    const lowerY = upperY + upperH + panelGap;
    const lowerH = h - lowerY - 22;

    for (const [py, ph] of [
      [upperY, upperH],
      [lowerY, lowerH],
    ]) {
      if (innerW <= 40 || ph <= 30) continue;
      // Outer brass molding
      ctx.fillStyle = '#85581d';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      safeRoundRect(ctx, innerX, py, innerW, ph, 10);
      ctx.fill();
      ctx.stroke();

      // Inner dark mahogany recess
      ctx.fillStyle = safeLinearGrad(
        ctx,
        innerX,
        py,
        innerX + innerW,
        py + ph,
        [
          [0, '#2a110c'],
          [0.5, '#3b1912'],
          [1, '#1f0c08'],
        ],
        '#2d130e'
      );
      safeRoundRect(ctx, innerX + 9, py + 9, innerW - 18, ph - 18, 6);
      ctx.fill();
      ctx.stroke();

      // Bright brass corner rosettes & inner fillet line
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.25)';
      ctx.lineWidth = 1.6;
      safeRoundRect(ctx, innerX + 16, py + 16, innerW - 32, ph - 32, 4);
      ctx.stroke();

      for (const [rx, ry] of [
        [innerX + 12, py + 12],
        [innerX + innerW - 12, py + 12],
        [innerX + 12, py + ph - 12],
        [innerX + innerW - 12, py + ph - 12],
      ]) {
        ctx.fillStyle = '#d97706';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(rx, ry, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(rx - 1.3, ry - 1.3, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Side brass escutcheon lockplate trim near right edge
    const plateX = w - jambW - 44;
    const plateY = h * 0.38;
    ctx.fillStyle = safeLinearGrad(ctx, plateX, plateY, plateX + 34, plateY + 120, [[0, '#d97706'], [0.5, '#f59e0b'], [1, '#78350f']], '#b45309');
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    safeRoundRect(ctx, plateX, plateY, 34, 118, 12);
    ctx.fill();
    ctx.stroke();
    // Subtle recessed keyhole silhouette
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(plateX + 17, plateY + 42, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(plateX + 14, plateY + 44);
    ctx.lineTo(plateX + 20, plateY + 44);
    ctx.lineTo(plateX + 22, plateY + 66);
    ctx.lineTo(plateX + 12, plateY + 66);
    ctx.closePath();
    ctx.fill();

    // Warm angled flashlight beam cone sweeping subtly across the door
    const swayX = Math.sin(t * 0.72) * w * 0.04;
    const swayY = Math.cos(t * 0.54) * h * 0.03;
    const originX = w * 0.09;
    const originY = h * 0.04;
    const targetX = w * 0.55 + swayX;
    const targetY = h * 0.54 + swayY;

    ctx.save();
    ctx.fillStyle = safeLinearGrad(
      ctx,
      originX,
      originY,
      targetX,
      targetY,
      [
        [0, 'rgba(254, 243, 199, 0.28)'],
        [0.45, 'rgba(253, 224, 71, 0.14)'],
        [1, 'rgba(253, 224, 71, 0)'],
      ],
      'rgba(253, 224, 71, 0.12)'
    );
    ctx.beginPath();
    ctx.moveTo(originX - 18, originY);
    ctx.lineTo(originX + 26, originY);
    ctx.lineTo(targetX + w * 0.24, targetY + h * 0.28);
    ctx.lineTo(targetX - w * 0.22, targetY + h * 0.16);
    ctx.closePath();
    ctx.fill();

    // Warm pool highlight at beam focus
    drawRadialGlow(ctx, targetX, targetY, Math.min(w, h) * 0.34, 'rgba(254, 243, 199, 0.14)', 'rgba(254, 243, 199, 0)');
    // Tiny accent rim sheen matching caller's lock accent
    ctx.globalAlpha = 0.1;
    drawRadialGlow(ctx, w * 0.5, h * 0.5, Math.min(w, h) * 0.26, accent, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 1;
    ctx.restore();

    // Halftone comic shading
    drawHalftoneOverlay(ctx, w, h, INK, 0.1, 12, 1.5);
    drawHalftoneCorners(ctx, w, h, INK, 0.18);
    drawReadabilityScrim(ctx, w, h, 0.14, 0.48, '9, 13, 22');
  } finally {
    ctx.restore();
  }
}

// ============================================================================
// 11. MEDIA MARKT — Glossy Red/Anthracite Electronics Megastore
// ============================================================================
export function drawMediaMarktBackdrop(ctx, w, h, nowMs = 0) {
  if (!isValidFrame(ctx, w, h)) return;
  const t = normalizeTime(nowMs) * 0.001;

  ctx.save();
  try {
    const horizonY = h * 0.54;
    const vanishX = w * 0.5;

    // Upper megastore back wall (crisp anthracite & red header fascia)
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      0,
      0,
      horizonY,
      [
        [0, '#171923'],
        [0.45, '#252836'],
        [1, '#1b1d28'],
      ],
      '#1e202d'
    );
    ctx.fillRect(0, 0, w, horizonY);

    // Bold megastore red top fascia banner
    const fasciaH = clamp(h * 0.145, 48, 86);
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      0,
      w,
      0,
      [
        [0, '#991b1b'],
        [0.5, '#dc2626'],
        [1, '#991b1b'],
      ],
      '#b91c1c'
    );
    ctx.fillRect(0, 0, w, fasciaH);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, fasciaH);
    ctx.lineTo(w, fasciaH);
    ctx.stroke();

    // Diagonal pop-art promo tech banners along top wall (pure geometric shapes, zero text)
    const bannerCount = 5;
    const bw = w / bannerCount;
    for (let i = 0; i < bannerCount; i++) {
      const bx = i * bw;
      if (i % 2 === 1) {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(bx + 12, 8);
        ctx.lineTo(bx + bw - 6, 8);
        ctx.lineTo(bx + bw - 18, fasciaH - 8);
        ctx.lineTo(bx, fasciaH - 8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Abstract tech icon inside banner (TV / speaker / lightning prism)
        const icx = bx + bw * 0.48;
        const icy = fasciaH * 0.5;
        ctx.fillStyle = i === 1 ? '#facc15' : '#38bdf8';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.fillRect(icx - 18, icy - 11, 36, 20);
        ctx.strokeRect(icx - 18, icy - 11, 36, 20);
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(icx - 14, icy + 5);
        ctx.lineTo(icx - 4, icy - 4);
        ctx.lineTo(icx + 4, icy + 3);
        ctx.lineTo(icx + 14, icy - 7);
        ctx.lineTo(icx + 14, icy + 5);
        ctx.closePath();
        ctx.fill();
      } else {
        // Bold slanted white/yellow accent chevron
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.beginPath();
        ctx.moveTo(bx + bw * 0.25, 0);
        ctx.lineTo(bx + bw * 0.42, 0);
        ctx.lineTo(bx + bw * 0.3, fasciaH);
        ctx.lineTo(bx + bw * 0.13, fasciaH);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Hanging LED ceiling light strips
    for (const lx of [w * 0.2, w * 0.5, w * 0.8]) {
      const ly = fasciaH + 14;
      drawRadialGlow(ctx, lx, ly + 8, Math.min(w, h) * 0.24, 'rgba(248, 250, 252, 0.14)', 'rgba(248, 250, 252, 0)');
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.fillRect(lx - 42, ly, 84, 6);
      ctx.strokeRect(lx - 42, ly, 84, 6);
    }

    // Electronics display shelves flanking left & right with LED shelf strips
    const shelfW = clamp(w * 0.25, 110, 220);
    const shelfTop = fasciaH + 34;
    const shelfBot = horizonY - 2;
    const tiers = 3;
    for (const side of [-1, 1]) {
      const sx = side < 0 ? 10 : w - shelfW - 10;
      ctx.fillStyle = '#181c26';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.fillRect(sx, shelfTop, shelfW, shelfBot - shelfTop);
      ctx.strokeRect(sx, shelfTop, shelfW, shelfBot - shelfTop);

      const th = (shelfBot - shelfTop) / tiers;
      for (let ti = 0; ti < tiers; ti++) {
        const ty = shelfTop + (ti + 1) * th;
        // Glowing LED shelf strip
        const stripCol = ti === 0 ? '#38bdf8' : ti === 1 ? '#ef4444' : '#f8fafc';
        ctx.fillStyle = stripCol;
        ctx.fillRect(sx + 4, ty - 5, shelfW - 8, 4);
        drawRadialGlow(ctx, sx + shelfW * 0.5, ty - 3, shelfW * 0.45, ti === 1 ? 'rgba(239, 68, 68, 0.16)' : 'rgba(56, 189, 248, 0.12)', 'rgba(0,0,0,0)');

        // Electronics boxes / monitor silhouettes sitting on shelf
        const items = 4;
        const iw = (shelfW - 16) / items;
        for (let k = 0; k < items; k++) {
          const ix = sx + 8 + k * iw + 3;
          const bh = th * (0.48 + seededRand(side * 13 + ti * 7 + k * 5) * 0.28);
          ctx.fillStyle = k % 2 === 0 ? '#272f40' : '#3b151e';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.6;
          ctx.fillRect(ix, ty - 5 - bh, iw - 6, bh);
          ctx.strokeRect(ix, ty - 5 - bh, iw - 6, bh);
          // Subtle screen glow rectangle
          if (k % 2 === 0) {
            ctx.fillStyle = `rgba(56, 189, 248, ${0.18 + 0.08 * Math.sin(t * 2 + k + ti)})`;
            ctx.fillRect(ix + 4, ty - 5 - bh + 5, iw - 14, Math.max(6, bh * 0.52));
          }
        }
      }
    }

    // Center aisle backlit promo wall screen (abstract equalizer bars)
    const wallW = Math.min(w * 0.34, 290);
    const wallH = (horizonY - fasciaH) * 0.62;
    const wx = (w - wallW) * 0.5;
    const wy = fasciaH + 34;
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    safeRoundRect(ctx, wx, wy, wallW, wallH, 8);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    safeRoundRect(ctx, wx + 4, wy + 4, wallW - 8, wallH - 8, 5);
    ctx.stroke();
    const bars = 9;
    const barGap = (wallW - 36) / bars;
    for (let b = 0; b < bars; b++) {
      const amp = 0.28 + 0.58 * (0.5 + 0.5 * Math.sin(t * 2.8 + b * 0.85));
      const bh = (wallH - 28) * amp;
      ctx.fillStyle = b % 2 === 0 ? 'rgba(239, 68, 68, 0.55)' : 'rgba(250, 204, 21, 0.45)';
      ctx.fillRect(wx + 18 + b * barGap, wy + wallH - 14 - bh, barGap * 0.62, bh);
    }

    // Glossy red/anthracite perspective tiled floor
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      horizonY,
      0,
      h,
      [
        [0, '#141720'],
        [0.45, '#1e222e'],
        [1, '#0d0f17'],
      ],
      '#181b25'
    );
    ctx.fillRect(0, horizonY, w, h - horizonY);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, horizonY, w, h - horizonY);
    ctx.clip();
    const rows = 6;
    const cols = 10;
    for (let r = 0; r < rows; r++) {
      const f0 = Math.pow(r / rows, 1.42);
      const f1 = Math.pow((r + 1) / rows, 1.42);
      const y0 = horizonY + (h - horizonY) * f0;
      const y1 = horizonY + (h - horizonY) * f1;
      for (let c = -2; c < cols + 2; c++) {
        const u0 = (c / cols - 0.5) * 2.2;
        const u1 = ((c + 1) / cols - 0.5) * 2.2;
        const s0 = 0.36 + f0 * 0.96;
        const s1 = 0.36 + f1 * 0.96;
        const x00 = vanishX + u0 * w * 0.5 * s0;
        const x10 = vanishX + u1 * w * 0.5 * s0;
        const x11 = vanishX + u1 * w * 0.5 * s1;
        const x01 = vanishX + u0 * w * 0.5 * s1;
        const isRedTile = (r + c + 12) % 3 === 0;
        const isLight = (r + c + 12) % 2 === 0;
        ctx.fillStyle = isRedTile
          ? 'rgba(185, 28, 28, 0.22)'
          : isLight
            ? 'rgba(148, 163, 184, 0.08)'
            : 'rgba(9, 13, 22, 0.26)';
        ctx.beginPath();
        ctx.moveTo(x00, y0);
        ctx.lineTo(x10, y0);
        ctx.lineTo(x11, y1);
        ctx.lineTo(x01, y1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(9, 13, 22, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }
    // Glossy overhead light reflection streaks on tiles
    ctx.fillStyle = 'rgba(248, 250, 252, 0.06)';
    for (const rx of [w * 0.22, w * 0.5, w * 0.78]) {
      ctx.beginPath();
      ctx.moveTo(rx - 20, horizonY);
      ctx.lineTo(rx + 20, horizonY);
      ctx.lineTo(rx + 58, h);
      ctx.lineTo(rx - 58, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Horizon floor seam
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(w, horizonY);
    ctx.stroke();

    // Subtle checkout security EAS gates flanking the foreground edges
    const gatePulse = 0.45 + 0.35 * Math.sin(t * 3.1);
    for (const side of [-1, 1]) {
      const gx = side < 0 ? 18 : w - 42;
      const gy = h * 0.56;
      const gw = 24;
      const gh = h * 0.34;
      drawRadialGlow(ctx, gx + gw * 0.5, gy + 10, 62, `rgba(239, 68, 68, ${gatePulse * 0.28})`, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      safeRoundRect(ctx, gx, gy, gw, gh, 8);
      ctx.fill();
      ctx.stroke();
      // Glowing red security LED bar at gate crown
      ctx.fillStyle = `rgba(248, 113, 113, ${0.45 + gatePulse * 0.5})`;
      safeRoundRect(ctx, gx + 4, gy + 5, gw - 8, 9, 4);
      ctx.fill();
    }

    drawHalftoneOverlay(ctx, w, h, INK, 0.08, 12, 1.5);
    drawHalftoneCorners(ctx, w, h, INK, 0.14);
    drawReadabilityScrim(ctx, w, h, 0.14, 0.42, '9, 13, 22');
  } finally {
    ctx.restore();
  }
}

// ============================================================================
// 12. PLAYGROUND — Sunny Sendlinger Park Lawn, Sandbox & Chestnut Trees
// ============================================================================
export function drawPlaygroundBackdrop(ctx, w, h, nowMs = 0) {
  if (!isValidFrame(ctx, w, h)) return;
  const t = normalizeTime(nowMs) * 0.001;

  ctx.save();
  try {
    const horizonY = h * 0.46;

    // Sunny Bavarian sky gradient
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      0,
      0,
      horizonY + 24,
      [
        [0, '#38bdf8'],
        [0.52, '#7dd3fc'],
        [1, '#fef3c7'],
      ],
      '#7dd3fc'
    );
    ctx.fillRect(0, 0, w, horizonY + 30);

    // Warm sun disk & radial glow
    const sunX = w * 0.78;
    const sunY = h * 0.16;
    drawRadialGlow(ctx, sunX, sunY, Math.min(w, h) * 0.3, 'rgba(254, 240, 138, 0.55)', 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(sunX, sunY, clamp(Math.min(w, h) * 0.065, 22, 42), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Soft puffy drifting clouds
    const clouds = [
      { bx: 0.18, by: 0.14, s: 1.0, spd: 8 },
      { bx: 0.5, by: 0.2, s: 0.82, spd: 5.5 },
      { bx: 0.88, by: 0.1, s: 0.75, spd: 6.5 },
    ];
    for (const cl of clouds) {
      const cx = ((cl.bx * w + t * cl.spd) % (w + 180)) - 90;
      const cy = cl.by * h;
      const s = cl.s;
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx - 22 * s, cy + 4 * s, 18 * s, 0, Math.PI * 2);
      ctx.arc(cx, cy - 8 * s, 24 * s, 0, Math.PI * 2);
      ctx.arc(cx + 24 * s, cy + 4 * s, 17 * s, 0, Math.PI * 2);
      ctx.fill();
      safeRoundRect(ctx, cx - 32 * s, cy + 4 * s, 64 * s, 18 * s, 8 * s);
      ctx.fill();
    }

    // Rolling Sendlinger park lawn layers
    ctx.fillStyle = '#4ade80';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 12);
    ctx.quadraticCurveTo(w * 0.28, horizonY - 26, w * 0.62, horizonY + 10);
    ctx.quadraticCurveTo(w * 0.84, horizonY + 26, w, horizonY - 6);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Foreground meadow tone
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      horizonY + 16,
      0,
      h,
      [
        [0, '#22c55e'],
        [0.6, '#16a34a'],
        [1, '#15803d'],
      ],
      '#16a34a'
    );
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 38);
    ctx.quadraticCurveTo(w * 0.5, horizonY + 6, w, horizonY + 36);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Subtle halftone texture across sunny lawn
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, horizonY + 6, w, h - horizonY);
    ctx.clip();
    drawHalftoneOverlay(ctx, w, h, '#064e3b', 0.14, 14, 1.8);
    ctx.restore();

    // Climbing frame & swing silhouettes on distant park hill
    ctx.save();
    const cfX = w * 0.34;
    const cfY = horizonY + 14;
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 3.5;
    // Geodesic climbing dome silhouette
    ctx.beginPath();
    ctx.arc(cfX, cfY, 34, Math.PI, 0, false);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cfX - 34, cfY);
    ctx.lineTo(cfX - 18, cfY - 29);
    ctx.lineTo(cfX + 18, cfY - 29);
    ctx.lineTo(cfX + 34, cfY);
    ctx.moveTo(cfX - 18, cfY - 29);
    ctx.lineTo(cfX, cfY);
    ctx.lineTo(cfX + 18, cfY - 29);
    ctx.stroke();

    // A-frame swing set silhouette
    const swX = w * 0.66;
    const swY = horizonY + 16;
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(swX - 42, swY);
    ctx.lineTo(swX - 28, swY - 46);
    ctx.lineTo(swX - 14, swY);
    ctx.moveTo(swX + 14, swY);
    ctx.lineTo(swX + 28, swY - 46);
    ctx.lineTo(swX + 42, swY);
    ctx.moveTo(swX - 28, swY - 46);
    ctx.lineTo(swX + 28, swY - 46);
    ctx.stroke();
    const swAng = Math.sin(t * 1.4) * 0.12;
    for (const ropeX of [-12, 12]) {
      ctx.save();
      ctx.translate(swX + ropeX, swY - 46);
      ctx.rotate(swAng + (ropeX > 0 ? 0.04 : -0.04));
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 32);
      ctx.stroke();
      ctx.fillStyle = '#14532d';
      ctx.fillRect(-5, 31, 10, 4);
      ctx.restore();
    }
    ctx.restore();

    // Chestnut trees framing left & right edges
    const trees = [
      { x: w * 0.07, y: horizonY + 58, r: 58, trunkH: 76, col: '#166534' },
      { x: w * 0.2, y: horizonY + 34, r: 42, trunkH: 56, col: '#15803d' },
      { x: w * 0.82, y: horizonY + 38, r: 46, trunkH: 60, col: '#15803d' },
      { x: w * 0.94, y: horizonY + 58, r: 62, trunkH: 78, col: '#166534' },
    ];
    for (const tr of trees) {
      const sway = Math.sin(t * 0.9 + tr.x * 0.02) * 3;
      // Trunk
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.fillRect(tr.x - 10, tr.y - tr.trunkH, 20, tr.trunkH + 14);
      ctx.strokeRect(tr.x - 10, tr.y - tr.trunkH, 20, tr.trunkH + 14);

      // Rounded chestnut canopy clusters
      ctx.fillStyle = tr.col;
      for (const [ox, oy, rr] of [
        [-tr.r * 0.48, -tr.trunkH - tr.r * 0.25, tr.r * 0.56],
        [tr.r * 0.48, -tr.trunkH - tr.r * 0.22, tr.r * 0.54],
        [0, -tr.trunkH - tr.r * 0.62, tr.r * 0.7],
      ]) {
        ctx.beginPath();
        ctx.arc(tr.x + ox + sway, tr.y + oy, rr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Subtle sun-lit leaf highlight
      ctx.fillStyle = 'rgba(134, 239, 172, 0.28)';
      ctx.beginPath();
      ctx.arc(tr.x + tr.r * 0.16 + sway, tr.y - tr.trunkH - tr.r * 0.78, tr.r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }

    // Wooden park benches flanking the mid-lawn
    for (const side of [-1, 1]) {
      const bx = side < 0 ? w * 0.13 : w * 0.87 - 78;
      const by = h * 0.6;
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.fillRect(bx + 8, by + 18, 7, 20);
      ctx.fillRect(bx + 63, by + 18, 7, 20);
      ctx.fillStyle = '#b45309';
      for (const slatY of [by, by + 10, by + 19]) {
        ctx.fillRect(bx, slatY, 78, 7);
        ctx.strokeRect(bx, slatY, 78, 7);
      }
    }

    // Cobblestone park path edging across lower foreground
    const cobbleY = h * 0.86;
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, cobbleY, w, h - cobbleY);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, cobbleY);
    ctx.lineTo(w, cobbleY);
    ctx.stroke();
    const stoneW = 34;
    for (let row = 0; row < 3; row++) {
      const ry = cobbleY + 4 + row * 19;
      if (ry > h) break;
      const offset = row % 2 === 0 ? 0 : stoneW * 0.5;
      for (let sx = -stoneW; sx < w + stoneW; sx += stoneW) {
        const tone = seededRand(row * 17 + sx * 0.3) > 0.5 ? '#cbd5e1' : '#64748b';
        ctx.fillStyle = tone;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        safeRoundRect(ctx, sx + offset + 2, ry, stoneW - 4, 15, 4);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Wooden sandbox border centered on lower lawn above cobblestones
    const sbW = clamp(w * 0.62, 220, 560);
    const sbH = clamp(h * 0.16, 48, 86);
    const sbX = (w - sbW) * 0.5;
    const sbY = cobbleY - sbH - 6;
    // Outer thick timber frame
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    safeRoundRect(ctx, sbX, sbY, sbW, sbH, 8);
    ctx.fill();
    ctx.stroke();
    // Sand fill inside
    ctx.fillStyle = safeLinearGrad(
      ctx,
      sbX,
      sbY + 12,
      sbX,
      sbY + sbH - 12,
      [
        [0, '#fde68a'],
        [1, '#f59e0b'],
      ],
      '#fcd34d'
    );
    safeRoundRect(ctx, sbX + 12, sbY + 12, sbW - 24, sbH - 24, 4);
    ctx.fill();
    ctx.stroke();
    // Subtle corner wood miter lines
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sbX, sbY);
    ctx.lineTo(sbX + 12, sbY + 12);
    ctx.moveTo(sbX + sbW, sbY);
    ctx.lineTo(sbX + sbW - 12, sbY + 12);
    ctx.moveTo(sbX, sbY + sbH);
    ctx.lineTo(sbX + 12, sbY + sbH - 12);
    ctx.moveTo(sbX + sbW, sbY + sbH);
    ctx.lineTo(sbX + sbW - 12, sbY + sbH - 12);
    ctx.stroke();

    drawHalftoneCorners(ctx, w, h, INK, 0.12);
    drawReadabilityScrim(ctx, w, h, 0.08, 0.28, '9, 13, 22');
  } finally {
    ctx.restore();
  }
}

// ============================================================================
// 13. ROOFTOP SKEE — Warm Sunset Munich Rooftop Terrace
// ============================================================================
export function drawRooftopSkeeBackdrop(ctx, w, h, nowMs = 0) {
  if (!isValidFrame(ctx, w, h)) return;
  const t = normalizeTime(nowMs) * 0.001;

  ctx.save();
  try {
    const horizonY = h * 0.62;

    // Warm sunset / twilight Munich sky gradient
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      0,
      0,
      horizonY,
      [
        [0, '#1e1b4b'],
        [0.34, '#581c5f'],
        [0.64, '#be3e58'],
        [0.86, '#ea7d4b'],
        [1, '#fde68a'],
      ],
      '#581c5f'
    );
    ctx.fillRect(0, 0, w, horizonY + 4);

    // Subtle twilight stars near zenith
    for (let i = 0; i < 20; i++) {
      const sx = seededRand(i * 14.3) * w;
      const sy = seededRand(i * 8.1) * horizonY * 0.42;
      const tw = 0.28 + 0.4 * (0.5 + 0.5 * Math.sin(t * 2.1 + i * 1.9));
      ctx.fillStyle = `rgba(254, 249, 195, ${tw})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 3 === 0 ? 1.8 : 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm low sunset sun halo & disk
    const sunX = w * 0.5;
    const sunY = horizonY - h * 0.12;
    drawRadialGlow(ctx, sunX, sunY, Math.min(w, h) * 0.42, 'rgba(254, 240, 138, 0.42)', 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(sunX, sunY, clamp(Math.min(w, h) * 0.1, 32, 62), 0, Math.PI * 2);
    ctx.fill();

    // Distant Munich Altstadt roofline silhouette
    ctx.fillStyle = '#2c1638';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    const roofs = [
      [0, -34],
      [0.07, -58],
      [0.14, -40],
      [0.2, -74],
      [0.29, -74],
      [0.32, -48],
      [0.43, -44],
      [0.47, -66],
      [0.54, -66],
      [0.57, -42],
      [0.68, -46],
      [0.72, -72],
      [0.82, -62],
      [0.86, -42],
      [0.93, -64],
      [1, -46],
    ];
    for (const [fx, fy] of roofs) {
      ctx.lineTo(w * fx, horizonY + fy);
    }
    ctx.lineTo(w, horizonY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Iconic Munich landmarks on horizon: Frauenkirche & Olympiaturm
    drawFrauenkircheSilhouette(ctx, w * 0.24, horizonY + 4, clamp(h / 520, 0.52, 0.9), '#2b1636', '#4a2356', INK);
    const beacon = 0.5 + 0.5 * Math.sin(t * 3.8);
    drawOlympiaturmSilhouette(ctx, w * 0.77, horizonY + 6, clamp(h / 520, 0.56, 0.95), '#251430', '#44204e', beacon);

    // Rooftop terrace glass/steel parapet & glowing neon lounge bar trim
    const barY = horizonY;
    ctx.fillStyle = '#1f172b';
    ctx.fillRect(0, barY, w, 16);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.strokeRect(0, barY, w, 16);

    // Neon lounge bar edge trim (magenta + cyan alternating dual tube)
    const neonGlow = 0.75 + 0.25 * Math.sin(t * 2.2);
    ctx.save();
    ctx.strokeStyle = `rgba(244, 114, 182, ${neonGlow})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, barY + 18);
    ctx.lineTo(w * 0.52, barY + 18);
    ctx.stroke();
    ctx.strokeStyle = `rgba(34, 211, 238, ${neonGlow})`;
    ctx.beginPath();
    ctx.moveTo(w * 0.52, barY + 18);
    ctx.lineTo(w, barY + 18);
    ctx.stroke();
    drawRadialGlow(ctx, w * 0.25, barY + 20, w * 0.22, 'rgba(244, 114, 182, 0.16)', 'rgba(244, 114, 182, 0)');
    drawRadialGlow(ctx, w * 0.75, barY + 20, w * 0.22, 'rgba(34, 211, 238, 0.16)', 'rgba(34, 211, 238, 0)');
    ctx.restore();

    // Wooden boardwalk planks perspective deck floor
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      barY + 18,
      0,
      h,
      [
        [0, '#3b241c'],
        [0.5, '#4a2c20'],
        [1, '#22120d'],
      ],
      '#3b241c'
    );
    ctx.fillRect(0, barY + 18, w, h - (barY + 18));

    // Perspective boardwalk plank lines
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, barY + 18, w, h - (barY + 18));
    ctx.clip();
    for (let i = -8; i <= 8; i++) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + i * (w * 0.055), barY + 18);
      ctx.lineTo(w * 0.5 + i * (w * 0.125), h);
      ctx.stroke();
    }
    // Cross plank joints & subtle neon bounce highlight
    for (const fy of [0.22, 0.52, 0.8]) {
      const py = barY + 18 + (h - (barY + 18)) * fy;
      ctx.strokeStyle = 'rgba(9, 13, 22, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
      ctx.stroke();
    }
    ctx.restore();

    // Overhead warm festoon string lights framing top corners
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 22);
    ctx.quadraticCurveTo(w * 0.5, h * 0.14, w, 20);
    ctx.stroke();
    const bulbs = 11;
    for (let i = 1; i < bulbs; i++) {
      const u = i / bulbs;
      const bx = u * w;
      const by = (1 - u) * (1 - u) * 22 + 2 * (1 - u) * u * (h * 0.14) + u * u * 20;
      const tw = 0.65 + 0.25 * Math.sin(t * 2.4 + i * 1.3);
      drawRadialGlow(ctx, bx, by + 5, 24, `rgba(253, 224, 71, ${tw * 0.4})`, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = `rgba(254, 243, 199, ${tw})`;
      ctx.beginPath();
      ctx.arc(bx, by + 5, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    drawHalftoneOverlay(ctx, w, h, INK, 0.08, 12, 1.4);
    drawHalftoneCorners(ctx, w, h, INK, 0.15);
    drawReadabilityScrim(ctx, w, h, 0.1, 0.36, '15, 10, 28');
  } finally {
    ctx.restore();
  }
}

// ============================================================================
// 14. STREET SHOOTOUT — Munich Night Alley with Neon Glows & Police Light Bars
// ============================================================================
export function drawStreetShootoutBackdrop(ctx, w, h, nowMs = 0) {
  if (!isValidFrame(ctx, w, h)) return;
  const t = normalizeTime(nowMs) * 0.001;

  ctx.save();
  try {
    const horizonY = h * 0.62;
    const vanishX = w * 0.5;

    // Deep Munich night sky sliver above alley rooflines
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      0,
      0,
      horizonY,
      [
        [0, '#070a14'],
        [0.55, '#12192e'],
        [1, '#1e2438'],
      ],
      '#101728'
    );
    ctx.fillRect(0, 0, w, horizonY);

    // Distant alley end wall & faint Altstadt silhouettes
    ctx.fillStyle = '#141926';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.fillRect(w * 0.24, h * 0.2, w * 0.52, horizonY - h * 0.2);
    ctx.strokeRect(w * 0.24, h * 0.2, w * 0.52, horizonY - h * 0.2);

    // Faint apartment windows glowing warmly on far alley building
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        const lit = seededRand(r * 11 + c * 7) > 0.45;
        ctx.fillStyle = lit ? 'rgba(251, 191, 36, 0.26)' : 'rgba(9, 13, 22, 0.55)';
        ctx.fillRect(w * 0.31 + c * (w * 0.1), h * 0.25 + r * (h * 0.09), w * 0.055, h * 0.055);
      }
    }

    // Flanking dark brick storefronts converging in perspective
    for (const side of [-1, 1]) {
      const innerX = side < 0 ? w * 0.26 : w * 0.74;
      const outerX = side < 0 ? 0 : w;
      const topOuterY = h * 0.02;
      const topInnerY = h * 0.22;

      ctx.fillStyle = side < 0 ? '#241821' : '#1b1c29';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(outerX, topOuterY);
      ctx.lineTo(innerX, topInnerY);
      ctx.lineTo(innerX, horizonY);
      ctx.lineTo(outerX, h * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle brick course texture strokes
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(9, 13, 22, 0.35)';
      ctx.lineWidth = 1.4;
      for (let by = topOuterY; by < h * 0.8; by += 14) {
        ctx.beginPath();
        ctx.moveTo(outerX, by);
        ctx.lineTo(innerX, by + (horizonY - h * 0.8) * ((by - topOuterY) / (h * 0.8)));
        ctx.stroke();
      }
      ctx.restore();

      // Dark shuttered storefront awning & window on each side
      const awX = side < 0 ? w * 0.04 : w * 0.79;
      const awW = w * 0.17;
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.fillRect(awX, h * 0.44, awW, h * 0.22);
      ctx.strokeRect(awX, h * 0.44, awW, h * 0.22);
      // Roll-up steel shutter ribs
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1.4;
      for (let sy = h * 0.46; sy < h * 0.65; sy += 9) {
        ctx.beginPath();
        ctx.moveTo(awX + 3, sy);
        ctx.lineTo(awX + awW - 3, sy);
        ctx.stroke();
      }

      // Pure geometric neon sign glow mounted high on brick wall (zero text)
      const nx = side < 0 ? w * 0.11 : w * 0.89;
      const ny = h * 0.27;
      const flick = 0.78 + 0.22 * Math.sin(t * (side < 0 ? 5.2 : 3.9) + (side < 0 ? 0 : 1.7));
      const neonCol = side < 0 ? '#ec4899' : '#22d3ee';
      const glowRgba = side < 0 ? `rgba(236, 72, 153, ${flick * 0.34})` : `rgba(34, 211, 238, ${flick * 0.34})`;
      drawRadialGlow(ctx, nx, ny, Math.min(w, h) * 0.24, glowRgba, 'rgba(0,0,0,0)');

      ctx.strokeStyle = neonCol;
      ctx.lineWidth = 3.5;
      ctx.globalAlpha = flick;
      if (side < 0) {
        // Neon diamond frame
        ctx.beginPath();
        ctx.moveTo(nx, ny - 22);
        ctx.lineTo(nx + 28, ny);
        ctx.lineTo(nx, ny + 22);
        ctx.lineTo(nx - 28, ny);
        ctx.closePath();
        ctx.stroke();
      } else {
        // Neon stacked bar frame
        ctx.strokeRect(nx - 28, ny - 16, 56, 32);
        ctx.beginPath();
        ctx.moveTo(nx - 18, ny);
        ctx.lineTo(nx + 18, ny);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // Wet asphalt alley street floor
    ctx.fillStyle = safeLinearGrad(
      ctx,
      0,
      horizonY,
      0,
      h,
      [
        [0, '#111622'],
        [0.45, '#171d2c'],
        [1, '#090d16'],
      ],
      '#121826'
    );
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // Subtle alley center curb/perspective seams
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(w * 0.26, horizonY);
    ctx.lineTo(0, h * 0.8);
    ctx.moveTo(w * 0.74, horizonY);
    ctx.lineTo(w, h * 0.8);
    ctx.moveTo(w * 0.26, horizonY);
    ctx.lineTo(w * 0.74, horizonY);
    ctx.stroke();

    // Dashed faded street lane stripe receding to vanish point
    ctx.save();
    safeLineDash(ctx, [16, 14]);
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.16)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(vanishX, horizonY + 4);
    ctx.lineTo(vanishX, h);
    ctx.stroke();
    safeLineDash(ctx, []);
    ctx.restore();

    // Faint alternating red/blue police light bar reflections on wet asphalt
    const redPhase = Math.max(0, Math.sin(t * 6.5));
    const bluePhase = Math.max(0, Math.sin(t * 6.5 + Math.PI));
    drawRadialGlow(
      ctx,
      w * 0.22,
      h * 0.82,
      Math.min(w, h) * 0.36,
      `rgba(239, 68, 68, ${0.12 + redPhase * 0.2})`,
      'rgba(239, 68, 68, 0)'
    );
    drawRadialGlow(
      ctx,
      w * 0.78,
      h * 0.82,
      Math.min(w, h) * 0.36,
      `rgba(59, 130, 246, ${0.12 + bluePhase * 0.2})`,
      'rgba(59, 130, 246, 0)'
    );

    // Glistening wet asphalt puddle streaks
    for (let i = 0; i < 12; i++) {
      const py = horizonY + 14 + seededRand(i * 9.3) * (h - horizonY - 22);
      const pw = 48 + seededRand(i * 4.7) * (w * 0.22);
      const px = seededRand(i * 15.1) * (w - pw);
      const isLeft = px + pw * 0.5 < w * 0.5;
      ctx.fillStyle = isLeft
        ? `rgba(244, 114, 182, ${0.06 + redPhase * 0.08})`
        : `rgba(56, 189, 248, ${0.06 + bluePhase * 0.08})`;
      safeEllipse(ctx, px + pw * 0.5, py, pw * 0.5, 3 + seededRand(i * 2.1) * 3.5);
      ctx.fill();
    }

    drawHalftoneOverlay(ctx, w, h, INK, 0.1, 12, 1.5);
    drawHalftoneCorners(ctx, w, h, INK, 0.18);
    drawReadabilityScrim(ctx, w, h, 0.14, 0.44, '9, 13, 22');
  } finally {
    ctx.restore();
  }
}
