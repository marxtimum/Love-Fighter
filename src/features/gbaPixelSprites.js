// Project Love Fighter – Authentic GBA FireRed/Emerald Pixel-Art Sprite Engine
// Draws crisp integer-grid pixel sprites (no smoothing, 1px #182028 GBA outlines, retro palettes)
// for 3/4 hero/crew back-sprites, enemy front-sprites, all 23+ weapons, and Gen-1 Pokémon PNGs.

const GBA_OUTLINE = '#182028';
const spriteCache = new Map();
const pokeImgCache = new Map();
const pokeFlashCache = new Map();

const KNOWN_POKE_IDS = [
  'bisasam', 'glumanda', 'schiggy', 'pikachu', 'pummeluff', 'mauzi', 'enton',
  'fukano', 'abra', 'machollo', 'gengar', 'evoli', 'relaxo', 'dratini',
  'die_maus', 'flegmon', 'lapras', 'mew', 'saskia', 'tragosso', 'vulpix',
];

function createCanvas(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

class PixelGrid {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.pixels = new Array(w * h).fill(null);
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  get(x, y) {
    const ix = x | 0;
    const iy = y | 0;
    if (!this.inBounds(ix, iy)) return null;
    return this.pixels[iy * this.w + ix];
  }

  px(x, y, col) {
    if (!col) return;
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (!this.inBounds(ix, iy)) return;
    this.pixels[iy * this.w + ix] = col;
  }

  clearPx(x, y) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (!this.inBounds(ix, iy)) return;
    this.pixels[iy * this.w + ix] = null;
  }

  rect(x, y, w, h, col) {
    if (!col) return;
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const x1 = Math.round(x + w);
    const y1 = Math.round(y + h);
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        if (this.inBounds(px, py)) {
          this.pixels[py * this.w + px] = col;
        }
      }
    }
  }

  shadedRect(x, y, w, h, base, hi, sh) {
    this.rect(x, y, w, h, base);
    if (hi) this.rect(x, y, Math.max(1, Math.floor(w * 0.35)), h, hi);
    if (sh) this.rect(x + w - Math.max(1, Math.floor(w * 0.3)), y, Math.max(1, Math.floor(w * 0.3)), h, sh);
  }

  oval(cx, cy, rx, ry, col) {
    if (!col || rx <= 0 || ry <= 0) return;
    const x0 = Math.floor(cx - rx - 1);
    const x1 = Math.ceil(cx + rx + 1);
    const y0 = Math.floor(cy - ry - 1);
    const y1 = Math.ceil(cy + ry + 1);
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const dx = (px + 0.5 - cx) / rx;
        const dy = (py + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1.0) {
          if (this.inBounds(px, py)) this.pixels[py * this.w + px] = col;
        }
      }
    }
  }

  line(x0, y0, x1, y1, col, thickness = 1) {
    if (!col) return;
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;
    const r = Math.max(0, Math.floor((thickness - 1) / 2));
    for (let step = 0; step < 256; step++) {
      if (r === 0) this.px(ix0, iy0, col);
      else this.rect(ix0 - r, iy0 - r, thickness, thickness, col);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; ix0 += sx; }
      if (e2 < dx) { err += dx; iy0 += sy; }
    }
  }

  tri(x1, y1, x2, y2, x3, y3, col) {
    if (!col) return;
    const minX = Math.max(0, Math.floor(Math.min(x1, x2, x3)));
    const maxX = Math.min(this.w - 1, Math.ceil(Math.max(x1, x2, x3)));
    const minY = Math.max(0, Math.floor(Math.min(y1, y2, y3)));
    const maxY = Math.min(this.h - 1, Math.ceil(Math.max(y1, y2, y3)));
    const sign = (ax, ay, bx, by, cx, cy) => (ax - cx) * (by - cy) - (bx - cx) * (ay - cy);
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const d1 = sign(px + 0.5, py + 0.5, x1, y1, x2, y2);
        const d2 = sign(px + 0.5, py + 0.5, x2, y2, x3, y3);
        const d3 = sign(px + 0.5, py + 0.5, x3, y3, x1, y1);
        const hasNeg = (d1 < 0) || (d2 < 0) || (d3 < 0);
        const hasPos = (d1 > 0) || (d2 > 0) || (d3 > 0);
        if (!(hasNeg && hasPos)) this.pixels[py * this.w + px] = col;
      }
    }
  }

  applyOutline(color = GBA_OUTLINE) {
    const out = this.pixels.slice();
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.pixels[y * this.w + x] !== null) continue;
        const n =
          (y > 0 && this.pixels[(y - 1) * this.w + x] !== null) ||
          (y < this.h - 1 && this.pixels[(y + 1) * this.w + x] !== null) ||
          (x > 0 && this.pixels[y * this.w + (x - 1)] !== null) ||
          (x < this.w - 1 && this.pixels[y * this.w + (x + 1)] !== null);
        if (n) out[y * this.w + x] = color;
      }
    }
    this.pixels = out;
  }

  toCanvas(flashWhite = false) {
    const c = createCanvas(this.w, this.h);
    if (!c) return null;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const col = this.pixels[y * this.w + x];
        if (!col) continue;
        ctx.fillStyle = flashWhite ? '#f8f8f0' : col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }
}

// =========================================================================
// COLOR HELPERS (tiny retro shading)
// =========================================================================

function hexToRgb(hex) {
  if (!hex || typeof hex !== 'string' || !hex.startsWith('#')) return [128, 128, 128];
  const h = hex.length === 4
    ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
    : hex;
  const n = parseInt(h.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r, g, b) {
  const cl = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return '#' + ((1 << 24) + (cl(r) << 16) + (cl(g) << 8) + cl(b)).toString(16).slice(1);
}

function shade(hex, amt) {
  const [r, g, b] = hexToRgb(hex);
  if (amt >= 0) {
    return rgbToHex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt);
  }
  const f = 1 + amt;
  return rgbToHex(r * f, g * f, b * f);
}

// =========================================================================
// PIXEL WEAPON RENDERER (all 23+ weapons, back-hand & front-hand poses)
// =========================================================================

function normalizeWeaponId(w) {
  if (!w) return '';
  const id = String(w).toLowerCase().trim();
  if (id === 'faust' || id === 'none' || id === 'unarmed') return '';
  return id;
}

function drawPixelWeapon(g, rawWeaponId, hx, hy, side = 'back') {
  const id = normalizeWeaponId(rawWeaponId);
  if (!id) return;
  const dir = side === 'back' ? 1 : -1;

  const metal = '#98a8b8';
  const metalHi = '#d8e4ec';
  const metalDk = '#485460';
  const wood = '#8c5228';
  const woodHi = '#b8743c';
  const woodDk = '#543018';
  const gold = '#f0c030';
  const goldHi = '#fff088';

  switch (id) {
    case 'handtasche': {
      // Leather handbag swinging by strap
      g.line(hx, hy, hx + dir * 2, hy + 4, woodDk, 1);
      g.rect(hx + dir * 2 - 4, hy + 4, 9, 7, '#7c3420');
      g.rect(hx + dir * 2 - 3, hy + 5, 7, 2, '#b05434');
      g.rect(hx + dir * 2 - 1, hy + 7, 3, 2, gold);
      break;
    }
    case 'nudelholz': {
      // Classic wooden rolling pin raised at angle
      g.line(hx - dir * 2, hy + 2, hx + dir * 10, hy - 8, wood, 3);
      g.line(hx - dir * 1, hy + 1, hx + dir * 9, hy - 9, woodHi, 1);
      g.rect(hx + dir * 10 - 1, hy - 9, 2, 2, woodDk);
      g.rect(hx - dir * 3, hy + 2, 2, 2, woodDk);
      break;
    }
    case 'gehstock': {
      // Curved wooden cane
      g.line(hx, hy + 1, hx + dir * 11, hy - 14, wood, 2);
      g.px(hx + dir * 11, hy - 15, woodHi);
      g.line(hx + dir * 11, hy - 15, hx + dir * 8, hy - 16, gold, 1);
      g.rect(hx - dir * 1, hy + 1, 2, 2, '#303840');
      break;
    }
    case 'klappstuhl': {
      // Steel folding chair held aloft
      const cx = hx + dir * 7;
      const cy = hy - 8;
      g.rect(cx - 5, cy - 6, 10, 5, '#4878b8');
      g.rect(cx - 4, cy - 5, 8, 2, '#78a8e8');
      g.rect(cx - 5, cy + 1, 10, 3, '#385888');
      g.line(cx - 5, cy - 6, cx - 5, cy + 8, metal, 1);
      g.line(cx + 4, cy - 6, cx + 4, cy + 8, metal, 1);
      g.line(cx - 4, cy + 3, cx + 4, cy + 8, metalDk, 1);
      break;
    }
    case 'holzhammer': {
      // Heavy mallet
      g.line(hx, hy + 1, hx + dir * 9, hy - 10, wood, 2);
      g.rect(hx + dir * 9 - 4, hy - 14, 8, 6, woodHi);
      g.rect(hx + dir * 9 - 4, hy - 10, 8, 2, woodDk);
      g.rect(hx + dir * 9 - 5, hy - 14, 1, 6, metalDk);
      g.rect(hx + dir * 9 + 4, hy - 14, 1, 6, metalDk);
      break;
    }
    case 'schlagring': {
      // Brass knuckles on fist
      g.rect(hx - 2, hy - 2, 5, 3, gold);
      g.rect(hx - 1, hy - 2, 3, 1, goldHi);
      g.px(hx - 2, hy, '#402808');
      g.px(hx, hy, '#402808');
      g.px(hx + 2, hy, '#402808');
      break;
    }
    case 'katana': {
      // Long curved gleaming steel blade
      g.rect(hx - dir * 1, hy - 1, 3, 4, '#202830');
      g.rect(hx - dir * 2, hy - 2, 5, 1, gold);
      g.line(hx + dir * 1, hy - 2, hx + dir * 17, hy - 22, metalHi, 2);
      g.line(hx + dir * 2, hy - 3, hx + dir * 17, hy - 23, '#ffffff', 1);
      g.line(hx + dir * 1, hy - 1, hx + dir * 16, hy - 21, metal, 1);
      break;
    }
    case 'taser': {
      // Yellow & black police taser with glowing prongs
      g.rect(hx, hy - 3, dir * 8, 4, gold);
      g.rect(hx + (dir > 0 ? 0 : -8), hy - 2, 8, 1, goldHi);
      g.rect(hx + (dir > 0 ? 6 : -9), hy - 3, 3, 4, '#283038');
      g.px(hx + dir * 9, hy - 2, '#60f0ff');
      g.px(hx + dir * 9, hy, '#60f0ff');
      break;
    }
    case 'pistole': {
      // Crisp semi-auto pistol
      g.rect(hx + (dir > 0 ? -1 : -3), hy, 4, 4, metalDk);
      g.rect(hx + (dir > 0 ? -1 : -9), hy - 3, 10, 3, metal);
      g.rect(hx + (dir > 0 ? 0 : -8), hy - 3, 8, 1, metalHi);
      break;
    }
    case 'schalldaempfer_pistol': {
      // Suppressed tactical pistol
      g.rect(hx + (dir > 0 ? -1 : -3), hy, 4, 4, '#283038');
      g.rect(hx + (dir > 0 ? -1 : -8), hy - 3, 9, 3, '#485460');
      g.rect(hx + (dir > 0 ? 8 : -15), hy - 2, 7, 2, '#283038');
      g.rect(hx + (dir > 0 ? 8 : -14), hy - 2, 6, 1, '#708090');
      break;
    }
    case 'dual_pistols': {
      // Upper pistol + lower off-angle pistol
      g.rect(hx + (dir > 0 ? -1 : -9), hy - 5, 10, 3, metal);
      g.rect(hx + (dir > 0 ? 0 : -8), hy - 5, 8, 1, metalHi);
      g.rect(hx + (dir > 0 ? 2 : -11), hy + 1, 9, 3, metalDk);
      g.rect(hx + (dir > 0 ? 3 : -10), hy + 1, 7, 1, metalHi);
      break;
    }
    case 'paintball': {
      // Paintball marker with bright hopper
      g.rect(hx + (dir > 0 ? 0 : -11), hy - 3, 11, 3, '#384858');
      g.rect(hx + (dir > 0 ? 2 : -6), hy - 7, 4, 4, '#f058a8');
      g.px(hx + dir * 3, hy - 6, '#ffd0ec');
      g.rect(hx + (dir > 0 ? -2 : 0), hy, 3, 4, '#202830');
      break;
    }
    case 'verbogene_schrotflinte': {
      // Bent cartoon double-barrel shotgun
      g.line(hx, hy - 1, hx + dir * 7, hy - 3, metal, 2);
      g.line(hx + dir * 7, hy - 3, hx + dir * 13, hy + 2, metalDk, 2);
      g.rect(hx + (dir > 0 ? -4 : 1), hy, 4, 3, wood);
      break;
    }
    case 'pump_schrotflinte': {
      // Classic pump-action shotgun
      g.rect(hx + (dir > 0 ? -5 : 1), hy - 1, 5, 3, wood);
      g.rect(hx + (dir > 0 ? 0 : -14), hy - 3, 14, 3, metalDk);
      g.rect(hx + (dir > 0 ? 1 : -13), hy - 3, 12, 1, metalHi);
      g.rect(hx + (dir > 0 ? 4 : -9), hy, 5, 2, woodHi);
      break;
    }
    case 'jagd_schrotflinte': {
      // Long hunting double-barrel
      g.rect(hx + (dir > 0 ? -6 : 1), hy - 1, 6, 3, woodDk);
      g.rect(hx + (dir > 0 ? 0 : -16), hy - 3, 16, 3, metal);
      g.rect(hx + (dir > 0 ? 0 : -15), hy - 3, 14, 1, metalHi);
      g.rect(hx + (dir > 0 ? 2 : -7), hy, 5, 2, wood);
      break;
    }
    case 'uzi': {
      // Compact boxy SMG with vertical mag
      g.rect(hx + (dir > 0 ? -2 : -8), hy - 4, 10, 4, '#2c3440');
      g.rect(hx + (dir > 0 ? -1 : -7), hy - 4, 8, 1, '#708090');
      g.rect(hx + (dir > 0 ? 1 : -4), hy, 3, 6, '#1c242c');
      g.rect(hx + (dir > 0 ? 8 : -11), hy - 3, 3, 2, metal);
      break;
    }
    case 'tommy_gun': {
      // Classic gangster drum mag SMG
      g.rect(hx + (dir > 0 ? -5 : 1), hy - 1, 5, 3, wood);
      g.rect(hx + (dir > 0 ? -1 : -13), hy - 4, 14, 3, '#283038');
      g.rect(hx + (dir > 0 ? 0 : -12), hy - 4, 12, 1, metalHi);
      g.oval(hx + dir * 4, hy + 1, 3.2, 3.2, '#404854');
      g.px(hx + dir * 4, hy + 1, metalHi);
      break;
    }
    case 'sturmgewehr': {
      // Assault rifle with banana mag & optic
      g.rect(hx + (dir > 0 ? -6 : 1), hy - 2, 6, 3, '#2c3830');
      g.rect(hx + (dir > 0 ? -1 : -15), hy - 4, 16, 4, '#384840');
      g.rect(hx + (dir > 0 ? 0 : -14), hy - 4, 13, 1, '#708878');
      g.line(hx + dir * 4, hy, hx + dir * 6, hy + 5, '#202820', 2);
      g.rect(hx + (dir > 0 ? 1 : -5), hy - 6, 4, 2, '#182028');
      break;
    }
    case 'gewehr': {
      // Long scoped precision rifle
      g.rect(hx + (dir > 0 ? -6 : 1), hy - 1, 6, 3, wood);
      g.rect(hx + (dir > 0 ? 0 : -18), hy - 3, 18, 2, metalDk);
      g.rect(hx + (dir > 0 ? 1 : -17), hy - 3, 16, 1, metalHi);
      g.rect(hx + (dir > 0 ? 1 : -7), hy - 6, 6, 2, '#202830');
      g.px(hx + dir * 7, hy - 5, '#60e8ff');
      break;
    }
    case 'flammenwerfer': {
      // Red fuel tank + brass nozzle + pilot flame
      g.rect(hx + (dir > 0 ? -5 : 1), hy - 5, 5, 7, '#c83028');
      g.rect(hx + (dir > 0 ? -4 : 2), hy - 4, 2, 5, '#f06858');
      g.rect(hx + (dir > 0 ? 0 : -14), hy - 3, 14, 3, '#485460');
      g.rect(hx + (dir > 0 ? 11 : -15), hy - 4, 4, 5, '#d89830');
      g.px(hx + dir * 16, hy - 2, '#ff8020');
      g.px(hx + dir * 17, hy - 3, '#fff050');
      break;
    }
    case 'minigun': {
      // Heavy multi-barrel rotary minigun + ammo belt
      g.rect(hx + (dir > 0 ? -4 : -2), hy - 5, 8, 8, '#303844');
      g.rect(hx + (dir > 0 ? 4 : -18), hy - 5, 14, 2, metalHi);
      g.rect(hx + (dir > 0 ? 4 : -18), hy - 2, 14, 2, metal);
      g.rect(hx + (dir > 0 ? 4 : -18), hy + 1, 14, 2, metalDk);
      g.rect(hx + (dir > 0 ? 10 : -12), hy - 6, 2, 10, gold);
      g.rect(hx + (dir > 0 ? 14 : -16), hy - 6, 2, 10, gold);
      g.line(hx, hy + 2, hx - dir * 3, hy + 7, gold, 2);
      break;
    }
    case 'railgun': {
      // Sci-fi cyan plasma railgun
      g.rect(hx + (dir > 0 ? -4 : 0), hy - 3, 6, 5, '#283850');
      g.rect(hx + (dir > 0 ? 2 : -18), hy - 5, 16, 2, '#b8d0e8');
      g.rect(hx + (dir > 0 ? 2 : -18), hy - 1, 16, 2, '#7898b8');
      g.rect(hx + (dir > 0 ? 2 : -17), hy - 3, 15, 2, '#30e0ff');
      g.px(hx + dir * 16, hy - 2, '#e8ffff');
      g.px(hx + dir * 10, hy - 2, '#ffffff');
      break;
    }
    case 'rpg': {
      // Olive shoulder-mounted launcher with red warhead cone
      g.rect(hx + (dir > 0 ? -9 : -8), hy - 5, 17, 5, '#486030');
      g.rect(hx + (dir > 0 ? -8 : -7), hy - 5, 15, 1, '#789850');
      g.rect(hx + (dir > 0 ? -11 : 8), hy - 6, 3, 7, '#283420');
      // Warhead nose
      g.tri(
        hx + dir * 8, hy - 6,
        hx + dir * 8, hy,
        hx + dir * 16, hy - 3,
        '#d83828'
      );
      g.px(hx + dir * 13, hy - 4, '#ff8070');
      break;
    }
    default: {
      // Generic crisp baton/blaster fallback
      g.rect(hx + (dir > 0 ? -1 : -9), hy - 3, 10, 3, metal);
      g.rect(hx + (dir > 0 ? 0 : -8), hy - 3, 8, 1, metalHi);
      break;
    }
  }
}

// =========================================================================
// 3/4 BACK-SPRITE PALETTES & BUILDER (56 × 64)
// =========================================================================

const BACK_PROFILES = {
  prollo: {
    name: 'tobi',
    skin: '#d89b6e', hair: '#2a1d17', shirt: '#f0f4f8', accent: '#3078e0',
    pants: '#2c4870', shoes: '#f0f4f8', build: 'athletic', accessory: 'hand_tat',
  },
  tobi: {
    name: 'tobi',
    skin: '#d89b6e', hair: '#2a1d17', shirt: '#f0f4f8', accent: '#3078e0',
    pants: '#2c4870', shoes: '#f0f4f8', build: 'athletic', accessory: 'hand_tat',
  },
  mausi: {
    name: 'anni',
    skin: '#e8b48e', hair: '#5a301c', shirt: '#1c2028', accent: '#ec4899',
    pants: '#3a6fa8', shoes: '#f8f8f0', build: 'slim_anni', accessory: 'pink_cap',
  },
  anni: {
    name: 'anni',
    skin: '#e8b48e', hair: '#5a301c', shirt: '#1c2028', accent: '#ec4899',
    pants: '#3a6fa8', shoes: '#f8f8f0', build: 'slim_anni', accessory: 'pink_cap',
  },
  harley_quinn: {
    skin: '#f4d8d8', hair: '#f0d860', shirt: '#e04088', accent: '#2878e0',
    pants: '#2048a0', shoes: '#e04088', build: 'slim', accessory: 'harley_pigtails',
  },
  harley: {
    skin: '#f4d8d8', hair: '#f0d860', shirt: '#e04088', accent: '#2878e0',
    pants: '#2048a0', shoes: '#e04088', build: 'slim', accessory: 'harley_pigtails',
  },
  john_wick: {
    skin: '#e0b088', hair: '#181c24', shirt: '#1c2430', accent: '#485468',
    pants: '#121820', shoes: '#181c24', build: 'std', accessory: 'wick_hair',
  },
  john_cena: {
    skin: '#e0ac80', hair: '#4a2c18', shirt: '#209048', accent: '#f0c030',
    pants: '#284880', shoes: '#f0f4f8', build: 'heavy', accessory: 'cena_cap',
  },
  cyber_arnie: {
    skin: '#b8c4cc', hair: '#283038', shirt: '#384450', accent: '#e83030',
    pants: '#1c242c', shoes: '#181c24', build: 'heavy', accessory: 'cyber_glow',
  },
  lara_croft: {
    skin: '#dfb088', hair: '#4a2818', shirt: '#149088', accent: '#785028',
    pants: '#684428', shoes: '#483020', build: 'slim', accessory: 'braid',
  },
  lara: {
    skin: '#dfb088', hair: '#4a2818', shirt: '#149088', accent: '#785028',
    pants: '#684428', shoes: '#483020', build: 'slim', accessory: 'braid',
  },
  chuck_norris: {
    skin: '#e0ac80', hair: '#905828', shirt: '#2858b0', accent: '#b88448',
    pants: '#203868', shoes: '#603820', build: 'std', accessory: 'cowboy_hat',
  },
  chuck: {
    skin: '#e0ac80', hair: '#905828', shirt: '#2858b0', accent: '#b88448',
    pants: '#203868', shoes: '#603820', build: 'std', accessory: 'cowboy_hat',
  },
  rambo: {
    skin: '#cf9264', hair: '#1c1814', shirt: '#486820', accent: '#d82828',
    pants: '#2c4820', shoes: '#282420', build: 'heavy', accessory: 'red_bandana',
  },
  bud_spencer: {
    skin: '#dfb088', hair: '#482c18', shirt: '#b86820', accent: '#f0d8a8',
    pants: '#3c68a8', shoes: '#603820', build: 'heavy', accessory: 'broad_beard',
  },
  bud: {
    skin: '#dfb088', hair: '#482c18', shirt: '#b86820', accent: '#f0d8a8',
    pants: '#3c68a8', shoes: '#603820', build: 'heavy', accessory: 'broad_beard',
  },
  wednesday: {
    skin: '#f0eef0', hair: '#181820', shirt: '#1c1c26', accent: '#e8e8f0',
    pants: '#121218', shoes: '#181820', build: 'slim', accessory: 'twin_braids',
  },
  furiosa: {
    skin: '#e0b088', hair: '#201c18', shirt: '#484038', accent: '#98a8b8',
    pants: '#2c2824', shoes: '#181818', build: 'slim', accessory: 'mech_arm',
  },
  wade: {
    skin: '#c82828', hair: '#901818', shirt: '#c82828', accent: '#20242c',
    pants: '#881818', shoes: '#20242c', build: 'std', accessory: 'wade_hood',
  },
  beatrix: {
    skin: '#ecc098', hair: '#f0d048', shirt: '#f0c820', accent: '#181c24',
    pants: '#d8b018', shoes: '#181c24', build: 'slim', accessory: 'blond_ponytail',
  },
  heisenberg_jr: {
    skin: '#e0b088', hair: '#302824', shirt: '#f0c828', accent: '#202428',
    pants: '#c8a018', shoes: '#283038', build: 'std', accessory: 'fedora',
  },
  heisenberg: {
    skin: '#e0b088', hair: '#302824', shirt: '#f0c828', accent: '#202428',
    pants: '#c8a018', shoes: '#283038', build: 'std', accessory: 'fedora',
  },
  ba_baracus: {
    skin: '#7c4c28', hair: '#181820', shirt: '#20242c', accent: '#f0c030',
    pants: '#284880', shoes: '#20242c', build: 'heavy', accessory: 'mohawk',
  },
  kneipenschlaeger: {
    skin: '#e0ac7c', hair: '#683c1c', shirt: '#a85820', accent: '#d89048',
    pants: '#283448', shoes: '#382418', build: 'heavy', accessory: 'cap',
  },
  tuersteher: {
    skin: '#e4b484', hair: '#242c38', shirt: '#1c2430', accent: '#687888',
    pants: '#10141c', shoes: '#181820', build: 'heavy', accessory: 'earpiece',
  },
  fluchtfahrer: {
    skin: '#cf9868', hair: '#181c24', shirt: '#1468a0', accent: '#60b8f0',
    pants: '#1c2838', shoes: '#e8edf0', build: 'std', accessory: 'bandana_blue',
  },
  danny_chris: {
    skin: '#e8b890', hair: '#482414', shirt: '#7038d0', accent: '#c090ff',
    pants: '#202838', shoes: '#f0f4f8', build: 'std', accessory: 'headphones',
  },
  soso: {
    skin: '#ecc098', hair: '#582080', shirt: '#e04098', accent: '#f8a0d0',
    pants: '#342c78', shoes: '#f8f0f4', build: 'slim', accessory: 'long_hair',
  },
  patrick: {
    skin: '#e8b890', hair: '#683c1c', shirt: '#209848', accent: '#78e090',
    pants: '#283848', shoes: '#f0f4f8', build: 'std', accessory: 'cap',
  },
};

function applyTobiOutfit(base, outfitId) {
  const o = String(outfitId || '').toLowerCase();
  if (o.includes('suit') || o.includes('anzug') || o.includes('gala')) {
    return { ...base, shirt: '#1c2434', accent: '#e03840', pants: '#141c28', jacket: true };
  }
  if (o.includes('beach') || o.includes('strand') || o.includes('badehose')) {
    return { ...base, shirt: base.skin, accent: '#38b8e0', pants: '#2890d0', shirtless: true };
  }
  if (o.includes('sport') || o.includes('gym') || o.includes('hoodie')) {
    return { ...base, shirt: '#2860b8', accent: '#60b0f8', pants: '#1c2430', hoodie: true };
  }
  if (o.includes('luxus') || o.includes('gold')) {
    return { ...base, shirt: '#20242c', accent: '#f0c030', pants: '#1c2430', hoodie: true };
  }
  // Default streetwear: crisp white tank top + sporty blue stripe / jeans
  return { ...base, shirt: '#f0f4f8', accent: '#3878d8', pants: '#284878', tank: true };
}

function applyAnniOutfit(base, outfitId) {
  const o = String(outfitId || '').toLowerCase();
  if (o.includes('kleid') || o.includes('gala') || o.includes('dress')) {
    return { ...base, shirt: '#c82850', accent: '#f8a0b8', pants: '#b02044', accessory: 'long_hair' };
  }
  if (o.includes('bikini') || o.includes('beach') || o.includes('strand')) {
    return { ...base, shirt: '#e04890', accent: '#ff90c0', pants: '#e04890', accessory: 'pink_cap' };
  }
  if (o.includes('sport') || o.includes('gym')) {
    return { ...base, shirt: '#1c2430', accent: '#28d0c0', pants: '#202834', accessory: 'pink_cap' };
  }
  return base;
}

function buildBackSpriteCanvas(charId, weaponId, outfitId, flashWhite = false) {
  const rawKey = String(charId || 'tobi').toLowerCase();
  let p = BACK_PROFILES[rawKey] || {
    skin: '#e0b088', hair: '#382418', shirt: '#d87828', accent: '#f8d060',
    pants: '#283448', shoes: '#f0f4f8', build: 'std', accessory: '',
  };
  if (rawKey === 'prollo' || rawKey === 'tobi') p = applyTobiOutfit(p, outfitId);
  if (rawKey === 'mausi' || rawKey === 'anni') p = applyAnniOutfit(p, outfitId);

  const g = new PixelGrid(56, 64);
  const skinHi = shade(p.skin, 0.16);
  const skinSh = shade(p.skin, -0.18);
  const hairHi = shade(p.hair, 0.24);
  const hairSh = shade(p.hair, -0.25);
  const shirtHi = shade(p.shirt, 0.18);
  const shirtSh = shade(p.shirt, -0.22);
  const pantsHi = shade(p.pants, 0.16);
  const pantsSh = shade(p.pants, -0.24);

  const isAnni = p.build === 'slim_anni';
  const isSlim = p.build === 'slim' || isAnni;
  const isHeavy = p.build === 'heavy';
  const cx = 24;

  // Lower body (3/4 rear perspective — cropped at GBA baseline y=62)
  const legW = isHeavy ? 8 : isSlim ? 5 : 6;
  if (isAnni) {
    // Slim bare legs + denim cargo mini skirt + sneakers hint
    g.shadedRect(cx - 7, 48, 5, 13, p.skin, skinHi, skinSh);
    g.shadedRect(cx + 2, 48, 5, 13, p.skin, skinHi, skinSh);
    // Black ankle socks
    g.rect(cx - 7, 57, 5, 4, '#1c2028');
    g.rect(cx + 2, 57, 5, 4, '#1c2028');
    // Blue cargo denim mini skirt
    g.shadedRect(cx - 8, 38, 16, 11, p.pants, pantsHi, pantsSh);
    g.rect(cx - 9, 43, 18, 6, p.pants);
    g.rect(cx - 8, 38, 16, 2, pantsSh); // waistband
    g.rect(cx - 9, 43, 3, 4, pantsSh);  // left cargo pocket
    g.rect(cx + 6, 43, 3, 4, pantsSh);  // right cargo pocket
    g.px(cx + 7, 43, pantsHi);
    g.px(cx - 8, 43, pantsHi);
  } else {
    // Rear pants/shorts
    g.shadedRect(cx - legW - 2, 45, legW, 16, p.pants, pantsHi, pantsSh);
    g.shadedRect(cx + 2, 45, legW, 16, p.pants, pantsHi, pantsSh);
    g.rect(cx - legW - 1, 40, legW * 2 + 2, 7, p.pants);
    g.rect(cx - legW - 1, 40, legW * 2 + 2, 2, '#20242c'); // belt
    g.rect(cx - 1, 40, 3, 2, '#c8b878'); // belt buckle edge
    // Subtle back pockets
    g.rect(cx - legW + 1, 43, 4, 3, pantsSh);
    g.rect(cx + 3, 43, 4, 3, pantsSh);
  }

  // Torso (3/4 back facing up-right toward enemy)
  const tw = isHeavy ? 22 : isSlim ? 14 : 18;
  const tx = cx - Math.floor(tw / 2);
  const ty = isAnni ? 25 : 23;
  const th = isAnni ? 14 : 19;

  if (p.tank) {
    // Broad muscular bodybuilder shoulders + white tank top
    g.shadedRect(tx - 3, ty - 1, tw + 6, th, p.skin, skinHi, skinSh);
    g.shadedRect(tx + 2, ty + 1, tw - 4, th - 1, p.shirt, shirtHi, shirtSh);
    // Straps over broad shoulders
    g.rect(tx + 2, ty, 3, 3, p.shirt);
    g.rect(tx + tw - 5, ty, 3, 3, p.shirt);
    // Subtle sculpted shoulder deltoid curves
    g.rect(tx - 3, ty + 2, 3, 7, skinSh);
    g.rect(tx + tw, ty + 2, 3, 7, skinSh);
    // Sporty blue racing stripe on back
    g.rect(cx - 2, ty + 4, 4, 11, p.accent);
    g.rect(cx - 1, ty + 4, 2, 11, shade(p.accent, 0.3));
  } else if (isAnni && p.shirt === '#1c2028') {
    // Bare back + black sports crop top & thin straps
    g.shadedRect(tx, ty, tw, th, p.skin, skinHi, skinSh);
    g.shadedRect(tx, ty + 1, tw, 9, p.shirt, shirtHi, shirtSh);
    g.rect(tx + 1, ty - 1, 2, 3, p.shirt);
    g.rect(tx + tw - 3, ty - 1, 2, 3, p.shirt);
    g.rect(tx, ty + 9, tw, 1, '#b8c4cc'); // silver underband
  } else {
    g.shadedRect(tx, ty, tw, th, p.shirt, shirtHi, shirtSh);
    if (p.hoodie) {
      // Draped hood resting on upper back
      g.oval(cx, ty + 3, tw * 0.36, 4.5, shirtSh);
      g.oval(cx, ty + 2, tw * 0.28, 3.2, p.shirt);
      g.rect(cx - 1, ty + 5, 2, th - 6, p.accent);
    } else if (p.jacket) {
      // Tailored suit vents & collar
      g.rect(cx, ty + 11, 1, th - 11, shirtSh);
      g.rect(tx + 3, ty, tw - 6, 2, '#f0f4f8');
    } else if (rawKey === 'wade') {
      // Red/black tactical harness
      g.rect(cx - 1, ty, 2, th, '#20242c');
      g.rect(tx, ty + 6, tw, 2, '#20242c');
      g.line(tx + 2, ty + 1, tx + tw - 3, ty + 10, '#8898a8', 1); // katana sheath
    } else if (rawKey === 'beatrix') {
      // Iconic black side stripe on yellow tracksuit
      g.rect(tx + 1, ty, 2, th, '#181c24');
      g.rect(tx + tw - 3, ty, 2, th, '#181c24');
    } else if (rawKey === 'rambo') {
      // Crossed bullet bandolier
      g.line(tx + 2, ty + 1, tx + tw - 2, ty + th - 2, '#d8b030', 2);
      g.line(tx + 2, ty + 1, tx + tw - 2, ty + th - 2, '#604810', 1);
    } else if (rawKey === 'john_cena') {
      g.rect(cx - 4, ty + 4, 8, 6, p.accent);
      g.rect(cx - 3, ty + 5, 6, 4, p.shirt);
    } else {
      // Subtle seam / accent stripe
      g.rect(cx - 1, ty + 2, 2, th - 4, p.accent);
    }
  }

  // Left arm (near side, angled slightly forward)
  const laX = tx - (isHeavy ? 6 : 4);
  const laCol = (p.tank || isAnni || p.shirtless) ? p.skin : p.shirt;
  g.shadedRect(laX, ty + 2, isHeavy ? 6 : 4, 15, laCol, shade(laCol, 0.14), shade(laCol, -0.2));
  g.rect(laX, ty + 16, isHeavy ? 6 : 4, 4, p.skin);

  // Right arm (extended toward enemy, holding weapon!)
  const raCol = p.accessory === 'mech_arm' ? '#708090' : (p.tank || isAnni || p.shirtless) ? p.skin : p.shirt;
  const rxStart = tx + tw - 1;
  g.line(rxStart, ty + 3, rxStart + 9, ty + 1, raCol, isHeavy ? 6 : 5);
  g.line(rxStart, ty + 2, rxStart + 9, ty, shade(raCol, 0.16), 2);
  // Hand (right fist at hx, hy)
  const hx = rxStart + 10;
  const hy = ty + 1;
  g.oval(hx, hy, 3.0, 2.8, p.accessory === 'mech_arm' ? '#98a8b8' : p.skin);
  // Tobi's signature subtle hand tattoo on back of right hand!
  if (p.accessory === 'hand_tat') {
    g.px(hx - 1, hy, '#28384c');
    g.px(hx, hy - 1, '#28384c');
    g.px(hx + 1, hy, '#28384c');
  }

  // Neck
  g.shadedRect(cx - 3, ty - 4, 6, 5, p.skin, skinHi, skinSh);

  // Head (3/4 rear angle)
  const headY = isAnni ? 14 : 13;
  const headRx = isHeavy ? 9 : 8;
  const headRy = isAnni ? 8.5 : 8.5;
  g.oval(cx + 1, headY, headRx, headRy, p.skin);
  // Slight side ear visible on left
  g.oval(cx - headRx + 1, headY + 1, 2.2, 2.8, skinSh);

  // Hair base (covers back of head)
  if (p.accessory === 'wade_hood') {
    g.oval(cx + 1, headY - 1, headRx + 0.5, headRy + 0.5, '#c82828');
    g.rect(cx - 5, headY - 3, 12, 3, '#901818');
    g.px(cx + 5, headY - 2, '#f8f8f0');
  } else {
    g.oval(cx, headY - 1.5, headRx + 0.8, headRy + 0.3, p.hair);
    // Hair highlight band (classic GBA crescent!)
    g.rect(cx - 4, headY - 6, 8, 2, hairHi);
    g.rect(cx - 5, headY + 2, 10, 4, hairSh);
    if (rawKey === 'prollo' || rawKey === 'tobi') {
      // Short crisp dark fade on nape
      g.rect(cx - 5, headY + 3, 11, 3, skinSh);
      g.rect(cx - 4, headY + 2, 9, 2, '#3a2a22');
      // Slight jaw/cheek turned right
      g.rect(cx + 6, headY + 1, 3, 4, p.skin);
    }
  }

  // Signature accessories / hairstyles
  switch (p.accessory) {
    case 'pink_cap': {
      // Anni's shorter wavy chestnut-brown bob (above shoulders) + pink snapback cap
      g.oval(cx - 1, headY + 2.5, 6.2, 4.2, p.hair);
      g.rect(cx - 6, headY + 1, 10, 4, p.hair);
      g.rect(cx - 5, headY + 2, 2, 3, hairHi);
      g.oval(cx + 1, headY - 4.5, headRx + 1.1, 5.2, '#ec4899');
      g.rect(cx - 6, headY - 3, 14, 2, '#db2777');
      // Flat brim extending right
      g.rect(cx + 5, headY - 4, 9, 3, '#f472b6');
      g.px(cx + 1, headY - 9, '#f8a8d0'); // top button
      break;
    }
    case 'long_hair': {
      g.rect(cx - 6, headY + 2, 13, 10, p.hair);
      g.rect(cx - 4, headY + 3, 3, 8, hairHi);
      break;
    }
    case 'braid':
    case 'blond_ponytail': {
      g.line(cx - 2, headY + 3, cx - 5, headY + 17, p.hair, 3);
      g.line(cx - 2, headY + 3, cx - 4, headY + 15, hairHi, 1);
      g.rect(cx - 4, headY + 4, 4, 2, p.accent); // tie
      break;
    }
    case 'twin_braids': {
      g.line(cx - 6, headY + 2, cx - 8, headY + 16, '#181820', 2);
      g.line(cx + 7, headY + 2, cx + 9, headY + 15, '#181820', 2);
      break;
    }
    case 'harley_pigtails': {
      // Pink & blue twin pigtails!
      g.oval(cx - 9, headY + 3, 3.2, 7, '#e84890');
      g.oval(cx + 10, headY + 3, 3.2, 7, '#2878e8');
      g.rect(cx - 9, headY - 2, 3, 2, '#182028');
      g.rect(cx + 8, headY - 2, 3, 2, '#182028');
      break;
    }
    case 'cena_cap':
    case 'cap': {
      const capCol = p.accessory === 'cena_cap' ? '#1c7838' : '#c83028';
      g.oval(cx + 1, headY - 4.5, headRx + 0.8, 5, capCol);
      g.rect(cx + 5, headY - 4, 8, 2, shade(capCol, -0.25));
      g.px(cx + 1, headY - 9, '#f0f4f8');
      break;
    }
    case 'cowboy_hat': {
      g.rect(cx - 11, headY - 3, 24, 3, '#b88448');
      g.rect(cx - 6, headY - 10, 14, 7, '#c89858');
      g.rect(cx - 6, headY - 5, 14, 2, '#543018');
      break;
    }
    case 'fedora': {
      g.rect(cx - 10, headY - 4, 22, 2, '#1c2028');
      g.rect(cx - 6, headY - 10, 14, 6, '#282c34');
      g.rect(cx - 6, headY - 6, 14, 2, '#485468');
      break;
    }
    case 'red_bandana': {
      g.rect(cx - 8, headY - 4, 17, 3, '#d82828');
      g.line(cx - 8, headY - 2, cx - 14, headY + 4, '#d82828', 2);
      g.line(cx - 8, headY - 1, cx - 12, headY + 7, '#a81818', 1);
      break;
    }
    case 'bandana_blue': {
      g.rect(cx - 8, headY - 4, 17, 3, '#2888d8');
      g.line(cx - 8, headY - 2, cx - 13, headY + 3, '#2888d8', 2);
      break;
    }
    case 'mohawk': {
      g.rect(cx - 7, headY - 1, 16, 8, p.skin);
      g.rect(cx - 2, headY - 10, 5, 14, '#181820');
      g.rect(cx - 1, headY - 9, 2, 10, '#384048');
      // Gold chain glimpse on neck
      g.rect(cx - 4, ty - 1, 9, 2, '#f0c030');
      break;
    }
    case 'headphones': {
      g.rect(cx - 8, headY - 8, 17, 2, '#20242c');
      g.rect(cx - 9, headY - 2, 3, 5, '#c090ff');
      g.rect(cx + 8, headY - 2, 3, 5, '#c090ff');
      break;
    }
    case 'cyber_glow': {
      g.px(cx + 9, headY, '#ff3030');
      g.px(cx + 8, headY, '#ff9090');
      break;
    }
    default:
      break;
  }

  // Draw equipped weapon cleanly in right hand
  drawPixelWeapon(g, weaponId, hx, hy, 'back');

  g.applyOutline(GBA_OUTLINE);
  return g.toCanvas(flashWhite);
}

// =========================================================================
// ENEMY FRONT-SPRITE PALETTES & BUILDER (48 × 58)
// =========================================================================

function resolveEnemyKind(rawKind) {
  const k = String(rawKind || 'rival').toLowerCase();
  if (k.includes('sek')) return 'sek';
  if (k.includes('poliz') || k.includes('police') || k.includes('cop')) return 'polizei';
  if (k.includes('oma') || k.includes('grandma') || k.includes('thea')) return 'oma';
  if (k.includes('tuer') || k.includes('bouncer')) return 'tuersteher';
  if (k.includes('shop') || k.includes('laden') || k.includes('chef')) return 'shopkeeper';
  if (k.includes('trump')) return 'trump';
  if (k.includes('blood')) return 'bloods';
  if (k.includes('afd')) return 'afd';
  if (k.includes('skin') || k.includes('nazi') || k.includes('rowdy')) return 'skinhead';
  if (k.includes('rocket')) return 'team_rocket';
  if (k.includes('guard')) return 'tuersteher';
  return 'rival';
}

function buildFrontSpriteCanvas(enemyKind, weaponId, isJackpot = false, flashWhite = false) {
  const kind = resolveEnemyKind(enemyKind);
  const g = new PixelGrid(48, 58);

  const palettes = {
    polizei: { skin: '#e6b88a', hair: '#303840', shirt: '#1c4488', accent: '#f0f4f8', pants: '#142444', shoes: '#141820' },
    sek:     { skin: '#d8aa7e', hair: '#202830', shirt: '#242c38', accent: '#48c8f0', pants: '#181e28', shoes: '#10141c' },
    oma:     { skin: '#edd0b8', hair: '#c4ccd4', shirt: '#8838a8', accent: '#e0b0f8', pants: '#582870', shoes: '#383038' },
    tuersteher: { skin: '#dca87c', hair: '#20242c', shirt: '#20242c', accent: '#f0f4f8', pants: '#12161e', shoes: '#101418' },
    shopkeeper: { skin: '#e6b488', hair: '#4a3020', shirt: '#d8e0e8', accent: '#208850', pants: '#283848', shoes: '#282018' },
    trump:   { skin: '#f09448', hair: '#f8d840', shirt: '#1c2c58', accent: '#e02828', pants: '#141c38', shoes: '#141820' },
    bloods:  { skin: '#8c5830', hair: '#181414', shirt: '#cc2424', accent: '#f8f0f0', pants: '#1c1c22', shoes: '#b01818' },
    afd:     { skin: '#e6b88a', hair: '#687078', shirt: '#1888d0', accent: '#d8f0ff', pants: '#243040', shoes: '#282c34' },
    skinhead:{ skin: '#e0b080', hair: '',        shirt: '#4c5c28', accent: '#303c18', pants: '#1c1c1c', shoes: '#101014' },
    team_rocket: { skin: '#f0c49c', hair: '#384098', shirt: '#1c2028', accent: '#e02828', pants: '#181c24', shoes: '#141820' },
    rival:   { skin: '#e2b084', hair: '#2c1c14', shirt: '#343c4c', accent: '#f0a828', pants: '#202838', shoes: '#1c2028' },
  };
  const p = palettes[kind] || palettes.rival;
  const skinHi = shade(p.skin, 0.14);
  const skinSh = shade(p.skin, -0.18);
  const shirtHi = shade(p.shirt, 0.18);
  const shirtSh = shade(p.shirt, -0.22);
  const pantsHi = shade(p.pants, 0.16);
  const pantsSh = shade(p.pants, -0.24);

  const cx = 24;
  const isBroad = kind === 'tuersteher' || kind === 'sek' || kind === 'skinhead';
  const isOma = kind === 'oma';

  // Feet & legs
  const legW = isBroad ? 7 : 5;
  const legH = isOma ? 10 : 14;
  const legY = 40;
  if (isOma) {
    // Skirt
    g.shadedRect(cx - 9, 36, 18, 12, p.pants, pantsHi, pantsSh);
    g.rect(cx - 5, 48, 4, 4, p.skin);
    g.rect(cx + 1, 48, 4, 4, p.skin);
    g.rect(cx - 6, 52, 5, 3, p.shoes);
    g.rect(cx + 1, 52, 5, 3, p.shoes);
  } else {
    g.shadedRect(cx - legW - 1, legY, legW, legH, p.pants, pantsHi, pantsSh);
    g.shadedRect(cx + 1, legY, legW, legH, p.pants, pantsHi, pantsSh);
    g.rect(cx - legW - 2, 53, legW + 2, 3, p.shoes);
    g.rect(cx + 1, 53, legW + 2, 3, p.shoes);
    if (kind === 'skinhead') {
      // Heavy boots with white laces
      g.rect(cx - legW - 2, 50, legW + 1, 3, '#101014');
      g.rect(cx + 1, 50, legW + 1, 3, '#101014');
      g.px(cx - legW, 52, '#f0f0f0');
      g.px(cx + 3, 52, '#f0f0f0');
    }
  }

  // Torso
  const tw = isBroad ? 20 : isOma ? 15 : 16;
  const tx = cx - Math.floor(tw / 2);
  const ty = 22;
  const th = isOma ? 15 : 19;
  g.shadedRect(tx, ty, tw, th, p.shirt, shirtHi, shirtSh);

  // Archetype torso details
  if (kind === 'polizei') {
    g.rect(cx - 5, ty + 2, 10, 12, '#142038'); // vest
    g.rect(tx, ty + 9, tw, 3, '#f0f4f8');      // white police stripe
    g.rect(cx + 2, ty + 4, 3, 3, '#f0c030');   // gold badge
    g.rect(tx, ty + th - 2, tw, 2, '#141820'); // duty belt
  } else if (kind === 'sek') {
    g.rect(tx - 2, ty, 4, 7, '#303848');       // armored shoulder pads
    g.rect(tx + tw - 2, ty, 4, 7, '#303848');
    g.rect(cx - 6, ty + 2, 12, 13, '#141820'); // heavy plate carrier
    g.rect(cx - 4, ty + 5, 8, 2, '#f0f4f8');   // SEK stencil
    g.rect(cx - 4, ty + 9, 8, 2, '#48c8f0');
  } else if (kind === 'oma') {
    g.rect(cx - 3, ty, 6, 6, '#f8e8ff');       // blouse collar
    g.px(cx, ty + 8, '#f0c030');               // gold buttons
    g.px(cx, ty + 11, '#f0c030');
    // Shopping bag on right arm side
    g.rect(tx + tw + 1, ty + 11, 6, 8, '#c89858');
    g.rect(tx + tw + 2, ty + 12, 4, 3, '#48a848'); // leeks/groceries
  } else if (kind === 'trump') {
    g.tri(cx - 4, ty, cx + 4, ty, cx, ty + 9, '#f8f8f8'); // dress shirt V
    g.rect(cx - 1, ty + 1, 3, 19, '#e02828');             // iconic long red tie
    g.px(cx, ty + 20, '#b81818');
  } else if (kind === 'bloods') {
    g.rect(cx - 5, ty + 10, 10, 5, '#981818'); // hoodie pocket
    g.rect(cx - 3, ty, 1, 6, '#f8f0f0');       // drawstrings
    g.rect(cx + 2, ty, 1, 6, '#f8f0f0');
    g.rect(cx - 3, ty + 2, 6, 2, '#f0c030');   // gold chain
  } else if (kind === 'afd') {
    g.tri(cx - 3, ty, cx + 3, ty, cx, ty + 7, '#f8f8f8');
    g.rect(cx - 1, ty + 1, 2, 13, '#085898'); // blue tie
    // Briefcase in off hand
    g.rect(tx + tw + 1, ty + 13, 6, 6, '#483020');
    g.px(tx + tw + 3, ty + 12, '#201810');
  } else if (kind === 'shopkeeper') {
    g.rect(tx + 2, ty + 4, tw - 4, th + 2, '#208850'); // apron
    g.rect(cx - 4, ty + 9, 8, 4, '#186838');
  } else if (kind === 'tuersteher') {
    g.tri(cx - 3, ty, cx + 3, ty, cx, ty + 7, '#f0f4f8');
    g.rect(cx - 1, ty + 1, 2, 10, '#181c24'); // black tie
    g.rect(tx, ty + th - 2, tw, 2, '#303840');
  } else if (kind === 'team_rocket') {
    // Classic red "R" chest emblem
    g.rect(cx - 3, ty + 4, 2, 9, '#e02828');
    g.rect(cx - 1, ty + 4, 4, 2, '#e02828');
    g.rect(cx + 2, ty + 6, 2, 2, '#e02828');
    g.rect(cx - 1, ty + 8, 3, 2, '#e02828');
    g.rect(cx + 1, ty + 10, 3, 3, '#e02828');
  } else {
    g.rect(cx - 2, ty + 2, 4, 13, p.accent);
  }

  // Right arm (enemy's left side visually on screen = right side)
  g.shadedRect(tx + tw, ty + 2, 4, 13, p.shirt, shirtHi, shirtSh);
  g.oval(tx + tw + 2, ty + 15, 2.3, 2.3, p.skin);

  // Left weapon arm (enemy's right side = facing player on LEFT)
  const hx = tx - 4;
  const hy = ty + 10;
  g.shadedRect(tx - 5, ty + 2, 5, 10, p.shirt, shirtHi, shirtSh);
  g.oval(hx, hy, 2.5, 2.5, p.skin);

  // Head
  const headY = 14;
  g.shadedRect(cx - 2, ty - 3, 4, 4, p.skin, skinHi, skinSh);
  g.oval(cx, headY, isOma ? 6.8 : 7.2, 7.6, p.skin);
  g.rect(cx - 6, headY - 2, 2, 4, skinHi);
  g.rect(cx + 5, headY - 1, 2, 5, skinSh);

  // Eyes & mouth
  g.px(cx - 3, headY, '#182028');
  g.px(cx + 2, headY, '#182028');
  g.rect(cx - 2, headY + 4, 4, 1, '#543020');

  // Hair / headwear / glasses
  if (kind === 'polizei') {
    g.oval(cx, headY - 5, 8.2, 4.2, '#1c4488');
    g.rect(cx - 8, headY - 4, 16, 2, '#142038');
    g.rect(cx - 6, headY - 3, 10, 2, '#10141c'); // visor brim
    g.px(cx, headY - 6, '#f0c030');              // cap badge
  } else if (kind === 'sek') {
    g.oval(cx, headY - 3, 8.8, 6.2, '#202830');
    g.rect(cx - 7, headY - 2, 14, 5, '#141c24'); // tactical visor
    g.rect(cx - 5, headY - 1, 9, 2, '#48c8f0');  // blue sheen
    g.px(cx - 4, headY - 1, '#d8f8ff');
  } else if (kind === 'oma') {
    g.oval(cx, headY - 5, 8.2, 4.8, '#c4ccd4');
    g.oval(cx + 7, headY - 6, 3.8, 3.8, '#b0b8c0'); // grey bun
    g.rect(cx - 6, headY - 3, 3, 3, '#d8e0e8');
    // Round spectacles
    g.rect(cx - 5, headY - 1, 4, 3, '#d0f0ff');
    g.rect(cx + 1, headY - 1, 4, 3, '#d0f0ff');
    g.px(cx - 3, headY, '#182028');
    g.px(cx + 3, headY, '#182028');
    g.px(cx - 1, headY, '#303840');
  } else if (kind === 'trump') {
    // Swept iconic golden blond quiff
    g.oval(cx - 1, headY - 6.5, 9, 4.5, '#f8d840');
    g.rect(cx - 8, headY - 8, 12, 3, '#fff088');
    g.rect(cx + 3, headY - 6, 5, 4, '#d8a820');
  } else if (kind === 'bloods') {
    // Red bandana & sunglasses
    g.rect(cx - 7, headY - 5, 14, 4, '#cc2424');
    g.rect(cx - 6, headY - 4, 10, 1, '#f87070');
    g.line(cx + 7, headY - 3, cx + 11, headY + 1, '#cc2424', 2);
    g.rect(cx - 5, headY - 1, 10, 3, '#181820');
  } else if (kind === 'skinhead') {
    // Smooth bald dome with shine
    g.rect(cx - 3, headY - 6, 4, 2, '#f8e0c8');
  } else if (kind === 'tuersteher') {
    g.oval(cx, headY - 5, 7.6, 3.8, p.hair);
    g.rect(cx - 5, headY - 1, 10, 3, '#101418'); // shades
    g.px(cx - 4, headY - 1, '#607080');
  } else if (kind === 'team_rocket') {
    g.oval(cx, headY - 4, 8, 5, p.hair);
    g.rect(cx - 8, headY - 5, 16, 3, '#1c2028'); // cap
    g.rect(cx - 6, headY - 3, 10, 2, '#101418');
    g.px(cx, headY - 5, '#e02828');
  } else {
    g.oval(cx, headY - 5, 7.8, 4.2, p.hair);
    g.rect(cx - 5, headY - 6, 7, 2, shade(p.hair, 0.25));
    if (kind === 'rival') {
      g.rect(cx - 5, headY - 1, 10, 3, '#181c24');
    }
  }

  // Golden crown above head for Jackpot enemies!
  if (isJackpot) {
    const cy = 2;
    g.rect(cx - 6, cy + 2, 12, 4, '#f0c030');
    g.px(cx - 6, cy + 1, '#f0c030');
    g.px(cx - 5, cy, '#fff088');
    g.px(cx, cy, '#fff088');
    g.px(cx, cy + 1, '#f0c030');
    g.px(cx + 5, cy, '#fff088');
    g.px(cx + 6, cy + 1, '#f0c030');
    g.px(cx, cy + 3, '#e03030');
  }

  // Weapon overlaid into enemy hand (pointing left toward player)
  drawPixelWeapon(g, weaponId, hx, hy, 'front');

  g.applyOutline(GBA_OUTLINE);
  return g.toCanvas(flashWhite);
}

// =========================================================================
// PUBLIC EXPORTS: Back-Sprites, Front-Sprites, Pokémon PNG Sprites
// =========================================================================

export function drawGbaBackSprite(ctx, charId, weaponId, x, y, opts = {}) {
  if (!ctx) return;
  const outfitId = opts.outfitId || '';
  const scale = Math.max(1, Math.round(opts.scale || 1));
  const flash = Boolean(opts.hitFlash);
  const wId = normalizeWeaponId(weaponId);
  const key = `back:${String(charId || 'tobi').toLowerCase()}:${String(outfitId).toLowerCase()}:${wId}:${flash ? 1 : 0}`;
  let spr = spriteCache.get(key);
  if (!spr) {
    spr = buildBackSpriteCanvas(charId, wId, outfitId, flash);
    if (spr) spriteCache.set(key, spr);
  }
  if (!spr) return;

  const dw = spr.width * scale;
  const dh = spr.height * scale;
  const dx = Math.round(x - dw / 2);
  const dy = Math.round(y - dh);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
  ctx.drawImage(spr, dx, dy, dw, dh);
  ctx.restore();
}

export function drawGbaFrontSprite(ctx, enemyKind, weaponId, x, y, opts = {}) {
  if (!ctx) return;
  const scale = Math.max(1, Math.round(opts.scale || 1));
  const isJackpot = Boolean(opts.isJackpot);
  const flash = Boolean(opts.hitFlash);
  const wId = normalizeWeaponId(weaponId);
  const key = `front:${resolveEnemyKind(enemyKind)}:${wId}:${isJackpot ? 1 : 0}:${flash ? 1 : 0}`;
  let spr = spriteCache.get(key);
  if (!spr) {
    spr = buildFrontSpriteCanvas(enemyKind, wId, isJackpot, flash);
    if (spr) spriteCache.set(key, spr);
  }
  if (!spr) return;

  const dw = spr.width * scale;
  const dh = spr.height * scale;
  const dx = Math.round(x - dw / 2);
  const dy = Math.round(y - dh);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
  ctx.drawImage(spr, dx, dy, dw, dh);
  ctx.restore();
}

export function preloadGbaPokemonSprite(pokeId) {
  const id = String(pokeId || '').toLowerCase().trim();
  if (!id || typeof Image === 'undefined') return null;
  if (pokeImgCache.has(id)) return pokeImgCache.get(id);
  const img = new Image();
  img.decoding = 'async';
  img.src = `./assets/gba_pokemon/${id}.png`;
  pokeImgCache.set(id, img);
  return img;
}

export function preloadAllGbaPokemonSprites(extraIds = []) {
  for (const id of KNOWN_POKE_IDS) preloadGbaPokemonSprite(id);
  for (const id of extraIds) preloadGbaPokemonSprite(id);
}

function getWhiteFlashCanvas(id, img) {
  const key = `${id}:${img.naturalWidth}x${img.naturalHeight}`;
  if (pokeFlashCache.has(key)) return pokeFlashCache.get(key);
  const c = createCanvas(img.naturalWidth, img.naturalHeight);
  if (!c) return null;
  const fctx = c.getContext('2d');
  fctx.imageSmoothingEnabled = false;
  fctx.drawImage(img, 0, 0);
  fctx.globalCompositeOperation = 'source-in';
  fctx.fillStyle = '#f8f8f0';
  fctx.fillRect(0, 0, c.width, c.height);
  pokeFlashCache.set(key, c);
  return c;
}

function drawFallbackPokeSilhouette(ctx, x, y, size, color = '#40b8f8', flash = false) {
  const s = Math.max(16, Math.round(size));
  const half = Math.round(s / 2);
  ctx.save();
  ctx.fillStyle = flash ? '#f8f8f0' : GBA_OUTLINE;
  ctx.fillRect(Math.round(x - half * 0.6), Math.round(y - s * 0.78), Math.round(s * 0.6), Math.round(s * 0.56));
  ctx.fillStyle = flash ? '#f8f8f0' : color;
  ctx.fillRect(Math.round(x - half * 0.52), Math.round(y - s * 0.72), Math.round(s * 0.52), Math.round(s * 0.44));
  ctx.restore();
}

export function drawGbaPokemonSprite(ctx, pokeId, x, y, size = 64, opts = {}) {
  if (!ctx) return;
  const id = String(pokeId || 'pikachu').toLowerCase().trim();
  const img = preloadGbaPokemonSprite(id);
  const sx = Number.isFinite(opts.scaleX) ? opts.scaleX : 1;
  const sy = Number.isFinite(opts.scaleY) ? opts.scaleY : 1;
  const flipX = Boolean(opts.flipX);
  const flash = Boolean(opts.hitFlash);
  const offsetY = Math.round(opts.offsetY || 0);
  const dw = Math.round(size * sx);
  const dh = Math.round(size * sy);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (opts.alpha != null) ctx.globalAlpha = opts.alpha;

  // Ground pixel shadow ellipse
  if (opts.shadow !== false) {
    ctx.fillStyle = 'rgba(24, 32, 40, 0.28)';
    const shW = Math.round(size * 0.58);
    const shH = Math.max(3, Math.round(size * 0.1));
    ctx.fillRect(Math.round(x - shW / 2), Math.round(y - Math.round(shH / 2)), shW, shH);
    ctx.fillRect(Math.round(x - shW * 0.36), Math.round(y - shH), Math.round(shW * 0.72), Math.round(shH * 2));
  }

  if (img && img.complete && img.naturalWidth > 0) {
    const src = flash ? (getWhiteFlashCanvas(id, img) || img) : img;
    ctx.translate(Math.round(x), Math.round(y + offsetY));
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(src, Math.round(-dw / 2), Math.round(-dh), dw, dh);
  } else {
    drawFallbackPokeSilhouette(ctx, Math.round(x), Math.round(y + offsetY), size, opts.fallbackColor || '#58c0f0', flash);
  }

  ctx.restore();
}
