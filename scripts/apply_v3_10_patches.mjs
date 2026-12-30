// Project Love Fighter v3.10 — Finaler Map-Feinschliff (2D-Klassik [B] Micro-Scenery & U-Bahn Sync)
// Applied automatically during `npm run build` right after `apply_v3_8_patches.mjs`.
// Never modifies `src/legacyGame.orig.js`.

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
  throw new Error(`[apply_v3_10_patches] FAILED to find anchor for "${name}"`);
}

// 1. Sync legacy U-Bahn array q from blueprint.subwayPortals inside _plfSyncLegacyBuildingsWithBlueprint()
replaceExact(
  'sync legacy U-Bahn stations q from blueprint.subwayPortals',
  `      } else if (b.id === 'christiane') {
        b.name = bp.name || 'Bei Christiane · Ladenburger Str. 80 (Heidelberg)';
        b.shortName = bp.shortName || 'Ladenburger Str. 80';
        b.shortLabel = bp.shortLabel || 'Ladenburger Str. 80';
        b.addressLabel = bp.addressLabel || 'Ladenburger Str. 80';
      }
    }
  }
}`,
  `      } else if (b.id === 'christiane') {
        b.name = bp.name || 'Bei Christiane · Ladenburger Str. 80 (Heidelberg)';
        b.shortName = bp.shortName || 'Ladenburger Str. 80';
        b.shortLabel = bp.shortLabel || 'Ladenburger Str. 80';
        b.addressLabel = bp.addressLabel || 'Ladenburger Str. 80';
      }
    }
  }
  const sp = window._plfWorld?.blueprint?.subwayPortals;
  if (Array.isArray(q) && Array.isArray(sp) && sp.length > 0) {
    for (let i = 0; i < q.length; i++) {
      const station = q[i];
      const match =
        sp.find((p) => p.id && station.name && station.name.toLowerCase().includes('westpark') && p.id.toLowerCase().includes('westpark')) ||
        sp.find((p) => p.id && station.name && station.name.toLowerCase().includes('sendling') && p.id.toLowerCase().includes('sendling')) ||
        sp[i];
      if (match) {
        station.x = match.wx ?? match.x ?? station.x;
        station.y = match.wy ?? match.y ?? station.y;
        station.wx = station.x;
        station.wy = station.y;
        if (match.name) station.name = match.name;
      }
    }
  }
}`
);

// 2. Skip legacy ASCII-grid micro-scenery when spline vectorWorld2D static buffer is active
//    (eliminates stray brown planks on Westpark-Weiher and circle artifacts on Olympiasee)
replaceExact(
  'disable legacy ASCII drawViewportStreetMicroScenery when vectorWorld2D is active',
  `    drawViewportStreetMicroScenery(e, t) {
      let n = (ld * 0.5) / this.camScale,`,
  `    drawViewportStreetMicroScenery(e, t) {
      if (typeof window !== 'undefined' && window._plfWorld?.renderVectorWorldStaticBuffer) return;
      let n = (ld * 0.5) / this.camScale,`
);

fs.writeFileSync(targetPath, src, 'utf8');
console.log(`[apply_v3_10_patches] SUCCESS (${applied.length} patches):`);
for (const line of applied) console.log(`  ✓ ${line}`);
