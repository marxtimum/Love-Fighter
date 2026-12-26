// Project Love Fighter – HD-GBA / NDS (480×264) Anime Pixel-Art Sprite Engine
// Renders crisp 108×112 3/4 trainer/crew back-sprites, 92×98 full-body enemy front-sprites,
// dynamic pixel-outlined weapon overlays for all 23+ weapons, Jackpot crowns, smooth faint-sink clipping,
// and 112–118px scaled Gen-1/Kult Pokémon PNG sprites with zero antialiasing blur.

const GBA_OUTLINE = '#182028';
const spriteCache = new Map();
const trainerImgCache = new Map();
const pokeImgCache = new Map();
const pokeFlashCache = new Map();

const KNOWN_POKE_IDS = [
  'bisasam', 'glumanda', 'schiggy', 'pikachu', 'pummeluff', 'mauzi', 'enton',
  'fukano', 'abra', 'machollo', 'gengar', 'evoli', 'relaxo', 'dratini',
  'die_maus', 'flegmon', 'lapras', 'mew', 'saskia', 'tragosso', 'vulpix',
];

// Exact PNG asset metadata & weapon-hand pixel anchors (measured on 108×112 / 92×98 sprites)
const TRAINER_SPRITE_META = {
  // Tobi (prollo) outfits
  back_tobi_streetwear: { w: 108, h: 112, hx: 98, hy: 74, skin: '#dfa074', handTat: true },
  back_tobi_sport:      { w: 108, h: 112, hx: 98, hy: 74, skin: '#dfa074', handTat: true },
  back_tobi_leather:    { w: 108, h: 112, hx: 98, hy: 74, skin: '#dfa074', handTat: true },
  back_tobi_beach:      { w: 108, h: 112, hx: 98, hy: 74, skin: '#dfa074', handTat: true },
  back_tobi_date:       { w: 108, h: 112, hx: 98, hy: 65, skin: '#dfa074', handTat: true },

  // Anni (mausi) outfits
  back_anni_streetwear: { w: 108, h: 112, hx: 93, hy: 57, skin: '#eab48e' },
  back_anni_denim:      { w: 108, h: 112, hx: 95, hy: 57, skin: '#eab48e' },
  back_anni_beach:      { w: 108, h: 112, hx: 93, hy: 57, skin: '#eab48e' },
  back_anni_date:       { w: 108, h: 112, hx: 94, hy: 56, skin: '#eab48e' },
  back_anni_roadtrip:   { w: 108, h: 112, hx: 98, hy: 66, skin: '#eab48e' },
  back_anni_sport:      { w: 108, h: 112, hx: 98, hy: 66, skin: '#eab48e' },
  back_anni_hoodie:     { w: 108, h: 112, hx: 98, hy: 67, skin: '#eab48e' },
  back_anni_leather:    { w: 108, h: 112, hx: 98, hy: 66, skin: '#eab48e' },

  // 20 Crew back-sprites
  back_harley_quinn:     { w: 108, h: 112, hx: 98, hy: 69, skin: '#f6d8d8' },
  back_john_wick:        { w: 108, h: 112, hx: 98, hy: 70, skin: '#e2b088' },
  back_john_cena:        { w: 108, h: 112, hx: 98, hy: 70, skin: '#e2ac80' },
  back_bud_spencer:      { w: 108, h: 112, hx: 98, hy: 71, skin: '#dfb088' },
  back_cyber_arnie:      { w: 108, h: 112, hx: 98, hy: 74, skin: '#d8a882' },
  back_beatrix:          { w: 108, h: 112, hx: 98, hy: 76, skin: '#ecc098' },
  back_lara_croft:       { w: 108, h: 112, hx: 98, hy: 70, skin: '#dfb088' },
  back_rambo:            { w: 108, h: 112, hx: 98, hy: 75, skin: '#cf9264' },
  back_chuck_norris:     { w: 108, h: 112, hx: 98, hy: 68, skin: '#e2ac80' },
  back_ba_baracus:       { w: 108, h: 112, hx: 98, hy: 69, skin: '#8c5430' },
  back_wednesday:        { w: 108, h: 112, hx: 98, hy: 64, skin: '#f0eef2' },
  back_wade:             { w: 108, h: 112, hx: 98, hy: 67, skin: '#e0ac84' },
  back_furiosa:          { w: 108, h: 112, hx: 98, hy: 66, skin: '#98a8b8' },
  back_heisenberg_jr:    { w: 108, h: 112, hx: 98, hy: 73, skin: '#e2b088' },
  back_kneipenschlaeger: { w: 108, h: 112, hx: 98, hy: 77, skin: '#e0ac7c' },
  back_tuersteher:       { w: 108, h: 112, hx: 98, hy: 78, skin: '#e4b484' },
  back_fluchtfahrer:     { w: 108, h: 112, hx: 98, hy: 74, skin: '#cf9868' },
  back_danny_chris:      { w: 108, h: 112, hx: 98, hy: 73, skin: '#e8b890' },
  back_soso:             { w: 108, h: 112, hx: 98, hy: 71, skin: '#ecc098' },
  back_patrick:          { w: 108, h: 112, hx: 98, hy: 74, skin: '#e8b890' },

  // 11 Enemy front-sprites
  front_oma:         { w: 92, h: 98, hx: 20, hy: 39, skin: '#edd0b8' },
  front_polizei:     { w: 92, h: 98, hx: 26, hy: 38, skin: '#e6b88a' },
  front_sek:         { w: 92, h: 98, hx: 24, hy: 34, skin: '#303844' },
  front_tuersteher:  { w: 92, h: 98, hx: 21, hy: 52, skin: '#dca87c' },
  front_trump:       { w: 92, h: 98, hx: 17, hy: 24, skin: '#f09448' },
  front_afd:         { w: 92, h: 98, hx: 19, hy: 29, skin: '#e6b88a' },
  front_bloods:      { w: 92, h: 98, hx: 21, hy: 38, skin: '#8c5830' },
  front_skinhead:    { w: 92, h: 98, hx: 14, hy: 38, skin: '#e0b080' },
  front_team_rocket: { w: 92, h: 98, hx: 28, hy: 45, skin: '#f0f4f8' },
  front_rival:       { w: 92, h: 98, hx: 24, hy: 37, skin: '#303844' },
  front_shopkeeper:  { w: 92, h: 98, hx: 20, hy: 45, skin: '#e6b488' },
};

const ALL_TRAINER_SPRITE_KEYS = Object.keys(TRAINER_SPRITE_META);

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

  px(x, y, col) {
    if (!col) return;
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (!this.inBounds(ix, iy)) return;
    this.pixels[iy * this.w + ix] = col;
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
        if (dx * dx + dy * dy <= 1.0 && this.inBounds(px, py)) {
          this.pixels[py * this.w + px] = col;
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
    for (let step = 0; step < 320; step++) {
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

  drawToCtx(ctx, ox = 0, oy = 0) {
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const col = this.pixels[y * this.w + x];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
  }
}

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
// HD-GBA PIXEL WEAPON OVERLAY (all 23+ weapons scaled for 480×264 canvas)
// =========================================================================

function normalizeWeaponId(w) {
  if (!w) return '';
  const id = String(w).toLowerCase().trim();
  if (id === 'faust' || id === 'none' || id === 'unarmed') return '';
  return id;
}

function drawHdPixelWeapon(g, rawWeaponId, hx, hy, side = 'back', gripSkin = '#dfa074') {
  const id = normalizeWeaponId(rawWeaponId);
  if (!id) return;
  const dir = side === 'back' ? 1 : -1;

  const metal = '#98a8b8';
  const metalHi = '#dce8f2';
  const metalDk = '#485460';
  const wood = '#8c5228';
  const woodHi = '#bd7840';
  const woodDk = '#543018';
  const gold = '#f0c030';
  const goldHi = '#fff290';
  const skinSh = shade(gripSkin, -0.18);

  switch (id) {
    case 'handtasche': {
      g.line(hx, hy, hx + dir * 3, hy + 6, woodDk, 2);
      g.rect(hx + dir * 3 - 7, hy + 6, 14, 11, '#7c3420');
      g.rect(hx + dir * 3 - 5, hy + 7, 10, 3, '#b45838');
      g.rect(hx + dir * 3 - 2, hy + 10, 4, 3, gold);
      break;
    }
    case 'nudelholz': {
      g.line(hx - dir * 3, hy + 3, hx + dir * 16, hy - 14, wood, 5);
      g.line(hx - dir * 2, hy + 1, hx + dir * 15, hy - 15, woodHi, 2);
      g.rect(hx + dir * 16 - 1, hy - 16, 3, 3, woodDk);
      g.rect(hx - dir * 5, hy + 3, 3, 3, woodDk);
      break;
    }
    case 'gehstock': {
      g.line(hx, hy + 1, hx + dir * 17, hy - 22, wood, 3);
      g.line(hx, hy, hx + dir * 16, hy - 22, woodHi, 1);
      g.line(hx + dir * 17, hy - 23, hx + dir * 11, hy - 25, gold, 2);
      g.rect(hx - dir * 2, hy + 1, 3, 3, '#303840');
      break;
    }
    case 'klappstuhl': {
      const cx = hx + dir * 11;
      const cy = hy - 13;
      g.rect(cx - 8, cy - 9, 16, 8, '#4878b8');
      g.rect(cx - 6, cy - 8, 12, 3, '#78a8e8');
      g.rect(cx - 8, cy + 2, 16, 4, '#385888');
      g.line(cx - 8, cy - 9, cx - 8, cy + 13, metal, 2);
      g.line(cx + 7, cy - 9, cx + 7, cy + 13, metal, 2);
      g.line(cx - 7, cy + 5, cx + 7, cy + 12, metalDk, 1);
      break;
    }
    case 'holzhammer': {
      g.line(hx, hy + 2, hx + dir * 14, hy - 16, wood, 3);
      g.rect(hx + dir * 14 - 7, hy - 22, 14, 9, woodHi);
      g.rect(hx + dir * 14 - 7, hy - 16, 14, 3, woodDk);
      g.rect(hx + dir * 14 - 8, hy - 22, 2, 9, metalDk);
      g.rect(hx + dir * 14 + 6, hy - 22, 2, 9, metalDk);
      break;
    }
    case 'schlagring': {
      g.rect(hx + (dir > 0 ? -2 : -6), hy - 4, 8, 6, gold);
      g.rect(hx + (dir > 0 ? -1 : -5), hy - 4, 6, 2, goldHi);
      for (let k = -2; k <= 2; k += 2) {
        g.px(hx + dir * 2 + k, hy, '#402808');
      }
      break;
    }
    case 'katana': {
      g.rect(hx - dir * 2, hy - 2, 5, 6, '#202830');
      g.rect(hx - dir * 4, hy - 3, 8, 2, gold);
      g.line(hx + dir * 2, hy - 3, hx + dir * 27, hy - 33, metalHi, 3);
      g.line(hx + dir * 3, hy - 4, hx + dir * 27, hy - 34, '#ffffff', 1);
      g.line(hx + dir * 2, hy - 1, hx + dir * 25, hy - 31, metal, 1);
      break;
    }
    case 'taser': {
      g.rect(hx + (dir > 0 ? -1 : -12), hy - 5, 13, 6, gold);
      g.rect(hx + (dir > 0 ? 0 : -11), hy - 4, 11, 2, goldHi);
      g.rect(hx + (dir > 0 ? 9 : -13), hy - 5, 4, 6, '#283038');
      g.rect(hx + dir * 13, hy - 4, 2, 2, '#60f0ff');
      g.rect(hx + dir * 13, hy - 1, 2, 2, '#60f0ff');
      break;
    }
    case 'pistole': {
      g.rect(hx + (dir > 0 ? -2 : -4), hy, 6, 6, metalDk);
      g.rect(hx + (dir > 0 ? -2 : -14), hy - 5, 16, 5, metal);
      g.rect(hx + (dir > 0 ? -1 : -13), hy - 5, 13, 2, metalHi);
      break;
    }
    case 'schalldaempfer_pistol': {
      g.rect(hx + (dir > 0 ? -2 : -4), hy, 5, 6, '#283038');
      g.rect(hx + (dir > 0 ? -2 : -12), hy - 5, 14, 5, '#485460');
      g.rect(hx + (dir > 0 ? 12 : -23), hy - 4, 11, 3, '#283038');
      g.rect(hx + (dir > 0 ? 12 : -22), hy - 4, 10, 1, '#788898');
      break;
    }
    case 'dual_pistols': {
      g.rect(hx + (dir > 0 ? -2 : -14), hy - 8, 16, 5, metal);
      g.rect(hx + (dir > 0 ? -1 : -13), hy - 8, 13, 2, metalHi);
      g.rect(hx + (dir > 0 ? 2 : -16), hy + 1, 15, 5, metalDk);
      g.rect(hx + (dir > 0 ? 3 : -15), hy + 1, 12, 2, metalHi);
      break;
    }
    case 'paintball': {
      g.rect(hx + (dir > 0 ? -1 : -17), hy - 5, 18, 5, '#384858');
      g.rect(hx + (dir > 0 ? 3 : -10), hy - 11, 7, 6, '#f058a8');
      g.rect(hx + (dir > 0 ? 4 : -9), hy - 10, 3, 2, '#ffd0ec');
      g.rect(hx + (dir > 0 ? -3 : 0), hy, 4, 6, '#202830');
      break;
    }
    case 'verbogene_schrotflinte': {
      g.line(hx, hy - 2, hx + dir * 12, hy - 5, metal, 3);
      g.line(hx + dir * 12, hy - 5, hx + dir * 21, hy + 3, metalDk, 3);
      g.rect(hx + (dir > 0 ? -7 : 1), hy - 1, 7, 5, wood);
      break;
    }
    case 'pump_schrotflinte': {
      g.rect(hx + (dir > 0 ? -8 : 1), hy - 2, 8, 5, wood);
      g.rect(hx + (dir > 0 ? 0 : -22), hy - 5, 22, 4, metalDk);
      g.rect(hx + (dir > 0 ? 1 : -21), hy - 5, 19, 1, metalHi);
      g.rect(hx + (dir > 0 ? 6 : -14), hy - 1, 8, 3, woodHi);
      break;
    }
    case 'jagd_schrotflinte': {
      g.rect(hx + (dir > 0 ? -9 : 1), hy - 2, 9, 5, woodDk);
      g.rect(hx + (dir > 0 ? 0 : -25), hy - 5, 25, 4, metal);
      g.rect(hx + (dir > 0 ? 1 : -24), hy - 5, 22, 2, metalHi);
      g.rect(hx + (dir > 0 ? 3 : -11), hy - 1, 8, 3, wood);
      break;
    }
    case 'uzi': {
      g.rect(hx + (dir > 0 ? -3 : -12), hy - 6, 15, 6, '#2c3440');
      g.rect(hx + (dir > 0 ? -2 : -11), hy - 6, 12, 2, '#788898');
      g.rect(hx + (dir > 0 ? 1 : -5), hy, 4, 9, '#1c242c');
      g.rect(hx + (dir > 0 ? 12 : -17), hy - 4, 5, 3, metal);
      break;
    }
    case 'tommy_gun': {
      g.rect(hx + (dir > 0 ? -8 : 1), hy - 2, 8, 5, wood);
      g.rect(hx + (dir > 0 ? -1 : -21), hy - 6, 22, 5, '#283038');
      g.rect(hx + (dir > 0 ? 0 : -20), hy - 6, 19, 2, metalHi);
      g.oval(hx + dir * 6, hy + 2, 5, 5, '#404854');
      g.rect(hx + dir * 6 - 1, hy + 1, 2, 2, metalHi);
      break;
    }
    case 'sturmgewehr': {
      g.rect(hx + (dir > 0 ? -9 : 1), hy - 3, 9, 5, '#2c3830');
      g.rect(hx + (dir > 0 ? -1 : -24), hy - 6, 25, 6, '#384840');
      g.rect(hx + (dir > 0 ? 0 : -23), hy - 6, 21, 2, '#789480');
      g.line(hx + dir * 6, hy, hx + dir * 9, hy + 8, '#202820', 3);
      g.rect(hx + (dir > 0 ? 2 : -8), hy - 9, 7, 3, '#182028');
      break;
    }
    case 'gewehr': {
      g.rect(hx + (dir > 0 ? -9 : 1), hy - 2, 9, 5, wood);
      g.rect(hx + (dir > 0 ? 0 : -28), hy - 5, 28, 3, metalDk);
      g.rect(hx + (dir > 0 ? 1 : -27), hy - 5, 25, 1, metalHi);
      g.rect(hx + (dir > 0 ? 2 : -11), hy - 9, 10, 3, '#202830');
      g.rect(hx + dir * 11, hy - 8, 2, 2, '#60e8ff');
      break;
    }
    case 'flammenwerfer': {
      g.rect(hx + (dir > 0 ? -8 : 1), hy - 7, 8, 11, '#c83028');
      g.rect(hx + (dir > 0 ? -6 : 3), hy - 5, 3, 7, '#f06858');
      g.rect(hx + (dir > 0 ? 0 : -22), hy - 5, 22, 5, '#485460');
      g.rect(hx + (dir > 0 ? 18 : -24), hy - 6, 6, 7, '#d89830');
      g.rect(hx + dir * 25, hy - 4, 3, 3, '#ff8020');
      g.rect(hx + dir * 27, hy - 5, 2, 2, '#fff050');
      break;
    }
    case 'minigun': {
      g.rect(hx + (dir > 0 ? -6 : -4), hy - 7, 11, 12, '#303844');
      g.rect(hx + (dir > 0 ? 5 : -27), hy - 7, 22, 3, metalHi);
      g.rect(hx + (dir > 0 ? 5 : -27), hy - 3, 22, 3, metal);
      g.rect(hx + (dir > 0 ? 5 : -27), hy + 1, 22, 3, metalDk);
      g.rect(hx + (dir > 0 ? 15 : -18), hy - 8, 3, 14, gold);
      g.rect(hx + (dir > 0 ? 21 : -24), hy - 8, 3, 14, gold);
      g.line(hx, hy + 4, hx - dir * 4, hy + 11, gold, 3);
      break;
    }
    case 'railgun': {
      g.rect(hx + (dir > 0 ? -6 : -1), hy - 5, 9, 8, '#283850');
      g.rect(hx + (dir > 0 ? 3 : -27), hy - 7, 24, 3, '#b8d0e8');
      g.rect(hx + (dir > 0 ? 3 : -27), hy - 1, 24, 3, '#7898b8');
      g.rect(hx + (dir > 0 ? 3 : -26), hy - 4, 23, 3, '#30e0ff');
      g.rect(hx + dir * 25, hy - 3, 2, 2, '#e8ffff');
      break;
    }
    case 'rpg': {
      g.rect(hx + (dir > 0 ? -14 : -12), hy - 7, 26, 7, '#486030');
      g.rect(hx + (dir > 0 ? -12 : -10), hy - 7, 22, 2, '#789850');
      g.rect(hx + (dir > 0 ? -17 : 13), hy - 8, 4, 9, '#283420');
      g.tri(
        hx + dir * 12, hy - 9,
        hx + dir * 12, hy + 1,
        hx + dir * 24, hy - 4,
        '#d83828'
      );
      g.rect(hx + dir * 17, hy - 6, 3, 2, '#ff8070');
      break;
    }
    default: {
      g.rect(hx + (dir > 0 ? -2 : -14), hy - 5, 16, 5, metal);
      g.rect(hx + (dir > 0 ? -1 : -13), hy - 5, 13, 2, metalHi);
      break;
    }
  }

  // Natural thumb/knuckle grip cluster overlapping the handle
  g.oval(hx, hy + 1, 3.6, 3.2, gripSkin);
  g.rect(hx - 2, hy + 2, 4, 2, skinSh);
}

function drawHdJackpotCrown(g, cx, topY) {
  const cy = Math.max(2, topY);
  g.rect(cx - 9, cy + 4, 18, 6, '#f0c030');
  g.rect(cx - 8, cy + 5, 16, 2, '#fff290');
  g.tri(cx - 9, cy + 4, cx - 5, cy + 4, cx - 8, cy - 2, '#f0c030');
  g.tri(cx - 3, cy + 4, cx + 3, cy + 4, cx, cy - 3, '#fff290');
  g.tri(cx + 5, cy + 4, cx + 9, cy + 4, cx + 8, cy - 2, '#f0c030');
  g.rect(cx - 1, cy + 6, 2, 2, '#e03030');
  g.px(cx - 6, cy + 6, '#38c8f8');
  g.px(cx + 5, cy + 6, '#38c8f8');
}

// =========================================================================
// SPRITE KEY RESOLVERS (Heroes, Outfits, 20 Crew Members, 11 Enemy Kinds)
// =========================================================================

function resolveBackSpriteKey(charId, outfitId) {
  const id = String(charId || 'tobi').toLowerCase().trim();
  const o = String(outfitId || '').toLowerCase().trim();

  if (id === 'prollo' || id === 'tobi') {
    if (o.includes('beach') || o.includes('strand') || o.includes('shirtless') || o.includes('badehose')) {
      return 'back_tobi_beach';
    }
    if (o.includes('sport') || o.includes('mcfit') || o.includes('gym')) {
      return 'back_tobi_sport';
    }
    if (o.includes('leather') || o.includes('leder') || o.includes('roadtrip')) {
      return 'back_tobi_leather';
    }
    if (o.includes('date') || o.includes('sexy') || o.includes('suit') || o.includes('anzug') || o.includes('gala') || o.includes('luxus')) {
      return 'back_tobi_date';
    }
    return 'back_tobi_streetwear';
  }

  if (id === 'mausi' || id === 'anni') {
    if (o.includes('denim') || o.includes('jeansjacke')) return 'back_anni_denim';
    if (o.includes('roadtrip')) return 'back_anni_roadtrip';
    if (o.includes('sport') || o.includes('mcfit') || o.includes('gym')) return 'back_anni_sport';
    if (o.includes('beach') || o.includes('bikini') || o.includes('strand')) return 'back_anni_beach';
    if (o.includes('date') || o.includes('kleid') || o.includes('dress') || o.includes('gala') || o.includes('sexy')) {
      return 'back_anni_date';
    }
    if (o.includes('hoodie')) return 'back_anni_hoodie';
    if (o.includes('leather') || o.includes('leder')) return 'back_anni_leather';
    return 'back_anni_streetwear';
  }

  const crewMap = {
    harley_quinn: 'back_harley_quinn',
    harley: 'back_harley_quinn',
    john_wick: 'back_john_wick',
    wick: 'back_john_wick',
    john_cena: 'back_john_cena',
    cena: 'back_john_cena',
    bud_spencer: 'back_bud_spencer',
    bud: 'back_bud_spencer',
    cyber_arnie: 'back_cyber_arnie',
    arnie: 'back_cyber_arnie',
    beatrix: 'back_beatrix',
    lara_croft: 'back_lara_croft',
    lara: 'back_lara_croft',
    rambo: 'back_rambo',
    chuck_norris: 'back_chuck_norris',
    chuck: 'back_chuck_norris',
    ba_baracus: 'back_ba_baracus',
    ba: 'back_ba_baracus',
    wednesday: 'back_wednesday',
    wade: 'back_wade',
    furiosa: 'back_furiosa',
    heisenberg_jr: 'back_heisenberg_jr',
    heisenberg: 'back_heisenberg_jr',
    kneipenschlaeger: 'back_kneipenschlaeger',
    berti: 'back_kneipenschlaeger',
    tuersteher: 'back_tuersteher',
    igor: 'back_tuersteher',
    fluchtfahrer: 'back_fluchtfahrer',
    zoran: 'back_fluchtfahrer',
    danny_chris: 'back_danny_chris',
    danny: 'back_danny_chris',
    soso: 'back_soso',
    patrick: 'back_patrick',
  };

  return crewMap[id] || 'back_tobi_streetwear';
}

export function resolveEnemyFrontKey(rawKind, enemyName = '', isJackpot = false) {
  const k = String(rawKind || 'rival').toLowerCase();
  const nm = String(enemyName || '').toLowerCase();

  if (k.includes('sek') || (k.includes('pol') && (nm.includes('sek') || nm.includes('einsatz') || isJackpot))) {
    return 'front_sek';
  }
  if (k.includes('poliz') || k.includes('police') || k.includes('cop')) return 'front_polizei';
  if (k.includes('oma') || k.includes('grandma') || k.includes('thea')) return 'front_oma';
  if (k.includes('trump')) return 'front_trump';
  if (k.includes('blood')) return 'front_bloods';
  if (k.includes('afd')) return 'front_afd';
  if (k.includes('skin') || k.includes('nazi') || k.includes('rowdy')) return 'front_skinhead';
  if (k.includes('rocket')) return 'front_team_rocket';
  if (k.includes('shop') || k.includes('laden') || nm.includes('laden') || nm.includes('kassierer') || nm.includes('lagerist')) {
    return 'front_shopkeeper';
  }
  if (k.includes('tuer') || k.includes('bouncer') || nm.includes('türsteher') || nm.includes('security')) {
    return 'front_tuersteher';
  }
  if (k.includes('guard')) {
    return nm.includes('kiez-kalle') || nm.includes('hafen') || nm.includes('vito') || nm.includes('mario') || nm.includes('alvaro')
      ? 'front_rival'
      : 'front_tuersteher';
  }
  return 'front_rival';
}

// =========================================================================
// PRELOADING & COMPOSITE SPRITE BUILDERS
// =========================================================================

export function preloadGbaTrainerSprite(spriteKey) {
  const key = String(spriteKey || '').trim();
  if (!key || typeof Image === 'undefined') return null;
  if (trainerImgCache.has(key)) return trainerImgCache.get(key);
  const img = new Image();
  img.decoding = 'async';
  img.src = `./assets/gba_trainers/${key}.png`;
  trainerImgCache.set(key, img);
  return img;
}

export function preloadAllGbaTrainerSprites() {
  for (const key of ALL_TRAINER_SPRITE_KEYS) {
    preloadGbaTrainerSprite(key);
  }
}

function buildCompositeTrainerCanvas(spriteKey, weaponId, side, isJackpot, flashWhite) {
  const meta = TRAINER_SPRITE_META[spriteKey] || (side === 'back'
    ? TRAINER_SPRITE_META.back_tobi_streetwear
    : TRAINER_SPRITE_META.front_rival);
  const img = preloadGbaTrainerSprite(spriteKey);
  if (!img || !img.complete || img.naturalWidth <= 0) return null;

  const padL = 34;
  const padR = 40;
  const padT = 22;
  const cw = meta.w + padL + padR;
  const ch = meta.h + padT;
  const c = createCanvas(cw, ch);
  if (!c) return null;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // 1. Base HD-GBA pixel PNG
  ctx.drawImage(img, padL, padT, meta.w, meta.h);

  // 2. Subtle Tobi back-of-hand tattoo + weapon overlay + jackpot crown
  const g = new PixelGrid(cw, ch);
  const wId = normalizeWeaponId(weaponId);

  if (meta.handTat) {
    const tx = padL + meta.hx - 4;
    const ty = padT + meta.hy + 1;
    g.px(tx, ty, '#303848');
    g.px(tx + 1, ty - 1, '#984858');
    g.px(tx + 1, ty, '#303848');
    g.px(tx + 2, ty, '#303848');
  }

  if (wId) {
    const overlayGrid = new PixelGrid(cw, ch);
    drawHdPixelWeapon(overlayGrid, wId, padL + meta.hx - (side === 'back' ? 2 : -2), padT + meta.hy, side, meta.skin || '#dfa074');
    overlayGrid.applyOutline(GBA_OUTLINE);
    overlayGrid.drawToCtx(ctx, 0, 0);
  }

  g.drawToCtx(ctx, 0, 0);

  if (isJackpot && side === 'front') {
    const crownGrid = new PixelGrid(cw, ch);
    drawHdJackpotCrown(crownGrid, padL + Math.round(meta.w / 2), padT - 11);
    crownGrid.applyOutline(GBA_OUTLINE);
    crownGrid.drawToCtx(ctx, 0, 0);
  }

  // 3. Crisp white hit-flash silhouette (never invisible!)
  if (flashWhite) {
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#f8f8f0';
    ctx.fillRect(0, 0, cw, ch);
    ctx.globalCompositeOperation = 'source-over';
  }

  return {
    canvas: c,
    anchorX: padL + Math.round(meta.w / 2),
    anchorY: ch,
  };
}

function drawInstantFallbackTrainer(ctx, x, y, isBack, flashWhite = false) {
  // Clean 2-frame-safe silhouette shown ONLY during the ~2ms before local PNG decode completes
  const w = isBack ? 68 : 54;
  const h = isBack ? 96 : 86;
  const dx = Math.round(x - w / 2);
  const dy = Math.round(y - h);
  ctx.save();
  ctx.fillStyle = flashWhite ? '#f8f8f0' : GBA_OUTLINE;
  ctx.fillRect(dx - 1, dy - 1, w + 2, h + 1);
  ctx.fillStyle = flashWhite ? '#f8f8f0' : (isBack ? '#486890' : '#404c5c');
  ctx.fillRect(dx + 4, dy + 28, w - 8, h - 28);
  ctx.fillStyle = flashWhite ? '#f8f8f0' : '#dfa074';
  ctx.fillRect(Math.round(x - 14), dy + 4, 28, 24);
  ctx.restore();
}

// =========================================================================
// PUBLIC EXPORTS: Back-Sprites, Front-Sprites, Pokémon PNG Sprites
// =========================================================================

export function drawGbaBackSprite(ctx, charId, weaponId, x, y, opts = {}) {
  if (!ctx || !Number.isFinite(x) || !Number.isFinite(y)) return;
  const outfitId = opts.outfitId || '';
  const scale = Math.max(1, Number.isFinite(opts.scale) ? opts.scale : 1);
  const flash = Boolean(opts.hitFlash);
  const wId = normalizeWeaponId(weaponId);
  const spriteKey = resolveBackSpriteKey(charId, outfitId);
  const cacheKey = `back2:${spriteKey}:${wId}:${flash ? 1 : 0}`;

  let entry = spriteCache.get(cacheKey);
  if (!entry) {
    entry = buildCompositeTrainerCanvas(spriteKey, wId, 'back', false, flash);
    if (entry) spriteCache.set(cacheKey, entry);
  }

  const sinkPx = Number.isFinite(opts.sinkPx) ? Math.round(opts.sinkPx) : 0;
  const clipY = Number.isFinite(opts.clipY) ? Math.round(opts.clipY) : null;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (opts.alpha != null && Number.isFinite(opts.alpha)) {
    ctx.globalAlpha = Math.max(0, Math.min(1, opts.alpha));
  }
  if (clipY !== null) {
    ctx.beginPath();
    ctx.rect(-200, -200, 2000, clipY + 200);
    ctx.clip();
  }

  if (entry && entry.canvas) {
    const dw = Math.round(entry.canvas.width * scale);
    const dh = Math.round(entry.canvas.height * scale);
    const dx = Math.round(x - entry.anchorX * scale);
    const dy = Math.round(y + sinkPx - entry.anchorY * scale);
    ctx.drawImage(entry.canvas, dx, dy, dw, dh);
  } else {
    drawInstantFallbackTrainer(ctx, x, y + sinkPx, true, flash);
  }
  ctx.restore();
}

export function drawGbaFrontSprite(ctx, enemyKind, weaponId, x, y, opts = {}) {
  if (!ctx || !Number.isFinite(x) || !Number.isFinite(y)) return;
  const scale = Math.max(1, Number.isFinite(opts.scale) ? opts.scale : 1);
  const isJackpot = Boolean(opts.isJackpot);
  const flash = Boolean(opts.hitFlash);
  const enemyName = opts.enemyName || '';
  const wId = normalizeWeaponId(weaponId);
  const spriteKey = resolveEnemyFrontKey(enemyKind, enemyName, isJackpot);
  const cacheKey = `front2:${spriteKey}:${wId}:${isJackpot ? 1 : 0}:${flash ? 1 : 0}`;

  let entry = spriteCache.get(cacheKey);
  if (!entry) {
    entry = buildCompositeTrainerCanvas(spriteKey, wId, 'front', isJackpot, flash);
    if (entry) spriteCache.set(cacheKey, entry);
  }

  const sinkPx = Number.isFinite(opts.sinkPx) ? Math.round(opts.sinkPx) : 0;
  const clipY = Number.isFinite(opts.clipY) ? Math.round(opts.clipY) : null;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (opts.alpha != null && Number.isFinite(opts.alpha)) {
    ctx.globalAlpha = Math.max(0, Math.min(1, opts.alpha));
  }
  if (clipY !== null) {
    ctx.beginPath();
    ctx.rect(-200, -200, 2000, clipY + 200);
    ctx.clip();
  }

  if (entry && entry.canvas) {
    const dw = Math.round(entry.canvas.width * scale);
    const dh = Math.round(entry.canvas.height * scale);
    const dx = Math.round(x - entry.anchorX * scale);
    const dy = Math.round(y + sinkPx - entry.anchorY * scale);
    ctx.drawImage(entry.canvas, dx, dy, dw, dh);
  } else {
    drawInstantFallbackTrainer(ctx, x, y + sinkPx, false, flash);
  }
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

export function preloadBattleFighterSprites(fighters = [], mode = 'wild') {
  for (const f of fighters) {
    if (!f) continue;
    if (f.kind === 'pokemon') {
      preloadGbaPokemonSprite(f.id);
    } else if (f.side === 'enemy') {
      const eKind = mode === 'trainer' ? 'team_rocket' : (f.archetype || f.faction || f.kind || 'rival');
      preloadGbaTrainerSprite(resolveEnemyFrontKey(eKind, f.name || f.shortName || '', Boolean(f.isJackpot)));
    } else {
      preloadGbaTrainerSprite(resolveBackSpriteKey(f.id, f.outfitId));
    }
  }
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
  const s = Math.max(24, Math.round(size));
  const half = Math.round(s / 2);
  ctx.save();
  ctx.fillStyle = flash ? '#f8f8f0' : GBA_OUTLINE;
  ctx.fillRect(Math.round(x - half * 0.6), Math.round(y - s * 0.78), Math.round(s * 0.6), Math.round(s * 0.56));
  ctx.fillStyle = flash ? '#f8f8f0' : color;
  ctx.fillRect(Math.round(x - half * 0.52), Math.round(y - s * 0.72), Math.round(s * 0.52), Math.round(s * 0.44));
  ctx.restore();
}

export function drawGbaPokemonSprite(ctx, pokeId, x, y, size = 114, opts = {}) {
  if (!ctx || !Number.isFinite(x) || !Number.isFinite(y)) return;
  const id = String(pokeId || 'pikachu').toLowerCase().trim();
  const img = preloadGbaPokemonSprite(id);
  const sx = Number.isFinite(opts.scaleX) ? opts.scaleX : 1;
  const sy = Number.isFinite(opts.scaleY) ? opts.scaleY : 1;
  const flipX = Boolean(opts.flipX);
  const flash = Boolean(opts.hitFlash);
  const offsetY = Number.isFinite(opts.offsetY) ? Math.round(opts.offsetY) : 0;
  const sinkPx = Number.isFinite(opts.sinkPx) ? Math.round(opts.sinkPx) : 0;
  const clipY = Number.isFinite(opts.clipY) ? Math.round(opts.clipY) : null;
  const dw = Math.round(size * sx);
  const dh = Math.round(size * sy);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (opts.alpha != null && Number.isFinite(opts.alpha)) {
    ctx.globalAlpha = Math.max(0, Math.min(1, opts.alpha));
  }
  if (clipY !== null) {
    ctx.beginPath();
    ctx.rect(-200, -200, 2000, clipY + 200);
    ctx.clip();
  }

  // Ground pixel shadow ellipse
  if (opts.shadow !== false && sinkPx <= 4) {
    ctx.fillStyle = 'rgba(24, 32, 40, 0.28)';
    const shW = Math.round(size * 0.58);
    const shH = Math.max(4, Math.round(size * 0.1));
    ctx.fillRect(Math.round(x - shW / 2), Math.round(y - Math.round(shH / 2)), shW, shH);
    ctx.fillRect(Math.round(x - shW * 0.36), Math.round(y - shH), Math.round(shW * 0.72), Math.round(shH * 2));
  }

  if (img && img.complete && img.naturalWidth > 0) {
    const src = flash ? (getWhiteFlashCanvas(id, img) || img) : img;
    ctx.translate(Math.round(x), Math.round(y + offsetY + sinkPx));
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(src, Math.round(-dw / 2), Math.round(-dh), dw, dh);
  } else {
    drawFallbackPokeSilhouette(ctx, Math.round(x), Math.round(y + offsetY + sinkPx), size, opts.fallbackColor || '#58c0f0', flash);
  }

  ctx.restore();
}
