// Project Love Fighter v3.5.0 – Save Migration to Organic Spline World
// Projects any invalid player/rival/wild-pokemon positions onto the nearest valid
// sidewalk/entrance and updates legacy Bleriot building name references.

import { getWorldBlueprint } from './worldBlueprint.js';
import { getSpatialField } from '../spline/spatialField.js';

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

function projectEntityCoords(entity, field, tilePx, radius = 0.09) {
  if (!entity || typeof entity !== 'object') return false;

  // Detect coordinate storage format: world units (wx/wy or x/y) vs legacy pixel (px/py)
  let wx = null;
  let wy = null;
  let mode = null;

  if (Number.isFinite(entity.wx) && Number.isFinite(entity.wy)) {
    wx = entity.wx;
    wy = entity.wy;
    mode = 'wx';
  } else if (Number.isFinite(entity.x) && Number.isFinite(entity.y)) {
    if (entity.x > 60 || entity.y > 60) {
      wx = entity.x / tilePx;
      wy = entity.y / tilePx;
      mode = 'px_xy';
    } else {
      wx = entity.x;
      wy = entity.y;
      mode = 'xy';
    }
  } else if (Number.isFinite(entity.px) && Number.isFinite(entity.py)) {
    wx = entity.px / tilePx;
    wy = entity.py / tilePx;
    mode = 'px';
  } else {
    return false;
  }

  if (field.isPositionValid(wx, wy, radius)) return false;

  const fixed = field.findNearestWalkable(wx, wy, radius);
  if (!fixed.moved) return false;

  if (mode === 'wx') {
    entity.wx = fixed.x;
    entity.wy = fixed.y;
    if (Number.isFinite(entity.tileX)) entity.tileX = Math.floor(fixed.x);
    if (Number.isFinite(entity.tileY)) entity.tileY = Math.floor(fixed.y);
  } else if (mode === 'xy') {
    entity.x = fixed.x;
    entity.y = fixed.y;
  } else if (mode === 'px_xy') {
    entity.x = Number((fixed.x * tilePx).toFixed(2));
    entity.y = Number((fixed.y * tilePx).toFixed(2));
  } else if (mode === 'px') {
    entity.px = Number((fixed.x * tilePx).toFixed(2));
    entity.py = Number((fixed.y * tilePx).toFixed(2));
  }
  return true;
}

/**
 * Migrate a legacy save state into the Stage 2 Organic Spline World.
 * Safely projects player, rivals, and wild Pokémon out of water/building colliders
 * and rewrites legacy `bleriot` name references.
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
      details: { player: false, rivals: 0, wildPokemon: 0, npcs: 0 },
    };
  }

  const bp = blueprint || getWorldBlueprint();
  const field = spatialField || getSpatialField(bp);
  const tilePx = bp.tilePx2D || 140;

  let relocatedCount = 0;
  let renamedCount = 0;
  const details = { player: false, rivals: 0, wildPokemon: 0, npcs: 0 };

  // 1) Player position
  if (state.player) {
    if (projectEntityCoords(state.player, field, tilePx, 0.09)) {
      details.player = true;
      relocatedCount++;
    }
    if (state.player.currentBuildingId === 'bleriot' && typeof state.player.currentBuildingName === 'string') {
      const r = rewriteBleriotText(state.player.currentBuildingName);
      if (r.changed) {
        state.player.currentBuildingName = r.text;
        renamedCount++;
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
