// Project Love Fighter v3.11 — Complete Vehicle Relaunch (23 Optimized GLB Vehicles & Pop-Art UI)
// Applied automatically during `npm run build` right after `apply_v3_10_patches.mjs`.
// Never modifies `src/legacyGame.orig.js`.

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
  throw new Error(`[apply_v3_11_vehicles_patches] FAILED to find anchor for "${name}"`);
}

function replaceAllExact(name, search, replacement) {
  if (src.includes(search)) {
    src = src.replaceAll(search, replacement);
    applied.push(name);
    return true;
  }
  if (replacement && src.includes(replacement)) {
    applied.push(`${name} (already applied)`);
    return true;
  }
  throw new Error(`[apply_v3_11_vehicles_patches] FAILED to find anchor for "${name}"`);
}

// 1. Top import of central vehicle registry helpers
replaceExact(
  'import vehicleRegistry helpers',
  `import { LEGACY_IMAGES } from './assets/legacyImages.js';`,
  `import { LEGACY_IMAGES } from './assets/legacyImages.js';
import {
  VEHICLE_CATALOG,
  VEHICLE_ORDER,
  VEHICLE_REGISTRY,
  VEHICLE_PREVIEW_URLS,
  resolveValidVehicleId,
  pickWeightedTrafficSpec,
} from './core/vehicleRegistry.js';`
);

// 2. Replace legacy vehicle preview image map `var e = { ... },`
replaceExact(
  'replace preview map e with VEHICLE_PREVIEW_URLS',
  `var e = {
    foot: \`data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20160%20100%22%3E%0A%20%20%20%20%20%20%3Crect%20width%3D%22160%22%20height%3D%22100%22%20fill%3D%22%231e293b%22%2F%3E%0A%20%20%20%20%20%20%3Ctext%20x%3D%2280%22%20y%3D%2258%22%20font-size%3D%2246%22%20text-anchor%3D%22middle%22%3E%F0%9F%91%9F%3C%2Ftext%3E%0A%20%20%20%20%3C%2Fsvg%3E\`,
    fahrrad: LEGACY_IMAGES[0],
    opel_corsa_b: LEGACY_IMAGES[1],
    vw_golf_3: LEGACY_IMAGES[2],
    mazda_mx5: LEGACY_IMAGES[3],
    vw_eos: LEGACY_IMAGES[4],
    bmw_e36: LEGACY_IMAGES[5],
    ford_mustang: LEGACY_IMAGES[6],
    porsche_911: LEGACY_IMAGES[7],
    jaguar_ftype: LEGACY_IMAGES[8],
    ferrari_testarossa: LEGACY_IMAGES[9],
    lamborghini_diablo: LEGACY_IMAGES[10],
    ferrari_f40: LEGACY_IMAGES[11],
    audi_etron_gt_rs: LEGACY_IMAGES[12],
    lotus_esprit_v8: LEGACY_IMAGES[13],
    go_kart: LEGACY_IMAGES[14],
    jaguar_xe: LEGACY_IMAGES[15],
    dodge_challenger: LEGACY_IMAGES[16],
  },`,
  `var e = { ...VEHICLE_PREVIEW_URLS },`
);

// 3. Replace vehicle catalog oe, order se, stock picker ce, effective id le, steps ue
{
  const startAnchor = `var oe = {\n    foot: {`;
  const endAnchor = `var de = {`;
  const replacement = `var oe = { ...VEHICLE_CATALOG },
  se = [...VEHICLE_ORDER];
function ce(e = se.length, t) {
  return [...se];
}
function le(e) {
  return resolveValidVehicleId(e?.hijackedVehicleId ?? e?.vehicleId, \`foot\`);
}
function ue(e) {
  let t = le(e),
    n = (oe[t] ?? oe.foot).steps;
  if (t === \`foot\`) return n;
  let i = e.subwooferUpgraded ? 3 : 0,
    a = e.albertTuningBonus ?? 0;
  return n + i + a;
}
`;
  const sIdx = src.indexOf(startAnchor);
  const eIdx = sIdx >= 0 ? src.indexOf(endAnchor, sIdx) : -1;
  if (sIdx >= 0 && eIdx > sIdx) {
    src = src.slice(0, sIdx) + replacement + src.slice(eIdx);
    applied.push('replace oe/se/ce/le/ue with VEHICLE_CATALOG');
  } else if (src.includes('var oe = { ...VEHICLE_CATALOG },')) {
    applied.push('replace oe/se/ce/le/ue with VEHICLE_CATALOG (already applied)');
  } else {
    throw new Error('[apply_v3_11_vehicles_patches] FAILED to locate oe..de block');
  }
}

// 4. Replace legacy vehicle ID checks in Ot() 2D top-down car renderer
replaceExact(
  'Ot() 2D car renderer uses vehicleRegistry classes',
  `  if (i === \`fahrrad\`) {
    Et(e, t, n, r, a, c, o.steer ?? 0, u);
    return;
  }
  if (i === \`go_kart\`) {
    Dt(e, t, n, r, a, o.steer ?? 0, l, s, u);
    return;
  }
  let f = oe[i] ?? oe.opel_corsa_b,
    p = f.id,
    m = p === \`opel_corsa_b\` || p === \`vw_golf_3\` || p === \`mazda_mx5\`,
    h =
      p === \`ferrari_testarossa\` ||
      p === \`lamborghini_diablo\` ||
      p === \`porsche_911\` ||
      p === \`ferrari_f40\` ||
      p === \`lotus_esprit_v8\`,
    g = p === \`vw_eos\` || p === \`mazda_mx5\`,
    _ = p === \`audi_etron_gt_rs\`,
    v = m ? 25 : h ? 31 : p === \`dodge_challenger\` ? 30.5 : 29,
    y = m ? 13 : h ? 15.8 : p === \`dodge_challenger\` ? 15 : 14.4,
    b = () => {
      if (p === \`lotus_esprit_v8\` || p === \`ferrari_f40\`) {
        let t = p === \`lotus_esprit_v8\` ? y - 4.2 : y - 3.2,`,
  `  let _resId = resolveValidVehicleId(i, \`renault_logan\`),
    f = oe[_resId] ?? oe.renault_logan,
    p = f.id,
    _cls = f.trafficClass || \`sedan\`,
    m = _cls === \`compact\` || _cls === \`van\`,
    h = _cls === \`super\`,
    g = !1,
    _ = !1,
    v = _cls === \`truck\` ? 34 : m ? 25 : h ? 31 : _cls === \`suv\` ? 30.5 : 29,
    y = _cls === \`truck\` ? 16.5 : m ? 13 : h ? 15.8 : _cls === \`suv\` ? 15 : 14.4,
    b = () => {
      if (p === \`lamborghini_diablo_sv\` || p === \`hoonicorn_v2\`) {
        let t = p === \`lamborghini_diablo_sv\` ? y - 3.6 : y - 2.8,`
);

replaceExact(
  'Ot() exhaust count uses chaseBonus/trafficClass',
  `  let w =
    p === \`ford_mustang\` ||
    p === \`porsche_911\` ||
    p === \`jaguar_ftype\` ||
    p === \`ferrari_testarossa\` ||
    p === \`lamborghini_diablo\` ||
    p === \`lotus_esprit_v8\` ||
    p === \`dodge_challenger\` ||
    p === \`bmw_e36\`;
  ((e.fillStyle = \`#cbd5e1\`), (e.strokeStyle = \`#090d16\`), (e.lineWidth = 1.5));
  let T = _ ? [] : p === \`ferrari_f40\` ? [-3.6, 0, 3.6] : w ? [-6.5, 6.5] : [-6];`,
  `  let w = (f.chaseBonus ?? 0) >= 60;
  ((e.fillStyle = \`#cbd5e1\`), (e.strokeStyle = \`#090d16\`), (e.lineWidth = 1.5));
  let T = p === \`hoonicorn_v2\` ? [-3.6, 0, 3.6] : w ? [-6.5, 6.5] : [-6];`
);

replaceExact(
  'Ot() body decals updated to new vehicle IDs',
  `    p === \`ford_mustang\`)
  )
    ((e.fillStyle = \`#f59e0b\`),
      e.fillRect(-v, -4.6, v * 2, 3.2),
      e.fillRect(-v, 1.4, v * 2, 3.2),
      (e.fillStyle = \`#18181b\`),
      X(e, 10, -5.5, 11, 11, 2.5),
      e.fill());
  else if (p === \`opel_corsa_b\`)
    ((e.fillStyle = \`#9a3412\`), e.beginPath(), e.arc(-v + 8, -y + 3, 5.5, 0, Math.PI * 2), e.fill());
  else if (p === \`ferrari_testarossa\`) {
    e.fillStyle = \`#111827\`;
    for (let t of [-y + 1, y - 3.5]) e.fillRect(-10, t, 18, 2.5);
    for (let t = -22; t <= -10; t += 3.5) e.fillRect(t, -8, 1.8, 16);
  } else if (p === \`lamborghini_diablo\`)
    ((e.fillStyle = \`#111827\`), e.fillRect(-18, -9, 10, 4), e.fillRect(-18, 5, 10, 4));
  else if (p === \`bmw_e36\`)
    ((e.fillStyle = \`#38bdf8\`), e.fillRect(14, -y, 3, 7), (e.fillStyle = \`#ef4444\`), e.fillRect(17, -y, 3, 7));
  else if (p === \`ferrari_f40\`) {
    e.fillStyle = \`#111827\`;
    for (let t = -v + 8; t <= -12; t += 2.6) e.fillRect(t, -9.5, 1.3, 19);
    for (let t of [-1, 1])
      (e.beginPath(),
        e.moveTo(20, t * 3.2),
        e.lineTo(26, t * 2.2),
        e.lineTo(26, t * 5.2),
        e.closePath(),
        e.fill(),
        e.fillRect(-8, t > 0 ? y - 3 : -y, 12, 3));
  } else if (p === \`audi_etron_gt_rs\`)
    ((e.fillStyle = \`#1f2937\`),
      e.fillRect(-14, -y, 22, 2.4),
      e.fillRect(-14, y - 2.4, 22, 2.4),
      (e.fillStyle = \`#6b7a45\`),
      e.fillRect(12, -y + 3, v - 14, 1.6),
      e.fillRect(12, y - 4.6, v - 14, 1.6));
  else if (p === \`lotus_esprit_v8\`) {
    ((e.strokeStyle = \`rgba(9, 13, 22, 0.55)\`),
      (e.lineWidth = 1.2),
      e.beginPath(),
      e.moveTo(14, -y + 3),
      e.lineTo(v - 1, -3),
      e.moveTo(14, y - 3),
      e.lineTo(v - 1, 3),
      e.stroke(),
      (e.fillStyle = \`#111827\`));
    for (let t = -v + 9; t <= -19; t += 2.6) e.fillRect(t, -6, 1.2, 12);
  } else if (p === \`dodge_challenger\`) {`,
  `    p === \`mustang_fastback\`)
  )
    ((e.fillStyle = \`#f59e0b\`),
      e.fillRect(-v, -4.6, v * 2, 3.2),
      e.fillRect(-v, 1.4, v * 2, 3.2),
      (e.fillStyle = \`#18181b\`),
      X(e, 10, -5.5, 11, 11, 2.5),
      e.fill());
  else if (p === \`renault_logan\`)
    ((e.fillStyle = \`#475569\`), e.beginPath(), e.arc(-v + 8, -y + 3, 5.5, 0, Math.PI * 2), e.fill());
  else if (p === \`mazda_rx7_fd\`) {
    e.fillStyle = \`#111827\`;
    for (let t of [-y + 1, y - 3.5]) e.fillRect(-10, t, 18, 2.5);
    for (let t = -22; t <= -10; t += 3.5) e.fillRect(t, -8, 1.8, 16);
  } else if (p === \`lamborghini_diablo_sv\`)
    ((e.fillStyle = \`#111827\`), e.fillRect(-18, -9, 10, 4), e.fillRect(-18, 5, 10, 4));
  else if (p === \`bmw_e36_m3\`)
    ((e.fillStyle = \`#38bdf8\`), e.fillRect(14, -y, 3, 7), (e.fillStyle = \`#ef4444\`), e.fillRect(17, -y, 3, 7));
  else if (p === \`hoonicorn_v2\`) {
    e.fillStyle = \`#f43f5e\`;
    for (let t = -v + 8; t <= -12; t += 2.6) e.fillRect(t, -9.5, 1.3, 19);
    for (let t of [-1, 1])
      (e.beginPath(),
        e.moveTo(20, t * 3.2),
        e.lineTo(26, t * 2.2),
        e.lineTo(26, t * 5.2),
        e.closePath(),
        e.fill(),
        e.fillRect(-8, t > 0 ? y - 3 : -y, 12, 3));
  } else if (p === \`bmw_e38_cyber\`)
    ((e.fillStyle = \`#1f2937\`),
      e.fillRect(-14, -y, 22, 2.4),
      e.fillRect(-14, y - 2.4, 22, 2.4),
      (e.fillStyle = \`#a3e635\`),
      e.fillRect(12, -y + 3, v - 14, 1.6),
      e.fillRect(12, y - 4.6, v - 14, 1.6));
  else if (p === \`jaguar_project_xe\` || p === \`jaguar_xe_sv_p8\`) {
    ((e.strokeStyle = \`rgba(9, 13, 22, 0.55)\`),
      (e.lineWidth = 1.2),
      e.beginPath(),
      e.moveTo(14, -y + 3),
      e.lineTo(v - 1, -3),
      e.moveTo(14, y - 3),
      e.lineTo(v - 1, 3),
      e.stroke(),
      (e.fillStyle = \`#111827\`));
    for (let t = -v + 9; t <= -19; t += 2.6) e.fillRect(t, -6, 1.2, 12);
  } else if (p === \`hotrod\`) {`
);

replaceExact(
  'Ot() cabin/roof/spoiler checks',
  `(e.fillStyle = p === \`vw_eos\` ? \`#facc15\` : \`#92400e\`),`,
  `(e.fillStyle = \`#92400e\`),`
);
replaceExact(
  'Ot() dark roof check',
  `(e.fillStyle = p === \`jaguar_ftype\` || p === \`audi_etron_gt_rs\` ? \`#111827\` : f.bodyColor),`,
  `(e.fillStyle = p === \`jaguar_project_xe\` || p === \`bmw_e38_cyber\` ? \`#111827\` : f.bodyColor),`
);
replaceExact(
  'Ot() rear wing checks',
  `    (p === \`porsche_911\` || p === \`lamborghini_diablo\`) &&
      (X(e, -v + 1, -y + 1, 6, (y - 1) * 2, 2),
      (e.fillStyle = p === \`lamborghini_diablo\` ? \`#dc2626\` : \`#0f172a\`),
      e.fill(),
      (e.strokeStyle = \`#090d16\`),
      (e.lineWidth = 1.8),
      e.stroke()),
    p === \`ferrari_f40\`)`,
  `    (p === \`porsche_gt3_rs\` || p === \`lamborghini_diablo_sv\`) &&
      (X(e, -v + 1, -y + 1, 6, (y - 1) * 2, 2),
      (e.fillStyle = p === \`lamborghini_diablo_sv\` ? \`#dc2626\` : \`#0f172a\`),
      e.fill(),
      (e.strokeStyle = \`#090d16\`),
      (e.lineWidth = 1.8),
      e.stroke()),
    p === \`hoonicorn_v2\`)`
);
replaceExact(
  'Ot() secondary wing checks',
  `  } else if (p === \`lotus_esprit_v8\`) {
    e.fillStyle = \`#111827\`;
    for (let t of [-7, 7]) e.fillRect(-v + 2.5, t - 0.9, 3, 1.8);
    (X(e, -v + 0.6, -y + 1.2, 3.6, (y - 1.2) * 2, 1.4),
      (e.fillStyle = f.bodyColor),
      e.fill(),
      (e.strokeStyle = \`#090d16\`),
      (e.lineWidth = 1.6),
      e.stroke());
  } else p === \`dodge_challenger\` && ((e.fillStyle = \`#0b0b0f\`), e.fillRect(-v + 1.8, -y + 2, 1.8, (y - 2) * 2));`,
  `  } else if (p === \`jaguar_xe_sv_p8\` || p === \`jaguar_project_xe\`) {
    e.fillStyle = \`#111827\`;
    for (let t of [-7, 7]) e.fillRect(-v + 2.5, t - 0.9, 3, 1.8);
    (X(e, -v + 0.6, -y + 1.2, 3.6, (y - 1.2) * 2, 1.4),
      (e.fillStyle = f.bodyColor),
      e.fill(),
      (e.strokeStyle = \`#090d16\`),
      (e.lineWidth = 1.6),
      e.stroke());
  } else p === \`hotrod\` && ((e.fillStyle = \`#0b0b0f\`), e.fillRect(-v + 1.8, -y + 2, 1.8, (y - 2) * 2));`
);
replaceExact(
  'Ot() remove vw_eos leaky roof droplet',
  `    p === \`vw_eos\` &&
      !o.leakyRoofFixed &&
      Math.sin(s / 260) > 0.25 &&
      ((e.fillStyle = \`#38bdf8\`),
      (e.strokeStyle = \`#090d16\`),
      (e.lineWidth = 1.3),
      e.beginPath(),
      e.arc(-4, -y - 5, 3, 0, Math.PI * 2),
      e.fill(),
      e.stroke()),`,
  `    !1,`
);

// 5. Auto-Sprint dn() defaults
replaceExact(
  'dn() Auto-Sprint default cars',
  `function dn(e, t, n, r = 0, i = 0, a = \`ford_mustang\`, o = \`vw_eos\`) {`,
  `function dn(e, t, n, r = 0, i = 0, a = \`mustang_fastback\`, o = \`mazda_rx7_fd\`) {`
);
replaceExact(
  'dn() Auto-Sprint fallback specs',
  `    v = oe[a] ?? oe.ford_mustang,
    y = oe[o] ?? oe.vw_eos,`,
  `    v = oe[resolveValidVehicleId(a, \`mustang_fastback\`)] ?? oe.mustang_fastback,
    y = oe[resolveValidVehicleId(o, \`mazda_rx7_fd\`)] ?? oe.mazda_rx7_fd,`
);
replaceExact(
  'Auto-Sprint car livery checks',
  `        : n === \`ford_mustang\` || n === \`foot\`
          ? ((E.fillStyle = e.accentColor), E.fillRect(-21, -4.2, 42, 3), E.fillRect(-21, 1.2, 42, 3))
          : n === \`opel_corsa_b\`
            ? ((E.fillStyle = \`#9a3412\`), E.beginPath(), E.arc(-14, -10, 5, 0, Math.PI * 2), E.fill())
            : n === \`bmw_e36\`
              ? ((E.fillStyle = \`#38bdf8\`),
                E.fillRect(8, -14, 3, 8),
                (E.fillStyle = \`#ef4444\`),
                E.fillRect(11, -14, 3, 8))
              : n === \`ferrari_f40\` || n === \`ferrari_testarossa\` || n === \`lamborghini_diablo\`
                ? ((E.fillStyle = \`#111827\`),
                  E.fillRect(-16, -11, 10, 3),
                  E.fillRect(-16, 8, 10, 3),
                  n === \`ferrari_f40\` && (E.fillRect(6, -6, 6, 4), E.fillRect(6, 2, 6, 4)))
                : n === \`dodge_challenger\`
                  ? ((E.fillStyle = \`#090d16\`),
                    E.fillRect(-17, -14, 5, 28),
                    E.fillRect(5, -5.5, 9, 4.2),
                    E.fillRect(5, 1.3, 9, 4.2))
                  : n === \`audi_etron_gt_rs\`
                    ? ((E.fillStyle = \`#38bdf8\`),
                      E.fillRect(14, -10, 4, 20),
                      (E.fillStyle = \`#1e293b\`),
                      E.fillRect(-10, -8, 14, 16))
                    : n === \`lotus_esprit_v8\`
                      ? ((E.fillStyle = \`#fde047\`), E.fillRect(-20, -1.8, 40, 3.6))
                      : n === \`jaguar_xe\`
                        ? ((E.fillStyle = \`#0f172a\`), E.fillRect(13, -7, 6, 14))
                        : n === \`go_kart\`
                          ? ((E.fillStyle = \`#0f172a\`), E.fillRect(-18, -12, 36, 4), E.fillRect(-18, 8, 36, 4))
                          : ((E.fillStyle = e.accentColor), E.fillRect(4, -4, 17, 8)),`,
  `        : n === \`mustang_fastback\` || n === \`foot\`
          ? ((E.fillStyle = e.accentColor), E.fillRect(-21, -4.2, 42, 3), E.fillRect(-21, 1.2, 42, 3))
          : n === \`renault_logan\`
            ? ((E.fillStyle = \`#475569\`), E.beginPath(), E.arc(-14, -10, 5, 0, Math.PI * 2), E.fill())
            : n === \`bmw_e36_m3\`
              ? ((E.fillStyle = \`#38bdf8\`),
                E.fillRect(8, -14, 3, 8),
                (E.fillStyle = \`#ef4444\`),
                E.fillRect(11, -14, 3, 8))
              : n === \`hoonicorn_v2\` || n === \`mazda_rx7_fd\` || n === \`lamborghini_diablo_sv\`
                ? ((E.fillStyle = \`#111827\`),
                  E.fillRect(-16, -11, 10, 3),
                  E.fillRect(-16, 8, 10, 3),
                  n === \`hoonicorn_v2\` && (E.fillRect(6, -6, 6, 4), E.fillRect(6, 2, 6, 4)))
                : n === \`hotrod\`
                  ? ((E.fillStyle = \`#090d16\`),
                    E.fillRect(-17, -14, 5, 28),
                    E.fillRect(5, -5.5, 9, 4.2),
                    E.fillRect(5, 1.3, 9, 4.2))
                  : n === \`bmw_e38_cyber\`
                    ? ((E.fillStyle = \`#a3e635\`),
                      E.fillRect(14, -10, 4, 20),
                      (E.fillStyle = \`#1e293b\`),
                      E.fillRect(-10, -8, 14, 16))
                    : n === \`jaguar_project_xe\` || n === \`jaguar_xe_sv_p8\`
                      ? ((E.fillStyle = \`#fde047\`), E.fillRect(-20, -1.8, 40, 3.6))
                      : n === \`jaguar_xe_2020\`
                        ? ((E.fillStyle = \`#0f172a\`), E.fillRect(13, -7, 6, 14))
                        : n === \`suzuki_carry\`
                          ? ((E.fillStyle = \`#0f172a\`), E.fillRect(-18, -12, 36, 4), E.fillRect(-18, 8, 36, 4))
                          : ((E.fillStyle = e.accentColor), E.fillRect(4, -4, 17, 8)),`
);
replaceExact(
  'Auto-Sprint remove vw_eos towel',
  `      n === \`vw_eos\` && (X(E, -9.5, -7, 7, 14, 2), (E.fillStyle = \`#facc15\`), E.fill()),`,
  ``
);

// 6. Minigame opponent arrays & checks (Kr, bi, Li, exhaust, race)
replaceExact(
  'exhaust particle check line 21575',
  `t.vehicleId !== \`foot\` && t.vehicleId !== \`fahrrad\`)`,
  `t.vehicleId !== \`foot\`)`
);
replaceExact(
  'minigame opponent array Kr',
  `  Kr = [
    \`opel_corsa_b\`,
    \`bmw_e36\`,
    \`vw_eos\`,
    \`jaguar_xe\`,
    \`audi_etron_gt_rs\`,
    \`lotus_esprit_v8\`,
    \`dodge_challenger\`,
    \`porsche_911\`,
  ];`,
  `  Kr = [
    \`renault_logan\`,
    \`vw_golf_gti\`,
    \`bmw_e36_m3\`,
    \`jaguar_xe_2020\`,
    \`mustang_fastback\`,
    \`mazda_rx7_fd\`,
    \`porsche_gt3_rs\`,
    \`lamborghini_diablo_sv\`,
    \`hoonicorn_v2\`,
  ];`
);
replaceExact(
  'chase minigame Qr vehicle flags',
  `  let i = n.hijackedVehicleId ?? n.vehicleId,
    a = oe[i] ?? oe.foot,
    o = i === \`foot\`,
    s = i === \`fahrrad\`,
    c = i === \`go_kart\`,
    l = i === \`audi_etron_gt_rs\`,`,
  `  let i = resolveValidVehicleId(n.hijackedVehicleId ?? n.vehicleId, \`foot\`),
    a = oe[i] ?? oe.foot,
    o = i === \`foot\`,
    s = !1,
    c = i === \`suzuki_carry\`,
    l = !1,`
);
replaceExact(
  'chase minigame V8 sound check',
  `(i === \`ford_mustang\` || i === \`dodge_challenger\` || a.chaseBonus >= 60) &&`,
  `a.chaseBonus >= 65 &&`
);
replaceAllExact(
  'chase minigame dual exhaust check (i)',
  `            i === \`ford_mustang\` ||
            i === \`dodge_challenger\` ||
            i === \`ferrari_f40\` ||
            i === \`lotus_esprit_v8\` ||
            i === \`porsche_911\` ||
            i === \`jaguar_ftype\` ||
            i === \`ferrari_testarossa\` ||
            i === \`lamborghini_diablo\` ||
            i === \`bmw_e36\``,
  `            a.chaseBonus >= 60`
);
replaceExact(
  'chase minigame dual exhaust flame check (i)',
  `        i === \`ford_mustang\` ||
        i === \`dodge_challenger\` ||
        i === \`ferrari_f40\` ||
        i === \`lotus_esprit_v8\` ||
        i === \`porsche_911\` ||
        i === \`jaguar_ftype\` ||
        i === \`ferrari_testarossa\` ||
        i === \`lamborghini_diablo\` ||
        i === \`bmw_e36\``,
  `        a.chaseBonus >= 60`
);
replaceExact(
  'chase civilian car fallback',
  `e.vehicleId ?? \`opel_corsa_b\``,
  `resolveValidVehicleId(e.vehicleId, \`renault_logan\`)`
);
replaceExact(
  'minigame opponent array bi',
  `var bi = [
  \`opel_corsa_b\`,
  \`vw_eos\`,
  \`bmw_e36\`,
  \`jaguar_xe\`,
  \`audi_etron_gt_rs\`,
  \`lotus_esprit_v8\`,
  \`dodge_challenger\`,
  \`porsche_911\`,
  \`ferrari_f40\`,
  \`go_kart\`,
  \`fahrrad\`,
];`,
  `var bi = [
  \`renault_logan\`,
  \`vw_golf_gti\`,
  \`bmw_e36_m3\`,
  \`jaguar_xe_2020\`,
  \`mustang_fastback\`,
  \`mazda_rx7_fd\`,
  \`porsche_gt3_rs\`,
  \`lamborghini_diablo_sv\`,
  \`hoonicorn_v2\`,
];`
);
replaceExact(
  'second chase minigame vehicle flags',
  `      L = o !== \`foot\` && o !== \`fahrrad\`,
      R = o === \`audi_etron_gt_rs\`,`,
  `      L = o !== \`foot\`,
      R = !1,`
);
replaceExact(
  'second chase minigame dual exhaust check (o)',
  `            o === \`ford_mustang\` ||
            o === \`dodge_challenger\` ||
            o === \`ferrari_f40\` ||
            o === \`lotus_esprit_v8\` ||
            o === \`porsche_911\` ||
            o === \`jaguar_ftype\` ||
            o === \`ferrari_testarossa\` ||
            o === \`lamborghini_diablo\` ||
            o === \`bmw_e36\`;`,
  `            (oe[resolveValidVehicleId(o, \`foot\`)]?.chaseBonus ?? 0) >= 60;`
);
replaceExact(
  'minigame opponent array Li',
  `  Li = [
    \`opel_corsa_b\`,
    \`vw_eos\`,
    \`bmw_e36\`,
    \`jaguar_xe\`,
    \`audi_etron_gt_rs\`,
    \`lotus_esprit_v8\`,
    \`dodge_challenger\`,
    \`ford_mustang\`,
    \`porsche_911\`,
    \`ferrari_f40\`,
    \`go_kart\`,
    \`fahrrad\`,
  ],`,
  `  Li = [
    \`renault_logan\`,
    \`vw_golf_gti\`,
    \`bmw_e36_m3\`,
    \`jaguar_xe_2020\`,
    \`mustang_fastback\`,
    \`mazda_rx7_fd\`,
    \`porsche_gt3_rs\`,
    \`lamborghini_diablo_sv\`,
    \`hoonicorn_v2\`,
  ],`
);
replaceExact(
  'race minigame exhaust check',
  `V = a !== \`foot\` && a !== \`fahrrad\` && a !== \`audi_etron_gt_rs\`,`,
  `V = a !== \`foot\`,`
);
replaceExact(
  'duel/demo race Ot() cars',
  `Ot(k, t, s, c * 0.45, o ? \`ford_mustang\` : \`porsche_911\`, o, {`,
  `Ot(k, t, s, c * 0.45, o ? \`mustang_fastback\` : \`porsche_gt3_rs\`, o, {`
);

// 7. Initial stock & vu() savegame migration
replaceExact(
  'initial dealership stock all 23 vehicles',
  `      dealershipBuyStock: ce(4),
      dealershipStealStock: ce(4),`,
  `      dealershipBuyStock: ce(se.length),
      dealershipStealStock: ce(se.length),`
);
replaceExact(
  'vu() migrate legacy vehicleIds & dealership stock',
  `        e.hijackedVehicleId === void 0 && (e.hijackedVehicleId = null),`,
  `        (e.vehicleId = resolveValidVehicleId(e.vehicleId, \`foot\`)),
        (e.hijackedVehicleId = e.hijackedVehicleId ? resolveValidVehicleId(e.hijackedVehicleId, null) : null),
        e.hijackedVehicleId === \`foot\` && (e.hijackedVehicleId = null),`
);
replaceExact(
  'vu() ensure dealership stock uses all 23 valid vehicles',
  `      _plfEnsureAllV2State(r),`,
  `      (r.dealershipBuyStock = [...se]),
      (r.dealershipStealStock = [...se]),
      _plfEnsureAllV2State(r),`
);

// 8. F.step V8 engine sound checks (chaseBonus >= 65)
replaceExact(
  'grid move V8 sound check',
  `  F.step(
    o === \`ford_mustang\` ||
      o === \`dodge_challenger\` ||
      o === \`ferrari_f40\` ||
      o === \`jaguar_ftype\` ||
      o === \`ferrari_testarossa\` ||
      o === \`lamborghini_diablo\` ||
      o === \`porsche_911\` ||
      o === \`lotus_esprit_v8\`,
    a
  );`,
  `  F.step((oe[resolveValidVehicleId(o, \`foot\`)]?.chaseBonus ?? 0) >= 65, a);`
);
replaceExact(
  'month refresh dealership stock',
  `    (e.dealershipBuyStock = ce(4, a.vehicleId)),
    (e.dealershipStealStock = ce(4, a.vehicleId)));`,
  `    (e.dealershipBuyStock = ce(se.length, a.vehicleId)),
    (e.dealershipStealStock = ce(se.length, a.vehicleId)));`
);

// 9. Autohaus menu (all 23 cars, category, stealBadge, stealEnergy, remove fix_eos_roof)
replaceExact(
  'case autohaus full 23-car menu with category/energy/badge',
  `    case \`autohaus\`: {
      let n = t.dealershipBuyStock.map((t) => {
          let n = oe[t],
            i = Math.round(n.price * l),
            a = r.vehicleId === t;
          return {
            id: \`buycar_\${t}\`,
            title: n.name,
            desc: \`\${n.steps} Schritte Reichweite · +\${n.chaseBonus} Flucht-Power\`,
            tag: a ? \`AKTIV\` : \`\${i} €\`,
            badges: [
              { text: \`⛽ \${n.steps}\`, tone: \`ocean\` },
              { text: \`🏁 +\${n.chaseBonus}\`, tone: \`emerald\` },
              { text: a ? \`✅ Aktiv\` : \`-\${i} €\`, tone: a ? \`neutral\` : \`amber\` },
            ],
            disabled: a || !canAffordClean(r, i),
            visualCard: {
              imageUrl: e[t],
              badges: [\`⛽ \${n.steps} Schr.\`, \`🏁 +\${n.chaseBonus}\`, a ? \`✅ Dein Auto\` : \`💶 \${i} €\`],
            },
          };
        }),
        i = t.dealershipStealStock.map((t) => {
          let n = oe[t],
            i = r.vehicleId === t;
          return {
            id: \`stealcar_\${t}\`,
            activityId: \`autohaus_steal\`,
            title: n.name,
            desc: \`Dietrich + Zündkabel knacken (Alarmstufe \${n.stealDifficulty})!\`,
            tag: i ? \`AKTIV\` : \`🔑 PROFI-KLAU\`,
            badges: [
              { text: \`⚡ -15 En.\`, tone: \`neutral\` },
              { text: \`⛽ \${n.steps}\`, tone: \`emerald\` },
              { text: \`🔐 Stufe \${n.stealDifficulty}\`, tone: \`coral\` },
            ],
            cutsceneOneLiner: \`„Siggi telefoniert im Container – knack den \${n.shortName}, bevor der Hofhund bellt!“\`,
            disabled: i || false && r.energy < 15,
            visualCard: {
              imageUrl: e[t],
              badges: [\`⛽ \${n.steps} Schr.\`, \`🔐 Alarm \${n.stealDifficulty}\`, \`⚡ -15 En.\`],
            },
            customChallenge: { type: \`car_heist\`, vehicleId: t },
          };
        });
      if (
        ((u = [
          {
            id: \`submenu_buy_cars\`,
            title: \`🛒 Auto ehrlich vom Hof kaufen\`,
            desc: \`Frisch poliert, null Rückfragen und sofort startklar!\`,
            tag: \`BILD-WAHL ▸\`,
            badges: [{ text: \`🚗 \${t.dealershipBuyStock.length} Wagen\`, tone: \`emerald\` }],
            submenuTitle: \`🛒 Autohaus – Fahrzeug kaufen\`,
            submenuVisualGrid: !0,
            submenuChoices: n,
          },
          {
            id: \`submenu_steal_cars\`,
            title: \`🔑 Auto vom Hof knacken & kurzschließen\`,
            desc: \`Gratis Traumwagen – aber bei Fehlgriff heult Siggis Hof-Sirene!\`,
            tag: \`BILD-WAHL ▸\`,
            badges: [
              { text: \`⚡ -15 En.\`, tone: \`neutral\` },
              { text: \`🚨 Alarm-Risiko\`, tone: \`coral\` },
            ],
            submenuTitle: \`🔑 Autohaus – Fahrzeug knacken & kurzschließen\`,
            submenuVisualGrid: !0,
            submenuChoices: i,
          },
        ]),
        r.vehicleId === \`vw_eos\` && !r.leakyRoofFixed)
      ) {
        let e = Math.round(250 * l);
        u.push({
          id: \`fix_eos_roof\`,
          title: \`🚗💦 VW-Eos-Cabriodach abdichten\`,
          desc: \`Trockene Sitze statt Aquarium im Fußraum!\`,
          tag: \`\${e} €\`,
          badges: [
            { text: \`-\${e} €\`, tone: \`amber\` },
            { text: \`⛽ +3 dauerhaft\`, tone: \`emerald\` },
          ],
          disabled: r.cleanMoney + r.hotMoney < e,
        });
      }
      if (r.vehicleId !== \`foot\` && r.vehicleId !== \`fahrrad\` && r.vehicleId !== \`go_kart\` && !r.subwooferUpgraded) {`,
  `    case \`autohaus\`: {
      t.dealershipBuyStock = [...se];
      t.dealershipStealStock = [...se];
      let n = t.dealershipBuyStock.map((t) => {
          let n = oe[t],
            i = Math.round(n.price * l),
            a = r.vehicleId === t;
          return {
            id: \`buycar_\${t}\`,
            title: n.name,
            desc: \`\${n.category} · \${n.steps} Schritte Reichweite · +\${n.chaseBonus} Flucht-Power\`,
            tag: a ? \`AKTIV\` : \`\${i} €\`,
            badges: [
              { text: \`🏷️ \${n.category}\`, tone: \`neutral\` },
              { text: \`⛽ \${n.steps}\`, tone: \`ocean\` },
              { text: \`🏁 +\${n.chaseBonus}\`, tone: \`emerald\` },
              { text: a ? \`✅ Aktiv\` : \`-\${i} €\`, tone: a ? \`neutral\` : \`amber\` },
            ],
            disabled: a || !canAffordClean(r, i),
            visualCard: {
              imageUrl: e[t],
              badges: [\`⛽ \${n.steps} Schr.\`, \`🏷️ \${n.category}\`, a ? \`✅ Dein Auto\` : \`💶 \${i.toLocaleString(\`de-DE\`)} €\`],
            },
          };
        }),
        i = t.dealershipStealStock.map((t) => {
          let n = oe[t],
            i = r.vehicleId === t,
            sEn = n.stealEnergy ?? 15,
            sBd = n.stealBadge || \`PROFI-KLAU\`;
          return {
            id: \`stealcar_\${t}\`,
            activityId: \`autohaus_steal\`,
            title: n.name,
            desc: \`\${n.category} · Dietrich + Zündkabel knacken (Alarm \${n.stealDifficulty})!\`,
            tag: i ? \`AKTIV\` : \`🔑 \${sBd}\`,
            badges: [
              { text: \`⚡ -\${sEn} En.\`, tone: \`neutral\` },
              { text: \`⛽ \${n.steps}\`, tone: \`emerald\` },
              { text: \`🔐 Alarm \${n.stealDifficulty}\`, tone: \`coral\` },
            ],
            cutsceneOneLiner: \`„Siggi telefoniert im Container – knack den \${n.shortName}, bevor der Hofhund bellt!“\`,
            disabled: i || false && r.energy < sEn,
            visualCard: {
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
      ];
      if (r.vehicleId !== \`foot\` && !r.subwooferUpgraded) {`
);

// 10. Flohmarkt switches from fahrrad -> suzuki_carry
replaceExact(
  'case flohmarkt suzuki_carry menu',
  `    case \`flohmarkt\`: {
      let t = oe.fahrrad,
        n = Math.round(t.price * l),
        i = r.vehicleId === \`fahrrad\`;
      u = [
        _plfBuildPokeShopSubmenu(r, l, 'Flohmarkt'),
        {
          id: \`buy_bike_flohmarkt\`,
          title: \`🚲 \${t.name} ehrlich kaufen\`,
          desc: \`Wendig durch jeden Stau und komplett ohne Abgaswolke!\`,
          tag: i ? \`AKTIV\` : \`\${n} €\`,
          badges: [
            { text: \`-\${n} €\`, tone: \`amber\` },
            { text: \`⛽ \${t.steps} Schritte\`, tone: \`emerald\` },
          ],
          disabled: i || !canAffordClean(r, n),
          visualCard: {
            imageUrl: e.fahrrad,
            badges: [\`⛽ \${t.steps} Schr.\`, \`🏁 +\${t.chaseBonus} Wendigkeit\`, i ? \`✅ Dein Radl\` : \`💶 \${n} €\`],
          },
        },
        {
          id: \`steal_bike_flohmarkt\`,
          activityId: \`steal_bike_flohmarkt\`,
          title: \`🔑 Sport-Stadtrad vom Ständer knacken\`,
          desc: \`Ein Klick am Bügelschloss und du radelst gratis davon!\`,
          tag: i ? \`AKTIV\` : \`-10 En. · 🎮 DIETRICH\`,
          badges: [
            { text: \`⚡ -10 En.\`, tone: \`neutral\` },
            { text: \`🚲 \${t.steps} Schritte\`, tone: \`emerald\` },
            { text: \`🚨 Ordner-Pfiff\`, tone: \`coral\` },
          ],
          cutsceneOneLiner: \`„Tu so, als wär’s dein eigenes Schloss – und dann ab auf den Isar-Radweg!“\`,
          disabled: i || false && r.energy < 10,
          customChallenge: { type: \`lockpick\`, difficulty: 1, title: \`🚲 Flohmarkt-Bügelschloss per Dietrich knacken\` },
        },`,
  `    case \`flohmarkt\`: {
      let t = oe.suzuki_carry,
        n = Math.round(t.price * l),
        i = r.vehicleId === \`suzuki_carry\`;
      u = [
        _plfBuildPokeShopSubmenu(r, l, 'Flohmarkt'),
        {
          id: \`buy_bike_flohmarkt\`,
          title: \`🚐 \${t.name} vom Flohmarkt-Händler kaufen\`,
          desc: \`Ultrawendiger japanischer Kei-Van – passt in jede Münchner Parklücke!\`,
          tag: i ? \`AKTIV\` : \`\${n} €\`,
          badges: [
            { text: \`-\${n} €\`, tone: \`amber\` },
            { text: \`⛽ \${t.steps} Schritte\`, tone: \`emerald\` },
          ],
          disabled: i || !canAffordClean(r, n),
          visualCard: {
            imageUrl: e.suzuki_carry,
            badges: [\`⛽ \${t.steps} Schr.\`, \`🏁 +\${t.chaseBonus} Flucht\`, i ? \`✅ Dein Van\` : \`💶 \${n} €\`],
          },
        },
        {
          id: \`steal_bike_flohmarkt\`,
          activityId: \`steal_bike_flohmarkt\`,
          title: \`🔑 Geparkten Suzuki Carry am Flohmarkt kurzschließen\`,
          desc: \`Ein Klick am Schloss und du braust im Kei-Van gratis davon!\`,
          tag: i ? \`AKTIV\` : \`-12 En. · 🎮 DIETRICH\`,
          badges: [
            { text: \`⚡ -12 En.\`, tone: \`neutral\` },
            { text: \`🚐 \${t.steps} Schritte\`, tone: \`emerald\` },
            { text: \`🚨 Ordner-Pfiff\`, tone: \`coral\` },
          ],
          cutsceneOneLiner: \`„Der Händler sortiert gerade Kassetten – schnapp dir den Suzuki Carry und ab!“\`,
          disabled: i || false && r.energy < 12,
          customChallenge: { type: \`lockpick\`, difficulty: 1, title: \`🚐 Suzuki Carry per Dietrich kurzschließen\` },
        },`
);

// 11. Autohaus buycar_/stealcar_ handlers keep full 23-car stock & deduct per-vehicle stealEnergy
replaceExact(
  'buycar_ keeps full 23-car stock',
  `      (e.dealershipBuyStock = ce(4, r)),`,
  `      (e.dealershipBuyStock = ce(se.length, r)),`
);
replaceExact(
  'stealcar_ uses stealEnergy and keeps full 23-car stock',
  `    if (((i.energy = Math.max(0, i.energy - 15)), (e.dealershipStealStock = ce(4, a)), r)) {`,
  `    let _sEn = o.stealEnergy ?? 15;
    if (((i.energy = Math.max(0, i.energy - _sEn)), (e.dealershipStealStock = ce(se.length, a)), r)) {`
);

// 12. Remove obsolete fix_eos_roof handler & update Flohmarkt handlers to suzuki_carry
replaceExact(
  'remove obsolete fix_eos_roof handler',
  `    case \`fix_eos_roof\`: {
      let e = Math.round(250 * o);
      return (
        bu(i, e),
        (i.leakyRoofFixed = !0),
        (i.stepsLeft += 3),
        F.cashRegister(),
        {
          speaker: t.npcName,
          portrait: \`mausi\`,
          headline: \`🚗✨ VW-Eos-Dach abgedichtet (+3 Schritte dauerhaft)!\`,
          text: \`Nie wieder nasse Sitze!\`,
          instantToast: !0,
          toastBadges: [\`🚗 +3 Schritte!\`, \`-\${e} €\`],
        }
      );
    }`,
  ``
);
replaceExact(
  'buy_bike_flohmarkt & steal_bike_flohmarkt use suzuki_carry',
  `    case \`buy_bike_flohmarkt\`: {
      let n = oe.fahrrad,
        r = Math.round(n.price * o),
        a = ue(i);
      if (!payCleanOnly(i, r)) return { speaker: t.npcName, portrait: t.npcPortrait, headline: '💚 Nur Sauberes Geld!', text: 'Ehrlicher Kauf verlangt sauberes Geld.' };
      i.vehicleId = \`fahrrad\`;
      let s = ue(i);
      return (
        (i.stepsLeft += Math.max(0, s - a)),
        F.loveFanfare(),
        du(e, \`🚲 \${i.name} kauft das \${n.name} am Isar-Flohmarkt!\`),
        {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`🚲 Klingeling! \${n.name} gekauft!\`,
          text: \`Ab sofort strampelst du mit \${s} Schritten Reichweite komplett emissionsfrei durch München!\`,
          instantToast: !0,
          toastBadges: [\`🚲 \${n.shortName}\`, \`\${s} Schritte\`, \`-\${r} €\`],
        }
      );
    }
    case \`steal_bike_flohmarkt\`:
      if (((i.energy = Math.max(0, i.energy - 10)), !r))
        return {
          speaker: \`Flohmarkt-Ordner\`,
          portrait: \`obermeier\`,
          headline: \`🚨 AM FAHRRADSTÄNDER ERWISCHT!\`,
          text: \`Das Bügelschloss klemmt und schon pfeift die Streife über die Isar-Wiese!\`,
          busted: {
            reason: \`Fahrraddiebstahl am Isar-Flohmarkt\`,
            severity: 1,
            buildingId: t.id,
            npcName: \`Flohmarkt-Streife\`,
            npcPortrait: \`obermeier\`,
          },
        };
      {
        let t = ue(i);
        i.vehicleId = \`fahrrad\`;
        let n = ue(i);
        return (
          (i.stepsLeft += Math.max(0, n - t)),
          (i.wantedLevel = Math.min(5, i.wantedLevel + 1)),
          du(e, \`🚲 \${i.name} knackt ein Sport-Stadtrad am Flohmarkt (+1 ⭐)!\`),
          {
            speaker: i.name,
            portrait: i.portrait,
            headline: \`🚲 Bügelschloss geknackt – Sport-Stadtrad erbeutet!\`,
            text: \`Du schwingst dich direkt in den Sattel (\${n} Schritte, +1 ⭐ Fahndung)!\`,
          }
        );
      }`,
  `    case \`buy_bike_flohmarkt\`: {
      let n = oe.suzuki_carry,
        r = Math.round(n.price * o),
        a = ue(i);
      if (!payCleanOnly(i, r)) return { speaker: t.npcName, portrait: t.npcPortrait, headline: '💚 Nur Sauberes Geld!', text: 'Ehrlicher Kauf verlangt sauberes Geld.' };
      i.vehicleId = \`suzuki_carry\`;
      let s = ue(i);
      return (
        (i.stepsLeft += Math.max(0, s - a)),
        F.loveFanfare(),
        du(e, \`🚐 \${i.name} kauft den \${n.name} am Isar-Flohmarkt!\`),
        {
          speaker: t.npcName,
          portrait: t.npcPortrait,
          headline: \`🚐 Schlüssel übergeben: \${n.name} gekauft!\`,
          text: \`Ab sofort bist du wendig mit \${s} Schritten Reichweite durch München unterwegs!\`,
          instantToast: !0,
          toastBadges: [\`🚐 \${n.shortName}\`, \`\${s} Schritte\`, \`-\${r} €\`],
        }
      );
    }
    case \`steal_bike_flohmarkt\`:
      if (((i.energy = Math.max(0, i.energy - 12)), !r))
        return {
          speaker: \`Flohmarkt-Ordner\`,
          portrait: \`obermeier\`,
          headline: \`🚨 AM SUZUKI CARRY ERWISCHT!\`,
          text: \`Das Zündschloss klemmt und schon pfeift die Streife über die Isar-Wiese!\`,
          busted: {
            reason: \`Fahrzeugdiebstahl am Isar-Flohmarkt\`,
            severity: 1,
            buildingId: t.id,
            npcName: \`Flohmarkt-Streife\`,
            npcPortrait: \`obermeier\`,
          },
        };
      {
        let t = ue(i);
        i.vehicleId = \`suzuki_carry\`;
        let n = ue(i);
        return (
          (i.stepsLeft += Math.max(0, n - t)),
          (i.wantedLevel = Math.min(5, i.wantedLevel + 1)),
          du(e, \`🚐 \${i.name} knackt einen Suzuki Carry am Flohmarkt (+1 ⭐)!\`),
          {
            speaker: i.name,
            portrait: i.portrait,
            headline: \`🚐 Kurzgeschlossen – Suzuki Carry erbeutet!\`,
            text: \`Du braust im Kei-Van davon (\${n} Schritte, +1 ⭐ Fahndung)!\`,
          }
        );
      }`
);

// 13. AI Autohaus buyer & collider radius helper sd()
replaceExact(
  'AI autohaus steal fallback suzuki_carry',
  `let r = e.dealershipStealStock[0] ?? \`opel_corsa_b\`;`,
  `let r = e.dealershipStealStock[0] ?? \`suzuki_carry\`;`
);
replaceExact(
  'collider radius helper sd()',
  `function sd(e) {
  return e === \`foot\` ? 0.085 : e === \`fahrrad\` ? 0.1 : e === \`go_kart\` ? 0.12 : 0.145;
}`,
  `function sd(e) {
  return e === \`foot\` ? 0.085 : e === \`suzuki_carry\` ? 0.125 : e === \`mercedes_lp608\` ? 0.165 : 0.145;
}`
);

// 14. Replace legacy spawnInitialTraffic() hardcoded 20-car table with pickWeightedTrafficSpec()
{
  const sIdx = src.indexOf('    spawnInitialTraffic() {\n      ((this.traffic = []), this.trafficMeta.clear());');
  const eIdx = sIdx >= 0 ? src.indexOf('    relocateTrafficCar(e, t, n) {', sIdx) : -1;
  if (sIdx >= 0 && eIdx > sIdx) {
    const newFn = `    spawnInitialTraffic() {
      ((this.traffic = []), this.trafficMeta.clear());
      let e = Array.from({ length: 20 }, () => pickWeightedTrafficSpec()),
        t = Math.max(1, this.roadCells.length),
        n = Math.max(1, Math.floor(t / e.length));
      for (let r = 0; r < e.length; r++) {
        let i = e[r],
          a = this.roadCells[(r * n + 5) % t] ?? { x: 11, y: 7 },
          o = this.pickConnectedRoadDir(a.x, a.y),
          s = Math.atan2(o.dy, o.dx),
          c = -o.dy * 0.2,
          l = o.dx * 0.2,
          u = ed(a.x, a.y) === \`H\` ? i.highwaySpeed : i.citySpeed,
          d = \`traffic_\${r + 1}\`;
        (this.traffic.push({
          id: d,
          kind: i.kind,
          wx: a.x + 0.5 + c,
          wy: a.y + 0.5 + l,
          heading: s,
          speed: u,
          color: i.color,
          bodyColor: i.bodyColor,
          accentColor: i.accentColor,
          variantIndex: i.variantIndex,
          vehicleId: i.vehicleId,
          vehicleIdForHijack: i.vehicleIdForHijack,
          vehicleLengthM: i.vehicleLengthM,
          vehicleWidthM: i.vehicleWidthM,
          honkTimer: 0,
          bubbleText: null,
          blinker: 0,
        }),
          this.trafficMeta.set(d, {
            tileX: a.x + o.dx,
            tileY: a.y + o.dy,
            dirX: o.dx,
            dirY: o.dy,
            cityCruiseSpeed: i.citySpeed,
            highwayCruiseSpeed: i.highwaySpeed,
          }));
      }
    }
`;
    src = src.slice(0, sIdx) + newFn + src.slice(eIdx);
    applied.push('replace spawnInitialTraffic with pickWeightedTrafficSpec');
  } else if (src.includes('Array.from({ length: 20 }, () => pickWeightedTrafficSpec())')) {
    applied.push('replace spawnInitialTraffic with pickWeightedTrafficSpec (already applied)');
  } else {
    throw new Error('[apply_v3_11_vehicles_patches] FAILED to locate spawnInitialTraffic');
  }
}

// 15. Honk/penetration/drive/exhaust/label/hijack/API cleanup
replaceExact(
  'honk bell check uses suzuki_carry',
  `c === \`fahrrad\`\n          ?`,
  `!1\n          ?`
);
replaceExact(
  'vehicle penetration box sizing',
  `            c === \`fahrrad\` ? 0.145 : c === \`go_kart\` ? 0.165 : 0.21,
            c === \`fahrrad\` ? 0.08 : c === \`go_kart\` ? 0.098 : 0.11,`,
  `            c === \`mercedes_lp608\` ? 0.27 : c === \`suzuki_carry\` ? 0.17 : 0.21,
            c === \`mercedes_lp608\` ? 0.12 : c === \`suzuki_carry\` ? 0.095 : 0.11,`
);
replaceExact(
  'drive physics remove fahrrad/go_kart branches & use renault_logan fallback',
  `      } else if (s === \`fahrrad\`) {
        let t = f ? 3.45 : 3,
          r = p * t,
          i = m * t,
          a = 1 - Math.exp(-(g ? 14.5 : 17.5) * e);
        if (
          ((this.velX += (r - this.velX) * a),
          (this.velY += (i - this.velY) * a),
          !g && Math.hypot(this.velX, this.velY) < 0.04 && ((this.velX = 0), (this.velY = 0)),
          Math.hypot(this.velX, this.velY) > 0.06)
        ) {
          if (!(typeof window !== 'undefined' && window._plf3D?.isBackingUp?.())) {
            let t = Math.atan2(this.velY, this.velX);
            n.heading = $u(n.heading ?? 0, t, 1 - Math.exp(-11.8 * e));
          }
        }
        this.isDrifting = !1;
      } else if (s === \`go_kart\`) {
        let t = f ? 4.55 : 3.85,
          r = p * t,
          i = m * t,
          a = 1 - Math.exp(-(g ? (f ? 7.2 : 14.5) : 15.5) * e);
        ((this.velX += (r - this.velX) * a),
          (this.velY += (i - this.velY) * a),
          !g && Math.hypot(this.velX, this.velY) < 0.04 && ((this.velX = 0), (this.velY = 0)));
        let o = Math.hypot(this.velX, this.velY);
        if (o > 0.06) {
          if (!(typeof window !== 'undefined' && window._plf3D?.isBackingUp?.())) {
            let t = Math.atan2(this.velY, this.velX);
            n.heading = $u(n.heading ?? 0, t, 1 - Math.exp(-13.8 * e));
          }
        }
        this.isDrifting = f && o > 2 && g;
      } else {
        let r = oe[s] ?? oe.opel_corsa_b,`,
  `      } else {
        let r = oe[resolveValidVehicleId(s, \`renault_logan\`)] ?? oe.renault_logan,`
);
replaceExact(
  'overworld step V8 sound check',
  `              F.step(
                s === \`ford_mustang\` ||
                  s === \`dodge_challenger\` ||
                  s === \`ferrari_f40\` ||
                  s === \`ferrari_testarossa\` ||
                  s === \`lamborghini_diablo\` ||
                  s === \`jaguar_ftype\` ||
                  s === \`porsche_911\` ||
                  s === \`lotus_esprit_v8\`,
                e
              ),`,
  `              F.step((oe[resolveValidVehicleId(s, \`foot\`)]?.chaseBonus ?? 0) >= 65, e),`
);
replaceExact(
  'hijack fallback uses fiat_punto_gt',
  `let r = oe[n.vehicleIdForHijack] ?? oe.fiat_panda;`,
  `let r = oe[resolveValidVehicleId(n.vehicleIdForHijack, \`fiat_punto_gt\`)] ?? oe.fiat_punto_gt;`
);
replaceExact(
  '2D exhaust particle check cleanup',
  `          m !== \`fahrrad\` &&
          (m !== \`audi_etron_gt_rs\` || cd.isDrifting) &&`,
  `          m !== \`foot\` &&`
);
replaceExact(
  '2D name badge height cleanup',
  `f = (u === \`foot\` ? 23 : u === \`fahrrad\` ? 25 : 29) + (this.camScale > 1.6 ? 2 : 8 * i);`,
  `f = (u === \`foot\` ? 23 : u === \`mercedes_lp608\` ? 33 : 29) + (this.camScale > 1.6 ? 2 : 8 * i);`
);
replaceExact(
  '2D sprite scale cleanup',
  `c = i === \`foot\` ? 0.75 : i === \`fahrrad\` ? 0.88 : 1.16;`,
  `c = i === \`foot\` ? 0.75 : 1.16;`
);
replaceExact(
  '__PLF_API__ launchHijackTest default porsche_gt3_rs',
  `  launchHijackTest: (vehicleId = 'porsche_911') => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    Bd = launchCarHijackMini(card, fu($), oe[vehicleId] || oe.fiat_panda, { sound: F, weaponsCatalog: de }, (res) => { window.__PLF_LAST_HIJACK__ = res; af(); });`,
  `  launchHijackTest: (vehicleId = 'porsche_gt3_rs') => {
    if (!$) return null;
    rf(); let el = of(); let card = document.createElement('div'); card.className = 'modal-card minigame-modal'; el.appendChild(card);
    const _v = oe[resolveValidVehicleId(vehicleId, 'porsche_gt3_rs')] || oe.porsche_gt3_rs;
    Bd = launchCarHijackMini(card, fu($), _v, { sound: F, weaponsCatalog: de }, (res) => { window.__PLF_LAST_HIJACK__ = res; af(); });`
);
replaceExact(
  '__PLF_API__ launchCarHeistTest default suzuki_carry',
  `  launchCarHeistTest: (vehicleId = 'fiat_panda') => {
    if (!$) return null;
    const v = oe[vehicleId] || oe.fiat_panda;`,
  `  launchCarHeistTest: (vehicleId = 'suzuki_carry') => {
    if (!$) return null;
    const v = oe[resolveValidVehicleId(vehicleId, 'suzuki_carry')] || oe.suzuki_carry;`
);

// 16. Tabloid headline generator Oe() cleanup (zero legacy vehicle IDs remaining)
replaceExact(
  'tabloid vehicle kind helper',
  `    s = t.hijackedVehicleId ?? t.vehicleId,
    c = (oe[s] ?? oe.foot).shortName,
    l = s === \`foot\` ? \`foot\` : s === \`fahrrad\` ? \`bike\` : s === \`go_kart\` ? \`kart\` : \`car\`;`,
  `    s = resolveValidVehicleId(t.hijackedVehicleId ?? t.vehicleId, \`foot\`),
    c = (oe[s] ?? oe.foot).shortName,
    l = s === \`foot\` ? \`foot\` : \`car\`;`
);
replaceExact(
  'tabloid flohmarkt keyword',
  `(r.includes(\`flohmarkt\`) || r.includes(\`fahrrad\`) || r.includes(\`radl\`)) &&`,
  `(r.includes(\`flohmarkt\`) || r.includes(\`suzuki\`)) &&`
);
replaceExact(
  'tabloid vehicle headlines',
  `    let e = t.hijackedVehicleId ?? t.vehicleId;
    if (e === \`fahrrad\`)
      i.push({
        headline: \`KLINGEL-TERROR AUF DEM RADWEG: \${t.nickname.toUpperCase()} RAST MIT DEM „ISAR-PFEIL“ DURCH DIE CITY!\`,
        subline: \`Kein Tropfen Benzin, aber ein frisches Baguette im Frontkorb – die Streifenwagen schauen nur hinterher.\`,
        priority: 7,
      });
    else if (e === \`go_kart\`)
      i.push({
        headline: \`FLAUCHER-FLITZER AUF ABWEGEN: \${t.nickname.toUpperCase()} BRETTERT IM RENN-GO-KART UNTER SCHRANKEN DURCH!\`,
        subline: \`Rasenmähermotor-Kreischen zwischen Sendling und Viktualienmarkt – Blitzer messen nur noch die Helmspitze.\`,
        priority: 8,
      });
    else if (e === \`audi_etron_gt_rs\`)
      i.push({
        headline: \`LAUTLOSER TAKTIKGRÜN-BLITZ: \${t.nickname.toUpperCase()} SURRT IM AUDI E-TRON GT RS AN JEDER STREIFE VORBEI!\`,
        subline: \`Null Dezibel am Auspuff, 100 % Drehmoment – Kommissar Obermeier hörte nur noch das Reifenabrollen.\`,
        priority: 8,
      });
    else if (
      e === \`ferrari_f40\` ||
      e === \`lamborghini_diablo\` ||
      e === \`ferrari_testarossa\` ||
      e === \`lotus_esprit_v8\` ||
      e === \`jaguar_ftype\` ||
      e === \`dodge_challenger\` ||
      e === \`porsche_911\` ||
      e === \`ford_mustang\`
    ) {
      let n = oe[e].name;
      i.push({
        headline: \`DEZIBEL-ALARM IN SENDLING: \${n.toUpperCase()} LÄSST FENSTERSCHEIBEN ZITTERN!\`,
        subline: \`Nachbarn staunen Bauklötze, wenn \${t.nickname} nachts vor dem Dachgeschoss einparkt.\`,
        priority: 8,
      });
    } else
      e === \`vw_eos\` &&
        !t.leakyRoofFixed &&
        i.push({
          headline: \`WETTERDIENST WARNT CABRIO-FAHRER: GELBES HANDTUCH AUF DEM BEIFAHRERSITZ PFLICHT!\`,
          subline: \`Siggis Schrauberhalle an der Landsberger Straße meldet Lieferengpass bei Gummidichtungen.\`,
          priority: 7,
        });`,
  `    let e = resolveValidVehicleId(t.hijackedVehicleId ?? t.vehicleId, \`foot\`);
    if (e === \`suzuki_carry\`)
      i.push({
        headline: \`KEI-VAN-WAHNSINN IN MÜNCHEN: \${t.nickname.toUpperCase()} DRIFTET IM SUZUKI CARRY DURCH DIE ENGSTEN GASSEN!\`,
        subline: \`Kein Parkplatz zu klein, keine Ausrede zu groß – der kleine Flitzer hängt selbst Streifenwagen ab.\`,
        priority: 7,
      });
    else if (e === \`mercedes_lp608\`)
      i.push({
        headline: \`SCHWERLAST-ALARM: \${t.nickname.toUpperCase()} ROLLT IM MERCEDES LP 608 KIPPER ÜBER DEN MARIENRING!\`,
        subline: \`Diesel-Grollen zwischen Sendling und Isar – alle Blitzer schütteln nur ehrfürchtig den Kopf.\`,
        priority: 8,
      });
    else if (e === \`bmw_e38_cyber\`)
      i.push({
        headline: \`CYBERPUNK AN DER ISAR: \${t.nickname.toUpperCase()} SCHWEBT IM BMW E38 CYBERBODY DURCH DIE NACHT!\`,
        subline: \`Widebody-Lackierung und Neon-Vibes direkt aus dem Jahr 2077 – ganz Schwabing zückt die Handys.\`,
        priority: 8,
      });
    else if ((oe[e]?.chaseBonus ?? 0) >= 65) {
      let n = oe[e].name;
      i.push({
        headline: \`DEZIBEL-ALARM IN SENDLING: \${n.toUpperCase()} LÄSST FENSTERSCHEIBEN ZITTERN!\`,
        subline: \`Nachbarn staunen Bauklötze, wenn \${t.nickname} nachts vor dem Dachgeschoss einparkt.\`,
        priority: 8,
      });
    }`
);

// 17. Update home-screen devmode card subtitle
replaceExact(
  'home screen devmode card subtitle',
  `3D-Modelle (Tobi, Anni, Mustang, Eos)`,
  `3D-Modelle (Tobi, Anni &amp; 23 3D-Fahrzeuge)`
);

fs.writeFileSync(targetPath, src, 'utf8');
console.log(`[apply_v3_11_vehicles_patches] Applied ${applied.length} patches successfully.`);
