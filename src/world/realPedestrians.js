// Project Love Fighter V2 – Real Pedestrian Roster (28 Known Characters in Their Home Districts)
// Replaces anonymous pedestrians with friends, family, legends & pop-culture icons.
// No speech bubbles — clean #090d16-outlined nametag pills at readable zoom!

export const REAL_PEDESTRIAN_ROSTER = [
  // ===== Freunde & Clique (München / Sendling / Festival / Hafen) =====
  { id: 'patrick', name: 'Wingman Patrick', shortName: 'Patrick', portraitKey: 'patrick', preferDistrict: 'hafenpub', regionBounds: { xMin: 5, xMax: 15, yMin: 10, yMax: 15 }, shirtColor: '#16a34a', hairColor: '#78350f', skin: '#f5cba7', subStyle: 'classic', isGangRecruit: true },
  { id: 'nessi', name: 'Nessi', shortName: 'Nessi', portraitKey: 'nessi', preferDistrict: 'cafe_schwabing', regionBounds: { xMin: 12, xMax: 20, yMin: 2, yMax: 8 }, shirtColor: '#ec4899', hairColor: '#78350f', skin: '#f5cba7', subStyle: 'coffee', isGangRecruit: false },
  { id: 'adrian', name: 'Adrian', shortName: 'Adrian', portraitKey: 'adrian', preferDistrict: 'sendling', regionBounds: { xMin: 6, xMax: 14, yMin: 4, yMax: 10 }, shirtColor: '#2563eb', hairColor: '#1e293b', skin: '#f1c27d', subStyle: 'backpack', isGangRecruit: false },
  { id: 'carina', name: 'Carina', shortName: 'Carina', portraitKey: 'carina', preferDistrict: 'cafe_schwabing', regionBounds: { xMin: 12, xMax: 20, yMin: 2, yMax: 8 }, shirtColor: '#a855f7', hairColor: '#b45309', skin: '#f5cba7', subStyle: 'coffee', isGangRecruit: false },
  { id: 'jakl', name: 'Jakl', shortName: 'Jakl', portraitKey: 'jakl', preferDistrict: 'braukueche', regionBounds: { xMin: 22, xMax: 30, yMin: 9, yMax: 15 }, shirtColor: '#15803d', hairColor: '#451a03', skin: '#eab676', subStyle: 'tracht', isGangRecruit: false },
  { id: 'alex', name: 'Alex', shortName: 'Alex', portraitKey: 'alex', preferDistrict: 'mediamarkt', regionBounds: { xMin: 6, xMax: 14, yMin: 7, yMax: 12 }, shirtColor: '#0284c7', hairColor: '#0f172a', skin: '#f1c27d', subStyle: 'hipster', isGangRecruit: false },
  { id: 'gamer_chris', name: 'Gamer-Chris', shortName: 'Gamer-Chris', portraitKey: 'gamerChris', preferDistrict: 'mediamarkt', regionBounds: { xMin: 6, xMax: 15, yMin: 7, yMax: 13 }, shirtColor: '#4f46e5', hairColor: '#1e293b', skin: '#f5cba7', subStyle: 'backpack', isGangRecruit: false },
  { id: 'techno_chris', name: 'Techno-Chris', shortName: 'Techno-Chris', portraitKey: 'technoChris', preferDistrict: 'festival', regionBounds: { xMin: 15, xMax: 23, yMin: 4, yMax: 10 }, shirtColor: '#06b6d4', hairColor: '#0f172a', skin: '#f5cba7', subStyle: 'hipster', isGangRecruit: true },
  { id: 'danny', name: 'Danny', shortName: 'Danny', portraitKey: 'danny', preferDistrict: 'festival', regionBounds: { xMin: 14, xMax: 22, yMin: 4, yMax: 11 }, shirtColor: '#7c3aed', hairColor: '#451a03', skin: '#f5cba7', subStyle: 'backpack', isGangRecruit: true },
  { id: 'soso', name: 'Quassel-Queen Soso', shortName: 'Soso', portraitKey: 'soso', preferDistrict: 'festival', regionBounds: { xMin: 14, xMax: 22, yMin: 4, yMax: 10 }, shirtColor: '#ec4899', hairColor: '#581c87', skin: '#f5cba7', subStyle: 'coffee', isGangRecruit: true },

  // ===== Familie & Heimat (Hunding / Heidelberg / Bleriotstraße) =====
  { id: 'monika', name: 'Mama Monika', shortName: 'Monika', portraitKey: 'monika', preferDistrict: 'hunding', regionBounds: { xMin: 31, xMax: 38, yMin: 2, yMax: 13 }, shirtColor: '#e11d48', hairColor: '#92400e', skin: '#f5cba7', subStyle: 'coffee', isGangRecruit: false },
  { id: 'albert', name: 'Papa Albert', shortName: 'Albert', portraitKey: 'albert', preferDistrict: 'hunding', regionBounds: { xMin: 31, xMax: 38, yMin: 2, yMax: 13 }, shirtColor: '#0f766e', hairColor: '#64748b', skin: '#eab676', subStyle: 'tracht', isGangRecruit: false },
  { id: 'christiane', name: 'Christiane', shortName: 'Christiane', portraitKey: 'christiane', preferDistrict: 'christiane', regionBounds: { xMin: 2, xMax: 9, yMin: 1, yMax: 6 }, shirtColor: '#d97706', hairColor: '#b45309', skin: '#f5cba7', subStyle: 'coffee', isGangRecruit: false },
  { id: 'oma_thea', name: 'Oma Thea', shortName: 'Oma Thea', portraitKey: 'omaThea', preferDistrict: 'bleriot', regionBounds: { xMin: 4, xMax: 11, yMin: 2, yMax: 8 }, shirtColor: '#9333ea', hairColor: '#cbd5e1', skin: '#f5cba7', subStyle: 'dog', isGangRecruit: false },

  // ===== Stadt-Legenden & Bosse =====
  { id: 'obermeier', name: 'Wachtmeister Obermeier', shortName: 'Obermeier', portraitKey: 'obermeier', preferDistrict: 'polizei', regionBounds: { xMin: 22, xMax: 30, yMin: 5, yMax: 12 }, shirtColor: '#1d4ed8', hairColor: '#475569', skin: '#f1c27d', subStyle: 'classic', isGangRecruit: false },
  { id: 'siggi', name: 'Siggi', shortName: 'Siggi', portraitKey: 'siggi', preferDistrict: 'hafenpub', regionBounds: { xMin: 5, xMax: 13, yMin: 10, yMax: 15 }, shirtColor: '#b45309', hairColor: '#451a03', skin: '#eab676', subStyle: 'classic', isGangRecruit: false },
  { id: 'viktor', name: 'Viktor', shortName: 'Viktor', portraitKey: 'viktor', preferDistrict: 'kredithai', regionBounds: { xMin: 21, xMax: 29, yMin: 9, yMax: 15 }, shirtColor: '#1e293b', hairColor: '#0f172a', skin: '#e5a970', subStyle: 'hipster', isGangRecruit: false },
  { id: 'prof_streng', name: 'Prof. Streng', shortName: 'Prof. Streng', portraitKey: 'profStreng', preferDistrict: 'tum', regionBounds: { xMin: 9, xMax: 16, yMin: 1, yMax: 6 }, shirtColor: '#334155', hairColor: '#94a3b8', skin: '#f1c27d', subStyle: 'backpack', isGangRecruit: false },
  { id: 'don_luigi', name: 'Don Luigi', shortName: 'Don Luigi', portraitKey: 'donLuigi', preferDistrict: 'braukueche', regionBounds: { xMin: 23, xMax: 30, yMin: 9, yMax: 15 }, shirtColor: '#7f1d1d', hairColor: '#e2e8f0', skin: '#eab676', subStyle: 'classic', isGangRecruit: false },
  { id: 'don_mateo', name: 'Don Mateo', shortName: 'Don Mateo', portraitKey: 'donMateo', preferDistrict: 'schmuggel_bucht', regionBounds: { xMin: 8, xMax: 18, yMin: 17, yMax: 23 }, shirtColor: '#c2410c', hairColor: '#1e293b', skin: '#d9a066', subStyle: 'hipster', isGangRecruit: false },
  { id: 'hafen_uschi', name: 'Hafen-Uschi', shortName: 'Hafen-Uschi', portraitKey: 'hafenUschi', preferDistrict: 'hafenpub', regionBounds: { xMin: 5, xMax: 13, yMin: 11, yMax: 16 }, shirtColor: '#0d9488', hairColor: '#facc15', skin: '#f5cba7', subStyle: 'classic', isGangRecruit: false },
  { id: 'heisen_beppi', name: 'Heisen-Beppi', shortName: 'Heisen-Beppi', portraitKey: 'heisenBeppi', preferDistrict: 'kredithai', regionBounds: { xMin: 22, xMax: 30, yMin: 10, yMax: 16 }, shirtColor: '#ca8a04', hairColor: '#451a03', skin: '#f1c27d', subStyle: 'backpack', isGangRecruit: false },

  // ===== Pop-Culture Gang-Rekruten =====
  { id: 'harley_quinn', name: 'Harley Quinn', shortName: 'Harley', portraitKey: 'harley_quinn', preferDistrict: 'oktoberfest', regionBounds: { xMin: 1, xMax: 8, yMin: 6, yMax: 13 }, shirtColor: '#ec4899', hairColor: '#fde047', skin: '#fef2f2', subStyle: 'hipster', isGangRecruit: true },
  { id: 'john_wick', name: 'John Wick', shortName: 'Wick', portraitKey: 'john_wick', preferDistrict: 'hotel', regionBounds: { xMin: 15, xMax: 24, yMin: 1, yMax: 7 }, shirtColor: '#0f172a', hairColor: '#0f172a', skin: '#f1c27d', subStyle: 'classic', isGangRecruit: true },
  { id: 'bud_spencer', name: 'Bud Spencer', shortName: 'Bud', portraitKey: 'bud_spencer', preferDistrict: 'braukueche', regionBounds: { xMin: 23, xMax: 31, yMin: 10, yMax: 16 }, shirtColor: '#92400e', hairColor: '#451a03', skin: '#eab676', subStyle: 'tracht', isGangRecruit: true },
  { id: 'lara_croft', name: 'Lara Croft', shortName: 'Lara', portraitKey: 'lara_croft', preferDistrict: 'strand_waffen', regionBounds: { xMin: 22, xMax: 34, yMin: 17, yMax: 23 }, shirtColor: '#0d9488', hairColor: '#451a03', skin: '#e8be9e', subStyle: 'backpack', isGangRecruit: true },
  { id: 'wednesday', name: 'Wednesday', shortName: 'Wednesday', portraitKey: 'wednesday', preferDistrict: 'airbnb_sued', regionBounds: { xMin: 3, xMax: 13, yMin: 17, yMax: 23 }, shirtColor: '#111827', hairColor: '#090d16', skin: '#f8fafc', subStyle: 'classic', isGangRecruit: true },
  { id: 'john_cena', name: 'John Cena', shortName: 'Cena', portraitKey: 'john_cena', preferDistrict: 'mcfit', regionBounds: { xMin: 1, xMax: 8, yMin: 10, yMax: 16 }, shirtColor: '#15803d', hairColor: '#451a03', skin: '#e8be9e', subStyle: 'classic', isGangRecruit: true },
];

function getTile(mapGrid, x, y) {
  if (!mapGrid || y < 0 || y >= mapGrid.length) return null;
  const row = mapGrid[y];
  if (!row || x < 0 || x >= row.length) return null;
  return row[x];
}

function isSidewalkAdjacentToRoad(mapGrid, buildings, x, y, isWalkableFn) {
  const ch = getTile(mapGrid, x, y);
  if (ch !== '.' && ch !== ',') return false;
  if (Array.isArray(buildings) && buildings.some((b) => b.tileX === x && b.tileY === y)) {
    return false;
  }
  const nearRoad =
    getTile(mapGrid, x + 1, y) === '#' ||
    getTile(mapGrid, x - 1, y) === '#' ||
    getTile(mapGrid, x, y + 1) === '#' ||
    getTile(mapGrid, x, y - 1) === '#';
  if (!nearRoad) return false;
  if (typeof isWalkableFn === 'function') {
    return Boolean(isWalkableFn(x + 0.5, y + 0.5));
  }
  return true;
}

export function spawnRealPedestrians(mapGrid, buildings = [], isWalkableFn = null, randFn = Math.random) {
  const height = Array.isArray(mapGrid) ? mapGrid.length : 0;
  const width = height > 0 && mapGrid[0] ? mapGrid[0].length : 0;

  const allSidewalks = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (isSidewalkAdjacentToRoad(mapGrid, buildings, x, y, isWalkableFn)) {
        allSidewalks.push({ x, y, wx: x + 0.5, wy: y + 0.5 });
      }
    }
  }

  // Fallback if mapGrid has unusual layout
  if (allSidewalks.length === 0) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const ch = getTile(mapGrid, x, y);
        if ((ch === '.' || ch === ',') && !buildings.some((b) => b.tileX === x && b.tileY === y)) {
          allSidewalks.push({ x, y, wx: x + 0.5, wy: y + 0.5 });
        }
      }
    }
  }

  const buildingById = new Map();
  for (const b of buildings || []) {
    if (b?.id) buildingById.set(b.id, b);
  }

  const pedestrians = [];
  const meta = new Map();
  const usedCounts = new Map();

  REAL_PEDESTRIAN_ROSTER.forEach((def, idx) => {
    const rb = def.regionBounds || { xMin: 1, xMax: Math.max(2, width - 2), yMin: 1, yMax: Math.max(2, height - 2) };
    const prefBuilding = buildingById.get(def.preferDistrict) || null;

    // Gather sidewalk candidates inside preferred regionBounds
    let candidates = allSidewalks.filter(
      (t) => t.x >= rb.xMin && t.x <= rb.xMax && t.y >= rb.yMin && t.y <= rb.yMax
    );
    if (candidates.length === 0) {
      candidates = allSidewalks;
    }

    // Score candidates preferring proximity to preferred building & spreading people out
    let chosen = { wx: 10.5, wy: 6.5 };
    if (candidates.length > 0) {
      const targetX = prefBuilding ? prefBuilding.tileX + 0.5 : (rb.xMin + rb.xMax) * 0.5;
      const targetY = prefBuilding ? prefBuilding.tileY + 0.5 : (rb.yMin + rb.yMax) * 0.5;

      const sorted = candidates
        .map((c) => {
          const key = `${c.x},${c.y}`;
          const crowdPenalty = (usedCounts.get(key) || 0) * 6;
          const dist = Math.hypot(c.wx - targetX, c.wy - targetY);
          const jitter = randFn() * 3.5;
          return { c, key, score: dist + crowdPenalty + jitter };
        })
        .sort((a, b) => a.score - b.score);

      const pickPool = sorted.slice(0, Math.min(4, sorted.length));
      const picked = pickPool[Math.floor(randFn() * pickPool.length)] || sorted[0];
      usedCounts.set(picked.key, (usedCounts.get(picked.key) || 0) + 1);
      chosen = picked.c;
    }

    let wx = chosen.wx + (randFn() - 0.5) * 0.24;
    let wy = chosen.wy + (randFn() - 0.5) * 0.24;
    if (typeof isWalkableFn === 'function' && !isWalkableFn(wx, wy)) {
      wx = chosen.wx;
      wy = chosen.wy;
    }

    const heading = randFn() * Math.PI * 2 - Math.PI;
    const baseSpeed = 0.22 + (idx % 5) * 0.032;

    pedestrians.push({
      id: def.id,
      name: def.name,
      shortName: def.shortName,
      portraitKey: def.portraitKey,
      preferDistrict: def.preferDistrict,
      style: def.subStyle,
      subStyle: def.subStyle,
      wx,
      wy,
      heading,
      walkPhase: idx * 0.85,
      shirtColor: def.shirtColor,
      hairColor: def.hairColor,
      skin: def.skin,
      isRealCharacter: true,
      isGangRecruit: Boolean(def.isGangRecruit),
      panicTimer: 0,
      bubbleText: null,
      bubbleTimer: 0,
    });

    meta.set(def.id, {
      homeX: chosen.wx,
      homeY: chosen.wy,
      baseSpeed,
      turnTimer: 2.0 + (idx % 5) * 0.75,
    });
  });

  return { pedestrians, meta };
}

/**
 * Draws a compact #090d16-outlined nametag pill above a real pedestrian when zoomed in (camScale >= 0.92).
 * NO speech bubbles!
 */
export function drawRealPedestrianBadge(ctx, ped, sx, sy, camScale = 1) {
  if (!ped || camScale < 0.92) return;
  const label = ped.shortName || ped.name || '';
  if (!label) return;

  ctx.save();
  const fontSize = Math.max(8.5, Math.min(11.5, 9.5 + (camScale - 1) * 1.2));
  ctx.font = `800 ${fontSize}px "Space Grotesk", system-ui, sans-serif`;
  const textW = ctx.measureText(label).width;
  const padX = 6;
  const pillW = Math.max(30, textW + padX * 2);
  const pillH = Math.round(fontSize + 6);
  const bx = sx - pillW / 2;
  const by = sy - 28 - pillH * 0.5;

  ctx.fillStyle = ped.isGangRecruit ? 'rgba(15, 23, 42, 0.92)' : 'rgba(9, 13, 22, 0.84)';
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(bx, by, pillW, pillH, 6);
  } else {
    ctx.rect(bx, by, pillW, pillH);
  }
  ctx.fill();
  ctx.stroke();

  // Thin inner accent rim for recruitable gang members
  if (ped.isGangRecruit) {
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
    ctx.lineWidth = 1.0;
    ctx.stroke();
  }

  ctx.fillStyle = ped.isGangRecruit ? '#fde047' : '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, sx, by + pillH / 2 + 0.5);
  ctx.restore();
}
