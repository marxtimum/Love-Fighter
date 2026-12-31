// Project Love Fighter v4.0 – Endboss 2: „Böse Nachbarn – Streich-Chaos auf Werners Hof“
// Playable by BOTH Tobi (prollo) & Anni (mausi) once 2x 80 stats are reached.
// Single rich „Neighbours from Hell“ 2D cutaway house game (Stages 2 & 3 removed):
//   - 6 lovingly illustrated & animated Pop-Art rooms across 3 floors (OG, EG, UG)
//   - Real swinging wooden doors between rooms & usable wooden staircases between floors
//   - Hiding spot in every room (Duschvorhang, Kleiderschrank, Speisekammer, Standuhr, Holztruhe, Spind)
//   - Classic Bottom HUD Bar: 7-slot Inventory Belt, Werner's Live Thought-Bubble & Wut-Thermometer (0-100%)
//   - Distinct Tobi Edition („Werners Aluhut-Bunker“) & Anni Edition („Werners Esoterik-Villa“)
//   - Funny slapstick animations & multi-room Combo Chains (spicy kitchen drink -> emergency sprint to bathroom!)

import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';
import { showCenteredResultOverlay } from '../ui/centeredResultOverlay.js';

const CW = 880;
const CH = 556;
const HOUSE_X = 34;
const HOUSE_Y = 30;
const HOUSE_W = 812;
const ROOM_W = 406;
const FLOOR_H = 136;
const HUD_Y = 446;
const HUD_H = 102;
const INK = '#090d16';

// Room indices (3 floors x 2 columns):
//   Floor 0 (OG): 0 = Badezimmer (Left),       1 = Schlaf- & Aluhut-Kammer (Right)
//   Floor 1 (EG): 2 = Kräuter-Küche (Left),    3 = Schwurbel-Stube (Right)
//   Floor 2 (UG): 4 = Werkbank-Kammer (Left),  5 = Funk- & Sat-Keller (Right)

const ROOM_DEFS = [
  {
    id: 0,
    floor: 0,
    col: 0,
    name: 'Badezimmer',
    shortName: 'Bad',
    wallTop: '#bae6fd',
    wallBot: '#7dd3fc',
    floorColor: '#0284c7',
    hideName: 'Duschvorhang',
    hideLocalX: 68,
    stairLocalX: 342,
  },
  {
    id: 1,
    floor: 0,
    col: 1,
    name: 'Aluhut-Schlafkammer',
    shortName: 'Schlafkammer',
    wallTop: '#fde68a',
    wallBot: '#fcd34d',
    floorColor: '#92400e',
    hideName: 'Kleiderschrank',
    hideLocalX: 336,
    stairLocalX: 64,
  },
  {
    id: 2,
    floor: 1,
    col: 0,
    name: 'Kräuter-Küche',
    shortName: 'Küche',
    wallTop: '#fed7aa',
    wallBot: '#fdba74',
    floorColor: '#c2410c',
    hideName: 'Speisekammer',
    hideLocalX: 66,
    stairLocalX: 342,
  },
  {
    id: 3,
    floor: 1,
    col: 1,
    name: 'Schwurbel-Stube',
    shortName: 'Stube',
    wallTop: '#fecdd3',
    wallBot: '#fda4af',
    floorColor: '#7c2d12',
    hideName: 'Alte Standuhr',
    hideLocalX: 340,
    stairLocalX: 64,
  },
  {
    id: 4,
    floor: 2,
    col: 0,
    name: 'Werkbank-Kammer',
    shortName: 'Werkbank',
    wallTop: '#cbd5e1',
    wallBot: '#94a3b8',
    floorColor: '#475569',
    hideName: 'Holztruhe',
    hideLocalX: 68,
    stairLocalX: 342,
  },
  {
    id: 5,
    floor: 2,
    col: 1,
    name: 'Funk- & Sat-Keller',
    shortName: 'Funk-Keller',
    wallTop: '#a7f3d0',
    wallBot: '#6ee7b7',
    floorColor: '#334155',
    hideName: 'Stahl-Spind',
    hideLocalX: 338,
    stairLocalX: 64,
  },
];

const EDITION_CONFIGS = {
  tobi: {
    edition: 'tobi',
    headerTitle: '😈 BÖSE NACHBARN: WERNERS ALUHUT-BUNKER',
    headerSubtitle: 'Tobi-Edition · 6 Zimmer · Kombiniere Chili-Kaffee, Schmierseife & Sekundenkleber bis 100 % Wut!',
    readyTitle: 'Böse Nachbarn · Tobi-Edition',
    readyBadge: '6 ZIMMER · KOMBO-STREICHE',
    accent: '#f97316',
    heroStartRoom: 4,
    heroStartLocalX: 118,
    wernerStartRoom: 3,
    // Patrol order of station IDs
    patrolOrder: ['coffee', 'armchair', 'tv', 'radio', 'boiler', 'aluhut', 'bath_floor'],
    pranks: [
      {
        itemId: 'chili',
        itemName: 'Habanero-Chili',
        pickupRoom: 4,
        pickupX: 158,
        stationId: 'coffee',
        stationName: 'Kaffeemaschine',
        stationRoom: 2,
        stationX: 186,
        rageGain: 22,
        lureNextStationId: 'bath_floor',
        gagKind: 'fire_mouth',
        scream: 'FEUER!! MEIN FILTERKAFFEE BRENNT WIE RAKETENTRIEBWERK — SOFORT INS BAD!!',
      },
      {
        itemId: 'soap',
        itemName: 'Schmierseife',
        pickupRoom: 2,
        pickupX: 274,
        stationId: 'bath_floor',
        stationName: 'Badfliesen',
        stationRoom: 0,
        stationX: 204,
        rageGain: 24,
        lureNextStationId: 'aluhut',
        gagKind: 'slip_crash',
        scream: 'HUI-SCHEPPER!! WER HAT SCHMIERSEIFE VORM WASCHBECKEN VERTEILT?!',
      },
      {
        itemId: 'glue',
        itemName: 'Sekundenkleber',
        pickupRoom: 4,
        pickupX: 278,
        stationId: 'aluhut',
        stationName: 'Aluhut-Ständer',
        stationRoom: 1,
        stationX: 212,
        rageGain: 24,
        lureNextStationId: null,
        gagKind: 'glued_hat',
        scream: 'AUAAA!! MEIN POLIERTER ALUHUT KLEBT SCHIEF AN DER AUGENBRAUE FEST!!',
      },
      {
        itemId: 'whoopee',
        itemName: 'XXL-Furzkissen',
        pickupRoom: 1,
        pickupX: 138,
        stationId: 'armchair',
        stationName: 'Ohrensessel',
        stationRoom: 3,
        stationX: 158,
        rageGain: 20,
        lureNextStationId: 'tv',
        gagKind: 'fart_cloud',
        scream: 'PRÖÖÖÖT?! WAS WAR DAS FÜR EIN DONNERSCHLAG IN MEINEM SESSEL?!',
      },
      {
        itemId: 'maus_vhs',
        itemName: 'Maus-Kassette',
        pickupRoom: 0,
        pickupX: 276,
        stationId: 'tv',
        stationName: 'Röhren-TV',
        stationRoom: 3,
        stationX: 266,
        rageGain: 22,
        lureNextStationId: null,
        gagKind: 'tv_maus',
        scream: 'NEIIIN!! DIE SENDUNG MIT DER MAUS ÜBERTÖNT MEINEN UFO-KANAL!!',
      },
      {
        itemId: 'wrench',
        itemName: 'Rohrzange',
        pickupRoom: 5,
        pickupX: 152,
        stationId: 'boiler',
        stationName: 'Heißwasser-Boiler',
        stationRoom: 4,
        stationX: 222,
        rageGain: 22,
        lureNextStationId: null,
        gagKind: 'steam_blast',
        scream: 'ZISCH-PFEIF!! DER GANZE KELLER STEHT UNTER DAMPFSAUNA!!',
      },
      {
        itemId: 'magnet',
        itemName: 'Neodym-Magnet',
        pickupRoom: 3,
        pickupX: 112,
        stationId: 'radio',
        stationName: 'Röhren-Funkgerät',
        stationRoom: 5,
        stationX: 232,
        rageGain: 22,
        lureNextStationId: null,
        gagKind: 'sparks_radio',
        scream: 'FIEP-KRACH!! MEIN KURZWELLEN-FUNKGERÄT SPIELT BAYERISCHE POLKA!!',
      },
    ],
  },
  anni: {
    edition: 'anni',
    headerTitle: '😈 BÖSE NACHBARN: WERNERS ESOTERIK-VILLA',
    headerSubtitle: 'Anni-Edition · 6 Zimmer · Chili-Salz-Tee, Pinkes Haar-Shampoo & Glitzer-Sturm bis 100 % Wut!',
    readyTitle: 'Böse Nachbarn · Anni-Edition',
    readyBadge: '6 ZIMMER · ESOTERIK-CHAOS',
    accent: '#ec4899',
    heroStartRoom: 5,
    heroStartLocalX: 288,
    wernerStartRoom: 1,
    patrolOrder: ['tea', 'shampoo', 'robe', 'tv_anni', 'fan', 'boots', 'crystal'],
    pranks: [
      {
        itemId: 'saltmix',
        itemName: 'Chili-Salz-Essenz',
        pickupRoom: 3,
        pickupX: 116,
        stationId: 'tea',
        stationName: 'Kräutertee-Kessel',
        stationRoom: 2,
        stationX: 186,
        rageGain: 22,
        lureNextStationId: 'shampoo',
        gagKind: 'fire_mouth',
        scream: 'PFUI SPINNE!! MEIN BERGKRÄUTER-TEE SCHMECKT NACH TABASCO — RAUF INS BAD!!',
      },
      {
        itemId: 'pink_dye',
        itemName: 'Pinke Haarfarbe',
        pickupRoom: 5,
        pickupX: 146,
        stationId: 'shampoo',
        stationName: 'Shampoo-Regal',
        stationRoom: 0,
        stationX: 204,
        rageGain: 24,
        lureNextStationId: 'robe',
        gagKind: 'pink_hair',
        scream: 'KREISCH!! MEINE HAARE LEUCHTEN ZUCKERWATTE-PINK UNTERM ALUHUT!!',
      },
      {
        itemId: 'itch_powder',
        itemName: 'Juckpulver',
        pickupRoom: 2,
        pickupX: 282,
        stationId: 'robe',
        stationName: 'Bademantel',
        stationRoom: 1,
        stationX: 212,
        rageGain: 24,
        lureNextStationId: null,
        gagKind: 'itch_dance',
        scream: 'KRATZ-ZAPPEL!! TAUSEND BRENNNESSELN IN MEINEM FLAUSCH-BADEMANTEL!!',
      },
      {
        itemId: 'wobble_plug',
        itemName: 'Herz-Störsender',
        pickupRoom: 4,
        pickupX: 152,
        stationId: 'tv_anni',
        stationName: 'Röhren-TV',
        stationRoom: 3,
        stationX: 266,
        rageGain: 22,
        lureNextStationId: null,
        gagKind: 'tv_maus',
        scream: 'ROSA HERZCHEN AUF MEINEM SATELLITEN-MONITOR?! WER FUNKT DA REIN?!',
      },
      {
        itemId: 'glitter',
        itemName: 'Glitzer-Konfetti',
        pickupRoom: 1,
        pickupX: 136,
        stationId: 'fan',
        stationName: 'Keller-Lüfter',
        stationRoom: 5,
        stationX: 196,
        rageGain: 22,
        lureNextStationId: 'boots',
        gagKind: 'glitter_storm',
        scream: 'GLITZER-ALARM!! DER VENTILATOR PUSTET EINHORN-KONFETTI IN MEINEN BART!!',
      },
      {
        itemId: 'ducky',
        itemName: 'Quietscheente',
        pickupRoom: 0,
        pickupX: 146,
        stationId: 'boots',
        stationName: 'Gummistiefel',
        stationRoom: 5,
        stationX: 282,
        rageGain: 20,
        lureNextStationId: null,
        gagKind: 'squeak_boot',
        scream: 'QUIETSCH-QUAK?! IN MEINEM RECHTEN GUMMISTIEFEL SITZT EINE BADEENTE!!',
      },
      {
        itemId: 'disco_orb',
        itemName: 'Disco-Kristall',
        pickupRoom: 3,
        pickupX: 212,
        stationId: 'crystal',
        stationName: 'Werkbank-Lampe',
        stationRoom: 4,
        stationX: 222,
        rageGain: 22,
        lureNextStationId: null,
        gagKind: 'glitter_storm',
        scream: 'MEINE AUGEN!! DIE WERKBANK BLINKT WIE EINE GLOCKENBACH-DISCO!!',
      },
    ],
  },
};

function getRoomOrigin(roomId) {
  const def = ROOM_DEFS[roomId] || ROOM_DEFS[0];
  return {
    x: HOUSE_X + def.col * ROOM_W,
    y: HOUSE_Y + def.floor * FLOOR_H,
    def,
  };
}

function drawPrankItemIcon(ctx, itemId, cx, cy, scale = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;

  if (itemId === 'chili' || itemId === 'saltmix') {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(0, 2, 11, 5.5, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(7, -3);
    ctx.lineTo(12, -8);
    ctx.stroke();
  } else if (itemId === 'soap' || itemId === 'pink_dye') {
    ctx.fillStyle = itemId === 'pink_dye' ? '#ec4899' : '#38bdf8';
    ctx.beginPath();
    ctx.roundRect(-10, -7, 20, 14, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(6, -8, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (itemId === 'glue' || itemId === 'itch_powder') {
    ctx.fillStyle = itemId === 'glue' ? '#facc15' : '#84cc16';
    ctx.beginPath();
    ctx.roundRect(-7, -8, 14, 18, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(-4, -8);
    ctx.lineTo(0, -14);
    ctx.lineTo(4, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (itemId === 'whoopee' || itemId === 'ducky') {
    ctx.fillStyle = itemId === 'ducky' ? '#fde047' : '#fb7185';
    ctx.beginPath();
    ctx.arc(0, 2, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (itemId === 'ducky') {
      ctx.fillStyle = '#f97316';
      ctx.fillRect(6, -2, 6, 4);
    } else {
      ctx.fillRect(8, 0, 5, 4);
    }
  } else if (itemId === 'maus_vhs' || itemId === 'wobble_plug') {
    ctx.fillStyle = itemId === 'wobble_plug' ? '#f472b6' : '#f97316';
    ctx.beginPath();
    ctx.roundRect(-11, -7, 22, 14, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(-4, 0, 3, 0, Math.PI * 2);
    ctx.arc(4, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (itemId === 'wrench') {
    ctx.rotate(-0.5);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.roundRect(-11, -3.5, 18, 7, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(8, 0, 5.5, 0.5, Math.PI * 1.5);
    ctx.fill();
    ctx.stroke();
  } else if (itemId === 'magnet') {
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 8, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-10.5, 0, 5, 6);
    ctx.fillRect(5.5, 0, 5, 6);
  } else {
    // Glitter / Disco orb
    ctx.fillStyle = '#a855f7';
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(-3, -3, 2.5, 0, Math.PI * 2);
    ctx.arc(3, 3, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function launchWernerFinale(container, player, deps = {}, onFinish) {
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

  const pranks = cfg.pranks.map((p) => ({
    ...p,
    pickedUp: false,
    armed: false,
    triggeredCount: 0,
  }));

  let rage = 0;
  let hearts = 3;
  let combosTriggered = 0;
  let comboChainCount = 0;
  let comboWindowTimer = 0;
  let animTime = 0;
  let doorSwingTimer = 0;
  let doorSwingFloor = -1;
  let speechBanner =
    cfg.edition === 'anni'
      ? 'Anni-Edition: Sammle die 7 Streich-Utensilien ein, versteck dich vor Werner & treib sein Wut-Thermometer auf 100 %!'
      : 'Tobi-Edition: Sammle Chili, Schmierseife & Werkzeug ein, nutze Türen/Treppen & bring Werner auf 100 % Wut!';

  const hero = {
    room: cfg.heroStartRoom,
    x: cfg.heroStartLocalX,
    hidden: false,
    rigTimer: 0,
    rigTarget: null,
    autoGoal: null, // { targetRoom, targetX, action }
    caughtInvuln: 0,
    facing: 1,
  };

  const werner = {
    room: cfg.wernerStartRoom,
    x: 210,
    patrolIdx: 0,
    forcedStationId: null,
    state: 'walking', // 'walking' | 'inspecting' | 'tantrum'
    stateTimer: 0,
    activeGag: null,
    facing: -1,
  };

  const sparks = [];
  const keys = new Set();
  const hasHostAbort = Boolean(container.closest?.('.modal-card')?.querySelector?.('.minigame-abort-bar'));

  function getActiveWernerTargetPrank() {
    if (werner.forcedStationId) {
      const forced = pranks.find((p) => p.stationId === werner.forcedStationId);
      if (forced) return forced;
    }
    const sid = cfg.patrolOrder[werner.patrolIdx % cfg.patrolOrder.length];
    return pranks.find((p) => p.stationId === sid) || pranks[0];
  }

  function spawnRoomSparks(roomId, localX, localY, color = '#fde047', count = 16) {
    const orig = getRoomOrigin(roomId);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 45 + Math.random() * 125;
      sparks.push({
        x: orig.x + localX,
        y: orig.y + localY,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 28,
        color,
        life: 0.55 + Math.random() * 0.25,
      });
    }
  }

  function findNextStepRoom(fromRoom, toRoom) {
    if (fromRoom === toRoom) return fromRoom;
    const fromDef = ROOM_DEFS[fromRoom];
    const toDef = ROOM_DEFS[toRoom];
    if (fromDef.floor === toDef.floor) {
      return toRoom;
    }
    const nextFloor = fromDef.floor + (toDef.floor > fromDef.floor ? 1 : -1);
    return nextFloor * 2 + fromDef.col;
  }

  function interactAtHeroPosition() {
    if (finished || readyOverlay?.isWaiting()) return false;

    // 1. Pick up nearby item in current room
    for (const p of pranks) {
      if (!p.pickedUp && p.pickupRoom === hero.room && Math.abs(hero.x - p.pickupX) <= 38) {
        p.pickedUp = true;
        hero.hidden = false;
        sound?.shinySparkle?.();
        spawnRoomSparks(hero.room, p.pickupX, 92, '#fde047', 14);
        speechBanner = `🎒 „${p.itemName}“ eingesteckt! Präpariere damit jetzt: ${p.stationName} (${ROOM_DEFS[p.stationRoom].shortName})!`;
        return true;
      }
    }

    // 2. Rig nearby prank station in current room (can re-arm after Werner triggered it if needed!)
    for (const p of pranks) {
      if (p.pickedUp && !p.armed && p.stationRoom === hero.room && Math.abs(hero.x - p.stationX) <= 44) {
        p.armed = true;
        hero.hidden = false;
        sound?.click?.();
        spawnRoomSparks(hero.room, p.stationX, 82, '#22c55e', 16);
        speechBanner = `😈 FALLE SCHARF! ${p.stationName} ist mit „${p.itemName}“ präpariert — schnell verstecken oder weiter!`;
        return true;
      }
    }

    // 3. Toggle hiding spot if standing near hideLocalX
    const rDef = ROOM_DEFS[hero.room];
    if (Math.abs(hero.x - rDef.hideLocalX) <= 42) {
      hero.hidden = !hero.hidden;
      sound?.click?.();
      speechBanner = hero.hidden
        ? `🫣 Versteckt (${rDef.hideName}) — Werner sieht dich hier nicht!`
        : '👟 Aus dem Versteck geschlüpft!';
      return true;
    }

    return false;
  }

  function toggleHideOrWalkToHide() {
    if (finished || readyOverlay?.isWaiting()) return;
    if (hero.hidden) {
      hero.hidden = false;
      sound?.click?.();
      return;
    }
    const rDef = ROOM_DEFS[hero.room];
    if (Math.abs(hero.x - rDef.hideLocalX) <= 44) {
      hero.hidden = true;
      hero.autoGoal = null;
      sound?.click?.();
      speechBanner = `🫣 Versteckt (${rDef.hideName}) — sicher vor Werners Blick!`;
    } else {
      hero.autoGoal = { targetRoom: hero.room, targetX: rDef.hideLocalX, action: 'hide' };
    }
  }

  function tryChangeFloor(deltaFloor) {
    if (finished || readyOverlay?.isWaiting()) return false;
    const curDef = ROOM_DEFS[hero.room];
    const nextFloor = curDef.floor + deltaFloor;
    if (nextFloor < 0 || nextFloor > 2) return false;
    if (Math.abs(hero.x - curDef.stairLocalX) <= 52) {
      hero.hidden = false;
      hero.room = nextFloor * 2 + curDef.col;
      hero.x = ROOM_DEFS[hero.room].stairLocalX;
      sound?.click?.();
      return true;
    }
    return false;
  }

  const getBadges = () => [
    {
      icon: '🌡️',
      label: `Wut: ${Math.min(100, Math.round(rage))}%`,
      tone: rage >= 75 ? 'emerald' : 'amber',
    },
    {
      icon: '🔥',
      label: `Kombos: ${combosTriggered}`,
      tone: combosTriggered > 0 ? 'emerald' : 'ocean',
    },
    {
      icon: '❤️',
      label: `Tarnung: ${hearts}/3`,
      tone: hearts <= 1 ? 'coral' : 'emerald',
    },
  ];

  container.innerHTML = '';
  const shell = mountComicStageShell(container, {
    title: cfg.headerTitle,
    subtitle: cfg.headerSubtitle,
    portraitUrl: portraits?.werner || '',
    badges: getBadges(),
    controlsHint:
      'A/D (Türen) · W/S an Treppe (Stockwerk) · [E/SPACE] Aufheben & Falle stellen · [Q/SHIFT] Verstecken · Oder per Maus klicken!',
    accent: cfg.accent,
    hasHostAbort,
    onAbort: () => {
      if (finished) return;
      finishGame(false, 'Streich-Mission abgebrochen — Werners Hof bleibt jederzeit offen!');
    },
  });

  shell.stageEl.style.cssText =
    'padding:6px 10px; align-items:center; background:#090d16; display:flex; flex-direction:column; gap:4px;';
  shell.stageEl.innerHTML = `
    <div id="wf-stage" style="position:relative; width:100%; max-width:${CW}px; display:flex; justify-content:center;">
      <canvas id="wf-canvas" class="minigame-canvas" style="max-width:100%; max-height:60vh; width:auto; height:auto; aspect-ratio:${CW} / ${CH}; border-radius:10px; display:block; cursor:pointer;"></canvas>
    </div>
  `;

  const stageEl = shell.stageEl.querySelector('#wf-stage');
  const canvas = shell.stageEl.querySelector('#wf-canvas');
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2.5);
  canvas.width = Math.round(CW * dpr);
  canvas.height = Math.round(CH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const imgWerner = new Image();
  if (portraits?.werner) imgWerner.src = portraits.werner;

  readyOverlay = mountReadyOverlay(stageEl, {
    title: cfg.readyTitle,
    badge: cfg.readyBadge,
    playerColor: cfg.accent,
    playerLabel: '6 ZIMMER · STREICHE KOMBINIEREN · BEI GEFAHR VERSTECKEN!',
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
    if (won) sound?.loveFanfare?.();
    else sound?.stealthAlert?.();

    const headline = won
      ? '😈🌡️ 100 % WEISSGLUT! WERNERS ALUHUT FLIEGT IN DIE UMLAUFBAHN!'
      : '🧹 ERWISCHT! WERNER FUCHTELT MIT DEM REISIGBESEN!';

    const payload = {
      won,
      edition: cfg.edition,
      headline,
      summary: summaryText,
      rageReached: Math.min(100, Math.round(rage)),
      combosTriggered,
      timeRemaining: 30,
    };

    resultOverlay = showCenteredResultOverlay(stageEl, {
      won,
      stampText: won ? '100 % WEISSGLUT!' : 'ERWISCHT!',
      summaryHtml: `<strong>${headline}</strong><br/>${summaryText}<br/><span style="color:#fde047;">Wut-Thermometer: ${Math.min(100, Math.round(rage))} % · Kombos: ${combosTriggered}×</span>`,
      accentColor: won ? '#10b981' : '#f97316',
      exitBtnId: 'wf-exit-btn',
      onExit: () => dispatchExit(payload),
    });
  }

  const onPointerDown = (e) => {
    if (finished || readyOverlay?.isWaiting()) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const mx = ((e.clientX - rect.left) / rect.width) * CW;
    const my = ((e.clientY - rect.top) / rect.height) * CH;

    // Click inside house rooms
    if (
      mx >= HOUSE_X &&
      mx <= HOUSE_X + HOUSE_W &&
      my >= HOUSE_Y &&
      my <= HOUSE_Y + FLOOR_H * 3
    ) {
      const col = mx < HOUSE_X + ROOM_W ? 0 : 1;
      const floor = Math.max(0, Math.min(2, Math.floor((my - HOUSE_Y) / FLOOR_H)));
      const clickedRoom = floor * 2 + col;
      const localX = Math.max(36, Math.min(ROOM_W - 36, mx - (HOUSE_X + col * ROOM_W)));
      const rDef = ROOM_DEFS[clickedRoom];

      // Determine smart interaction if clicking on a pickup, station, or hiding spot
      let action = 'move';
      let snapX = localX;
      if (Math.abs(localX - rDef.hideLocalX) <= 32) {
        action = 'hide';
        snapX = rDef.hideLocalX;
      } else {
        const itemHit = pranks.find(
          (p) => !p.pickedUp && p.pickupRoom === clickedRoom && Math.abs(localX - p.pickupX) <= 30
        );
        const stationHit = pranks.find(
          (p) => p.pickedUp && !p.armed && p.stationRoom === clickedRoom && Math.abs(localX - p.stationX) <= 34
        );
        if (itemHit) {
          action = 'interact';
          snapX = itemHit.pickupX;
        } else if (stationHit) {
          action = 'interact';
          snapX = stationHit.stationX;
        }
      }
      hero.hidden = false;
      hero.autoGoal = { targetRoom: clickedRoom, targetX: snapX, action };
    }
  };

  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault();
    }
    if (k === 'escape' && !hasHostAbort && !finished) {
      e.preventDefault();
      finishGame(false, 'Streich-Mission pausiert — jederzeit ohne Sperre spielbar!');
      return;
    }
    if ((k === 'e' || k === ' ' || k === 'enter') && !e.repeat) {
      hero.autoGoal = null;
      interactAtHeroPosition();
      return;
    }
    if ((k === 'q' || k === 'h' || k === 'shift') && !e.repeat) {
      toggleHideOrWalkToHide();
      return;
    }
    if ((k === 'w' || k === 'arrowup') && !e.repeat) {
      hero.autoGoal = null;
      tryChangeFloor(-1);
      return;
    }
    if ((k === 's' || k === 'arrowdown') && !e.repeat) {
      hero.autoGoal = null;
      tryChangeFloor(1);
      return;
    }
    keys.add(k);
  };
  const onKeyUp = (e) => {
    keys.delete(e.key.toLowerCase());
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  let lastBadgeKey = '';
  function syncBadges() {
    const key = `${Math.round(rage)}:${combosTriggered}:${hearts}`;
    if (key !== lastBadgeKey) {
      lastBadgeKey = key;
      shell.setBadges(getBadges());
    }
  }

  function moveCharacterToward(actor, destRoom, destLocalX, speed, dt) {
    if (actor.room === destRoom) {
      const dx = destLocalX - actor.x;
      if (Math.abs(dx) <= speed * dt) {
        actor.x = destLocalX;
        return true;
      }
      actor.facing = dx >= 0 ? 1 : -1;
      actor.x += Math.sign(dx) * speed * dt;
      return false;
    }

    const curDef = ROOM_DEFS[actor.room];
    const nextRoom = findNextStepRoom(actor.room, destRoom);
    const nextDef = ROOM_DEFS[nextRoom];

    if (curDef.floor === nextDef.floor) {
      // Walk through the center swinging wooden door!
      const doorX = curDef.col === 0 ? ROOM_W - 14 : 14;
      const dx = doorX - actor.x;
      actor.facing = dx >= 0 ? 1 : -1;
      if (Math.abs(dx) <= speed * dt + 4) {
        actor.room = nextRoom;
        actor.x = nextDef.col === 1 ? 22 : ROOM_W - 22;
        doorSwingFloor = curDef.floor;
        doorSwingTimer = 0.45;
      } else {
        actor.x += Math.sign(dx) * speed * dt;
      }
      return false;
    }

    // Walk to stairwell and climb up/down!
    const dx = curDef.stairLocalX - actor.x;
    if (Math.abs(dx) <= speed * dt + 4) {
      actor.room = nextRoom;
      actor.x = nextDef.stairLocalX;
    } else {
      actor.facing = dx >= 0 ? 1 : -1;
      actor.x += Math.sign(dx) * speed * dt;
    }
    return false;
  }

  function stepSimulation(dt) {
    animTime += dt;
    if (doorSwingTimer > 0) doorSwingTimer = Math.max(0, doorSwingTimer - dt);
    if (comboWindowTimer > 0) {
      comboWindowTimer = Math.max(0, comboWindowTimer - dt);
      if (comboWindowTimer === 0) comboChainCount = 0;
    }
    if (hero.caughtInvuln > 0) hero.caughtInvuln = Math.max(0, hero.caughtInvuln - dt);

    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.life -= dt;
      if (sp.life <= 0) sparks.splice(i, 1);
    }

    if (finished || readyOverlay?.isWaiting()) return;

    // 1. Hero Keyboard / Click-to-Walk Movement
    const moveDir =
      (keys.has('d') || keys.has('arrowright') ? 1 : 0) -
      (keys.has('a') || keys.has('arrowleft') ? 1 : 0);

    if (moveDir !== 0) {
      hero.autoGoal = null;
      hero.hidden = false;
      hero.facing = moveDir;
      const heroSpeed = 228;
      const nx = hero.x + moveDir * heroSpeed * dt;
      const curDef = ROOM_DEFS[hero.room];
      if (curDef.col === 0 && nx > ROOM_W - 26) {
        // Walk through center door to right room!
        hero.room = curDef.floor * 2 + 1;
        hero.x = 30;
        doorSwingFloor = curDef.floor;
        doorSwingTimer = 0.45;
        sound?.click?.();
      } else if (curDef.col === 1 && nx < 26) {
        // Walk through center door to left room!
        hero.room = curDef.floor * 2;
        hero.x = ROOM_W - 30;
        doorSwingFloor = curDef.floor;
        doorSwingTimer = 0.45;
        sound?.click?.();
      } else {
        hero.x = Math.max(28, Math.min(ROOM_W - 28, nx));
      }
    } else if (hero.autoGoal) {
      const arrived = moveCharacterToward(
        hero,
        hero.autoGoal.targetRoom,
        hero.autoGoal.targetX,
        235,
        dt
      );
      if (arrived) {
        const goalAction = hero.autoGoal.action;
        hero.autoGoal = null;
        if (goalAction === 'hide') {
          hero.hidden = true;
          sound?.click?.();
          speechBanner = `🫣 Versteckt (${ROOM_DEFS[hero.room].hideName})!`;
        } else if (goalAction === 'interact') {
          interactAtHeroPosition();
        }
      }
    }

    // 2. Werner Patrol, Slapstick Tantrums & Combo Chains!
    const targetPrank = getActiveWernerTargetPrank();
    if (werner.state === 'walking') {
      const wernerSpeed = werner.forcedStationId ? 182 : 104;
      const arrived = moveCharacterToward(
        werner,
        targetPrank.stationRoom,
        targetPrank.stationX,
        wernerSpeed,
        dt
      );
      if (arrived) {
        if (targetPrank.armed) {
          // BOOM! Werner triggers the rigged prank!
          targetPrank.armed = false;
          targetPrank.triggeredCount++;
          const isCombo = comboWindowTimer > 0;
          if (isCombo) {
            combosTriggered++;
            comboChainCount++;
          } else {
            comboChainCount = 1;
          }
          const comboBonus = isCombo ? Math.min(18, 10 + (comboChainCount - 2) * 4) : 0;
          rage = Math.min(100, rage + targetPrank.rageGain + comboBonus);
          comboWindowTimer = 16.5;

          werner.state = 'tantrum';
          werner.stateTimer = 2.4;
          werner.activeGag = targetPrank.gagKind;
          werner.forcedStationId = targetPrank.lureNextStationId || null;
          if (!werner.forcedStationId) {
            werner.patrolIdx = (werner.patrolIdx + 1) % cfg.patrolOrder.length;
          }

          sound?.loveFanfare?.();
          spawnRoomSparks(
            werner.room,
            werner.x,
            74,
            isCombo ? '#f43f5e' : '#fde047',
            isCombo ? 26 : 18
          );
          speechBanner = isCombo
            ? `🔥 KOMBO-STREICH ×${comboChainCount} (+${targetPrank.rageGain + comboBonus}% Wut)! „${targetPrank.scream}“`
            : `💥 STREICH TREFFER (+${targetPrank.rageGain}% Wut)! „${targetPrank.scream}“`;

          if (rage >= 100) {
            syncBadges();
            finishGame(
              true,
              `Werners Wut-Thermometer ist bei 100 % geplatzt (${combosTriggered}× Kombo-Streiche)!`
            );
            return;
          }
        } else {
          // Peaceful inspection for 1.3s
          werner.state = 'inspecting';
          werner.stateTimer = 1.35;
          werner.forcedStationId = null;
        }
      }
    } else if (werner.state === 'inspecting') {
      werner.stateTimer -= dt;
      if (werner.stateTimer <= 0) {
        werner.state = 'walking';
        werner.patrolIdx = (werner.patrolIdx + 1) % cfg.patrolOrder.length;
      }
    } else if (werner.state === 'tantrum') {
      werner.stateTimer -= dt;
      if (werner.stateTimer <= 0) {
        werner.state = 'walking';
        werner.activeGag = null;
      }
    }

    // 3. Stealth Detection Check (Werner spots unhidden hero in same room unless in tantrum!)
    if (
      werner.room === hero.room &&
      !hero.hidden &&
      hero.caughtInvuln <= 0 &&
      werner.state !== 'tantrum' &&
      Math.abs(werner.x - hero.x) < 135
    ) {
      hearts--;
      hero.caughtInvuln = 2.6;
      hero.autoGoal = null;
      sound?.stealthAlert?.();
      spawnRoomSparks(hero.room, hero.x, 82, '#ef4444', 18);

      if (hearts <= 0) {
        syncBadges();
        finishGame(
          false,
          'Werner hat dich dreimal mit dem Reisigbesen erwischt — schlüpf mit [Q] rechtzeitig ins Versteck!'
        );
        return;
      }

      // Respawn hero safely on a different floor!
      const safeFloor = (ROOM_DEFS[werner.room].floor + 2) % 3;
      hero.room = safeFloor * 2;
      hero.x = ROOM_DEFS[hero.room].hideLocalX;
      hero.hidden = true;
      speechBanner = `❗ ERWISCHT! Werner fuchtelt mit dem Besen (-1 Tarn-Herz, noch ${hearts}/3)! Du bist ins sichere Versteck gesprintet!`;
    }

    syncBadges();
  }

  function drawRoomInterior(roomDef, rx, ry) {
    // Wall gradient + floor plank strip
    const wg = ctx.createLinearGradient(rx, ry, rx, ry + FLOOR_H);
    wg.addColorStop(0, roomDef.wallTop);
    wg.addColorStop(0.84, roomDef.wallBot);
    wg.addColorStop(0.84, roomDef.floorColor);
    wg.addColorStop(1, roomDef.floorColor);
    ctx.fillStyle = wg;
    ctx.fillRect(rx, ry, ROOM_W, FLOOR_H);

    // Baseboard trim
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(rx, ry + FLOOR_H * 0.84);
    ctx.lineTo(rx + ROOM_W, ry + FLOOR_H * 0.84);
    ctx.stroke();

    // Room name tag top-left/top-right
    ctx.fillStyle = 'rgba(9, 13, 22, 0.78)';
    ctx.beginPath();
    ctx.roundRect(rx + 10, ry + 7, 132, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.font = '800 10px "Space Grotesk", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(roomDef.name.toUpperCase(), rx + 16, ry + 16);

    const floorY = ry + FLOOR_H * 0.84;

    // 1. Stairwell Landing & Wooden Stairs
    {
      const sx = rx + roomDef.stairLocalX;
      ctx.fillStyle = 'rgba(120, 53, 15, 0.25)';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(sx - 22, floorY - 68, 44, 68, 5);
      ctx.fill();
      ctx.stroke();
      for (let st = 0; st < 5; st++) {
        ctx.fillStyle = '#b45309';
        ctx.fillRect(sx - 18, floorY - 12 - st * 12, 36, 5);
      }
      ctx.fillStyle = '#fde047';
      ctx.font = '900 8.5px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      const arrowTxt = roomDef.floor === 0 ? '▼ EG' : roomDef.floor === 1 ? '▲OG ▼UG' : '▲ EG';
      ctx.fillText(arrowTxt, sx, floorY - 74);
    }

    // 2. Hiding Spot Furniture (with green stealth outline when hero is hidden inside!)
    {
      const hx = rx + roomDef.hideLocalX;
      const heroInside = hero.hidden && hero.room === roomDef.id;
      ctx.save();
      ctx.strokeStyle = heroInside ? '#22c55e' : INK;
      ctx.lineWidth = heroInside ? 3.2 : 2.2;
      if (roomDef.id === 0) {
        // Turquoise Shower Curtain
        ctx.fillStyle = '#2dd4bf';
        ctx.beginPath();
        ctx.roundRect(hx - 22, floorY - 72, 44, 72, 4);
        ctx.fill();
        ctx.stroke();
      } else if (roomDef.id === 1 || roomDef.id === 5) {
        // Oak Wardrobe / Steel Locker
        ctx.fillStyle = roomDef.id === 1 ? '#92400e' : '#64748b';
        ctx.beginPath();
        ctx.roundRect(hx - 22, floorY - 74, 44, 74, 4);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(hx, floorY - 74);
        ctx.lineTo(hx, floorY);
        ctx.stroke();
      } else if (roomDef.id === 3) {
        // Grandfather Clock
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.roundRect(hx - 17, floorY - 76, 34, 76, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.arc(hx, floorY - 58, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Pantry Curtain / Wooden Chest
        ctx.fillStyle = roomDef.id === 2 ? '#fb923c' : '#854d0e';
        ctx.beginPath();
        ctx.roundRect(hx - 22, floorY - 54, 44, 54, 5);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = heroInside ? '#4ade80' : '#0f172a';
      ctx.font = '900 8px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(heroInside ? '🫣 TARNUNG' : '[Q] VERSTECK', hx, floorY - 80);
      ctx.restore();
    }

    // 3. Room-Specific Detailed Pop-Art Props & Prank Stations!
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    if (roomDef.id === 0) {
      // Bathroom: Clawfoot bathtub, steamed mirror & Shampoo shelf
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(rx + 148, floorY - 34, 88, 30, 10);
      ctx.fill();
      ctx.stroke();
      // Mirror & sink
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.roundRect(rx + 188, floorY - 82, 34, 38, 6);
      ctx.fill();
      ctx.stroke();
      // Pink shampoo bottles shelf
      ctx.fillStyle = '#ec4899';
      ctx.fillRect(rx + 230, floorY - 62, 8, 15);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(rx + 241, floorY - 60, 8, 13);
    } else if (roomDef.id === 1) {
      // Bedroom: Bavarian Bed + Illuminated Aluhut Pedestal & Bathrobe hook
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.roundRect(rx + 105, floorY - 32, 74, 32, 6);
      ctx.fill();
      ctx.stroke();
      // Pedestal + Shiny Tin-Foil Hat!
      ctx.fillStyle = '#475569';
      ctx.fillRect(rx + 198, floorY - 40, 28, 40);
      ctx.strokeRect(rx + 198, floorY - 40, 28, 40);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(rx + 196, floorY - 42);
      ctx.lineTo(rx + 212, floorY - 66);
      ctx.lineTo(rx + 228, floorY - 42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (roomDef.id === 2) {
      // Kitchen: Counter, Stove, Coffee Maker / Herbal Tea Kettle & Fridge
      ctx.fillStyle = '#78350f';
      ctx.fillRect(rx + 146, floorY - 38, 92, 38);
      ctx.strokeRect(rx + 146, floorY - 38, 92, 38);
      ctx.fillStyle = cfg.edition === 'anni' ? '#10b981' : '#dc2626';
      ctx.beginPath();
      ctx.roundRect(rx + 174, floorY - 60, 24, 22, 4);
      ctx.fill();
      ctx.stroke();
      // Fridge
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.roundRect(rx + 254, floorY - 70, 38, 70, 5);
      ctx.fill();
      ctx.stroke();
    } else if (roomDef.id === 3) {
      // Living Room: Wingback Armchair, UFO Red-String Board & CRT TV with Antenna!
      ctx.fillStyle = '#b45309';
      ctx.fillRect(rx + 165, floorY - 88, 66, 36);
      ctx.strokeRect(rx + 165, floorY - 88, 66, 36);
      // Armchair
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.roundRect(rx + 136, floorY - 42, 44, 42, 8);
      ctx.fill();
      ctx.stroke();
      // CRT TV + rabbit-ear antenna
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(rx + 244, floorY - 52, 44, 34, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(rx + 249, floorY - 47, 28, 22);
      ctx.beginPath();
      ctx.moveTo(rx + 264, floorY - 52);
      ctx.lineTo(rx + 252, floorY - 68);
      ctx.moveTo(rx + 266, floorY - 52);
      ctx.lineTo(rx + 278, floorY - 68);
      ctx.stroke();
    } else if (roomDef.id === 4) {
      // Workshop Cellar: Heavy Workbench + Copper Hot-Water Boiler
      ctx.fillStyle = '#78350f';
      ctx.fillRect(rx + 132, floorY - 36, 56, 36);
      ctx.strokeRect(rx + 132, floorY - 36, 56, 36);
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.roundRect(rx + 206, floorY - 68, 34, 68, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(rx + 223, floorY - 44, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (roomDef.id === 5) {
      // Ham-Radio & Sat Cellar: Tube Radio Console, Ceiling Fan & Rubber Boots
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(rx + 206, floorY - 46, 54, 46);
      ctx.strokeRect(rx + 206, floorY - 46, 54, 46);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(rx + 214, floorY - 38, 20, 12);
      // Spinning ceiling fan
      ctx.save();
      ctx.translate(rx + 196, ry + 22);
      ctx.rotate(animTime * 6);
      ctx.fillStyle = '#475569';
      ctx.fillRect(-18, -3, 36, 6);
      ctx.restore();
      // Rubber boots
      ctx.fillStyle = '#eab308';
      ctx.fillRect(rx + 274, floorY - 18, 10, 18);
      ctx.strokeRect(rx + 274, floorY - 18, 10, 18);
      ctx.fillRect(rx + 286, floorY - 18, 10, 18);
      ctx.strokeRect(rx + 286, floorY - 18, 10, 18);
    }
    ctx.restore();

    // 4. Station Badges (Armed Trap skull/flame indicator vs Ready Target indicator!)
    for (const p of pranks) {
      if (p.stationRoom !== roomDef.id) continue;
      const sx = rx + p.stationX;
      if (p.armed) {
        const pulse = 0.75 + 0.25 * Math.sin(animTime * 7);
        ctx.fillStyle = `rgba(239, 68, 68, ${0.9 * pulse})`;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(sx - 30, floorY - 96, 60, 18, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.font = '900 9px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('😈 SCHARF!', sx, floorY - 87);
      } else if (p.pickedUp) {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.9)';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(sx - 34, floorY - 96, 68, 17, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 8.5px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('[E] FALLE!', sx, floorY - 87.5);
      }
    }

    // 5. Uncollected Prank Pickups sitting inside the room!
    for (const p of pranks) {
      if (!p.pickedUp && p.pickupRoom === roomDef.id) {
        const px = rx + p.pickupX;
        const py = floorY - 18 + Math.sin(animTime * 4.5 + px) * 2.5;
        ctx.fillStyle = 'rgba(253, 224, 71, 0.42)';
        ctx.beginPath();
        ctx.arc(px, py, 16, 0, Math.PI * 2);
        ctx.fill();
        drawPrankItemIcon(ctx, p.itemId, px, py, 0.95);
      }
    }
  }

  function drawHeroAndWerner() {
    // Draw Hero (unless hidden inside furniture!)
    if (!hero.hidden) {
      const orig = getRoomOrigin(hero.room);
      const hx = orig.x + hero.x;
      const hy = orig.y + FLOOR_H * 0.84;
      ctx.save();
      if (hero.caughtInvuln > 0 && Math.floor(animTime * 12) % 2 === 0) {
        ctx.globalAlpha = 0.55;
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      // Legs
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(hx - 6, hy - 14, 5, 14);
      ctx.fillRect(hx + 1, hy - 14, 5, 14);
      // Torso
      ctx.fillStyle = cfg.edition === 'anni' ? '#ec4899' : '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(hx - 9, hy - 32, 18, 19, 5);
      ctx.fill();
      ctx.stroke();
      // Anni shoulder-length hair
      if (cfg.edition === 'anni') {
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.roundRect(hx - 10, hy - 48, 20, 18, 7);
        ctx.fill();
        ctx.stroke();
      }
      // Head
      ctx.fillStyle = '#fed7aa';
      ctx.beginPath();
      ctx.arc(hx, hy - 40, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (cfg.edition === 'tobi') {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(hx, hy - 42, 8, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Draw Nachbar Werner with Tin-Foil Aluhut & Slapstick Tantrum Animations!
    {
      const orig = getRoomOrigin(werner.room);
      const wx = orig.x + werner.x;
      const wy = orig.y + FLOOR_H * 0.84;
      const inTantrum = werner.state === 'tantrum';
      const bounce = inTantrum ? Math.abs(Math.sin(animTime * 18)) * 14 : Math.abs(Math.sin(animTime * 7)) * 2;

      ctx.save();
      ctx.translate(wx, wy - bounce);
      if (werner.activeGag === 'slip_crash') {
        ctx.rotate(Math.sin(animTime * 14) * 0.65);
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;

      // Bavarian Loden Trousers & Boots
      ctx.fillStyle = '#3f6212';
      ctx.fillRect(-7, -15, 6, 15);
      ctx.fillRect(1, -15, 6, 15);
      // Checkered Shirt & Suspenders
      ctx.fillStyle = inTantrum ? '#ef4444' : '#65a30d';
      ctx.beginPath();
      ctx.roundRect(-11, -36, 22, 22, 6);
      ctx.fill();
      ctx.stroke();

      // Head (turns bright crimson during tantrum!)
      ctx.fillStyle = inTantrum ? '#f87171' : '#fdba74';
      ctx.beginPath();
      ctx.arc(0, -45, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pink Shampoo Foam Afro vs Shiny Silver Aluhut!
      if (werner.activeGag === 'pink_hair') {
        ctx.fillStyle = '#f472b6';
        ctx.beginPath();
        ctx.arc(-5, -54, 7, 0, Math.PI * 2);
        ctx.arc(5, -54, 7, 0, Math.PI * 2);
        ctx.arc(0, -58, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.save();
        if (werner.activeGag === 'glued_hat') ctx.rotate(0.42);
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(-11, -51);
        ctx.lineTo(0, -70);
        ctx.lineTo(11, -51);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Slapstick Gag FX (fire breath, green fart cloud, steam jets, glitter)!
      if (inTantrum) {
        if (werner.activeGag === 'fire_mouth') {
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.moveTo(6, -44);
          ctx.lineTo(28, -52);
          ctx.lineTo(28, -36);
          ctx.closePath();
          ctx.fill();
        } else if (werner.activeGag === 'fart_cloud') {
          ctx.fillStyle = 'rgba(132, 204, 22, 0.72)';
          ctx.beginPath();
          ctx.arc(-16, -12, 12, 0, Math.PI * 2);
          ctx.arc(-26, -18, 9, 0, Math.PI * 2);
          ctx.fill();
        }
        // Angry comic exclamation bubble above Werner
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.roundRect(-26, -90, 52, 18, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#b91c1c';
        ctx.font = '900 10px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🤬 #$@%!!', 0, -81);
      }
      ctx.restore();
    }
  }

  function drawClassicNeighboursBottomHud() {
    // Walnut & Brass Bottom Control Bar
    const bg = ctx.createLinearGradient(0, HUD_Y, 0, HUD_Y + HUD_H);
    bg.addColorStop(0, '#1e293b');
    bg.addColorStop(1, '#0f172a');
    ctx.fillStyle = bg;
    ctx.strokeStyle = cfg.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(14, HUD_Y, CW - 28, HUD_H, 12);
    ctx.fill();
    ctx.stroke();

    // 1. LEFT: 7-Slot Prank Inventory Belt
    ctx.fillStyle = '#fde047';
    ctx.font = '900 10.5px "Space Grotesk", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('🎒 STREICH-INVENTAR (7 GEGENSTÄNDE):', 26, HUD_Y + 15);

    pranks.forEach((p, idx) => {
      const sx = 26 + idx * 55;
      const sy = HUD_Y + 26;
      const sw = 50;
      const sh = 54;
      ctx.save();
      ctx.fillStyle = p.armed
        ? 'rgba(22, 163, 74, 0.35)'
        : p.pickedUp
          ? 'rgba(251, 191, 36, 0.24)'
          : 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = p.armed ? '#22c55e' : p.pickedUp ? '#fbbf24' : '#475569';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(sx, sy, sw, sh, 8);
      ctx.fill();
      ctx.stroke();

      ctx.globalAlpha = p.pickedUp || p.triggeredCount > 0 ? 1 : 0.32;
      drawPrankItemIcon(ctx, p.itemId, sx + sw / 2, sy + 21, 0.9);
      ctx.globalAlpha = 1;

      ctx.fillStyle = p.armed ? '#86efac' : p.pickedUp ? '#fef08a' : '#94a3b8';
      ctx.font = '800 7.5px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      const label = p.armed ? '✓ SCHARF' : p.triggeredCount > 0 && !p.pickedUp ? '💥 BEREIT' : p.itemName.slice(0, 8);
      ctx.fillText(label, sx + sw / 2, sy + 44);
      ctx.restore();
    });

    // 2. CENTER: Werner's Live Portrait & Fluffy Comic Thought-Bubble!
    {
      const bx = 424;
      const by = HUD_Y + 12;
      const bw = 208;
      const bh = 78;
      ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 10);
      ctx.fill();
      ctx.stroke();

      // Werner circular avatar
      ctx.save();
      ctx.beginPath();
      ctx.arc(bx + 30, by + 39, 22, 0, Math.PI * 2);
      ctx.fillStyle = '#78350f';
      ctx.fill();
      ctx.clip();
      if (imgWerner.complete && imgWerner.naturalWidth > 0) {
        ctx.drawImage(imgWerner, bx + 8, by + 17, 44, 44);
      }
      ctx.restore();
      ctx.strokeStyle = werner.state === 'tantrum' ? '#ef4444' : '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(bx + 30, by + 39, 22, 0, Math.PI * 2);
      ctx.stroke();

      // Thought bubble tail circles + cloud card
      const nextP = getActiveWernerTargetPrank();
      const targetRoomName = ROOM_DEFS[nextP.stationRoom].shortName;
      const isSprint = Boolean(werner.forcedStationId);
      ctx.fillStyle = isSprint ? '#fff1f2' : '#ffffff';
      ctx.strokeStyle = isSprint ? '#e11d48' : INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx + 57, by + 44, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(bx + 65, by + 10, 134, 58, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isSprint ? '#be123c' : '#475569';
      ctx.font = '900 8.5px "Space Grotesk", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(isSprint ? '🔥 NOTFALL-SPRINT:' : '💭 WERNERS ZIEL:', bx + 73, by + 24);
      ctx.fillStyle = INK;
      ctx.font = '900 11px "Space Grotesk", sans-serif';
      ctx.fillText(`▸ ${targetRoomName}`, bx + 73, by + 40);
      ctx.fillStyle = '#0369a1';
      ctx.font = '800 9.5px "Space Grotesk", sans-serif';
      ctx.fillText(nextP.stationName, bx + 73, by + 55);
    }

    // 3. RIGHT: Sizzling Wut-Thermometer (0% -> 100%) + Combo Timer + Tarn-Herzen
    {
      const tx = 644;
      const ty = HUD_Y + 12;
      const tw = 208;
      const th = 78;
      ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(tx, ty, tw, th, 10);
      ctx.fill();
      ctx.stroke();

      const pct = Math.max(0, Math.min(100, rage));
      ctx.fillStyle = '#fde047';
      ctx.font = '900 10.5px "Space Grotesk", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`🌡️ WUT: ${Math.round(pct)} %`, tx + 12, ty + 18);

      ctx.fillStyle = '#f87171';
      ctx.font = '900 10.5px "Space Grotesk", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('❤️'.repeat(Math.max(0, hearts)), tx + tw - 12, ty + 18);

      // Thermometer glass tube + glowing red mercury bulb
      const barX = tx + 28;
      const barY = ty + 33;
      const barW = tw - 44;
      const barH = 16;
      ctx.fillStyle = '#090d16';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 8);
      ctx.fill();
      ctx.stroke();

      const mercGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      mercGrad.addColorStop(0, '#f59e0b');
      mercGrad.addColorStop(0.55, '#ef4444');
      mercGrad.addColorStop(1, '#e11d48');
      ctx.fillStyle = mercGrad;
      if (pct > 0) {
        ctx.beginPath();
        ctx.roundRect(barX + 2, barY + 2, Math.max(8, ((barW - 4) * pct) / 100), barH - 4, 6);
        ctx.fill();
      }
      // Mercury bulb on left
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(barX - 4, barY + barH / 2, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Combo Chain Status
      ctx.fillStyle = comboWindowTimer > 0 ? '#4ade80' : '#94a3b8';
      ctx.font = '900 9.5px "Space Grotesk", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        comboWindowTimer > 0
          ? `🔥 KOMBO-FENSTER AKTIV (${comboWindowTimer.toFixed(0)}s) · ${combosTriggered}×`
          : `🔥 Kombos gezündet: ${combosTriggered}× (Ziel: 100 %)`,
        tx + 12,
        ty + 64
      );
    }
  }

  function render() {
    ctx.clearRect(0, 0, CW, CH);

    // Nighttime Allhartsmais Bavarian sky backdrop
    const sky = ctx.createLinearGradient(0, 0, 0, CH);
    sky.addColorStop(0, '#0b132b');
    sky.addColorStop(0.75, '#1c2541');
    sky.addColorStop(1, '#090d16');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, CW, CH);

    // Shingled Bavarian Roof Header above the 6-room cutaway house!
    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(HOUSE_X - 18, HOUSE_Y);
    ctx.lineTo(HOUSE_X + 70, 6);
    ctx.lineTo(HOUSE_X + HOUSE_W - 70, 6);
    ctx.lineTo(HOUSE_X + HOUSE_W + 18, HOUSE_Y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Live ticker banner in roof ridge
    ctx.fillStyle = '#fef3c7';
    ctx.font = '800 11px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(speechBanner.slice(0, 108), CW / 2, 18);

    // Render all 6 Cutaway Rooms
    for (const rDef of ROOM_DEFS) {
      const orig = getRoomOrigin(rDef.id);
      drawRoomInterior(rDef, orig.x, orig.y);
    }

    // Center dividing wall & 3 Real Swinging Wooden Doors (one on each floor!)
    const midX = HOUSE_X + ROOM_W;
    for (let fl = 0; fl < 3; fl++) {
      const fy = HOUSE_Y + fl * FLOOR_H;
      const floorLine = fy + FLOOR_H * 0.84;
      // Upper wall lintel above door
      ctx.fillStyle = '#334155';
      ctx.fillRect(midX - 5, fy, 10, FLOOR_H - 64);
      // Swinging oak door panel
      const openWide = doorSwingFloor === fl && doorSwingTimer > 0;
      ctx.fillStyle = openWide ? '#fde68a' : '#92400e';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(midX - (openWide ? 14 : 5), floorLine - 58, openWide ? 28 : 10, 58, 3);
      ctx.fill();
      ctx.stroke();
      // Brass doorknob
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(midX + (openWide ? 8 : 2), floorLine - 28, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floor slab dividers & thick outer cutaway masonry frame
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.strokeRect(HOUSE_X, HOUSE_Y, HOUSE_W, FLOOR_H * 3);
    for (let fl = 1; fl < 3; fl++) {
      ctx.beginPath();
      ctx.moveTo(HOUSE_X, HOUSE_Y + fl * FLOOR_H);
      ctx.lineTo(HOUSE_X + HOUSE_W, HOUSE_Y + fl * FLOOR_H);
      ctx.stroke();
    }

    // Characters & Sparks inside the cutaway house
    drawHeroAndWerner();

    for (const sp of sparks) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, sp.life * 2));
      ctx.fillStyle = sp.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Classic Bottom Neighbours-from-Hell HUD Bar
    drawClassicNeighboursBottomHud();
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

  render();
  rafId = requestAnimationFrame(loop);

  function cleanup() {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(rafId);
    readyOverlay?.destroy();
    resultOverlay?.destroy();
    resultOverlay = null;
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    shell.destroy();
  }

  window.__PLF_WERNER_STATE__ = () => ({
    edition: cfg.edition,
    finished,
    rage: Math.min(100, Math.round(rage)),
    combosTriggered,
    hearts,
    roomCount: ROOM_DEFS.length,
    roomNames: ROOM_DEFS.map((r) => r.name),
    heroRoom: hero.room,
    heroHidden: hero.hidden,
    wernerRoom: werner.room,
    wernerState: werner.state,
    wernerNextTarget: getActiveWernerTargetPrank()?.stationName || null,
    prankItems: pranks.map((p) => ({
      id: p.itemId,
      name: p.itemName,
      station: p.stationName,
      pickedUp: p.pickedUp,
      armed: p.armed,
    })),
    readyWaiting: Boolean(readyOverlay?.isWaiting()),
    hasExitBtn: Boolean(stageEl.querySelector('#wf-exit-btn')),
    triggerComboVictoryNow: () => {
      combosTriggered = Math.max(2, combosTriggered + 2);
      rage = 100;
      finishGame(
        true,
        `100 % Weißglut durch ${combosTriggered}× Kombo-Streiche in allen 6 Zimmern!`
      );
    },
  });

  return cleanup;
}
