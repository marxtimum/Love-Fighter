// Project Love Fighter v3.7.0 — Stage B Palworld PBR Materials, 3D Stone Quays, Dot-Free Water, Dense Grass & Viehhof Station
// Applied automatically during `npm run build` right after `apply_v3_6_patches.mjs`.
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
  throw new Error(`[apply_v3_7_patches] FAILED to find anchor for "${name}"`);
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
  throw new Error(`[apply_v3_7_patches] FAILED to find anchor for "${name}"`);
}

replaceAllExact(
  'bump version badge to 3.7.0',
  `VERSION 3.6.0 (PERFEKTIONIERTE KARTE & 3D-ZOOM)`,
  `VERSION 3.7.0 (PALWORLD PBR & UFERKAIS)`
);

replaceExact(
  'bump welcome toast to v3.7',
  `💘 PROJECT LOVE FIGHTER (v3.6): Ziel sind`,
  `💘 PROJECT LOVE FIGHTER (v3.7): Ziel sind`
);

fs.writeFileSync(targetPath, src, 'utf8');
console.log(`[apply_v3_7_patches] SUCCESS (${applied.length} patches):`);
for (const a of applied) console.log(`  ✓ ${a}`);
