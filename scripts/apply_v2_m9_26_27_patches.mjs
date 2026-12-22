import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const DEFAULT_TARGET_PATH = path.resolve('src/legacyGame.js');

export function applyV2M9Patches(inputCode, { log = console.log } = {}) {
  let code = inputCode;
  let applied = 0;
  let skipped = 0;

  function assertReplace(label, target, replacement) {
    if (code.includes(replacement)) {
      skipped++;
      log(`• [V2-M9-skip] ${label} (already applied)`);
      return;
    }
    if (code.includes(target)) {
      const idx = code.indexOf(target);
      code = code.slice(0, idx) + replacement + code.slice(idx + target.length);
      applied++;
      log(`✓ [V2-M9-${applied}] ${label}`);
      return;
    }
    throw new Error(
      `V2-M9 PATCH FAILED [${label}]: target not found!\n--- TARGET ---\n${target.slice(0, 420)}`
    );
  }

  function replaceAllSafe(label, target, replacement) {
    const parts = code.split(target);
    if (parts.length <= 1) {
      skipped++;
      log(`• [V2-M9-skip] ${label} (0 matches)`);
      return 0;
    }
    code = parts.join(replacement);
    applied++;
    log(`✓ [V2-M9-${applied}] ${label} (${parts.length - 1}x)`);
    return parts.length - 1;
  }

  // ============================================================================
  // 1. IMPORTS (GBA Pokémon Battle, Healing Helper, Expansion Locations, 4 Minis)
  // ============================================================================
  assertReplace(
    'Add healAllPokemonAndCrewBattleHp to ./core/pokemonSystem.js import',
    `  stepAndDrawRealtimePokemon,
  openPokemonBoxModal,
} from './core/pokemonSystem.js';`,
    `  stepAndDrawRealtimePokemon,
  openPokemonBoxModal,
  healAllPokemonAndCrewBattleHp,
} from './core/pokemonSystem.js';`
  );

  assertReplace(
    'Import launchPokemonGbaBattle, munichExpansionLocations, retreatAndNewMinigames',
    `import { launchPokemonDuelMini } from './features/pokemonDuelMini.js';`,
    `import { launchPokemonDuelMini } from './features/pokemonDuelMini.js';
import { launchPokemonGbaBattle } from './features/pokemonGbaBattle.js';
import {
  EXPANSION_BUILDINGS,
  EXPANSION_GIFTS,
  isExpansionBuildingId,
  drawExpansionBuildingGround,
  drawExpansionBuildingFacade,
  buildExpansionBuildingChoices,
  drawCompressedAlgarveCoastExtras,
} from './world/munichExpansionLocations.js';
import {
  launchIceBathMini,
  launchPfandbonMini,
  launchHandstandMini,
  launchThermeSpannerMini,
} from './features/retreatAndNewMinigames.js';`
  );

  // ============================================================================
  // 2. STABILITY (STOP RAF LOOPS) & CENTERED POP-ART RESULT WINDOWS IN Lr() & Cl()
  // ============================================================================
  assertReplace(
    'Lr() #mc-exit-bar centered Pop-Art overlay without auto-close timer',
    `          const _endBar = document.createElement('div');
          _endBar.id = 'mc-exit-bar';
          _endBar.style.cssText = 'position:absolute; left:18px; right:18px; bottom:14px; z-index:45; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; padding:10px 16px; border-radius:10px; background:rgba(15,23,42,0.96); border:3px solid ' + (e ? '#10b981' : '#ef4444') + '; box-shadow:0 4px 0 #090d16;';
          _endBar.innerHTML = '<span style="font-weight:900; letter-spacing:0.02em; color:' + (e ? '#4ade80' : '#fca5a5') + ';">' + (e ? '✅ Geschafft! Weiter zur Belohnung…' : '❌ Leider nicht geschafft!') + '</span><button type="button" id="mc-exit-btn" data-plf-finish-exit="1" class="btn ' + (e ? 'btn-emerald' : 'btn-amber') + '" style="padding:8px 18px; font-weight:900; border:2.5px solid #090d16; box-shadow:0 3px 0 #090d16;">🚪 EXIT / Weiter [ENTER]</button>';
          const _mcWrap = _mcHost.querySelector('#mc-canvas')?.parentElement || _mcHost.querySelector('.modal-body') || _mcHost;
          if (getComputedStyle(_mcWrap).position === 'static') _mcWrap.style.position = 'relative';
          _mcWrap.appendChild(_endBar);
          _endBar.querySelector('#mc-exit-btn')?.addEventListener('click', _done);
          x = window.setTimeout(_done, 2400);`,
    `          const _endBar = document.createElement('div');
          _endBar.id = 'mc-exit-bar';
          _endBar.style.cssText = 'position:absolute; inset:0; z-index:65; display:flex; align-items:center; justify-content:center; background:rgba(6,10,18,0.78); backdrop-filter:blur(3px); padding:18px;';
          _endBar.innerHTML = '<div style="max-width:480px; width:min(92%,480px); border-radius:16px; border:3.5px solid ' + (e ? '#10b981' : '#ef4444') + '; box-shadow:0 8px 0 #090d16, 0 22px 48px rgba(0,0,0,0.68); background:linear-gradient(180deg,#172236 0%,#0f172a 100%); padding:22px 26px; text-align:center; display:flex; flex-direction:column; align-items:center; gap:14px;"><div style="font-family:Bangers,sans-serif; font-size:32px; letter-spacing:0.05em; line-height:1.05; color:' + (e ? '#4ade80' : '#fca5a5') + ';">' + (e ? '✅ GESCHAFFT!' : '❌ VERGEIGT!') + '</div><div style="font-size:14px; font-weight:700; color:#e2e8f0; line-height:1.45;">' + (e ? 'Stark gemeistert! Bereit für deine Belohnung.' : 'Knapp daneben – nächstes Mal sitzt es!') + '</div><button type="button" id="mc-exit-btn" data-plf-finish-exit="1" class="btn ' + (e ? 'btn-emerald' : 'btn-amber') + '" style="padding:10px 24px; font-size:15px; font-weight:900; border:3px solid #090d16; box-shadow:0 4px 0 #090d16;">🚪 Weiter [ENTER]</button></div>';
          const _mcWrap = _mcHost.querySelector('#mc-canvas')?.parentElement || _mcHost.querySelector('.modal-body') || _mcHost;
          if (getComputedStyle(_mcWrap).position === 'static') _mcWrap.style.position = 'relative';
          _mcWrap.appendChild(_endBar);
          _endBar.querySelector('#mc-exit-btn')?.addEventListener('click', _done);`
  );

  assertReplace(
    'Stop piano_rhythm RAF loop in Lr() when f is true',
    `          g.fillText(\`Zielzonen-Breite durch \${r.statLabel}: \${n}px · Tempo: \${o} px/s\`, 380, 390),
          (p = requestAnimationFrame(D)));`,
    `          g.fillText(\`Zielzonen-Breite durch \${r.statLabel}: \${n}px · Tempo: \${o} px/s\`, 380, 390),
          !f && (p = requestAnimationFrame(D)));`
  );

  assertReplace(
    'Stop vault_lockpick RAF loop in Lr() when f is true',
    `          g.fillText(e >= 3 ? \`🔓\` : \`🔐\`, 380, 215),
          (p = requestAnimationFrame(b)));`,
    `          g.fillText(e >= 3 ? \`🔓\` : \`🔐\`, 380, 215),
          !f && (p = requestAnimationFrame(b)));`
  );

  assertReplace(
    'Stop highway_chase RAF loop in Lr() when f is true',
    `              g.strokeRect(n - 24, 302, 48, 66)),
            (p = requestAnimationFrame(D)));`,
    `              g.strokeRect(n - 24, 302, 48, 66)),
            !f && (p = requestAnimationFrame(D)));`
  );

  assertReplace(
    'Stop laser_dodge RAF loop in Lr() when f is true',
    `            g.fillText(\`🕵️\`, e, t + 7)),
            (p = requestAnimationFrame(j)));`,
    `            g.fillText(\`🕵️\`, e, t + 7)),
            !f && (p = requestAnimationFrame(j)));`
  );

  assertReplace(
    'Stop spark_reaction RAF loop in Lr() when f is true',
    `              g.fillText(t.label, t.x, t.y + 5));
          }
          p = requestAnimationFrame(x);`,
    `              g.fillText(t.label, t.x, t.y + 5));
          }
          !f && (p = requestAnimationFrame(x));`
  );

  assertReplace(
    'Cl() #tt-exit-bar centered Pop-Art overlay without auto-close timer',
    `      const _ttBar = document.createElement('div');
      _ttBar.id = 'tt-exit-bar';
      _ttBar.style.cssText = 'position:absolute; left:18px; right:18px; bottom:14px; z-index:45; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; padding:10px 16px; border-radius:10px; background:rgba(15,23,42,0.96); border:3px solid ' + (_won ? '#10b981' : '#ef4444') + '; box-shadow:0 4px 0 #090d16;';
      _ttBar.innerHTML = '<span style="font-weight:900; color:' + (_won ? '#4ade80' : '#fca5a5') + ';">' + (_won ? '✅ ' + _msg : '❌ ' + _msg) + '</span><button type="button" id="tt-exit-btn" data-plf-finish-exit="1" class="btn ' + (_won ? 'btn-emerald' : 'btn-amber') + '" style="padding:8px 18px; font-weight:900; border:2.5px solid #090d16; box-shadow:0 3px 0 #090d16;">🚪 EXIT / Weiter [ENTER]</button>';
      const _ttWrap = _ttHost.querySelector('#tt-canvas')?.parentElement || _ttHost.querySelector('.modal-body') || _ttHost;
      if (getComputedStyle(_ttWrap).position === 'static') _ttWrap.style.position = 'relative';
      _ttWrap.appendChild(_ttBar);
      _ttBar.querySelector('#tt-exit-btn')?.addEventListener('click', _ttDone);
      N = window.setTimeout(_ttDone, 2600);`,
    `      const _ttBar = document.createElement('div');
      _ttBar.id = 'tt-exit-bar';
      const _ttSafeMsg = String(_msg ?? '').replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
      _ttBar.style.cssText = 'position:absolute; inset:0; z-index:65; display:flex; align-items:center; justify-content:center; background:rgba(6,10,18,0.78); backdrop-filter:blur(3px); padding:18px;';
      _ttBar.innerHTML = '<div style="max-width:480px; width:min(92%,480px); border-radius:16px; border:3.5px solid ' + (_won ? '#10b981' : '#ef4444') + '; box-shadow:0 8px 0 #090d16, 0 22px 48px rgba(0,0,0,0.68); background:linear-gradient(180deg,#172236 0%,#0f172a 100%); padding:22px 26px; text-align:center; display:flex; flex-direction:column; align-items:center; gap:14px;"><div style="font-family:Bangers,sans-serif; font-size:32px; letter-spacing:0.05em; line-height:1.05; color:' + (_won ? '#4ade80' : '#fca5a5') + ';">' + (_won ? '✅ GESCHAFFT!' : '❌ VERGEIGT!') + '</div><div style="font-size:14px; font-weight:700; color:#e2e8f0; line-height:1.45;">' + _ttSafeMsg + '</div><button type="button" id="tt-exit-btn" data-plf-finish-exit="1" class="btn ' + (_won ? 'btn-emerald' : 'btn-amber') + '" style="padding:10px 24px; font-size:15px; font-weight:900; border:3px solid #090d16; box-shadow:0 4px 0 #090d16;">🚪 Weiter [ENTER]</button></div>';
      const _ttWrap = _ttHost.querySelector('#tt-canvas')?.parentElement || _ttHost.querySelector('.modal-body') || _ttHost;
      if (getComputedStyle(_ttWrap).position === 'static') _ttWrap.style.position = 'relative';
      _ttWrap.appendChild(_ttBar);
      _ttBar.querySelector('#tt-exit-btn')?.addEventListener('click', _ttDone);`
  );

  assertReplace(
    'Stop Cl() RAF loop when b is true',
    `          D.fillText(x, 380, 236)),
        (C = requestAnimationFrame(W)));`,
    `          D.fillText(x, 380, 236)),
        !b && (C = requestAnimationFrame(W)));`
  );

  // ============================================================================
  // 3. RETREAT aya_kraft REMAKE & PIN REMAINING random_dexterity
  // ============================================================================
  assertReplace(
    'Remake aya_kraft choice in Ru() to ice_bath_ritual',
    `        {
          id: \`aya_kraft\`,
          activityId: \`aya_kraft\`,
          title: \`🔥 Dschungel-Krieger-Ritual & Eisbad\`,
          desc: \`Zähne zusammenbeißen für Bärenkräfte und mehr Ausdauer!\`,
          tag: \`\${e} € · 🎮\`,
          badges: [
            { text: \`-\${e} €\`, tone: \`amber\` },
            { text: \`💪 +14 Kraft\`, tone: \`coral\` },
            { text: \`⚡ +8 Max-En.\`, tone: \`emerald\` },
          ],
          cutsceneOneLiner: \`„Rein in die Eistonne – echter Bizeps wächst im Schamanen-Frost!“\`,
          disabled: r.cleanMoney + r.hotMoney < e || r.stats.kraft >= 100,
          microChallenge: {
            kind: \`random_dexterity\`,
            title: \`🔥 Krieger-Prüfung im Dschungel-Camp\`,
            subtitle: \`Jedes Mal eine neue Körperbeherrschungs-Probe!\`,
            statLabel: \`Kraft\`,
            statValue: r.stats.kraft + 15,
            bonusEase: c,
          },
        },`,
    `        {
          id: \`aya_kraft\`,
          activityId: \`aya_kraft\`,
          title: \`🧊 Eisbad-Atemprobe beim Schamanen\`,
          desc: \`Halte ruhigen Atem in der eisigen Zedern-Tonne – stärkt Kraft & Gesundheit!\`,
          tag: \`\${e} € · 🎮 EISBAD\`,
          badges: [
            { text: \`-\${e} €\`, tone: \`amber\` },
            { text: \`💪 +14 Kraft\`, tone: \`coral\` },
            { text: \`🩺 +20 HP\`, tone: \`emerald\` },
          ],
          cutsceneOneLiner: \`„Rein in die Eistonne – echter Bizeps wächst im Schamanen-Frost!“\`,
          disabled: r.cleanMoney + r.hotMoney < e || r.stats.kraft >= 100,
          customChallenge: {
            type: \`ice_bath_ritual\`,
          },
        },`
  );

  assertReplace(
    'Update aya_kraft reward in Uu() to restore +20 HP instead of Max-Energie',
    `    if (n === \`aya_kraft\`) {
      let e = Math.round(150 * o);
      bu(i, e);
      let n = r ? 14 : 5;
      return (
        (i.stats.kraft = Math.min(100, i.stats.kraft + n)),
        r && ((i.maxEnergy = Math.min(150, i.maxEnergy + 8)), (i.energy = i.maxEnergy)),
        {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`🔥 Urkraft erwacht! +\${n} Kraft (jetzt \${i.stats.kraft})!\`,
          text: r ? \`Außerdem +8 Max-Energie und 100 % Frische!\` : \`Solides Training im Dschungel!\`,
          instantToast: !0,
          toastBadges: [\`💪 +\${n} Kraft\`, ...(r ? [\`⚡ +8 Max-En.\`] : []), \`-\${e} €\`],
        }
      );
    }`,
    `    if (n === \`aya_kraft\`) {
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
    }`
  );

  assertReplace(
    'Pin TUM tum_hirn_master random_dexterity -> spark_reaction',
    `          microChallenge: {
            kind: \`random_dexterity\`,
            title: \`🔬 TUM-Kybernetik-Laborprüfung\`,
            subtitle: \`Immer ein anderes Präzisions-Experiment!\`,
            statLabel: \`Hirn\`,
            statValue: r.stats.hirn + 6,
            bonusEase: c,
          },`,
    `          microChallenge: {
            kind: \`spark_reaction\`,
            title: \`🔬 TUM-Kybernetik-Laborprüfung\`,
            subtitle: \`Zünde die richtigen Spulen, bevor der Funkenring kollabiert!\`,
            statLabel: \`Hirn\`,
            statValue: r.stats.hirn + 6,
            bonusEase: c,
          },`
  );

  assertReplace(
    'Pin Sendling rollkueche_diy random_dexterity -> balance_meter',
    `            microChallenge: {
              kind: \`random_dexterity\`,
              title: \`🪛 Schwerpunkt-Sicherung an der Rollküche!\`,
              subtitle: \`Nicht nach vorne kippen lassen!\`,
              statLabel: \`Kraft\`,
              statValue: r.stats.kraft,
              bonusEase: c,
            },`,
    `            microChallenge: {
              kind: \`balance_meter\`,
              title: \`🪛 Schwerpunkt-Sicherung an der Rollküche!\`,
              subtitle: \`Nicht nach vorne kippen lassen!\`,
              statLabel: \`Kraft\`,
              statValue: r.stats.kraft,
              bonusEase: c,
            },`
  );

  assertReplace(
    'Pin Hunding calm_monika random_dexterity -> balance_meter',
    `          microChallenge: {
            kind: \`random_dexterity\`,
            title: \`💛 Geduldsprobe bei Monika\`,
            subtitle: \`Ruhig atmen und liebevoll kontern!\`,
            statLabel: \`Charme\`,
            statValue: r.stats.charme + (r.id === \`mausi\` ? 14 : 0),
            bonusEase: c,
          },`,
    `          microChallenge: {
            kind: \`balance_meter\`,
            title: \`💛 Geduldsprobe bei Monika\`,
            subtitle: \`Ruhig atmen und liebevoll kontern!\`,
            statLabel: \`Charme\`,
            statValue: r.stats.charme + (r.id === \`mausi\` ? 14 : 0),
            bonusEase: c,
          },`
  );

  // ============================================================================
  // 4. COMPRESSED ALGARVE COAST + AYAHUASCA (29,18) + AIRPORT_SUED (23,20)
  // ============================================================================
  assertReplace(
    'Compress H map grid rows 18..23 (single coastal boulevard)',
    `    \`~~~,,#,,,,,,,,,,,,,,,,,,,#,,,,,,,,~~~~\`,
    \`~~,,###########################,,,~~~~\`,
    \`~~,,#,,,,,,,,,#,,,,,,,,,,,,,,,#,,,~~~~\`,
    \`~~,,###########################,,,~~~~\`,
    \`~~~,,,,,,,,,,,,,,,,,,,,,A,,,,,,,,,~~~~\`,
    \`~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~\`,`,
    `    \`~~~,,#,,,,,,,,,,,,,,,,,,,#,,,,,,,,~~~~\`,
    \`~~~,,#########################,,,,~~~~\`,
    \`~~~,,,,,,,,,,,,,,,,,,,,A,,,,,,,,,,~~~~\`,
    \`~~~~~,,,,,,,,,,,,,,,,,,,,,,,,,~~~~~~~~\`,
    \`~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~\`,
    \`~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~\`,`
  );

  assertReplace(
    'Move airport_sued in G from (24,22) to (23,20)',
    `    {
      id: \`airport_sued\`,
      name: \`Küsten-Piste Praia do Barranco (Algarve / Portugal)\`,
      shortName: \`Piste Barranco Süd\`,
      x: 24,
      y: 22,
      ticketPrice: 150,
    },`,
    `    {
      id: \`airport_sued\`,
      name: \`Küsten-Piste Praia do Barranco (Algarve / Portugal)\`,
      shortName: \`Piste Barranco Süd\`,
      x: 23,
      y: 20,
      ticketPrice: 150,
    },`
  );

  assertReplace(
    'Move ayahuasca in ee from (30,20) to off-road (29,18)',
    `      id: \`ayahuasca\`,
      name: \`Schamanisches Ayahuasca- & Coaching-Retreat\`,
      shortLabel: \`Ayahuasca-Coaching\`,
      emoji: \`🌿\`,
      district: \`Barranco-Tal (Algarve / Portugal)\`,
      archRegion: \`tropics\`,
      tileX: 30,
      tileY: 20,`,
    `      id: \`ayahuasca\`,
      name: \`Schamanisches Ayahuasca- & Coaching-Retreat\`,
      shortLabel: \`Ayahuasca-Coaching\`,
      emoji: \`🌿\`,
      district: \`Barranco-Tal (Algarve / Portugal)\`,
      archRegion: \`tropics\`,
      tileX: 29,
      tileY: 18,`
  );

  assertReplace(
    'Move airport_sued in ee from (24,22) to (23,20)',
    `      id: \`airport_sued\`,
      name: \`Küsten-Flugplatz Praia do Barranco\`,
      shortLabel: \`Flugplatz Süd\`,
      emoji: \`🛫\`,
      district: \`Praia do Barranco (Portugal)\`,
      archRegion: \`tropics\`,
      tileX: 24,
      tileY: 22,`,
    `      id: \`airport_sued\`,
      name: \`Küsten-Flugplatz Praia do Barranco\`,
      shortLabel: \`Flugplatz Süd\`,
      emoji: \`🛫\`,
      district: \`Praia do Barranco (Portugal)\`,
      archRegion: \`tropics\`,
      tileX: 23,
      tileY: 20,`
  );

  assertReplace(
    'Compress southern coastline curve Nd(e)',
    `function Nd(e) {
  let t = kd((e - 4.8) / 27.4, 0, 1),
    n = Math.sin(t * Math.PI) * 0.48,
    r = Math.sin(e * 0.85) * 0.04;
  return 22.92 - n + r;
}`,
    `function Nd(e) {
  let t = kd((e - 4.8) / 27.4, 0, 1),
    n = Math.sin(t * Math.PI) * 0.48,
    r = Math.sin(e * 0.85) * 0.04;
  return 21.26 - n * 0.42 + r;
}`
  );

  assertReplace(
    'Update southern Dd rock box for compressed coast',
    `    [9.25, 21.85, 10.85, 22.55],`,
    `    [9.25, 20.55, 10.85, 21.1],`
  );

  assertReplace(
    'Update southern emergency props (wy: 20.28, smoking_car wx: 25.4)',
    `        { kind: \`hydrant\`, wx: 6.5, wy: 20.45, maxHp: 30 },
        { kind: \`burning_grill\`, wx: 15.5, wy: 20.45, maxHp: 35 },
        { kind: \`vending\`, wx: 21.5, wy: 20.45, maxHp: 40 },
        { kind: \`smoking_car\`, wx: 27.5, wy: 20.45, maxHp: 35 },`,
    `        { kind: \`hydrant\`, wx: 6.5, wy: 20.28, maxHp: 30 },
        { kind: \`burning_grill\`, wx: 15.5, wy: 20.28, maxHp: 35 },
        { kind: \`vending\`, wx: 21.5, wy: 20.28, maxHp: 40 },
        { kind: \`smoking_car\`, wx: 25.4, wy: 20.28, maxHp: 35 },`
  );

  assertReplace(
    'Update Praia do Barranco map label coordinate',
    `    { label: \`Praia do Barranco\`, wx: 18.5, wy: 22.55 },`,
    `    { label: \`Praia do Barranco\`, wx: 18.5, wy: 21.02 },`
  );

  assertReplace(
    'Compress Algarve beach base rows (18..21) and ocean gradient start',
    `      for (let t = 18; t <= 22; t++)
        for (let n = 0; n < W; n++) {`,
    `      for (let t = 18; t <= 21; t++)
        for (let n = 0; n < W; n++) {`
  );

  assertReplace(
    'Shift ocean gradient top y for compressed Algarve coast',
    `      let r = e.createLinearGradient(0, 3122, 0, dd);`,
    `      let r = e.createLinearGradient(0, 2940, 0, dd);`
  );

  assertReplace(
    'Compress side coves, offshore sea rocks, and Praia do Barranco text y',
    `      for (let _sx of [2.5, 34.5]) {
        e.save();
        e.fillStyle = \`rgba(248, 252, 255, 0.78)\`;
        e.beginPath(); e.ellipse(_sx * 140, 21 * 140, 175, 420, 0, 0, Math.PI * 2); e.fill();
        e.fillStyle = \`#f3dfa4\`;
        e.beginPath(); e.ellipse((_sx < 10 ? 3.2 : 33.8) * 140, 20.6 * 140, 155, 360, 0, 0, Math.PI * 2); e.fill();
        e.restore();
      }
      for (let t of [
        { x: 777, y: 3273.2, rx: 34, ry: 18 },
        { x: 2002, y: 23.52 * 140, rx: 24, ry: 14 },
        { x: 4389, y: 3270.4, rx: 38, ry: 20 },
      ])`,
    `      for (let _sx of [2.5, 34.5]) {
        e.save();
        e.fillStyle = \`rgba(248, 252, 255, 0.78)\`;
        e.beginPath(); e.ellipse(_sx * 140, 19.8 * 140, 175, 290, 0, 0, Math.PI * 2); e.fill();
        e.fillStyle = \`#f3dfa4\`;
        e.beginPath(); e.ellipse((_sx < 10 ? 3.2 : 33.8) * 140, 19.8 * 140, 155, 240, 0, 0, Math.PI * 2); e.fill();
        e.restore();
      }
      for (let t of [
        { x: 777, y: 3070, rx: 34, ry: 18 },
        { x: 2002, y: 22.15 * 140, rx: 24, ry: 14 },
        { x: 4389, y: 3065, rx: 38, ry: 20 },
      ])`
  );

  assertReplace(
    'Move Praia do Barranco canvas text to y=3025',
    `        e.fillText(\`Praia do Barranco · Algarve\`, 2940, 3297),`,
    `        e.fillText(\`Praia do Barranco · Algarve\`, 2940, 3025),`
  );

  assertReplace(
    'Boost palm/pine scatter on tropical "," tiles (0.44 -> 0.72)',
    `          if (s === \`,\`) {
            if (n <= 20 && c < 0.44) {`,
    `          if (s === \`,\`) {
            if (n <= 20 && c < 0.72) {`
  );

  assertReplace(
    'Update beach umbrella/towel ranges and call drawCompressedAlgarveCoastExtras(e)',
    `        for (let t of [0.28, 0.74]) {
          let r = n + t,
            i = 21.82 + Od(n, 21, Math.round(t * 100)) * 0.16;
          Od(n, 21, Math.round(t * 50)) < 0.55 &&
            Id(r, i, 0.08, 0.07, { waterMargin: 0.22, roadMargin: 0.08 }) &&
            Yt(e, r * 140, i * 140, 0.92);
        }
        if (r < 0.46) {
          let a = n + 0.32 + i * 0.36,
            o = Math.min(22.18, Nd(a) - 0.44);
          if (Id(a, o, 0.16, 0.14, { waterMargin: 0.18, roadMargin: 0.1 })) {
            let s = t[(n + Math.round(i * 10)) % t.length];
            Jt(e, a * 140, o * 140, (r - 0.23) * 0.6, s, 0.94);
          }
        }
      }
      e.restore();`,
    `        for (let t of [0.28, 0.74]) {
          let r = n + t,
            i = 20.38 + Od(n, 21, Math.round(t * 100)) * 0.28;
          Od(n, 21, Math.round(t * 50)) < 0.55 &&
            Id(r, i, 0.08, 0.07, { waterMargin: 0.22, roadMargin: 0.08 }) &&
            Yt(e, r * 140, i * 140, 0.92);
        }
        if (r < 0.46) {
          let a = n + 0.32 + i * 0.36,
            o = Math.min(20.88, Nd(a) - 0.34);
          if (Id(a, o, 0.16, 0.14, { waterMargin: 0.18, roadMargin: 0.1 })) {
            let s = t[(n + Math.round(i * 10)) % t.length];
            Jt(e, a * 140, o * 140, (r - 0.23) * 0.6, s, 0.94);
          }
        }
      }
      drawCompressedAlgarveCoastExtras(e);
      e.restore();`
  );

  // ============================================================================
  // 5. WIRE 3 NEW LOCATIONS (bahnwaerter_thiel, sonebite, therme_erding) + 4 MINIS
  // ============================================================================
  assertReplace(
    'Append ...EXPANSION_GIFTS to gifts array I',
    `    ...EXTRA_GIFTS,
  ];`,
    `    ...EXTRA_GIFTS,
    ...EXPANSION_GIFTS,
  ];`
  );

  assertReplace(
    'Append ...EXPANSION_BUILDINGS to buildings array ee',
    `    ...NEW_THEMED_SHOP_BUILDINGS,
  ],`,
    `    ...NEW_THEMED_SHOP_BUILDINGS,
    ...EXPANSION_BUILDINGS,
  ],`
  );

  assertReplace(
    'Add expansion locations to open-lot set pd',
    `    \`casa_nata\`,
  ]);`,
    `    \`casa_nata\`,
    \`bahnwaerter_thiel\`,
    \`sonebite\`,
    \`therme_erding\`,
  ]);`
  );

  assertReplace(
    'Hook drawExpansionBuildingGround into building ground switch',
    `        case \`lotus_bistro\`:
        case \`atelier_rahmen\`:
        case \`casa_nata\`:
          drawThemedShopGround(e, t, n, r);
          break;`,
    `        case \`lotus_bistro\`:
        case \`atelier_rahmen\`:
        case \`casa_nata\`:
          drawThemedShopGround(e, t, n, r);
          break;
        case \`bahnwaerter_thiel\`:
        case \`sonebite\`:
        case \`therme_erding\`:
          drawExpansionBuildingGround(e, t, n, r);
          break;`
  );

  assertReplace(
    'Hook drawExpansionBuildingFacade into building facade switch',
    `        case \`lotus_bistro\`:
        case \`atelier_rahmen\`:
        case \`casa_nata\`:
          drawThemedShopFacade(e, t, n, r);
          break;`,
    `        case \`lotus_bistro\`:
        case \`atelier_rahmen\`:
        case \`casa_nata\`:
          drawThemedShopFacade(e, t, n, r);
          break;
        case \`bahnwaerter_thiel\`:
        case \`sonebite\`:
        case \`therme_erding\`:
          drawExpansionBuildingFacade(e, t, n, r);
          break;`
  );

  assertReplace(
    'Wire expansion building choices in Ru()',
    `    case \`lotus_bistro\`:
    case \`atelier_rahmen\`:
    case \`casa_nata\`:
      u = buildThemedShopChoices(n.id, r, l, I);
      break;`,
    `    case \`lotus_bistro\`:
    case \`atelier_rahmen\`:
    case \`casa_nata\`:
      u = buildThemedShopChoices(n.id, r, l, I);
      break;
    case \`bahnwaerter_thiel\`:
    case \`sonebite\`:
    case \`therme_erding\`:
      u = buildExpansionBuildingChoices(n, r, l);
      break;`
  );

  assertReplace(
    'Allow isExpansionBuildingId in buy_ gift purchase branch in Uu()',
    `  if (isGiftShopBuilding(t.id) && n.startsWith(\`buy_\`) && !n.startsWith(\`buy_mm_\`) && !n.startsWith(\`buy_pokeitem_\`) && n !== \`buy_medikit\`) {`,
    `  if ((isGiftShopBuilding(t.id) || isExpansionBuildingId(t.id)) && n.startsWith(\`buy_\`) && !n.startsWith(\`buy_mm_\`) && !n.startsWith(\`buy_pokeitem_\`) && n !== \`buy_medikit\`) {`
  );

  assertReplace(
    'Handle all expansion location choice outcomes in Uu()',
    `    case \`hire_kneipenschlaeger\`: {`,
    `    case \`thiel_pfandbons\`: {
      let _cash = Math.max(0, Number(i._plfLastPfandbonCash) || 220);
      delete i._plfLastPfandbonCash;
      if (((i.energy = Math.max(0, i.energy - 12)), !r))
        return {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`♻️ Pfandbon-Jagd knapp vorbei\`,
          text: \`Die Rückgabe am Container hat gerade dichtgemacht – versuch es gleich nochmal!\`,
        };
      return (
        (i.cleanMoney += _cash),
        du(e, \`♻️ \${i.name} sammelt Pfandbons beim Bahnwärter Thiel (+\${_cash} € 💚)!\`),
        {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`♻️ Pfandbons abgeräumt! (+\${_cash} € 💚)\`,
          text: \`Sauberes Kleingeld aus der Container-Kulturbühne direkt auf dein Konto!\`,
        }
      );
    }
    case \`thiel_buy_mate\`: {
      let _cost = Math.round(85 * o);
      return (
        bu(i, _cost),
        healPlayer(i, 25),
        (i.stepsLeft = (i.stepsLeft || 0) + 4),
        F.cashRegister(),
        du(e, \`🧉 \${i.name} trinkt einen Mate-Spritz beim Bahnwärter Thiel (+25 HP, +4 Schritte)!\`),
        {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`🧉 Mate-Spritz zischt! (+25 HP & +4 Schritte)\`,
          text: \`Frisch belebt für die nächste Tour durch München!\`,
          instantToast: !0,
          toastBadges: [\`🩺 +25 HP\`, \`👟 +4 Schr.\`, \`-\${_cost} €\`],
        }
      );
    }
    case \`thiel_graffiti\`: {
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
    }
    case \`thiel_waggon_date\`: {
      let _cost = Math.round(120 * o);
      bu(i, _cost);
      let _schep = Math.random() < 0.65;
      _schep && (i.schepperlingeTurns = Math.max(i.schepperlingeTurns || 0, 3));
      let _lv = hu(e, i, 240);
      return (
        F.loveFanfare(),
        du(e, \`🚋 \${i.name} feiert ein U-Bahn-Waggon-Date beim Thiel (+\${_lv} ❤️\${_schep ? \`, 🦋 Schepperlinge!\` : \`\`})!\`),
        {
          speaker: a.name,
          portrait: a.portrait,
          headline: \`🚋 U-Bahn-Waggon-Date unterm Lichterketten-Himmel! (+\${_lv} ❤️)\`,
          text: _schep
            ? \`Es kribbelt gewaltig: 🦋 Schepperlinge-Buff (+25 % für 3 Runden) aktiviert!\`
            : \`Unvergesslicher Abend über den Gleisen des Viehhofs!\`,
          instantToast: !0,
          toastBadges: [\`❤️ +\${_lv}\`, ...(_schep ? [\`🦋 Buff 3 Rd.\`] : []), \`-\${_cost} €\`],
        }
      );
    }
    case \`sonebite_handstand\`: {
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
    }
    case \`therme_vital_oase\`: {
      let _cost = Math.round(140 * o);
      bu(i, _cost);
      i.hp = 100;
      healAllPokemonAndCrewBattleHp(i);
      if (i.gangRoster && typeof i.gangRoster === \`object\`) {
        for (let _gm of Object.values(i.gangRoster)) {
          _gm && typeof _gm === \`object\` && _gm.maxHp != null && (_gm.hp = _gm.maxHp);
        }
      }
      F.loveFanfare();
      du(e, \`♨️ \${i.name} regeneriert in der Vital-Oase der Therme Erding (100 HP, Crew & Pokémon geheilt)!\`);
      return {
        speaker: t.npcName,
        portrait: t.npcPortrait,
        headline: \`♨️ Vollständige Erholung in der Vital-Oase!\`,
        text: \`Du, deine Crew und alle Pokémon sind wieder bei 100 % Kampf-Fitness!\`,
        instantToast: !0,
        toastBadges: [\`🩺 100 HP\`, \`🐾 Team geheilt\`, \`-\${_cost} €\`],
      };
    }
    case \`therme_poolbar_date\`: {
      let _cost = Math.round(160 * o);
      bu(i, _cost);
      healPlayer(i, 20);
      let _lv = hu(e, i, 285);
      return (
        F.loveFanfare(),
        du(e, \`🍹 \${i.name} genießt ein Poolbar-Date in der Therme Erding (+\${_lv} ❤️, +20 HP)!\`),
        {
          speaker: a.name,
          portrait: a.portrait,
          headline: \`🍹 Tropisches Poolbar-Date unter Palmen! (+\${_lv} ❤️ & +20 HP)\`,
          text: \`Cocktails im warmen Thermalwasser – besser als jede Urlaubs-Postkarte!\`,
          instantToast: !0,
          toastBadges: [\`❤️ +\${_lv}\`, \`🩺 +20 HP\`, \`-\${_cost} €\`],
        }
      );
    }
    case \`hire_kneipenschlaeger\`: {`
  );

  assertReplace(
    'Route 4 new customChallenge minigames inside Mf()',
    `    case \`friend_quest\`:
      Bd = vl(o, n.questId, r, (e) => {
        s(e.won, \`\${e.headline}\\n\${e.summary}\`);
      });
  }`,
    `    case \`friend_quest\`:
      Bd = vl(o, n.questId, r, (e) => {
        s(e.won, \`\${e.headline}\\n\${e.summary}\`);
      });
      break;
    case \`ice_bath_ritual\`:
      Bd = launchIceBathMini(o, r, { sound: F, portraits: k }, (res) => {
        s(res.won, res.summary);
      });
      break;
    case \`pfandbon_hunt\`:
      Bd = launchPfandbonMini(o, r, { sound: F, portraits: k }, (res) => {
        r._plfLastPfandbonCash = res?.cashPrize || 220;
        s(res.won, res.summary);
      });
      break;
    case \`handstand_class\`:
      Bd = launchHandstandMini(o, r, { sound: F, portraits: k }, (res) => {
        s(res.won, res.summary);
      });
      break;
    case \`therme_spanner\`:
      Bd = launchThermeSpannerMini(o, r, { sound: F, portraits: k }, (res) => {
        s(res.won, res.summary);
      });
      break;
  }`
  );

  // ============================================================================
  // 6. REMOVE HIMMIHBEERE (🍓) & WIRE HOLISTIC GBA POKÉMON BATTLE ENGINE
  // ============================================================================
  assertReplace(
    'Remove berry emoji from #top-poke-hud initial HTML',
    `<button id="top-poke-hud" class="top-pill-btn" title="Poké-Inventar &amp; Pokédex öffnen">🔴 0 · 🔵 0 · 🍓 0</button>`,
    `<button id="top-poke-hud" class="top-pill-btn" title="Poké-Inventar &amp; Pokédex öffnen">🔴 0 · 🔵 0</button>`
  );

  assertReplace(
    'Remove berry emoji from #top-poke-hud update in vf()',
    `    const _pb = e.pokeballs || { pokeball: 0, superball: 0, berry: 0 };
    _tph.textContent = \`🔴 \${_pb.pokeball || 0} · 🔵 \${_pb.superball || 0} · 🍓 \${_pb.berry || 0}\`;`,
    `    const _pb = e.pokeballs || { pokeball: 0, superball: 0 };
    _tph.textContent = \`🔴 \${_pb.pokeball || 0} · 🔵 \${_pb.superball || 0}\`;`
  );

  assertReplace(
    'Remove berry emoji and update pokeball icon on #hud-open-pokebox',
    `<button id="hud-open-pokebox" class="cockpit-mini-pill pokemon-slot-pill" title="Pokémon-Box &amp; Team (\${(e.activePokemon || []).length}/2)">🔴 \${(e.activePokemon || []).length}/2 · ⚪\${e.pokeballs?.pokeball || 0} 🔵\${e.pokeballs?.superball || 0} 🍓\${e.pokeballs?.berry || 0}</button>`,
    `<button id="hud-open-pokebox" class="cockpit-mini-pill pokemon-slot-pill" title="Pokémon-Box &amp; Team (\${(e.activePokemon || []).length}/2)">🔴 \${(e.activePokemon || []).length}/2 · 🔴\${e.pokeballs?.pokeball || 0} 🔵\${e.pokeballs?.superball || 0}</button>`
  );

  replaceAllSafe(
    'Rename Poké-Shop title without Himmihbeeren',
    '🔴 Pokébälle, Superbälle & Himmihbeeren',
    '🔴 Pokébälle & Superbälle'
  );

  assertReplace(
    'Wire _plfLaunchPokemonCatch to launchPokemonGbaBattle (wild mode)',
    `  const _pc = launchPokemonCatchMini(card, pl, { pokeId, biomeLabel }, { sound: F, portraits: k }, (res) => {
    window.__PLF_LAST_POKE_CATCH__ = res;
    af();
    if (!$) return;
    if (res?.caught) {
      const addRes = addCaughtPokemon(pl, pokeId);
      if (spawn) respawnWildPokemon($, spawn.id, H, ee, ad);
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
      if (spawn) respawnWildPokemon($, spawn.id, H, ee, ad);
      gu($); vf();
    }
  });`,
    `  const _pc = launchPokemonGbaBattle(card, pl, { mode: 'wild', pokeId, biome: biomeLabel, biomeLabel }, { sound: F, portraits: k, onHudSync: () => { if ($) { gu($); vf(); } } }, (res) => {
    window.__PLF_LAST_POKE_CATCH__ = res;
    af();
    if (!$) return;
    if (res?.paydayCash > 0) {
      pl.cleanMoney += res.paydayCash;
      du($, \`💰 Mauzis Zahltag!: +\${res.paydayCash} € 💚!\`);
    }
    const _lvlNote = Array.isArray(res?.levelUps) && res.levelUps.length
      ? \`\\n⬆️ Level-Up: \${res.levelUps.map((u) => \`\${u.name || POKEMON_CATALOG[u.id]?.name || u.id} Lv.\${u.level}\`).join(', ')}!\`
      : '';
    if (Array.isArray(res?.levelUps) && res.levelUps.length) {
      du($, \`⬆️ \${pl.name}s Team Level-Up: \${res.levelUps.map((u) => \`\${u.name || POKEMON_CATALOG[u.id]?.name || u.id} Lv.\${u.level}\`).join(', ')}!\`);
    }
    if (spawn) respawnWildPokemon($, spawn.id, H, ee, ad);
    window.__PLF_ACTIVE_POKEMON__ = pl.activePokemon || [];
    if (res?.caught) {
      const addRes = res.alreadyAddedToBox ? (res.addRes || { alreadyOwned: false, bonusCash: 0, autoEquipped: false }) : addCaughtPokemon(pl, pokeId);
      du($, \`🔴 \${pl.name} fängt \${POKEMON_CATALOG[pokeId]?.name || pokeId}!\`);
      gu($); vf();
      Ff({
        speaker: POKEMON_CATALOG[pokeId]?.name || pokeId,
        portrait: pl.portrait,
        headline: addRes.alreadyOwned
          ? \`\${POKEMON_CATALOG[pokeId]?.emoji || '⚡'} Bereits in der Box! (+\${addRes.bonusCash} € 💚)\`
          : \`\${POKEMON_CATALOG[pokeId]?.emoji || '⚡'} \${POKEMON_CATALOG[pokeId]?.name || pokeId} gefangen!\`,
        text: (addRes.alreadyOwned
          ? \`Du hast \${POKEMON_CATALOG[pokeId]?.name} schon – es gibt +\${addRes.bonusCash} € Forschungs-Bonus!\`
          : addRes.autoEquipped
            ? \`Direkt in dein aktives Team aufgenommen (\${pl.activePokemon.length}/2)!\`
            : \`Sicher in der Sendlinger Pokémon-Box gelagert.\`) + _lvlNote,
      });
    } else if (res?.defeatedWild) {
      pl.cleanMoney += 45;
      const _xpText = res.xpGain ? \` +\${res.xpGain} XP\` : '';
      du($, \`⚔️ \${pl.name} besiegt wildes \${POKEMON_CATALOG[pokeId]?.name || pokeId} (+45 € 💚\${_xpText})!\`);
      gu($); vf();
      Ff({
        speaker: POKEMON_CATALOG[pokeId]?.name || pokeId,
        portrait: pl.portrait,
        headline: \`⚔️ Wildes \${POKEMON_CATALOG[pokeId]?.name || pokeId} besiegt! (+45 € 💚)\`,
        text: \`Stark gekämpft!\${_xpText ? \` Dein Team erhält\${_xpText}.\` : ''}\${_lvlNote}\`,
      });
    } else if (res?.fled) {
      du($, \`💨 \${pl.name} entkommt dem wilden \${POKEMON_CATALOG[pokeId]?.name || pokeId}.\`);
      gu($); vf();
    } else {
      gu($); vf();
    }
  });`
  );

  assertReplace(
    'Wire _plfLaunchPokemonDuel to launchPokemonGbaBattle (trainer mode)',
    `  const _pd = launchPokemonDuelMini(card, pl, {}, { sound: F, portraits: k }, (res) => {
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
  });`,
    `  const _pd = launchPokemonGbaBattle(card, pl, { mode: 'trainer', encounterName: 'Team-Rocket-Duo' }, { sound: F, portraits: k, onHudSync: () => { if ($) { gu($); vf(); } } }, (res) => {
    window.__PLF_LAST_POKE_DUEL__ = res;
    af();
    if (!$) return;
    const _lvlNote = Array.isArray(res?.levelUps) && res.levelUps.length
      ? \`\\n⬆️ Level-Up: \${res.levelUps.map((u) => \`\${u.name || POKEMON_CATALOG[u.id]?.name || u.id} Lv.\${u.level}\`).join(', ')}!\`
      : '';
    if (Array.isArray(res?.levelUps) && res.levelUps.length) {
      du($, \`⬆️ \${pl.name}s Team Level-Up: \${res.levelUps.map((u) => \`\${u.name || POKEMON_CATALOG[u.id]?.name || u.id} Lv.\${u.level}\`).join(', ')}!\`);
    }
    if (res?.won) {
      const bonus = 160 + (res.paydayBonus || res.paydayCash || 0);
      pl.cleanMoney += bonus;
      const lv = hu($, pl, 140);
      du($, \`⚔️ \${pl.name} gewinnt gegen das Team-Rocket-Duo (+\${bonus} € 💚 & +\${lv} ❤️)!\`);
      gu($); vf();
      Ff({
        speaker: pl.name,
        portrait: pl.portrait,
        headline: \`🏆 POKÉMON-DUELL GEWONNEN! (+\${bonus} € 💚)\`,
        text: \`Starkes Teamplay gegen das Team-Rocket-Duo! +\${lv} ❤️ Liebhaber-Punkte!\${_lvlNote}\`,
      });
    } else if (res?.fled) {
      du($, \`💨 \${pl.name} zieht sich aus dem Kampf gegen das Team-Rocket-Duo zurück.\`);
      gu($); vf();
    } else {
      const dmgRes = applyPlayerDamage($, pl, 10, 'Pokémon-Duell', (m) => du($, m), getPlayerBuddyPerks(pl));
      gu($); vf();
      Ff({
        speaker: 'Team-Rocket-Duo',
        portrait: pl.portrait,
        headline: dmgRes.knockedOut ? '🏥 K.O. – Notaufnahme!' : '😅 Duell knapp verloren (−10 HP)',
        text: (dmgRes.knockedOut ? dmgRes.koSummary : 'Trainiere dein Team oder fange stärkere Gen-1-Begleiter!') + _lvlNote,
      });
    }
  });`
  );

  assertReplace(
    'Allow wild Pokémon battle on interact (E/Enter) even with 0 balls',
    `      let _wp = findNearbyWildPokemon(e, a, 1.65);
      if (_wp) {
        if ((a.pokeballs?.pokeball || 0) > 0 || (a.pokeballs?.superball || 0) > 0) {
          _plfLaunchPokemonCatch(_wp);
          return;
        }
        this.spawnFloatingPopup(o, s, \`🔴 Keine Pokébälle! (Flohmarkt / Pfandhaus / Strand)\`, \`#f87171\`);
        return;
      }`,
    `      let _wp = findNearbyWildPokemon(e, a, 1.65);
      if (_wp) {
        _plfLaunchPokemonCatch(_wp);
        return;
      }`
  );

  assertReplace(
    'Allow wild Pokémon auto-encounter even with 0 balls',
    `        if (this.lastWildPokeZoneKey !== _wpKey && S > 5e-4 && !document.querySelector(\`#plf-modal-backdrop\`)) {
          this.lastWildPokeZoneKey = _wpKey;
          if ((n.pokeballs?.pokeball || 0) > 0 || (n.pokeballs?.superball || 0) > 0) {
            (zd?.pressedKeys?.clear?.(),
              (this.playerSpeed = 0),
              (this.velX = 0),
              (this.velY = 0),
              (this.isDrifting = !1),
              _plfLaunchPokemonCatch(_wpAuto));
          } else {
            this.spawnFloatingPopup(n.wx, n.wy, \`🔴 Keine Pokébälle! (Flohmarkt / Pfandhaus / Strand)\`, \`#f87171\`);
          }
        }`,
    `        if (this.lastWildPokeZoneKey !== _wpKey && S > 5e-4 && !document.querySelector(\`#plf-modal-backdrop\`)) {
          this.lastWildPokeZoneKey = _wpKey;
          (zd?.pressedKeys?.clear?.(),
            (this.playerSpeed = 0),
            (this.velX = 0),
            (this.velY = 0),
            (this.isDrifting = !1),
            _plfLaunchPokemonCatch(_wpAuto));
        }`
  );

  assertReplace(
    'Update wild Pokémon map HUD pill to allow battle with 0 balls',
    `      let _wpHud = findNearbyWildPokemon(t, r, 1.65);
      if (_wpHud) {
        let _hasBall = (r.pokeballs?.pokeball || 0) > 0 || (r.pokeballs?.superball || 0) > 0,
          _wpName = POKEMON_CATALOG[_wpHud.pokeId]?.name || \`Pokémon\`;
        (this.drawHudPill(
          e,
          16,
          l,
          _hasBall ? \`🔴 Wildes \${_wpName}  ·  [E / Enter] Fangen!\` : \`🔴 Wildes \${_wpName}  ·  Keine Pokébälle!\`,
          _hasBall ? \`#4ade80\` : \`#f87171\`,
          \`rgba(15, 20, 29, 0.9)\`
        ),
          (l += 36));
      }`,
    `      let _wpHud = findNearbyWildPokemon(t, r, 1.65);
      if (_wpHud) {
        let _wpName = POKEMON_CATALOG[_wpHud.pokeId]?.name || \`Pokémon\`;
        (this.drawHudPill(
          e,
          16,
          l,
          \`⚔️ Wildes \${_wpName}  ·  [E / Enter] Kampf!\`,
          \`#4ade80\`,
          \`rgba(15, 20, 29, 0.9)\`
        ),
          (l += 36));
      }`
  );

  assertReplace(
    'Allow wild Pokémon cockpit button click even with 0 balls',
    `      m
        ? Cf(m)
        : _wpCockpit &&
          ((e.pokeballs?.pokeball || 0) > 0 || (e.pokeballs?.superball || 0) > 0
            ? _plfLaunchPokemonCatch(_wpCockpit)
            : cd.spawnFloatingPopup(
                e.wx ?? e.x + 0.5,
                e.wy ?? e.y + 0.5,
                \`🔴 Keine Pokébälle! (Flohmarkt / Pfandhaus / Strand)\`,
                \`#f87171\`
              ));`,
    `      m ? Cf(m) : _wpCockpit && _plfLaunchPokemonCatch(_wpCockpit);`
  );

  assertReplace(
    'Heal Pokémon/crew battle HP in hotel_lazarett_',
    `    healPlayer(i, 100);
    i.gangMoraleBuffTurns = Math.max(i.gangMoraleBuffTurns || 0, 3);`,
    `    healPlayer(i, 100);
    healAllPokemonAndCrewBattleHp(i);
    i.gangMoraleBuffTurns = Math.max(i.gangMoraleBuffTurns || 0, 3);`
  );

  assertReplace(
    'Heal Pokémon/crew battle HP in dinner_1930',
    `    case \`dinner_1930\`:
      healPlayer(i, 40);`,
    `    case \`dinner_1930\`:
      healPlayer(i, 40);
      healAllPokemonAndCrewBattleHp(i);`
  );

  // ============================================================================
  // 7. V2.8 BANDENKAMPF RANDOM ROUTER, 3-WAY CYCLE, 80+ HINT & TEST HOOKS
  // ============================================================================
  assertReplace(
    'Import rollBandenkampfBattleStyle from ./features/gangCombat.js',
    `import { launchGangCombat } from './features/gangCombat.js';`,
    `import { launchGangCombat, rollBandenkampfBattleStyle } from './features/gangCombat.js';`
  );

  assertReplace(
    'Pass portraits and onHudSync into turf_gang_fight launchGangCombat call',
    `    case \`turf_gang_fight\`:
      Bd = launchGangCombat(
        o,
        r,
        { faction: 'rival_gang', severity: 3, arena: n.arena || 'harbor', title: n.title || '⚔️ REVIER-BANDENKAMPF!' },
        { weaponsCatalog: de, weaponImages: j, drawCharacter: Tt, sound: F },`,
    `    case \`turf_gang_fight\`:
      Bd = launchGangCombat(
        o,
        r,
        { faction: 'rival_gang', severity: 3, arena: n.arena || 'harbor', title: n.title || '⚔️ REVIER-BANDENKAMPF!' },
        { weaponsCatalog: de, weaponImages: j, drawCharacter: Tt, sound: F, portraits: k, onHudSync: () => { if ($) { gu($); vf(); } } },`
  );

  assertReplace(
    'Update _launchAlternatingFight to 3-way rotation and pass portraits/onHudSync',
    `function _launchAlternatingFight(modalEl, player, severity, opts, cb) {
  let faction = opts?.faction || (opts?.directNpcFight ? 'shopkeeper' : 'police');
  let useGrid = opts?.forceGangCombat || ($.combatModeToggle = !$.combatModeToggle);
  if (useGrid) {
    return launchGangCombat(
      modalEl,
      player,
      { faction, severity, title: opts?.title, subtitle: opts?.subtitle, arena: opts?.arena },
      { weaponsCatalog: de, weaponImages: j, drawCharacter: Tt, sound: F },
      cb
    );
  }
  return Di(modalEl, player, severity, Wl(player), cb, { ...opts, faction });
}`,
    `function _launchAlternatingFight(modalEl, player, severity, opts, cb) {
  let faction = opts?.faction || (opts?.directNpcFight ? 'shopkeeper' : 'police');
  $.combatCycle = (($.combatCycle || 0) + 1) % 3;
  let useGrid = opts?.forceGangCombat || $.combatCycle !== 0;
  if (useGrid) {
    return launchGangCombat(
      modalEl,
      player,
      { faction, severity, title: opts?.title, subtitle: opts?.subtitle, arena: opts?.arena },
      { weaponsCatalog: de, weaponImages: j, drawCharacter: Tt, sound: F, portraits: k, onHudSync: () => { if ($) { gu($); vf(); } } },
      cb
    );
  }
  return Di(modalEl, player, severity, Wl(player), cb, { ...opts, faction });
}`
  );

  assertReplace(
    'Pass portraits and onHudSync into __PLF_TRIGGER_STREET_GANG__ launchGangCombat call',
    `      Bd = launchGangCombat(card2, _pl, { faction: def.faction, arena, severity: Math.max(2, Math.min(4, 2 + (_pl.wantedLevel > 2 ? 1 : 0))), enemyCount: 4, title: \`\${def.emoji} \${def.name.toUpperCase()}!\` }, { weaponsCatalog: de, weaponImages: j, drawCharacter: Tt, sound: F }, (res) => {`,
    `      Bd = launchGangCombat(card2, _pl, { faction: def.faction, arena, severity: Math.max(2, Math.min(4, 2 + (_pl.wantedLevel > 2 ? 1 : 0))), enemyCount: 4, title: \`\${def.emoji} \${def.name.toUpperCase()}!\` }, { weaponsCatalog: de, weaponImages: j, drawCharacter: Tt, sound: F, portraits: k, onHudSync: () => { if ($) { gu($); vf(); } } }, (res) => {`
  );

  assertReplace(
    'Fix legacy 90+ text in Fähigkeiten-Automat Endboss hint',
    `Mindestens <strong>zwei deiner drei Fähigkeiten müssen auf 90+ Punkten</strong> sein!`,
    `Mindestens <strong>zwei deiner drei Fähigkeiten müssen auf 80+ Punkten</strong> sein!`
  );

  assertReplace(
    'Expose window.__PLF_PORTRAITS__ and window.__PLF_HUD_SYNC__ before window.__PLF_API__',
    `window.__PLF_API__ = {`,
    `window.__PLF_PORTRAITS__ = k;
window.__PLF_HUD_SYNC__ = () => { if ($) { gu($); vf(); } };
window.__PLF_API__ = {`
  );

  assertReplace(
    'Default launchGangCombatTest to grid style and add GBA/random style helpers',
    `  launchGangCombatTest: (opts = {}) => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchGangCombat(card, fu($), opts, { weaponsCatalog: de, weaponImages: j, drawCharacter: Tt, sound: F }, (res) => { window.__PLF_LAST_COMBAT__ = res; af(); });
    return true;
  },`,
    `  launchGangCombatTest: (opts = {}) => {
    if (!$) return null;
    const _normOpts = typeof opts === 'string' ? { arena: opts, battleStyle: 'grid' } : { battleStyle: 'grid', ...(opts || {}) };
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchGangCombat(card, fu($), _normOpts, { weaponsCatalog: de, weaponImages: j, drawCharacter: Tt, sound: F, portraits: k, onHudSync: () => { if ($) { gu($); vf(); } } }, (res) => { window.__PLF_LAST_COMBAT__ = res; af(); });
    return true;
  },
  launchGbaGangCombatTest: (opts = {}) => {
    if (!$) return null;
    const _normOpts = { ...(typeof opts === 'string' ? { faction: opts } : (opts || {})), battleStyle: 'gba' };
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchGangCombat(card, fu($), _normOpts, { weaponsCatalog: de, weaponImages: j, drawCharacter: Tt, sound: F, portraits: k, onHudSync: () => { if ($) { gu($); vf(); } } }, (res) => { window.__PLF_LAST_COMBAT__ = res; af(); });
    return true;
  },
  sampleRandomBandenkampfStyles: (n = 12) => Array.from({ length: n }, () => rollBandenkampfBattleStyle()),`
  );

  // ============================================================================
  // 8. VERSION BUMP (v2.5/v2.7 -> v2.8) & PLAYWRIGHT TEST HOOKS ON window.__PLF_API__
  // ============================================================================
  replaceAllSafe('Bump version strings v2.5 -> v2.8', 'v2.5', 'v2.8');
  replaceAllSafe('Bump version strings v2.7 -> v2.8', 'v2.7', 'v2.8');
  replaceAllSafe('Bump Version 2.5 -> Version 2.8', 'Version 2.5', 'Version 2.8');
  replaceAllSafe('Bump Version 2.7 -> Version 2.8', 'Version 2.7', 'Version 2.8');

  assertReplace(
    'Expose V2.6-V2.7 Playwright test hooks on window.__PLF_API__',
    `  getWildPokemonInfo: () => $ ? ({ count: ($.wildPokemonSpawns || []).length, spawns: ($.wildPokemonSpawns || []).map(s => ({ id: s.id, pokeId: s.pokeId, wx: s.wx, wy: s.wy, heading: s.heading, walkPhase: s.walkPhase, tile: H[Math.floor(s.wy)]?.[Math.floor(s.wx)] })) }) : null,
};`,
    `  launchGbaWildBattleTest: (pokeId = 'pikachu') => { if (!$) return null; _plfLaunchPokemonCatch(pokeId); return true; },
  launchGbaTrainerBattleTest: () => { if (!$) return null; _plfLaunchPokemonDuel(fu($)); return true; },
  launchIceBathTest: () => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchIceBathMini(card, fu($), { sound: F, portraits: k }, (res) => { window.__PLF_LAST_ICE_BATH__ = res; af(); });
    return true;
  },
  launchPfandbonTest: () => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchPfandbonMini(card, fu($), { sound: F, portraits: k }, (res) => { window.__PLF_LAST_PFANDBON__ = res; af(); });
    return true;
  },
  launchHandstandTest: () => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchHandstandMini(card, fu($), { sound: F, portraits: k }, (res) => { window.__PLF_LAST_HANDSTAND__ = res; af(); });
    return true;
  },
  launchThermeSpannerTest: () => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchThermeSpannerMini(card, fu($), { sound: F, portraits: k }, (res) => { window.__PLF_LAST_THERME_SPANNER__ = res; af(); });
    return true;
  },
  getMapInfo: () => ({
    ayahuasca: ee.find((b) => b.id === 'ayahuasca'),
    airport_sued: ee.find((b) => b.id === 'airport_sued'),
    bahnwaerter_thiel: ee.find((b) => b.id === 'bahnwaerter_thiel'),
    sonebite: ee.find((b) => b.id === 'sonebite'),
    therme_erding: ee.find((b) => b.id === 'therme_erding'),
    gridRows: H,
  }),
  getWildPokemonInfo: () => $ ? ({ count: ($.wildPokemonSpawns || []).length, spawns: ($.wildPokemonSpawns || []).map(s => ({ id: s.id, pokeId: s.pokeId, wx: s.wx, wy: s.wy, heading: s.heading, walkPhase: s.walkPhase, tile: H[Math.floor(s.wy)]?.[Math.floor(s.wx)] })) }) : null,
};`
  );

  return { code, applied, skipped };
}

function main() {
  const dryRun = process.env.PLF_DRY_RUN === '1';
  const input = fs.readFileSync(DEFAULT_TARGET_PATH, 'utf8');
  const { code, applied, skipped } = applyV2M9Patches(input);
  if (dryRun) {
    console.log(`\n[DRY RUN] Would apply ${applied} V2-M9 patches (${skipped} skipped) to ${DEFAULT_TARGET_PATH} (disk untouched).`);
    return;
  }
  fs.writeFileSync(DEFAULT_TARGET_PATH, code, 'utf8');
  console.log(`\nDone! Applied ${applied} V2-M9 patches (${skipped} skipped) to ${DEFAULT_TARGET_PATH}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main();
}
