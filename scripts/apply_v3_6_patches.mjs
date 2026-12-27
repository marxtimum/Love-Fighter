// Project Love Fighter v3.6.0 — Stage A Perfected Layout, 3D Map Zoom/Pan, Door Triggers & Radar Sync
// Applied automatically during `npm run build` right after `apply_v3_5_patches.mjs`:
//  1. Removes `Math.max(t, 1.55)` bug in `findNearbyBuilding` so menus ONLY open right at the doorstep.
//  2. Tightens auto-enter (`0.35` / 3.5 m), hysteresis (`0.62`), `[E]`/HUD (`0.78`), residential (`0.75`),
//     and 2D click-to-enter (`<= 0.85` from `(doorX, doorY)`).
//  3. Moves 2D entrance pulse ring onto exact `(i.doorX, i.doorY)`.
//  4. Delegates `toggleFullMapZoom()` to `window._plf3D.toggleMapView3D()` when 3D mode is active.
//  5. Cleans legacy ghost landmark labels (`xd`) so Allianz Arena no longer floats over Therme Erding.
//  6. Syncs 2D bottom-right mini-radar (`renderStaticRadarBase`) with `this.staticWorldQuarterCanvas`.
//  7. Bumps version badge & welcome toast to `3.6.0` / `(v3.6)`.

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
  throw new Error(`[apply_v3_6_patches] FAILED to find anchor for "${name}"`);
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
  throw new Error(`[apply_v3_6_patches] FAILED to find anchor for "${name}"`);
}

// 1. Remove `Math.max(t, 1.55)` inflation bug in `findNearbyBuilding`
replaceExact(
  'fix findNearbyBuilding Math.max(t, 1.55) bug',
  `    findNearbyBuilding(e, t = 1.65) {
      _plfSyncLegacyBuildingsWithBlueprint();
      let n = e.wx ?? e.x + 0.5,
        r = e.wy ?? e.y + 0.5,
        i,
        a = Math.max(t, 1.55);`,
  `    findNearbyBuilding(e, t = 0.78) {
      _plfSyncLegacyBuildingsWithBlueprint();
      let n = e.wx ?? e.x + 0.5,
        r = e.wy ?? e.y + 0.5,
        i,
        a = t;`
);

// 2. Tighten auto-enter (0.35 = 3.5 m right on the doorstep mat) & hysteresis reset (0.62)
replaceExact(
  'tighten stepPlayerMovement auto-enter to 0.35 and hysteresis to 0.62',
  `      let C = this.findNearbyBuilding(n, 0.72);
      if (C) {
        let e = \`\${n.id}:\${C.id}\`;
        this.lastBuildingZoneKey !== e && S > 5e-4 && ((this.lastBuildingZoneKey = e), i.onEnterBuildingZone?.(C));
      } else this.lastBuildingZoneKey && (this.findNearbyBuilding(n, 1.05) || (this.lastBuildingZoneKey = null));`,
  `      let C = this.findNearbyBuilding(n, 0.35);
      if (C) {
        let e = \`\${n.id}:\${C.id}\`;
        this.lastBuildingZoneKey !== e && S > 5e-4 && ((this.lastBuildingZoneKey = e), i.onEnterBuildingZone?.(C));
      } else this.lastBuildingZoneKey && (this.findNearbyBuilding(n, 0.62) || (this.lastBuildingZoneKey = null));`
);

// 3. Tighten [E]/Enter, triggerPrimaryAction, HUD prompts, pill highlight & residential house triggers
replaceExact(
  'tighten triggerPrimaryAction radius to 0.78',
  `let u = this.findNearbyBuilding(a, 1.35);`,
  `let u = this.findNearbyBuilding(a, 0.78);`
);

replaceAllExact(
  'tighten 1.48 findNearbyBuilding checks to 0.78',
  `cd.findNearbyBuilding(r, 1.48)`,
  `cd.findNearbyBuilding(r, 0.78)`
);

replaceExact(
  'tighten lf() findNearbyBuilding radius to 0.78',
  `let t = cd.findNearbyBuilding(e, 1.55);`,
  `let t = cd.findNearbyBuilding(e, 0.78);`
);

replaceExact(
  'tighten [E] residential house radius to 0.75',
  `let _nearHouse = findNearbyResidentialHouse(_plfGetResidentialHouses(), r, 1.65);`,
  `let _nearHouse = findNearbyResidentialHouse(_plfGetResidentialHouses(), r, 0.75);`
);

replaceExact(
  'tighten cockpit residential house radius to 0.75',
  `_houseCockpit = !m && !_wpCockpit ? findNearbyResidentialHouse(_plfGetResidentialHouses(), e, 1.65) : null,`,
  `_houseCockpit = !m && !_wpCockpit ? findNearbyResidentialHouse(_plfGetResidentialHouses(), e, 0.75) : null,`
);

// 4. Tighten 2D click-to-enter & hover check to use exact (doorX, doorY) <= 0.85
replaceExact(
  'tighten 2D special building click-enter to door <= 0.85',
  `      if (c) {
        if (Math.hypot(u - (c.tileX + 0.5), d - (c.tileY + 0.5)) <= 1.65) {
          this.emitEnterBuilding(c);
          return;
        }
        (this.setGpsTarget(c.id), this.emitTileClick(o, s));
      } else {
        let _clickedHouse = findResidentialHouseAtTile(_plfGetResidentialHouses(), o, s);
        if (_clickedHouse) {
          if (Math.hypot(u - (_clickedHouse.tileX + 0.5), d - (_clickedHouse.tileY + 0.5)) <= 1.75) {`,
  `      if (c) {
        if (Math.hypot(u - (c.doorX ?? c.tileX + 0.5), d - (c.doorY ?? c.tileY + 0.5)) <= 0.85) {
          this.emitEnterBuilding(c);
          return;
        }
        (this.setGpsTarget(c.id), this.emitTileClick(o, s));
      } else {
        let _clickedHouse = findResidentialHouseAtTile(_plfGetResidentialHouses(), o, s);
        if (_clickedHouse) {
          if (Math.hypot(u - (_clickedHouse.doorX ?? _clickedHouse.tileX + 0.5), d - (_clickedHouse.doorY ?? _clickedHouse.tileY + 0.5)) <= 0.85) {`
);

replaceExact(
  'tighten 2D hover canEnter check to door <= 0.85',
  `l = r ? Math.hypot(a - (r.tileX + 0.5), c - (r.tileY + 0.5)) <= 1.65 : !1;`,
  `l = r ? Math.hypot(a - (r.doorX ?? r.tileX + 0.5), c - (r.doorY ?? r.tileY + 0.5)) <= 0.85 : !1;`
);

// 5. Move 2D entrance pulse ring neatly onto exact (i.doorX, i.doorY)
replaceExact(
  'center 2D entrance highlight pulse on exact doorX/doorY',
  `      let a = (i.tileX + 0.5) * 140,
        o = (i.tileY + 0.5) * 140,
        s = 62 + Math.sin(n * 5.5) * 5;`,
  `      let a = (i.doorX ?? i.tileX + 0.5) * 140,
        o = (i.doorY ?? i.tileY + 0.5) * 140,
        s = 36 + Math.sin(n * 5.5) * 4;`
);

// 6. Delegate `toggleFullMapZoom()` to 3D continuous map zoom/pan mode when 3D view is active
replaceExact(
  'delegate toggleFullMapZoom to 3D continuous mapView',
  `    toggleFullMapZoom() {
      return (
        this.clearLocationFocusOnManualZoom(),`,
  `    toggleFullMapZoom() {
      if (typeof window !== 'undefined' && window._plf3D?.toggleMapView3D && window._plf3D.mode !== 'classic2d' && window._plf3D.webglAvailable) {
        this.clearLocationFocusOnManualZoom();
        const active = window._plf3D.toggleMapView3D();
        return active ? '3D-Weltkarte' : 'Straßenansicht';
      }
      return (
        this.clearLocationFocusOnManualZoom(),`
);

// 7. Remove legacy ghost landmark labels (`xd`) — vectorWorld2D renders all 9 onshore landmarks accurately!
replaceExact(
  'remove legacy ghost landmark labels from xd',
  `  xd = [
    { label: \`SWM Heizkraftwerk Süd\`, wx: 17, wy: 13.78 },
    { label: \`Frauenkirche\`, wx: 13.85, wy: 6.88 },
    { label: \`Olympiaturm & Park\`, wx: 9.95, wy: 2.86 },
    { label: \`Allianz Arena\`, wx: 27, wy: 2.86 },
    { label: \`Deutsches Museum\`, wx: 23.95, wy: 9.88 },
    { label: \`BMW-Vierzylinder\`, wx: 10.5, wy: 4.88 },
    { label: \`Siegestor\`, wx: 13.5, wy: 4.86 },
    { label: \`Heidelberger Schloss\`, wx: 2, wy: 1.72 },
    { label: \`Rathaus Deggendorf\`, wx: 32, wy: 5.95 },
    { label: \`Praia do Barranco\`, wx: 18.5, wy: 21.02 },
  ],`,
  `  xd = [
    { label: \`Praia do Barranco\`, wx: 18.5, wy: 21.05 },
  ],`
);

// 8. Sync 2D bottom-right mini-radar (`renderStaticRadarBase`) with `staticWorldQuarterCanvas`
replaceExact(
  'sync renderStaticRadarBase to staticWorldQuarterCanvas',
  `    renderStaticRadarBase() {
      let e = this.staticRadarCtx;
      (e.clearRect(0, 0, W * 12, U * 12), (e.fillStyle = \`#4e9b47\`), e.fillRect(0, 0, W * 12, U * 12));`,
  `    renderStaticRadarBase() {
      let e = this.staticRadarCtx;
      if (this.staticWorldQuarterCanvas && this.staticWorldQuarterCanvas.width > 0) {
        e.clearRect(0, 0, W * 12, U * 12);
        e.drawImage(this.staticWorldQuarterCanvas, 0, 0, W * 12, U * 12);
        return;
      }
      (e.clearRect(0, 0, W * 12, U * 12), (e.fillStyle = \`#4e9b47\`), e.fillRect(0, 0, W * 12, U * 12));`
);

replaceExact(
  'refresh mini-radar after vectorWorld2D static buffer render',
  `        this.staticWorldQuarterCanvas = _mips?.quarterCanvas || this.staticWorldHalfCanvas;
        this._pillWidthCache = new Map();
        return;`,
  `        this.staticWorldQuarterCanvas = _mips?.quarterCanvas || this.staticWorldHalfCanvas;
        this._pillWidthCache = new Map();
        if (this.staticRadarCtx) this.renderStaticRadarBase();
        return;`
);

// 9. Bump version badge & welcome toast to 3.6.0
replaceAllExact(
  'bump version badge to 3.6.0',
  `VERSION 3.5.0 (SPLINE WORLD & PALWORLD 3D)`,
  `VERSION 3.6.0 (PERFEKTIONIERTE KARTE & 3D-ZOOM)`
);

replaceExact(
  'bump welcome toast to v3.6',
  `💘 PROJECT LOVE FIGHTER (v3.5): Ziel sind`,
  `💘 PROJECT LOVE FIGHTER (v3.6): Ziel sind`
);

fs.writeFileSync(targetPath, src, 'utf8');
console.log(`[apply_v3_6_patches] SUCCESS (${applied.length} patches):`);
for (const a of applied) console.log(`  ✓ ${a}`);
