import fs from 'node:fs';
import path from 'node:path';

const targetPath = path.resolve('src/legacyGame.js');
let src = fs.readFileSync(targetPath, 'utf8');
const original = src;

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
  console.warn(`[apply_v3_2_patches] WARNING: anchor not found for "${name}"`);
  return false;
}

// ---------------------------------------------------------------------------
// WELLE 1 & 3 (Already verified)
// ---------------------------------------------------------------------------

// 1. Remove pursuit_quest (Autobahn-Verfolgungsjagd) from Polizei menu
{
  const pursuitBlockRe = /\s*\{\s*id:\s*`pursuit_quest`,[\s\S]*?microChallenge:\s*\{[\s\S]*?kind:\s*`highway_chase`[\s\S]*?\},\s*\},/;
  if (pursuitBlockRe.test(src)) {
    src = src.replace(pursuitBlockRe, '');
    applied.push('remove pursuit_quest from polizei menu');
  } else {
    applied.push('remove pursuit_quest from polizei menu (already removed)');
  }
}

// 2. Replace all 撬 mojibake glyphs inside legacyGame.js with clean thematic emojis
const mojibakeReplacements = [
  ['撬 2-STUFEN-AUTOKLAU-DEMO', '🔑 2-STUFEN-AUTOKLAU-DEMO'],
  ['撬 Haus-Coup in „', '🏠 Haus-Coup in „'],
  ['撬 ${house.shortLabel} ausgeräumt!', '🏠 ${house.shortLabel} ausgeräumt!'],
  ['撬 PROFI-KLAU', '🔑 PROFI-KLAU'],
  ['撬 Auto vom Hof knacken & kurzschließen', '🔑 Auto vom Hof knacken & kurzschließen'],
  ['撬 Autohaus – Fahrzeug knacken & kurzschließen', '🔑 Autohaus – Fahrzeug knacken & kurzschließen'],
  ['撬 Sport-Stadtrad vom Ständer knacken', '🔑 Sport-Stadtrad vom Ständer knacken'],
  ['撬 AUTO GESTOHLEN!', '🔑 AUTO GESTOHLEN!'],
  ['撬 SCHLOSS & ZÜNDKABEL GEKNACKT!', '🔑 SCHLOSS & ZÜNDKABEL GEKNACKT!'],
  ["_houseCockpit ? `撬` : `💬`", "_houseCockpit ? `🏠` : `💬`"],
];
for (const [from, to] of mojibakeReplacements) {
  if (src.includes(from)) {
    src = src.split(from).join(to);
    applied.push(`mojibake: ${from.slice(0, 28)}`);
  }
}
if (src.includes('撬')) {
  src = src.replaceAll('撬', '🏠');
  applied.push('mojibake: fallback stray 撬 -> 🏠');
}

// 3. Pass hasHostAbort: true & balanced payout floor 130 in _plfLaunchHouseBurglary
replaceExact(
  'house burglary hasHostAbort flag',
  `launchHouseBurglary(card, house, pl, activeMode, { showBriefing: We, sound: F, portraits: k }, (res) => {`,
  `launchHouseBurglary(card, house, pl, activeMode, { showBriefing: We, sound: F, portraits: k, hasHostAbort: true }, (res) => {`
);
replaceExact(
  'house burglary lootMin floor 130',
  `const cash = Math.max(house.lootMin || 240, Number(res.cashLoot) || house.lootMin || 240);`,
  `const cash = Math.max(house.lootMin || 130, Number(res.cashLoot) || house.lootMin || 130);`
);

// 4. Pass weaponsCatalog: de into GBA wild & trainer Pokemon battles
replaceExact(
  'pokemon catch weaponsCatalog dep',
  `launchPokemonGbaBattle(card, pl, { mode: 'wild', pokeId, biome: biomeLabel, biomeLabel }, { sound: F, portraits: k, onHudSync: () => { if ($) { gu($); vf(); } } }, (res) => {`,
  `launchPokemonGbaBattle(card, pl, { mode: 'wild', pokeId, biome: biomeLabel, biomeLabel }, { sound: F, portraits: k, weaponsCatalog: de, onHudSync: () => { if ($) { gu($); vf(); } } }, (res) => {`
);
replaceExact(
  'pokemon duel weaponsCatalog dep',
  `launchPokemonGbaBattle(card, pl, { mode: 'trainer', encounterName: 'Team-Rocket-Duo' }, { sound: F, portraits: k, onHudSync: () => { if ($) { gu($); vf(); } } }, (res) => {`,
  `launchPokemonGbaBattle(card, pl, { mode: 'trainer', encounterName: 'Team-Rocket-Duo' }, { sound: F, portraits: k, weaponsCatalog: de, onHudSync: () => { if ($) { gu($); vf(); } } }, (res) => {`
);

// ---------------------------------------------------------------------------
// WELLE 2 & 4 + ENTWICKLER-MODUS + VERSION 3.2.0
// ---------------------------------------------------------------------------

// 5. Import Developer Mode, drawWorldProps2D & createStylizedNpc3D
replaceExact(
  'import v3.2 Developer Mode & world props',
  `import { createOverworld3DController, openV3ModelShowcaseModal } from './world/overworld3D.js';`,
  `import { createOverworld3DController, openV3ModelShowcaseModal } from './world/overworld3D.js';
import { drawWorldProps2D } from './world/worldPropsLayout.js';
import { createStylizedNpc3D } from './world/npcCharacters3D.js';
import { openDeveloperModeModal, closeDeveloperModeModal, isDeveloperModeOpen } from './features/developerMode.js';`
);

// 6. Render synced 2D world props (hedges, fences, guardrails, parked cars, lamps, grass tufts, foam) on static 2D overworld canvas
replaceExact(
  'sync drawWorldProps2D onto 2D overworld canvas',
  `        this.renderLivingParksAndUrbanBlocks(e),
        drawCoastalBungalows(e, H, ee),`,
  `        this.renderLivingParksAndUrbanBlocks(e),
        drawWorldProps2D(e, H, ee),
        drawCoastalBungalows(e, H, ee),`
);

// 7. Add Developer Mode button on Home Screen (#start-root)
replaceExact(
  'home screen devmode button',
  `          <button id="home-open-rules" class="pop-nav-card" data-hotkey="\${t.exists || n ? \`3\` : \`2\`}">
            <div style="display:flex; align-items:center; gap:16px;">
              <div class="pop-nav-card-icon">📖</div>
              <div>
                <span class="pop-nav-card-title">[\${t.exists || n ? \`3\` : \`2\`}] Kurz-Anleitung & Neuerungen (v1.0)</span>
                <span class="pop-nav-card-sub">380%-Straßen-Zoom, 29 individuelle Orte, ESC-Abbruch, Live-Vorschau [V], Einspruch-Gericht, Schach, Bomberman, Pinball & Billard</span>
              </div>
            </div>
            <span class="pop-count-badge">INFO</span>
          </button>`,
  `          <button id="home-open-rules" class="pop-nav-card" data-hotkey="\${t.exists || n ? \`3\` : \`2\`}">
            <div style="display:flex; align-items:center; gap:16px;">
              <div class="pop-nav-card-icon">📖</div>
              <div>
                <span class="pop-nav-card-title">[\${t.exists || n ? \`3\` : \`2\`}] Kurz-Anleitung & Neuerungen (v3.2)</span>
                <span class="pop-nav-card-sub">GTA-Pop-Art 3D-Welt, Option-D-Modelle, GBA-Pixel-Kampf, 21 Pokémon, Sendling-Einbrüche & Entwickler-Modus</span>
              </div>
            </div>
            <span class="pop-count-badge">INFO</span>
          </button>

          <button id="home-open-devmode" class="pop-nav-card" data-hotkey="d" style="border-color:#38bdf8;">
            <div style="display:flex; align-items:center; gap:16px;">
              <div class="pop-nav-card-icon" style="background:#38bdf8; color:var(--ink-dark);">🛠️</div>
              <div>
                <span class="pop-nav-card-title">[D / F9] Entwickler-Modus &amp; Test-Labor</span>
                <span class="pop-nav-card-sub">Alle 35+ Minispiele, 3D-Modelle (Tobi, Anni, Mustang, Eos), Eingabefenster, Orte &amp; Cheats sofort testen</span>
              </div>
            </div>
            <span class="pop-count-badge" style="background:#38bdf8; color:var(--ink-dark);">DEV</span>
          </button>`
);

// 8. Wire #home-open-devmode click handler (creates ready sandbox game if !$ and opens Dev Mode!)
replaceExact(
  'wire home screen devmode button click',
  `    Rd.querySelector(\`#home-open-rules\`)?.addEventListener(\`click\`, () => {
      Lf(() => ff());
    }),`,
  `    Rd.querySelector(\`#home-open-rules\`)?.addEventListener(\`click\`, () => {
      Lf(() => ff());
    }),
    Rd.querySelector(\`#home-open-devmode\`)?.addEventListener(\`click\`, () => {
      (Vd &&= (Vd(), null));
      if (!$) {
        $ = uu('2p', 9000, qd);
        $.requireFinale = false;
        $.priceScale = 1.0;
        hf();
      }
      setTimeout(() => window._plfOpenDevMode?.(), 60);
    }),`
);

// 9. Add compact #btn-dev-mode button beside #btn-3d-cam in top utility bar
replaceExact(
  'in-game top bar devmode button',
  `            <button id="btn-3d-cam" class="top-pill-btn" title="Kamerawinkel wechseln: 3D-Schrägblick / Verfolger / Vogelblick / 2D [B]">🧊 3D-Schräg [B]</button>`,
  `            <button id="btn-3d-cam" class="top-pill-btn" title="Kamerawinkel wechseln: 3D-Schrägblick / Verfolger / Vogelblick / 2D [B]">🧊 3D-Schräg [B]</button>
            <button id="btn-dev-mode" class="top-pill-btn" title="Entwickler-Modus &amp; Test-Labor öffnen [F9]">🛠️ Dev [F9]</button>`
);

// 10. Wire window._plfOpenDevMode + #btn-dev-mode click + global F9 / Ctrl+Shift+D shortcut
replaceExact(
  'wire _plfOpenDevMode and global F9 hotkey',
  `    (window._plfOpen3DShowcase = openV3ModelShowcaseModal),`,
  `    (window._plfOpen3DShowcase = openV3ModelShowcaseModal),
    (window._plfOpenDevMode = (tab) => {
      if (!$) {
        $ = uu('2p', 9000, qd);
        $.requireFinale = false;
        $.priceScale = 1.0;
        hf();
      }
      return openDeveloperModeModal({
        getGameState: () => $,
        getState: () => $,
        getActivePlayer: () => ($ ? fu($) : null),
        getBuildings: () => ee,
        getVehicles: () => oe,
        getWeapons: () => de,
        getHouses: () => _plfGetResidentialHouses(),
        openBuilding: (id) => {
          const b = ee.find((x) => x.id === id);
          if (b && $) Cf(b);
        },
        teleport: (p) => window._plf3D?.teleport?.(p.wx, p.wy, p.heading, p.cameraMode, p.vehicleId),
        setCameraMode: (m) => window._plf3D?.setMode?.(m),
        getOverworld3D: () => window._plf3D,
        setActivePlayerIndex: (idx) => { if ($) { $.activePlayerIndex = idx; gu($); vf(); } },
        onHudSync: () => { if ($) { gu($); vf(); } },
        createStylizedNpc3D,
        initialTab: tab || undefined,
      });
    }),
    (!window.__PLF_DEV_KEY_BOUND__ && ((window.__PLF_DEV_KEY_BOUND__ = true), window.addEventListener('keydown', (ev) => {
      if (ev.key === 'F9' || (ev.ctrlKey && ev.shiftKey && (ev.key === 'D' || ev.key === 'd'))) {
        ev.preventDefault();
        if (isDeveloperModeOpen()) closeDeveloperModeModal();
        else window._plfOpenDevMode?.();
      }
    }))),`
);

replaceExact(
  'wire #btn-dev-mode click',
  `    document.querySelector(\`#btn-3d-cam\`)?.addEventListener(\`click\`, () => {
      (window._plf3D?.cycleMode?.(), $?.soundEnabled && F.click());
    }),`,
  `    document.querySelector(\`#btn-3d-cam\`)?.addEventListener(\`click\`, () => {
      (window._plf3D?.cycleMode?.(), $?.soundEnabled && F.click());
    }),
    document.querySelector(\`#btn-dev-mode\`)?.addEventListener(\`click\`, () => {
      (window._plfOpenDevMode?.(), $?.soundEnabled && F.click());
    }),`
);

// 11. Expose openDevModeTest on window.__PLF_API__
replaceExact(
  'expose openDevModeTest on __PLF_API__',
  `  openWardrobeTest: () => { if (!$) return null; _plfOpenWardrobe(fu($)); return true; },`,
  `  openDevModeTest: (tab) => { if (!window._plfOpenDevMode) return null; window._plfOpenDevMode(tab); return true; },
  openBuilding: (id) => { const b = ee.find((x) => x.id === id); if (!b || !$) return false; Cf(b); return true; },
  openWardrobeTest: () => { if (!$) return null; _plfOpenWardrobe(fu($)); return true; },`
);

// 12. Bump version string v3.1.0 -> v3.2.0 in legacyGame.js
if (src.includes('v3.1.0')) {
  src = src.replaceAll('v3.1.0', 'v3.2.0');
  applied.push('bump v3.1.0 -> v3.2.0');
}
if (src.includes('Version 3.1.0')) {
  src = src.replaceAll('Version 3.1.0', 'Version 3.2.0');
  applied.push('bump Version 3.1.0 -> 3.2.0');
}

if (src.includes('VERSION 1.0 (STUFE 1–3 KOMPLETT)')) {
  src = src.replaceAll('VERSION 1.0 (STUFE 1–3 KOMPLETT)', 'VERSION 3.2.0 (GOLD EDITION)');
  applied.push('bump Home Screen pill -> VERSION 3.2.0 (GOLD EDITION)');
}

if (src.includes('PROJECT LOVE FIGHTER (v2.9):')) {
  src = src.replaceAll('PROJECT LOVE FIGHTER (v2.9):', 'PROJECT LOVE FIGHTER (v3.2):');
  applied.push('bump welcome toast (v2.9) -> (v3.2)');
}

if (src !== original) {
  fs.writeFileSync(targetPath, src, 'utf8');
  console.log(`[apply_v3_2_patches] Patched ${applied.length} rules:`, applied.join('; '));
} else {
  console.log('[apply_v3_2_patches] Already up-to-date (no changes).');
}
