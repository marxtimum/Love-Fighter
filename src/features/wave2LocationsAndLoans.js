// Project Love Fighter v4.0 — Wave 2 Locations, Pokécenter KO/Healing, Ganswoanders & Dual Loan Sharks
// Implements:
//  1. New Special Buildings (#42 Pokécenter / Krankenhaus, #43 Kreditstube West · Enzo)
//  2. Ganswoanders (cafe_schwabing): Holzofen-Pizza (-100 € -> 100 HP full team), Erotik-Kreuzworträtsel (+4 Charme, +200 ❤️)
//  3. Pokécenter / Krankenhaus: Free 100 HP full-team heal, Nasenspray shop/use, 0-HP KO recovery turn, & playable Wheelchair Clinic Heist
//  4. Dual Loan Sharks (kredithai & kredithai_2): Interactive 10.000 € slider modal, 15 % interest/round,
//     4-round Inkasso-Schlägertrupp ambush, and debt-free takeover (4.500 € + Boss Fight -> +550 € 🔥/month; parallel ownership for Tobi & Anni)

import { ensurePlayerHealth, healPlayer, useNasenspray } from '../core/healthSystem.js';
import { healAllPokemonAndCrewBattleHp } from '../core/pokemonSystem.js';
import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';
import { showCenteredResultOverlay } from '../ui/centeredResultOverlay.js';
import {
  shouldSpawnRarePokeball,
  pickRarePokeballKind,
  getRarePokeballLabel,
  drawPopArtPokeballPickup,
  awardRarePokeballToPlayer,
} from './rarePokeballHelper.js';

export const MAX_LOAN_DEBT = 10000;
export const LOAN_STEP_EUR = 500;
export const LOAN_INTEREST_RATE = 0.15;
export const LOAN_INKASSO_ROUNDS = 4;
export const LOAN_TAKEOVER_COST = 4500;
export const LOAN_MONTHLY_HOT_INCOME = 550;

export const WAVE2_NEW_BUILDINGS = [
  {
    id: 'pokecenter',
    name: 'Pokécenter / Krankenhaus',
    shortName: 'Pokécenter',
    shortLabel: 'Pokécenter',
    emoji: '🏥',
    district: 'Maxvorstadt · Campus',
    archRegion: 'munich',
    tileX: 12,
    tileY: 5,
    roofColor: '#e11d48',
    accentColor: '#ffffff',
    npcName: 'Schwester Joy',
    npcPortrait: 'carina',
    bribeCost: 0,
    bribable: false,
    introProllo:
      '„Willkommen im Pokécenter! Leg deine Pokébälle auf den Tresen — wir heilen dich, deine Crew und alle Pokémon gratis auf 100 HP!“',
    introMausi:
      '„Einmal tief durchatmen, Liebling! Kostenlose Komplett-Heilung, frisches Nasenspray — und lass bloß den Chrom-Rollstuhl im Flur stehen!“',
  },
  {
    id: 'kredithai_2',
    name: 'Kreditstube West · Enzo',
    shortName: 'Kreditstube West',
    shortLabel: 'Kreditstube West',
    emoji: '💸',
    district: 'Westend',
    archRegion: 'munich',
    tileX: 6,
    tileY: 14,
    roofColor: '#14532d',
    accentColor: '#facc15',
    npcName: 'Kredithai Enzo',
    npcPortrait: 'donLuigi',
    bribeCost: 920,
    bribable: true,
    introProllo:
      '„Bis zu 10.000 € bar auf die Kralle, Amico! 15 % Zinsen pro Runde — und nach 4 Runden ohne Tilgung klopft mein Inkasso-Trupp!“',
    introMausi:
      '„Zieh am Regler, Bella: Schnelles Kapital bis 10.000 € — oder übernimm schuldenfrei meine komplette Westend-Filiale!“',
  },
];

export const EROTIC_CROSSWORD_THEME = {
  label: 'Erotik-Kreuzworträtsel',
  badge: '💋 HEXENHAUS-FLIRT',
  portrait: 'carina',
  hostName: 'Hexenhaus-Barista',
  accent: '#f43f5e',
  introQuips: [
    'Bei Kerzenschein im Ganswoanders knistert jedes waagerechte und senkrechte Wort!',
    'Sinnlich, frech und charmant — löst das Hexenhaus-Rätsel für +4 Charme & +200 ❤️!',
  ],
  jokerQuips: [
    'Ein verführerischer kleiner Buchstaben-Hauch übers Kerzenlicht!',
    'Psst… dieser Buchstabe bringt euch direkt auf Tuchfühlung!',
  ],
  winQuips: [
    'Heiß gelöst! Im ganzen Hexenhaus beschlagen gerade die Scheiben!',
    '100 % Knister-Faktor — das gibt Charme und Herzklopfen pur!',
  ],
};

// Every Across & Down word verified letter-by-letter with zero stray 2-letter runs.
export const EROTIC_CROSSWORD_PUZZLES = [
  {
    id: 'erotik_1_funke',
    theme: 'erotik_hexenhaus',
    difficulty: 1,
    title: 'Feuer & Flirt unterm Schindeldach',
    subtitle: '5×5 Ganswoanders-Mini · Sinnliche Funken',
    rows: ['FLIRT', 'E#N#A', 'UNTEN', 'E#I#G', 'ROMEO'],
    clues: {
      FLIRT: 'Knisternder Blickkontakt über den Rand des Weinglases',
      UNTEN: 'Wo sich unter dem Holztisch heimlich zwei Füße berühren',
      ROMEO: 'Klassischer Verführer für leidenschaftliche Balkon-Nächte',
      FEUER: 'Lodert im Holzofen — und erst recht zwischen zwei Verliebten',
      INTIM: 'Vertraut, hautnah und garantiert nichts für neugierige Ohren',
      TANGO: 'Eng umschlungener Tanz voller Spannung und Hingabe',
    },
  },
  {
    id: 'erotik_2_hautnah',
    theme: 'erotik_hexenhaus',
    difficulty: 2,
    title: 'Lust & Glut im Kerzenschein',
    subtitle: '5×5 Ganswoanders-Kreuzwort · Späte Stunde',
    rows: ['LUST#', 'I#E#B', 'ENGEL', 'D#E#U', '#GLUT'],
    clues: {
      LUST: 'Pures, knisterndes Verlangen ganz ohne Alltagsbremse',
      ENGEL: 'Unschuldiger Kosename am Tag — freches Gegenstück bei Nacht',
      GLUT: 'Heiß glimmende Leidenschaft lange nach Mitternacht',
      LIED: 'Sanfte Melodie für langsame Bewegungen zu zweit',
      SEGEL: 'Im Sturm der Gefühle gemeinsam hart am Wind gesetzt',
      BLUT: 'Wallt beim ersten heißen Kuss spürbar schneller in den Adern',
    },
  },
  {
    id: 'erotik_3_naehe',
    theme: 'erotik_hexenhaus',
    difficulty: 3,
    title: 'Küsse, Wein & Haut-an-Haut',
    subtitle: '5×5 Ganswoanders-Meisterrätsel · Mitternachts-Edition',
    rows: ['KUSS#', 'I#E#F', 'NAEHE', 'O#L#I', '#WEIN'],
    clues: {
      KUSS: 'Süßes Lippenbekenntnis, das nach mehr verlangt',
      NAEHE: 'Haut an Haut ohne einen einzigen Millimeter Abstand',
      WEIN: 'Edler roter Tropfen zum Anstoßen im flackernden Kerzenlicht',
      KINO: 'Dunkle letzte Reihe — der Klassiker für heimliche Zärtlichkeiten',
      SEELE: 'Was man beim tiefen Blick in die Augen komplett offenbart',
      FEIN: 'Zärtlich, sinnlich und mit Fingerspitzengefühl',
    },
  },
  {
    id: 'erotik_4_baby',
    theme: 'erotik_hexenhaus',
    difficulty: 1,
    title: 'Sauna, Samthaut & Herzschlag',
    subtitle: '5×5 Ganswoanders-Mini · Heißer Aufguss',
    rows: ['BABY#', 'I#R#W', 'SAUNA', 'S#S#R', '#ATEM'],
    clues: {
      BABY: 'Zärtlicher Kosename, wenn im Dunkeln geflüstert wird',
      SAUNA: 'Schwitzend heißer Rückzugsort ganz ohne Kleidung',
      ATEM: 'Geht spürbar schneller, wenn Lippen den Hals berühren',
      BISS: 'Freches kleines Knabbern am Ohrläppchen',
      BRUST: 'Wo man das wilde Pochen des Herzens hautnah spürt',
      WARM: 'Wie sich zwei Körper unter einer Decke anfühlen',
    },
  },
  {
    id: 'erotik_5_blick',
    theme: 'erotik_hexenhaus',
    difficulty: 2,
    title: 'Tiefer Blick & Puls auf Turbo',
    subtitle: '5×5 Ganswoanders-Kreuzwort · Knisternde Nacht',
    rows: ['BLICK', 'R#M#O', 'ATMEN', 'U#E#T', 'TURBO'],
    clues: {
      BLICK: 'Sagt quer durch die Bar mehr als tausend Worte',
      ATMEN: 'Tief und synchron beim gemeinsamen Tantra-Abend',
      TURBO: 'Wenn das Herzklopfen plötzlich auf Höchstgeschwindigkeit schaltet',
      BRAUT: 'Strahlende Hauptperson nach dem Ja-Wort',
      IMMER: 'Versprechen für Nächte, die nie enden sollen',
      KONTO: 'Was für Champagner, Rosen und Dessous gerne geplündert wird',
    },
  },
];

export function ensureLoanSharkState(gameState) {
  if (!gameState || typeof gameState !== 'object') {
    return { kredithai: null, kredithai_2: null };
  }
  if (!gameState.loanSharkOwners || typeof gameState.loanSharkOwners !== 'object') {
    gameState.loanSharkOwners = {
      kredithai: null,
      kredithai_2: null,
    };
  }
  if (!('kredithai' in gameState.loanSharkOwners)) gameState.loanSharkOwners.kredithai = null;
  if (!('kredithai_2' in gameState.loanSharkOwners)) gameState.loanSharkOwners.kredithai_2 = null;

  if (Array.isArray(gameState.players)) {
    for (const pl of gameState.players) {
      if (!pl) continue;
      if (pl.ownsLoanShark && !gameState.loanSharkOwners.kredithai) {
        gameState.loanSharkOwners.kredithai = pl.id;
      }
      if (!Number.isFinite(pl.loanRoundsOverdue) || pl.loanRoundsOverdue < 0) {
        pl.loanRoundsOverdue = 0;
      }
      if ((pl.loanDebt || 0) <= 0) {
        pl.loanDebt = 0;
        pl.loanRoundsOverdue = 0;
        pl.pendingInkassoAmbush = false;
      }
    }
  }
  return gameState.loanSharkOwners;
}

export function getPlayerOwnedLoanSharkIds(gameState, player) {
  const owners = ensureLoanSharkState(gameState);
  const pid = player?.id;
  if (!pid) return [];
  return Object.entries(owners)
    .filter(([, ownerId]) => ownerId === pid)
    .map(([bldId]) => bldId);
}

export function routePlayerToPokecenter(player, buildings = []) {
  if (!player) return false;
  ensurePlayerHealth(player);
  player.hp = player.maxHp || 100;
  healAllPokemonAndCrewBattleHp(player);
  const pc = Array.isArray(buildings) ? buildings.find((b) => b && b.id === 'pokecenter') : null;
  if (pc) {
    player.x = Number.isFinite(pc.tileX) ? pc.tileX : 12;
    player.y = Number.isFinite(pc.tileY) ? pc.tileY : 5;
    player.wx = Number.isFinite(pc.wx) ? pc.wx : 12.15;
    player.wy = (Number.isFinite(pc.wy) ? pc.wy : 5.06) + 0.56;
  } else {
    player.x = 12;
    player.y = 5;
    player.wx = 12.15;
    player.wy = 5.62;
  }
  return true;
}

export function buildGanswoandersChoices(player) {
  ensurePlayerHealth(player);
  const totalCash = (player.cleanMoney || 0) + (player.hotMoney || 0);
  const pizzaCost = 100;
  return [
    {
      id: 'gans_pizza_heal',
      title: '🍕 Holzofen-Pizza bestellen',
      desc: 'Knusprige Steinofen-Pizza unterm Hexenhaus-Dach: Heilt dich, deine Crew & alle Pokémon sofort auf 100 HP!',
      tag: `${pizzaCost} € · 100 HP`,
      badges: [
        { text: `-${pizzaCost} €`, tone: 'amber' },
        { text: '❤️‍🩹 100 HP Komplett-Heilung', tone: 'emerald' },
      ],
      disabled: totalCash < pizzaCost,
    },
    {
      id: 'crossword_erotik',
      activityId: 'crossword_erotik',
      title: '💋 Erotik-Kreuzworträtsel',
      desc: 'Freches Pop-Art-Kreuzwort bei Kerzenschein im Ganswoanders — bringt knisternden Charme & Liebhaberpunkte!',
      tag: '🎮 KREUZWORT',
      badges: [
        { text: '✨ +4 Charme', tone: 'ocean' },
        { text: '❤️ +200', tone: 'emerald' },
      ],
      cutsceneOneLiner: '„Kerze an unterm schiefen Schindeldach — fünf Buchstaben waagerecht für pures Herzklopfen!“',
      customChallenge: {
        type: 'crossword_arena',
        theme: 'erotik_hexenhaus',
        title: '💋 Ganswoanders Erotik-Kreuzworträtsel',
      },
    },
    {
      id: 'play_couples_gans',
      activityId: 'couples_check',
      title: '💘 200 Fragen im Hexenhaus',
      desc: 'Geheim-Antwort & Partner-Tipp bei Lichterketten-Romantik für euch beide!',
      tag: '💘 PAAR-SPIEL',
      badges: [{ text: '❤️ +140–420', tone: 'emerald' }],
      cutsceneOneLiner: '„Zwei Gläser aufs Holztablett — wie gut kennt ihr eure geheimsten Wünsche?“',
      customChallenge: { type: 'couples_check' },
    },
    {
      id: 'chess_schwabing',
      activityId: 'chess_arena',
      title: '♟️ Hexenhaus-Schach',
      desc: 'Entspannte Schach-Szenarien oder Komplettpartie ohne Zeitdruck am warmen Holzofen!',
      tag: '♟️ SCHACH',
      badges: [
        { text: '❤️ +275', tone: 'emerald' },
        { text: '🧠 +4 Hirn', tone: 'ocean' },
      ],
      cutsceneOneLiner: '„Holzfiguren aufgestellt — wer setzt im Ganswoanders das schönste Matt?“',
      customChallenge: { type: 'chess_arena', locationTitle: 'Ganswoanders' },
    },
  ];
}

export function buildPokecenterChoices(player, priceScale = 1) {
  ensurePlayerHealth(player);
  const sprayCost = Math.max(45, Math.round(85 * priceScale));
  const totalCash = (player.cleanMoney || 0) + (player.hotMoney || 0);
  const sprayCount = player.nasensprayCount || 0;
  return [
    {
      id: 'pokecenter_heal_all',
      title: '💖 Komplettes Team gratis auf 100 HP heilen',
      desc: 'Schwester Joy legt eure Bälle auf die Heilstation: Du, deine Gang-Crew und alle Pokémon sind sofort wieder bei 100 % HP!',
      tag: 'GRATIS · 100 HP',
      badges: [
        { text: '0 € Gratis', tone: 'emerald' },
        { text: `❤️‍🩹 ${player.hp}/${player.maxHp} → 100 HP`, tone: 'ocean' },
      ],
      disabled: false,
    },
    {
      id: 'buy_nasenspray',
      title: '👃 Nasenspray kaufen',
      desc: `Macht die Atemwege frei & gibt unterwegs oder vor Kämpfen sofort +40 HP! Aktuell im Beutel: ${sprayCount}×`,
      tag: `${sprayCost} €`,
      badges: [
        { text: `-${sprayCost} €`, tone: 'amber' },
        { text: '❤️‍🩹 +40 HP Vorrat', tone: 'emerald' },
      ],
      disabled: totalCash < sprayCost,
    },
    {
      id: 'use_nasenspray',
      title: '💨 Nasenspray sofort benutzen',
      desc: `Ein kräftiger Sprühstoß stellt sofort +40 HP wieder her! Vorrat: ${sprayCount}×`,
      tag: sprayCount > 0 ? '+40 HP' : '0 VORRAT',
      badges: [
        { text: `Vorrat: ${sprayCount}×`, tone: sprayCount > 0 ? 'ocean' : 'neutral' },
        { text: '❤️‍🩹 +40 HP', tone: 'emerald' },
      ],
      disabled: sprayCount <= 0 || player.hp >= player.maxHp,
    },
    {
      id: 'steal_wheelchair_pokecenter',
      activityId: 'pokecenter_wheelchair_heist',
      title: '🦽 Geklauter Rollstuhl',
      desc: 'Schleiche mit dem blitzenden Chrom-Rollstuhl an den Stationsschwestern vorbei zum Notausgang — legendäres Liebes-Geschenk!',
      tag: '🎮 KLINIK-COUP',
      badges: [
        { text: '🎁 Geschenk +880 ❤️', tone: 'emerald' },
        { text: '🚨 Stations-Alarm', tone: 'coral' },
      ],
      cutsceneOneLiner: '„Quietschende Gummiräder ölen und leise an Schwester Joys Tresen vorbeirollen!“',
      customChallenge: {
        type: 'pokecenter_wheelchair_heist',
      },
    },
  ];
}

export function buildLoanSharkChoices(gameState, building, player) {
  const owners = ensureLoanSharkState(gameState);
  const bldId = building?.id === 'kredithai_2' ? 'kredithai_2' : 'kredithai';
  const otherId = bldId === 'kredithai' ? 'kredithai_2' : 'kredithai';
  const ownerId = owners[bldId] || null;
  const otherOwnerId = owners[otherId] || null;
  const playerOwnsThis = ownerId === player.id;
  const playerOwnsOther = otherOwnerId === player.id;
  const partnerOwnsThis = Boolean(ownerId && ownerId !== player.id);

  const debt = Math.max(0, Math.round(player.loanDebt || 0));
  const availCredit = Math.max(0, MAX_LOAN_DEBT - debt);
  const totalCash = Math.max(0, Math.round((player.cleanMoney || 0) + (player.hotMoney || 0)));
  const repayAmount = Math.min(debt, totalCash);
  const overdue = Math.max(0, player.loanRoundsOverdue || 0);

  let takeoverTitle = '🎩 Komplette Kreditstube übernehmen';
  let takeoverDesc = `4.500 € Kampfkasse auf den Tisch + Sieg gegen die Inkasso-Garde → dauerhaft +${LOAN_MONTHLY_HOT_INCOME} € 🔥 jeden Monat!`;
  let takeoverTag = `${LOAN_TAKEOVER_COST.toLocaleString('de-DE')} € · ⚔️ BOSS`;
  let takeoverDisabled = false;

  if (playerOwnsThis) {
    takeoverTitle = `✅ ${building?.shortLabel || 'Kreditstube'} gehört bereits dir`;
    takeoverDesc = `Wirft jeden Monat zuverlässig +${LOAN_MONTHLY_HOT_INCOME} € 🔥 Heißes Geld für dich ab!`;
    takeoverTag = 'IN BESITZ';
    takeoverDisabled = true;
  } else if (partnerOwnsThis) {
    takeoverTitle = '🔒 Kreditstube gehört bereits deinem Schatz';
    takeoverDesc = 'Krall dir stattdessen die zweite Kreditstube in der Stadt — ihr könnt parallel je eine besitzen!';
    takeoverTag = 'VERGEBEN';
    takeoverDisabled = true;
  } else if (playerOwnsOther) {
    takeoverTitle = '🔒 Du leitest bereits die andere Kreditstube';
    takeoverDesc = 'Pro Kopf maximal eine Kreditstube — die zweite Filiale bleibt für deinen Schatz frei!';
    takeoverTag = 'LIMIT 1×';
    takeoverDisabled = true;
  } else if (debt > 0) {
    takeoverTitle = '🔒 Kreditstube übernehmen — Erst schuldenfrei werden';
    takeoverDesc = `Tilge zuerst deine offenen ${debt.toLocaleString('de-DE')} € Schulden komplett auf 0 €, bevor du den Laden übernimmst!`;
    takeoverTag = 'SCHULDEN OFFEN';
    takeoverDisabled = true;
  } else if (totalCash < LOAN_TAKEOVER_COST) {
    takeoverDisabled = true;
  }

  return [
    {
      id: 'take_loan_custom',
      title: '💵 Kredit flexibel per Schieberegler aufnehmen',
      desc:
        availCredit >= LOAN_STEP_EUR
          ? `Wähle frei zwischen 500 € und ${availCredit.toLocaleString('de-DE')} € bis zum 10.000-€-Limit · 15 % Zinsen pro Runde · Inkasso nach 4 Runden!`
          : 'Kreditlimit von 10.000 € erreicht — tilge erst Schulden für frischen Spielraum!',
      tag: availCredit >= LOAN_STEP_EUR ? `BIS +${availCredit.toLocaleString('de-DE')} €` : 'LIMIT VOLL',
      badges: [
        { text: `Limit 10.000 €`, tone: 'emerald' },
        { text: '15 % Zins/Rd.', tone: 'amber' },
        { text: '🥊 Inkasso ab Rd. 4', tone: 'coral' },
      ],
      disabled: availCredit < LOAN_STEP_EUR,
    },
    {
      id: 'repay_loan',
      title:
        debt > 0 && repayAmount < debt && repayAmount >= LOAN_STEP_EUR
          ? '🧾 Schulden anteilig abbezahlen'
          : '🧾 Schulden komplett tilgen',
      desc:
        debt > 0
          ? `Aktuelle Schuld: ${debt.toLocaleString('de-DE')} € · Überfällig: ${overdue}/${LOAN_INKASSO_ROUNDS} Runden. Komplette Tilgung stoppt den Inkasso-Trupp sofort!`
          : 'Du hast aktuell 0 € Schulden im schwarzen Buch!',
      tag: debt > 0 ? `-${(repayAmount > 0 ? repayAmount : debt).toLocaleString('de-DE')} €` : '0 € SCHULDEN',
      badges:
        debt > 0
          ? [
              { text: `Schuld: ${debt.toLocaleString('de-DE')} €`, tone: 'coral' },
              { text: overdue > 0 ? `⏰ ${overdue}/4 Rd.` : '✅ Frisch', tone: overdue >= 3 ? 'coral' : 'amber' },
            ]
          : [{ text: '✅ Schuldenfrei', tone: 'emerald' }],
      disabled: debt <= 0 || repayAmount <= 0,
    },
    {
      id: 'buy_loanshark',
      title: takeoverTitle,
      desc: takeoverDesc,
      tag: takeoverTag,
      badges: [
        { text: `-${LOAN_TAKEOVER_COST.toLocaleString('de-DE')} €`, tone: 'amber' },
        { text: `🔥 +${LOAN_MONTHLY_HOT_INCOME} €/Mon.`, tone: 'emerald' },
        { text: '⚔️ Inkasso-Bosskampf', tone: 'coral' },
      ],
      disabled: takeoverDisabled,
      ...(takeoverDisabled
        ? {}
        : {
            cutsceneOneLiner:
              '„Du willst meinen Sessel hinterm Panzerglas?! Erst sehen wir, ob du an meinen Jungs vorbeikommst!“',
            customChallenge: {
              type: 'loanshark_takeover_fight',
              buildingId: bldId,
              cost: LOAN_TAKEOVER_COST,
            },
          }),
    },
    {
      id: 'pool_luigi_backroom',
      activityId: 'pool_billiards',
      title: '🎱 Ehren-Partie 8-Ball im Hinterzimmer',
      desc: 'Versenke deine Kugeln samt Schwarzer Acht für +490 € oder direkten Schuldenerlass!',
      tag: '🎮 8-BALL',
      badges: [
        { text: debt > 0 ? '💚 -380 € Schulden + 260 €' : '💚 +490 €', tone: 'emerald' },
        { text: '❤️ +215', tone: 'ocean' },
      ],
      cutsceneOneLiner: '„Kreide das Queue ein — im Hinterzimmer entscheidet die Schwarze Acht!“',
      customChallenge: { type: 'pool_billiards', scenario: 'luigi_hinterzimmer' },
    },
  ];
}

export function settleWave2LoansAndIncome(gameState, logFn, addHotMoneyFn) {
  if (!gameState || !Array.isArray(gameState.players)) return;
  const owners = ensureLoanSharkState(gameState);

  for (const player of gameState.players) {
    if (!player) continue;
    player.ownsLoanShark = owners.kredithai === player.id || owners.kredithai_2 === player.id;

    // 1. Passive hot income (+550 € 🔥 per owned Kreditstube; Tobi & Anni can each own one!)
    for (const [bldId, ownerId] of Object.entries(owners)) {
      if (ownerId === player.id) {
        const label = bldId === 'kredithai_2' ? 'Kreditstube West' : 'Kreditstube Giesing';
        if (typeof addHotMoneyFn === 'function') {
          addHotMoneyFn(player, LOAN_MONTHLY_HOT_INCOME, 1.35);
        } else {
          player.hotMoney = Math.round((player.hotMoney || 0) + LOAN_MONTHLY_HOT_INCOME);
        }
        if (typeof logFn === 'function') {
          logFn(gameState, `💸 ${label}: ${player.name} kassiert +${LOAN_MONTHLY_HOT_INCOME} € 🔥 Monatsrendite!`);
        }
      }
    }

    // 2. 15 % compound interest per round & 4-round Inkasso countdown
    if ((player.loanDebt || 0) > 0) {
      const interest = Math.max(25, Math.round(player.loanDebt * LOAN_INTEREST_RATE));
      player.loanDebt = Math.round(player.loanDebt + interest);
      player.loanRoundsOverdue = Math.max(0, (player.loanRoundsOverdue || 0) + 1);
      if (typeof logFn === 'function') {
        logFn(
          gameState,
          `📈 Kredithai-Zinsen +15 % (+${interest} €): ${player.name} schuldet jetzt ${player.loanDebt.toLocaleString('de-DE')} € · Runde ${player.loanRoundsOverdue}/${LOAN_INKASSO_ROUNDS}!`
        );
      }
      if (player.loanRoundsOverdue >= LOAN_INKASSO_ROUNDS) {
        player.pendingInkassoAmbush = true;
      }
    } else {
      player.loanDebt = 0;
      player.loanRoundsOverdue = 0;
      player.pendingInkassoAmbush = false;
    }
  }
}

// ---------------------------------------------------------------------------
// Interactive Pop-Art 10.000 € Loan Slider Modal
// ---------------------------------------------------------------------------

export function openLoanSliderModal(player, building, onConfirm, onCancel) {
  if (typeof document === 'undefined' || !player) return null;
  document.querySelectorAll('#plf-loan-slider-backdrop').forEach((el) => el.remove());

  const currentDebt = Math.max(0, Math.round(player.loanDebt || 0));
  const maxBorrow = Math.max(0, MAX_LOAN_DEBT - currentDebt);
  if (maxBorrow < LOAN_STEP_EUR) {
    onCancel?.();
    return null;
  }

  const defaultVal = Math.min(maxBorrow, Math.max(LOAN_STEP_EUR, 2000));
  const npcTitle = building?.npcName || 'Don Luigi';

  const backdrop = document.createElement('div');
  backdrop.id = 'plf-loan-slider-backdrop';
  backdrop.style.cssText = `
    position: fixed; inset: 0; z-index: 9850;
    display: flex; align-items: center; justify-content: center; padding: 18px;
    background: rgba(9, 13, 22, 0.78); backdrop-filter: blur(5px);
    font-family: "Inter", system-ui, sans-serif;
  `;

  backdrop.innerHTML = `
    <div style="
      width: min(520px, 100%);
      background: #0f172a;
      color: #f8fafc;
      border: 4px solid #facc15;
      border-radius: 20px;
      box-shadow: 10px 10px 0 #090d16;
      overflow: hidden;
    ">
      <div style="padding: 16px 20px; background: linear-gradient(135deg, #14532d, #064e3b); border-bottom: 3px solid #facc15;">
        <div style="font-size: 11px; font-weight: 900; letter-spacing: 0.08em; text-transform: uppercase; color: #fde047;">
          💸 ${npcTitle} · Sofortkredit bis 10.000 €
        </div>
        <h2 style="margin: 4px 0 0; font-size: 22px; font-weight: 900; color: #ffffff;">
          Wunschbetrag per Regler wählen
        </h2>
      </div>
      <div style="padding: 18px 20px 20px; display: grid; gap: 14px;">
        <div style="display:flex; justify-content:space-between; align-items:baseline; background:#1e293b; padding:12px 14px; border-radius:14px; border:2px solid #334155;">
          <span style="font-size:13px; color:#cbd5e1; font-weight:700;">Auszahlung sofort (Braves Geld 💚):</span>
          <strong id="plf-loan-amount-readout" style="font-size:28px; font-weight:900; color:#4ade80;">+${defaultVal.toLocaleString('de-DE')} €</strong>
        </div>

        <div style="padding: 4px 2px;">
          <input
            id="plf-loan-range"
            type="range"
            min="${LOAN_STEP_EUR}"
            max="${maxBorrow}"
            step="${LOAN_STEP_EUR}"
            value="${defaultVal}"
            style="width:100%; accent-color:#facc15; height:10px; cursor:pointer;"
          />
          <div style="display:flex; justify-content:space-between; font-size:12px; color:#94a3b8; font-weight:700; margin-top:6px;">
            <span>500 €</span>
            <span>Verfügbar: ${maxBorrow.toLocaleString('de-DE')} €</span>
          </div>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
          <div style="background:#1e293b; border:2px solid #334155; border-radius:12px; padding:10px 12px;">
            <div style="font-size:11px; color:#94a3b8; font-weight:800; text-transform:uppercase;">Neue Gesamtschuld</div>
            <div id="plf-loan-newdebt" style="font-size:17px; font-weight:900; color:#fde047; margin-top:2px;"></div>
          </div>
          <div style="background:#1e293b; border:2px solid #334155; border-radius:12px; padding:10px 12px;">
            <div style="font-size:11px; color:#94a3b8; font-weight:800; text-transform:uppercase;">15 % Zinsen nächste Rd.</div>
            <div id="plf-loan-nextint" style="font-size:17px; font-weight:900; color:#fb7185; margin-top:2px;"></div>
          </div>
        </div>

        <div style="background:rgba(225, 29, 72, 0.16); border:2px dashed #fb7185; border-radius:12px; padding:10px 12px; font-size:12.5px; line-height:1.4; color:#fecdd3;">
          ⚠️ <strong>Inkasso-Klausel:</strong> Auf offene Schulden fallen jede Runde <strong>15 % Zinsen</strong> an. Nach <strong>4 Runden</strong> ohne komplette Tilgung fängt dich ein bewaffneter 4er-Inkasso-Schlägertrupp ab!
        </div>

        <div style="display:flex; gap:10px; justify-content:flex-end; margin-top:2px;">
          <button type="button" id="plf-loan-cancel" class="btn" style="padding:11px 16px; font-weight:800;">
            Abbrechen [ESC]
          </button>
          <button type="button" id="plf-loan-confirm" class="btn btn-emerald" style="padding:11px 20px; font-weight:900; font-size:14.5px;">
            💵 Kredit auszahlen [Enter]
          </button>
        </div>
      </div>
    </div>
  `;

  const rangeEl = backdrop.querySelector('#plf-loan-range');
  const readoutEl = backdrop.querySelector('#plf-loan-amount-readout');
  const debtEl = backdrop.querySelector('#plf-loan-newdebt');
  const intEl = backdrop.querySelector('#plf-loan-nextint');

  const syncReadout = () => {
    const val = Math.max(LOAN_STEP_EUR, Math.min(maxBorrow, Number(rangeEl.value) || defaultVal));
    const newTotal = currentDebt + val;
    const nextInterest = Math.round(newTotal * LOAN_INTEREST_RATE);
    readoutEl.textContent = `+${val.toLocaleString('de-DE')} €`;
    debtEl.textContent = `${newTotal.toLocaleString('de-DE')} € / 10.000 €`;
    intEl.textContent = `+${nextInterest.toLocaleString('de-DE')} € / Rd.`;
    return val;
  };
  syncReadout();
  rangeEl.addEventListener('input', syncReadout);

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    window.removeEventListener('keydown', onKey, true);
    backdrop.remove();
  };

  const confirm = () => {
    const val = syncReadout();
    close();
    onConfirm?.(val);
  };

  const cancel = () => {
    close();
    onCancel?.();
  };

  const onKey = (ev) => {
    if (closed) return;
    if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      cancel();
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      confirm();
    } else if (ev.key === 'ArrowLeft' || ev.key === 'a' || ev.key === 'A') {
      ev.preventDefault();
      rangeEl.value = String(Math.max(LOAN_STEP_EUR, (Number(rangeEl.value) || defaultVal) - LOAN_STEP_EUR));
      syncReadout();
    } else if (ev.key === 'ArrowRight' || ev.key === 'd' || ev.key === 'D') {
      ev.preventDefault();
      rangeEl.value = String(Math.min(maxBorrow, (Number(rangeEl.value) || defaultVal) + LOAN_STEP_EUR));
      syncReadout();
    }
  };

  backdrop.querySelector('#plf-loan-confirm')?.addEventListener('click', confirm);
  backdrop.querySelector('#plf-loan-cancel')?.addEventListener('click', cancel);
  backdrop.addEventListener('click', (ev) => {
    if (ev.target === backdrop) cancel();
  });
  window.addEventListener('keydown', onKey, true);
  document.body.appendChild(backdrop);

  return { close: cancel };
}

// ---------------------------------------------------------------------------
// Playable Pop-Art Pokécenter Wheelchair Stealth Heist
// ---------------------------------------------------------------------------

export function launchWheelchairClinicHeist(stageEl, player, deps = {}, onComplete) {
  if (!stageEl) return () => {};
  const W = 800;
  const H = 460;
  const INK = '#090d16';
  const sound = deps?.sound || null;
  const isAnni = player?.id === 'mausi';
  const hasHostAbort = Boolean(stageEl.closest?.('.modal-card')?.querySelector?.('.minigame-abort-bar'));

  let stopped = false;
  let finished = false;
  let exitDispatched = false;
  let finishPayload = null;
  let readyOverlay = null;
  let resultOverlay = null;
  let rafId = 0;
  let lastTs = performance.now();
  let animTime = 0;
  let timeLeft = 38.0;
  let oilBoostTimer = 0;
  let gotPokeball = null;

  const actor = { x: 58, y: 230, r: 15, hasChair: false, heading: 0, inCurtain: false };
  const chair = { x: 404, y: 96 };
  const oilPad = { x: 256, y: 382, taken: false };
  const rareBall = {
    active: shouldSpawnRarePokeball(0.26),
    kind: pickRarePokeballKind(0.3),
    x: 562,
    y: 92,
    taken: false,
  };
  const exitZone = { x: 726, y: 174, w: 56, h: 112 };

  // Hospital equipment walls & beds
  const walls = [
    { x: 146, y: 66, w: 30, h: 184, kind: 'bed', label: 'BETT 1' },
    { x: 316, y: 196, w: 30, h: 196, kind: 'scanner', label: 'HEIL-POD' },
    { x: 502, y: 66, w: 30, h: 188, kind: 'bed', label: 'BETT 2' },
  ];

  // Turquoise hospital privacy-curtain alcoves (hiding inside makes you invisible to sight cones!)
  const curtains = [
    { x: 188, y: 68, w: 56, h: 56 },
    { x: 358, y: 332, w: 58, h: 56 },
    { x: 544, y: 68, w: 56, h: 56 },
  ];

  // Rolling IV Drip Cart patrolling horizontally in lower corridor
  const ivCart = { x: 420, y: 154, minX: 358, maxX: 486, vx: 68, r: 14 };

  const nurses = [
    { x: 248, y: 132, minY: 88, maxY: 372, vy: 114, dirAngle: Math.PI * 0.5 },
    { x: 432, y: 336, minY: 182, maxY: 386, vy: -122, dirAngle: -Math.PI * 0.5 },
    { x: 626, y: 142, minY: 86, maxY: 374, vy: 132, dirAngle: Math.PI * 0.5 },
  ];

  const getBadges = () => {
    const list = [
      { icon: '⏱️', label: `${Math.max(0, timeLeft).toFixed(1)}s`, tone: timeLeft <= 8 ? 'coral' : 'amber' },
      actor.hasChair
        ? { icon: '🦽', label: 'ROLLSTUHL AN BORD!', tone: 'emerald' }
        : { icon: '🎯', label: 'ROLLSTUHL HOLEN', tone: 'ocean' },
      actor.inCurtain
        ? { icon: '🩵', label: 'GETARNT', tone: 'emerald' }
        : oilBoostTimer > 0
          ? { icon: '🛢️', label: 'GEÖLT!', tone: 'amber' }
          : { icon: '👀', label: 'SICHTKEGEL MEIDEN', tone: 'dark' },
    ];
    if (gotPokeball) list.push({ icon: '🔴', label: '+1 BALL', tone: 'coral' });
    return list;
  };

  stageEl.innerHTML = '';
  const shell = mountComicStageShell(stageEl, {
    title: '🦽 GEKLAUTER ROLLSTUHL',
    subtitle: 'Pokécenter-Stationsflur · Schnapp den Chrom-Rollstuhl, nutze Vorhang-Nischen & rolle zum Ausgang',
    badges: getBadges(),
    controlsHint: 'WASD / Pfeiltasten oder Maus ziehen · Türkise Vorhang-Nischen tarnen dich vor den Nachtschwestern!',
    accent: '#e11d48',
    hasHostAbort,
    onAbort: () =>
      completeOnce({
        won: false,
        reason: 'Klinik-Schleichfahrt abgebrochen.',
        cancelled: true,
      }),
  });

  shell.stageEl.style.cssText =
    'padding:8px 12px; background:#090d16; display:flex; flex-direction:column; align-items:center; gap:6px;';
  shell.stageEl.innerHTML = `
    <div id="wc-stage" style="position:relative; width:100%; max-width:${W}px; display:flex; justify-content:center;">
      <canvas
        id="wc-heist-canvas"
        style="width:100%; max-width:${W}px; height:auto; aspect-ratio:${W} / ${H}; border-radius:12px; border:3.5px solid ${INK}; box-shadow:6px 6px 0 ${INK}; background:#f8fafc; display:block;"
      ></canvas>
    </div>
  `;

  const hostWrap = shell.stageEl.querySelector('#wc-stage');
  const canvas = shell.stageEl.querySelector('#wc-heist-canvas');
  const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  readyOverlay = mountReadyOverlay(hostWrap, {
    title: 'Geklauter Rollstuhl',
    badge: 'KLINIK-COUP',
    playerColor: isAnni ? '#ec4899' : '#f59e0b',
    playerLabel: 'LINKS AM EINGANG · TÜRKISE VORHÄNGE TARNEN DICH',
    rewardText: 'Geschenk Geklauter Rollstuhl (+880 ❤️ in der Almbachstraße 14)',
    accentColor: '#e11d48',
    controls: [
      'WASD / Pfeiltasten oder Maus ziehen',
      'Türkise Vorhang-Nische = Unsichtbar',
      'Rollstuhl greifen & rechts durch EXIT',
    ],
    onStart: () => {
      lastTs = performance.now();
    },
  });

  const keys = new Set();
  let pointerTarget = null;
  let pointerDown = false;

  function completeOnce(override = null) {
    if (exitDispatched) return;
    exitDispatched = true;
    const p = override || finishPayload || { won: false, reason: 'Abgebrochen' };
    if (p.won && gotPokeball && player) {
      awardRarePokeballToPlayer(player, gotPokeball, sound);
    }
    cleanup();
    onComplete?.(p);
  }

  function finish(won, reason) {
    if (finished) return;
    finished = true;
    readyOverlay?.destroy();
    const ballNote = won && gotPokeball ? ` · Bonus: +1 ${getRarePokeballLabel(gotPokeball)}!` : '';
    finishPayload = { won, reason: `${reason}${ballNote}`, gotPokeball: won ? gotPokeball : null };
    won ? sound?.loveFanfare?.() : sound?.stealthAlert?.();
    resultOverlay = showCenteredResultOverlay(hostWrap, {
      won,
      stampText: won ? 'ROLLSTUHL ERBEUTET!' : 'ERTAPPT!',
      summaryHtml: `${reason}${ballNote}`,
      exitBtnId: 'wc-exit-btn',
      onExit: () => completeOnce(),
    });
  }

  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (finished) {
      if (k === 'enter' || k === ' ' || k === 'escape') {
        e.preventDefault();
        e.stopPropagation();
        completeOnce();
      }
      return;
    }
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
      keys.add(k);
      pointerDown = false;
    }
  };
  const onKeyUp = (e) => keys.delete(e.key.toLowerCase());

  const updatePointer = (e) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      pointerTarget = {
        x: ((e.clientX - rect.left) / rect.width) * W,
        y: ((e.clientY - rect.top) / rect.height) * H,
      };
    }
  };
  const onPointerDown = (e) => {
    if (finished || readyOverlay?.isWaiting()) return;
    pointerDown = true;
    updatePointer(e);
  };
  const onPointerMove = (e) => {
    if (pointerDown) updatePointer(e);
  };
  const onPointerUp = () => {
    pointerDown = false;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  function circleRectCollide(cx, cy, cr, rx, ry, rw, rh) {
    const nx = Math.max(rx, Math.min(rx + rw, cx));
    const ny = Math.max(ry, Math.min(ry + rh, cy));
    return Math.hypot(cx - nx, cy - ny) < cr;
  }

  let lastBadgeKey = '';
  function syncBadges() {
    const key = `${Math.ceil(timeLeft)}:${actor.hasChair ? 1 : 0}:${actor.inCurtain ? 1 : 0}:${oilBoostTimer > 0 ? 1 : 0}:${gotPokeball || ''}`;
    if (key !== lastBadgeKey) {
      lastBadgeKey = key;
      shell.setBadges(getBadges());
    }
  }

  function step(dt) {
    animTime += dt;
    if (finished || readyOverlay?.isWaiting()) return;

    timeLeft = Math.max(0, timeLeft - dt);
    if (oilBoostTimer > 0) oilBoostTimer = Math.max(0, oilBoostTimer - dt);
    if (timeLeft <= 0) {
      finish(false, 'Die Frühschicht hat den Stationsflur abgeriegelt!');
      return;
    }

    let dx = 0;
    let dy = 0;
    if (keys.has('arrowleft') || keys.has('a')) dx -= 1;
    if (keys.has('arrowright') || keys.has('d')) dx += 1;
    if (keys.has('arrowup') || keys.has('w')) dy -= 1;
    if (keys.has('arrowdown') || keys.has('s')) dy += 1;

    if (dx === 0 && dy === 0 && pointerDown && pointerTarget) {
      const px = pointerTarget.x - actor.x;
      const py = pointerTarget.y - actor.y;
      if (Math.hypot(px, py) > 6) {
        dx = px;
        dy = py;
      }
    }

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy) || 1;
      const baseSpd = actor.hasChair ? 192 : 216;
      const spd = baseSpd * (oilBoostTimer > 0 ? 1.32 : 1);
      const nx = Math.max(28, Math.min(W - 28, actor.x + (dx / len) * spd * dt));
      const ny = Math.max(54, Math.min(H - 26, actor.y + (dy / len) * spd * dt));
      actor.heading = Math.atan2(dy, dx);
      if (!walls.some((w) => circleRectCollide(nx, actor.y, actor.r, w.x, w.y, w.w, w.h))) actor.x = nx;
      if (!walls.some((w) => circleRectCollide(actor.x, ny, actor.r, w.x, w.y, w.w, w.h))) actor.y = ny;
    }

    // Check privacy-curtain stealth alcove
    actor.inCurtain = curtains.some(
      (c) => actor.x >= c.x && actor.x <= c.x + c.w && actor.y >= c.y && actor.y <= c.y + c.h
    );

    // Oil-can speed booster
    if (!oilPad.taken && Math.hypot(actor.x - oilPad.x, actor.y - oilPad.y) < 26) {
      oilPad.taken = true;
      oilBoostTimer = 8.0;
      sound?.tone?.(580, 0.07, 'triangle', 0.1, 920);
    }

    // Rare Pokéball on clinic nightstand
    if (rareBall.active && !rareBall.taken && Math.hypot(actor.x - rareBall.x, actor.y - rareBall.y) < 26) {
      rareBall.taken = true;
      gotPokeball = rareBall.kind;
      sound?.shinySparkle?.();
    }

    // Grab Target Chrome Wheelchair
    if (!actor.hasChair && Math.hypot(actor.x - chair.x, actor.y - chair.y) < 32) {
      actor.hasChair = true;
      sound?.tone?.(660, 0.08, 'triangle', 0.12, 920);
    }

    // Rolling IV drip cart obstacle
    ivCart.x += ivCart.vx * dt;
    if (ivCart.x <= ivCart.minX || ivCart.x >= ivCart.maxX) ivCart.vx = -ivCart.vx;
    if (Math.hypot(actor.x - ivCart.x, actor.y - ivCart.y) < actor.r + ivCart.r) {
      const pushAng = Math.atan2(actor.y - ivCart.y, actor.x - ivCart.x);
      actor.x = Math.max(28, Math.min(W - 28, actor.x + Math.cos(pushAng) * 14));
      actor.y = Math.max(54, Math.min(H - 26, actor.y + Math.sin(pushAng) * 14));
    }

    // Patrolling Nurses + sight-cone stealth check
    for (const n of nurses) {
      n.y += n.vy * dt;
      if (n.y <= n.minY) {
        n.y = n.minY;
        n.vy = Math.abs(n.vy);
      } else if (n.y >= n.maxY) {
        n.y = n.maxY;
        n.vy = -Math.abs(n.vy);
      }
      n.dirAngle = n.vy >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;

      const vx = actor.x - n.x;
      const vy = actor.y - n.y;
      const dist = Math.hypot(vx, vy);
      if (dist < 23 && !actor.inCurtain) {
        finish(false, 'Schwester Joy hat dich direkt auf dem Stationsflur erwischt!');
        return;
      }
      if (!actor.inCurtain && dist < 110) {
        const ang = Math.atan2(vy, vx);
        const diff = Math.abs(((ang - n.dirAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (diff < 0.46) {
          finish(false, 'Im Taschenlampen-Kegel der Nachtschwester aufgeflogen!');
          return;
        }
      }
    }

    if (
      actor.hasChair &&
      actor.x > exitZone.x &&
      actor.y > exitZone.y &&
      actor.y < exitZone.y + exitZone.h
    ) {
      finish(true, 'Chrom-Rollstuhl lautlos durch den Notausgang geschoben!');
      return;
    }

    syncBadges();
  }

  function drawDetailedWheelchair(x, y, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;

    // Large spoked chrome rear wheels
    for (const wy of [-13, 13]) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-12, wy - 2.2, 22, 4.4, 2);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-9, wy - 1, 16, 2);
    }

    // Blue padded orthopedic seat & backrest
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.roundRect(-10, -10, 18, 20, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.roundRect(-12, -10, 5, 20, 2);
    ctx.fill();
    ctx.stroke();

    // Chrome push handles & footrests
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-16, -9, 4, 3);
    ctx.fillRect(-16, 6, 4, 3);
    ctx.fillRect(8, -7, 6, 4);
    ctx.fillRect(8, 3, 6, 4);

    ctx.restore();
  }

  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Polished Pop-Art clinic floor tiles
    for (let gx = 0; gx < W; gx += 40) {
      for (let gy = 38; gy < H; gy += 40) {
        ctx.fillStyle = ((gx + gy) / 40) % 2 === 0 ? '#f1f5f9' : '#e2e8f0';
        ctx.fillRect(gx, gy, 40, 40);
      }
    }

    // Red-and-white Pokécenter ward header molding
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(0, 0, W, 38);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 38);
    ctx.lineTo(W, 38);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 13px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText('✚ POKÉCENTER STATION 1 · CHROM-ORTHOPÄDIE & NACHTWACHE', 16, 24);

    // Turquoise privacy-curtain stealth zones
    for (const c of curtains) {
      ctx.save();
      ctx.fillStyle = 'rgba(20, 184, 166, 0.24)';
      ctx.strokeStyle = '#0d9488';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.roundRect(c.x, c.y, c.w, c.h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#0f766e';
      ctx.font = '900 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('VORHANG', c.x + c.w * 0.5, c.y + c.h * 0.5 + 3);
      ctx.restore();
    }

    // Emergency EXIT door zone
    ctx.save();
    ctx.fillStyle = actor.hasChair ? 'rgba(34, 197, 94, 0.34)' : 'rgba(148, 163, 184, 0.22)';
    ctx.strokeStyle = actor.hasChair ? '#16a34a' : '#64748b';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(exitZone.x, exitZone.y, exitZone.w, exitZone.h, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '900 13px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', exitZone.x + exitZone.w * 0.5, exitZone.y + exitZone.h * 0.5 + 4);
    ctx.restore();

    // Clinic partition beds & Pokéball scanner wall
    for (const w of walls) {
      ctx.save();
      ctx.fillStyle = w.kind === 'bed' ? '#38bdf8' : '#334155';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(w.x, w.y, w.w, w.h, 6);
      ctx.fill();
      ctx.stroke();
      if (w.kind === 'bed') {
        // Crisp white hospital pillows along partition
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(w.x + 4, w.y + 8, w.w - 8, 22, 4);
        ctx.roundRect(w.x + 4, w.y + w.h - 30, w.w - 8, 22, 4);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(w.x + w.w * 0.5, w.y + w.h * 0.5, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Oil-can silent wheel speed pickup
    if (!oilPad.taken) {
      ctx.save();
      ctx.translate(oilPad.x, oilPad.y);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-10, -8, 20, 16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.font = '900 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ÖL', 0, 3);
      ctx.restore();
    }

    // Rare Pokéball on nightstand
    if (rareBall.active && !rareBall.taken) {
      drawPopArtPokeballPickup(ctx, rareBall.x, rareBall.y, 13, rareBall.kind, animTime);
    }

    // Rolling IV drip stand
    ctx.save();
    ctx.translate(ivCart.x, ivCart.y);
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, ivCart.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Target Chrome Wheelchair
    if (!actor.hasChair) {
      ctx.save();
      const pulse = 1 + Math.sin(animTime * 5) * 0.08;
      ctx.fillStyle = 'rgba(250, 204, 21, 0.38)';
      ctx.beginPath();
      ctx.arc(chair.x, chair.y, 28 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      drawDetailedWheelchair(chair.x, chair.y, 1.15);
    }

    // Patrolling Nurses + forward flashlight cones
    for (const n of nurses) {
      ctx.save();
      ctx.translate(n.x, n.y);
      const coneGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, 110);
      coneGrad.addColorStop(0, 'rgba(244, 63, 94, 0.34)');
      coneGrad.addColorStop(1, 'rgba(244, 63, 94, 0.06)');
      ctx.fillStyle = coneGrad;
      ctx.strokeStyle = 'rgba(225, 29, 72, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 110, n.dirAngle - 0.46, n.dirAngle + 0.46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Nurse Joy top-down Pop-Art cap & uniform
      ctx.fillStyle = '#fb7185';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(-8, -8, 16, 10, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(-1.8, -6.5, 3.6, 7);
      ctx.fillRect(-3.5, -4.8, 7, 3.6);
      ctx.restore();
    }

    // Top-Down Hero (+ pushed chrome wheelchair in front!)
    ctx.save();
    ctx.translate(actor.x, actor.y);
    ctx.rotate(actor.heading);
    if (actor.inCurtain) ctx.globalAlpha = 0.55;

    if (actor.hasChair) {
      drawDetailedWheelchair(22, 0, 0.96);
    }

    // Shoulders
    ctx.fillStyle = isAnni ? '#ec4899' : '#f59e0b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.fillStyle = '#f5cba7';
    ctx.beginPath();
    ctx.arc(2, 0, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hair / Cap
    ctx.fillStyle = isAnni ? '#6b3a19' : '#1e293b';
    ctx.beginPath();
    ctx.arc(0, 0, 8.4, Math.PI * 0.55, Math.PI * 1.45);
    ctx.fill();
    ctx.restore();
  }

  function loop(now) {
    if (stopped) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    step(dt);
    render();
    rafId = requestAnimationFrame(loop);
  }

  function cleanup() {
    if (stopped) return;
    stopped = true;
    readyOverlay?.destroy();
    resultOverlay?.destroy();
    resultOverlay = null;
    shell?.destroy();
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
  }

  window.__PLF_WHEELCHAIR_STATE__ = () => ({
    finished,
    timeLeft,
    hasChair: actor.hasChair,
    inCurtain: actor.inCurtain,
    gotPokeball,
    readyWaiting: Boolean(readyOverlay?.isWaiting()),
    hasExitBtn: Boolean(stageEl.querySelector('#wc-exit-btn')),
    forceFinish: (w = true) => {
      if (w) actor.hasChair = true;
      finish(w, w ? 'Chrom-Rollstuhl erbeutet!' : 'Auf dem Flur erwischt!');
    },
  });

  render();
  rafId = requestAnimationFrame(loop);
  return cleanup;
}
