// Project Love Fighter v3.8.0 — Rebuilt Heidelberg Altstadt ('Ladenburger Str. 80'), Schlosshügel Mantle, Allianz Esplanade & SimplePoly Parks
// Applied automatically during `npm run build` right after `apply_v3_7_patches.mjs`.
// CRITICAL USER RULE: Updates ONLY Christiane's house/map address label to 'Ladenburger Str. 80' while keeping Christiane as a person 100% 'Christiane'.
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
  throw new Error(`[apply_v3_8_patches] FAILED to find anchor for "${name}"`);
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
  throw new Error(`[apply_v3_8_patches] FAILED to find anchor for "${name}"`);
}

// 1. Update ONLY building 'christiane' house/map labels to 'Ladenburger Str. 80' (keeping npcName: 'Christiane' 100% intact!)
replaceExact(
  'set christiane building address label to Ladenburger Str. 80',
  `    {
      id: \`christiane\`,
      name: \`Bei Christiane in Heidelberg (Altstadt & Schlossblick)\`,
      shortLabel: \`Heidelberg\`,`,
  `    {
      id: \`christiane\`,
      name: \`Bei Christiane · Ladenburger Str. 80 (Heidelberg)\`,
      shortName: \`Ladenburger Str. 80\`,
      shortLabel: \`Ladenburger Str. 80\`,
      addressLabel: \`Ladenburger Str. 80\`,`
);

// 2. Sync christiane address label inside _plfSyncLegacyBuildingsWithBlueprint() without touching npcName
replaceExact(
  'sync christiane address label from worldBlueprint',
  `      if (b.id === 'bleriot') {
        b.name = BLERIOT_NEW_NAME;
        b.shortName = BLERIOT_NEW_NAME;
        b.shortLabel = BLERIOT_NEW_NAME;
      }
    }
  }
}`,
  `      if (b.id === 'bleriot') {
        b.name = BLERIOT_NEW_NAME;
        b.shortName = BLERIOT_NEW_NAME;
        b.shortLabel = BLERIOT_NEW_NAME;
      } else if (b.id === 'christiane') {
        b.name = bp.name || 'Bei Christiane · Ladenburger Str. 80 (Heidelberg)';
        b.shortName = bp.shortName || 'Ladenburger Str. 80';
        b.shortLabel = bp.shortLabel || 'Ladenburger Str. 80';
        b.addressLabel = bp.addressLabel || 'Ladenburger Str. 80';
      }
    }
  }
}`
);

// 3. Bump version badge & welcome toast to 3.8.0 / v3.8
replaceAllExact(
  'bump version badge to 3.8.0',
  `VERSION 3.7.0 (PALWORLD PBR & UFERKAIS)`,
  `VERSION 3.8.0 (HEIDELBERG ALTSTADT & STADTPARK 3D)`
);

replaceExact(
  'bump welcome toast to v3.8',
  `💘 PROJECT LOVE FIGHTER (v3.7): Ziel sind`,
  `💘 PROJECT LOVE FIGHTER (v3.8): Ziel sind`
);

// 4. Phase 1.3 (v3.8.1): Relocate burning_grill to open park meadows/picnic lawns,
//    hydrant/vending onto valid outer sidewalks/plazas, and smoking_car onto valid road lanes/shoulders.
replaceExact(
  'relocate spawnInitialProps off roads/crosswalks/piers/lawns',
  `    spawnInitialProps() {
      let e = [
        { kind: \`hydrant\`, wx: 3.55, wy: 2.5, maxHp: 30 },
        { kind: \`burning_grill\`, wx: 5.5, wy: 4.5, maxHp: 35 },
        { kind: \`hydrant\`, wx: 7.5, wy: 6.5, maxHp: 30 },
        { kind: \`vending\`, wx: 10.45, wy: 6.5, maxHp: 40 },
        { kind: \`burning_grill\`, wx: 3.55, wy: 7.5, maxHp: 35 },
        { kind: \`smoking_car\`, wx: 7.5, wy: 9.5, maxHp: 35 },
        { kind: \`hydrant\`, wx: 5.5, wy: 12.5, maxHp: 30 },
        { kind: \`vending\`, wx: 10.55, wy: 2.5, maxHp: 40 },
        { kind: \`hydrant\`, wx: 14.5, wy: 6.5, maxHp: 30 },
        { kind: \`smoking_car\`, wx: 16.45, wy: 9.5, maxHp: 35 },
        { kind: \`vending\`, wx: 14.45, wy: 12.5, maxHp: 40 },
        { kind: \`hydrant\`, wx: 24.45, wy: 6.5, maxHp: 30 },
        { kind: \`burning_grill\`, wx: 27.45, wy: 10.5, maxHp: 35 },
        { kind: \`vending\`, wx: 29.45, wy: 12.5, maxHp: 40 },
        { kind: \`smoking_car\`, wx: 29.45, wy: 2.5, maxHp: 35 },
        { kind: \`hydrant\`, wx: 33.45, wy: 5.5, maxHp: 30 },
        { kind: \`hydrant\`, wx: 6.5, wy: 20.28, maxHp: 30 },
        { kind: \`burning_grill\`, wx: 15.5, wy: 20.28, maxHp: 35 },
        { kind: \`vending\`, wx: 21.5, wy: 20.28, maxHp: 40 },
        { kind: \`smoking_car\`, wx: 25.4, wy: 20.28, maxHp: 35 },
      ];`,
  `    spawnInitialProps() {
      let e = [
        { kind: \`hydrant\`, wx: 3.68, wy: 2.55, maxHp: 30 },
        { kind: \`burning_grill\`, wx: 25.45, wy: 3.15, maxHp: 35 },
        { kind: \`hydrant\`, wx: 7.55, wy: 6.52, maxHp: 30 },
        { kind: \`vending\`, wx: 10.45, wy: 6.62, maxHp: 40 },
        { kind: \`burning_grill\`, wx: 1.55, wy: 8.92, maxHp: 35 },
        { kind: \`smoking_car\`, wx: 7.1, wy: 8.75, maxHp: 35 },
        { kind: \`hydrant\`, wx: 4.72, wy: 12.6, maxHp: 30 },
        { kind: \`vending\`, wx: 10.85, wy: 3.55, maxHp: 40 },
        { kind: \`hydrant\`, wx: 14.95, wy: 6.65, maxHp: 30 },
        { kind: \`smoking_car\`, wx: 16.95, wy: 9.48, maxHp: 35 },
        { kind: \`vending\`, wx: 14.45, wy: 12.48, maxHp: 40 },
        { kind: \`hydrant\`, wx: 24.55, wy: 5.56, maxHp: 30 },
        { kind: \`burning_grill\`, wx: 25.85, wy: 1.65, maxHp: 35 },
        { kind: \`vending\`, wx: 28.08, wy: 12.85, maxHp: 40 },
        { kind: \`smoking_car\`, wx: 29.85, wy: 4.38, maxHp: 35 },
        { kind: \`hydrant\`, wx: 34.75, wy: 6.2, maxHp: 30 },
        { kind: \`hydrant\`, wx: 6.5, wy: 19.48, maxHp: 30 },
        { kind: \`burning_grill\`, wx: 15.5, wy: 20.32, maxHp: 35 },
        { kind: \`vending\`, wx: 21.5, wy: 19.48, maxHp: 40 },
        { kind: \`smoking_car\`, wx: 25.4, wy: 19.16, maxHp: 35 },
      ];`
);

fs.writeFileSync(targetPath, src, 'utf8');
console.log(`[apply_v3_8_patches] SUCCESS (${applied.length} patches):`);
for (const a of applied) console.log(`  ✓ ${a}`);
