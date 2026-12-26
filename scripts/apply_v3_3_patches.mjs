// Project Love Fighter v3.3.0 — Deterministic Patch Script for src/legacyGame.js
// Applied automatically during `npm run build` right after `apply_v3_2_patches.mjs`:
//  1. Removes `bankRobberyV2.js` import & routes `tactical_shootout` / `launchBankRobberyTest` to `Di()`
//     (`Polizei / Straßen-Schlägerei` mechanics) with bespoke venue interior backdrops (Bankfiliale/Tresorhalle,
//     Juwelier-Showroom, Hafen-Lagerhalle, Neon-Club) and `mountComicStageShell`.
//  2. Enforces smooth walk-only on-foot movement (1.52 tiles/s, no jerky foot sprinting; preserves stepsLeft distance).
//  3. Harmonizes 2D-Klassik Vehicle <-> Character scale (larger traffic & player cars, compact 0.75x on-foot heroes
//     preserving Tobi & Anni's exact relative size ratio).
//  4. Removes `Mathe-Blitz-Duell` (`tum_math_blitz` / `math_blitz` / `launchMathBlitzTest`), routing to TUM Logic Games.
//  5. Unifies the crimson halftone Pop-Art header bar (`Screenshot_002636.png`) + `✕ Abbrechen [ESC]` across 100% of minigames.
//  6. Updates version badges & welcome toast to VERSION 3.3.0 (PALWORLD 3D EDITION).

import fs from 'node:fs';
import path from 'node:path';

const targetPath = path.resolve('src/legacyGame.js');
let src = fs.readFileSync(targetPath, 'utf8');
const applied = [];

function replaceExact(name, search, replacement) {
  if (src.includes(search)) {
    src = src.replace(search, replacement);
    applied.push(name);
    return true;
  }
  if (replacement && src.includes(replacement)) {
    applied.push(`${name} (already applied)`);
    return true;
  }
  throw new Error(`[apply_v3_3_patches] FAILED to find anchor for "${name}"`);
}

// ---------------------------------------------------------------------------
// 1. Remove deleted `bankRobberyV2.js` import & add venue interior renderer + unified header observer
// ---------------------------------------------------------------------------
replaceExact(
  'remove bankRobberyV2 import and inject v3.3 venue brawl & header shell helpers',
  `import { launchBankRobberyV2 } from './features/bankRobberyV2.js';`,
  `// bankRobberyV2.js removed in v3.3.0 — unified into Di() (Polizei / Schauplatz-Schlägerei)
function _plfResolveBrawlVenue(buildingId = '', title = '') {
  const b = String(buildingId || '').toLowerCase();
  const t = String(title || '').toLowerCase();
  if (b.includes('bank') || b.includes('kredithai') || t.includes('bank') || t.includes('tresor') || t.includes('schalter')) {
    return {
      venueType: 'bank',
      title: title || '🏦 ÜBERFALL IN DER BANKFILIALE!',
      enemyLabel: 'Bank-Wachleute & SEK',
      badgeEmoji: '🏦',
      faction: 'polizei',
      accentColor: '#dc2626',
      coverKinds: ['bank_desk', 'vault_box', 'marble_pillar'],
    };
  }
  if (b.includes('juwelier') || b.includes('pfandhaus') || t.includes('juwelier') || t.includes('diamant')) {
    return {
      venueType: 'juwelier',
      title: title || '💎 GEFECHT IM JUWELIER-SHOWROOM!',
      enemyLabel: 'Juwelier-Security',
      badgeEmoji: '💎',
      faction: 'tuersteher',
      accentColor: '#0284c7',
      coverKinds: ['display_case', 'marble_pillar', 'vault_box'],
    };
  }
  if (b.includes('hafen') || b.includes('schmuggel') || b.includes('strand') || t.includes('hafen') || t.includes('dock')) {
    return {
      venueType: 'hafen',
      title: title || '⚓ FEUERGEFECHT AM HAFEN-KAI!',
      enemyLabel: 'Hafen-Söldner',
      badgeEmoji: '⚓',
      faction: 'bloods_gang',
      accentColor: '#ea580c',
      coverKinds: ['crate', 'dumpster', 'barrier'],
    };
  }
  if (b.includes('club') || b.includes('mediamarkt') || b.includes('bar') || t.includes('club')) {
    return {
      venueType: 'club',
      title: title || '🔊 SCHLÄGEREI IM NEON-CLUB!',
      enemyLabel: 'Club-Türsteher',
      badgeEmoji: '🔊',
      faction: 'tuersteher',
      accentColor: '#db2777',
      coverKinds: ['display_case', 'barrier', 'crate'],
    };
  }
  return {
    venueType: 'bank',
    title: title || '🏦 GEFECHT IN DER BANKFILIALE!',
    enemyLabel: 'Sicherheitskräfte',
    badgeEmoji: '🏦',
    faction: 'polizei',
    accentColor: '#dc2626',
    coverKinds: ['bank_desk', 'vault_box', 'marble_pillar'],
  };
}

function _plfDrawVenueBrawlBackdrop(ctx, venueType, nowMs) {
  if (venueType === 'bank') {
    // Grand Munich Bank Branch & Vault Hall (marble floor, teller counters, bulletproof glass, golden steel vault door)
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 760, 92);
    // Warm cream marble wall panels
    ctx.fillStyle = '#e7dfd3';
    ctx.fillRect(12, 8, 238, 76);
    ctx.fillRect(510, 8, 238, 76);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 8, 238, 76);
    ctx.strokeRect(510, 8, 238, 76);
    // Mahogany teller counters + bulletproof glass partitions
    for (const tx of [24, 134, 522, 632]) {
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(tx, 48, 96, 34);
      ctx.strokeStyle = '#141c27';
      ctx.lineWidth = 2;
      ctx.strokeRect(tx, 48, 96, 34);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.fillRect(tx + 6, 18, 84, 30);
      ctx.strokeRect(tx + 6, 18, 84, 30);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(tx + 34, 42, 28, 6);
    }
    // Center massive circular Bank Vault Door
    ctx.fillStyle = '#334155';
    ctx.fillRect(262, 4, 236, 84);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.strokeRect(262, 4, 236, 84);
    ctx.save();
    ctx.beginPath();
    ctx.arc(380, 46, 36, 0, Math.PI * 2);
    ctx.fillStyle = '#94a3b8';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#fbbf24';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(380, 46, 24, 0, Math.PI * 2);
    ctx.fillStyle = '#475569';
    ctx.fill();
    ctx.stroke();
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 + 0.2;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(380, 46);
      ctx.lineTo(380 + Math.cos(a) * 21, 46 + Math.sin(a) * 21);
      ctx.stroke();
    }
    ctx.restore();
    // Pulsing red bank alarm beacons
    const alarmAlpha = 0.28 + 0.24 * Math.abs(Math.sin(nowMs / 160));
    for (const ax of [278, 482]) {
      ctx.fillStyle = \`rgba(239, 68, 68, \${alarmAlpha.toFixed(2)})\`;
      ctx.beginPath();
      ctx.arc(ax, 20, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(ax, 20, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Checkered polished marble lobby floor
    for (let gy = 92; gy < 420; gy += 36) {
      for (let gx = 0; gx < 760; gx += 48) {
        const even = ((gx / 48 + Math.floor((gy - 92) / 36)) % 2) === 0;
        ctx.fillStyle = even ? '#e2e8f0' : '#cbd5e1';
        ctx.fillRect(gx, gy, 48, 36);
      }
    }
    // Crimson VIP runner carpet down the center towards the vault
    ctx.fillStyle = '#9f1239';
    ctx.fillRect(318, 92, 124, 328);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.strokeRect(322, 92, 116, 328);
    // Brass velvet rope stanchions along sides
    for (const sx of [68, 692]) {
      for (const sy of [145, 235, 325]) {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(sx, sy, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.strokeStyle = '#be123c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx, 145);
      ctx.lineTo(sx, 325);
      ctx.stroke();
    }
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 92);
    ctx.lineTo(760, 92);
    ctx.moveTo(0, 344);
    ctx.lineTo(760, 344);
    ctx.stroke();
    return true;
  }
  if (venueType === 'juwelier' || venueType === 'club') {
    const isClub = venueType === 'club';
    ctx.fillStyle = isClub ? '#1e1b4b' : '#0f172a';
    ctx.fillRect(0, 0, 760, 92);
    for (let x = 28; x < 730; x += 145) {
      ctx.fillStyle = isClub ? '#312e81' : '#1e293b';
      ctx.fillRect(x, 12, 118, 68);
      ctx.strokeStyle = isClub ? '#f472b6' : '#38bdf8';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(x, 12, 118, 68);
      ctx.fillStyle = isClub ? 'rgba(236,72,153,0.35)' : 'rgba(56,189,248,0.28)';
      ctx.fillRect(x + 8, 20, 102, 42);
    }
    for (let gy = 92; gy < 420; gy += 38) {
      for (let gx = 0; gx < 760; gx += 48) {
        const even = ((gx / 48 + Math.floor((gy - 92) / 38)) % 2) === 0;
        ctx.fillStyle = isClub ? (even ? '#1e1b4b' : '#312e81') : (even ? '#f1f5f9' : '#dbeafe');
        ctx.fillRect(gx, gy, 48, 38);
      }
    }
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 92);
    ctx.lineTo(760, 92);
    ctx.moveTo(0, 344);
    ctx.lineTo(760, 344);
    ctx.stroke();
    return true;
  }
  if (venueType === 'hafen') {
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(0, 0, 760, 82);
    for (let wx = 0; wx < 760; wx += 42) {
      ctx.fillStyle = 'rgba(224,242,254,0.35)';
      ctx.fillRect(wx + Math.sin(nowMs / 320 + wx) * 8, 24 + (wx % 3) * 14, 24, 3);
    }
    for (const [cx, col] of [[24, '#dc2626'], [190, '#2563eb'], [520, '#d97706']]) {
      ctx.fillStyle = col;
      ctx.fillRect(cx, 18, 138, 62);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(cx, 18, 138, 62);
    }
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 82, 760, 338);
    ctx.fillStyle = '#facc15';
    for (let sx = 12; sx < 760; sx += 36) ctx.fillRect(sx, 84, 18, 6);
    return true;
  }
  return false;
}

function _plfDrawVenueCoverProp(ctx, prop) {
  if (prop.kind === 'bank_desk') {
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(prop.x + 4, prop.y + 3, prop.w - 8, 6);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(prop.x, prop.y, prop.w, prop.h);
    return true;
  }
  if (prop.kind === 'vault_box') {
    ctx.fillStyle = '#475569';
    ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(prop.x + 4, prop.y + 4, prop.w - 8, 8);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(prop.x + 3, prop.y + 3, prop.w - 6, prop.h - 6);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(prop.x, prop.y, prop.w, prop.h);
    return true;
  }
  if (prop.kind === 'marble_pillar' || prop.kind === 'display_case') {
    ctx.fillStyle = prop.kind === 'display_case' ? '#38bdf8' : '#e2e8f0';
    ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
    ctx.fillStyle = prop.kind === 'display_case' ? 'rgba(255,255,255,0.55)' : '#cbd5e1';
    ctx.fillRect(prop.x + 5, prop.y + 4, prop.w - 10, 8);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(prop.x, prop.y, prop.w, prop.h);
    return true;
  }
  return false;
}

// Unified Crimson Halftone Pop-Art Header Bar across ALL inline & standalone minigames (Screenshot_002636.png)
function _plfInstallUnifiedPopArtHeaderObserver() {
  if (typeof document === 'undefined' || window.__PLF_HEADER_OBSERVER_INSTALLED__) return;
  window.__PLF_HEADER_OBSERVER_INSTALLED__ = true;

  if (!document.getElementById('plf-v33-unified-header-style')) {
    const st = document.createElement('style');
    st.id = 'plf-v33-unified-header-style';
    st.textContent = \`
      .minigame-modal > .modal-header,
      .minigame-modal .minigame-stage-host > .modal-header {
        position: relative;
        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;
        gap: 12px !important;
        flex-wrap: wrap !important;
        padding: 11px 16px !important;
        background:
          radial-gradient(rgba(255,255,255,0.15) 1.2px, transparent 1.3px) 0 0 / 8px 8px,
          linear-gradient(135deg, #9f1239 0%, #e11d48 54%, #be123c 100%) !important;
        border-bottom: 3.5px solid #090d16 !important;
        box-shadow: inset 0 -3px 0 rgba(9,13,22,0.28) !important;
        color: #ffffff !important;
      }
      .minigame-modal > .modal-header h2,
      .minigame-modal .minigame-stage-host > .modal-header h2 {
        color: #ffffff !important;
        text-shadow: 2px 2px 0 #090d16 !important;
        letter-spacing: 0.03em !important;
        margin: 0 !important;
      }
      .minigame-modal > .modal-header span,
      .minigame-modal .minigame-stage-host > .modal-header span {
        color: #ffe4e6 !important;
      }
      .minigame-modal .plf-unified-abort-btn {
        background: #0f172a !important;
        color: #fecdd3 !important;
        border: 2.5px solid #090d16 !important;
        box-shadow: 3px 3px 0 #090d16 !important;
        border-radius: 10px !important;
        padding: 6px 13px !important;
        font-family: 'Space Grotesk', system-ui, sans-serif !important;
        font-size: 12.5px !important;
        font-weight: 900 !important;
        cursor: pointer !important;
        white-space: nowrap !important;
        transition: transform 0.08s ease !important;
      }
      .minigame-modal .plf-unified-abort-btn:hover {
        background: #1e293b !important;
        color: #fde047 !important;
        transform: translate(-1px, -1px) !important;
      }
    \`;
    document.head.appendChild(st);
  }

  const syncModal = (card) => {
    if (!card || !card.isConnected) return;
    const abortBar = card.querySelector(':scope > .minigame-abort-bar');
    const comicHeader = card.querySelector('.comic-halftone-header');
    const inlineHeader = !comicHeader
      ? (card.querySelector(':scope > .modal-header') || card.querySelector('.minigame-stage-host > .modal-header'))
      : null;

    if (comicHeader) {
      const rightBox =
        comicHeader.querySelector('.comic-shell-header-right') ||
        (comicHeader.children.length >= 2 ? comicHeader.lastElementChild : comicHeader);
      if (abortBar) {
        const hostBtn = abortBar.querySelector('.minigame-abort-btn');
        if (hostBtn && !comicHeader.querySelector('[data-plf-abort="1"], .minigame-abort-btn, .plf-unified-abort-btn')) {
          hostBtn.classList.add('plf-unified-abort-btn');
          hostBtn.setAttribute('data-plf-abort', '1');
          rightBox.appendChild(hostBtn);
        }
        abortBar.style.display = 'none';
      } else if (!comicHeader.querySelector('[data-plf-abort="1"], .plf-unified-abort-btn')) {
        const synth = document.createElement('button');
        synth.type = 'button';
        synth.className = 'plf-unified-abort-btn';
        synth.setAttribute('data-plf-abort', '1');
        synth.textContent = '✕ Abbrechen [ESC]';
        synth.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          const fin = card.querySelector('[data-plf-finish-exit="1"]');
          if (fin && fin.offsetParent !== null) { fin.click(); return; }
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
          setTimeout(() => { if (card.isConnected && typeof af === 'function') af(); }, 60);
        });
        rightBox.appendChild(synth);
      }
      return;
    }

    if (inlineHeader) {
      if (abortBar) {
        const hostBtn = abortBar.querySelector('.minigame-abort-btn');
        if (hostBtn && !inlineHeader.querySelector('.minigame-abort-btn, .plf-unified-abort-btn')) {
          hostBtn.classList.add('plf-unified-abort-btn');
          hostBtn.setAttribute('data-plf-abort', '1');
          inlineHeader.appendChild(hostBtn);
        }
        abortBar.style.display = 'none';
      } else if (!inlineHeader.querySelector('.minigame-abort-btn, .plf-unified-abort-btn, [data-plf-abort="1"]')) {
        const synth = document.createElement('button');
        synth.type = 'button';
        synth.className = 'plf-unified-abort-btn';
        synth.setAttribute('data-plf-abort', '1');
        synth.textContent = '✕ Abbrechen [ESC]';
        synth.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          const fin = card.querySelector('[data-plf-finish-exit="1"]');
          if (fin && fin.offsetParent !== null) { fin.click(); return; }
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
          setTimeout(() => { if (card.isConnected && typeof af === 'function') af(); }, 60);
        });
        inlineHeader.appendChild(synth);
      }
    }
  };

  const obs = new MutationObserver(() => {
    document.querySelectorAll('.minigame-modal').forEach(syncModal);
  });
  if (document.body) {
    obs.observe(document.body, { childList: true, subtree: true });
  } else {
    window.addEventListener('DOMContentLoaded', () => {
      obs.observe(document.body, { childList: true, subtree: true });
    });
  }
}
if (typeof window !== 'undefined') _plfInstallUnifiedPopArtHeaderObserver();`
);

// ---------------------------------------------------------------------------
// 2. Route `tactical_shootout` in `Lr()` to `Di()` with bespoke venue interior backdrops!
// ---------------------------------------------------------------------------
replaceExact(
  'route tactical_shootout to Di() venue brawl',
  `  if (l === \`tactical_shootout\`) {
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
  }`,
  `  if (l === \`tactical_shootout\`) {
    const _vCfg = _plfResolveBrawlVenue(r.buildingId || '', r.title || '');
    const _sev = Math.max(2, Math.min(4, Math.round((105 - a) / 22) + 1));
    return Di(
      t,
      n,
      _sev,
      r.subtitle || 'Nutze Deckung & Waffe – deine angeheuerte Crew feuert automatisch mit!',
      (res) => {
        if (res?.bonusCash > 0) mu(n, res.bonusCash);
        i({
          success: Boolean(res?.wonFight),
          quality: res?.wonFight ? 1 : 0,
          aborted: Boolean(res?.aborted),
          bonusCash: res?.bonusCash || 0,
          lootedWeapons: res?.lootedWeapons || [],
        });
      },
      { ..._vCfg, allowAbort: true }
    );
  }`
);

// ---------------------------------------------------------------------------
// 3. Upgrade `Di()` with `mountComicStageShell`, venue cover props, and venue interior backdrops!
// ---------------------------------------------------------------------------
replaceExact(
  'Di() cover kinds support venue interior props',
  `    m = [\`crate\`, \`dumpster\`, \`barrier\`],`,
  `    m = Array.isArray(s?.coverKinds) && s.coverKinds.length ? s.coverKinds : [\`crate\`, \`dumpster\`, \`barrier\`],`
);

replaceExact(
  'Di() venue-aware briefing goal text',
  `        goal: s
          ? \`Nutze Straßen-Container & Kisten als Deckung und schalte alle <strong>\${d} \${s.enemyLabel}</strong> in der Gasse aus!\`
          : \`Nutze die Deckung auf der Straße und überwältige alle <strong>\${d} Einsatzkräfte</strong>, um auf freiem Fuß zu bleiben!\`,`,
  `        goal: s
          ? (s.venueType === 'bank'
              ? \`Nutze Schalter-Tresen, Marmorsäulen & Tresorblöcke als Deckung und schalte alle <strong>\${d} \${s.enemyLabel}</strong> in der Bankfiliale aus!\`
              : s.venueType === 'juwelier' || s.venueType === 'club'
                ? \`Nutze Vitrinen & Säulen als Deckung und schalte alle <strong>\${d} \${s.enemyLabel}</strong> im Innenraum aus!\`
                : \`Nutze Deckung & Container und schalte alle <strong>\${d} \${s.enemyLabel}</strong> vor Ort aus!\`)
          : \`Nutze die Deckung auf der Straße und überwältige alle <strong>\${d} Einsatzkräfte</strong>, um auf freiem Fuß zu bleiben!\`,`
);

replaceExact(
  'Di() mountComicStageShell header bar',
  `    e.innerHTML = \`
      <div class="modal-header">
        <div>
          <h2>\${g}</h2>
          <span style="font-size:14px; color:var(--text-secondary);">
            \${l}
          </span>
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <img src="\${j[t.equippedWeapon]}" alt="\${u.shortName}" style="width:42px; height:42px; object-fit:cover; border-radius:4px; border:1px solid var(--accent-coral);" />
          <span class="action-tag" style="font-size:14px;">\${u.shortName}</span>
        </div>
      </div>
      <div class="modal-body" style="gap:10px;">
        <div class="minigame-hud-bar" style="font-size:15.5px; font-weight:700;">
          <span id="pf-hp">❤️ Du + Gang: 100 HP</span>
          <span id="pf-enemies">\${f} \${a} übrig: \${d}</span>
          <span>🔫 Waffe: \${u.shortName}</span>
        </div>
        <div id="pf-stage" style="position:relative;max-width:760px;margin:0 auto;border-radius:10px;overflow:hidden;"><canvas id="pf-canvas" class="minigame-canvas" width="760" height="420" style="aspect-ratio:760 / 420;display:block;"></canvas></div>
        <div style="font-size:14.5px; color:var(--text-secondary); text-align:center;">
          ⌨️ <strong>A / D</strong> oder <strong>◀ / ▶</strong>: Laufen & Deckung · <strong>LEERTASTE / ENTER</strong>: Senkrecht nach oben feuern!
        </div>
      </div>
    \`;`,
  `    const _diShell = mountComicStageShell(e, {
      title: g,
      subtitle: l,
      accent: s?.accentColor || '#ef4444',
      badges: [
        { id: 'hp', text: '❤️ Du + Gang: 100 HP', tone: 'rose' },
        { id: 'enemies', text: \`\${f} \${a} übrig: \${d}\`, tone: 'amber' },
        { id: 'weapon', text: \`🔫 \${u.shortName}\`, tone: 'sky' },
      ],
      controlsHint: '⌨️ A / D oder ◀ / ▶: Laufen & Deckung · LEERTASTE / ENTER / Klick: Feuern (Crew feuert automatisch mit!)',
      hasHostAbort: Boolean(e.closest?.('.minigame-modal')?.querySelector?.('.minigame-abort-bar')),
      onAbort: s?.allowAbort ? () => {
        if (r) return;
        r = !0;
        _diShell?.destroy?.();
        o({ wonFight: false, aborted: true, bonusCash: 0, lootedWeapons: [] });
      } : null,
    });
    _diShell.bodyEl.innerHTML = \`
      <div style="display:flex;flex-direction:column;gap:8px;width:100%;align-items:center;">
        <div class="minigame-hud-bar" style="font-size:14px;font-weight:800;width:100%;max-width:760px;">
          <span id="pf-hp">❤️ Du + Gang: 100 HP</span>
          <span id="pf-enemies">\${f} \${a} übrig: \${d}</span>
          <span>🔫 Waffe: \${u.shortName}</span>
        </div>
        <div id="pf-stage" style="position:relative;max-width:760px;width:100%;margin:0 auto;border-radius:10px;overflow:hidden;border:3px solid #090d16;box-shadow:5px 5px 0 #090d16;"><canvas id="pf-canvas" class="minigame-canvas" width="760" height="420" style="aspect-ratio:760 / 420;display:block;width:100%;"></canvas></div>
      </div>
    \`;`
);

replaceExact(
  'Di() cleanup destroys _diShell',
  `      () => {
        (cancelAnimationFrame(i),
          window.removeEventListener(\`keydown\`, P),
          window.removeEventListener(\`keyup\`, I),
          p.removeEventListener(\`mousedown\`, L));
      }`,
  `      () => {
        (_diShell?.destroy?.(),
          cancelAnimationFrame(i),
          window.removeEventListener(\`keydown\`, P),
          window.removeEventListener(\`keyup\`, I),
          p.removeEventListener(\`mousedown\`, L));
      }`
);

replaceExact(
  'Di() custom venue interior backdrop hook in z(e)',
  `    function z(e) {
      if (`,
  `    function z(e) {
      if (s?.venueType && _plfDrawVenueBrawlBackdrop(m, s.venueType, e)) return;
      if (`
);

replaceExact(
  'Di() custom venue cover props hook in B(e)',
  `        X(m, e.x + 3, e.y + 5, e.w, e.h, 5),
        (m.fillStyle = \`rgba(9, 13, 22, 0.45)\`),
        m.fill(),
        e.kind === \`dumpster\`)
      )`,
  `        X(m, e.x + 3, e.y + 5, e.w, e.h, 5),
        (m.fillStyle = \`rgba(9, 13, 22, 0.45)\`),
        m.fill(),
        _plfDrawVenueCoverProp(m, e))
      )
        void 0;
      else if (e.kind === \`dumpster\`)`
);

// ---------------------------------------------------------------------------
// 4. Walk-Only Smooth On-Foot Locomotion (1.52 tiles/s, no foot sprint!)
// ---------------------------------------------------------------------------
replaceExact(
  'walk-only smooth on-foot locomotion in stepPlayerMovement',
  `      if (s === \`foot\`) {
        let t = f ? 3 : 2.3,
          r = p * t,
          i = m * t,
          a = 1 - Math.exp(-(g ? 18 : 22) * e);`,
  `      if (s === \`foot\`) {
        let t = 1.52,
          r = p * t,
          i = m * t,
          a = 1 - Math.exp(-(g ? 14 : 18) * e);`
);

// ---------------------------------------------------------------------------
// 5. Harmonize 2D-Klassik Vehicle <-> Character Proportions (Tobi:Anni ratio untouched!)
// ---------------------------------------------------------------------------
replaceExact(
  '2D traffic police car scale 0.84 -> 1.14',
  `      if (t.kind === \`police\`)
        (kt(e, a, o, t.heading, i * 1e3, 0.84), t.bubbleText && this.drawMiniSpeechBubble(e, a, o - 24, t.bubbleText));
      else {
        if ((e.save(), e.translate(a, o), e.rotate(t.heading), this.camScale >= 0.7)) {`,
  `      if (t.kind === \`police\`)
        (kt(e, a, o, t.heading, i * 1e3, 1.14), t.bubbleText && this.drawMiniSpeechBubble(e, a, o - 28, t.bubbleText));
      else {
        if ((e.save(), e.translate(a, o), e.rotate(t.heading), e.scale(1.36, 1.36), this.camScale >= 0.7)) {`
);

replaceExact(
  '2D sidewalk pedestrian scale 0.78 -> 0.72',
  `        (Tt(e, s, c, o.heading, \`civilian\`, o.walkPhase, !0, t * 1e3, 0.78, l),`,
  `        (Tt(e, s, c, o.heading, \`civilian\`, o.walkPhase, !0, t * 1e3, 0.72, l),`
);

replaceExact(
  '2D player on-foot vs vehicle scale harmonization (preserving Tobi:Anni ratio)',
  `    drawPlayerPopArtSprite(e, t, n, r, i, a, o) {
      let s = r.speed > 0.09,
        c = i === \`foot\` ? 1.06 : i === \`fahrrad\` ? 0.98 : 0.92;`,
  `    drawPlayerPopArtSprite(e, t, n, r, i, a, o) {
      let s = r.speed > 0.06,
        c = i === \`foot\` ? 0.75 : i === \`fahrrad\` ? 0.88 : 1.16;`
);

// ---------------------------------------------------------------------------
// 6. Remove `Mathe-Blitz-Duell` (`launchMathBlitzTest` & `case 'math_blitz'`) -> redirect to TUM Logic Games
// ---------------------------------------------------------------------------
replaceExact(
  'redirect launchMathBlitzTest to launchTumLogicGame',
  `  launchMathBlitzTest: () => {
    let pl = $ ? fu($) : { id: 'prollo', name: 'Prollo' };
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = Qc(card, { playerName: pl.name, playerId: pl.id, partnerName: 'Mausi', twoPlayer: false, difficulty: 1 }, (res) => { window.__PLF_LAST_MATH__ = res; af(); });
    return true;
  },`,
  `  launchMathBlitzTest: () => {
    return window.__PLF_API__?.launchTumLogicTest?.(null, 0) ?? true;
  },`
);

// ---------------------------------------------------------------------------
// 7. Bump Version Badges & Welcome Toast to v3.3.0 (Palworld 3D Edition)
// ---------------------------------------------------------------------------
replaceExact(
  'bump Home Screen pill -> VERSION 3.3.0',
  `VERSION 3.2.0 (GOLD EDITION)`,
  `VERSION 3.3.0 (PALWORLD 3D EDITION)`
);
replaceExact(
  'bump welcome toast -> (v3.3)',
  `(v3.2)`,
  `(v3.3)`
);

fs.writeFileSync(targetPath, src, 'utf8');
console.log(`[apply_v3_3_patches] Applied ${applied.length} rules: ${applied.join('; ')}`);
