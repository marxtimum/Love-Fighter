import fs from 'node:fs';
import path from 'node:path';

const OUT_PATH = path.resolve('src/legacyGame.js');
let code = fs.readFileSync(OUT_PATH, 'utf8');
let applied = 0;
let skipped = 0;

function assertReplace(label, target, replacement) {
  if (code.includes(replacement)) {
    skipped++;
    console.log(`• [V2-M7-skip] ${label} (already applied)`);
    return;
  }
  if (code.includes(target)) {
    const idx = code.indexOf(target);
    code = code.slice(0, idx) + replacement + code.slice(idx + target.length);
    applied++;
    console.log(`✓ [V2-M7-${applied}] ${label}`);
    return;
  }
  throw new Error(
    `V2-M7 PATCH FAILED [${label}]: target not found!\n--- TARGET ---\n${target.slice(0, 360)}`
  );
}

function replaceAllSafe(label, target, replacement) {
  const parts = code.split(target);
  if (parts.length <= 1) {
    skipped++;
    console.log(`• [V2-M7-skip] ${label} (0 matches)`);
    return 0;
  }
  code = parts.join(replacement);
  applied++;
  console.log(`✓ [V2-M7-${applied}] ${label} (${parts.length - 1}x)`);
  return parts.length - 1;
}

// ============================================================================
// 1. IMPORT launchBankRobberyV2
// ============================================================================
assertReplace(
  'Import launchBankRobberyV2 from ./features/bankRobberyV2.js',
  `import { launchNeonRaveTripV2 } from './features/neonRaveTripV2.js';`,
  `import { launchNeonRaveTripV2 } from './features/neonRaveTripV2.js';
import { launchBankRobberyV2 } from './features/bankRobberyV2.js';`
);

// ============================================================================
// 2. REDUCE RAZZIA FREQUENCY CLEANLY (ROAD + TURN-START + INIT DEFAULTS)
// ============================================================================
assertReplace(
  'Lower Prollo initial lastPanicRaidMonth default (-3 -> -7)',
  `      seenErrandTemplateIds: [],
      lastPanicRaidMonth: -3,
      bills: [],
      mailbox: [
        {
          id: \`welcome_v09\`,`,
  `      seenErrandTemplateIds: [],
      lastPanicRaidMonth: -7,
      bills: [],
      mailbox: [
        {
          id: \`welcome_v09\`,`
);

assertReplace(
  'Lower Mausi initial lastPanicRaidMonth default (-3 -> -7)',
  `      seenErrandTemplateIds: [],
      lastPanicRaidMonth: -3,
      bills: [],
      mailbox: [
        {
          id: \`welcome_v09_mausi\`,`,
  `      seenErrandTemplateIds: [],
      lastPanicRaidMonth: -7,
      bills: [],
      mailbox: [
        {
          id: \`welcome_v09_mausi\`,`
);

assertReplace(
  'Lower save migration lastPanicRaidMonth default (-3 -> -7)',
  `        typeof e.lastPanicRaidMonth != \`number\` && (e.lastPanicRaidMonth = -3),`,
  `        typeof e.lastPanicRaidMonth != \`number\` && (e.lastPanicRaidMonth = -7),`
);

assertReplace(
  'Reduce road razzia trigger frequency (hotMoney >= 1100, cooldown 7, prob 0.012)',
  `    c = t.wantedLevel >= 3 || t.hotMoney >= 650 || t.inventory.some((e) => e.isHot);
  return !s && c && e.roundMonth - (t.lastPanicRaidMonth ?? -3) >= 3 && Math.random() < 0.034`,
  `    c = t.wantedLevel >= 3 || t.hotMoney >= 1100 || t.inventory.some((e) => e.isHot);
  return !s && c && e.roundMonth - (t.lastPanicRaidMonth ?? -7) >= 7 && Math.random() < 0.012`
);

assertReplace(
  'Reduce turn-start razzia trigger frequency (cooldown 6, prob 0.16)',
  `    !a.isAI && a.wantedLevel >= 4 && e.roundMonth - (a.lastPanicRaidMonth ?? -3) >= 2 && Math.random() < 0.42`,
  `    !a.isAI && a.wantedLevel >= 4 && e.roundMonth - (a.lastPanicRaidMonth ?? -6) >= 6 && Math.random() < 0.16`
);

// ============================================================================
// 3. ROUTE tactical_shootout INSIDE Lr() DIRECTLY TO launchBankRobberyV2
// ============================================================================
assertReplace(
  'Route tactical_shootout inside Lr() directly to launchBankRobberyV2',
  `  let { resolved: l, rolledDexterityLabel: u } = Fr(r.kind),
    _mcTheme = resolveMicroChallengeTheme({ ...r, kind: l }, r.buildingId || ''),`,
  `  let { resolved: l, rolledDexterityLabel: u } = Fr(r.kind);
  if (l === \`tactical_shootout\`) {
    return launchBankRobberyV2(
      t,
      n,
      { ...r, kind: l, statValue: a, rolledDexterityLabel: u, buildingId: r.buildingId || '' },
      {
        sound: F,
        weaponsCatalog: de,
        drawCharacterFn: Tt,
        getActiveSquad,
        ensureGangRoster,
        rollEnemyLoadout,
        resolveJackpotLoot,
        computeHitAndSpread,
        createRealtimePokemonCompanions,
        stepAndDrawRealtimePokemon,
        resolveMicroChallengeTheme,
        drawMicroChallengeBackdrop,
        drawThemedCoverProp,
        giveHotMoney: mu,
        showBriefing: We,
      },
      i
    );
  }
  let _mcTheme = resolveMicroChallengeTheme({ ...r, kind: l }, r.buildingId || ''),`
);

// ============================================================================
// 4. BUMP VERSION STRINGS TO v2.4 / Version 2.4
// ============================================================================
replaceAllSafe('Bump version strings v2.3 -> v2.4', 'v2.3', 'v2.4');
replaceAllSafe('Bump Version 2.3 -> Version 2.4', 'Version 2.3', 'Version 2.4');

// ============================================================================
// 5. EXPOSE launchBankRobberyTest ON window.__PLF_API__
// ============================================================================
assertReplace(
  'Expose launchBankRobberyTest on window.__PLF_API__',
  `  launchNeonTripTest: () => {
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchNeonRaveTripV2(card, { playerId: $ ? fu($).id : 'prollo', playerName: $ ? fu($).name : 'Prollo', difficulty: 1 }, { showBriefing: We, sound: F, portraits: k }, (res) => { window.__PLF_LAST_NEON_TRIP__ = res; af(); });
    return true;
  },
  getWildPokemonInfo: () => $ ? ({ count: ($.wildPokemonSpawns || []).length, spawns: ($.wildPokemonSpawns || []).map(s => ({ id: s.id, pokeId: s.pokeId, wx: s.wx, wy: s.wy, heading: s.heading, walkPhase: s.walkPhase, tile: H[Math.floor(s.wy)]?.[Math.floor(s.wx)] })) }) : null,
};`,
  `  launchNeonTripTest: () => {
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchNeonRaveTripV2(card, { playerId: $ ? fu($).id : 'prollo', playerName: $ ? fu($).name : 'Prollo', difficulty: 1 }, { showBriefing: We, sound: F, portraits: k }, (res) => { window.__PLF_LAST_NEON_TRIP__ = res; af(); });
    return true;
  },
  launchBankRobberyTest: () => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    let pl = fu($);
    Bd = Lr(card, pl, { kind: 'tactical_shootout', buildingId: 'bank', title: '🔫 Bewaffneter Bank-Überfall!', subtitle: 'Nutze Waffe & Gang!', statLabel: 'Kraft & Waffe', statValue: pl.stats.kraft, bonusEase: 12 }, (res) => { window.__PLF_LAST_BANK_ROBBERY__ = res; af(); });
    return true;
  },
  getWildPokemonInfo: () => $ ? ({ count: ($.wildPokemonSpawns || []).length, spawns: ($.wildPokemonSpawns || []).map(s => ({ id: s.id, pokeId: s.pokeId, wx: s.wx, wy: s.wy, heading: s.heading, walkPhase: s.walkPhase, tile: H[Math.floor(s.wy)]?.[Math.floor(s.wx)] })) }) : null,
};`
);

fs.writeFileSync(OUT_PATH, code, 'utf8');
console.log(`\nDone! Applied ${applied} V2-M7 polish patches (${skipped} skipped) to ${OUT_PATH}`);
