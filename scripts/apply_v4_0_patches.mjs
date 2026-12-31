#!/usr/bin/env node
/**
 * Project Love Fighter — v4.0 Masterplan Patcher (Wave 1 Core Rules & 2D Pop-Art Vehicles)
 *
 * Runs automatically at the end of the legacyGame.js build chain (after apply_v3_11_vehicles_patches.mjs).
 * Wires:
 * 1. Exactly 22 active vehicles (migrates remaining jaguar_xe_2020 refs -> jaguar_project_xe)
 *    + 47 calibrated 2D Pop-Art/Cartoon top-down vehicle illustrations (1 m = 14 px) in Ot & drawSingleTrafficCar
 *    + Monthly 4-car random rotation in Autohaus (buy & steal).
 * 2. Initial random stats capped at Kraft + Hirn + Charme <= 110.
 * 3. Universal 5-second Pop-Art countdown (5-4-3-2-1-LOS!) before every minigame (with Playwright fast bypass).
 * 4. Overworld vehicle speed parity with on-foot (1.52 tiles/s) & unified smooth handling.
 * 5. Complete removal of all Energie / En. UI displays, badges, and gates + removal of Alex & Chris HUD jokers.
 * 6. Global ActionCooldownEngine: max 2 distinct actions per location & round, 5-round cooldown per played
 *    minigame, exempt pure shop/gift/heal actions, max 1x/turn "Crewmitglied anheuern", strip (...) from titles,
 *    move Polizei-Handschellen into gift handover, Pokémon training at TUM/McFit/Retreat, deleted obsolete tasks,
 *    and updated all stat/money/love caps.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TARGET = path.resolve(__dirname, '../src/legacyGame.js');

let code = fs.readFileSync(TARGET, 'utf8');

function replaceOnce(label, search, replacement) {
  const idx = code.indexOf(search);
  if (idx === -1) {
    throw new Error(`[apply_v4_0_patches] Failed to locate anchor for: ${label}`);
  }
  const secondIdx = code.indexOf(search, idx + search.length);
  if (secondIdx !== -1) {
    throw new Error(`[apply_v4_0_patches] Anchor is ambiguous (matched multiple times) for: ${label}`);
  }
  code = code.slice(0, idx) + replacement + code.slice(idx + search.length);
}

// ---------------------------------------------------------------------------
// 1. Imports & Blueprint Name Sync
// ---------------------------------------------------------------------------
replaceOnce(
  'v4.0 top imports',
  `import {
  VEHICLE_CATALOG,
  VEHICLE_ORDER,
  VEHICLE_REGISTRY,
  VEHICLE_PREVIEW_URLS,
  resolveValidVehicleId,
  pickWeightedTrafficSpec,
} from './core/vehicleRegistry.js';`,
  `import {
  VEHICLE_CATALOG,
  VEHICLE_ORDER,
  VEHICLE_REGISTRY,
  VEHICLE_PREVIEW_URLS,
  TOPDOWN_SPRITE_PAD_M,
  TOPDOWN_WORLD_PX_PER_M,
  resolveValidVehicleId,
  pickWeightedTrafficSpec,
  pickMonthlyVehicleRotation,
  getTopdownVehicleImage,
  preloadAllTopdownVehicleSprites,
} from './core/vehicleRegistry.js';
import {
  runMinigameCountdown,
  wasCountdownRecentlyCompleted,
  isMinigameCountdownActive,
  markBriefingAccepted,
  clearBriefingAccepted,
} from './ui/countdownOverlay.js';
import {
  rollCappedInitialStats,
  calcInitialCleanMoney,
  stripTitleParentheses,
  stripEnergyText,
  applyLocationRulesToChoices,
  recordCompletedLocationAction,
  resetPlayerTurnActionLimits,
  rollUnifiedGangFightLoot,
} from './core/actionCooldownSystem.js';`
);

replaceOnce(
  'v4.0 pokemonSystem awardPokemonBattleXp import',
  `  openPokemonBoxModal,
  healAllPokemonAndCrewBattleHp,
} from './core/pokemonSystem.js';`,
  `  openPokemonBoxModal,
  healAllPokemonAndCrewBattleHp,
  awardPokemonBattleXp,
  getEffectivePokemonStats,
  awardShinyPokemon,
  isPokemonShiny,
} from './core/pokemonSystem.js';
import { useNasenspray } from './core/healthSystem.js';
import {
  WAVE2_NEW_BUILDINGS,
  EROTIC_CROSSWORD_THEME,
  EROTIC_CROSSWORD_PUZZLES,
  LOAN_TAKEOVER_COST,
  LOAN_MONTHLY_HOT_INCOME,
  ensureLoanSharkState,
  routePlayerToPokecenter,
  buildGanswoandersChoices,
  buildPokecenterChoices,
  buildLoanSharkChoices,
  settleWave2LoansAndIncome,
  openLoanSliderModal,
  launchWheelchairClinicHeist,
} from './features/wave2LocationsAndLoans.js';
import {
  awardRarePokeballToPlayer,
  getRarePokeballLabel,
} from './features/rarePokeballHelper.js';
import {
  launchBluetenDruckerei,
  launchMonikasFridgePacMan,
  launchOmaTheaFotoalbum,
} from './features/wave4MinigamesA.js';
import {
  launchPatrickMarioParcours,
  launchGefuehlsknotenMini,
  launchContainerKunstwerkMini,
  launchChoreografieMini,
} from './features/wave4MinigamesB.js';
import {
  WAVE4_WIMMEL_VARIATIONS,
  resolveWave4WimmelConfig,
  getWave4WimmelCanvas,
  drawCaribbeanSmugglerBlock,
  computeCollisionDamageAmount,
  drawVehicleDamageOverlayBar,
} from './features/wave4GiftsAndWimmel.js';`
);

replaceOnce(
  'v4.0 _plfSyncLegacyBuildingsWithBlueprint sync names & labels',
  `      b.footprintW = bp.footprintW;
      b.footprintD = bp.footprintD;
      b.entranceRadius = bp.entranceRadius || 1.65;
      if (b.id === 'bleriot') {
        b.name = BLERIOT_NEW_NAME;
        b.shortName = BLERIOT_NEW_NAME;
        b.shortLabel = BLERIOT_NEW_NAME;
      } else if (b.id === 'christiane') {
        b.name = bp.name || 'Bei Christiane · Ladenburger Str. 80 (Heidelberg)';
        b.shortName = bp.shortName || 'Ladenburger Str. 80';
        b.shortLabel = bp.shortLabel || 'Ladenburger Str. 80';
        b.addressLabel = bp.addressLabel || 'Ladenburger Str. 80';
      }`,
  `      b.footprintW = bp.footprintW;
      b.footprintD = bp.footprintD;
      b.entranceRadius = bp.entranceRadius || 1.65;
      if (bp.name) b.name = stripTitleParentheses(bp.name);
      if (bp.shortName) b.shortName = stripTitleParentheses(bp.shortName);
      if (bp.shortLabel) b.shortLabel = stripTitleParentheses(bp.shortLabel);
      if (bp.emoji) b.emoji = bp.emoji;
      if (bp.district) b.district = stripTitleParentheses(bp.district);
      if (bp.npcName) b.npcName = stripTitleParentheses(bp.npcName);
      if (bp.introProllo) b.introProllo = bp.introProllo;
      if (bp.introMausi) b.introMausi = bp.introMausi;
      if (b.id === 'christiane') {
        b.addressLabel = bp.addressLabel || 'Ladenburger Str. 80';
      }`
);

// ---------------------------------------------------------------------------
// 2. Remove remaining jaguar_xe_2020 references & wire 4-car monthly rotation
// ---------------------------------------------------------------------------
replaceOnce(
  'v4.0 ce monthly 4-car rotation',
  `function ce(e = se.length, t) {
  return [...se];
}`,
  `function ce(e = 4, t) {
  return pickMonthlyVehicleRotation(Math.min(4, Math.max(1, Number(e) || 4)), t);
}`
);

replaceOnce(
  'v4.0 preview canvas jaguar_xe_2020 removal',
  `                    : n === \`jaguar_project_xe\` || n === \`jaguar_xe_sv_p8\`
                      ? ((E.fillStyle = \`#fde047\`), E.fillRect(-20, -1.8, 40, 3.6))
                      : n === \`jaguar_xe_2020\`
                        ? ((E.fillStyle = \`#0f172a\`), E.fillRect(13, -7, 6, 14))`,
  `                    : n === \`jaguar_project_xe\` || n === \`jaguar_xe_sv_p8\`
                      ? ((E.fillStyle = \`#fde047\`), E.fillRect(-20, -1.8, 40, 3.6))`
);

replaceOnce(
  'v4.0 Kr traffic roster jaguar_xe_2020 -> jaguar_project_xe',
  `  Kr = [
    \`renault_logan\`,
    \`vw_golf_gti\`,
    \`bmw_e36_m3\`,
    \`jaguar_xe_2020\`,`,
  `  Kr = [
    \`renault_logan\`,
    \`vw_golf_gti\`,
    \`bmw_e36_m3\`,
    \`jaguar_project_xe\`,`
);

replaceOnce(
  'v4.0 bi traffic roster jaguar_xe_2020 -> jaguar_project_xe',
  `var bi = [
  \`renault_logan\`,
  \`vw_golf_gti\`,
  \`bmw_e36_m3\`,
  \`jaguar_xe_2020\`,`,
  `var bi = [
  \`renault_logan\`,
  \`vw_golf_gti\`,
  \`bmw_e36_m3\`,
  \`jaguar_project_xe\`,`
);

replaceOnce(
  'v4.0 Li traffic roster jaguar_xe_2020 -> jaguar_project_xe',
  `  Li = [
    \`renault_logan\`,
    \`vw_golf_gti\`,
    \`bmw_e36_m3\`,
    \`jaguar_xe_2020\`,`,
  `  Li = [
    \`renault_logan\`,
    \`vw_golf_gti\`,
    \`bmw_e36_m3\`,
    \`jaguar_project_xe\`,`
);

// ---------------------------------------------------------------------------
// 3. Accommodations (he) clean names & 0 Energy descriptions
// ---------------------------------------------------------------------------
replaceOnce(
  'v4.0 accommodations he names and energy removal',
  `    airbnb_glockenbach: {
      id: \`airbnb_glockenbach\`,
      buildingId: \`airbnb_glockenbach\`,
      name: \`Design-Airbnb Glockenbach (Code-Lock)\`,
      shortName: \`Airbnb Glockenbach\`,
      emoji: \`🏡\`,
      costPerRound: 95,
      maxKids: 1,
      maxLoot: 4,
      raidSafe: !0,
      neighborSnitchRisk: 0,
      desc: \`Anonymes Szene-Loft per Tür-PIN (95 €/Runde): Razziasicher für bis zu 4 Beutestücke & 1 Balg ohne Petzrisiko!\`,
    },
    hotel: {
      id: \`hotel\`,
      buildingId: \`hotel\`,
      name: \`Hotel „Goldener Schlüssel“ (Diskret-Suite)\`,
      shortName: \`Hotel-Suite\`,
      emoji: \`🏨\`,
      costPerRound: 140,
      maxKids: 2,
      maxLoot: 6,
      raidSafe: !0,
      neighborSnitchRisk: 0,
      desc: \`Schallgedämmte VIP-Suite unter Viktors Obhut (140 €/Runde): Razziasicher für 6 Beutestücke & 2 Bälger, 0 % Petzrisiko!\`,
    },
    airbnb_sued: {
      id: \`airbnb_sued\`,
      buildingId: \`airbnb_sued\`,
      name: \`Strand-Airbnb „Villa Palmenblick“\`,
      shortName: \`Strand-Villa\`,
      emoji: \`🏖️\`,
      costPerRound: 210,
      maxKids: 2,
      maxLoot: 10,
      raidSafe: !0,
      neighborSnitchRisk: 0,
      healsEnergy: !0,
      desc: \`Luxus-Strandvilla mit Infinity-Pool (210 €/Runde): Bis zu 10 Beutestücke & 2 Bälger, 0 % Petzrisiko und erfrischende Energie-Heilung!\`,
    },`,
  `    airbnb_glockenbach: {
      id: \`airbnb_glockenbach\`,
      buildingId: \`airbnb_glockenbach\`,
      name: \`Airbnb & Therapie Glockenbach\`,
      shortName: \`Airbnb & Therapie Glockenbach\`,
      emoji: \`🏡\`,
      costPerRound: 95,
      maxKids: 1,
      maxLoot: 4,
      raidSafe: !0,
      neighborSnitchRisk: 0,
      desc: \`Anonymes Szene-Loft per Tür-PIN: Razziasicher für bis zu 4 Beutestücke & 1 Balg ohne Petzrisiko!\`,
    },
    hotel: {
      id: \`hotel\`,
      buildingId: \`hotel\`,
      name: \`Hotel „Goldener Schlüssel“\`,
      shortName: \`Hotel-Suite\`,
      emoji: \`🏨\`,
      costPerRound: 140,
      maxKids: 2,
      maxLoot: 6,
      raidSafe: !0,
      neighborSnitchRisk: 0,
      desc: \`Schallgedämmte VIP-Suite unter Viktors Obhut: Razziasicher für 6 Beutestücke & 2 Bälger, 0 % Petzrisiko!\`,
    },
    airbnb_sued: {
      id: \`airbnb_sued\`,
      buildingId: \`airbnb_sued\`,
      name: \`Strand-Airbnb „Villa Palmenblick“\`,
      shortName: \`Strand-Villa\`,
      emoji: \`🏖️\`,
      costPerRound: 210,
      maxKids: 2,
      maxLoot: 10,
      raidSafe: !0,
      neighborSnitchRisk: 0,
      healsEnergy: !1,
      desc: \`Luxus-Strandvilla mit Infinity-Pool: Bis zu 10 Beutestücke & 2 Bälger bei 0 % Petzrisiko!\`,
    },`
);

// ---------------------------------------------------------------------------
// 4. Universal 3-Second Countdown OVER Live Minigame Screen (show screen first, pause timers, count 3-2-1-LOS!)
// ---------------------------------------------------------------------------
replaceOnce(
  'v4.0 We briefing mounts new game screen first then runs 3s countdown',
  `  let D = () => {
      i ||
        ((i = !0), h(), m(), window.removeEventListener(\`keydown\`, O), F.tone(520, 0.08, \`triangle\`, 0.12, 780), n());
    },`,
  `  let _cdStop = null;
  if (t && typeof t.title === 'string') t.title = stripTitleParentheses(t.title);
  let D = () => {
      if (i) return;
      i = !0;
      h();
      m();
      window.removeEventListener(\`keydown\`, O);
      F.tone(520, 0.08, \`triangle\`, 0.12, 780);
      markBriefingAccepted();
      n();
      const _alreadyCounting =
        isMinigameCountdownActive() ||
        Boolean(e?.querySelector?.('[data-plf-countdown-overlay="1"]'));
      clearBriefingAccepted();
      if (!_alreadyCounting && e) {
        const _stageHost =
          e.querySelector?.('canvas')?.parentElement ||
          e.querySelector?.('.comic-shell-stage') ||
          e.querySelector?.('.modal-body') ||
          e;
        _cdStop = runMinigameCountdown(
          _stageHost,
          () => {
            _cdStop = null;
          },
          { title: stripTitleParentheses(t?.title || ''), accentColor: r || '#f59e0b' }
        );
      }
    },`
);

replaceOnce(
  'v4.0 We cleanup cancels active countdown',
  `    () => {
      ((i = !0), h(), m(), window.removeEventListener(\`keydown\`, O));
    }`,
  `    () => {
      ((i = !0), _cdStop && (_cdStop.cancel?.(), (_cdStop = null)), clearBriefingAccepted(), h(), m(), window.removeEventListener(\`keydown\`, O));
    }`
);

// Freeze timers / enemies / physics while rendering Frame 0 of the live game screen during the 3-second countdown
replaceOnce(
  'v4.0 vt riddle interval pauses during 3s countdown',
  `      (s = setInterval(() => {
        (u--,`,
  `      (s = setInterval(() => {
        if (isMinigameCountdownActive()) return;
        (u--,`
);

replaceOnce(
  'v4.0 dn autoscooter mounts 3s countdown on live #as-canvas and pauses physics',
  `  let K = !1;
  function ee(e) {
    if (K) return;
    let t = Math.min(0.05, (e - d) / 1e3);
    ((d = e), H(t), G(e), K || (u = requestAnimationFrame(ee)));
  }
  return (
    (u = requestAnimationFrame(ee)),
    () => {
      ((K = !0),`,
  `  let K = !1,
    _dnCd = runMinigameCountdown(
      e.querySelector(\`#as-canvas\`)?.parentElement || e,
      () => {
        _dnCd = null;
      },
      { title: 'Autoscooter-Derby', accentColor: '#f59e0b' }
    );
  function ee(e) {
    if (K) return;
    let t = isMinigameCountdownActive() ? 0 : Math.min(0.05, (e - d) / 1e3);
    ((d = e), H(t), G(e), K || (u = requestAnimationFrame(ee)));
  }
  return (
    (u = requestAnimationFrame(ee)),
    () => {
      ((K = !0), _dnCd && (_dnCd.cancel?.(), (_dnCd = null)),`
);

replaceOnce(
  'v4.0 An legacy loop pauses during 3s countdown',
  `      Ae = (e) => {
        if (r) return;
        let t = Math.min(0.05, Math.max(0.001, (e - ve) / 1e3));`,
  `      Ae = (e) => {
        if (r) return;
        let t = isMinigameCountdownActive() ? 0 : Math.min(0.05, Math.max(0.001, (e - ve) / 1e3));`
);

replaceOnce(
  'v4.0 Lr mode 1 pauses during 3s countdown',
  `      let D = (i) => {
        let a = Math.min(0.05, (i - C) / 1e3);
        if (((C = i), b > 0 && (b -= a), !f)) {`,
  `      let D = (i) => {
        let a = isMinigameCountdownActive() ? 0 : Math.min(0.05, (i - C) / 1e3);
        if (((C = i), b > 0 && (b -= a), !f && !isMinigameCountdownActive())) {`
);

replaceOnce(
  'v4.0 Lr mode 2 pauses during 3s countdown',
  `      let b = (a) => {
        let u = Math.min(0.05, (a - l) / 1e3);
        if (((l = a), !f)) {`,
  `      let b = (a) => {
        let u = isMinigameCountdownActive() ? 0 : Math.min(0.05, (a - l) / 1e3);
        if (((l = a), !f && !isMinigameCountdownActive())) {`
);

replaceOnce(
  'v4.0 Lr mode 3 pauses during 3s countdown',
  `        D = (d) => {
          let h = Math.min(0.05, (d - x) / 1e3);
          if (((x = d), !f)) {`,
  `        D = (d) => {
          let h = isMinigameCountdownActive() ? 0 : Math.min(0.05, (d - x) / 1e3);
          if (((x = d), !f && !isMinigameCountdownActive())) {`
);

replaceOnce(
  'v4.0 Lr mode 4 tactical shootout pauses during 3s countdown',
  `      let k = (n) => {
        let r = Math.min(0.05, (n - x) / 1e3);
        if (((x = n), !f)) {`,
  `      let k = (n) => {
        let r = isMinigameCountdownActive() ? 0 : Math.min(0.05, (n - x) / 1e3);
        if (((x = n), !f && !isMinigameCountdownActive())) {`
);

replaceOnce(
  'v4.0 Lr mode 5 pauses during 3s countdown',
  `      let A = performance.now(),
        j = (a) => {
          let d = Math.min(0.05, (a - A) / 1e3);
          if (((A = a), !f)) {`,
  `      let A = performance.now(),
        j = (a) => {
          let d = isMinigameCountdownActive() ? 0 : Math.min(0.05, (a - A) / 1e3);
          if (((A = a), !f && !isMinigameCountdownActive())) {`
);

replaceOnce(
  'v4.0 Lr mode 6 pauses during 3s countdown',
  `      let b = performance.now(),
        x = (a) => {
          let u = Math.min(0.05, (a - b) / 1e3);
          ((b = a),
            f ||`,
  `      let b = performance.now(),
        x = (a) => {
          let u = isMinigameCountdownActive() ? 0 : Math.min(0.05, (a - b) / 1e3);
          ((b = a),
            f || isMinigameCountdownActive() ||`
);

replaceOnce(
  'v4.0 Lr mode 7 balance meter pauses during 3s countdown',
  `      let x = (l) => {
        let u = Math.min(0.05, (l - c) / 1e3);
        ((c = l),
          f ||`,
  `      let x = (l) => {
        let u = isMinigameCountdownActive() ? 0 : Math.min(0.05, (l - c) / 1e3);
        ((c = l),
          f || isMinigameCountdownActive() ||`
);

replaceOnce(
  'v4.0 Qr parkour pauses during 3s countdown',
  `    function Qe(e) {
      if (m) return;
      let t = Math.min(0.05, Math.max(0.001, (e - Ke) / 1e3));`,
  `    function Qe(e) {
      if (m) return;
      let t = isMinigameCountdownActive() ? 0 : Math.min(0.05, Math.max(0.001, (e - Ke) / 1e3));`
);

replaceOnce(
  'v4.0 Di police/bank shootout pauses during 3s countdown while rendering Frame 0',
  `    let V = performance.now();
    function H(e) {
      let o = Math.min(0.05, (e - V) / 1e3);
      V = e;
      let c = !1;
      if (!r) {`,
  `    let V = performance.now();
    function H(e) {
      let o = isMinigameCountdownActive() ? 0 : Math.min(0.05, (e - V) / 1e3);
      V = e;
      let c = !1;
      if (!r && !isMinigameCountdownActive()) {`
);

replaceOnce(
  'v4.0 qi wimmelbild pauses timer during 3s countdown while rendering full image',
  `    let W = performance.now();
    function G(e) {
      let t = Math.min(0.05, (e - W) / 1e3);
      if (((W = e), !g)) {`,
  `    let W = performance.now();
    function G(e) {
      let t = isMinigameCountdownActive() ? 0 : Math.min(0.05, (e - W) / 1e3);
      if (((W = e), !g && !isMinigameCountdownActive())) {`
);

replaceOnce(
  'v4.0 qo crossword pauses timer during 3s countdown',
  `          (v = window.setInterval(() => {
            !m && !h && (p++, U());
          }, 1e3)),`,
  `          (v = window.setInterval(() => {
            !m && !h && !isMinigameCountdownActive() && (p++, U());
          }, 1e3)),`
);

replaceOnce(
  'v4.0 Ps mixology pauses during 3s countdown',
  `        Ce = (e) => {
          if (c) return;
          let t = Math.min(0.05, Math.max(0.001, (e - I) / 1e3));`,
  `        Ce = (e) => {
          if (c) return;
          let t = isMinigameCountdownActive() ? 0 : Math.min(0.05, Math.max(0.001, (e - I) / 1e3));`
);

replaceOnce(
  'v4.0 Zs pool pauses during 3s countdown',
  `    let Ne = performance.now(),
      Pe = (e) => {
        if (l) return;
        let n = Math.min(0.045, Math.max(0.001, (e - Ne) / 1e3));`,
  `    let Ne = performance.now(),
      Pe = (e) => {
        if (l) return;
        let n = isMinigameCountdownActive() ? 0 : Math.min(0.045, Math.max(0.001, (e - Ne) / 1e3));`
);

replaceOnce(
  'v4.0 Cl tetris pauses gravity & timer during 3s countdown while rendering board',
  `    function W(e) {
      let r = Math.min(0.05, (e - H) / 1e3);
      if (((H = e), !b)) {`,
  `    function W(e) {
      let r = isMinigameCountdownActive() ? 0 : Math.min(0.05, (e - H) / 1e3);
      if (((H = e), !b && !isMinigameCountdownActive())) {`
);

// 200 Fragen (Gn): reduce love points by 100, strip Energie texts, clean title, 5s countdown
replaceOnce(
  'v4.0 Gn intro text without Energie',
  `Spielt entweder <strong>🪞 „Kennst du deinen Schatz?“</strong> (Geheim-Antwort + Partner-Tipp + KI-Beziehungs-Check) oder zieht euch eine ruhige <strong>🕯️ Zweisam-Gesprächskarte</strong> ohne Zeitdruck. Belohnung: <strong>+240 bis +520 ❤️ für beide</strong> &amp; <strong>⚡ volle Energie</strong>!`,
  `Spielt entweder <strong>🪞 „Kennst du deinen Schatz?“</strong> oder zieht euch eine ruhige <strong>🕯️ Zweisam-Gesprächskarte</strong> ohne Zeitdruck. Belohnung: <strong>+140 bis +420 ❤️ für beide</strong>!`
);

replaceOnce(
  'v4.0 Gn header title 200 Fragen',
  `<h2>FRAGEN FÜR PAARE &amp; KI-BEZIEHUNGS-CHECK</h2>`,
  `<h2>200 FRAGEN</h2>`
);

replaceOnce(
  'v4.0 Gn card mode -100 love points & 0 Energie',
  `            <button id="cc-card-finish" type="button" class="btn btn-emerald kb-focus" style="padding:12px 20px; font-size:14px;">
              💝 Wir haben uns ausgetauscht (+260 ❤️ für beide!)
            </button>
          </div>
        </div>
      \`),
        O());
      let a = e.querySelector(\`#cc-card-note\`),
        o = e.querySelector(\`#cc-card-mic\`),
        c = a && o ? Ne(a, o, \`🎙️ Einsprechen\`) : () => {},
        l = () => {
          if (r) return;
          let e = a?.value.trim() ?? \`\`;
          (s(),
            F.loveFanfare(),
            n({
              accepted: !0,
              prolloLoveBonus: 260,
              mausiLoveBonus: 260,
              restoreEnergy: !0,
              questionIdUsed: h.id,
              summaryHeadline: \`🕯️ Inniger Zweisam-Austausch auf der Couch!\`,
              summaryText: e
                ? \`Zu „\${h.question}“ habt ihr euch ohne Zeitdruck ausgetauscht.\\n📝 Euer Gedanke: „\${e}“\\n💖 +260 ❤️ & volle Energie für Anni und Tobi!\`
                : \`Zu „\${h.question}“ habt ihr euch Zeit füreinander genommen – echte Gespräche schlagen jeden Alltagsstress!\\n💖 +260 ❤️ & volle Energie für Anni und Tobi!\`,`,
  `            <button id="cc-card-finish" type="button" class="btn btn-emerald kb-focus" style="padding:12px 20px; font-size:14px;">
              💝 Wir haben uns ausgetauscht (+160 ❤️ für beide!)
            </button>
          </div>
        </div>
      \`),
        O());
      let a = e.querySelector(\`#cc-card-note\`),
        o = e.querySelector(\`#cc-card-mic\`),
        c = a && o ? Ne(a, o, \`🎙️ Einsprechen\`) : () => {},
        l = () => {
          if (r) return;
          let e = a?.value.trim() ?? \`\`;
          (s(),
            F.loveFanfare(),
            n({
              accepted: !0,
              prolloLoveBonus: 160,
              mausiLoveBonus: 160,
              restoreEnergy: !1,
              questionIdUsed: h.id,
              summaryHeadline: \`🕯️ Inniger Zweisam-Austausch auf der Couch!\`,
              summaryText: e
                ? \`Zu „\${h.question}“ habt ihr euch ohne Zeitdruck ausgetauscht.\\n📝 Euer Gedanke: „\${e}“\\n💖 +160 ❤️ für Anni und Tobi!\`
                : \`Zu „\${h.question}“ habt ihr euch Zeit füreinander genommen – echte Gespräche schlagen jeden Alltagsstress!\\n💖 +160 ❤️ für Anni und Tobi!\`,`
);

replaceOnce(
  'v4.0 Gn mirror mode -100 love points & 0 Energie',
  `    let j = v ?? Hn(h.question, y(d), y(a), g, _),
      M = j.baseLoveEach + (a === \`prollo\` ? j.guesserSharpBonus : 0),
      N = j.baseLoveEach + (a === \`mausi\` ? j.guesserSharpBonus : 0),
      P = Math.max(240, Math.min(520, M)),
      I = Math.max(240, Math.min(520, N));`,
  `    let j = v ?? Hn(h.question, y(d), y(a), g, _),
      M = j.baseLoveEach - 100 + (a === \`prollo\` ? j.guesserSharpBonus : 0),
      N = j.baseLoveEach - 100 + (a === \`mausi\` ? j.guesserSharpBonus : 0),
      P = Math.max(140, Math.min(420, M)),
      I = Math.max(140, Math.min(420, N));`
);

replaceOnce(
  'v4.0 Gn mirror reveal strip Energie badge & button text',
  `            <span style="color:#fda4af;">💖 Tobi (\${Nn(c.nickname)}): +\${P} ❤️</span>
            <span style="color:#f9a8d4;">💖 Anni (\${Nn(l.nickname)}): +\${I} ❤️</span>
            <span style="color:var(--accent-amber);">⚡ Volle Energie für beide!</span>
          </div>
        </div>

        <div style="display:flex; justify-content:flex-end;">
          <button id="cc-finish-mirror" type="button" class="btn btn-emerald kb-focus" style="padding:12px 22px; font-size:14px;">
            💖 Liebe &amp; volle Energie mitnehmen! [Enter]
          </button>`,
  `            <span style="color:#fda4af;">💖 Tobi (\${Nn(c.nickname)}): +\${P} ❤️</span>
            <span style="color:#f9a8d4;">💖 Anni (\${Nn(l.nickname)}): +\${I} ❤️</span>
          </div>
        </div>

        <div style="display:flex; justify-content:flex-end;">
          <button id="cc-finish-mirror" type="button" class="btn btn-emerald kb-focus" style="padding:12px 22px; font-size:14px;">
            💖 Liebhaberpunkte mitnehmen! [Enter]
          </button>`
);

replaceOnce(
  'v4.0 Gn mount 5s countdown',
  `  return (
    window.addEventListener(\`keydown\`, _ccModeKey),
    S(),
    A(),
    () => {
      ((r = !0), window.removeEventListener(\`keydown\`, _ccModeKey), s());
    }
  );`,
  `  let _gnCd = null;
  window.addEventListener(\`keydown\`, _ccModeKey);
  S();
  A();
  if (!wasCountdownRecentlyCompleted()) {
    e.style.position = e.style.position || 'relative';
    _gnCd = runMinigameCountdown(e, () => { _gnCd = null; }, { title: '200 Fragen', accentColor: '#f472b6' });
  }
  return () => {
    ((r = !0), _gnCd && (_gnCd.cancel?.(), (_gnCd = null)), window.removeEventListener(\`keydown\`, _ccModeKey), s());
  };`
);

replaceOnce(
  'v4.0 or Debate mount 5s countdown',
  `  return (
    j(),
    () => {
      ((g = !0), b());
    }
  );
}
var sr = 760,`,
  `  let _orCd = null;
  j();
  if (!wasCountdownRecentlyCompleted()) {
    e.style.position = e.style.position || 'relative';
    _orCd = runMinigameCountdown(e, () => { _orCd = null; }, { title: 'Streit-Arena', accentColor: '#f59e0b' });
  }
  return () => {
    ((g = !0), _orCd && (_orCd.cancel?.(), (_orCd = null)), b());
  };
}
var sr = 760,`
);

// ---------------------------------------------------------------------------
// 5. 2D Pop-Art Vehicle Sprites (Ot, drawSingleTrafficCar, drawPlayerPopArtSprite)
// ---------------------------------------------------------------------------
replaceOnce(
  'v4.0 Ot 2D Pop-Art vehicle sprite rendering',
  `  let _resId = resolveValidVehicleId(i, \`renault_logan\`),
    f = oe[_resId] ?? oe.renault_logan,`,
  `  let _resId = resolveValidVehicleId(i, \`renault_logan\`),
    f = oe[_resId] ?? oe.renault_logan,
    _tdImg = getTopdownVehicleImage(_resId, { variantIndex: o.variantIndex, bodyColor: o.bodyColor });
  if (_tdImg && _tdImg.complete && _tdImg.naturalWidth > 0) {
    let _dw = ((f.targetLength || 4.4) + TOPDOWN_SPRITE_PAD_M * 2) * TOPDOWN_WORLD_PX_PER_M,
      _dh = ((f.targetWidth || 1.9) + TOPDOWN_SPRITE_PAD_M * 2) * TOPDOWN_WORLD_PX_PER_M,
      _hx = (f.targetLength || 4.4) * TOPDOWN_WORLD_PX_PER_M * 0.5,
      _hy = (f.targetWidth || 1.9) * TOPDOWN_WORLD_PX_PER_M * 0.32;
    e.save();
    e.translate(t, n);
    e.rotate(r);
    e.scale(u, u);
    for (let _side of [-1, 1]) {
      let _ly = _side * _hy,
        _grad = e.createLinearGradient(_hx - 2, _ly, _hx + 34, _ly + _side * 7);
      _grad.addColorStop(0, 'rgba(254, 249, 195, 0.36)');
      _grad.addColorStop(0.6, 'rgba(253, 224, 71, 0.12)');
      _grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      e.fillStyle = _grad;
      e.beginPath();
      e.moveTo(_hx - 1, _ly - 2.2);
      e.lineTo(_hx + 34, _ly - 7 + _side * 3.5);
      e.lineTo(_hx + 34, _ly + 7 + _side * 3.5);
      e.lineTo(_hx - 1, _ly + 2.2);
      e.closePath();
      e.fill();
    }
    let _tail = e.createRadialGradient(-_hx - 1, 0, 2, -_hx - 3, 0, 14);
    _tail.addColorStop(0, l ? 'rgba(239, 68, 68, 0.25)' : 'rgba(255, 42, 42, 0.45)');
    _tail.addColorStop(1, 'rgba(239, 68, 68, 0)');
    e.fillStyle = _tail;
    e.beginPath();
    e.arc(-_hx - 2, 0, 14, 0, Math.PI * 2);
    e.fill();
    e.drawImage(_tdImg, -_dw * 0.5, -_dh * 0.5, _dw, _dh);
    e.restore();
    return;
  }
  let _unusedLegacyAnchor = f,`
);

replaceOnce(
  'v4.0 drawSingleTrafficCar Pop-Art top-down sprites',
  `      if (t.kind === \`police\`)
        (kt(e, a, o, t.heading, i * 1e3, 1.14), t.bubbleText && this.drawMiniSpeechBubble(e, a, o - 28, t.bubbleText));
      else {`,
  `      if (t.kind === \`police\`)
        (kt(e, a, o, t.heading, i * 1e3, 1.14), t.bubbleText && this.drawMiniSpeechBubble(e, a, o - 28, t.bubbleText));
      else {
        let _tVid = resolveValidVehicleId(t.vehicleId, 'vw_golf_gti'),
          _tSpec = oe[_tVid] ?? oe.vw_golf_gti,
          _tImg = getTopdownVehicleImage(_tVid, { variantIndex: t.variantIndex, bodyColor: t.bodyColor });
        if (_tImg && _tImg.complete && _tImg.naturalWidth > 0) {
          let _dw = ((_tSpec.targetLength || 4.4) + TOPDOWN_SPRITE_PAD_M * 2) * TOPDOWN_WORLD_PX_PER_M,
            _dh = ((_tSpec.targetWidth || 1.9) + TOPDOWN_SPRITE_PAD_M * 2) * TOPDOWN_WORLD_PX_PER_M,
            _hx = (_tSpec.targetLength || 4.4) * TOPDOWN_WORLD_PX_PER_M * 0.5;
          e.save();
          e.translate(a, o);
          e.rotate(t.heading);
          if (this.camScale >= 0.7) {
            let _lg = e.createLinearGradient(_hx, 0, _hx + 34, 0);
            _lg.addColorStop(0, 'rgba(254, 240, 138, 0.28)');
            _lg.addColorStop(1, 'rgba(254, 240, 138, 0)');
            e.fillStyle = _lg;
            for (let _sy of [-7, 7]) {
              e.beginPath();
              e.moveTo(_hx - 1, _sy - 2);
              e.lineTo(_hx + 34, _sy - 8);
              e.lineTo(_hx + 34, _sy + 8);
              e.lineTo(_hx - 1, _sy + 2);
              e.closePath();
              e.fill();
            }
          }
          e.drawImage(_tImg, -_dw * 0.5, -_dh * 0.5, _dw, _dh);
          e.restore();
          t.bubbleText && this.drawMiniSpeechBubble(e, a, o - 28, t.bubbleText);
          return;
        }`
);

replaceOnce(
  'v4.0 drawPlayerPopArtSprite exact 1.0 calibrated vehicle scale',
  `    drawPlayerPopArtSprite(e, t, n, r, i, a, o) {
      let s = r.speed > 0.06,
        c = i === \`foot\` ? 0.75 : 1.16;`,
  `    drawPlayerPopArtSprite(e, t, n, r, i, a, o) {
      let s = r.speed > 0.06,
        c = i === \`foot\` ? 0.75 : 1.0;`
);

replaceOnce(
  'v4.0 drawCrispScreenBuildingPills clean names without parentheses',
  `f = isEndbossBuilding(t.id) ? getEndbossPillLabel(t.id, r) : t.id === \`bleriot\` ? \`Bleriotstr. 45 (Kuschelheim)\` : t.id === \`sendling\` ? \`Sendling\` : t.shortLabel,`,
  `f = isEndbossBuilding(t.id) ? getEndbossPillLabel(t.id, r) : t.id === \`bleriot\` ? \`Bleriotstr. 45\` : t.id === \`sendling\` ? \`Almbachstraße 14\` : stripTitleParentheses(t.shortLabel || t.shortName || t.name),`
);

// ---------------------------------------------------------------------------
// 6. Initial Stats <= 110, Save Migration, Monthly 4-Car Rotation & Turn Reset
// ---------------------------------------------------------------------------
replaceOnce(
  'v4.0 Xl errand labels & ru Tupperware without Energie',
  `var Xl = {
  tupperware: \`+2 Tupperschüsseln (+9⛽ je), 100 % En. & +230 ❤️\`,
  albert_tuning: \`Dauerhaft +2⛽/Rd., +7 Kraft & +180 ❤️\`,
  christiane_love: \`+310 ❤️, +8 Charme & 100 % En.\`,
  chris_joker: \`🎮 Chris-Joker, +8 Hirn & +300 €\`,
  alex_joker: \`🦸‍♂️ Alex-Joker, -2 ⭐, +285 € & +175 ❤️\`,
  soso_dirt: \`+2 📂 Akten & Dokumente & +165 €\`,
  uschi_cash: \`+520 € Heißes Geld (2,25×) & +36 En.\`,
  mateo_spirit: \`+9 Charme, +9 Kraft, 100 % En. & +200 ❤️\`,
};`,
  `var Xl = {
  tupperware: \`+2 Tupperschüsseln (+9⛽ je) & +230 ❤️\`,
  albert_tuning: \`Dauerhaft +2⛽/Rd., +7 Kraft & +180 ❤️\`,
  christiane_love: \`+310 ❤️ & +6 Charme\`,
  chris_joker: \`+6 Hirn & +300 €\`,
  alex_joker: \`-2 ⭐, +285 € & +175 ❤️\`,
  soso_dirt: \`+2 📂 Akten & Dokumente & +165 €\`,
  uschi_cash: \`+520 € Heißes Geld (2,25×)\`,
  mateo_spirit: \`+6 Charme, +6 Kraft & +200 ❤️\`,
};`
);

replaceOnce(
  'v4.0 ru Tupperware & au errands without Energie',
  `  let n = \`🥡 Monikas Tupperschüssel verdrückt: +9 Schritte sofort & +40 Energie! (Noch \${t.tupperwareCount} übrig)\`;
  return (du(e, \`\${t.name}: \${n}\`), gu(e), { ok: !0, msg: n });
}
function iu(e, t) {
  let n = Te(e, t);
  n &&
    (t.activeErrands.unshift(n),
    t.activeErrands.length > 3 && (t.activeErrands.length = 3),
    t.mailbox.unshift({
      id: \`mail_\${n.id}\`,
      sender: n.sender,
      subject: \`📬 \${n.subject}\`,
      body: \`\${n.body}\\n\\n👉 Zielort: \${ee.find((e) => e.id === n.targetBuildingId)?.name ?? n.targetBuildingId} · Bonus: \${Xl[n.rewardKind]} (kein Zeitlimit!)\`,
      read: !1,
      errandId: n.id,
    }),
    t.mailbox.length > 7 && (t.mailbox.length = 7));
}
function au(e, t, n) {
  let r = t.activeErrands.findIndex((e) => e.id === n);
  if (r < 0) return null;
  let i = t.activeErrands.splice(r, 1)[0];
  for (let e of t.mailbox) e.errandId === i.id && (e.read = !0);
  let a = \`\`;
  switch (i.rewardKind) {
    case \`tupperware\`:
      ((t.tupperwareCount = (t.tupperwareCount ?? 0) + 2),
        (t.energy = t.maxEnergy),
        (a = \`🥡 +2 Tupperschüsseln von Monika (jederzeit im HUD für +9 Schritte essen!), 100 % Energie & +\${hu(e, t, 230)} ❤️!\`));
      break;
    case \`albert_tuning\`:
      ((t.albertTuningBonus = (t.albertTuningBonus ?? 0) + 2),
        (t.stepsLeft = Number((t.stepsLeft + 5).toFixed(1))),
        (t.stats.kraft = Math.min(100, t.stats.kraft + 7)),
        (a = \`🔧 Alberts Spezial-Feintuning: Dauerhaft +2 Schritte pro Runde, sofort +5 Schritte, +7 Kraft & +\${hu(e, t, 180)} ❤️!\`));
      break;
    case \`christiane_love\`:
      ((t.stats.charme = Math.min(100, t.stats.charme + 8)),
        (t.energy = t.maxEnergy),
        (a = \`🎹 Herzens-Besuch bei Christiane: +\${hu(e, t, 310)} ❤️ Liebhaberpunkte, +8 Charme & 100 % Energie!\`));
      break;
    case \`chris_joker\`:
      ((t.jokers.gamerChris = !0),
        (t.stats.hirn = Math.min(100, t.stats.hirn + 8)),
        (t.cleanMoney += 300),
        (a = \`🎮 Chris (Gaming)-Support: Dein Chris-Joker ist wieder voll aufgeladen, dazu +8 Hirn & +300 € Braves Geld!\`));
      break;
    case \`alex_joker\`:
      ((t.jokers.alex = !0),
        (t.wantedLevel = Math.max(0, t.wantedLevel - 2)),
        (t.cleanMoney += 285),
        (a = \`🦸‍♂️ Alex regelt alles: Alex-Joker aufgeladen, -2 ⭐ Fahndung, +285 € Braves Geld & +\${hu(e, t, 175)} ❤️!\`));
      break;
    case \`soso_dirt\`: {
      let e = Kl(t),
        n = Kl(t);
      ((t.cleanMoney += 165),
        (a = \`🥂 Sosos Exklusiv-Dossier: +2 📂 Akten & Dokumente („\${e.title}“ & „\${n.title}“) + 165 € Spesen!\`));
      break;
    }
    case \`uschi_cash\`:
      (mu(t, 520, 2.25),
        (t.energy = Math.min(ou(t), t.energy + 36)),
        (a = \`⚓ Hafen-Uschis Treueprämie: +520 € Heißes Geld (2,25×) & +36 Energie aufs Haus!\`));
      break;
    case \`mateo_spirit\`:
      ((t.stats.charme = Math.min(100, t.stats.charme + 9)),
        (t.stats.kraft = Math.min(100, t.stats.kraft + 9)),
        (t.energy = t.maxEnergy),
        (a = \`🌿 Don Mateos Segen: +9 Charme, +9 Kraft, 100 % Energie & +\${hu(e, t, 200)} ❤️!\`));
  }`,
  `  let n = \`🥡 Monikas Tupperschüssel verdrückt: +9 Schritte sofort! (Noch \${t.tupperwareCount} übrig)\`;
  return (du(e, \`\${t.name}: \${n}\`), gu(e), { ok: !0, msg: n });
}
function iu(e, t) {
  let n = Te(e, t);
  n &&
    (t.activeErrands.unshift(n),
    t.activeErrands.length > 3 && (t.activeErrands.length = 3),
    t.mailbox.unshift({
      id: \`mail_\${n.id}\`,
      sender: n.sender,
      subject: \`📬 \${n.subject}\`,
      body: \`\${n.body}\\n\\n👉 Zielort: \${ee.find((e) => e.id === n.targetBuildingId)?.name ?? n.targetBuildingId} · Bonus: \${Xl[n.rewardKind]}\`,
      read: !1,
      errandId: n.id,
    }),
    t.mailbox.length > 7 && (t.mailbox.length = 7));
}
function au(e, t, n) {
  let r = t.activeErrands.findIndex((e) => e.id === n);
  if (r < 0) return null;
  let i = t.activeErrands.splice(r, 1)[0];
  for (let e of t.mailbox) e.errandId === i.id && (e.read = !0);
  let a = \`\`;
  switch (i.rewardKind) {
    case \`tupperware\`:
      ((t.tupperwareCount = (t.tupperwareCount ?? 0) + 2),
        (a = \`🥡 +2 Tupperschüsseln von Monika (jederzeit im HUD für +9 Schritte essen!) & +\${hu(e, t, 230)} ❤️!\`));
      break;
    case \`albert_tuning\`:
      ((t.albertTuningBonus = (t.albertTuningBonus ?? 0) + 2),
        (t.stepsLeft = Number((t.stepsLeft + 5).toFixed(1))),
        (t.stats.kraft = Math.min(100, t.stats.kraft + 6)),
        (a = \`🔧 Alberts Spezial-Feintuning: Dauerhaft +2 Schritte pro Runde, sofort +5 Schritte, +6 Kraft & +\${hu(e, t, 180)} ❤️!\`));
      break;
    case \`christiane_love\`:
      ((t.stats.charme = Math.min(100, t.stats.charme + 6)),
        (a = \`🎹 Herzens-Besuch bei Christiane: +\${hu(e, t, 310)} ❤️ Liebhaberpunkte & +6 Charme!\`));
      break;
    case \`chris_joker\`:
      ((t.stats.hirn = Math.min(100, t.stats.hirn + 6)),
        (t.cleanMoney += 300),
        (a = \`🎮 Chris-Support: +6 Hirn & +300 € Braves Geld!\`));
      break;
    case \`alex_joker\`:
      ((t.wantedLevel = Math.max(0, t.wantedLevel - 2)),
        (t.cleanMoney += 285),
        (a = \`🦸‍♂️ Alex regelt alles: -2 ⭐ Fahndung, +285 € Braves Geld & +\${hu(e, t, 175)} ❤️!\`));
      break;
    case \`soso_dirt\`: {
      let e = Kl(t),
        n = Kl(t);
      ((t.cleanMoney += 165),
        (a = \`🥂 Sosos Exklusiv-Dossier: +2 📂 Akten & Dokumente („\${e.title}“ & „\${n.title}“) + 165 € Spesen!\`));
      break;
    }
    case \`uschi_cash\`:
      (mu(t, 520, 2.25),
        (a = \`⚓ Hafen-Uschis Treueprämie: +520 € Heißes Geld (2,25×) aufs Haus!\`));
      break;
    case \`mateo_spirit\`:
      ((t.stats.charme = Math.min(100, t.stats.charme + 6)),
        (t.stats.kraft = Math.min(100, t.stats.kraft + 6)),
        (a = \`🌿 Don Mateos Segen: +6 Charme, +6 Kraft & +\${hu(e, t, 200)} ❤️!\`));
  }`
);

replaceOnce(
  'v4.0 uu capped initial stats <= 110',
  `  let r = su(),
    i = { kraft: Hl(), hirn: Hl(), charme: Hl() },
    a = { kraft: Hl(), hirn: Hl(), charme: Hl() },`,
  `  let r = su(),
    i = rollCappedInitialStats(110),
    a = rollCappedInitialStats(110),`
);

replaceOnce(
  'v4.0 uu Prollo initial cleanMoney',
  `      hasPoliceScanner: !1,
      cleanMoney: Ul(i),`,
  `      hasPoliceScanner: !1,
      cleanMoney: calcInitialCleanMoney(i),`
);

replaceOnce(
  'v4.0 uu Mausi nickname & initial cleanMoney',
  `    s = {
      id: \`mausi\`,
      name: \`Mausi\`,
      nickname: \`Anni (Die-Maus-Cap)\`,
      portrait: \`mausi\`,
      isAI: e === \`1p\`,
      x: r.x,
      y: r.y,
      wx: r.x + 0.5,
      wy: r.y + 0.5,
      heading: 0,
      hijackedVehicleId: null,
      stepsLeft: oe.foot.steps,
      vehicleId: \`foot\`,
      weapons: [\`faust\`],
      equippedWeapon: \`faust\`,
      leakyRoofFixed: !1,
      subwooferUpgraded: !1,
      cleanMoney: Ul(a),`,
  `    s = {
      id: \`mausi\`,
      name: \`Mausi\`,
      nickname: \`Anni\`,
      portrait: \`mausi\`,
      isAI: e === \`1p\`,
      x: r.x,
      y: r.y,
      wx: r.x + 0.5,
      wy: r.y + 0.5,
      heading: 0,
      hijackedVehicleId: null,
      stepsLeft: oe.foot.steps,
      vehicleId: \`foot\`,
      weapons: [\`faust\`],
      equippedWeapon: \`faust\`,
      leakyRoofFixed: !1,
      subwooferUpgraded: !1,
      cleanMoney: calcInitialCleanMoney(a),`
);

replaceOnce(
  'v4.0 uu dealership 4-car monthly rotation',
  `      dealershipBuyStock: ce(se.length),
      dealershipStealStock: ce(se.length),`,
  `      dealershipBuyStock: ce(4),
      dealershipStealStock: ce(4),`
);

replaceOnce(
  'v4.0 vu save migration keep 4-car dealership rotation',
  `      (r.dealershipBuyStock = [...se]),
      (r.dealershipStealStock = [...se]),`,
  `      (r.dealershipBuyStock = Array.isArray(r.dealershipBuyStock) ? r.dealershipBuyStock.map((id) => resolveValidVehicleId(id, null)).filter((id) => id && se.includes(id)).slice(0, 4) : []),
      r.dealershipBuyStock.length !== 4 && (r.dealershipBuyStock = ce(4)),
      (r.dealershipStealStock = Array.isArray(r.dealershipStealStock) ? r.dealershipStealStock.map((id) => resolveValidVehicleId(id, null)).filter((id) => id && se.includes(id)).slice(0, 4) : []),
      r.dealershipStealStock.length !== 4 && (r.dealershipStealStock = ce(4)),`
);

replaceOnce(
  'v4.0 Ou turn reset & monthly 4-car rotation',
  `  let a = fu(e);
  _plfEnsureAllV2State(e);
  if (n) {
    collectMonthlyTurfIncome(e, a, (amt) => mu(a, amt, 1.35), (m) => du(e, m));
  }
  let o = (a.grapefruitBuffTurns ?? 0) > 0 ? 4 : 0;
  ((a.stepsLeft = ue(a) + o),
    (a.energy = Math.min(a.maxEnergy, a.energy + 24)),
    a.carinaAlarmActive &&
      a.energy < 45 &&
      ((a.carinaAlarmActive = !1),
      (a.energy = a.maxEnergy),
      (a.stepsLeft += 4),
      du(e, \`⏰🐸 CARINAS CRAZY-FROG-WECKER RETTET \${a.name.toUpperCase()}: Sofort 100 % Energie & +4 Schritte!\`)),
    (e.dealershipBuyStock = ce(se.length, a.vehicleId)),
    (e.dealershipStealStock = ce(se.length, a.vehicleId)));`,
  `  let a = fu(e);
  _plfEnsureAllV2State(e);
  resetPlayerTurnActionLimits(a, e);
  if (n) {
    collectMonthlyTurfIncome(e, a, (amt) => mu(a, amt, 1.35), (m) => du(e, m));
    e.dealershipBuyStock = ce(4, a.vehicleId);
    e.dealershipStealStock = ce(4, a.vehicleId);
  } else {
    if (!Array.isArray(e.dealershipBuyStock) || e.dealershipBuyStock.length !== 4) e.dealershipBuyStock = ce(4, a.vehicleId);
    if (!Array.isArray(e.dealershipStealStock) || e.dealershipStealStock.length !== 4) e.dealershipStealStock = ce(4, a.vehicleId);
  }
  let o = (a.grapefruitBuffTurns ?? 0) > 0 ? 4 : 0;
  a.stepsLeft = ue(a) + o;`
);

// ---------------------------------------------------------------------------
// 7. Crewmitglied anheuern, Gang + Pokémon Training, Autohaus 4-Car UI, Menus
// ---------------------------------------------------------------------------
replaceOnce(
  'v4.0 _plfRecruitSubmenu & _plfTrainSubmenu with Pokemon training',
  `function _plfRecruitSubmenu(locId, r, tOrMonth, l) {
  let month = typeof tOrMonth === 'number' ? tOrMonth : (tOrMonth?.roundMonth ?? 1);
  let recruits = getLocationRecruits(locId, month, r).map((rc) => {
    let price = Math.round(rc.price * l);
    return {
      id: \`hire_crew_\${rc.id}\`,
      title: rc.owned ? \`✅ \${rc.name} ist an Bord\` : \`\${rc.emoji} \${rc.name} anheuern\`,
      desc: \`\${rc.ability} · Startwaffe: \${de[rc.startWeapon]?.shortName || rc.startWeapon}\`,
      tag: rc.owned ? 'IN CREW' : \`\${price} €\`,
      badges: [{ text: \`🔥 \${rc.kraft}\`, tone: 'coral' }, { text: \`🧠 \${rc.hirn}\`, tone: 'ocean' }, { text: \`❤️ \${rc.maxHp}\`, tone: 'emerald' }],
      disabled: rc.owned || r.cleanMoney + r.hotMoney < price,
      visualCard: { imageUrl: getGangPortrait(rc.id, k), badges: [\`🔥 \${rc.kraft}\`, \`🧠 \${rc.hirn}\`, rc.owned ? '✅ Crew' : \`💶 \${price} €\`] },
    };
  });
  return {
    id: \`submenu_crew_\${locId}\`,
    title: \`👥 Wechselnde Crew anheuern (Monat \${month})\`,
    desc: '20-köpfiger Gang-Pool – jeden Monat neue Action-Legenden vor Ort!',
    tag: 'CREW ▸',
    badges: [{ text: \`\${r.gangMembers.length} an Bord\`, tone: 'emerald' }],
    submenuTitle: \`👥 Crew vor Ort (Monat \${month})\`,
    submenuVisualGrid: !0,
    submenuChoices: recruits,
  };
}
function _plfTrainSubmenu(stat, r, l) {
  ensureGangRoster(r);
  let cost = Math.round(280 * l);
  let items = r.gangMembers.map((mid) => {
    let gm = GANG_CATALOG[mid], ent = r.gangRoster[mid];
    if (!gm || !ent) return null;
    return {
      id: \`train_gang_\${stat}_\${mid}\`,
      title: \`\${gm.emoji} \${gm.name} trainieren\`,
      desc: stat === 'hirn' ? \`+6 🧠 Hirn (aktuell: \${ent.hirn}) → bessere Waffen & Zielgenauigkeit!\` : \`+6 💪 Kraft (\${ent.kraft}) & +18 ❤️ Max-HP (\${ent.maxHp})\`,
      tag: \`\${cost} €\`,
      badges: [{ text: stat === 'hirn' ? '🧠 +6' : '💪 +6 / ❤️ +18', tone: stat === 'hirn' ? 'ocean' : 'coral' }],
      disabled: r.cleanMoney + r.hotMoney < cost,
    };
  }).filter(Boolean);
  return {
    id: \`submenu_train_gang_\${stat}\`,
    title: stat === 'hirn' ? '🧠 Gang-Mitglied an der TUM schulen' : '💪 Gang-Mitglied trainieren (+Kraft & HP)',
    desc: items.length > 0 ? 'Wähle ein angeheuertes Gangmitglied für gezieltes Training!' : 'Heuere zuerst ein Gangmitglied an!',
    tag: 'CREW-TRAIN ▸',
    badges: [{ text: \`-\${cost} €\`, tone: 'amber' }],
    disabled: items.length === 0,
    submenuTitle: stat === 'hirn' ? '🎓 TUM Gang-Weiterbildung' : '💪 Crew Kraft- & HP-Training',
    submenuChoices: items,
  };
}`,
  `function _plfRecruitSubmenu(locId, r, tOrMonth, l) {
  let month = typeof tOrMonth === 'number' ? tOrMonth : (tOrMonth?.roundMonth ?? 1);
  let recruits = getLocationRecruits(locId, month, r).map((rc) => {
    let price = Math.round(rc.price * l);
    return {
      id: \`hire_crew_\${rc.id}\`,
      title: rc.owned ? \`✅ \${rc.name} ist an Bord\` : \`\${rc.emoji} \${rc.name} anheuern\`,
      desc: \`\${rc.ability} · Startwaffe: \${de[rc.startWeapon]?.shortName || rc.startWeapon}\`,
      tag: rc.owned ? 'IN CREW' : \`\${price} €\`,
      badges: [{ text: \`🔥 \${rc.kraft}\`, tone: 'coral' }, { text: \`🧠 \${rc.hirn}\`, tone: 'ocean' }, { text: \`❤️ \${rc.maxHp}\`, tone: 'emerald' }],
      disabled: rc.owned || r.cleanMoney + r.hotMoney < price,
      visualCard: { imageUrl: getGangPortrait(rc.id, k), badges: [\`🔥 \${rc.kraft}\`, \`🧠 \${rc.hirn}\`, rc.owned ? '✅ Crew' : \`💶 \${price} €\`] },
    };
  });
  return {
    id: \`submenu_crew_\${locId}\`,
    title: '👥 Crewmitglied anheuern',
    desc: 'Maximal 1 Crewmitglied pro Spielzug – jeden Monat neue Legenden vor Ort!',
    tag: 'CREW ▸',
    badges: [{ text: \`\${r.gangMembers.length} an Bord\`, tone: 'emerald' }],
    submenuTitle: '👥 Crewmitglied anheuern',
    submenuVisualGrid: !0,
    submenuChoices: recruits,
  };
}
function _plfTrainSubmenu(stat, r, l) {
  ensureGangRoster(r);
  ensurePokemonState(r);
  let cost = Math.round(280 * l);
  let gangItems = r.gangMembers.map((mid) => {
    let gm = GANG_CATALOG[mid], ent = r.gangRoster[mid];
    if (!gm || !ent) return null;
    return {
      id: \`train_gang_\${stat}_\${mid}\`,
      title: \`\${gm.emoji} \${gm.name} trainieren\`,
      desc: stat === 'hirn' ? \`+6 🧠 Hirn · aktuell \${ent.hirn} → bessere Waffen & Zielgenauigkeit!\` : \`+6 💪 Kraft · aktuell \${ent.kraft} & +18 ❤️ Max-HP\`,
      tag: \`\${cost} €\`,
      badges: [{ text: stat === 'hirn' ? '🧠 +6' : '💪 +6 / ❤️ +18', tone: stat === 'hirn' ? 'ocean' : 'coral' }],
      disabled: r.cleanMoney + r.hotMoney < cost,
    };
  }).filter(Boolean);
  let pokeItems = (r.pokemonBox || []).map((pokeId) => {
    let pk = POKEMON_CATALOG[pokeId];
    if (!pk) return null;
    let pStats = getEffectivePokemonStats(r, pokeId);
    return {
      id: \`train_poke_\${stat}_\${pokeId}\`,
      title: \`\${pk.emoji || '🔴'} \${pk.name} trainieren\`,
      desc: \`Lv. \${pStats.level} · +140 Training-XP für Level-Up, Attacken & Kampfwerte!\`,
      tag: \`\${cost} €\`,
      badges: [
        { text: \`Lv. \${pStats.level}\`, tone: 'emerald' },
        { text: '+140 XP', tone: stat === 'hirn' ? 'ocean' : 'coral' },
      ],
      disabled: r.cleanMoney + r.hotMoney < cost,
    };
  }).filter(Boolean);
  let items = [...gangItems, ...pokeItems];
  return {
    id: \`submenu_train_gang_\${stat}\`,
    title: stat === 'hirn' ? '🧠 Gang-Mitglied oder Pokémon schulen' : '💪 Gang-Mitglied oder Pokémon trainieren',
    desc: items.length > 0 ? 'Wähle ein Gangmitglied oder gefangenes Pokémon für gezieltes Training!' : 'Heuere zuerst ein Gangmitglied an oder fange ein Pokémon!',
    tag: 'TEAM-TRAIN ▸',
    badges: [{ text: \`-\${cost} €\`, tone: 'amber' }],
    disabled: items.length === 0,
    submenuTitle: stat === 'hirn' ? '🎓 Team-Schulung' : '💪 Team-Krafttraining',
    submenuChoices: items,
  };
}`
);

replaceOnce(
  'v4.0 autohaus monthly 4-car rotation UI',
  `    case \`autohaus\`: {
      t.dealershipBuyStock = [...se];
      t.dealershipStealStock = [...se];
      let n = t.dealershipBuyStock.map((t) => {`,
  `    case \`autohaus\`: {
      if (!Array.isArray(t.dealershipBuyStock) || t.dealershipBuyStock.length !== 4) t.dealershipBuyStock = ce(4, r.vehicleId);
      if (!Array.isArray(t.dealershipStealStock) || t.dealershipStealStock.length !== 4) t.dealershipStealStock = ce(4, r.vehicleId);
      let n = t.dealershipBuyStock.map((t) => {`
);

replaceOnce(
  'v4.0 autohaus steal & submenus labels without 23 Modelle / Energie',
  `            visualCard: {
              imageUrl: e[t],
              badges: [\`⛽ \${n.steps} Schr.\`, \`🔐 Alarm \${n.stealDifficulty}\`, \`⚡ -\${sEn} En.\`],
            },
            customChallenge: { type: \`car_heist\`, vehicleId: t },
          };
        });
      u = [
        {
          id: \`submenu_buy_cars\`,
          title: \`🛒 Auto ehrlich vom Hof kaufen\`,
          desc: \`Alle 23 neuen 3D-Fahrzeuge – frisch poliert und sofort startklar!\`,
          tag: \`BILD-WAHL ▸\`,
          badges: [{ text: \`🚗 \${t.dealershipBuyStock.length} Wagen\`, tone: \`emerald\` }],
          submenuTitle: \`🛒 Autohaus – Fahrzeug kaufen (23 Modelle)\`,
          submenuVisualGrid: !0,
          submenuChoices: n,
        },
        {
          id: \`submenu_steal_cars\`,
          title: \`🔑 Auto vom Hof knacken & kurzschließen\`,
          desc: \`Gratis Traumwagen – aber bei Fehlgriff heult Siggis Hof-Sirene!\`,
          tag: \`BILD-WAHL ▸\`,
          badges: [
            { text: \`⚡ -12 bis -18 En.\`, tone: \`neutral\` },
            { text: \`🚨 Alarm-Risiko\`, tone: \`coral\` },
          ],
          submenuTitle: \`🔑 Autohaus – Fahrzeug knacken (23 Modelle)\`,
          submenuVisualGrid: !0,
          submenuChoices: i,
        },
      ];`,
  `            visualCard: {
              imageUrl: e[t],
              badges: [\`⛽ \${n.steps} Schr.\`, \`🔐 Alarm \${n.stealDifficulty}\`, i ? \`✅ Aktiv\` : \`🔑 \${sBd}\`],
            },
            customChallenge: { type: \`car_heist\`, vehicleId: t },
          };
        });
      u = [
        {
          id: \`submenu_buy_cars\`,
          title: \`🛒 Auto ehrlich vom Hof kaufen\`,
          desc: \`Monats-Auswahl: 4 wechselnde Fahrzeuge – frisch poliert und sofort startklar!\`,
          tag: \`BILD-WAHL ▸\`,
          badges: [{ text: \`🚗 \${t.dealershipBuyStock.length} Monats-Wagen\`, tone: \`emerald\` }],
          submenuTitle: \`🛒 Autohaus – Monats-Auswahl kaufen\`,
          submenuVisualGrid: !0,
          submenuChoices: n,
        },
        {
          id: \`submenu_steal_cars\`,
          title: \`🔑 Auto vom Hof knacken & kurzschließen\`,
          desc: \`Monats-Auswahl: 4 wechselnde Fahrzeuge – bei Fehlgriff heult Siggis Hof-Sirene!\`,
          tag: \`BILD-WAHL ▸\`,
          badges: [
            { text: \`🚗 \${t.dealershipStealStock.length} Monats-Wagen\`, tone: \`ocean\` },
            { text: \`🚨 Alarm-Risiko\`, tone: \`coral\` },
          ],
          submenuTitle: \`🔑 Autohaus – Monats-Auswahl knacken\`,
          submenuVisualGrid: !0,
          submenuChoices: i,
        },
      ];`
);

replaceOnce(
  'v4.0 strand_waffen crew submenu title Crewmitglied anheuern',
  `{ id: 'submenu_crew_strand', title: \`👥 Strand-Crew anheuern (Monat \${_plfMonth})\`, desc: 'Wechselnde Action-Legenden am Praia do Barranco!', tag: 'CREW ▸', badges: [{ text: \`\${_recruits.filter((x) => !x.disabled).length} frei\`, tone: 'emerald' }], submenuTitle: \`🏝️ Crew-Rekrutierung (Monat \${_plfMonth})\`, submenuVisualGrid: !0, submenuChoices: _recruits },`,
  `{ id: 'submenu_crew_strand', title: '👥 Crewmitglied anheuern', desc: 'Maximal 1 Crewmitglied pro Spielzug – wechselnde Legenden am Praia do Barranco!', tag: 'CREW ▸', badges: [{ text: \`\${_recruits.filter((x) => !x.disabled).length} frei\`, tone: 'emerald' }], submenuTitle: '👥 Crewmitglied anheuern', submenuVisualGrid: !0, submenuChoices: _recruits },`
);

// Move Polizei-Handschellen into Geschenke überreichen in Sendling (Almbachstraße 14)
replaceOnce(
  'v4.0 sendling move handcuffs into gift handover & delete buy_medikit',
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
          title: '🩹 Hausapotheke auffüllen (Medikit +45 HP)',
          desc: \`Heilt unterwegs sofort +45 Gesundheit (Besitz: \${r.medikits || 0}).\`,
          tag: \`\${Math.round(140 * l)} € 💚\`,
          badges: [{ text: '🩺 +45 HP', tone: 'emerald' }],
          disabled: !canAffordClean(r, Math.round(140 * l)),
        }
      ),
      r.inventory.length > 0 &&
        u.push({
          id: \`deliver_gifts\`,
          title: \`💝 Alle \${r.inventory.length} Geschenke feierlich überreichen!\`,
          desc: \`Kofferraum auf, Schleife drum und dicke Liebhaberpunkte abräumen!\`,
          tag: \`🔥 HAUPTZIEL\`,
          badges: [
            { text: \`🎁 \${r.inventory.length} Stück\`, tone: \`amber\` },
            { text: \`❤️ Großer Zahltag\`, tone: \`emerald\` },
          ],
        }),`,
  `    case \`sendling\`:
      (ensurePlayerHealth(r), ensurePokemonState(r), ensureWardrobeState(r),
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
          title: '🔴 Pokémon-Box & Team',
          desc: \`Aktiv: \${(r.activePokemon || []).length}/2 · Gefangen: \${(r.pokemonBox || []).length}\`,
          tag: 'POKÉMON',
          badges: [{ text: \`\${(r.pokemonBox || []).length} im Dex\`, tone: 'amber' }],
        },
        {
          id: 'start_pokemon_duel',
          title: '⚔️ 2v2 Pokémon-Duell im Wohnzimmer',
          desc: 'Kämpfe mit deinem Team gegen 2 rivalisierende Pokémon!',
          tag: '2v2 DUELL',
          badges: [{ text: '💚 +160 €', tone: 'emerald' }, { text: '❤️ +140', tone: 'ocean' }],
        }
      ),
      (r.inventory.length > 0 || hasTrophy(r, 'police_handcuffs')) &&
        u.push(
          hasTrophy(r, 'police_handcuffs')
            ? {
                id: 'submenu_deliver_gifts',
                title: '💝 Geschenke überreichen',
                desc: 'Überreiche deine Geschenke aus dem Kofferraum oder löse die Polizei-Handschellen ein!',
                tag: '🔥 HAUPTZIEL ▸',
                badges: [
                  ...(r.inventory.length > 0 ? [{ text: \`🎁 \${r.inventory.length} Geschenke\`, tone: 'amber' }] : []),
                  { text: '🔒 Polizei-Handschellen', tone: 'emerald' },
                ],
                submenuTitle: '💝 Geschenke überreichen',
                submenuChoices: [
                  ...(r.inventory.length > 0
                    ? [
                        {
                          id: 'deliver_gifts',
                          title: \`💝 Alle \${r.inventory.length} Geschenke feierlich überreichen!\`,
                          desc: 'Kofferraum auf, Schleife drum und dicke Liebhaberpunkte abräumen!',
                          tag: '🔥 ÜBERGABE',
                          badges: [
                            { text: \`🎁 \${r.inventory.length} Stück\`, tone: 'amber' },
                            { text: '❤️ Großer Zahltag', tone: 'emerald' },
                          ],
                        },
                      ]
                    : []),
                  {
                    id: 'redeem_handcuffs_night',
                    title: '🔒 Abgenommene Polizei-Handschellen überreichen',
                    desc: 'Besondere Nacht mit deinem Schatz in der Almbachstraße 14 (+420 ❤️ & 2 Rd. Schepperlinge)!',
                    tag: '🔥 TROPHÄE',
                    badges: [{ text: '❤️ +420+', tone: 'emerald' }, { text: '🦋 2 Rd. Buff', tone: 'amber' }],
                  },
                ],
              }
            : {
                id: \`deliver_gifts\`,
                title: \`💝 Geschenke überreichen\`,
                desc: \`Alle \${r.inventory.length} Geschenke aus dem Kofferraum feierlich überreichen!\`,
                tag: \`🔥 HAUPTZIEL\`,
                badges: [
                  { text: \`🎁 \${r.inventory.length} Stück\`, tone: \`amber\` },
                  { text: \`❤️ Großer Zahltag\`, tone: \`emerald\` },
                ],
              }
        ),`
);

// Juwelier higher difficulty
replaceOnce(
  'v4.0 juwelier_lockpick difficulty 4 -> 5',
  `            customChallenge: {
              type: \`lockpick\`,
              difficulty: 4,
              title: \`🗝️ Juwelier-Tresorvitrine per Dietrich knacken\`,
            },`,
  `            customChallenge: {
              type: \`lockpick\`,
              difficulty: 5,
              title: \`🗝️ Nacht-Vitrine per Dietrich knacken\`,
            },`
);

// Central Choice Transformer & ActionCooldownEngine hook at the end of Ru(t, n)
replaceOnce(
  'v4.0 Ru central menu transformer & ActionCooldownEngine',
  `  return Iu(u, r.lastPlayedActivityId);
}`,
  `  const _deletedChoiceIds = new Set([
    'aya_confession_dirt',
    'yacht_paparazzi',
    'pub_eavesdrop_dirt',
    'cafe_soso_gossip',
    'dinner_1930',
    'spicy_sendling',
    'rollkueche_diy',
    'buy_medikit',
    'quest_nessi_pasteis',
    'play_debate_careteria',
    'helmut_tribute',
    'play_couples_cafe',
    'quest_carina_alarm',
    'calm_monika',
    'werner_aluhut_boss',
    'smuggle_tetris',
    'glockenbach_rooftop_date',
    'recharge_joker',
    'therme_poolbar_date',
  ]);
  const _renameMap = {
    play_couples_sendling: '💘 200 Fragen',
    play_couples_bleriot: '💘 200 Fragen',
    play_couples_careteria: '💘 200 Fragen',
    play_moorhuhn: '🌹 Wiesn-Moorhuhn',
    pool_luigi_backroom: '🎱 Ehren-Partie 8-Ball',
    brew_special: '🧪 Spezial-Charge in der Brauküche kochen',
    pipe_dream_christiane: '🔧 Wasserleitung',
    quest_oma_thea: '🍊 Oma Theas Fotoalbum',
    quest_patrick_wingman: r.gangMembers.includes('patrick') ? '🚜 Patricks Traktor-Parcours' : '🚜 Patrick ins Team holen',
    quest_jakl_gleis44: '🎛️ Jakls Gleis-44-Turntable-Drop',
    turf_fight_strand: '⚔️ Bandenkampf anzetteln',
    turf_fight_bucht: '⚔️ Bandenkampf anzetteln',
    turf_fight_hafen: '⚔️ Bandenkampf anzetteln',
    smuggle_lagoon: '🏎️ Schmuggelfahrt',
    airport_pickpocket: '👜 Taschendiebstahl',
    bier_taschendieb: '👜 Taschendiebstahl',
    cafe_pickpocket: '👜 Taschendiebstahl',
    doodle_jump_rooftop: '🪜 Balkon-Kletter-Sprint',
    pfand_counterfeit_press: '💵 Blüten-Druckerei im Hinterzimmer',
  };
  const _badgeOverrideMap = {
    tum_logic_rotation: [{ text: \`-\${Math.round(180 * l)} € 💚\`, tone: 'amber' }, { text: '🧠 +8 Hirn', tone: 'ocean' }, { text: '❤️ +120', tone: 'emerald' }],
    tum_hirn_basic: [{ text: \`-\${Math.round(150 * l)} €\`, tone: 'amber' }, { text: '🧠 +6 Hirn', tone: 'ocean' }],
    tum_hirn_master: [{ text: \`-\${Math.round(240 * l)} €\`, tone: 'amber' }, { text: '🧠 +8 Hirn', tone: 'ocean' }],
    crossword_tum: [{ text: '🧠 +8 Hirn', tone: 'ocean' }, { text: '❤️ +195', tone: 'emerald' }],
    crossword_careteria: [{ text: '💚 +160 € & 🧠 +4', tone: 'ocean' }, { text: '❤️ +210', tone: 'emerald' }],
    crossword_schwabing: [{ text: '✨ +4 Charme & 🧠 +4', tone: 'ocean' }, { text: '❤️ +215', tone: 'emerald' }],
    crossword_oma_thea: [{ text: '❤️ +235', tone: 'emerald' }, { text: '🧠 +4 Hirn', tone: 'ocean' }],
    impro_perfect_day: [{ text: \`-\${Math.round(180 * l)} €\`, tone: 'amber' }, { text: '🧠 +4 Hirn', tone: 'ocean' }, { text: '❤️ +370', tone: 'emerald' }],
    chess_sendling: [{ text: '❤️ +275', tone: 'emerald' }, { text: '🧠 +4 Hirn', tone: 'ocean' }],
    chess_careteria: [{ text: '❤️ +275', tone: 'emerald' }, { text: '🧠 +4 Hirn', tone: 'ocean' }],
    chess_christiane: [{ text: '❤️ +285', tone: 'emerald' }, { text: '🧠 +4 Hirn', tone: 'ocean' }],
    chess_schwabing: [{ text: '❤️ +275', tone: 'emerald' }, { text: '🧠 +4 Hirn', tone: 'ocean' }],
    bomber_sendling_op: [{ text: '💚 +360 €', tone: 'ocean' }, { text: '🧠 +4 & 💪 +4', tone: 'amber' }, { text: '❤️ +240', tone: 'emerald' }],
    doodle_jump_rooftop: [{ text: \`-\${Math.round(80 * l)} €\`, tone: 'amber' }, { text: '💪 +2 Kraft', tone: 'coral' }, { text: '❤️ +225', tone: 'emerald' }],
    ring_showdown_duel: [{ text: '💪 +6 Kraft & +320 €', tone: 'coral' }, { text: '❤️ +210', tone: 'emerald' }],
    dstroy_retro_arena: [{ text: '💚 +360 € & 💪 +6', tone: 'amber' }, { text: '❤️ +225', tone: 'emerald' }],
    bomber_olympia_op: [{ text: '💚 +410 € & 💪 +6', tone: 'ocean' }, { text: '❤️ +230', tone: 'emerald' }],
    pinball_gleis44: [{ text: '💚 +290 € & ✨ +6', tone: 'ocean' }, { text: '❤️ +235', tone: 'emerald' }],
    festival_neon_trip: [{ text: '❤️ +235 & ✨ +6', tone: 'emerald' }, { text: '💚 +260 €', tone: 'ocean' }],
    crack_vault: [{ text: \`🔥 +\${920 + r.stats.hirn * 4} €\`, tone: 'amber' }, { text: '🧠 +4 Hirn', tone: 'ocean' }, { text: '🚨 SEK-Alarm', tone: 'coral' }],
    brew_special: [{ text: \`🔥 +\${Math.min(400, 250 + Math.round(r.stats.hirn * 1.5))} € (2,25×)\`, tone: 'amber' }, { text: '💥 Explosiv', tone: 'coral' }],
    smuggle_lagoon: [{ text: '🔥 bis 500 € + Faktor', tone: 'amber' }, { text: '🚗 Schadens-Risiko', tone: 'coral' }],
    pool_luigi_backroom: [{ text: r.loanDebt > 0 ? '💚 -380 € Schulden + 260 €' : '💚 +490 €', tone: 'emerald' }],
    play_sokoban: [{ text: '🧠 +2 & 💪 +4', tone: 'ocean' }, { text: '❤️ + €', tone: 'emerald' }],
    pipe_dream_christiane: [{ text: '❤️ +245 & 🧠 +4', tone: 'emerald' }, { text: '💚 +180 €', tone: 'ocean' }],
    pipe_dream_monika: [{ text: '❤️ +245 & 🧠 +4', tone: 'emerald' }, { text: '💚 +180 €', tone: 'ocean' }],
    quest_patrick_wingman: [{ text: '💪 +4 Kraft', tone: 'coral' }, { text: r.gangMembers.includes('patrick') ? '💚 +180 €' : '🛡️ Patrick ins Team', tone: 'ocean' }, { text: '❤️ +235', tone: 'emerald' }],
    aya_charme: [{ text: \`-\${Math.round(150 * l)} €\`, tone: 'amber' }, { text: '🧠 +4 Hirn', tone: 'ocean' }],
    aya_kraft: [{ text: \`-\${Math.round(150 * l)} €\`, tone: 'amber' }, { text: '✨ +2 & 💪 +2', tone: 'coral' }, { text: '🩺 +20 HP', tone: 'emerald' }],
    turf_fight_strand: [{ text: '🎲 Zufallsbeute: €, Waffen, Akten', tone: 'amber' }, { text: '🏴‍☠️ Revier-Chance', tone: 'coral' }],
    turf_fight_bucht: [{ text: '🎲 Zufallsbeute: €, Waffen, Akten', tone: 'amber' }, { text: '🏴‍☠️ Revier-Chance', tone: 'coral' }],
    turf_fight_hafen: [{ text: '🎲 Zufallsbeute: €, Waffen, Akten', tone: 'amber' }, { text: '🏴‍☠️ Revier-Chance', tone: 'coral' }],
    play_couples_sendling: [{ text: '❤️ +140–420', tone: 'emerald' }, { text: '💘 Paar-Quiz', tone: 'ocean' }],
    play_couples_bleriot: [{ text: '❤️ +140–420', tone: 'emerald' }, { text: '💘 Paar-Quiz', tone: 'ocean' }],
    play_couples_careteria: [{ text: '❤️ +140–420', tone: 'emerald' }, { text: '💘 Paar-Quiz', tone: 'ocean' }],
  };
  const _pruneAndUpdate = (arr) => {
    if (!Array.isArray(arr)) return [];
    const out = [];
    for (const item of arr) {
      if (!item || _deletedChoiceIds.has(item.id)) continue;
      if (Array.isArray(item.submenuChoices)) {
        item.submenuChoices = _pruneAndUpdate(item.submenuChoices);
        if (item.submenuChoices.length === 0) continue;
      }
      if (_renameMap[item.id]) item.title = _renameMap[item.id];
      if (_badgeOverrideMap[item.id]) item.badges = _badgeOverrideMap[item.id];
      if (item.id === 'festival_neon_trip') item.desc = '26 s · 9 Klarheits-Sterne · Sieg: +6 Charme, +260 € & +235 ❤️';
      if (item.id === 'aya_charme') item.disabled = r.cleanMoney + r.hotMoney < Math.round(150 * l) || r.stats.hirn >= 100;
      if (item.id === 'aya_kraft') item.disabled = r.cleanMoney + r.hotMoney < Math.round(150 * l);
      out.push(item);
    }
    return out;
  };
  u = _pruneAndUpdate(u);
  return applyLocationRulesToChoices(t, r, n, u);
}`
);

// ---------------------------------------------------------------------------
// 8. Reward Caps, Cooldown Recording & Unified Gang Loot in Hu / Uu / Mf / If
// ---------------------------------------------------------------------------
replaceOnce(
  'v4.0 Hu recordCompletedLocationAction hook (exempt Endboss retries)',
  `function Hu(e, t, n, r = !0) {
  let i = fu(e),
    a = Uu(e, t, n, r);`,
  `function Hu(e, t, n, r = !0) {
  let i = fu(e);
  if (t?.id && n && n !== 'helmut_tribute' && n !== 'werner_aluhut_boss') {
    recordCompletedLocationAction(e, i, t.id, n, i.lastPlayedActivityId || n);
  }
  let a = Uu(e, t, n, r);`
);

replaceOnce(
  'v4.0 hotel_lazarett & acc_pool_heal without Energie',
  `  if (n.startsWith(\`hotel_lazarett_\`)) {
    let _cost = Math.round(70 * o);
    bu(i, _cost);
    healPlayer(i, 100);
    healAllPokemonAndCrewBattleHp(i);
    i.gangMoraleBuffTurns = Math.max(i.gangMoraleBuffTurns || 0, 3);
    F.loveFanfare();
    du(e, \`🚑 \${i.name} gönnt der Crew das Gang-Lazarett (+30 En., +3 Rd. Moral-Buff)!\`);
    return {
      speaker: t.npcName,
      portrait: t.npcPortrait,
      headline: \`🚑 Gang-Lazarett & Moral-Buff aktiv!\`,
      text: \`Deine Crew ist top erholt: +30 ⚡ Energie & 3 Runden lang +10 % Schaden, +8 % Treffer & +8 % HP im Bandenkampf!\`,
      instantToast: !0,
      toastBadges: [\`⚡ +30 En.\`, \`⚔️ Moral 3 Rd.\`, \`-\${_cost} €\`],
    };
  }`,
  `  if (n.startsWith(\`hotel_lazarett_\`)) {
    let _cost = Math.round(70 * o);
    bu(i, _cost);
    healPlayer(i, 100);
    healAllPokemonAndCrewBattleHp(i);
    i.gangMoraleBuffTurns = Math.max(i.gangMoraleBuffTurns || 0, 3);
    F.loveFanfare();
    du(e, \`🚑 \${i.name} gönnt der Crew das Gang-Lazarett (100 HP & +3 Rd. Moral-Buff)!\`);
    return {
      speaker: t.npcName,
      portrait: t.npcPortrait,
      headline: \`🚑 Gang-Lazarett & Moral-Buff aktiv!\`,
      text: \`Du, deine Crew und alle Pokémon sind auf 100 HP geheilt (+3 Runden Moral-Buff im Bandenkampf)!\`,
      instantToast: !0,
      toastBadges: [\`🩺 100 HP\`, \`⚔️ Moral 3 Rd.\`, \`-\${_cost} €\`],
    };
  }`
);

replaceOnce(
  'v4.0 acc_pool_heal HP instead of Energie',
  `  if (n.startsWith(\`acc_pool_heal_\`))
    return (
      (i.energy = i.maxEnergy),
      F.loveFanfare(),
      {
        speaker: t.npcName,
        portrait: t.npcPortrait,
        headline: \`🏖️ Erfrischt im Infinity-Pool: 100 % Energie!\`,
        text: \`Kühles Wasser, Meeresbrise und doppelter Espresso – du bist wieder topfit!\`,
        instantToast: !0,
        toastBadges: [\`🏖️ 100 % Energie!\`],
      }
    );`,
  `  if (n.startsWith(\`acc_pool_heal_\`))
    return (
      healPlayer(i, 30),
      F.loveFanfare(),
      {
        speaker: t.npcName,
        portrait: t.npcPortrait,
        headline: \`🏖️ Erfrischt im Infinity-Pool: +30 HP!\`,
        text: \`Kühles Wasser, Meeresbrise und doppelter Espresso – du bist wieder topfit!\`,
        instantToast: !0,
        toastBadges: [\`🩺 +30 HP!\`],
      }
    );`
);

replaceOnce(
  'v4.0 buycar & stealcar keep monthly 4-car dealership stock',
  `      (i.stepsLeft += Math.max(0, l - c)),
      (e.dealershipBuyStock = ce(se.length, r)),
      F.loveFanfare(),`,
  `      (i.stepsLeft += Math.max(0, l - c)),
      F.loveFanfare(),`
);

replaceOnce(
  'v4.0 stealcar keep monthly 4-car dealership stock',
  `    if (((i.energy = Math.max(0, i.energy - _sEn)), (e.dealershipStealStock = ce(se.length, a)), r)) {`,
  `    if (r) {`
);

// Pokémon training handler right next to train_gang_
replaceOnce(
  'v4.0 train_poke_ handler in Uu',
  `  if (t.id === \`hotel\` || n.startsWith(\`buywpn_\`) || n.startsWith(\`hire_crew_\`) || n.startsWith(\`train_gang_\`)) {`,
  `  if (t.id === \`hotel\` || n.startsWith(\`buywpn_\`) || n.startsWith(\`hire_crew_\`) || n.startsWith(\`train_gang_\`) || n.startsWith(\`train_poke_\`)) {
    if (n.startsWith(\`train_poke_\`)) {
      let m = n.match(/^train_poke_(hirn|kraft)_(.+)$/);
      if (m) {
        let stat = m[1], pokeId = m[2], cost = Math.round(280 * o), pk = POKEMON_CATALOG[pokeId];
        if (!pk) return { speaker: t.npcName, portrait: t.npcPortrait, headline: '⚠️ Pokémon nicht gefunden', text: '' };
        bu(i, cost, !0);
        let xpRes = awardPokemonBattleXp(i, [pokeId], 140);
        let entry = xpRes[0] || { name: pk.name, oldLevel: 1, newLevel: 1, leveledUp: false };
        let comp = getEffectivePokemonStats(i, pokeId);
        F.loveFanfare();
        du(e, \`🔴 \${i.name} trainiert \${pk.emoji || '🔴'} \${pk.name} (Lv. \${comp.level})!\`);
        return {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: entry.leveledUp ? \`🌟 LEVEL-UP! \${pk.name} erreicht Lv. \${entry.newLevel}!\` : \`🔴 \${pk.name} intensiv trainiert (+140 XP)!\`,
          text: \`Aktuell Lv. \${comp.level} · HP \${comp.hp} · Angriff \${comp.atk} · Tempo \${comp.spd}!\`,
          instantToast: !0,
          toastBadges: [entry.leveledUp ? \`🌟 Lv. \${entry.newLevel}!\` : '+140 XP', \`-\${cost} €\`],
        };
      }
    }`
);

// TUM max +8 Hirn & Ayahuasca caps
replaceOnce(
  'v4.0 TUM max +8 Hirn & Ayahuasca stat caps',
  `      let _gain = r ? (_hintUsed ? 14 : 18) : 6;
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
    if (n === \`tum_math_blitz\`) {
      if (!payCleanOnly(i, Math.round(180 * o))) return { speaker: t.npcName, portrait: t.npcPortrait, headline: '💚 Sauberes Geld nötig!', text: 'Studiengebühren an der TUM nur in sauberem Geld!' };
      let n = r ? 18 : 6;
      i.stats.hirn = Math.min(100, i.stats.hirn + n);
      let a = r ? hu(e, i, scaleActivityLove(190, 'minor')) : 0;
      return {
        speaker: t.npcName,
        portrait: t.npcPortrait,
        headline: r
          ? \`📐 1,0-SUMMA CUM LAUDE! +\${n} Hirn (jetzt \${i.stats.hirn}) & +\${a} ❤️!\`
          : \`📐 Solides Hörsaal-Training: +\${n} Hirn (jetzt \${i.stats.hirn})!\`,
        text: r
          ? \`Prof. Dr. Streng zieht ehrfürchtig die Brille ab – Bestnote im Blitzrechnen!\`
          : \`Gutes Kopfrechen-Warmup für die nächste Klausurrunde!\`,
      };
    }
    let a = n === \`tum_hirn_master\`,
      s = Math.round((a ? 240 : 150) * o);
    bu(i, s);
    let c = r ? (a ? 16 : 12) : 4;
    return (
      (i.stats.hirn = Math.min(100, i.stats.hirn + c)),
      {
        speaker: t.npcName,
        portrait: t.npcPortrait,
        headline: r
          ? \`🎓 Bestanden! +\${c} Hirn (jetzt \${i.stats.hirn})!\`
          : \`📚 Nachsitzen: +\${c} Hirn (jetzt \${i.stats.hirn})!\`,
        text: r
          ? \`Schaltet schwerere Waffen & leichtere Tresore frei!\`
          : \`Knapp daneben, aber trotzdem etwas dazugelernt.\`,
        instantToast: !0,
        toastBadges: [\`🧠 +\${c} Hirn\`, \`-\${s} €\`],
      }
    );
  }
  if (t.id === \`ayahuasca\`) {
    if (n === \`aya_charme\`) {
      let e = Math.round(150 * o);
      bu(i, e);
      let n = r ? 14 : 5;
      return (
        (i.stats.charme = Math.min(100, i.stats.charme + n)),
        {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`✨ Aura leuchtet! +\${n} Charme (jetzt \${i.stats.charme})!\`,
          text: \`Bessere Chancen beim Schmieren und Flirten!\`,
          instantToast: !0,
          toastBadges: [\`✨ +\${n} Charme\`, \`-\${e} €\`],
        }
      );
    }
    if (n === \`aya_kraft\`) {
      let e = Math.round(150 * o);
      bu(i, e);
      let n = r ? 14 : 5;
      return (
        (i.stats.kraft = Math.min(100, i.stats.kraft + n)),
        r && (i.hp = Math.min(100, (i.hp ?? 100) + 20)),
        {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`🧊 Eisbad gemeistert! +\${n} Kraft (jetzt \${i.stats.kraft})!\`,
          text: r ? \`Ruhiger Atem in der Zedern-Tonne: außerdem +20 HP Gesundheit!\` : \`Tapfer durchgehalten im Eiswasser!\`,
          instantToast: !0,
          toastBadges: [\`💪 +\${n} Kraft\`, ...(r ? [\`🩺 +20 HP\`] : []), \`-\${e} €\`],
        }
      );
    }`,
  `      let _gain = r ? (_hintUsed ? 6 : 8) : 3;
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
            ? \`Prof. Streng nickt anerkennend — nächstes Mal wartet schon das nächste Logik-Modul!\`
            : \`Prof. Streng verneigt sich — fehlerfreie Logik ohne einen einzigen Tipp!\`)
          : \`Wichtige Erkenntnisse für die nächste Wechsel-Runde an der TUM!\`,
      };
    }
    if (n === \`tum_math_blitz\`) {
      if (!payCleanOnly(i, Math.round(180 * o))) return { speaker: t.npcName, portrait: t.npcPortrait, headline: '💚 Sauberes Geld nötig!', text: 'Studiengebühren an der TUM nur in sauberem Geld!' };
      let n = r ? 8 : 3;
      i.stats.hirn = Math.min(100, i.stats.hirn + n);
      let a = r ? hu(e, i, scaleActivityLove(190, 'minor')) : 0;
      return {
        speaker: t.npcName,
        portrait: t.npcPortrait,
        headline: r
          ? \`📐 1,0-SUMMA CUM LAUDE! +\${n} Hirn (jetzt \${i.stats.hirn}) & +\${a} ❤️!\`
          : \`📐 Solides Hörsaal-Training: +\${n} Hirn (jetzt \${i.stats.hirn})!\`,
        text: r
          ? \`Prof. Dr. Streng zieht ehrfürchtig die Brille ab – Bestnote im Blitzrechnen!\`
          : \`Gutes Kopfrechen-Warmup für die nächste Klausurrunde!\`,
      };
    }
    let a = n === \`tum_hirn_master\`,
      s = Math.round((a ? 240 : 150) * o);
    bu(i, s);
    let c = r ? (a ? 8 : 6) : 2;
    return (
      (i.stats.hirn = Math.min(100, i.stats.hirn + c)),
      {
        speaker: t.npcName,
        portrait: t.npcPortrait,
        headline: r
          ? \`🎓 Bestanden! +\${c} Hirn (jetzt \${i.stats.hirn})!\`
          : \`📚 Nachsitzen: +\${c} Hirn (jetzt \${i.stats.hirn})!\`,
        text: r
          ? \`Schaltet schwerere Waffen & leichtere Tresore frei!\`
          : \`Knapp daneben, aber trotzdem etwas dazugelernt.\`,
        instantToast: !0,
        toastBadges: [\`🧠 +\${c} Hirn\`, \`-\${s} €\`],
      }
    );
  }
  if (t.id === \`ayahuasca\`) {
    if (n === \`aya_charme\`) {
      let e = Math.round(150 * o);
      bu(i, e);
      let n = r ? 4 : 2;
      return (
        (i.stats.hirn = Math.min(100, i.stats.hirn + n)),
        {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`✨ Schamanen-Erkenntnis! +\${n} Hirn (jetzt \${i.stats.hirn})!\`,
          text: \`Klare Vision im Räuchersalbei!\`,
          instantToast: !0,
          toastBadges: [\`🧠 +\${n} Hirn\`, \`-\${e} €\`],
        }
      );
    }
    if (n === \`aya_kraft\`) {
      let e = Math.round(150 * o);
      bu(i, e);
      let _k = r ? 2 : 1, _ch = r ? 2 : 0;
      return (
        (i.stats.kraft = Math.min(100, i.stats.kraft + _k)),
        _ch > 0 && (i.stats.charme = Math.min(100, i.stats.charme + _ch)),
        r && (i.hp = Math.min(100, (i.hp ?? 100) + 20)),
        {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: r ? \`🧊 Eisbad gemeistert! +2 Charme, +2 Kraft & +20 HP!\` : \`🧊 Tapfer im Eiswasser! (+1 Kraft)\`,
          text: r ? \`Ruhiger Atem in der Zedern-Tonne stärkt Körper und Ausstrahlung!\` : \`Tapfer durchgehalten im Eiswasser!\`,
          instantToast: !0,
          toastBadges: r ? [\`✨ +2 Charme\`, \`💪 +2 Kraft\`, \`🩺 +20 HP\`, \`-\${e} €\`] : [\`💪 +1 Kraft\`, \`-\${e} €\`],
        }
      );
    }`
);

// Smuggle lagoon max 500 € + factor
replaceOnce(
  'v4.0 smuggle_lagoon max 500 EUR + factor',
  `    if (n === \`smuggle_lagoon\`)
      return (
        (i.energy = Math.max(0, i.energy - 22)),
        r
          ? (mu(i, 780, 2.45),
            (i.wantedLevel = Math.min(5, i.wantedLevel + 1)),
            {
              speaker: t.npcName,
              portrait: t.npcPortrait,
              headline: \`🏎️ SCHMUGGEL-JACKPOT: +780 € Heißes Geld (2,45×)!\`,
              text: \`Alle Hafen-Checkpoints rasant gemeistert!\`,
            })`,
  `    if (n === \`smuggle_lagoon\`) {
      let _dmgPct = Math.max(0, Math.min(0.8, Number(i._plfLastSmuggleDamagePct) || 0));
      delete i._plfLastSmuggleDamagePct;
      let _basePay = Math.max(180, Math.min(500, Math.round(500 * (1 - _dmgPct * 0.55))));
      return r
        ? (mu(i, _basePay, 1.85),
          (i.wantedLevel = Math.min(5, i.wantedLevel + 1)),
          {
            speaker: t.npcName,
            portrait: t.npcPortrait,
            headline: \`🏎️ SCHMUGGELFAHRT GEGLÜCKT: +\${_basePay} € Heißes Geld (1,85×)!\`,
            text: _dmgPct > 0 ? \`Karibik-Route geschafft (Fahrzeugschaden -\${Math.round(_dmgPct * 100)} % vom Maximalgewinn abgezogen)!\` : \`Kratzerfreie Fahrt entlang der Karibikküste – voller 500 € Grundgewinn!\`,
          })`
);

replaceOnce(
  'v4.0 smuggle_lagoon close brace',
  `                npcName: \`Küstenwache\`,
                npcPortrait: \`obermeier\`,
              },
            }
      );`,
  `                npcName: \`Küstenwache\`,
                npcPortrait: \`obermeier\`,
              },
            };
    }`
);

// Expansion locations caps in Uu (thiel_graffiti, sonebite_handstand, sonebite_choreo, therme_spanner_defense)
replaceOnce(
  'v4.0 expansion stat caps in Uu',
  `    case \`thiel_graffiti\`: {
      let _cost = Math.round(60 * o);
      bu(i, _cost);
      i.stats.charme = Math.min(100, i.stats.charme + 9);
      let _lv = hu(e, i, 110);
      return (
        F.loveFanfare(),
        du(e, \`🎨 \${i.name} sprüht ein Pop-Art-Herz beim Bahnwärter Thiel (+9 Charme, +\${_lv} ❤️)!\`),
        {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`🎨 Container-Wand verschönert! (+9 Charme & +\${_lv} ❤️)\`,
          text: \`Dein leuchtendes Neo-Retro-Graffiti ist jetzt der Blickfang am Viehhof!\`,
          instantToast: !0,
          toastBadges: [\`✨ +9 Charme\`, \`❤️ +\${_lv}\`, \`-\${_cost} €\`],
        }
      );
    }`,
  `    case \`thiel_graffiti\`: {
      let _cost = Math.round(60 * o);
      bu(i, _cost);
      i.stats.charme = Math.min(100, i.stats.charme + 6);
      let _lv = hu(e, i, 110);
      return (
        F.loveFanfare(),
        du(e, \`🎨 \${i.name} sprüht ein Container-Kunstwerk beim Bahnwärter Thiel (+6 Charme, +\${_lv} ❤️)!\`),
        {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`🎨 Container-Wand verschönert! (+6 Charme & +\${_lv} ❤️)\`,
          text: \`Dein leuchtendes Neo-Retro-Graffiti ist jetzt der Blickfang am Viehhof!\`,
          instantToast: !0,
          toastBadges: [\`✨ +6 Charme\`, \`❤️ +\${_lv}\`, \`-\${_cost} €\`],
        }
      );
    }`
);

replaceOnce(
  'v4.0 sonebite & therme stat caps in Uu',
  `    case \`sonebite_handstand\`: {
      let _cost = Math.round(110 * o);
      bu(i, _cost);
      if (!r)
        return (
          (i.stats.kraft = Math.min(100, i.stats.kraft + 3)),
          {
            speaker: t.npcName,
            portrait: t.npcPortrait,
            headline: \`🤸 Knapp aus dem Handstand gekippt (+3 Kraft)\`,
            text: \`Gute Körperspannung geübt – beim nächsten Versuch steht er wie eine Eins!\`,
          }
        );
      return (
        (i.stats.kraft = Math.min(100, i.stats.kraft + 12)),
        (i.stats.charme = Math.min(100, i.stats.charme + 8)),
        du(e, \`🤸 \${i.name} meistert die Handstand-Session bei Sonebite (+12 Kraft, +8 Charme)!\`),
        {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`🤸 Handstand wie aus dem Lehrbuch! (+12 Kraft & +8 Charme)\`,
          text: \`Perfekte Balance im Studio – das ganze Team applaudiert!\`,
        }
      );
    }
    case \`sonebite_choreo\`: {
      let _cost = Math.round(120 * o);
      bu(i, _cost);
      if (!r)
        return (
          (i.stats.charme = Math.min(100, i.stats.charme + 3)),
          {
            speaker: t.npcName,
            portrait: t.npcPortrait,
            headline: \`💃 Einmal kurz aus dem Takt geraten (+3 Charme)\`,
            text: \`Kopf hoch – der Beat sitzt beim nächsten Durchlauf!\`,
          }
        );
      i.stats.charme = Math.min(100, i.stats.charme + 10);
      let _lv = hu(e, i, 195);
      return (
        du(e, \`💃 \${i.name} rockt die Choreo bei Sonebite (+10 Charme, +\${_lv} ❤️)!\`),
        {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`💃 Studio-Choreo gerockt! (+10 Charme & +\${_lv} ❤️)\`,
          text: \`Synchron, geschmeidig und voller Energie durchs ganze Studio!\`,
        }
      );
    }
    case \`therme_spanner_defense\`: {
      if (!r)
        return {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`🚿 Der Spanner ist ins Dampfbad entwischt!\`,
          text: \`Beim nächsten Mal zielsicherer mit dem Handtuch wedeln!\`,
        };
      i.cleanMoney += 180;
      i.stats.charme = Math.min(100, i.stats.charme + 10);
      let _lv = hu(e, i, 210);
      return (
        du(e, \`🚿 \${i.name} verscheucht den Therme-Spanner (+180 € 💚, +10 Charme, +\${_lv} ❤️)!\`),
        {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`🚿 Saubere Abwehr in der Therme! (+180 € 💚, +10 Charme & +\${_lv} ❤️)\`,
          text: \`Applaus im Palmenparadies – der Bademeister spendiert eine Ehrenprämie!\`,
        }
      );
    }`,
  `    case \`sonebite_handstand\`: {
      let _cost = Math.round(110 * o);
      bu(i, _cost);
      if (!r)
        return (
          (i.stats.kraft = Math.min(100, i.stats.kraft + 2)),
          {
            speaker: t.npcName,
            portrait: t.npcPortrait,
            headline: \`🤸 Knapp aus dem Handstand gekippt (+2 Kraft)\`,
            text: \`Gute Körperspannung geübt – beim nächsten Versuch steht er wie eine Eins!\`,
          }
        );
      return (
        (i.stats.kraft = Math.min(100, i.stats.kraft + 4)),
        (i.stats.charme = Math.min(100, i.stats.charme + 6)),
        du(e, \`🤸 \${i.name} meistert den Handstand-Kurs bei SoneBite (+4 Kraft, +6 Charme)!\`),
        {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`🤸 Handstand wie aus dem Lehrbuch! (+4 Kraft & +6 Charme)\`,
          text: \`Perfekte Balance – das ganze Team applaudiert!\`,
        }
      );
    }
    case \`sonebite_choreo\`: {
      let _cost = Math.round(120 * o);
      bu(i, _cost);
      if (!r)
        return (
          (i.stats.charme = Math.min(100, i.stats.charme + 2)),
          {
            speaker: t.npcName,
            portrait: t.npcPortrait,
            headline: \`💃 Einmal kurz aus dem Takt geraten (+2 Charme)\`,
            text: \`Kopf hoch – der Beat sitzt beim nächsten Durchlauf!\`,
          }
        );
      i.stats.charme = Math.min(100, i.stats.charme + 6);
      i.stats.kraft = Math.min(100, i.stats.kraft + 6);
      let _lv = hu(e, i, 195);
      return (
        du(e, \`💃 \${i.name} rockt Choreografie üben bei SoneBite (+6 Charme, +6 Kraft, +\${_lv} ❤️)!\`),
        {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`💃 Choreografie gerockt! (+6 Charme, +6 Kraft & +\${_lv} ❤️)\`,
          text: \`Synchron, geschmeidig und voller Körperspannung!\`,
        }
      );
    }
    case \`therme_spanner_defense\`: {
      if (!r)
        return {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`🚿 Der Spanner ist ins Dampfbad entwischt!\`,
          text: \`Beim nächsten Mal zielsicherer mit dem Handtuch wedeln!\`,
        };
      i.cleanMoney += 180;
      i.stats.charme = Math.min(100, i.stats.charme + 6);
      i.stats.kraft = Math.min(100, i.stats.kraft + 4);
      let _lv = hu(e, i, 210);
      return (
        du(e, \`🚿 \${i.name} verscheucht den Therme-Spanner (+180 € 💚, +6 Charme, +4 Kraft, +\${_lv} ❤️)!\`),
        {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`🚿 Saubere Abwehr in der Therme! (+180 € 💚, +6 Charme, +4 Kraft & +\${_lv} ❤️)\`,
          text: \`Applaus im Palmenparadies – der Bademeister spendiert eine Ehrenprämie!\`,
        }
      );
    }`
);

// Brauküche max 400 * 2.25 & Tresorknacken +4 Hirn
replaceOnce(
  'v4.0 brew_special max 400*2.25 & crack_vault +4 Hirn',
  `      {
        let e = 620 + i.stats.hirn * 3;
        return (
          mu(i, e, 2.25),
          (i.wantedLevel = Math.min(5, i.wantedLevel + 1)),
          {
            speaker: t.npcName,
            portrait: t.npcPortrait,
            headline: \`🧪 99,1 % Reinheit! +\${e} € Heißes Geld (2,25×)!\`,
            text: \`Meisterhaft synthetisiert!\`,
          }
        );
      }
    case \`crack_vault\`:
      if (((i.energy = Math.max(0, i.energy - 30)), !r))
        return {
          speaker: \`Kommissar Obermeier\`,
          portrait: \`obermeier\`,
          headline: \`🚨 STILLER BANK-ALARM AUSGELÖST!\`,
          text: \`Das SEK umstellt die Bank – ab ins Fluchtauto!\`,
          busted: {
            reason: \`Einbruch in den Bank-Tresorraum\`,
            severity: 4,
            buildingId: t.id,
            npcName: \`Sondereinsatzkommando\`,
            npcPortrait: \`obermeier\`,
          },
        };
      {
        let e = 920 + i.stats.hirn * 4;
        return (
          mu(i, e, 2.45),
          (i.wantedLevel = Math.min(5, i.wantedLevel + 1)),
          {
            speaker: i.name,
            portrait: i.portrait,
            headline: \`🎧🔐 AKUSTIK-TRESOR GEKNACKT! +\${e} € Heißes Geld (2,45×)!\`,
            text: \`Alle 3 Zuhaltungen allein übers Gehör eingerastet!\`,
          }
        );
      }`,
  `      {
        let e = Math.min(400, 250 + Math.round(i.stats.hirn * 1.5));
        return (
          mu(i, e, 2.25),
          (i.wantedLevel = Math.min(5, i.wantedLevel + 1)),
          {
            speaker: t.npcName,
            portrait: t.npcPortrait,
            headline: \`🧪 99,1 % Reinheit! +\${e} € Heißes Geld (2,25×)!\`,
            text: \`Meisterhaft in der Brauküche synthetisiert!\`,
          }
        );
      }
    case \`crack_vault\`:
      if (!r)
        return {
          speaker: \`Kommissar Obermeier\`,
          portrait: \`obermeier\`,
          headline: \`🚨 STILLER BANK-ALARM AUSGELÖST!\`,
          text: \`Das SEK umstellt die Bank – ab ins Fluchtauto!\`,
          busted: {
            reason: \`Einbruch in den Bank-Tresorraum\`,
            severity: 4,
            buildingId: t.id,
            npcName: \`Sondereinsatzkommando\`,
            npcPortrait: \`obermeier\`,
          },
        };
      {
        let e = 920 + i.stats.hirn * 4;
        i.stats.hirn = Math.min(100, i.stats.hirn + 4);
        return (
          mu(i, e, 2.45),
          (i.wantedLevel = Math.min(5, i.wantedLevel + 1)),
          {
            speaker: i.name,
            portrait: i.portrait,
            headline: \`🎧🔐 AKUSTIK-TRESOR GEKNACKT! +\${e} € 🔥 & +4 Hirn!\`,
            text: \`Alle 3 Zuhaltungen allein übers Gehör eingerastet!\`,
          }
        );
      }`
);

// impro_perfect_day +4 Hirn & clean Energy strings in bleriot/villa/icecream
replaceOnce(
  'v4.0 impro_perfect_day +4 Hirn',
  `    case \`impro_perfect_day\`:
      return (
        bu(i, Math.round(180 * o)),
        r
          ? {
              speaker: \`Alex & 20 Freunde\`,
              portrait: \`alex\`,
              headline: \`🎭 „OK!“ – Standing Ovations (+\${hu(e, i, 370)} ❤️)!\`,
              text: \`Jeder Einsatz saß perfekt!\`,
            }`,
  `    case \`impro_perfect_day\`:
      return (
        bu(i, Math.round(180 * o)),
        r
          ? ((i.stats.hirn = Math.min(100, i.stats.hirn + 4)),
            {
              speaker: \`Alex & 20 Freunde\`,
              portrait: \`alex\`,
              headline: \`🎭 „OK!“ – Standing Ovations (+4 Hirn & +\${hu(e, i, 370)} ❤️)!\`,
              text: \`Jeder Einsatz saß perfekt!\`,
            })`
);

replaceOnce(
  'v4.0 villa_sunset_date & playground_icecream_break without Energie',
  `    case \`villa_sunset_date\`:
      if ((bu(i, Math.round(130 * o)), !r)) {
        let t = hu(e, i, 70);
        return {
          speaker: a.name,
          portrait: a.portrait,
          headline: \`🌊 Etwas zu scharfe Chili-Brise an den Klippen (+\${t} ❤️)!\`,
          text: \`Beim nächsten Sundowner an der Praia do Barranco sitzt die Rezeptur perfekt!\`,
        };
      }
      ((i.schepperlingeTurns = 3), (i.energy = i.maxEnergy));
      {
        let t = hu(e, i, 285);
        return {
          speaker: a.name,
          portrait: a.portrait,
          headline: \`🌅🍹 PRAIA-DO-BARRANCO KLIPPEN-MIXOLOGY (+\${t} ❤️, 100 % En. & +25 % Buff)!\`,
          text: \`Atlantikwellen, goldene Klippen und euer selbstgemixter Tropen-Sundowner!\`,
        };
      }
    case \`playground_icecream_break\`: {
      (bu(i, 25), (i.energy = Math.min(i.maxEnergy, i.energy + 35)));
      let t = hu(e, i, 85);
      return (
        F.loveFanfare(),
        {
          speaker: a.name,
          portrait: a.portrait,
          headline: \`🍦 Pistazieneis in der Parksonne (+\${t} ❤️ & +35 Energie)!\`,
          text: \`Manchmal sind die kleinen Pausen die schönsten!\`,
          instantToast: !0,
          toastBadges: [\`🍦 +\${t} ❤️\`, \`⚡ +35 En.\`, \`-25 €\`],
        }
      );
    }`,
  `    case \`villa_sunset_date\`:
      if ((bu(i, Math.round(130 * o)), !r)) {
        let t = hu(e, i, 70);
        return {
          speaker: a.name,
          portrait: a.portrait,
          headline: \`🌊 Etwas zu scharfe Chili-Brise an den Klippen (+\${t} ❤️)!\`,
          text: \`Beim nächsten Sundowner an der Praia do Barranco sitzt die Rezeptur perfekt!\`,
        };
      }
      i.schepperlingeTurns = 3;
      {
        let t = hu(e, i, 285);
        return {
          speaker: a.name,
          portrait: a.portrait,
          headline: \`🌅🍹 PRAIA-DO-BARRANCO KLIPPEN-MIXOLOGY (+\${t} ❤️ & +25 % Buff)!\`,
          text: \`Atlantikwellen, goldene Klippen und euer selbstgemixter Tropen-Sundowner!\`,
        };
      }
    case \`playground_icecream_break\`: {
      bu(i, 25);
      let t = hu(e, i, 85);
      return (
        F.loveFanfare(),
        {
          speaker: a.name,
          portrait: a.portrait,
          headline: \`🍦 Pistazieneis in der Parksonne (+\${t} ❤️)!\`,
          text: \`Manchmal sind die kleinen Pausen die schönsten!\`,
          instantToast: !0,
          toastBadges: [\`🍦 +\${t} ❤️\`, \`-25 €\`],
        }
      );
    }`
);

// bomber_sendling_op (+4 Hirn & +4 Kraft), bomber_olympia_op (+6 Kraft), pinball_gleis44 (+6 Charme), pool_luigi_backroom (0 ❤️)
replaceOnce(
  'v4.0 bomber_sendling_op, bomber_olympia_op, pinball_gleis44, pool_luigi_backroom caps',
  `    case \`bomber_sendling_op\`:
      return (
        (i.energy = Math.max(0, i.energy - 16)),
        r
          ? ((i.cleanMoney += 360),
            (i.stats.hirn = Math.min(100, i.stats.hirn + 8)),
            {
              speaker: \`Danny & Chris (Techno)\`,
              portrait: \`technoChris\`,
              headline: \`💣🎹 KELLER-SPERRMÜLL WEGGESPRENGT! (+360 € 💚, +8 Hirn & +\${hu(e, i, 240)} ❤️)\`,
              text: \`Chris (Techno) küsst seinen geretteten Modular-Synth: „Keller frei, Bass läuft wieder!“\`,
            })
          : ((i.cleanMoney += 90),
            {
              speaker: \`Danny & Chris (Techno)\`,
              portrait: \`danny\`,
              headline: \`💣 Ruß im Gesicht im Sendlinger Keller (+90 € Trostprämie)\`,
              text: \`Nutze nächstes Mal die Betonpfeiler als Deckung für Ketten-Explosionen!\`,
            })
      );
    case \`bomber_olympia_op\`:
      return (
        (i.energy = Math.max(0, i.energy - 16)),
        r
          ? ((i.cleanMoney += 410),
            (i.stats.kraft = Math.min(100, i.stats.kraft + 8)),
            {
              speaker: \`Chris (Gaming)\`,
              portrait: \`gamerChris\`,
              headline: \`💣🛡️ OLYMPIA-BUNKER GEKNACKT! (+410 € 💚, +8 Kraft & +\${hu(e, i, 230)} ❤️)\`,
              text: \`Alle Laser-Drohnen ausgeschaltet und der Tresor-Korridor steht sperrangelweit offen!\`,
            })
          : ((i.stats.kraft = Math.min(100, i.stats.kraft + 3)),
            {
              speaker: \`Hacker-Alex\`,
              portrait: \`alex\`,
              headline: \`💣 Wachdrohne hat die Lunte erwischt (+3 Kraft fürs Sprinten)!\`,
              text: \`Mit Turbo-Sneakern und Fernzünder räumst du den Olympia-Bunker sauber frei!\`,
            })
      );`,
  `    case \`bomber_sendling_op\`:
      return r
        ? ((i.cleanMoney += 360),
          (i.stats.hirn = Math.min(100, i.stats.hirn + 4)),
          (i.stats.kraft = Math.min(100, i.stats.kraft + 4)),
          {
            speaker: \`Danny & Chris\`,
            portrait: \`technoChris\`,
            headline: \`💣🎹 SPERRMÜLL-SPRENGUNG GEGLÜCKT! (+360 € 💚, +4 Hirn, +4 Kraft & +\${hu(e, i, 240)} ❤️)\`,
            text: \`Chris küsst seinen geretteten Modular-Synth: „Keller frei, Bass läuft wieder!“\`,
          })
        : ((i.cleanMoney += 90),
          {
            speaker: \`Danny & Chris\`,
            portrait: \`danny\`,
            headline: \`💣 Ruß im Gesicht im Keller (+90 € Trostprämie)\`,
            text: \`Nutze nächstes Mal die Betonpfeiler als Deckung für Ketten-Explosionen!\`,
          });
    case \`bomber_olympia_op\`:
      return r
        ? ((i.cleanMoney += 410),
          (i.stats.kraft = Math.min(100, i.stats.kraft + 6)),
          {
            speaker: \`Chris\`,
            portrait: \`gamerChris\`,
            headline: \`💣🛡️ OLYMPIA-BUNKER GEKNACKT! (+410 € 💚, +6 Kraft & +\${hu(e, i, 230)} ❤️)\`,
            text: \`Alle Laser-Drohnen ausgeschaltet und der Tresor-Korridor steht sperrangelweit offen!\`,
          })
        : ((i.stats.kraft = Math.min(100, i.stats.kraft + 2)),
          {
            speaker: \`Alex\`,
            portrait: \`alex\`,
            headline: \`💣 Wachdrohne hat die Lunte erwischt (+2 Kraft fürs Sprinten)!\`,
            text: \`Mit Turbo-Sneakern und Fernzünder räumst du den Olympia-Bunker sauber frei!\`,
          });`
);

replaceOnce(
  'v4.0 pinball_gleis44 max +6 Charme',
  `    case \`pinball_gleis44\`:
      return (
        (i.energy = Math.max(0, i.energy - 14)),
        r
          ? ((i.cleanMoney += 290),
            (i.stats.charme = Math.min(100, i.stats.charme + 8)),
            {
              speaker: \`Jakl\`,
              portrait: \`jakl\`,
              headline: \`🕹️🔊 MULTIBALL BASS-DROP IM GLEIS 44! (+290 € 💚, +8 Charme & +\${hu(e, i, 235)} ❤️)\`,
              text: \`Der komplette Club jubelt im Stroboskoplicht zu deinem Flipper-Rekord!\`,
            })
          : ((i.stats.charme = Math.min(100, i.stats.charme + 3)),`,
  `    case \`pinball_gleis44\`:
      return (
        r
          ? ((i.cleanMoney += 290),
            (i.stats.charme = Math.min(100, i.stats.charme + 6)),
            {
              speaker: \`Jakl\`,
              portrait: \`jakl\`,
              headline: \`🕹️🔊 MULTIBALL BASS-DROP IM GLEIS 44! (+290 € 💚, +6 Charme & +\${hu(e, i, 235)} ❤️)\`,
              text: \`Der komplette Club jubelt im Stroboskoplicht zu deinem Flipper-Rekord!\`,
            })
          : ((i.stats.charme = Math.min(100, i.stats.charme + 2)),`
);

replaceOnce(
  'v4.0 pool_luigi_backroom 0 love points',
  `      if (i.loanDebt > 0) {
        let t = Math.min(i.loanDebt, 380);
        return (
          (i.loanDebt -= t),
          (i.cleanMoney += 260),
          {
            speaker: \`Don Luigi\`,
            portrait: \`donLuigi\`,
            headline: \`🎱🎩 DON LUIGI VERNEIGT SICH! (-\${t} € Schulden, +260 € 💚 & +\${hu(e, i, 215)} ❤️)\`,
            text: \`„Che colpo! Für diesen Kunststoß streiche ich persönlich Schulden aus meinem Buch!“\`,
          }
        );
      }
      return (
        (i.cleanMoney += 490),
        {
          speaker: \`Don Luigi\`,
          portrait: \`donLuigi\`,
          headline: \`🎱🎩 HINTERZIMMER-CHAMPION BEI DON LUIGI! (+490 € 💚 & +\${hu(e, i, 215)} ❤️)\`,
          text: \`Die Schwarze Acht fällt butterweich in die Ecktasche – Don Luigi applaudiert!\`,
        }
      );`,
  `      if (i.loanDebt > 0) {
        let t = Math.min(i.loanDebt, 380);
        return (
          (i.loanDebt -= t),
          (i.cleanMoney += 260),
          {
            speaker: \`Don Luigi\`,
            portrait: \`donLuigi\`,
            headline: \`🎱🎩 DON LUIGI VERNEIGT SICH! (-\${t} € Schulden & +260 € 💚)\`,
            text: \`„Che colpo! Für diesen Kunststoß streiche ich persönlich Schulden aus meinem Buch!“\`,
          }
        );
      }
      return (
        (i.cleanMoney += 490),
        {
          speaker: \`Don Luigi\`,
          portrait: \`donLuigi\`,
          headline: \`🎱🎩 HINTERZIMMER-CHAMPION BEI DON LUIGI! (+490 € 💚)\`,
          text: \`Die Schwarze Acht fällt butterweich in die Ecktasche – Don Luigi applaudiert!\`,
        }
      );`
);

// Chess +4 Hirn, Crosswords (+8 TUM, +4 Careteria/Ganswoanders/Oma Thea), Dstroy (+6 Kraft), Doodle Jump (+2 Kraft), Ring Showdown (+6 Kraft), Neon Trip (+6 Charme), Patrick (+4 Kraft)
replaceOnce(
  'v4.0 chess, crossword, dstroy, doodle_jump, ring_showdown, neon_trip caps',
  `    case \`chess_sendling\`:
    case \`chess_careteria\`:
    case \`chess_christiane\`:
    case \`chess_schwabing\`: {
      if (!r) {
        i.stats.hirn = Math.min(100, i.stats.hirn + 4);
        let t = hu(e, i, 135);
        return {
          speaker: a.name,
          portrait: a.portrait,
          headline: \`♟️ Hochspannende Schach-Partie ohne Zeitdruck (+\${t} ❤️ & +4 Hirn)!\`,
          text: \`Jeder Zug ein kleines Gedankenduell – die Revanche wartet schon!\`,
        };
      }
      i.stats.hirn = Math.min(100, i.stats.hirn + 8);
      let t = hu(e, i, n === \`chess_christiane\` ? 285 : 275);
      return {
        speaker: n === \`chess_christiane\` ? \`Christiane\` : a.name,
        portrait: n === \`chess_christiane\` ? \`christiane\` : a.portrait,
        headline: \`♟️👑 SCHACHMATT MIT STIL! (+\${t} ❤️ & +8 Hirn)\`,
        text: \`Brillante Kombination am Schachbrett – ganz ohne Uhr-Hektik ausgespielt!\`,
      };
    }
    case \`crossword_tum\`:
    case \`crossword_careteria\`:
    case \`crossword_schwabing\`:
    case \`crossword_oma_thea\`:
      if (((i.energy = Math.max(0, i.energy - 10)), !r))
        return (
          (i.stats.hirn = Math.min(100, i.stats.hirn + 4)),
          {
            speaker: n === \`crossword_oma_thea\` ? \`Oma Thea\` : t.npcName,
            portrait: n === \`crossword_oma_thea\` ? \`omaThea\` : t.npcPortrait,
            headline: \`📰 Fast alle Kästchen geknackt (+4 Hirn fürs Knobeln)!\`,
            text: \`Mit [Leertaste] wechselst du blitzschnell zwischen Waagerecht und Senkrecht!\`,
          }
        );
      if (n === \`crossword_tum\`)
        return (
          (i.stats.hirn = Math.min(100, i.stats.hirn + 14)),
          {
            speaker: \`Prof. Dr. Streng\`,
            portrait: \`profStreng\`,
            headline: \`📰🎓 CAMPUS-KREUZWORT FEHLERFREI! (+14 Hirn & +\${hu(e, i, 195)} ❤️)\`,
            text: \`Prof. Dr. Streng rahmt das ausgefüllte Wissenschafts-Gitter im Hörsaal ein!\`,
          }
        );
      if (n === \`crossword_careteria\`) {
        ((i.cleanMoney += 160), (i.stats.hirn = Math.min(100, i.stats.hirn + 6)));
        let n = hu(e, i, 210);
        return {
          speaker: t.npcName,
          portrait: \`nessi\`,
          headline: \`📰☕ KIEZ-KREUZWORT BEI ESPRESSO GELÖST! (+160 € 💚, +6 Hirn & +\${n} ❤️)\`,
          text: \`Alle Waagerechten und Senkrechten sitzen wie gegossen!\`,
        };
      }
      return n === \`crossword_schwabing\`
        ? ((i.stats.charme = Math.min(100, i.stats.charme + 8)),
          (i.stats.hirn = Math.min(100, i.stats.hirn + 6)),
          {
            speaker: \`Carina\`,
            portrait: \`carina\`,
            headline: \`📰✨ FEUILLETON-RÄTSEL MEISTERKLASSE! (+8 Charme, +6 Hirn & +\${hu(e, i, 215)} ❤️)\`,
            text: \`Im Café Schwabing staunt der ganze Nebentisch über deinen Wortschatz!\`,
          })
        : ((i.energy = Math.min(i.maxEnergy, i.energy + 40)),
          (i.stats.hirn = Math.min(100, i.stats.hirn + 6)),
          {
            speaker: \`Oma Thea\`,
            portrait: \`omaThea\`,
            headline: \`📰🍊 SONNTAGS-KREUZWORT MIT OMA THEA GELÖST! (+\${hu(e, i, 235)} ❤️, +40 En. & +6 Hirn)\`,
            text: \`Oma Thea strahlt übers ganze Gesicht: „Zusammen knacken wir jedes Lösungswort!“\`,
          });`,
  `    case \`chess_sendling\`:
    case \`chess_careteria\`:
    case \`chess_christiane\`:
    case \`chess_schwabing\`: {
      if (!r) {
        i.stats.hirn = Math.min(100, i.stats.hirn + 2);
        let t = hu(e, i, 135);
        return {
          speaker: a.name,
          portrait: a.portrait,
          headline: \`♟️ Hochspannende Schach-Partie ohne Zeitdruck (+\${t} ❤️ & +2 Hirn)!\`,
          text: \`Jeder Zug ein kleines Gedankenduell – die Revanche wartet schon!\`,
        };
      }
      i.stats.hirn = Math.min(100, i.stats.hirn + 4);
      let t = hu(e, i, n === \`chess_christiane\` ? 285 : 275);
      return {
        speaker: n === \`chess_christiane\` ? \`Christiane\` : a.name,
        portrait: n === \`chess_christiane\` ? \`christiane\` : a.portrait,
        headline: \`♟️👑 SCHACHMATT MIT STIL! (+\${t} ❤️ & +4 Hirn)\`,
        text: \`Brillante Kombination am Schachbrett – ganz ohne Uhr-Hektik ausgespielt!\`,
      };
    }
    case \`crossword_tum\`:
    case \`crossword_careteria\`:
    case \`crossword_schwabing\`:
    case \`crossword_oma_thea\`:
      if (!r)
        return (
          (i.stats.hirn = Math.min(100, i.stats.hirn + 2)),
          {
            speaker: n === \`crossword_oma_thea\` ? \`Oma Thea\` : t.npcName,
            portrait: n === \`crossword_oma_thea\` ? \`omaThea\` : t.npcPortrait,
            headline: \`📰 Fast alle Kästchen geknackt (+2 Hirn fürs Knobeln)!\`,
            text: \`Mit [Leertaste] wechselst du blitzschnell zwischen Waagerecht und Senkrecht!\`,
          }
        );
      if (n === \`crossword_tum\`)
        return (
          (i.stats.hirn = Math.min(100, i.stats.hirn + 8)),
          {
            speaker: \`Prof. Dr. Streng\`,
            portrait: \`profStreng\`,
            headline: \`📰🎓 CAMPUS-KREUZWORT FEHLERFREI! (+8 Hirn & +\${hu(e, i, 195)} ❤️)\`,
            text: \`Prof. Dr. Streng rahmt das ausgefüllte Wissenschafts-Gitter im Hörsaal ein!\`,
          }
        );
      if (n === \`crossword_careteria\`) {
        ((i.cleanMoney += 160), (i.stats.hirn = Math.min(100, i.stats.hirn + 4)));
        let n = hu(e, i, 210);
        return {
          speaker: t.npcName,
          portrait: \`nessi\`,
          headline: \`📰☕ KIEZ-KREUZWORT BEI ESPRESSO GELÖST! (+160 € 💚, +4 Hirn & +\${n} ❤️)\`,
          text: \`Alle Waagerechten und Senkrechten sitzen wie gegossen!\`,
        };
      }
      return n === \`crossword_schwabing\`
        ? ((i.stats.charme = Math.min(100, i.stats.charme + 4)),
          (i.stats.hirn = Math.min(100, i.stats.hirn + 4)),
          {
            speaker: \`Carina\`,
            portrait: \`carina\`,
            headline: \`📰✨ FEUILLETON-RÄTSEL MEISTERKLASSE! (+4 Charme, +4 Hirn & +\${hu(e, i, 215)} ❤️)\`,
            text: \`Im Ganswoanders staunt der ganze Nebentisch über deinen Wortschatz!\`,
          })
        : ((i.stats.hirn = Math.min(100, i.stats.hirn + 4)),
          {
            speaker: \`Oma Thea\`,
            portrait: \`omaThea\`,
            headline: \`📰🍊 SONNTAGS-KREUZWORT MIT OMA THEA GELÖST! (+\${hu(e, i, 235)} ❤️ & +4 Hirn)\`,
            text: \`Oma Thea strahlt übers ganze Gesicht: „Zusammen knacken wir jedes Lösungswort!“\`,
          });`
);

replaceOnce(
  'v4.0 pipe_dream, dstroy, doodle_jump, ring_showdown, neon_trip caps',
  `    case \`pipe_dream_christiane\`:
    case \`pipe_dream_monika\`:
      i.energy = Math.max(0, i.energy - 12);
      if (!r) return (i.stats.hirn = Math.min(100, i.stats.hirn + 2), { speaker: t.npcName, portrait: t.npcPortrait, headline: '🔧 Rohrbruch knapp vor dem Ziel (+2 Hirn)', text: 'Mit [F] Turbo und Kreuzrohren klappt es beim nächsten Versuch!' });
      i.stats.hirn = Math.min(100, i.stats.hirn + 5); i.cleanMoney += 180;
      return { speaker: i.name, portrait: i.portrait, headline: \`🔧☕ LOOPZ / PIPE DREAM GESCHAFFT! (+180 € 💚, +5 Hirn & +\${hu(e, i, 245)} ❤️)\`, text: 'Perfekte Kupfer-Rohrpost ohne einen einzigen Tropfen Verlust!' };
    case \`dstroy_retro_arena\`:
      i.energy = Math.max(0, i.energy - 15);
      if (!r) return (i.stats.kraft = Math.min(100, i.stats.kraft + 3), { speaker: t.npcName, portrait: t.npcPortrait, headline: '💣 Im Dstroy-Labyrinth erwischt (+3 Kraft)', text: 'Nächstes Mal erst die Hecken freisprengen!' });
      i.stats.kraft = Math.min(100, i.stats.kraft + 8); i.cleanMoney += 360;
      return { speaker: i.name, portrait: i.portrait, headline: \`💣🏆 DSTROY GEWONNEN! (+360 € 💚, +8 Kraft & +\${hu(e, i, 225)} ❤️)\`, text: 'Alle MS-DOS-Monster sauber weggesprengt!' };
    case \`doodle_jump_rooftop\`:
      if (!r) return { speaker: i.name, portrait: i.portrait, headline: '😅 Knapp an der Dachterrasse vorbeigesprungen', text: 'Nutze die roten Markisen als Sprungfeder!' };
      i.energy = i.maxEnergy; i.schepperlingeTurns = Math.max(i.schepperlingeTurns || 0, 3);
      return { speaker: i.name, portrait: i.portrait, headline: \`🪜🥂 ROOFTOP ERREICHT! (100% En., +\${hu(e, i, 225)} ❤️ & 🦋 Buff)\`, text: 'Perfekter Balkon-Sprung-Sprint über der Bleriotstraße!' };
    case \`airhockey_festival\`:
      i.energy = Math.max(0, i.energy - 12);
      if (!r) return { speaker: t.npcName, portrait: t.npcPortrait, headline: '🏒 Knappes DOS-Pong Match (+40 € Trostpreis)', text: (i.cleanMoney += 40, 'Die Winkel machen den Unterschied!') };
      i.cleanMoney += 240; i.stats.charme = Math.min(100, i.stats.charme + 5);
      return { speaker: i.name, portrait: i.portrait, headline: \`🏒🏆 AIRHOCKEY-SIEG! (+240 € 💚, +5 Charme & +\${hu(e, i, 210)} ❤️)\`, text: 'Echter DOS-Pong-Champion auf dem Isle of Summer!' };
    case \`curve_fever_festival\`:
      i.energy = Math.max(0, i.energy - 14);
      if (!r) return { speaker: t.npcName, portrait: t.npcPortrait, headline: '🌈 Laser-Spur erwischt (+3 Hirn)', text: (i.stats.hirn = Math.min(100, i.stats.hirn + 3), 'Achte auf die Lücken in den Gegner-Spuren!') };
      i.cleanMoney += 280; i.stats.hirn = Math.min(100, i.stats.hirn + 6);
      return { speaker: i.name, portrait: i.portrait, headline: \`🌈🏆 CURVE-FEVER-CHAMPION! (+280 € 💚, +6 Hirn & +\${hu(e, i, 230)} ❤️)\`, text: 'Unfassbare Reflexe auf dem Neon-Laser-Floor!' };
    case \`ring_showdown_duel\`:
      if (((i.energy = Math.max(0, i.energy - 16)), !r))
        return (
          (i.stats.kraft = Math.min(100, i.stats.kraft + 4)),
          {
            speaker: t.npcName,
            portrait: i.portrait,
            headline: \`🤼 Knapper Ring-Gong (+4 Macher-Kraft fürs Sparring)!\`,
            text: \`Mit Flex-Konter im richtigen Moment schickst du jeden Champion auf die Matte!\`,
          }
        );
      ((i.stats.kraft = Math.min(100, i.stats.kraft + 10)), (i.cleanMoney += 320));
      {
        let t = hu(e, i, 210);
        return {
          speaker: i.name,
          portrait: i.portrait,
          headline: \`🤼🏆 RING-CHAMPION! (+10 Kraft, +320 € 💚 & +\${t} ❤️)\`,
          text: \`Die Menge tobt – dein Super-Finisher hat den Ring erbeben lassen!\`,
        };
      }
    case \`festival_neon_trip\`:
      return (
        (i.energy = Math.max(0, i.energy - 15)),
        r
          ? ((i.stats.charme = Math.min(100, i.stats.charme + 8)),
            (i.cleanMoney += 260),
            {
              speaker: \`Don Mateo\`,
              portrait: \`donMateo\`,
              headline: \`🌈✨ NEON-KLARHEIT ERREICHT! (+8 Charme, +260 € 💚 & +\${hu(e, i, 235)} ❤️)\`,
              text: \`Alle 12 Klarheits-Sterne mitten im Regenbogen-Wirbel eingesammelt!\`,
            })
          : ((i.stats.charme = Math.min(100, i.stats.charme + 3)),`,
  `    case \`pipe_dream_christiane\`:
    case \`pipe_dream_monika\`:
      if (!r) return (i.stats.hirn = Math.min(100, i.stats.hirn + 2), { speaker: t.npcName, portrait: t.npcPortrait, headline: '🔧 Rohrbruch knapp vor dem Ziel (+2 Hirn)', text: 'Mit [F] Turbo und Kreuzrohren klappt es beim nächsten Versuch!' });
      i.stats.hirn = Math.min(100, i.stats.hirn + 4); i.cleanMoney += 180;
      return { speaker: i.name, portrait: i.portrait, headline: \`🔧 WASSERLEITUNG GESCHAFFT! (+180 € 💚, +4 Hirn & +\${hu(e, i, 245)} ❤️)\`, text: 'Perfekte Leitung ohne einen einzigen Tropfen Verlust!' };
    case \`dstroy_retro_arena\`:
      if (!r) return (i.stats.kraft = Math.min(100, i.stats.kraft + 2), { speaker: t.npcName, portrait: t.npcPortrait, headline: '💣 Im Dstroy-Labyrinth erwischt (+2 Kraft)', text: 'Nächstes Mal erst die Hecken freisprengen!' });
      i.stats.kraft = Math.min(100, i.stats.kraft + 6); i.cleanMoney += 360;
      return { speaker: i.name, portrait: i.portrait, headline: \`💣🏆 DSTROY GEWONNEN! (+360 € 💚, +6 Kraft & +\${hu(e, i, 225)} ❤️)\`, text: 'Alle MS-DOS-Monster sauber weggesprengt!' };
    case \`doodle_jump_rooftop\`:
      bu(i, Math.round(80 * o));
      if (!r) return { speaker: i.name, portrait: i.portrait, headline: '😅 Knapp an der Dachterrasse vorbeigesprungen', text: 'Nutze die roten Markisen als Sprungfeder!' };
      i.stats.kraft = Math.min(100, i.stats.kraft + 2);
      i.schepperlingeTurns = Math.max(i.schepperlingeTurns || 0, 3);
      return { speaker: i.name, portrait: i.portrait, headline: \`🪜🥂 ROOFTOP ERREICHT! (+2 Kraft, +\${hu(e, i, 225)} ❤️ & 🦋 Buff)\`, text: 'Perfekter Balkon-Kletter-Sprint an der Bleriotstr. 45!' };
    case \`airhockey_festival\`:
      if (!r) return { speaker: t.npcName, portrait: t.npcPortrait, headline: '🏒 Knappes DOS-Pong Match (+40 € Trostpreis)', text: (i.cleanMoney += 40, 'Die Winkel machen den Unterschied!') };
      i.cleanMoney += 240; i.stats.charme = Math.min(100, i.stats.charme + 5);
      return { speaker: i.name, portrait: i.portrait, headline: \`🏒🏆 AIRHOCKEY-SIEG! (+240 € 💚, +5 Charme & +\${hu(e, i, 210)} ❤️)\`, text: 'Echter DOS-Pong-Champion auf dem Isle of Summer!' };
    case \`curve_fever_festival\`:
      if (!r) return { speaker: t.npcName, portrait: t.npcPortrait, headline: '🌈 Laser-Spur erwischt (+2 Hirn)', text: (i.stats.hirn = Math.min(100, i.stats.hirn + 2), 'Achte auf die Lücken in den Gegner-Spuren!') };
      i.cleanMoney += 280; i.stats.hirn = Math.min(100, i.stats.hirn + 6);
      return { speaker: i.name, portrait: i.portrait, headline: \`🌈🏆 CURVE-FEVER-CHAMPION! (+280 € 💚, +6 Hirn & +\${hu(e, i, 230)} ❤️)\`, text: 'Unfassbare Reflexe auf dem Neon-Laser-Floor!' };
    case \`ring_showdown_duel\`:
      if (!r)
        return (
          (i.stats.kraft = Math.min(100, i.stats.kraft + 2)),
          {
            speaker: t.npcName,
            portrait: i.portrait,
            headline: \`🤼 Knapper Ring-Gong (+2 Macher-Kraft fürs Sparring)!\`,
            text: \`Mit Flex-Konter im richtigen Moment schickst du jeden Champion auf die Matte!\`,
          }
        );
      ((i.stats.kraft = Math.min(100, i.stats.kraft + 6)), (i.cleanMoney += 320));
      {
        let t = hu(e, i, 210);
        return {
          speaker: i.name,
          portrait: i.portrait,
          headline: \`🤼🏆 RING-CHAMPION! (+6 Kraft, +320 € 💚 & +\${t} ❤️)\`,
          text: \`Die Menge tobt – dein Super-Finisher hat den Ring erbeben lassen!\`,
        };
      }
    case \`festival_neon_trip\`:
      return (
        r
          ? ((i.stats.charme = Math.min(100, i.stats.charme + 6)),
            (i.cleanMoney += 260),
            {
              speaker: \`Don Mateo\`,
              portrait: \`donMateo\`,
              headline: \`🌈✨ NEON-KLARHEIT ERREICHT! (+6 Charme, +260 € 💚 & +\${hu(e, i, 235)} ❤️)\`,
              text: \`Alle Klarheits-Sterne mitten im Regenbogen-Wirbel eingesammelt!\`,
            })
          : ((i.stats.charme = Math.min(100, i.stats.charme + 2)),`
);

replaceOnce(
  'v4.0 quest_oma_thea & quest_patrick_wingman +4 Kraft & 0 Energie',
  `    case \`quest_oma_thea\`:
      if (((i.energy = Math.max(0, i.energy - 12)), !r))
        return (
          (i.energy = Math.min(i.maxEnergy, i.energy + 30)),
          {
            speaker: \`Oma Thea\`,
            portrait: \`omaThea\`,
            headline: \`🍊 Ein Löffel ging daneben (+30 Energie & liebe Umarmung)!\`,
            text: \`Oma Thea zwinkert: „In Ruhe löffeln, mein Schatz – probier’s gern nochmal!“\`,
          }
        );
      {
        let e = (i.completedSpecialQuests ??= []);
        e.includes(\`oma_thea_memory\`) || e.push(\`oma_thea_memory\`);
      }
      return (
        healPlayer(i, 35),
        (i.grapefruitBuffTurns = 3),
        (i.stepsLeft += 4),
        {
          speaker: \`Oma Thea\`,
          portrait: \`omaThea\`,
          headline: \`🍊💛 OMA THEAS GEZUCKERTE GRAPEFRUIT! (+\${hu(e, i, 260)} ❤️ & +4 Schritte für 3 Runden!)\`,
          text: \`Mit dem gezackten Grapefruitlöffel sauber ausgelöffelt – pure Herzenswärme im Bayerischen Wald!\`,
        }
      );
    case \`quest_patrick_wingman\`:
      if (((i.energy = Math.max(0, i.energy - 14)), !r))
        return (
          (i.cleanMoney += 60),
          {
            speaker: \`Patrick\`,
            portrait: \`patrick\`,
            headline: \`🍻 Fast durch die VIP-Schlange (+60 € Trostbonus)!\`,
            text: \`Patrick grinst: „Kurz durchatmen, beim nächsten Anlauf gehört der Laden uns!“\`,
          }
        );
      {
        let e = (i.completedSpecialQuests ??= []);
        e.includes(\`patrick_wingman\`) || e.push(\`patrick_wingman\`);
      }
      return (
        i.gangMembers.includes(\`patrick\`) || i.gangMembers.push(\`patrick\`),
        (i.cleanMoney += 180),
        {
          speaker: \`Patrick\`,
          portrait: \`patrick\`,
          headline: \`🍻🔥 WINGMAN PATRICK IN DEINER CREW! (+180 € 💚 & +\${hu(e, i, 235)} ❤️)\`,
          text: \`Patrick hält dir ab sofort den Rücken frei (+22 Gang-Stärke dauerhaft)!\`,
        }
      );`,
  `    case \`quest_oma_thea\`:
      if (!r)
        return {
          speaker: \`Oma Thea\`,
          portrait: \`omaThea\`,
          headline: \`🍊 Fast fertig gepuzzelt & liebe Umarmung!\`,
          text: \`Oma Thea zwinkert: „In Ruhe zusammensetzen, mein Schatz – probier’s gern nochmal!“\`,
        };
      {
        let e = (i.completedSpecialQuests ??= []);
        e.includes(\`oma_thea_memory\`) || e.push(\`oma_thea_memory\`);
      }
      return (
        healPlayer(i, 35),
        (i.grapefruitBuffTurns = 3),
        (i.stepsLeft += 4),
        {
          speaker: \`Oma Thea\`,
          portrait: \`omaThea\`,
          headline: \`🍊💛 OMA THEAS FOTOALBUM KOMPLETT! (+\${hu(e, i, 260)} ❤️, +35 HP & +4 Schritte für 3 Rd.!)\`,
          text: \`Wunderschöne Erinnerungen zusammengesetzt – pure Herzenswärme Am Brunnenweg 2!\`,
        }
      );
    case \`quest_patrick_wingman\`:
      if (!r)
        return (
          (i.cleanMoney += 60),
          {
            speaker: \`Patrick\`,
            portrait: \`patrick\`,
            headline: \`🚜 Kurz vor dem Eicher-Traktor hängen geblieben (+60 € Trostbonus)!\`,
            text: \`Patrick grinst: „Kurz durchatmen, beim nächsten Anlauf packst du den Parcours!“\`,
          }
        );
      {
        let e = (i.completedSpecialQuests ??= []);
        e.includes(\`patrick_wingman\`) || e.push(\`patrick_wingman\`);
      }
      return (
        hireGangMember(i, \`patrick\`),
        (i.stats.kraft = Math.min(100, i.stats.kraft + 4)),
        (i.cleanMoney += 180),
        {
          speaker: \`Patrick\`,
          portrait: \`patrick\`,
          headline: \`🚜🔥 PATRICK IST IM TEAM! (+4 Kraft, +180 € 💚 & +\${hu(e, i, 235)} ❤️)\`,
          text: \`Du hast den Parcours bis zum Eicher-Traktor gemeistert – Patrick verstärkt deine Crew!\`,
        }
      );`
);

// ---------------------------------------------------------------------------
// 9. Overworld Vehicle Speed Parity (1.52 tiles/s === on-foot)
// ---------------------------------------------------------------------------
replaceOnce(
  'v4.0 stepPlayerMovement vehicle speed parity 1.52',
  `      } else {
        let r = oe[resolveValidVehicleId(s, \`renault_logan\`)] ?? oe.renault_logan,
          i = Math.min(4.6, 3.4 + (r.chaseBonus ?? 10) * 0.013) * (f ? 1.2 : 1),
          a = p * i,
          o = m * i,
          c = 1 - Math.exp(-(g ? (f ? 5.6 : 10.5) : 12.5) * e);
        ((this.velX += (a - this.velX) * c),
          (this.velY += (o - this.velY) * c),
          !g && Math.hypot(this.velX, this.velY) < 0.05 && ((this.velX = 0), (this.velY = 0)));
        let l = Math.hypot(this.velX, this.velY);
        if (l > 0.06) {
          let t = f && g ? this.velX * 0.65 + a * 0.35 : this.velX,
            r = f && g ? this.velY * 0.65 + o * 0.35 : this.velY,
            i = Math.atan2(r, t),
            s = f ? 10.2 : 9.4;`,
  `      } else {
        let r = oe[resolveValidVehicleId(s, \`renault_logan\`)] ?? oe.renault_logan,
          i = 1.52,
          a = p * i,
          o = m * i,
          c = 1 - Math.exp(-(g ? 14 : 18) * e);
        ((this.velX += (a - this.velX) * c),
          (this.velY += (o - this.velY) * c),
          !g && Math.hypot(this.velX, this.velY) < 0.04 && ((this.velX = 0), (this.velY = 0)));
        let l = Math.hypot(this.velX, this.velY);
        if (l > 0.06) {
          let t = this.velX,
            r = this.velY,
            i = Math.atan2(r, t),
            s = 12.5;`
);

// ---------------------------------------------------------------------------
// 10. Zentrale, HUD Sidebar (vf), Keydown, Df, Cf, Mf, If Cleanups & Hooks
// ---------------------------------------------------------------------------
replaceOnce(
  'v4.0 Zentrale Tupperware without Energie',
  `          <div style="background:var(--bg-elevated); padding:18px; border-radius:var(--radius-md); border:3px solid var(--ink-dark); box-shadow:5px 5px 0 var(--ink-dark); display:flex; flex-direction:column; justify-content:center; gap:10px;">
            <div style="font-size:18px; font-weight:800; color:var(--accent-emerald);">🥡 Monikas Kraft-Proviant & Verpflegung</div>
            <div style="font-size:15.5px; color:var(--text-secondary);">
              Tupperschüsseln im Rucksack: <strong>\${o.tupperwareCount} Stück</strong> (bringt sofort +9 ⛽ Schritte & +35 ⚡ Energie!)
            </div>
            \${
              o.tupperwareCount > 0
                ? \`<button id="ts-eat-tupper" class="btn btn-emerald" style="align-self:flex-start;">
                    🥡 Jetzt eine Tupperschüssel essen (+9⛽ & +35⚡)
                  </button>\`
                : \`\`
            }
          </div>`,
  `          <div style="background:var(--bg-elevated); padding:18px; border-radius:var(--radius-md); border:3px solid var(--ink-dark); box-shadow:5px 5px 0 var(--ink-dark); display:flex; flex-direction:column; justify-content:center; gap:10px;">
            <div style="font-size:18px; font-weight:800; color:var(--accent-emerald);">🥡 Monikas Kraft-Proviant & Verpflegung</div>
            <div style="font-size:15.5px; color:var(--text-secondary);">
              Tupperschüsseln im Rucksack: <strong>\${o.tupperwareCount} Stück</strong> · bringt sofort +9 ⛽ Schritte!
            </div>
            \${
              o.tupperwareCount > 0
                ? \`<button id="ts-eat-tupper" class="btn btn-emerald" style="align-self:flex-start;">
                    🥡 Jetzt eine Tupperschüssel essen (+9⛽)
                  </button>\`
                : \`\`
            }
          </div>`
);

replaceOnce(
  'v4.0 Zentrale footer without Energie',
  `          <div style="font-size:16px; color:var(--text-secondary); font-weight:700;">
            ⛽ \${Xd(o.stepsLeft)} Schritte · ⚡ \${o.energy}/\${o.maxEnergy} Energie · 🔥 \${o.stats.kraft} · 🧠 \${o.stats.hirn} · 💗 \${o.stats.charme} · 🚔 \${o.wantedLevel} ⭐
          </div>`,
  `          <div style="font-size:16px; color:var(--text-secondary); font-weight:700;">
            ⛽ \${Xd(o.stepsLeft)} Schritte · 🩺 \${o.hp ?? 100} HP · 🔥 \${o.stats.kraft} · 🧠 \${o.stats.hirn} · 💗 \${o.stats.charme} · 🚔 \${o.wantedLevel} ⭐
          </div>`
);

replaceOnce(
  'v4.0 HUD sidebar remove Alex/Chris jokers & Energie',
  `  (e.tupperwareCount > 0 &&
    C.push(
      \`<button id="hud-tupper-btn" class="cockpit-mini-pill" title="Monikas Tupperware essen (+9 Schritte & +35 Energie)">🥡 Tupper (\${e.tupperwareCount}) [T]</button>\`
    ),
    h &&
      (C.push(
        \`<button id="hud-ubahn-btn" class="cockpit-mini-pill" title="U-Bahn Express [U]">🚇 Express [U]</button>\`
      ),
      C.push(
        \`<button id="hud-ubahn-pickpocket" class="cockpit-mini-pill" \${e.energy < 15 ? \`disabled\` : \`\`} title="U-Bahn Taschendieb [P]">👜 Dieb [P]</button>\`
      )),
    e.jokers.alex &&
      C.push(\`<button id="joker-alex-btn" class="cockpit-mini-pill" title="Alex-Joker einsetzen">🦸‍♂️ Alex</button>\`),
    e.jokers.gamerChris &&
      C.push(
        \`<button id="joker-chris-btn" class="cockpit-mini-pill" title="Chris-Joker einsetzen">🎮 Chris</button>\`
      ),`,
  `  (e.tupperwareCount > 0 &&
    C.push(
      \`<button id="hud-tupper-btn" class="cockpit-mini-pill" title="Monikas Tupperware essen (+9 Schritte)">🥡 Tupper [\${e.tupperwareCount}] [T]</button>\`
    ),
    h &&
      (C.push(
        \`<button id="hud-ubahn-btn" class="cockpit-mini-pill" title="U-Bahn Express [U]">🚇 Express [U]</button>\`
      ),
      C.push(
        \`<button id="hud-ubahn-pickpocket" class="cockpit-mini-pill" title="Taschendiebstahl [P]">👜 Dieb [P]</button>\`
      )),`
);

replaceOnce(
  'v4.0 HUD sidebar Tupperware toast & remove joker click handlers',
  `    S.querySelector(\`#hud-tupper-btn\`)?.addEventListener(\`click\`, () => {
      if (!$) return;
      let t = ru($, e);
      t.ok &&
        ($d({
          speaker: \`Monika\`,
          portrait: \`monika\`,
          headline: \`🥡 Monikas Tupperware verputzt!\`,
          text: t.msg,
          instantToast: !0,
          toastBadges: [\`+9 ⛽ Schritte\`, \`+35 ⚡ Energie\`],
        }),
        vf());
    }),
    S.querySelector(\`#hud-ubahn-btn\`)?.addEventListener(\`click\`, () => {
      $ && Eu($) && (gu($), vf());
    }),
    S.querySelector(\`#hud-ubahn-pickpocket\`)?.addEventListener(\`click\`, () => {
      h && Df(h.name);
    }),
    S.querySelector(\`#joker-alex-btn\`)?.addEventListener(\`click\`, () => {
      if (!$) return;
      let e = Du($, \`alex\`);
      e && (gu($), vf(), Nf(e));
    }),
    S.querySelector(\`#joker-chris-btn\`)?.addEventListener(\`click\`, () => {
      if (!$) return;
      let e = Du($, \`gamerChris\`);
      e && (gu($), vf(), Nf(e));
    }),`,
  `    S.querySelector(\`#hud-tupper-btn\`)?.addEventListener(\`click\`, () => {
      if (!$) return;
      let t = ru($, e);
      t.ok &&
        ($d({
          speaker: \`Monika\`,
          portrait: \`monika\`,
          headline: \`🥡 Monikas Tupperware verputzt!\`,
          text: t.msg,
          instantToast: !0,
          toastBadges: [\`+9 ⛽ Schritte\`],
        }),
        vf());
    }),
    S.querySelector(\`#hud-ubahn-btn\`)?.addEventListener(\`click\`, () => {
      $ && Eu($) && (gu($), vf());
    }),
    S.querySelector(\`#hud-ubahn-pickpocket\`)?.addEventListener(\`click\`, () => {
      h && Df(h.name);
    }),`
);

replaceOnce(
  'v4.0 keydown T & P without Energie',
  `            instantToast: !0,
            toastBadges: [\`+9 ⛽ Schritte\`, \`+35 ⚡ Energie\`],
          }),
          vf());
      }
    } else if (e.key === \`u\` || e.key === \`U\`) Eu($) && (e.preventDefault(), gu($), vf());
    else if (e.key === \`p\` || e.key === \`P\`) {
      let n = typeof t.wx == \`number\` ? t.wx : t.x + 0.5,
        r = typeof t.wy == \`number\` ? t.wy : t.y + 0.5,
        i = q.find((e) => Math.hypot(n - (e.x + 0.5), r - (e.y + 0.5)) <= 1.15);
      i && t.energy >= 15 && t.jailTurns <= 0 && !t.servingJailTurn
        ? (e.preventDefault(), Df(i.name))
        : (e.preventDefault(), zd?.toggleGpsOverlay());`,
  `            instantToast: !0,
            toastBadges: [\`+9 ⛽ Schritte\`],
          }),
          vf());
      }
    } else if (e.key === \`u\` || e.key === \`U\`) Eu($) && (e.preventDefault(), gu($), vf());
    else if (e.key === \`p\` || e.key === \`P\`) {
      let n = typeof t.wx == \`number\` ? t.wx : t.x + 0.5,
        r = typeof t.wy == \`number\` ? t.wy : t.y + 0.5,
        i = q.find((e) => Math.hypot(n - (e.x + 0.5), r - (e.y + 0.5)) <= 1.15);
      i && t.jailTurns <= 0 && !t.servingJailTurn
        ? (e.preventDefault(), Df(i.name))
        : (e.preventDefault(), zd?.toggleGpsOverlay());`
);

replaceOnce(
  'v4.0 Df U-Bahn pickpocket without energy check',
  `function Df(e) {
  if (!$) return;
  let t = fu($);
  if (t.energy < 15) return;`,
  `function Df(e) {
  if (!$) return;
  let t = fu($);`
);

// Cf: pass choiceId into If so triggersMinigame actions also record into ActionCooldownEngine, and record couples_check
replaceOnce(
  'v4.0 Cf pass choiceId to If and jf',
  `        if (a.customChallenge) {
          (af(), a.customChallenge.type !== \`couples_check\` && (await ef(e, n, a)), Mf(e, i, a.customChallenge));
          return;
        }
        if (a.triggersMinigame) {
          (af(), await ef(e, n, a), If(a.triggersMinigame, !1, 0, void 0, e));
          return;
        }`,
  `        if (a.customChallenge) {
          (af(), a.customChallenge.type !== \`couples_check\` && (await ef(e, n, a)), Mf(e, i, a.customChallenge));
          return;
        }
        if (a.triggersMinigame) {
          (af(), await ef(e, n, a), If(a.triggersMinigame, !1, 0, void 0, e, i));
          return;
        }`
);

replaceOnce(
  'v4.0 jf recordCompletedLocationAction when launched from building',
  `function jf(e, t) {
  if (!$) return;
  let [n, r] = $.players,
    { backdrop: i, card: a, stage: o } = sf(),
    s = Gn(o, $, (i) => {
      if ((af(), !$)) return;
      if (!i.accepted) {
        e ? e() : t && fu($).stepsLeft >= 0.35 ? Cf(t) : uf();
        return;
      }
      let a = 0,
        o = 0;
      (i.prolloLoveBonus > 0 && (a = hu($, n, i.prolloLoveBonus)),
        i.mausiLoveBonus > 0 && !r.isAI
          ? (o = hu($, r, i.mausiLoveBonus))
          : i.mausiLoveBonus > 0 && r.isAI && (a += hu($, n, Math.round(i.mausiLoveBonus * 0.25))),
        i.restoreEnergy && ((n.energy = n.maxEnergy), (r.energy = r.maxEnergy)),`,
  `function jf(e, t, _choiceId = 'couples_check') {
  if (!$) return;
  let [n, r] = $.players,
    { backdrop: i, card: a, stage: o } = sf(),
    s = Gn(o, $, (i) => {
      if ((af(), !$)) return;
      if (!i.accepted) {
        e ? e() : t && fu($).stepsLeft >= 0.35 ? Cf(t) : uf();
        return;
      }
      if (t?.id) recordCompletedLocationAction($, fu($), t.id, _choiceId, 'couples_check');
      let a = 0,
        o = 0;
      (i.prolloLoveBonus > 0 && (a = hu($, n, i.prolloLoveBonus)),
        i.mausiLoveBonus > 0 && !r.isAI
          ? (o = hu($, r, i.mausiLoveBonus))
          : i.mausiLoveBonus > 0 && r.isAI && (a += hu($, n, Math.round(i.mausiLoveBonus * 0.25))),`
);

replaceOnce(
  'v4.0 Mf pass choiceId to jf',
  `  if (n.type === \`couples_check\`) {
    jf(void 0, e);
    return;
  }`,
  `  if (n.type === \`couples_check\`) {
    jf(void 0, e, t);
    return;
  }`
);

replaceOnce(
  'v4.0 Mf playground_kidnap & ransom_call recordCompletedLocationAction',
  `          if ((af(), $)) {
            if (a.caughtChild) {`,
  `          if ((af(), $)) {
            if (e?.id) recordCompletedLocationAction($, r, e.id, t, 'playground_kidnap');
            if (a.caughtChild) {`
);

replaceOnce(
  'v4.0 Mf ransom_call recordCompletedLocationAction',
  `      Bd = xt(o, r, i, (t) => {
        (af(),
          $ &&`,
  `      Bd = xt(o, r, i, (_rcRes) => {
        if (e?.id && $) recordCompletedLocationAction($, r, e.id, t, 'ransom_phone');
        let _tOrig = _rcRes;
        ((t) => {
        (af(),
          $ &&`
);

replaceOnce(
  'v4.0 Mf ransom_call close wrapper',
  `                  Ff(
                    {
                      speaker: r.name,
                      portrait: r.portrait,
                      headline: \`☎️ Kein Deal am Telefon (0 €) – \${i.name} bleibt im Versteck!\`,
                      text: \`\${t.parentReply}\\n\\nDu kannst es erneut per Telefon versuchen oder \${i.name} im Hafen-Pub bei Hafen-Uschi als Spülkraft abgeben!\`,
                    },
                    e
                  ))));
      });`,
  `                  Ff(
                    {
                      speaker: r.name,
                      portrait: r.portrait,
                      headline: \`☎️ Kein Deal am Telefon (0 €) – \${i.name} bleibt im Versteck!\`,
                      text: \`\${t.parentReply}\\n\\nDu kannst es erneut per Telefon versuchen oder \${i.name} im Hafen-Pub bei Hafen-Uschi als Spülkraft abgeben!\`,
                    },
                    e
                  ))));
        })(_tOrig);
      });`
);

// Christiane moving_mix: add +2 Hirn & +4 Kraft + recordCompletedLocationAction!
replaceOnce(
  'v4.0 Mf moving_mix at christiane +2 Hirn & +4 Kraft + cooldown recording',
  `    case \`moving_mix\`: {
      let t = Ud;
      if (((Ud = !Ud), t))
        Bd = Cl(o, r, \`moving_truck\`, (t) => {
          if (e.id === \`sendling\`)
            s(t.won, t.won ? \`🧱 Möbel-Tetris: \${t.linesCleared} Reihen lückenlos gestapelt!\` : void 0);
          else {
            if ((af(), !$)) return;
            if (((r.energy = Math.max(0, r.energy - 16)), !t.won)) {
              (gu($),
                vf(),
                Ff({
                  speaker: \`Christiane\`,
                  portrait: \`christiane\`,
                  headline: \`❌ Möbelwagen-Tetris übergelaufen (0 ❤️)!\`,
                  text: \`Die Sofas stapelten sich bis unters Dach – beim nächsten Anlauf klappt es!\`,
                }));
              return;
            }
            let e = 210 + t.linesCleared * 25,
              n = hu($, r, e),
              i = 130 + t.linesCleared * 15;
            ((r.cleanMoney += i),
              gu($),
              vf(),
              $.winnerId ||
                Ff({
                  speaker: \`Christiane\`,
                  portrait: \`christiane\`,
                  headline: \`🧱 Möbel-Tetris gemeistert! (+\${n} ❤️ & +\${i} €)\`,
                  text: \`Sauber gestapelt (\${t.linesCleared} Reihen im Transporter)!\`,
                }));
          }
        });
      else {
        let t = r.gangMembers.includes(\`danny_chris\`),
          n =
            e.id === \`sendling\`
              ? \`sendling_dachgeschoss\`
              : e.id === \`schmuggel_bucht\` || e.id === \`hafenpub\`
                ? \`hafen_zolllager\`
                : e.id === \`tum\`
                  ? \`tum_archivkeller\`
                  : \`heidelberg_altbau\`;
        Bd = Cc(
          o,
          r.id,
          t,
          (t) => {
            if (e.id !== \`christiane\`)
              s(
                t.loveBonus > 0,
                t.loveBonus > 0 ? \`📦 Sokoban 2.0: \${t.levelsCleared}/2 Etagen in \${t.moves} Zügen eingeräumt!\` : void 0
              );
            else {
              if ((af(), !$)) return;
              let e = hu($, r, t.loveBonus);
              ((r.cleanMoney += t.cashReward),
                gu($),
                vf(),
                $.winnerId ||
                  Ff({
                    speaker: \`Christiane\`,
                    portrait: \`christiane\`,
                    headline:
                      e === 0
                        ? \`❌ Umzugs-Chaos im Treppenhaus (0 ❤️)!\`
                        : \`📦 Sokoban 2.0 geschafft (\${t.levelsCleared}/2 Räume)!\`,
                    text:
                      e === 0
                        ? \`Die Möbel verkeilten sich im Altbau-Flur!\`
                        : \`• Verladene Etagen: \${t.levelsCleared}/2 (\${t.moves} Züge)\\n• Belohnung: +\${e} ❤️ & +\${t.cashReward} €!\`,
                  }));
            }
          },
          { scenario: n }
        );
      }
      break;
    }`,
  `    case \`moving_mix\`: {
      let _choiceId = t,
        _useTetris = Ud;
      if (((Ud = !Ud), _useTetris))
        Bd = Cl(o, r, \`moving_truck\`, (t) => {
          if (e.id === \`sendling\`)
            s(t.won, t.won ? \`🧱 Möbel-Tetris: \${t.linesCleared} Reihen lückenlos gestapelt!\` : void 0);
          else {
            if ((af(), !$)) return;
            recordCompletedLocationAction($, r, e.id, _choiceId, 'moving_mix');
            if (!t.won) {
              (gu($),
                vf(),
                Ff({
                  speaker: \`Christiane\`,
                  portrait: \`christiane\`,
                  headline: \`❌ Möbelwagen-Tetris übergelaufen (0 ❤️)!\`,
                  text: \`Die Sofas stapelten sich bis unters Dach – beim nächsten Anlauf klappt es!\`,
                }));
              return;
            }
            let _lvRaw = 210 + t.linesCleared * 25,
              n = hu($, r, _lvRaw),
              i = 130 + t.linesCleared * 15;
            r.cleanMoney += i;
            r.stats.hirn = Math.min(100, r.stats.hirn + 2);
            r.stats.kraft = Math.min(100, r.stats.kraft + 4);
            (gu($),
              vf(),
              $.winnerId ||
                Ff({
                  speaker: \`Christiane\`,
                  portrait: \`christiane\`,
                  headline: \`🧱 Christianes Umzug gemeistert! (+2 Hirn, +4 Kraft, +\${n} ❤️ & +\${i} €)\`,
                  text: \`Sauber gestapelt (\${t.linesCleared} Reihen im Transporter)!\`,
                }));
          }
        });
      else {
        let _hasDc = r.gangMembers.includes(\`danny_chris\`),
          n =
            e.id === \`sendling\`
              ? \`sendling_dachgeschoss\`
              : e.id === \`schmuggel_bucht\` || e.id === \`hafenpub\`
                ? \`hafen_zolllager\`
                : e.id === \`tum\`
                  ? \`tum_archivkeller\`
                  : \`heidelberg_altbau\`;
        Bd = Cc(
          o,
          r.id,
          _hasDc,
          (t) => {
            if (e.id !== \`christiane\`)
              s(
                t.loveBonus > 0,
                t.loveBonus > 0 ? \`📦 Sokoban 2.0: \${t.levelsCleared}/2 Etagen in \${t.moves} Zügen eingeräumt!\` : void 0
              );
            else {
              if ((af(), !$)) return;
              recordCompletedLocationAction($, r, e.id, _choiceId, 'moving_mix');
              let _lv = hu($, r, t.loveBonus);
              r.cleanMoney += t.cashReward;
              if (_lv > 0) {
                r.stats.hirn = Math.min(100, r.stats.hirn + 2);
                r.stats.kraft = Math.min(100, r.stats.kraft + 4);
              }
              (gu($),
                vf(),
                $.winnerId ||
                  Ff({
                    speaker: \`Christiane\`,
                    portrait: \`christiane\`,
                    headline:
                      _lv === 0
                        ? \`❌ Umzugs-Chaos im Treppenhaus (0 ❤️)!\`
                        : \`📦 Christianes Umzug geschafft! (+2 Hirn, +4 Kraft & +\${_lv} ❤️)\`,
                    text:
                      _lv === 0
                        ? \`Die Möbel verkeilten sich im Altbau-Flur!\`
                        : \`• Verladene Etagen: \${t.levelsCleared}/2 (\${t.moves} Züge)\\n• Belohnung: +2 Hirn, +4 Kraft, +\${_lv} ❤️ & +\${t.cashReward} €!\`,
                  }));
            }
          },
          { scenario: n }
        );
      }
      break;
    }`
);

// Unified random gang fight loot + cooldown recording + higher laser_heist difficulty
replaceOnce(
  'v4.0 turf_gang_fight unified random loot & cooldown recording',
  `    case \`turf_gang_fight\`:
      Bd = launchGangCombat(
        o,
        r,
        { faction: 'rival_gang', severity: 3, arena: n.arena || 'harbor', title: n.title || '⚔️ REVIER-BANDENKAMPF!' },
        { weaponsCatalog: de, weaponImages: j, drawCharacter: Tt, sound: F, portraits: k, onHudSync: () => { if ($) { gu($); vf(); } } },
        (res) => {
          if ((af(), !$)) return;
          _plfApplyCombatOutcome(r, res, 'rival_gang', {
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
          });
        }
      );
      break;`,
  `    case \`turf_gang_fight\`:
      Bd = launchGangCombat(
        o,
        r,
        { faction: 'rival_gang', severity: 3, arena: n.arena || 'harbor', title: '⚔️ BANDENKAMPF!' },
        { weaponsCatalog: de, weaponImages: j, drawCharacter: Tt, sound: F, portraits: k, onHudSync: () => { if ($) { gu($); vf(); } } },
        (res) => {
          if ((af(), !$)) return;
          if (e?.id) recordCompletedLocationAction($, r, e.id, t, 'turf_gang_fight');
          _plfApplyCombatOutcome(r, res, 'rival_gang', {
            onWin: (trophyRes) => {
              const uniLoot = rollUnifiedGangFightLoot($, r, { de, me });
              let total = uniLoot.hotCash + (res.bonusCash || 0);
              mu(r, total, 1.45);
              let love = hu($, r, scaleActivityLove(120, 'minor'));
              const _turf = claimTurf($, e.id || (n.arena === 'beach_barranco' ? 'strand_waffen' : 'hafenpub'), r);
              r.wantedLevel = Math.min(5, r.wantedLevel + 1);
              let lootNote = [...uniLoot.lootLines, ...(res.lootedWeapons?.length ? [\`🎁 Kampf-Beutewaffe: \${res.lootedWeapons.map((id) => de[id]?.name || id).join(', ')}!\`] : [])].join('\\n');
              let turfNote = _turf ? \`\\n🏴‍☠️ Revier gesichert: \${_turf.name} (+\${_turf.income} € 🔥/Monat)!\` : '';
              du($, \`⚔️ \${r.name} gewinnt den Bandenkampf (+\${total} € 🔥)!\`);
              gu($); vf();
              Ff({ speaker: r.name, portrait: r.portrait, headline: \`🏆 BANDENKAMPF GEWONNEN! (+\${total} € 🔥)\`, text: \`\${res.summary}\\n💘 +\${love} ❤️\${turfNote}\${lootNote ? \`\\n\${lootNote}\` : ''}\${trophyRes?.summaryLine ? \`\\n\${trophyRes.summaryLine}\` : ''}\` });
            },
            onLoss: (dmgRes) => {
              gu($); vf();
              Ff({ speaker: 'Rivalen-Boss', portrait: 'donLuigi', headline: dmgRes.knockedOut ? '🏥 K.O. – NOTAUFNAHME!' : '🤕 BANDENKAMPF VERLOREN', text: dmgRes.knockedOut ? dmgRes.koSummary : \`Du hast −\${dmgRes.damageTaken} HP erlitten (jetzt \${dmgRes.newHp} HP).\` });
            },
          });
        }
      );
      break;`
);

replaceOnce(
  'v4.0 laser_heist higher difficulty',
  `    case \`laser_heist\`:
      Bd = Vc(o, { playerName: r.name, playerId: r.id, difficulty: r.bribedBuildings.includes(e.id) ? 1 : 2 }, (e) => {
        s(e.won, e.summary);
      });
      break;`,
  `    case \`laser_heist\`:
      Bd = Vc(o, { playerName: r.name, playerId: r.id, difficulty: r.bribedBuildings.includes(e.id) ? 2 : 3 }, (e) => {
        s(e.won, e.summary);
      });
      break;`
);

replaceOnce(
  'v4.0 gta_topdown pass damagePct into player state for smuggle_lagoon',
  `    case \`gta_topdown\`:
      Bd = zi(o, r, n.scenario, (e) => {
        s(e.won, e.won ? void 0 : e.reasonIfFailed);
      });
      break;`,
  `    case \`gta_topdown\`:
      Bd = zi(o, r, n.scenario, (e) => {
        if (typeof e?.damagePct === 'number') r._plfLastSmuggleDamagePct = e.damagePct;
        s(e.won, e.won ? void 0 : e.reasonIfFailed);
      });
      break;`
);

// If(e, t, n = 0, r, i, _choiceId): record cooldown + reduce Wiesn-Moorhuhn love points by ~100 + Sokoban +2 Hirn / +4 Kraft
replaceOnce(
  'v4.0 If cooldown recording & Moorhuhn -100 love points & Sokoban stats',
  `function If(e, t, n = 0, r, i) {
  if (!$) return;
  let a = fu($),
    o = pu($),
    [s, c] = $.players,
    l = !t,
    u,
    d,
    f;
  if (l) {
    let e = sf();
    ((u = e.backdrop), (d = e.card), (f = e.stage));
  } else
    ((u = of()),
      (d = document.createElement(\`div\`)),
      (d.className = \`modal-card minigame-modal\`),
      u.appendChild(d),
      (f = d));
  let p = null,
    m = () => (i && $ && fu($).stepsLeft >= 0.35 ? i : void 0);
  if (e === \`moorhuhn\`)
    p = Rr(f, a.id, (e) => {
      if ((af(), !$)) return;
      let t = hu($, a, e.loveBonus);`,
  `function If(e, t, n = 0, r, i, _choiceId = null) {
  if (!$) return;
  let a = fu($),
    o = pu($),
    [s, c] = $.players,
    l = !t,
    u,
    d,
    f;
  if (l) {
    let e = sf();
    ((u = e.backdrop), (d = e.card), (f = e.stage));
  } else
    ((u = of()),
      (d = document.createElement(\`div\`)),
      (d.className = \`modal-card minigame-modal\`),
      u.appendChild(d),
      (f = d));
  let _recIf = () => {
    if (i?.id && $) recordCompletedLocationAction($, a, i.id, _choiceId || e, e);
  };
  let p = null,
    m = () => (i && $ && fu($).stepsLeft >= 0.35 ? i : void 0);
  if (e === \`moorhuhn\`)
    p = Rr(f, a.id, (e) => {
      if ((af(), !$)) return;
      _recIf();
      let _adjMoorLove = e.loveBonus > 0 ? Math.max(45, e.loveBonus - 100) : 0;
      let t = hu($, a, _adjMoorLove);`
);

replaceOnce(
  'v4.0 If autoscooter, sokoban, worms, debate cooldown recording',
  `  else if (e === \`autoscooter\`)
    p = dn(
      f,
      a.id,
      (e) => {
        if ((af(), !$)) return;
        a.cleanMoney += e.cashPrize;`,
  `  else if (e === \`autoscooter\`)
    p = dn(
      f,
      a.id,
      (e) => {
        if ((af(), !$)) return;
        _recIf();
        a.cleanMoney += e.cashPrize;`
);

replaceOnce(
  'v4.0 If sokoban +2 Hirn & +4 Kraft & cooldown recording',
  `      (e) => {
        if ((af(), !$)) return;
        let t = hu($, a, e.loveBonus);
        ((a.cleanMoney += e.cashReward),`,
  `      (e) => {
        if ((af(), !$)) return;
        _recIf();
        let t = hu($, a, e.loveBonus);
        if (t > 0) {
          a.stats.hirn = Math.min(100, a.stats.hirn + 2);
          a.stats.kraft = Math.min(100, a.stats.kraft + 4);
        }
        ((a.cleanMoney += e.cashReward),`
);

replaceOnce(
  'v4.0 If worms & debate cooldown recording',
  `      : e === \`worms\`
        ? (p = Al(f, a.id, s, c, $.mode === \`2p\`, (e) => {
            if ((af(), $)) {
              if (((a.cleanMoney += e.cashPrize), e.twoPlayer && $.mode === \`2p\`)) {`,
  `      : e === \`worms\`
        ? (p = Al(f, a.id, s, c, $.mode === \`2p\`, (e) => {
            if ((af(), $)) {
              _recIf();
              if (((a.cleanMoney += e.cashPrize), e.twoPlayer && $.mode === \`2p\`)) {`
);

replaceOnce(
  'v4.0 If debate cooldown recording & 5s countdown',
  `        : e === \`debate\` &&
          (p = or(
            f,
            $.mode === \`2p\`,
            s.stats.charme,
            c.stats.hirn,
            (e) => {
              if ((af(), !$)) return;`,
  `        : e === \`debate\` &&
          (p = or(
            f,
            $.mode === \`2p\`,
            s.stats.charme,
            c.stats.hirn,
            (e) => {
              if ((af(), !$)) return;
              _recIf();`
);

replaceOnce(
  'v4.0 street gang onDodge without Energie',
  `    onDodge: (def, toll) => {
      if (toll > 0) bu(_pl, toll);
      else _pl.energy = Math.max(0, (_pl.energy || 10) - 10);
      _plfDismissStreetGang(rival, _pl, 0);
      du($, \`💨 \${_pl.name} weicht \${def.name} aus\${toll > 0 ? \` (−\${toll} € Wegzoll)\` : \` (−10 ⚡ En.)\`} – die Gang zieht ab & macht den Weg frei!\`);
      gu($); vf(); uf();
    },`,
  `    onDodge: (def, toll) => {
      if (toll > 0) bu(_pl, toll);
      _plfDismissStreetGang(rival, _pl, 0);
      du($, \`💨 \${_pl.name} weicht \${def.name} aus\${toll > 0 ? \` (−\${toll} € Wegzoll)\` : \`\`} – die Gang zieht ab & macht den Weg frei!\`);
      gu($); vf(); uf();
    },`
);

// Expose __PLF_SOUND__, preloadAllTopdownVehicleSprites, and Wave 1 API helpers
replaceOnce(
  'v4.0 startup preload Pop-Art topdown vehicles & expose __PLF_SOUND__',
  `window.__PLF_PORTRAITS__ = k;
window.__PLF_HUD_SYNC__ = () => { if ($) { gu($); vf(); } };`,
  `window.__PLF_SOUND__ = F;
window.__PLF_PORTRAITS__ = k;
window.__PLF_HUD_SYNC__ = () => { if ($) { gu($); vf(); } };
preloadAllTopdownVehicleSprites();`
);

replaceOnce(
  'v4.0 welcome log version bump',
  `\`💘 PROJECT LOVE FIGHTER (v3.8): Ziel sind \${t.toLocaleString(\`de-DE\`)} ❤️ Liebhaberpunkte!\`,`,
  `\`💘 PROJECT LOVE FIGHTER v4.0: Ziel sind \${t.toLocaleString(\`de-DE\`)} ❤️ Liebhaberpunkte!\`,`
);

replaceOnce(
  'v4.0 __PLF_API__ expose building choices helper',
  `  getFrozenMapManifest: () => buildFrozenMapManifest(ee, _plfGetResidentialHouses()),
  getV3RosterSummary: () => getV3RosterSummary(),
};`,
  `  getFrozenMapManifest: () => buildFrozenMapManifest(ee, _plfGetResidentialHouses()),
  getV3RosterSummary: () => getV3RosterSummary(),
  getBuildingChoicesForTest: (buildingId) => {
    if (!$) return [];
    const b = ee.find((x) => x.id === buildingId);
    return b ? Ru($, b) : [];
  },
  openBuildingForTest: (buildingId) => {
    if (!$) return false;
    const b = ee.find((x) => x.id === buildingId);
    if (!b) return false;
    Cf(b);
    return true;
  },
  closeModalForTest: () => {
    uf();
    return true;
  },
  recordActionForTest: (buildingId, choiceId, activityId) => {
    if (!$) return false;
    recordCompletedLocationAction($, fu($), buildingId, choiceId, activityId);
    return true;
  },
  resetTurnActionsForTest: () => {
    if (!$) return false;
    resetPlayerTurnActionLimits(fu($), $);
    return true;
  },
  openLoanSliderForTest: (buildingId = 'kredithai') => {
    if (!$) return null;
    const b = ee.find((x) => x.id === buildingId) || ee.find((x) => x.id === 'kredithai');
    return openLoanSliderModal(fu($), b, (amt) => {
      const p = fu($);
      p.cleanMoney += amt;
      p.loanDebt = (p.loanDebt || 0) + amt;
      gu($); vf();
    });
  },
  applyDamageForTest: (amount, reason = 'Test-K.O.') => {
    if (!$) return null;
    const p = fu($);
    const res = applyPlayerDamage($, p, amount, reason, (m) => du($, m), getPlayerBuddyPerks(p));
    gu($); vf();
    return res;
  },
  settleLoansForTest: () => {
    if (!$) return false;
    Pu($);
    gu($); vf();
    return true;
  },
  getHouseCooldownForTest: (houseId, monthOverride = null) => {
    if (!$) return 0;
    const p = fu($);
    return getHouseCooldownLeft({ houseId }, p, monthOverride ?? ($.roundMonth || $.month || 1));
  },
};`
);

// ===========================================================================
// WAVE 2 PATCHES: Pokécenter / Krankenhaus, Ganswoanders, Dual 10.000 € Loan
// Sharks (15 % interest, 4-round Inkasso, 4.500 € takeover -> +550 € 🔥/mo),
// Global 3-Round Burglary Cooldown, and Street Gang Forward Sight-Cone Trigger
// ===========================================================================

replaceOnce(
  'v4.0 Wave 2 K bribable set add kredithai_2',
  `  K = new Set([\`polizei\`, \`autohaus\`, \`hotel\`, \`bank\`, \`mediamarkt\`, \`tum\`, \`kredithai\`, \`pfandhaus\`]),`,
  `  K = new Set([\`polizei\`, \`autohaus\`, \`hotel\`, \`bank\`, \`mediamarkt\`, \`tum\`, \`kredithai\`, \`kredithai_2\`, \`pfandhaus\`]),`
);

replaceOnce(
  'v4.0 Wave 2 ee register pokecenter & kredithai_2',
  `    ...ENDBOSS_BUILDINGS,
    ...NEW_THEMED_SHOP_BUILDINGS,
    ...EXPANSION_BUILDINGS,
  ],`,
  `    ...ENDBOSS_BUILDINGS,
    ...NEW_THEMED_SHOP_BUILDINGS,
    ...EXPANSION_BUILDINGS,
    ...WAVE2_NEW_BUILDINGS,
  ],`
);

replaceOnce(
  'v4.0 Wave 2 dt underworld set add kredithai_2',
  `  dt = new Set([\`hotel\`, \`kredithai\`, \`hafenpub\`, \`festival\`, \`schmuggel_bucht\`, \`braukueche\`]);`,
  `  dt = new Set([\`hotel\`, \`kredithai\`, \`kredithai_2\`, \`hafenpub\`, \`festival\`, \`schmuggel_bucht\`, \`braukueche\`]);`
);

replaceOnce(
  'v4.0 Wave 2 Erotik-Kreuzworträtsel theme & puzzles in Ro/zo',
  `      winQuips: [
        \`Prachtvoll gelöst! Dafür gibt es gleich noch ein zweites Stück Kuchen!\`,
        \`Kein einziges Kästchen offen — so lob ich mir den Sonntagnachmittag!\`,
      ],
    },
  },
  zo = [`,
  `      winQuips: [
        \`Prachtvoll gelöst! Dafür gibt es gleich noch ein zweites Stück Kuchen!\`,
        \`Kein einziges Kästchen offen — so lob ich mir den Sonntagnachmittag!\`,
      ],
    },
    erotik_hexenhaus: EROTIC_CROSSWORD_THEME,
  },
  zo = [
    ...EROTIC_CROSSWORD_PUZZLES,`
);

replaceOnce(
  'v4.0 Wave 2 Erotik-Kreuzworträtsel filter tab in qo',
  `\${[\`tum_science\`, \`munich_life\`, \`culture_travel\`, \`oma_sunday\`]`,
  `\${[\`tum_science\`, \`munich_life\`, \`culture_travel\`, \`oma_sunday\`, \`erotik_hexenhaus\`]`
);

replaceOnce(
  'v4.0 Wave 2 _plfEnsureAllV2State loan shark owners & Pokécenter KO router',
  `  ensureTurfs(gs);
  if (typeof gs.tumLogicIndex !== 'number' || !Number.isFinite(gs.tumLogicIndex)) {`,
  `  ensureTurfs(gs);
  ensureLoanSharkState(gs);
  window.__PLF_ROUTE_PLAYER_TO_POKECENTER__ = (pl) => routePlayerToPokecenter(pl, ee);
  if (typeof gs.tumLogicIndex !== 'number' || !Number.isFinite(gs.tumLogicIndex)) {`
);

replaceOnce(
  'v4.0 Wave 2 global 3-round burglary cooldown & roundMonth fix',
  `function _plfOpenResidentialHouse(house) {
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
  const cleanup = launchHouseBurglary(card, house, pl, activeMode, { showBriefing: We, sound: F, portraits: k, hasHostAbort: true }, (res) => {
    af();
    if (!$ || res?.cancelled) { uf(); return; }
    if (!pl.burgledHouses || typeof pl.burgledHouses !== 'object') pl.burgledHouses = {};
    pl.burgledHouses[house.houseId] = month;`,
  `function _plfOpenResidentialHouse(house) {
  if (!$ || !house) return null;
  const pl = fu($);
  const month = $.roundMonth || $.month || 1;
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
  const month = $.roundMonth || $.month || 1;
  const activeMode = modeOverride || getHouseActiveMode(house, month);
  rf();
  const backdrop = of();
  const card = document.createElement('div');
  card.className = 'modal-card minigame-modal';
  backdrop.appendChild(card);
  const cleanup = launchHouseBurglary(card, house, pl, activeMode, { showBriefing: We, sound: F, portraits: k, hasHostAbort: true }, (res) => {
    af();
    if (!$ || res?.cancelled) { uf(); return; }
    if (!pl.burgledHouses || typeof pl.burgledHouses !== 'object') pl.burgledHouses = {};
    pl.burgledHouses[house.houseId] = month;
    pl.lastBurglaryMonth = month;`
);

replaceOnce(
  'v4.0 Wave 2 renderHouseEntryBadges roundMonth fix',
  `renderHouseEntryBadges(i, _plfGetResidentialHouses(), n.players[n.activePlayerIndex], n.month || 1, this.camScale),`,
  `renderHouseEntryBadges(i, _plfGetResidentialHouses(), n.players[n.activePlayerIndex], n.roundMonth || n.month || 1, this.camScale),`
);

replaceOnce(
  'v4.0 Wave 2 Ou hospitalTurns Pokécenter recovery & 4-round Inkasso ambush',
  `  if ((s && (e.lastCouplesPromptMonth = e.roundMonth), a.jailTurns > 0)) {
    let t = ee.find((e) => e.id === \`polizei\`);
    return (
      t && ((a.x = t.tileX), (a.y = t.tileY)),
      (a.wx = a.x + 0.5),
      (a.wy = a.y + 0.5),
      (a.servingJailTurn = !0),
      --a.jailTurns,
      (a.stepsLeft = 0),
      du(e, \`⛓️ \${a.name} sitzt diese Runde im Revier Ostbahnhof aus!\`),
      gu(e),
      { showTurnMenuForHuman: !a.isAI, shouldPromptCouplesCheck: s }
    );
  }
  return (
    (a.servingJailTurn = !1),
    !a.isAI && a.wantedLevel >= 4 && e.roundMonth - (a.lastPanicRaidMonth ?? -6) >= 6 && Math.random() < 0.16
      ? ((a.lastPanicRaidMonth = e.roundMonth),
        gu(e),
        { triggeredRaidForPlayer: a, showTurnMenuForHuman: !a.isAI, shouldPromptCouplesCheck: s })
      : (gu(e), { showTurnMenuForHuman: !a.isAI, shouldPromptCouplesCheck: s })
  );`,
  `  if ((s && (e.lastCouplesPromptMonth = e.roundMonth), (a.hospitalTurns || 0) > 0)) {
    routePlayerToPokecenter(a, ee);
    a.servingJailTurn = !0;
    a.hospitalTurns = Math.max(0, (a.hospitalTurns || 0) - 1);
    a.stepsLeft = 0;
    du(e, \`🏥 \${a.name} erholt sich diese Runde im Pokécenter / Krankenhaus — Team wieder auf 100 HP!\`);
    gu(e);
    return { showTurnMenuForHuman: !a.isAI, shouldPromptCouplesCheck: s };
  }
  if (a.jailTurns > 0) {
    let t = ee.find((e) => e.id === \`polizei\`);
    return (
      t && ((a.x = t.tileX), (a.y = t.tileY)),
      (a.wx = a.x + 0.5),
      (a.wy = a.y + 0.5),
      (a.servingJailTurn = !0),
      --a.jailTurns,
      (a.stepsLeft = 0),
      du(e, \`⛓️ \${a.name} sitzt diese Runde im Revier Ostbahnhof aus!\`),
      gu(e),
      { showTurnMenuForHuman: !a.isAI, shouldPromptCouplesCheck: s }
    );
  }
  a.servingJailTurn = !1;
  if (!a.isAI && a.pendingInkassoAmbush && (a.loanDebt || 0) > 0) {
    a.pendingInkassoAmbush = !1;
    gu(e);
    return { triggeredInkassoForPlayer: a, showTurnMenuForHuman: !a.isAI, shouldPromptCouplesCheck: s };
  }
  return !a.isAI && a.wantedLevel >= 4 && e.roundMonth - (a.lastPanicRaidMonth ?? -6) >= 6 && Math.random() < 0.16
    ? ((a.lastPanicRaidMonth = e.roundMonth),
      gu(e),
      { triggeredRaidForPlayer: a, showTurnMenuForHuman: !a.isAI, shouldPromptCouplesCheck: s })
    : (gu(e), { showTurnMenuForHuman: !a.isAI, shouldPromptCouplesCheck: s });`
);

replaceOnce(
  'v4.0 Wave 2 Pu monthly 15% loan interest & +550 EUR hot Kreditstube income',
  `function Pu(e) {
  for (let t of e.players)
    if (
      (t.ownsLoanShark &&
        ((t.cleanMoney += 260), du(e, \`💸 Kredithai-Rendite: \${t.name} kassiert +260 € Monatseinkommen!\`)),
      t.loanDebt > 0)
    ) {
      let e = Math.round(t.loanDebt * 0.05);
      ((t.loanDebt += e),
        (t.loanTurnsLeft = Math.max(0, t.loanTurnsLeft - 1)),
        t.loanTurnsLeft === 0 &&
          t.bills.push({
            id: \`loan_\${Date.now()}\`,
            title: \`💸 Kredithai-Überziehungsgebühr\`,
            amount: 140,
            dueTurns: 1,
            category: \`loan\`,
          }));
    }
}`,
  `function Pu(e) {
  settleWave2LoansAndIncome(e, du, mu);
}`
);

replaceOnce(
  'v4.0 Wave 2 xf & Sf Inkasso ambush turn-start handler',
  `function xf(e, t) {
  let n = () => {
    e.showTurnMenuForHuman && mf(!0, t);
  };
  e.triggeredRaidForPlayer
    ? Of(() => {
        e.shouldPromptCouplesCheck ? Af(n) : n();
      })
    : e.shouldPromptCouplesCheck
      ? Af(n)
      : n();
}
function Sf(e = !1) {
  if (!$ || Hd) return;`,
  `function _plfRunInkassoAmbush(pl, onDone) {
  if (!$ || !pl || (pl.loanDebt || 0) <= 0) {
    onDone?.();
    return;
  }
  rf();
  const el = of();
  const card = document.createElement('div');
  card.className = 'modal-card minigame-modal';
  el.appendChild(card);
  du($, \`🥊 Inkasso-Schlägertrupp stellt \${pl.name} wegen \${pl.loanDebt.toLocaleString('de-DE')} € überfälliger Kreditschulden!\`);
  Bd = launchGangCombat(
    card,
    pl,
    {
      faction: 'rival_gang',
      arena: resolveArenaForPosition(pl, null, 'rival_gang'),
      severity: 3,
      enemyCount: 4,
      title: '🥊 INKASSO-SCHLÄGERTRUPP · SCHULDEN FÄLLIG!',
    },
    { weaponsCatalog: de, weaponImages: j, drawCharacter: Tt, sound: F, portraits: k, onHudSync: () => { if ($) { gu($); vf(); } } },
    (res) => {
      af();
      if (!$) return;
      _plfApplyCombatOutcome(pl, res, 'rival_gang', {
        onWin: () => {
          pl.loanRoundsOverdue = 2;
          pl.pendingInkassoAmbush = !1;
          mu(pl, 320, 1.35);
          du($, \`🏆 \${pl.name} schlägt den Inkasso-Trupp in die Flucht (+2 Runden Aufschub & +320 € 🔥)!\`);
          gu($); vf();
          onDone?.();
        },
        onLoss: () => {
          const totalAvail = Math.max(0, (pl.cleanMoney || 0) + (pl.hotMoney || 0));
          const seized = Math.min(pl.loanDebt || 0, Math.round(totalAvail * 0.35));
          if (seized > 0) {
            bu(pl, seized, !0);
            pl.loanDebt = Math.max(0, (pl.loanDebt || 0) - seized);
          }
          pl.loanRoundsOverdue = pl.loanDebt > 0 ? 1 : 0;
          pl.pendingInkassoAmbush = !1;
          du($, \`🤕 Inkasso-Trupp pfändet \${seized} € direkt aus deinen Taschen (Restschuld: \${pl.loanDebt} €)!\`);
          gu($); vf();
          onDone?.();
        },
        onSurrender: () => {
          pl.loanRoundsOverdue = pl.loanDebt > 0 ? 2 : 0;
          pl.pendingInkassoAmbush = !1;
          gu($); vf();
          onDone?.();
        },
      });
    }
  );
}
function xf(e, t) {
  let n = () => {
    e.showTurnMenuForHuman && mf(!0, t);
  };
  let afterRaid = () => {
    e.shouldPromptCouplesCheck ? Af(n) : n();
  };
  if (e.triggeredInkassoForPlayer) {
    _plfRunInkassoAmbush(e.triggeredInkassoForPlayer, () => {
      e.triggeredRaidForPlayer ? Of(afterRaid) : afterRaid();
    });
    return;
  }
  e.triggeredRaidForPlayer ? Of(afterRaid) : afterRaid();
}
function Sf(e = !1) {
  if (!$ || Hd) return;`
);

replaceOnce(
  'v4.0 Wave 2 Sf forward triggeredInkassoForPlayer',
  `        {
          triggeredRaidForPlayer: r.triggeredRaidForPlayer,
          showTurnMenuForHuman: r.showTurnMenuForHuman,
          shouldPromptCouplesCheck: t.shouldPromptCouplesCheck || r.shouldPromptCouplesCheck,
        },`,
  `        {
          triggeredInkassoForPlayer: r.triggeredInkassoForPlayer,
          triggeredRaidForPlayer: r.triggeredRaidForPlayer,
          showTurnMenuForHuman: r.showTurnMenuForHuman,
          shouldPromptCouplesCheck: t.shouldPromptCouplesCheck || r.shouldPromptCouplesCheck,
        },`
);

replaceOnce(
  'v4.0 Wave 2 Ru kredithai, kredithai_2 & pokecenter menus',
  `    case \`kredithai\`: {
      let e = Math.round(1800 * l);`,
  `    case \`pokecenter\`: {
      u = buildPokecenterChoices(r, l);
      break;
    }
    case \`kredithai\`:
    case \`kredithai_2\`: {
      u = buildLoanSharkChoices(t, n, r);
      break;
    }
    case \`_legacy_kredithai_unused\`: {
      let e = Math.round(1800 * l);`
);

replaceOnce(
  'v4.0 Wave 2 Ru cafe_schwabing Ganswoanders menu',
  `    case \`cafe_schwabing\`: {
      let e = Math.round(85 * l);`,
  `    case \`cafe_schwabing\`: {
      u = buildGanswoandersChoices(r);
      break;
    }
    case \`_legacy_cafe_schwabing_unused\`: {
      let e = Math.round(85 * l);`
);

replaceOnce(
  'v4.0 Wave 2 dirt document bonus for kredithai_2',
  `i = n.id === \`polizei\` ? \` + 0 ⭐\` : n.id === \`kredithai\` && r.loanDebt > 0 ? \` + Schuldenerlass\` : \`\`;`,
  `i = n.id === \`polizei\` ? \` + 0 ⭐\` : (n.id === \`kredithai\` || n.id === \`kredithai_2\`) && r.loanDebt > 0 ? \` + Schuldenerlass\` : \`\`;`
);

replaceOnce(
  'v4.0 Wave 2 Bu dirt document debt forgiveness for kredithai_2',
  `n.id === \`kredithai\` && t.loanDebt > 0`,
  `(n.id === \`kredithai\` || n.id === \`kredithai_2\`) && t.loanDebt > 0`
);

replaceOnce(
  'v4.0 Wave 2 Cf take_loan_custom opens interactive 10.000 EUR slider modal',
  `        if ((a.activityId && (n.lastPlayedActivityId = a.activityId), a.triggersBribeMinigame)) {`,
  `        if (i === \`take_loan_custom\`) {
          af();
          openLoanSliderModal(
            n,
            e,
            (amt) => {
              if (!$) return;
              n.cleanMoney = Math.round((n.cleanMoney || 0) + amt);
              n.loanDebt = Math.round((n.loanDebt || 0) + amt);
              F.cashRegister();
              du($, \`💵 \${n.name} nimmt +\${amt.toLocaleString('de-DE')} € Kredit bei \${e.npcName} auf (Gesamtschuld: \${n.loanDebt.toLocaleString('de-DE')} €)!\`);
              gu($);
              vf();
              $d({
                speaker: e.npcName,
                portrait: e.npcPortrait,
                headline: \`💵 +\${amt.toLocaleString('de-DE')} € ausgezahlt!\`,
                text: \`15 % Zinsen pro Runde · Tilgung binnen 4 Runden!\`,
                instantToast: !0,
                toastBadges: [\`💚 +\${amt.toLocaleString('de-DE')} €\`, \`15 % Zins/Rd.\`],
              });
              Cf(e, o, \`take_loan_custom\`);
            },
            () => Cf(e, o, \`take_loan_custom\`)
          );
          return;
        }
        if ((a.activityId && (n.lastPlayedActivityId = a.activityId), a.triggersBribeMinigame)) {`
);

replaceOnce(
  'v4.0 Wave 2 Hu loan repayment, Ganswoanders Pizza & Erotik-Kreuzwort, Pokécenter Heal/Nasenspray/Wheelchair',
  `    case \`repay_loan\`: {
      let e = i.loanDebt;
      return (
        bu(i, e, !0),
        (i.loanDebt = 0),
        (i.loanTurnsLeft = 0),
        F.cashRegister(),
        {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`🧾 Schuldenfrei bei Don Luigi!\`,
          text: \`Alles abbezahlt!\`,
          instantToast: !0,
          toastBadges: [\`🧾 Schuldenfrei!\`, \`-\${e} €\`],
        }
      );
    }`,
  `    case \`repay_loan\`: {
      let totalCash = Math.max(0, Math.round((i.cleanMoney || 0) + (i.hotMoney || 0)));
      let payAmt = Math.min(i.loanDebt || 0, totalCash);
      bu(i, payAmt, !0);
      i.loanDebt = Math.max(0, Math.round((i.loanDebt || 0) - payAmt));
      if (i.loanDebt <= 0) {
        i.loanDebt = 0;
        i.loanTurnsLeft = 0;
        i.loanRoundsOverdue = 0;
        i.pendingInkassoAmbush = !1;
      }
      F.cashRegister();
      return {
        speaker: t.npcName,
        portrait: t.npcPortrait,
        headline: i.loanDebt === 0 ? \`🧾 Komplett schuldenfrei bei \${t.npcName}!\` : \`🧾 \${payAmt.toLocaleString('de-DE')} € abbezahlt!\`,
        text: i.loanDebt === 0 ? \`Dein Name ist aus dem schwarzen Buch gestrichen — Inkasso gestoppt!\` : \`Restschuld: \${i.loanDebt.toLocaleString('de-DE')} €.\`,
        instantToast: !0,
        toastBadges: [i.loanDebt === 0 ? \`✅ Schuldenfrei!\` : \`Rest: \${i.loanDebt} €\`, \`-\${payAmt} €\`],
      };
    }
    case \`gans_pizza_heal\`: {
      bu(i, 100, !0);
      i.hp = i.maxHp || 100;
      healAllPokemonAndCrewBattleHp(i);
      F.loveFanfare();
      du(e, \`🍕 \${i.name} bestellt Holzofen-Pizza im Ganswoanders: Komplettes Team auf 100 HP!\`);
      return {
        speaker: t.npcName,
        portrait: t.npcPortrait,
        headline: \`🍕 Steinofen-Pizza heiß serviert — 100 HP!\`,
        text: \`Du, deine Gang-Crew und alle Pokémon sind wieder komplett bei Kräften!\`,
        instantToast: !0,
        toastBadges: [\`❤️‍🩹 100 HP Komplett-Team\`, \`-100 €\`],
      };
    }
    case \`crossword_erotik\`: {
      if (!r) {
        i.stats.charme = Math.min(100, (i.stats.charme || 0) + 1);
        return {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`💋 Fast geknackt im Kerzenschein (+1 Charme)!\`,
          text: \`Mit [Leertaste] wechselst du blitzschnell zwischen Waagerecht und Senkrecht!\`,
        };
      }
      i.stats.charme = Math.min(100, (i.stats.charme || 0) + 4);
      let lv = hu(e, i, 200);
      return {
        speaker: t.npcName,
        portrait: t.npcPortrait,
        headline: \`💋🔥 EROTIK-KREUZWORTRÄTSEL GELÖST! (+4 Charme & +\${lv} ❤️)\`,
        text: \`Im ganzen Ganswoanders-Hexenhaus knistert die Luft!\`,
      };
    }
    case \`pokecenter_heal_all\`: {
      i.hp = i.maxHp || 100;
      healAllPokemonAndCrewBattleHp(i);
      F.shinySparkle();
      du(e, \`🏥 Schwester Joy heilt \${i.name}, Crew & alle Pokémon gratis auf 100 HP!\`);
      return {
        speaker: \`Schwester Joy\`,
        portrait: t.npcPortrait,
        headline: \`💖 Ding-aling-ding! Komplettes Team auf 100 HP!\`,
        text: \`Du, deine Crew und alle Pokémon sind gratis auf 100 % geheilt!\`,
        instantToast: !0,
        toastBadges: [\`❤️‍🩹 100 HP Gratis\`, \`✅ Team fit\`],
      };
    }
    case \`buy_nasenspray\`: {
      let cost = Math.max(45, Math.round(85 * o));
      bu(i, cost, !0);
      i.nasensprayCount = (i.nasensprayCount || 0) + 1;
      F.cashRegister();
      return {
        speaker: \`Schwester Joy\`,
        portrait: t.npcPortrait,
        headline: \`👃 Nasenspray eingepackt (Vorrat: \${i.nasensprayCount}×)!\`,
        text: \`Gibt bei Bedarf sofort +40 HP!\`,
        instantToast: !0,
        toastBadges: [\`👃 Vorrat: \${i.nasensprayCount}×\`, \`-\${cost} €\`],
      };
    }
    case \`use_nasenspray\`: {
      let res = useNasenspray(i);
      F.shinySparkle();
      return {
        speaker: i.name,
        portrait: i.portrait,
        headline: res.ok ? \`💨 Freie Nase! (+\${res.healed} HP → \${res.hp} HP)\` : \`💨 Bereits bei vollen HP!\`,
        text: \`Verbleibende Nasensprays: \${res.left}×\`,
        instantToast: !0,
        toastBadges: [\`❤️‍🩹 \${res.hp} HP\`, \`👃 \${res.left}× übrig\`],
      };
    }
    case \`steal_wheelchair_pokecenter\`: {
      if (!r) {
        i.wantedLevel = Math.min(5, (i.wantedLevel || 0) + 1);
        return {
          speaker: \`Schwester Joy\`,
          portrait: t.npcPortrait,
          headline: \`🚨 Auf dem Stationsflur erwischt! (+1 ⭐ Fahndung)\`,
          text: \`Die Gummiräder haben auf dem Linoleum gequietscht — beim nächsten Anlauf schaffst du es zum Ausgang!\`,
        };
      }
      i.inventory.push({
        id: \`geklauter_rollstuhl\`,
        name: \`Geklauter Rollstuhl\`,
        emoji: \`🦽\`,
        baseLovePoints: 460,
        multiplier: 1,
        isHot: !0,
        storyNote: \`Aus dem Pokécenter geschmuggelt — für wilde Wettrennen durch die Almbachstraße!\`,
      });
      i.wantedLevel = Math.min(5, (i.wantedLevel || 0) + 1);
      du(e, \`🦽 \${i.name} lässt im Pokécenter einen blitzenden Chrom-Rollstuhl mitgehen!\`);
      return {
        speaker: i.name,
        portrait: i.portrait,
        headline: \`🦽 GEKLAUTER ROLLSTUHL ERBEUTET! (Geschenk +460 ❤️)\`,
        text: \`Liegt ab sofort im Kofferraum — bring ihn deinem Schatz in der Almbachstraße 14 vorbei (+1 ⭐)!\`,
      };
    }`
);

replaceOnce(
  'v4.0 Wave 2 Mf pokecenter_wheelchair_heist & loanshark_takeover_fight',
  `    case \`crossword_arena\`:`,
  `    case \`pokecenter_wheelchair_heist\`:
      Bd = launchWheelchairClinicHeist(o, r, { sound: F, portraits: k }, (res) => {
        s(!!res?.won, res?.reason);
      });
      break;
    case \`loanshark_takeover_fight\`:
      Bd = launchGangCombat(
        o,
        r,
        {
          faction: 'rival_gang',
          severity: 3,
          enemyCount: 4,
          arena: resolveArenaForPosition(r, e, 'rival_gang'),
          title: \`🎩 ÜBERNAHME-SCHLACHT: \${(e?.shortLabel || 'KREDITSTUBE').toUpperCase()}!\`,
        },
        { weaponsCatalog: de, weaponImages: j, drawCharacter: Tt, sound: F, portraits: k, onHudSync: () => { if ($) { gu($); vf(); } } },
        (res) => {
          if ((af(), !$)) return;
          _plfApplyCombatOutcome(r, res, 'rival_gang', {
            onWin: (trophyRes) => {
              bu(r, LOAN_TAKEOVER_COST, !0);
              const owners = ensureLoanSharkState($);
              owners[e.id] = r.id;
              r.ownsLoanShark = !0;
              r.loanDebt = 0;
              r.loanRoundsOverdue = 0;
              let lv = hu($, r, 240);
              du($, \`🎩 \${r.name} übernimmt \${e.shortLabel}: Ab sofort +\${LOAN_MONTHLY_HOT_INCOME} € 🔥 jeden Monat!\`);
              gu($); vf();
              Ff({
                speaker: r.name,
                portrait: r.portrait,
                headline: \`🎩 \${(e.shortLabel || 'KREDITSTUBE').toUpperCase()} ÜBERNOMMEN! (+\${LOAN_MONTHLY_HOT_INCOME} € 🔥/Monat)\`,
                text: \`Die Inkasso-Garde salutiert jetzt vor dir!\\n💸 Dauerhaft +\${LOAN_MONTHLY_HOT_INCOME} € 🔥 Heißes Geld jeden Monat\\n💘 +\${lv} ❤️\${trophyRes?.summaryLine ? \`\\n\${trophyRes.summaryLine}\` : ''}\`,
              });
            },
            onLoss: (dmgRes) => {
              gu($); vf();
              Ff({
                speaker: e.npcName,
                portrait: e.npcPortrait,
                headline: dmgRes.knockedOut ? '🏥 K.O. – AB INS POKÉCENTER!' : '🤕 ÜBERNAHME ABGEWEHRT!',
                text: dmgRes.knockedOut ? dmgRes.koSummary : \`Die Inkasso-Leibwächter halten die Stellung (−\${dmgRes.damageTaken} HP, jetzt \${dmgRes.newHp} HP).\`,
              });
            },
          });
        }
      );
      break;
    case \`crossword_arena\`:`
);

replaceOnce(
  'v4.0 Wave 2 stepRivals forward sight-cone street gang trigger',
  `      if (typeof window !== 'undefined' && window._plfWorld?.pedCtrl?.stepRivals) {
        window._plfWorld.pedCtrl.stepRivals(e, t.rivals, this.rivalMeta, i, a);
        for (let _o = 0; _o < t.rivals.length; _o++) {
          const _s = t.rivals[_o];
          if (_s && typeof _s.wx === 'number' && typeof _s.wy === 'number') {
            _s.x = Math.max(0, Math.min(W - 1, Math.floor(_s.wx)));
            _s.y = Math.max(0, Math.min(U - 1, Math.floor(_s.wy)));
          }
        }
        return;
      }`,
  `      if (typeof window !== 'undefined' && window._plfWorld?.pedCtrl?.stepRivals) {
        window._plfWorld.pedCtrl.stepRivals(e, t.rivals, this.rivalMeta, i, a);
        for (let _o = 0; _o < t.rivals.length; _o++) {
          const _s = t.rivals[_o];
          if (_s && typeof _s.wx === 'number' && typeof _s.wy === 'number') {
            _s.x = Math.max(0, Math.min(W - 1, Math.floor(_s.wx)));
            _s.y = Math.max(0, Math.min(U - 1, Math.floor(_s.wy)));
            if (_s.pendingGangTrigger) {
              _s.pendingGangTrigger = !1;
              if (
                !n.isAI &&
                n.jailTurns <= 0 &&
                !(n.hospitalTurns > 0) &&
                !n.servingJailTurn &&
                !this.findNearbyBuilding(n, 0.55) &&
                !(_s.safePassUntil && Date.now() < _s.safePassUntil) &&
                !(_s.safePassMonth && _s.safePassMonth > (t.roundMonth || 1))
              ) {
                window.__PLF_TRIGGER_STREET_GANG__?.(_s);
              }
            }
          }
        }
        return;
      }`
);

replaceOnce(
  'v4.0 Wave 2 2D street gang 4-member squad & forward sight-cone wedge',
  `              : o.isStreetGang
                ? (() => {
                    let _st = STREET_GANG_DEFS[o.id]?.spriteStyle || { shirt: p, pants: '#0f172a', skin: '#f1c27d', hair: '#334155' };
                    e.save(); e.translate(c, l); e.rotate(u);
                    e.fillStyle = 'rgba(9,13,22,0.34)'; e.beginPath(); e.ellipse(-1, 3, 13, 11, 0, 0, Math.PI * 2); e.fill();
                    e.fillStyle = _st.shirt; e.strokeStyle = '#090d16'; e.lineWidth = 2;
                    e.beginPath(); e.ellipse(0, 0, 10.5, 13.5, 0, 0, Math.PI * 2); e.fill(); e.stroke();
                    e.fillStyle = _st.skin; e.beginPath(); e.arc(2.5, 0, 7.5, 0, Math.PI * 2); e.fill(); e.stroke();
                    o.id === 'street_trump' && ((e.fillStyle = '#fde047'), e.beginPath(), e.ellipse(1.5, 0, 8, 5, 0.1, Math.PI * 0.4, Math.PI * 1.6), e.fill(), e.stroke());
                    o.id === 'street_bloods' && ((e.strokeStyle = '#dc2626'), e.lineWidth = 3, e.beginPath(), e.arc(2, 0, 7.5, 0, Math.PI * 2), e.stroke());
                    o.id === 'street_afd' && ((e.fillStyle = '#f8fafc'), e.beginPath(), e.moveTo(8, 5), e.lineTo(16, 2), e.lineTo(16, 10), e.closePath(), e.fill(), e.stroke());
                    o.id === 'street_nazi' && ((e.fillStyle = 'rgba(255,255,255,0.45)'), e.beginPath(), e.arc(0, -2, 2.8, 0, Math.PI * 2), e.fill());
                    e.restore();
                  })()`,
  `              : o.isStreetGang
                ? (() => {
                    let _st = STREET_GANG_DEFS[o.id]?.spriteStyle || { shirt: p, pants: '#0f172a', skin: '#f1c27d', hair: '#334155' };
                    e.save(); e.translate(c, l); e.rotate(u);
                    // Forward directional sight-cone wedge (players can pass safely behind their backs!)
                    const _coneR = 88;
                    e.fillStyle = o.isPursuing ? 'rgba(239, 68, 68, 0.24)' : 'rgba(250, 204, 21, 0.16)';
                    e.strokeStyle = o.isPursuing ? 'rgba(239, 68, 68, 0.8)' : 'rgba(250, 204, 21, 0.52)';
                    e.lineWidth = 1.8;
                    e.beginPath();
                    e.moveTo(0, 0);
                    e.arc(0, 0, _coneR, -0.715, 0.715);
                    e.closePath();
                    e.fill();
                    e.stroke();
                    // 4-member street gang formation
                    const _offsets = [[0, 0, 1.0], [-14, -12, 0.86], [-14, 12, 0.86], [-25, 0, 0.84]];
                    for (const [_ox, _oy, _sc] of _offsets) {
                      e.save();
                      e.translate(_ox, _oy);
                      e.scale(_sc, _sc);
                      e.fillStyle = 'rgba(9,13,22,0.3)'; e.beginPath(); e.ellipse(-1, 2.5, 11, 9, 0, 0, Math.PI * 2); e.fill();
                      e.fillStyle = _st.shirt; e.strokeStyle = '#090d16'; e.lineWidth = 2;
                      e.beginPath(); e.ellipse(0, 0, 9.5, 12, 0, 0, Math.PI * 2); e.fill(); e.stroke();
                      e.fillStyle = _st.skin; e.beginPath(); e.arc(2.2, 0, 6.8, 0, Math.PI * 2); e.fill(); e.stroke();
                      o.id === 'street_trump' && ((e.fillStyle = '#fde047'), e.beginPath(), e.ellipse(1.5, 0, 7.2, 4.6, 0.1, Math.PI * 0.4, Math.PI * 1.6), e.fill(), e.stroke());
                      o.id === 'street_bloods' && ((e.strokeStyle = '#dc2626'), e.lineWidth = 2.6, e.beginPath(), e.arc(2, 0, 6.8, 0, Math.PI * 2), e.stroke());
                      e.restore();
                    }
                    e.restore();
                  })()`
);

replaceOnce(
  'v4.0 Wave 2 legacy 2D facade cases for kredithai_2, pokecenter & Ganswoanders',
  `        case \`kredithai\`: {`,
  `        case \`pokecenter\`: {
          e.strokeStyle = Z;
          e.lineWidth = 2.5;
          e.fillStyle = '#f8fafc';
          Q(e, n + 18, r + 36, 104, 78, 12);
          e.fill();
          e.stroke();
          e.fillStyle = '#e11d48';
          Q(e, n + 16, r + 20, 108, 30, 14);
          e.fill();
          e.stroke();
          e.fillStyle = '#ffffff';
          e.beginPath();
          e.arc(i, r + 35, 13, 0, Math.PI * 2);
          e.fill();
          e.stroke();
          e.fillStyle = '#e11d48';
          e.fillRect(i - 3, r + 27, 6, 16);
          e.fillRect(i - 8, r + 32, 16, 6);
          e.fillStyle = '#bae6fd';
          Q(e, i - 18, r + 78, 36, 36, 4);
          e.fill();
          e.stroke();
          break;
        }
        case \`kredithai\`:
        case \`kredithai_2\`: {`
);

replaceOnce(
  'v4.0 Wave 2 legacy 2D facade cafe_schwabing sign Ganswoanders',
  `e.fillText(\`Café Schwabing\`, i, r + 76));`,
  `e.fillText(\`Ganswoanders\`, i, r + 76));`
);

replaceOnce(
  'v4.0 Wave 3 Di Feuergefecht briefing remove Energie text',
  `? \`Gehst du K.O., verlierst du Bargeld, Energie und Respekt im Viertel!\``,
  `? \`Gehst du K.O., verlierst du Bargeld und landest zur Erholung im Pokécenter / Krankenhaus!\``
);

// ===========================================================================
// WAVE 4 PATCHES: Gifts 2.0, Taschendiebstahl + Rare Pokéballs, 10+2 Pop-Art
// Minigames, Caribbean Schmuggelfahrt with Vehicle Damage & 8 New Wimmelbilder
// ===========================================================================

replaceOnce(
  'v4.0 Wave 4 Gifts 2.0 base catalog I (Glückskekse, clean parens, delete anni_foundation)',
  `  I = [
    {
      id: \`glueckskeks\`,
      name: \`Prophetische Glückskekse & Vegane Sommerrolle\`,
      emoji: \`🥠\`,
      price: 220,
      baseLovePoints: 180,
      storyNoteProllo: \`Akribisch auf Vegan-Echtheit geprüft! Zettel: „Happy marriage, big house and a lot of luck!“\`,
      storyNoteMausi: \`Zettel im Keks: „With humour you disarm an opponent“ – garantiert ohne Fischsauce!\`,
    },
    {
      id: \`liebesbrief\`,
      name: \`Zweisprachiger Liebesbrief („Algen & Eisen“)\`,
      emoji: \`💌\`,
      price: 480,
      baseLovePoints: 410,
      storyNoteProllo: \`Auf Deutsch & Englisch verfasst – weil du sogar liebst, wie sie über Algen und Eisen redet!\`,
      storyNoteMausi: \`Handgeschrieben mit Herz, Logik und einer geheimen Botschaft für deinen Schatz!\`,
    },
    {
      id: \`pasteis\`,
      name: \`Sonnenwarme Vegane Pastéis de Nata (Lagos)\`,
      emoji: \`🥧\`,
      price: 750,
      baseLovePoints: 650,
      storyNoteProllo: \`Direkt aus Lagos eingeflogen – „Ich habe dich lieb“-Umarmung garantiert!\`,
      storyNoteMausi: \`Schmeckt 1:1 nach Sonne, Nachtluft und unserem großen Europa-Roadtrip!\`,
    },
    {
      id: \`einheitskugel\`,
      name: \`Geschweißte Einheitskugel & 3er-Bilderrahmen\`,
      emoji: \`🔮\`,
      price: 1350,
      baseLovePoints: 1180,
      storyNoteProllo: \`Dekokugel beim Griechen gemopst, Draht angeschweißt und in Grün-Blau für x²+y²+z² ≤ 1 lackiert!\`,
      storyNoteMausi: \`Aufklappbarer Dreifach-Bilderrahmen mit handgezeichnetem Kunstwerk!\`,
    },
    {
      id: \`monitor_setup\`,
      name: \`4K-Monitor-Setup & Maßgebautes Holz-Paradies\`,
      emoji: \`🖥️\`,
      price: 2100,
      baseLovePoints: 1850,
      storyNoteProllo: \`Inklusive Verfahren auf dem Heimweg vom MediaMarkt und kippsicherer Wandhalterung!\`,
      storyNoteMausi: \`Perfekt verkabelt für Mathe, Strategie-Klassiker und gemeinsame Zeichenroutinen!\`,
    },
    {
      id: \`anni_foundation\`,
      name: \`Gala-Urkunde „The Anni Foundation“\`,
      emoji: \`🏆\`,
      price: 3200,
      baseLovePoints: 2850,
      storyNoteProllo: \`Mit 20 Freunden, umgehängten Schildern und Wurfzelt am mystischen Baum!\`,
      storyNoteMausi: \`Ein Denkmal für Zusammenhalt, große Herzen und unser trockenes Code-Wort: „OK.“\`,
    },`,
  `  I = [
    {
      id: \`glueckskeks\`,
      name: \`Glückskekse\`,
      emoji: \`🥠\`,
      price: 220,
      baseLovePoints: 180,
      storyNoteProllo: \`Akribisch auf Vegan-Echtheit geprüft! Zettel: „Happy marriage, big house and a lot of luck!“\`,
      storyNoteMausi: \`Zettel im Keks: „With humour you disarm an opponent“ – garantiert ohne Fischsauce!\`,
    },
    {
      id: \`liebesbrief\`,
      name: \`Zweisprachiger Liebesbrief\`,
      emoji: \`💌\`,
      price: 480,
      baseLovePoints: 410,
      storyNoteProllo: \`Auf Deutsch & Englisch verfasst – weil du sogar liebst, wie sie über Algen und Eisen redet!\`,
      storyNoteMausi: \`Handgeschrieben mit Herz, Logik und einer geheimen Botschaft für deinen Schatz!\`,
    },
    {
      id: \`pasteis\`,
      name: \`Sonnenwarme Vegane Pastéis de Nata\`,
      emoji: \`🥧\`,
      price: 750,
      baseLovePoints: 650,
      storyNoteProllo: \`Direkt aus Lagos eingeflogen – „Ich habe dich lieb“-Umarmung garantiert!\`,
      storyNoteMausi: \`Schmeckt 1:1 nach Sonne, Nachtluft und unserem großen Europa-Roadtrip!\`,
    },
    {
      id: \`einheitskugel\`,
      name: \`Geschweißte Einheitskugel & 3er-Bilderrahmen\`,
      emoji: \`🔮\`,
      price: 1350,
      baseLovePoints: 1180,
      storyNoteProllo: \`Dekokugel beim Griechen gemopst, Draht angeschweißt und in Grün-Blau für x²+y²+z² ≤ 1 lackiert!\`,
      storyNoteMausi: \`Aufklappbarer Dreifach-Bilderrahmen mit handgezeichnetem Kunstwerk!\`,
    },
    {
      id: \`monitor_setup\`,
      name: \`4K-Monitor-Setup & Maßgebautes Holz-Paradies\`,
      emoji: \`🖥️\`,
      price: 2100,
      baseLovePoints: 1850,
      storyNoteProllo: \`Inklusive Verfahren auf dem Heimweg vom MediaMarkt und kippsicherer Wandhalterung!\`,
      storyNoteMausi: \`Perfekt verkabelt für Mathe, Strategie-Klassiker und gemeinsame Zeichenroutinen!\`,
    },`
);

replaceOnce(
  'v4.0 Wave 4 Gifts 2.0 MediaMarkt z (delete mm_scanner, rename mm_oled -> 75 Zoll TV)',
  `var z = [
    {
      id: \`mm_scanner\`,
      name: \`Digitaler Polizeifunk-Scanner „BOS-Pro“\`,
      emoji: \`📡\`,
      price: 490,
      lovePoints: 0,
      desc: \`Warnt frühzeitig vor Streifenkontrollen auf der Straße und gibt dir mehr Zeit bei Alarmanlagen!\`,
      grantsPoliceScanner: !0,
    },
    {
      id: \`mm_headphones\`,
      name: \`Noise-Cancelling-Kopfhörer „Silence Deluxe“\`,
      emoji: \`🎧\`,
      price: 340,
      lovePoints: 290,
      desc: \`Perfekt zum konzentrierten Lernen, Zeichnen oder Ausblenden von Baustellenlärm (+290 ❤️ daheim)!\`,
    },
    {
      id: \`mm_espresso\`,
      name: \`Italienische Siebträger-Espressomaschine\`,
      emoji: \`☕\`,
      price: 690,
      lovePoints: 610,
      desc: \`Chromblitzender Wachmacher für jeden Morgen in Sendling (+610 ❤️ bei Übergabe daheim)!\`,
    },
    {
      id: \`mm_console\`,
      name: \`Retro- & Koop-Spielekonsole inkl. 2 Pads\`,
      emoji: \`🎮\`,
      price: 560,
      lovePoints: 490,
      desc: \`Für lange Couch-Duelle zu zweit bis tief in die Nacht (+490 ❤️ daheim)!\`,
    },
    {
      id: \`mm_oled\`,
      name: \`65"-OLED-Heimkino & Soundbar-Paket\`,
      emoji: \`📺\`,
      price: 1650,
      lovePoints: 1520,
      desc: \`Legal an der Kasse bezahlt statt geschleppt – gigantischer Liebesbeweis (+1.520 ❤️ daheim)!\`,
    },
  ],`,
  `var z = [
    {
      id: \`mm_headphones\`,
      name: \`Noise-Cancelling-Kopfhörer „Silence Deluxe“\`,
      emoji: \`🎧\`,
      price: 340,
      lovePoints: 290,
      desc: \`Perfekt zum konzentrierten Lernen, Zeichnen oder Ausblenden von Baustellenlärm!\`,
    },
    {
      id: \`mm_espresso\`,
      name: \`Italienische Siebträger-Espressomaschine\`,
      emoji: \`☕\`,
      price: 690,
      lovePoints: 610,
      desc: \`Chromblitzender Wachmacher für jeden Morgen in der Almbachstraße 14!\`,
    },
    {
      id: \`mm_console\`,
      name: \`Retro- & Koop-Spielekonsole inkl. 2 Pads\`,
      emoji: \`🎮\`,
      price: 560,
      lovePoints: 490,
      desc: \`Für lange Couch-Duelle zu zweit bis tief in die Nacht!\`,
    },
    {
      id: \`mm_oled\`,
      name: \`75 Zoll TV\`,
      emoji: \`📺\`,
      price: 1650,
      lovePoints: 1520,
      desc: \`Gigantisches 75-Zoll-Heimkino legal an der Kasse bezahlt statt geschleppt!\`,
    },
  ],`
);

replaceOnce(
  'v4.0 Wave 4 MediaMarkt shop submenu clean text without scanner or parens',
  `          id: \`submenu_mm_shop\`,
          title: \`🛍️ Ehrlich an der Kasse einkaufen (mit Bon!)\`,
          desc: \`Polizeifunk-Scanner, Siebträger & Technik-Geschenke ganz ohne Sirenen!\`,
          tag: \`KASSE ▸\`,
          badges: [
            { text: \`📡 Scanner & Geschenke\`, tone: \`emerald\` },
            { text: \`0 ⭐ Risiko\`, tone: \`ocean\` },
          ],`,
  `          id: \`submenu_mm_shop\`,
          title: \`🛍️ Ehrlich an der Kasse einkaufen\`,
          desc: \`75 Zoll TV, Siebträger & Technik-Geschenke ganz ohne Sirenen!\`,
          tag: \`KASSE ▸\`,
          badges: [
            { text: \`📺 Technik & Geschenke\`, tone: \`emerald\` },
            { text: \`0 ⭐ Risiko\`, tone: \`ocean\` },
          ],`
);

replaceOnce(
  'v4.0 Wave 4 Geklauter Rollstuhl baseLovePoints 880 in Hu',
  `      i.inventory.push({
        id: \`geklauter_rollstuhl\`,
        name: \`Geklauter Rollstuhl\`,
        emoji: \`🦽\`,
        baseLovePoints: 460,
        multiplier: 1,
        isHot: !0,
        storyNote: \`Aus dem Pokécenter geschmuggelt — für wilde Wettrennen durch die Almbachstraße!\`,
      });
      i.wantedLevel = Math.min(5, (i.wantedLevel || 0) + 1);
      du(e, \`🦽 \${i.name} lässt im Pokécenter einen blitzenden Chrom-Rollstuhl mitgehen!\`);
      return {
        speaker: i.name,
        portrait: i.portrait,
        headline: \`🦽 GEKLAUTER ROLLSTUHL ERBEUTET! (Geschenk +460 ❤️)\`,
        text: \`Liegt ab sofort im Kofferraum — bring ihn deinem Schatz in der Almbachstraße 14 vorbei (+1 ⭐)!\`,
      };`,
  `      i.inventory.push({
        id: \`geklauter_rollstuhl\`,
        name: \`Geklauter Rollstuhl\`,
        emoji: \`🦽\`,
        baseLovePoints: 880,
        multiplier: 1,
        isHot: !0,
        storyNote: \`Aus dem Pokécenter geschmuggelt — für wilde Wettrennen durch die Almbachstraße!\`,
      });
      i.wantedLevel = Math.min(5, (i.wantedLevel || 0) + 1);
      du(e, \`🦽 \${i.name} lässt im Pokécenter einen blitzenden Chrom-Rollstuhl mitgehen!\`);
      return {
        speaker: i.name,
        portrait: i.portrait,
        headline: \`🦽 GEKLAUTER ROLLSTUHL ERBEUTET! (+880 ❤️ Geschenk)\`,
        text: \`Liegt ab sofort im Kofferraum — überreiche ihn deinem Schatz in der Almbachstraße 14!\`,
      };`
);

// ---------------------------------------------------------------------------
// Caribbean Schmuggelfahrt & Vehicle Collision Damage in zi (gta_topdown)
// ---------------------------------------------------------------------------
replaceOnce(
  'v4.0 Wave 4 Ii.smuggler_run Caribbean landscape theme & clean title Schmuggelfahrt',
  `    smuggler_run: {
      title: \`⚓ GTA-HAFEN-RUN: Heiße Kai-Lieferung!\`,
      subtitle: \`Zollstreifen, Container-Gassen, Hafenbecken & Turbo-Rampen am Kai!\`,
      icon: \`🚤\`,
      accent: \`#38bdf8\`,
      worldBg: \`#0369a1\`,
      sidewalkFill: \`#c4cdd6\`,
      roadFill: \`#465160\`,
      laneColor: \`rgba(248, 250, 252, 0.78)\`,
      slickColor: \`rgba(14, 116, 144, 0.72)\`,
      slickLabel: \`Algen-Nässe\`,
      checkpointNames: [\`Container-Depot\`, \`Schmuggel-Kiste\`, \`Übergabe-Pier\`],
      checkpointIcons: [\`📦\`, \`💎\`, \`⚓\`],
      goalDesc: \`Steuere dein Gefährt mit Vollgas durch das Hafenviertel: Sammle die Ladung an <strong>Punkt 1 & 2</strong> ein und erreiche rechtzeitig den <strong>Übergabe-Pier (Ziel)</strong>!\`,
      riskDesc: \`Zollstreifen und Hafenfahrzeuge rammen deinen Rumpf – nutze die blauen ⚡ TURBO-Felder auf den Geraden!\`,
    },`,
  `    smuggler_run: {
      title: \`🏝️ Schmuggelfahrt\`,
      subtitle: \`Türkise Karibik-Lagune, Palmeninseln, Küstenwache & Fahrzeugschaden!\`,
      icon: \`🏝️\`,
      accent: \`#06b6d4\`,
      worldBg: \`#0891b2\`,
      sidewalkFill: \`#fde047\`,
      roadFill: \`#d97706\`,
      laneColor: \`rgba(254, 249, 195, 0.85)\`,
      slickColor: \`rgba(14, 116, 144, 0.72)\`,
      slickLabel: \`Seegras-Pfütze\`,
      checkpointNames: [\`Korallen-Bucht\`, \`Rum-Pier\`, \`Tiki-Lagune\`],
      checkpointIcons: [\`🏝️\`, \`🍹\`, \`⚓\`],
      goalDesc: \`Steuere dein Fahrzeug über die sonnigen <strong>Karibik-Inselbrücken</strong> von der <strong>Korallen-Bucht ➔ Rum-Pier ➔ Tiki-Lagune</strong>! Jeder Crash senkt deinen Fahrzeugzustand und deinen Schmuggelgewinn (max. 500 € + Faktor)!\`,
      riskDesc: \`Kollisionen verursachen echten Fahrzeugschaden — bessere Autos stecken mehr Treffer weg!\`,
    },`
);

replaceOnce(
  'v4.0 Wave 4 zi Caribbean block labels',
  `C = [\`PIER 4\`, \`ZOLL-AMT\`, \`CONTAINER\`, \`KAI-LAGER\`],`,
  `C = [\`TIKI-BAR\`, \`RUM-DOCK\`, \`PALM-KAI\`, \`LAGUNE\`],`
);

replaceOnce(
  'v4.0 Wave 4 zi ce pass damagePct & expose __PLF_GTA_STATE__',
  `      showCenteredResultOverlay(_gtaStage, {
        won: !!wonFlag,
        stampText: wonFlag ? \`ZIEL ERREICHT!\` : \`ABBRUCH\`,
        summaryHtml: \`<div style="font-size:14px;color:#e2e8f0;">\${wonFlag ? \`Alle 3 Etappen sauber gemeistert!\` : reason}</div>\`,
        exitBtnId: \`gta-exit-btn\`,
        onExit: () => { if (!j) r({ won: wonFlag, performanceRatio: Number(ratio.toFixed(2)), reasonIfFailed: wonFlag ? void 0 : reason }); },
      });`,
  `      let _dmgPct = Number(((100 - Math.max(0, C)) / 100).toFixed(2));
      showCenteredResultOverlay(_gtaStage, {
        won: !!wonFlag,
        stampText: wonFlag ? \`ZIEL ERREICHT!\` : \`TOTALSCHADEN\`,
        summaryHtml: \`<div style="font-size:14px;color:#e2e8f0;">\${wonFlag ? \`Alle 3 Etappen gemeistert · Fahrzeugzustand: \${Math.max(0, Math.round(C))} %!\` : reason}</div>\`,
        exitBtnId: \`gta-exit-btn\`,
        onExit: () => { if (!j) r({ won: wonFlag, damagePct: _dmgPct, hullLeft: Math.max(0, Math.round(C)), performanceRatio: Number(ratio.toFixed(2)), reasonIfFailed: wonFlag ? void 0 : reason }); },
      });`
);

replaceOnce(
  'v4.0 Wave 4 zi vehicle armor scaled collision damage',
  `            Math.hypot(e.x - p, e.y - h) < 30 &&
              M <= 0 &&
              ((M = 0.75),
              (C = Math.max(0, C - 24)),
              (g = (p - e.x) * 5),
              (_ = (h - e.y) * 5),
              F.bump(),
              (P = e.isPolice
                ? \`🚔 Streifenwagen touchiert! (-24 % Zustand)\`
                : \`💥 Blechschaden im Querverkehr! (-24 % Zustand)\`),
              (re.textContent = P),
              C <= 0 && ce(!1, \`Totalschaden im Straßenverkehr!\`)));`,
  `            Math.hypot(e.x - p, e.y - h) < 30 &&
              M <= 0 &&
              (() => {
                let _hit = computeCollisionDamageAmount(26, o);
                M = 0.75;
                C = Math.max(0, C - _hit);
                g = (p - e.x) * 5;
                _ = (h - e.y) * 5;
                F.bump();
                P = e.isPolice
                  ? \`🚔 Küstenwache/Streife gerammt! (-\${_hit} % Fahrzeugzustand)\`
                  : \`💥 Crash! (-\${_hit} % Fahrzeugzustand)\`;
                re.textContent = P;
                C <= 0 && ce(!1, \`Totalschaden nach Crash (0 % Fahrzeugzustand)!\`);
              })());`
);

replaceOnce(
  'v4.0 Wave 4 zi render Caribbean palm islands & coral lagoons for smuggler_run',
  `      for (let t of T) {
        if (t.x + t.w < m - 60 || t.x > m + 760 + 60 || t.y + t.h < v - 60 || t.y > v + 430 + 60) continue;`,
  `      for (let t of T) {
        if (t.x + t.w < m - 60 || t.x > m + 760 + 60 || t.y + t.h < v - 60 || t.y > v + 430 + 60) continue;
        if (n === \`smuggler_run\`) {
          drawCaribbeanSmugglerBlock(K, t, e);
          continue;
        }`
);

replaceOnce(
  'v4.0 Wave 4 zi drawVehicleDamageOverlayBar & __PLF_GTA_STATE__',
  `      let b = y[Math.min(w, y.length - 1)];
      if (b && !I) {`,
  `      drawVehicleDamageOverlayBar(K, C);
      window.__PLF_GTA_STATE__ = () => ({
        scenario: n,
        title: i.title,
        hull: C,
        damagePct: Number(((100 - Math.max(0, C)) / 100).toFixed(2)),
        checkpoint: w,
        timeLeft: E,
        finished: I,
        readyWaiting: Boolean(_gtaReady?.isWaiting?.()),
        hasExitBtn: Boolean(document.querySelector('#gta-exit-btn')),
        simulateCrash: (amt = 25) => { C = Math.max(10, C - amt); te.textContent = \`🛡️ Zustand: \${Math.max(0, C)} %\`; },
        forceWin: () => { w = y.length; ce(!0); },
      });
      let b = y[Math.min(w, y.length - 1)];
      if (b && !I) {`
);

// ---------------------------------------------------------------------------
// 8 New Pop-Art Wimmelbilder („Wo ist Tobi / Anni / Soso?“) in Wi & qi
// ---------------------------------------------------------------------------
replaceOnce(
  'v4.0 Wave 4 Wi 8 new Pop-Art Wimmelbilder wrapper',
  `function Wi(e) {
  switch (e) {`,
  `function Wi(e) {
  return resolveWave4WimmelConfig(e, Ni, _legacyWi);
}
function _legacyWi(e) {
  switch (e) {`
);

replaceOnce(
  'v4.0 Wave 4 qi Wimmelbild test state hook & synchronous offscreen canvas draw',
  `    ((S.width = Math.round(768 * w)), (S.height = Math.round(432 * w)), C.setTransform(w, 0, 0, w, 0, 0));`,
  `    ((S.width = Math.round(768 * w)), (S.height = Math.round(432 * w)), C.setTransform(w, 0, 0, w, 0, 0));
    const _w4DirectCv = getWave4WimmelCanvas(i.imageKey);
    window.__PLF_WIMMEL_STATE__ = () => ({
      imageKey: i.imageKey,
      title: i.title,
      imageLoaded: Boolean(_w4DirectCv || (o.complete && o.naturalWidth > 0)),
      targets: n.map((t) => ({ name: t.name, found: t.found, x: t.foundX, y: t.foundY })),
      foundCount: n.filter((t) => t.found).length,
      findNextTarget: () => {
        const nxt = n.find((t) => !t.found);
        if (nxt) L(nxt.foundX, nxt.foundY);
        return n.filter((t) => t.found).length;
      },
    });`
);

replaceOnce(
  'v4.0 Wave 4 qi H() synchronous offscreen canvas draw & Gi thumbnail support',
  `    function k() {
      for (let e of n) e.thumbUrl ||= Gi(o, e.nx, e.ny, e.r);
      A();
    }`,
  `    function k() {
      const _src = _w4DirectCv || o;
      for (let e of n) e.thumbUrl ||= Gi(_src, e.nx, e.ny, e.r);
      A();
    }
    if (_w4DirectCv) { for (let e of n) e.thumbUrl ||= Gi(_w4DirectCv, e.nx, e.ny, e.r); }`
);

replaceOnce(
  'v4.0 Wave 4 qi H() draw _w4DirectCv immediately without async decode lag',
  `    function H(e, t) {
      o.complete && o.naturalWidth > 0
        ? C.drawImage(o, 0, 0, 768, 432)`,
  `    function H(e, t) {
      (_w4DirectCv || (o.complete && o.naturalWidth > 0))
        ? C.drawImage(_w4DirectCv || o, 0, 0, 768, 432)`
);

replaceOnce(
  'v4.0 Wave 4 qi paint initial frame synchronously on mount',
  `    return (
      (_ = requestAnimationFrame(G)),`,
  `    G(performance.now());
    return (
      (_ = requestAnimationFrame(G)),`
);

// ---------------------------------------------------------------------------
// Hunding (Monikas Kühlschrank, Oma Theas Fotoalbum, Patrick Mario Parcours)
// & Airbnb Glockenbach (Gefühlsknoten entwirren) in Ru / Hu / Mf
// ---------------------------------------------------------------------------
replaceOnce(
  'v4.0 Wave 4 hunding menu add Monikas Kühlschrank, Oma Theas Fotoalbum & Patrick Parcours',
  `          id: \`quest_oma_thea\`,
          activityId: \`quest_oma_thea\`,
          title: \`🍊 FAMILIEN-MISSION: Oma Theas Fotoalbum & Grapefruit-Saft\`,
          desc: \`Herzens-Erinnerungen sortieren – bringt 3 Runden lang +4 Extra-Schritte!\`,
          tag: \`-12 En. · 🎮 OMA THEA\`,
          badges: [
            { text: \`⚡ -12 En.\`, tone: \`neutral\` },
            { text: \`❤️ +260\`, tone: \`emerald\` },
            { text: \`🍊 +4 Schritte (3 Rd.)\`, tone: \`amber\` },
          ],
          cutsceneOneLiner: \`„Trink erst ein Glas frischen Grapefruitsaft, Schatz – und schau mal, wer auf dem Foto lacht!“\`,
          disabled: false && r.energy < 12,
          customChallenge: { type: \`friend_quest\`, questId: \`oma_thea_memory\` },
        },`,
  `          id: \`monika_fridge_raid\`,
          activityId: \`monika_fridge_raid\`,
          title: \`🧀 Monikas Kühlschrank plündern\`,
          desc: \`Klassische Pac-Man-Jagd durch Kühlschrankfächer & Flaschenhalter — der Pudding-Löffel verjagt Monikas Schutzgeister!\`,
          tag: \`🎮 PAC-MAN\`,
          badges: [
            { text: \`🧠 +4 Hirn\`, tone: \`ocean\` },
            { text: \`👟 +6 Schritte\`, tone: \`amber\` },
            { text: \`❤️ +180\`, tone: \`emerald\` },
          ],
          cutsceneOneLiner: \`„Psst, Monika gießt gerade Blumen — ab an Käsewürfel, Trauben und Pudding!“\`,
          customChallenge: { type: \`monikas_fridge_pacman\` },
        },
        {
          id: \`quest_oma_thea\`,
          activityId: \`quest_oma_thea\`,
          title: \`🍊 Oma Theas Fotoalbum\`,
          desc: \`Setze echte Pop-Art-Erinnerungsfotos im 4×3-Fotoalbum zusammen — alle 30 Bilder rotieren!\`,
          tag: \`🎮 FOTOPUZZLE\`,
          badges: [
            { text: \`❤️ +220\`, tone: \`emerald\` },
            { text: \`👟 +4 Schritte\`, tone: \`amber\` },
          ],
          cutsceneOneLiner: \`„Schau mal ins dicke Album, mein Schatz — hilfst du mir beim Zusammensetzen?“\`,
          customChallenge: { type: \`oma_thea_fotoalbum\` },
        },`
);

replaceOnce(
  'v4.0 Wave 4 hunding quest_patrick_wingman route to patrick_mario_parcours',
  `customChallenge: { type: \`friend_quest\`, questId: \`patrick_wingman\` },`,
  `customChallenge: { type: \`patrick_mario_parcours\` },`
);

replaceOnce(
  'v4.0 Wave 4 airbnb_glockenbach add Gefühlsknoten entwirren',
  `      else if (n.id === \`airbnb_glockenbach\`) {
        let e = Math.round(95 * l);
        u.push({
          id: \`glockenbach_rooftop_date\`,`,
  `      else if (n.id === \`airbnb_glockenbach\`) {
        let e = Math.round(95 * l);
        u.push({
          id: \`glockenbach_gefuehlsknoten\`,
          activityId: \`glockenbach_gefuehlsknoten\`,
          title: \`🧊 Gefühlsknoten entwirren\`,
          desc: \`Tausche die Gefühlsknoten auf dem 4×3-Raster rund um den Eisberg, bis keine Verbindung mehr überkreuzt!\`,
          tag: \`🎮 EISBERG-PUZZLE\`,
          badges: [
            { text: \`✨ +4 Charme\`, tone: \`ocean\` },
            { text: \`🧠 +4 Hirn\`, tone: \`amber\` },
            { text: \`❤️ +200\`, tone: \`emerald\` },
          ],
          cutsceneOneLiner: \`„Atmet tief durch — wir sortieren Nähe, Freiheit und Vertrauen rund um den Eisberg!“\`,
          customChallenge: { type: \`gefuehlsknoten_iceberg\` },
        });
        u.push({
          id: \`glockenbach_rooftop_date\`,`
);

replaceOnce(
  'v4.0 Wave 4 _renameMap clean Wasserleitung & Blüten-Druckerei titles',
  `    pipe_dream_christiane: '🔧 Wasserleitung',
    quest_oma_thea: '🍊 Oma Theas Fotoalbum',
    quest_patrick_wingman: r.gangMembers.includes('patrick') ? '🚜 Patricks Traktor-Parcours' : '🚜 Patrick ins Team holen',
    quest_jakl_gleis44: '🎛️ Jakls Gleis-44-Turntable-Drop',
    turf_fight_strand: '⚔️ Bandenkampf anzetteln',
    turf_fight_bucht: '⚔️ Bandenkampf anzetteln',
    turf_fight_hafen: '⚔️ Bandenkampf anzetteln',
    smuggle_lagoon: '🏎️ Schmuggelfahrt',
    airport_pickpocket: '👜 Taschendiebstahl',
    bier_taschendieb: '👜 Taschendiebstahl',
    cafe_pickpocket: '👜 Taschendiebstahl',
    doodle_jump_rooftop: '🪜 Balkon-Kletter-Sprint',
    pfand_counterfeit_press: '💵 Blüten-Druckerei im Hinterzimmer',`,
  `    pipe_dream_christiane: '🔧 Wasserleitung',
    pipe_dream_monika: '🔧 Wasserleitung',
    quest_oma_thea: '🍊 Oma Theas Fotoalbum',
    quest_patrick_wingman: r.gangMembers.includes('patrick') ? '🚜 Patricks Traktor-Parcours' : '🚜 Patrick ins Team holen',
    quest_jakl_gleis44: '🎛️ Jakls Gleis-44-Turntable-Drop',
    turf_fight_strand: '⚔️ Bandenkampf anzetteln',
    turf_fight_bucht: '⚔️ Bandenkampf anzetteln',
    turf_fight_hafen: '⚔️ Bandenkampf anzetteln',
    smuggle_lagoon: '🏝️ Schmuggelfahrt',
    airport_pickpocket: '👜 Taschendiebstahl',
    bier_taschendieb: '👜 Taschendiebstahl',
    cafe_pickpocket: '👜 Taschendiebstahl',
    doodle_jump_rooftop: '🪜 Balkon-Kletter-Sprint',
    pfand_counterfeit_press: '💵 Blüten-Druckerei',`
);

replaceOnce(
  'v4.0 Wave 4 Hu thiel_graffiti minigame win/loss outcome',
  `    case \`thiel_graffiti\`: {
      let _cost = Math.round(60 * o);
      bu(i, _cost);
      i.stats.charme = Math.min(100, i.stats.charme + 6);
      let _lv = hu(e, i, 110);
      return (
        F.loveFanfare(),
        du(e, \`🎨 \${i.name} sprüht ein Container-Kunstwerk beim Bahnwärter Thiel (+6 Charme, +\${_lv} ❤️)!\`),
        {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`🎨 Container-Wand verschönert! (+6 Charme & +\${_lv} ❤️)\`,
          text: \`Dein leuchtendes Neo-Retro-Graffiti ist jetzt der Blickfang am Viehhof!\`,
          instantToast: !0,
          toastBadges: [\`✨ +6 Charme\`, \`❤️ +\${_lv}\`, \`-\${_cost} €\`],
        }
      );
    }`,
  `    case \`thiel_graffiti\`: {
      let _cost = Math.round(60 * o);
      bu(i, _cost);
      if (!r) {
        i.stats.charme = Math.min(100, i.stats.charme + 2);
        return {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`🎨 Spraydose zu früh leer (+2 Charme)\`,
          text: \`Schüttle zwischendurch mit [R] für vollen Sprühdruck auf allen 3 Schablonen!\`,
        };
      }
      i.stats.charme = Math.min(100, i.stats.charme + 6);
      let _lv = hu(e, i, 110);
      return (
        F.loveFanfare(),
        du(e, \`🎨 \${i.name} sprüht ein Container-Kunstwerk beim Bahnwärter Thiel (+6 Charme, +\${_lv} ❤️)!\`),
        {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`🎨 CONTAINER-KUNSTWERK VOLLENDET! (+6 Charme & +\${_lv} ❤️)\`,
          text: \`Dein dreischichtiges Pop-Art-Mural ist jetzt der neue Blickfang am Bahnwärter Thiel!\`,
        }
      );
    }`
);

replaceOnce(
  'v4.0 Wave 4 Hu monika_fridge_raid, glockenbach_gefuehlsknoten & quest_oma_thea +220 love / +4 steps',
  `    case \`quest_oma_thea\`:
      if (!r)
        return {
          speaker: \`Oma Thea\`,
          portrait: \`omaThea\`,
          headline: \`🍊 Fast fertig gepuzzelt & liebe Umarmung!\`,
          text: \`Oma Thea zwinkert: „In Ruhe zusammensetzen, mein Schatz – probier’s gern nochmal!“\`,
        };
      {
        let e = (i.completedSpecialQuests ??= []);
        e.includes(\`oma_thea_memory\`) || e.push(\`oma_thea_memory\`);
      }
      return (
        healPlayer(i, 35),
        (i.grapefruitBuffTurns = 3),
        (i.stepsLeft += 4),
        {
          speaker: \`Oma Thea\`,
          portrait: \`omaThea\`,
          headline: \`🍊💛 OMA THEAS FOTOALBUM KOMPLETT! (+\${hu(e, i, 260)} ❤️, +35 HP & +4 Schritte für 3 Rd.!)\`,
          text: \`Wunderschöne Erinnerungen zusammengesetzt – pure Herzenswärme Am Brunnenweg 2!\`,
        }
      );`,
  `    case \`monika_fridge_raid\`: {
      if (!r) {
        i.stats.hirn = Math.min(100, (i.stats.hirn || 0) + 1);
        return {
          speaker: \`Monika\`,
          portrait: \`monika\`,
          headline: \`🥗 Beim Naschen am Kühlschrank erwischt (+1 Hirn)!\`,
          text: \`Monika drückt dir eine Schüssel Rohkost in die Hand — schnapp dir nächstes Mal zuerst den Pudding-Löffel!\`,
        };
      }
      i.stats.hirn = Math.min(100, (i.stats.hirn || 0) + 4);
      i.stepsLeft = Number(((i.stepsLeft || 0) + 6).toFixed(1));
      let _lv = hu(e, i, 180);
      return {
        speaker: \`Monika\`,
        portrait: \`monika\`,
        headline: \`🧀🍮 MONIKAS KÜHLSCHRANK GEPLÜNDERT! (+4 Hirn, +6 Schritte & +\${_lv} ❤️)\`,
        text: \`Käsewürfel, Weintrauben, Schokoriegel und Pudding restlos verputzt — voller Tatendrang für die Rückfahrt!\`,
      };
    }
    case \`glockenbach_gefuehlsknoten\`: {
      if (!r) {
        i.stats.hirn = Math.min(100, (i.stats.hirn || 0) + 2);
        return {
          speaker: a.name,
          portrait: a.portrait,
          headline: \`🧊 Schon viel klarer am Eisberg (+2 Hirn)!\`,
          text: \`Nutze die 3 freien Slots rund um den Eisberg, um überkreuzte Linien Schritt für Schritt aufzulösen!\`,
        };
      }
      i.stats.charme = Math.min(100, (i.stats.charme || 0) + 4);
      i.stats.hirn = Math.min(100, (i.stats.hirn || 0) + 4);
      let _lv = hu(e, i, 200);
      return {
        speaker: a.name,
        portrait: a.portrait,
        headline: \`🧊✨ GEFÜHLSKNOTEN KOMPLETT ENTWIRRT! (+4 Charme, +4 Hirn & +\${_lv} ❤️)\`,
        text: \`Null Kreuzungen rund um den Eisberg — Nähe, Freiheit und Vertrauen schwingen im Einklang!\`,
      };
    }
    case \`quest_oma_thea\`:
      if (!r)
        return {
          speaker: \`Oma Thea\`,
          portrait: \`omaThea\`,
          headline: \`📸 Fast fertig gepuzzelt & liebe Umarmung!\`,
          text: \`Oma Thea zwinkert: „Mit [V] kannst du jederzeit kurz aufs fertige Bild spicken, mein Schatz!“\`,
        };
      {
        let e = (i.completedSpecialQuests ??= []);
        e.includes(\`oma_thea_memory\`) || e.push(\`oma_thea_memory\`);
      }
      return (
        healPlayer(i, 35),
        (i.grapefruitBuffTurns = 3),
        (i.stepsLeft = Number(((i.stepsLeft || 0) + 4).toFixed(1))),
        {
          speaker: \`Oma Thea\`,
          portrait: \`omaThea\`,
          headline: \`📸💛 OMA THEAS FOTOALBUM KOMPLETT! (+\${hu(e, i, 220)} ❤️ & +4 Schritte!)\`,
          text: \`Wunderschöne Pop-Art-Erinnerung zusammengesetzt — pure Herzenswärme Am Brunnenweg 2!\`,
        }
      );`
);

// ---------------------------------------------------------------------------
// Taschendiebstahl Rare Pokéball Awards & Mf Minigame Dispatchers
// ---------------------------------------------------------------------------
replaceOnce(
  'v4.0 Wave 4 Df U-Bahn Taschendiebstahl award rare Pokéball & clean title',
  `      if (n.gotBonusDirt) {
        let e = Kl(t);
        i = \`\\n📂 Bonus-Akte aus der Manteltasche: „\${e.title}“ (Zielperson: \${e.targetNpcName ?? \`Geheim\`})!\`;
      }
      (du($, \`👜 \${t.name} erbeutet \${r} € 🔥 in der U-Bahn \${e}!\`),
        gu($),
        vf(),
        Ff({
          speaker: t.name,
          portrait: t.portrait,
          headline: \`👜 U-Bahn-Taschendieb geglückt: +\${r} € Heißes Geld (1,95×)!\`,`,
  `      if (n.gotBonusDirt) {
        let e = Kl(t);
        i = \`\\n📂 Beweismaterial aus der Manteltasche: „\${e.title}“ (Zielperson: \${e.targetNpcName ?? \`Geheim\`})!\`;
      }
      if (n.gotPokeball) {
        let bRes = awardRarePokeballToPlayer(t, n.gotPokeball, F, (m) => du($, m));
        if (bRes) i += \`\\n\${bRes.label} in der Innentasche entdeckt (Bestand: \${bRes.totalNow}×)!\`;
      }
      (du($, \`👜 \${t.name} erbeutet \${r} € 🔥 beim Taschendiebstahl in der U-Bahn \${e}!\`),
        gu($),
        vf(),
        Ff({
          speaker: t.name,
          portrait: t.portrait,
          headline: \`👜 Taschendiebstahl geglückt: +\${r} € Heißes Geld (1,95×)!\`,`
);

replaceOnce(
  'v4.0 Wave 4 Mf pickpocket award rare Pokéball & Geheimakte',
  `          if ((e > 0 && mu(r, e, 1.95), n.gotBonusDirt)) {
            let e = Kl(r);
            i.text += \`\\n📂 Bonus-Akte aus der Seitentasche: „\${e.title}“ (Zielperson: \${e.targetNpcName ?? \`Geheim\`})!\`;
          }
        } else i.busted && n.reasonIfCaught && (i.busted.reason = n.reasonIfCaught);`,
  `          if ((e > 0 && mu(r, e, 1.95), n.gotBonusDirt)) {
            let e = Kl(r);
            i.text += \`\\n📂 Beweismaterial aus der Seitentasche: „\${e.title}“ (Zielperson: \${e.targetNpcName ?? \`Geheim\`})!\`;
          }
          if (n.gotPokeball) {
            let bRes = awardRarePokeballToPlayer(r, n.gotPokeball, F, (m) => du($, m));
            if (bRes) i.text += \`\\n✨ Seltener Fund in der Tasche: +1 \${bRes.label}!\`;
          }
        } else i.busted && n.reasonIfCaught && (i.busted.reason = n.reasonIfCaught);`
);

replaceOnce(
  'v4.0 Wave 4 Mf counterfeit_press -> launchBluetenDruckerei',
  `    case \`counterfeit_press\`:
      Bd = Wc(
        o,
        {
          playerName: r.name,
          playerId: r.id,
          variant: n.mode ?? \`launder\`,
          difficulty: r.bribedBuildings.includes(e.id) ? 1 : 2,
        },
        (e) => {
          s(e.won, e.summary);
        }
      );
      break;`,
  `    case \`counterfeit_press\`:
      Bd = launchBluetenDruckerei(
        o,
        {
          player: r,
          playerName: r.name,
          playerId: r.id,
          variant: n.mode ?? \`print\`,
          difficulty: r.bribedBuildings.includes(e?.id) ? 1 : 2,
        },
        { sound: F, portraits: k },
        (res) => {
          s(Boolean(res?.won), res?.summary);
        }
      );
      break;`
);

replaceOnce(
  'v4.0 Wave 4 Mf pipe_dream & doodle_jump_rooftop rare Pokéball + Wave 4 new minigame cases',
  `    case \`pipe_dream\`:
      Bd = launchPipeDream(o, { host: n.host || 'christiane', difficulty: r.stats.hirn >= 75 ? 1 : 2 }, { showBriefing: We, portraits: k, sound: F }, (res) => { s(res.won, res.summary); });
      break;
    case \`dstroy_arena\`:
      Bd = launchDstroyArena(o, { twoPlayer: n.twoPlayer && $.mode === '2p' }, { showBriefing: We, sound: F }, (res) => { s(res.won, res.summary); });
      break;
    case \`doodle_jump_rooftop\`:
      Bd = launchDoodleJumpRooftop(o, { playerId: r.id }, { showBriefing: We, sound: F }, (res) => { s(res.won, res.summary); });
      break;`,
  `    case \`pipe_dream\`:
      Bd = launchPipeDream(o, { host: n.host || 'christiane', difficulty: r.stats.hirn >= 75 ? 1 : 2 }, { showBriefing: We, portraits: k, sound: F }, (res) => {
        if (res?.won && res?.gotPokeball) awardRarePokeballToPlayer(r, res.gotPokeball, F, (m) => du($, m));
        s(Boolean(res?.won), res?.summary);
      });
      break;
    case \`dstroy_arena\`:
      Bd = launchDstroyArena(o, { twoPlayer: n.twoPlayer && $.mode === '2p' }, { showBriefing: We, sound: F }, (res) => { s(res.won, res.summary); });
      break;
    case \`doodle_jump_rooftop\`:
      Bd = launchDoodleJumpRooftop(o, { playerId: r.id }, { showBriefing: We, sound: F }, (res) => {
        if (res?.won && res?.gotPokeball) awardRarePokeballToPlayer(r, res.gotPokeball, F, (m) => du($, m));
        s(Boolean(res?.won), res?.summary);
      });
      break;
    case \`monikas_fridge_pacman\`:
      Bd = launchMonikasFridgePacMan(o, r, { sound: F, portraits: k }, (res) => {
        s(Boolean(res?.won), res?.summary);
      });
      break;
    case \`oma_thea_fotoalbum\`:
      Bd = launchOmaTheaFotoalbum(o, r, { sound: F, portraits: k }, (res) => {
        s(Boolean(res?.won), res?.summary);
      });
      break;
    case \`patrick_mario_parcours\`:
      Bd = launchPatrickMarioParcours(o, r, { sound: F, portraits: k }, (res) => {
        s(Boolean(res?.won), res?.summary);
      });
      break;
    case \`gefuehlsknoten_iceberg\`:
      Bd = launchGefuehlsknotenMini(o, r, { sound: F, portraits: k }, (res) => {
        s(Boolean(res?.won), res?.summary);
      });
      break;
    case \`container_kunstwerk\`:
      Bd = launchContainerKunstwerkMini(o, r, { sound: F, portraits: k }, (res) => {
        s(Boolean(res?.won), res?.summary);
      });
      break;
    case \`sonebite_choreo\`:
      Bd = launchChoreografieMini(o, r, { sound: F, portraits: k }, (res) => {
        s(Boolean(res?.won), res?.summary);
      });
      break;`
);

replaceOnce(
  'v4.0 Wave 4 __PLF_API__ test launchers & Gifts 2.0 inspector',
  `  getHouseCooldownForTest: (houseId, monthOverride = null) => {
    if (!$) return 0;
    const p = fu($);
    return getHouseCooldownLeft({ houseId }, p, monthOverride ?? ($.roundMonth || $.month || 1));
  },
};`,
  `  getHouseCooldownForTest: (houseId, monthOverride = null) => {
    if (!$) return 0;
    const p = fu($);
    return getHouseCooldownLeft({ houseId }, p, monthOverride ?? ($.roundMonth || $.month || 1));
  },
  getGiftsCatalogForTest: () => ({
    allGifts: I.map((g) => ({ id: g.id, name: g.name, price: g.price, baseLovePoints: g.baseLovePoints, hospitalHeistOnly: !!g.hospitalHeistOnly })),
    mediaMarkt: z.map((g) => ({ id: g.id, name: g.name, price: g.price, lovePoints: g.lovePoints })),
    wimmelVariations: WAVE4_WIMMEL_VARIATIONS.map((w) => ({ id: w.id, title: w.title })),
  }),
  launchBluetenDruckereiTest: (variant = 'print') => {
    rf(); const el = of(); const card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchBluetenDruckerei(card, { player: $ ? fu($) : null, variant, difficulty: 1 }, { sound: F, portraits: k }, (res) => { window.__PLF_LAST_BLUETEN__ = res; af(); });
    return true;
  },
  launchMonikasFridgeTest: () => {
    rf(); const el = of(); const card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchMonikasFridgePacMan(card, $ ? fu($) : null, { sound: F, portraits: k }, (res) => { window.__PLF_LAST_FRIDGE__ = res; af(); });
    return true;
  },
  launchOmaTheaFotoalbumTest: (photoIndex = null) => {
    rf(); const el = of(); const card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchOmaTheaFotoalbum(card, $ ? fu($) : null, { sound: F, portraits: k, photoIndex }, (res) => { window.__PLF_LAST_FOTOALBUM__ = res; af(); });
    return true;
  },
  launchPatrickParcoursTest: (courseIndex = null) => {
    rf(); const el = of(); const card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchPatrickMarioParcours(card, $ ? fu($) : null, { sound: F, portraits: k, courseIndex }, (res) => { window.__PLF_LAST_PATRICK__ = res; af(); });
    return true;
  },
  launchGefuehlsknotenTest: () => {
    rf(); const el = of(); const card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchGefuehlsknotenMini(card, $ ? fu($) : null, { sound: F, portraits: k }, (res) => { window.__PLF_LAST_GEFUEHLSKNOTEN__ = res; af(); });
    return true;
  },
  launchContainerKunstwerkTest: () => {
    rf(); const el = of(); const card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchContainerKunstwerkMini(card, $ ? fu($) : null, { sound: F, portraits: k }, (res) => { window.__PLF_LAST_GRAFFITI__ = res; af(); });
    return true;
  },
  launchChoreografieTest: () => {
    rf(); const el = of(); const card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchChoreografieMini(card, $ ? fu($) : null, { sound: F, portraits: k }, (res) => { window.__PLF_LAST_CHOREO__ = res; af(); });
    return true;
  },
  launchErotikCrosswordTest: () => {
    rf(); const el = of(); const card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = qo(card, { theme: 'erotik_hexenhaus', difficulty: 1, title: '💋 Erotik-Kreuzworträtsel' }, (res) => { window.__PLF_LAST_EROTIK_CW__ = res; af(); });
    return true;
  },
  launchWheelchairHeistTest: () => {
    rf(); const el = of(); const card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchWheelchairClinicHeist(card, $ ? fu($) : null, { sound: F, portraits: k }, (res) => { window.__PLF_LAST_WHEELCHAIR__ = res; af(); });
    return true;
  },
  launchKaribikSchmuggelTest: () => {
    if (!$) return false;
    rf(); const el = of(); const card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = zi(card, fu($), 'smuggler_run', (res) => { window.__PLF_LAST_SMUGGLE__ = res; af(); });
    return true;
  },
  launchWimmelbildTest: (scenario = 'wimmel_v4_festival_soso') => {
    if (!$) return false;
    rf(); const el = of(); const card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = qi(card, fu($), scenario, (res) => { window.__PLF_LAST_WIMMEL__ = res; af(); });
    return true;
  },
  awardShinyPokemonForTest: (pokeId = 'relaxo') => {
    if (!$) return null;
    return awardShinyPokemon(fu($), pokeId, 'IKEA-Test');
  },
  getPokemonEffectiveStatsForTest: (pokeId = 'relaxo') => {
    if (!$) return null;
    return getEffectivePokemonStats(fu($), pokeId);
  },
  settleEndbossForTest: (buildingId = 'helmut_huette', won = true, extra = {}) => {
    if (!$) return null;
    const pl = fu($);
    const b = ee.find((x) => x.id === buildingId) || { id: buildingId, npcName: 'Endboss', npcPortrait: 'helmut' };
    if (buildingId === 'helmut_huette') {
      pl._plfLastHelmutResult = { won, ...extra };
      return Hu($, b, 'helmut_tribute', won);
    }
    pl._plfLastWernerResult = { won, rageReached: won ? 100 : 48, combosTriggered: won ? 3 : 0, ...extra };
    return Hu($, b, 'werner_aluhut_boss', won);
  },
};`
);

// ---------------------------------------------------------------------------
// WAVE 5: Asymmetric Tobi & Anni Endboss Editions, +3.000 ❤️ & +7 All Stats Jackpot,
//         ✨ Shiny Pokémon (+25% Stats) & Unlimited Loss Retries
// ---------------------------------------------------------------------------
replaceOnce(
  'v4.0 Wave 5 helmut_tribute +3.000 Love & +7 All Stats + Shiny Pokémon Jackpot',
  `    case \`helmut_tribute\`: {
      let t = Yl(i);
      if (!t.unlocked)
        return {
          speaker: \`Careteria-Team\`,
          portrait: \`helmut\`,
          headline: \`🔒 ENDBOSS-SPERRE: Mind. 2 Fähigkeiten auf 80+ nötig!\`,
          text: \`Aktueller Stand: \${t.statusText}\\n\\nTrainiere erst an der TUM oder beim Coaching im Ayahuasca-Retreat, bevor du die 3-Akt-Sternennacht-Schlittenfahrt startest!\`,
        };
      if ((bu(i, 420, !1), (i.energy = Math.max(0, i.energy - 30)), !r))
        return (
          (i.lastPlayedActivityId = null),
          {
            speaker: \`Mausi\`,
            portrait: \`mausi\`,
            headline: \`🌟 Tiefschnee-Dreher im Winterwald (+\${hu(e, i, 240)} ❤️ Trostbonus)\`,
            text: \`Der Schlitten hing kurz in der Schneewehe – du kannst die Sternennacht-Fahrt für Helmut jederzeit nochmal starten!\`,
          }
        );
      let n = (i.completedSpecialQuests ??= []);
      n.includes(\`papa_helmut_endboss\`) || n.push(\`papa_helmut_endboss\`);
      let a = hu(e, i, 2500);
      return (
        F.loveFanfare(),
        du(
          e,
          \`🌟📖 ENDBOSS-TRIUMPH! \${i.name} überreicht „Geschichten von Helmut“ nach der Sternennacht-Schlittenfahrt (+\${a} ❤️)!\`
        ),
        {
          speaker: \`Mausi & Helmut (Erinnerungsbuch)\`,
          portrait: \`helmut\`,
          headline: \`🌟📖 „GESCHICHTEN VON PAPA HELMUT“ VOLLENDET! +\${a.toLocaleString(\`de-DE\`)} ❤️ JACKPOT!\`,
          text: \`Am knisternden Kaminfeuer der Berghütte hält Anni das goldene Erinnerungsbuch mit allen Kapiteln in den Händen – ein unvergesslicher Moment für die Ewigkeit!\`,
        }
      );
    }`,
  `    case \`helmut_tribute\`: {
      let t = Yl(i);
      const _res = i._plfLastHelmutResult || {};
      delete i._plfLastHelmutResult;
      if (!t.unlocked)
        return {
          speaker: \`Helmut\`,
          portrait: \`helmut\`,
          headline: \`🔒 IKEA-ENDBOSS: Mindestens 2 Fähigkeiten auf 80+ nötig!\`,
          text: \`Aktueller Stand: \${t.statusText}\\n\\nTrainiere erst auf 2× 80+, bevor du mit Helmut das große 120-Sekunden-IKEA-Abenteuer startest!\`,
        };
      if (!r)
        return (
          (i.lastPlayedActivityId = null),
          {
            speaker: \`Helmut\`,
            portrait: \`helmut\`,
            headline: \`🛒 Ladenschluss bei IKEA — unbegrenzte Neuversuche!\`,
            text: \`Keine Sperre und kein Abzug: Du kannst den 120-Sekunden-IKEA-Einkauf jederzeit sofort erneut starten!\`,
          }
        );
      let _shinyNote = '';
      if (_res.shinyCollected && _res.shinyPokemonId) {
        const _sh = awardShinyPokemon(i, _res.shinyPokemonId, 'IKEA-Filiale Geheimnische');
        if (_sh?.ok) {
          window.__PLF_ACTIVE_POKEMON__ = i.activePokemon || [];
          _shinyNote = \`\\n✨ SHINY-FUND: \${_sh.displayName} (+25 % auf HP, Angriff & Tempo) wurde deiner Pokébox hinzugefügt!\`;
        }
      }
      let n = (i.completedSpecialQuests ??= []);
      const _alreadyClaimed = n.includes(\`papa_helmut_endboss\`);
      if (_alreadyClaimed) {
        const _funLove = hu(e, i, 250);
        F.loveFanfare();
        gu(e);
        return {
          speaker: \`Helmut\`,
          portrait: \`helmut\`,
          headline: \`🛒✨ IKEA-EHRENRUNDE GEGLÜCKT! (+\${_funLove} ❤️)\`,
          text: \`Den einmaligen Endboss-Jackpot (+3.000 ❤️ & +7 Werte) hat \${i.name} bereits eingesackt — starke Ehrenrunde durch die Filiale!\${_shinyNote}\`,
        };
      }
      n.push(\`papa_helmut_endboss\`);
      i.stats.kraft = Math.min(100, (i.stats.kraft || 0) + 7);
      i.stats.hirn = Math.min(100, (i.stats.hirn || 0) + 7);
      i.stats.charme = Math.min(100, (i.stats.charme || 0) + 7);
      let a = hu(e, i, 3000);
      return (
        F.loveFanfare(),
        du(
          e,
          \`🛒🏆 IKEA-ENDBOSS-TRIUMPH! \${i.name} meistert das 120s-IKEA-Abenteuer (+\${a} ❤️ & +7 auf alle Werte)!\`
        ),
        gu(e),
        {
          speaker: \`Helmut\`,
          portrait: \`helmut\`,
          headline: \`🛒🏆 IKEA-ABENTEUER VOLLENDET! +\${a.toLocaleString(\`de-DE\`)} ❤️ & +7 AUF ALLE WERTE!\`,
          text: \`Alle Einkaufs-Ziele gescannt, Schalter geknackt und pünktlich mit Helmut durch die Kasse spaziert (+7 Kraft, +7 Hirn, +7 Charme)!\${_shinyNote}\`,
        }
      );
    }`
);

replaceOnce(
  'v4.0 Wave 5 werner_aluhut_boss forward last Werner result',
  `    case \`werner_aluhut_boss\`: {
      let t = Yl(i);
      return t.unlocked
        ? Wu(e, { won: r, rageReached: r ? 100 : 58, combosTriggered: r ? 4 : 1, timeRemaining: r ? 24 : 0 })
        : {
            speaker: \`Nachbar Werner\`,
            portrait: \`werner\`,
            headline: \`🔒 ENDBOSS-SPERRE: Mindestens 2 Fähigkeiten auf 80+ nötig!\`,
            text: \`\${t.statusText}\\n\\nTrainiere erst an der TUM oder beim Coaching auf 2× 80+, bevor du dich an Operation Aluhut-Schmelze & Zeitreise wagst!\`,
          };
    }`,
  `    case \`werner_aluhut_boss\`: {
      let t = Yl(i);
      const _wRes = i._plfLastWernerResult || {};
      delete i._plfLastWernerResult;
      return t.unlocked
        ? Wu(e, {
            won: r,
            rageReached: _wRes.rageReached ?? (r ? 100 : 58),
            combosTriggered: _wRes.combosTriggered ?? (r ? 3 : 0),
            edition: _wRes.edition || (i.id === 'mausi' ? 'anni' : 'tobi'),
          })
        : {
            speaker: \`Nachbar Werner\`,
            portrait: \`werner\`,
            headline: \`🔒 WERNERS HOF: Mindestens 2 Fähigkeiten auf 80+ nötig!\`,
            text: \`\${t.statusText}\\n\\nTrainiere erst auf 2× 80+, bevor du Werner in seinem 6-Zimmer-Haus zur Weißglut treibst!\`,
          };
    }`
);

replaceOnce(
  'v4.0 Wave 5 Wu Werner +3.000 Love & +7 All Stats Jackpot (0 Energy, 1x per character)',
  `function Wu(e, t) {
  let n = fu(e),
    r = pu(e);
  if (!t.won)
    return (
      (n.energy = Math.max(0, n.energy - 20)),
      (n.lastPlayedActivityId = null),
      du(
        e,
        \`🧹 Nachbar Werner scheucht \${n.name} schimpfend mit dem Reisigbesen vom Hof (\${Math.round(t.rageReached)} % Wut erreicht)!\`
      ),
      gu(e),
      {
        speaker: \`Nachbar Werner (Allhartsmais)\`,
        portrait: \`werner\`,
        headline: \`🧹 VOM HOF GEJAGT! Werner fuchtelt mit dem Reisigbesen (\${Math.round(t.rageReached)} % Wut)!\`,
        text: \`„RUNTER VON MEIM KIESWEG, DU SATELLITEN-SABOTEUR! MEIN ALUHUT SITZT NOCH BOMBENFEST!“

Werner jagt dich keuchend bis zum Gartentor (-20 Energie, keine Sperre – du kannst direkt den nächsten Streich planen!).\`,
      }
    );
  n.energy = Math.max(0, n.energy - 40);
  {
    let e = (n.completedSpecialQuests ??= []);
    e.includes(\`werner_endboss_finale\`) || e.push(\`werner_endboss_finale\`);
  }
  let i = Math.min(180, Math.max(0, t.combosTriggered) * 20 + Math.round(Math.max(0, t.timeRemaining) * 2)),
    a = hu(e, n, 2500 + i);
  return (
    (n.cleanMoney += 950),
    F.loveFanfare(),
    du(
      e,
      \`😈⚡ OPERATION ALUHUT-SCHMELZE & ZEITREISE GEGLÜCKT! \${n.name} holt den Meisterpokal & bringt Werner auf 100 % Wut (+\${a} ❤️ & +950 € 💚)!\`
    ),
    gu(e),
    {
      speaker: r.name,
      portrait: \`werner\`,
      headline: \`😈⚡ ALUHUT-SCHMELZE & ZEITREISE! +\${a.toLocaleString(\`de-DE\`)} ❤️ JACKPOT & +950 € 💚!\`,
      text: \`Nach \${t.combosTriggered} perfekten Streich-Ketten und umgeschweißter Satellitenschüssel öffnet sich der türkise Zeitstrudel – du überreichst den glänzenden Meisterpokal vom großen Triumph (\${Math.round(t.rageReached)} % Wut) und kassierst +950 € Braves Geld 💚!\`,
    }
  );
}`,
  `function Wu(e, t) {
  let n = fu(e),
    r = pu(e);
  if (!t.won)
    return (
      (n.lastPlayedActivityId = null),
      du(
        e,
        \`🧹 Nachbar Werner scheucht \${n.name} mit dem Reisigbesen vom Hof (\${Math.round(t.rageReached || 0)} % Wut erreicht)!\`
      ),
      gu(e),
      {
        speaker: \`Nachbar Werner\`,
        portrait: \`werner\`,
        headline: \`🧹 VOM HOF GEJAGT! (\${Math.round(t.rageReached || 0)} % Wut — unbegrenzte Neuversuche!)\`,
        text: \`„RUNTER VON MEIM KIESWEG, DU STREICH-SABOTEUR!“\\n\\nKeine Sperre: Du kannst dich jederzeit sofort wieder in Werners 6-Zimmer-Haus schleichen!\`,
      }
    );
  let _quests = (n.completedSpecialQuests ??= []);
  const _alreadyClaimed = _quests.includes(\`werner_endboss_finale\`);
  if (_alreadyClaimed) {
    const _funLove = hu(e, n, 250);
    F.loveFanfare();
    gu(e);
    return {
      speaker: r.name,
      portrait: \`werner\`,
      headline: \`😈🔥 BÖSE-NACHBARN-EHRENRUNDE! (+\${_funLove} ❤️)\`,
      text: \`Den einmaligen Endboss-Jackpot (+3.000 ❤️ & +7 Werte) hat \${n.name} bereits kassiert — herrliche Streich-Ehrenrunde mit \${t.combosTriggered || 0}× Kombos!\`,
    };
  }
  _quests.push(\`werner_endboss_finale\`);
  n.stats.kraft = Math.min(100, (n.stats.kraft || 0) + 7);
  n.stats.hirn = Math.min(100, (n.stats.hirn || 0) + 7);
  n.stats.charme = Math.min(100, (n.stats.charme || 0) + 7);
  let a = hu(e, n, 3000);
  return (
    F.loveFanfare(),
    du(
      e,
      \`😈🌡️ BÖSE-NACHBARN-TRIUMPH! \${n.name} treibt Werner auf 100 % Wut (+\${a} ❤️ & +7 auf alle Werte)!\`
    ),
    gu(e),
    {
      speaker: r.name,
      portrait: \`werner\`,
      headline: \`😈🌡️ 100 % WEISSGLUT BEI WERNER! +\${a.toLocaleString(\`de-DE\`)} ❤️ & +7 AUF ALLE WERTE!\`,
      text: \`Mit \${t.combosTriggered || 0} genialen Kombo-Streichen in 6 Zimmern hast du Werners Wut-Thermometer gesprengt (+7 Kraft, +7 Hirn, +7 Charme)!\`,
    }
  );
}`
);

replaceOnce(
  'v4.0 Wave 5 Mf papa_helmut_endboss & werner_endboss_finale edition & result forwarding',
  `    case \`papa_helmut_endboss\`:
      Bd = launchHelmutFinale(o, r, { showBriefing: We, portraits: k, sound: F }, (e) => {
        s(e.won, \`\${e.headline}\\n\${e.summary}\`);
      });
      break;
    case \`werner_endboss_finale\`:
      Bd = launchWernerFinale(o, r, { runChaletStealth: An, showBriefing: We, portraits: k, sound: F }, (e) => {
        (e.won && gu($), s(e.won, \`\${e.headline}\\n\${e.summary}\`));
      });
      break;`,
  `    case \`papa_helmut_endboss\`:
      Bd = launchHelmutFinale(o, r, { showBriefing: We, portraits: k, sound: F, edition: n.edition }, (e) => {
        r._plfLastHelmutResult = e;
        s(Boolean(e?.won), \`\${e?.headline || ''}\\n\${e?.summary || ''}\`);
      });
      break;
    case \`werner_endboss_finale\`:
      Bd = launchWernerFinale(o, r, { showBriefing: We, portraits: k, sound: F, edition: n.edition }, (e) => {
        r._plfLastWernerResult = e;
        (e?.won && gu($), s(Boolean(e?.won), \`\${e?.headline || ''}\\n\${e?.summary || ''}\`));
      });
      break;`
);

replaceOnce(
  'v4.0 Wave 5 __PLF_API__ launchHelmutTest & launchWernerTest accept Tobi/Anni edition',
  `  launchHelmutTest: () => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchHelmutFinale(card, fu($), { showBriefing: We, portraits: k, sound: F }, (res) => { window.__PLF_LAST_HELMUT__ = res; af(); });
    return true;
  },
  launchWernerTest: (initialStage = 1) => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchWernerFinale(card, fu($), { initialStage, runChaletStealth: An, showBriefing: We, portraits: k, sound: F }, (res) => { window.__PLF_LAST_WERNER__ = res; gu($); af(); });
    return true;
  },`,
  `  launchHelmutTest: (edition = null) => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchHelmutFinale(card, fu($), { showBriefing: We, portraits: k, sound: F, edition }, (res) => { window.__PLF_LAST_HELMUT__ = res; af(); });
    return true;
  },
  launchWernerTest: (editionOrStage = null) => {
    if (!$) return null;
    const edition = typeof editionOrStage === 'string' ? editionOrStage : null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchWernerFinale(card, fu($), { showBriefing: We, portraits: k, sound: F, edition }, (res) => { window.__PLF_LAST_WERNER__ = res; gu($); af(); });
    return true;
  },`
);

// ---------------------------------------------------------------------------
// WAVE 6: Home Screen v4.0.0 Honey After-Rain Edition Badge & Guide Summary
// ---------------------------------------------------------------------------
replaceOnce(
  'v4.0 Wave 6 Home Screen version badge v4.0.0 Honey After-Rain Edition',
  `✨ NEO-RETRO POP-ART EDITION · VERSION 3.8.0 (HEIDELBERG ALTSTADT & STADTPARK 3D)`,
  `🍯 NEO-RETRO POP-ART · VERSION 4.0.0 · HONEY AFTER-RAIN EDITION`
);

replaceOnce(
  'v4.0 Wave 6 Home Screen rules & devmode card labels',
  `                <span class="pop-nav-card-title">[\${t.exists || n ? \`3\` : \`2\`}] Kurz-Anleitung & Neuerungen (v3.2)</span>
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
                <span class="pop-nav-card-sub">Alle 35+ Minispiele, 3D-Modelle (Tobi, Anni &amp; 23 3D-Fahrzeuge), Eingabefenster, Orte &amp; Cheats sofort testen</span>`,
  `                <span class="pop-nav-card-title">[\${t.exists || n ? \`3\` : \`2\`}] Kurz-Anleitung & Neuerungen · v4.0</span>
                <span class="pop-nav-card-sub">Honey-After-Rain 3D-Welt, 22 Pop-Art-Fahrzeuge, 23 Pokémon, 24 Crew-Legenden, Geschenke 2.0 & IKEA-/Böse-Nachbarn-Endbosse</span>
              </div>
            </div>
            <span class="pop-count-badge">INFO</span>
          </button>

          <button id="home-open-devmode" class="pop-nav-card" data-hotkey="d" style="border-color:#38bdf8;">
            <div style="display:flex; align-items:center; gap:16px;">
              <div class="pop-nav-card-icon" style="background:#38bdf8; color:var(--ink-dark);">🛠️</div>
              <div>
                <span class="pop-nav-card-title">[D / F9] Entwickler-Modus &amp; Test-Labor</span>
                <span class="pop-nav-card-sub">Alle 46+ Minispiele &amp; Endboss-Editionen, Honey-After-Rain-Grafikregler, 22 Fahrzeuge, Outfits, Fenster &amp; Cheats sofort testen</span>`
);

fs.writeFileSync(TARGET, code, 'utf8');
console.log('[apply_v4_0_patches] Wave 1 + Wave 2 + Wave 3 + Wave 4 + Wave 5 + Wave 6 patches applied cleanly.');

