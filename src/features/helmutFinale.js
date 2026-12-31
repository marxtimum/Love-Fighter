// Project Love Fighter v4.0 – Endboss 1: „IKEA-Filiale – Das 120-Sekunden-Abenteuer“
// Playable by BOTH Tobi (prollo) & Anni (mausi) once 2x 80 stats are reached.
// Distinct Tobi Edition („Hochregal-Lager & SB-Halle“ + ✨ Shiny Relaxo) and
// Anni Edition („Showroom, Lichter-Abteilung & Schwedenshop“ + ✨ Shiny Mew).
// Single deep ~120s puzzle-action stage (pushable BILLY/KALLAX crates, pressure switches,
// electric roller gates, floor shortcut arrows, Köttbullar/Plantbullar speed boost,
// forklift & shopping-cart patrols, secret Shiny Pokémon alcove, and Self-Checkout Kasse).

import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';
import { showCenteredResultOverlay } from '../ui/centeredResultOverlay.js';

const COLS = 17;
const ROWS = 11;
const T = 44;
const BOARD_X = 46;
const BOARD_Y = 48;
const CW = 840;
const CH = 548;
const TOTAL_TIME_SEC = 120;
const INK = '#090d16';

// Tile codes:
// 0 = aisle floor, 1 = rack/wall, 2 = bistro floor, 3 = east shortcut arrow belt,
// 4 = Gate 1 (Switch 1), 5 = Gate 2 (Switch 2), 6 = Secret Shiny Gate (Switch 3), 7 = Checkout Kasse

const EDITION_CONFIGS = {
  tobi: {
    edition: 'tobi',
    headerTitle: '🛒 IKEA HOCHREGAL-LAGER & SB-HALLE',
    headerSubtitle: 'Tobi-Edition · 120s Rätsel-Action · KALLAX-Kisten auf Bodenschalter schieben & Shiny-Nische knacken!',
    readyTitle: 'IKEA-Einkauf · Tobi-Edition',
    readyBadge: '120 SEKUNDEN · SB-HALLE',
    accent: '#ffda1a',
    wallPrimary: '#0058a3',
    wallTop: '#1d4ed8',
    wallStripe: '#ffda1a',
    floorA: '#cbd5e1',
    floorB: '#bfdbfe',
    bistroLabel: 'KÖTTBULLAR-BISTRO',
    boostFoodLabel: 'Köttbullar-Turbo',
    shinyPokemonId: 'relaxo',
    shinyPokemonLabel: '✨ Shiny Relaxo',
    shinyColorA: '#312e81',
    shinyColorB: '#fde047',
    map: [
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 6, 0, 0, 0, 1],
      [1, 0, 0, 0, 0, 0, 4, 0, 1, 1, 0, 0, 1, 1, 1, 1, 1],
      [1, 0, 1, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 1, 0, 0, 1],
      [1, 0, 0, 0, 0, 0, 1, 0, 0, 2, 2, 2, 0, 1, 0, 0, 1],
      [1, 1, 1, 1, 1, 1, 1, 0, 0, 2, 2, 2, 0, 1, 0, 0, 1],
      [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 0, 0, 1],
      [1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 0, 1],
      [1, 0, 0, 3, 3, 3, 3, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
      [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 7, 1],
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    ],
    heroStart: { c: 1, r: 1 },
    crates: [
      { id: 'c1', label: 'KALLAX', c: 3, r: 2, color: '#d97706' },
      { id: 'c2', label: 'PAX', c: 8, r: 6, color: '#b45309' },
      { id: 'c3', label: 'BILLY✨', c: 9, r: 3, color: '#eab308' },
    ],
    switches: [
      { id: 's1', gateTile: 4, label: 'TOR 1', c: 5, r: 2, color: '#38bdf8' },
      { id: 's2', gateTile: 5, label: 'TOR 2', c: 11, r: 6, color: '#22c55e' },
      { id: 's3', gateTile: 6, label: 'SHINY', c: 11, r: 2, color: '#fde047', isShinySwitch: true },
    ],
    items: [
      { id: 'pencil', name: 'Gelber Bleistift', kind: 'pencil', c: 1, r: 4 },
      { id: 'allen', name: 'KALLAX-Inbusschlüssel', kind: 'allen', c: 10, r: 5 },
      { id: 'press', name: 'Helmuts Presseausweis', kind: 'press', c: 1, r: 9 },
      { id: 'flashlight', name: 'Gold-Taschenlampe', kind: 'lamp', c: 11, r: 9 },
      { id: 'receipt', name: 'Lager-Abholschein', kind: 'notebook', c: 15, r: 4 },
    ],
    bistroPickup: { c: 10, r: 4 },
    shinySpot: { c: 14, r: 1 },
    checkoutSpot: { c: 15, r: 9 },
    hazards: [
      { kind: 'forklift', c1: 7.5, r1: 2.5, c2: 7.5, r2: 8.5, speed: 2.55 },
      { kind: 'flatcart', c1: 1.5, r1: 6.5, c2: 6.5, r2: 6.5, speed: 2.85 },
      { kind: 'forklift', c1: 14.5, r1: 3.5, c2: 14.5, r2: 8.5, speed: 2.35 },
    ],
  },
  anni: {
    edition: 'anni',
    headerTitle: '🛋️ IKEA SHOWROOM & LICHTER-ABTEILUNG',
    headerSubtitle: 'Anni-Edition · 120s Rätsel-Action · Showroom-Pakete schieben, Lichter-Vitrine öffnen & zur Kasse!',
    readyTitle: 'IKEA-Einkauf · Anni-Edition',
    readyBadge: '120 SEKUNDEN · SHOWROOM',
    accent: '#f472b6',
    wallPrimary: '#1e3a8a',
    wallTop: '#2563eb',
    wallStripe: '#fde047',
    floorA: '#fef3c7',
    floorB: '#fde68a',
    bistroLabel: 'PLANTBULLAR-LOUNGE',
    boostFoodLabel: 'Plantbullar-Turbo',
    shinyPokemonId: 'mew',
    shinyPokemonLabel: '✨ Shiny Mew',
    shinyColorA: '#38bdf8',
    shinyColorB: '#fde047',
    map: [
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      [1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 5, 0, 7, 1],
      [1, 0, 0, 0, 1, 0, 1, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
      [1, 1, 6, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1],
      [1, 0, 0, 0, 0, 0, 0, 2, 2, 2, 0, 1, 0, 0, 0, 0, 1],
      [1, 0, 0, 0, 1, 1, 0, 2, 2, 2, 0, 1, 0, 1, 1, 0, 1],
      [1, 1, 4, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
      [1, 0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 0, 1],
      [1, 0, 0, 0, 0, 1, 0, 3, 3, 3, 3, 0, 0, 1, 0, 0, 1],
      [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
      [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    ],
    heroStart: { c: 1, r: 9 },
    crates: [
      { id: 'c1', label: 'MALM', c: 2, r: 8, color: '#ec4899' },
      { id: 'c2', label: 'HEMNES', c: 8, r: 3, color: '#0284c7' },
      { id: 'c3', label: 'STRÅLA✨', c: 3, r: 4, color: '#eab308' },
    ],
    switches: [
      { id: 's1', gateTile: 4, label: 'TOR A', c: 4, r: 8, color: '#f472b6' },
      { id: 's2', gateTile: 5, label: 'TOR B', c: 11, r: 3, color: '#22c55e' },
      { id: 's3', gateTile: 6, label: 'VITRINE', c: 1, r: 4, color: '#fde047', isShinySwitch: true },
    ],
    items: [
      { id: 'candles', name: 'Duftkerzen-Set', kind: 'candles', c: 4, r: 9 },
      { id: 'cinnamon', name: 'Zimtschnecken-Box', kind: 'cinnamon', c: 8, r: 5 },
      { id: 'monstera', name: 'Monstera-Ableger', kind: 'plant', c: 6, r: 9 },
      { id: 'notebook', name: 'Helmuts Notizbuch', kind: 'notebook', c: 15, r: 9 },
      { id: 'tape', name: 'Schwedisches Maßband', kind: 'tape', c: 14, r: 2 },
    ],
    bistroPickup: { c: 8, r: 4 },
    shinySpot: { c: 2, r: 1 },
    checkoutSpot: { c: 15, r: 1 },
    hazards: [
      { kind: 'shopcart', c1: 6.5, r1: 3.5, c2: 6.5, r2: 8.5, speed: 2.55 },
      { kind: 'shopcart', c1: 7.5, r1: 6.5, c2: 14.5, r2: 6.5, speed: 2.85 },
      { kind: 'shopper', c1: 9.5, r1: 9.5, c2: 15.5, r2: 9.5, speed: 2.25 },
    ],
  },
};

function drawItemVector(ctx, kind, x, y, t) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 4.2 + x * 0.05) * 2.2);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;

  // Soft glow halo
  ctx.fillStyle = 'rgba(253, 224, 71, 0.26)';
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();

  if (kind === 'pencil' || kind === 'tape') {
    ctx.rotate(-0.45);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.roundRect(-12, -4, 20, 8, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fca5a5';
    ctx.fillRect(-15, -4, 4, 8);
    ctx.strokeRect(-15, -4, 4, 8);
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(8, -4);
    ctx.lineTo(14, 0);
    ctx.lineTo(8, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'allen') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, 9);
    ctx.lineTo(-8, -6);
    ctx.lineTo(9, -6);
    ctx.stroke();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.8;
    ctx.stroke();
  } else if (kind === 'press' || kind === 'notebook') {
    ctx.fillStyle = kind === 'press' ? '#38bdf8' : '#f97316';
    ctx.beginPath();
    ctx.roundRect(-10, -12, 20, 24, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-6, -7, 12, 6);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-6, 2, 12, 3);
  } else if (kind === 'lamp' || kind === 'candles') {
    ctx.fillStyle = kind === 'candles' ? '#f472b6' : '#facc15';
    ctx.beginPath();
    ctx.roundRect(-7, -4, 14, 14, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, -8, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'plant') {
    ctx.fillStyle = '#c2410c';
    ctx.fillRect(-6, 3, 12, 9);
    ctx.strokeRect(-6, 3, 12, 9);
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.arc(-5, -3, 6.5, 0, Math.PI * 2);
    ctx.arc(5, -3, 6.5, 0, Math.PI * 2);
    ctx.arc(0, -8, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Cinnamon / treat box
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawShinyPokemonSprite(ctx, pokeId, x, y, t) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 3.5) * 2.5);

  // Sparkling golden aura + rotating star rays
  const pulse = 0.72 + 0.28 * Math.sin(t * 5);
  const grad = ctx.createRadialGradient(0, 0, 3, 0, 0, 22);
  grad.addColorStop(0, `rgba(253, 224, 71, ${0.85 * pulse})`);
  grad.addColorStop(0.6, 'rgba(250, 204, 21, 0.35)');
  grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  if (pokeId === 'relaxo') {
    // Shiny Relaxo: royal deep-cobalt body with cream belly & golden sparkles!
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.ellipse(0, 3, 14, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(0, 4, 9.5, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.arc(0, -8, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(0, -7, 5.8, 0, Math.PI * 2);
    ctx.fill();
    // Sleeping happy eyes
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-4, -8);
    ctx.lineTo(-1.5, -8);
    ctx.moveTo(1.5, -8);
    ctx.lineTo(4, -8);
    ctx.stroke();
  } else {
    // Shiny Mew: sky-blue mythical feline with curving tail & golden sparkles!
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(8, -4, 9, Math.PI * 0.6, Math.PI * 1.9);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(0, 3, 9, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -7, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cat ears
    ctx.beginPath();
    ctx.moveTo(-7, -11);
    ctx.lineTo(-4, -17);
    ctx.lineTo(-1, -13);
    ctx.moveTo(7, -11);
    ctx.lineTo(4, -17);
    ctx.lineTo(1, -13);
    ctx.fill();
    ctx.stroke();
    // Big sapphire eyes
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-3, -7, 1.7, 0, Math.PI * 2);
    ctx.arc(3, -7, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Orbiting 4-point sparkles
  for (let i = 0; i < 3; i++) {
    const a = t * 2.8 + (i * Math.PI * 2) / 3;
    const sx = Math.cos(a) * 16;
    const sy = Math.sin(a) * 14 - 2;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(sx, sy, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function launchHelmutFinale(container, player, deps = {}, onFinish) {
  const { portraits, sound } = deps;
  const requestedEdition =
    deps?.edition === 'anni' || deps?.edition === 'mausi'
      ? 'anni'
      : deps?.edition === 'tobi' || deps?.edition === 'prollo'
        ? 'tobi'
        : player?.id === 'mausi'
          ? 'anni'
          : 'tobi';
  const cfg = EDITION_CONFIGS[requestedEdition] || EDITION_CONFIGS.tobi;

  let destroyed = false;
  let finished = false;
  let exitDispatched = false;
  let rafId = 0;
  let readyOverlay = null;
  let resultOverlay = null;

  const map = cfg.map.map((row) => row.slice());
  const crates = cfg.crates.map((c) => ({
    ...c,
    spawnC: c.c,
    spawnR: c.r,
    px: c.c,
    py: c.r,
  }));
  const switches = cfg.switches.map((s) => ({ ...s, active: false }));
  const items = cfg.items.map((it) => ({ ...it, got: false }));
  const hazards = cfg.hazards.map((h, idx) => ({
    ...h,
    c: h.c1,
    r: h.r1,
    dir: 1,
    phase: idx * 1.7,
  }));

  let bistroBoostAvailable = true;
  let boostTimer = 0;
  let shinyCollected = false;
  let timeLeft = TOTAL_TIME_SEC;
  let hitsTaken = 0;
  let invulnTimer = 0;
  let pushCooldown = 0;
  let animTime = 0;
  let statusBanner =
    cfg.edition === 'anni'
      ? 'Schiebe MALM auf den pinken Bodenschalter, um TOR A in den Showroom zu öffnen!'
      : 'Schiebe KALLAX auf den blauen Bodenschalter, um TOR 1 in die SB-Halle zu öffnen!';

  const hero = {
    x: (cfg.heroStart.c + 0.5) * T,
    y: (cfg.heroStart.r + 0.5) * T,
    safeX: (cfg.heroStart.c + 0.5) * T,
    safeY: (cfg.heroStart.r + 0.5) * T,
    facingX: 1,
    facingY: 0,
  };

  const sparks = [];
  const keys = new Set();
  const hasHostAbort = Boolean(container.closest?.('.modal-card')?.querySelector?.('.minigame-abort-bar'));

  function spawnSparks(wx, wy, color = '#fde047', count = 14) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 50 + Math.random() * 130;
      sparks.push({
        x: BOARD_X + wx,
        y: BOARD_Y + wy,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 20,
        color,
        life: 0.5 + Math.random() * 0.25,
      });
    }
  }

  function updateSwitchesAndGates() {
    for (const sw of switches) {
      const wasActive = sw.active;
      sw.active = crates.some((cr) => cr.c === sw.c && cr.r === sw.r);
      if (sw.active && !wasActive) {
        sound?.shinySparkle?.();
        spawnSparks((sw.c + 0.5) * T, (sw.r + 0.5) * T, sw.color, 18);
        statusBanner = sw.isShinySwitch
          ? `✨ GEHEIM-SCHALTER AKTIV! Die Shiny-Nische für ${cfg.shinyPokemonLabel} ist offen!`
          : `🔓 ${sw.label} GEÖFFNET! Der Weg in die nächste IKEA-Abteilung ist frei!`;
      }
    }
  }

  function isGateOpen(tileCode) {
    const sw = switches.find((s) => s.gateTile === tileCode);
    return Boolean(sw?.active);
  }

  function isTileBlockedForHero(c, r) {
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return true;
    const tile = map[r][c];
    if (tile === 1) return true;
    if ((tile === 4 || tile === 5 || tile === 6) && !isGateOpen(tile)) return true;
    if (crates.some((cr) => cr.c === c && cr.r === r)) return true;
    return false;
  }

  function canCrateEnter(c, r) {
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return false;
    const tile = map[r][c];
    if (tile === 1 || tile === 7) return false;
    if ((tile === 4 || tile === 5 || tile === 6) && !isGateOpen(tile)) return false;
    if (crates.some((cr) => cr.c === c && cr.r === r)) return false;
    if (c === cfg.shinySpot.c && r === cfg.shinySpot.r && !shinyCollected) return false;
    return true;
  }

  function tryPushCrateAt(c, r, dirC, dirR) {
    if (pushCooldown > 0) return false;
    const cr = crates.find((k) => k.c === c && k.r === r);
    if (!cr) return false;
    const nc = c + dirC;
    const nr = r + dirR;
    if (!canCrateEnter(nc, nr)) return false;
    cr.c = nc;
    cr.r = nr;
    pushCooldown = boostTimer > 0 ? 0.11 : 0.17;
    sound?.click?.();
    updateSwitchesAndGates();
    return true;
  }

  function resetUnplacedCrates() {
    if (finished || readyOverlay?.isWaiting()) return;
    let movedAny = false;
    for (const cr of crates) {
      const onSwitch = switches.some((sw) => sw.c === cr.c && sw.r === cr.r);
      if (!onSwitch && (cr.c !== cr.spawnC || cr.r !== cr.spawnR)) {
        const heroC = Math.floor(hero.x / T);
        const heroR = Math.floor(hero.y / T);
        if (heroC === cr.spawnC && heroR === cr.spawnR) {
          hero.x = (cfg.heroStart.c + 0.5) * T;
          hero.y = (cfg.heroStart.r + 0.5) * T;
        }
        cr.c = cr.spawnC;
        cr.r = cr.spawnR;
        cr.px = cr.spawnC;
        cr.py = cr.spawnR;
        movedAny = true;
      }
    }
    updateSwitchesAndGates();
    if (movedAny) {
      sound?.tone?.(520, 0.08, 'triangle', 0.09, 760);
      statusBanner = '🔄 Freie Möbelpakete wurden wieder auf ihre Paletten zurückgestellt!';
    }
  }

  const getBadges = () => {
    const gotCount = items.filter((i) => i.got).length;
    return [
      {
        icon: '⏱️',
        label: `${Math.max(0, Math.ceil(timeLeft))}s`,
        tone: timeLeft <= 25 ? 'coral' : 'amber',
      },
      {
        icon: '🛒',
        label: `Liste: ${gotCount}/${items.length}`,
        tone: gotCount === items.length ? 'emerald' : 'ocean',
      },
      {
        icon: '✨',
        label: shinyCollected ? cfg.shinyPokemonLabel : 'Shiny: Geheim',
        tone: shinyCollected ? 'emerald' : 'dark',
      },
    ];
  };

  container.innerHTML = '';
  const shell = mountComicStageShell(container, {
    title: cfg.headerTitle,
    subtitle: cfg.headerSubtitle,
    portraitUrl: portraits?.helmut || '',
    badges: getBadges(),
    controlsHint:
      'WASD / Pfeiltasten: Laufen & Möbel-Pakete auf Schalter schieben · [R] Freie Pakete zurücksetzen · Kasse = Ziel!',
    accent: cfg.accent,
    hasHostAbort,
    onAbort: () => {
      if (finished) return;
      finishGame(false, 'IKEA-Einkauf abgebrochen — Helmut wartet draußen vor dem Eingang!');
    },
  });

  const headerRight = shell.headerEl.querySelector('.comic-shell-header-right');
  const abortBtn = shell.headerEl.querySelector('[data-plf-abort="1"]');
  const resetBtn = document.createElement('button');
  resetBtn.type = 'button';
  resetBtn.id = 'ikea-reset-crates-btn';
  resetBtn.className = 'btn btn-amber';
  resetBtn.style.cssText =
    'padding:5px 10px; font-size:12px; font-weight:800; border:2.5px solid #090d16; box-shadow:2px 2px 0 #090d16; border-radius:9px; cursor:pointer;';
  resetBtn.textContent = '🔄 Kisten [R]';
  resetBtn.addEventListener('click', resetUnplacedCrates);
  if (headerRight) {
    if (abortBtn) headerRight.insertBefore(resetBtn, abortBtn);
    else headerRight.appendChild(resetBtn);
  }

  shell.stageEl.style.cssText =
    'padding:8px 12px; align-items:center; background:#090d16; display:flex; flex-direction:column; gap:6px;';
  shell.stageEl.innerHTML = `
    <div id="ikea-stage" style="position:relative; width:100%; max-width:${CW}px; display:flex; justify-content:center;">
      <canvas id="ikea-canvas" class="minigame-canvas" style="max-width:100%; max-height:60vh; width:auto; height:auto; aspect-ratio:${CW} / ${CH}; border-radius:10px; display:block;"></canvas>
    </div>
  `;

  const stageEl = shell.stageEl.querySelector('#ikea-stage');
  const canvas = shell.stageEl.querySelector('#ikea-canvas');
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2.5);
  canvas.width = Math.round(CW * dpr);
  canvas.height = Math.round(CH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  readyOverlay = mountReadyOverlay(stageEl, {
    title: cfg.readyTitle,
    badge: cfg.readyBadge,
    playerColor: cfg.accent,
    playerLabel: `5 EINKAUFS-ZIELE + GEHEIMES ${cfg.shinyPokemonLabel.toUpperCase()} + KASSE`,
    accentColor: cfg.accent,
  });

  function dispatchExit(payload) {
    if (exitDispatched || destroyed) return;
    exitDispatched = true;
    cleanup();
    onFinish(payload);
  }

  function finishGame(won, summaryText) {
    if (finished || destroyed) return;
    finished = true;
    const gotCount = items.filter((i) => i.got).length;
    if (won) sound?.loveFanfare?.();
    else sound?.bump?.();

    const headline = won
      ? shinyCollected
        ? `🛒✨ IKEA-TRIUMPH & ${cfg.shinyPokemonLabel.toUpperCase()} ENTDECKT!`
        : '🛒🏆 IKEA-EINKAUF MIT HELMUT MEISTERHAFT GESCHAFFT!'
      : '⏱️ LADENSCHLUSS BEI IKEA!';

    const payload = {
      won,
      edition: cfg.edition,
      headline,
      summary: summaryText,
      timeRemaining: Math.max(0, Math.round(timeLeft)),
      itemsCollected: gotCount,
      shinyCollected,
      shinyPokemonId: shinyCollected ? cfg.shinyPokemonId : null,
    };

    resultOverlay = showCenteredResultOverlay(stageEl, {
      won,
      stampText: won ? (shinyCollected ? 'IKEA + SHINY!' : 'IKEA SIEG!') : 'LADENSCHLUSS',
      summaryHtml: `<strong>${headline}</strong><br/>${summaryText}<br/><span style="color:#fde047;">Artikel: ${gotCount}/${items.length} · Restzeit: ${Math.max(0, Math.ceil(timeLeft))}s</span>`,
      accentColor: won ? '#10b981' : '#f59e0b',
      exitBtnId: 'ikea-exit-btn',
      onExit: () => dispatchExit(payload),
    });
  }

  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault();
    }
    if (k === 'escape' && !hasHostAbort && !finished) {
      e.preventDefault();
      finishGame(false, 'IKEA-Einkauf pausiert — jederzeit ohne Sperre wiederholbar!');
      return;
    }
    if (k === 'r' && !e.repeat) {
      e.preventDefault();
      resetUnplacedCrates();
      return;
    }
    keys.add(k);
  };
  const onKeyUp = (e) => {
    keys.delete(e.key.toLowerCase());
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  let lastBadgeKey = '';
  function syncHeaderBadges() {
    const gotCount = items.filter((i) => i.got).length;
    const key = `${Math.ceil(timeLeft)}:${gotCount}:${shinyCollected ? 1 : 0}`;
    if (key !== lastBadgeKey) {
      lastBadgeKey = key;
      shell.setBadges(getBadges());
    }
  }

  function stepSimulation(dt) {
    animTime += dt;
    if (pushCooldown > 0) pushCooldown = Math.max(0, pushCooldown - dt);
    if (boostTimer > 0) boostTimer = Math.max(0, boostTimer - dt);
    if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);

    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.life -= dt;
      if (sp.life <= 0) sparks.splice(i, 1);
    }

    for (const cr of crates) {
      cr.px += (cr.c - cr.px) * Math.min(1, dt * 16);
      cr.py += (cr.r - cr.py) * Math.min(1, dt * 16);
    }

    if (finished || readyOverlay?.isWaiting()) return;

    timeLeft = Math.max(0, timeLeft - dt);
    if (timeLeft <= 0) {
      finishGame(false, 'Die 120 Sekunden sind um — versuch den IKEA-Run direkt nochmal!');
      return;
    }

    const inputX =
      (keys.has('d') || keys.has('arrowright') ? 1 : 0) -
      (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    const inputY =
      (keys.has('s') || keys.has('arrowdown') ? 1 : 0) -
      (keys.has('w') || keys.has('arrowup') ? 1 : 0);

    if (inputX !== 0 || inputY !== 0) {
      hero.facingX = inputX;
      hero.facingY = inputY;
    }

    const heroC = Math.floor(hero.x / T);
    const heroR = Math.floor(hero.y / T);
    const onBelt = heroR >= 0 && heroR < ROWS && heroC >= 0 && heroC < COLS && map[heroR][heroC] === 3;
    const baseSpeed = boostTimer > 0 ? 235 : 178;
    const beltPushX = onBelt ? 68 : 0;

    let vx = inputX * baseSpeed + beltPushX;
    let vy = inputY * baseSpeed;
    if (inputX !== 0 && inputY !== 0) {
      vx = inputX * baseSpeed * 0.7071 + beltPushX;
      vy = inputY * baseSpeed * 0.7071;
    }

    const rad = 11.5;

    // Horizontal movement + crate push check + Bomberman-style lane centering
    if (vx !== 0) {
      const nx = hero.x + vx * dt;
      const curR = Math.floor(hero.y / T);
      const leadC = Math.floor((nx + (vx > 0 ? rad : -rad)) / T);
      if (inputX !== 0 && inputY === 0 && (!isTileBlockedForHero(leadC, curR) || crates.some((k) => k.c === leadC && k.r === curR))) {
        const targetY = (curR + 0.5) * T;
        hero.y += (targetY - hero.y) * Math.min(1, dt * 14);
      }
      if (inputX !== 0 && leadC !== heroC) {
        tryPushCrateAt(leadC, curR, inputX > 0 ? 1 : -1, 0);
      }
      const rTop = Math.floor((hero.y - rad) / T);
      const rBot = Math.floor((hero.y + rad) / T);
      const cLeft = Math.floor((nx - rad) / T);
      const cRight = Math.floor((nx + rad) / T);
      if (
        !isTileBlockedForHero(cLeft, rTop) &&
        !isTileBlockedForHero(cRight, rTop) &&
        !isTileBlockedForHero(cLeft, rBot) &&
        !isTileBlockedForHero(cRight, rBot)
      ) {
        hero.x = nx;
      }
    }

    // Vertical movement + crate push check + Bomberman-style lane centering
    if (vy !== 0) {
      const ny = hero.y + vy * dt;
      const curC = Math.floor(hero.x / T);
      const leadR = Math.floor((ny + (vy > 0 ? rad : -rad)) / T);
      if (inputY !== 0 && inputX === 0 && (!isTileBlockedForHero(curC, leadR) || crates.some((k) => k.c === curC && k.r === leadR))) {
        const targetX = (curC + 0.5) * T;
        hero.x += (targetX - hero.x) * Math.min(1, dt * 14);
      }
      if (inputY !== 0 && leadR !== heroR) {
        tryPushCrateAt(curC, leadR, 0, inputY > 0 ? 1 : -1);
      }
      const rTop = Math.floor((ny - rad) / T);
      const rBot = Math.floor((ny + rad) / T);
      const cLeft = Math.floor((hero.x - rad) / T);
      const cRight = Math.floor((hero.x + rad) / T);
      if (
        !isTileBlockedForHero(cLeft, rTop) &&
        !isTileBlockedForHero(cRight, rTop) &&
        !isTileBlockedForHero(cLeft, rBot) &&
        !isTileBlockedForHero(cRight, rBot)
      ) {
        hero.y = ny;
      }
    }

    // Update safe checkpoint when standing in open non-hazard tile
    const nowC = Math.floor(hero.x / T);
    const nowR = Math.floor(hero.y / T);
    if (nowC >= 1 && nowC < COLS - 1 && nowR >= 1 && nowR < ROWS - 1 && map[nowR][nowC] === 2) {
      hero.safeX = hero.x;
      hero.safeY = hero.y;
    }

    // Collect Bistro boost
    if (
      bistroBoostAvailable &&
      Math.hypot(hero.x - (cfg.bistroPickup.c + 0.5) * T, hero.y - (cfg.bistroPickup.r + 0.5) * T) < 24
    ) {
      bistroBoostAvailable = false;
      boostTimer = 7.5;
      timeLeft = Math.min(TOTAL_TIME_SEC, timeLeft + 6);
      sound?.loveFanfare?.();
      spawnSparks(hero.x, hero.y, '#22c55e', 18);
      statusBanner = `🍽️ ${cfg.boostFoodLabel} vernascht! +6s Bonuszeit & 7,5s Sprint-Tempo!`;
    }

    // Collect shopping-list items
    for (const it of items) {
      if (!it.got && Math.hypot(hero.x - (it.c + 0.5) * T, hero.y - (it.r + 0.5) * T) < 23) {
        it.got = true;
        sound?.shinySparkle?.();
        spawnSparks(hero.x, hero.y, '#fde047', 16);
        const rem = items.filter((x) => !x.got).length;
        statusBanner =
          rem === 0
            ? '✅ Einkaufsliste komplett! Ab zur leuchtenden Selbstbedienungs-KASSE (oder hol erst das Shiny Pokémon)!'
            : `🛒 „${it.name}“ eingepackt! Noch ${rem} Artikel bis zur Kasse!`;
      }
    }

    // Collect Secret Shiny Pokémon!
    if (
      !shinyCollected &&
      Math.hypot(hero.x - (cfg.shinySpot.c + 0.5) * T, hero.y - (cfg.shinySpot.r + 0.5) * T) < 25
    ) {
      shinyCollected = true;
      sound?.loveFanfare?.();
      spawnSparks(hero.x, hero.y, '#fde047', 28);
      statusBanner = `✨ WAHNSINN! ${cfg.shinyPokemonLabel} (+25 % Werte) schließt sich deinem Team an! Jetzt zur Kasse!`;
    }

    // Check Self-Checkout Kasse Goal
    const allItemsGot = items.every((i) => i.got);
    if (
      allItemsGot &&
      Math.hypot(hero.x - (cfg.checkoutSpot.c + 0.5) * T, hero.y - (cfg.checkoutSpot.r + 0.5) * T) < 25
    ) {
      const shinySuffix = shinyCollected
        ? ` Inklusive geheimem ${cfg.shinyPokemonLabel} (+25 % Werte)!`
        : '';
      finishGame(
        true,
        `Alle 5 Artikel gescannt & mit Helmut durch den Ausgang spaziert!${shinySuffix}`
      );
      return;
    }

    // Step patrolling forklifts / shopping carts
    for (const hz of hazards) {
      const targetC = hz.dir > 0 ? hz.c2 : hz.c1;
      const targetR = hz.dir > 0 ? hz.r2 : hz.r1;
      const dc = targetC - hz.c;
      const dr = targetR - hz.r;
      const dist = Math.hypot(dc, dr);
      if (dist < 0.08) {
        hz.dir *= -1;
      } else {
        const nextC = hz.c + (dc / dist) * hz.speed * dt;
        const nextR = hz.r + (dr / dist) * hz.speed * dt;
        // Reverse cleanly if a pushed crate sits on the patrol lane
        if (crates.some((cr) => Math.hypot(cr.c + 0.5 - nextC, cr.r + 0.5 - nextR) < 0.78)) {
          hz.dir *= -1;
        } else {
          hz.c = nextC;
          hz.r = nextR;
        }
      }

      if (
        invulnTimer <= 0 &&
        Math.hypot(hero.x - hz.c * T, hero.y - hz.r * T) < 23
      ) {
        hitsTaken++;
        invulnTimer = 1.6;
        timeLeft = Math.max(2, timeLeft - 5);
        hero.x = hero.safeX;
        hero.y = hero.safeY;
        sound?.bump?.();
        spawnSparks(hero.x, hero.y, '#ef4444', 14);
        statusBanner =
          hz.kind === 'forklift'
            ? '🚜 Gabelstapler-Hupe! -5s & zurück zum sicheren Gang!'
            : '🛒 Einkaufswagen-Rempler! -5s — weiche den gelben Wagen aus!';
      }
    }

    syncHeaderBadges();
  }

  function render() {
    ctx.clearRect(0, 0, CW, CH);

    // IKEA blue-and-gold outer backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, CH);
    bg.addColorStop(0, '#071936');
    bg.addColorStop(1, '#0b254f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CW, CH);

    // Top IKEA Wayfinding & Shopping Checklist Strip
    ctx.fillStyle = '#0058a3';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(16, 8, CW - 32, 32, 9);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffda1a';
    ctx.font = '900 12.5px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      cfg.edition === 'anni' ? '🛋️ ANNI-SHOWROOM:' : '🏗️ TOBI-SB-HALLE:',
      28,
      24
    );

    let chipX = 166;
    for (const it of items) {
      const w = 114;
      ctx.fillStyle = it.got ? '#15803d' : 'rgba(15, 23, 42, 0.78)';
      ctx.strokeStyle = it.got ? '#86efac' : '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(chipX, 13, w, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = it.got ? '#dcfce7' : '#f8fafc';
      ctx.font = '800 10.5px "Space Grotesk", system-ui, sans-serif';
      ctx.fillText(`${it.got ? '✓ ' : '○ '}${it.name.slice(0, 14)}`, chipX + 7, 24);
      chipX += w + 6;
    }

    // Main Floor Grid
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = BOARD_X + c * T;
        const y = BOARD_Y + r * T;
        const tile = map[r][c];

        if (tile === 1) {
          // 3D-beveled IKEA high-bay shelf or showroom partition wall
          ctx.fillStyle = cfg.wallPrimary;
          ctx.fillRect(x, y, T, T);
          ctx.fillStyle = cfg.wallTop;
          ctx.fillRect(x + 2, y + 2, T - 4, 11);
          ctx.fillStyle = cfg.wallStripe;
          ctx.fillRect(x + 4, y + 15, T - 8, 4);
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 0.5, y + 0.5, T - 1, T - 1);
          continue;
        }

        // Base floor tile
        if (tile === 2) {
          ctx.fillStyle = (c + r) % 2 === 0 ? '#fef08a' : '#fde047';
        } else {
          ctx.fillStyle = (c + r) % 2 === 0 ? cfg.floorA : cfg.floorB;
        }
        ctx.fillRect(x, y, T, T);
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, T, T);

        // Shortcut floor arrow belt (3)
        if (tile === 3) {
          ctx.fillStyle = 'rgba(2, 132, 199, 0.22)';
          ctx.fillRect(x + 2, y + 6, T - 4, T - 12);
          const shift = ((animTime * 36) % 14) - 7;
          ctx.fillStyle = '#ffda1a';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(x + 12 + shift, y + 13);
          ctx.lineTo(x + 28 + shift, y + T / 2);
          ctx.lineTo(x + 12 + shift, y + T - 13);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // Electric Roller Gates (4, 5, 6)
        if (tile === 4 || tile === 5 || tile === 6) {
          const sw = switches.find((s) => s.gateTile === tile);
          const open = Boolean(sw?.active);
          if (!open) {
            ctx.fillStyle = tile === 6 ? '#78350f' : '#1e293b';
            ctx.fillRect(x + 2, y + 2, T - 4, T - 4);
            ctx.fillStyle = sw?.color || '#fbbf24';
            for (let bar = 6; bar < T - 6; bar += 9) {
              ctx.fillRect(x + 5, y + bar, T - 10, 4);
            }
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2.4;
            ctx.strokeRect(x + 2, y + 2, T - 4, T - 4);
            ctx.fillStyle = '#ffffff';
            ctx.font = '900 9px "Space Grotesk", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(sw?.label || 'TOR', x + T / 2, y + T / 2 + 1);
          } else {
            ctx.strokeStyle = sw?.color || '#22c55e';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([4, 4]);
            ctx.strokeRect(x + 4, y + 4, T - 8, T - 8);
            ctx.setLineDash([]);
          }
        }

        // Self-Checkout Kasse (7)
        if (tile === 7) {
          const allReady = items.every((i) => i.got);
          ctx.fillStyle = allReady ? '#16a34a' : '#475569';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.roundRect(x + 4, y + 4, T - 8, T - 8, 7);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fde047';
          ctx.font = '900 10px "Space Grotesk", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('KASSE', x + T / 2, y + T / 2 - 4);
          ctx.fillStyle = '#ffffff';
          ctx.font = '800 9px "Space Grotesk", sans-serif';
          ctx.fillText(allReady ? 'OFFEN!' : '5/5', x + T / 2, y + T / 2 + 9);
        }
      }
    }

    // Secret Shiny Alcove golden carpet highlight
    {
      const sx = BOARD_X + cfg.shinySpot.c * T;
      const sy = BOARD_Y + cfg.shinySpot.r * T;
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(sx + 3, sy + 3, T - 6, T - 6);
    }

    // Floor Pressure Switches
    for (const sw of switches) {
      const sx = BOARD_X + (sw.c + 0.5) * T;
      const sy = BOARD_Y + (sw.r + 0.5) * T;
      ctx.save();
      ctx.fillStyle = sw.active ? '#22c55e' : sw.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(sx, sy, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.font = '900 8.5px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sw.label, sx, sy);
      ctx.restore();
    }

    // Bistro Speed-Boost Platter
    if (bistroBoostAvailable) {
      const bx = BOARD_X + (cfg.bistroPickup.c + 0.5) * T;
      const by = BOARD_Y + (cfg.bistroPickup.r + 0.5) * T;
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (const [ox, oy] of [[-4, -2], [4, -2], [0, 4]]) {
        ctx.fillStyle = cfg.edition === 'anni' ? '#15803d' : '#92400e';
        ctx.beginPath();
        ctx.arc(bx + ox, by + oy, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Collectible Shopping List Items
    for (const it of items) {
      if (!it.got) {
        drawItemVector(
          ctx,
          it.kind,
          BOARD_X + (it.c + 0.5) * T,
          BOARD_Y + (it.r + 0.5) * T,
          animTime
        );
      }
    }

    // Secret Shiny Pokémon in Alcove!
    if (!shinyCollected) {
      drawShinyPokemonSprite(
        ctx,
        cfg.shinyPokemonId,
        BOARD_X + (cfg.shinySpot.c + 0.5) * T,
        BOARD_Y + (cfg.shinySpot.r + 0.5) * T,
        animTime
      );
    }

    // Pushable Flatpack Crates (BILLY / KALLAX / MALM)
    for (const cr of crates) {
      const cx = BOARD_X + cr.px * T + 4;
      const cy = BOARD_Y + cr.py * T + 4;
      const cw = T - 8;
      const onSw = switches.some((s) => s.c === cr.c && s.r === cr.r);
      ctx.save();
      ctx.fillStyle = onSw ? '#16a34a' : cr.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(cx, cy, cw, cw, 6);
      ctx.fill();
      ctx.stroke();
      // Cardboard packing tape & IKEA flatpack label
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(cx + 4, cy + cw / 2 - 6, cw - 8, 12);
      ctx.strokeRect(cx + 4, cy + cw / 2 - 6, cw - 8, 12);
      ctx.fillStyle = INK;
      ctx.font = '900 8px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cr.label, cx + cw / 2, cy + cw / 2);
      ctx.restore();
    }

    // Patrolling Forklifts & Shopping Carts
    for (const hz of hazards) {
      const hx = BOARD_X + hz.c * T;
      const hy = BOARD_Y + hz.r * T;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      if (hz.kind === 'forklift') {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.roundRect(-13, -12, 26, 24, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-8, -8, 16, 12);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(-10, 11, 5, 6);
        ctx.fillRect(5, 11, 5, 6);
      } else {
        // Yellow IKEA shopping cart / shopper
        ctx.fillStyle = '#ffda1a';
        ctx.beginPath();
        ctx.roundRect(-12, -10, 24, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#0058a3';
        ctx.lineWidth = 2;
        ctx.strokeRect(-8, -6, 16, 12);
      }
      ctx.restore();
    }

    // Active Hero (Tobi vs Anni Pop-Art character!)
    {
      const hx = BOARD_X + hero.x;
      const hy = BOARD_Y + hero.y;
      ctx.save();
      if (invulnTimer > 0 && Math.floor(animTime * 12) % 2 === 0) {
        ctx.globalAlpha = 0.55;
      }
      if (boostTimer > 0) {
        ctx.fillStyle = 'rgba(34, 197, 94, 0.32)';
        ctx.beginPath();
        ctx.arc(hx, hy, 19, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      // Yellow IKEA shopping bag in hand
      ctx.fillStyle = '#ffda1a';
      ctx.beginPath();
      ctx.roundRect(hx + 7, hy - 2, 9, 11, 2);
      ctx.fill();
      ctx.stroke();

      // Torso
      ctx.fillStyle = cfg.edition === 'anni' ? '#ec4899' : '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(hx - 9, hy - 5, 18, 15, 6);
      ctx.fill();
      ctx.stroke();

      // Head + Anni's shoulder-length hair or Tobi's cap!
      if (cfg.edition === 'anni') {
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.roundRect(hx - 10, hy - 17, 20, 16, 7);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#fed7aa';
      ctx.beginPath();
      ctx.arc(hx, hy - 11, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (cfg.edition === 'tobi') {
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(hx, hy - 13, 7.5, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Sparks
    for (const sp of sparks) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, sp.life * 2));
      ctx.fillStyle = sp.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Outer comic border around floorplan
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.strokeRect(BOARD_X, BOARD_Y, COLS * T, ROWS * T);

    // Bottom Live Status Ticker Bar
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.strokeStyle = cfg.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(16, CH - 24, CW - 32, 19, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.font = '800 11px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(statusBanner, CW / 2, CH - 14.5);
  }

  let lastT = performance.now();
  function loop(now) {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    stepSimulation(dt);
    render();
    rafId = requestAnimationFrame(loop);
  }

  updateSwitchesAndGates();
  render();
  rafId = requestAnimationFrame(loop);

  function cleanup() {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(rafId);
    readyOverlay?.destroy();
    resultOverlay?.destroy();
    resultOverlay = null;
    resetBtn.removeEventListener('click', resetUnplacedCrates);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    shell.destroy();
  }

  window.__PLF_HELMUT_STATE__ = () => ({
    edition: cfg.edition,
    finished,
    timeLeft: Number(timeLeft.toFixed(2)),
    heroC: Math.floor(hero.x / T),
    heroR: Math.floor(hero.y / T),
    heroYTile: Number((hero.y / T).toFixed(2)),
    collectedCount: items.filter((i) => i.got).length,
    totalItems: items.length,
    gatesOpen: switches.filter((s) => s.active).map((s) => s.label),
    shinyPokemonId: cfg.shinyPokemonId,
    shinyPokemonLabel: cfg.shinyPokemonLabel,
    shinyCollected,
    hitsTaken,
    crates: crates.map((c) => ({ id: c.id, label: c.label, c: c.c, r: c.r })),
    switches: switches.map((s) => ({ id: s.id, label: s.label, c: s.c, r: s.r, active: s.active })),
    readyWaiting: Boolean(readyOverlay?.isWaiting()),
    hasExitBtn: Boolean(stageEl.querySelector('#ikea-exit-btn')),
    collectShinyAndWinNow: () => {
      for (const it of items) it.got = true;
      shinyCollected = true;
      finishGame(
        true,
        `Alle 5 Artikel gescannt & ${cfg.shinyPokemonLabel} aus der Geheimnische gerettet!`
      );
    },
  });

  return cleanup;
}
