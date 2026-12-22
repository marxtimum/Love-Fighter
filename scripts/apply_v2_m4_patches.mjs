import fs from 'node:fs';
import path from 'node:path';

const OUT_PATH = path.resolve('src/legacyGame.js');
let code = fs.readFileSync(OUT_PATH, 'utf8');
let applied = 0;

function assertReplace(label, target, replacement) {
  const idx = code.indexOf(target);
  if (idx === -1) {
    throw new Error(`V2-M4 PATCH FAILED [${label}]: target not found!\n--- TARGET ---\n${target.slice(0, 320)}`);
  }
  code = code.slice(0, idx) + replacement + code.slice(idx + target.length);
  applied++;
  console.log(`✓ [V2-M4-${applied}] ${label}`);
}

function replaceAllSafe(label, target, replacement) {
  const parts = code.split(target);
  if (parts.length <= 1) {
    console.log(`• [V2-M4-skip] ${label} (0 matches)`);
    return 0;
  }
  code = parts.join(replacement);
  applied++;
  console.log(`✓ [V2-M4-${applied}] ${label} (${parts.length - 1}x)`);
  return parts.length - 1;
}

// 1. Add V2-M4 module imports (and new M3 Pokémon helpers)
assertReplace(
  'Import V2-M4 modules & realtime Pokémon helpers',
  `  drawWildPokemonOnMap,
  drawOverworldBuddyPokemon,
  openPokemonBoxModal,
} from './core/pokemonSystem.js';`,
  `  drawWildPokemonOnMap,
  drawOverworldBuddyPokemon,
  findWildPokemonAtWorldPos,
  createRealtimePokemonCompanions,
  stepAndDrawRealtimePokemon,
  openPokemonBoxModal,
} from './core/pokemonSystem.js';
import { launchPickpocketV2 } from './features/pickpocketV2.js';
import { launchRazziaV2 } from './features/razziaV2.js';
import {
  resolveMicroChallengeTheme,
  drawMicroChallengeBackdrop,
  drawThemedCoverProp,
} from './features/microChallengeThemes.js';`
);

// 2. Version strings v2.0 -> v2.1 inside legacyGame.js
replaceAllSafe('Update version strings v2.0 -> v2.1', 'v2.0', 'v2.1');
replaceAllSafe('Update Version 2.0 -> Version 2.1', 'Version 2.0', 'Version 2.1');

// 3. Add shared Poké-Shop submenu helper right after _plfEnsureAllV2State
assertReplace(
  'Add _plfBuildPokeShopSubmenu helper',
  `function _plfOpenWardrobe(pl) {`,
  `function _plfBuildPokeShopSubmenu(player, priceScale, placeLabel = 'Flohmarkt') {
  ensurePokemonState(player);
  return {
    id: 'submenu_pokeshop',
    title: '🔴 Pokébälle, Superbälle & Himmihbeeren',
    desc: 'Fange bis zu 14 Gen-1-Pokémon (max. 2 aktiv im Kampf)!',
    tag: 'POKÉ-SHOP ▸',
    badges: [
      { text: \`🔴 \${player.pokeballs?.pokeball || 0}\`, tone: 'coral' },
      { text: \`🔵 \${player.pokeballs?.superball || 0}\`, tone: 'ocean' },
    ],
    submenuTitle: \`🔴 Poké-Shop (\${placeLabel})\`,
    submenuChoices: Object.values(POKE_ITEMS).map((it) => {
      const p = Math.round(it.price * priceScale);
      return {
        id: \`buy_pokeitem_\${it.id}\`,
        title: \`\${it.emoji} \${it.name} kaufen\`,
        desc: \`\${it.desc} (Besitz: \${player.pokeballs?.[it.id] || 0})\`,
        tag: \`\${p} €\`,
        badges: [{ text: \`-\${p} €\`, tone: 'amber' }],
        disabled: !canAffordUnderworld(player, p),
      };
    }),
  };
}
function _plfOpenWardrobe(pl) {`
);

// 4. Wardrobe / Pokémon Box onClose -> uf() instead of bare af() so zoom releases & pressedKeys clear
assertReplace(
  'Wardrobe onClose calls uf()',
  `    onClose: () => { af(); if ($) { gu($); vf(); } },
  });
}
function _plfOpenPokemonBox(pl) {`,
  `    onClose: () => { if ($) { gu($); } uf(); },
  });
}
function _plfOpenPokemonBox(pl) {`
);

assertReplace(
  'PokemonBox onClose calls uf()',
  `    onClose: () => { af(); if ($) { gu($); vf(); } },
  });
  Bd = () => _pb?.destroy?.();`,
  `    onClose: () => { if ($) { gu($); } uf(); },
  });
  Bd = () => _pb?.destroy?.();`
);

// 5. Revierkampf Abort & Input Freeze Hardening (tf, af, uf, df, cf, Cf Endboss, turf_gang_fight)
assertReplace(
  'Harden tf() capture-phase listener against detached containers',
  `    s = (n) => {
      if (document.getElementById(\`plf-keybind-overlay\`)) return;`,
  `    s = (n) => {
      if (!document.body.contains(e) || document.getElementById(\`plf-keybind-overlay\`)) return;`
);

assertReplace(
  'Harden af() cleanup (try/catch, remove all backdrops, blur, clear pressedKeys)',
  `function af() {
  window.__PLF_CLOSE_KEYBIND_MODAL__?.();
  if (Bd) { const _b = Bd; Bd = null; typeof _b === 'function' ? _b() : (_b.cleanup?.() ?? _b.destroy?.()); }
  let e = document.querySelector(\`#plf-modal-backdrop\`);
  e && e.remove();
}`,
  `function af() {
  window.__PLF_CLOSE_KEYBIND_MODAL__?.();
  if (Bd) {
    const _b = Bd;
    Bd = null;
    try { typeof _b === 'function' ? _b() : (_b.cleanup?.() ?? _b.destroy?.()); } catch (_err) { console.warn('Cleanup error:', _err); }
  }
  const _ae = document.activeElement;
  if (_ae && _ae !== document.body && (!document.body.contains(_ae) || _ae.closest?.('#plf-modal-backdrop'))) {
    try { _ae.blur?.(); } catch {}
  }
  document.querySelectorAll('#plf-modal-backdrop').forEach((el) => el.remove());
  zd?.pressedKeys?.clear?.();
}`
);

assertReplace(
  'Harden uf() to reset velocity, clear pressedKeys, and blur active element',
  `function uf() {
  (af(), rf(), vf(), df());
}`,
  `function uf() {
  (af(), rf());
  if (cd) { cd.velX = 0; cd.velY = 0; cd.playerSpeed = 0; }
  zd?.pressedKeys?.clear?.();
  const _ae = document.activeElement;
  if (_ae && _ae !== document.body && _ae.tagName !== 'BODY') {
    try { _ae.blur?.(); } catch {}
  }
  (vf(), df());
}`
);

assertReplace(
  'Harden df() to advance turn automatically when jailed/KOd',
  `function df() {
  if (!$ || $.winnerId || Hd || document.querySelector(\`#plf-modal-backdrop\`)) return;
  let e = fu($);
  !e.isAI &&
    e.stepsLeft < 0.35 &&
    (du($, \`⛽ Sprit / Schritte von \${e.name} leer – Zentrale & Spielerwechsel öffnet automatisch!\`), Sf(!0));
}`,
  `function df() {
  if (!$ || $.winnerId || Hd || document.querySelector(\`#plf-modal-backdrop\`)) return;
  let e = fu($);
  if (e.isAI) return;
  if (e.jailTurns > 0 || e.servingJailTurn) {
    e.stepsLeft = 0;
    du($, \`🏥/⛓️ \${e.name} setzt aus – Zugwechsel öffnet automatisch!\`);
    Sf(!0);
  } else if (e.stepsLeft < 0.35) {
    du($, \`⛽ Sprit / Schritte von \${e.name} leer – Zentrale & Spielerwechsel öffnet automatisch!\`);
    Sf(!0);
  }
}`
);

assertReplace(
  'Harden cf() abort callback against jailed state',
  `a ? (vf(), a()) : r && $ ? (vf(), Cf(r)) : uf();`,
  `a ? (vf(), a()) : r && $ && fu($).jailTurns <= 0 && !fu($).servingJailTurn ? (vf(), Cf(r)) : uf();`
);

assertReplace(
  'Harden cf() Escape handler for #gc-negotiate-overlay',
  `    let a = t.querySelector(\`#chess-promo-cancel, #db-appeal-cancel\`);`,
  `    let _neg = t.querySelector(\`#gc-negotiate-overlay\`);
    if (_neg && _neg.style.display !== \`none\` && _neg.offsetParent !== null) {
      let _nc = t.querySelector(\`#gc-negotiate-cancel\`);
      if (_nc) { (n.preventDefault(), n.stopImmediatePropagation(), _nc.click()); return; }
    }
    let a = t.querySelector(\`#chess-promo-cancel, #db-appeal-cancel\`);`
);

assertReplace(
  'Endboss modal onClose calls uf()',
  `      onClose: () => af(),`,
  `      onClose: () => uf(),`
);

assertReplace(
  'Remove upfront energy deduction in turf_gang_fight so abort is 100% penalty-free',
  `    case \`turf_gang_fight\`:
      r.energy = Math.max(0, r.energy - 18);
      Bd = launchGangCombat(`,
  `    case \`turf_gang_fight\`:
      Bd = launchGangCombat(`
);

// 6. V2-M3 Completions: Overworld wild Pokémon click
assertReplace(
  'Allow mouse-clicking wild Pokémon on the Overworld canvas',
  `      let { wx: i, wy: a } = this.screenToWorld(n, r),
        o = Math.floor(i / 140),
        s = Math.floor(a / 140);`,
  `      let { wx: i, wy: a } = this.screenToWorld(n, r),
        o = Math.floor(i / 140),
        s = Math.floor(a / 140);
      const _wpClick = findWildPokemonAtWorldPos(t, i / 140, a / 140, 0.95);
      if (_wpClick) {
        const _plC = t.players[t.activePlayerIndex];
        const _px = _plC.wx ?? _plC.x + 0.5;
        const _py = _plC.wy ?? _plC.y + 0.5;
        if (Math.hypot(_px - _wpClick.wx, _py - _wpClick.wy) <= 2.5) {
          this.pressedKeys.clear();
          _plfLaunchPokemonCatch(_wpClick);
          return;
        }
        cd.spawnFloatingPopup(_wpClick.wx, _wpClick.wy, \`🔴 Auf zu \${POKEMON_CATALOG[_wpClick.pokeId]?.name || 'Pokémon'}!\`, '#fbbf24');
        this.emitTileClick(Math.floor(_wpClick.wx), Math.floor(_wpClick.wy));
        return;
      }`
);

// 7. V2-M3 Completions: Poké-Shop in strand_waffen & pfandhaus
assertReplace(
  'Add Poké-Shop submenu to strand_waffen',
  `          { id: 'submenu_crew_strand', title: \`👥 Strand-Crew anheuern (Monat \${_plfMonth})\`, desc: 'Wechselnde Action-Legenden am Praia do Barranco!', tag: 'CREW ▸', badges: [{ text: \`\${_recruits.filter((x) => !x.disabled).length} frei\`, tone: 'emerald' }], submenuTitle: \`🏝️ Crew-Rekrutierung (Monat \${_plfMonth})\`, submenuVisualGrid: !0, submenuChoices: _recruits },`,
  `          _plfBuildPokeShopSubmenu(r, l, 'Strand-Arsenal'),
          { id: 'submenu_crew_strand', title: \`👥 Strand-Crew anheuern (Monat \${_plfMonth})\`, desc: 'Wechselnde Action-Legenden am Praia do Barranco!', tag: 'CREW ▸', badges: [{ text: \`\${_recruits.filter((x) => !x.disabled).length} frei\`, tone: 'emerald' }], submenuTitle: \`🏝️ Crew-Rekrutierung (Monat \${_plfMonth})\`, submenuVisualGrid: !0, submenuChoices: _recruits },`
);

assertReplace(
  'Add Poké-Shop submenu to pfandhaus',
  `      u = [
        {
          id: \`launder_hot_cash\`,`,
  `      u = [
        _plfBuildPokeShopSubmenu(r, l, 'Pfandhaus Gold-Giesing'),
        {
          id: \`launder_hot_cash\`,`
);

// 8. V2-M3 Completions: Wardrobe & Pokémon Box in hotel
assertReplace(
  'Add Wardrobe & Pokémon Box options to hotel menu',
  `        ...Lu(r, \`hotel\`, l),
        {
          id: \`hotel_vip_safe\`,`,
  `        ...Lu(r, \`hotel\`, l),
        {
          id: 'open_wardrobe_modal',
          title: '👗 Kleiderschrank & Outfits wechseln',
          desc: 'Wähle aus 5 Looks inkl. oberkörperfrei & sexy Date-Outfits!',
          tag: 'OUTFITS',
          badges: [{ text: '👗 5 Looks', tone: 'coral' }],
        },
        {
          id: 'open_pokemon_box',
          title: \`🔴 Pokémon-Box & Team (\${(r.activePokemon || []).length}/2)\`,
          desc: 'Stelle bis zu 2 aktive Gen-1-Begleiter für Gefechte zusammen!',
          tag: 'BOX',
          badges: [{ text: \`\${(r.pokemonBox || []).length}/14 gefangen\`, tone: 'ocean' }],
        },
        {
          id: \`hotel_vip_safe\`,`
);

// 9. V2-M3 Completions: Zentrale 2x 80+ banner & Wardrobe / Pokémon Box cards
assertReplace(
  'Update Zentrale Endboss banner from 2×90+ to 2×80+ & new map locations',
  `        \\x3C!-- ENDBOSS 2x 90 QUALIFICATION BANNER -->
        <div style="padding:14px 20px; background:var(--bg-elevated); border:3px solid \${p.unlocked ? \`var(--accent-emerald)\` : \`var(--ink-dark)\`}; box-shadow:5px 5px 0 var(--ink-dark); border-radius:var(--radius-md); display:flex; align-items:center; justify-content:space-between; gap:14px; flex-wrap:wrap;">
          <div>
            <div style="font-size:17px; font-weight:800; color:\${p.unlocked ? \`var(--accent-emerald)\` : \`var(--accent-amber)\`};">
              \${p.unlocked ? \`🏆 ENDBOSS-FREIGABE AKTIV (2× 90+ erreicht!): Werner (Hunding) & Helmut (Careteria) sind spielbar!\` : \`🔒 Endboss-Fortschritt (\${p.qualifiedCount}/2 Fähigkeiten auf 90+ für Werner & Helmut)\`}
            </div>
            <div style="font-size:15.5px; color:var(--text-secondary); margin-top:3px;">
              \${p.statusText} — Trainiere <strong>Hirn</strong> an der TUM & <strong>Kraft / Charme</strong> im Retreat!
            </div>
          </div>
          <span class="pop-count-badge" style="background:\${p.unlocked ? \`var(--accent-emerald)\` : \`var(--bg-surface)\`}; color:\${p.unlocked ? \`var(--ink-dark)\` : \`var(--text-primary)\`};">
            \${p.qualifiedCount} / 2 AUF 90+
          </span>
        </div>`,
  `        \\x3C!-- ENDBOSS 2x 80 QUALIFICATION BANNER -->
        <div style="padding:14px 20px; background:var(--bg-elevated); border:3px solid \${p.unlocked ? \`var(--accent-emerald)\` : \`var(--ink-dark)\`}; box-shadow:5px 5px 0 var(--ink-dark); border-radius:var(--radius-md); display:flex; align-items:center; justify-content:space-between; gap:14px; flex-wrap:wrap;">
          <div>
            <div style="font-size:17px; font-weight:800; color:\${p.unlocked ? \`var(--accent-emerald)\` : \`var(--accent-amber)\`};">
              \${p.unlocked ? \`🏆 ENDBOSS-FREIGABE AKTIV (2× 80+ erreicht!): Helmuts Polarlicht-Hütte & Werners Satelliten-Hof sind offen!\` : \`🔒 Endboss-Fortschritt (\${p.qualifiedCount}/2 Fähigkeiten auf 80+ für Helmuts Polarlicht-Hütte & Werners Satelliten-Hof)\`}
            </div>
            <div style="font-size:15.5px; color:var(--text-secondary); margin-top:3px;">
              \${p.statusText} — Trainiere <strong>Hirn</strong> an der TUM, <strong>Kraft</strong> im McFit & <strong>Charme</strong> im Retreat!
            </div>
          </div>
          <span class="pop-count-badge" style="background:\${p.unlocked ? \`var(--accent-emerald)\` : \`var(--bg-surface)\`}; color:\${p.unlocked ? \`var(--ink-dark)\` : \`var(--text-primary)\`};">
            \${p.qualifiedCount} / 2 AUF 80+
          </span>
        </div>`
);

assertReplace(
  'Add Wardrobe & Pokémon Box quick cards to Zentrale overview grid',
  `          <button class="pop-nav-card" data-open-ztab="gang" data-hotkey="6" style="grid-column: 1 / -1;">
            <div style="display:flex; align-items:center; gap:14px;">
              <div class="pop-nav-card-icon">👥</div>
              <div>
                <span class="pop-nav-card-title">[6] Gang &amp; Crew</span>
                <span class="pop-nav-card-sub">\${o.gangMembers.length} angeheuert · Waffen zuweisen, Werte prüfen &amp; Trupp zusammenstellen</span>
              </div>
            </div>
            <span class="pop-count-badge" style="background:var(--accent-amber); color:var(--ink-dark);">\${o.gangMembers.length} CREW</span>
          </button>
        </div>`,
  `          <button class="pop-nav-card" data-open-ztab="gang" data-hotkey="6" style="grid-column: 1 / -1;">
            <div style="display:flex; align-items:center; gap:14px;">
              <div class="pop-nav-card-icon">👥</div>
              <div>
                <span class="pop-nav-card-title">[6] Gang &amp; Crew</span>
                <span class="pop-nav-card-sub">\${o.gangMembers.length} angeheuert · Waffen zuweisen, Werte prüfen &amp; Trupp zusammenstellen</span>
              </div>
            </div>
            <span class="pop-count-badge" style="background:var(--accent-amber); color:var(--ink-dark);">\${o.gangMembers.length} CREW</span>
          </button>

          <button class="pop-nav-card" id="z-open-wardrobe" data-hotkey="7">
            <div style="display:flex; align-items:center; gap:14px;">
              <div class="pop-nav-card-icon">👗</div>
              <div>
                <span class="pop-nav-card-title">[7] Kleiderschrank &amp; Outfits</span>
                <span class="pop-nav-card-sub">Aktives Outfit wechseln (inkl. oberkörperfrei &amp; sexy Date-Bonus)</span>
              </div>
            </div>
            <span class="pop-count-badge" style="background:var(--accent-coral); color:#fff;">OUTFITS</span>
          </button>

          <button class="pop-nav-card" id="z-open-pokebox" data-hotkey="8">
            <div style="display:flex; align-items:center; gap:14px;">
              <div class="pop-nav-card-icon">🔴</div>
              <div>
                <span class="pop-nav-card-title">[8] Pokémon-Box &amp; Team</span>
                <span class="pop-nav-card-sub">\${(o.pokemonBox || []).length}/14 Gen-1 gefangen · \${(o.activePokemon || []).length}/2 aktiv im Kampf</span>
              </div>
            </div>
            <span class="pop-count-badge" style="background:var(--accent-ocean);">\${(o.activePokemon || []).length}/2</span>
          </button>
        </div>`
);

assertReplace(
  'Bind #z-open-wardrobe and #z-open-pokebox clicks in Zentrale',
  `        x.querySelector(\`#ts-open-rules\`)?.addEventListener(\`click\`, () => {
          Lf(() => mf(n, !1, \`settings\`));
        }),`,
  `        x.querySelector(\`#z-open-wardrobe\`)?.addEventListener(\`click\`, () => {
          _plfOpenWardrobe(o);
        }),
        x.querySelector(\`#z-open-pokebox\`)?.addEventListener(\`click\`, () => {
          _plfOpenPokemonBox(o);
        }),
        x.querySelector(\`#ts-open-rules\`)?.addEventListener(\`click\`, () => {
          Lf(() => mf(n, !1, \`settings\`));
        }),`
);

// 10. V2-M3 Completion: Pokémon auto-attacks inside Di() (launchPoliceFight)
assertReplace(
  'Initialize realtime Pokémon companions in Di() launchPoliceFight',
  `      O = h.map((e) => ({ ...e })),
      k = [],
      A = new Set(),
      M = _diSquad.length;`,
  `      _diPokes = createRealtimePokemonCompanions(t, b, 372, [-126, 126]),
      O = h.map((e) => ({ ...e })),
      k = [],
      A = new Set(),
      M = _diSquad.length;`
);

assertReplace(
  'Step and draw realtime Pokémon companions in Di() render loop',
  `      if ((Tt(m, b, 368, T, t.id === \`prollo\` ? \`prollo\` : \`mausi\`, E, c, e, 1.14, { weaponId: t.equippedWeapon, lod: 1.7 }), w > 0)) {`,
  `      stepAndDrawRealtimePokemon(m, _diPokes, D, r ? 0 : o, e / 1000, {
        anchorX: b,
        anchorY: 372,
        isEnemyAlive: (en) => en.hp > 0,
        onHitEnemy: (en, dmg) => { en.hp -= dmg; F.tone(620, 0.05, 'triangle', 0.07); },
      });
      if ((Tt(m, b, 368, T, t.id === \`prollo\` ? \`prollo\` : \`mausi\`, E, c, e, 1.14, { weaponId: t.equippedWeapon, lod: 1.7 }), w > 0)) {`
);

// 11. V2-M4: MicroChallenge V2 Vignettes + tactical_shootout Pokémon auto-fire + EXIT bar
assertReplace(
  'Pass buildingId from wf() into Lr()',
  `    s = Lr(o, r, n, (n) => {`,
  `    s = Lr(o, r, { ...n, buildingId: e?.id || n?.buildingId }, (n) => {`
);

assertReplace(
  'Resolve MicroChallenge V2 theme, themed header & EXIT button in Lr()',
  `  let { resolved: l, rolledDexterityLabel: u } = Fr(r.kind),
    d = Ir(l, r, u, o.shortName, s.shortName),
    f = !1,
    p = 0,
    m = null,
    h = [];
  function g() {
    if (f) return;
    ((m = null),
      (t.innerHTML = \`
      <div class="modal-header">
        <div>
          <h2>\${r.title}</h2>
          <span style="font-size:12px; color:var(--text-secondary);">
            \${u ? \`\${u} · \` : \`\${r.subtitle} · \`}Relevanter Wert: <strong>\${r.statLabel} (\${r.statValue})</strong>
          </span>
        </div>
        <span class="action-tag" id="mc-status">Aktiv!</span>
      </div>`,
  `  let { resolved: l, rolledDexterityLabel: u } = Fr(r.kind),
    _mcTheme = resolveMicroChallengeTheme({ ...r, kind: l }, r.buildingId || ''),
    _mcPokeCount = 0,
    d = Ir(l, r, u, o.shortName, s.shortName),
    f = !1,
    p = 0,
    m = null,
    h = [];
  window.__PLF_MICRO_STATE__ = () => ({ kind: l, themeId: _mcTheme.id, themeLabel: _mcTheme.label, pokemonCount: _mcPokeCount, finished: f });
  function g() {
    if (f) return;
    ((m = null),
      (t.innerHTML = \`
      <div class="modal-header" style="border-bottom:3px solid \${_mcTheme.accent};">
        <div>
          <h2>\${r.title}</h2>
          <span style="font-size:12px; color:var(--text-secondary);">
            <strong style="color:\${_mcTheme.accent};">\${_mcTheme.label}</strong> · \${u ? \`\${u} · \` : \`\${r.subtitle} · \`}Relevanter Wert: <strong>\${r.statLabel} (\${r.statValue})</strong>
          </span>
        </div>
        <span class="action-tag" id="mc-status" style="border-color:\${_mcTheme.accent};">Aktiv!</span>
      </div>`
);

assertReplace(
  'Add EXIT / Weiter [ENTER] bar when MicroChallenge finishes',
  `        (x = window.setTimeout(() => {
          b || i({ won: e, performanceRatio: Math.max(0, Math.min(1, t)) });
        }, 850)));
    }`,
  `        (() => {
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
    }`
);

// Replace 7 flat dark backgrounds in Lr() with drawMicroChallengeBackdrop
assertReplace(
  'Theme piano_rhythm backdrop',
  `        ((g.fillStyle = \`#0d1522\`),
          g.fillRect(0, 0, 760, 420),
          b > 0 &&
            ((g.fillStyle = x === \`#10b981\` ? \`rgba(16,185,129,0.18)\` : \`rgba(239,68,68,0.22)\`),
            g.fillRect(0, 0, 760, 420)),`,
  `        (drawMicroChallengeBackdrop(g, 760, 420, _mcTheme, i / 1e3, b > 0 ? x : null, b > 0 ? 0.22 : 0),`
);

assertReplace(
  'Theme vault_lockpick backdrop',
  `        ((g.fillStyle = \`#0b121e\`), g.fillRect(0, 0, 760, 420));`,
  `        drawMicroChallengeBackdrop(g, 760, 420, _mcTheme, a / 1e3);`
);

assertReplace(
  'Theme highway_chase backdrop',
  `          ((g.fillStyle = \`#132a23\`),
            g.fillRect(0, 0, 760, 420),`,
  `          (drawMicroChallengeBackdrop(g, 760, 420, _mcTheme, d / 1e3),`
);

assertReplace(
  'Add realtime Pokémon companions to tactical_shootout (capture non-shadowed _tsPlayer/_tsMaxHp)',
  `    } else if (l === \`tactical_shootout\`) {
      ensureGangRoster(n);
      let _tsSquad = getActiveSquad(n, 4).map((gm, idx) => ({
          profile: gm,
          x: 170 + idx * 140,
          y: 342,
          weaponId: gm.weaponId || gm.startWeapon || 'faust',
          hirn: gm.hirn || 50,
          cd: 0.7 + idx * 0.25,
          muzzle: 0,
        })),
        _tsTracers = [],
        _tsJackpots = [],
        _tsPopups = [];`,
  `    } else if (l === \`tactical_shootout\`) {
      ensureGangRoster(n);
      const _tsPlayer = n;
      let _tsSquad = getActiveSquad(n, 4).map((gm, idx) => ({
          profile: gm,
          x: 170 + idx * 140,
          y: 342,
          weaponId: gm.weaponId || gm.startWeapon || 'faust',
          hirn: gm.hirn || 50,
          cd: 0.7 + idx * 0.25,
          muzzle: 0,
        })),
        _tsPokes = createRealtimePokemonCompanions(n, 380, 348, [-230, 230]),
        _tsTracers = [],
        _tsJackpots = [],
        _tsPopups = [];
      _mcPokeCount = _tsPokes.length;`
);

assertReplace(
  'Theme tactical_shootout backdrop, cover props & draw Pokémon auto-attacks',
  `        ((g.fillStyle = \`#111827\`),
          g.fillRect(0, 0, 760, 420),
          (g.fillStyle = \`#1f2937\`),
          g.fillRect(40, 332, 680, 68),
          (g.fillStyle = \`#334155\`));
        for (let e of m) g.fillRect(e.x, 308, e.w, 28);`,
  `        (drawMicroChallengeBackdrop(g, 760, 420, _mcTheme, n / 1e3),
          (g.fillStyle = \`rgba(15,23,42,0.72)\`),
          g.fillRect(40, 332, 680, 68),
          (g.strokeStyle = \`#090d16\`),
          (g.lineWidth = 2.5),
          g.strokeRect(40, 332, 680, 68));
        for (let e of m) drawThemedCoverProp(g, { x: e.x, y: 308, w: e.w, h: 28 }, _mcTheme);
        stepAndDrawRealtimePokemon(g, _tsPokes, _, f ? 0 : r, n / 1e3, {
          anchorX: 380,
          anchorY: 348,
          isEnemyAlive: (en) => en.hp > 0,
          onHitEnemy: (en, dmg, col) => {
            _tsDamageEnemy(en, dmg, col);
            _ = _.filter((xEn) => xEn.hp > 0);
            if (o >= 6) {
              let loot = resolveJackpotLoot(_tsJackpots, _tsPlayer, de);
              if (loot.bonusCash > 0) mu(_tsPlayer, loot.bonusCash, 1.9);
              S(!0, Math.min(1, t / Math.max(1, 100 + _tsPlayer.gangMembers.length * 15)));
            }
          },
        });`
);

assertReplace(
  'Theme laser_dodge backdrop',
  `          ((g.fillStyle = \`#090e1a\`), g.fillRect(0, 0, 760, 420), (g.strokeStyle = \`#1e293b\`), (g.lineWidth = 1));`,
  `          (drawMicroChallengeBackdrop(g, 760, 420, _mcTheme, a / 1e3), (g.strokeStyle = \`rgba(148,163,184,0.22)\`), (g.lineWidth = 1));`
);

assertReplace(
  'Theme spark_reaction backdrop',
  `            (g.fillStyle = \`#0b1220\`),
            g.fillRect(0, 0, 760, 420),
            (c &&=
              ((g.fillStyle = c === \`#10b981\` ? \`rgba(16,185,129,0.14)\` : \`rgba(239,68,68,0.18)\`),
              g.fillRect(0, 0, 760, 420),
              \`\`)),`,
  `            drawMicroChallengeBackdrop(g, 760, 420, _mcTheme, performance.now() / 1e3, c || null, c ? 0.18 : 0),
            (c = \`\`),`
);

assertReplace(
  'Theme balance_meter backdrop',
  `          (g.fillStyle = \`#0d1522\`),
          g.fillRect(0, 0, 760, 420),`,
  `          drawMicroChallengeBackdrop(g, 760, 420, _mcTheme, l / 1e3),`
);

// 12. V2-M4: Pickpocket 2.0 replacing fr() in both Df() and Mf()
assertReplace(
  'Route Df() U-Bahn pickpocket to launchPickpocketV2',
  `    a = fr(i, t, \`U-Bahn \${e}\`, (n) => {
      if ((af(), !$)) return;
      if (((t.energy = Math.max(0, t.energy - 15)), !n.won)) {
        (gu($),`,
  `    a = launchPickpocketV2(i, t, \`U-Bahn \${e}\`, { sound: F, portraits: k }, (n) => {
      if ((af(), !$ || n?.cancelled)) return;
      if (n.hpDamage > 0) applyPlayerDamage($, t, n.hpDamage, 'Taschendieb-Falle', (m) => du($, m), getPlayerBuddyPerks(t));
      if (((t.energy = Math.max(0, t.energy - 15)), !n.won)) {
        (gu($),`
);

assertReplace(
  'Route Mf() pickpocket to launchPickpocketV2',
  `    case \`pickpocket\`:
      Bd = fr(o, r, n.locationLabel, (n) => {
        if ((af(), !$)) return;
        let i = Hu($, e, t, n.won);`,
  `    case \`pickpocket\`:
      Bd = launchPickpocketV2(o, r, n.locationLabel, { sound: F, portraits: k }, (n) => {
        if ((af(), !$ || n?.cancelled)) return;
        if (n.hpDamage > 0) applyPlayerDamage($, r, n.hpDamage, 'Taschendieb-Falle', (m) => du($, m), getPlayerBuddyPerks(r));
        let i = Hu($, e, t, n.won);`
);

// 13. V2-M4: Razzia 2.0 replacing Mi() in If()
assertReplace(
  'Route If() razzia to launchRazziaV2',
  `    e === \`razzia\`
      ? (p = Mi(
          f,
          a.id,
          t,
          (e) => {
            if ((af(), !$)) return;`,
  `    e === \`razzia\`
      ? (p = launchRazziaV2(
          f,
          a.id,
          t,
          n,
          { sound: F, portraits: k },
          (e) => {
            if ((af(), !$ || e?.cancelled)) return;
            if (e.hpDamage > 0) applyPlayerDamage($, a, e.hpDamage, 'Rollküchen-Unfall', (m) => du($, m), getPlayerBuddyPerks(a));`
);
assertReplace(
  'Remove trailing extra arg n after launchRazziaV2 callback',
  `                  t ? void 0 : m(),
                  r
                ));
            }
          },
          n
        ))`,
  `                  t ? void 0 : m(),
                  r
                ));
            }
          }
        ))`
);

// 14. V2-M4: Consolidate dealership car_heist (mr() / hw-canvas) -> carHijackMini.js
assertReplace(
  'Consolidate Mf() car_heist to launchCarHijackMini (no hw-canvas duplicate)',
  `    case \`car_heist\`: {
      let i = oe[n.vehicleId];
      Bd = mr(o, r, i, r.gangMembers.includes(\`fluchtfahrer\`), (n) => {
        if ((af(), !$)) return;
        let r = Hu($, e, t, n.won);
        (!n.won && r.busted && n.reasonIfCaught && (r.busted.reason = \`\${i.name}: \${n.reasonIfCaught}\`),
          gu($),
          vf(),
          $.winnerId || Nf(r, e));
      });
      break;
    }`,
  `    case \`car_heist\`: {
      let i = oe[n.vehicleId];
      Bd = launchCarHijackMini(o, r, i, { sound: F, weaponsCatalog: de, isDealershipHeist: !0 }, (res) => {
        if ((af(), !$)) return;
        if (res?.cancelled) { Cf(e); return; }
        let ok = Boolean(res?.success || res?.won);
        let out = Hu($, e, t, ok);
        (!ok && out.busted && (res?.reason || res?.reasonIfCaught) && (out.busted.reason = \`\${i.name}: \${res.reason || res.reasonIfCaught}\`),
          gu($),
          vf(),
          $.winnerId || Nf(out, e));
      });
      break;
    }`
);

// 15. Update Lf() rules copy (remove stale 2-Stufen-Autoklau reference, mention V2-M4 remakes)
assertReplace(
  'Update Lf() rules modal for v2.1 (Taschendieb 2.0, Razzia 2.0, 3-Stufen-Autoklau)',
  `inkl. echtem <strong>2-Stufen-Autoklau</strong> mit Türzylinder, Zündkabeln & Starter-Funke`,
  `inkl. <strong>3-Stufen-Autoklau</strong>, <strong>Taschendieb 2.0</strong> (Split-Screen-Röntgen) &amp; <strong>Razzia 2.0</strong> (2 Phasen im Sendlinger Dachgeschoss)`
);

// 16. Add V2-M4 Playwright test hooks to window.__PLF_API__
assertReplace(
  'Expose V2-M4 test hooks on window.__PLF_API__',
  `  launchWormsUnarmedTest: () => {`,
  `  launchPickpocketTest: (locLabel = 'Oktoberfest-Festzelt') => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchPickpocketV2(card, fu($), locLabel, { sound: F, portraits: k }, (res) => { window.__PLF_LAST_PICKPOCKET__ = res; af(); });
    return true;
  },
  launchRazziaTest: (isPanic = true) => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchRazziaV2(card, fu($).id, isPanic, 0, { sound: F, portraits: k }, (res) => { window.__PLF_LAST_RAZZIA__ = res; af(); });
    return true;
  },
  launchMicroTest: (kind = 'balance_meter', buildingId = 'tum', title = '🔬 TUM-Kybernetik') => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = Lr(card, fu($), { kind, buildingId, title, subtitle: 'V2 Pop-Art Vignette', statLabel: 'Hirn', statValue: 65 }, (res) => { window.__PLF_LAST_MICRO__ = res; af(); });
    return true;
  },
  launchCarHeistTest: (vehicleId = 'fiat_panda') => {
    if (!$) return null;
    const v = oe[vehicleId] || oe.fiat_panda;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchCarHijackMini(card, fu($), v, { sound: F, weaponsCatalog: de, isDealershipHeist: !0 }, (res) => { window.__PLF_LAST_CAR_HEIST__ = res; af(); });
    return true;
  },
  launchWormsUnarmedTest: () => {`
);

fs.writeFileSync(OUT_PATH, code, 'utf8');
console.log(`\n✅ V2-M4 patches complete! (${applied} patches applied to src/legacyGame.js)`);
