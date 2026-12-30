// Project Love Fighter v3.5.0 – Save Migration to Organic Spline World
// Projects any invalid player/rival/wild-pokemon positions onto the nearest valid
// sidewalk/entrance and updates legacy Bleriot building name references.

import { getWorldBlueprint } from './worldBlueprint.js';
import { getSpatialField } from '../spline/spatialField.js';
import { projectPointToPolyline } from '../spline/splineMath.js';
import { VEHICLE_ORDER, resolveValidVehicleId } from '../../core/vehicleRegistry.js';

export const BLERIOT_NEW_NAME = 'Bleriotstr. 45 (Kuschelheim)';

const LEGACY_BLERIOT_PATTERNS = [
  /Rooftop-Balkon\s*&\s*Date-Lounge\s*Bleriotstra(?:ß|ss)e/gi,
  /Bleriot\s*Rooftop/gi,
  /Date-Lounge\s*Bleriotstra(?:ß|ss)e/gi,
];

function rewriteBleriotText(val) {
  if (typeof val !== 'string') return { text: val, changed: false };
  let out = val;
  for (const re of LEGACY_BLERIOT_PATTERNS) {
    out = out.replace(re, BLERIOT_NEW_NAME);
  }
  return { text: out, changed: out !== val };
}

function readEntityCoords(entity, tilePx) {
  if (!entity || typeof entity !== 'object') return null;
  if (Number.isFinite(entity.wx) && Number.isFinite(entity.wy)) {
    return { wx: entity.wx, wy: entity.wy, mode: 'wx' };
  }
  if (Number.isFinite(entity.x) && Number.isFinite(entity.y)) {
    if (entity.x > 60 || entity.y > 60) {
      return { wx: entity.x / tilePx, wy: entity.y / tilePx, mode: 'px_xy' };
    }
    return { wx: entity.x, wy: entity.y, mode: 'xy' };
  }
  if (Number.isFinite(entity.px) && Number.isFinite(entity.py)) {
    return { wx: entity.px / tilePx, wy: entity.py / tilePx, mode: 'px' };
  }
  return null;
}

function writeEntityCoords(entity, mode, wx, wy, tilePx) {
  if (mode === 'wx') {
    entity.wx = wx;
    entity.wy = wy;
    if (Number.isFinite(entity.tileX)) entity.tileX = Math.floor(wx);
    if (Number.isFinite(entity.tileY)) entity.tileY = Math.floor(wy);
  } else if (mode === 'xy') {
    entity.x = wx;
    entity.y = wy;
  } else if (mode === 'px_xy') {
    entity.x = Number((wx * tilePx).toFixed(2));
    entity.y = Number((wy * tilePx).toFixed(2));
  } else if (mode === 'px') {
    entity.px = Number((wx * tilePx).toFixed(2));
    entity.py = Number((wy * tilePx).toFixed(2));
  }
}

export function snapVehicleToRoadLane(wx, wy, blueprint, field = null) {
  const roads = blueprint?.roadSplines || [];
  let best = null;
  for (const r of roads) {
    if (r.isBridge || !r._table?.points?.length) continue;
    const proj = projectPointToPolyline(wx, wy, r._table.points);
    if (!best || proj.dist < best.dist) {
      best = { ...proj, road: r };
    }
  }
  if (!best) return { x: wx, y: wy, moved: false };
  const hw = best.road.halfWidth || 0.36;
  const maxLaneOff = Math.max(0.06, hw - 0.14);
  if (
    best.dist <= maxLaneOff &&
    (!field || (!field.isWaterExact(wx, wy) && !field.containsAnyBuilding(wx, wy, 0.08)))
  ) {
    return { x: wx, y: wy, moved: false };
  }
  const n = best.road._table.normals?.[best.segIndex] || { x: 0, y: 1 };
  const sideOffset = Math.min(maxLaneOff, Math.max(0.08, hw * 0.48));
  let tx = Number((best.x + n.x * sideOffset).toFixed(3));
  let ty = Number((best.y + n.y * sideOffset).toFixed(3));
  if (field && (field.isWaterExact(tx, ty) || field.containsAnyBuilding(tx, ty, 0.08))) {
    tx = Number((best.x - n.x * sideOffset).toFixed(3));
    ty = Number((best.y - n.y * sideOffset).toFixed(3));
  }
  if (field && (field.isWaterExact(tx, ty) || field.containsAnyBuilding(tx, ty, 0.08))) {
    tx = Number(best.x.toFixed(3));
    ty = Number(best.y.toFixed(3));
  }
  return { x: tx, y: ty, moved: Math.hypot(tx - wx, ty - wy) > 1e-4, roadId: best.road.id };
}

function projectVehicleCoords(entity, bp, field, tilePx) {
  const coords = readEntityCoords(entity, tilePx);
  if (!coords) return false;
  const snapped = snapVehicleToRoadLane(coords.wx, coords.wy, bp, field);
  if (!snapped.moved) return false;
  writeEntityCoords(entity, coords.mode, snapped.x, snapped.y, tilePx);
  return true;
}

function isCarModeEntity(ent) {
  return Boolean(ent && typeof ent === 'object' && (ent.mode === 'car' || ent.inCar === true));
}

function projectEntityCoords(entity, field, tilePx, radius = 0.09) {
  const coords = readEntityCoords(entity, tilePx);
  if (!coords) return false;
  if (field.isPositionValid(coords.wx, coords.wy, radius)) return false;

  const fixed = field.findNearestWalkable(coords.wx, coords.wy, radius);
  if (!fixed.moved) return false;
  writeEntityCoords(entity, coords.mode, fixed.x, fixed.y, tilePx);
  return true;
}

/**
 * Migrate a legacy save state into the Stage 2 Organic Spline World.
 * Safely projects player, rivals, wild Pokémon, and persisted vehicles onto valid
 * sidewalks/entrances or road lanes, and rewrites legacy `bleriot` name references.
 *
 * @returns {{ state: object, relocatedCount: number, renamedCount: number, details: object }}
 */
export function migrateSaveToSplineWorld(
  state,
  spatialField = null,
  blueprint = null
) {
  if (!state || typeof state !== 'object') {
    return {
      state,
      relocatedCount: 0,
      renamedCount: 0,
      details: { player: false, rivals: 0, wildPokemon: 0, npcs: 0, vehicles: 0 },
    };
  }

  const bp = blueprint || getWorldBlueprint();
  const field = spatialField || getSpatialField(bp);
  const tilePx = bp.tilePx2D || 140;

  let relocatedCount = 0;
  let renamedCount = 0;
  const details = { player: false, rivals: 0, wildPokemon: 0, npcs: 0, vehicles: 0 };

  // 1) Player position (snap to valid road lane if in car mode, else nearest walkable)
  const migrateEntityVehicleIds = (ent) => {
    if (!ent || typeof ent !== 'object') return 0;
    let fixed = 0;
    if (ent.vehicleId !== undefined && ent.vehicleId !== null) {
      const next = resolveValidVehicleId(ent.vehicleId, 'foot');
      if (next !== ent.vehicleId) {
        ent.vehicleId = next;
        fixed++;
      }
    }
    if (ent.hijackedVehicleId) {
      const next = resolveValidVehicleId(ent.hijackedVehicleId, null);
      if (next !== ent.hijackedVehicleId) {
        ent.hijackedVehicleId = next === 'foot' ? null : next;
        fixed++;
      }
    }
    if (Array.isArray(ent.ownedVehicles)) {
      const dedup = [];
      const seen = new Set();
      for (const vid of ent.ownedVehicles) {
        const next = resolveValidVehicleId(vid, null);
        if (next && next !== 'foot' && !seen.has(next)) {
          seen.add(next);
          dedup.push(next);
        }
        if (next !== vid) fixed++;
      }
      ent.ownedVehicles = dedup;
    }
    return fixed;
  };

  const migrateStockArray = (arr) => {
    if (!Array.isArray(arr)) return null;
    const seen = new Set();
    const out = [];
    for (const rawId of arr) {
      const next = resolveValidVehicleId(rawId, null);
      if (next && next !== 'foot' && !seen.has(next)) {
        seen.add(next);
        out.push(next);
      }
    }
    return out.length > 0 ? out : VEHICLE_ORDER.slice();
  };

  if (state.player) {
    const moved = isCarModeEntity(state.player)
      ? projectVehicleCoords(state.player, bp, field, tilePx)
      : projectEntityCoords(state.player, field, tilePx, 0.09);
    if (moved) {
      details.player = true;
      relocatedCount++;
    }
    details.vehicles += migrateEntityVehicleIds(state.player);
    if (state.player.currentBuildingId === 'bleriot' && typeof state.player.currentBuildingName === 'string') {
      const r = rewriteBleriotText(state.player.currentBuildingName);
      if (r.changed) {
        state.player.currentBuildingName = r.text;
        renamedCount++;
      }
    }
  }
  if (Array.isArray(state.players)) {
    for (const pl of state.players) {
      const moved = isCarModeEntity(pl)
        ? projectVehicleCoords(pl, bp, field, tilePx)
        : projectEntityCoords(pl, field, tilePx, 0.09);
      if (moved) {
        details.player = true;
        relocatedCount++;
      }
      details.vehicles += migrateEntityVehicleIds(pl);
    }
  }
  if (Array.isArray(state.dealershipBuyStock)) {
    state.dealershipBuyStock = migrateStockArray(state.dealershipBuyStock);
  }
  if (Array.isArray(state.dealershipStealStock)) {
    state.dealershipStealStock = migrateStockArray(state.dealershipStealStock);
  }

  // 1b) Persisted vehicle entities (`vehicle`, `parkedCar`, `playerCar`, `vehicles`)
  const singleVehicles = [
    state.vehicle,
    state.parkedCar,
    state.playerCar,
    state.world?.vehicle,
    state.world?.parkedCar,
    state.world?.playerCar,
  ];
  for (const veh of singleVehicles) {
    if (veh && projectVehicleCoords(veh, bp, field, tilePx)) {
      details.vehicles++;
      relocatedCount++;
    }
  }
  const vehicleLists = [state.vehicles, state.world?.vehicles];
  for (const list of vehicleLists) {
    if (!Array.isArray(list)) continue;
    for (const veh of list) {
      if (veh && projectVehicleCoords(veh, bp, field, tilePx)) {
        details.vehicles++;
        relocatedCount++;
      }
    }
  }

  // 2) Rivals
  const rivalLists = [state.rivals, state.world?.rivals, state.npcs];
  for (const list of rivalLists) {
    if (!Array.isArray(list)) continue;
    for (const ent of list) {
      if (projectEntityCoords(ent, field, tilePx, 0.09)) {
        if (list === state.npcs) details.npcs++;
        else details.rivals++;
        relocatedCount++;
      }
    }
  }

  // 3) Wild Pokémon
  const pokeLists = [
    state.wildPokemon,
    state.pokemon?.wild,
    state.world?.wildPokemon,
    state.overworldPokemon,
  ];
  for (const list of pokeLists) {
    if (!Array.isArray(list)) continue;
    for (const p of list) {
      if (projectEntityCoords(p, field, tilePx, 0.08)) {
        details.wildPokemon++;
        relocatedCount++;
      }
    }
  }

  // 4) Building metadata / logs / GPS targets referencing legacy bleriot name
  if (Array.isArray(state.buildings)) {
    for (const b of state.buildings) {
      if (b?.id === 'bleriot') {
        if (b.name !== BLERIOT_NEW_NAME) {
          b.name = BLERIOT_NEW_NAME;
          renamedCount++;
        }
        if (b.shortName !== BLERIOT_NEW_NAME) {
          b.shortName = BLERIOT_NEW_NAME;
          renamedCount++;
        }
        if (b.shortLabel !== BLERIOT_NEW_NAME) {
          b.shortLabel = BLERIOT_NEW_NAME;
          renamedCount++;
        }
      }
    }
  }

  if (state.gpsTarget && typeof state.gpsTarget === 'object') {
    if (state.gpsTarget.id === 'bleriot' && state.gpsTarget.name !== BLERIOT_NEW_NAME) {
      state.gpsTarget.name = BLERIOT_NEW_NAME;
      renamedCount++;
    }
  }

  if (Array.isArray(state.log)) {
    for (let i = 0; i < state.log.length; i++) {
      const entry = state.log[i];
      if (typeof entry === 'string') {
        const r = rewriteBleriotText(entry);
        if (r.changed) {
          state.log[i] = r.text;
          renamedCount++;
        }
      } else if (entry && typeof entry === 'object' && typeof entry.text === 'string') {
        const r = rewriteBleriotText(entry.text);
        if (r.changed) {
          entry.text = r.text;
          renamedCount++;
        }
      }
    }
  }

  state.worldSchemaVersion = bp.version || '3.5.0-spline-world';

  return { state, relocatedCount, renamedCount, details };
}
