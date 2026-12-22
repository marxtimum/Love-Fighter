import fs from 'node:fs';
import path from 'node:path';

const OUT_PATH = path.resolve('src/legacyGame.js');
let code = fs.readFileSync(OUT_PATH, 'utf8');
let applied = 0;
let skipped = 0;

function assertReplace(label, target, replacement) {
  if (code.includes(replacement)) {
    skipped++;
    console.log(`• [V2-M6-skip] ${label} (already applied)`);
    return;
  }
  if (code.includes(target)) {
    const idx = code.indexOf(target);
    code = code.slice(0, idx) + replacement + code.slice(idx + target.length);
    applied++;
    console.log(`✓ [V2-M6-${applied}] ${label}`);
    return;
  }
  throw new Error(
    `V2-M6 PATCH FAILED [${label}]: target not found!\n--- TARGET ---\n${target.slice(0, 360)}`
  );
}

function replaceAllSafe(label, target, replacement) {
  const parts = code.split(target);
  if (parts.length <= 1) {
    skipped++;
    console.log(`• [V2-M6-skip] ${label} (0 matches)`);
    return 0;
  }
  code = parts.join(replacement);
  applied++;
  console.log(`✓ [V2-M6-${applied}] ${label} (${parts.length - 1}x)`);
  return parts.length - 1;
}

// ============================================================================
// 1. IMPORTS (stepWildPokemon, launchNeonRaveTripV2, mountReadyOverlay)
// ============================================================================
assertReplace(
  'Add stepWildPokemon to pokemonSystem.js imports',
  `  ensureWildPokemonSpawns,
  respawnWildPokemon,
  findNearbyWildPokemon,`,
  `  ensureWildPokemonSpawns,
  stepWildPokemon,
  respawnWildPokemon,
  findNearbyWildPokemon,`
);

assertReplace(
  'Import launchNeonRaveTripV2 and mountReadyOverlay',
  `import { launchPokemonDuelMini } from './features/pokemonDuelMini.js';`,
  `import { launchPokemonDuelMini } from './features/pokemonDuelMini.js';
import { launchNeonRaveTripV2 } from './features/neonRaveTripV2.js';
import { mountReadyOverlay } from './ui/readyOverlay.js';`
);

// ============================================================================
// 2. FIX MATH BLITZ (Qc) BLACK-CANVAS CRASH + READY OVERLAY
//    Note: M5 accidentally injected _mbAiScore/_mbAiTimer/_mbAiDoneRound into Gc().
//    Clean those stray lines from Gc() and declare them properly in Qc().
// ============================================================================
assertReplace(
  'Remove stray Math Blitz AI variables from Postzug Gc()',
  `        d = 430,
        f = 0,
        p = 0,
        _mbAiScore = 0,
        _mbAiTimer = 3.2,
        _mbAiDoneRound = -1,
        m = !1,`,
  `        d = 430,
        f = 0,
        p = 0,
        m = !1,`
);

assertReplace(
  'Declare _mbAiScore, _mbAiTimer, and _mbAiDoneRound inside Math Blitz Qc()',
  `        u = kc(11.5 / s, 7.8, 13),
        d = u,
        f = 0,
        p = 0,
        m = !1,`,
  `        u = kc(11.5 / s, 7.8, 13),
        d = u,
        f = 0,
        p = 0,
        _mbAiScore = 0,
        _mbAiTimer = 3.2,
        _mbAiDoneRound = -1,
        m = !1,`
);

assertReplace(
  'Wrap Math Blitz #mb-canvas in #mb-stage',
  `        <canvas id="mb-canvas" class="minigame-canvas"></canvas>
        <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:8px;">`,
  `        <div id="mb-stage" style="position:relative; width:100%; display:flex; justify-content:center;">
          <canvas id="mb-canvas" class="minigame-canvas"></canvas>
        </div>
        <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:8px;">`
);

assertReplace(
  'Reset _mbAiDoneRound inside Math Blitz M()',
  `              : ((d = u), (_mbAiTimer = 2.6 + Math.random() * 2.2), (j.textContent = \`📝 Runde: \${l + 1} / 5\`)));`,
  `              : ((d = u), (_mbAiTimer = 2.6 + Math.random() * 2.2), (_mbAiDoneRound = -1), (j.textContent = \`📝 Runde: \${l + 1} / 5\`)));`
);

assertReplace(
  'Mount readyOverlay on #mb-stage in Math Blitz Qc()',
  `      let T = e.querySelector(\`#mb-canvas\`),
        E = Pc(T, wc, Tc),`,
  `      let T = e.querySelector(\`#mb-canvas\`),
        _mbReady = mountReadyOverlay(e.querySelector(\`#mb-stage\`), {
          title: \`TUM 1,0-Mathe- & Logik-Blitzduell\`,
          badge: \`5 RUNDEN · 1,0-CHECK\`,
          playerColor: \`#34d399\`,
          playerLabel: a ? \`P1: [1/2/3/4] · P2: [7/8/9/0]\` : \`DU BIST SPIELER 1 · [1/2/3/4]\`,
          controls: a ? [\`[1/2/3/4] P1 Antwort\`, \`[7/8/9/0 / Pfeile] P2 Antwort\`] : [\`[1/2/3/4] oder Klick: Antwort A–D\`],
          rewardText: \`Mind. 3/5 für die glatte 1,0!\`,
          accentColor: \`#34d399\`,
        }),
        E = Pc(T, wc, Tc),`
);

assertReplace(
  'Guard Math Blitz keyboard input while readyOverlay is waiting',
  `        P = (e) => {
          let t = e.key.toLowerCase();
          ([
            \`1\`,
            \`2\`,
            \`3\`,
            \`4\`,`,
  `        P = (e) => {
          if (_mbReady?.isWaiting()) return;
          let t = e.key.toLowerCase();
          ([
            \`1\`,
            \`2\`,
            \`3\`,
            \`4\`,`
);

assertReplace(
  'Guard Math Blitz pointer input while readyOverlay is waiting',
  `        I = (e) => {
          if (S === \`done\`) {`,
  `        I = (e) => {
          if (_mbReady?.isWaiting()) return;
          if (S === \`done\`) {`
);

assertReplace(
  'Destroy _mbReady on Math Blitz unmount z()',
  `        z = () => {
          (cancelAnimationFrame(L), T.removeEventListener(\`pointerdown\`, I), window.removeEventListener(\`keydown\`, P));
        };`,
  `        z = () => {
          (_mbReady?.destroy?.(), cancelAnimationFrame(L), T.removeEventListener(\`pointerdown\`, I), window.removeEventListener(\`keydown\`, P));
        };`
);

assertReplace(
  'Pause Math Blitz timer V(t) while readyOverlay is waiting (still render chalkboard)',
  `        U = (e) => {
          if (r) return;
          let t = Math.min(0.05, Math.max(0.001, (e - R) / 1e3));
          ((R = e), V(t), H(), r || (L = requestAnimationFrame(U)));
        };
      L = requestAnimationFrame(U);
    },
    l = null,
    u = We(`,
  `        U = (e) => {
          if (r) return;
          let t = Math.min(0.05, Math.max(0.001, (e - R) / 1e3));
          ((R = e), !_mbReady?.isWaiting() && V(t), H(), r || (L = requestAnimationFrame(U)));
        };
      L = requestAnimationFrame(U);
    },
    l = null,
    u = We(`
);

// ============================================================================
// 3. TOP-BAR MONEY & POKÉBALL/BERRY HUD (hf + vf)
// ============================================================================
assertReplace(
  'Add #top-poke-hud pill button inside top-bar utility buttons in hf()',
  `          <div class="top-utility-btns">
            <button id="btn-closeup" class="top-pill-btn"`,
  `          <div class="top-utility-btns">
            <button id="top-poke-hud" class="top-pill-btn" title="Poké-Inventar &amp; Pokédex öffnen">🔴 0 · 🔵 0 · 🍓 0</button>
            <button id="btn-closeup" class="top-pill-btn"`
);

assertReplace(
  'Bind #top-poke-hud click handler in hf()',
  `    document.querySelector(\`#btn-rules\`)?.addEventListener(\`click\`, () => Lf()),`,
  `    document.querySelector(\`#top-poke-hud\`)?.addEventListener(\`click\`, () => {
      $ && _plfOpenPokemonBox(fu($));
    }),
    document.querySelector(\`#btn-rules\`)?.addEventListener(\`click\`, () => Lf()),`
);

assertReplace(
  'Display cleanMoney and hotMoney in #top-scoreboard pills and update #top-poke-hud in vf()',
  `          <span class="mono val-love">\${e.lovePoints.toLocaleString(\`de-DE\`)} ❤️</span>
        </div>
      \`
      )
      .join(\`\`));`,
  `          <span class="mono val-love">\${e.lovePoints.toLocaleString(\`de-DE\`)} ❤️</span>
          <span class="mono" style="color:#4ade80; font-size:11.5px; font-weight:800;">💚 \${e.cleanMoney.toLocaleString(\`de-DE\`)} €</span>
          \${e.hotMoney > 0 ? \`<span class="mono" style="color:#fb923c; font-size:11px; font-weight:800;">🔥 \${e.hotMoney.toLocaleString(\`de-DE\`)} €</span>\` : \`\`}
        </div>
      \`
      )
      .join(\`\`));
  const _tph = document.querySelector(\`#top-poke-hud\`);
  if (_tph) {
    const _pb = e.pokeballs || { pokeball: 0, superball: 0, berry: 0 };
    _tph.textContent = \`🔴 \${_pb.pokeball || 0} · 🔵 \${_pb.superball || 0} · 🍓 \${_pb.berry || 0}\`;
  }`
);

assertReplace(
  'Show team count + ball/berry inventory on #hud-open-pokebox in vf()',
  `      <button id="hud-open-pokebox" class="cockpit-mini-pill pokemon-slot-pill" title="Pokémon-Box &amp; Team (\${(e.activePokemon || []).length}/2)">🔴 \${(e.activePokemon || []).length}/2</button>`,
  `      <button id="hud-open-pokebox" class="cockpit-mini-pill pokemon-slot-pill" title="Pokémon-Box &amp; Team (\${(e.activePokemon || []).length}/2)">🔴 \${(e.activePokemon || []).length}/2 · ⚪\${e.pokeballs?.pokeball || 0} 🔵\${e.pokeballs?.superball || 0} 🍓\${e.pokeballs?.berry || 0}</button>`
);

// ============================================================================
// 4. WALKING WILD POKÉMON + WALK-UP AUTO-ENCOUNTER + HUD PROMPTS
// ============================================================================
assertReplace(
  'Pass walkability callback ad to ensureWildPokemonSpawns',
  `  ensureWildPokemonSpawns(gs, H, ee);`,
  `  ensureWildPokemonSpawns(gs, H, ee, ad);`
);

replaceAllSafe(
  'Pass walkability callback ad to respawnWildPokemon',
  `respawnWildPokemon($, spawn.id, H, ee);`,
  `respawnWildPokemon($, spawn.id, H, ee, ad);`
);

assertReplace(
  'Add lastWildPokeZoneKey field to cd simulation object',
  `    lastBuildingZoneKey = null;`,
  `    lastBuildingZoneKey = null;
    lastWildPokeZoneKey = null;`
);

assertReplace(
  'Step walking wild Pokémon inside cd.step()',
  `        this.stepPedestrians(i, t, a),
        this.stepPopups(i));`,
  `        this.stepPedestrians(i, t, a),
        !document.querySelector(\`#plf-modal-backdrop\`) && stepWildPokemon(t, i, H, ee, ad),
        this.stepPopups(i));`
);

assertReplace(
  'Add walk-up auto-encounter for wild Pokémon in cd.stepPlayerMovement()',
  `      let C = this.findNearbyBuilding(n, 0.72);
      if (C) {
        let e = \`\${n.id}:\${C.id}\`;
        this.lastBuildingZoneKey !== e && S > 5e-4 && ((this.lastBuildingZoneKey = e), i.onEnterBuildingZone?.(C));
      } else this.lastBuildingZoneKey && (this.findNearbyBuilding(n, 1.05) || (this.lastBuildingZoneKey = null));`,
  `      let C = this.findNearbyBuilding(n, 0.72);
      if (C) {
        let e = \`\${n.id}:\${C.id}\`;
        this.lastBuildingZoneKey !== e && S > 5e-4 && ((this.lastBuildingZoneKey = e), i.onEnterBuildingZone?.(C));
      } else this.lastBuildingZoneKey && (this.findNearbyBuilding(n, 1.05) || (this.lastBuildingZoneKey = null));
      let _wpAuto = findNearbyWildPokemon(t, n, 0.92);
      if (_wpAuto) {
        let _wpKey = \`\${n.id}:\${_wpAuto.id}\`;
        if (this.lastWildPokeZoneKey !== _wpKey && S > 5e-4 && !document.querySelector(\`#plf-modal-backdrop\`)) {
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
        }
      } else if (this.lastWildPokeZoneKey && !findNearbyWildPokemon(t, n, 1.35)) {
        this.lastWildPokeZoneKey = null;
      }`
);

assertReplace(
  'Broaden wild Pokémon catch radius and show popup when out of balls in triggerPrimaryAction()',
  `      let _wp = findNearbyWildPokemon(e, a, 1.45);
      if (_wp && (e.players[e.activePlayerIndex]?.pokeballs?.pokeball > 0 || e.players[e.activePlayerIndex]?.pokeballs?.superball > 0)) {
        _plfLaunchPokemonCatch(_wp);
        return;
      }`,
  `      let _wp = findNearbyWildPokemon(e, a, 1.65);
      if (_wp) {
        if ((a.pokeballs?.pokeball || 0) > 0 || (a.pokeballs?.superball || 0) > 0) {
          _plfLaunchPokemonCatch(_wp);
          return;
        }
        this.spawnFloatingPopup(o, s, \`🔴 Keine Pokébälle! (Flohmarkt / Pfandhaus / Strand)\`, \`#f87171\`);
        return;
      }`
);

assertReplace(
  'Show nearby wild Pokémon pill in drawMinimalTopLeftHud()',
  `      if (o) {
        let t = \`\${o.emoji} \${o.shortLabel}  ·  [E / Enter] Ort betreten\`;
        (this.drawHudPill(e, 16, l, t, \`#fde047\`, \`rgba(15, 20, 29, 0.9)\`), (l += 36));
      }`,
  `      if (o) {
        let t = \`\${o.emoji} \${o.shortLabel}  ·  [E / Enter] Ort betreten\`;
        (this.drawHudPill(e, 16, l, t, \`#fde047\`, \`rgba(15, 20, 29, 0.9)\`), (l += 36));
      }
      let _wpHud = findNearbyWildPokemon(t, r, 1.65);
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
      }`
);

assertReplace(
  'Compute _wpCockpit for right cockpit #hud-enter-bld in vf()',
  `  let m = lf(e),
    h = q.find(`,
  `  let m = lf(e),
    _wpCockpit = !m ? findNearbyWildPokemon($, e, 1.65) : null,
    h = q.find(`
);

assertReplace(
  'Enable #hud-enter-bld for nearby wild Pokémon in vf()',
  `        <button id="hud-enter-bld" class="cockpit-btn \${m ? \`ready-highlight\` : \`\`}" \${m ? \`\` : \`disabled\`} title="\${m ? \`\${m.name} betreten [E / ENTER]\` : \`Fahre an ein Gebäude heran\`}">
          <span class="cockpit-btn-icon">\${g ? \`📬\` : _ ? \`📂\` : \`💬\`}</span>
          <span>\${m ? m.shortLabel : \`Sprechen\`}</span>
          <span class="cockpit-btn-key">[E / ENTER]</span>
        </button>`,
  `        <button id="hud-enter-bld" class="cockpit-btn \${m || _wpCockpit ? \`ready-highlight\` : \`\`}" \${m || _wpCockpit ? \`\` : \`disabled\`} title="\${m ? \`\${m.name} betreten [E / ENTER]\` : _wpCockpit ? \`Wildes \${POKEMON_CATALOG[_wpCockpit.pokeId]?.name || \`Pokémon\`} fangen [E / ENTER]\` : \`Fahre an ein Gebäude heran\`}">
          <span class="cockpit-btn-icon">\${m ? (g ? \`📬\` : _ ? \`📂\` : \`💬\`) : _wpCockpit ? \`🔴\` : \`💬\`}</span>
          <span>\${m ? m.shortLabel : _wpCockpit ? \`\${POKEMON_CATALOG[_wpCockpit.pokeId]?.name || \`Pokémon\`} fangen\` : \`Sprechen\`}</span>
          <span class="cockpit-btn-key">[E / ENTER]</span>
        </button>`
);

assertReplace(
  'Launch wild Pokémon catch on #hud-enter-bld click in vf()',
  `    S.querySelector(\`#hud-enter-bld\`)?.addEventListener(\`click\`, () => {
      m && Cf(m);
    }),`,
  `    S.querySelector(\`#hud-enter-bld\`)?.addEventListener(\`click\`, () => {
      m
        ? Cf(m)
        : _wpCockpit &&
          ((e.pokeballs?.pokeball || 0) > 0 || (e.pokeballs?.superball || 0) > 0
            ? _plfLaunchPokemonCatch(_wpCockpit)
            : cd.spawnFloatingPopup(
                e.wx ?? e.x + 0.5,
                e.wy ?? e.y + 0.5,
                \`🔴 Keine Pokébälle! (Flohmarkt / Pfandhaus / Strand)\`,
                \`#f87171\`
              ));
    }),`
);

// ============================================================================
// 5. ROUTE neon_trip TO launchNeonRaveTripV2
// ============================================================================
assertReplace(
  'Update festival_neon_trip menu copy in Ru()',
  `          id: \`festival_neon_trip\`,
          activityId: \`festival_neon_trip\`,
          title: \`🍄 Wilder Neon-Rave-Trip vor der Hauptbühne\`,
          desc: \`Surfe durch leuchtende Pop-Art-Basswellen und sammle Euphorie-Herzen!\`,`,
  `          id: \`festival_neon_trip\`,
          activityId: \`festival_neon_trip\`,
          title: \`🍄 Wilder Neon-Rave-Trip vor der Hauptbühne\`,
          desc: \`26 s · 9 Klarheits-Sterne · Sieg: +8 Charme, +260 € & +235 ❤️\`,`
);

assertReplace(
  'Route case neon_trip in Mf() to launchNeonRaveTripV2',
  `    case \`neon_trip\`:
      Bd = el(o, { playerName: r.name, playerId: r.id, difficulty: r.stats.charme >= 70 ? 1 : 2 }, (e) => {
        s(e.won, e.summary);
      });
      break;`,
  `    case \`neon_trip\`:
      Bd = launchNeonRaveTripV2(
        o,
        { playerId: r.id, playerName: r.name, difficulty: r.stats.charme >= 70 ? 1 : 2 },
        { showBriefing: We, sound: F, portraits: k },
        (res) => s(res.won, res.summary)
      );
      break;`
);

// ============================================================================
// 6. AUTOSCOOTER (dn): AI DEFAULT + REMOVE OLD COMIC WORDS + INTRO HIGHLIGHT
// ============================================================================
assertReplace(
  'Replace old comic onomatopoeia words in cn array',
  `var cn = [\`KRACH!\`, \`BAM!\`, \`ZAP!\`];`,
  `var cn = [\`ABPRALL!\`, \`TREFFER!\`, \`TURBO!\`];`
);

assertReplace(
  'Default Autoscooter dn() to 1P vs. 3 active AI cars',
  `function dn(e, t, n, r = 0, i = 0, a = \`ford_mustang\`, o = \`vw_eos\`) {
  let s = !0,`,
  `function dn(e, t, n, r = 0, i = 0, a = \`ford_mustang\`, o = \`vw_eos\`) {
  let s = !1,`
);

assertReplace(
  'Update Autoscooter initial #as-mode-btn and #as-p2 HUD text',
  `        <button id="as-mode-btn" class="btn btn-amber">👥 2P Live-Derby [M]</button>
      </div>
    </div>
    <div class="modal-body">
      <div class="minigame-hud-bar">
        <span id="as-p1" style="color:#fbbf24;">😎 Prollo (WASD): 0</span>
        <span id="as-timer">⏱️ 32.0s</span>
        <span id="as-p2" style="color:#34d399;">🧢 Mausi (Pfeile): 0</span>`,
  `        <button id="as-mode-btn" class="btn">🤖 1P vs. KI-Poser [M]</button>
      </div>
    </div>
    <div class="modal-body">
      <div class="minigame-hud-bar">
        <span id="as-p1" style="color:#fbbf24;">😎 Prollo (WASD): 0</span>
        <span id="as-timer">⏱️ 32.0s</span>
        <span id="as-p2" style="color:#34d399;">🤖 KI-Poser: 0</span>`
);

assertReplace(
  'Remove ZAP! comic text on Autoscooter drift boost',
  `        N(e.x, e.y - 26, \`ZAP!\`, \`#38bdf8\`),`,
  `        N(e.x, e.y - 26, \`TURBO!\`, \`#38bdf8\`),`
);

assertReplace(
  'Remove ZAP! comic text on Autoscooter wall bounce',
  `              (M(n.x, n.y, 7), n.hitCooldown <= 0 && ((n.hitCooldown = 0.22), N(n.x, n.y - 18, \`ZAP!\`, \`#38bdf8\`))));`,
  `              (M(n.x, n.y, 7), n.hitCooldown <= 0 && ((n.hitCooldown = 0.22), N(n.x, n.y - 18, \`ABPRALL!\`, \`#38bdf8\`))));`
);

assertReplace(
  'Remove ZAP!/BAM!/KRACH! comic texts on Autoscooter pickups',
  `              if (((e.active = !1), e.kind === \`turbo\`))
                ((n.boostTimer = 3.2), (n.score += 3), F.shinySparkle(), N(n.x, n.y - 24, \`ZAP!\`, \`#fde047\`));
              else if (e.kind === \`bass\`)
                (N(n.x, n.y - 22, \`BAM!\`, \`#fb923c\`),
                  F.bump(),
                  w.forEach((e) => {
                    if (e !== n && Math.hypot(e.x - n.x, e.y - n.y) < 165) {
                      let t = Math.atan2(e.y - n.y, e.x - n.x);
                      ((e.vx += Math.cos(t) * 340), (e.vy += Math.sin(t) * 340), (n.score += 5));
                    }
                  }));
              else if (e.kind === \`puddle\`) {
                let e = w.find((e) => e !== n && (e.id === \`poser\` || e.id === \`amt\`)) ?? w.find((e) => e !== n);
                ((e.spinTimer = 1.6),
                  (n.score += 4),
                  N(e.x, e.y - 22, \`KRACH!\`, \`#38bdf8\`),`,
  `              if (((e.active = !1), e.kind === \`turbo\`))
                ((n.boostTimer = 3.2), (n.score += 3), F.shinySparkle(), N(n.x, n.y - 24, \`TURBO!\`, \`#fde047\`));
              else if (e.kind === \`bass\`)
                (N(n.x, n.y - 22, \`BASS-WELLE!\`, \`#fb923c\`),
                  F.bump(),
                  w.forEach((e) => {
                    if (e !== n && Math.hypot(e.x - n.x, e.y - n.y) < 165) {
                      let t = Math.atan2(e.y - n.y, e.x - n.x);
                      ((e.vx += Math.cos(t) * 340), (e.vy += Math.sin(t) * 340), (n.score += 5));
                    }
                  }));
              else if (e.kind === \`puddle\`) {
                let e = w.find((e) => e !== n && (e.id === \`poser\` || e.id === \`amt\`)) ?? w.find((e) => e !== n);
                ((e.spinTimer = 1.6),
                  (n.score += 4),
                  N(e.x, e.y - 22, \`RUTSCH!\`, \`#38bdf8\`),`
);

assertReplace(
  'Update Autoscooter intro overlay to highlight DEIN AUTO and [ENTER] zum Starten',
  `      c === \`intro\`
        ? (E.fillText(\`⚡ WIESN AUTOSCOOTER DERBY! ⚡\`, 398, 194),
          (E.fillStyle = \`#f8fafc\`),
          (E.font = \`bold 15px "Space Grotesk", sans-serif\`),
          E.fillText(\`Direkte Vogelperspektive: P1 WASD + [SPACE] Boost · P2 Pfeile + [SHIFT/ENTER] Boost!\`, 398, 244),
          (E.fillStyle = \`#34d399\`),
          (E.font = \`13.5px "Space Grotesk", sans-serif\`),
          E.fillText(\`[ENTER / LEERTASTE] Start · [M] Solo / 2-Spieler umschalten\`, 398, 294))`,
  `      c === \`intro\`
        ? (E.fillText(\`⚡ WIESN AUTOSCOOTER DERBY! ⚡\`, 398, 190),
          (E.fillStyle = t === \`prollo\` ? x : C),
          (E.font = \`bold 16px "Space Grotesk", sans-serif\`),
          E.fillText(\`DEIN AUTO: \${t === \`prollo\` ? \`Prollo (\${v.shortName})\` : \`Mausi (\${y.shortName})\`} · \${s ? \`2P Live-Derby\` : \`1P vs. 3 KI-Autos\`}\`, 398, 228),
          (E.fillStyle = \`#f8fafc\`),
          (E.font = \`bold 14px "Space Grotesk", sans-serif\`),
          E.fillText(s ? \`P1 WASD + [SPACE] Boost · P2 Pfeile + [SHIFT/ENTER] Boost\` : \`WASD / Pfeile lenken · [SPACE / SHIFT] Turbo-Boost!\`, 398, 260),
          (E.fillStyle = \`#34d399\`),
          (E.font = \`bold 14px "Space Grotesk", sans-serif\`),
          E.fillText(\`[ENTER] zum Starten · [M] 1P KI / 2P umschalten\`, 398, 298))`
);

// ============================================================================
// 7. MOUNT readyOverlay ON 7 CLASSIC MINIGAMES (Rr, sa, Vc, Uc, Wc, Gc, tl)
// ============================================================================
// 7a. Moorhuhn (Rr)
assertReplace(
  'Wrap Moorhuhn #mh-canvas in #mh-stage',
  `      <canvas id="mh-canvas" class="minigame-canvas" width="800" height="500" style="cursor:crosshair;"></canvas>`,
  `      <div id="mh-stage" style="position:relative; width:100%; display:flex; justify-content:center;">
        <canvas id="mh-canvas" class="minigame-canvas" width="800" height="500" style="cursor:crosshair;"></canvas>
      </div>`
);

assertReplace(
  'Mount readyOverlay on #mh-stage in Moorhuhn Rr()',
  `    window.addEventListener(\`keyup\`, q),
    N());`,
  `    window.addEventListener(\`keyup\`, q),
    N(),
    P());
  let _mhReady = mountReadyOverlay(e.querySelector(\`#mh-stage\`), {
    title: \`Wiesn-Moorhuhn: Panorama-Rosenjagd\`,
    badge: \`30 SEK. · ROSENJAGD\`,
    playerColor: \`#fbbf24\`,
    playerLabel: \`🎯 DEIN FADENKREUZ · MAUS / [SPACE]\`,
    controls: [\`Maus: Zielen & Schießen\`, \`[A/D] Panorama schwenken\`, \`[SPACE / Rechtsklick] Nachladen\`],
    rewardText: \`Ab 210 Pkt.: Pracht-Rose!\`,
    accentColor: \`#f59e0b\`,
    onStart: () => {
      i === \`intro\` && V(\`play1\`);
    },
  });`
);

assertReplace(
  'Avoid double intro box underneath readyOverlay in Moorhuhn Rr()',
  `      i === \`intro\` || i === \`handoff\` || i === \`done\`)`,
  `      i === \`handoff\` || i === \`done\` || (i === \`intro\` && !_mhReady?.isWaiting()))`
);

assertReplace(
  'Pause Moorhuhn te() and destroy _mhReady on unmount',
  `  function ae(e) {
    if (ie) return;
    let t = Math.min(0.05, (e - S) / 1e3);
    ((S = e), te(t), re(), ie || (x = requestAnimationFrame(ae)));
  }
  return (
    (x = requestAnimationFrame(ae)),
    () => {
      ((ie = !0),
        cancelAnimationFrame(x),`,
  `  function ae(e) {
    if (ie) return;
    let t = Math.min(0.05, (e - S) / 1e3);
    ((S = e), !_mhReady?.isWaiting() && te(t), re(), ie || (x = requestAnimationFrame(ae)));
  }
  return (
    (x = requestAnimationFrame(ae)),
    () => {
      ((ie = !0),
        _mhReady?.destroy?.(),
        cancelAnimationFrame(x),`
);

// 7b. Bomberman (sa)
assertReplace(
  'Wrap Bomberman #bm-canvas in #bm-stage',
  `        <div style="display:flex; justify-content:center; width:100%;">
          <canvas id="bm-canvas" class="minigame-canvas"`,
  `        <div id="bm-stage" style="position:relative; display:flex; justify-content:center; width:100%;">
          <canvas id="bm-canvas" class="minigame-canvas"`
);

assertReplace(
  'Mount readyOverlay, guard keydown, pause he(), and destroy _bmReady in Bomberman sa()',
  `      ee());
    let Se = performance.now(),
      Ce = (e) => {
        if (c) return;
        let n = Math.min(0.05, Math.max(0.001, (e - Se) / 1e3));
        ((Se = e), he(n), u || (_e(e), (t = requestAnimationFrame(Ce))));
      };
    return (
      (t = requestAnimationFrame(Ce)),
      () => {
        (cancelAnimationFrame(t),`,
  `      ee());
    let _bmReady = mountReadyOverlay(e.querySelector(\`#bm-stage\`), {
        title: i.title,
        badge: i.badge || \`13×11 ARENA\`,
        playerColor: \`#facc15\`,
        playerLabel: \`🟡 DEIN BOMBER: OBEN LINKS\`,
        controls: [\`[WASD / Pfeile] Laufen\`, \`[SPACE] Bombe legen\`, \`[E] Fernzünder\`],
        rewardText: \`Ziel: \${i.targetIcon} \${i.targetName}\`,
        accentColor: i.accent || \`#facc15\`,
      }),
      Se = performance.now(),
      Ce = (e) => {
        if (c) return;
        let n = Math.min(0.05, Math.max(0.001, (e - Se) / 1e3));
        ((Se = e), !_bmReady?.isWaiting() && he(n), u || (_e(e), (t = requestAnimationFrame(Ce))));
      };
    return (
      (t = requestAnimationFrame(Ce)),
      () => {
        (_bmReady?.destroy?.(),
          cancelAnimationFrame(t),`
);

assertReplace(
  'Guard Bomberman keydown while readyOverlay is waiting',
  `    let ye = (e) => {
        if (isRebindingOpen()) return;`,
  `    let ye = (e) => {
        if (isRebindingOpen() || _bmReady?.isWaiting()) return;`
);

// 7c. Laser-Heist (Vc)
assertReplace(
  'Wrap Laser-Heist #lh-canvas in #lh-stage',
  `        <canvas id="lh-canvas" class="minigame-canvas"></canvas>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <span style="font-size:12.5px; color:var(--text-secondary);">Steuerung: <strong>WASD / Pfeiltasten</strong> schleichen`,
  `        <div id="lh-stage" style="position:relative; width:100%; display:flex; justify-content:center;">
          <canvas id="lh-canvas" class="minigame-canvas"></canvas>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <span style="font-size:12.5px; color:var(--text-secondary);">Steuerung: <strong>WASD / Pfeiltasten</strong> schleichen`
);

assertReplace(
  'Mount readyOverlay in Laser-Heist Vc()',
  `      let k = e.querySelector(\`#lh-canvas\`),
        A = Pc(k, wc, Tc),`,
  `      let k = e.querySelector(\`#lh-canvas\`),
        _lhReady = mountReadyOverlay(e.querySelector(\`#lh-stage\`), {
          title: \`Laser-Tresor & Herz-Diamant\`,
          badge: \`35 SEK. · STEALTH\`,
          playerColor: \`#facc15\`,
          playerLabel: \`🟡 DEIN EINBRECHER · WASD\`,
          controls: [\`[WASD / Pfeile] Schleichen\`, \`[SPACE] Hechtrolle\`, \`[E] Schalter\`],
          rewardText: \`Schalter A+B → Diamant → Luke!\`,
          accentColor: \`#38bdf8\`,
        }),
        A = Pc(k, wc, Tc),`
);

assertReplace(
  'Guard Laser-Heist inputs while readyOverlay is waiting',
  `        B = (e) => {
          let t = e.key.toLowerCase();
          ([\`w\`, \`a\`, \`s\`, \`d\`, \`arrowup\`, \`arrowdown\`, \`arrowleft\`, \`arrowright\`, \` \`, \`e\`, \`enter\`].includes(t) &&`,
  `        B = (e) => {
          if (_lhReady?.isWaiting()) return;
          let t = e.key.toLowerCase();
          ([\`w\`, \`a\`, \`s\`, \`d\`, \`arrowup\`, \`arrowdown\`, \`arrowleft\`, \`arrowright\`, \` \`, \`e\`, \`enter\`].includes(t) &&`
);

assertReplace(
  'Destroy _lhReady and pause ie() in Laser-Heist Vc()',
  `        K = () => {
          (cancelAnimationFrame(W),
            k.removeEventListener(\`pointerdown\`, U),`,
  `        K = () => {
          (_lhReady?.destroy?.(),
            cancelAnimationFrame(W),
            k.removeEventListener(\`pointerdown\`, U),`
);

assertReplace(
  'Pause Laser-Heist timer/physics while readyOverlay is waiting',
  `        J = (e) => {
          if (r) return;
          let t = Math.min(0.05, Math.max(0.001, (e - G) / 1e3));
          ((G = e), ie(t), ae(), r || (W = requestAnimationFrame(J)));
        };`,
  `        J = (e) => {
          if (r) return;
          let t = Math.min(0.05, Math.max(0.001, (e - G) / 1e3));
          ((G = e), !_lhReady?.isWaiting() && ie(t), ae(), r || (W = requestAnimationFrame(J)));
        };`
);

// 7d. Wanzen-Decoder (Uc)
assertReplace(
  'Wrap Wanzen-Decoder #wt-canvas in #wt-stage',
  `        <canvas id="wt-canvas" class="minigame-canvas"></canvas>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" id="wt-f-dec" class="btn">`,
  `        <div id="wt-stage" style="position:relative; width:100%; display:flex; justify-content:center;">
          <canvas id="wt-canvas" class="minigame-canvas"></canvas>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" id="wt-f-dec" class="btn">`
);

assertReplace(
  'Mount readyOverlay in Wanzen-Decoder Uc()',
  `      let C = e.querySelector(\`#wt-canvas\`),
        w = Pc(C, wc, Tc),`,
  `      let C = e.querySelector(\`#wt-canvas\`),
        _wtReady = mountReadyOverlay(e.querySelector(\`#wt-stage\`), {
          title: \`Richtmikrofon & Wanzen-Decoder\`,
          badge: \`3 SNIPPETS · 30 SEK.\`,
          playerColor: \`#34d399\`,
          playerLabel: \`📡 DEIN FREQUENZ-REGLER\`,
          controls: [\`[A/D] Frequenz\`, \`[W/S] Winkel / Phase\`],
          rewardText: \`Halte >80% Signal-Deckung!\`,
          accentColor: \`#34d399\`,
        }),
        w = Pc(C, wc, Tc),`
);

assertReplace(
  'Guard Wanzen-Decoder keyboard input while readyOverlay is waiting',
  `        A = (e) => {
          let t = e.key.toLowerCase();
          ([\`w\`, \`a\`, \`s\`, \`d\`, \`arrowup\`, \`arrowdown\`, \`arrowleft\`, \`arrowright\`].includes(t) &&
            (e.preventDefault(), b.add(t)),`,
  `        A = (e) => {
          if (_wtReady?.isWaiting()) return;
          let t = e.key.toLowerCase();
          ([\`w\`, \`a\`, \`s\`, \`d\`, \`arrowup\`, \`arrowdown\`, \`arrowleft\`, \`arrowright\`].includes(t) &&
            (e.preventDefault(), b.add(t)),`
);

assertReplace(
  'Destroy _wtReady on Wanzen-Decoder unmount',
  `        z = () => {
          (cancelAnimationFrame(L),
            C.removeEventListener(\`pointerdown\`, N),`,
  `        z = () => {
          (_wtReady?.destroy?.(),
            cancelAnimationFrame(L),
            C.removeEventListener(\`pointerdown\`, N),`
);

assertReplace(
  'Pause Wanzen-Decoder V(t) while readyOverlay is waiting',
  `        U = (e) => {
          if (r) return;
          let t = Math.min(0.05, Math.max(0.001, (e - R) / 1e3));
          ((R = e), V(t), H(), r || (L = requestAnimationFrame(U)));
        };
      L = requestAnimationFrame(U);
    };
  return (
    (i = We(
      e,
      {
        title: \`Wanzen- & Richtmikrofon-Decoder\`,`,
  `        U = (e) => {
          if (r) return;
          let t = Math.min(0.05, Math.max(0.001, (e - R) / 1e3));
          ((R = e), !_wtReady?.isWaiting() && V(t), H(), r || (L = requestAnimationFrame(U)));
        };
      L = requestAnimationFrame(U);
    };
  return (
    (i = We(
      e,
      {
        title: \`Wanzen- & Richtmikrofon-Decoder\`,`
);

// 7e. Blüten-Druckerei (Wc)
assertReplace(
  'Wrap Blüten-Druckerei #cp-canvas in #cp-stage',
  `        <canvas id="cp-canvas" class="minigame-canvas"></canvas>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" id="cp-left-btn" class="btn">`,
  `        <div id="cp-stage" style="position:relative; width:100%; display:flex; justify-content:center;">
          <canvas id="cp-canvas" class="minigame-canvas"></canvas>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="button" id="cp-left-btn" class="btn">`
);

assertReplace(
  'Mount readyOverlay in Blüten-Druckerei Wc()',
  `      let T = Pc(e.querySelector(\`#cp-canvas\`), wc, Tc),`,
  `      let _cpReady = mountReadyOverlay(e.querySelector(\`#cp-stage\`), {
          title: \`Blüten-Druckerei & UV-Check\`,
          badge: \`6 BÖGEN · UV-PRÜFUNG\`,
          playerColor: \`#c084fc\`,
          playerLabel: \`🔍 PRÜFE JEDEN DRUCKBOGEN\`,
          controls: [\`[A/D] Platte zentrieren\`, \`[SPACE] Pressen\`, \`[W] Waschen / [S] Schredder\`],
          rewardText: \`Mind. 4/6 Bögen sauber sortieren!\`,
          accentColor: \`#a855f7\`,
        }),
        T = Pc(e.querySelector(\`#cp-canvas\`), wc, Tc),`
);

assertReplace(
  'Guard Blüten-Druckerei keyboard input while readyOverlay is waiting',
  `        P = (e) => {
          let t = e.key.toLowerCase();
          ([\`a\`, \`d\`, \`w\`, \`s\`, \`arrowleft\`, \`arrowright\`, \`arrowup\`, \`arrowdown\`, \` \`, \`enter\`].includes(t) &&`,
  `        P = (e) => {
          if (_cpReady?.isWaiting()) return;
          let t = e.key.toLowerCase();
          ([\`a\`, \`d\`, \`w\`, \`s\`, \`arrowleft\`, \`arrowright\`, \`arrowup\`, \`arrowdown\`, \` \`, \`enter\`].includes(t) &&`
);

assertReplace(
  'Destroy _cpReady on Blüten-Druckerei unmount',
  `        z = () => {
          (cancelAnimationFrame(L), window.removeEventListener(\`keydown\`, P), window.removeEventListener(\`keyup\`, I));
        };`,
  `        z = () => {
          (_cpReady?.destroy?.(), cancelAnimationFrame(L), window.removeEventListener(\`keydown\`, P), window.removeEventListener(\`keyup\`, I));
        };`
);

assertReplace(
  'Pause Blüten-Druckerei V(t) while readyOverlay is waiting',
  `        U = (e) => {
          if (r) return;
          let t = Math.min(0.05, Math.max(0.001, (e - R) / 1e3));
          ((R = e), V(t), H(), r || (L = requestAnimationFrame(U)));
        };
      L = requestAnimationFrame(U);
    };
  return (
    (i = We(
      e,
      {
        title: \`Blüten-Druckerei & UV-Geldwäsche\`,`,
  `        U = (e) => {
          if (r) return;
          let t = Math.min(0.05, Math.max(0.001, (e - R) / 1e3));
          ((R = e), !_cpReady?.isWaiting() && V(t), H(), r || (L = requestAnimationFrame(U)));
        };
      L = requestAnimationFrame(U);
    };
  return (
    (i = We(
      e,
      {
        title: \`Blüten-Druckerei & UV-Geldwäsche\`,`
);

// 7f. Postzug (Gc)
assertReplace(
  'Wrap Postzug #pt-canvas in #pt-stage',
  `        <canvas id="pt-canvas" class="minigame-canvas"></canvas>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <span style="font-size:12.5px; color:var(--text-secondary);">Direkte Bildschirm-Steuerung:`,
  `        <div id="pt-stage" style="position:relative; width:100%; display:flex; justify-content:center;">
          <canvas id="pt-canvas" class="minigame-canvas"></canvas>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <span style="font-size:12.5px; color:var(--text-secondary);">Direkte Bildschirm-Steuerung:`
);

assertReplace(
  'Mount readyOverlay in Postzug Gc()',
  `      let D = e.querySelector(\`#pt-canvas\`),
        O = Pc(D, wc, Tc),`,
  `      let D = e.querySelector(\`#pt-canvas\`),
        _ptReady = mountReadyOverlay(e.querySelector(\`#pt-stage\`), {
          title: \`Postzug- & Geldtransporter-Coup\`,
          badge: \`3 GOLDKISTEN · 38 SEK.\`,
          playerColor: \`#fbbf24\`,
          playerLabel: \`🚂 DEIN HELFER AM SEIL\`,
          controls: [\`[WASD / Pfeile] Spur halten\`, \`Grüne Magnet-Zone treffen\`],
          rewardText: \`Alle 3 Goldkisten verladen!\`,
          accentColor: \`#fbbf24\`,
        }),
        O = Pc(D, wc, Tc),`
);

assertReplace(
  'Guard Postzug keyboard input while readyOverlay is waiting',
  `        I = (e) => {
          let t = e.key.toLowerCase();
          ([\`w\`, \`a\`, \`s\`, \`d\`, \`arrowup\`, \`arrowdown\`, \`arrowleft\`, \`arrowright\`].includes(t) &&
            (e.preventDefault(), T.add(t), (E = null)),`,
  `        I = (e) => {
          if (_ptReady?.isWaiting()) return;
          let t = e.key.toLowerCase();
          ([\`w\`, \`a\`, \`s\`, \`d\`, \`arrowup\`, \`arrowdown\`, \`arrowleft\`, \`arrowright\`].includes(t) &&
            (e.preventDefault(), T.add(t), (E = null)),`
);

assertReplace(
  'Destroy _ptReady and pause G(t) in Postzug Gc()',
  `        U = () => {
          (cancelAnimationFrame(V),
            D.removeEventListener(\`pointerdown\`, R),`,
  `        U = () => {
          (_ptReady?.destroy?.(),
            cancelAnimationFrame(V),
            D.removeEventListener(\`pointerdown\`, R),`
);

assertReplace(
  'Pause Postzug simulation while readyOverlay is waiting',
  `        ee = (e) => {
          if (r) return;
          let t = Math.min(0.05, Math.max(0.001, (e - H) / 1e3));
          ((H = e), G(t), K(), r || (V = requestAnimationFrame(ee)));
        };`,
  `        ee = (e) => {
          if (r) return;
          let t = Math.min(0.05, Math.max(0.001, (e - H) / 1e3));
          ((H = e), !_ptReady?.isWaiting() && G(t), K(), r || (V = requestAnimationFrame(ee)));
        };`
);

// 7g. Schweiß-DIY (tl)
assertReplace(
  'Wrap Schweiß-DIY #wd-canvas in #wd-stage',
  `        <canvas id="wd-canvas" class="minigame-canvas"></canvas>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
          <span style="font-size:12.5px; color:var(--text-secondary);">Steuerung: <strong>WASD / Pfeiltasten</strong> Brenner führen`,
  `        <div id="wd-stage" style="position:relative; width:100%; display:flex; justify-content:center;">
          <canvas id="wd-canvas" class="minigame-canvas"></canvas>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
          <span style="font-size:12.5px; color:var(--text-secondary);">Steuerung: <strong>WASD / Pfeiltasten</strong> Brenner führen`
);

assertReplace(
  'Mount readyOverlay in Schweiß-DIY tl()',
  `      let w = e.querySelector(\`#wd-canvas\`),
        T = Pc(w, wc, Tc),`,
  `      let w = e.querySelector(\`#wd-canvas\`),
        _wdReady = mountReadyOverlay(e.querySelector(\`#wd-stage\`), {
          title: r ? \`Turbo-Satellitenschüssel\` : \`Metall-Einheitskugel\`,
          badge: \`DIY-SCHWEISSWERKSTATT\`,
          playerColor: \`#38bdf8\`,
          playerLabel: \`🔥 DEIN SCHWEISSBRENNER\`,
          controls: [\`[WASD / Pfeile / Maus] Führen\`, \`[SPACE halten] Lichtbogen\`],
          rewardText: \`Schließe die komplette Leucht-Naht!\`,
          accentColor: \`#38bdf8\`,
        }),
        T = Pc(w, wc, Tc),`
);

assertReplace(
  'Guard Schweiß-DIY keyboard input while readyOverlay is waiting',
  `        A = (e) => {
          let t = e.key.toLowerCase();
          ([\`w\`, \`a\`, \`s\`, \`d\`, \`arrowup\`, \`arrowdown\`, \`arrowleft\`, \`arrowright\`, \` \`, \`enter\`].includes(t) &&`,
  `        A = (e) => {
          if (_wdReady?.isWaiting()) return;
          let t = e.key.toLowerCase();
          ([\`w\`, \`a\`, \`s\`, \`d\`, \`arrowup\`, \`arrowdown\`, \`arrowleft\`, \`arrowright\`, \` \`, \`enter\`].includes(t) &&`
);

assertReplace(
  'Destroy _wdReady on Schweiß-DIY unmount',
  `        z = () => {
          (cancelAnimationFrame(L),
            w.removeEventListener(\`pointermove\`, M),`,
  `        z = () => {
          (_wdReady?.destroy?.(),
            cancelAnimationFrame(L),
            w.removeEventListener(\`pointermove\`, M),`
);

assertReplace(
  'Pause Schweiß-DIY V(t) while readyOverlay is waiting',
  `        U = (e) => {
          if (i) return;
          let t = Math.min(0.05, Math.max(0.001, (e - R) / 1e3));
          ((R = e), V(t), H(), i || (L = requestAnimationFrame(U)));
        };`,
  `        U = (e) => {
          if (i) return;
          let t = Math.min(0.05, Math.max(0.001, (e - R) / 1e3));
          ((R = e), !_wdReady?.isWaiting() && V(t), H(), i || (L = requestAnimationFrame(U)));
        };`
);

// ============================================================================
// 8. CLEAN REAL-PERSON DISPLAY NAMES ACROSS src/legacyGame.js
//    (Order matters: replace Gamer-Chris-Joker BEFORE Gamer-Chris!
//     Note: "Papa Albert" already has 0 occurrences in src/legacyGame.js.)
// ============================================================================
replaceAllSafe('Clean name: Quassel-Queen Soso -> Soso', 'Quassel-Queen Soso', 'Soso');
replaceAllSafe('Clean name: Bühnen-Host Soso -> Soso', 'Bühnen-Host Soso', 'Soso');
replaceAllSafe('Clean text: Sosos Quassel-Abwehr! -> Sosos Charme-Abwehr!', 'Sosos Quassel-Abwehr!', 'Sosos Charme-Abwehr!');
replaceAllSafe(
  'Clean text: Quasselt jede Polizeistreife in Grund und Boden!',
  'Quasselt jede Polizeistreife in Grund und Boden!',
  'Lenkt jede Polizeistreife mit Charme ab!'
);
replaceAllSafe(
  'Clean text: Quasselt Kontrollen schwindelig!',
  'Quasselt Kontrollen schwindelig!',
  'Lenkt Kontrollen charmant ab!'
);
replaceAllSafe('Clean name: Wingman Patrick -> Patrick', 'Wingman Patrick', 'Patrick');
replaceAllSafe('Clean name: Patrick (Wingman-Crew) -> Patrick', 'Patrick (Wingman-Crew)', 'Patrick');
replaceAllSafe(
  'Clean text: Bruder Patrick als Wingman gewinnen!',
  'Bruder Patrick als Wingman gewinnen!',
  'Bruder Patrick in die Crew holen!'
);
replaceAllSafe(
  'Clean text: Bruder Patricks Wingman-Training',
  'Bruder Patricks Wingman-Training',
  'Bruder Patricks Akrobatik-Training'
);
replaceAllSafe('Clean name: Mama Monika -> Monika', 'Mama Monika', 'Monika');
replaceAllSafe('Clean name: Christiane (Annis Mama) -> Christiane', 'Christiane (Annis Mama)', 'Christiane');
replaceAllSafe('Clean name: DJ Jakl -> Jakl', 'DJ Jakl', 'Jakl');
replaceAllSafe('Clean name: Schmieriger Siggi -> Siggi', 'Schmieriger Siggi', 'Siggi');
replaceAllSafe('Clean name: Gamer-Chris-Joker -> Chris-Joker', 'Gamer-Chris-Joker', 'Chris-Joker');
replaceAllSafe('Clean name: Gamer-Chris -> Chris (Gaming)', 'Gamer-Chris', 'Chris (Gaming)');
replaceAllSafe('Clean name: Techno-Chris -> Chris (Techno)', 'Techno-Chris', 'Chris (Techno)');

// ============================================================================
// 9. BUMP VERSION TO v2.3 & ADD/UPDATE PLAYWRIGHT HOOKS ON window.__PLF_API__
// ============================================================================
replaceAllSafe('Bump version strings v2.2 -> v2.3', 'v2.2', 'v2.3');
replaceAllSafe('Bump Version 2.2 -> Version 2.3', 'Version 2.2', 'Version 2.3');

assertReplace(
  'Record result objects in existing launchAirhockeyTest and launchCurveFeverTest hooks',
  `  launchAirhockeyTest: () => {
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchAirhockeyPong(card, { twoPlayer: false }, { showBriefing: We, sound: F }, () => af());
    return true;
  },
  launchCurveFeverTest: () => {
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchCurveFever(card, { twoPlayer: false }, { showBriefing: We, sound: F }, () => af());
    return true;
  },`,
  `  launchAirhockeyTest: () => {
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchAirhockeyPong(card, { twoPlayer: false }, { showBriefing: We, sound: F }, (res) => { window.__PLF_LAST_AIRHOCKEY__ = res; af(); });
    return true;
  },
  launchCurveFeverTest: () => {
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchCurveFever(card, { twoPlayer: false }, { showBriefing: We, sound: F }, (res) => { window.__PLF_LAST_CURVE__ = res; af(); });
    return true;
  },`
);

assertReplace(
  'Add V2.3 Playwright test hooks (launchNeonTripTest, getWildPokemonInfo) on window.__PLF_API__',
  `  launchAutoscooterTest: () => {
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = dn(card, $ ? fu($).id : 'prollo', (res) => { window.__PLF_LAST_SCOOTER__ = res; af(); });
    return true;
  },
};`,
  `  launchAutoscooterTest: () => {
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = dn(card, $ ? fu($).id : 'prollo', (res) => { window.__PLF_LAST_SCOOTER__ = res; af(); });
    return true;
  },
  launchNeonTripTest: () => {
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchNeonRaveTripV2(card, { playerId: $ ? fu($).id : 'prollo', playerName: $ ? fu($).name : 'Prollo', difficulty: 1 }, { showBriefing: We, sound: F, portraits: k }, (res) => { window.__PLF_LAST_NEON_TRIP__ = res; af(); });
    return true;
  },
  getWildPokemonInfo: () => $ ? ({ count: ($.wildPokemonSpawns || []).length, spawns: ($.wildPokemonSpawns || []).map(s => ({ id: s.id, pokeId: s.pokeId, wx: s.wx, wy: s.wy, heading: s.heading, walkPhase: s.walkPhase, tile: H[Math.floor(s.wy)]?.[Math.floor(s.wx)] })) }) : null,
};`
);

fs.writeFileSync(OUT_PATH, code, 'utf8');
console.log(`\nDone! Applied ${applied} V2-M6 polish patches (${skipped} skipped) to ${OUT_PATH}`);
