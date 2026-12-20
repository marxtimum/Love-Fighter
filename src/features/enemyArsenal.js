// Project Love Fighter v1.1 – Random Enemy Weapons, Jackpot Escalations & Brain-Based Accuracy/Spread

export const FACTION_META = {
  oma: {
    label: 'Wütende Spielplatz-Omas',
    shortLabel: 'Oma',
    emoji: '👵',
    kind: 'oma',
    arena: 'playground',
    hirnMin: 18,
    hirnMax: 34,
    jackpotChance: 0.08,
    bloopChance: 0.0,
    commonWeapons: ['handtasche', 'nudelholz', 'gehstock', 'paintball', 'taser', 'verbogene_schrotflinte'],
    bloopWeapons: ['handtasche'],
    jackpotWeapons: ['minigun', 'rpg', 'railgun', 'flammenwerfer'],
    names: ['Oma Hildegard', 'Oma Erna', 'Oma Gertrude', 'Park-Aufsicht Irmgard', 'Rollator-Renate'],
    jackpotTitles: {
      minigun: 'MINIGUN-OMA!',
      rpg: 'RAKETEN-OMA!',
      railgun: 'RAILGUN-OMA!',
      flammenwerfer: 'FLAMMEN-OMA!',
    },
  },
  police: {
    label: 'Polizei & SEK',
    shortLabel: 'SEK',
    emoji: '👮',
    kind: 'police',
    arena: 'munich_street',
    hirnMin: 56,
    hirnMax: 88,
    jackpotChance: 0.08,
    bloopChance: 0.05,
    commonWeapons: ['taser', 'pistole', 'pump_schrotflinte', 'uzi', 'sturmgewehr', 'gewehr'],
    bloopWeapons: ['paintball', 'verbogene_schrotflinte'],
    jackpotWeapons: ['minigun', 'railgun', 'rpg'],
    names: ['Wachtmeister Franz', 'Streife Huber', 'SEK-Mann Weber', 'Scharfschütze Maier', 'Einsatzleiter Vogt'],
    jackpotTitles: {
      minigun: 'HEAVY-SEK!',
      railgun: 'CYBER-SEK!',
      rpg: 'BAZOOKA-COP!',
    },
  },
  shopkeeper: {
    label: 'Verärgerte Ladenbesitzer & Türsteher',
    shortLabel: 'Wächter',
    emoji: '😤',
    kind: 'guard',
    arena: 'storefront',
    hirnMin: 32,
    hirnMax: 54,
    jackpotChance: 0.08,
    bloopChance: 0.06,
    commonWeapons: ['nudelholz', 'holzhammer', 'klappstuhl', 'taser', 'verbogene_schrotflinte', 'pump_schrotflinte', 'tommy_gun'],
    bloopWeapons: ['handtasche', 'gehstock'],
    jackpotWeapons: ['katana', 'railgun', 'rpg', 'flammenwerfer'],
    names: ['Laden-Chef', 'Kiez-Türsteher', 'Kassierer Klaus', 'Lagerist Lothar', 'Security-Sven'],
    jackpotTitles: {
      katana: 'SAMURAI-CHEF!',
      railgun: 'RAILGUN-CHEF!',
      rpg: 'RPG-WÄCHTER!',
      flammenwerfer: 'BBQ-WÄCHTER!',
    },
  },
  rival_gang: {
    label: 'Rivalisierende Bande',
    shortLabel: 'Gangster',
    emoji: '🕶️',
    kind: 'guard',
    arena: 'harbor',
    hirnMin: 42,
    hirnMax: 74,
    jackpotChance: 0.09,
    bloopChance: 0.08,
    commonWeapons: ['schlagring', 'uzi', 'tommy_gun', 'dual_pistols', 'katana', 'jagd_schrotflinte', 'sturmgewehr'],
    bloopWeapons: ['handtasche', 'verbogene_schrotflinte'],
    jackpotWeapons: ['minigun', 'rpg', 'railgun'],
    names: ['Kiez-Kalle', 'Hafen-Hansi', 'Messer-Mario', 'Algarve-Alvaro', 'Vize-Vito'],
    jackpotTitles: {
      minigun: 'MINIGUN-BOSS!',
      rpg: 'ROCKET-DON!',
      railgun: 'LASER-GANGSTER!',
    },
  },
  afd_gang: {
    label: 'AfD-Wutbürger-Trupp',
    shortLabel: 'Wutbürger',
    emoji: '🔵',
    kind: 'afd',
    arena: 'munich_street',
    hirnMin: 24,
    hirnMax: 48,
    jackpotChance: 0.06,
    bloopChance: 0.14,
    commonWeapons: ['handtasche', 'gehstock', 'klappstuhl', 'paintball', 'taser'],
    bloopWeapons: ['nudelholz'],
    jackpotWeapons: ['flammenwerfer', 'minigun'],
    names: ['Stammtisch-Horst', 'Megafon-Manfred', 'Blauwesten-Bernd', 'Plakat-Peter', 'Parolen-Paul'],
    jackpotTitles: {
      flammenwerfer: 'HETZ-BRENNER!',
      minigun: 'MEGAFON-GUNNER!',
    },
  },
  nazi_gang: {
    label: 'Braune Glatzen-Horde',
    shortLabel: 'Rowdy',
    emoji: '🥾',
    kind: 'skinhead',
    arena: 'munich_street',
    hirnMin: 16,
    hirnMax: 36,
    jackpotChance: 0.06,
    bloopChance: 0.15,
    commonWeapons: ['schlagring', 'holzhammer', 'klappstuhl', 'verbogene_schrotflinte', 'pistole'],
    bloopWeapons: ['handtasche'],
    jackpotWeapons: ['pump_schrotflinte', 'rpg'],
    names: ['Bomberjacken-Bulli', 'Glatzen-Gunnar', 'Stiefel-Stefan', 'Keulen-Kevin', 'Rowdy-Ronny'],
    jackpotTitles: {
      pump_schrotflinte: 'KRAWALL-CHEF!',
      rpg: 'BAZOOKA-ROWDY!',
    },
  },
  trump_gang: {
    label: 'Donald Trump & Entourage',
    shortLabel: 'Trump-Crew',
    emoji: '🟧',
    kind: 'trump',
    arena: 'storefront',
    hirnMin: 38,
    hirnMax: 72,
    jackpotChance: 0.12,
    bloopChance: 0.08,
    commonWeapons: ['gehstock', 'schalldaempfer_pistol', 'dual_pistols', 'uzi', 'tommy_gun'],
    bloopWeapons: ['paintball'],
    jackpotWeapons: ['minigun', 'railgun', 'rpg'],
    names: ['Donald („Tremendous!“)', 'Secret-Service Agent', 'Gold-Caddy Chuck', 'Mar-a-Lago Guard', 'Red-Tie Bodyguard'],
    jackpotTitles: {
      minigun: 'GOLDEN-MINIGUN!',
      railgun: 'SPACE-FORCE-BOSS!',
      rpg: 'BIGLY-ROCKET!',
    },
  },
  bloods_gang: {
    label: 'Bloods Street-Crew',
    shortLabel: 'Bloods',
    emoji: '🟥',
    kind: 'bloods',
    arena: 'harbor',
    hirnMin: 48,
    hirnMax: 78,
    jackpotChance: 0.10,
    bloopChance: 0.05,
    commonWeapons: ['schlagring', 'pistole', 'dual_pistols', 'uzi', 'pump_schrotflinte', 'tommy_gun'],
    bloopWeapons: ['verbogene_schrotflinte'],
    jackpotWeapons: ['minigun', 'rpg'],
    names: ['OG Crimson', 'Lowrider-Dre', 'Uzi-Malik', 'Bandana-CJ', 'Block-Boss Ty'],
    jackpotTitles: {
      minigun: 'CRIMSON-KINGPIN!',
      rpg: 'DRIVE-BY-ROCKET!',
    },
  },
};

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function rollEnemyLoadout(faction = 'police', severity = 2, weaponsCatalog = null, forceJackpot = false) {
  const meta = FACTION_META[faction] || FACTION_META.police;
  const roll = Math.random();
  let weaponId;
  let isJackpot = false;
  let isBloop = false;

  if (forceJackpot || roll < meta.jackpotChance) {
    weaponId = pick(meta.jackpotWeapons);
    isJackpot = true;
  } else if (roll < meta.jackpotChance + meta.bloopChance) {
    weaponId = pick(meta.bloopWeapons);
    isBloop = true;
  } else {
    weaponId = pick(meta.commonWeapons);
  }

  // Validate against weaponsCatalog if passed
  if (weaponsCatalog && !weaponsCatalog[weaponId]) {
    weaponId = 'pistole';
    isJackpot = false;
  }

  const baseHirn = meta.hirnMin + Math.floor(Math.random() * (meta.hirnMax - meta.hirnMin + 1));
  // Jackpot Omas/Shopkeepers have hilarious low skill → wild spread!
  let hirn = baseHirn;
  if (isJackpot && (faction === 'oma' || faction === 'shopkeeper')) {
    hirn = Math.max(14, Math.min(30, baseHirn - 6));
  } else if (faction === 'police') {
    hirn = Math.min(94, baseHirn + Math.max(0, severity - 2) * 3);
  }

  const baseName = pick(meta.names);
  const jackpotTitle = isJackpot ? meta.jackpotTitles[weaponId] || 'JACKPOT-GEGNER!' : null;
  const label = isJackpot ? `⚠️ ${jackpotTitle}` : isBloop ? `${baseName} (Panne)` : baseName;
  const bonusCash = isJackpot ? 280 + Math.floor(Math.random() * 270) : 0;

  return {
    faction,
    kind: meta.kind,
    emoji: meta.emoji,
    name: baseName,
    label,
    weaponId,
    hirn,
    isJackpot,
    isBloop,
    bonusCash,
    jackpotTitle,
  };
}

export function computeHitAndSpread(attackerHirn = 50, weapon = {}, distanceTiles = 1, targetInCover = false) {
  const minHirn = weapon?.minHirn ?? 30;
  const accBonus = weapon?.accuracyBonus ?? 0;
  const skillDelta = attackerHirn - minHirn;
  // Base 68%, scaled by hirn vs weapon minHirn, weapon accuracy, distance, and cover
  let hitChance = 68 + skillDelta * 0.85 + accBonus - Math.max(0, distanceTiles - 1) * 4.5 - (targetInCover ? 22 : 0);
  hitChance = Math.max(18, Math.min(96, Math.round(hitChance)));

  // Radians spread for real-time shooters (high when hirn << minHirn)
  const incompetence = Math.max(0, (minHirn - attackerHirn) / 55);
  const baseSpread = weapon?.spread ?? 0.05;
  const spreadRadians = baseSpread + incompetence * 0.34;

  // Row deviation chance in turn-based grid combat
  const rowMissChance = Math.max(0.05, Math.min(0.68, (100 - hitChance) / 100));

  return {
    hitChance,
    spreadRadians,
    rowMissChance,
    incompetence,
  };
}

export function resolveJackpotLoot(defeatedJackpots = [], player = null, weaponsCatalog = null) {
  let bonusCash = 0;
  const lootedWeapons = [];
  for (const jp of defeatedJackpots) {
    bonusCash += jp.bonusCash || 320;
    const wId = jp.weaponId;
    if (!wId || (weaponsCatalog && !weaponsCatalog[wId])) continue;
    const alreadyOwned = player?.weapons?.includes(wId);
    const firstEverJackpot = !(player?.jackpotLootsCount > 0);
    if (!alreadyOwned && (firstEverJackpot || Math.random() < 0.45)) {
      if (player && Array.isArray(player.weapons)) {
        player.weapons.push(wId);
        player.jackpotLootsCount = (player.jackpotLootsCount || 0) + 1;
      }
      lootedWeapons.push(wId);
    } else if (alreadyOwned) {
      bonusCash += 140;
    }
  }
  return { bonusCash, lootedWeapons };
}
