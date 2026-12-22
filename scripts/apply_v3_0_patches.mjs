// Idempotent patch script for Project Love Fighter v3.0.0
// 1. Deletes "Adrians Style- & Takt-Check" completely from Careteria & friend-quest router
// 2. Removes all remaining banned comic onomatopoeia words (KLIRR, KRACH, POW, BING-BING-BING)
// 3. Upgrades remaining legacy minigames (av, cl, mm, pk, jk, pe, pf, gta, rd) with Neo-Retro Pop-Art
//    backdrops, Ready Overlays (timer paused until Enter/click), and centered EXIT result overlays
// 4. Wires V3 Phase 1 Three.js 3D City Overworld Engine + 4 camera modes (#btn-3d-cam / [B]) + 3D Showcase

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
  if (replace !== '' && code.includes(replace)) {
    skipped++;
    return;
  }
  if (replace === '' && !code.includes(search)) {
    skipped++;
    return;
  }
  const idx = code.indexOf(search);
  if (idx === -1) {
    throw new Error(`PATCH FAILED (anchor not found): ${label}`);
  }
  code = code.slice(0, idx) + replace + code.slice(idx + search.length);
  applied++;
  console.log(`APPLIED: ${label}`);
}

// ============================================================
// 1. IMPORTS: New Pop-Art Backdrops, CenteredResult, Overworld3D
// ============================================================
patchExact(
  'import new Pop-Art backdrops',
  `  drawTetrisBackdrop,\n  drawFriendQuestBackdrop,\n} from './features/popArtBackdrops.js';`,
  `  drawTetrisBackdrop,\n  drawFriendQuestBackdrop,\n  drawAcousticVaultBackdrop,\n  drawLockpickBackdrop,\n  drawMediaMarktBackdrop,\n  drawPlaygroundBackdrop,\n  drawRooftopSkeeBackdrop,\n  drawStreetShootoutBackdrop,\n} from './features/popArtBackdrops.js';\nimport { showCenteredResultOverlay } from './ui/centeredResultOverlay.js';\nimport { createOverworld3DController, openV3ModelShowcaseModal } from './world/overworld3D.js';`
);

// ============================================================
// 2. DELETE "Adrians Style- & Takt-Check" FROM CARETERIA & ROUTER
// ============================================================
patchExact(
  'remove adrian_style completed flag in careteria',
  `        n = (r.completedSpecialQuests ?? []).includes(\`nessi_pasteis\`),\n        i = (r.completedSpecialQuests ?? []).includes(\`adrian_style\`);`,
  `        n = (r.completedSpecialQuests ?? []).includes(\`nessi_pasteis\`);`
);

patchExact(
  'remove quest_adrian_style entry from careteria menu',
  `        {\n          id: \`quest_adrian_style\`,\n          activityId: \`quest_adrian_style\`,\n          title: i\n            ? \`🕶️ Adrians Style- & Takt-Coaching (Auffrischen)\`\n            : \`🕶️ FREUNDE-MISSION: Adrians Style- & Takt-Check\`,\n          desc: \`Feinschliff für Auftreten, Timing & Charisma bei Espresso!\`,\n          tag: \`-14 En. · 🎮 ADRIAN\`,\n          badges: [\n            { text: \`⚡ -14 En.\`, tone: \`neutral\` },\n            { text: \`✨ +10 Charme\`, tone: \`ocean\` },\n            { text: \`❤️ +220 & +150 €\`, tone: \`emerald\` },\n          ],\n          cutsceneOneLiner: \`„Kragen richten, Schultern locker – Adrian macht dich bereit fürs Rampenlicht!“\`,\n          disabled: false && r.energy < 14,\n          customChallenge: { type: \`friend_quest\`, questId: \`adrian_style\` },\n        },\n`,
  ``
);

patchExact(
  'remove adrian_style case from vl() friend quest router',
  `    case \`adrian_style\`:\n      return hl(e, n, r);\n`,
  ``
);

patchExact(
  'remove dead quest_adrian_style handler from Hu()',
  `    case \`quest_adrian_style\`:\n      if (((i.energy = Math.max(0, i.energy - 14)), !r))\n        return (\n          (i.stats.charme = Math.min(100, i.stats.charme + 3)),\n          {\n            speaker: \`Adrian\`,\n            portrait: \`adrian\`,\n            headline: \`🕶️ Guter Look (+3 Charme), aber der Blitz saß noch nicht ganz!\`,\n            text: \`Adrian richtet den Kragen: „Gleich nochmal vors Objektiv!“\`,\n          }\n        );\n      {\n        let e = (i.completedSpecialQuests ??= []);\n        e.includes(\`adrian_style\`) || e.push(\`adrian_style\`);\n      }\n      return (\n        (i.stats.charme = Math.min(100, i.stats.charme + 10)),\n        (i.cleanMoney += 150),\n        {\n          speaker: \`Adrian\`,\n          portrait: \`adrian\`,\n          headline: \`🕶️📸 COVER-SHOOTING MIT ADRIAN! (+10 Charme, +150 € 💚 & +\${hu(e, i, 220)} ❤️)\`,\n          text: \`„10 von 10 Gala-Vibes – mit dem Auftritt schmilzt ganz München dahin!“\`,\n        }\n      );\n`,
  ``
);

// ============================================================
// 3. REMOVE ALL REMAINING BANNED COMIC ONOMATOPOEIA IN legacyGame.js
// ============================================================
patchExact(
  'clean KLIRR & KLIMPER onomatopoeia',
  `\`KLIRR & KLIMPER! Du hast „\${t.label}“ in der Reisetasche angerempelt`,
  `\`ERTAPPT! Du hast „\${t.label}“ in der Reisetasche angerempelt`
);
patchExact(
  'clean barrier KRACH onomatopoeia',
  `n.kind === \`police_barrier\` ? \`💥 SPERRE!\` : \`💥 KRACH!\``,
  `n.kind === \`police_barrier\` ? \`💥 SPERRE!\` : \`💥 KOLLISION!\``
);
patchExact(
  'clean pe-canvas KRACH onomatopoeia',
  `((T = Math.max(0, T - e)), (O = 0.28), F.bump(), ne(_, v - 28, \`KRACH!\`, \`#f87171\`), T <= 0 && se(!1));`,
  `((T = Math.max(0, T - e)), (O = 0.28), F.bump(), ne(_, v - 28, \`-\${e} %\`, \`#f87171\`), T <= 0 && se(!1));`
);
patchExact(
  'clean Rollkueche KRACH!! onomatopoeia',
  `\`💥 KRACH!! Zu viel in der Rollküche`,
  `\`💥 ÜBERLADEN! Zu viel in der Rollküche`
);
patchExact(
  'clean BING-BING-BING jackpot line',
  `\`🔔 BING-BING-BING! FESTZELT-GLOCKEN-JACKPOT GEKNACKT!\``,
  `\`🔔 FESTZELT-GLOCKEN-JACKPOT GEKNACKT!\``
);
patchExact(
  'clean POW! boxing hit word',
  `T(\`🥊 POW!\`, \`#fbbf24\`)`,
  `T(\`🥊 KONTER!\`, \`#fbbf24\`)`
);
patchExact(
  'clean Rollkueche headline KRACH!',
  `\`💥 KRACH! Rollküche nach vorne gekippt!\``,
  `\`💥 ÜBERGEWICHT! Rollküche nach vorne gekippt!\``
);

// ============================================================
// 4. POLISH REMAINING LEGACY MINIGAMES (BACKDROPS + READY + CENTERED EXIT)
// ============================================================

// 4a. av-canvas (lr — Akustischer Tresor-Knacker)
patchExact(
  'av-canvas backdrop + stage wrapper',
  `        <canvas\n          id="av-canvas"\n          class="minigame-canvas"\n          width="\${sr}"\n          height="\${cr}"\n          style="max-width:\${sr}px; aspect-ratio:\${sr} / \${cr};"\n        ></canvas>`,
  `        <div id="av-stage" style="position:relative;max-width:\${sr}px;margin:0 auto;border-radius:10px;overflow:hidden;"><canvas id="av-canvas" class="minigame-canvas" width="\${sr}" height="\${cr}" style="max-width:\${sr}px; aspect-ratio:\${sr} / \${cr};display:block;"></canvas></div>`
);
patchExact(
  'av-canvas ready overlay init',
  `      let N = e.querySelector(\`#av-canvas\`),`,
  `      let _avStage = e.querySelector(\`#av-stage\`),\n      _avReady = mountReadyOverlay(_avStage, {\n        title: \`Akustischer Tresor-Knacker\`,\n        badge: \`🏦 BANK-TRESOR\`,\n        playerColor: \`#fbbf24\`,\n        playerLabel: \`Du: \${t.name}\`,\n        controls: [\`[← / →] oder [A / D]: Wählrad drehen\`, \`[LEERTASTE / ENTER]: Bolzen einrasten\`],\n        rewardText: \`Tresor-Beute nach Öffnen aller 3 Bolzen!\`,\n        accentColor: \`#fbbf24\`,\n      }),\n      _avResultShown = !1,\n      N = e.querySelector(\`#av-canvas\`),`
);
patchExact(
  'av-canvas pause timer while ready',
  `          if (g !== \`playing\`) {\n            ((_ -= e), _ <= 0 && te());\n            return;\n          }\n          if (((m += e), (d -= e), d <= 0)) {`,
  `          if (_avReady?.isWaiting?.()) return;\n          if (g !== \`playing\`) {\n            if (!_avResultShown) {\n              _avResultShown = !0;\n              showCenteredResultOverlay(_avStage, {\n                won: g === \`won\`,\n                stampText: g === \`won\` ? \`TRESOR OFFEN!\` : \`ALARM!\`,\n                summaryHtml: \`<div style="font-size:14px;color:#e2e8f0;">\${w}</div>\`,\n                exitBtnId: \`av-exit-btn\`,\n                onExit: () => te(),\n              });\n            }\n            return;\n          }\n          if (((m += e), (d -= e), d <= 0)) {`
);
patchExact(
  'av-canvas Pop-Art backdrop draw',
  `          let e = P.createLinearGradient(0, 0, sr, cr);\n          (e.addColorStop(0, \`#1e293b\`),\n            e.addColorStop(0.5, \`#0f172a\`),\n            e.addColorStop(1, \`#1e293b\`),\n            (P.fillStyle = e),\n            P.fillRect(0, 0, sr, cr),\n            (P.strokeStyle = \`rgba(255,255,255,0.03)\`),\n            (P.lineWidth = 1));\n          for (let e = 8; e < cr; e += 5) (P.beginPath(), P.moveTo(0, e), P.lineTo(sr, e), P.stroke());`,
  `          drawAcousticVaultBackdrop(P, sr, cr, performance.now(), b);`
);
patchExact(
  'av-canvas guard turn/lock during ready overlay',
  `        B = (e) => {\n          if (g !== \`playing\`) return;`,
  `        B = (e) => {\n          if (g !== \`playing\` || _avReady?.isWaiting?.()) return;`
);

// 4b. cl-canvas (dr — Dietrich-Schlossknacken)
patchExact(
  'cl-canvas stage wrapper',
  `      <canvas\n        id="cl-canvas"\n        class="minigame-canvas"\n        width="\${sr}"\n        height="\${cr}"\n        style="max-width:\${sr}px; aspect-ratio:\${sr} / \${cr};"\n      ></canvas>`,
  `      <div id="cl-stage" style="position:relative;max-width:\${sr}px;margin:0 auto;border-radius:10px;overflow:hidden;"><canvas id="cl-canvas" class="minigame-canvas" width="\${sr}" height="\${cr}" style="max-width:\${sr}px; aspect-ratio:\${sr} / \${cr};display:block;"></canvas></div>`
);
patchExact(
  'cl-canvas ready overlay init',
  `  let _ = e.querySelector(\`#cl-canvas\`),`,
  `  let _clStage = e.querySelector(\`#cl-stage\`),\n  _clReady = mountReadyOverlay(_clStage, {\n    title: t.headerTitle || \`Dietrich-Schlossknacken\`,\n    badge: \`🔓 SCHLOSS\`,\n    playerColor: t.accentColor || \`#fde047\`,\n    playerLabel: \`\${t.pinsCount} Stifte knacken\`,\n    controls: [\`[← / →] oder [A / D]: Stift wählen\`, \`[↑ / W halten]: Stift anheben\`, \`[LEERTASTE / ENTER]: Einrasten\`],\n    rewardText: \`Zutritt & Beute nach Öffnen des Zylinders!\`,\n    accentColor: t.accentColor || \`#fde047\`,\n  }),\n  _clResultShown = !1,\n  _ = e.querySelector(\`#cl-canvas\`),`
);
patchExact(
  'cl-canvas pause + centered exit',
  `      if (s !== \`playing\`) {\n        ((c -= e), c <= 0 && !n && ((n = !0), M(), t.onComplete(s === \`won\`, r, i, l)));\n        return;\n      }\n      if (((o += e), (r -= e), r <= 0)) {`,
  `      if (_clReady?.isWaiting?.()) return;\n      if (s !== \`playing\`) {\n        if (!_clResultShown && !n) {\n          _clResultShown = !0;\n          showCenteredResultOverlay(_clStage, {\n            won: s === \`won\`,\n            stampText: s === \`won\` ? \`OFFEN!\` : \`GEBROCHEN!\`,\n            summaryHtml: \`<div style="font-size:14px;color:#e2e8f0;">\${s === \`won\` ? f : l}</div>\`,\n            exitBtnId: \`cl-exit-btn\`,\n            onExit: () => { if (!n) { n = !0; M(); t.onComplete(s === \`won\`, r, i, l); } },\n          });\n        }\n        return;\n      }\n      if (((o += e), (r -= e), r <= 0)) {`
);
patchExact(
  'cl-canvas Pop-Art backdrop draw',
  `      (v.clearRect(0, 0, sr, cr),\n        (v.fillStyle = \`#090f1a\`),\n        v.fillRect(0, 0, sr, cr),`,
  `      (v.clearRect(0, 0, sr, cr),\n        drawLockpickBackdrop(v, sr, cr, performance.now(), t.accentColor || \`#fde047\`),`
);

// 4c. mm-canvas (Nr — MediaMarkt Stealth)
patchExact(
  'mm-canvas stage wrapper',
  `        <canvas\n          id="mm-canvas"\n          class="minigame-canvas"\n          width="\${hr}"\n          height="\${gr}"\n          style="max-width:\${hr}px; aspect-ratio:\${hr} / \${gr};"\n        ></canvas>`,
  `        <div id="mm-stage" style="position:relative;max-width:\${hr}px;margin:0 auto;border-radius:10px;overflow:hidden;"><canvas id="mm-canvas" class="minigame-canvas" width="\${hr}" height="\${gr}" style="max-width:\${hr}px; aspect-ratio:\${hr} / \${gr};display:block;"></canvas></div>`
);
patchExact(
  'mm-canvas ready overlay init',
  `      let E = e.querySelector(\`#mm-canvas\`),`,
  `      let _mmStage = e.querySelector(\`#mm-stage\`),\n      _mmReady = mountReadyOverlay(_mmStage, {\n        title: \`MediaMarkt Stealth — \${r.title}\`,\n        badge: \`🛒 ELEKTRO-RAUB\`,\n        playerColor: \`#ef4444\`,\n        playerLabel: \`Du: \${t.name}\`,\n        controls: [\`[WASD / Pfeile] oder Maus ziehen: Schleichen\`, \`Regale blockieren Sichtkegel & Kameras!\`],\n        rewardText: \`Schnappe alle \${s.length} Geräte & ab zum Fluchtwagen!\`,\n        accentColor: \`#ef4444\`,\n      }),\n      _mmResultShown = !1,\n      E = e.querySelector(\`#mm-canvas\`),`
);
patchExact(
  'mm-canvas pause + centered exit',
  `          if (_ !== \`playing\`) {\n            ((v -= e), v <= 0 && W());\n            return;\n          }\n          if (((g += e), (h -= e), h <= 0)) {`,
  `          if (_mmReady?.isWaiting?.()) return;\n          if (_ !== \`playing\`) {\n            if (!_mmResultShown) {\n              _mmResultShown = !0;\n              showCenteredResultOverlay(_mmStage, {\n                won: _ === \`escaped\`,\n                stampText: _ === \`escaped\` ? \`ENTKOMMEN!\` : (b || \`ERTAPPT!\`),\n                summaryHtml: \`<div style="font-size:14px;color:#e2e8f0;">\${_ === \`escaped\` ? \`Alle \${s.length} Geräte sicher im Fluchtwagen!\` : y}</div>\`,\n                exitBtnId: \`mm-exit-btn\`,\n                onExit: () => W(),\n              });\n            }\n            return;\n          }\n          if (((g += e), (h -= e), h <= 0)) {`
);
patchExact(
  'mm-canvas Pop-Art backdrop draw',
  `            (D.fillStyle = \`#222d40\`),\n            D.fillRect(_r, yr, 720, 364));`,
  `            D.save(), D.beginPath(), D.rect(_r, yr, 720, 364), D.clip(), drawMediaMarktBackdrop(D, hr, gr, performance.now()), D.restore());`
);

// 4d. pk-canvas (kr — Spielplatz Rotzlöffel)
patchExact(
  'pk-canvas stage wrapper',
  `<canvas id="pk-canvas" class="minigame-canvas" width="\${$r}" height="\${ei}" style="display:block; margin:0 auto; border-radius:8px; cursor:crosshair;"></canvas>`,
  `<div id="pk-stage" style="position:relative;max-width:\${$r}px;margin:0 auto;border-radius:8px;overflow:hidden;"><canvas id="pk-canvas" class="minigame-canvas" width="\${$r}" height="\${ei}" style="display:block; margin:0 auto; border-radius:8px; cursor:crosshair;"></canvas></div>`
);
patchExact(
  'pk-canvas ready overlay & centered exit',
  `    function q(e, t, n, i) {\n      c ||\n        ((c = !0),\n        (B = { title: t, sub: n, color: i }),\n        de(performance.now()),\n        (m = setTimeout(() => {\n          f || r(e);\n        }, 950)));\n    }`,
  `    let _pkStage = e.querySelector(\`#pk-stage\`),\n    _pkReady = mountReadyOverlay(_pkStage, {\n      title: \`Spielplatz-Aktion: \${n.bratName}\`,\n      badge: \`🍦 SPIELPLATZ\`,\n      playerColor: \`#10b981\`,\n      playerLabel: \`Verstecke dich im Gebüsch vor den Omas!\`,\n      controls: [\`[WASD / Pfeile]: Laufen\`, \`[LEERTASTE / E]: Eis-Köder werfen\`],\n      rewardText: \`Schnappe \${n.bratName} unentdeckt vor Ablauf der Zeit!\`,\n      accentColor: \`#10b981\`,\n    });\n    function q(resObj, t2, n2, i) {\n      if (c) return;\n      c = !0;\n      B = { title: t2, sub: n2, color: i };\n      de(performance.now());\n      showCenteredResultOverlay(_pkStage, {\n        won: !!resObj.caughtChild,\n        stampText: resObj.caughtChild ? \`ERWISCHT!\` : \`ALARM!\`,\n        summaryHtml: \`<div style="font-size:14px;color:#e2e8f0;"><strong>\${t2}</strong><br/>\${n2}</div>\`,\n        exitBtnId: \`pk-exit-btn\`,\n        onExit: () => { if (!f) r(resObj); },\n      });\n    }`
);
patchExact(
  'pk-canvas pause timer while ready',
  `    function oe(e) {\n      if (c) return;\n      if (((R = Math.max(0, R - e)), R <= 0)) {`,
  `    function oe(e) {\n      if (c || _pkReady?.isWaiting?.()) return;\n      if (((R = Math.max(0, R - e)), R <= 0)) {`
);
patchExact(
  'pk-canvas Pop-Art lawn backdrop',
  `        X(g, ai, oi, si, ci, 7),\n        (g.fillStyle = \`#3d7a47\`),\n        g.fill(),`,
  `        X(g, ai, oi, si, ci, 7),\n        g.save(), g.clip(), drawPlaygroundBackdrop(g, $r, ei, performance.now()), g.restore(),`
);

// 4e. jk-canvas (_l — Gleis 44 Jakl DJ)
patchExact(
  'jk-canvas stage wrapper',
  `<canvas id="jk-canvas" class="minigame-canvas" style="width:100%; max-width:\${t}px; aspect-ratio:\${t} / 348; border:3px solid #020617; border-radius:12px; display:block; margin:0 auto; cursor:ew-resize;"></canvas>`,
  `<div id="jk-stage" style="position:relative;max-width:\${t}px;margin:0 auto;border-radius:12px;overflow:hidden;"><canvas id="jk-canvas" class="minigame-canvas" style="width:100%; max-width:\${t}px; aspect-ratio:\${t} / 348; border:3px solid #020617; border-radius:12px; display:block; margin:0 auto; cursor:ew-resize;"></canvas></div>`
);
patchExact(
  'jk-canvas ready overlay init',
  `    let g = e.querySelector(\`#jk-canvas\`),`,
  `    let _jkReady = mountReadyOverlay(e.querySelector(\`#jk-stage\`), {\n      title: \`Gleis 44 · Jakls Bass-Synchronizer\`,\n      badge: \`🎧 CLUB-DJ\`,\n      playerColor: \`#22d3ee\`,\n      playerLabel: \`4 synchronisierte Bass-Drops landen!\`,\n      controls: [\`[A / D] oder Maus ziehen: Crossfader in türkise Zone\`, \`[LEERTASTE / ENTER] auf TAKT 4: DROP!\`],\n      rewardText: \`+❤️ & Gleis-44 Ehren-Set mit Jakl!\`,\n      accentColor: \`#22d3ee\`,\n    }),\n    g = e.querySelector(\`#jk-canvas\`),`
);
patchExact(
  'jk-canvas pause timer while ready',
  `        if (r || p) return;\n        let n = Math.min(0.05, (e - E) / 1e3);\n        ((E = e), (d = Math.max(0, d - n)), (u = Math.max(0, u - n * 2.4)));`,
  `        if (r || p) return;\n        let n = Math.min(0.05, (e - E) / 1e3);\n        E = e;\n        if (_jkReady?.isWaiting?.()) { sl(g, _, t, 348); drawFriendQuestBackdrop(_, t, 348, \`club_dj\`, e); T = requestAnimationFrame(j); return; }\n        ((d = Math.max(0, d - n)), (u = Math.max(0, u - n * 2.4)));`
);
patchExact(
  'jk-canvas Pop-Art club_dj backdrop',
  `          (_.fillStyle = u > 0.1 ? \`#083344\` : \`#050811\`),\n          _.fillRect(0, 0, t, 348),`,
  `          drawFriendQuestBackdrop(_, t, 348, \`club_dj\`, e),\n          u > 0.1 && ((_.fillStyle = \`rgba(34,211,238,\${u * 0.25})\`), _.fillRect(0, 0, t, 348)),`
);

// 4f. pe-canvas (jr — Polizei-Flucht)
patchExact(
  'pe-canvas stage wrapper',
  `<canvas id="pe-canvas" class="minigame-canvas" width="760" height="420" style="aspect-ratio:760 / 420;"></canvas>`,
  `<div id="pe-stage" style="position:relative;max-width:760px;margin:0 auto;border-radius:10px;overflow:hidden;"><canvas id="pe-canvas" class="minigame-canvas" width="760" height="420" style="aspect-ratio:760 / 420;display:block;"></canvas></div>`
);
patchExact(
  'pe-canvas ready overlay & centered exit',
  `    function se(e) {\n      l || ((l = !0), (u = e), e ? F.loveFanfare() : F.bump(), setTimeout(() => a({ escaped: e }), 600));\n    }`,
  `    let _peStage = t.querySelector(\`#pe-stage\`),\n    _peReady = mountReadyOverlay(_peStage, {\n      title: \`Polizei-Flucht durch München!\`,\n      badge: \`🚔 VERFOLGUNG\`,\n      playerColor: \`#38bdf8\`,\n      playerLabel: \`Entkomme den \${c} Streifenwagen!\`,\n      controls: [\`[WASD / Pfeile]: Lenken & Gas/Bremse\`, \`[LEERTASTE]: Handbremse-Drift\`],\n      rewardText: \`Erreiche das Flucht-Tor mit Zustand > 0 %!\`,\n      accentColor: \`#38bdf8\`,\n    });\n    function se(esc) {\n      if (l) return;\n      l = !0;\n      u = esc;\n      esc ? F.loveFanfare() : F.bump();\n      showCenteredResultOverlay(_peStage, {\n        won: !!esc,\n        stampText: esc ? \`ENTKOMMEN!\` : \`GESCHNAPPT!\`,\n        summaryHtml: \`<div style="font-size:14px;color:#e2e8f0;">\${esc ? \`Du hast die Streifenwagen abgehängt!\` : \`Dein Fluchtwagen hat schlappgemacht.\`}</div>\`,\n        exitBtnId: \`pe-exit-btn\`,\n        onExit: () => a({ escaped: esc }),\n      });\n    }`
);
patchExact(
  'pe-canvas pause during ready',
  `      if (((le = e), !l)) {\n        ((E += t), O > 0 && (O -= t), j > 0 && (j -= t));`,
  `      if (((le = e), !l && !_peReady?.isWaiting?.())) {\n        ((E += t), O > 0 && (O -= t), j > 0 && (j -= t));`
);

// 4g. pf-canvas (Di — Echtzeit-Polizeigefecht: centered EXIT only so #pf-canvas stays live for tests)
patchExact(
  'pf-canvas stage wrapper',
  `<canvas id="pf-canvas" class="minigame-canvas" width="760" height="420" style="aspect-ratio:760 / 420;"></canvas>`,
  `<div id="pf-stage" style="position:relative;max-width:760px;margin:0 auto;border-radius:10px;overflow:hidden;"><canvas id="pf-canvas" class="minigame-canvas" width="760" height="420" style="aspect-ratio:760 / 420;display:block;"></canvas></div>`
);
patchExact(
  'pf-canvas centered exit overlay',
  `    function R(e) {\n      if (r) return;\n      r = !0;\n      let loot = e ? resolveJackpotLoot(D.filter((en) => en.isJackpot && en.hp <= 0), t, de) : { bonusCash: 0, lootedWeapons: [] };\n      e ? F.loveFanfare() : F.bump();\n      setTimeout(() => o({ wonFight: e, bonusCash: loot.bonusCash, lootedWeapons: loot.lootedWeapons }), 650);\n    }`,
  `    function R(wonFlag) {\n      if (r) return;\n      r = !0;\n      let loot = wonFlag ? resolveJackpotLoot(D.filter((en) => en.isJackpot && en.hp <= 0), t, de) : { bonusCash: 0, lootedWeapons: [] };\n      wonFlag ? F.loveFanfare() : F.bump();\n      const _pfHost = (typeof p !== 'undefined' && p?.parentElement) ? p.parentElement : document.querySelector('#pf-stage');\n      if (_pfHost) {\n        showCenteredResultOverlay(_pfHost, {\n          won: !!wonFlag,\n          stampText: wonFlag ? \`SIEG!\` : \`ÜBERWÄLTIGT\`,\n          summaryHtml: \`<div style="font-size:14px;color:#e2e8f0;">\${wonFlag ? \`Gefecht gewonnen!\${loot.bonusCash > 0 ? \` Bonus-Beute: +\${loot.bonusCash} €\` : \`\`}\` : \`Du musstest dich zurückziehen.\`}</div>\`,\n          exitBtnId: \`pf-exit-btn\`,\n          onExit: () => o({ wonFight: wonFlag, bonusCash: loot.bonusCash, lootedWeapons: loot.lootedWeapons }),\n        });\n      } else {\n        o({ wonFight: wonFlag, bonusCash: loot.bonusCash, lootedWeapons: loot.lootedWeapons });\n      }\n    }`
);

// 4h. gta-canvas (zi — Top-Down-Drift)
patchExact(
  'gta-canvas stage wrapper',
  `<canvas id="gta-canvas" class="minigame-canvas" width="760" height="430" style="aspect-ratio:760 / 430;"></canvas>`,
  `<div id="gta-stage" style="position:relative;max-width:760px;margin:0 auto;border-radius:10px;overflow:hidden;"><canvas id="gta-canvas" class="minigame-canvas" width="760" height="430" style="aspect-ratio:760 / 430;display:block;"></canvas></div>`
);
patchExact(
  'gta-canvas ready overlay & centered exit',
  `    function ce(e, t = \`\`) {\n      if (I) return;\n      ((I = !0), (L = e), (R = t), e ? F.loveFanfare() : F.stealthAlert());\n      let n = w / y.length,\n        i = e ? Math.min(1, 0.75 + (E / 38) * 0.25) : Math.min(0.6, n * 0.55);\n      se = window.setTimeout(() => {\n        j || r({ won: e, performanceRatio: Number(i.toFixed(2)), reasonIfFailed: e ? void 0 : t });\n      }, 900);\n    }`,
  `    let _gtaStage = e.querySelector(\`#gta-stage\`),\n    _gtaReady = mountReadyOverlay(_gtaStage, {\n      title: i.title || \`Top-Down-Drift\`,\n      badge: \`🏎️ DRIFT-ETAPPE\`,\n      playerColor: i.accent || \`#38bdf8\`,\n      playerLabel: \`\${o.shortName} · 3 Checkpoints erreichen\`,\n      controls: [\`[WASD / Pfeile]: Fahren\`, \`[LEERTASTE]: Hupe (Passanten warnen!)\`],\n      rewardText: \`Erreiche alle 3 Etappen vor Ablauf der Zeit!\`,\n      accentColor: i.accent || \`#38bdf8\`,\n    });\n    function ce(wonFlag, reason = \`\`) {\n      if (I) return;\n      ((I = !0), (L = wonFlag), (R = reason), wonFlag ? F.loveFanfare() : F.stealthAlert());\n      let n = w / y.length,\n        ratio = wonFlag ? Math.min(1, 0.75 + (E / 38) * 0.25) : Math.min(0.6, n * 0.55);\n      showCenteredResultOverlay(_gtaStage, {\n        won: !!wonFlag,\n        stampText: wonFlag ? \`ZIEL ERREICHT!\` : \`ABBRUCH\`,\n        summaryHtml: \`<div style="font-size:14px;color:#e2e8f0;">\${wonFlag ? \`Alle 3 Etappen sauber gemeistert!\` : reason}</div>\`,\n        exitBtnId: \`gta-exit-btn\`,\n        onExit: () => { if (!j) r({ won: wonFlag, performanceRatio: Number(ratio.toFixed(2)), reasonIfFailed: wonFlag ? void 0 : reason }); },\n      });\n    }`
);
patchExact(
  'gta-canvas pause during ready',
  `      if (!I) {\n        ((E -= r),\n          E <= 0 && ((E = 0), ce(!1, \`Die Zeit ist abgelaufen, bevor du das Ziel erreicht hast!\`)),`,
  `      if (!I && !_gtaReady?.isWaiting?.()) {\n        ((E -= r),\n          E <= 0 && ((E = 0), ce(!1, \`Die Zeit ist abgelaufen, bevor du das Ziel erreicht hast!\`)),`
);

// 4i. rd-canvas (Bc — Sunset Rooftop Skee-Ball)
patchExact(
  'rd-canvas stage wrapper',
  `<canvas id="rd-canvas" class="minigame-canvas"></canvas>`,
  `<div id="rd-stage" style="position:relative;max-width:\${wc}px;margin:0 auto;border-radius:10px;overflow:hidden;"><canvas id="rd-canvas" class="minigame-canvas"></canvas></div>`
);
patchExact(
  'rd-canvas ready overlay & centered exit',
  `        ae = () => {\n          c !== \`done\` && ((c = \`done\`), (l = d + p >= 700), (u = 1.15), l ? F.loveFanfare() : F.bump());\n        },`,
  `        _rdStage = e.querySelector(\`#rd-stage\`),\n        _rdReady = mountReadyOverlay(_rdStage, {\n          title: \`Sunset Rooftop Skee-Ball\`,\n          badge: \`🍹 ROOFTOP-DATE\`,\n          playerColor: \`#f472b6\`,\n          playerLabel: \`Ziel: 700+ Date-Punkte\`,\n          controls: [\`[A / D]: Zielen\`, \`[LEERTASTE halten & loslassen]: Wurf-Power\`],\n          rewardText: \`+❤️ & Perfekt-Bonus beim 500er Herz-Jackpot!\`,\n          accentColor: \`#f472b6\`,\n        }),\n        _rdResultShown = !1,\n        ae = () => {\n          c !== \`done\` && ((c = \`done\`), (l = d + p >= 700), (u = 1.15), l ? F.loveFanfare() : F.bump());\n        },`
);
patchExact(
  'rd-canvas pause + centered exit in loop',
  `        J = (e) => {\n          A += e;\n          for (let t of O)\n            ((t.x += t.vx * e), (t.y += t.vy * e), (t.vy += 360 * e), (t.rot += t.vrot * e), (t.life -= e));\n          if (((O = O.filter((e) => e.life > 0)), D > 0 && (D -= e), w > 0 && (w -= e), c === \`done\`)) {\n            ((u -= e), u <= 0 && re());\n            return;\n          }\n          if (((k -= e), k <= 0)) {`,
  `        J = (e) => {\n          A += e;\n          for (let t of O)\n            ((t.x += t.vx * e), (t.y += t.vy * e), (t.vy += 360 * e), (t.rot += t.vrot * e), (t.life -= e));\n          if (((O = O.filter((e) => e.life > 0)), D > 0 && (D -= e), w > 0 && (w -= e), _rdReady?.isWaiting?.())) return;\n          if (c === \`done\`) {\n            if (!_rdResultShown) {\n              _rdResultShown = !0;\n              showCenteredResultOverlay(_rdStage, {\n                won: l,\n                stampText: l ? \`TRAUM-DATE!\` : \`KNAPP VORBEI\`,\n                summaryHtml: \`<div style="font-size:14px;color:#e2e8f0;">Mixology +\${d} Pkt · Skee-Ball +\${p} Pkt = <strong>\${d + p} Punkte</strong></div>\`,\n                exitBtnId: \`rd-exit-btn\`,\n                onExit: () => re(),\n              });\n            }\n            return;\n          }\n          if (((k -= e), k <= 0)) {`
);
patchExact(
  'rd-canvas Pop-Art rooftop backdrop',
  `          (P.resetTransform(), Fc(I, wc, Tc, \`bg_rooftop\`, 0.36, \`#4c1d95\`, \`#0f172a\`));`,
  `          (P.resetTransform(), drawRooftopSkeeBackdrop(I, wc, Tc, performance.now()));`
);

// ============================================================
// 5. V3 PHASE 1: THREE.JS 3D OVERWORLD ENGINE + CAMERA BUTTON
// ============================================================
patchExact(
  'add #btn-3d-cam utility button in top bar',
  `            <button id="btn-closeup" class="top-pill-btn" title="Bis auf 380 % direkt auf Tobi & Anni auf der Straße heranzoomen [+]">🔍 Nahzoom [+]</button>`,
  `            <button id="btn-3d-cam" class="top-pill-btn" title="Kamerawinkel wechseln: 3D-Schrägblick / Verfolger / Vogelblick / 2D [B]">🧊 3D-Schräg [B]</button>\n            <button id="btn-closeup" class="top-pill-btn" title="Bis auf 380 % direkt auf Tobi & Anni auf der Straße heranzoomen [+]">🔍 Nahzoom [+]</button>`
);

patchExact(
  'mount Three.js 3D overworld controller alongside zd',
  `    zd.start(),\n    document.querySelector(\`#btn-closeup\`)?.addEventListener(\`click\`, () => {`,
  `    zd.start(),\n    (window._plfOpen3DShowcase = openV3ModelShowcaseModal),\n    (window._plf3D?.destroy?.(),\n    window._plf3D = createOverworld3DController(document.querySelector(\`#overworld-canvas\`), () => zd, {\n      getState: () => $,\n      getWorldSim: () => cd,\n      getBuildings: () => ee,\n      getResidentialHouses: () => _plfGetResidentialHouses(),\n      getVehicles: () => oe,\n      tryPokemonClick: (wx, wy) => {\n        if (!$) return false;\n        const _wp = findWildPokemonAtWorldPos($, wx, wy, 1.1);\n        if (_wp) { _plfLaunchPokemonCatch(_wp); return true; }\n        return false;\n      },\n      tryResidentialClick: (tx, ty) => {\n        if (!$) return false;\n        const _h = _plfGetResidentialHouses().find((x) => x.tileX === tx && x.tileY === ty);\n        if (_h) { _plfOpenResidentialHouse(_h); return true; }\n        return false;\n      },\n    }),\n    window._plf3D?.start?.()),\n    document.querySelector(\`#btn-3d-cam\`)?.addEventListener(\`click\`, () => {\n      (window._plf3D?.cycleMode?.(), $?.soundEnabled && F.click());\n    }),\n    document.querySelector(\`#btn-closeup\`)?.addEventListener(\`click\`, () => {`
);

patchExact(
  'destroy 3D overworld when returning to home menu',
  `    document.querySelector(\`#btn-menu\`)?.addEventListener(\`click\`, () => {\n      ($ && gu($), F.stopMusic(), (Jd = \`home\`), ff());\n    }),`,
  `    document.querySelector(\`#btn-menu\`)?.addEventListener(\`click\`, () => {\n      ($ && gu($), window._plf3D?.destroy?.(), (window._plf3D = null), F.stopMusic(), (Jd = \`home\`), ff());\n    }),`
);

fs.writeFileSync(TARGET, code, 'utf8');
console.log(`\napply_v3_0_patches done: applied=${applied}, skipped=${skipped}`);
