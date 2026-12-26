// Project Love Fighter v3.5.0 — Stage 2 Organic Spline World & Palworld 3D Deterministic Patch Script
// Applied automatically during `npm run build` right after `apply_v3_3_patches.mjs`:
//  1. Imports `getPlfWorld` from `./world/index.js` so `window._plfWorld` boots immediately.
//  2. Renames `bleriot` everywhere to `Bleriotstr. 45 (Kuschelheim)` and syncs all 41 `ee` building
//     coordinates (`wx, wy, doorX, doorY, tileX, tileY`) with `WORLD_BLUEPRINT`.
//  3. Replaces legacy grid collision (`ad`, `re`, `tryMoveWithSlide`) with exact OBB + circle
//     tangential-slide collision (`spatialField.isPositionValid` / `resolveMovementWithSlide`) while
//     keeping all 41 `(doorX, doorY)` entrances & 2 `[U]` subway portals open & walkable.
//  4. Guards `stepPlayerMovement` heading updates with `!window._plf3D?.isBackingUp?.()` AND avoids
//     overwriting exact 10° chase3d heading turns when stationary.
//  5. Updates `findNearbyBuilding` to measure distance to `(b.doorX, b.doorY)`.
//  6. Routes `renderStaticWorldBuffer` -> `vectorWorld2D.renderVectorWorldStaticBuffer`,
//     `drawLiveWorldAmbience` S-Bahn -> `drawVectorSBahn2D`, `drawGpsRouteRibbon` -> `drawVectorGpsRoute2D`,
//     and draws the live Companion Pokémon in `2D-Klassik` via `drawCompanionPokemon2D`.
//  7. Routes `stepTraffic` & `stepPedestrians` through Stage 2 spline traffic/pedestrian controllers.
//  8. Bumps title badge to VERSION 3.5.0 (STAGE 2 SPLINE WORLD & PALWORLD 3D).

import fs from 'node:fs';
import path from 'node:path';

const targetPath = path.resolve('src/legacyGame.js');
let src = fs.readFileSync(targetPath, 'utf8');
const applied = [];

function replaceExact(name, search, replacement) {
  if (src.includes(search)) {
    src = src.replace(search, replacement);
    applied.push(name);
    return true;
  }
  if (replacement && src.includes(replacement)) {
    applied.push(`${name} (already applied)`);
    return true;
  }
  throw new Error(`[apply_v3_5_patches] FAILED to find anchor for "${name}"`);
}

function replaceAllExact(name, search, replacement) {
  if (src.includes(search)) {
    src = src.split(search).join(replacement);
    applied.push(name);
    return true;
  }
  if (replacement && src.includes(replacement)) {
    applied.push(`${name} (already applied)`);
    return true;
  }
  throw new Error(`[apply_v3_5_patches] FAILED to find anchor for "${name}"`);
}

// 1. Import Stage 2 spline world facade & sync `ee` building positions + rename `bleriot`
replaceExact(
  'import Stage 2 world facade',
  `import { createOverworld3DController, openV3ModelShowcaseModal } from './world/overworld3D.js';`,
  `import { createOverworld3DController, openV3ModelShowcaseModal } from './world/overworld3D.js';
import { getPlfWorld, BLERIOT_NEW_NAME } from './world/index.js';
const _plfV35World = getPlfWorld();`
);

replaceExact(
  'rename bleriot in ee definition',
  `      id: \`bleriot\`,
      name: \`Rooftop-Balkon & Date-Lounge Bleriotstraße\`,
      shortLabel: \`Bleriot Rooftop\`,`,
  `      id: \`bleriot\`,
      name: \`Bleriotstr. 45 (Kuschelheim)\`,
      shortLabel: \`Bleriotstr. 45 (Kuschelheim)\`,`
);

replaceExact(
  'rename bleriot pill badge',
  `t.id === \`bleriot\` ? \`Bleriot Rooftop\``,
  `t.id === \`bleriot\` ? \`Bleriotstr. 45 (Kuschelheim)\``
);

// Sync `ee` coordinates inside `createOverworld3D` startup / top of `ensurePlayerSynced`
replaceExact(
  'inject ee blueprint sync helper',
  `function _plfResolveBrawlVenue(buildingId = '', title = '')`,
  `function _plfSyncLegacyBuildingsWithBlueprint() {
  if (typeof window === 'undefined' || !window._plfWorld?.blueprint?.specialBuildings) return;
  const map = new Map(window._plfWorld.blueprint.specialBuildings.map((b) => [b.id, b]));
  if (Array.isArray(ee)) {
    for (const b of ee) {
      const bp = map.get(b.id);
      if (!bp) continue;
      b.wx = bp.wx;
      b.wy = bp.wy;
      b.yaw = bp.yaw;
      b.doorX = bp.doorX;
      b.doorY = bp.doorY;
      b.doorYaw = bp.doorYaw;
      b.tileX = bp.tileX;
      b.tileY = bp.tileY;
      b.footprintW = bp.footprintW;
      b.footprintD = bp.footprintD;
      b.entranceRadius = bp.entranceRadius || 1.65;
      if (b.id === 'bleriot') {
        b.name = BLERIOT_NEW_NAME;
        b.shortName = BLERIOT_NEW_NAME;
        b.shortLabel = BLERIOT_NEW_NAME;
      }
    }
  }
}
function _plfResolveBrawlVenue(buildingId = '', title = '')`
);

// 2. Replace legacy grid walkability (`ad`) with Stage 2 exact OBB + circle collision!
replaceExact(
  'hook ad() collision to spatialField',
  `function ad(e, t) {
  if (e < 0.45 || t < 0.45 || e > W - 0.45 || t > U - 0.45) return !1;`,
  `function ad(e, t) {
  if (typeof window !== 'undefined' && window._plfWorld?.isPositionValid) {
    return window._plfWorld.isPositionValid(e, t, 0.085);
  }
  if (e < 0.45 || t < 0.45 || e > W - 0.45 || t > U - 0.45) return !1;`
);

// 3. Replace legacy road check (`re`) to match Stage 2 spline roads + bridges!
replaceExact(
  'hook re() road check to spatialField',
  `function re(e, t) {
  if (!Number.isFinite(e) || !Number.isFinite(t)) return !1;`,
  `function re(e, t) {
  if (!Number.isFinite(e) || !Number.isFinite(t)) return !1;
  if (typeof window !== 'undefined' && window._plfWorld?.isOnRoad) {
    return window._plfWorld.isOnRoad(e, t) || window._plfWorld.isOnBridge(e, t);
  }`
);

// 4. Replace `tryMoveWithSlide` with Stage 2 analytical OBB tangential slide solver!
replaceExact(
  'hook tryMoveWithSlide to spatialField OBB slide',
  `    tryMoveWithSlide(e, t, n, r, i, a) {
      let o = (e) => Math.max(0.65, Math.min(W - 0.65, e)),`,
  `    tryMoveWithSlide(e, t, n, r, i, a) {
      if (typeof window !== 'undefined' && window._plfWorld?.resolveMovementWithSlide) {
        const rad = sd(a ? this.getEffectiveVehicleId(a) : 'foot');
        const res = window._plfWorld.resolveMovementWithSlide(e, t, n, r, rad);
        return { wx: res.x, wy: res.y };
      }
      let o = (e) => Math.max(0.65, Math.min(W - 0.65, e)),`
);

// 5. Preserve exact heading when reversing in `chase3d` (`isBackingUp()`) AND skip overwriting heading during pure Left/Right 10° turns!
replaceExact(
  'preserve heading on chase3d foot reverse',
  `          let t = Math.atan2(this.velY, this.velX);
          n.heading = $u(n.heading ?? 0, t, 1 - Math.exp(-12.5 * e));`,
  `          if (!(typeof window !== 'undefined' && window._plf3D?.isBackingUp?.())) {
            let t = Math.atan2(this.velY, this.velX);
            n.heading = $u(n.heading ?? 0, t, 1 - Math.exp(-12.5 * e));
          }`
);

replaceExact(
  'preserve heading on chase3d bike reverse',
  `          let t = Math.atan2(this.velY, this.velX);
          n.heading = $u(n.heading ?? 0, t, 1 - Math.exp(-11.8 * e));`,
  `          if (!(typeof window !== 'undefined' && window._plf3D?.isBackingUp?.())) {
            let t = Math.atan2(this.velY, this.velX);
            n.heading = $u(n.heading ?? 0, t, 1 - Math.exp(-11.8 * e));
          }`
);

replaceExact(
  'preserve heading on chase3d kart reverse',
  `          let t = Math.atan2(this.velY, this.velX);
          n.heading = $u(n.heading ?? 0, t, 1 - Math.exp(-13.8 * e));`,
  `          if (!(typeof window !== 'undefined' && window._plf3D?.isBackingUp?.())) {
            let t = Math.atan2(this.velY, this.velX);
            n.heading = $u(n.heading ?? 0, t, 1 - Math.exp(-13.8 * e));
          }`
);

replaceExact(
  'preserve heading on chase3d car reverse',
  `          n.heading = $u(n.heading ?? 0, i, 1 - Math.exp(-s * e));`,
  `          if (!(typeof window !== 'undefined' && window._plf3D?.isBackingUp?.())) {
            n.heading = $u(n.heading ?? 0, i, 1 - Math.exp(-s * e));
          }`
);

replaceExact(
  'preserve heading on chase3d post-slide reverse',
  `        let t = Math.atan2(x, b);
        n.heading = $u(n.heading ?? 0, t, 1 - Math.exp(-10 * e));`,
  `        if (!(typeof window !== 'undefined' && window._plf3D?.isBackingUp?.())) {
          let t = Math.atan2(x, b);
          n.heading = $u(n.heading ?? 0, t, 1 - Math.exp(-10 * e));
        }`
);

// 6. Update `findNearbyBuilding` to check entrance `(doorX, doorY)` distance cleanly!
replaceExact(
  'hook findNearbyBuilding to blueprint doorX/doorY',
  `    findNearbyBuilding(e, t = 1.45) {
      let n = e.wx ?? e.x + 0.5,
        r = e.wy ?? e.y + 0.5,
        i,
        a = t;
      for (let e = 0; e < ee.length; e++) {
        let t = ee[e],
          o = Math.hypot(n - (t.tileX + 0.5), r - (t.tileY + 0.5));
        o <= a && ((a = o), (i = t));
      }
      return i;
    }`,
  `    findNearbyBuilding(e, t = 1.65) {
      _plfSyncLegacyBuildingsWithBlueprint();
      let n = e.wx ?? e.x + 0.5,
        r = e.wy ?? e.y + 0.5,
        i,
        a = Math.max(t, 1.55);
      for (let e = 0; e < ee.length; e++) {
        let b = ee[e],
          bx = Number.isFinite(b.doorX) ? b.doorX : b.tileX + 0.5,
          by = Number.isFinite(b.doorY) ? b.doorY : b.tileY + 0.5,
          o = Math.hypot(n - bx, r - by);
        o <= a && ((a = o), (i = b));
      }
      return i;
    }`
);

// 7. Route `renderStaticWorldBuffer` to `vectorWorld2D.renderVectorWorldStaticBuffer`!
replaceExact(
  'hook renderStaticWorldBuffer to Stage 2 vector 2D renderer',
  `    renderStaticWorldBuffer() {
      let e = this.staticWorldCtx;
      ((this.placedSmokeEmbers = []), e.clearRect(0, 0, ud, dd), (e.fillStyle = \`#529e49\`), e.fillRect(0, 0, ud, dd));`,
  `    renderStaticWorldBuffer() {
      _plfSyncLegacyBuildingsWithBlueprint();
      if (typeof window !== 'undefined' && window._plfWorld?.renderVectorWorldStaticBuffer) {
        this.placedSmokeEmbers = [];
        const _mips = window._plfWorld.renderVectorWorldStaticBuffer(this.staticWorldCanvas, { tilePx: 140 });
        this.staticWorldHalfCanvas = _mips?.halfCanvas || this.staticWorldCanvas;
        this.staticWorldQuarterCanvas = _mips?.quarterCanvas || this.staticWorldHalfCanvas;
        this._pillWidthCache = new Map();
        return;
      }
      let e = this.staticWorldCtx;
      ((this.placedSmokeEmbers = []), e.clearRect(0, 0, ud, dd), (e.fillStyle = \`#529e49\`), e.fillRect(0, 0, ud, dd));`
);

// 8. Route `drawGpsRouteRibbon` to Stage 2 glowing curved cyan spline GPS ribbon!
replaceExact(
  'hook drawGpsRouteRibbon to vectorWorld2D spline GPS',
  `    drawGpsRouteRibbon(e, t, n) {
      if (!this.gpsEnabled || !this.gpsTargetId) return;`,
  `    drawGpsRouteRibbon(e, t, n) {
      if (!this.gpsEnabled || !this.gpsTargetId) return;
      if (typeof window !== 'undefined' && window._plfWorld?.getCachedGpsRoute && window._plfWorld?.drawVectorGpsRoute2D) {
        const _p = t.players[t.activePlayerIndex];
        const _rt = _p ? window._plfWorld.getCachedGpsRoute(_p.wx ?? _p.x + 0.5, _p.wy ?? _p.y + 0.5, this.gpsTargetId) : null;
        if (_rt?.points?.length > 1) {
          window._plfWorld.drawVectorGpsRoute2D(e, _rt.points, n, 140);
          return;
        }
      }`
);

// 9. Route `drawLiveWorldAmbience` to curved Munich S-Bahn train (`drawVectorSBahn2D`)!
replaceExact(
  'hook drawLiveWorldAmbience to curved vector S-Bahn',
  `    drawLiveWorldAmbience(e, t) {
      e.save();`,
  `    drawLiveWorldAmbience(e, t) {
      if (typeof window !== 'undefined' && window._plfWorld?.drawVectorSBahn2D) {
        window._plfWorld.drawVectorSBahn2D(e, t, 140);
        return;
      }
      e.save();`
);

// 10. Draw active Companion Pokémon in `2D-Klassik` inside `drawPlayerTokens`!
replaceExact(
  'draw live companion pokemon in 2D-Klassik',
  `    drawPlayerTokens(e, t, n) {
      let r = t.activePlayerIndex === 0 ? [1, 0] : [0, 1],`,
  `    drawPlayerTokens(e, t, n) {
      if (typeof window !== 'undefined' && window._plfWorld?.stepCompanionFollower && window._plfWorld?.drawCompanionPokemon2D) {
        const _ap = t.players[t.activePlayerIndex];
        if (_ap) {
          window._plfWorld.stepCompanionFollower(_ap, 1 / 60, n);
          window._plfWorld.drawCompanionPokemon2D(e, t, n, 140);
        }
      }
      let r = t.activePlayerIndex === 0 ? [1, 0] : [0, 1],`
);

// 11. Route `stepTraffic` & `stepPedestrians` to Stage 2 spline controllers!
replaceExact(
  'hook stepTraffic to splineTraffic controller',
  `    stepTraffic(e, t, n) {
      let r = n.wx ?? n.x + 0.5,
        i = n.wy ?? n.y + 0.5;`,
  `    stepTraffic(e, t, n) {
      let r = n.wx ?? n.x + 0.5,
        i = n.wy ?? n.y + 0.5;
      if (typeof window !== 'undefined' && window._plfWorld?.trafficCtrl) {
        if (!this._v35TrafficReady) {
          this._v35TrafficReady = true;
          const _initCars = window._plfWorld.trafficCtrl.init(14);
          if (Array.isArray(_initCars) && _initCars.length > 0) this.traffic = _initCars;
        }
        window._plfWorld.trafficCtrl.step(e, r, i, this.playerSpeed || 0, this.traffic);
        return;
      }`
);

replaceExact(
  'hook stepPedestrians to splinePedestrians controller',
  `    stepPedestrians(e, t, n) {
      let r = n.wx ?? n.x + 0.5,
        i = n.wy ?? n.y + 0.5,
        a = this.getEffectiveVehicleId(n) !== \`foot\`;`,
  `    stepPedestrians(e, t, n) {
      let r = n.wx ?? n.x + 0.5,
        i = n.wy ?? n.y + 0.5,
        a = this.getEffectiveVehicleId(n) !== \`foot\`;
      if (typeof window !== 'undefined' && window._plfWorld?.pedCtrl?.stepPedestrians) {
        window._plfWorld.pedCtrl.stepPedestrians(e, this.pedestrians, r, i, a, this.playerSpeed || 0);
        return;
      }`
);

// 12. Ensure `bleriot` rename in title/UI + bump version badge & welcome toast to 3.5.0
replaceAllExact(
  'bump version badge to 3.5.0',
  `VERSION 3.3.0 (PALWORLD 3D EDITION)`,
  `VERSION 3.5.0 (SPLINE WORLD & PALWORLD 3D)`
);
replaceExact(
  'bump welcome toast to v3.5',
  `💘 PROJECT LOVE FIGHTER (v3.3): Ziel sind`,
  `💘 PROJECT LOVE FIGHTER (v3.5): Ziel sind`
);

// 13. Hook `td(e, t)` road check to Stage 2 spline roads + bridges (used by stepRivals & AI)
replaceExact(
  'hook td() road check to spatialField',
  `function td(e, t) {
  if (e <= 0 || t <= 0 || e >= W - 1 || t >= U - 1) return !1;`,
  `function td(e, t) {
  if (typeof window !== 'undefined' && window._plfWorld?.isOnRoad) {
    return window._plfWorld.isOnRoad(e + 0.5, t + 0.5) || window._plfWorld.isOnBridge(e + 0.5, t + 0.5);
  }
  if (e <= 0 || t <= 0 || e >= W - 1 || t >= U - 1) return !1;`
);

// 14. Hook `stepRivals` to advance patrolling rivals smoothly on Stage 2 spline sidewalks
replaceExact(
  'hook stepRivals to splinePedestrians controller',
  `    stepRivals(e, t, n, r) {
      if (!t.rivals || t.rivals.length === 0) return;
      let i = n.wx ?? n.x + 0.5,
        a = n.wy ?? n.y + 0.5;`,
  `    stepRivals(e, t, n, r) {
      if (!t.rivals || t.rivals.length === 0) return;
      let i = n.wx ?? n.x + 0.5,
        a = n.wy ?? n.y + 0.5;
      if (typeof window !== 'undefined' && window._plfWorld?.pedCtrl?.stepRivals) {
        window._plfWorld.pedCtrl.stepRivals(e, t.rivals, this.rivalMeta, i, a);
        for (let _o = 0; _o < t.rivals.length; _o++) {
          const _s = t.rivals[_o];
          if (_s && typeof _s.wx === 'number' && typeof _s.wy === 'number') {
            _s.x = Math.max(0, Math.min(W - 1, Math.floor(_s.wx)));
            _s.y = Math.max(0, Math.min(U - 1, Math.floor(_s.wy)));
          }
        }
        return;
      }`
);

// 15. One-time save migration to spline world inside `ensurePlayerSynced` + relax snap distance
replaceExact(
  'hook ensurePlayerSynced with spline save migration',
  `    ensurePlayerSynced(e) {
      (this.initializeWorldEntities(), (e.worldMarks ??= []), (e.cityKarma ??= 20), ensureStreetGangsInState(e));
      for (let t = 0; t < e.players.length; t++) {
        let n = e.players[t];
        ((n.wx === void 0 || n.wy === void 0 || Math.hypot(n.wx - 0.5 - n.x, n.wy - 0.5 - n.y) > 1.6) &&`,
  `    ensurePlayerSynced(e) {
      _plfSyncLegacyBuildingsWithBlueprint();
      (this.initializeWorldEntities(), (e.worldMarks ??= []), (e.cityKarma ??= 20), ensureStreetGangsInState(e));
      if (!e._v35SplineMigrated && typeof window !== 'undefined' && window._plfWorld?.migrateSaveToSplineWorld) {
        e._v35SplineMigrated = true;
        window._plfWorld.migrateSaveToSplineWorld(e);
        for (const _p of e.players || []) {
          if (Number.isFinite(_p.wx)) _p.x = Math.max(0, Math.min(W - 1, Math.floor(_p.wx)));
          if (Number.isFinite(_p.wy)) _p.y = Math.max(0, Math.min(U - 1, Math.floor(_p.wy)));
        }
      }
      for (let t = 0; t < e.players.length; t++) {
        let n = e.players[t];
        ((n.wx === void 0 || n.wy === void 0 || !Number.isFinite(n.wx) || !Number.isFinite(n.wy)) &&`
);

// Call `_plfSyncLegacyBuildingsWithBlueprint()` inside `drawCrispScreenBuildingPills`
replaceExact(
  'sync ee inside drawCrispScreenBuildingPills',
  `    drawCrispScreenBuildingPills(e, t, n) {
      let r = t.players[t.activePlayerIndex],`,
  `    drawCrispScreenBuildingPills(e, t, n) {
      _plfSyncLegacyBuildingsWithBlueprint();
      let r = t.players[t.activePlayerIndex],`
);

replaceExact(
  'center 2D building pills on continuous blueprint coords',
  `        let n = (t.tileX + 0.5) * 140,
          r = (t.tileY + 0.92) * 140,`,
  `        let n = (t.wx ?? t.tileX + 0.5) * 140,
          r = ((t.wy ?? t.tileY + 0.5) + Math.max(0.42, (t.footprintD ?? 0.84) * 0.56)) * 140,`
);

// Run save migration safely in `_plfWorld` whenever a player enters the overworld (`ensurePlayerSynced`)
replaceExact(
  'run save migration safely on ensurePlayerSynced',
  `this.ensurePlayerSynced(e);`,
  `_plfSyncLegacyBuildingsWithBlueprint(); this.ensurePlayerSynced(e);`
);

fs.writeFileSync(targetPath, src, 'utf8');
console.log(`[apply_v3_5_patches] SUCCESS (${applied.length} patches):`);
for (const a of applied) console.log(`  ✓ ${a}`);
