// Project Love Fighter – Neo-Retro Pop-Art Micro-Challenge Vignettes & Cover Props
// Bold #090d16 ink outlines, subtle halftone corner dots, depth layering, dark center readability vignette.
// Strictly NO comic onomatopoeia words and NO speech bubbles.

export const MICRO_THEMES = {
  tum_laser: {
    id: 'tum_laser',
    label: 'TUM Kybernetik-Labor',
    accent: '#22d3ee',
    bgTop: '#071426',
    bgBottom: '#0c213d',
    rimColor: '#38bdf8',
  },
  shaman_icetub: {
    id: 'shaman_icetub',
    label: 'Dschungel-Eistonne',
    accent: '#67e8f9',
    bgTop: '#0b1e24',
    bgBottom: '#132a22',
    rimColor: '#f59e0b',
  },
  monika_bakery: {
    id: 'monika_bakery',
    label: 'Monikas Backstube',
    accent: '#f59e0b',
    bgTop: '#3e2516',
    bgBottom: '#23160f',
    rimColor: '#fde68a',
  },
  mcfit_gym: {
    id: 'mcfit_gym',
    label: 'McFit Eisenkammer',
    accent: '#facc15',
    bgTop: '#181c26',
    bgBottom: '#0d1017',
    rimColor: '#eab308',
  },
  braukueche: {
    id: 'braukueche',
    label: 'Brauküche & Kessel',
    accent: '#34d399',
    bgTop: '#241612',
    bgBottom: '#0d1c1a',
    rimColor: '#f97316',
  },
  sendling_loft: {
    id: 'sendling_loft',
    label: 'Sendling Dachgeschoss',
    accent: '#a78bfa',
    bgTop: '#14132b',
    bgBottom: '#201828',
    rimColor: '#fbbf24',
  },
  festival_stage: {
    id: 'festival_stage',
    label: 'Festival-Bühne',
    accent: '#e879f9',
    bgTop: '#160926',
    bgBottom: '#081526',
    rimColor: '#22d3ee',
  },
  bank_vault: {
    id: 'bank_vault',
    label: 'Tresor & Nachtgasse',
    accent: '#fbbf24',
    bgTop: '#121a2a',
    bgBottom: '#090d16',
    rimColor: '#ef4444',
  },
};

function resolveThemeObj(theme) {
  if (!theme) return MICRO_THEMES.bank_vault;
  if (typeof theme === 'string') return MICRO_THEMES[theme] || MICRO_THEMES.bank_vault;
  return MICRO_THEMES[theme.id] || theme;
}

export function resolveMicroChallengeTheme(challengeSpec = {}, buildingId = '') {
  const spec = challengeSpec && typeof challengeSpec === 'object' ? challengeSpec : {};
  const bid = String(buildingId || '').toLowerCase();
  const title = String(spec.title || '').toLowerCase();
  const subtitle = String(spec.subtitle || '').toLowerCase();
  const kind = String(spec.kind || '').toLowerCase();
  const hay = `${bid} ${title} ${subtitle} ${kind}`;

  if (
    bid.includes('tum') ||
    /kybernetik|labor|hörsaal|hoersaal/.test(hay)
  ) {
    return MICRO_THEMES.tum_laser;
  }
  if (
    bid.includes('retreat') ||
    /schamane|dschungel|eistonne|krieger/.test(hay)
  ) {
    return MICRO_THEMES.shaman_icetub;
  }
  if (
    bid.includes('monika') ||
    /kuchen|geduld/.test(hay)
  ) {
    return MICRO_THEMES.monika_bakery;
  }
  if (
    bid.includes('mcfit') ||
    /hantel|fitness/.test(hay)
  ) {
    return MICRO_THEMES.mcfit_gym;
  }
  if (
    bid.includes('braukueche') ||
    /braukessel|synthese/.test(hay)
  ) {
    return MICRO_THEMES.braukueche;
  }
  if (
    bid.includes('sendling') ||
    /rollküche|rollkueche|dachgeschoss/.test(hay)
  ) {
    return MICRO_THEMES.sendling_loft;
  }
  if (
    bid.includes('club_lehmann') ||
    bid.includes('isle_of_summer') ||
    bid.includes('oktoberfest') ||
    /techno|beat|bühne|buehne/.test(hay)
  ) {
    return MICRO_THEMES.festival_stage;
  }
  if (
    bid.includes('bank') ||
    bid.includes('juwelier') ||
    bid.includes('polizei') ||
    kind === 'tactical_shootout' ||
    /asservatenkammer|überfall|ueberfall|tresor/.test(hay)
  ) {
    return MICRO_THEMES.bank_vault;
  }
  if (kind === 'balance_meter') {
    return MICRO_THEMES.tum_laser;
  }
  return MICRO_THEMES.bank_vault;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, rad);
    return;
  }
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

function drawHazardStripeBand(ctx, x, y, w, h, c1 = '#facc15', c2 = '#111827', stripeW = 14) {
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
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, w, h);
}

function drawHalftoneCorners(ctx, w, h, color, alpha = 0.14) {
  ctx.save();
  ctx.fillStyle = color;
  const step = 11;
  const reachX = Math.min(130, w * 0.24);
  const reachY = Math.min(96, h * 0.28);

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
        const r = (1 - d) * 3.1;
        if (r < 0.65) continue;
        ctx.globalAlpha = alpha * (1 - d * 0.65);
        ctx.beginPath();
        ctx.arc(cx + dx * (ix + 7), cy + dy * (iy + 7), r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawCenterReadabilityVignette(ctx, w, h, rimColor = '#090d16') {
  ctx.save();
  const cx = w * 0.5;
  const cy = h * 0.5;
  const maxR = Math.hypot(w, h) * 0.55;

  // Subtle dark center wash so bright foreground elements stay crisp
  const center = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.08, cx, cy, Math.max(w, h) * 0.52);
  center.addColorStop(0, 'rgba(9, 13, 22, 0.34)');
  center.addColorStop(0.65, 'rgba(9, 13, 22, 0.16)');
  center.addColorStop(1, 'rgba(9, 13, 22, 0.54)');
  ctx.fillStyle = center;
  ctx.fillRect(0, 0, w, h);

  // Subtle colored corner edge glow
  const rim = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.34, cx, cy, maxR);
  rim.addColorStop(0, 'rgba(0,0,0,0)');
  rim.addColorStop(1, `${rimColor}22`);
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function drawTumLaser(ctx, w, h, t) {
  // Tiered lecture hall wall panels
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const px = i * (w * 0.11);
    const pw = w * 0.095;
    roundRectPath(ctx, px - 4, 18 + i * 6, pw, h * 0.54, 4);
    ctx.fill();
    ctx.stroke();

    const rx = w - px - pw + 4;
    roundRectPath(ctx, rx, 18 + i * 6, pw, h * 0.54, 4);
    ctx.fill();
    ctx.stroke();
  }

  // Oscilloscope grid
  ctx.save();
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.13)';
  ctx.lineWidth = 1;
  const gStep = 28;
  for (let x = gStep; x < w; x += gStep) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = gStep; y < h; y += gStep) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Animated oscilloscope trace near upper-mid band
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const baseY = h * 0.22;
  for (let x = 36; x <= w - 36; x += 6) {
    const env = Math.sin((x / w) * Math.PI);
    const y = baseY + Math.sin(x * 0.045 - t * 3.8) * 12 * env + Math.sin(x * 0.11 + t * 2.1) * 4 * env;
    if (x === 36) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();

  // Floor horizon & yellow/black warning stripes
  ctx.fillStyle = '#0c1626';
  ctx.fillRect(0, h - 42, w, 42);
  drawHazardStripeBand(ctx, 0, h - 18, w, 14, '#facc15', '#0b1220', 14);
  drawHazardStripeBand(ctx, 0, 0, w, 8, '#22d3ee', '#090d16', 18);

  // Left & Right Laser Emitter Housings
  const pulse = 0.55 + 0.45 * Math.sin(t * 5.2);
  const emitterYs = [h * 0.34, h * 0.62];
  for (const ey of emitterYs) {
    for (const side of [-1, 1]) {
      const isLeft = side === -1;
      const bx = isLeft ? 0 : w - 30;
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3;
      roundRectPath(ctx, bx, ey - 17, 30, 34, 5);
      ctx.fill();
      ctx.stroke();

      // Cooling fins
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(isLeft ? 4 : w - 26, ey - 10, 22, 4);
      ctx.fillRect(isLeft ? 4 : w - 26, ey + 6, 22, 4);

      // Emitter lens nozzle
      const nx = isLeft ? 28 : w - 38;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(nx, ey - 8, 10, 16);
      ctx.strokeRect(nx, ey - 8, 10, 16);

      ctx.save();
      ctx.fillStyle = `rgba(34, 211, 238, ${0.5 + pulse * 0.45})`;
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(isLeft ? 38 : w - 38, ey, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Faint laser sighting beam fading toward center
      const grad = ctx.createLinearGradient(isLeft ? 38 : w - 38, ey, isLeft ? w * 0.3 : w * 0.7, ey);
      grad.addColorStop(0, `rgba(34, 211, 238, ${0.28 + pulse * 0.2})`);
      grad.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(isLeft ? 38 : w - 38, ey);
      ctx.lineTo(isLeft ? w * 0.3 : w * 0.7, ey);
      ctx.stroke();
    }
  }
}

function drawShamanIcetub(ctx, w, h, t) {
  // Misty twilight layered hills
  ctx.fillStyle = '#122c30';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.62);
  ctx.quadraticCurveTo(w * 0.25, h * 0.45, w * 0.55, h * 0.58);
  ctx.quadraticCurveTo(w * 0.8, h * 0.46, w, h * 0.6);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Bamboo poles framing left & right edges
  const poles = [
    { x: 14, rot: -0.05, pw: 11, col: '#4d7c0f' },
    { x: 34, rot: 0.04, pw: 9, col: '#3f6212' },
    { x: w - 22, rot: 0.05, pw: 11, col: '#4d7c0f' },
    { x: w - 42, rot: -0.04, pw: 9, col: '#365314' },
  ];
  for (const p of poles) {
    ctx.save();
    ctx.translate(p.x, h);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.col;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2.6;
    roundRectPath(ctx, -p.pw / 2, -h * 1.05, p.pw, h * 1.08, 3);
    ctx.fill();
    ctx.stroke();
    // Bamboo nodes
    for (let ny = -48; ny > -h; ny -= 56) {
      ctx.fillStyle = '#a3e635';
      ctx.fillRect(-p.pw / 2 - 1, ny, p.pw + 2, 4);
      ctx.strokeRect(-p.pw / 2 - 1, ny, p.pw + 2, 4);
    }
    ctx.restore();
  }

  // Twilight mist bands
  ctx.save();
  const mistShift = Math.sin(t * 0.6) * 18;
  ctx.fillStyle = 'rgba(103, 232, 249, 0.08)';
  ctx.beginPath();
  ctx.ellipse(w * 0.28 + mistShift, h * 0.72, 160, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(w * 0.74 - mistShift, h * 0.68, 150, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Camp ground
  ctx.fillStyle = '#18241d';
  ctx.fillRect(0, h - 38, w, 38);
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, h - 38);
  ctx.lineTo(w, h - 38);
  ctx.stroke();

  // Left corner: Wooden ice-barrel with floating ice cubes
  const bx = 26;
  const by = h - 108;
  const bw = 72;
  const bh = 80;
  // Ice water glow
  ctx.fillStyle = '#0ea5e9';
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(bx + bw / 2, by + 6, bw / 2 - 2, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Floating ice cubes
  const iceBob = Math.sin(t * 2.1) * 2;
  for (const [ix, iy, ir] of [[-16, -2, -0.2], [2, -5, 0.15], [18, -1, 0.3]]) {
    ctx.save();
    ctx.translate(bx + bw / 2 + ix, by + 4 + iy + iceBob * (ix === 2 ? -1 : 1));
    ctx.rotate(ir);
    ctx.fillStyle = '#e0f2fe';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2;
    roundRectPath(ctx, -7, -5, 14, 10, 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Barrel staves body
  const staveGrad = ctx.createLinearGradient(bx, by, bx + bw, by);
  staveGrad.addColorStop(0, '#5c3317');
  staveGrad.addColorStop(0.5, '#92400e');
  staveGrad.addColorStop(1, '#451a03');
  ctx.fillStyle = staveGrad;
  ctx.beginPath();
  ctx.moveTo(bx, by + 6);
  ctx.lineTo(bx + 6, by + bh);
  ctx.lineTo(bx + bw - 6, by + bh);
  ctx.lineTo(bx + bw, by + 6);
  ctx.quadraticCurveTo(bx + bw / 2, by + 18, bx, by + 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Iron hoops
  ctx.fillStyle = '#475569';
  ctx.fillRect(bx + 2, by + 26, bw - 4, 8);
  ctx.strokeRect(bx + 2, by + 26, bw - 4, 8);
  ctx.fillRect(bx + 5, by + 56, bw - 10, 8);
  ctx.strokeRect(bx + 5, by + 56, bw - 10, 8);

  // Subtle cold steam wisps
  ctx.save();
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const sx = bx + 20 + i * 16;
    const phase = (t * 0.7 + i * 0.35) % 1;
    const sy = by - 4 - phase * 34;
    ctx.globalAlpha = (1 - phase) * 0.45;
    ctx.beginPath();
    ctx.moveTo(sx, sy + 12);
    ctx.quadraticCurveTo(sx + Math.sin(t * 2 + i) * 6, sy + 6, sx, sy);
    ctx.stroke();
  }
  ctx.restore();

  // Right corner: Glowing firepit with animated embers
  const fx = w - 68;
  const fy = h - 34;
  const flicker = 0.8 + 0.2 * Math.sin(t * 11.4);
  const fGlow = ctx.createRadialGradient(fx, fy - 18, 6, fx, fy - 18, 92 * flicker);
  fGlow.addColorStop(0, 'rgba(251, 146, 60, 0.38)');
  fGlow.addColorStop(0.5, 'rgba(234, 88, 12, 0.14)');
  fGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
  ctx.fillStyle = fGlow;
  ctx.beginPath();
  ctx.arc(fx, fy - 18, 92 * flicker, 0, Math.PI * 2);
  ctx.fill();

  // Logs & flames
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2.5;
  ctx.fillStyle = '#451a03';
  roundRectPath(ctx, fx - 26, fy - 8, 52, 10, 4);
  ctx.fill();
  ctx.stroke();

  // Flame tongues
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(fx - 18, fy - 6);
  ctx.quadraticCurveTo(fx - 12, fy - 38 * flicker, fx, fy - 46 * flicker);
  ctx.quadraticCurveTo(fx + 14, fy - 34 * flicker, fx + 18, fy - 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.moveTo(fx - 8, fy - 6);
  ctx.quadraticCurveTo(fx, fy - 28 * flicker, fx + 8, fy - 6);
  ctx.closePath();
  ctx.fill();

  // Stones
  for (const ox of [-26, -10, 8, 24]) {
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.ellipse(fx + ox, fy + 2, 10, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Rising embers
  for (let i = 0; i < 8; i++) {
    const prog = (t * 0.65 + i * 0.13) % 1;
    const ex = fx + Math.sin(t * 2.4 + i * 1.7) * (18 + i * 3);
    const ey = fy - 28 - prog * 120;
    ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#fb923c';
    ctx.globalAlpha = (1 - prog) * 0.85;
    ctx.beginPath();
    ctx.arc(ex, ey, 2.2 - prog * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawMonikaBakery(ctx, w, h, t) {
  // Subtle warm tiled kitchen wall pattern
  ctx.fillStyle = 'rgba(253, 230, 138, 0.06)';
  for (let x = 0; x < w; x += 36) {
    for (let y = 0; y < h; y += 36) {
      if ((x / 36 + y / 36) % 2 === 0) {
        ctx.fillRect(x, y, 36, 36);
      }
    }
  }

  // Gingham border trim top & bottom
  const drawGinghamBar = (y, bh) => {
    ctx.save();
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(0, y, w, bh);
    const sq = 12;
    for (let gx = 0; gx < w; gx += sq) {
      for (let gy = 0; gy < bh; gy += sq) {
        const cx = Math.floor(gx / sq) % 2;
        const cy = Math.floor(gy / sq) % 2;
        if (cx === 1 && cy === 1) ctx.fillStyle = '#b91c1c';
        else if (cx === 1 || cy === 1) ctx.fillStyle = 'rgba(220, 38, 38, 0.45)';
        else continue;
        ctx.fillRect(gx, y + gy, sq, sq);
      }
    }
    ctx.restore();
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3;
    ctx.strokeRect(-2, y, w + 4, bh);
  };
  drawGinghamBar(0, 16);
  drawGinghamBar(h - 18, 18);

  // Wooden countertop strip
  ctx.fillStyle = '#78350f';
  ctx.fillRect(0, h - 40, w, 22);
  ctx.fillStyle = 'rgba(253, 230, 138, 0.22)';
  ctx.fillRect(0, h - 40, w, 4);
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, h - 40);
  ctx.lineTo(w, h - 40);
  ctx.stroke();

  // Left corner: Stacked Pop-Art cake stand
  const cx = 64;
  const cy = h - 38;
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2.8;
  // Pedestal base
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(cx - 22, cy);
  ctx.lineTo(cx - 8, cy - 22);
  ctx.lineTo(cx + 8, cy - 22);
  ctx.lineTo(cx + 22, cy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Plate
  roundRectPath(ctx, cx - 42, cy - 28, 84, 9, 4);
  ctx.fill();
  ctx.stroke();
  // Bottom cake tier
  ctx.fillStyle = '#fbbf24';
  roundRectPath(ctx, cx - 32, cy - 58, 64, 30, 6);
  ctx.fill();
  ctx.stroke();
  // Frosting drip
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.moveTo(cx - 32, cy - 54);
  ctx.lineTo(cx + 32, cy - 54);
  ctx.lineTo(cx + 32, cy - 46);
  ctx.quadraticCurveTo(cx + 20, cy - 38, cx + 10, cy - 47);
  ctx.quadraticCurveTo(cx, cy - 36, cx - 10, cy - 46);
  ctx.quadraticCurveTo(cx - 22, cy - 38, cx - 32, cy - 48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Top cake tier
  ctx.fillStyle = '#f472b6';
  roundRectPath(ctx, cx - 22, cy - 82, 44, 24, 5);
  ctx.fill();
  ctx.stroke();
  // Cherry on top
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(cx, cy - 88, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Right corner: Porcelain teacup & saucer + warm steam
  const tx = w - 62;
  const ty = h - 38;
  // Saucer
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(tx, ty - 4, 30, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Handle
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(tx + 20, ty - 22, 9, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(tx + 20, ty - 22, 9, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();
  // Cup body
  ctx.fillStyle = '#fefce8';
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(tx - 21, ty - 34);
  ctx.lineTo(tx + 21, ty - 34);
  ctx.quadraticCurveTo(tx + 18, ty - 6, tx, ty - 6);
  ctx.quadraticCurveTo(tx - 18, ty - 6, tx - 21, ty - 34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Decorative cobalt stripe
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(tx - 18, ty - 26, 36, 5);
  // Warm steam curls
  ctx.save();
  ctx.strokeStyle = 'rgba(254, 243, 199, 0.42)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 2; i++) {
    const sx = tx - 7 + i * 14;
    const p = (t * 0.55 + i * 0.5) % 1;
    const sy = ty - 42 - p * 30;
    ctx.globalAlpha = (1 - p) * 0.6;
    ctx.beginPath();
    ctx.moveTo(sx, sy + 12);
    ctx.quadraticCurveTo(sx + Math.sin(t * 2.5 + i) * 5, sy + 6, sx, sy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMcFitGym(ctx, w, h, t) {
  // Subtle ribbed steel wall texture
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 2;
  for (let x = 24; x < w; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  // Glowing ceiling light bars
  const buzz = 0.88 + 0.12 * Math.sin(t * 6.5);
  for (const lx of [w * 0.2, w * 0.5, w * 0.8]) {
    const bw = Math.min(110, w * 0.19);
    const cone = ctx.createLinearGradient(lx, 12, lx, h * 0.55);
    cone.addColorStop(0, `rgba(250, 204, 21, ${0.14 * buzz})`);
    cone.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(lx - bw / 2, 12);
    ctx.lineTo(lx + bw / 2, 12);
    ctx.lineTo(lx + bw * 0.85, h * 0.55);
    ctx.lineTo(lx - bw * 0.85, h * 0.55);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2.5;
    roundRectPath(ctx, lx - bw / 2, 8, bw, 8, 3);
    ctx.fill();
    ctx.stroke();
  }

  // Rubber floor & hazard stripes
  ctx.fillStyle = '#11151d';
  ctx.fillRect(0, h - 38, w, 38);
  drawHazardStripeBand(ctx, 0, h - 16, w, 12, '#facc15', '#090d16', 16);

  // Chrome dumbbell racks on left & right corners
  const drawDumbbellRack = (rx, alignRight) => {
    const rw = 82;
    const ry = h - 98;
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3;
    // Frame legs
    roundRectPath(ctx, rx, ry, rw, 62, 5);
    ctx.fill();
    ctx.stroke();
    // Shelf rails
    ctx.fillStyle = '#64748b';
    ctx.fillRect(rx - 3, ry + 18, rw + 6, 6);
    ctx.strokeRect(rx - 3, ry + 18, rw + 6, 6);
    ctx.fillRect(rx - 3, ry + 42, rw + 6, 6);
    ctx.strokeRect(rx - 3, ry + 42, rw + 6, 6);

    // Dumbbells
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 3; col++) {
        const dx = rx + 15 + col * 26;
        const dy = ry + (row === 0 ? 12 : 36);
        const plateR = row === 0 ? 7 : 9;
        // Chrome bar
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(dx - 8, dy - 2, 16, 4);
        // Weight plates
        ctx.fillStyle = col === 2 && !alignRight ? '#facc15' : '#334155';
        ctx.beginPath();
        ctx.arc(dx - 7, dy, plateR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(dx + 7, dy, plateR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Highlight glint
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(dx - 9, dy - plateR + 2, 3, 4);
      }
    }
  };
  drawDumbbellRack(16, false);
  drawDumbbellRack(w - 98, true);
}

function drawBraukueche(ctx, w, h, t) {
  // Vaulted cellar brick arch backdrop
  ctx.strokeStyle = 'rgba(15, 10, 8, 0.52)';
  ctx.lineWidth = 2;
  const bh = 22;
  const bw = 44;
  for (let row = 0; row < Math.ceil(h / bh); row++) {
    const y = row * bh;
    const off = (row % 2) * (bw / 2);
    for (let x = -bw; x < w + bw; x += bw) {
      ctx.fillStyle = (row + Math.floor(x / bw)) % 3 === 0
        ? 'rgba(124, 45, 18, 0.16)'
        : 'rgba(69, 26, 3, 0.22)';
      ctx.fillRect(x + off, y, bw - 2, bh - 2);
      ctx.strokeRect(x + off, y, bw - 2, bh - 2);
    }
  }

  // Vaulted stone arch rim
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.92, Math.max(w * 0.58, h * 0.92), Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();

  // Left & Right Copper Brew-Kettle Domes
  const drawKettle = (kx, flip) => {
    const r = 58;
    const ky = h - 38;
    const copper = ctx.createLinearGradient(kx - r, ky - r * 1.4, kx + r, ky);
    copper.addColorStop(0, '#fed7aa');
    copper.addColorStop(0.4, '#ea580c');
    copper.addColorStop(1, '#7c2d12');
    ctx.fillStyle = copper;
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(kx, ky - 24, r, Math.PI, 0);
    ctx.lineTo(kx + r, ky + 16);
    ctx.lineTo(kx - r, ky + 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Copper vent pipe
    const px = kx + (flip ? -18 : 18);
    ctx.fillStyle = '#c2410c';
    roundRectPath(ctx, px - 10, 0, 20, ky - r - 20, 4);
    ctx.fill();
    ctx.stroke();

    // Brass pressure dial
    const dx = kx + (flip ? -22 : 22);
    const dy = ky - 18;
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(dx, dy, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fefce8';
    ctx.beginPath();
    ctx.arc(dx, dy, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const ang = -0.9 + Math.sin(t * 2.2 + (flip ? 1.4 : 0)) * 0.85;
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(dx, dy);
    ctx.lineTo(dx + Math.cos(ang) * 9, dy + Math.sin(ang) * 9);
    ctx.stroke();
  };
  drawKettle(46, false);
  drawKettle(w - 46, true);

  // Rising green/cyan synthesis bubbles along sides
  for (let i = 0; i < 14; i++) {
    const isLeft = i % 2 === 0;
    const speed = 0.25 + (i % 4) * 0.08;
    const prog = (t * speed + i * 0.17) % 1;
    const bx = isLeft ? 22 + ((i * 23) % 74) : w - 22 - ((i * 23) % 74);
    const by = h - 30 - prog * (h - 24);
    const br = 3 + (i % 3) * 2.2;
    ctx.save();
    ctx.strokeStyle = i % 3 === 0 ? '#67e8f9' : '#34d399';
    ctx.fillStyle = i % 3 === 0 ? 'rgba(103, 232, 249, 0.2)' : 'rgba(52, 211, 153, 0.2)';
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = Math.sin(prog * Math.PI) * 0.8;
    ctx.beginPath();
    ctx.arc(bx + Math.sin(t * 2 + i) * 6, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Dark stone floor
  ctx.fillStyle = '#0f1714';
  ctx.fillRect(0, h - 24, w, 24);
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, h - 24);
  ctx.lineTo(w, h - 24);
  ctx.stroke();
}

function drawSendlingLoft(ctx, w, h, t) {
  // Velux skylight window on upper slope with night sky & stars
  const sx = w * 0.5 - 86;
  const sy = 14;
  const sw = 172;
  const sh = 66;
  const sky = ctx.createLinearGradient(sx, sy, sx, sy + sh);
  sky.addColorStop(0, '#090d24');
  sky.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = sky;
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 4;
  roundRectPath(ctx, sx, sy, sw, sh, 6);
  ctx.fill();
  ctx.stroke();

  // Twinkling stars & crescent moon inside skylight
  for (let i = 0; i < 12; i++) {
    const px = sx + 12 + ((i * 37) % (sw - 24));
    const py = sy + 10 + ((i * 23) % (sh - 20));
    const alpha = 0.45 + 0.5 * Math.sin(t * 2.2 + i * 1.9);
    ctx.fillStyle = `rgba(254, 249, 195, ${alpha})`;
    ctx.beginPath();
    ctx.arc(px, py, i % 3 === 0 ? 1.8 : 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(sx + sw - 34, sy + 24, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0e1130';
  ctx.beginPath();
  ctx.arc(sx + sw - 30, sy + 22, 8, 0, Math.PI * 2);
  ctx.fill();

  // Skylight frame bars
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx + sw / 2, sy);
  ctx.lineTo(sx + sw / 2, sy + sh);
  ctx.stroke();

  // Slanted attic timber beams
  ctx.fillStyle = '#5c3419';
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(34, 0);
  ctx.lineTo(0, h * 0.46);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(w, 0);
  ctx.lineTo(w - 34, 0);
  ctx.lineTo(w, h * 0.46);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Side vertical rafters
  ctx.fillStyle = '#45240f';
  ctx.fillRect(0, 0, 14, h);
  ctx.strokeRect(-1, -1, 15, h + 2);
  ctx.fillRect(w - 14, 0, 14, h);
  ctx.strokeRect(w - 14, -1, 15, h + 2);

  // Warm wooden loft floor
  ctx.fillStyle = '#3b1e0c';
  ctx.fillRect(0, h - 30, w, 30);
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, h - 30);
  ctx.lineTo(w, h - 30);
  ctx.stroke();

  // Right corner: Warm floor-lamp & cone glow
  const lx = w - 42;
  const cone = ctx.createRadialGradient(lx, 118, 12, lx, h - 40, 165);
  cone.addColorStop(0, 'rgba(251, 191, 36, 0.3)');
  cone.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(lx - 18, 114);
  ctx.lineTo(lx + 18, 114);
  ctx.lineTo(lx + 92, h - 28);
  ctx.lineTo(lx - 92, h - 28);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(lx, 112);
  ctx.lineTo(lx, h - 28);
  ctx.stroke();
  ctx.strokeStyle = '#d4d4d8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(lx, 112);
  ctx.lineTo(lx, h - 28);
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(lx - 14, 92);
  ctx.lineTo(lx + 14, 92);
  ctx.lineTo(lx + 24, 116);
  ctx.lineTo(lx - 24, 116);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Left corner: Retro vinyl turntable silhouette
  const tx = 22;
  const ty = h - 78;
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 3;
  roundRectPath(ctx, tx, ty, 78, 48, 6);
  ctx.fill();
  ctx.stroke();
  // Platter & spinning vinyl
  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.arc(tx + 34, ty + 24, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(167, 139, 250, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(tx + 34, ty + 24, 13, t * 2, t * 2 + 1.2);
  ctx.stroke();
  ctx.fillStyle = '#a78bfa';
  ctx.beginPath();
  ctx.arc(tx + 34, ty + 24, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Tonearm
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(tx + 66, ty + 12);
  ctx.lineTo(tx + 44, ty + 26);
  ctx.stroke();
}

function drawFestivalStage(ctx, w, h, t) {
  // Overhead steel concert truss
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2.6;
  ctx.fillRect(0, 8, w, 16);
  ctx.strokeRect(-1, 8, w + 2, 16);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.8;
  for (let x = 0; x < w; x += 22) {
    ctx.beginPath();
    ctx.moveTo(x, 8);
    ctx.lineTo(x + 11, 24);
    ctx.lineTo(x + 22, 8);
    ctx.stroke();
  }

  // Sweeping magenta & cyan spotlight cones
  const spots = [
    { x: w * 0.22, col: '232, 121, 249', ang: Math.sin(t * 1.4) * 0.42 + 0.22 },
    { x: w * 0.78, col: '34, 211, 238', ang: -Math.sin(t * 1.25 + 0.9) * 0.42 - 0.22 },
    { x: w * 0.5, col: '168, 85, 247', ang: Math.sin(t * 0.95 + 1.8) * 0.35 },
  ];
  for (const s of spots) {
    ctx.save();
    ctx.translate(s.x, 22);
    ctx.rotate(s.ang);
    const beam = ctx.createLinearGradient(0, 0, 0, h * 0.95);
    beam.addColorStop(0, `rgba(${s.col}, 0.30)`);
    beam.addColorStop(0.65, `rgba(${s.col}, 0.08)`);
    beam.addColorStop(1, `rgba(${s.col}, 0)`);
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(10, 0);
    ctx.lineTo(110, h * 0.95);
    ctx.lineTo(-110, h * 0.95);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Spotlight fixture
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(s.x, 23, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = `rgb(${s.col})`;
    ctx.beginPath();
    ctx.arc(s.x, 24, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Animated equalizer bars along bottom edge
  const barCount = Math.floor(w / 18);
  const gap = 3;
  const bw = (w - gap * (barCount + 1)) / barCount;
  for (let i = 0; i < barCount; i++) {
    const wave =
      0.5 +
      0.32 * Math.sin(t * 6.2 + i * 0.7) +
      0.18 * Math.sin(t * 10.5 - i * 1.15);
    const bh = 10 + Math.max(0, wave) * 28;
    const x = gap + i * (bw + gap);
    const grad = ctx.createLinearGradient(x, h - bh, x, h);
    grad.addColorStop(0, i % 2 === 0 ? 'rgba(232, 121, 249, 0.55)' : 'rgba(34, 211, 238, 0.55)');
    grad.addColorStop(1, 'rgba(9, 13, 22, 0.2)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, h - bh, bw, bh);
  }

  // Left & Right Speaker Stacks
  const drawSpeakerStack = (sx) => {
    const sw = 44;
    const sh = 128;
    const sy = h - sh - 6;
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3;
    roundRectPath(ctx, sx, sy, sw, sh, 5);
    ctx.fill();
    ctx.stroke();
    const thump = 1 + Math.max(0, Math.sin(t * 9.2)) * 0.08;
    for (const cy of [sy + 30, sy + 72, sy + 106]) {
      const r = cy === sy + 30 ? 11 : 14;
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(sx + sw / 2, cy, r * thump, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = cy === sy + 30 ? '#22d3ee' : '#e879f9';
      ctx.beginPath();
      ctx.arc(sx + sw / 2, cy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  drawSpeakerStack(10);
  drawSpeakerStack(w - 54);
}

function drawBankVault(ctx, w, h, t) {
  // Side brick walls framing the night alley / vault floor
  const drawBrickWing = (x, wingW) => {
    ctx.fillStyle = '#1b2232';
    ctx.fillRect(x, 0, wingW, h - 42);
    ctx.strokeStyle = 'rgba(9, 13, 22, 0.72)';
    ctx.lineWidth = 1.6;
    const bh = 16;
    const bw = 30;
    for (let r = 0; r < Math.ceil((h - 42) / bh); r++) {
      const y = r * bh;
      const off = (r % 2) * (bw / 2);
      for (let bx = x - bw; bx < x + wingW + bw; bx += bw) {
        const cx = Math.max(x, bx + off);
        const cw = Math.min(x + wingW, bx + off + bw) - cx;
        if (cw <= 2) continue;
        ctx.strokeRect(cx, y, cw, bh);
      }
    }
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, -2, wingW, h - 40);
  };
  drawBrickWing(0, 56);
  drawBrickWing(w - 56, 56);

  // Heavy steel vault door silhouette centered deep in background
  const vx = w * 0.5;
  const vy = h * 0.48;
  const vr = Math.min(92, h * 0.34);
  ctx.save();
  ctx.globalAlpha = 0.52;
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(vx, vy, vr, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(vx, vy, vr * 0.78, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Vault wheel spokes
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + 0.25;
    ctx.beginPath();
    ctx.moveTo(vx, vy);
    ctx.lineTo(vx + Math.cos(a) * vr * 0.52, vy + Math.sin(a) * vr * 0.52);
    ctx.stroke();
  }
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(vx, vy, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Asphalt perspective floor
  const floorY = h - 48;
  ctx.fillStyle = '#111621';
  ctx.fillRect(0, floorY, w, 48);
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, floorY);
  ctx.lineTo(w, floorY);
  ctx.stroke();

  // Perspective asphalt lane lines
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.22)';
  ctx.lineWidth = 2;
  for (const fx of [0.12, 0.34, 0.5, 0.66, 0.88]) {
    ctx.beginPath();
    ctx.moveTo(w * 0.5 + (fx - 0.5) * w * 0.55, floorY);
    ctx.lineTo(w * fx, h);
    ctx.stroke();
  }

  // Flickering amber streetlamps left & right
  const flickL = 0.78 + 0.22 * Math.sin(t * 7.3) * Math.sin(t * 1.9);
  const flickR = 0.84 + 0.16 * Math.sin(t * 5.8 + 1.4);
  for (const [lx, flick] of [[68, flickL], [w - 68, flickR]]) {
    const glow = ctx.createRadialGradient(lx, 56, 4, lx, 110, 128);
    glow.addColorStop(0, `rgba(251, 191, 36, ${0.34 * flick})`);
    glow.addColorStop(0.5, `rgba(245, 158, 11, ${0.1 * flick})`);
    glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, 96, 128, 0, Math.PI * 2);
    ctx.fill();

    // Lamp housing bracket
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2.6;
    roundRectPath(ctx, lx - 13, 46, 26, 10, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = `rgba(253, 224, 71, ${flick})`;
    ctx.beginPath();
    ctx.arc(lx, 57, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawMicroChallengeBackdrop(ctx, w, h, theme, timeSec = 0, flashColor = null, flashAlpha = 0) {
  const t = resolveThemeObj(theme);
  ctx.save();

  // Base vertical gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, t.bgTop);
  grad.addColorStop(1, t.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle ambient rim dot-grid
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  for (let gx = 16; gx < w; gx += 32) {
    for (let gy = 16; gy < h; gy += 32) {
      ctx.fillRect(gx, gy, 2, 2);
    }
  }

  // Theme-specific environment vignette
  switch (t.id) {
    case 'tum_laser':
      drawTumLaser(ctx, w, h, timeSec);
      break;
    case 'shaman_icetub':
      drawShamanIcetub(ctx, w, h, timeSec);
      break;
    case 'monika_bakery':
      drawMonikaBakery(ctx, w, h, timeSec);
      break;
    case 'mcfit_gym':
      drawMcFitGym(ctx, w, h, timeSec);
      break;
    case 'braukueche':
      drawBraukueche(ctx, w, h, timeSec);
      break;
    case 'sendling_loft':
      drawSendlingLoft(ctx, w, h, timeSec);
      break;
    case 'festival_stage':
      drawFestivalStage(ctx, w, h, timeSec);
      break;
    case 'bank_vault':
    default:
      drawBankVault(ctx, w, h, timeSec);
      break;
  }

  // Subtle corner halftone dots for cohesive Pop-Art feel
  drawHalftoneCorners(ctx, w, h, t.accent, 0.14);

  // Dark center readability vignette so foreground gameplay pops
  drawCenterReadabilityVignette(ctx, w, h, t.rimColor);

  // Optional hit/event flash overlay
  if (flashColor && flashAlpha > 0) {
    ctx.fillStyle = flashColor;
    ctx.globalAlpha = Math.max(0, Math.min(1, flashAlpha));
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

export function drawThemedCoverProp(ctx, cover, theme) {
  if (!cover || !ctx) return;
  const t = resolveThemeObj(theme);
  const x = cover.x ?? 0;
  const y = cover.y ?? 308;
  const w = cover.w ?? 64;
  const h = cover.h ?? 28;
  const depth = 6;

  ctx.save();
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2.6;

  if (t.id === 'tum_laser' || t.id === 'bank_vault' || t.id === 'festival_stage') {
    // 2.5D Riveted steel barrier
    const bodyGrad = ctx.createLinearGradient(x, y, x, y + h);
    bodyGrad.addColorStop(0, '#64748b');
    bodyGrad.addColorStop(1, '#334155');

    // Top bevel face
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + depth, y - depth);
    ctx.lineTo(x + w + depth, y - depth);
    ctx.lineTo(x + w, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Right side bevel face
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(x + w, y);
    ctx.lineTo(x + w + depth, y - depth);
    ctx.lineTo(x + w + depth, y + h - depth);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Front steel panel
    ctx.fillStyle = bodyGrad;
    roundRectPath(ctx, x, y, w, h, 3);
    ctx.fill();
    ctx.stroke();

    // Top highlight strip
    ctx.fillStyle = t.accent;
    ctx.globalAlpha = 0.72;
    ctx.fillRect(x + 3, y + 3, w - 6, 3.5);
    ctx.globalAlpha = 1;

    // Corner rivets
    ctx.fillStyle = '#e2e8f0';
    for (const [rx, ry] of [
      [x + 6, y + 10],
      [x + w - 6, y + 10],
      [x + 6, y + h - 6],
      [x + w - 6, y + h - 6],
    ]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (t.id === 'mcfit_gym' || t.id === 'braukueche') {
    // 2.5D Hazard barrel cluster filling cover width
    const barrelCount = Math.max(1, Math.round(w / 28));
    const bw = w / barrelCount;
    for (let i = 0; i < barrelCount; i++) {
      const bx = x + i * bw;
      const fillTop = t.id === 'braukueche' ? '#ea580c' : '#facc15';
      const fillBot = t.id === 'braukueche' ? '#7c2d12' : '#ca8a04';
      const g = ctx.createLinearGradient(bx, y, bx + bw, y);
      g.addColorStop(0, fillTop);
      g.addColorStop(0.75, fillBot);
      g.addColorStop(1, '#1e293b');
      ctx.fillStyle = g;
      roundRectPath(ctx, bx + 1, y, bw - 2, h, 5);
      ctx.fill();
      ctx.stroke();

      // Top rim lid
      ctx.fillStyle = t.id === 'braukueche' ? '#fdba74' : '#fef08a';
      ctx.beginPath();
      ctx.ellipse(bx + bw / 2, y + 2, Math.max(4, bw / 2 - 2), 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Dark hazard band across middle
      ctx.fillStyle = '#090d16';
      ctx.fillRect(bx + 2, y + h * 0.42, bw - 4, Math.max(4, h * 0.22));
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      ctx.fillRect(bx + 4, y + 5, 3, h - 9);
    }
  } else {
    // 2.5D Banded wooden crate (shaman_icetub, monika_bakery, sendling_loft)
    // Top face
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + depth, y - depth);
    ctx.lineTo(x + w + depth, y - depth);
    ctx.lineTo(x + w, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Side face
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.moveTo(x + w, y);
    ctx.lineTo(x + w + depth, y - depth);
    ctx.lineTo(x + w + depth, y + h - depth);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Front face
    const wood = ctx.createLinearGradient(x, y, x, y + h);
    wood.addColorStop(0, '#b45309');
    wood.addColorStop(1, '#78350f');
    ctx.fillStyle = wood;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);

    // Top highlight strip
    ctx.fillStyle = 'rgba(254, 243, 199, 0.52)';
    ctx.fillRect(x + 2, y + 2, w - 4, 3);

    // Diagonal brace slat
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 5, y + h - 4);
    ctx.lineTo(x + w - 5, y + 5);
    ctx.stroke();

    // Metal corner bands
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 1.6;
    ctx.fillRect(x, y, 6, h);
    ctx.strokeRect(x, y, 6, h);
    ctx.fillRect(x + w - 6, y, 6, h);
    ctx.strokeRect(x + w - 6, y, 6, h);
  }

  ctx.restore();
}
