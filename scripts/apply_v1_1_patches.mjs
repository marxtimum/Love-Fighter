import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ORIG_PATH = path.join(ROOT, 'src/legacyGame.orig.js');
const OUT_PATH = path.join(ROOT, 'src/legacyGame.js');

let code = fs.readFileSync(ORIG_PATH, 'utf8').replace(/\r\n/g, '\n');
let applied = 0;

function assertReplace(label, search, replacement) {
  const idx = code.indexOf(search);
  if (idx < 0) {
    throw new Error(`PATCH FAILED [${label}]: Anchor not found!\n--- SEARCH ---\n${search.slice(0, 260)}`);
  }
  if (code.indexOf(search, idx + search.length) >= 0) {
    console.warn(`PATCH WARNING [${label}]: Multiple matches found; replacing first occurrence.`);
  }
  code = code.slice(0, idx) + replacement + code.slice(idx + search.length);
  applied++;
  console.log(`✓ [${applied}] ${label}`);
}

// 1. Imports at top of legacyGame.js
assertReplace(
  'Add v1.1 feature imports',
  `import { LEGACY_IMAGES } from './assets/legacyImages.js';`,
  `import { LEGACY_IMAGES } from './assets/legacyImages.js';
import { mergeWeaponsCatalog, getShopWeapons, FULL_WEAPON_ORDER, tierBadgeHtml } from './features/weaponsCatalog.js';
import { GANG_CATALOG, ensureGangRoster, hireGangMember, equipGangMemberWeapon, trainGangMember, getActiveSquad, getGangCombatBonus, getLocationRecruits, getGangPortrait, RECRUIT_LOCATIONS } from './features/gangCatalog.js';
import { rollEnemyLoadout, computeHitAndSpread, resolveJackpotLoot, FACTION_META } from './features/enemyArsenal.js';
import { drawTopDownWeapon, drawGangAccessory } from './features/weaponSpriteRenderer.js';
import { launchGangCombat } from './features/gangCombat.js';
import { createWeaponShots, renderCockpitGangStrip, renderGangCrewTabHtml, bindGangCrewTabEvents, drawBeachWeaponShopGround, drawBeachWeaponShopBuilding } from './features/combatUpgrades.js';
import { pickPoliceQuestion } from './features/policeQuestions.js';
import { launchLittleFighterArena } from './features/littleFighterArena.js';
import { launchDstroyArena } from './features/dstroyArena.js';
import { launchDoodleJumpRooftop } from './features/doodleJumpRooftop.js';
import { launchAirhockeyPong } from './features/airhockeyPong.js';
import { launchCurveFever } from './features/curveFever.js';
import { launchCarHijackMini } from './features/carHijackMini.js';
import { initGamepadSupport } from './features/gamepadController.js';
import { launchHelmutFinale } from './features/helmutFinale.js';
import { launchWernerFinale } from './features/wernerFinale.js';
import { getGameBindings, normalizeKey, formatKeyLabel, openKeybindingsModal, isRebindingOpen } from './features/keybindings.js';
import { launchLoveWorms } from './features/loveWorms.js';
import { launchPipeDream } from './features/pipeDream.js';
import { launchRetroPinball } from './features/retroPinball.js';`
);

// 2. Expand weapon catalog (de, fe, j) to 24 weapons right after fe definition
assertReplace(
  'Merge 24-weapon catalog into de, fe, j',
  `    \`sturmgewehr\`,
    \`gewehr\`,
  ],`,
  `    \`sturmgewehr\`,
    \`gewehr\`,
  ],
  _plfWeaponsInit = (() => {
    const order = mergeWeaponsCatalog(de, j);
    fe.splice(0, fe.length, ...order);
    return true;
  })(),`
);

// 3. Add strand_waffen building at (27, 20) in Praia do Barranco
assertReplace(
  'Add strand_waffen to building list ee',
  `      introProllo: \`„Bussi links, Bussi rechts – Richtmikrofon auf die VIP-Loge oder Carinas Crazy-Frog-Rettung!“\`,
      introMausi: \`„Setz dich an den Marmortisch, Liebling – halb Schwabing plaudert heute Geheimnisse aus!“\`,
    },
  ],`,
  `      introProllo: \`„Bussi links, Bussi rechts – Richtmikrofon auf die VIP-Loge oder Carinas Crazy-Frog-Rettung!“\`,
      introMausi: \`„Setz dich an den Marmortisch, Liebling – halb Schwabing plaudert heute Geheimnisse aus!“\`,
    },
    {
      id: \`strand_waffen\`,
      name: \`Strand-Arsenal „Barranco Boom“\`,
      shortLabel: \`Strand-Waffen\`,
      emoji: \`🏝️🔫\`,
      district: \`Praia do Barranco (Portugal)\`,
      archRegion: \`tropics\`,
      tileX: 27,
      tileY: 20,
      roofColor: \`#b91c1c\`,
      accentColor: \`#fde047\`,
      npcName: \`Waffen-Viktor (Strand-Filiale)\`,
      npcPortrait: \`viktor\`,
      bribeCost: 0,
      bribable: !1,
      introProllo: \`„Sonnenmilch drauf, Minigun raus – hier am Strand gibt’s die ganz schweren Kaliber!“\`,
      introMausi: \`„Willkommen im Strand-Arsenal von Praia do Barranco! Katana, Railgun oder RPG – was darf’s sein?“\`,
    },
  ],`
);

// Add strand_waffen to pd set & sand check & drawing switches
assertReplace(
  'Add strand_waffen to open-lot set pd',
  `    \`schmuggel_bucht\`,
    \`ayahuasca\`,
  ]);`,
  `    \`schmuggel_bucht\`,
    \`ayahuasca\`,
    \`strand_waffen\`,
  ]);`
);

assertReplace(
  'Add strand_waffen to sand ground check',
  `c = t.id === \`spielplatz_sued\` || t.id === \`ayahuasca\` || t.id === \`schmuggel_bucht\`,`,
  `c = t.id === \`spielplatz_sued\` || t.id === \`ayahuasca\` || t.id === \`schmuggel_bucht\` || t.id === \`strand_waffen\`,`
);

assertReplace(
  'Draw strand_waffen ground',
  `        case \`spielplatz_sued\`:
          ((e.fillStyle = \`#f4dc9c\`),`,
  `        case \`strand_waffen\`:
          drawBeachWeaponShopGround(e, n, r, Z, Q);
          break;
        case \`spielplatz_sued\`:
          ((e.fillStyle = \`#f4dc9c\`),`
);

assertReplace(
  'Draw strand_waffen building facade',
  `        case \`spielplatz_sued\`:
          e.strokeStyle = Z;`,
  `        case \`strand_waffen\`:
          drawBeachWeaponShopBuilding(e, n, r, Z, Q);
          break;
        case \`spielplatz_sued\`:
          e.strokeStyle = Z;`
);

// 4. Upgrade Tt character renderer for gangProfile colors/accessories & visible weaponId
assertReplace(
  'Apply gangProfile colors in Tt',
  `    S =
      i === \`prollo\` || i === \`poser\`
        ? \`#1e293b\``,
  `    _gp = l?.gangProfile?.spriteStyle,
    S = _gp?.pants
      ? _gp.pants
      : i === \`prollo\` || i === \`poser\`
        ? \`#1e293b\``
);

assertReplace(
  'Apply gangProfile shirt & skin in Tt',
  `  let w = i === \`poser\` ? \`#d99559\` : i === \`prollo\` ? \`#eab676\` : \`#f5cba7\`,
    T = l?.shirtColor,`,
  `  let w = _gp?.skin ? _gp.skin : i === \`poser\` ? \`#d99559\` : i === \`prollo\` ? \`#eab676\` : \`#f5cba7\`,
    T = _gp?.shirt ?? l?.shirtColor,`
);

assertReplace(
  'Draw gang accessory and visible weapon in Tt before restore',
  `  e.restore();
}
function Et(e, t, n, r, i, a, o = 0, s = 1) {`,
  `  if (_gp?.accessory) drawGangAccessory(e, _gp.accessory, s);
  if (l?.weaponId) drawTopDownWeapon(e, 10, 6.5, l.weaponId, s);
  e.restore();
}
function Et(e, t, n, r, i, a, o = 0, s = 1) {`
);

// 5. Upgrade Wl(e) combat bonus to include all 20 gang members
assertReplace(
  'Upgrade Wl combat bonus with full gang catalog',
  `function Wl(e) {
  let t = 0;
  return (
    e.gangMembers.includes(\`kneipenschlaeger\`) && (t += 20),
    e.gangMembers.includes(\`tuersteher\`) && (t += 30),
    e.gangMembers.includes(\`fluchtfahrer\`) && (t += 15),
    e.gangMembers.includes(\`danny_chris\`) && (t += 15),
    e.gangMembers.includes(\`patrick\`) && (t += 22),
    e.gangMembers.includes(\`soso\`) && (t += 12),
    t
  );
}`,
  `function Wl(e) {
  return getGangCombatBonus(e);
}`
);

// 6. Upgrade playgroundKidnap helper visual to use real gang member + sprite + name
assertReplace(
  'Show real gang member in playgroundKidnap',
  `  let i = t.gangMembers.length > 0,
    a = i ? t.gangMembers[0] : \`\`,`,
  `  let _pgSquad = (ensureGangRoster(t), getActiveSquad(t, 1)),
    _pgHelper = _pgSquad[0] ?? null,
    i = !!_pgHelper || t.gangMembers.length > 0,
    a = _pgHelper ? _pgHelper.shortName : i ? (GANG_CATALOG[t.gangMembers[0]]?.shortName ?? t.gangMembers[0]) : \`\`,`
);

assertReplace(
  'Render real gang member sprite in playgroundKidnap canvas',
  `        (Tt(g, 614, 68, 0.15, \`civilian\`, e / 280, !1, e, 1),`,
  `        (Tt(g, 614, 68, 0.15, \`civilian\`, e / 280, !1, e, 1, _pgHelper ? { gangProfile: _pgHelper, weaponId: _pgHelper.weaponId } : void 0),`
);

// 7. Upgrade tactical_shootout to support all 24 weapons, random enemy weapons, visible auto-firing gang
assertReplace(
  'Upgrade tactical_shootout with 24 weapons, enemy rolls & auto-firing gang',
  `    } else if (l === \`tactical_shootout\`) {
      y.innerHTML = \`Ziele per <strong>WASD / Pfeiltasten + LEERTASTE</strong>, drücke <strong>[1–3]</strong> zum Schnellschuss oder <strong>KLICKE</strong> mit der Maus!\`;
      let e = n.gangMembers.length * 15,
        t = 100 + e,
        r = t,
        i = 24 + s.combatPower * 0.68,
        o = 0,
        c = 380,
        l = 200,
        u = new Set(),
        m = [
          { x: 90 + Math.random() * 90, w: 120 },
          { x: 310 + Math.random() * 80, w: 130 },
          { x: 530 + Math.random() * 80, w: 115 },
        ],
        _ = [],
        b = 0.18,
        x = performance.now(),
        C = () => {
          if (_.length >= 3) return;
          let e = [\`👮\`, \`👵\`, \`🕶️\`, \`💪\`],
            t = Math.round(72 + (100 - a) * 0.5);
          _.push({
            x: 105 + Math.random() * 550,
            y: 105 + Math.random() * 185,
            vx: (Math.random() < 0.5 ? -1 : 1) * (32 + Math.random() * 48),
            hp: t,
            maxHp: t,
            attackTimer: 1.9 + Math.random() * 0.65,
            emoji: e[Math.floor(Math.random() * e.length)],
          });
        },
        w = (e, n) => {
          if (!f) {
            F.shot();
            for (let t of _)
              if (Math.hypot(t.x - e, t.y - n) <= 42) {
                ((t.hp -= i), t.hp <= 0 && (o++, F.cashRegister()));
                break;
              }
            ((_ = _.filter((e) => e.hp > 0)), o >= 6 && S(!0, t / r));
          }
        },`,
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
        _tsPopups = [];
      y.innerHTML = \`Ziele per <strong>WASD / Pfeiltasten + LEERTASTE</strong>, <strong>[1–3]</strong> Schnellschuss oder <strong>KLICK</strong>! Deine <strong>\${_tsSquad.length} Gangmitglieder</strong> feuern automatisch mit!\`;
      let e = n.gangMembers.length * 15,
        t = 100 + e,
        r = t,
        i = 24 + s.combatPower * 0.68,
        o = 0,
        c = 380,
        l = 200,
        u = new Set(),
        m = [
          { x: 90 + Math.random() * 90, w: 120 },
          { x: 310 + Math.random() * 80, w: 130 },
          { x: 530 + Math.random() * 80, w: 115 },
        ],
        _ = [],
        b = 0.18,
        x = performance.now(),
        C = () => {
          if (_.length >= 3) return;
          let load = rollEnemyLoadout(Math.random() < 0.2 ? 'oma' : 'rival_gang', 2, de),
            hp = Math.round(72 + (100 - a) * 0.5 + (load.isJackpot ? 28 : 0));
          _.push({
            x: 105 + Math.random() * 550,
            y: 100 + Math.random() * 170,
            vx: (Math.random() < 0.5 ? -1 : 1) * (32 + Math.random() * 48),
            hp,
            maxHp: hp,
            attackTimer: 1.9 + Math.random() * 0.65,
            emoji: load.emoji,
            weaponId: load.weaponId,
            label: load.label,
            isJackpot: load.isJackpot,
            bonusCash: load.bonusCash,
            hirn: load.hirn,
          });
        },
        _tsDamageEnemy = (en, dmg, color) => {
          en.hp -= dmg;
          _tsPopups.push({ x: en.x, y: en.y - 24, text: \`-\${Math.round(dmg)}\`, color, life: 0.7 });
          if (en.hp <= 0) {
            o++;
            F.cashRegister();
            if (en.isJackpot) _tsJackpots.push(en);
          }
        },
        w = (e, n) => {
          if (!f) {
            F.shot();
            _tsTracers.push({ sx: 380, sy: 342, tx: e, ty: n, color: s.fireStyle === 'railgun' ? '#22d3ee' : s.fireStyle === 'flamethrower' ? '#f97316' : '#fde047', life: 0.16 });
            let hitRadius = s.aoeRadius >= 1 ? 92 : s.fireStyle === 'pump_shotgun' || s.fireStyle === 'double_shotgun' ? 62 : 46;
            let isMulti = s.aoeRadius >= 1 || s.fireStyle === 'railgun';
            let isCrit = s.fireStyle === 'katana' || s.fireStyle === 'railgun' || s.fireStyle === 'sniper';
            for (let t of _) {
              if (Math.hypot(t.x - e, t.y - n) <= hitRadius) {
                _tsDamageEnemy(t, i * (isCrit ? 1.25 : 1), isCrit ? '#fde047' : '#ef4444');
                if (!isMulti) break;
              }
            }
            if (((_ = _.filter((e) => e.hp > 0)), o >= 6)) {
              let loot = resolveJackpotLoot(_tsJackpots, n, de);
              if (loot.bonusCash > 0) mu(n, loot.bonusCash, 1.9);
              S(!0, t / r);
            }
          }
        },`
);

assertReplace(
  'Update & render auto-firing gang and tracers in tactical_shootout',
  `          v.textContent = \`Ausgeschaltet: \${o}/6 · Schild/HP: \${t}\`;
        }
        ((g.fillStyle = \`#111827\`),`,
  `          for (let gm of _tsSquad) {
            gm.muzzle > 0 && (gm.muzzle -= r);
            gm.cd -= r;
            if (gm.cd <= 0 && _.length > 0) {
              let gw = de[gm.weaponId] || de.faust;
              let tgt = _[Math.floor(Math.random() * _.length)];
              let hc = computeHitAndSpread(gm.hirn, gw, 3, false).hitChance;
              gm.cd = Math.max(0.45, (gw.cooldown || 0.35) * 3.1);
              gm.muzzle = 0.16;
              _tsTracers.push({ sx: gm.x, sy: gm.y - 12, tx: tgt.x + (Math.random() - 0.5) * 20, ty: tgt.y, color: '#38bdf8', life: 0.18 });
              if (Math.random() * 100 <= hc) {
                _tsDamageEnemy(tgt, Math.max(10, (gw.combatPower || 18) * 0.42), '#38bdf8');
              } else {
                _tsPopups.push({ x: tgt.x, y: tgt.y - 26, text: 'DANEBEN', color: '#94a3b8', life: 0.6 });
              }
              _ = _.filter((e) => e.hp > 0);
              if (o >= 6) {
                let loot = resolveJackpotLoot(_tsJackpots, n, de);
                if (loot.bonusCash > 0) mu(n, loot.bonusCash, 1.9);
                S(!0, t / r);
              }
            }
          }
          _tsTracers.forEach((tr) => (tr.life -= r));
          _tsTracers = _tsTracers.filter((tr) => tr.life > 0);
          _tsPopups.forEach((pp) => { pp.life -= r; pp.y -= 26 * r; });
          _tsPopups = _tsPopups.filter((pp) => pp.life > 0);
          v.textContent = \`Ausgeschaltet: \${o}/6 · Schild/HP: \${t} · Crew: \${_tsSquad.length}\`;
        }
        ((g.fillStyle = \`#111827\`),`
);

assertReplace(
  'Draw gang members, tracers & weapon labels in tactical_shootout',
  `          (g.strokeStyle = \`#ef4444\`),
          (g.lineWidth = 2),
          g.beginPath(),
          g.arc(c, l, 16, 0, Math.PI * 2),`,
  `          _tsTracers.forEach((tr) => {
            g.save();
            g.strokeStyle = tr.color;
            g.lineWidth = 3;
            g.globalAlpha = Math.max(0, tr.life * 5);
            g.beginPath();
            g.moveTo(tr.sx, tr.sy);
            g.lineTo(tr.tx, tr.ty);
            g.stroke();
            g.restore();
          }),
          _.forEach((en) => {
            let ew = de[en.weaponId];
            g.fillStyle = en.isJackpot ? '#fde047' : '#cbd5e1';
            g.font = 'bold 10px "Space Grotesk", sans-serif';
            g.textAlign = 'center';
            g.fillText(en.isJackpot ? en.label : \`\${ew?.emoji || '🔫'} \${ew?.shortName || ''}\`, en.x, en.y + 54);
          }),
          _tsSquad.forEach((gm) => {
            Tt(g, gm.x, gm.y, -Math.PI / 2, 'civilian', x / 280, gm.muzzle > 0, x, 0.92, { gangProfile: gm.profile, weaponId: gm.weaponId, lod: 1.6 });
            g.fillStyle = '#a7f3d0';
            g.font = 'bold 9.5px "Space Grotesk", sans-serif';
            g.textAlign = 'center';
            g.fillText(gm.profile.shortName, gm.x, gm.y + 22);
          }),
          Tt(g, 380, 344, -Math.PI / 2, n.id === 'prollo' ? 'prollo' : 'mausi', x / 300, !1, x, 0.98, { weaponId: n.equippedWeapon, lod: 1.6 }),
          _tsPopups.forEach((pp) => {
            g.fillStyle = pp.color;
            g.font = 'bold 13px "Space Grotesk", sans-serif';
            g.textAlign = 'center';
            g.fillText(pp.text, pp.x, pp.y);
          }),
          (g.strokeStyle = \`#ef4444\`),
          (g.lineWidth = 2),
          g.beginPath(),
          g.arc(c, l, 16, 0, Math.PI * 2),`
);

// 8. Upgrade launchPoliceFight (Di): random enemy weapons, 4 visible auto-firing gang members, 24 weapons, jackpot loot
assertReplace(
  'Upgrade Di enemy spawn, companions, and weapon shooting',
  `      D = Array.from({ length: d }, (e, t) => {
        let r = 48 + n * 26,
          i = n >= 4 ? \`SEK\` : n >= 2 ? \`Streife\` : \`Wachtmeister\`;
        return {
          x: 130 + (t * 500) / Math.max(1, d - 1 || 1),
          y: 112 + (t % 2) * 34,
          vx: (t % 2 == 0 ? 1 : -1) * (58 + n * 14),
          hp: r,
          maxHp: r,
          shootTimer: 0.7 + t * 0.35,
          paintSlow: 0,
          label: s ? s.enemyLabel : i,
        };
      });
    d === 1 && (D[0].x = 380);
    let O = h.map((e) => ({ ...e })),
      k = [],
      A = new Set(),
      M = Math.min(2, t.gangMembers.length + +(c >= 20));
    function N() {
      if (r || C > 0 || !D.some((e) => e.hp > 0)) return;
      let e = -Math.PI / 2,
        t = b;
      ((w = 0.09), F.shot());
      let n = u.fireStyle;
      if (n === \`melee\`) {
        C = 0.35;
        let e = u.id === \`schlagring\` ? 28 : 18;
        k.push({
          x: t,
          y: 350,
          vx: 0,
          vy: -340,
          curveX: 0,
          dmg: e,
          fromPlayer: !0,
          color: \`#fbbf24\`,
          maxRange: 290,
          traveled: 0,
        });
      } else if (n === \`paint\`)
        ((C = 0.24),
          k.push({
            x: t,
            y: 350,
            vx: 0,
            vy: -430,
            curveX: 0,
            dmg: 22,
            fromPlayer: !0,
            color: \`#a3e635\`,
            isPaint: !0,
            traveled: 0,
          }));
      else if (n === \`bent\`) {
        C = 0.48;
        for (let n of [-0.08, 0, 0.08]) {
          let r = e + n;
          k.push({
            x: t,
            y: 350,
            vx: Math.cos(r) * 390,
            vy: Math.sin(r) * 390,
            curveX: 235,
            dmg: 20,
            fromPlayer: !0,
            color: \`#f97316\`,
            traveled: 0,
          });
        }
      } else if (n === \`pistol\`)
        ((C = 0.28),
          k.push({ x: t, y: 350, vx: 0, vy: -540, curveX: 0, dmg: 34, fromPlayer: !0, color: \`#fde047\`, traveled: 0 }));
      else if (n === \`pump_shotgun\` || n === \`double_shotgun\`) {
        let r = n === \`double_shotgun\` ? 7 : 5;
        C = n === \`double_shotgun\` ? 0.56 : 0.48;
        for (let n = 0; n < r; n++) {
          let i = (n - (r - 1) / 2) * 0.085;
          k.push({
            x: t,
            y: 350,
            vx: Math.cos(e + i) * 480,
            vy: Math.sin(e + i) * 480,
            curveX: 0,
            dmg: 19,
            fromPlayer: !0,
            color: \`#fb923c\`,
            traveled: 0,
          });
        }
      } else if (n === \`assault\`) {
        C = 0.15;
        let n = (Math.random() - 0.5) * 0.06;
        k.push({
          x: t,
          y: 350,
          vx: Math.cos(e + n) * 600,
          vy: Math.sin(e + n) * 600,
          curveX: 0,
          dmg: 29,
          fromPlayer: !0,
          color: \`#38bdf8\`,
          traveled: 0,
        });
      } else
        ((C = 0.52),
          k.push({ x: t, y: 350, vx: 0, vy: -820, curveX: 0, dmg: 78, fromPlayer: !0, color: \`#f43f5e\`, traveled: 0 }));
    }`,
  `      _diFaction = s?.faction || (s ? 'shopkeeper' : 'police'),
      D = Array.from({ length: d }, (e, idx) => {
        let load = rollEnemyLoadout(_diFaction, n, de),
          r = 48 + n * 26 + (load.isJackpot ? 30 : 0);
        return {
          x: 130 + (idx * 500) / Math.max(1, d - 1 || 1),
          y: 112 + (idx % 2) * 34,
          vx: (idx % 2 == 0 ? 1 : -1) * (58 + n * 14),
          hp: r,
          maxHp: r,
          shootTimer: 0.7 + idx * 0.35,
          paintSlow: 0,
          label: load.isJackpot ? load.label : s ? \`\${s.enemyLabel} (\${de[load.weaponId]?.shortName || ''})\` : \`\${load.name} (\${de[load.weaponId]?.shortName || ''})\`,
          weaponId: load.weaponId,
          kind: load.kind,
          hirn: load.hirn,
          isJackpot: load.isJackpot,
          bonusCash: load.bonusCash,
        };
      });
    d === 1 && (D[0].x = 380);
    ensureGangRoster(t);
    let _diSquad = getActiveSquad(t, 4).map((gm, idx) => ({
        profile: gm,
        offsetX: [-52, 52, -98, 98][idx] ?? (idx % 2 === 0 ? -64 : 64),
        weaponId: gm.weaponId || gm.startWeapon || 'faust',
        hirn: gm.hirn || 50,
        cd: 0.65 + idx * 0.22,
        muzzle: 0,
      })),
      O = h.map((e) => ({ ...e })),
      k = [],
      A = new Set(),
      M = _diSquad.length;
    function N() {
      if (r || C > 0 || !D.some((e) => e.hp > 0)) return;
      ((w = 0.09), F.shot());
      let res = createWeaponShots({ weapon: u, x: b, y: 350, baseAngle: -Math.PI / 2, fromPlayer: !0, attackerHirn: t.stats.hirn });
      C = res.cooldown;
      k.push(...res.shots);
    }`
);

assertReplace(
  'Return jackpot loot on win in Di',
  `    function R(e) {
      r || ((r = !0), e ? F.loveFanfare() : F.bump(), setTimeout(() => o({ wonFight: e }), 650));
    }`,
  `    function R(e) {
      if (r) return;
      r = !0;
      let loot = e ? resolveJackpotLoot(D.filter((en) => en.isJackpot && en.hp <= 0), t, de) : { bonusCash: 0, lootedWeapons: [] };
      e ? F.loveFanfare() : F.bump();
      setTimeout(() => o({ wonFight: e, bonusCash: loot.bonusCash, lootedWeapons: loot.lootedWeapons }), 650);
    }`
);

assertReplace(
  'Update enemy random weapons & auto-firing companions in Di',
  `          ) {
            e.shootTimer = Math.max(0.55, 1.45 - n * 0.16) + Math.random() * 0.4;
            let t = Math.atan2(368 - e.y, b - e.x);
            k.push({
              x: e.x,
              y: e.y + 16,
              vx: Math.cos(t) * (270 + n * 32),
              vy: Math.sin(t) * (270 + n * 32),
              curveX: 0,
              dmg: 12 + n * 3,
              fromPlayer: !1,
              color: s ? \`#fb923c\` : \`#ef4444\`,
              traveled: 0,
            });
          }
        }`,
  `          ) {
            let ew = de[e.weaponId] || de.pistole;
            e.shootTimer = Math.max(0.65, 1.55 - n * 0.14) + Math.random() * 0.45;
            let ang = Math.atan2(368 - e.y, b - e.x);
            let eres = createWeaponShots({ weapon: ew, x: e.x, y: e.y + 16, baseAngle: ang, fromPlayer: !1, attackerHirn: e.hirn || 40 });
            eres.shots.forEach((sh) => { sh.dmg = Math.max(7, Math.min(22, Math.round(sh.dmg * 0.35))); sh.vx *= 0.62; sh.vy *= 0.62; sh.color = e.isJackpot ? '#f59e0b' : s ? '#fb923c' : '#ef4444'; });
            k.push(...eres.shots);
          }
        }
        for (let gm of _diSquad) {
          gm.muzzle > 0 && (gm.muzzle -= o);
          gm.cd -= o;
          let aliveE = D.filter((en) => en.hp > 0);
          if (gm.cd <= 0 && aliveE.length > 0) {
            let gx = Math.max(34, Math.min(726, b + gm.offsetX));
            let tgt = aliveE[Math.floor(Math.random() * aliveE.length)];
            let gw = de[gm.weaponId] || de.faust;
            let ang = Math.atan2(tgt.y - 368, tgt.x - gx);
            let gres = createWeaponShots({ weapon: gw, x: gx, y: 364, baseAngle: ang, fromPlayer: !0, attackerHirn: gm.hirn });
            gm.cd = Math.max(0.55, (gw.cooldown || 0.32) * 3.1);
            gm.muzzle = 0.16;
            gres.shots.forEach((sh) => { sh.dmg = Math.max(8, Math.round(sh.dmg * 0.55)); });
            k.push(...gres.shots);
          }
        }`
);

assertReplace(
  'Support AoE & pierce in Di projectile hits',
  `                for (let t of D)
                  if (t.hp > 0 && Math.hypot(e.x - t.x, e.y - t.y) < 25) {
                    ((t.hp -= e.dmg),
                      e.isPaint && (t.paintSlow = 3.5),
                      (e.dmg = 0),
                      F.tone(520, 0.05, \`triangle\`, 0.08));
                    break;
                  }`,
  `                for (let t of D)
                  if (t.hp > 0 && Math.hypot(e.x - t.x, e.y - t.y) < (e.isAoe ? 56 : 26)) {
                    ((t.hp -= e.dmg),
                      (e.isPaint || e.isStun) && (t.paintSlow = 3.5),
                      e.isPierce || e.isAoe || (e.dmg = 0),
                      F.tone(520, 0.05, \`triangle\`, 0.08));
                    if (!e.isPierce && !e.isAoe) break;
                  }`
);

assertReplace(
  'Render real enemy sprites & weapons in Di',
  `(Tt(m, t.x, t.y, r, s ? \`guard\` : \`police\`, e / 115 + n * 1.4, !0, e, 1.08),`,
  `(Tt(m, t.x, t.y, r, t.kind || (s ? \`guard\` : \`police\`), e / 115 + n * 1.4, !0, e, t.isJackpot ? 1.2 : 1.08, { weaponId: t.weaponId, lod: 1.7 }),`
);

assertReplace(
  'Render real gang members with weapons and auto-fire muzzle flashes in Di',
  `      for (let t = 0; t < M; t++) {
        let n = Math.max(36, Math.min(724, b + (t === 0 ? -36 : 36)));
        Tt(m, n, 382, T, \`civilian\`, E + t * 1.2, c, e, 0.94);
      }
      if ((Tt(m, b, 368, T, t.id === \`prollo\` ? \`prollo\` : \`mausi\`, E, c, e, 1.14), w > 0)) {`,
  `      for (let idx = 0; idx < _diSquad.length; idx++) {
        let gm = _diSquad[idx];
        let gx = Math.max(34, Math.min(726, b + gm.offsetX));
        Tt(m, gx, 384, T, \`civilian\`, E + idx * 1.2, c, e, 0.96, { gangProfile: gm.profile, weaponId: gm.weaponId, lod: 1.7 });
        m.fillStyle = '#fde047';
        m.font = 'bold 10px "Space Grotesk", sans-serif';
        let _lblW = Math.max(36, m.measureText(gm.profile.shortName).width + 10);
        m.fillStyle = 'rgba(15, 23, 42, 0.9)';
        m.beginPath();
        m.roundRect(gx - _lblW / 2, 401, _lblW, 14, 4);
        m.fill();
        m.fillStyle = '#fde047';
        m.textAlign = 'center';
        m.fillText(gm.profile.shortName, gx, 411.5);
        if (gm.muzzle > 0) {
          m.fillStyle = '#fef08a';
          m.beginPath();
          m.arc(gx, 360, 6, 0, Math.PI * 2);
          m.fill();
        }
      }
      if ((Tt(m, b, 368, T, t.id === \`prollo\` ? \`prollo\` : \`mausi\`, E, c, e, 1.14, { weaponId: t.equippedWeapon, lod: 1.7 }), w > 0)) {`
);

// 9. Replace legacy Love Worms Al() with dedicated v1.4 Love Worms 2.5 module
assertReplace(
  'Delegate Love Worms Al() to launchLoveWorms() (1280x600, jumping, melee fists, sky weapon drops, custom keys)',
  `function Al(e, t, n, r, i, a) {
  let o = null,
    s = We(
      e,
      {
        title: \`💥 LOVE WORMS 2.0 – 6 Multi-Level-Welten & Fallschirm-Boni!\`,
        subtitle: \`Zerstörbare Brücken, Gerüste & Felsen · Schritt-Limit · Abschießbare Bonus-Kisten!\`,
        icon: \`🎯\`,
        goal: \`Besiege dein Gegenüber in einer von <strong>6 mehrstöckigen Neo-Retro-Arenen</strong> oder spreng Brücken & Vorsprünge weg! <strong>Schieß schwebende Fallschirm-Kisten ab</strong>, um Heilung, 2× Schaden, Luftschlag, Schutzschild oder +450 € zu kassieren!\`,
        controls: [
          \`<strong>A / D</strong> oder <strong>◀ / ▶</strong>: Positionieren (begrenzt auf <strong>👟 100 % Schritte pro Zug</strong>!)\`,
          \`<strong>W / S</strong> oder <strong>▲ / ▼</strong>: Schusswinkel frei einstellen · <strong>Tasten 1–9</strong>: Waffe wählen\`,
          \`<strong>LEERTASTE halten & loslassen</strong>: Schusskraft aufladen & feuern!\`,
          \`<strong>🎁 Fallschirm-Kisten treffen</strong> (direkt oder per Explosion): Sofort-Bonus kassieren!\`,
        ],
        risk: \`Achte auf Seitenwind, mehrstöckige Deckung und dein Schritt-Budget pro Zug!\`,
        accentColor: \`#ec4899\`,
      },
      () => {
        o = Fl(e, t, n, r, i, a);
      }
    );
  return () => {
    (s(), o && o());
  };
}`,
  `function Al(e, t, n, r, i, a) {
  return launchLoveWorms(e, t, n, r, i, { weaponsCatalog: de, weaponOrder: fe, weaponImages: j, showBriefing: We, sound: F, drawCloud: jl }, a);
}`
);

// 10. Alternating Combat Dispatcher in Pf(e) + playground Oma faction
assertReplace(
  'Tag playground busted fight with oma faction',
  `                      npcName: \`Strenge Park-Aufsicht\`,
                      npcPortrait: \`monika\`,
                      directNpcFight: a.directOmaFight,`,
  `                      npcName: \`Strenge Park-Aufsicht\`,
                      npcPortrait: \`monika\`,
                      faction: \`oma\`,
                      directNpcFight: a.directOmaFight,`
);

assertReplace(
  'Alternate Crime-Fighter gangCombat & upgraded Di in Pf()',
  `function Pf(e) {
  if (!$) return;
  rf();
  let t = fu($);
  if (e.directNpcFight) {
    F.bump();
    let n = of(),
      r = document.createElement(\`div\`);
    ((r.className = \`modal-card minigame-modal\`),
      n.appendChild(r),
      (Bd = Di(
        r,
        t,
        e.severity,
        Wl(t),
        (n) => {
          if ((af(), $)) {
            if (n.wonFight)
              (t.bribedBuildings.includes(e.buildingId) || t.bribedBuildings.push(e.buildingId),
                mu(t, 210, 1.9),
                (t.wantedLevel = Math.min(5, t.wantedLevel + 1)),
                du($, \`🥊 \${t.name} gewinnt das Handgemenge gegen \${e.npcName} (eingeschüchtert + 210 € 🔥)!\`),
                gu($),
                vf(),
                Ff({
                  speaker: t.name,
                  portrait: t.portrait,
                  headline: \`🥊 \${e.npcName.toUpperCase()} EINGESCHÜCHTERT (+210 € 🔥)!\`,
                  text: \`Du hast dich im direkten Handgemenge durchgesetzt! \${e.npcName} gibt klein bei (gilt jetzt als geschmiert), aber dein Fahndungslevel steigt um +1 ⭐.\`,
                }));`,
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
}
function Pf(e) {
  if (!$) return;
  rf();
  let t = fu($);
  if (e.directNpcFight) {
    F.bump();
    let n = of(),
      r = document.createElement(\`div\`);
    ((r.className = \`modal-card minigame-modal\`),
      n.appendChild(r),
      (Bd = _launchAlternatingFight(
        r,
        t,
        e.severity,
        {
          title: \`🥊 DIREKT-GEFECHT GEGEN \${e.npcName.toUpperCase()}!\`,
          enemyLabel: \`\${e.npcName} & Leibwächter\`,
          badgeEmoji: e.faction === 'oma' ? '👵' : '🥊',
          faction: e.faction || 'shopkeeper',
          directNpcFight: !0,
        },
        (n) => {
          if ((af(), $)) {
            if (n.wonFight) {
              let bonus = n.bonusCash || 0;
              if (bonus > 0) mu(t, bonus, 1.9);
              let lootNote = n.lootedWeapons?.length ? \`\\n🎁 Jackpot-Beutewaffe abgegriffen: \${n.lootedWeapons.map((id) => de[id]?.name || id).join(', ')}!\` : '';
              (t.bribedBuildings.includes(e.buildingId) || t.bribedBuildings.push(e.buildingId),
                mu(t, 210, 1.9),
                (t.wantedLevel = Math.min(5, t.wantedLevel + 1)),
                du($, \`🥊 \${t.name} gewinnt das Gefecht gegen \${e.npcName} (+\${210 + bonus} € 🔥)!\`),
                gu($),
                vf(),
                Ff({
                  speaker: t.name,
                  portrait: t.portrait,
                  headline: \`🥊 \${e.npcName.toUpperCase()} EINGESCHÜCHTERT (+\${210 + bonus} € 🔥)!\`,
                  text: \`Du hast dich mit deiner Gang durchgesetzt! \${e.npcName} gibt klein bei (gilt jetzt als geschmiert), Fahndungslevel +1 ⭐.\${lootNote}\`,
                }));
            }`
);

assertReplace(
  'Alternate Crime-Fighter gangCombat & Di for police fights in Pf()',
  `      ((i.className = \`modal-card minigame-modal\`),
        r.appendChild(i),
        (Bd = Di(i, t, e.severity, Wl(t), (n) => {
          if ((af(), $)) {
            if (n.wonFight) {
              let n = Math.max(1, Math.ceil(e.severity / 2));
              ((t.wantedLevel = Math.min(5, t.wantedLevel + n)),
                du($, \`🔫 \${t.name} schlägt sich gegen die Polizei frei (+\${n} ⭐ Fahndung)!\`),
                gu($),
                vf(),
                Ff({
                  speaker: t.name,
                  portrait: t.portrait,
                  headline: \`🔫 FREIGEKÄMPFT! Du bleibst auf freiem Fuß (+\${n} ⭐)!\`,
                  text: \`Mit \${de[t.equippedWeapon].name} und deiner Gang hast du die Streife überwältigt! Dein Fahndungslevel steigt auf \${t.wantedLevel} ⭐.\`,
                }));`,
  `      ((i.className = \`modal-card minigame-modal\`),
        r.appendChild(i),
        (Bd = _launchAlternatingFight(i, t, e.severity, { faction: e.faction || 'police', title: \`🔫 POLIZEI-GEFECHT (Schwere \${e.severity}/5)\`, enemyLabel: 'Polizei & SEK', badgeEmoji: '👮' }, (n) => {
          if ((af(), $)) {
            if (n.wonFight) {
              let bonus = n.bonusCash || 0;
              if (bonus > 0) mu(t, bonus, 1.9);
              let lootNote = n.lootedWeapons?.length ? \`\\n🎁 Jackpot-Beutewaffe abgegriffen: \${n.lootedWeapons.map((id) => de[id]?.name || id).join(', ')}!\` : '';
              let wl = Math.max(1, Math.ceil(e.severity / 2));
              ((t.wantedLevel = Math.min(5, t.wantedLevel + wl)),
                du($, \`🔫 \${t.name} schlägt sich frei (+\${wl} ⭐\${bonus > 0 ? \` · +\${bonus} € 🔥\` : ''})!\`),
                gu($),
                vf(),
                Ff({
                  speaker: t.name,
                  portrait: t.portrait,
                  headline: \`🔫 FREIGEKÄMPFT! Du bleibst auf freiem Fuß (+\${wl} ⭐)!\`,
                  text: \`Mit \${de[t.equippedWeapon].name} und deiner Gang hast du die Gegenseite überwältigt! Fahndungslevel: \${t.wantedLevel} ⭐.\${bonus > 0 ? \`\\n💰 Jackpot-Beute: +\${bonus} € 🔥!\` : ''}\${lootNote}\`,
                }));`
);

// 11. Weapon shop target picker (hotel & strand_waffen), training (tum, mcfit, ayahuasca), 6-location recruits & 3 turf fights
assertReplace(
  'Add helper builders for weapon shop targets, crew recruiting & gang training',
  `case \`hotel\`: {`,
  `case \`strand_waffen\`:
    case \`hotel\`: {
      ensureGangRoster(r);
      let _shopIds = getShopWeapons(n.id);
      let _buildWpnList = (targetMemberId) => {
        let _hirn = targetMemberId ? (r.gangRoster[targetMemberId]?.hirn ?? 40) : r.stats.hirn;
        let _curWpn = targetMemberId ? (r.gangRoster[targetMemberId]?.weaponId ?? 'faust') : r.equippedWeapon;
        return _shopIds.map((wid) => {
          let w = de[wid];
          if (!w) return null;
          let owned = r.weapons.includes(wid),
            isEq = _curWpn === wid,
            price = Math.round(w.price * l),
            canHirn = _hirn >= w.minHirn,
            canPay = r.cleanMoney + r.hotMoney >= price,
            tag = isEq ? 'AKTIV' : canHirn ? (owned ? 'AUSRÜSTEN' : \`\${price} €\`) : \`🔒 HIRN \${w.minHirn}\`;
          return {
            id: targetMemberId ? \`buywpn_gang_\${targetMemberId}__\${wid}\` : \`buywpn_\${wid}\`,
            title: w.name,
            desc: canHirn ? \`\${w.desc} (Reichweite \${w.range || 1} · \${w.specialTag || ''})\` : \`Zu komplex – braucht Hirn \${w.minHirn} (aktuell: \${_hirn})!\`,
            tag,
            badges: [
              { text: \`💥 +\${w.combatPower}\`, tone: 'coral' },
              { text: \`📏 R:\${w.range || 1}\`, tone: 'neutral' },
              { text: \`🧠 ≥\${w.minHirn}\`, tone: canHirn ? 'ocean' : 'neutral' },
            ],
            disabled: isEq || !canHirn || (!owned && !canPay),
            visualCard: {
              imageUrl: j[wid],
              badges: [\`💥 +\${w.combatPower}\`, \`📏 R:\${w.range || 1}\`, isEq ? '✅ Aktiv' : owned ? '🎒 Besitz' : \`💶 \${price} €\`],
            },
          };
        }).filter(Boolean);
      };
      let _gangShopMenus = r.gangMembers.map((mid) => {
        let gm = GANG_CATALOG[mid], ent = r.gangRoster[mid];
        if (!gm || !ent) return null;
        return {
          id: \`submenu_wpn_gang_\${mid}\`,
          title: \`🔫 Waffe für \${gm.emoji} \${gm.name} kaufen\`,
          desc: \`Aktuell: \${de[ent.weaponId]?.shortName || 'Faust'} · 🧠 Hirn \${ent.hirn}\`,
          tag: 'GANG-WAFFE ▸',
          badges: [{ text: \`🧠 Hirn: \${ent.hirn}\`, tone: 'ocean' }, { text: \`🔥 Kraft: \${ent.kraft}\`, tone: 'coral' }],
          submenuTitle: \`🔫 Waffen für \${gm.name} (Hirn: \${ent.hirn})\`,
          submenuVisualGrid: !0,
          submenuChoices: _buildWpnList(mid),
        };
      }).filter(Boolean);
      let _selfMenu = {
        id: 'submenu_weapons_self',
        title: \`🔫 Waffe für dich (\${r.nickname || r.name}) kaufen\`,
        desc: \`Aktuell: \${de[r.equippedWeapon]?.shortName || 'Faust'} · \${_shopIds.length} Modelle verfügbar!\`,
        tag: 'BILD-WAHL ▸',
        badges: [{ text: \`🧠 Dein Hirn: \${r.stats.hirn}\`, tone: 'ocean' }, { text: \`\${n.id === 'strand_waffen' ? '🏝️ Strand-Exklusiv!' : '💥 Feuerkraft'}\`, tone: 'coral' }],
        submenuTitle: \`\${n.id === 'strand_waffen' ? '🏝️🔫 Strand-Arsenal' : '🔫 Viktors Waffenkammer'} (Hirn: \${r.stats.hirn})\`,
        submenuVisualGrid: !0,
        submenuChoices: _buildWpnList(null),
      };
      if (n.id === 'strand_waffen') {
        let _recruits = getLocationRecruits('strand_waffen', _plfMonth, r).map((rc) => ({
          id: \`hire_crew_\${rc.id}\`,
          title: rc.owned ? \`✅ \${rc.name} ist an Bord\` : \`\${rc.emoji} \${rc.name} anheuern\`,
          desc: \`\${rc.ability} · Startwaffe: \${de[rc.startWeapon]?.shortName || rc.startWeapon}\`,
          tag: rc.owned ? 'IN CREW' : \`\${Math.round(rc.price * l)} €\`,
          badges: [{ text: \`🔥 \${rc.kraft}\`, tone: 'coral' }, { text: \`🧠 \${rc.hirn}\`, tone: 'ocean' }, { text: \`❤️ \${rc.maxHp}\`, tone: 'emerald' }],
          disabled: rc.owned || r.cleanMoney + r.hotMoney < Math.round(rc.price * l),
          visualCard: { imageUrl: getGangPortrait(rc.id, k), badges: [\`🔥 \${rc.kraft}\`, \`🧠 \${rc.hirn}\`, rc.owned ? '✅ Crew' : \`💶 \${Math.round(rc.price * l)} €\`] },
        }));
        u = [
          _selfMenu,
          ..._gangShopMenus,
          { id: 'submenu_crew_strand', title: \`👥 Strand-Crew anheuern (Monat \${_plfMonth})\`, desc: 'Wechselnde Action-Legenden am Praia do Barranco!', tag: 'CREW ▸', badges: [{ text: \`\${_recruits.filter((x) => !x.disabled).length} frei\`, tone: 'emerald' }], submenuTitle: \`🏝️ Crew-Rekrutierung (Monat \${_plfMonth})\`, submenuVisualGrid: !0, submenuChoices: _recruits },
          { id: 'turf_fight_strand', title: '⚔️ Strand-Bandenkampf am Praia do Barranco!', desc: 'Rundenbasiertes Crime-Fighter-Rastergefecht mit deiner Crew gegen das Küsten-Kartell!', tag: '-18 En. · ⚔️ KAMPF', badges: [{ text: '🔥 +680 € Beute', tone: 'amber' }, { text: '🎁 Jackpot-Chance', tone: 'coral' }], disabled: r.energy < 18, customChallenge: { type: 'turf_gang_fight', arena: 'beach_barranco', title: '⚔️ STRAND-BANDENKAMPF AM PRAIA DO BARRANCO!', rewardCash: 680 } },
        ];
        break;
      }
      `
);

assertReplace(
  'Inject gang weapon target pickers into hotel menu',
  `          submenuTitle: \`🔫 Viktors Waffenkammer (Dein Hirn: \${r.stats.hirn})\`,
          submenuVisualGrid: !0,
          submenuChoices: e,
        },`,
  `          submenuTitle: \`🔫 Viktors Waffenkammer (Dein Hirn: \${r.stats.hirn})\`,
          submenuVisualGrid: !0,
          submenuChoices: _buildWpnList(null),
        },
        ..._gangShopMenus,`
);

// Helper function to inject recruiting + turf fights cleanly in building menus
assertReplace(
  'Capture _plfMonth before switch (n.id) so shadowed t cannot trigger TDZ',
  `    l = s ? 0.8 : 1,
    u = [];`,
  `    l = s ? 0.8 : 1,
    _plfMonth = t.roundMonth ?? 1,
    u = [];`
);

assertReplace(
  'Add crew recruiting & gang training helper right before switch (n.id)',
  `function Nu(e) {`,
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
  let cost = Math.round(160 * l);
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
}
function Nu(e) {`
);

// Inject into tum, ayahuasca, schmuggel_bucht, hafenpub, oktoberfest, mcfit, festival
assertReplace(
  'Add gang Hirn training in TUM',
  `          customChallenge: {
            type: \`ai_riddle\`,
            theme: \`tum_hirn\`,
            title: \`🎓 TUM-Hörsaalprüfung bei Prof. Dr. Streng\`,
          },
        },`,
  `          customChallenge: {
            type: \`ai_riddle\`,
            theme: \`tum_hirn\`,
            title: \`🎓 TUM-Hörsaalprüfung bei Prof. Dr. Streng\`,
          },
        },
        _plfTrainSubmenu('hirn', r, l),`
);

assertReplace(
  'Add gang Kraft training in ayahuasca retreat',
  `          customChallenge: {
            type: \`ai_riddle\`,
            theme: \`ayahuasca_spirit\`,
            title: \`🌿 Don Mateos Schamanen-Visionsrätsel\`,
          },
        },`,
  `          customChallenge: {
            type: \`ai_riddle\`,
            theme: \`ayahuasca_spirit\`,
            title: \`🌿 Don Mateos Schamanen-Visionsrätsel\`,
          },
        },
        _plfTrainSubmenu('kraft', r, l),`
);

assertReplace(
  'Add rotating crew & turf fight in schmuggel_bucht',
  `    case \`schmuggel_bucht\`:
      u = [`,
  `    case \`schmuggel_bucht\`:
      u = [
        _plfRecruitSubmenu('schmuggel_bucht', r, _plfMonth, l),
        { id: 'turf_fight_bucht', title: '⚔️ Klippen-Kartell in der Schmuggel-Bucht stürmen!', desc: 'Crime-Fighter Bandenkampf gegen das Algarve-Kartell!', tag: '-18 En. · ⚔️ KAMPF', badges: [{ text: '🔥 +620 € Beute', tone: 'amber' }], disabled: r.energy < 18, customChallenge: { type: 'turf_gang_fight', arena: 'harbor', title: '⚔️ SCHMUGGEL-BUCHT BANDENKAMPF!', rewardCash: 620 } },`
);

assertReplace(
  'Add rotating crew & turf fight in hafenpub',
  `          cutsceneOneLiner: \`„Raus auf die Kaimauer – heute klärt ihr eure Meinungsverschiedenheit per Bazooka!“\`,
          triggersMinigame: \`worms\`,
        },
      ];
      break;
    }
    case \`sendling\`:`,
  `          cutsceneOneLiner: \`„Raus auf die Kaimauer – heute klärt ihr eure Meinungsverschiedenheit per Bazooka!“\`,
          triggersMinigame: \`worms\`,
        },
        _plfRecruitSubmenu('hafenpub', r, _plfMonth, l),
        { id: 'turf_fight_hafen', title: '⚔️ Revier-Bandenkampf am Hafen-Kai!', desc: 'Crime-Fighter Rastergefecht mit deiner Gang gegen rivalisierende Schläger!', tag: '-18 En. · ⚔️ KAMPF', badges: [{ text: '🔥 +520 € Beute', tone: 'amber' }], disabled: r.energy < 18, customChallenge: { type: 'turf_gang_fight', arena: 'harbor', title: '⚔️ HAFEN-KAI REVIERKAMPF!', rewardCash: 520 } },
      ];
      break;
    }
    case \`sendling\`:`
);

assertReplace(
  'Add rotating crew in oktoberfest',
  `    case \`oktoberfest\`:
      u = [`,
  `    case \`oktoberfest\`:
      u = [
        _plfRecruitSubmenu('oktoberfest', r, _plfMonth, l),`
);

assertReplace(
  'Add rotating crew & gang training in mcfit',
  `    case \`mcfit\`:
      u = [`,
  `    case \`mcfit\`:
      u = [
        _plfTrainSubmenu('kraft', r, l),
        _plfRecruitSubmenu('mcfit', r, _plfMonth, l),`
);

assertReplace(
  'Add rotating crew in festival',
  `    case \`festival\`: {
      let e = Math.round(240 * l),`,
  `    case \`festival\`: {
      let _festRec = _plfRecruitSubmenu('festival', r, _plfMonth, l);
      let e = Math.round(240 * l),`
);

assertReplace(
  'Insert _festRec into festival choices',
  `          id: \`hire_soso\`,`,
  `          ..._festRec,
        },
        {
          id: \`hire_soso\`,`
);

// 12. Handle buywpn_gang_, hire_crew_, train_gang_ in Hu()
assertReplace(
  'Handle hire_crew_, buywpn_gang_, train_gang_ in Hu()',
  `    if (n.startsWith(\`buywpn_\`)) {`,
  `    if (n.startsWith(\`hire_crew_\`)) {
      let mid = n.replace('hire_crew_', ''),
        gm = GANG_CATALOG[mid];
      if (!gm) return { speaker: t.npcName, portrait: t.npcPortrait, headline: '⚠️ Unbekannte Figur', text: '' };
      let price = Math.round(gm.price * o);
      if (i.gangMembers.includes(mid)) return { speaker: gm.name, portrait: t.npcPortrait, headline: \`✅ \${gm.name} ist schon an Bord!\`, text: gm.ability };
      bu(i, price, !0);
      hireGangMember(i, mid);
      F.cashRegister();
      du(e, \`👥 \${i.name} heuert \${gm.emoji} \${gm.name} (\${de[gm.startWeapon]?.shortName || gm.startWeapon}) an!\`);
      return {
        speaker: gm.name,
        portrait: t.npcPortrait,
        headline: \`\${gm.emoji} \${gm.name.toUpperCase()} VERSTÄRKT DEINE GANG!\`,
        text: \`Startwaffe: \${de[gm.startWeapon]?.name || gm.startWeapon} · Fähigkeit: \${gm.ability}\\nWerte: 🔥 \${gm.kraft} · 🧠 \${gm.hirn} · ❤️ \${gm.maxHp} HP\`,
        instantToast: !0,
        toastBadges: [\`\${gm.emoji} +Gang\`, \`-\${price} €\`],
      };
    }
    if (n.startsWith(\`train_gang_\`)) {
      let m = n.match(/^train_gang_(hirn|kraft)_(.+)$/);
      if (m) {
        let stat = m[1], mid = m[2], cost = Math.round(160 * o);
        bu(i, cost, !0);
        let res = trainGangMember(i, mid, stat, 6);
        F.loveFanfare();
        return {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: res.ok ? \`💪 TRAINING ERFOLGREICH!\` : \`⚠️ Fehler\`,
          text: res.msg,
          instantToast: !0,
          toastBadges: [stat === 'hirn' ? '🧠 +6 Hirn' : '💪 +6 Kraft', \`-\${cost} €\`],
        };
      }
    }
    if (n.startsWith(\`buywpn_gang_\`)) {
      let raw = n.replace('buywpn_gang_', ''),
        [mid, wid] = raw.split('__'),
        gm = GANG_CATALOG[mid],
        w = de[wid];
      if (!gm || !w) return { speaker: t.npcName, portrait: t.npcPortrait, headline: '⚠️ Nicht gefunden', text: '' };
      ensureGangRoster(i);
      let ent = i.gangRoster[mid];
      if (!ent || ent.hirn < w.minHirn) {
        return { speaker: t.npcName, portrait: t.npcPortrait, headline: \`🧠 \${gm.shortName} braucht Hirn \${w.minHirn}+!\`, text: \`Schule \${gm.shortName} erst an der TUM!\` };
      }
      let owned = i.weapons.includes(wid),
        price = Math.round(w.price * o);
      if (!owned) bu(i, price, !0);
      equipGangMemberWeapon(i, mid, wid, de);
      F.reload();
      return {
        speaker: t.npcName,
        portrait: t.npcPortrait,
        headline: \`\${w.emoji} \${gm.shortName} trägt jetzt \${w.shortName}!\`,
        text: \`\${w.desc} (Reichweite \${w.range || 1} · Power +\${w.combatPower})\`,
        instantToast: !0,
        toastBadges: [\`\${gm.emoji} \${gm.shortName}\`, owned ? 'Ausgerüstet' : \`-\${price} €\`],
      };
    }
    if (n.startsWith(\`buywpn_\`)) {`
);

// Also make sure strand_waffen shares hotel weapon buy block
assertReplace(
  'Allow buywpn_/hire_crew_/train_gang_ from any building in Hu()',
  `    if (n === \`buy_hotel_dirt\`) {`,
  `    if (n === \`buy_hotel_dirt\`) {`
);
// Move the handler check cleanly above `if (t.id === 'hotel')` by also letting strand_waffen trigger the hotel block
assertReplace(
  'Let strand_waffen enter hotel weapon handler block in Hu()',
  `if (t.id === \`hotel\`) {`,
  `if (t.id === \`hotel\` || n.startsWith(\`buywpn_\`) || n.startsWith(\`hire_crew_\`) || n.startsWith(\`train_gang_\`)) {`
);

// 13. Handle turf_gang_fight customChallenge
assertReplace(
  'Add turf_gang_fight customChallenge handler',
  `    case \`laser_heist\`:`,
  `    case \`turf_gang_fight\`:
      r.energy = Math.max(0, r.energy - 18);
      Bd = launchGangCombat(
        o,
        r,
        { faction: 'rival_gang', severity: 3, arena: n.arena || 'harbor', title: n.title || '⚔️ REVIER-BANDENKAMPF!' },
        { weaponsCatalog: de, weaponImages: j, drawCharacter: Tt, sound: F },
        (res) => {
          if ((af(), !$)) return;
          if (res.wonFight) {
            let total = (n.rewardCash || 520) + (res.bonusCash || 0);
            mu(r, total, 1.9);
            let love = hu($, r, 120);
            r.wantedLevel = Math.min(5, r.wantedLevel + 1);
            let lootNote = res.lootedWeapons?.length ? \`\\n🎁 Jackpot-Beutewaffe: \${res.lootedWeapons.map((id) => de[id]?.name || id).join(', ')}!\` : '';
            du($, \`⚔️ \${r.name} gewinnt den Revier-Bandenkampf (+\${total} € 🔥 & +\${love} ❤️)!\`);
            gu($); vf();
            Ff({ speaker: r.name, portrait: r.portrait, headline: \`🏆 REVIERKAMPF GEWONNEN! (+\${total} € 🔥)\`, text: \`\${res.summary}\\n💘 +\${love} Liebhaber-Punkte!\${lootNote}\` });
          } else {
            let loss = Math.min(r.cleanMoney, 150);
            r.cleanMoney -= loss;
            gu($); vf();
            Ff({ speaker: 'Rivalen-Boss', portrait: 'donLuigi', headline: '🤕 REVIERKAMPF VERLOREN', text: \`Die rivalisierende Bande war zu stark (-\${loss} € Verbandszeug). Verbessere Waffen & Crew!\` });
          }
        }
      );
      break;
    case \`laser_heist\`:`
);

// 14. Cockpit HUD Gang Strip
assertReplace(
  'Add compact gang strip to Cockpit HUD',
  `    \${C.length > 0 ? \`<div class="cockpit-quick-strip">\${C.join(\`\`)}</div>\` : \`\`}`,
  `    <div class="cockpit-quick-strip">\${renderCockpitGangStrip(e, de, k)}\${C.join(\`\`)}</div>`
);

assertReplace(
  'Wire cockpit gang strip button to open Zentrale on gang tab',
  `    S.querySelector(\`#hud-open-post\`)?.addEventListener(\`click\`, () => {
      mf(!1, !1);
    }),`,
  `    S.querySelector(\`#hud-open-gang\`)?.addEventListener(\`click\`, () => {
      mf(!1, !1, 'gang');
    }),
    S.querySelector(\`#hud-open-post\`)?.addEventListener(\`click\`, () => {
      mf(!1, !1);
    }),`
);

// 15. Zentrale Tab: 👥 Gang & Crew (top tab strip removed in v1.3; Gang & Crew is card [6] in center menu)
assertReplace(
  'Render Gang & Crew tab view in Zentrale',
  `      else if (s === \`post\`)`,
  `      else if (s === \`gang\`)
        v = \`
        <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
          <h3 style="font-size:30px; color:var(--accent-amber);">👥 GANG, CREW & WAFFEN-ZUWEISUNG</h3>
          <button class="btn" data-open-ztab="overview">← Zurück zur Übersicht [ESC]</button>
        </div>
        \${renderGangCrewTabHtml(o, de, j, k, $.roundMonth)}
      \`;
      else if (s === \`post\`)`
);

assertReplace(
  'Bind Gang & Crew tab events in Zentrale',
  `        x.querySelectorAll(\`[data-open-ztab]\`).forEach((e) => {`,
  `        bindGangCrewTabEvents(x, o, de, c, () => gu($), F),
        x.querySelectorAll(\`[data-open-ztab]\`).forEach((e) => {`
);

// ===== v1.2 PATCHES =====
assertReplace(
  'Update Bleriotstraße NPC text matching cleaned lineup',
  `      npcName: \`Rooftop-Lounge & Skee-Ball\`,`,
  `      npcName: \`Rooftop-Lounge & Balkon-Sprint\`,`
);
assertReplace(
  'Update Bleriotstraße intro text matching Doodle Jump + Mixology Lab',
  `      introProllo: \`„Lichterketten über München, eiskalte Sundowner & Skee-Ball – hier knistern die Schepperlinge!“\`,`,
  `      introProllo: \`„Lichterketten über München, Balkon-Sprung-Sprint & genau ein edler Sundowner!“\`,`
);
// v1.5: Replace legacy Pinball ms() with Space-Cadet-inspired Retro Pop-Art cabinet (launchRetroPinball)
{
  const msStart = code.indexOf('function ms(e, t, n) {');
  const msEnd = code.indexOf('\nvar hs = [', msStart);
  if (msStart < 0 || msEnd < 0) {
    throw new Error(`PATCH FAILED [Replace ms() with launchRetroPinball]: bounds not found (${msStart}, ${msEnd})`);
  }
  code =
    code.slice(0, msStart) +
    `function ms(e, t, n) {\n  return launchRetroPinball(e, t, { showBriefing: We, portraits: k, sound: F }, n);\n}` +
    code.slice(msEnd);
  applied++;
  console.log(`✓ [${applied}] Replace legacy Pinball ms() with Retro Pop-Art Space Cadet cabinet`);
}

// v1.2-2: Replace boxing ring_showdown with Little Fighter 2.5D Arena + add MS-DOS Dstroy at McFit
assertReplace(
  'Replace McFit boxing menu entry with Little Fighter 2.5D & add MS-DOS Dstroy',
  `        {
          id: \`ring_showdown_duel\`,
          activityId: \`ring_showdown\`,
          title:
            t.mode === \`2p\`
              ? \`🤼 Showdown im Gym-Ring (1P / 2P Sparring-Gaudi)\`
              : \`🤼 Showdown im Gym-Ring (Sparring-Gaudi)\`,
          desc: \`Reaktionsschnelles Ausweichen, Power-Konter & Kraft-Zuwachs im Studio-Ring!\`,
          tag: \`-16 En. · 🎮 RING-DUELL\`,
          badges: [
            { text: \`⚡ -16 En.\`, tone: \`neutral\` },
            { text: \`💪 +10 Kraft & +320 €\`, tone: \`coral\` },
            { text: \`❤️ +210\`, tone: \`emerald\` },
          ],
          cutsceneOneLiner: \`„Handschuhe schnüren im McFit-Ring – zeig deine beste Kombi!“\`,
          disabled: r.energy < 16,
          customChallenge: { type: \`ring_showdown\`, twoPlayer: t.mode === \`2p\` },
        },`,
  `        {
          id: \`ring_showdown_duel\`,
          activityId: \`ring_showdown\`,
          title: \`🥋 Little Fighter 2.5D-Arena (McFit-Ring, 1P / 2P)\`,
          desc: \`Echter 2.5D-Brawler mit 3-Hit-Kombos, Sprungtritten, Items & Feuerball-Spezialattacken!\`,
          tag: \`-16 En. · 🥋 LF2-ARENA\`,
          badges: [
            { text: \`⚡ -16 En.\`, tone: \`neutral\` },
            { text: \`💪 +10 Kraft & +320 €\`, tone: \`coral\` },
            { text: \`❤️ +210\`, tone: \`emerald\` },
          ],
          cutsceneOneLiner: \`„Raus in die 2.5D-Arena – Feuerball laden und ab in den Nahkampf!“\`,
          disabled: r.energy < 16,
          customChallenge: { type: \`ring_showdown\`, twoPlayer: t.mode === \`2p\` },
        },
        {
          id: \`dstroy_retro_arena\`,
          activityId: \`dstroy_retro_arena\`,
          title: \`💣 DSTROY (MS-DOS 1995 Retro-Arena, 1P / 2P)\`,
          desc: \`Klassisches Hecken- & Stein-Labyrinth mit Bomben, Freeze, Mega-Flamme & Monstern!\`,
          tag: \`-15 En. · 💣 MS-DOS\`,
          badges: [
            { text: \`⚡ -15 En.\`, tone: \`neutral\` },
            { text: \`💚 +360 € & 💪 +8\`, tone: \`amber\` },
            { text: \`❤️ +225\`, tone: \`emerald\` },
          ],
          cutsceneOneLiner: \`„Wie 1995 auf der DOS-Kiste: Bomben legen, Hecken sprengen, Monster einfrieren!“\`,
          disabled: r.energy < 15,
          customChallenge: { type: \`dstroy_arena\`, twoPlayer: t.mode === \`2p\` },
        },`
);

assertReplace(
  'Wire ring_showdown customChallenge to Little Fighter 2.5D Arena',
  `      Bd = qc(
        o,
        {
          playerName: r.name,
          playerId: r.id,
          partnerName: e.name,
          twoPlayer: t,
          difficulty: r.stats.kraft >= 75 ? 1 : 2,
        },
        (n) => {`,
  `      Bd = launchLittleFighterArena(
        o,
        { p1Name: r.name, p2Name: e.name, p1Portrait: r.portrait, p2Portrait: e.portrait, twoPlayer: t },
        { showBriefing: We, portraits: k, sound: F },
        (n) => {`
);

assertReplace(
  'Add customChallenge handlers for dstroy_arena, doodle_jump, airhockey_pong, curve_fever',
  `    case \`bomberman_heist\`: {`,
  `    case \`dstroy_arena\`:
      Bd = launchDstroyArena(o, { twoPlayer: n.twoPlayer && $.mode === '2p' }, { showBriefing: We, sound: F }, (res) => { s(res.won, res.summary); });
      break;
    case \`doodle_jump_rooftop\`:
      Bd = launchDoodleJumpRooftop(o, { playerId: r.id }, { showBriefing: We, sound: F }, (res) => { s(res.won, res.summary); });
      break;
    case \`airhockey_pong\`:
      Bd = launchAirhockeyPong(o, { twoPlayer: n.twoPlayer && $.mode === '2p' }, { showBriefing: We, sound: F }, (res) => { s(res.won, res.summary); });
      break;
    case \`curve_fever\`:
      Bd = launchCurveFever(o, { twoPlayer: n.twoPlayer && $.mode === '2p' }, { showBriefing: We, sound: F }, (res) => { s(res.won, res.summary); });
      break;
    case \`bomberman_heist\`: {`
);

assertReplace(
  'Add Hu() outcomes for dstroy_retro_arena, doodle_jump_rooftop, airhockey_festival, curve_fever_festival',
  `    case \`ring_showdown_duel\`:`,
  `    case \`dstroy_retro_arena\`:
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
    case \`ring_showdown_duel\`:`
);

// v1.2-3: Bleriotstraße cleanup (keep ONLY 1 cocktail game + couples check + NEW Doodle Jump!)
assertReplace(
  'Clean up Bleriotstraße to 1 cocktail game + Doodle Jump Rooftop',
  `    case \`bleriot\`: {
      let e = Math.round(80 * l);
      u = [
        {
          id: \`bleriot_rooftop_date\`,
          activityId: \`rooftop_date_lounge\`,
          title: \`🍹🎯 Sunset-Mixology & Arcade-Skee-Ball Date-Lounge\`,
          desc: \`8 Flaschen, Geschmacks-Radar & Shaker-Kunst – danach Retro-Skee-Ball über München!\`,
          tag: \`\${e} € · 🎮 ROOFTOP-DATE\`,
          badges: [
            { text: \`-\${e} €\`, tone: \`amber\` },
            { text: \`⚡ 100 % & ❤️ +225\`, tone: \`emerald\` },
            { text: \`🦋 +25 % Buff\`, tone: \`ocean\` },
          ],
          cutsceneOneLiner: \`„Lichterketten über der Bleriotstraße – erst Signature-Drink mixen, dann Skee-Ball-Rekord!“\`,
          disabled: r.cleanMoney + r.hotMoney < e,
          customChallenge: { type: \`rooftop_date\`, mode: \`date\` },
        },
        {
          id: \`mixology_bleriot_master\`,
          activityId: \`mixology_lab\`,
          title: \`🍹 Sunset Mixology Lab: Geheime Cocktail-Wünsche mixen\`,
          desc: \`Entschlüssle knifflige Geschmacks-Rätsel mit cl-Dosierung, Eis-Wahl & Rosmarin-Flamme!\`,
          tag: \`-14 En. · 🍹 MIXOLOGY\`,
          badges: [
            { text: \`⚡ -14 En.\`, tone: \`neutral\` },
            { text: \`💚 +260 € & ✨ +6\`, tone: \`ocean\` },
            { text: \`❤️ +240\`, tone: \`emerald\` },
          ],
          cutsceneOneLiner: \`„Acht Flaschen glitzern im Abendrot – heute mixt du rein nach Gaumen und Gefühl!“\`,
          disabled: r.energy < 14,
          customChallenge: { type: \`mixology_lab\`, scenario: \`bleriot_rooftop\` },
        },
        {
          id: \`play_couples_bleriot\`,
          activityId: \`couples_check\`,
          title: \`💘 „200 Fragen“ & Paar-Check auf der Dachterrasse\`,
          desc: \`Hand aufs Herz unterm Sternenhimmel – wie gut kennst du deinen Schatz?\`,
          tag: \`💘 PAAR-SPIEL\`,
          badges: [
            { text: \`❤️ +240–520\`, tone: \`emerald\` },
            { text: \`💘 Paar-Quiz\`, tone: \`ocean\` },
          ],
          cutsceneOneLiner: \`„Zieht eine Karte unterm Lichterketten-Himmel – ehrliche Antworten zählen doppelt!“\`,
          customChallenge: { type: \`couples_check\` },
        },
        {
          id: \`bleriot_bartender_shift\`,
          activityId: \`rooftop_bartender\`,
          title: \`🍸 Barkeeper- & Arcade-Abendschicht auf der Rooftop-Lounge\`,
          desc: \`Serviere anspruchsvolle Sunset-Cocktails & Skee-Ball für sauberes Trinkgeld!\`,
          tag: \`-16 En. · 🎮 BAR-SCHICHT\`,
          badges: [
            { text: \`⚡ -16 En.\`, tone: \`neutral\` },
            { text: \`💚 +295 €\`, tone: \`emerald\` },
          ],
          cutsceneOneLiner: \`„Drei anspruchsvolle Stammgäste an der Theke – zeig deine wahre Mixology-Klasse!“\`,
          disabled: r.energy < 16,
          customChallenge: { type: \`rooftop_date\`, mode: \`shift\` },
        },
      ];
      break;
    }`,
  `    case \`bleriot\`: {
      let e = Math.round(80 * l);
      u = [
        {
          id: \`doodle_jump_rooftop\`,
          activityId: \`doodle_jump_rooftop\`,
          title: \`🪜 Balkon-Sprung-Sprint (Doodle Jump → Rooftop-Lounge!)\`,
          desc: \`Hüpfe an der Münchner Fassade über Balkone & rote Markisen 1.500 m hoch zur Dachterrasse!\`,
          tag: \`\${e} € · 🪜 JUMP\`,
          badges: [
            { text: \`-\${e} €\`, tone: \`amber\` },
            { text: \`⚡ 100 % & ❤️ +225\`, tone: \`emerald\` },
            { text: \`🦋 +25 % Buff\`, tone: \`ocean\` },
          ],
          cutsceneOneLiner: \`„Der Aufzug klemmt – spring von Balkon zu Markise rauf auf die Dachterrasse!“\`,
          disabled: r.cleanMoney + r.hotMoney < e,
          customChallenge: { type: \`doodle_jump_rooftop\` },
        },
        {
          id: \`mixology_bleriot_master\`,
          activityId: \`mixology_lab\`,
          title: \`🍹 Sunset Mixology Lab: Geheime Cocktail-Wünsche mixen\`,
          desc: \`Entschlüssle knifflige Geschmacks-Rätsel mit cl-Dosierung, Eis-Wahl & Rosmarin-Flamme!\`,
          tag: \`-14 En. · 🍹 MIXOLOGY\`,
          badges: [
            { text: \`⚡ -14 En.\`, tone: \`neutral\` },
            { text: \`💚 +260 € & ✨ +6\`, tone: \`ocean\` },
            { text: \`❤️ +240\`, tone: \`emerald\` },
          ],
          cutsceneOneLiner: \`„Acht Flaschen glitzern im Abendrot – heute mixt du rein nach Gaumen und Gefühl!“\`,
          disabled: r.energy < 14,
          customChallenge: { type: \`mixology_lab\`, scenario: \`bleriot_rooftop\` },
        },
        {
          id: \`play_couples_bleriot\`,
          activityId: \`couples_check\`,
          title: \`💘 „200 Fragen“ & Paar-Check auf der Dachterrasse\`,
          desc: \`Hand aufs Herz unterm Sternenhimmel – wie gut kennst du deinen Schatz?\`,
          tag: \`💘 PAAR-SPIEL\`,
          badges: [
            { text: \`❤️ +240–520\`, tone: \`emerald\` },
            { text: \`💘 Paar-Quiz\`, tone: \`ocean\` },
          ],
          cutsceneOneLiner: \`„Zieht eine Karte unterm Lichterketten-Himmel – ehrliche Antworten zählen doppelt!“\`,
          customChallenge: { type: \`couples_check\` },
        },
      ];
      break;
    }`
);

// v1.2-4: Add Airhockey (MS-DOS Pong) & Curve Fever to Isle of Summer (festival)
assertReplace(
  'Add Airhockey DOS-Pong & Curve Fever to Isle of Summer festival menu',
  `          id: \`pinball_gleis44\`,`,
  `          id: \`airhockey_festival\`,
          activityId: \`airhockey_festival\`,
          title: \`🏒 Retro-Airhockey „DOS-Pong 1993“ (Festival-Chill-Zone)\`,
          desc: \`Pures MS-DOS-Pong-Feeling im CRT-Phosphor-Look – zuerst 7 Tore! (1P / 2P)\`,
          tag: \`-12 En. · 🏒 PONG\`,
          badges: [
            { text: \`⚡ -12 En.\`, tone: \`neutral\` },
            { text: \`💚 +240 € & ✨ +5\`, tone: \`ocean\` },
            { text: \`❤️ +210\`, tone: \`emerald\` },
          ],
          cutsceneOneLiner: \`„CRT-Monitor an, Puck auf die Linie – wer knackt zuerst 7 Tore?“\`,
          disabled: r.energy < 12,
          customChallenge: { type: \`airhockey_pong\`, twoPlayer: t.mode === \`2p\` },
        },
        {
          id: \`curve_fever_festival\`,
          activityId: \`curve_fever_festival\`,
          title: \`🌈 Curve Fever „Laser-Floor-Duell“ (1P vs. KI / 2P)\`,
          desc: \`Wachsende Neon-Spuren, Lücken & Power-Ups im Isle-of-Summer-Laserzelt!\`,
          tag: \`-14 En. · 🌈 CURVE\`,
          badges: [
            { text: \`⚡ -14 En.\`, tone: \`neutral\` },
            { text: \`💚 +280 € & 🧠 +6\`, tone: \`ocean\` },
            { text: \`❤️ +230\`, tone: \`emerald\` },
          ],
          cutsceneOneLiner: \`„Achtung die Kurve! Kein Kratzer an der Laser-Spur!“\`,
          disabled: r.energy < 14,
          customChallenge: { type: \`curve_fever\`, twoPlayer: t.mode === \`2p\` },
        },
        {
          id: \`pinball_gleis44\`,`
);

// v1.2-5: Varied Munich police questions
assertReplace(
  'Use varied police questions pool in roadblock modal',
  `      m =
        o === \`foot\`
          ? \`„Halt, allgemeine Personen- und Taschenkontrolle! Warum sprinten Sie hier so verdächtig über die Kreuzung, \${t.name}?!“\`
          : o === \`fahrrad\`
            ? \`„Halt, allgemeine Sattel- und Gepäckträgerkontrolle! Ihr \${s.name} glüht ja fast – wo brennt’s denn?!“\`
            : o === \`go_kart\`
              ? \`„Halt, kein Straßenzulassungs-Kennzeichen am offenen Rohrrahmen! Warum brettern Sie mit Ihrem \${s.name} quer über den Ring – und was klappert da im Gitterkorb?!“\`
              : \`„Allgemeine Verkehrskontrolle, Führerschein und Fahrzeugpapiere! Warum brettern Sie mit Ihrem \${s.name} so durch die Zone – und warum hängt der Kofferraum verdächtig tief?!“\`,`,
  `      m = pickPoliceQuestion(o, s.name, t.name),`
);

// v1.2-6 / v1.3 / v1.5: Audit & update manuals (global rules Lf(), Worms, PoliceFight, Shootout, version banner)
assertReplace(
  'Update global Spielanleitung Lf() to v1.5',
  `        <h2>📖 Kurz-Anleitung & Neuerungen (Version 1.0)</h2>`,
  `        <h2>📖 Kurz-Anleitung & Neuerungen (Version 1.5)</h2>`
);

assertReplace(
  'Update item 4 of global rules Lf() for v1.5 lineup',
  `          <div><strong>4. 3 Neue Arcade-Klassiker, Schach, Sokoban 2.0 & Mixology Lab 💣🕹️🎱♟️🍸:</strong> C&C wurde komplett ersetzt durch <strong>Pop-Art-Bomberman</strong> (Sendling, Olympia-Bunker, Zoll-Lager), <strong>Neon-Cyber-Pinball</strong> (MediaMarkt, Gleis 44, Wiesn) & <strong>8-Ball-Trickshot-Billard</strong> (Hafen-Pub, Don Luigi, Salon). Dazu <strong>Tobi-vs.-Mausi-Schach ohne Zeitdruck</strong> (Szenarien, Beute-Schach, 3-Schach & Komplettspiel mit Speicherfunktion), <strong>Sokoban 2.0</strong> (28 Mehrraum-Rätsel mit Rutschparkett & Bodenschaltern) sowie das <strong>Sunset Mixology Lab</strong>!</div>`,
  `          <div><strong>4. Retro Pop-Art Grafik-Update, Pipe Dream / Loopz &amp; Space-Cadet-Flipper 🕹️🔧🥋💣💥:</strong> Komplett überarbeitete <strong>Pop-Art-Grafik</strong> in den Spielen: neuer <strong>Space-Cadet-Flipper</strong> mit 12-Lampen-Missionsring &amp; Dot-Matrix-Konsole, <strong>echte Stahl-Klappstühle &amp; Arena-Deko</strong> in <strong>Little Fighter 2.5D</strong>, <strong>Dstroy</strong>, <strong>Airhockey</strong>, <strong>Curve Fever</strong>, <strong>Doodle Jump</strong> &amp; <strong>Love Worms 2.5</strong>! Neu dabei: <strong>Loopz / Pipe Dream</strong> bei <strong>Christiane</strong> (Espresso-Rohrpost) &amp; <strong>Monika</strong> (Tee-Rohrpost)! Im <strong>Bandenkampf</strong> wird strikt <strong>nach vorne</strong> gefeuert!</div>`
);

assertReplace(
  'Update item 5 of global rules Lf() for v1.5 features',
  `          <div><strong>5. Mini-Kreuzworträtsel, 258 Kopfnüsse & Finale 📰👑:</strong> Löst 24 deutsche Kreuzworträtsel & 258 anspruchsvolle Rätselfragen ohne Wiederholungen, besucht das dekorative <strong>SWM-Kraftwerk</strong> & <strong>Praia do Barranco</strong> und knackt ab <strong>2× 90 Fähigkeitspunkten</strong> beide 3-Akt-Endbosse!</div>`,
  `          <div><strong>5. Anpassbare 2P-Steuerung, Flughäfen am Straßenrand &amp; Finale ⌨️✈️🎮🌟:</strong> Alle <strong>3 Flughäfen</strong> stehen jetzt sauber <strong>am Straßenrand</strong> (freie Fahrt!). In <strong>jedem Multiplayer-Spiel</strong> (sowie unter <strong>⚙️ Optionen [O]</strong>) kannst du Tasten für P1 &amp; P2 frei belegen (LF2-Standard: <strong>P1: 8456 + - . , M</strong> · <strong>P2: TFGH + Q A Y E</strong>). <strong>Xbox/PS-Controller</strong> laufen Plug &amp; Play. Beide Finale (<strong>Papa Helmut</strong> &amp; <strong>Werner</strong>) sind <strong>ohne Zeitdruck</strong> spielbar!</div>`
);

assertReplace(
  'Update police fight briefing instruction for auto-firing gang & jackpot weapons',
  `\`<strong>LEERTASTE / ENTER</strong> (auch gedrückt halten!): Senkrecht geradeaus nach oben feuern!\`,`,
  `\`<strong>LEERTASTE / ENTER</strong> (auch gedrückt halten!): Feuern · Deine angeheuerte <strong>Gang feuert automatisch mit</strong> (inkl. Jackpot-Gegnerwaffen)!\`,`
);

assertReplace(
  'Update tactical_shootout briefing instruction for auto-firing gang',
  `\`Schnellschuss-Trick: Drücke die Tasten [1], [2] oder [3], um direkt auf Ziel 1–3 zu feuern!\`,`,
  `\`Schnellschuss-Trick: Tasten [1–3] feuern direkt auf Gegner 1–3 · Deine Gang feuert automatisch mit!\`,`
);

assertReplace(
  'Move tactical_shootout status text cleanly below crew names',
  `          (g.fillStyle = \`#fde68a\`),
          (g.font = \`bold 13px "JetBrains Mono", monospace\`),
          (g.textAlign = \`center\`),
          g.fillText(
            \`Aktive Waffe: \${s.emoji} \${s.name} (\${Math.round(i)} Schaden/Schuss) · Gang-Schild: +\${e} HP\`,
            380,
            374
          ),`,
  `          (g.fillStyle = \`#fde68a\`),
          (g.font = \`bold 11.5px "JetBrains Mono", monospace\`),
          (g.textAlign = \`center\`),
          g.fillText(
            \`Aktive Waffe: \${s.emoji} \${s.name} (\${Math.round(i)} Dmg) · Gang-Schild: +\${e} HP\`,
            380,
            394
          ),`
);

assertReplace(
  'Update visible version banner to v1.5',
  `PROJECT LOVE FIGHTER (v1.0)`,
  `PROJECT LOVE FIGHTER (v1.5)`
);

// ===== v1.3 PATCHES =====

// v1.3-1: tf() skips buttons marked data-skip-arrow="1" and supports optional onOptions ([O]) callback
assertReplace(
  'Skip data-skip-arrow buttons in tf() arrow navigation',
  `function tf(e, t = {}) {
  let n = t.selector ?? \`button:not(:disabled)\`,`,
  `function tf(e, t = {}) {
  let n = t.selector ?? \`button:not(:disabled):not([data-skip-arrow="1"])\`,`
);

assertReplace(
  'Handle global O hotkey in tf() when t.onOptions is provided',
  `      if (n.key === \`Escape\` || n.key === \`Backspace\`) {
        t.onBack && (n.preventDefault(), n.stopPropagation(), t.onBack());
        return;
      }`,
  `      if (n.key === \`Escape\` || n.key === \`Backspace\`) {
        t.onBack && (n.preventDefault(), n.stopPropagation(), t.onBack());
        return;
      }
      if ((n.key === \`o\` || n.key === \`O\`) && t.onOptions) {
        (n.preventDefault(), n.stopPropagation(), t.onOptions());
        return;
      }`
);

// v1.3-2: Zentrale fast arrow menu – remove top tab strip, corner Options [O], card [6] Gang & Crew
assertReplace(
  'Replace Zentrale overview card [6] with Gang & Crew',
  `          <button class="pop-nav-card" data-open-ztab="settings" data-hotkey="6" style="grid-column: 1 / -1;">
            <div style="display:flex; align-items:center; gap:14px;">
              <div class="pop-nav-card-icon">💘</div>
              <div>
                <span class="pop-nav-card-title">[6] Paar-Spiel, Live-KI & Sound</span>
                <span class="pop-nav-card-sub">„200 Fragen für Paare“ ziehen, optionalen Gemini-API-Key, Sound & Anleitung verwalten</span>
              </div>
            </div>
            <span class="pop-count-badge">OPTIONEN</span>
          </button>`,
  `          <button class="pop-nav-card" data-open-ztab="gang" data-hotkey="6" style="grid-column: 1 / -1;">
            <div style="display:flex; align-items:center; gap:14px;">
              <div class="pop-nav-card-icon">👥</div>
              <div>
                <span class="pop-nav-card-title">[6] Gang &amp; Crew</span>
                <span class="pop-nav-card-sub">\${o.gangMembers.length} angeheuert · Waffen zuweisen, Werte prüfen &amp; Trupp zusammenstellen</span>
              </div>
            </div>
            <span class="pop-count-badge" style="background:var(--accent-amber); color:var(--ink-dark);">\${o.gangMembers.length} CREW</span>
          </button>`
);

assertReplace(
  'Add corner Options [O] button to Zentrale top banner (skipped by arrow keys)',
  `          <div style="display:flex; align-items:center; gap:10px;">
            <img src="\${e[o.vehicleId]}" alt="\${a.shortName}" style="width:62px; height:42px; object-fit:cover; border-radius:6px; border:2px solid var(--ink-dark);" />
            <img src="\${j[o.equippedWeapon]}" alt="\${l.shortName}" style="width:62px; height:42px; object-fit:cover; border-radius:6px; border:2px solid var(--ink-dark);" />
          </div>`,
  `          <div style="display:flex; align-items:center; gap:10px;">
            <img src="\${e[o.vehicleId]}" alt="\${a.shortName}" style="width:62px; height:42px; object-fit:cover; border-radius:6px; border:2px solid var(--ink-dark);" />
            <img src="\${j[o.equippedWeapon]}" alt="\${l.shortName}" style="width:62px; height:42px; object-fit:cover; border-radius:6px; border:2px solid var(--ink-dark);" />
            <button id="ts-corner-settings" class="btn" data-open-ztab="settings" data-skip-arrow="1" title="Optionen, Musik, Speicher-Slots &amp; Anleitung [O]" style="padding:8px 12px; font-size:14px; white-space:nowrap;">⚙️ Optionen [O]</button>
          </div>`
);

assertReplace(
  'Remove Zentrale top tab strip (.zentrale-tab-strip) for faster arrow navigation',
  `        <div class="zentrale-tab-strip">
          <button class="zentrale-tab-btn \${s === \`overview\` ? \`active\` : \`\`}" data-open-ztab="overview">
            📰 Übersicht
          </button>
          <button class="zentrale-tab-btn \${s === \`post\` ? \`active\` : \`\`}" data-open-ztab="post">
            📬 Post & Rechnungen (\${o.activeErrands.length + o.bills.length})
          </button>
          <button class="zentrale-tab-btn \${s === \`docs\` ? \`active\` : \`\`}" data-open-ztab="docs">
            📂 Akten & Dokumente (\${o.dirtItems.length})
          </button>
          <button class="zentrale-tab-btn \${s === \`gear\` ? \`active\` : \`\`}" data-open-ztab="gear">
            🚗 Fuhrpark & Waffen
          </button>
          <button class="zentrale-tab-btn \${s === \`hideouts\` ? \`active\` : \`\`}" data-open-ztab="hideouts">
            🏠 Unterkünfte (\${o.rentedAccommodations.length}/4)
          </button>
          <button class="zentrale-tab-btn \${s === \`settings\` ? \`active\` : \`\`}" data-open-ztab="settings">
            ⚙️ Musik, Slots & KI
          </button>
        </div>

`,
  ``
);

assertReplace(
  'Wire initialIndex selector and [O] options hotkey in Zentrale mf()',
  `      let w = Array.from(x.querySelectorAll(\`button:not(:disabled)\`));
      Bd = tf(x, {
        initialIndex: Math.max(
          0,
          w.findIndex((e) => e.id === \`ts-go-btn\`)
        ),
        onBack: () => {
          s === \`overview\` ? C() : ((s = \`overview\`), c());
        },
      });`,
  `      let w = Array.from(x.querySelectorAll(\`button:not(:disabled):not([data-skip-arrow="1"])\`));
      Bd = tf(x, {
        initialIndex: Math.max(
          0,
          w.findIndex((e) => e.id === \`ts-go-btn\`)
        ),
        onOptions: () => {
          if (s !== \`settings\`) { (F.tone(440, 0.03, \`triangle\`, 0.04), (s = \`settings\`), c()); }
        },
        onBack: () => {
          s === \`overview\` ? C() : ((s = \`overview\`), c());
        },
      });`
);

// v1.3-3: Tiered car hijacking mini-challenge ([F])
assertReplace(
  'Replace instant car hijacking with tiered timing-ring mini-challenge',
  `      else if (cd.tryHijackNearbyTraffic(e, this.buildSimCallbacks())) {
        let e = cd.getEffectiveVehicleId(t);
        this.callbacks.onHijackChange?.(oe[e].name);
      } else cd.spawnFloatingPopup(t.wx ?? t.x + 0.5, t.wy ?? t.y + 0.5, \`Kein Wagen direkt neben dir!\`, \`#cbd5e1\`);`,
  `      else {
        let n = cd.findNearbyTrafficToHijack(t, 1.85);
        if (!n) {
          cd.spawnFloatingPopup(t.wx ?? t.x + 0.5, t.wy ?? t.y + 0.5, \`Kein Wagen direkt neben dir!\`, \`#cbd5e1\`);
          return;
        }
        let r = oe[n.vehicleIdForHijack] ?? oe.fiat_panda;
        this.pressedKeys.clear();
        rf();
        let i = of(),
          a = document.createElement(\`div\`);
        ((a.className = \`modal-card minigame-modal\`),
          i.appendChild(a),
          (Bd = launchCarHijackMini(a, t, r, { sound: F, weaponsCatalog: de }, (o) => {
            if ((af(), o?.cancelled || !$)) return;
            if (o.success) {
              if (cd.tryHijackNearbyTraffic(e, this.buildSimCallbacks())) {
                let n = Math.max(0, (o.wantedAdd ?? 1) - 1);
                (n > 0 && (t.wantedLevel = Math.min(5, (t.wantedLevel ?? 0) + n)),
                  cd.spawnFloatingPopup(t.wx ?? t.x + 0.5, t.wy ?? t.y + 0.5, o.reason || \`🚗 GEKAPERT!\`, \`#4ade80\`),
                  this.callbacks.onHijackChange?.(oe[cd.getEffectiveVehicleId(t)].name),
                  gu($),
                  vf());
                o.triggerChase && setTimeout(() => {
                  $ && !document.querySelector(\`#plf-modal-backdrop\`) && Pf({
                    reason: \`Alarmanlage beim Kapern von \${r.shortName} ausgelöst!\`,
                    severity: Math.max(1, Math.min(5, t.wantedLevel || 2)),
                    buildingId: \`polizei\`,
                    npcName: \`Kommissar Obermeier\`,
                    npcPortrait: \`obermeier\`,
                  });
                }, 380);
              }
            } else {
              ((t.energy = Math.max(0, t.energy - 12)),
                (t.wantedLevel = Math.min(5, (t.wantedLevel ?? 0) + 1)),
                cd.relocateTrafficCar(n, n.wx, n.wy),
                cd.spawnFloatingPopup(t.wx ?? t.x + 0.5, t.wy ?? t.y + 0.5, o.reason || \`🚨 FEHLGESCHLAGEN!\`, \`#fb7185\`),
                gu($),
                vf());
              o.triggerChase && setTimeout(() => {
                $ && !document.querySelector(\`#plf-modal-backdrop\`) && Pf({
                  reason: \`Fahrer hat beim Klauversuch (\${r.shortName}) sofort die Polizei gerufen!\`,
                  severity: Math.max(1, Math.min(5, t.wantedLevel || 2)),
                  buildingId: \`polizei\`,
                  npcName: \`Kommissar Obermeier\`,
                  npcPortrait: \`obermeier\`,
                });
              }, 380);
            }
          })));
      }`
);

// v1.3-4: Remove forced timeout fail from Werner Stage 1 chalet stealth (An)
assertReplace(
  'Update An briefing bonus text for no time pressure',
  `    s > 0 && l.push(\`⏱️ <strong>Ausdauer-Bonus (Kraft ≥ 90):</strong> +10 Sekunden Extra-Zeit!\`));`,
  `    l.push(\`♾️ <strong>Kein Zeitdruck:</strong> Schleiche in Ruhe durch Werners Chalet!\`));`
);

assertReplace(
  'Show infinity badge in An initial bn-timer',
  `            ⏱️ \${Math.ceil(a)}s`,
  `            ∞ Kein Zeitdruck`
);

assertReplace(
  'Disable timeout failure inside An loop',
  `        if (((a = Math.max(0, a - e)), a <= 0)) {
          be(\`timeout\`);
          return;
        }`,
  `        a = Math.max(1, a);`
);

assertReplace(
  'Keep infinity label in An HUD timer update',
  `          (q.textContent = \`⏱️ \${Math.ceil(a)}s\`),`,
  `          (q.textContent = \`∞ Kein Zeitdruck\`),`
);

// v1.3-5: Wire Papa Helmut & Werner finales to the new emotional v1.3 modules
assertReplace(
  'Wire papa_helmut_endboss to launchHelmutFinale',
  `    case \`papa_helmut_endboss\`:
      Bd = ll(o, r, (e) => {
        s(e.won, \`\${e.headline}\\n\${e.summary}\`);
      });
      break;`,
  `    case \`papa_helmut_endboss\`:
      Bd = launchHelmutFinale(o, r, { showBriefing: We, portraits: k, sound: F }, (e) => {
        s(e.won, \`\${e.headline}\\n\${e.summary}\`);
      });
      break;`
);

assertReplace(
  'Wire werner_endboss_finale to launchWernerFinale',
  `    case \`werner_endboss_finale\`:
      Bd = ul(o, r, (e) => {
        s(e.won, \`\${e.headline}\\n\${e.summary}\`);
      });
      break;`,
  `    case \`werner_endboss_finale\`:
      Bd = launchWernerFinale(o, r, { runChaletStealth: An, showBriefing: We, portraits: k, sound: F }, (e) => {
        (e.won && gu($), s(e.won, \`\${e.headline}\\n\${e.summary}\`));
      });
      break;`
);

// ===== v1.4 PATCHES =====

// v1.4-1: Zentrale Settings – Add universal 2P Keybindings button
assertReplace(
  'Add 2P Keybindings button in Zentrale Settings tab',
  `            <button id="ts-open-rules" class="btn">📖 Spielanleitung</button>`,
  `            <button id="ts-open-keybindings" class="btn btn-amber">⌨️ Steuerung (2P) anpassen</button>
            <button id="ts-open-rules" class="btn">📖 Spielanleitung</button>`
);

assertReplace(
  'Bind #ts-open-keybindings button in Zentrale mf()',
  `        x.querySelector(\`#ts-open-rules\`)?.addEventListener(\`click\`, () => {
          Lf(() => mf(n, !1, \`settings\`));
        }),`,
  `        x.querySelector(\`#ts-open-keybindings\`)?.addEventListener(\`click\`, () => {
          openKeybindingsModal(\`little_fighter\`);
        }),
        x.querySelector(\`#ts-open-rules\`)?.addEventListener(\`click\`, () => {
          Lf(() => mf(n, !1, \`settings\`));
        }),`
);

// v1.4-2: Bomberman customizable 2P keybindings
assertReplace(
  'Add Steuerung button to Bomberman header',
  `          <button type="button" id="bm-restart-btn" class="btn" style="padding:6px 11px; font-size:12.5px;">
            🔄 Neu [R]
          </button>`,
  `          <button type="button" id="bm-keys-btn" class="btn" style="padding:6px 11px; font-size:12.5px;">
            ⌨️ Steuerung
          </button>
          <button type="button" id="bm-restart-btn" class="btn" style="padding:6px 11px; font-size:12.5px;">
            🔄 Neu [R]
          </button>`
);

assertReplace(
  'Use customizable keybindings for Bomberman movement',
  `        (s === \`1p\`
          ? ((R.has(\`KeyA\`) || R.has(\`ArrowLeft\`)) && --n,
            (R.has(\`KeyD\`) || R.has(\`ArrowRight\`)) && (n += 1),
            (R.has(\`KeyW\`) || R.has(\`ArrowUp\`)) && --r,
            (R.has(\`KeyS\`) || R.has(\`ArrowDown\`)) && (r += 1))
          : t.slot === 1
            ? (R.has(\`KeyA\`) && --n, R.has(\`KeyD\`) && (n += 1), R.has(\`KeyW\`) && --r, R.has(\`KeyS\`) && (r += 1))
            : (R.has(\`ArrowLeft\`) && --n,
              R.has(\`ArrowRight\`) && (n += 1),
              R.has(\`ArrowUp\`) && --r,
              R.has(\`ArrowDown\`) && (r += 1)),`,
  `        let _bmKb = getGameBindings(\`bomberman\`);
        (s === \`1p\`
          ? ((R.has(_bmKb.p1.left) || R.has(\`arrowleft\`)) && --n,
            (R.has(_bmKb.p1.right) || R.has(\`arrowright\`)) && (n += 1),
            (R.has(_bmKb.p1.up) || R.has(\`arrowup\`)) && --r,
            (R.has(_bmKb.p1.down) || R.has(\`arrowdown\`)) && (r += 1))
          : t.slot === 1
            ? (R.has(_bmKb.p1.left) && --n, R.has(_bmKb.p1.right) && (n += 1), R.has(_bmKb.p1.up) && --r, R.has(_bmKb.p1.down) && (r += 1))
            : (R.has(_bmKb.p2.left) && --n,
              R.has(_bmKb.p2.right) && (n += 1),
              R.has(_bmKb.p2.up) && --r,
              R.has(_bmKb.p2.down) && (r += 1)),`
);

assertReplace(
  'Use customizable keybindings for Bomberman keydown/keyup & bind #bm-keys-btn',
  `    let ye = (e) => {
        let t = document.activeElement?.tagName;
        t !== \`INPUT\` &&
          t !== \`TEXTAREA\` &&
          ((e.code === \`ArrowUp\` ||
            e.code === \`ArrowDown\` ||
            e.code === \`ArrowLeft\` ||
            e.code === \`ArrowRight\` ||
            e.code === \`Space\`) &&
            e.preventDefault(),
          R.add(e.code),
          e.repeat ||
            (e.code === \`KeyM\`
              ? (e.preventDefault(), ve())
              : e.code === \`KeyR\`
                ? (e.preventDefault(), F.click(), ee())
                : s === \`1p\`
                  ? e.code === \`Space\` || e.code === \`Enter\`
                    ? (e.preventDefault(), ae(1))
                    : e.code === \`KeyE\` && (e.preventDefault(), J(1))
                  : e.code === \`Space\`
                    ? (e.preventDefault(), ae(1))
                    : e.code === \`KeyE\`
                      ? (e.preventDefault(), J(1))
                      : e.code === \`Enter\`
                        ? (e.preventDefault(), ae(2))
                        : (e.code === \`ShiftRight\` || e.code === \`Backspace\`) && (e.preventDefault(), J(2))));
      },
      be = (e) => {
        R.delete(e.code);
      },`,
  `    let ye = (e) => {
        if (isRebindingOpen()) return;
        let t = document.activeElement?.tagName;
        let _k = normalizeKey(e);
        let _bmKb = getGameBindings(\`bomberman\`);
        t !== \`INPUT\` &&
          t !== \`TEXTAREA\` &&
          ((_k === \`arrowup\` || _k === \`arrowdown\` || _k === \`arrowleft\` || _k === \`arrowright\` || _k === \` \`) &&
            e.preventDefault(),
          R.add(_k),
          e.repeat ||
            (_k === \`m\`
              ? (e.preventDefault(), ve())
              : _k === \`r\`
                ? (e.preventDefault(), F.click(), ee())
                : s === \`1p\`
                  ? _k === _bmKb.p1.bomb || _k === \`enter\`
                    ? (e.preventDefault(), ae(1))
                    : _k === _bmKb.p1.remote && (e.preventDefault(), J(1))
                  : _k === _bmKb.p1.bomb
                    ? (e.preventDefault(), ae(1))
                    : _k === _bmKb.p1.remote
                      ? (e.preventDefault(), J(1))
                      : _k === _bmKb.p2.bomb
                        ? (e.preventDefault(), ae(2))
                        : (_k === _bmKb.p2.remote || _k === \`backspace\`) && (e.preventDefault(), J(2))));
      },
      be = (e) => {
        R.delete(normalizeKey(e));
      },`
);

assertReplace(
  'Bind Bomberman #bm-keys-btn click',
  `    (V.addEventListener(\`click\`, () => ve()),`,
  `    (e.querySelector(\`#bm-keys-btn\`)?.addEventListener(\`click\`, () => { R.clear(); openKeybindingsModal(\`bomberman\`); }),
      V.addEventListener(\`click\`, () => ve()),`
);

// v1.4-3: Auto-Sprint (Wiesn-Autoscooter-Derby) customizable 2P keybindings
assertReplace(
  'Add Steuerung button to Auto-Sprint header',
  `      <button id="as-mode-btn" class="btn btn-amber">👥 Live 2P (WASD + Pfeile): AN</button>`,
  `      <div style="display:flex; gap:6px; align-items:center;">
        <button id="as-keys-btn" class="btn" style="font-size:13px;">⌨️ Steuerung</button>
        <button id="as-mode-btn" class="btn btn-amber">👥 Live 2P: AN</button>
      </div>`
);

assertReplace(
  'Bind Auto-Sprint #as-keys-btn and normalizeKey',
  `  let L = (e) => {
      ([\`ArrowUp\`, \`ArrowDown\`, \`ArrowLeft\`, \`ArrowRight\`, \` \`, \`Enter\`].includes(e.key) &&
        (c === \`play\` || e.key !== \`Enter\`) &&
        e.preventDefault(),
        (e.key === \`Enter\` || e.key === \` \`) && (c === \`intro\` || c === \`done\`)
          ? (e.preventDefault(), O.click())
          : (e.key === \`m\` || e.key === \`M\`) && c === \`intro\`
            ? D.click()
            : f.add(e.key.toLowerCase()));
    },
    R = (e) => {
      f.delete(e.key.toLowerCase());
    };
  (window.addEventListener(\`keydown\`, L), window.addEventListener(\`keyup\`, R));`,
  `  let L = (e) => {
      if (isRebindingOpen()) return;
      let _k = normalizeKey(e);
      ([\`arrowup\`, \`arrowdown\`, \`arrowleft\`, \`arrowright\`, \` \`, \`enter\`].includes(_k) &&
        (c === \`play\` || _k !== \`enter\`) &&
        e.preventDefault(),
        (_k === \`enter\` || _k === \` \`) && (c === \`intro\` || c === \`done\`)
          ? (e.preventDefault(), O.click())
          : _k === \`m\` && c === \`intro\`
            ? D.click()
            : f.add(_k));
    },
    R = (e) => {
      f.delete(normalizeKey(e));
    };
  e.querySelector(\`#as-keys-btn\`)?.addEventListener(\`click\`, () => { f.clear(); openKeybindingsModal(\`auto_sprint\`); });
  (window.addEventListener(\`keydown\`, L), window.addEventListener(\`keyup\`, R));`
);

assertReplace(
  'Use customizable keybindings for Auto-Sprint P1 & P2 controls',
  `              : n.id === \`prollo\` && (s || t === \`prollo\`)
                ? B(
                    n,
                    e,
                    f.has(\`w\`) || (!s && f.has(\`arrowup\`)),
                    f.has(\`s\`) || (!s && f.has(\`arrowdown\`)),
                    f.has(\`a\`) || (!s && f.has(\`arrowleft\`)),
                    f.has(\`d\`) || (!s && f.has(\`arrowright\`)),
                    s ? f.has(\` \`) : f.has(\` \`) || f.has(\`shift\`) || f.has(\`enter\`),
                    r
                  )
                : n.id === \`mausi\` && (s || t === \`mausi\`)
                  ? B(
                      n,
                      e,
                      f.has(\`arrowup\`) || (!s && f.has(\`w\`)),
                      f.has(\`arrowdown\`) || (!s && f.has(\`s\`)),
                      f.has(\`arrowleft\`) || (!s && f.has(\`a\`)),
                      f.has(\`arrowright\`) || (!s && f.has(\`d\`)),
                      s ? f.has(\`shift\`) || f.has(\`enter\`) : f.has(\` \`) || f.has(\`shift\`) || f.has(\`enter\`),
                      i
                    )`,
  `              : n.id === \`prollo\` && (s || t === \`prollo\`)
                ? (() => { let _kb = getGameBindings(\`auto_sprint\`); return B(
                    n, e,
                    f.has(_kb.p1.up) || (!s && f.has(\`arrowup\`)),
                    f.has(_kb.p1.down) || (!s && f.has(\`arrowdown\`)),
                    f.has(_kb.p1.left) || (!s && f.has(\`arrowleft\`)),
                    f.has(_kb.p1.right) || (!s && f.has(\`arrowright\`)),
                    s ? f.has(_kb.p1.boost) : f.has(_kb.p1.boost) || f.has(\`shift\`) || f.has(\`enter\`),
                    r
                  ); })()
                : n.id === \`mausi\` && (s || t === \`mausi\`)
                  ? (() => { let _kb = getGameBindings(\`auto_sprint\`); return B(
                      n, e,
                      f.has(_kb.p2.up) || (!s && f.has(_kb.p1.up)),
                      f.has(_kb.p2.down) || (!s && f.has(_kb.p1.down)),
                      f.has(_kb.p2.left) || (!s && f.has(_kb.p1.left)),
                      f.has(_kb.p2.right) || (!s && f.has(_kb.p1.right)),
                      s ? f.has(_kb.p2.boost) || f.has(\`shift\`) : f.has(_kb.p1.boost) || f.has(\`shift\`) || f.has(\`enter\`),
                      i
                    ); })()`
);

// v1.4-4: Math-Blitz customizable 2P buzzer keys
assertReplace(
  'Add Steuerung button to Math-Blitz header',
  `        <span class="action-tag" id="mb-round-tag" style="color:#fde047;">📝 Runde: 1 / 5</span>`,
  `        <div style="display:flex; gap:6px; align-items:center;">
          <button type="button" id="mb-keys-btn" class="btn" style="padding:4px 10px; font-size:12px;">⌨️ Steuerung</button>
          <span class="action-tag" id="mb-round-tag" style="color:#fde047;">📝 Runde: 1 / 5</span>
        </div>`
);

assertReplace(
  'Use customizable buzzer keys in Math-Blitz',
  `              : e.repeat ||
                (t === \`1\`
                  ? N(!0, 0)
                  : t === \`2\`
                    ? N(!0, 1)
                    : t === \`3\`
                      ? N(!0, 2)
                      : t === \`4\`
                        ? N(!0, 3)
                        : a
                          ? t === \`7\` || t === \`arrowleft\`
                            ? N(!1, 0)
                            : t === \`8\` || t === \`arrowup\`
                              ? N(!1, 1)
                              : t === \`9\` || t === \`arrowdown\`
                                ? N(!1, 2)
                                : (t === \`0\` || t === \`arrowright\`) && N(!1, 3)
                          : t === \`arrowleft\`
                            ? N(!0, 0)
                            : t === \`arrowup\`
                              ? N(!0, 1)
                              : t === \`arrowdown\`
                                ? N(!0, 2)
                                : t === \`arrowright\` && N(!0, 3)));`,
  `              : !isRebindingOpen() && !e.repeat && (() => {
                  let _mk = getGameBindings(\`math_blitz\`);
                  let _nk = normalizeKey(e);
                  if (_nk === _mk.p1.opt1) N(!0, 0);
                  else if (_nk === _mk.p1.opt2) N(!0, 1);
                  else if (_nk === _mk.p1.opt3) N(!0, 2);
                  else if (_nk === _mk.p1.opt4) N(!0, 3);
                  else if (a) {
                    if (_nk === _mk.p2.opt1 || _nk === \`arrowleft\`) N(!1, 0);
                    else if (_nk === _mk.p2.opt2 || _nk === \`arrowup\`) N(!1, 1);
                    else if (_nk === _mk.p2.opt3 || _nk === \`arrowdown\`) N(!1, 2);
                    else if (_nk === _mk.p2.opt4 || _nk === \`arrowright\`) N(!1, 3);
                  } else {
                    if (_nk === \`arrowleft\`) N(!0, 0);
                    else if (_nk === \`arrowup\`) N(!0, 1);
                    else if (_nk === \`arrowdown\`) N(!0, 2);
                    else if (_nk === \`arrowright\`) N(!0, 3);
                  }
                })());`
);

assertReplace(
  'Bind Math-Blitz #mb-keys-btn click',
  `        T.addEventListener(\`pointerdown\`, I),`,
  `        e.querySelector(\`#mb-keys-btn\`)?.addEventListener(\`click\`, () => openKeybindingsModal(\`math_blitz\`)),
        T.addEventListener(\`pointerdown\`, I),`
);

// ===== v1.5 PATCHES =====

// v1.5-1: Add Loopz / Pipe Dream minigame at Christiane (Heidelberg) & Monika (Hunding)
assertReplace(
  'Add Pipe Dream / Loopz menu entry at Christiane (Heidelberg)',
  `          customChallenge: { type: \`moving_mix\` },
        },`,
  `          customChallenge: { type: \`moving_mix\` },
        },
        {
          id: \`pipe_dream_christiane\`,
          activityId: \`pipe_dream_christiane\`,
          title: \`🔧 Christianes Espresso-Rohrpost (Loopz / Pipe Dream)\`,
          desc: \`Verbinde die Kupferrohre quer durch den Heidelberger Musiksalon – Kreuzrohre doppelt nutzen (+300 Bonus)!\`,
          tag: \`-12 En. · 🔧 PIPE DREAM\`,
          badges: [
            { text: \`⚡ -12 En.\`, tone: \`neutral\` },
            { text: \`❤️ +245 & 🧠 +5\`, tone: \`emerald\` },
            { text: \`💚 +180 €\`, tone: \`ocean\` },
          ],
          cutsceneOneLiner: \`„Bevor der Espresso kalt wird – verlegt mir schnell die glänzende Kupfer-Rohrpost!“\`,
          disabled: r.energy < 12,
          customChallenge: { type: \`pipe_dream\`, host: \`christiane\` },
        },`
);

assertReplace(
  'Add Pipe Dream / Loopz menu entry at Monika (Hunding)',
  `          customChallenge: { type: \`friend_quest\`, questId: \`oma_thea_memory\` },
        },`,
  `          customChallenge: { type: \`friend_quest\`, questId: \`oma_thea_memory\` },
        },
        {
          id: \`pipe_dream_monika\`,
          activityId: \`pipe_dream_monika\`,
          title: \`🫖 Monikas Tee- & Tupper-Rohrpost (Loopz / Pipe Dream)\`,
          desc: \`Leite den dampfenden Kräutertee sicher durch die Kupferleitungen in die Thermoskanne!\`,
          tag: \`-12 En. · 🔧 LOOPZ\`,
          badges: [
            { text: \`⚡ -12 En.\`, tone: \`neutral\` },
            { text: \`❤️ +245 & 🧠 +5\`, tone: \`emerald\` },
            { text: \`💚 +180 €\`, tone: \`ocean\` },
          ],
          cutsceneOneLiner: \`„Ohne heißes Tässchen Tee gehst du mir nicht raus – schnell, das Ventil dreht sich!“\`,
          disabled: r.energy < 12,
          customChallenge: { type: \`pipe_dream\`, host: \`monika\` },
        },`
);

assertReplace(
  'Wire pipe_dream customChallenge dispatcher',
  `    case \`dstroy_arena\`:`,
  `    case \`pipe_dream\`:
      Bd = launchPipeDream(o, { host: n.host || 'christiane', difficulty: r.stats.hirn >= 75 ? 1 : 2 }, { showBriefing: We, portraits: k, sound: F }, (res) => { s(res.won, res.summary); });
      break;
    case \`dstroy_arena\`:`
);

assertReplace(
  'Add Hu() outcomes for pipe_dream_christiane and pipe_dream_monika',
  `    case \`dstroy_retro_arena\`:`,
  `    case \`pipe_dream_christiane\`:
    case \`pipe_dream_monika\`:
      i.energy = Math.max(0, i.energy - 12);
      if (!r) return (i.stats.hirn = Math.min(100, i.stats.hirn + 2), { speaker: t.npcName, portrait: t.npcPortrait, headline: '🔧 Rohrbruch knapp vor dem Ziel (+2 Hirn)', text: 'Mit [F] Turbo und Kreuzrohren klappt es beim nächsten Versuch!' });
      i.stats.hirn = Math.min(100, i.stats.hirn + 5); i.cleanMoney += 180;
      return { speaker: i.name, portrait: i.portrait, headline: \`🔧☕ LOOPZ / PIPE DREAM GESCHAFFT! (+180 € 💚, +5 Hirn & +\${hu(e, i, 245)} ❤️)\`, text: 'Perfekte Kupfer-Rohrpost ohne einen einzigen Tropfen Verlust!' };
    case \`dstroy_retro_arena\`:`
);

// v1.5-2: Relocate all 3 airports OFF the middle of the roads to the roadside!
// airport_muc:  (14,13) -> (13,14)
// airport_ost:  (32,3)  -> (32,2)
// airport_sued: (24,20) -> (24,22)
assertReplace(
  'Move airport_ost off road in H grid (32,3 -> 32,2)',
  `    \`^...#...#..#.....#....~~~.....#...#..^\`,
    \`....##HHHHHHHHHHHHHHHH===HHHH###A##...\`,`,
  `    \`^...#...#..#.....#....~~~.....#.A.#..^\`,
    \`....##HHHHHHHHHHHHHHHH===HHHH######...\`,`
);

assertReplace(
  'Move airport_muc off road in H grid (14,13 -> 13,14)',
  `    \`..#....#...###A#..~~~..######.........\`,
    \`..##########......~~~.................\`,`,
  `    \`..#....#...#####..~~~..######.........\`,
    \`..##########.A....~~~.................\`,`
);

assertReplace(
  'Move airport_sued off road in H grid (24,20 -> 24,22)',
  `    \`^^^^,#,,,,,,,,,#,,,,,,,,A,,,,,,#,^^^^^\`,
    \`^^^^,###########################,^^^^^\`,
    \`^^^^^,,,,,,,,,,,,,,,,,,,,,,,,,,,^^^^^^\`,`,
  `    \`^^^^,#,,,,,,,,,#,,,,,,,,,,,,,,,#,^^^^^\`,
    \`^^^^,###########################,^^^^^\`,
    \`^^^^^,,,,,,,,,,,,,,,,,,,A,,,,,,,^^^^^^\`,`
);

assertReplace(
  'Move airport_muc/ost/sued coordinates in G array',
  `    { id: \`airport_muc\`, name: \`Flughafen München (MUC)\`, shortName: \`Flughafen MUC\`, x: 14, y: 13, ticketPrice: 130 },
    {
      id: \`airport_ost\`,
      name: \`Regionalflugplatz Deggendorf / Bayerischer Wald\`,
      shortName: \`Flugplatz Deggendorf\`,
      x: 32,
      y: 3,
      ticketPrice: 130,
    },
    {
      id: \`airport_sued\`,
      name: \`Küsten-Piste Praia do Barranco (Algarve / Portugal)\`,
      shortName: \`Piste Barranco Süd\`,
      x: 24,
      y: 20,
      ticketPrice: 150,
    },`,
  `    { id: \`airport_muc\`, name: \`Flughafen München (MUC)\`, shortName: \`Flughafen MUC\`, x: 13, y: 14, ticketPrice: 130 },
    {
      id: \`airport_ost\`,
      name: \`Regionalflugplatz Deggendorf / Bayerischer Wald\`,
      shortName: \`Flugplatz Deggendorf\`,
      x: 32,
      y: 2,
      ticketPrice: 130,
    },
    {
      id: \`airport_sued\`,
      name: \`Küsten-Piste Praia do Barranco (Algarve / Portugal)\`,
      shortName: \`Piste Barranco Süd\`,
      x: 24,
      y: 22,
      ticketPrice: 150,
    },`
);

assertReplace(
  'Move airport_muc building tile in ee',
  `      tileX: 14,
      tileY: 13,`,
  `      tileX: 13,
      tileY: 14,`
);

assertReplace(
  'Move airport_ost building tile in ee',
  `      tileX: 32,
      tileY: 3,`,
  `      tileX: 32,
      tileY: 2,`
);

assertReplace(
  'Move airport_sued building tile in ee',
  `      tileX: 24,
      tileY: 20,`,
  `      tileX: 24,
      tileY: 22,`
);

// v1.3-6 / v1.4 / v1.5: Init Gamepad controller support & expose __PLF_API__ verification hook at EOF
assertReplace(
  'Init Gamepad support and expose __PLF_API__ verification hook at EOF',
  `    (Bd = tf(i, {
      onBack: () => {
        ((Jd = \`home\`), ff());
      },
    })));
}
ff();`,
  `    (Bd = tf(i, {
      onBack: () => {
        ((Jd = \`home\`), ff());
      },
    })));
}
window.__PLF_API__ = {
  getState: () => $,
  getMapGrid: () => H,
  getAirports: () => G,
  getWeapons: () => de,
  getWeaponOrder: () => fe,
  getWeaponImages: () => j,
  getBuildings: () => ee,
  getGangCatalog: () => GANG_CATALOG,
  getGangPortrait: (id) => getGangPortrait(id, k),
  getLocationRecruits: (locId, month) => getLocationRecruits(locId, month, $ ? fu($) : null),
  getGamepadStatus: () => window.__PLF_GAMEPAD__ ?? null,
  getKeybindings: (gameId) => getGameBindings(gameId),
  openKeybindingsTest: (gameId = 'little_fighter') => openKeybindingsModal(gameId),
  openZentrale: (tab = 'overview') => mf(!1, !1, tab),
  openRules: () => Lf(),
  openBuilding: (id) => { let b = ee.find((x) => x.id === id); b && Cf(b); },
  pickPoliceQuestion: (vid, vname, pname) => pickPoliceQuestion(vid, vname, pname),
  hireForTest: (id) => { if (!$) return null; return hireGangMember(fu($), id); },
  launchGangCombatTest: (opts = {}) => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchGangCombat(card, fu($), opts, { weaponsCatalog: de, weaponImages: j, drawCharacter: Tt, sound: F }, (res) => { window.__PLF_LAST_COMBAT__ = res; af(); });
    return true;
  },
  launchHijackTest: (vehicleId = 'porsche_911') => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchCarHijackMini(card, fu($), oe[vehicleId] || oe.fiat_panda, { sound: F, weaponsCatalog: de }, (res) => { window.__PLF_LAST_HIJACK__ = res; af(); });
    return true;
  },
  launchHelmutTest: () => {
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
  },
  launchLittleFighterTest: (twoPlayer = true) => {
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchLittleFighterArena(card, { twoPlayer }, { showBriefing: We, portraits: k, sound: F }, () => af());
    return true;
  },
  launchDstroyTest: () => {
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchDstroyArena(card, { twoPlayer: false }, { showBriefing: We, sound: F }, () => af());
    return true;
  },
  launchDoodleJumpTest: () => {
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchDoodleJumpRooftop(card, { playerId: 'prollo' }, { showBriefing: We, sound: F }, () => af());
    return true;
  },
  launchAirhockeyTest: () => {
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchAirhockeyPong(card, { twoPlayer: false }, { showBriefing: We, sound: F }, () => af());
    return true;
  },
  launchCurveFeverTest: () => {
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchCurveFever(card, { twoPlayer: false }, { showBriefing: We, sound: F }, () => af());
    return true;
  },
  launchPinballTest: (scenario = 'mediamarkt_8bit') => {
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchRetroPinball(card, { scenario, difficulty: 1, activePlayerId: 'prollo' }, { showBriefing: We, portraits: k, sound: F }, (res) => { window.__PLF_LAST_PINBALL__ = res; af(); });
    return true;
  },
  launchPipeDreamTest: (host = 'christiane') => {
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchPipeDream(card, { host, difficulty: 1 }, { showBriefing: We, portraits: k, sound: F }, (res) => { window.__PLF_LAST_PIPEDREAM__ = res; af(); });
    return true;
  },
  launchPoliceFightTest: (faction = 'oma', sev = 2) => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = Di(card, fu($), sev, Wl(fu($)), (res) => { window.__PLF_LAST_POLICE__ = res; af(); }, { title: 'TEST FIGHT', enemyLabel: 'Test', badgeEmoji: '👵', faction });
    return true;
  },
  launchShootoutTest: () => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = Lr(card, fu($), { kind: 'tactical_shootout', title: 'TEST SHOOTOUT', subtitle: 'Gang Auto-Fire', statLabel: 'Kraft', statValue: 65 }, (res) => { window.__PLF_LAST_SHOOTOUT__ = res; af(); });
    return true;
  },
  launchWormsTest: () => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = Al(card, fu($).id, $.players[0], $.players[1], true, (res) => { window.__PLF_LAST_WORMS__ = res; af(); });
    return true;
  },
  launchWormsUnarmedTest: () => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    let p0 = { ...$.players[0], weapons: ['faust'] };
    let p1 = { ...$.players[1], weapons: ['faust'] };
    Bd = Al(card, 'prollo', p0, p1, true, (res) => { window.__PLF_LAST_WORMS__ = res; af(); });
    return true;
  },
};
initGamepadSupport();
ff();`
);

fs.writeFileSync(OUT_PATH, code, 'utf8');
console.log(`\nALL ${applied} PATCHES APPLIED CLEANLY -> ${OUT_PATH}`);
