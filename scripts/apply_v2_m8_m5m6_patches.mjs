import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const DEFAULT_TARGET_PATH = path.resolve('src/legacyGame.js');

export function applyV2M8Patches(inputCode, { log = console.log } = {}) {
  let code = inputCode;
  let applied = 0;
  let skipped = 0;

  function assertReplace(label, target, replacement) {
    if (code.includes(replacement)) {
      skipped++;
      log(`• [V2-M8-skip] ${label} (already applied)`);
      return;
    }
    if (code.includes(target)) {
      const idx = code.indexOf(target);
      code = code.slice(0, idx) + replacement + code.slice(idx + target.length);
      applied++;
      log(`✓ [V2-M8-${applied}] ${label}`);
      return;
    }
    throw new Error(
      `V2-M8 PATCH FAILED [${label}]: target not found!\n--- TARGET ---\n${target.slice(0, 360)}`
    );
  }

  function replaceAllSafe(label, target, replacement) {
    const parts = code.split(target);
    if (parts.length <= 1) {
      skipped++;
      log(`• [V2-M8-skip] ${label} (0 matches)`);
      return 0;
    }
    code = parts.join(replacement);
    applied++;
    log(`✓ [V2-M8-${applied}] ${label} (${parts.length - 1}x)`);
    return parts.length - 1;
  }

  function replaceRegion(label, startMarker, endMarker, markerCheck, expectedSubstrings, replacement) {
    if (code.includes(markerCheck)) {
      skipped++;
      log(`• [V2-M8-skip] ${label} (already applied)`);
      return;
    }
    const startIdx = code.indexOf(startMarker);
    if (startIdx === -1) {
      throw new Error(`V2-M8 PATCH FAILED [${label}]: start marker not found!\n${startMarker}`);
    }
    const endIdx = code.indexOf(endMarker, startIdx + startMarker.length);
    if (endIdx === -1) {
      throw new Error(`V2-M8 PATCH FAILED [${label}]: end marker not found!\n${endMarker}`);
    }
    const region = code.slice(startIdx, endIdx);
    for (const sub of expectedSubstrings) {
      if (!region.includes(sub)) {
        throw new Error(
          `V2-M8 PATCH FAILED [${label}]: expected sanity substring missing: ${sub}`
        );
      }
    }
    code = code.slice(0, startIdx) + replacement + code.slice(endIdx);
    applied++;
    log(`✓ [V2-M8-${applied}] ${label}`);
  }

  // ============================================================================
  // 1. IMPORTS (Moorhuhn V2 + Pop-Art Backdrops)
  // ============================================================================
  assertReplace(
    'Import launchMoorhuhnV2 and popArtBackdrops helpers',
    `import { launchBankRobberyV2 } from './features/bankRobberyV2.js';`,
    `import { launchBankRobberyV2 } from './features/bankRobberyV2.js';
import { launchMoorhuhnV2 } from './features/moorhuhnV2.js';
import {
  drawLaserHeistBackdrop,
  drawWiretapBackdrop,
  drawCounterfeitPressBackdrop,
  drawPostzugBackdrop,
  drawWeldingBackdrop,
  drawPoliceChaseBackdrop,
  drawTetrisBackdrop,
  drawFriendQuestBackdrop,
} from './features/popArtBackdrops.js';`
  );

  // ============================================================================
  // 2. PRIORITY #1 — FIX BRAUKÜCHE & ALL Lr() MICROCHALLENGES WIN BUG
  //    Root cause: function S(e, t) shadowed outer DOM host parameter t in Lr(t, n, r, i),
  //    causing t.querySelector('.modal-body') to throw TypeError before _endBar or
  //    auto-advance timeout could run!
  // ============================================================================
  assertReplace(
    'Capture _mcHost in Lr() and fix S(e, t) shadowing + RAF stop + Enter/Space exit + 2.4s fallback',
    `    function S(e, t) {
      f ||
        b ||
        ((f = !0),
        (_.textContent = e ? \`✅ GESCHAFFT!\` : \`❌ VERGEIGT!\`),
        (_.style.color = e ? \`#34d399\` : \`#f87171\`),
        e ? F.loveFanfare() : F.siren(),
        (() => {
          const _resPayload = { won: e, performanceRatio: Math.max(0, Math.min(1, t)) };
          let _dispatched = false;
          const _done = () => { if (_dispatched || b) return; _dispatched = true; i(_resPayload); };
          const _endBar = document.createElement('div');
          _endBar.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-top:8px; padding:9px 14px; border-radius:10px; background:rgba(15,23,42,0.96); border:2.5px solid ' + (e ? '#10b981' : '#ef4444') + ';';
          _endBar.innerHTML = '<span style="font-weight:800; color:' + (e ? '#4ade80' : '#fca5a5') + ';">' + (e ? '✅ Geschafft!' : '❌ Leider nicht geschafft!') + '</span><button type="button" id="mc-exit-btn" data-plf-finish-exit="1" class="btn ' + (e ? 'btn-emerald' : 'btn-amber') + '" style="padding:8px 18px; font-weight:900;">🚪 EXIT / Weiter [ENTER]</button>';
          t.querySelector('.modal-body')?.appendChild(_endBar);
          _endBar.querySelector('#mc-exit-btn')?.addEventListener('click', _done);
          x = window.setTimeout(_done, 1600);
        })());
    }`,
    `    const _mcHost = t;
    let _mcExitKey = null;
    h.push(() => {
      _mcExitKey && (window.removeEventListener('keydown', _mcExitKey), (_mcExitKey = null));
    });
    function S(e, _ratio) {
      f ||
        b ||
        ((f = !0),
        p && (cancelAnimationFrame(p), (p = 0)),
        (_.textContent = e ? \`✅ GESCHAFFT!\` : \`❌ VERGEIGT!\`),
        (_.style.color = e ? \`#34d399\` : \`#f87171\`),
        e ? F.loveFanfare() : F.siren(),
        (() => {
          const _safeRatio = Number.isFinite(_ratio) ? _ratio : 0;
          const _resPayload = { won: e, performanceRatio: Math.max(0, Math.min(1, _safeRatio)) };
          let _dispatched = false;
          const _endedAt = Date.now();
          const _done = () => {
            if (_dispatched || b) return;
            _dispatched = true;
            x !== null && (clearTimeout(x), (x = null));
            _mcExitKey && (window.removeEventListener('keydown', _mcExitKey), (_mcExitKey = null));
            i(_resPayload);
          };
          _mcExitKey = (ev) => {
            if (!f || ev.repeat) return;
            const isEnter = ev.key === 'Enter';
            const isSpace = ev.code === 'Space' || ev.key === ' ';
            if (isEnter || (isSpace && Date.now() - _endedAt > 180)) {
              ev.preventDefault();
              _done();
            }
          };
          window.addEventListener('keydown', _mcExitKey);
          const _endBar = document.createElement('div');
          _endBar.id = 'mc-exit-bar';
          _endBar.style.cssText = 'position:absolute; left:18px; right:18px; bottom:14px; z-index:45; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; padding:10px 16px; border-radius:10px; background:rgba(15,23,42,0.96); border:3px solid ' + (e ? '#10b981' : '#ef4444') + '; box-shadow:0 4px 0 #090d16;';
          _endBar.innerHTML = '<span style="font-weight:900; letter-spacing:0.02em; color:' + (e ? '#4ade80' : '#fca5a5') + ';">' + (e ? '✅ Geschafft! Weiter zur Belohnung…' : '❌ Leider nicht geschafft!') + '</span><button type="button" id="mc-exit-btn" data-plf-finish-exit="1" class="btn ' + (e ? 'btn-emerald' : 'btn-amber') + '" style="padding:8px 18px; font-weight:900; border:2.5px solid #090d16; box-shadow:0 3px 0 #090d16;">🚪 EXIT / Weiter [ENTER]</button>';
          const _mcWrap = _mcHost.querySelector('#mc-canvas')?.parentElement || _mcHost.querySelector('.modal-body') || _mcHost;
          if (getComputedStyle(_mcWrap).position === 'static') _mcWrap.style.position = 'relative';
          _mcWrap.appendChild(_endBar);
          _endBar.querySelector('#mc-exit-btn')?.addEventListener('click', _done);
          x = window.setTimeout(_done, 2400);
        })());
    }`
  );

  assertReplace(
    'Stop balance_meter RAF loop cleanly after rendering final win/loss frame',
    `        let d = (s / 100) * 306;
        ((g.fillStyle = s > 30 ? \`#10b981\` : \`#ef4444\`),
          g.fillRect(477, 363 - d, 24, d),
          (p = requestAnimationFrame(x)));`,
    `        let d = (s / 100) * 306;
        ((g.fillStyle = s > 30 ? \`#10b981\` : \`#ef4444\`),
          g.fillRect(477, 363 - d, 24, d),
          (!f && (p = requestAnimationFrame(x))));`
  );

  // ============================================================================
  // 3. POLISH Cl() (MOLEKÜL-TETRIS IN BRAUKÜCHE + SMUGGLE BOAT + MOVING TRUCK)
  // ============================================================================
  assertReplace(
    'Add Pop-Art result bar (#tt-exit-btn), Enter/Space exit, and 2.6s fallback to Cl() finish P()',
    `    let N = null;
    function P(e, t) {
      if (b) return;
      ((b = !0), (S = e), (x = t), e ? F.loveFanfare() : F.stealthAlert());
      let n = Math.max(0, g / o),
        i = e ? Math.min(1, 0.78 + n * 0.22) : Math.min(0.68, (m / Math.max(1, a)) * 0.65);
      N = window.setTimeout(() => {
        c || r({ won: e, linesCleared: m, score: h, performanceRatio: Number(i.toFixed(2)) });
      }, 900);
    }`,
    `    const _ttHost = e;
    let N = null,
      _ttExitKey = null;
    function P(_won, _msg) {
      if (b) return;
      ((b = !0), (S = _won), (x = _msg), _won ? F.loveFanfare() : F.stealthAlert());
      const _timeFrac = Math.max(0, g / o),
        _perf = _won ? Math.min(1, 0.78 + _timeFrac * 0.22) : Math.min(0.68, (m / Math.max(1, a)) * 0.65),
        _payload = { won: _won, linesCleared: m, score: h, performanceRatio: Number(_perf.toFixed(2)) },
        _endedAt = Date.now();
      let _ttDispatched = false;
      const _ttDone = () => {
        if (_ttDispatched || c) return;
        _ttDispatched = true;
        N !== null && (clearTimeout(N), (N = null));
        _ttExitKey && (window.removeEventListener('keydown', _ttExitKey), (_ttExitKey = null));
        r(_payload);
      };
      _ttExitKey = (ev) => {
        if (!b || ev.repeat) return;
        const isEnter = ev.key === 'Enter';
        const isSpace = ev.code === 'Space' || ev.key === ' ';
        if (isEnter || (isSpace && Date.now() - _endedAt > 200)) {
          ev.preventDefault();
          _ttDone();
        }
      };
      window.addEventListener('keydown', _ttExitKey);
      const _ttBar = document.createElement('div');
      _ttBar.id = 'tt-exit-bar';
      _ttBar.style.cssText = 'position:absolute; left:18px; right:18px; bottom:14px; z-index:45; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; padding:10px 16px; border-radius:10px; background:rgba(15,23,42,0.96); border:3px solid ' + (_won ? '#10b981' : '#ef4444') + '; box-shadow:0 4px 0 #090d16;';
      _ttBar.innerHTML = '<span style="font-weight:900; color:' + (_won ? '#4ade80' : '#fca5a5') + ';">' + (_won ? '✅ ' + _msg : '❌ ' + _msg) + '</span><button type="button" id="tt-exit-btn" data-plf-finish-exit="1" class="btn ' + (_won ? 'btn-emerald' : 'btn-amber') + '" style="padding:8px 18px; font-weight:900; border:2.5px solid #090d16; box-shadow:0 3px 0 #090d16;">🚪 EXIT / Weiter [ENTER]</button>';
      const _ttWrap = _ttHost.querySelector('#tt-canvas')?.parentElement || _ttHost.querySelector('.modal-body') || _ttHost;
      if (getComputedStyle(_ttWrap).position === 'static') _ttWrap.style.position = 'relative';
      _ttWrap.appendChild(_ttBar);
      _ttBar.querySelector('#tt-exit-btn')?.addEventListener('click', _ttDone);
      N = window.setTimeout(_ttDone, 2600);
    }`
  );

  assertReplace(
    'Hook drawTetrisBackdrop into Cl() canvas render loop W()',
    `      if (((D.fillStyle = \`#0b111d\`), D.fillRect(0, 0, 760, 460), n === \`lab_synthesis\`))
        for (let t = 0; t < 12; t++) {
          let n = 60 + ((t * 63) % 640),
            r = 450 - ((e * 0.045 + t * 47) % 420);
          ((D.fillStyle = \`rgba(34, 211, 238, 0.12)\`),
            D.beginPath(),
            D.arc(n, r, 4 + (t % 4) * 2, 0, Math.PI * 2),
            D.fill());
        }
      else if (n === \`smuggler_cargo\`) {
        ((D.strokeStyle = \`rgba(20, 184, 166, 0.22)\`), (D.lineWidth = 2));
        for (let t = 0; t < 3; t++) {
          D.beginPath();
          for (let n = 0; n <= 760; n += 24) {
            let r = 415 + t * 14 + Math.sin(n / 38 + e / 320 + t) * 5;
            n === 0 ? D.moveTo(n, r) : D.lineTo(n, r);
          }
          D.stroke();
        }
      } else {
        D.fillStyle = \`rgba(245, 158, 11, 0.08)\`;
        for (let e = 0; e < 10; e++) (D.fillRect(28, 45 + e * 40, 16, 20), D.fillRect(716, 45 + e * 40, 16, 20));
      }`,
    `      drawTetrisBackdrop(D, 760, 460, n, performance.now() / 1e3);`
  );

  assertReplace(
    'Clean up _ttExitKey listener in Cl() teardown',
    `      () => {
        (cancelAnimationFrame(C), N !== null && clearTimeout(N), window.removeEventListener(\`keydown\`, V));
      }`,
    `      () => {
        (cancelAnimationFrame(C), N !== null && clearTimeout(N), window.removeEventListener(\`keydown\`, V), _ttExitKey && (window.removeEventListener('keydown', _ttExitKey), (_ttExitKey = null)));
      }`
  );

  // ============================================================================
  // 4. ROUTE MOORHUHN Rr() -> launchMoorhuhnV2
  // ============================================================================
  replaceRegion(
    'Route Rr() (Moorhuhn) to launchMoorhuhnV2',
    `function Rr(e, t, n) {`,
    `\nvar zr = 760,`,
    `launchMoorhuhnV2(\n    e,`,
    [`mh-canvas`, `_mhReady`, `Wiesn-Moorhuhn`],
    `function Rr(e, t, n) {
  return launchMoorhuhnV2(
    e,
    t,
    { F, getPlayer: () => ($ && typeof fu === \`function\` ? fu($) : null) },
    n
  );
}`
  );

  // ============================================================================
  // 5. WIRE V2-M5 POP-ART BACKDROPS INTO LEGACY MINIGAMES
  // ============================================================================
  assertReplace(
    'Wire drawLaserHeistBackdrop into Vc (lh-canvas)',
    `        ae = () => {
          (A.resetTransform(),
            Fc(j, wc, Tc, \`bg_vault\`, 0.56, \`#0f172a\`, \`#020617\`),`,
    `        ae = () => {
          (A.resetTransform(),
            drawLaserHeistBackdrop(j, wc, Tc, b),`
  );

  assertReplace(
    'Wire drawWiretapBackdrop into Uc (wt-canvas)',
    `        H = () => {
          (w.resetTransform(),
            (T.fillStyle = \`#09101b\`),
            T.fillRect(0, 0, wc, Tc),
            Ic(T, 0, 0, wc, Tc, \`rgba(16, 185, 129, 0.06)\`, 1.4, 15),`,
    `        H = () => {
          (w.resetTransform(),
            drawWiretapBackdrop(T, wc, Tc, m),`
  );

  assertReplace(
    'Wire drawCounterfeitPressBackdrop into Wc (cp-canvas)',
    `        H = () => {
          T.resetTransform();
          let e = E.createLinearGradient(0, 0, wc, Tc);
          (e.addColorStop(0, \`#17132b\`),
            e.addColorStop(1, \`#090d16\`),
            (E.fillStyle = e),
            E.fillRect(0, 0, wc, Tc),
            Ic(E, 0, 0, wc, Tc, \`rgba(192, 132, 252, 0.07)\`, 1.5, 15),
            X(E, 26, 305, 768, 46, 12),`,
    `        H = () => {
          T.resetTransform();
          drawCounterfeitPressBackdrop(E, wc, Tc, v);
          (X(E, 26, 305, 768, 46, 12),`
  );

  assertReplace(
    'Wire drawPostzugBackdrop into Gc (pt-canvas)',
    `        K = () => {
          (O.resetTransform(), (k.fillStyle = \`#366f42\`), k.fillRect(0, 0, wc, Tc));`,
    `        K = () => {
          (O.resetTransform(), drawPostzugBackdrop(k, wc, Tc, y));`
  );

  assertReplace(
    'Wire drawWeldingBackdrop into tl (wd-canvas)',
    `        H = () => {
          (T.resetTransform(),
            (E.fillStyle = \`#0b192c\`),
            E.fillRect(0, 0, wc, Tc),`,
    `        H = () => {
          (T.resetTransform(),
            drawWeldingBackdrop(E, wc, Tc, b),`
  );

  assertReplace(
    'Wire drawPoliceChaseBackdrop into Qr (pr-canvas)',
    `    function Je() {
      ((_.fillStyle = \`#387342\`), _.fillRect(0, 0, zr, Br));`,
    `    function Je() {
      drawPoliceChaseBackdrop(_, zr, Br, G / 160);`
  );

  // Friend-quest Pop-Art backdrops (4 quests covering rooftop, bakery, stage, park)
  assertReplace(
    'Wire drawFriendQuestBackdrop(rooftop) into fl (pw-canvas)',
    `        (sl(v, y, S, 360),
          (y.fillStyle = \`#0f172a\`),
          y.fillRect(0, 0, S, 360),`,
    `        (sl(v, y, S, 360),
          drawFriendQuestBackdrop(y, S, 360, \`rooftop\`, e / 1e3),`
  );

  assertReplace(
    'Wire drawFriendQuestBackdrop(bakery) into ml (np-canvas)',
    `          (sl(f, p, v, 350), (p.fillStyle = \`#1c1917\`), p.fillRect(0, 0, v, 350));`,
    `          (sl(f, p, v, 350), drawFriendQuestBackdrop(p, v, 350, \`bakery\`, e / 1e3));`
  );

  assertReplace(
    'Wire drawFriendQuestBackdrop(stage) into hl (ad-canvas)',
    `          (sl(m, h, b, 348),
            (h.fillStyle = \`#140c24\`),
            h.fillRect(0, 0, b, 348),`,
    `          (sl(m, h, b, 348),
            drawFriendQuestBackdrop(h, b, 348, \`stage\`, e / 1e3),`
  );

  assertReplace(
    'Wire drawFriendQuestBackdrop(park) into gl (ca-canvas)',
    `            (sl(m, h, t, 352),
              (h.fillStyle = \`#0f172a\`),
              h.fillRect(0, 0, t, 352),`,
    `            (sl(m, h, t, 352),
              drawFriendQuestBackdrop(h, t, 352, \`park\`, e / 1e3),`
  );

  // ============================================================================
  // 6. VERSION BUMP (v2.4 -> v2.5) & PLAYWRIGHT TEST HOOKS ON window.__PLF_API__
  // ============================================================================
  replaceAllSafe('Bump version strings v2.4 -> v2.5', 'v2.4', 'v2.5');
  replaceAllSafe('Bump Version 2.4 -> Version 2.5', 'Version 2.4', 'Version 2.5');

  assertReplace(
    'Expose V2-M8 Playwright test hooks on window.__PLF_API__',
    `  launchBankRobberyTest: () => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    let pl = fu($);
    Bd = Lr(card, pl, { kind: 'tactical_shootout', buildingId: 'bank', title: '🔫 Bewaffneter Bank-Überfall!', subtitle: 'Nutze Waffe & Gang!', statLabel: 'Kraft & Waffe', statValue: pl.stats.kraft, bonusEase: 12 }, (res) => { window.__PLF_LAST_BANK_ROBBERY__ = res; af(); });
    return true;
  },
  getWildPokemonInfo: () => $ ? ({ count: ($.wildPokemonSpawns || []).length, spawns: ($.wildPokemonSpawns || []).map(s => ({ id: s.id, pokeId: s.pokeId, wx: s.wx, wy: s.wy, heading: s.heading, walkPhase: s.walkPhase, tile: H[Math.floor(s.wy)]?.[Math.floor(s.wx)] })) }) : null,
};`,
    `  launchBankRobberyTest: () => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    let pl = fu($);
    Bd = Lr(card, pl, { kind: 'tactical_shootout', buildingId: 'bank', title: '🔫 Bewaffneter Bank-Überfall!', subtitle: 'Nutze Waffe & Gang!', statLabel: 'Kraft & Waffe', statValue: pl.stats.kraft, bonusEase: 12 }, (res) => { window.__PLF_LAST_BANK_ROBBERY__ = res; af(); });
    return true;
  },
  launchBraukuecheBalanceTest: () => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    let pl = fu($);
    Bd = Lr(card, pl, { kind: 'balance_meter', buildingId: 'braukueche', title: '🧪 Braukessel-Überdruck stabilisieren!', subtitle: 'Halte die Synthese im grünen Druckfenster!', statLabel: 'Hirn', statValue: pl.stats.hirn, bonusEase: 0 }, (res) => { window.__PLF_BRAU_RESULT__ = res; af(); });
    return true;
  },
  launchBraukuecheTetrisTest: () => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    let pl = fu($);
    Bd = Cl(card, pl, 'lab_synthesis', (res) => { window.__PLF_BRAU_TETRIS_RESULT__ = res; af(); });
    return true;
  },
  launchLaserHeistTest: () => {
    let pl = $ ? fu($) : { id: 'prollo', name: 'Prollo' };
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = Vc(card, { playerName: pl.name, playerId: pl.id, difficulty: 1 }, (res) => { window.__PLF_LAST_LASER_HEIST__ = res; af(); });
    return true;
  },
  launchPostzugTest: () => {
    let pl = $ ? fu($) : { id: 'prollo', name: 'Prollo' };
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = Gc(card, { playerName: pl.name, playerId: pl.id, difficulty: 1 }, (res) => { window.__PLF_LAST_POSTZUG__ = res; af(); });
    return true;
  },
  getWildPokemonInfo: () => $ ? ({ count: ($.wildPokemonSpawns || []).length, spawns: ($.wildPokemonSpawns || []).map(s => ({ id: s.id, pokeId: s.pokeId, wx: s.wx, wy: s.wy, heading: s.heading, walkPhase: s.walkPhase, tile: H[Math.floor(s.wy)]?.[Math.floor(s.wx)] })) }) : null,
};`
  );

  return { code, applied, skipped };
}

function main() {
  const dryRun = process.env.PLF_DRY_RUN === '1';
  const input = fs.readFileSync(DEFAULT_TARGET_PATH, 'utf8');
  const { code, applied, skipped } = applyV2M8Patches(input);
  if (dryRun) {
    console.log(`\n[DRY RUN] Would apply ${applied} V2-M8 patches (${skipped} skipped) to ${DEFAULT_TARGET_PATH} (disk untouched).`);
    return;
  }
  fs.writeFileSync(DEFAULT_TARGET_PATH, code, 'utf8');
  console.log(`\nDone! Applied ${applied} V2-M8 patches (${skipped} skipped) to ${DEFAULT_TARGET_PATH}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main();
}
