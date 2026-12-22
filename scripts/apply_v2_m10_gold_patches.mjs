// Idempotent patch script for Project Love Fighter v2.9.0 (V2.0-Gold / V2-M7)
// Wires: Club Lehmann Remake, Rotating TUM Logic Games (removes Mathe-Blitzduell from menu),
// Multi-buy submenu persistence (Cf/Nf + Flohmarkt Poke-Shop), Polizei Panik-Razzia removal,
// Arbitrary Residential House Burglaries (42 houses across all 4 regions),
// Remaining 90+ -> 80+ & PAPA HELMUT cleanup, V2-M7 Gold frozen schemas, and v2.9.0 bumps.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const TARGET = path.join(ROOT, 'src/legacyGame.js');

let code = fs.readFileSync(TARGET, 'utf8');
let applied = 0;
let skipped = 0;

function patch(label, search, replace, marker) {
  if (marker && code.includes(marker)) {
    skipped++;
    return;
  }
  const idx = code.indexOf(search);
  if (idx === -1) {
    console.warn(`SKIP (not found): ${label}`);
    skipped++;
    return;
  }
  code = code.slice(0, idx) + replace + code.slice(idx + search.length);
  applied++;
  console.log(`APPLIED: ${label}`);
}

function patchExact(label, search, replace) {
  if (code.includes(replace)) {
    skipped++;
    return;
  }
  const idx = code.indexOf(search);
  if (idx === -1) {
    console.warn(`SKIP (not found): ${label}`);
    skipped++;
    return;
  }
  code = code.slice(0, idx) + replace + code.slice(idx + search.length);
  applied++;
  console.log(`APPLIED: ${label}`);
}

// ---------------------------------------------------------------------------
// 1. Imports for V2.9 / V2-M7 modules
// ---------------------------------------------------------------------------
patch(
  'V2-M10-01: Import V2.9/V2-M7 modules',
  `import { DISGUISE_CATALOG, getHotelGangBuff, buildHotelExtraChoices, drawPlayerDisguiseOverlay, STREET_GANG_DEFS, ensureStreetGangsInState, resolveArenaForPosition, openStreetGangEncounterModal, STREET_GANG_PORTRAITS } from './features/hotelAndStreetGangs.js';`,
  `import { DISGUISE_CATALOG, getHotelGangBuff, buildHotelExtraChoices, drawPlayerDisguiseOverlay, STREET_GANG_DEFS, ensureStreetGangsInState, resolveArenaForPosition, openStreetGangEncounterModal, STREET_GANG_PORTRAITS } from './features/hotelAndStreetGangs.js';
import { launchClubLehmannMini } from './features/clubLehmannMini.js';
import { TUM_LOGIC_VARIANTS, getNextTumLogicVariant, launchTumLogicGame } from './features/tumLogicGames.js';
import { COASTAL_BUNGALOW_TILES, HOUSE_BURGLARY_MODES, drawCoastalBungalows, buildResidentialHouseRegistry, getHouseActiveMode, getHouseCooldownLeft, findNearbyResidentialHouse, findResidentialHouseAtTile, rollHouseEasterEgg, renderHouseEntryBadges, openResidentialHouseModal } from './world/residentialBurglary.js';
import { launchHouseBurglary } from './features/houseBurglaryMinigames.js';
import { MAP_SCHEMA_VERSION, buildFrozenMapManifest } from './world/mapDataV2.js';
import { V3_SCHEMA_VERSION, V3_CHARACTER_ROSTER, getV3RosterSummary } from './core/v3CharacterSchema.js';`,
  `from './features/clubLehmannMini.js'`
);

// ---------------------------------------------------------------------------
// 2. Version banner bump v2.8 -> v2.9
// ---------------------------------------------------------------------------
patchExact(
  'V2-M10-02: Welcome log version v2.9',
  'PROJECT LOVE FIGHTER (v2.8): Ziel sind',
  'PROJECT LOVE FIGHTER (v2.9): Ziel sind'
);

// ---------------------------------------------------------------------------
// 3. Init tumLogicIndex & burgledHouses in _plfEnsureAllV2State
// ---------------------------------------------------------------------------
patch(
  'V2-M10-03: Init tumLogicIndex and burgledHouses in _plfEnsureAllV2State',
  `  ensureTurfs(gs);
  if (Array.isArray(gs.players)) {
    for (const pl of gs.players) {
      ensurePlayerHealth(pl);
      ensurePokemonState(pl);
      ensureWardrobeState(pl);`,
  `  ensureTurfs(gs);
  if (typeof gs.tumLogicIndex !== 'number' || !Number.isFinite(gs.tumLogicIndex)) {
    gs.tumLogicIndex = 0;
  }
  if (Array.isArray(gs.players)) {
    for (const pl of gs.players) {
      ensurePlayerHealth(pl);
      ensurePokemonState(pl);
      ensureWardrobeState(pl);
      if (!pl.burgledHouses || typeof pl.burgledHouses !== 'object') pl.burgledHouses = {};`,
  `gs.tumLogicIndex`
);

// ---------------------------------------------------------------------------
// 4. Poke-Shop submenu live ownership in title + unify Flohmarkt Poke-Shop
// ---------------------------------------------------------------------------
patchExact(
  'V2-M10-04: Live Poke-Shop submenuTitle count',
  `submenuTitle: \`🔴 Poké-Shop (\${placeLabel})\`,`,
  `submenuTitle: \`🔴 Poké-Shop (\${placeLabel}) — Besitz: 🔴 \${player.pokeballs?.pokeball || 0} · 🔵 \${player.pokeballs?.superball || 0}\`,`
);

patch(
  'V2-M10-05: Unify Flohmarkt inline submenu_pokeshop to _plfBuildPokeShopSubmenu',
  `        {
          id: 'submenu_pokeshop',
          title: '🔴 Pokébälle & Superbälle',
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
        },`,
  `        _plfBuildPokeShopSubmenu(r, l, 'Flohmarkt'),`,
  `_plfBuildPokeShopSubmenu(r, l, 'Flohmarkt')`
);

// ---------------------------------------------------------------------------
// 5. TUM Menu: remove Mathe-Blitzduell & add 4 rotating Logic Games + soften Cybernetics Lab
// ---------------------------------------------------------------------------
patch(
  'V2-M10-06: Replace tum_math_blitz with rotating tum_logic_rotation',
  `    case \`tum\`: {
      let e = Math.round(150 * l),
        n = Math.round(240 * l),
        i = Math.round(180 * l);
      u = [
        {
          id: \`tum_math_blitz\`,
          activityId: \`tum_math_blitz\`,
          title:
            t.mode === \`2p\`
              ? \`📐 1,0-Mathe- & Logik-Blitzduell (1P / 2P Hörsaal)\`
              : \`📐 1,0-Mathe- & Logik-Blitzprüfung\`,
          desc: \`Echtes Kopfrechen- & Logik-Feuerwerk gegen die Hörsaal-Uhr!\`,
          tag: \`\${i} € · 🎮 MATHE-BLITZ\`,
          badges: [
            { text: \`-\${i} €\`, tone: \`amber\` },
            { text: \`🧠 +18 Hirn\`, tone: \`ocean\` },
            { text: \`❤️ +190\`, tone: \`emerald\` },
          ],
          cutsceneOneLiner: \`„Stoppuhr läuft – wer knackt die 1,0-Klausur schneller als Prof. Streng?!“\`,
          disabled: !canAffordClean(r, i),
          customChallenge: { type: \`math_blitz\`, twoPlayer: t.mode === \`2p\` },
        },`,
  `    case \`tum\`: {
      let e = Math.round(150 * l),
        n = Math.round(240 * l),
        i = Math.round(180 * l),
        _tlgInfo = getNextTumLogicVariant(t),
        _tlgVar = _tlgInfo.variant;
      u = [
        {
          id: \`tum_logic_rotation\`,
          activityId: \`tum_logic_rotation\`,
          title: \`\${_tlgVar.icon} TUM-Logik-Prüfung: \${_tlgVar.shortTitle} (Wechsel-Reihe \${_tlgInfo.index + 1}/4)\`,
          desc: \`\${_tlgVar.desc} Ohne Zeitdruck — inkl. [T] Tipp!\`,
          tag: \`\${i} € · 🧩 LOGIK \${_tlgInfo.index + 1}/4\`,
          badges: [
            { text: \`-\${i} € 💚\`, tone: \`amber\` },
            { text: \`🧠 +18 Hirn\`, tone: \`ocean\` },
            { text: \`❤️ +120\`, tone: \`emerald\` },
          ],
          cutsceneOneLiner: \`„Kreide raus – diesmal zählt reines Köpfchen statt Hektik!“\`,
          disabled: !canAffordClean(r, i),
          customChallenge: { type: \`tum_logic_game\`, variantId: _tlgVar.id, variantIndex: _tlgInfo.index, twoPlayer: t.mode === \`2p\` },
        },`,
  `id: \`tum_logic_rotation\``
);

patchExact(
  'V2-M10-07: Soften tum_hirn_master spark_reaction difficulty',
  `            statLabel: \`Hirn\`,
            statValue: r.stats.hirn + 6,
            bonusEase: c,`,
  `            statLabel: \`Hirn\`,
            statValue: Math.min(100, r.stats.hirn + 18),
            bonusEase: c + 12,`
);

patch(
  'V2-M10-08: Handle tum_logic_rotation reward in Hu()',
  `  if (t.id === \`tum\` && n !== \`crossword_tum\`) {
    if (n === \`tum_math_blitz\`) {`,
  `  if (t.id === \`tum\` && n !== \`crossword_tum\`) {
    if (n === \`tum_logic_rotation\`) {
      if (!payCleanOnly(i, Math.round(180 * o))) return { speaker: t.npcName, portrait: t.npcPortrait, headline: '💚 Sauberes Geld nötig!', text: 'Studiengebühren an der TUM nur in sauberem Geld!' };
      let _hintUsed = Boolean(i._plfTumLogicUsedHint);
      delete i._plfTumLogicUsedHint;
      let _gain = r ? (_hintUsed ? 14 : 18) : 6;
      i.stats.hirn = Math.min(100, i.stats.hirn + _gain);
      let _love = r ? hu(e, i, scaleActivityLove(120, 'minor')) : 0;
      e.tumLogicIndex = ((e.tumLogicIndex || 0) + 1) % TUM_LOGIC_VARIANTS.length;
      return {
        speaker: t.npcName,
        portrait: t.npcPortrait,
        headline: r
          ? \`🧩 Logik-Prüfung mit Bravour gelöst! +\${_gain} Hirn (jetzt \${i.stats.hirn}) & +\${_love} ❤️!\`
          : \`🧩 Gutes Logik-Training: +\${_gain} Hirn (jetzt \${i.stats.hirn})!\`,
        text: r
          ? (_hintUsed
            ? \`Prof. Streng nickt anerkennend (mit Tipp-Hilfe) — nächstes Mal wartet schon das nächste Logik-Modul!\`
            : \`Prof. Streng verneigt sich — fehlerfreie Logik ohne einen einzigen Tipp!\`)
          : \`Wichtige Erkenntnisse für die nächste Wechsel-Runde an der TUM!\`,
      };
    }
    if (n === \`tum_math_blitz\`) {`,
  `if (n === \`tum_logic_rotation\`)`
);

// ---------------------------------------------------------------------------
// 6. Club Lehmann Remake (replace generic piano_rhythm microChallenge)
// ---------------------------------------------------------------------------
patch(
  'V2-M10-09: Replace Club Lehmann piano_rhythm with club_lehmann_rave',
  `          id: \`lehmann_rave\`,
          activityId: \`lehmann_rave\`,
          title: \`🕺 Tanktop-Abstecher in den Club Lehmann\`,
          desc: \`Wenn man schon im Südwesten ist: 140 BPM durchstampfen!\`,
          tag: \`-18 En. · 🎮\`,
          badges: [
            { text: \`⚡ -18 En.\`, tone: \`neutral\` },
            { text: \`✨ +4 Charme\`, tone: \`ocean\` },
            { text: \`❤️ +185\`, tone: \`emerald\` },
          ],
          cutsceneOneLiner: \`„Nebelmaschine auf Anschlag – zeig dem Stuttgarter Bunker deinen Takt!“\`,
          disabled: false && r.energy < 18,
          microChallenge: {
            kind: \`piano_rhythm\`,
            title: \`🕺 Techno-Ausdauer im Club Lehmann!\`,
            subtitle: \`Bleib im Beat!\`,
            statLabel: \`Charme\`,
            statValue: r.stats.charme,
            bonusEase: c,
          },`,
  `          id: \`lehmann_rave\`,
          activityId: \`lehmann_rave\`,
          title: \`🕺 Tanktop-Bunker-Abriss für deinen Schatz im Club Lehmann!\`,
          desc: \`140 BPM Beton-Bunker, 4 Beat-Spuren & Vibe-Battle (1P vs KI / 2P)!\`,
          tag: \`🎮 140-BPM RAVE\`,
          badges: [
            { text: \`✨ +4 Charme\`, tone: \`ocean\` },
            { text: \`💚 +95 €\`, tone: \`amber\` },
            { text: \`❤️ +185\`, tone: \`emerald\` },
          ],
          cutsceneOneLiner: \`„Nebelmaschine auf Anschlag – zeig dem Stuttgarter Bunker deinen Takt!“\`,
          disabled: false,
          customChallenge: { type: \`club_lehmann_rave\`, twoPlayer: t.mode === \`2p\` },`,
  `type: \`club_lehmann_rave\``
);

// ---------------------------------------------------------------------------
// 7. Remove 6:00 Uhr Panik-Razzia training from Polizeistation menu
// ---------------------------------------------------------------------------
patch(
  'V2-M10-10: Remove play_razzia_training from Polizeistation menu',
  `        {
          id: \`play_razzia_training\`,
          activityId: \`razzia\`,
          title: \`🚨 „6:00 Uhr Panik-Razzia!“ (Versteck-Training)\`,
          desc: \`Stopf alles Belastende unters Sofa, bevor das SEK klingelt!\`,
          tag: \`🎮 MINIGAME\`,
          badges: [
            { text: \`🚨 Tempo-Puzzle\`, tone: \`coral\` },
            { text: \`❤️ + Bonus\`, tone: \`emerald\` },
          ],
          cutsceneOneLiner: \`„SECHS UHR MORGENS, AUFWACHEN – DAS SEK STEHT IM TREPPENHAUS!“\`,
          triggersMinigame: \`razzia\`,
        },`,
  ``,
  null
);

// ---------------------------------------------------------------------------
// 8. Clean remaining 90+ Endboss strings -> 80+ and PAPA HELMUT -> HELMUT
// ---------------------------------------------------------------------------
patchExact(
  'V2-M10-11a: Helmut menu 90+ -> 80+',
  `            : \`🔒 Braucht 2 Werte auf 90+ (\${t.statusText})\`,
          tag: t.unlocked ? \`420 € · 🌟 ENDBOSS\` : \`🔒 2× 90 NÖTIG\`,
          badges: t.unlocked
            ? [
                { text: \`-420 € & -30 En.\`, tone: \`amber\` },
                { text: \`❤️ +1.500 JACKPOT\`, tone: \`emerald\` },
              ]
            : [{ text: \`🔒 2× 90 nötig\`, tone: \`neutral\` }],`,
  `            : \`🔒 Braucht 2 Werte auf 80+ (\${t.statusText})\`,
          tag: t.unlocked ? \`420 € · 🌟 ENDBOSS\` : \`🔒 2× 80 NÖTIG\`,
          badges: t.unlocked
            ? [
                { text: \`-420 € & -30 En.\`, tone: \`amber\` },
                { text: \`❤️ +1.500 JACKPOT\`, tone: \`emerald\` },
              ]
            : [{ text: \`🔒 2× 80 nötig\`, tone: \`neutral\` }],`
);

patchExact(
  'V2-M10-11b: Werner menu 90+ -> 80+',
  `            : \`🔒 Braucht 2 Werte auf 90+ (\${e.statusText})\`,
          tag: e.unlocked ? \`-40 En. · ⚡ ENDBOSS\` : \`🔒 2× 90 NÖTIG\`,
          badges: e.unlocked
            ? [
                { text: \`⚡ -40 En.\`, tone: \`amber\` },
                { text: \`❤️ +1.500 JACKPOT\`, tone: \`emerald\` },
                { text: \`💚 +950 €\`, tone: \`ocean\` },
              ]
            : [{ text: \`🔒 2× 90 nötig\`, tone: \`neutral\` }],`,
  `            : \`🔒 Braucht 2 Werte auf 80+ (\${e.statusText})\`,
          tag: e.unlocked ? \`-40 En. · ⚡ ENDBOSS\` : \`🔒 2× 80 NÖTIG\`,
          badges: e.unlocked
            ? [
                { text: \`⚡ -40 En.\`, tone: \`amber\` },
                { text: \`❤️ +1.500 JACKPOT\`, tone: \`emerald\` },
                { text: \`💚 +950 €\`, tone: \`ocean\` },
              ]
            : [{ text: \`🔒 2× 80 nötig\`, tone: \`neutral\` }],`
);

patchExact(
  'V2-M10-11c: Helmut handler 90+ -> 80+',
  `headline: \`🔒 ENDBOSS-SPERRE: Mind. 2 Fähigkeiten auf 90+ nötig!\`,`,
  `headline: \`🔒 ENDBOSS-SPERRE: Mind. 2 Fähigkeiten auf 80+ nötig!\`,`
);

patchExact(
  'V2-M10-11d: Helmut victory headline remove PAPA',
  `GESCHICHTEN VON PAPA HELMUT`,
  `GESCHICHTEN VON HELMUT`
);

patchExact(
  'V2-M10-11e: Werner handler 90+ -> 80+',
  `headline: \`🔒 ENDBOSS-SPERRE: Mindestens 2 Fähigkeiten auf 90+ nötig!\`,
            text: \`\${t.statusText}\\n\\nTrainiere erst an der TUM oder beim Coaching auf 2× 90+, bevor du dich an Operation Aluhut-Schmelze & Zeitreise wagst!\`,`,
  `headline: \`🔒 ENDBOSS-SPERRE: Mindestens 2 Fähigkeiten auf 80+ nötig!\`,
            text: \`\${t.statusText}\\n\\nTrainiere erst an der TUM oder beim Coaching auf 2× 80+, bevor du dich an Operation Aluhut-Schmelze & Zeitreise wagst!\`,`
);

// ---------------------------------------------------------------------------
// 9. Prevent wardrobe/pokebox/duel instantToast from overwriting their modal
// ---------------------------------------------------------------------------
patchExact(
  'V2-M10-12a: open_wardrobe_modal skipReopenBuilding',
  `headline: '👗 Kleiderschrank geöffnet', text: '', instantToast: !0, toastBadges: ['Outfit']`,
  `headline: '👗 Kleiderschrank geöffnet', text: '', instantToast: !0, skipReopenBuilding: !0, toastBadges: ['Outfit']`
);
patchExact(
  'V2-M10-12b: open_pokemon_box skipReopenBuilding',
  `headline: '🔴 Pokémon-Box geöffnet', text: '', instantToast: !0, toastBadges: ['Pokédex']`,
  `headline: '🔴 Pokémon-Box geöffnet', text: '', instantToast: !0, skipReopenBuilding: !0, toastBadges: ['Pokédex']`
);
patchExact(
  'V2-M10-12c: start_pokemon_duel skipReopenBuilding',
  `headline: '⚔️ Pokémon-Duell startet!', text: '', instantToast: !0, toastBadges: ['2v2']`,
  `headline: '⚔️ Pokémon-Duell startet!', text: '', instantToast: !0, skipReopenBuilding: !0, toastBadges: ['2v2']`
);

// ---------------------------------------------------------------------------
// 10. Multi-buy submenu persistence in Cf() & Nf()
// ---------------------------------------------------------------------------
patchExact(
  'V2-M10-13a: Cf signature supports focusChoiceId',
  `function Cf(e, t = []) {`,
  `function Cf(e, t = [], _focusChoiceId = null) {`
);

patchExact(
  'V2-M10-13b: Cf preserves submenuPath and focusChoiceId on direct purchase',
  `        (gu($), vf(), $.winnerId || Nf(l, e, { fromX: s, fromY: c }));`,
  `        (gu($), vf(), $.winnerId || Nf(l, e, { fromX: s, fromY: c, submenuPath: o, focusChoiceId: i }));`
);

patchExact(
  'V2-M10-13c: Cf passes initialIndex matching focusChoiceId to tf()',
  `    (Bd = tf(u, { selector: \`[data-choice]:not(:disabled), #bld-back-btn\`, onBack: d })));`,
  `    (() => {
      let _initIdx = 0;
      if (_focusChoiceId) {
        let _btns = Array.from(u.querySelectorAll('[data-choice]:not(:disabled), #bld-back-btn'));
        let _fi = _btns.findIndex((b) => b.dataset && b.dataset.choice === _focusChoiceId);
        if (_fi >= 0) _initIdx = _fi;
      }
      Bd = tf(u, { selector: \`[data-choice]:not(:disabled), #bld-back-btn\`, onBack: d, initialIndex: _initIdx });
    })());`
);

patchExact(
  'V2-M10-13d: Nf reopens active submenuPath & focusChoiceId on instantToast',
  `} else e.busted ? Pf(e.busted) : e.instantToast ? ($d(e), t && fu($).stepsLeft >= 0.35 ? Cf(t) : uf()) : Ff(e, t);`,
  `} else e.busted ? Pf(e.busted) : e.instantToast ? ($d(e), e.skipReopenBuilding ? null : (t && fu($).stepsLeft >= 0.35 ? Cf(t, n?.submenuPath || [], n?.focusChoiceId || null) : uf())) : Ff(e, t);`
);

// ---------------------------------------------------------------------------
// 11. Custom challenge router: club_lehmann_rave & tum_logic_game
// ---------------------------------------------------------------------------
patch(
  'V2-M10-14: Add club_lehmann_rave & tum_logic_game cases in Mf()',
  `    case \`laser_heist\`:
      Bd = Vc(o, { playerName: r.name, playerId: r.id, difficulty: r.bribedBuildings.includes(e.id) ? 1 : 2 }, (e) => {
        s(e.won, e.summary);
      });
      break;`,
  `    case \`club_lehmann_rave\`:
      Bd = launchClubLehmannMini(o, r, { twoPlayer: Boolean(n.twoPlayer) }, { showBriefing: We, sound: F, portraits: k }, (res) => {
        s(Boolean(res?.won), res?.summary);
      });
      break;
    case \`tum_logic_game\`:
      Bd = launchTumLogicGame(o, r, { variantId: n.variantId, variantIndex: n.variantIndex, twoPlayer: Boolean(n.twoPlayer) }, { showBriefing: We, sound: F, portraits: k }, (res) => {
        r._plfTumLogicUsedHint = Boolean(res?.usedHint);
        s(Boolean(res?.won), res?.summary);
      });
      break;
    case \`laser_heist\`:
      Bd = Vc(o, { playerName: r.name, playerId: r.id, difficulty: r.bribedBuildings.includes(e.id) ? 1 : 2 }, (e) => {
        s(e.won, e.summary);
      });
      break;`,
  `case \`club_lehmann_rave\`:`
);

// ---------------------------------------------------------------------------
// 12. Residential House Burglary integration (registry, coastal render, roof badges, click/enter, cockpit, modal & launcher)
// ---------------------------------------------------------------------------
patch(
  'V2-M10-15: Add residential house helpers near _plfOpenPokemonBox',
  `function _plfOpenWardrobe(pl) {`,
  `let _plfResidentialHousesCache = null;
function _plfGetResidentialHouses() {
  if (!_plfResidentialHousesCache) {
    _plfResidentialHousesCache = buildResidentialHouseRegistry(H, ee, Id);
  }
  return _plfResidentialHousesCache;
}
function _plfOpenResidentialHouse(house) {
  if (!$ || !house) return null;
  const pl = fu($);
  const month = $.month || 1;
  rf();
  return openResidentialHouseModal(house, pl, month, {
    onClose: () => uf(),
    onStart: (h, activeMode) => {
      _plfLaunchHouseBurglary(h, activeMode);
    },
  });
}
function _plfLaunchHouseBurglary(house, modeOverride = null) {
  if (!$ || !house) return null;
  const pl = fu($);
  const month = $.month || 1;
  const activeMode = modeOverride || getHouseActiveMode(house, month);
  rf();
  const backdrop = of();
  const card = document.createElement('div');
  card.className = 'modal-card minigame-modal';
  backdrop.appendChild(card);
  const cleanup = launchHouseBurglary(card, house, pl, activeMode, { showBriefing: We, sound: F, portraits: k }, (res) => {
    af();
    if (!$ || res?.cancelled) { uf(); return; }
    if (!pl.burgledHouses || typeof pl.burgledHouses !== 'object') pl.burgledHouses = {};
    pl.burgledHouses[house.houseId] = month;
    if (res.won) {
      const cash = Math.max(house.lootMin || 240, Number(res.cashLoot) || house.lootMin || 240);
      mu(pl, cash, 1.35);
      pl.wantedLevel = Math.min(5, (pl.wantedLevel || 0) + (house.tier >= 3 ? 1 : 0));
      let eggText = '';
      if (res.gotEasterEgg || Math.random() < (house.tier >= 3 ? 0.55 : house.tier === 2 ? 0.38 : 0.25)) {
        const egg = rollHouseEasterEgg(
          house,
          pl,
          (tid) => addTrophy(pl, tid),
          () => Kl(pl),
          (gift) => {
            if (!gift) return false;
            pl.inventory.push({
              id: gift.id || 'egg_gift',
              name: gift.name || 'Gold-Trophäe',
              emoji: gift.emoji || '🎁',
              baseLovePoints: gift.baseLovePoints || 220,
              multiplier: 1,
              isHot: false,
              storyNote: gift.storyNote || 'Ein kurioses Andenken aus einem Haus-Coup!',
            });
            return true;
          }
        );
        if (egg) {
          if (egg.cashDelta) pl.cleanMoney = Math.max(0, pl.cleanMoney + egg.cashDelta);
          if (egg.wantedDelta) pl.wantedLevel = Math.max(0, Math.min(5, (pl.wantedLevel || 0) + egg.wantedDelta));
          eggText = \`\\n\\n\${egg.emoji || '🎁'} EASTER-EGG: \${egg.headline}\\n\${egg.text}\`;
        }
      }
      du($, \`撬 Haus-Coup in „\${house.name}“ geglückt (+\${cash} € 🔥)!\`);
      gu($); vf();
      Ff({
        speaker: pl.name,
        portrait: pl.portrait,
        headline: \`撬 \${house.shortLabel} ausgeräumt! (+\${cash} € 🔥)\`,
        text: \`\${res.summary || 'Sauber durchs Fenster entkommen!'}\${eggText}\`,
      });
    } else {
      const dmg = house.tier >= 3 ? 22 : 14;
      applyPlayerDamage($, pl, dmg, 'Haus-Coup-Alarm', (m) => du($, m), getPlayerBuddyPerks(pl));
      pl.wantedLevel = Math.min(5, (pl.wantedLevel || 0) + 1);
      du($, \`🚨 Alarm bei „\${house.name}“ — knapp entwischt (+1 ⭐, −\${dmg} HP)!\`);
      gu($); vf();
      Ff({
        speaker: house.resident || 'Anwohner',
        portrait: 'obermeier',
        headline: \`🚨 BEIM HAUS-COUP ERWISCHT!\`,
        text: \`\${res.reasonIfCaught || res.summary || 'Der Bewohner hat Alarm geschlagen!'}\\n(−\${dmg} HP · +1 ⭐ Fahndung)\`,
      });
    }
  });
  Bd = cf(backdrop, card, () => cleanup);
  return cleanup;
}
function _plfOpenWardrobe(pl) {`,
  `function _plfGetResidentialHouses()`
);

patch(
  'V2-M10-16: Render 3 coastal Algarve bungalows into static world canvas',
  `        this.renderLivingParksAndUrbanBlocks(e),`,
  `        this.renderLivingParksAndUrbanBlocks(e),
        drawCoastalBungalows(e, H, ee),`,
  `drawCoastalBungalows(e, H, ee)`
);

patch(
  'V2-M10-17: Render subtle house entry badge on nearest residential house',
  `        drawWildPokemonOnMap(i, n, r, this.camX, this.camY, this.camScale),`,
  `        drawWildPokemonOnMap(i, n, r, this.camX, this.camY, this.camScale),
        renderHouseEntryBadges(i, _plfGetResidentialHouses(), n.players[n.activePlayerIndex], n.month || 1, this.camScale),`,
  `renderHouseEntryBadges(i, _plfGetResidentialHouses()`
);

patch(
  'V2-M10-18: Handle [E]/[Enter] on nearby residential house in overworld handleKeyDown',
  `          if (n === \`KeyE\`) {
            (e.preventDefault(), cd.triggerPrimaryAction(t, this.buildSimCallbacks()));
            return;
          }`,
  `          {
            let _nearHouse = findNearbyResidentialHouse(_plfGetResidentialHouses(), r, 1.65);
            if (_nearHouse) {
              (e.preventDefault(), this.pressedKeys.clear(), _plfOpenResidentialHouse(_nearHouse));
              return;
            }
          }
          if (n === \`KeyE\`) {
            (e.preventDefault(), cd.triggerPrimaryAction(t, this.buildSimCallbacks()));
            return;
          }`,
  `let _nearHouse = findNearbyResidentialHouse`
);

patch(
  'V2-M10-19: Handle clicking any residential house tile in handleMouseDown',
  `      } else this.emitTileClick(o, s);`,
  `      } else {
        let _clickedHouse = findResidentialHouseAtTile(_plfGetResidentialHouses(), o, s);
        if (_clickedHouse) {
          if (Math.hypot(u - (_clickedHouse.tileX + 0.5), d - (_clickedHouse.tileY + 0.5)) <= 1.75) {
            this.pressedKeys.clear();
            _plfOpenResidentialHouse(_clickedHouse);
            return;
          }
          if (_clickedHouse.adjacentRoad) {
            this.emitTileClick(_clickedHouse.adjacentRoad.x, _clickedHouse.adjacentRoad.y);
            return;
          }
        }
        this.emitTileClick(o, s);
      }`,
  `let _clickedHouse = findResidentialHouseAtTile`
);

patch(
  'V2-M10-20: Cockpit HUD button shows nearest residential house when no named building/Pokemon',
  `  let m = lf(e),
    _wpCockpit = !m ? findNearbyWildPokemon($, e, 1.65) : null,`,
  `  let m = lf(e),
    _wpCockpit = !m ? findNearbyWildPokemon($, e, 1.65) : null,
    _houseCockpit = !m && !_wpCockpit ? findNearbyResidentialHouse(_plfGetResidentialHouses(), e, 1.65) : null,`,
  `_houseCockpit = !m && !_wpCockpit`
);

patch(
  'V2-M10-21: Cockpit #hud-enter-bld activates for _houseCockpit',
  `        <button id="hud-enter-bld" class="cockpit-btn \${m || _wpCockpit ? \`ready-highlight\` : \`\`}" \${m || _wpCockpit ? \`\` : \`disabled\`} title="\${m ? \`\${m.name} betreten [E / ENTER]\` : _wpCockpit ? \`Wildes \${POKEMON_CATALOG[_wpCockpit.pokeId]?.name || \`Pokémon\`} fangen [E / ENTER]\` : \`Fahre an ein Gebäude heran\`}">
          <span class="cockpit-btn-icon">\${m ? (g ? \`📬\` : _ ? \`📂\` : \`💬\`) : _wpCockpit ? \`🔴\` : \`💬\`}</span>
          <span>\${m ? m.shortLabel : _wpCockpit ? \`\${POKEMON_CATALOG[_wpCockpit.pokeId]?.name || \`Pokémon\`} fangen\` : \`Sprechen\`}</span>
          <span class="cockpit-btn-key">[E / ENTER]</span>
        </button>`,
  `        <button id="hud-enter-bld" class="cockpit-btn \${m || _wpCockpit || _houseCockpit ? \`ready-highlight\` : \`\`}" \${m || _wpCockpit || _houseCockpit ? \`\` : \`disabled\`} title="\${m ? \`\${m.name} betreten [E / ENTER]\` : _wpCockpit ? \`Wildes \${POKEMON_CATALOG[_wpCockpit.pokeId]?.name || \`Pokémon\`} fangen [E / ENTER]\` : _houseCockpit ? \`\${_houseCockpit.name} ausräumen [E / ENTER]\` : \`Fahre an ein Gebäude heran\`}">
          <span class="cockpit-btn-icon">\${m ? (g ? \`📬\` : _ ? \`📂\` : \`💬\`) : _wpCockpit ? \`🔴\` : _houseCockpit ? \`撬\` : \`💬\`}</span>
          <span>\${m ? m.shortLabel : _wpCockpit ? \`\${POKEMON_CATALOG[_wpCockpit.pokeId]?.name || \`Pokémon\`} fangen\` : _houseCockpit ? _houseCockpit.shortLabel : \`Sprechen\`}</span>
          <span class="cockpit-btn-key">[E / ENTER]</span>
        </button>`,
  `_houseCockpit ? _houseCockpit.shortLabel`
);

patchExact(
  'V2-M10-22: Cockpit #hud-enter-bld click handler opens _houseCockpit',
  `      m ? Cf(m) : _wpCockpit && _plfLaunchPokemonCatch(_wpCockpit);`,
  `      m ? Cf(m) : _wpCockpit ? _plfLaunchPokemonCatch(_wpCockpit) : _houseCockpit && _plfOpenResidentialHouse(_houseCockpit);`
);

// ---------------------------------------------------------------------------
// 13. Expose V2.9 / V2-M7 test hooks & frozen schema metadata on __PLF_API__
// ---------------------------------------------------------------------------
patch(
  'V2-M10-23: Expose v2GoldSchema on getV2State()',
  `      modelPathSample: resolveModelPath('tobi'),
      endbossStatus: getEndbossUnlockStatus(pl),
    };`,
  `      modelPathSample: resolveModelPath('tobi'),
      endbossStatus: getEndbossUnlockStatus(pl),
      v2GoldSchema: {
        mapVersion: MAP_SCHEMA_VERSION,
        v3SchemaVersion: V3_SCHEMA_VERSION,
        rosterCount: V3_CHARACTER_ROSTER.length,
        rosterSummary: getV3RosterSummary(),
        residentialHouseCount: _plfGetResidentialHouses().length,
      },
    };`,
  `v2GoldSchema:`
);

patch(
  'V2-M10-24: Add V2.9 test launchers to __PLF_API__',
  `  getWildPokemonInfo: () => $ ? ({ count: ($.wildPokemonSpawns || []).length, spawns: ($.wildPokemonSpawns || []).map(s => ({ id: s.id, pokeId: s.pokeId, wx: s.wx, wy: s.wy, heading: s.heading, walkPhase: s.walkPhase, tile: H[Math.floor(s.wy)]?.[Math.floor(s.wx)] })) }) : null,
};`,
  `  getWildPokemonInfo: () => $ ? ({ count: ($.wildPokemonSpawns || []).length, spawns: ($.wildPokemonSpawns || []).map(s => ({ id: s.id, pokeId: s.pokeId, wx: s.wx, wy: s.wy, heading: s.heading, walkPhase: s.walkPhase, tile: H[Math.floor(s.wy)]?.[Math.floor(s.wx)] })) }) : null,
  launchClubLehmannTest: (twoPlayer = false) => {
    let pl = $ ? fu($) : { id: 'prollo', name: 'Prollo', stats: { charme: 50, kraft: 50, hirn: 50 } };
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchClubLehmannMini(card, pl, { twoPlayer }, { showBriefing: We, sound: F, portraits: k }, (res) => { window.__PLF_LAST_LEHMANN__ = res; af(); });
    return true;
  },
  launchTumLogicTest: (variantId = null, variantIndex = 0) => {
    let pl = $ ? fu($) : { id: 'prollo', name: 'Prollo', stats: { charme: 50, kraft: 50, hirn: 50 } };
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchTumLogicGame(card, pl, { variantId, variantIndex }, { showBriefing: We, sound: F, portraits: k }, (res) => { window.__PLF_LAST_TUM_LOGIC__ = res; af(); });
    return true;
  },
  getResidentialHouses: () => _plfGetResidentialHouses(),
  openResidentialHouseTest: (indexOrMode = 0) => {
    if (!$) return null;
    const houses = _plfGetResidentialHouses();
    let h = null;
    if (typeof indexOrMode === 'string') h = houses.find((x) => x.baseMode === indexOrMode) || houses[0];
    else h = houses[indexOrMode % houses.length];
    if (!h) return null;
    _plfOpenResidentialHouse(h);
    return h;
  },
  launchHouseBurglaryTest: (mode = 'stealth_cones', tier = 1) => {
    if (!$) return null;
    const houses = _plfGetResidentialHouses();
    const h = houses.find((x) => x.tier === tier && x.baseMode === mode) || houses.find((x) => x.tier === tier) || houses[0];
    const testHouse = { ...h, tier };
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchHouseBurglary(card, testHouse, fu($), mode, { showBriefing: We, sound: F, portraits: k }, (res) => { window.__PLF_LAST_BURGLARY__ = res; af(); });
    return { houseId: testHouse.houseId, mode, tier };
  },
  getFrozenMapManifest: () => buildFrozenMapManifest(ee, _plfGetResidentialHouses()),
  getV3RosterSummary: () => getV3RosterSummary(),
};`,
  `launchClubLehmannTest:`
);

fs.writeFileSync(TARGET, code, 'utf8');
console.log(`apply_v2_m10_gold_patches complete: ${applied} applied, ${skipped} skipped.`);
