import fs from 'node:fs';
import path from 'node:path';

const OUT_PATH = path.resolve('src/legacyGame.js');
let code = fs.readFileSync(OUT_PATH, 'utf8');
let applied = 0;
let skipped = 0;

function assertReplace(label, target, replacement) {
  if (code.includes(replacement)) {
    skipped++;
    console.log(`• [V2-M5-skip] ${label} (already applied)`);
    return;
  }
  if (code.includes(target)) {
    const idx = code.indexOf(target);
    code = code.slice(0, idx) + replacement + code.slice(idx + target.length);
    applied++;
    console.log(`✓ [V2-M5-${applied}] ${label}`);
    return;
  }
  throw new Error(
    `V2-M5 PATCH FAILED [${label}]: target not found!\n--- TARGET ---\n${target.slice(0, 360)}`
  );
}

function replaceAllSafe(label, target, replacement) {
  const parts = code.split(target);
  if (parts.length <= 1) {
    skipped++;
    console.log(`• [V2-M5-skip] ${label} (0 matches)`);
    return 0;
  }
  code = parts.join(replacement);
  applied++;
  console.log(`✓ [V2-M5-${applied}] ${label} (${parts.length - 1}x)`);
  return parts.length - 1;
}

// ============================================================================
// 1. THEMED SHOPS & LOGICAL GIFT DISTRIBUTION (./world/themedShops.js)
// ============================================================================
assertReplace(
  'Import themedShops.js helpers',
  `  buildEndbossModalHtml,
  bindEndbossModalEvents,
} from './world/endbossLocations.js';`,
  `  buildEndbossModalHtml,
  bindEndbossModalEvents,
} from './world/endbossLocations.js';
import {
  EXTRA_GIFTS,
  NEW_THEMED_SHOP_BUILDINGS,
  SHOP_GIFT_ASSIGNMENTS,
  GIFT_SHOP_IDS,
  isGiftShopBuilding,
  isThemedShopId,
  buildThemedShopChoices,
  drawThemedShopGround,
  drawThemedShopFacade,
} from './world/themedShops.js';`
);

assertReplace(
  'Append EXTRA_GIFTS to gift catalog I',
  `      storyNoteProllo: \`Gedicht aus der Hosentasche, Motor brummt leise heran – auch wenn er eine Nummer zu groß ist: „OK!“\`,
      storyNoteMausi: \`Funkelt heller als jeder Stern über München – unser Paradies!\`,
    },
  ];`,
  `      storyNoteProllo: \`Gedicht aus der Hosentasche, Motor brummt leise heran – auch wenn er eine Nummer zu groß ist: „OK!“\`,
      storyNoteMausi: \`Funkelt heller als jeder Stern über München – unser Paradies!\`,
    },
    ...EXTRA_GIFTS,
  ];`
);

assertReplace(
  'Append NEW_THEMED_SHOP_BUILDINGS to buildings array ee',
  `    ...ENDBOSS_BUILDINGS,
  ],`,
  `    ...ENDBOSS_BUILDINGS,
    ...NEW_THEMED_SHOP_BUILDINGS,
  ],`
);

assertReplace(
  'Add themed shops to open-lot set pd',
  `    \`helmut_huette\`,
    \`werner_hof\`,
  ]);`,
  `    \`helmut_huette\`,
    \`werner_hof\`,
    \`lotus_bistro\`,
    \`atelier_rahmen\`,
    \`casa_nata\`,
  ]);`
);

assertReplace(
  'Hook drawThemedShopGround right after drawEndbossGround',
  `        case \`helmut_huette\`:
        case \`werner_hof\`:
          drawEndbossGround(e, n, r, t.id, Z, Q);
          break;`,
  `        case \`helmut_huette\`:
        case \`werner_hof\`:
          drawEndbossGround(e, n, r, t.id, Z, Q);
          break;
        case \`lotus_bistro\`:
        case \`atelier_rahmen\`:
        case \`casa_nata\`:
          drawThemedShopGround(e, t, n, r);
          break;`
);

assertReplace(
  'Hook drawThemedShopFacade right after drawEndbossBuilding',
  `        case \`helmut_huette\`:
        case \`werner_hof\`:
          drawEndbossBuilding(e, n, r, t.id, Z, Q, performance.now() / 1000);
          break;`,
  `        case \`helmut_huette\`:
        case \`werner_hof\`:
          drawEndbossBuilding(e, n, r, t.id, Z, Q, performance.now() / 1000);
          break;
        case \`lotus_bistro\`:
        case \`atelier_rahmen\`:
        case \`casa_nata\`:
          drawThemedShopFacade(e, t, n, r);
          break;`
);

assertReplace(
  'Update Ru() case juwelier to use buildThemedShopChoices (jewelry only + heists)',
  `    case \`juwelier\`:
      ((u = I.map((e) => {
        let t = Math.round(e.price * l),
          n = r.hotMoney >= t,
          i = Math.round(e.baseLovePoints * r.hotMultiplier);
        return {
          id: \`buy_\${e.id}\`,
          title: \`\${e.emoji} \${e.name}\`,
          desc: n
            ? \`Bezahlt mit Heißem Geld zündet der \${r.hotMultiplier}×-Turbo in Sendling!\`
            : \`Ehrlich funkelndes Schmuckstück für deinen Schatz!\`,
          tag: \`\${t} €\`,
          badges: n
            ? [
                { text: \`🔥 -\${t} €\`, tone: \`amber\` },
                { text: \`❤️ ~\${i}\`, tone: \`emerald\` },
              ]
            : [
                { text: \`-\${t} €\`, tone: \`amber\` },
                { text: \`❤️ +\${e.baseLovePoints}\`, tone: \`emerald\` },
              ],
          disabled: r.cleanMoney + r.hotMoney < t,
        };
      })),
        u.push(`,
  `    case \`juwelier\`:
      ((u = buildThemedShopChoices(\`juwelier\`, r, l, I)),
        u.push(`
);

assertReplace(
  'Append themed gift choices (monitor_setup) to MediaMarkt submenu_mm_shop',
  `          submenuTitle: \`🛍️ MediaMarkt – Regulärer Einkauf\`,
          submenuChoices: e,`,
  `          submenuTitle: \`🛍️ MediaMarkt – Regulärer Einkauf\`,
          submenuChoices: [...e, ...buildThemedShopChoices(\`mediamarkt\`, r, l, I)],`
);

assertReplace(
  'Add lotus_bistro, atelier_rahmen, casa_nata cases to Ru()',
  `          customChallenge: { type: \`pickpocket\`, locationLabel: \`Café Luitpold Schwabing\` },
        },
      ];
      break;
    }
  }
  let d = (r.activeErrands ?? []).filter((e) => e.targetBuildingId === n.id);`,
  `          customChallenge: { type: \`pickpocket\`, locationLabel: \`Café Luitpold Schwabing\` },
        },
      ];
      break;
    }
    case \`lotus_bistro\`:
    case \`atelier_rahmen\`:
    case \`casa_nata\`:
      u = buildThemedShopChoices(n.id, r, l, I);
      break;
  }
  let d = (r.activeErrands ?? []).filter((e) => e.targetBuildingId === n.id);`
);

assertReplace(
  'Broaden Hu() gift purchase check to all gift shop buildings',
  `  if (t.id === \`juwelier\` && n.startsWith(\`buy_\`)) {
    let e = n.replace(\`buy_\`, \`\`),
      r = I.find((t) => t.id === e),
      a = Math.round(r.price * o),`,
  `  if (isGiftShopBuilding(t.id) && n.startsWith(\`buy_\`) && !n.startsWith(\`buy_mm_\`) && !n.startsWith(\`buy_pokeitem_\`) && n !== \`buy_medikit\`) {
    let e = n.replace(\`buy_\`, \`\`),
      r = I.find((t) => t.id === e);
    if (!r) return null;
    let a = Math.round(r.price * o),`
);

assertReplace(
  'Clean up sendling buy_medikit label',
  `          id: 'buy_medikit',
          title: '🩹 Apotheken-Medikit kaufen (+45 HP)',`,
  `          id: 'buy_medikit',
          title: '🩹 Hausapotheke auffüllen (Medikit +45 HP)',`
);

// ============================================================================
// 2. STREET GANG ENDLESS-LOOP FIX (Su, stepRivals, __PLF_TRIGGER_STREET_GANG__)
// ============================================================================
assertReplace(
  'Add _plfDismissStreetGang helper next to xu()',
  `  ((e.x = s.x), (e.y = s.y), (e.wx = void 0), (e.wy = void 0), (e.isPosing = !1), (e.bubbleText = null));
}`,
  `  ((e.x = s.x), (e.y = s.y), (e.wx = void 0), (e.wy = void 0), (e.isPosing = !1), (e.bubbleText = null));
}
function _plfDismissStreetGang(rival, player, intimidateRounds = 0) {
  if (!rival || !player) return;
  rival.safePassUntil = Date.now() + 9000;
  rival.safePassMonth = Math.max(rival.safePassMonth || 0, ($?.roundMonth || 1) + intimidateRounds);
  xu(rival, Math.floor(player.wx ?? player.x), Math.floor(player.wy ?? player.y));
  let _rm = cd?.rivalMeta?.get?.(rival.id);
  if (_rm) _rm.encounterCooldown = 12;
}`
);

assertReplace(
  'Skip dismissed street gangs inside Su()',
  `  let n = typeof t.wx == \`number\` ? Math.floor(t.wx) : t.x,
    r = typeof t.wy == \`number\` ? Math.floor(t.wy) : t.y,
    i = e.rivals.find((e) => {
      let i = typeof e.wx == \`number\` ? e.wx : e.x + 0.5,`,
  `  let n = typeof t.wx == \`number\` ? Math.floor(t.wx) : t.x,
    r = typeof t.wy == \`number\` ? Math.floor(t.wy) : t.y,
    _sgNow = Date.now(),
    _sgMonth = e.roundMonth || 1,
    i = e.rivals.find((e) => {
      if (e.isStreetGang && ((e.safePassUntil && _sgNow < e.safePassUntil) || (e.safePassMonth && e.safePassMonth > _sgMonth))) return !1;
      let i = typeof e.wx == \`number\` ? e.wx : e.x + 0.5,`
);

assertReplace(
  'Skip dismissed street gangs inside stepRivals()',
  `              !this.findNearbyBuilding(n, 0.55) &&
              (s.isStreetGang ? ((c.encounterCooldown = 9), window.__PLF_TRIGGER_STREET_GANG__?.(s)) : ((c.encounterCooldown = 1.8), r.onRoadStepMilestone?.(t)), r.onStateMutated?.()));`,
  `              !this.findNearbyBuilding(n, 0.55) &&
              !(s.isStreetGang && ((s.safePassUntil && Date.now() < s.safePassUntil) || (s.safePassMonth && s.safePassMonth > (t.roundMonth || 1)))) &&
              (s.isStreetGang ? ((c.encounterCooldown = 9), window.__PLF_TRIGGER_STREET_GANG__?.(s)) : ((c.encounterCooldown = 1.8), r.onRoadStepMilestone?.(t)), r.onStateMutated?.()));`
);

assertReplace(
  'Dismiss street gang on fight end (win/loss/surrender) in __PLF_TRIGGER_STREET_GANG__',
  `      Bd = launchGangCombat(card2, _pl, { faction: def.faction, arena, severity: Math.max(2, Math.min(4, 2 + (_pl.wantedLevel > 2 ? 1 : 0))), enemyCount: 4, title: \`\${def.emoji} \${def.name.toUpperCase()}!\` }, { weaponsCatalog: de, weaponImages: j, drawCharacter: Tt, sound: F }, (res) => {
        window.__PLF_LAST_COMBAT__ = res;
        af();
        if (!$) return;`,
  `      Bd = launchGangCombat(card2, _pl, { faction: def.faction, arena, severity: Math.max(2, Math.min(4, 2 + (_pl.wantedLevel > 2 ? 1 : 0))), enemyCount: 4, title: \`\${def.emoji} \${def.name.toUpperCase()}!\` }, { weaponsCatalog: de, weaponImages: j, drawCharacter: Tt, sound: F }, (res) => {
        window.__PLF_LAST_COMBAT__ = res;
        af();
        _plfDismissStreetGang(rival, _pl, res?.wonFight ? 2 : 0);
        if (!$) return;`
);

assertReplace(
  'Dismiss street gang on dodge in __PLF_TRIGGER_STREET_GANG__',
  `      du($, \`💨 \${_pl.name} weicht \${def.name} aus\${toll > 0 ? \` (−\${toll} € Wegzoll)\` : \` (−10 ⚡ En.)\`}!\`);
      gu($); vf(); uf();`,
  `      _plfDismissStreetGang(rival, _pl, 0);
      du($, \`💨 \${_pl.name} weicht \${def.name} aus\${toll > 0 ? \` (−\${toll} € Wegzoll)\` : \` (−10 ⚡ En.)\`} – die Gang zieht ab & macht den Weg frei!\`);
      gu($); vf(); uf();`
);

// ============================================================================
// 3. BILLIARDS (Zs) HOLD-TO-CHARGE SHOT MECHANIC
// ============================================================================
assertReplace(
  'Update Billiards briefing controls for Hold-to-Charge',
  `        \`<strong>↑ / ↓ oder W / S</strong>: Stoßkraft wählen (10%–100%)\`,
        \`<strong>Q / E</strong>: Effet wählen (Rückläufer / Neutral / Nachläufer)\`,
        \`<strong>LEERTASTE / ENTER</strong>: Stoß ausführen (auch Maus-Zielen & Ziehen!)\`,`,
  `        \`<strong>↑ / ↓ oder W / S</strong>: Stoßkraft vorab wählen (10%–100%)\`,
        \`<strong>Q / E</strong>: Effet wählen (Rückläufer / Neutral / Nachläufer)\`,
        \`<strong>LEERTASTE / ENTER (halten & loslassen!)</strong>: Kraft aufladen & Stoß ausführen ([ESC] = Abbrechen)\`,`
);

assertReplace(
  'Add _pbCharging & _pbChargeDir state to Billiards f()',
  `      S = 0,
      C = 0.68,
      w = 0,`,
  `      S = 0,
      C = 0.68,
      _pbCharging = !1,
      _pbChargeDir = 1,
      w = 0,`
);

assertReplace(
  'Update Billiards shoot button label & footer hint for Hold-to-Charge',
  `          <button type="button" id="pb-shoot-btn" class="btn btn-amber" style="padding:5px 12px; font-size:12px;">
            🎱 Stoß! [SPACE]
          </button>`,
  `          <button type="button" id="pb-shoot-btn" class="btn btn-amber" style="padding:5px 12px; font-size:12px;">
            ⚡ Halten zum Stoß! [SPACE]
          </button>`
);

assertReplace(
  'Update Billiards footer hint line for Hold-to-Charge',
  `            <kbd class="hotkey-pill">W/S</kbd> Kraft ·
            <kbd class="hotkey-pill">Q/E</kbd> Effet ·
            <kbd class="hotkey-pill">SPACE</kbd> Stoß`,
  `            <kbd class="hotkey-pill">W/S</kbd> Kraft ·
            <kbd class="hotkey-pill">Q/E</kbd> Effet ·
            <kbd class="hotkey-pill">SPACE halten &amp; loslassen</kbd> Stoß (<kbd class="hotkey-pill">ESC</kbd> Abbruch)`
);

assertReplace(
  'Reset _pbCharging in Billiards J()',
  `        (S = 0),
        (C = 0.72),
        (w = 0),`,
  `        (S = 0),
        (C = 0.72),
        (_pbCharging = !1),
        (_pbChargeDir = 1),
        (w = 0),`
);

assertReplace(
  'Oscillate shot power while charging inside Billiards xe()',
  `      if (x === \`aim\` && te()) {
        let n = t ? 0.34 : 1.75;
        ((z.has(\`ArrowLeft\`) || z.has(\`KeyA\`)) && (S -= n * e),
          (z.has(\`ArrowRight\`) || z.has(\`KeyD\`)) && (S += n * e),
          (z.has(\`ArrowUp\`) || z.has(\`KeyW\`)) && (C = Ys(C + 0.55 * e, 0.1, 1)),
          (z.has(\`ArrowDown\`) || z.has(\`KeyS\`)) && (C = Ys(C - 0.55 * e, 0.1, 1)));
      }`,
  `      if (x === \`aim\` && te()) {
        let n = t ? 0.34 : 1.75;
        ((z.has(\`ArrowLeft\`) || z.has(\`KeyA\`)) && (S -= n * e),
          (z.has(\`ArrowRight\`) || z.has(\`KeyD\`)) && (S += n * e),
          _pbCharging
            ? ((C += _pbChargeDir * 0.95 * e),
              C >= 1 && ((C = 1), (_pbChargeDir = -1)),
              C <= 0.12 && ((C = 0.12), (_pbChargeDir = 1)))
            : ((z.has(\`ArrowUp\`) || z.has(\`KeyW\`)) && (C = Ys(C + 0.55 * e, 0.1, 1)),
              (z.has(\`ArrowDown\`) || z.has(\`KeyS\`)) && (C = Ys(C - 0.55 * e, 0.1, 1))));
      }`
);

assertReplace(
  'Pull cue stick extra back while charging & draw live charging badge in Billiards Ce()',
  `        let r = x === \`strike_anim\` ? (1 - D) * (16 + C * 54) : 16 + C * 54;`,
  `        let r = x === \`strike_anim\` ? (1 - D) * (16 + C * 54) : 16 + C * 54 + (_pbCharging ? 10 : 0);`
);

assertReplace(
  'Render Hold-to-Charge label above Billiards power gauge',
  `        (U.font = \`bold 11.5px "JetBrains Mono", monospace\`),
        (U.fillStyle = \`#94a3b8\`),
        U.fillText(\`STOSSKRAFT\`, 796, 108),`,
  `        _pbCharging &&
          ((U.save()),
          X(U, 730, 70, 132, 22, 7),
          (U.fillStyle = \`rgba(245, 158, 11, 0.95)\`),
          U.fill(),
          (U.lineWidth = 2),
          (U.strokeStyle = \`#090d16\`),
          U.stroke(),
          (U.font = \`bold 9.5px "JetBrains Mono", monospace\`),
          (U.fillStyle = \`#090d16\`),
          (U.textAlign = \`center\`),
          U.fillText(\`⚡ \${Math.round(C * 100)}% (LOSLASSEN!)\`, 796, 84.5),
          (U.restore())),
        (U.font = \`bold 11.5px "JetBrains Mono", monospace\`),
        (U.fillStyle = _pbCharging ? \`#facc15\` : \`#94a3b8\`),
        U.fillText(_pbCharging ? \`KRAFT LÄDT\` : \`STOSSKRAFT\`, 796, 108),`
);

assertReplace(
  'Update Billiards keydown/keyup/blur handlers for Hold-to-Charge',
  `                          : x === \`aim\` && ue()))));
      },
      je = (e) => {
        z.delete(e.code);
      },
      Me = () => {
        (z.clear(), (B = !1));
      };`,
  `                          : x === \`aim\` && !_pbCharging && ((_pbCharging = !0), (C = 0.14), (_pbChargeDir = 1))))),
          _pbCharging &&
            (e.code === \`Escape\` || e.code === \`Backspace\`) &&
            (e.preventDefault(), e.stopPropagation(), (_pbCharging = !1), (C = 0.5)));
      },
      je = (e) => {
        (z.delete(e.code),
          _pbCharging &&
            (e.code === \`Space\` || e.code === \`Enter\`) &&
            x === \`aim\` &&
            te() &&
            ((_pbCharging = !1), ue()));
      },
      Me = () => {
        (z.clear(), (B = !1), (_pbCharging = !1));
      };`
);

assertReplace(
  'Wire #pb-shoot-btn Hold-to-Charge pointer handlers and expose __PLF_POOL_STATE__',
  `      K.addEventListener(\`click\`, () => {
        x === \`ball_in_hand\` && ce(p[0].x, p[0].y) ? (F.lockPinSet(), (x = \`aim\`)) : x === \`aim\` && te() && ue();
      }),
      H.addEventListener(\`pointermove\`, De),`,
  `      K.addEventListener(\`click\`, () => {
        x === \`ball_in_hand\` && ce(p[0].x, p[0].y) && (F.lockPinSet(), (x = \`aim\`));
      }),
      K.addEventListener(\`pointerdown\`, (ev) => {
        (ev.preventDefault(), x === \`aim\` && te() && !_pbCharging && ((_pbCharging = !0), (C = 0.14), (_pbChargeDir = 1)));
      }),
      K.addEventListener(\`pointerup\`, () => {
        _pbCharging && x === \`aim\` && te() && ((_pbCharging = !1), ue());
      }),
      K.addEventListener(\`pointerleave\`, () => {
        _pbCharging && x === \`aim\` && te() && ((_pbCharging = !1), ue());
      }),
      (window.__PLF_POOL_STATE__ = () => ({ phase: x, power: Number(C.toFixed(2)), charging: _pbCharging, mode: s, shots: P })),
      H.addEventListener(\`pointermove\`, De),`
);

assertReplace(
  'Clean up __PLF_POOL_STATE__ on Billiards unmount',
  `          window.removeEventListener(\`blur\`, Me));
      }
    );
  }`,
  `          window.removeEventListener(\`blur\`, Me),
          delete window.__PLF_POOL_STATE__);
      }
    );
  }`
);

// ============================================================================
// 4. COUPLES CHECK (Gn) ALWAYS STARTS WITH „Zweisam-Gesprächskarte“
// ============================================================================
assertReplace(
  'Default Couples Check Gn() to card mode (Zweisam-Gesprächskarte)',
  `    f = 0,
    p = \`mirror\`,
    m = \`secret\`,`,
  `    f = 0,
    p = \`card\`,
    m = \`secret\`,`
);

assertReplace(
  'Reorder Couples Check mode buttons (card first on left, mirror second on right)',
  `        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; padding-top:4px;">
          <button id="cc-mode-mirror" type="button" class="btn \${p === \`mirror\` ? \`btn-amber\` : \`\`}" style="padding:8px 10px; font-size:12.5px;">
            🪞 Modus 1: „Kennst du deinen Schatz?“
          </button>
          <button id="cc-mode-card" type="button" class="btn \${p === \`card\` ? \`btn-amber\` : \`\`}" style="padding:8px 10px; font-size:12.5px;">
            🕯️ Modus 2: „Zweisam-Gesprächskarte“
          </button>
        </div>`,
  `        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; padding-top:4px;">
          <button id="cc-mode-card" type="button" class="btn \${p === \`card\` ? \`btn-amber\` : \`\`}" style="padding:8px 10px; font-size:12.5px;">
            🕯️ Modus 1: „Zweisam-Gesprächskarte“
          </button>
          <button id="cc-mode-mirror" type="button" class="btn \${p === \`mirror\` ? \`btn-amber\` : \`\`}" style="padding:8px 10px; font-size:12.5px;">
            🪞 Modus 2: „Kennst du deinen Schatz?“
          </button>
        </div>`
);

assertReplace(
  'Add ArrowLeft/ArrowRight keyboard navigation between Couples Check modes',
  `  return (
    S(),
    A(),
    () => {
      ((r = !0), s());
    }
  );`,
  `  let _ccModeKey = (ev) => {
    if (r || !document.body.contains(e)) {
      window.removeEventListener(\`keydown\`, _ccModeKey);
      return;
    }
    let _ae = document.activeElement, _tag = _ae?.tagName;
    if (_tag === \`SELECT\` || ((_tag === \`INPUT\` || _tag === \`TEXTAREA\`) && (_ae.value || \`\`).length > 0)) return;
    if (ev.key === \`ArrowLeft\` && p !== \`card\`) {
      (ev.preventDefault(), (p = \`card\`), F.tone(560, 0.05, \`sine\`, 0.08), A(), e.querySelector(\`#cc-mode-card\`)?.focus());
    } else if (ev.key === \`ArrowRight\` && p !== \`mirror\`) {
      (ev.preventDefault(), (p = \`mirror\`), (m = \`secret\`), (g = \`\`), (_ = \`\`), (v = null), S(), F.tone(560, 0.05, \`sine\`, 0.08), A(), e.querySelector(\`#cc-mode-mirror\`)?.focus());
    }
  };
  return (
    window.addEventListener(\`keydown\`, _ccModeKey),
    S(),
    A(),
    () => {
      ((r = !0), window.removeEventListener(\`keydown\`, _ccModeKey), s());
    }
  );`
);

// ============================================================================
// 5. COMPETITIVE MINIGAMES AI OPPONENTS (Rr, Qc, sa, dn)
// ============================================================================
// 5a. Moorhuhn (Rr)
assertReplace(
  'Add AI shooter state to Moorhuhn Rr()',
  `    s = 0,
    c = 0,
    l = 550,`,
  `    s = 0,
    c = 0,
    _mhAiScore = 0,
    _mhAiTimer = 1.6,
    l = 550,`
);

assertReplace(
  'Label Moorhuhn mode button for 1P vs. KI-Schütze',
  `        <button id="mh-mode-btn" class="btn">👥 2P-Duell [M]: AUS</button>`,
  `        <button id="mh-mode-btn" class="btn">🤖 1P vs. KI-Schütze [M]</button>`
);

assertReplace(
  'Reset Moorhuhn AI score on game start V()',
  `  function V(e) {
    ((i = e), (a = 30), (o = 8), (f = 0), (l = 550), (m = []), N(), P(), (D.disabled = !0), (k.style.display = \`none\`));
  }`,
  `  function V(e) {
    ((i = e), (a = 30), (o = 8), (f = 0), (l = 550), (m = []), e === \`play1\` && ((_mhAiScore = 0), (_mhAiTimer = 1.5)), N(), P(), (D.disabled = !0), (k.style.display = \`none\`));
  }`
);

assertReplace(
  'Include aiScore in Moorhuhn result payload',
  `        twoPlayer: r,
        wonRose: e >= 210,`,
  `        twoPlayer: r,
        aiScore: r ? null : _mhAiScore,
        wonRose: e >= 210,`
);

assertReplace(
  'Update Moorhuhn mode toggle label for 1P vs. KI-Schütze',
  `      (D.textContent = r ? \`👥 2P-Duell [M]: AN!\` : \`👥 2P-Duell [M]: AUS\`),`,
  `      (D.textContent = r ? \`👥 2P-Duell [M]: AN!\` : \`🤖 1P vs. KI-Schütze [M]\`),`
);

assertReplace(
  'Tick Moorhuhn AI shooter & render live KI score in HUD',
  `    ((A.textContent = i === \`play2\` ? \`🎯 \${w}\` : \`🎯 \${C}\`),
      (j.textContent = \`⏱️ \${a.toFixed(1)}s\`),
      (M.textContent = \`🏆 \${t} Pkt.\`));`,
  `    !r && i === \`play1\` && ((_mhAiTimer -= e), _mhAiTimer <= 0 && ((_mhAiTimer = 1.5 + Math.random() * 1.15), (_mhAiScore += [5, 10, 10, 15, 25][Math.floor(Math.random() * 5)])));
    ((A.textContent = i === \`play2\` ? \`🎯 \${w}\` : \`🎯 \${C}\`),
      (j.textContent = \`⏱️ \${a.toFixed(1)}s\`),
      (M.textContent = r ? \`🏆 \${t} Pkt.\` : \`🏆 \${s} Pkt. | 🤖 KI: \${_mhAiScore}\`));`
);

assertReplace(
  'Show Moorhuhn winner vs. KI-Schütze on done screen',
  `        } else
          E.fillText(
            \`Dein Score: \${s} Punkte \${s >= 210 ? \`– PRACHT-ROSE GEWONNEN! 🌹\` : s >= 85 ? \`– Saubere Ausbeute!\` : \`– Zu wenig Treffer!\`}\`,
            400,
            232
          );`,
  `        } else {
          E.fillText(\`\${C}: \${s} Pkt.   |   🤖 KI-Schütze: \${_mhAiScore} Pkt.\`, 400, 218);
          let _mw = s > _mhAiScore ? \`🏆 \${C} schlägt den KI-Schützen!\` : s === _mhAiScore ? \`🤝 Unentschieden gegen den KI-Schützen!\` : \`🤖 KI-Schütze liegt knapp vorn!\`;
          ((E.fillStyle = s >= _mhAiScore ? \`#34d399\` : \`#fb7185\`), E.fillText(_mw, 400, 252));
          ((E.fillStyle = \`#f8fafc\`), (E.font = \`15px "Space Grotesk", sans-serif\`), E.fillText(s >= 210 ? \`🌹 PRACHT-ROSE GEWONNEN!\` : s >= 85 ? \`Saubere Ausbeute!\` : \`Mind. 85 Pkt. für die Ausbeute!\`, 400, 286));
        }`
);

// 5b. Math Blitz (Qc)
assertReplace(
  'Add AI classmate state to Math Blitz Qc()',
  `        f = 0,
        p = 0,
        m = !1,`,
  `        f = 0,
        p = 0,
        _mbAiScore = 0,
        _mbAiTimer = 3.2,
        _mbAiDoneRound = -1,
        m = !1,`
);

assertReplace(
  'Update Math Blitz header & HUD for live KI-Kommilitone in 1P mode',
  `            <span style="font-size:12px; color:var(--text-secondary);">\${a ? \`2P Buzzer-Duell: \${Mc(t.playerName)} [1/2/3/4] vs \${Mc(o)} [7/8/9/0 oder ←/↑/↓/→]!\` : \`1P Hörsaal-Prüfung gegen Prof. Strengs Stoppuhr — mindestens 3/5 richtig für die 1,0!\`}</span>`,
  `            <span style="font-size:12px; color:var(--text-secondary);">\${a ? \`2P Buzzer-Duell: \${Mc(t.playerName)} [1/2/3/4] vs \${Mc(o)} [7/8/9/0 oder ←/↑/↓/→]!\` : \`1P Hörsaal-Duell gegen 🤖 KI-Kommilitone & Prof. Strengs Uhr — mind. 3/5 für die 1,0!\`}</span>`
);

assertReplace(
  'Update Math Blitz initial P2 HUD label for KI-Kommilitone',
  `          <span id="mb-p2" style="color:#f472b6;">\${a ? \`🎓 \${Mc(o)}: 0 Pkt\` : \`🎯 Ziel: 3 / 5 Treffer\`}</span>`,
  `          <span id="mb-p2" style="color:#f472b6;">\${a ? \`🎓 \${Mc(o)}: 0 Pkt\` : \`🤖 KI-Kommilitone: 0 Pkt\`}</span>`
);

assertReplace(
  'Reset Math Blitz AI timer on round advance M()',
  `              : ((d = u), (j.textContent = \`📝 Runde: \${l + 1} / 5\`)));`,
  `              : ((d = u), (_mbAiTimer = 2.6 + Math.random() * 2.2), (j.textContent = \`📝 Runde: \${l + 1} / 5\`)));`
);

assertReplace(
  'Include KI-Kommilitone score in Math Blitz summary',
  `              : e
                ? \`Prof. Streng zieht den Hut: \${f}/5 Blitz-Aufgaben gelöst — glatte 1,0!\`
                : \`Nur \${f}/5 Aufgaben vor Ablauf der Hörsaal-Uhr geknackt!\`,`,
  `              : e
                ? \`Prof. Streng zieht den Hut: \${f}/5 gelöst (\${f}:\${_mbAiScore} vs. 🤖 KI-Kommilitone) — glatte 1,0!\`
                : \`Nur \${f}/5 gelöst (\${f}:\${_mbAiScore} vs. 🤖 KI-Kommilitone)!\`,`
);

assertReplace(
  'Tick Math Blitz KI-Kommilitone and update HUD in V()',
  `            ((O.textContent = \`🎓 \${t.playerName}: \${f} Pkt\${m ? \` (Gesperrt)\` : \`\`}\`),
              a
                ? (k.textContent = \`🎓 \${o}: \${p} Pkt\${h ? \` (Gesperrt)\` : \`\`}\`)
                : (k.textContent = \`🎯 Treffer: \${f} / 3 nötig\`),
              (A.textContent = \`⏱️ \${d.toFixed(1)}s\`));`,
  `            (!a && _mbAiDoneRound !== l && ((_mbAiTimer -= e), _mbAiTimer <= 0 && ((_mbAiDoneRound = l), Math.random() < 0.7 && _mbAiScore++)),
              (O.textContent = \`🎓 \${t.playerName}: \${f} Pkt\${m ? \` (Gesperrt)\` : \`\`}\`),
              a
                ? (k.textContent = \`🎓 \${o}: \${p} Pkt\${h ? \` (Gesperrt)\` : \`\`}\`)
                : (k.textContent = \`🤖 KI-Kommilitone: \${_mbAiScore} Pkt\`),
              (A.textContent = \`⏱️ \${d.toFixed(1)}s\`));`
);

assertReplace(
  'Show KI-Kommilitone score on Math Blitz done screen',
  `              a ? \`Endstand: \${t.playerName} \${f} — \${o} \${p}\` : \`\${f} von 5 Aufgaben im Kopf geknackt!\``,
  `              a ? \`Endstand: \${t.playerName} \${f} — \${o} \${p}\` : \`\${f}/5 gelöst · 🤖 KI-Kommilitone: \${_mbAiScore}/5\``
);

assertReplace(
  'Update Math Blitz briefing 1P mode button label & allow [M] toggle',
  `          <span style="font-size:13.5px; font-weight:800; color:#6ee7b7;">🎓 Modus wählen ([TAB] zum Umschalten):</span>
          <div style="display:flex; gap:8px;">
            <button type="button" id="mb-mode-1p" class="btn \${a ? \`\` : \`btn-emerald\`}" style="padding:6px 12px; font-size:13px;">⏱️ 1P vs Prof. Strengs Uhr</button>`,
  `          <span style="font-size:13.5px; font-weight:800; color:#6ee7b7;">🎓 Modus wählen ([M] / [TAB] zum Umschalten):</span>
          <div style="display:flex; gap:8px;">
            <button type="button" id="mb-mode-1p" class="btn \${a ? \`\` : \`btn-emerald\`}" style="padding:6px 12px; font-size:13px;">🤖 1P vs. KI-Kommilitone</button>`
);

assertReplace(
  'Allow [M] to toggle Math Blitz 1P vs. 2P in briefing',
  `    (l = (e) => {
      e.key === \`Tab\` && (e.preventDefault(), (a = !a), F.safeTick(!0), d());
    }),`,
  `    (l = (e) => {
      (e.key === \`Tab\` || e.key === \`m\` || e.key === \`M\`) && (e.preventDefault(), (a = !a), F.safeTick(!0), d());
    }),`
);

// 5c. Bomberman (sa)
assertReplace(
  'Update Bomberman initial mode button text',
  `            🎮 Modus [M]: 1P Solo`,
  `            🤖 1P vs. KI-Wächter [M]`
);

assertReplace(
  'Update Bomberman K() mode labels',
  `    function K() {
      V.textContent =
        s === \`1p\`
          ? \`🎮 Modus [M]: 1P Solo\`
          : s === \`2p_coop\`
            ? \`🤝 Modus [M]: 2P Koop (Tobi & Mausi)\`
            : \`⚔️ Modus [M]: 2P Vs-Duell\`;
    }`,
  `    function K() {
      V.textContent =
        s === \`1p\`
          ? \`🤖 1P vs. KI-Wächter [M]\`
          : s === \`2p_coop\`
            ? \`👥 2P Koop (Tobi & Mausi) [M]\`
            : \`⚔️ 2P Vs-Duell [M]\`;
    }`
);

// 5d. Autoscooter (dn)
assertReplace(
  'Update Autoscooter header mode button label with [M]',
  `        <button id="as-mode-btn" class="btn btn-amber">👥 Live 2P: AN</button>`,
  `        <button id="as-mode-btn" class="btn btn-amber">👥 2P Live-Derby [M]</button>`
);

assertReplace(
  'Allow toggling Autoscooter 1P vs. KI-Poser / 2P Live-Derby anytime',
  `  ((D.onclick = () => {
    c === \`intro\` &&
      ((s = !s),
      (D.textContent = s ? \`👥 Live 2P (WASD + Pfeile): AN\` : \`🤖 1P (\${t === \`prollo\` ? \`Prollo\` : \`Mausi\`} vs. KI)\`),
      (D.className = s ? \`btn btn-amber\` : \`btn\`));
  }),
    (O.onclick = () => {
      if (c === \`intro\`) ((c = \`play\`), I(), (D.disabled = !0), (O.style.display = \`none\`));`,
  `  ((D.onclick = () => {
    (c === \`intro\` || c === \`play\`) &&
      ((s = !s),
      (D.textContent = s ? \`👥 2P Live-Derby [M]\` : \`🤖 1P vs. KI-Poser [M]\`),
      (D.className = s ? \`btn btn-amber\` : \`btn\`));
  }),
    (O.onclick = () => {
      if (c === \`intro\`) ((c = \`play\`), I(), (O.style.display = \`none\`));`
);

assertReplace(
  'Allow [M] shortcut anytime during Autoscooter intro/play',
  `          : _k === \`m\` && c === \`intro\`
            ? D.click()`,
  `          : _k === \`m\` && (c === \`intro\` || c === \`play\`)
            ? D.click()`
);

assertReplace(
  'Label Autoscooter P2 HUD cleanly when vs. KI-Poser',
  `        (A.textContent = \`🧢 Mausi: \${w[1].score} Pkt.\`),`,
  `        (A.textContent = s ? \`🧢 Mausi: \${w[1].score} Pkt.\` : \`🤖 KI-Poser: \${w[1].score} Pkt.\`),`
);

// ============================================================================
// 6. LOVE-FIGHTER STORY TITLES, LF2 VARIANT, v2.2 BUMP, PLAYWRIGHT HOOKS
// ============================================================================
assertReplace(
  'Story title: mcfit ring_showdown',
  `          title: \`🥋 Little Fighter 2.5D-Arena (McFit-Ring, 1P / 2P)\`,`,
  `          title: \`🥊 Schütze deinen Schatz vor dem Roidrage-Pumper!\`,`
);

assertReplace(
  'Story title: oktoberfest ring_showdown',
  `          title:
            t.mode === \`2p\` ? \`🤼 Showdown im Wiesn-Boxring (1P / 2P Gaudi-Duell)\` : \`🤼 Showdown im Wiesn-Boxring\`,`,
  `          title: \`🍺 Wiesn-Keilerei: Beschütze deinen Schatz vorm Festzelt-Stänkerer!\`,`
);

assertReplace(
  'Story title: mcfit dstroy_arena',
  `          title: \`💣 DSTROY (MS-DOS 1995 Retro-Arena, 1P / 2P)\`,`,
  `          title: \`💣 Spind-Chaos im McFit: Spreng den Weg zu deinem Schatz frei!\`,`
);

assertReplace(
  'Story title: festival airhockey_pong',
  `          title: \`🏒 Retro-Airhockey „DOS-Pong 1993“ (Festival-Chill-Zone)\`,`,
  `          title: \`💿 Bass-Scheiben-Duell am DJ-Pult der Isle of Summer!\`,`
);

assertReplace(
  'Story title: festival curve_fever',
  `          title: \`🌈 Curve Fever „Laser-Floor-Duell“ (1P vs. KI / 2P)\`,`,
  `          title: \`✨ Neon-Tanzflächen-Duell: Schneide den Rave-Posern den Weg ab!\`,`
);

assertReplace(
  'Story title: bleriot doodle_jump_rooftop',
  `          title: \`🪜 Balkon-Sprung-Sprint (Doodle Jump → Rooftop-Lounge!)\`,`,
  `          title: \`🪜 Balkon-Kletter-Sprint zum Rooftop-Date!\`,`
);

assertReplace(
  'Story title: christiane pipe_dream',
  `          title: \`🔧 Christianes Espresso-Rohrpost (Loopz / Pipe Dream)\`,`,
  `          title: \`☕ Rette Christianes Espresso-Leitung vorm Sonntags-Kaffee!\`,`
);

assertReplace(
  'Story title: monika pipe_dream',
  `          title: \`🫖 Monikas Tee- & Tupper-Rohrpost (Loopz / Pipe Dream)\`,`,
  `          title: \`🫖 Monikas Tupper- & Tee-Rohrpost: Kein Tropfen daneben!\`,`
);

assertReplace(
  'Story title: mediamarkt cyber_pinball',
  `          title: \`🕹️ Gamer-Chris’ 8-Bit-Highscore-Flipper knacken\`,`,
  `          title: \`🕹️ MediaMarkt-Rabatt-Flipper: Knack Gamer-Chris’ Rekord!\`,`
);

assertReplace(
  'Story title: festival cyber_pinball',
  `          title: \`🕹️ Melodic-Techno Drop-Flipper im Gleis 44\`,`,
  `          title: \`🔊 Gleis-44-Backstage-Flipper: Hol dir den VIP-Pass!\`,`
);

assertReplace(
  'Story title: oktoberfest cyber_pinball',
  `          title: \`🕹️ Retro-Festzelt-Flipper in der Wiesn-Spielhalle\`,`,
  `          title: \`🥨 Wiesn-Lebkuchenherz-Flipper: Schieß das Herz für deinen Schatz!\`,`
);

assertReplace(
  'Story title: hafenpub worms',
  `          title: \`💥 LOVE WORMS – Artillerie am Hafenbecken\`,`,
  `          title: \`💥 Kaimauer-Krach: Verteidige dein Revier mit der Bazooka!\`,`
);

assertReplace(
  'Story title: mcfit worms',
  `          title: \`💥 LOVE WORMS – Artillerie im Park\`,`,
  `          title: \`💥 Park-Krach am McFit: Bazooka-Duell um deinen Schatz!\`,`
);

assertReplace(
  'Pass variant to launchLittleFighterArena inside Mf() ring_showdown (without shadowing building e)',
  `    case \`ring_showdown\`: {
      let e = pu($),
        t = !(!n.twoPlayer || $.mode !== \`2p\` || e.isAI);
      Bd = launchLittleFighterArena(
        o,
        { p1Name: r.name, p2Name: e.name, p1Portrait: r.portrait, p2Portrait: e.portrait, twoPlayer: t },`,
  `    case \`ring_showdown\`: {
      let _lfVariant = e?.id === \`oktoberfest\` ? \`oktoberfest\` : \`mcfit\`,
        _lfPartner = pu($),
        t = !(!n.twoPlayer || $.mode !== \`2p\` || _lfPartner.isAI);
      Bd = launchLittleFighterArena(
        o,
        { p1Name: r.name, p2Name: _lfPartner.name, p1Portrait: r.portrait, p2Portrait: _lfPartner.portrait, twoPlayer: t, variant: _lfVariant },`
);

replaceAllSafe('Bump version strings v2.1 -> v2.2', 'v2.1', 'v2.2');
replaceAllSafe('Bump Version 2.1 -> Version 2.2', 'Version 2.1', 'Version 2.2');

assertReplace(
  'Update Mf() ring_showdown callback reference from shadowed e to _lfPartner',
  `          if (t && n.p2Won && $ && !e.isAI) {
            let t = hu($, e, 190);
            r = \`\${r}\\n🥊 2P-Konter-Sieg für \${e.name}: +\${t} ❤️!\`;
          }`,
  `          if (t && n.p2Won && $ && !_lfPartner.isAI) {
            let t = hu($, _lfPartner, 190);
            r = \`\${r}\\n🥊 2P-Konter-Sieg für \${_lfPartner.name}: +\${t} ❤️!\`;
          }`
);

assertReplace(
  'Add V2.2 Playwright test hooks on window.__PLF_API__',
  `  launchWormsUnarmedTest: () => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    let p0 = { ...$.players[0], weapons: ['faust'] };
    let p1 = { ...$.players[1], weapons: ['faust'] };
    Bd = Al(card, 'prollo', p0, p1, true, (res) => { window.__PLF_LAST_WORMS__ = res; af(); });
    return true;
  },
};`,
  `  launchWormsUnarmedTest: () => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    let p0 = { ...$.players[0], weapons: ['faust'] };
    let p1 = { ...$.players[1], weapons: ['faust'] };
    Bd = Al(card, 'prollo', p0, p1, true, (res) => { window.__PLF_LAST_WORMS__ = res; af(); });
    return true;
  },
  launchPoolTest: (scenario = 'hafen_kneipe') => {
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = Zs(card, { scenario, mode: '1p', activePlayerId: $ ? fu($).id : 'prollo', difficulty: 1 }, (res) => { window.__PLF_LAST_POOL__ = res; af(); });
    return true;
  },
  launchCouplesTest: () => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card'; el.appendChild(card);
    Bd = Gn(card, $, (res) => { window.__PLF_LAST_COUPLES__ = res; af(); });
    return true;
  },
  launchMoorhuhnTest: () => {
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = Rr(card, $ ? fu($).id : 'prollo', (res) => { window.__PLF_LAST_MOORHUHN__ = res; af(); });
    return true;
  },
  launchMathBlitzTest: () => {
    let pl = $ ? fu($) : { id: 'prollo', name: 'Prollo' };
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = Qc(card, { playerName: pl.name, playerId: pl.id, partnerName: 'Mausi', twoPlayer: false, difficulty: 1 }, (res) => { window.__PLF_LAST_MATH__ = res; af(); });
    return true;
  },
  launchAutoscooterTest: () => {
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = dn(card, $ ? fu($).id : 'prollo', (res) => { window.__PLF_LAST_SCOOTER__ = res; af(); });
    return true;
  },
};`
);

fs.writeFileSync(OUT_PATH, code, 'utf8');
console.log(`\nDone! Applied ${applied} V2-M5 polish patches (${skipped} skipped) to ${OUT_PATH}`);
