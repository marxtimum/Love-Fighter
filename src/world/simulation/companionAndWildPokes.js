// Project Love Fighter v3.5.0 — Companion Follower & Habitat Wild Pokémon Spawner
// Shared simulation logic used by BOTH `2D-Klassik` and `3D`!

import { POKEMON_CATALOG, POKEMON_ORDER } from '../../core/pokemonSystem.js';

const FALLBACK_POKES_BY_BIOME = {
  park: ['bisasam', 'vulpix', 'die_maus', 'saskia', 'evoli', 'pummeluff', 'pikachu'],
  meadow: ['bisasam', 'evoli', 'pikachu', 'pummeluff', 'vulpix', 'glumanda'],
  forest: ['bisasam', 'vulpix', 'abra', 'gengar', 'machollo', 'fukano', 'relaxo'],
  water: ['schiggy', 'enton', 'flegmon', 'lapras', 'dratini'],
  riverbank: ['schiggy', 'enton', 'flegmon', 'dratini', 'pikachu'],
  beach: ['schiggy', 'enton', 'flegmon', 'lapras', 'pummeluff', 'mauzi'],
  coast: ['schiggy', 'lapras', 'enton', 'flegmon', 'dratini'],
  street: ['mauzi', 'tragosso', 'pikachu', 'fukano', 'machollo'],
  night: ['mew', 'gengar', 'abra', 'evoli'],
  any: ['pikachu', 'bisasam', 'glumanda', 'schiggy', 'evoli', 'pummeluff', 'mauzi'],
};

function ptXY(p) {
  if (!p) return null;
  if (Array.isArray(p)) {
    const x = Number(p[0]);
    const y = Number(p[1]);
    return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
  }
  const x = Number(p.x ?? p.wx ?? p.u ?? 0);
  const y = Number(p.y ?? p.wy ?? p.z ?? p.v ?? 0);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

function normalizePoints(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const pt = ptXY(raw[i]);
    if (pt) out.push(pt);
  }
  return out;
}

function pointInPolygon(x, y, poly) {
  if (!poly || poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function polyBounds(poly) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of poly) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY, cx: (minX + maxX) * 0.5, cy: (minY + maxY) * 0.5 };
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function isOnRoadSpline(wx, wy, blueprint, clearance = 0.25) {
  const splines = Array.isArray(blueprint?.roadSplines) ? blueprint.roadSplines : [];
  for (const s of splines) {
    const pts = normalizePoints(s.samples || s.points || s.controlPoints || []);
    if (pts.length < 2) continue;
    const hw = (Number(s.halfWidth) || 0.34) + clearance;
    const segCount = s.closed ? pts.length : pts.length - 1;
    for (let i = 0; i < segCount; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if (distToSegment(wx, wy, a.x, a.y, b.x, b.y) < hw) return true;
    }
  }
  return false;
}

function isInsideWaterPoly(wx, wy, blueprint) {
  const wpObj = blueprint?.waterPolygons && !Array.isArray(blueprint.waterPolygons)
    ? blueprint.waterPolygons
    : null;
  const groups = wpObj
    ? [wpObj.straitAndSea, wpObj.isar, wpObj.olympiasee, wpObj.westparkPond]
    : [
        blueprint?.waterPolygons,
        blueprint?.isarPolygon,
        blueprint?.olympiasee,
        blueprint?.westparkPond,
      ];
  for (const g of groups) {
    if (!g) continue;
    if (Array.isArray(g) && g.length > 0) {
      const first = g[0];
      if (Array.isArray(first) && typeof first[0] === 'number') {
        if (pointInPolygon(wx, wy, normalizePoints(g))) return true;
      } else if (first && typeof first === 'object' && ('x' in first || 'wx' in first) && !('points' in first)) {
        if (pointInPolygon(wx, wy, normalizePoints(g))) return true;
      } else {
        for (const polyObj of g) {
          const pts = normalizePoints(
            Array.isArray(polyObj)
              ? polyObj
              : polyObj?.points || polyObj?.polygon?.points || polyObj?.polygon || [],
          );
          if (pts.length >= 3 && pointInPolygon(wx, wy, pts)) return true;
        }
      }
    } else if (typeof g === 'object') {
      const pts = normalizePoints(g.points || g.polygon?.points || g.polygon || []);
      if (pts.length >= 3 && pointInPolygon(wx, wy, pts)) return true;
    }
  }
  return false;
}

function isInsideBuilding(wx, wy, blueprint, pad = 0.38) {
  const arrays = [
    blueprint?.specialBuildings,
    blueprint?.landmarks,
    blueprint?.residentialHouses,
    blueprint?.rowHouses,
  ];
  for (const arr of arrays) {
    if (!Array.isArray(arr)) continue;
    for (const b of arr) {
      const bx = Number(b.wx ?? b.x ?? 0);
      const by = Number(b.wy ?? b.y ?? 0);
      const hw = Number(b.footprintW ?? 0.9) * 0.5 + pad;
      const hd = Number(b.footprintD ?? 0.8) * 0.5 + pad;
      if (Math.abs(wx - bx) < hw && Math.abs(wy - by) < hd) return true;
    }
  }
  return false;
}

function isPointWalkableAndOffRoad(wx, wy, blueprint, spatialField) {
  const mapW = Number(blueprint?.width) || 38;
  const mapH = Number(blueprint?.height) || 24;
  if (wx < 0.7 || wx > mapW - 0.7 || wy < 0.7 || wy > mapH - 0.7) return false;

  if (spatialField) {
    try {
      if (typeof spatialField.isWalkable === 'function' && !spatialField.isWalkable(wx, wy)) {
        return false;
      }
      if (typeof spatialField.isRoad === 'function' && spatialField.isRoad(wx, wy)) {
        return false;
      }
      if (typeof spatialField.isWater === 'function' && spatialField.isWater(wx, wy)) {
        return false;
      }
      if (typeof spatialField.isBuilding === 'function' && spatialField.isBuilding(wx, wy)) {
        return false;
      }
      if (typeof spatialField.distanceToRoad === 'function' && spatialField.distanceToRoad(wx, wy) < 0.45) {
        return false;
      }
      if (typeof spatialField.getSurface === 'function') {
        const surf = String(spatialField.getSurface(wx, wy) || '').toLowerCase();
        if (surf === 'road' || surf === 'asphalt' || surf === 'water' || surf === 'ocean' || surf === 'river' || surf === 'building') {
          return false;
        }
      }
    } catch {
      // Fall through to geometric checks below
    }
  }

  if (isOnRoadSpline(wx, wy, blueprint, 0.25)) return false;
  if (isInsideWaterPoly(wx, wy, blueprint)) return false;
  if (isInsideBuilding(wx, wy, blueprint, 0.36)) return false;
  return true;
}

function normalizeBiome(raw) {
  const s = String(raw || 'park').toLowerCase();
  if (s.includes('water') || s.includes('river') || s.includes('isar') || s.includes('lake') || s.includes('pond')) return 'water';
  if (s.includes('beach') || s.includes('coast') || s.includes('algarve')) return 'beach';
  if (s.includes('forest') || s.includes('wald') || s.includes('pine')) return 'forest';
  if (s.includes('night') || s.includes('cave')) return 'night';
  if (s.includes('meadow') || s.includes('grass') || s.includes('field')) return 'meadow';
  if (s.includes('park')) return 'park';
  if (s.includes('street') || s.includes('urban') || s.includes('city')) return 'street';
  return 'park';
}

function pickSpeciesForBiome(biome) {
  const norm = normalizeBiome(biome);
  const catalogMatches = [];
  if (Array.isArray(POKEMON_ORDER) && POKEMON_CATALOG) {
    for (const id of POKEMON_ORDER) {
      const cat = POKEMON_CATALOG[id];
      if (!cat) continue;
      const b = String(cat.biome || 'any').toLowerCase();
      if (b === norm || (norm === 'beach' && b === 'water') || (norm === 'meadow' && b === 'park')) {
        catalogMatches.push(id);
      }
    }
  }
  const pool =
    catalogMatches.length > 0
      ? [...catalogMatches, ...(FALLBACK_POKES_BY_BIOME[norm] || [])]
      : FALLBACK_POKES_BY_BIOME[norm] || FALLBACK_POKES_BY_BIOME.any;
  const unique = [...new Set(pool)];
  return unique[Math.floor(Math.random() * unique.length)] || 'pikachu';
}

function extractHabitats(blueprint) {
  const out = [];
  const raw = Array.isArray(blueprint?.pokemonHabitats) && blueprint.pokemonHabitats.length > 0
    ? blueprint.pokemonHabitats
    : Array.isArray(blueprint?.parkZones)
      ? blueprint.parkZones
      : [];

  for (let i = 0; i < raw.length; i++) {
    const h = raw[i];
    if (!h) continue;
    const rawPts = Array.isArray(h.points)
      ? h.points
      : Array.isArray(h.polygon?.points)
        ? h.polygon.points
        : Array.isArray(h.polygon)
          ? h.polygon
          : [];
    const pts = normalizePoints(rawPts);
    const biome = normalizeBiome(h.biome || h.kind || h.name || 'park');
    if (pts.length >= 3) {
      out.push({ id: h.id || `hab_${i}`, biome, pts, bounds: polyBounds(pts) });
    } else if (Number.isFinite(Number(h.wx ?? h.x)) && Number.isFinite(Number(h.wy ?? h.y))) {
      out.push({
        id: h.id || `hab_${i}`,
        biome,
        cx: Number(h.wx ?? h.x),
        cy: Number(h.wy ?? h.y),
        rx: Number(h.radius ?? h.rx ?? 1.6),
        ry: Number(h.ry ?? h.radius ?? 1.4),
      });
    }
  }
  return out;
}

function tooCloseToExisting(wx, wy, existingSpawns, minDist = 1.9) {
  if (!Array.isArray(existingSpawns)) return false;
  for (const s of existingSpawns) {
    if (!s) continue;
    const sx = Number(s.wx ?? (typeof s.x === 'number' ? s.x + 0.5 : NaN));
    const sy = Number(s.wy ?? (typeof s.y === 'number' ? s.y + 0.5 : NaN));
    if (!Number.isFinite(sx) || !Number.isFinite(sy)) continue;
    if (Math.hypot(wx - sx, wy - sy) < minDist) return true;
  }
  return false;
}

export function pickPokemonHabitatSpawn(blueprint, existingSpawns = [], spatialField = null) {
  const habitats = extractHabitats(blueprint);
  const mapW = Number(blueprint?.width) || 38;
  const mapH = Number(blueprint?.height) || 24;

  // Prefer habitat polygons/circles first
  if (habitats.length > 0) {
    for (let attempt = 0; attempt < 64; attempt++) {
      const hab = habitats[Math.floor(Math.random() * habitats.length)];
      let cx = 0;
      let cy = 0;
      if (hab.pts) {
        const b = hab.bounds;
        cx = b.minX + Math.random() * Math.max(0.2, b.maxX - b.minX);
        cy = b.minY + Math.random() * Math.max(0.2, b.maxY - b.minY);
        if (!pointInPolygon(cx, cy, hab.pts)) continue;
      } else {
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random());
        cx = hab.cx + Math.cos(a) * hab.rx * r;
        cy = hab.cy + Math.sin(a) * hab.ry * r;
      }
      if (!isPointWalkableAndOffRoad(cx, cy, blueprint, spatialField)) continue;
      if (tooCloseToExisting(cx, cy, existingSpawns, attempt < 40 ? 2.1 : 1.15)) continue;
      return {
        wx: cx,
        wy: cy,
        x: Math.floor(cx),
        y: Math.floor(cy),
        biome: hab.biome,
        habitatId: hab.id,
        pokeId: pickSpeciesForBiome(hab.biome),
      };
    }
  }

  // Broad fallback across sunlit meadow / park bands of the map
  for (let attempt = 0; attempt < 80; attempt++) {
    const cx = 1.2 + Math.random() * (mapW - 2.4);
    const cy = 1.2 + Math.random() * (mapH - 4.2);
    if (!isPointWalkableAndOffRoad(cx, cy, blueprint, spatialField)) continue;
    if (tooCloseToExisting(cx, cy, existingSpawns, attempt < 50 ? 2.2 : 1.1)) continue;
    const biome = cy > mapH - 6.5 ? 'beach' : cx > mapW - 10 ? 'forest' : 'park';
    return {
      wx: cx,
      wy: cy,
      x: Math.floor(cx),
      y: Math.floor(cy),
      biome,
      habitatId: null,
      pokeId: pickSpeciesForBiome(biome),
    };
  }

  // Guaranteed safe default in green meadow
  return {
    wx: 9.5,
    wy: 9.5,
    x: 9,
    y: 9,
    biome: 'park',
    habitatId: null,
    pokeId: pickSpeciesForBiome('park'),
  };
}

function resolveLeadPokemonId(player) {
  if (!player) return null;
  const pickId = (entry) => {
    if (!entry) return null;
    if (typeof entry === 'string') return entry;
    if (typeof entry === 'object') return entry.id || entry.pokeId || entry.speciesId || null;
    return null;
  };
  return (
    pickId(player.activePokemonId) ||
    pickId(player.pokemonTeam?.[0]) ||
    pickId(player.pokemon?.team?.[0]) ||
    pickId(player.pokemon?.activeId) ||
    pickId(player.pokemonBox?.[0]) ||
    pickId(player.pokemon?.box?.[0]) ||
    null
  );
}

function wrapAngle(a) {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function lerpAngle(current, target, alpha) {
  const diff = wrapAngle(target - current);
  return current + diff * Math.max(0, Math.min(1, alpha));
}

export function stepCompanionFollower(companionState, player, dt, tSec = 0) {
  const state = companionState && typeof companionState === 'object' ? companionState : {};
  if (!Array.isArray(state.trail)) state.trail = [];

  const pokeId = resolveLeadPokemonId(player);
  const inCar =
    Boolean(player?.inCar) ||
    (player?.vehicleId && player.vehicleId !== 'foot') ||
    (player?.effectiveVehicleId && player.effectiveVehicleId !== 'foot') ||
    (player?.hijackedVehicleId && player.hijackedVehicleId !== 'foot');
  const inJail = Boolean((player?.jailTurns ?? 0) > 0 || player?.servingJailTurn);

  if (!pokeId || inCar || inJail) {
    state.active = false;
    state.pokeId = pokeId;
    state.speed = 0;
    return {
      active: false,
      pokeId,
      wx: state.wx ?? 0,
      wy: state.wy ?? 0,
      heading: state.heading ?? 0,
      speed: 0,
      hopPhase: state.hopPhase ?? 0,
    };
  }

  const px = Number(player?.wx ?? (typeof player?.x === 'number' ? player.x + 0.5 : 12));
  const py = Number(player?.wy ?? (typeof player?.y === 'number' ? player.y + 0.5 : 7));
  const pHeading = Number(player?.heading ?? player?.facing ?? 0);
  const stepDt = Math.min(0.05, Math.max(0.001, Number(dt) || 0.016));
  const followDist = 0.78;

  // Initialize or fast-travel catch-up if player warped far away
  const needsReset =
    !state.active ||
    !Number.isFinite(state.wx) ||
    !Number.isFinite(state.wy) ||
    Math.hypot(px - state.wx, py - state.wy) > 5.5;

  if (needsReset) {
    state.wx = px - Math.cos(pHeading) * followDist;
    state.wy = py - Math.sin(pHeading) * followDist;
    state.heading = pHeading;
    state.speed = 0;
    state.hopPhase = Number(tSec) || 0;
    state.trail.length = 0;
    state.trail.push({ x: px, y: py });
  }

  // Record breadcrumb points along the player's actual path
  const lastCrumb = state.trail[state.trail.length - 1];
  if (!lastCrumb || Math.hypot(px - lastCrumb.x, py - lastCrumb.y) > 0.14) {
    state.trail.push({ x: px, y: py });
    if (state.trail.length > 26) state.trail.shift();
  }

  // Pick a target point roughly `followDist` behind player along the breadcrumb trail
  let targetX = px - Math.cos(pHeading) * followDist;
  let targetY = py - Math.sin(pHeading) * followDist;
  let accum = 0;
  for (let i = state.trail.length - 1; i > 0; i--) {
    const a = state.trail[i];
    const b = state.trail[i - 1];
    const seg = Math.hypot(a.x - b.x, a.y - b.y);
    if (accum + seg >= followDist) {
      const rem = followDist - accum;
      const frac = seg > 1e-5 ? rem / seg : 0;
      targetX = a.x + (b.x - a.x) * frac;
      targetY = a.y + (b.y - a.y) * frac;
      break;
    }
    accum += seg;
  }

  const dx = targetX - state.wx;
  const dy = targetY - state.wy;
  const dist = Math.hypot(dx, dy);

  let speed = 0;
  if (dist > 0.06) {
    const maxFollowSpeed = dist > 2.2 ? 4.8 : 2.9;
    speed = Math.min(maxFollowSpeed, dist * 5.2);
    const moveLen = Math.min(dist, speed * stepDt);
    state.wx += (dx / dist) * moveLen;
    state.wy += (dy / dist) * moveLen;
    state.heading = lerpAngle(state.heading ?? pHeading, Math.atan2(dy, dx), stepDt * 9.5);
    state.hopPhase = (state.hopPhase ?? 0) + (4.5 + speed * 4.2) * stepDt;
  } else {
    state.heading = lerpAngle(state.heading ?? pHeading, pHeading, stepDt * 3.5);
    state.hopPhase = (state.hopPhase ?? 0) + 2.2 * stepDt;
  }

  state.active = true;
  state.pokeId = pokeId;
  state.speed = speed;

  return {
    active: true,
    pokeId,
    wx: state.wx,
    wy: state.wy,
    heading: state.heading,
    speed: state.speed,
    hopPhase: state.hopPhase,
  };
}
