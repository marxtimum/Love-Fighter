// Project Love Fighter v3.5.0 — Unified Stage 2 Organic Spline World Facade (`window._plfWorld`)
// Single entry point connecting `legacyGame.js`, `2D-Klassik`, `3D Palworld Overworld`,
// `Spline Traffic / Pedestrians`, `OBB Slide Collision`, and `Companion & Wild Pokémon`.

import {
  WORLD_BLUEPRINT,
  WORLD_UNITS_W,
  WORLD_UNITS_H,
  TILE_SIZE_3D,
  TILE_PX_2D,
  BLUEPRINT_VERSION,
  getWorldBlueprint,
  getSpecialBuildingById,
  getLandmarkById,
  validateBlueprintClearance,
} from './schema/worldBlueprint.js';
import {
  getGroundElevation,
  getTerrainBaseElevation,
  getSurfaceNormal,
  HILL_ZONES,
} from './schema/heightField.js';
import { migrateSaveToSplineWorld, BLERIOT_NEW_NAME } from './schema/saveMigration.js';
import { getRoadGraph, findSplineGpsRoute, getRoadGraphConnectivity } from './spline/roadGraph.js';
import { getSpatialField } from './spline/spatialField.js';
import { createSplineTrafficController } from './simulation/splineTraffic.js';
import { createSplinePedestrianController } from './simulation/splinePedestrians.js';
import { pickPokemonHabitatSpawn, stepCompanionFollower } from './simulation/companionAndWildPokes.js';
import {
  renderVectorWorldStaticBuffer,
  drawVectorGpsRoute2D,
  drawVectorSBahn2D,
  drawCompanionPokemon2D,
} from './render2d/vectorWorld2D.js';

let _worldSingleton = null;

export function getPlfWorld() {
  if (_worldSingleton) return _worldSingleton;

  const blueprint = getWorldBlueprint();
  const roadGraph = getRoadGraph(blueprint);
  const spatialField = getSpatialField(blueprint);
  const trafficCtrl = createSplineTrafficController(blueprint, roadGraph);
  const pedCtrl = createSplinePedestrianController(blueprint, roadGraph);
  const companionState = { trail: [], active: false, pokeId: null, wx: 8.4, wy: 6.2, heading: 0, speed: 0, hopPhase: 0 };

  let _cachedGpsKey = '';
  let _cachedGpsRoute = null;

  function getCachedGpsRoute(fromWx, fromWy, targetBuildingId) {
    if (!targetBuildingId) {
      _cachedGpsKey = '';
      _cachedGpsRoute = null;
      return null;
    }
    const target = getSpecialBuildingById(targetBuildingId);
    if (!target) return null;
    const key = `${targetBuildingId}_${Math.round(fromWx * 2)}_${Math.round(fromWy * 2)}`;
    if (key === _cachedGpsKey && _cachedGpsRoute) return _cachedGpsRoute;
    _cachedGpsKey = key;
    _cachedGpsRoute = findSplineGpsRoute(fromWx, fromWy, target, roadGraph);
    return _cachedGpsRoute;
  }

  _worldSingleton = {
    version: BLUEPRINT_VERSION,
    BLERIOT_NEW_NAME,
    WORLD_UNITS_W,
    WORLD_UNITS_H,
    TILE_SIZE_3D,
    TILE_PX_2D,
    HILL_ZONES,
    blueprint,
    roadGraph,
    spatialField,
    trafficCtrl,
    pedCtrl,
    companionState,
    getGroundElevation: (wx, wy) => getGroundElevation(wx, wy, blueprint),
    getTerrainBaseElevation: (wx, wy) => getTerrainBaseElevation(wx, wy, blueprint),
    getSurfaceNormal: (wx, wy) => getSurfaceNormal(wx, wy, blueprint),
    getBarrierStats: () => (typeof spatialField.getBarrierStats === 'function' ? spatialField.getBarrierStats() : null),
    getSpecialBuildingById,
    getLandmarkById,
    findSplineGpsRoute: (fx, fy, target) => findSplineGpsRoute(fx, fy, target, roadGraph),
    getCachedGpsRoute,
    validateBlueprintClearance: () => validateBlueprintClearance(blueprint),
    getRoadGraphConnectivity: () => getRoadGraphConnectivity(roadGraph),
    isPositionValid: (wx, wy, radius = 0.085, opts = {}) => spatialField.isPositionValid(wx, wy, radius, opts),
    resolveMovementWithSlide: (wx, wy, dx, dy, radius = 0.085, opts = {}) =>
      spatialField.resolveMovementWithSlide(wx, wy, dx, dy, radius, opts),
    findNearestWalkable: (wx, wy, radius = 0.085, opts = {}) => spatialField.findNearestWalkable(wx, wy, radius, opts),
    getOverlapReport: () => spatialField.getOverlapReport(),
    isOnRoad: (wx, wy) => spatialField.isOnRoad(wx, wy),
    isOnBridge: (wx, wy) => spatialField.isOnBridge(wx, wy),
    isWater: (wx, wy) => spatialField.isWaterExact(wx, wy),
    getRegionAt: (wx, wy) => spatialField.getRegionAt(wx, wy),
    getBiomeAt: (wx, wy) => spatialField.getBiomeAt(wx, wy),
    getTileCharCompat: (tx, ty) => spatialField.getTileCharCompat(tx, ty),
    migrateSaveToSplineWorld: (state) => migrateSaveToSplineWorld(state, spatialField, blueprint),
    pickPokemonHabitatSpawn: (optsOrExisting = []) => {
      const existing = Array.isArray(optsOrExisting) ? optsOrExisting : optsOrExisting?.existingSpawns || [];
      return pickPokemonHabitatSpawn(blueprint, existing, spatialField);
    },
    stepCompanionFollower: (player, dt, tSec) => stepCompanionFollower(companionState, player, dt, tSec),
    renderVectorWorldStaticBuffer: (staticCanvas, opts = {}) =>
      renderVectorWorldStaticBuffer(staticCanvas, blueprint, opts),
    drawVectorGpsRoute2D: (ctx, routePoints, tSec, tilePx = TILE_PX_2D) =>
      drawVectorGpsRoute2D(ctx, routePoints, tSec, tilePx),
    drawVectorSBahn2D: (ctx, tSec, tilePx = TILE_PX_2D) =>
      drawVectorSBahn2D(ctx, blueprint, tSec, tilePx),
    drawCompanionPokemon2D: (ctx, state, tSec, tilePx = TILE_PX_2D) =>
      drawCompanionPokemon2D(ctx, state, companionState, tSec, tilePx),
  };

  if (typeof window !== 'undefined') {
    window._plfWorld = _worldSingleton;
  }
  return _worldSingleton;
}

if (typeof window !== 'undefined') {
  getPlfWorld();
}

export {
  WORLD_BLUEPRINT,
  getWorldBlueprint,
  getSpecialBuildingById,
  getLandmarkById,
  getRoadGraph,
  findSplineGpsRoute,
  getSpatialField,
  getGroundElevation,
  getTerrainBaseElevation,
  HILL_ZONES,
  migrateSaveToSplineWorld,
  pickPokemonHabitatSpawn,
  stepCompanionFollower,
  renderVectorWorldStaticBuffer,
  drawVectorGpsRoute2D,
  drawVectorSBahn2D,
  drawCompanionPokemon2D,
  BLERIOT_NEW_NAME,
};
