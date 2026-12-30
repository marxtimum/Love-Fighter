// Project Love Fighter v3.2.0 — Unified Deterministic World Props Layout & 2D Top-Down Renderer
// Single source of truth for 3D props (utility poles, cables, streetlights, traffic lights,
// road signs, parked cars, hedges, fences, coastal guardrails, grass clusters, flower bushes,
// Algarve coastal cliffs, and street furniture) AND matching 2D-Klassik canvas rendering.
//
// Scale contract: TILE_SIZE = 10, world = 380x240 for the 38x24 FROZEN_MAP_GRID, ground at y = 0.

export const TILE_SIZE = 10;

// Shared road cross-section metrics (mirrored in src/world/roadNetwork3D.js)
export const ROAD_METRICS = Object.freeze({
  regularAsphaltHalf: 3.45,
  regularCurbHalf: 3.60,
  regularSidewalkHalf: 4.65,
  highwayAsphaltHalf: 3.85,
  highwayCurbHalf: 4.00,
  highwaySidewalkHalf: 4.88,
  bridgeDeckHalf: 4.65,
  bridgeHwyDeckHalf: 4.88,
});

const ROAD_CHARS = new Set(['#', 'H', '=', 'U']);
const LAND_ROAD_CHARS = new Set(['#', 'H', 'U']);
const WATER_CHARS = new Set(['~', '=']);

const PARKED_CAR_PALETTE = Object.freeze([
  { variant: 'sedan', colorHex: '#dc2626' },
  { variant: 'hatchback', colorHex: '#f59e0b' },
  { variant: 'sedan', colorHex: '#f1f5f9' },
  { variant: 'roadster', colorHex: '#0ea5e9' },
  { variant: 'hatchback', colorHex: '#10b981' },
  { variant: 'muscle', colorHex: '#ea580c' },
  { variant: 'sedan', colorHex: '#64748b' },
  { variant: 'vw_beetle', colorHex: '#f5efe6' },
  { variant: 'mustang_fastback', colorHex: '#475569' },
  { variant: 'hatchback', colorHex: '#ec4899' },
  { variant: 'sedan', colorHex: '#eab308' },
  { variant: 'roadster', colorHex: '#14b8a6' },
  { variant: 'sedan', colorHex: '#3b82f6' },
  { variant: 'muscle', colorHex: '#991b1b' },
]);

const FLOWER_COLORS = Object.freeze([
  '#ec4899', // pop magenta
  '#f59e0b', // marigold
  '#fb7185', // coral pink
  '#a855f7', // lavender
  '#fde047', // sunlit yellow
  '#f8fafc', // crisp white blossom
  '#f97316', // tangerine
]);

const UMBRELLA_COLORS = Object.freeze([
  '#ef4444',
  '#0ea5e9',
  '#f59e0b',
  '#ec4899',
  '#10b981',
  '#8b5cf6',
]);

function createRng(seed = 0x504c4632) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getTile(grid, x, y) {
  if (!grid || !grid.length) return '~';
  if (y < 0 || y >= grid.length) return '~';
  const row = grid[y];
  if (!row || x < 0 || x >= row.length) return '~';
  return row[x];
}

function isRoadLike(ch) {
  return ROAD_CHARS.has(ch);
}

function isLandRoad(ch) {
  return LAND_ROAD_CHARS.has(ch);
}

function isWaterLike(ch) {
  return WATER_CHARS.has(ch);
}

function getRegion(tx, ty) {
  if (ty >= 18) return 'algarve';
  if (tx <= 6 && ty <= 4) return 'heidelberg';
  if (tx >= 28 && ty <= 10) return 'deggendorf_wald';
  return 'munich';
}

function getRoadInfo(grid, tx, ty) {
  const ch = getTile(grid, tx, ty);
  const n = isRoadLike(getTile(grid, tx, ty - 1));
  const s = isRoadLike(getTile(grid, tx, ty + 1));
  const w = isRoadLike(getTile(grid, tx - 1, ty));
  const e = isRoadLike(getTile(grid, tx + 1, ty));
  const count = (n ? 1 : 0) + (s ? 1 : 0) + (w ? 1 : 0) + (e ? 1 : 0);
  const neighborHwy =
    (n && getTile(grid, tx, ty - 1) === 'H') ||
    (s && getTile(grid, tx, ty + 1) === 'H') ||
    (w && getTile(grid, tx - 1, ty) === 'H') ||
    (e && getTile(grid, tx + 1, ty) === 'H');
  const isHwy = ch === 'H' || (ch === '=' && neighborHwy);
  const straightX = w && e && !n && !s;
  const straightZ = n && s && !w && !e;
  const asphaltHalf = isHwy ? ROAD_METRICS.highwayAsphaltHalf : ROAD_METRICS.regularAsphaltHalf;
  const sidewalkHalf = isHwy ? ROAD_METRICS.highwaySidewalkHalf : ROAD_METRICS.regularSidewalkHalf;
  return { ch, n, s, w, e, count, isHwy, straightX, straightZ, asphaltHalf, sidewalkHalf };
}

function extractTileCoords(entry) {
  if (!entry) return null;
  if (typeof entry.tileX === 'number' && typeof entry.tileY === 'number') {
    return { tx: Math.floor(entry.tileX), ty: Math.floor(entry.tileY) };
  }
  if (typeof entry.x === 'number' && typeof entry.y === 'number') {
    return { tx: Math.floor(entry.x / 140), ty: Math.floor(entry.y / 140) };
  }
  return null;
}

function buildOccupancy(grid, buildings, residentialHouses) {
  const occupiedTiles = new Set();
  const buildingTiles = new Set();
  const houseTiles = new Set();
  const doorZones = []; // { x, z, r }

  const registerEntry = (entry, isHouse) => {
    const coords = extractTileCoords(entry);
    if (!coords) return;
    const { tx, ty } = coords;
    const key = `${tx},${ty}`;
    occupiedTiles.add(key);
    if (isHouse) houseTiles.add(key);
    else buildingTiles.add(key);

    // Clear doorway front facing nearest adjacent road tile
    const dirs = [
      { dx: 0, dy: 1 },
      { dx: 0, dy: -1 },
      { dx: 1, dy: 0 },
      { dx: -1, dy: 0 },
    ];
    let foundRoad = false;
    for (const d of dirs) {
      if (isRoadLike(getTile(grid, tx + d.dx, ty + d.dy))) {
        doorZones.push({
          x: (tx + 0.5 + d.dx * 0.56) * TILE_SIZE,
          z: (ty + 0.5 + d.dy * 0.56) * TILE_SIZE,
          r: isHouse ? 3.2 : 4.1,
        });
        foundRoad = true;
      }
    }
    if (!foundRoad) {
      doorZones.push({
        x: (tx + 0.5) * TILE_SIZE,
        z: (ty + 1.02) * TILE_SIZE,
        r: isHouse ? 3.0 : 3.8,
      });
    }
  };

  for (const b of buildings || []) registerEntry(b, false);
  for (const h of residentialHouses || []) registerEntry(h, true);

  return { occupiedTiles, buildingTiles, houseTiles, doorZones };
}

function isNearZone(zones, x, z, pad = 0) {
  for (let i = 0; i < zones.length; i++) {
    const zItem = zones[i];
    const r = zItem.r + pad;
    const dx = x - zItem.x;
    const dz = z - zItem.z;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

function isTooClose(list, x, z, minDist) {
  const m2 = minDist * minDist;
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    const dx = x - p.x;
    const dz = z - p.z;
    if (dx * dx + dz * dz < m2) return true;
  }
  return false;
}

function hasNearbyWater(grid, tx, ty, radius = 1) {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx === 0 && dy === 0) continue;
      if (getTile(grid, tx + dx, ty + dy) === '~') return true;
    }
  }
  return false;
}

function hasNearbySand(grid, tx, ty, radius = 1) {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx === 0 && dy === 0) continue;
      if (getTile(grid, tx + dx, ty + dy) === ',') return true;
    }
  }
  return false;
}

function hasNearbyRoad(grid, tx, ty, radius = 1) {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx === 0 && dy === 0) continue;
      if (isRoadLike(getTile(grid, tx + dx, ty + dy))) return true;
    }
  }
  return false;
}

// Lightweight cache keyed by (grid ref, buildings length, houses length)
const _layoutCache = new WeakMap();

/**
 * Generates deterministic unified world props layout for both 3D and 2D-Klassik overworlds.
 *
 * @param {string[]} grid - Frozen 38x24 ASCII map grid
 * @param {Array} [buildings=[]] - Named landmarks/buildings
 * @param {Array} [residentialHouses=[]] - Enterable residential houses
 * @returns {object} Layout containing all prop arrays
 */
export function buildWorldPropsLayout(grid, buildings = [], residentialHouses = []) {
  const rows = grid?.length || 0;
  const cols = grid?.[0]?.length || 0;
  if (rows === 0 || cols === 0) {
    return {
      utilityPoles: [],
      overheadCables: [],
      streetlights: [],
      trafficLights: [],
      roadSigns: [],
      parkedCars: [],
      hedges: [],
      fences: [],
      grassClusters: [],
      flowerBushes: [],
      coastalCliffs: [],
      streetFurniture: [],
    };
  }

  const rng = createRng(0x504c4632 ^ (buildings.length * 97 + residentialHouses.length * 31));
  const { occupiedTiles, buildingTiles, houseTiles, doorZones } = buildOccupancy(
    grid,
    buildings,
    residentialHouses
  );

  const utilityPoles = [];
  const overheadCables = [];
  const streetlights = [];
  const trafficLights = [];
  const roadSigns = [];
  const parkedCars = [];
  const hedges = [];
  const fences = [];
  const grassClusters = [];
  const flowerBushes = [];
  const coastalCliffs = [];
  const streetFurniture = [];

  // Track placed road-edge vertical poles to prevent overlap between utility poles, lamps, signs
  const poleOccupants = [];
  const poleTags = []; // internal metadata { x, z, tx, ty, axis, side, region }

  // Helper: check if an adjacent tile is a building entrance facing this side
  const isFacingDoor = (tx, ty, dx, dy) => {
    const k = `${tx + dx},${ty + dy}`;
    return buildingTiles.has(k) || houseTiles.has(k);
  };

  // ---------------------------------------------------------------------------
  // 1) Utility poles along straight road edges + overhead sagging cables
  // ---------------------------------------------------------------------------
  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      const info = getRoadInfo(grid, tx, ty);
      if (!isLandRoad(info.ch) || info.ch === 'U') continue;
      if (info.count !== 2) continue;

      const cx = (tx + 0.5) * TILE_SIZE;
      const cz = (ty + 0.5) * TILE_SIZE;
      const region = getRegion(tx, ty);

      if (info.straightX && tx % 2 === 1) {
        // Prefer north edge (side = -1) for neat consistent cable spans; skip south coastal guardrail
        const preferredSide = ty >= 18 ? -1 : -1;
        const dy = preferredSide;
        const neighbor = getTile(grid, tx, ty + dy);
        if (isRoadLike(neighbor) || neighbor === '~') continue;

        const px = cx;
        const pz = cz + dy * (info.sidewalkHalf - 0.36);
        if (isNearZone(doorZones, px, pz, 0.3)) continue;
        if (isFacingDoor(tx, ty, 0, dy) && rng() < 0.7) continue;

        const pole = { x: px, z: pz, rotY: 0, region };
        utilityPoles.push(pole);
        poleOccupants.push({ x: px, z: pz });
        poleTags.push({ x: px, z: pz, tx, ty, axis: 'x', side: dy, region });
      } else if (info.straightZ && ty % 2 === 1) {
        // Prefer west edge (side = -1) unless facing water/building
        let side = -1;
        const nWest = getTile(grid, tx - 1, ty);
        const nEast = getTile(grid, tx + 1, ty);
        if (isRoadLike(nWest) || nWest === '~') side = 1;
        else if (isFacingDoor(tx, ty, -1, 0) && !isFacingDoor(tx, ty, 1, 0) && !isRoadLike(nEast) && nEast !== '~') {
          side = 1;
        }
        const neighbor = getTile(grid, tx + side, ty);
        if (isRoadLike(neighbor) || neighbor === '~') continue;

        const px = cx + side * (info.sidewalkHalf - 0.36);
        const pz = cz;
        if (isNearZone(doorZones, px, pz, 0.3)) continue;

        const pole = { x: px, z: pz, rotY: Math.PI * 0.5, region };
        utilityPoles.push(pole);
        poleOccupants.push({ x: px, z: pz });
        poleTags.push({ x: px, z: pz, tx, ty, axis: 'z', side, region });
      }
    }
  }

  // Pair consecutive poles along rows (E-W) and columns (N-S), max span 36 units
  const MAX_CABLE_SPAN = 36;
  const connectAxis = (axis) => {
    const filtered = poleTags.filter((p) => p.axis === axis);
    const groups = new Map();
    for (const p of filtered) {
      const bucket = axis === 'x' ? `${Math.round(p.z / 3)}` : `${Math.round(p.x / 3)}`;
      if (!groups.has(bucket)) groups.set(bucket, []);
      groups.get(bucket).push(p);
    }
    for (const group of groups.values()) {
      group.sort((a, b) => (axis === 'x' ? a.x - b.x : a.z - b.z));
      for (let i = 0; i < group.length - 1; i++) {
        const a = group[i];
        const b = group[i + 1];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 6 || dist > MAX_CABLE_SPAN) continue;

        // Verify no bridge/water crosses high highway span unnecessarily? Short river gaps (<36) look great!
        const crossOffset = 0.52;
        const sag = 0.34 + (dist / MAX_CABLE_SPAN) * 0.44;
        const yAttach = 6.25;

        if (axis === 'x') {
          overheadCables.push({
            a: [a.x, yAttach, a.z - crossOffset],
            b: [b.x, yAttach, b.z - crossOffset],
            sag,
          });
          overheadCables.push({
            a: [a.x, yAttach, a.z + crossOffset],
            b: [b.x, yAttach, b.z + crossOffset],
            sag: sag * 1.12,
          });
        } else {
          overheadCables.push({
            a: [a.x - crossOffset, yAttach, a.z],
            b: [b.x - crossOffset, yAttach, b.z],
            sag,
          });
          overheadCables.push({
            a: [a.x + crossOffset, yAttach, a.z],
            b: [b.x + crossOffset, yAttach, b.z],
            sag: sag * 1.12,
          });
        }
      }
    }
  };
  connectAxis('x');
  connectAxis('z');

  // ---------------------------------------------------------------------------
  // 2) Streetlights (ornate iron on bridges, modern curved on city avenues)
  // ---------------------------------------------------------------------------
  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      const info = getRoadInfo(grid, tx, ty);
      if (!isRoadLike(info.ch)) continue;

      const cx = (tx + 0.5) * TILE_SIZE;
      const cz = (ty + 0.5) * TILE_SIZE;

      if (info.ch === '=') {
        const runAlongX = info.w || info.e;
        const deckEdge = (info.isHwy ? ROAD_METRICS.bridgeHwyDeckHalf : ROAD_METRICS.bridgeDeckHalf) - 0.32;
        const style = ty < 15 ? 'bridge_iron' : 'modern';

        if (runAlongX) {
          streetlights.push({ x: cx, z: cz - deckEdge, rotY: Math.PI * 0.5, style });
          streetlights.push({ x: cx, z: cz + deckEdge, rotY: -Math.PI * 0.5, style });
        } else {
          streetlights.push({ x: cx - deckEdge, z: cz, rotY: 0, style });
          streetlights.push({ x: cx + deckEdge, z: cz, rotY: Math.PI, style });
        }
        continue;
      }

      if (info.ch === 'U' || info.count !== 2) continue;

      // Alternate nicely on straight avenues (opposite side from utility poles!)
      if (info.straightX && tx % 2 === 0) {
        const dy = 1; // south side opposite utility poles
        if (!isRoadLike(getTile(grid, tx, ty + dy))) {
          const lx = cx;
          const lz = cz + dy * (info.sidewalkHalf - 0.42);
          if (!isNearZone(doorZones, lx, lz, 0.25) && !isTooClose(poleOccupants, lx, lz, 3.0)) {
            streetlights.push({ x: lx, z: lz, rotY: -Math.PI * 0.5, style: 'modern' });
            poleOccupants.push({ x: lx, z: lz });
          }
        }
      } else if (info.straightZ && ty % 2 === 0) {
        const dx = 1; // east side opposite utility poles
        if (!isRoadLike(getTile(grid, tx + dx, ty))) {
          const lx = cx + dx * (info.sidewalkHalf - 0.42);
          const lz = cz;
          if (!isNearZone(doorZones, lx, lz, 0.25) && !isTooClose(poleOccupants, lx, lz, 3.0)) {
            streetlights.push({ x: lx, z: lz, rotY: Math.PI, style: 'modern' });
            poleOccupants.push({ x: lx, z: lz });
          }
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 3) Traffic lights at 3-way & 4-way intersections + Road signs
  // ---------------------------------------------------------------------------
  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      const info = getRoadInfo(grid, tx, ty);
      if (!isLandRoad(info.ch) || info.ch === 'U') continue;

      const cx = (tx + 0.5) * TILE_SIZE;
      const cz = (ty + 0.5) * TILE_SIZE;
      const cornerOff = info.sidewalkHalf - 0.48;

      if (info.count >= 3) {
        // Place crisp traffic signals on available curb corners (no road in either diagonal direction)
        const corners = [
          { dx: -1, dy: -1, rotY: Math.PI * 0.5, needs: info.w && info.n },
          { dx: 1, dy: -1, rotY: Math.PI, needs: info.e && info.n },
          { dx: 1, dy: 1, rotY: -Math.PI * 0.5, needs: info.e && info.s },
          { dx: -1, dy: 1, rotY: 0, needs: info.w && info.s },
        ];
        // Limit to 2 opposite corners for 3-way, 2 diagonal corners for 4-way (clean silhouette)
        let placed = 0;
        for (const c of corners) {
          if (placed >= 2) break;
          if (info.count === 4 && c.dx !== c.dy) continue; // NE? Wait: NW & SE diagonal pair
          if (info.count === 3 && !c.needs) continue;
          const sx = cx + c.dx * cornerOff;
          const sz = cz + c.dy * cornerOff;
          if (isNearZone(doorZones, sx, sz, 0.2)) continue;
          trafficLights.push({ x: sx, z: sz, rotY: c.rotY });
          poleOccupants.push({ x: sx, z: sz });
          placed++;
        }

        // Priority sign on a free corner at major 3-way/4-way junctions
        if (placed < 3 && (tx + ty) % 2 === 0) {
          for (const c of corners) {
            const sx = cx + c.dx * (info.sidewalkHalf - 0.35);
            const sz = cz + c.dy * (info.sidewalkHalf - 0.35);
            if (!isTooClose(poleOccupants, sx, sz, 3.2) && !isNearZone(doorZones, sx, sz, 0.3)) {
              roadSigns.push({
                x: sx,
                z: sz,
                rotY: c.rotY,
                kind: info.isHwy ? 'priority' : 'speed',
              });
              poleOccupants.push({ x: sx, z: sz });
              break;
            }
          }
        }
      } else if (info.count === 2) {
        // Place speed signs approaching bridges or highway transitions
        const nearBridge =
          getTile(grid, tx + 1, ty) === '=' ||
          getTile(grid, tx - 1, ty) === '=' ||
          getTile(grid, tx, ty + 1) === '=' ||
          getTile(grid, tx, ty - 1) === '=';
        if (nearBridge) {
          const sx = info.straightX ? cx : cx + (info.sidewalkHalf - 0.36);
          const sz = info.straightX ? cz + (info.sidewalkHalf - 0.36) : cz;
          if (!isTooClose(poleOccupants, sx, sz, 2.5) && !isNearZone(doorZones, sx, sz, 0.25)) {
            roadSigns.push({
              x: sx,
              z: sz,
              rotY: info.straightX ? Math.PI * 0.5 : 0,
              kind: 'speed',
            });
            poleOccupants.push({ x: sx, z: sz });
          }
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 4) Parked cars neatly parallel-parked on straight road curbs
  // ---------------------------------------------------------------------------
  let carPaletteIdx = 0;
  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      const info = getRoadInfo(grid, tx, ty);
      if (info.ch !== '#' && info.ch !== 'H') continue;
      if (info.count !== 2 || (!info.straightX && !info.straightZ)) continue;

      // Avoid tiles immediately adjacent to intersections or bridges for generous turning clearance
      const adjCoords = info.straightX
        ? [[tx - 1, ty], [tx + 1, ty]]
        : [[tx, ty - 1], [tx, ty + 1]];
      let nearJunctionOrBridge = false;
      for (const [ax, ay] of adjCoords) {
        const ai = getRoadInfo(grid, ax, ay);
        if (ai.ch === '=' || ai.ch === 'U' || ai.count >= 3) {
          nearJunctionOrBridge = true;
          break;
        }
      }
      if (nearJunctionOrBridge) continue;

      // Keep density pleasing & realistic (~30-35% of eligible straight tiles)
      if (rng() > 0.38) continue;

      const cx = (tx + 0.5) * TILE_SIZE;
      const cz = (ty + 0.5) * TILE_SIZE;
      // Offset ~2.80–3.15 from road center (tucked tightly against curb edge)
      const curbOff = info.isHwy ? 3.05 : 2.82;
      const side = rng() < 0.5 ? -1 : 1;

      // Never park on the ocean side of Algarve coastal road (ty === 19)
      const chosenSide = ty === 19 && info.straightX ? -1 : side;
      const x = info.straightX ? cx + (rng() - 0.5) * 1.4 : cx + chosenSide * curbOff;
      const z = info.straightX ? cz + chosenSide * curbOff : cz + (rng() - 0.5) * 1.4;

      if (isNearZone(doorZones, x, z, 0.9)) continue;
      if (isTooClose(parkedCars, x, z, 9.5)) continue;

      const pick = PARKED_CAR_PALETTE[carPaletteIdx % PARKED_CAR_PALETTE.length];
      carPaletteIdx++;

      // rotY: cars face +X at rotY = 0; orient neatly with right-hand curb travel flow
      const rotY = info.straightX
        ? chosenSide > 0 ? 0 : Math.PI
        : chosenSide > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;

      parkedCars.push({
        x,
        z,
        rotY,
        variant: pick.variant,
        colorHex: pick.colorHex,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 5) Hedges & Fences (garden wooden fences + Algarve coastal guardrails)
  // ---------------------------------------------------------------------------
  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      const ch = getTile(grid, tx, ty);
      const cx = (tx + 0.5) * TILE_SIZE;
      const cz = (ty + 0.5) * TILE_SIZE;
      const region = getRegion(tx, ty);

      // Coastal double-rail wooden guardrails along Algarve coastal road (y === 18..20, between '#' and ',')
      if (ty >= 18 && ty <= 20 && ch === '#') {
        const dirs = [
          { dx: 0, dy: 1, rotY: 0 },
          { dx: 0, dy: -1, rotY: 0 },
          { dx: 1, dy: 0, rotY: Math.PI * 0.5 },
          { dx: -1, dy: 0, rotY: Math.PI * 0.5 },
        ];
        const info = getRoadInfo(grid, tx, ty);
        for (const d of dirs) {
          if (getTile(grid, tx + d.dx, ty + d.dy) === ',') {
            // Keep open gaps for the beach ramp at airport tile (x=23, y=20)
            if (tx === 23 && ty === 19 && d.dy === 1) continue;
            const fx = cx + d.dx * (info.sidewalkHalf + 0.12);
            const fz = cz + d.dy * (info.sidewalkHalf + 0.12);
            if (!isNearZone(doorZones, fx, fz, 0.25)) {
              fences.push({
                x: fx,
                z: fz,
                len: 8.4,
                rotY: d.rotY,
                kind: 'coastal_guardrail',
              });
            }
          }
        }
      }

      // Hedges & garden fences bordering residential plots and meadow parks
      if (ch !== '.' && ch !== '^') continue;
      const key = `${tx},${ty}`;
      const isOccupied = occupiedTiles.has(key);
      const isHouse = houseTiles.has(key);

      if (isHouse && ty < 15) {
        // Neat wooden garden fence + trimmed hedge edging around residential plots
        const sides = [
          { dx: 0, dy: -1, rotY: 0 },
          { dx: 0, dy: 1, rotY: 0 },
          { dx: -1, dy: 0, rotY: Math.PI * 0.5 },
          { dx: 1, dy: 0, rotY: Math.PI * 0.5 },
        ];
        for (const s of sides) {
          const nTile = getTile(grid, tx + s.dx, ty + s.dy);
          if (isRoadLike(nTile)) continue; // keep road-facing entry clear
          const fx = cx + s.dx * 4.55;
          const fz = cz + s.dy * 4.55;
          if (isNearZone(doorZones, fx, fz, 0.4)) continue;
          if (rng() < 0.55) {
            fences.push({ x: fx, z: fz, len: 7.4, rotY: s.rotY, kind: 'wood_garden' });
          } else {
            const horizontal = s.dy !== 0;
            hedges.push({
              x: fx,
              z: fz,
              w: horizontal ? 6.8 : 1.05,
              d: horizontal ? 1.05 : 6.8,
              rotY: 0,
              hasFlowers: rng() < 0.45,
            });
          }
        }
        continue;
      }

      if (isOccupied) continue;

      // Empty meadow/park tiles bordering roads in Munich/Heidelberg/Wald: neat trimmed hedges + flower beds
      if (ty < 15 && hasNearbyRoad(grid, tx, ty, 1)) {
        const sides = [
          { dx: 0, dy: -1 },
          { dx: 0, dy: 1 },
          { dx: -1, dy: 0 },
          { dx: 1, dy: 0 },
        ];
        for (const s of sides) {
          const nTile = getTile(grid, tx + s.dx, ty + s.dy);
          if (!isLandRoad(nTile)) continue;
          const hx = cx + s.dx * 4.15;
          const hz = cz + s.dy * 4.15;
          if (isNearZone(doorZones, hx, hz, 0.9)) continue;

          if (rng() < 0.52) {
            const horizontal = s.dy !== 0;
            hedges.push({
              x: hx,
              z: hz,
              w: horizontal ? 5.6 + rng() * 2.2 : 0.95,
              d: horizontal ? 0.95 : 5.6 + rng() * 2.2,
              rotY: 0,
              hasFlowers: rng() < 0.58,
            });
          } else if (rng() < 0.5 && region !== 'deggendorf_wald') {
            fences.push({
              x: hx,
              z: hz,
              len: 6.4,
              rotY: s.dy !== 0 ? 0 : Math.PI * 0.5,
              kind: 'wood_garden',
            });
          }
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 6) Flower bushes along planter strips, park paths & garden edges
  // ---------------------------------------------------------------------------
  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      const ch = getTile(grid, tx, ty);
      if (ch !== '.' && ch !== '^') continue;
      if (occupiedTiles.has(`${tx},${ty}`)) continue;

      const cx = (tx + 0.5) * TILE_SIZE;
      const cz = (ty + 0.5) * TILE_SIZE;
      const nearRoad = hasNearbyRoad(grid, tx, ty, 1);
      const count = nearRoad ? 2 + (rng() < 0.45 ? 1 : 0) : rng() < 0.35 ? 1 : 0;

      for (let i = 0; i < count; i++) {
        const fx = cx + (rng() - 0.5) * 7.6;
        const fz = cz + (rng() - 0.5) * 7.6;
        if (isNearZone(doorZones, fx, fz, 0.5)) continue;
        flowerBushes.push({
          x: fx,
          z: fz,
          scale: 0.72 + rng() * 0.55,
          colorHex: FLOWER_COLORS[Math.floor(rng() * FLOWER_COLORS.length)],
          rotY: rng() * Math.PI * 2,
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 7) Grass clusters (~2,050 lush deterministic tufts across biomes)
  // ---------------------------------------------------------------------------
  const candidateGrassTiles = [];
  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      const ch = getTile(grid, tx, ty);
      const key = `${tx},${ty}`;
      if (ch === '.' || ch === '^') {
        if (occupiedTiles.has(key)) continue;
        const isRiverbank = ty < 15 && hasNearbyWater(grid, tx, ty, 1);
        const isHill = ch === '^';
        const weight = isHill ? 1.55 : isRiverbank ? 1.45 : 1.0;
        candidateGrassTiles.push({
          tx,
          ty,
          biome: isHill ? 'hill' : isRiverbank ? 'riverbank' : 'meadow',
          weight,
        });
      } else if (ch === ',' && ty >= 18) {
        if (hasNearbyRoad(grid, tx, ty, 1) || tx <= 6 || tx >= 30 || ty === 18) {
          candidateGrassTiles.push({ tx, ty, biome: 'dune', weight: 0.42 });
        }
      } else if (isLandRoad(ch) && ch !== 'U') {
        const info = getRoadInfo(grid, tx, ty);
        if (info.count === 2 && (info.straightX || info.straightZ)) {
          candidateGrassTiles.push({ tx, ty, biome: 'planter', weight: 0.32, info });
        }
      }
    }
  }

  const TARGET_GRASS = 2100;
  const totalWeight = candidateGrassTiles.reduce((sum, t) => sum + t.weight, 0);

  for (const t of candidateGrassTiles) {
    const share = (t.weight / totalWeight) * TARGET_GRASS;
    const count = Math.floor(share) + (rng() < share % 1 ? 1 : 0);
    const cx = (t.tx + 0.5) * TILE_SIZE;
    const cz = (t.ty + 0.5) * TILE_SIZE;

    for (let i = 0; i < count; i++) {
      if (t.biome === 'planter') {
        const side = rng() < 0.5 ? -1 : 1;
        const edge = t.info.sidewalkHalf - 0.14;
        const gx = t.info.straightX ? cx + (rng() - 0.5) * 8.4 : cx + side * edge;
        const gz = t.info.straightX ? cz + side * edge : cz + (rng() - 0.5) * 8.4;
        grassClusters.push({
          x: gx,
          z: gz,
          scale: 0.65 + rng() * 0.4,
          rotY: rng() * Math.PI * 2,
          hueShift: (rng() - 0.5) * 0.08,
          biome: 'planter',
        });
      } else {
        const gx = cx + (rng() - 0.5) * 9.0;
        const gz = cz + (rng() - 0.5) * 9.0;
        if (isNearZone(doorZones, gx, gz, 0.25)) continue;
        const baseScale =
          t.biome === 'hill'
            ? 0.92 + rng() * 0.52
            : t.biome === 'riverbank'
              ? 0.85 + rng() * 0.48
              : t.biome === 'dune'
                ? 0.7 + rng() * 0.42
                : 0.75 + rng() * 0.5;
        const hueShift =
          t.biome === 'dune'
            ? 0.09 + rng() * 0.06
            : t.biome === 'hill'
              ? -0.05 + (rng() - 0.5) * 0.06
              : (rng() - 0.5) * 0.09;

        grassClusters.push({
          x: gx,
          z: gz,
          scale: baseScale,
          rotY: rng() * Math.PI * 2,
          hueShift,
          biome: t.biome,
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 8) Algarve golden-ochre limestone coastal cliffs, arches, sea stacks & agave
  // ---------------------------------------------------------------------------
  for (let ty = 18; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      const ch = getTile(grid, tx, ty);
      const cx = (tx + 0.5) * TILE_SIZE;
      const cz = (ty + 0.5) * TILE_SIZE;

      // Skip road tiles and airport apron
      if (isRoadLike(ch) || ch === 'A') continue;

      // West & East Algarve rocky headlands (x <= 5 or x >= 31)
      if ((tx <= 5 || tx >= 31) && ch === ',') {
        coastalCliffs.push({
          x: cx + (rng() - 0.5) * 2.2,
          z: cz + (rng() - 0.5) * 2.2,
          w: 6.0 + rng() * 3.8,
          h: 3.6 + rng() * 4.4,
          d: 5.4 + rng() * 3.6,
          rotY: rng() * Math.PI * 2,
          kind: 'cliff',
        });
        // Perched agave on sunny cliff tops
        if (rng() < 0.72) {
          coastalCliffs.push({
            x: cx + (rng() - 0.5) * 3.6,
            z: cz + (rng() - 0.5) * 3.6,
            w: 1.8,
            h: 1.4,
            d: 1.8,
            rotY: rng() * Math.PI * 2,
            kind: 'agave',
          });
        }
      } else if (tx >= 2 && tx <= 4 && ty >= 20 && ty <= 22 && ch === '~') {
        // Dramatic golden limestone sea arch + sea stacks off west Praia do Barranco
        if (tx === 3 && ty === 21) {
          coastalCliffs.push({
            x: cx,
            z: cz,
            w: 10.5,
            h: 6.4,
            d: 6.2,
            rotY: 0.25,
            kind: 'arch',
          });
        } else if (rng() < 0.55) {
          coastalCliffs.push({
            x: cx + (rng() - 0.5) * 3.0,
            z: cz + (rng() - 0.5) * 3.0,
            w: 3.6 + rng() * 2.8,
            h: 3.2 + rng() * 4.2,
            d: 3.2 + rng() * 2.6,
            rotY: rng() * Math.PI * 2,
            kind: 'stack',
          });
        }
      } else if (tx >= 32 && tx <= 35 && ty >= 20 && ty <= 22 && ch === '~') {
        // Iconic eastern sea stacks framing the cove
        if (tx === 33 && ty === 21) {
          coastalCliffs.push({
            x: cx,
            z: cz,
            w: 9.8,
            h: 6.0,
            d: 5.8,
            rotY: -0.32,
            kind: 'arch',
          });
        } else if (rng() < 0.55) {
          coastalCliffs.push({
            x: cx + (rng() - 0.5) * 3.0,
            z: cz + (rng() - 0.5) * 3.0,
            w: 3.8 + rng() * 2.6,
            h: 3.4 + rng() * 4.0,
            d: 3.2 + rng() * 2.6,
            rotY: rng() * Math.PI * 2,
            kind: 'stack',
          });
        }
      } else if (ch === ',' && ty === 18 && tx >= 6 && tx <= 30 && tx % 4 === 0 && !hasNearbyRoad(grid, tx, ty, 0)) {
        // Low ochre cliff accents framing back of the beach cove
        coastalCliffs.push({
          x: cx + (rng() - 0.5) * 2.0,
          z: cz - 1.4,
          w: 6.8 + rng() * 2.8,
          h: 2.8 + rng() * 2.4,
          d: 4.2 + rng() * 1.8,
          rotY: (rng() - 0.5) * 0.4,
          kind: 'cliff',
        });
        coastalCliffs.push({
          x: cx + 2.4,
          z: cz + 1.0,
          w: 1.6,
          h: 1.25,
          d: 1.6,
          rotY: rng() * Math.PI * 2,
          kind: 'agave',
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 9) Street furniture (benches, hydrants, bins, mailboxes, bollards, beach umbrellas)
  // ---------------------------------------------------------------------------
  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      const ch = getTile(grid, tx, ty);
      const cx = (tx + 0.5) * TILE_SIZE;
      const cz = (ty + 0.5) * TILE_SIZE;

      // Beach umbrellas along Praia do Barranco sandy strip (row 20–21, clear of airport & cliffs)
      if (ch === ',' && ty >= 20 && ty <= 21 && tx >= 7 && tx <= 29) {
        if (Math.abs(tx - 23) <= 1 && ty === 20) continue; // keep airport strip clear
        if ((tx + ty * 2) % 3 === 0) {
          streetFurniture.push({
            x: cx + (rng() - 0.5) * 3.4,
            z: cz + (rng() - 0.5) * 2.6,
            rotY: rng() * Math.PI * 2,
            kind: 'umbrella',
            colorHex: UMBRELLA_COLORS[Math.floor(rng() * UMBRELLA_COLORS.length)],
          });
        }
        continue;
      }

      if (!isLandRoad(ch) || ch === 'U') continue;
      const info = getRoadInfo(grid, tx, ty);

      // Bridge entry bollards for crisp architectural framing
      const nearBridgeSide = [
        { dx: 1, dy: 0 },
        { dx: -1, dy: 0 },
        { dx: 0, dy: 1 },
        { dx: 0, dy: -1 },
      ].find((d) => getTile(grid, tx + d.dx, ty + d.dy) === '=');
      if (nearBridgeSide) {
        const edge = info.sidewalkHalf - 0.45;
        const bx = nearBridgeSide.dx !== 0 ? cx + nearBridgeSide.dx * 4.4 : cx;
        const bz = nearBridgeSide.dy !== 0 ? cz + nearBridgeSide.dy * 4.4 : cz;
        const px = nearBridgeSide.dy !== 0 ? edge : 0;
        const pz = nearBridgeSide.dx !== 0 ? edge : 0;
        streetFurniture.push({ x: bx - px, z: bz - pz, rotY: 0, kind: 'bollard' });
        streetFurniture.push({ x: bx + px, z: bz + pz, rotY: 0, kind: 'bollard' });
      }

      if (info.count !== 2 || (!info.straightX && !info.straightZ)) continue;

      const roll = rng();
      if (roll > 0.48) continue;

      const side = rng() < 0.5 ? -1 : 1;
      const off = info.sidewalkHalf - 0.48;
      const fx = info.straightX ? cx + (rng() - 0.5) * 4.2 : cx + side * off;
      const fz = info.straightX ? cz + side * off : cz + (rng() - 0.5) * 4.2;

      if (isNearZone(doorZones, fx, fz, 0.35)) continue;
      if (isTooClose(poleOccupants, fx, fz, 1.8)) continue;

      const kinds = ['bench', 'hydrant', 'bin', 'mailbox'];
      const kind = kinds[Math.floor(rng() * kinds.length)];
      const rotY = info.straightX
        ? side > 0 ? Math.PI : 0
        : side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;

      streetFurniture.push({ x: fx, z: fz, rotY, kind });
      poleOccupants.push({ x: fx, z: fz });
    }
  }

  return {
    utilityPoles,
    overheadCables,
    streetlights,
    trafficLights,
    roadSigns,
    parkedCars,
    hedges,
    fences,
    grassClusters,
    flowerBushes,
    coastalCliffs,
    streetFurniture,
  };
}

function getCachedLayout(grid, buildings = []) {
  if (!grid || typeof grid !== 'object') return buildWorldPropsLayout(grid, buildings, []);
  const keyLen = buildings?.length || 0;
  const cached = _layoutCache.get(grid);
  if (cached && cached.buildingsLen === keyLen) return cached.layout;
  const layout = buildWorldPropsLayout(grid, buildings, []);
  _layoutCache.set(grid, { buildingsLen: keyLen, layout });
  return layout;
}

/**
 * Draws crisp top-down Neo-Retro Pop-Art equivalents of the unified props layout
 * onto the static 2D overworld canvas so `2D-Klassik` and `3D` match seamlessly.
 */
export function drawWorldProps2D(ctx, grid, buildings = [], tilePx = 140) {
  if (!ctx || !grid || !grid.length) return;
  const layout = getCachedLayout(grid, buildings);
  const scale = tilePx / TILE_SIZE; // pixels per world unit
  const rows = grid.length;
  const cols = grid[0].length;
  const INK = '#090d16';

  ctx.save();

  // 1) Crisp white shoreline foam bands hugging land/water borders
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      if (getTile(grid, tx, ty) !== '~') continue;
      const isAlgarve = ty >= 15;
      const x0 = tx * tilePx;
      const y0 = ty * tilePx;
      const foamCol = isAlgarve ? 'rgba(248, 252, 255, 0.85)' : 'rgba(232, 252, 248, 0.72)';
      const shallowCol = isAlgarve ? 'rgba(56, 217, 232, 0.28)' : 'rgba(72, 209, 186, 0.24)';

      const checkEdge = (dx, dy, ax, ay, bx, by) => {
        const nb = getTile(grid, tx + dx, ty + dy);
        if (isWaterLike(nb)) return;
        const inset = tilePx * 0.04;
        ctx.strokeStyle = shallowCol;
        ctx.lineWidth = tilePx * 0.22;
        ctx.beginPath();
        ctx.moveTo(ax + dx * -inset, ay + dy * -inset);
        ctx.lineTo(bx + dx * -inset, by + dy * -inset);
        ctx.stroke();

        ctx.strokeStyle = foamCol;
        ctx.lineWidth = Math.max(2.5, tilePx * 0.055);
        ctx.beginPath();
        ctx.moveTo(ax + dx * -inset * 0.6, ay + dy * -inset * 0.6);
        ctx.lineTo(bx + dx * -inset * 0.6, by + dy * -inset * 0.6);
        ctx.stroke();
      };

      checkEdge(0, -1, x0, y0, x0 + tilePx, y0);
      checkEdge(0, 1, x0, y0 + tilePx, x0 + tilePx, y0 + tilePx);
      checkEdge(-1, 0, x0, y0, x0, y0 + tilePx);
      checkEdge(1, 0, x0 + tilePx, y0, x0 + tilePx, y0 + tilePx);
    }
  }

  // 2) Subtle grass tuft ticks (sampled cleanly so 2D render stays crisp and fast)
  ctx.lineWidth = Math.max(1, scale * 0.14);
  for (let i = 0; i < layout.grassClusters.length; i += 2) {
    const g = layout.grassClusters[i];
    if (g.biome === 'planter') continue;
    const px = g.x * scale;
    const py = g.z * scale;
    const r = g.scale * scale * 0.34;
    ctx.strokeStyle =
      g.biome === 'dune'
        ? 'rgba(138, 134, 72, 0.58)'
        : g.biome === 'riverbank'
          ? 'rgba(34, 99, 64, 0.52)'
          : 'rgba(42, 108, 42, 0.45)';
    ctx.beginPath();
    ctx.moveTo(px - r * 0.8, py + r * 0.5);
    ctx.lineTo(px - r * 1.1, py - r * 0.7);
    ctx.moveTo(px, py + r * 0.5);
    ctx.lineTo(px + r * 0.1, py - r * 0.9);
    ctx.moveTo(px + r * 0.8, py + r * 0.5);
    ctx.lineTo(px + r * 1.2, py - r * 0.6);
    ctx.stroke();
  }

  // 3) Algarve golden-ochre coastal cliffs
  for (const c of layout.coastalCliffs) {
    const px = c.x * scale;
    const py = c.z * scale;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-c.rotY);
    if (c.kind === 'agave') {
      ctx.fillStyle = '#2d6a4f';
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(1, scale * 0.08);
      for (let k = 0; k < 6; k++) {
        ctx.save();
        ctx.rotate((k * Math.PI) / 3);
        ctx.beginPath();
        ctx.ellipse(c.w * scale * 0.24, 0, c.w * scale * 0.26, c.w * scale * 0.09, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else {
      const w = c.w * scale;
      const d = c.d * scale;
      ctx.fillStyle = 'rgba(9, 13, 22, 0.2)';
      ctx.fillRect(-w * 0.46 + 4, -d * 0.46 + 5, w * 0.92, d * 0.92);
      ctx.fillStyle = c.kind === 'stack' ? '#c88d4b' : '#d69e56';
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(1.5, scale * 0.12);
      ctx.beginPath();
      ctx.roundRect(-w * 0.48, -d * 0.48, w * 0.96, d * 0.96, Math.min(w, d) * 0.22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ecc584';
      ctx.beginPath();
      ctx.roundRect(-w * 0.34, -d * 0.34, w * 0.68, d * 0.68, Math.min(w, d) * 0.16);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4) Trimmed hedges with optional blossoms
  for (const h of layout.hedges) {
    const px = h.x * scale;
    const py = h.z * scale;
    const w = h.w * scale;
    const d = h.d * scale;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-h.rotY);
    ctx.fillStyle = 'rgba(9,13,22,0.18)';
    ctx.fillRect(-w * 0.5 + 2, -d * 0.5 + 3, w, d);
    ctx.fillStyle = '#2d7a36';
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1, scale * 0.08);
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -d * 0.5, w, d, Math.min(w, d) * 0.42);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#43a047';
    ctx.beginPath();
    ctx.roundRect(-w * 0.42, -d * 0.42, w * 0.84, d * 0.72, Math.min(w, d) * 0.34);
    ctx.fill();
    if (h.hasFlowers) {
      const dots = Math.max(2, Math.floor(Math.max(h.w, h.d) / 1.4));
      for (let i = 0; i < dots; i++) {
        const t = (i + 0.5) / dots - 0.5;
        ctx.fillStyle = FLOWER_COLORS[i % FLOWER_COLORS.length];
        ctx.beginPath();
        ctx.arc(h.w >= h.d ? t * w * 0.78 : 0, h.w >= h.d ? 0 : t * d * 0.78, Math.max(1.8, scale * 0.14), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 5) Flower bushes
  for (const f of layout.flowerBushes) {
    const px = f.x * scale;
    const py = f.z * scale;
    const r = f.scale * scale * 0.52;
    ctx.fillStyle = '#2e7d32';
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1, scale * 0.06);
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = f.colorHex;
    ctx.beginPath();
    ctx.arc(px - r * 0.25, py - r * 0.2, r * 0.34, 0, Math.PI * 2);
    ctx.arc(px + r * 0.28, py + r * 0.1, r * 0.3, 0, Math.PI * 2);
    ctx.arc(px - r * 0.05, py + r * 0.32, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6) Wooden fences & Algarve coastal double-rail guardrails
  for (const f of layout.fences) {
    const px = f.x * scale;
    const py = f.z * scale;
    const len = f.len * scale;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-f.rotY);
    if (f.kind === 'coastal_guardrail') {
      ctx.fillStyle = '#925d36';
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(1, scale * 0.07);
      ctx.fillRect(-len * 0.5, -scale * 0.22, len, scale * 0.44);
      ctx.strokeRect(-len * 0.5, -scale * 0.22, len, scale * 0.44);
      // Posts
      const posts = 4;
      ctx.fillStyle = '#d6b084';
      for (let i = 0; i <= posts; i++) {
        const ox = -len * 0.48 + (i / posts) * len * 0.96;
        ctx.fillRect(ox - scale * 0.14, -scale * 0.28, scale * 0.28, scale * 0.56);
        ctx.strokeRect(ox - scale * 0.14, -scale * 0.28, scale * 0.28, scale * 0.56);
      }
    } else {
      ctx.fillStyle = '#8b5e34';
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(0.8, scale * 0.05);
      ctx.fillRect(-len * 0.5, -scale * 0.12, len, scale * 0.24);
      ctx.strokeRect(-len * 0.5, -scale * 0.12, len, scale * 0.24);
    }
    ctx.restore();
  }

  // 7) Curb-parked compact car roofs
  for (const car of layout.parkedCars) {
    const px = car.x * scale;
    const py = car.z * scale;
    const l = 3.55 * scale;
    const w = 1.66 * scale;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-car.rotY);

    // Shadow
    ctx.fillStyle = 'rgba(9,13,22,0.28)';
    ctx.beginPath();
    ctx.roundRect(-l * 0.5 + 2.5, -w * 0.5 + 3, l, w, w * 0.28);
    ctx.fill();

    // Body
    ctx.fillStyle = car.colorHex;
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.5, scale * 0.12);
    ctx.beginPath();
    ctx.roundRect(-l * 0.5, -w * 0.5, l, w, w * 0.26);
    ctx.fill();
    ctx.stroke();

    // Windshield & rear glass
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-l * 0.24, -w * 0.38, l * 0.52, w * 0.76, w * 0.14);
    ctx.fill();

    // Roof cap
    ctx.fillStyle = car.colorHex;
    ctx.beginPath();
    ctx.roundRect(-l * 0.13, -w * 0.31, l * 0.28, w * 0.62, w * 0.08);
    ctx.fill();

    ctx.restore();
  }

  // 8) Street furniture (umbrellas, benches, hydrants, mailboxes)
  for (const sf of layout.streetFurniture) {
    const px = sf.x * scale;
    const py = sf.z * scale;
    if (sf.kind === 'umbrella') {
      const r = 1.45 * scale;
      ctx.fillStyle = 'rgba(9,13,22,0.2)';
      ctx.beginPath();
      ctx.arc(px + 4, py + 5, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = sf.colorHex || '#ef4444';
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(1.2, scale * 0.1);
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // White alternating wedges
      ctx.fillStyle = '#fefce8';
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.arc(px, py, r * 0.96, k * Math.PI * 0.5, k * Math.PI * 0.5 + Math.PI * 0.25);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(px, py, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (sf.kind === 'bench') {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-sf.rotY);
      ctx.fillStyle = '#a16207';
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(0.8, scale * 0.06);
      ctx.fillRect(-0.85 * scale, -0.3 * scale, 1.7 * scale, 0.6 * scale);
      ctx.strokeRect(-0.85 * scale, -0.3 * scale, 1.7 * scale, 0.6 * scale);
      ctx.restore();
    } else if (sf.kind === 'hydrant') {
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(2, scale * 0.22), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (sf.kind === 'mailbox') {
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.fillRect(px - scale * 0.2, py - scale * 0.16, scale * 0.4, scale * 0.32);
      ctx.strokeRect(px - scale * 0.2, py - scale * 0.16, scale * 0.4, scale * 0.32);
    }
  }

  // 9) Overhead cables (subtle crisp line) + utility poles
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.26)';
  ctx.lineWidth = Math.max(0.8, scale * 0.045);
  for (const cable of layout.overheadCables) {
    ctx.beginPath();
    ctx.moveTo(cable.a[0] * scale, cable.a[2] * scale);
    ctx.lineTo(cable.b[0] * scale, cable.b[2] * scale);
    ctx.stroke();
  }
  for (const p of layout.utilityPoles) {
    const px = p.x * scale;
    const py = p.z * scale;
    ctx.fillStyle = '#6b4423';
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1, scale * 0.06);
    ctx.beginPath();
    ctx.arc(px, py, Math.max(2.2, scale * 0.2), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 10) Streetlights (soft warm glow + crisp lamp head)
  for (const sl of layout.streetlights) {
    const px = sl.x * scale;
    const py = sl.z * scale;
    const glow = ctx.createRadialGradient(px, py, 0, px, py, scale * 1.45);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
    glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(px, py, scale * 1.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = sl.style === 'bridge_iron' ? '#1f2937' : '#fef08a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(0.9, scale * 0.06);
    ctx.beginPath();
    ctx.arc(px, py, Math.max(2.2, scale * 0.22), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}
