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
import { runMinigameCountdown, wasCountdownRecentlyCompleted } from './ui/countdownOverlay.js';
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
} from './core/pokemonSystem.js';`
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
// 4. Universal 5-Second Countdown in We (Briefing), Gn (200 Fragen), and or (Debate)
// ---------------------------------------------------------------------------
replaceOnce(
  'v4.0 We briefing 5s countdown',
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
      _cdStop = runMinigameCountdown(e, () => {
        _cdStop = null;
        n();
      }, { title: stripTitleParentheses(t?.title || ''), accentColor: r || '#f59e0b' });
    },`
);

replaceOnce(
  'v4.0 We cleanup cancels active countdown',
  `    () => {
      ((i = !0), h(), m(), window.removeEventListener(\`keydown\`, O));
    }`,
  `    () => {
      ((i = !0), _cdStop && (_cdStop.cancel?.(), (_cdStop = null)), h(), m(), window.removeEventListener(\`keydown\`, O));
    }`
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
  'v4.0 Hu recordCompletedLocationAction hook',
  `function Hu(e, t, n, r = !0) {
  let i = fu(e),
    a = Uu(e, t, n, r);`,
  `function Hu(e, t, n, r = !0) {
  let i = fu(e);
  if (t?.id && n) {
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
};`
);

fs.writeFileSync(TARGET, code, 'utf8');
console.log('[apply_v4_0_patches] Wave 1 patches applied cleanly.');
