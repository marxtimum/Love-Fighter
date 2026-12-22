import fs from 'node:fs';
import path from 'node:path';

const OUT_PATH = path.resolve('src/legacyGame.js');
let code = fs.readFileSync(OUT_PATH, 'utf8');
let applied = 0;

function assertReplace(label, target, replacement) {
  const idx = code.indexOf(target);
  if (idx === -1) {
    throw new Error(`V2 PATCH FAILED [${label}]: target not found!\n--- TARGET ---\n${target.slice(0, 260)}`);
  }
  code = code.slice(0, idx) + replacement + code.slice(idx + target.length);
  applied++;
  console.log(`✓ [V2-${applied}] ${label}`);
}

function replaceAllSafe(label, target, replacement) {
  const parts = code.split(target);
  if (parts.length <= 1) {
    console.log(`• [V2-skip] ${label} (0 matches)`);
    return 0;
  }
  code = parts.join(replacement);
  applied++;
  console.log(`✓ [V2-${applied}] ${label} (${parts.length - 1}x)`);
  return parts.length - 1;
}

// 1. Add V2 module imports right after legacyImages import
assertReplace(
  'Import V2 core, world, UI, and feature modules',
  `import { LEGACY_IMAGES } from './assets/legacyImages.js';`,
  `import { LEGACY_IMAGES } from './assets/legacyImages.js';
import { preloadCoreAssets, resolveModelPath } from './core/assetLoader.js';
import { createInputManager } from './core/inputManager.js';
import { mountComicStageShell } from './ui/comicStageShell.js';
import {
  ECONOMY_PRESETS,
  HOT_MULTIPLIER_MIN,
  HOT_MULTIPLIER_MAX,
  SCHEPPERLINGE_MULT,
  clampHotMultiplier,
  canAffordClean,
  payCleanOnly,
  canAffordUnderworld,
  payUnderworld,
  applyVipDiscount,
  scaleActivityLove,
  TURF_DEFS,
  ensureTurfs,
  claimTurf,
  collectMonthlyTurfIncome,
  checkTurfToll,
  hasCompletedFinaleOrRing,
  checkWinCondition,
} from './core/economyV2.js';
import {
  TROPHY_CATALOG,
  ensurePlayerHealth,
  applyPlayerDamage,
  healPlayer,
  useMedikit,
  addTrophy,
  hasTrophy,
  consumeTrophy,
  rollCombatVictoryTrophy,
  redeemHandcuffsNight,
  applySurrenderOutcome,
} from './core/healthSystem.js';
import {
  ENDBOSS_THRESHOLD,
  ENDBOSS_BUILDINGS,
  isEndbossBuilding,
  getEndbossUnlockStatus,
  getEndbossPillLabel,
  drawEndbossGround,
  drawEndbossBuilding,
  buildEndbossModalHtml,
  bindEndbossModalEvents,
} from './world/endbossLocations.js';
import {
  POKEMON_ORDER,
  POKEMON_CATALOG,
  POKE_ITEMS,
  ensurePokemonState,
  addCaughtPokemon,
  toggleActivePokemon,
  getPlayerBuddyPerks,
  drawPokemonSprite,
  ensureWildPokemonSpawns,
  respawnWildPokemon,
  findNearbyWildPokemon,
  drawWildPokemonOnMap,
  drawOverworldBuddyPokemon,
  openPokemonBoxModal,
} from './core/pokemonSystem.js';
import { launchPokemonCatchMini } from './features/pokemonCatchMini.js';
import { launchPokemonDuelMini } from './features/pokemonDuelMini.js';
import {
  OUTFIT_CATALOG,
  ensureWardrobeState,
  resolveEffectiveOutfitId,
  getOutfitDateBonus,
  drawHeroOutfitSprite,
  openWardrobeModal,
} from './core/wardrobeSystem.js';
import {
  REAL_PEDESTRIAN_ROSTER,
  spawnRealPedestrians,
  drawRealPedestrianBadge,
} from './world/realPedestrians.js';`
);

// 2. Version bump strings inside legacyGame.js to v2.0
replaceAllSafe('Update version strings v1.6.1 -> v2.0', 'v1.6.1', 'v2.0');
replaceAllSafe('Update Version 1.6.1 -> Version 2.0', 'Version 1.6.1', 'Version 2.0');

// 3. Remove "Papa " / "Onkel " from Helmut / Werner labels
replaceAllSafe('Remove Papa from Papa Helmut', 'Papa Helmut', 'Helmut');
replaceAllSafe('Remove Onkel from Onkel Werner', 'Onkel Werner', 'Werner');

// 4. Add global V2 helper to sync window.__PLF_ACTIVE_POKEMON__ & ensure all V2 fields
assertReplace(
  'Inject V2 state migration & helper functions',
  `function du(e, t) {`,
  `function _plfEnsureAllV2State(gs) {
  if (!gs) return gs;
  if (typeof gs.requireFinale !== 'boolean') {
    gs.requireFinale = gs.targetScore >= 9000;
  }
  if (typeof gs.priceScale !== 'number' || !Number.isFinite(gs.priceScale)) {
    gs.priceScale = gs.targetScore <= 4000 ? 0.7 : 1.0;
  }
  ensureTurfs(gs);
  if (Array.isArray(gs.players)) {
    for (const pl of gs.players) {
      ensurePlayerHealth(pl);
      ensurePokemonState(pl);
      ensureWardrobeState(pl);
      pl.hotMultiplier = clampHotMultiplier(pl.hotMultiplier ?? HOT_MULTIPLIER_MIN);
    }
    const ap = gs.players[gs.activePlayerIndex] || gs.players[0];
    if (ap) window.__PLF_ACTIVE_POKEMON__ = ap.activePokemon || [];
  }
  ensureWildPokemonSpawns(gs, H, ee);
  return gs;
}
function _plfOpenWardrobe(pl) {
  if (!pl) return;
  rf();
  const el = of();
  const card = document.createElement('div');
  card.className = 'modal-card minigame-modal';
  el.appendChild(card);
  Bd = openWardrobeModal(card, pl, k, {
    onUpdate: () => { if ($) { gu($); vf(); } },
    onClose: () => { af(); if ($) { gu($); vf(); } },
  });
}
function _plfOpenPokemonBox(pl) {
  if (!pl) return;
  rf();
  const el = of();
  const card = document.createElement('div');
  card.className = 'modal-card minigame-modal';
  el.appendChild(card);
  const _pb = openPokemonBoxModal(card, pl, {
    onUpdate: () => {
      if ($) {
        window.__PLF_ACTIVE_POKEMON__ = fu($).activePokemon || [];
        gu($); vf();
      }
    },
    onClose: () => { af(); if ($) { gu($); vf(); } },
  });
  Bd = () => _pb?.destroy?.();
}
function _plfLaunchPokemonCatch(spawnOrId) {
  if (!$) return;
  const pl = fu($);
  ensurePokemonState(pl);
  const spawn = typeof spawnOrId === 'object' ? spawnOrId : null;
  const pokeId = spawn ? spawn.pokeId : (spawnOrId || 'pikachu');
  const biomeLabel = spawn ? spawn.biome : 'park';
  rf();
  const el = of();
  const card = document.createElement('div');
  card.className = 'modal-card minigame-modal';
  el.appendChild(card);
  const _pc = launchPokemonCatchMini(card, pl, { pokeId, biomeLabel }, { sound: F, portraits: k }, (res) => {
    window.__PLF_LAST_POKE_CATCH__ = res;
    af();
    if (!$) return;
    if (res?.caught) {
      const addRes = addCaughtPokemon(pl, pokeId);
      if (spawn) respawnWildPokemon($, spawn.id, H, ee);
      window.__PLF_ACTIVE_POKEMON__ = pl.activePokemon || [];
      du($, \`🔴 \${pl.name} fängt \${POKEMON_CATALOG[pokeId]?.name || pokeId}!\`);
      gu($); vf();
      Ff({
        speaker: POKEMON_CATALOG[pokeId]?.name || pokeId,
        portrait: pl.portrait,
        headline: addRes.alreadyOwned
          ? \`\${POKEMON_CATALOG[pokeId]?.emoji || '⚡'} Bereits in der Box! (+\${addRes.bonusCash} € 💚)\`
          : \`\${POKEMON_CATALOG[pokeId]?.emoji || '⚡'} \${POKEMON_CATALOG[pokeId]?.name || pokeId} gefangen!\`,
        text: addRes.alreadyOwned
          ? \`Du hast \${POKEMON_CATALOG[pokeId]?.name} schon – es gibt +\${addRes.bonusCash} € Forschungs-Bonus!\`
          : addRes.autoEquipped
            ? \`Direkt in dein aktives Team aufgenommen (\${pl.activePokemon.length}/2)!\`
            : \`Sicher in der Sendlinger Pokémon-Box gelagert.\`,
      });
    } else {
      if (spawn) respawnWildPokemon($, spawn.id, H, ee);
      gu($); vf();
    }
  });
  Bd = () => _pc?.cleanup?.();
}
function _plfLaunchPokemonDuel(pl) {
  if (!$ || !pl) return;
  rf();
  const el = of();
  const card = document.createElement('div');
  card.className = 'modal-card minigame-modal';
  el.appendChild(card);
  const _pd = launchPokemonDuelMini(card, pl, {}, { sound: F, portraits: k }, (res) => {
    window.__PLF_LAST_POKE_DUEL__ = res;
    af();
    if (!$) return;
    if (res?.won) {
      const bonus = 160 + (res.paydayBonus || res.paydayCash || 0);
      pl.cleanMoney += bonus;
      const lv = hu($, pl, 140);
      du($, \`⚔️ \${pl.name} gewinnt das 2v2 Pokémon-Duell (+\${bonus} € 💚 & +\${lv} ❤️)!\`);
      gu($); vf();
      Ff({
        speaker: pl.name,
        portrait: pl.portrait,
        headline: \`🏆 POKÉMON-DUELL GEWONNEN! (+\${bonus} € 💚)\`,
        text: \`Starkes 2v2-Teamplay! +\${lv} ❤️ Liebhaber-Punkte!\`,
      });
    } else {
      const dmgRes = applyPlayerDamage($, pl, 10, 'Pokémon-Duell', (m) => du($, m), getPlayerBuddyPerks(pl));
      gu($); vf();
      Ff({
        speaker: 'Pokémon-Trainer',
        portrait: pl.portrait,
        headline: dmgRes.knockedOut ? '🏥 K.O. – Notaufnahme!' : '😅 Duell knapp verloren (−10 HP)',
        text: dmgRes.knockedOut ? dmgRes.koSummary : 'Trainiere dein Team oder fange stärkere Gen-1-Begleiter!',
      });
    }
  });
  Bd = () => _pd?.cleanup?.();
}
function _plfApplyCombatOutcome(player, res, faction, { onWin, onLoss, onSurrender } = {}) {
  if (!$ || !player) return;
  ensurePlayerHealth(player);
  const perks = getPlayerBuddyPerks(player);
  if (res?.paydayCash > 0) {
    const payday = Math.round(res.paydayCash * (perks.mauziCashMult || 1));
    player.cleanMoney += payday;
    du($, \`💰 Mauzis Zahltag!: +\${payday} € 💚!\`);
  }
  if (res?.surrendered) {
    const sOut = applySurrenderOutcome($, player, faction || res.faction || 'rival_gang', res.surrenderChoice || 'cash25', (m) => du($, m));
    gu($); vf();
    if (onSurrender) { onSurrender(sOut); return; }
    Ff({
      speaker: player.name,
      portrait: player.portrait,
      headline: sOut.headline,
      text: sOut.text,
    });
    return;
  }
  if (res?.wonFight) {
    if (perks.bisasamPostFightHeal > 0) {
      healPlayer(player, perks.bisasamPostFightHeal);
    }
    const trophyRes = rollCombatVictoryTrophy(faction || res.faction || 'rival_gang', player, de);
    if (onWin) onWin(trophyRes);
  } else {
    const rawDmg = typeof res?.playerHpAfter === 'number'
      ? Math.max(15, Math.min(45, player.hp - Math.min(player.hp, res.playerHpAfter)))
      : 32;
    const dmgRes = applyPlayerDamage($, player, rawDmg, 'Bandenkampf', (m) => du($, m), perks);
    if (onLoss) onLoss(dmgRes);
  }
}
function du(e, t) {`
);

// 5. Add ENDBOSS_BUILDINGS (helmut_huette & werner_hof) to building list ee, pd, draw & pill labels
assertReplace(
  'Add Helmuts Polarlicht-Hütte & Werners Satelliten-Hof to building list ee',
  `      introMausi: \`„Willkommen im Strand-Arsenal von Praia do Barranco! Katana, Railgun oder RPG – was darf’s sein?“\`,
    },
  ],`,
  `      introMausi: \`„Willkommen im Strand-Arsenal von Praia do Barranco! Katana, Railgun oder RPG – was darf’s sein?“\`,
    },
    ...ENDBOSS_BUILDINGS,
  ],`
);

assertReplace(
  'Add endboss buildings to open-lot set pd',
  `    \`strand_waffen\`,
  ]);`,
  `    \`strand_waffen\`,
    \`helmut_huette\`,
    \`werner_hof\`,
  ]);`
);

assertReplace(
  'Draw endboss ground plots',
  `        case \`strand_waffen\`:
          drawBeachWeaponShopGround(e, n, r, Z, Q);
          break;`,
  `        case \`strand_waffen\`:
          drawBeachWeaponShopGround(e, n, r, Z, Q);
          break;
        case \`helmut_huette\`:
        case \`werner_hof\`:
          drawEndbossGround(e, n, r, t.id, Z, Q);
          break;`
);

assertReplace(
  'Draw endboss building facades',
  `        case \`strand_waffen\`:
          drawBeachWeaponShopBuilding(e, n, r, Z, Q);
          break;`,
  `        case \`strand_waffen\`:
          drawBeachWeaponShopBuilding(e, n, r, Z, Q);
          break;
        case \`helmut_huette\`:
        case \`werner_hof\`:
          drawEndbossBuilding(e, n, r, t.id, Z, Q, performance.now() / 1000);
          break;`
);

assertReplace(
  'Prioritize endboss building pills on map',
  `          \`airport_sued\`,
        ]),`,
  `          \`airport_sued\`,
          \`helmut_huette\`,
          \`werner_hof\`,
        ]),`
);

assertReplace(
  'Show dynamic 2x80 unlock status on endboss building pills',
  `f = t.id === \`bleriot\` ? \`Bleriot Rooftop\` : t.id === \`sendling\` ? \`Sendling\` : t.shortLabel,`,
  `f = isEndbossBuilding(t.id) ? getEndbossPillLabel(t.id, r) : t.id === \`bleriot\` ? \`Bleriot Rooftop\` : t.id === \`sendling\` ? \`Sendling\` : t.shortLabel,`
);

// 6. Intercept Cf() for Endboss buildings to display dedicated 2x80 progress & GPS modal
assertReplace(
  'Open dedicated 2x80 Endboss modal when entering helmut_huette or werner_hof',
  `function Cf(e, t = []) {
  if (!$) return;
  let n = fu($);
  if (n.jailTurns > 0 || n.servingJailTurn) return;
  nf(e);`,
  `function Cf(e, t = []) {
  if (!$) return;
  let n = fu($);
  if (n.jailTurns > 0 || n.servingJailTurn) return;
  if (isEndbossBuilding(e.id)) {
    rf();
    let _el = of();
    let _card = document.createElement('div');
    _card.className = 'modal-card';
    _el.appendChild(_card);
    _card.innerHTML = buildEndbossModalHtml(e.id, n, k);
    Bd = bindEndbossModalEvents(_card, e.id, n, {
      onStartFinale: () => {
        af();
        Mf(e, e.id === 'helmut_huette' ? 'helmut_tribute' : 'werner_aluhut_boss', {
          type: e.id === 'helmut_huette' ? 'papa_helmut_endboss' : 'werner_endboss_finale',
        });
      },
      onSetGps: (targetId) => {
        $.gpsTargetBuildingId = targetId;
        zd?.setGpsTarget?.(targetId);
        af();
        du($, \`🧭 GPS gesetzt: \${ee.find((x) => x.id === targetId)?.shortLabel || targetId}\`);
        uf();
      },
      onClose: () => af(),
    });
    return;
  }
  // Check enemy turf toll in 2P mode
  const _tollInfo = checkTurfToll($, e.id, n, (m) => du($, m));
  if (_tollInfo?.paid) {
    $d({
      speaker: _tollInfo.ownerName,
      portrait: n.portrait,
      headline: \`🏴‍☠️ Revier-Wegzoll gezahlt (−\${_tollInfo.toll} €)\`,
      text: \`\${_tollInfo.turfName} gehört aktuell \${_tollInfo.ownerName}!\`,
      instantToast: !0,
      toastBadges: [\`−\${_tollInfo.toll} € Zoll\`],
    });
  }
  nf(e);`
);

// 7. Update Yl() Endboss unlock threshold from 90 -> 80
assertReplace(
  'Update Yl() Endboss threshold to 2x80',
  `function Yl(e) {
  let t = [e.stats.kraft, e.stats.hirn, e.stats.charme].filter((e) => e >= 90).length;
  return {
    unlocked: t >= 2,
    qualifiedCount: t,
    statusText: \`💪 Kraft \${e.stats.kraft}/90 · 🧠 Hirn \${e.stats.hirn}/90 · ✨ Charme \${e.stats.charme}/90\`,
  };
}`,
  `function Yl(e) {
  const _st = getEndbossUnlockStatus(e);
  return {
    unlocked: _st.unlocked,
    qualifiedCount: _st.qualifiedCount,
    statusText: _st.statusText,
  };
}`
);

// 8. State init uu() & migration vu()
assertReplace(
  'Default Kd targetScore to 9000 (Sendling-Standard)',
  `Kd = 5e3,`,
  `Kd = 9e3,`
);

assertReplace(
  'Initialize V2 fields in uu()',
  `return (iu(c, o), s.isAI || iu(c, s), (c.latestTabloid = Oe(c)), c);`,
  `return (_plfEnsureAllV2State(c), iu(c, o), s.isAI || iu(c, s), (c.latestTabloid = Oe(c)), c);`
);

assertReplace(
  'Migrate V2 fields in vu() on save load',
  `(r.latestTabloid ||= Oe(r)),
      r`,
  `(r.latestTabloid ||= Oe(r)),
      _plfEnsureAllV2State(r),
      r`
);

// 9. Economy 2.0: clamp hotMultiplier in mu(), enforce checkWinCondition & SCHEPPERLINGE_MULT in hu()
assertReplace(
  'Clamp hotMultiplier to [1.25, 1.50] inside mu()',
  `function mu(e, t, n) {
  if (t <= 0) return;
  let r = e.hotMoney + t;
  ((e.hotMultiplier = Number(((e.hotMoney * e.hotMultiplier + t * n) / r).toFixed(2))), (e.hotMoney = Math.round(r)));
}`,
  `function mu(e, t, n) {
  if (t <= 0) return;
  const _clamped = clampHotMultiplier(n);
  let r = e.hotMoney + t;
  ((e.hotMultiplier = clampHotMultiplier(Number(((e.hotMoney * clampHotMultiplier(e.hotMultiplier || 1.25) + t * _clamped) / r).toFixed(2)))), (e.hotMoney = Math.round(r)));
}`
);

assertReplace(
  'Update hu() with SCHEPPERLINGE_MULT 1.20 and checkWinCondition(requireFinale)',
  `function hu(e, t, n) {
  if (n <= 0) return 0;
  let r = t.schepperlingeTurns > 0 ? 1.25 : 1,
    i = Math.round(n * r);
  return (
    (t.lovePoints += i),
    t.lovePoints >= e.targetScore &&
      !e.winnerId &&
      ((e.winnerId = t.id),
      F.loveFanfare(),
      du(e, \`👑 SIEG! \${t.name} knackt die \${e.targetScore.toLocaleString(\`de-DE\`)} ❤️ Liebhaberpunkte!\`)),
    i
  );
}`,
  `function hu(e, t, n) {
  if (n <= 0) return 0;
  let r = t.schepperlingeTurns > 0 ? SCHEPPERLINGE_MULT : 1,
    i = Math.round(n * r);
  t.lovePoints += i;
  const _win = checkWinCondition(e, t);
  if (_win.won && !e.winnerId) {
    e.winnerId = t.id;
    F.loveFanfare();
    du(e, \`👑 SIEG! \${t.name} gewinnt mit \${t.lovePoints.toLocaleString(\`de-DE\`)} ❤️!\`);
  } else if (_win.needsFinale && !e._finaleHintLogged) {
    e._finaleHintLogged = !0;
    du(e, \`👑 Ziel-Herzen erreicht! Schließe noch ein Endboss-Finale (2×80) oder den Verlobungsring ab!\`);
  }
  return i;
}`
);

// 10. Monthly turf income in Ou()
assertReplace(
  'Collect monthly gang turf income and sync active Pokemon in Ou()',
  `let a = fu(e),`,
  `let a = fu(e);
  _plfEnsureAllV2State(e);
  if (n) {
    collectMonthlyTurfIncome(e, a, (amt) => mu(a, amt, 1.35), (m) => du(e, m));
  }
  let _unusedOldA =`
);

// Replace orphaned dummy assignment immediately cleanly:
code = code.replace(`let _unusedOldA =\n    o = (a.grapefruitBuffTurns ?? 0) > 0 ? 4 : 0;`, `let o = (a.grapefruitBuffTurns ?? 0) > 0 ? 4 : 0;`);

// 11. Setup Screen: 4.000 / 9.000 / 18.000 Presets + requireFinale Toggle
assertReplace(
  'Update setup screen presets to 4.000 / 9.000 / 18.000 and add requireFinale toggle',
  `        <div style="display:flex; flex-direction:column; gap:8px;">
          <span style="font-size:16px; font-weight:800; color:var(--accent-amber);">2. Ziel-Liebhaberpunkte (❤️)</span>
          <div class="option-row">
            <button class="option-chip \${Kd === 2500 ? \`active\` : \`\`}" data-score="2500" data-hotkey="3">
              <strong>[3] ⚡ Spritztour</strong>
              2.500 ❤️ Punkte
            </button>
            <button class="option-chip \${Kd === 5e3 ? \`active\` : \`\`}" data-score="5000" data-hotkey="4">
              <strong>[4] 🔥 Standard</strong>
              5.000 ❤️ Punkte
            </button>
            <button class="option-chip \${Kd === 1e4 ? \`active\` : \`\`}" data-score="10000" data-hotkey="5">
              <strong>[5] 👑 Episch</strong>
              10.000 ❤️ Punkte
            </button>
          </div>
        </div>`,
  `        <div style="display:flex; flex-direction:column; gap:8px;">
          <span style="font-size:16px; font-weight:800; color:var(--accent-amber);">2. Ziel-Liebhaberpunkte (❤️)</span>
          <div class="option-row">
            <button class="option-chip \${Kd === 4000 ? \`active\` : \`\`}" data-score="4000" data-hotkey="3">
              <strong>[3] ⚡ Feierabend</strong>
              4.000 ❤️ (Preise 0,7×)
            </button>
            <button class="option-chip \${Kd === 9000 ? \`active\` : \`\`}" data-score="9000" data-hotkey="4">
              <strong>[4] 🔥 Standard</strong>
              9.000 ❤️ (3-Akte-Loop)
            </button>
            <button class="option-chip \${Kd === 18000 ? \`active\` : \`\`}" data-score="18000" data-hotkey="5">
              <strong>[5] 👑 Episch</strong>
              18.000 ❤️ (Imperium)
            </button>
          </div>
          <button id="setup-toggle-finale" type="button" class="btn \${(window.__PLF_REQ_FINALE__ ?? (Kd >= 9000)) ? 'btn-emerald' : ''}" style="padding:7px 14px; font-size:13.5px; align-self:flex-start;">
            🏆 Story-Finale als Pflicht-Krönung: \${(window.__PLF_REQ_FINALE__ ?? (Kd >= 9000)) ? 'AN (Endboss 2×80 oder Verlobungsring)' : 'AUS'}
          </button>
        </div>`
);

assertReplace(
  'Wire #setup-toggle-finale and save requireFinale on new game',
  `    Rd.querySelectorAll(\`[data-score]\`).forEach((e) => {
      e.addEventListener(\`click\`, () => {
        ((Kd = Number(e.dataset.score)), ff());
      });
    }),
    Rd.querySelector(\`#start-new-btn\`)?.addEventListener(\`click\`, () => {
      ((Vd &&= (Vd(), null)),
        lu(qd),
        F.loveFanfare(),
        ($ = uu(Gd, Kd, qd)),`,
  `    Rd.querySelectorAll(\`[data-score]\`).forEach((e) => {
      e.addEventListener(\`click\`, () => {
        Kd = Number(e.dataset.score);
        window.__PLF_REQ_FINALE__ = Kd >= 9000;
        ff();
      });
    }),
    Rd.querySelector(\`#setup-toggle-finale\`)?.addEventListener(\`click\`, () => {
      const _cur = window.__PLF_REQ_FINALE__ ?? (Kd >= 9000);
      window.__PLF_REQ_FINALE__ = !_cur;
      ff();
    }),
    Rd.querySelector(\`#start-new-btn\`)?.addEventListener(\`click\`, () => {
      ((Vd &&= (Vd(), null)),
        lu(qd),
        F.loveFanfare(),
        ($ = uu(Gd, Kd, qd)),
        ($.requireFinale = window.__PLF_REQ_FINALE__ ?? (Kd >= 9000)),
        ($.priceScale = Kd <= 4000 ? 0.7 : 1.0),`
);

// 12. Real Pedestrians in Overworld (V2-M1) — NO speech bubbles!
assertReplace(
  'Use real known characters in spawnInitialPedestrians()',
  `    spawnInitialPedestrians() {
      ((this.pedestrians = []), this.pedestrianMeta.clear());`,
  `    spawnInitialPedestrians() {
      const _real = spawnRealPedestrians(H, ee, (wx, wy) => ad(wx, wy), Math.random);
      this.pedestrians = _real.pedestrians;
      this.pedestrianMeta = _real.meta;
      return;
      ((this.pedestrians = []), this.pedestrianMeta.clear());`
);

assertReplace(
  'Draw real pedestrian nametag badge without speech bubbles',
  `        (Tt(e, s, c, o.heading, \`civilian\`, o.walkPhase, !0, t * 1e3, 0.78, l),
          o.bubbleText && o.bubbleTimer > 0 && this.drawMiniSpeechBubble(e, s, c - 20, o.bubbleText));`,
  `        (Tt(e, s, c, o.heading, \`civilian\`, o.walkPhase, !0, t * 1e3, 0.78, l),
          o.isRealCharacter && drawRealPedestrianBadge(e, o, s, c, this.camScale));`
);

assertReplace(
  'Disable random pedestrian bubbleText in stepPedestrians',
  `(o.bubbleText = Ju[Math.floor(Math.random() * Ju.length)]),
          (o.bubbleTimer = 2)),`,
  `(o.bubbleText = null),
          (o.bubbleTimer = 0)),`
);

// 13. Wild Pokémon & Buddy drawing + click/action catching on Overworld
assertReplace(
  'Draw wild Pokémon & active buddy Pokémon on Overworld',
  `        this.drawPlayerTokens(i, n, r),`,
  `        drawWildPokemonOnMap(i, n, r, this.camX, this.camY, this.camScale),
        this.drawPlayerTokens(i, n, r),`
);

assertReplace(
  'Draw active buddy Pokémon behind player token',
  `a.activeDisguise && (a.disguiseTurns || 0) > 0 && drawPlayerDisguiseOverlay(e, t, n, r.heading, a.activeDisguise, i === 'foot' ? 1.05 : 0.92);`,
  `a.activeDisguise && (a.disguiseTurns || 0) > 0 && drawPlayerDisguiseOverlay(e, t, n, r.heading, a.activeDisguise, i === 'foot' ? 1.05 : 0.92);
      if (a.activePokemon?.length) drawOverworldBuddyPokemon(e, a, o, 140);`
);

assertReplace(
  'Launch Pokémon catch minigame on primary action near wild Pokémon',
  `      let u = this.findNearbyBuilding(a, 1.35);
      if (u) i?.onEnterBuildingZone?.(u);`,
  `      let _wp = findNearbyWildPokemon(e, a, 1.45);
      if (_wp && (e.players[e.activePlayerIndex]?.pokeballs?.pokeball > 0 || e.players[e.activePlayerIndex]?.pokeballs?.superball > 0)) {
        _plfLaunchPokemonCatch(_wp);
        return;
      }
      let u = this.findNearbyBuilding(a, 1.35);
      if (u) i?.onEnterBuildingZone?.(u);`
);

// 14. Hook Wardrobe Outfit rendering into Tt() for prollo & mausi (incl. Tobi Handrücken tattoo!)
assertReplace(
  'Render active Wardrobe outfit & Tobi Handrücken tattoo inside Tt()',
  `  else if (i === \`prollo\`)`,
  `  else if (i === \`prollo\` || i === \`mausi\`) {
    const _ovPl = $ ? $.players.find((p) => p.id === i) : null;
    const _ovId = l?.outfitId || (_ovPl ? resolveEffectiveOutfitId(_ovPl, null, _ovPl.y) : 'streetwear');
    drawHeroOutfitSprite(e, i, _ovId, { walkSwing: g, timeMs: s, showDetails: f });
  } else if (false)`
);

// Also hide legacy mausi else-if block cleanly? Wait — the line right after `else if (i === prollo)` is `else if (i === mausi)`.
// Let's handle it cleanly by changing `else if (i === \`mausi\`)` to `else if (false && i === \`mausi\`)` so both prollo & mausi strictly use drawHeroOutfitSprite!
assertReplace(
  'Route legacy mausi branch cleanly to drawHeroOutfitSprite',
  `else if (i === \`mausi\`) {`,
  `else if (false && i === \`mausi\`) {`
);

// 15. Strict Clean-Money checks & Economy 2.0 in Lu() and Hu()
assertReplace(
  'Require cleanMoney only for legal car purchase in autohaus',
  `disabled: a || r.cleanMoney + r.hotMoney < i,`,
  `disabled: a || !canAffordClean(r, i),`
);
assertReplace(
  'Deduct cleanMoney only in buycar_',
  `    (bu(i, s, !1), (i.vehicleId = r));`,
  `    if (!payCleanOnly(i, s)) return { speaker: t.npcName, portrait: t.npcPortrait, headline: '💚 Nur Sauberes Geld!', text: 'Siggi braucht sauberes Geld! Wasch erst heißes Geld im Pfandhaus/UV-Labor.' };
    i.vehicleId = r;`
);

assertReplace(
  'Require cleanMoney only for legal bike purchase in flohmarkt',
  `disabled: i || r.cleanMoney + r.hotMoney < n,`,
  `disabled: i || !canAffordClean(r, n),`
);
assertReplace(
  'Deduct cleanMoney only in buy_bike_flohmarkt',
  `      (bu(i, r, !1), (i.vehicleId = \`fahrrad\`));`,
  `      if (!payCleanOnly(i, r)) return { speaker: t.npcName, portrait: t.npcPortrait, headline: '💚 Nur Sauberes Geld!', text: 'Ehrlicher Kauf verlangt sauberes Geld.' };
      i.vehicleId = \`fahrrad\`;`
);

assertReplace(
  'Deduct cleanMoney only for bill payment in ku()',
  `return bu(e, r.amount, !1) ? (e.bills.splice(n, 1), F.cashRegister(), !0) : !1;`,
  `return payCleanOnly(e, r.amount) ? (e.bills.splice(n, 1), F.cashRegister(), !0) : !1;`
);

assertReplace(
  'Require cleanMoney only for TUM math blitz',
  `disabled: r.cleanMoney + r.hotMoney < i,`,
  `disabled: !canAffordClean(r, i),`
);
assertReplace(
  'Deduct cleanMoney only in tum_math_blitz & cap minor love',
  `      bu(i, Math.round(180 * o));
      let n = r ? 18 : 6;
      i.stats.hirn = Math.min(100, i.stats.hirn + n);
      let a = r ? hu(e, i, 190) : 0;`,
  `      if (!payCleanOnly(i, Math.round(180 * o))) return { speaker: t.npcName, portrait: t.npcPortrait, headline: '💚 Sauberes Geld nötig!', text: 'Studiengebühren an der TUM nur in sauberem Geld!' };
      let n = r ? 18 : 6;
      i.stats.hirn = Math.min(100, i.stats.hirn + n);
      let a = r ? hu(e, i, scaleActivityLove(190, 'minor')) : 0;`
);

assertReplace(
  'Require cleanMoney only for MediaMarkt legal buys',
  `if ((c ? (i.hotMoney -= s) : bu(i, s, !1), F.cashRegister(), a.grantsPoliceScanner))`,
  `if (!payCleanOnly(i, s)) return { speaker: t.npcName, portrait: t.npcPortrait, headline: '💚 Nur Sauberes Geld an der Kasse!', text: 'Bei MediaMarkt musst du sauber zahlen (oder heißes Geld vorher waschen)!' };
    if ((F.cashRegister(), a.grantsPoliceScanner))`
);

assertReplace(
  'Rebalance autohaus_weld_kugel menu (450€ clean, ~750❤️)',
  `      let o = Math.round(260 * l);
      u.push({
        id: \`autohaus_weld_kugel\`,
        activityId: \`welding_diy\`,
        title: \`🔮 Schweißbrenner-Werkstatt: Metall-Einheitskugel schmieden\`,
        desc: \`Schweiße in Siggis Werkstatt eure handgeschmiedete Liebes-Einheitskugel für Sendling!\`,
        tag: \`\${o} € · 🎮 SCHWEISSEN\`,
        badges: [
          { text: \`-\${o} € & -18 En.\`, tone: \`amber\` },
          { text: \`🔮 ~1.875 ❤️ Unikat\`, tone: \`emerald\` },
        ],
        cutsceneOneLiner: \`„Schutzmaske runter – heute schweißen wir zwei Hälften zur ewigen Einheitskugel!“\`,
        disabled: r.energy < 18 || r.cleanMoney + r.hotMoney < o,`,
  `      let o = Math.round(450 * l);
      u.push({
        id: \`autohaus_weld_kugel\`,
        activityId: \`welding_diy\`,
        title: \`🔮 Schweißbrenner-Werkstatt: Metall-Einheitskugel schmieden\`,
        desc: \`Schweiße in Siggis Werkstatt eure handgeschweißte Liebes-Einheitskugel für Sendling!\`,
        tag: \`\${o} € 💚 · 🎮 SCHWEISSEN\`,
        badges: [
          { text: \`💚 -\${o} €\`, tone: \`amber\` },
          { text: \`🔮 ~750 ❤️ Unikat\`, tone: \`emerald\` },
        ],
        cutsceneOneLiner: \`„Schutzmaske runter – heute schweißen wir zwei Hälften zur ewigen Einheitskugel!“\`,
        disabled: !canAffordClean(r, o),`
);

assertReplace(
  'Rebalance autohaus_weld_kugel Hu() payout to 450€ clean & 750 ❤️',
  `    case \`autohaus_weld_kugel\`:
      return (
        bu(i, Math.round(260 * o), !1),
        (i.energy = Math.max(0, i.energy - 18)),
        r
          ? (i.inventory.push({
              id: \`einheitskugel_\${Date.now()}\`,
              name: \`Handgeschweißte Metall-Einheitskugel (x²+y²+z² ≤ 1)\`,
              emoji: \`🔮\`,
              baseLovePoints: 1250,
              multiplier: 1.5,
              isHot: !1,
              storyNote: \`Mit Funkenflug & blau-türkisem Glanz eigenhändig für dich geschweißt!\`,
            }),`,
  `    case \`autohaus_weld_kugel\`:
      if (!payCleanOnly(i, Math.round(450 * o))) return { speaker: t.npcName, portrait: t.npcPortrait, headline: '💚 Nur Sauberes Geld!', text: 'Werkstatt-Material kostet sauberes Geld!' };
      return (
        r
          ? (i.inventory.push({
              id: \`einheitskugel_\${Date.now()}\`,
              name: \`Handgeschweißte Metall-Einheitskugel (x²+y²+z² ≤ 1)\`,
              emoji: \`🔮\`,
              baseLovePoints: 600,
              multiplier: 1.25,
              isHot: !1,
              storyNote: \`Mit Funkenflug & blau-türkisem Glanz eigenhändig für dich geschweißt!\`,
            }),`
);

// 16. Track Verlobungsring delivery & apply outfit date bonus on deliver_gifts
assertReplace(
  'Apply outfit date bonus & mark Verlobungsring delivered in deliver_gifts',
  `      for (let e of i.inventory) {
        let r = Math.round(e.baseLovePoints * e.multiplier);
        ((t += r), n.push(\`\${e.emoji} \${e.name} (\${e.multiplier}×) → +\${r} ❤️\`));
      }
      i.inventory = [];
      let r = hu(e, i, t);`,
  `      const _ob = getOutfitDateBonus(i, 'sendling', i.y);
      for (let e of i.inventory) {
        if (e.id === 'verlobungsring') i.deliveredVerlobungsring = !0;
        let _m = e.isHot ? clampHotMultiplier(e.multiplier) : Math.min(1.25, e.multiplier || 1);
        let r = Math.round(e.baseLovePoints * _m * _ob);
        ((t += r), n.push(\`\${e.emoji} \${e.name} (\${_m.toFixed(2)}×\${_ob > 1 ? ' · Outfit +10%' : ''}) → +\${r} ❤️\`));
      }
      i.inventory = [];
      let r = hu(e, i, t);`
);

// 17. Replace Energie bar with Gesundheit (HP) in vf() cockpit HUD + Medikit/Wardrobe/Pokémon pills
assertReplace(
  'Replace Energie bar with Gesundheit (HP) in cockpit HUD vf()',
  `      <div class="cockpit-stat-row">
        <span class="cockpit-stat-icon">⚡</span>
        <div class="cockpit-stat-bar-outer">
          <div class="cockpit-stat-bar-fill fill-energy" style="width:\${x}%;"></div>
          <span class="cockpit-stat-bar-label">Energie</span>
        </div>
        <span class="cockpit-stat-num" style="color:#4ade80;">\${e.energy}</span>
      </div>`,
  `      <div class="cockpit-stat-row">
        <span class="cockpit-stat-icon">🩺</span>
        <div class="cockpit-stat-bar-outer">
          <div class="hp-bar-fill \${(e.hp ?? 100) <= 30 ? 'is-low' : (e.hp ?? 100) <= 60 ? 'is-mid' : ''}" style="width:\${Math.max(0, Math.min(100, Math.round(((e.hp ?? 100) / (e.maxHp || 100)) * 100)))}%;"></div>
          <span class="cockpit-stat-bar-label">Gesundheit</span>
        </div>
        <span class="cockpit-stat-num" style="color:\${(e.hp ?? 100) <= 30 ? '#fb7185' : '#4ade80'};">\${e.hp ?? 100}</span>
      </div>`
);

assertReplace(
  'Add Medikit, Wardrobe, and Pokémon buddy pills to cockpit quick strip',
  `    <div class="cockpit-quick-strip">\${renderCockpitGangStrip(e, de, k)}\${C.join(\`\`)}</div>`,
  `    <div class="cockpit-quick-strip">\${renderCockpitGangStrip(e, de, k)}
      \${(e.medikits || 0) > 0 && (e.hp ?? 100) < (e.maxHp || 100) ? \`<button id="hud-medikit-btn" class="cockpit-mini-pill" title="Medikit nutzen (+45 HP)">🩹 Medikit (\${e.medikits})</button>\` : ''}
      <button id="hud-open-wardrobe" class="cockpit-mini-pill" title="Kleiderschrank &amp; Outfits">👗 Outfit</button>
      <button id="hud-open-pokebox" class="cockpit-mini-pill pokemon-slot-pill" title="Pokémon-Box &amp; Team (\${(e.activePokemon || []).length}/2)">🔴 \${(e.activePokemon || []).length}/2</button>
    \${C.join(\`\`)}</div>`
);

assertReplace(
  'Bind cockpit Medikit, Wardrobe, and Pokémon Box buttons',
  `    S.querySelector(\`#hud-open-gang\`)?.addEventListener(\`click\`, () => {
      mf(!1, !1, 'gang');
    }),`,
  `    S.querySelector(\`#hud-open-gang\`)?.addEventListener(\`click\`, () => {
      mf(!1, !1, 'gang');
    }),
    S.querySelector(\`#hud-medikit-btn\`)?.addEventListener(\`click\`, () => {
      const _mr = useMedikit(e);
      if (_mr.ok) {
        F.loveFanfare();
        du($, \`🩹 \${e.name} nutzt ein Medikit (+\${_mr.healed} HP → \${_mr.hp} HP)!\`);
        gu($); vf();
      }
    }),
    S.querySelector(\`#hud-open-wardrobe\`)?.addEventListener(\`click\`, () => {
      _plfOpenWardrobe(e);
    }),
    S.querySelector(\`#hud-open-pokebox\`)?.addEventListener(\`click\`, () => {
      _plfOpenPokemonBox(e);
    }),`
);

// 18. Healing hooks (dinner_1930, oma_thea, hotel_lazarett_)
assertReplace(
  'Heal +40 HP on Sendling 19:30 dinner',
  `    case \`dinner_1930\`:
      return (
        (i.energy = i.maxEnergy),
        {
          speaker: a.name,
          portrait: a.portrait,
          headline: \`🥗 19:30-Uhr-Dinner: 100 % Energie!\`,
          text: \`Frisch gestärkt für die nächste Runde!\`,
          instantToast: !0,
          toastBadges: [\`🥗 100 % Energie!\`],
        }
      );`,
  `    case \`dinner_1930\`:
      healPlayer(i, 40);
      return {
        speaker: a.name,
        portrait: a.portrait,
        headline: \`🥗 19:30-Uhr-Dinner: +40 HP Gesundheit!\`,
        text: \`Frisch gestärkt für die nächste Runde (\${i.hp}/\${i.maxHp} HP)!\`,
        instantToast: !0,
        toastBadges: [\`🩺 +40 HP!\`],
      };`
);

assertReplace(
  'Heal +35 HP on Oma Theas Grapefruit',
  `        (i.grapefruitBuffTurns = 3),
        (i.stepsLeft += 4),`,
  `        healPlayer(i, 35),
        (i.grapefruitBuffTurns = 3),
        (i.stepsLeft += 4),`
);

assertReplace(
  'Heal 100% HP at Hotel Gang-Lazarett',
  `    i.energy = Math.min(i.maxEnergy, i.energy + 30);`,
  `    healPlayer(i, 100);`
);

// 19. Add Sendling Wardrobe, Pokémon Box, 2v2 Duel, Medikit & Handcuffs-Night menu items
assertReplace(
  'Inject Wardrobe, Pokémon Box, 2v2 Duel, Medikit & Handcuffs-Night into Sendling menu',
  `    case \`sendling\`:
      (r.inventory.length > 0 &&`,
  `    case \`sendling\`:
      (ensurePlayerHealth(r), ensurePokemonState(r), ensureWardrobeState(r),
      hasTrophy(r, 'police_handcuffs') &&
        u.push({
          id: 'redeem_handcuffs_night',
          title: '🔒 Abgenommene Polizei-Handschellen einlösen (Freche Nacht!)',
          desc: 'Besondere Nacht mit deinem Schatz in Sendling (+420 ❤️ & 2 Rd. Schepperlinge)!',
          tag: '🔥 TROPHÄE',
          badges: [{ text: '❤️ +420+', tone: 'emerald' }, { text: '🦋 2 Rd. Buff', tone: 'amber' }],
        }),
      u.push(
        {
          id: 'open_wardrobe_modal',
          title: '👗 Kleiderschrank & Outfits wechseln',
          desc: \`Aktuell: \${OUTFIT_CATALOG[r.id]?.[r.outfitId]?.label || r.outfitId} · Auto-Wechsel: \${r.autoOutfit ? 'AN' : 'AUS'}\`,
          tag: 'OUTFIT',
          badges: [{ text: '✨ +10 % Date-❤️', tone: 'ocean' }],
        },
        {
          id: 'open_pokemon_box',
          title: \`🔴 Pokémon-Box & Team (\${(r.activePokemon || []).length}/2 aktiv · \${(r.pokemonBox || []).length}/14)\`,
          desc: 'Wähle bis zu 2 Gen-1-Begleiter für Bandenkampf, LF2 & Love Worms!',
          tag: 'POKÉMON',
          badges: [{ text: \`\${(r.pokemonBox || []).length}/14 Dex\`, tone: 'amber' }],
        },
        {
          id: 'start_pokemon_duel',
          title: '⚔️ 2v2 Pokémon-Duell im Sendlinger Wohnzimmer',
          desc: 'Kämpfe mit deinem Team gegen 2 rivalisierende Gen-1-Pokémon!',
          tag: '2v2 DUELL',
          badges: [{ text: '💚 +160 €', tone: 'emerald' }, { text: '❤️ +140', tone: 'ocean' }],
        },
        {
          id: 'buy_medikit',
          title: '🩹 Apotheken-Medikit kaufen (+45 HP)',
          desc: \`Heilt unterwegs sofort +45 Gesundheit (Besitz: \${r.medikits || 0}).\`,
          tag: \`\${Math.round(140 * l)} € 💚\`,
          badges: [{ text: '🩺 +45 HP', tone: 'emerald' }],
          disabled: !canAffordClean(r, Math.round(140 * l)),
        }
      ),
      r.inventory.length > 0 &&`
);

// 20. Add Pokéball/Superball/Berry shop submenu in flohmarkt & strand_waffen
assertReplace(
  'Add Pokéball shop items in flohmarkt menu',
  `        {
          id: \`buy_bike_flohmarkt\`,`,
  `        {
          id: 'submenu_pokeshop',
          title: '🔴 Pokébälle, Superbälle & Himmihbeeren',
          desc: 'Fange bis zu 14 Gen-1-Pokémon (max. 2 aktiv im Kampf)!',
          tag: 'POKÉ-SHOP ▸',
          badges: [{ text: \`🔴 \${r.pokeballs?.pokeball || 0}\`, tone: 'coral' }, { text: \`🔵 \${r.pokeballs?.superball || 0}\`, tone: 'ocean' }],
          submenuTitle: '🔴 Poké-Shop am Flohmarkt',
          submenuChoices: Object.values(POKE_ITEMS).map((it) => {
            const p = Math.round(it.price * l);
            return {
              id: \`buy_pokeitem_\${it.id}\`,
              title: \`\${it.emoji} \${it.name} kaufen\`,
              desc: \`\${it.desc} (Besitz: \${r.pokeballs?.[it.id] || 0})\`,
              tag: \`\${p} €\`,
              badges: [{ text: \`-\${p} €\`, tone: 'amber' }],
              disabled: !canAffordUnderworld(r, p),
            };
          }),
        },
        {
          id: \`buy_bike_flohmarkt\`,`
);

// 21. Handle new Hu() cases (wardrobe, pokemon box/duel, medikit, handcuffs, poke items)
assertReplace(
  'Handle V2 Hu() actions (Handcuffs, Wardrobe, Pokémon, Medikit)',
  `  switch (n) {`,
  `  if (n === 'open_wardrobe_modal') {
    setTimeout(() => _plfOpenWardrobe(i), 0);
    return { speaker: i.name, portrait: i.portrait, headline: '👗 Kleiderschrank geöffnet', text: '', instantToast: !0, toastBadges: ['Outfit'] };
  }
  if (n === 'open_pokemon_box') {
    setTimeout(() => _plfOpenPokemonBox(i), 0);
    return { speaker: i.name, portrait: i.portrait, headline: '🔴 Pokémon-Box geöffnet', text: '', instantToast: !0, toastBadges: ['Pokédex'] };
  }
  if (n === 'start_pokemon_duel') {
    setTimeout(() => _plfLaunchPokemonDuel(i), 0);
    return { speaker: i.name, portrait: i.portrait, headline: '⚔️ Pokémon-Duell startet!', text: '', instantToast: !0, toastBadges: ['2v2'] };
  }
  if (n === 'redeem_handcuffs_night') {
    const _ob = getOutfitDateBonus(i, 'sendling', i.y);
    const _hr = redeemHandcuffsNight(e, i, (amt) => hu(e, i, amt), (m) => du(e, m), _ob);
    F.loveFanfare();
    return { speaker: a.name, portrait: a.portrait, headline: _hr.headline, text: _hr.text };
  }
  if (n === 'buy_medikit') {
    const _mc = Math.round(140 * o);
    if (!payCleanOnly(i, _mc)) return { speaker: t.npcName, portrait: t.npcPortrait, headline: '💚 Sauberes Geld nötig!', text: 'Medikits kosten sauberes Geld.' };
    ensurePlayerHealth(i);
    i.medikits = (i.medikits || 0) + 1;
    F.cashRegister();
    return { speaker: i.name, portrait: i.portrait, headline: '🩹 Medikit eingepackt!', text: \`Du besitzt jetzt \${i.medikits} Medikit(s) (+45 HP).\`, instantToast: !0, toastBadges: ['🩹 +1 Medikit', \`-\${_mc} €\`] };
  }
  if (n.startsWith('buy_pokeitem_')) {
    const _pid = n.replace('buy_pokeitem_', '');
    const _pi = POKE_ITEMS[_pid];
    if (_pi) {
      const _pc = Math.round(_pi.price * o);
      if (payUnderworld(i, _pc).ok) {
        ensurePokemonState(i);
        i.pokeballs[_pid] = (i.pokeballs[_pid] || 0) + 1;
        F.cashRegister();
        return { speaker: t.npcName, portrait: t.npcPortrait, headline: \`\${_pi.emoji} \${_pi.name} gekauft!\`, text: \`Bestand: \${i.pokeballs[_pid]} Stück.\`, instantToast: !0, toastBadges: [\`\${_pi.emoji} +1\`, \`-\${_pc} €\`] };
      }
    }
  }
  switch (n) {`
);

// 22. Police-Kelle auto-bypass at roadblocks
assertReplace(
  'Bypass police roadblock automatically with Polizei-Kelle trophy',
  `: (xu(i, n, r), { triggerPoliceRoadblockExcuse: !0 }))`,
  `: hasTrophy(t, 'police_kelle')
    ? (consumeTrophy(t, 'police_kelle'), xu(i, n, r), du(e, \`🚔 \${t.name} winkt sich mit der abgenommenen Polizei-Kelle gratis durch!\`), {})
    : (xu(i, n, r), { triggerPoliceRoadblockExcuse: !0 }))`
);

// 23. Wire HP, Surrender, Trophies & Turf Claiming into Gang Combat callbacks
assertReplace(
  'Wire turf claim, HP damage, surrender & trophy into turf_gang_fight',
  `          if (res.wonFight) {
            let total = (n.rewardCash || 520) + (res.bonusCash || 0);
            mu(r, total, 1.9);
            let love = hu($, r, 120);
            r.wantedLevel = Math.min(5, r.wantedLevel + 1);
            let lootNote = res.lootedWeapons?.length ? \`\\n🎁 Jackpot-Beutewaffe: \${res.lootedWeapons.map((id) => de[id]?.name || id).join(', ')}!\` : '';
            du($, \`⚔️ \${r.name} gewinnt den Revier-Bandenkampf (+\${total} € 🔥 & +\${love} ❤️)!\`);
            gu($); vf();
            Ff({ speaker: r.name, portrait: r.portrait, headline: \`🏆 REVIERKAMPF GEWONNEN! (+\${total} € 🔥)\`, text: \`\${res.summary}\\n💘 +\${love} Liebhaber-Punkte!\${lootNote}\` });
          } else {
            let loss = Math.min(r.cleanMoney, 150);
            r.cleanMoney -= loss;
            gu($); vf();
            Ff({ speaker: 'Rivalen-Boss', portrait: 'donLuigi', headline: '🤕 REVIERKAMPF VERLOREN', text: \`Die rivalisierende Bande war zu stark (-\${loss} € Verbandszeug). Verbessere Waffen & Crew!\` });
          }`,
  `          _plfApplyCombatOutcome(r, res, 'rival_gang', {
            onWin: (trophyRes) => {
              let total = (n.rewardCash || 520) + (res.bonusCash || 0);
              mu(r, total, 1.45);
              let love = hu($, r, scaleActivityLove(120, 'minor'));
              const _turf = claimTurf($, e.id || (n.arena === 'beach_barranco' ? 'strand_waffen' : 'hafenpub'), r);
              r.wantedLevel = Math.min(5, r.wantedLevel + 1);
              let lootNote = res.lootedWeapons?.length ? \`\\n🎁 Jackpot-Beutewaffe: \${res.lootedWeapons.map((id) => de[id]?.name || id).join(', ')}!\` : '';
              let turfNote = _turf ? \`\\n🏴‍☠️ Revier gesichert: \${_turf.name} (+\${_turf.income} € 🔥/Monat)!\` : '';
              du($, \`⚔️ \${r.name} gewinnt den Revierkampf (+\${total} € 🔥)!\`);
              gu($); vf();
              Ff({ speaker: r.name, portrait: r.portrait, headline: \`🏆 REVIERKAMPF GEWONNEN! (+\${total} € 🔥)\`, text: \`\${res.summary}\\n💘 +\${love} ❤️\${turfNote}\${lootNote}\${trophyRes?.summaryLine ? \`\\n\${trophyRes.summaryLine}\` : ''}\` });
            },
            onLoss: (dmgRes) => {
              gu($); vf();
              Ff({ speaker: 'Rivalen-Boss', portrait: 'donLuigi', headline: dmgRes.knockedOut ? '🏥 K.O. – NOTAUFNAHME!' : '🤕 REVIERKAMPF VERLOREN', text: dmgRes.knockedOut ? dmgRes.koSummary : \`Du hast −\${dmgRes.damageTaken} HP erlitten (jetzt \${dmgRes.newHp} HP).\` });
            },
          });`
);

assertReplace(
  'Wire HP damage, surrender & trophy into street gang combat callback',
  `        if (res?.wonFight) {
          let _cash = def.rewardCash + (res.bonusCash || 0);
          mu(_pl, _cash, 1.9);
          let _lv = hu($, _pl, def.loveBonus);
          let _lootNote = res.lootedWeapons?.length ? \`\\n🎁 Jackpot-Beutewaffe: \${res.lootedWeapons.map((id) => de[id]?.name || id).join(', ')}!\` : '';
          du($, \`🏆 \${_pl.name} besiegt \${def.name}: +\${_cash} € 🔥 & +\${_lv} ❤️!\`);
          gu($); vf();
          if (!$.winnerId) {
            Ff({
              speaker: _pl.name,
              portrait: _pl.portrait,
              headline: \`🏆 \${def.name.toUpperCase()} BESIEGT! (+\${_cash} € 🔥)\`,
              text: \`\${res.summary || 'Starker Sieg!'}\\n💘 +\${_lv} Liebhaber-Punkte!\${_lootNote}\`,
            });
          }
        } else {
          _pl.energy = Math.max(0, (_pl.energy || 20) - 20);
          du($, \`🤕 \${def.name} hat \${_pl.name} aufgemischt (−20 ⚡ En.)!\`);
          gu($); vf();
          if (!$.winnerId) {
            Ff({
              speaker: def.name,
              portrait: _pl.portrait,
              headline: \`🤕 \${def.name.toUpperCase()} WAR ZU STARK!\`,
              text: \`\${res?.summary || 'Rückzug aus dem Straßenkampf.'}\\n⚡ −20 Energie. Verbessere Waffen &amp; Crew!\`,
            });
          }
        }`,
  `        _plfApplyCombatOutcome(_pl, res, def.faction, {
          onWin: (trophyRes) => {
            let _cash = def.rewardCash + (res.bonusCash || 0);
            mu(_pl, _cash, 1.45);
            let _lv = hu($, _pl, scaleActivityLove(def.loveBonus, 'minor'));
            let _lootNote = res.lootedWeapons?.length ? \`\\n🎁 Jackpot-Beutewaffe: \${res.lootedWeapons.map((id) => de[id]?.name || id).join(', ')}!\` : '';
            du($, \`🏆 \${_pl.name} besiegt \${def.name}: +\${_cash} € 🔥!\`);
            gu($); vf();
            if (!$.winnerId) {
              Ff({
                speaker: _pl.name,
                portrait: _pl.portrait,
                headline: \`🏆 \${def.name.toUpperCase()} BESIEGT! (+\${_cash} € 🔥)\`,
                text: \`\${res.summary || 'Starker Sieg!'}\\n💘 +\${_lv} ❤️\${_lootNote}\${trophyRes?.summaryLine ? \`\\n\${trophyRes.summaryLine}\` : ''}\`,
              });
            }
          },
          onLoss: (dmgRes) => {
            gu($); vf();
            if (!$.winnerId) {
              Ff({
                speaker: def.name,
                portrait: _pl.portrait,
                headline: dmgRes.knockedOut ? '🏥 K.O. – NOTAUFNAHME!' : \`🤕 \${def.name.toUpperCase()} WAR ZU STARK!\`,
                text: dmgRes.knockedOut ? dmgRes.koSummary : \`\${res?.summary || 'Rückzug.'}\\n🩺 −\${dmgRes.damageTaken} HP (jetzt \${dmgRes.newHp} HP).\`,
              });
            }
          },
        });`
);

assertReplace(
  'Wire Police combat trophy (Handschellen/Kelle) & surrender/HP',
  `          if ((af(), $)) {
            if (n.wonFight) {
              let bonus = n.bonusCash || 0;
              if (bonus > 0) mu(t, bonus, 1.9);
              let lootNote = n.lootedWeapons?.length ? \`\\n🎁 Jackpot-Beutewaffe abgegriffen: \${n.lootedWeapons.map((id) => de[id]?.name || id).join(', ')}!\` : '';
              let wl = Math.max(1, Math.ceil(e.severity / 2));
              ((t.wantedLevel = Math.min(5, t.wantedLevel + wl)),
                du($, \`🔫 \${t.name} schlägt sich frei (+\${wl} ⭐\${bonus > 0 ? \` · +\${bonus} € 🔥\` : ''})!\`),
                gu($),
                vf(),
                Ff({
                  speaker: t.name,
                  portrait: t.portrait,
                  headline: \`🔫 FREIGEKÄMPFT! Du bleibst auf freiem Fuß (+\${wl} ⭐)!\`,
                  text: \`Mit \${de[t.equippedWeapon].name} und deiner Gang hast du die Gegenseite überwältigt! Fahndungslevel: \${t.wantedLevel} ⭐.\${bonus > 0 ? \`\\n💰 Jackpot-Beute: +\${bonus} € 🔥!\` : ''}\${lootNote}\`,
                }));
            } else {`,
  `          if ((af(), $)) {
            if (n.surrendered) {
              const _so = applySurrenderOutcome($, t, e.faction || 'police', n.surrenderChoice || 'police_jail', (m) => du($, m));
              gu($); vf();
              Ff({ speaker: 'Kommissar Obermeier', portrait: 'obermeier', headline: _so.headline, text: _so.text });
              return;
            }
            if (n.wonFight) {
              const _tr = rollCombatVictoryTrophy(e.faction || 'police', t, de);
              let bonus = n.bonusCash || 0;
              if (bonus > 0) mu(t, bonus, 1.45);
              let lootNote = n.lootedWeapons?.length ? \`\\n🎁 Jackpot-Beutewaffe abgegriffen: \${n.lootedWeapons.map((id) => de[id]?.name || id).join(', ')}!\` : '';
              let wl = Math.max(1, Math.ceil(e.severity / 2));
              ((t.wantedLevel = Math.min(5, t.wantedLevel + wl)),
                du($, \`🔫 \${t.name} schlägt sich frei (+\${wl} ⭐\${bonus > 0 ? \` · +\${bonus} € 🔥\` : ''})!\`),
                gu($),
                vf(),
                Ff({
                  speaker: t.name,
                  portrait: t.portrait,
                  headline: \`🔫 FREIGEKÄMPFT! Du bleibst auf freiem Fuß (+\${wl} ⭐)!\`,
                  text: \`Mit \${de[t.equippedWeapon].name} und deiner Gang hast du die Gegenseite überwältigt! Fahndungslevel: \${t.wantedLevel} ⭐.\${bonus > 0 ? \`\\n💰 Jackpot-Beute: +\${bonus} € 🔥!\` : ''}\${lootNote}\${_tr?.summaryLine ? \`\\n\${_tr.summaryLine}\` : ''}\`,
                }));
            } else {`
);

// 24. Disable peaceful energy gates (keep player.energy synced at 100 in ensurePlayerHealth)
replaceAllSafe('Relax legacy energy gate checks in Ru()/Lu() (HP replaces energy)', 'r.energy < ', 'false && r.energy < ');

// 25. Add V2 test helpers onto window.__PLF_API__
assertReplace(
  'Expose V2 M1-M3 test hooks on window.__PLF_API__',
  `  launchWormsUnarmedTest: () => {`,
  `  openWardrobeTest: () => { if (!$) return null; _plfOpenWardrobe(fu($)); return true; },
  openPokemonBoxTest: () => { if (!$) return null; _plfOpenPokemonBox(fu($)); return true; },
  launchPokemonCatchTest: (pokeId = 'pikachu') => { if (!$) return null; _plfLaunchPokemonCatch(pokeId); return true; },
  launchPokemonDuelTest: () => { if (!$) return null; _plfLaunchPokemonDuel(fu($)); return true; },
  openEndbossTest: (id = 'helmut_huette') => { let b = ee.find((x) => x.id === id); if (!b) return null; Cf(b); return true; },
  getV2State: () => {
    if (!$) return null;
    const pl = fu($);
    return {
      targetScore: $.targetScore,
      requireFinale: $.requireFinale,
      priceScale: $.priceScale,
      turfs: $.turfs,
      wildPokemonCount: ($.wildPokemonSpawns || []).length,
      wildPokemon: ($.wildPokemonSpawns || []).slice(0, 3),
      hp: pl.hp,
      maxHp: pl.maxHp,
      medikits: pl.medikits,
      trophies: pl.trophies,
      vipDiscountActive: pl.vipDiscountActive,
      activePokemon: pl.activePokemon,
      pokemonBox: pl.pokemonBox,
      outfitId: pl.outfitId,
      autoOutfit: pl.autoOutfit,
      realPedestrianCount: cd.pedestrians.filter((p) => p.isRealCharacter).length,
      firstPedestrian: cd.pedestrians[0],
      hasComicStageShell: typeof mountComicStageShell === 'function',
      hasInputManager: typeof createInputManager === 'function',
      modelPathSample: resolveModelPath('tobi'),
      endbossStatus: getEndbossUnlockStatus(pl),
    };
  },
  applyDamageTest: (amt = 35) => { if (!$) return null; const r = applyPlayerDamage($, fu($), amt, 'Test', (m) => du($, m), getPlayerBuddyPerks(fu($))); gu($); vf(); return r; },
  giveTrophyTest: (id = 'police_handcuffs') => { if (!$) return null; const r = addTrophy(fu($), id); gu($); vf(); return r; },
  catchPokemonTest: (id = 'pikachu') => { if (!$) return null; const r = addCaughtPokemon(fu($), id); window.__PLF_ACTIVE_POKEMON__ = fu($).activePokemon || []; gu($); vf(); return r; },
  launchWormsUnarmedTest: () => {`
);

// 26. Clean up stray "En." mentions in endboss Hu() outcome
replaceAllSafe('Update Endboss Helmut reward to +2.500 ❤️', 'hu(e, i, i.id === `prollo` ? 1650 : 1500)', 'hu(e, i, 2500)');
replaceAllSafe('Update Endboss Werner reward to +2.500 ❤️', 'hu(e, n, (n.id === `mausi` ? 1650 : 1500) + i)', 'hu(e, n, 2500 + i)');

// 27. Harden af() modal teardown for both function and { cleanup, destroy } handles
assertReplace(
  'Harden af() modal teardown for function and handle objects',
  `  Bd &&= (Bd(), null);`,
  `  if (Bd) { const _b = Bd; Bd = null; typeof _b === 'function' ? _b() : (_b.cleanup?.() ?? _b.destroy?.()); }`
);

fs.writeFileSync(OUT_PATH, code, 'utf8');
console.log(`\nALL ${applied} V2 M1-M3 PATCHES APPLIED CLEANLY -> ${OUT_PATH}`);
