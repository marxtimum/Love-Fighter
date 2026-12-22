// Idempotent fail-fast patch script for Project Love Fighter v3.1.0
// Wires:
// 1. resolveHeroOutfitPortrait into main HUD cockpit, top scoreboard pills, and turn banner
// 2. window._plf3D?.transformInputVector into stepPlayerMovement for camera-relative chase3d controls
import fs from 'node:fs';
import path from 'node:path';

const target = path.resolve('src/legacyGame.js');
let src = fs.readFileSync(target, 'utf8');
let changed = false;

function replaceOnce(label, from, to) {
  if (src.includes(to)) {
    console.log(`[apply_v3_1] already applied: ${label}`);
    return;
  }
  const idx = src.indexOf(from);
  if (idx === -1) {
    throw new Error(`[apply_v3_1] anchor not found for: ${label}`);
  }
  src = src.slice(0, idx) + to + src.slice(idx + from.length);
  changed = true;
  console.log(`[apply_v3_1] patched: ${label}`);
}

// 1. Import resolveHeroOutfitPortrait from wardrobeSystem.js
replaceOnce(
  'import resolveHeroOutfitPortrait',
  `  openWardrobeModal,\n} from './core/wardrobeSystem.js';`,
  `  openWardrobeModal,\n  resolveHeroOutfitPortrait,\n} from './core/wardrobeSystem.js';`
);

// 2. Wire camera-relative input vector transform into stepPlayerMovement
replaceOnce(
  'stepPlayerMovement camera-relative controls',
  `        p = !!d - +!!u,\n        m = !!l - +!!c,\n        h = Math.hypot(p, m);`,
  `        p = !!d - +!!u,\n        m = !!l - +!!c;\n      if (typeof window !== 'undefined' && window._plf3D?.transformInputVector && (p || m)) {\n        const _camVec = window._plf3D.transformInputVector(p, m, n, s);\n        if (_camVec && Number.isFinite(_camVec.dx) && Number.isFinite(_camVec.dy)) {\n          p = _camVec.dx;\n          m = _camVec.dy;\n        }\n      }\n      let h = Math.hypot(p, m);`
);

// 3. Turn / Zentrale banner portrait
replaceOnce(
  'turn banner outfit portrait',
  `            <div class="portrait-frame" style="width:66px; height:66px;">\n              <img src="\${k[o.portrait]}" alt="\${o.name}" />\n            </div>`,
  `            <div class="portrait-frame" style="width:66px; height:66px;">\n              <img src="\${resolveHeroOutfitPortrait(o, k[o.portrait], $)}" alt="\${o.name}" style="object-position:center 16%;" />\n            </div>`
);

// 4. Top scoreboard pill portraits
replaceOnce(
  'top scoreboard outfit portraits',
  `        <div class="score-pill \${$.activePlayerIndex === t ? \`active-turn\` : \`\`}">\n          <img src="\${k[e.portrait]}" alt="\${e.name}" />`,
  `        <div class="score-pill \${$.activePlayerIndex === t ? \`active-turn\` : \`\`}">\n          <img src="\${resolveHeroOutfitPortrait(e, k[e.portrait], $)}" alt="\${e.name}" style="object-position:center 16%;" />`
);

// 5. Main right-hand cockpit portrait card
replaceOnce(
  'cockpit outfit portrait card',
  `      <div class="cockpit-portrait-stage">\n        <img src="\${k[e.portrait]}" alt="\${e.name}" />`,
  `      <div class="cockpit-portrait-stage">\n        <img src="\${resolveHeroOutfitPortrait(e, k[e.portrait], $)}" alt="\${e.name}" style="object-fit:cover; object-position:center 16%;" />`
);

// 6. Refresh HUD immediately on modal open / close / outfit change so autoOutfit stays crisp
replaceOnce(
  'wardrobe onClose HUD refresh',
  `    onClose: () => { if ($) { gu($); } uf(); },`,
  `    onClose: () => { if ($) { gu($); vf(); } uf(); },`
);

if (changed) {
  fs.writeFileSync(target, src, 'utf8');
  console.log('[apply_v3_1] wrote src/legacyGame.js');
} else {
  console.log('[apply_v3_1] no changes needed');
}
