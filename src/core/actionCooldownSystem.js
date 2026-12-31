// Project Love Fighter v4.0 — Central Action, Cooldown, Title Cleanup & Unified Gang-Loot Engine
// Enforces across ALL buildings and future activities:
//  1) Starting stats capped at Kraft + Hirn + Charme <= 110
//  2) Zero Energy displays/badges/tags anywhere in menus
//  3) Zero (...) parenthetical suffixes in action, building, and minigame titles (keeps [...] HUD brackets!)
//  4) Max 2 distinct actions per location & round (shop buys, gift handover, and healing are exempt!)
//  5) 5-round cooldown on every played minigame / training / job
//  6) "Crewmitglied anheuern" max 1x per player turn
//  7) Unified random loot table for "Bandenkampf anzetteln" (cash, weapons, gifts, dirtItems, rare Pokéballs)

export const MAX_ACTIONS_PER_LOCATION_PER_ROUND = 2;
export const ACTIVITY_COOLDOWN_ROUNDS = 5;
export const MAX_INITIAL_STAT_TOTAL = 110;

/**
 * Rolls random starting stats (kraft, hirn, charme) whose total never exceeds `maxTotal` (default 110).
 * Keeps each stat in a fun, playable range [22..50] with realistic variance (sum ~90..110).
 */
export function rollCappedInitialStats(maxTotal = MAX_INITIAL_STAT_TOTAL, rng = Math.random) {
  const minEach = 22;
  const maxEach = 50;
  // Target total between 92 and maxTotal (<= 110)
  const targetSum = Math.min(
    maxTotal,
    Math.max(minEach * 3, Math.floor(92 + rng() * (maxTotal - 92 + 1)))
  );
  const stats = [minEach, minEach, minEach];
  let budget = targetSum - minEach * 3;
  while (budget > 0) {
    const idx = Math.floor(rng() * 3) % 3;
    if (stats[idx] < maxEach) {
      stats[idx] += 1;
      budget -= 1;
    } else if (stats.every((v) => v >= maxEach)) {
      break;
    }
  }
  return {
    kraft: stats[0],
    hirn: stats[1],
    charme: stats[2],
  };
}

/**
 * Calibrated starting clean money for `Kraft + Hirn + Charme <= 110` (~380..490 EUR).
 */
export function calcInitialCleanMoney(stats) {
  const sum = (Number(stats?.kraft) || 30) + (Number(stats?.hirn) || 30) + (Number(stats?.charme) || 30);
  return Math.round((360 + Math.max(0, MAX_INITIAL_STAT_TOTAL - sum) * 5.5) / 10) * 10;
}

/**
 * Strips all `(...)` parenthetical blocks from action/minigame/building titles while keeping `[...]` intact!
 * Also strips legacy prefixes like "FAMILIEN-MISSION:", "FREUNDE-MISSION:", and "VIP-" on pickpocket titles.
 */
export function stripTitleParentheses(rawTitle) {
  if (rawTitle == null) return '';
  let s = String(rawTitle);
  // Strip nested/repeated (...) blocks
  let prev = '';
  while (s !== prev) {
    prev = s;
    s = s.replace(/\s*\([^()]*\)/g, '');
  }
  // Remove "FAMILIEN-MISSION:" / "Familienmission:" / "FREUNDE-MISSION:" prefixes
  s = s.replace(/\b(?:FAMILIEN-MISSION|Familien-Mission|Familienmission|FREUNDE-MISSION|Freunde-Mission)\s*:\s*/gi, '');
  // Normalize whitespace & trailing separators
  s = s.replace(/\s{2,}/g, ' ').replace(/\s+([!?:·—–-])/g, ' $1').trim();
  s = s.replace(/[·—–-]\s*$/g, '').trim();
  return s;
}

/**
 * Removes any Energy (`En.` / `Energie`) mentions from tags, descriptions, and badge labels.
 */
export function stripEnergyText(rawText) {
  if (rawText == null) return '';
  let s = String(rawText);
  // Strip patterns like "-15 En. · ", "⚡ -18 En.", "+100 % En.", "& 100 % Energie", "+35 Energie"
  s = s.replace(/⚡?\s*[+-]?\d+(?:\s*bis\s*[+-]?\d+)?\s*(?:%\s*)?(?:En\.|Energie)\s*(?:[·•|&+]\s*)?/gi, '');
  s = s.replace(/\s*(?:[·•|&+]|inkl\.|sowie)\s*⚡?\s*[+-]?\d+\s*%?\s*(?:En\.|Energie)\b/gi, '');
  s = s.replace(/\b(?:lädt|tanken|tankt)\s+[^.!]*?\bEnergie\b[^.!]*/gi, '');
  s = s.replace(/\s{2,}/g, ' ').replace(/^[·•|,\s]+|[·•|,\s]+$/g, '').trim();
  return s;
}

export function isEnergyOnlyBadge(badgeText) {
  const s = String(badgeText ?? '').trim();
  if (!s) return true;
  // Pure energy badge like "⚡ -15 En." or "⚡ 100 % Energie"
  if (/^⚡?\s*[+-]?\d+(?:\s*bis\s*[+-]?\d+)?\s*%?\s*(?:⚡\s*)?(?:En\.|Energie)\b!?$/i.test(s)) {
    return true;
  }
  return false;
}

export function ensurePlayerActionState(player, roundMonth = 1) {
  if (!player || typeof player !== 'object') return null;
  if (!player.v4ActionState || typeof player.v4ActionState !== 'object') {
    player.v4ActionState = {
      roundMonth,
      locationActions: {},
      cooldowns: {},
      hiredCrewTurnKey: null,
    };
  }
  const st = player.v4ActionState;
  if (!st.locationActions || typeof st.locationActions !== 'object') st.locationActions = {};
  if (!st.cooldowns || typeof st.cooldowns !== 'object') st.cooldowns = {};
  if (st.roundMonth !== roundMonth) {
    st.roundMonth = roundMonth;
    st.locationActions = {};
  }
  return st;
}

export function resetPlayerTurnActionLimits(player, gameState) {
  if (!player || typeof player !== 'object') return;
  const roundMonth = Number(gameState?.roundMonth) || 1;
  const st = ensurePlayerActionState(player, roundMonth);
  if (!st) return;
  st.roundMonth = roundMonth;
  st.locationActions = {};
  st.hiredCrewTurnKey = null;
}

export function isCrewHireChoiceId(choiceId) {
  const id = String(choiceId || '');
  return (
    id.startsWith('hire_crew_') ||
    id === 'hire_soso' ||
    id === 'hire_danny_chris' ||
    id === 'hire_kneipenschlaeger' ||
    id === 'hire_tuersteher' ||
    id === 'hire_fluchtfahrer'
  );
}

/**
 * Exempt actions:
 *  - Pure shop / kiosk purchases (gifts, weapons, pokeballs, mate, nasenspray, cars, dirt envelopes, subwoofer)
 *  - Handing over gifts & redeeming trophies in Almbachstraße 14 (`deliver_gifts`, `redeem_handcuffs_night`)
 *  - Healing (`pokecenter_heal`, `gans_pizza_heal`, `therme_vital_oase`, `hotel_lazarett_*`, `buy_nasenspray`)
 *  - Inventory / Stash / Accommodation management / Loans / Wardrobe / Pokémon Box / Flights / Errands / Secret Files
 *  - Endbosses (`helmut_tribute`, `werner_aluhut_boss` - unlimited retries until won, then 1x jackpot)
 */
export function isExemptLocationChoice(buildingId, choiceOrId) {
  const id = typeof choiceOrId === 'string' ? choiceOrId : String(choiceOrId?.id || '');
  if (!id) return true;
  if (typeof choiceOrId === 'object' && Array.isArray(choiceOrId?.submenuChoices)) return true;

  if (
    id === 'deliver_gifts' ||
    id === 'redeem_handcuffs_night' ||
    id === 'open_wardrobe_modal' ||
    id === 'open_pokemon_box' ||
    id === 'upgrade_subwoofer' ||
    id === 'bail_partner' ||
    id === 'use_target_document' ||
    id === 'take_loan' ||
    id === 'repay_loan' ||
    id === 'buy_loanshark' ||
    id === 'take_loan_custom' ||
    id === 'repay_loan_2' ||
    id === 'buy_loanshark_2' ||
    id === 'pokecenter_heal_all' ||
    id === 'buy_nasenspray' ||
    id === 'use_nasenspray' ||
    id === 'gans_pizza_heal' ||
    id === 'therme_vital_oase' ||
    id === 'thiel_buy_mate' ||
    id === 'pokeshop_pokeball' ||
    id === 'pokeshop_superball' ||
    id === 'hotel_checkin' ||
    id === 'hotel_checkout' ||
    id === 'hotel_disguise_off' ||
    id === 'helmut_tribute' ||
    id === 'werner_aluhut_boss'
  ) {
    return true;
  }

  const exemptPrefixes = [
    'buy_',
    'buycar_',
    'buywpn_',
    'acc_rent_',
    'acc_checkout_',
    'acc_store_',
    'acc_take_',
    'acc_pool_heal_',
    'hotel_lazarett_',
    'hotel_disguise_',
    'fence_item_',
    'sell_brat_pub_',
    'sell_pub_labor',
    'flight_',
    'claim_errand_',
    'bribe_dirt_',
    'submenu_',
  ];
  if (exemptPrefixes.some((p) => id.startsWith(p))) {
    return true;
  }

  return false;
}

/**
 * Computes the canonical cooldown key for a countable activity/minigame.
 * Distinct choices at a building get their own 5-round cooldown key so playing one minigame
 * puts THAT minigame on a 5-round cooldown without falsely locking unrelated games for 5 rounds!
 */
export function resolveChoiceCooldownKey(buildingId, choiceId, activityId = null) {
  const cid = String(choiceId || '');
  const bld = String(buildingId || 'global');
  // Stealing any car at Autohaus shares `autohaus:stealcar`
  if (cid.startsWith('stealcar_')) return 'autohaus:stealcar';
  // Training gang/pokemon at a location shares `train_gang` / `train_pokemon` per location
  if (cid.startsWith('train_gang_')) return `${bld}:train_gang`;
  if (cid.startsWith('train_poke_')) return `${bld}:train_poke`;
  return `${bld}:${cid || activityId || 'action'}`;
}

export function getTurnHireKey(gameState, player) {
  const roundMonth = Number(gameState?.roundMonth) || 1;
  const pid = String(player?.id || gameState?.activePlayerIndex || 0);
  return `${roundMonth}:${pid}`;
}

export function sanitizeChoiceTreeForV4(choices) {
  if (!Array.isArray(choices)) return choices;
  for (const ch of choices) {
    if (!ch || typeof ch !== 'object') continue;
    if (typeof ch.title === 'string') {
      ch.title = stripTitleParentheses(ch.title);
    }
    if (typeof ch.submenuTitle === 'string') {
      ch.submenuTitle = stripTitleParentheses(ch.submenuTitle);
    }
    if (typeof ch.desc === 'string') {
      ch.desc = stripEnergyText(ch.desc);
    }
    if (typeof ch.tag === 'string') {
      const cleanedTag = stripEnergyText(ch.tag);
      ch.tag = cleanedTag || '🎮 AKTION';
    }
    if (Array.isArray(ch.badges)) {
      ch.badges = ch.badges
        .filter((b) => !isEnergyOnlyBadge(typeof b === 'string' ? b : b?.text))
        .map((b) => {
          if (typeof b === 'string') return stripEnergyText(b);
          return { ...b, text: stripEnergyText(b.text) };
        })
        .filter((b) => (typeof b === 'string' ? b.length > 0 : Boolean(b?.text)));
    }
    if (ch.visualCard && Array.isArray(ch.visualCard.badges)) {
      ch.visualCard.badges = ch.visualCard.badges
        .filter((txt) => !isEnergyOnlyBadge(txt))
        .map((txt) => stripEnergyText(txt))
        .filter(Boolean);
    }
    if (ch.customChallenge && typeof ch.customChallenge.title === 'string') {
      ch.customChallenge.title = stripTitleParentheses(ch.customChallenge.title);
    }
    if (ch.microChallenge && typeof ch.microChallenge.title === 'string') {
      ch.microChallenge.title = stripTitleParentheses(ch.microChallenge.title);
    }
    if (Array.isArray(ch.submenuChoices)) {
      sanitizeChoiceTreeForV4(ch.submenuChoices);
    }
  }
  return choices;
}

/**
 * Applies V4 sanitization + 1x/turn crew hire + 5-round cooldown + max 2 actions/location/round
 * recursively to a building's menu choice tree.
 */
export function applyLocationRulesToChoices(gameState, player, building, choices) {
  if (!Array.isArray(choices)) return choices;
  sanitizeChoiceTreeForV4(choices);
  if (!gameState || !player || !building) return choices;

  const roundMonth = Number(gameState.roundMonth) || 1;
  const bldId = typeof building === 'string' ? building : building.id;
  const st = ensurePlayerActionState(player, roundMonth);
  const doneHere = Array.isArray(st.locationActions[bldId]) ? st.locationActions[bldId] : [];
  const turnHireKey = getTurnHireKey(gameState, player);
  const alreadyHiredThisTurn = st.hiredCrewTurnKey === turnHireKey;

  const walk = (list) => {
    for (const ch of list) {
      if (!ch || typeof ch !== 'object') continue;
      if (Array.isArray(ch.submenuChoices)) {
        walk(ch.submenuChoices);
        continue;
      }

      // 1) Crew hire rule: max 1x per player turn (and does not lock minigames unless already hired)
      if (isCrewHireChoiceId(ch.id)) {
        if (!ch.disabled && alreadyHiredThisTurn) {
          ch.disabled = true;
          ch.tag = '⏳ 1× PRO ZUG';
          ch.desc = '⏳ Du kannst maximal 1 Crewmitglied pro Spielzug anheuern!';
          ch.badges = [{ text: '⏳ Max. 1× pro Zug', tone: 'neutral' }];
        }
        continue;
      }

      // 2) Exempt choices (shops, gift handover, healing, stash, wardrobe, pokebox, loans, bosses)
      if (isExemptLocationChoice(bldId, ch)) {
        continue;
      }

      // 3) 5-Round Cooldown per played activity/minigame
      const cdKey = resolveChoiceCooldownKey(bldId, ch.id, ch.activityId);
      const unlockRound = Number(st.cooldowns[cdKey] || 0);
      if (unlockRound > roundMonth) {
        const rem = unlockRound - roundMonth;
        ch.disabled = true;
        ch.tag = `⏳ ${rem} RD. PAUSE`;
        ch.desc = `⏳ Bereits gespielt – erst in ${rem} ${rem === 1 ? 'Runde' : 'Runden'} wieder verfügbar!`;
        ch.badges = [{ text: `⏳ Cooldown: ${rem} Rd.`, tone: 'neutral' }];
        continue;
      }

      // 4) Max 2 distinct actions per location & round
      if (doneHere.length >= MAX_ACTIONS_PER_LOCATION_PER_ROUND && !doneHere.includes(cdKey)) {
        ch.disabled = true;
        ch.tag = '⏳ MAX. 2/ORT';
        ch.desc = `⏳ Maximal ${MAX_ACTIONS_PER_LOCATION_PER_ROUND} verschiedene Aktionen pro Ort & Runde erlaubt (Einkäufe bleiben frei)!`;
        ch.badges = [{ text: `⏳ ${MAX_ACTIONS_PER_LOCATION_PER_ROUND}/2 Aktionen erledigt`, tone: 'neutral' }];
      }
    }
  };

  walk(choices);
  return choices;
}

/**
 * Records a completed choice at `buildingId`:
 *  - Marks `hiredCrewTurnKey` if it was a crew hire
 *  - Skips exempt shop/gift/heal choices
 *  - Appends to `locationActions[buildingId]` (up to 2) & sets `cooldowns[cdKey] = roundMonth + 5`
 */
export function recordCompletedLocationAction(gameState, player, buildingId, choiceId, activityId = null) {
  if (!gameState || !player || !buildingId || !choiceId) return;
  const roundMonth = Number(gameState.roundMonth) || 1;
  const bldId = typeof buildingId === 'string' ? buildingId : buildingId.id;
  const st = ensurePlayerActionState(player, roundMonth);

  if (isCrewHireChoiceId(choiceId)) {
    st.hiredCrewTurnKey = getTurnHireKey(gameState, player);
    return;
  }

  if (isExemptLocationChoice(bldId, choiceId)) {
    return;
  }

  const cdKey = resolveChoiceCooldownKey(bldId, choiceId, activityId);
  st.cooldowns[cdKey] = roundMonth + ACTIVITY_COOLDOWN_ROUNDS;

  if (!Array.isArray(st.locationActions[bldId])) {
    st.locationActions[bldId] = [];
  }
  if (!st.locationActions[bldId].includes(cdKey)) {
    st.locationActions[bldId].push(cdKey);
  }
}

/**
 * Unified random loot table for "Bandenkampf anzetteln" across all gang/turf fights!
 * Replaces static +620 / +680 / +520 EUR payouts with authentic Crime-Fighter style random loot:
 *  - Variable hot cash (240..540 EUR)
 *  - Chance for weapon drop (if unowned)
 *  - Chance for contraband/gift item in trunk
 *  - Chance for secret evidence file (`dirtItems`)
 *  - Rare chance for Pokéball / Superball
 */
export function rollUnifiedGangFightLoot(
  player,
  {
    addHotMoney = null,
    addDirtItem = null,
    weaponsCatalog = null,
    lootedWeaponsFromBattle = [],
    rng = Math.random,
  } = {}
) {
  if (!player) return { cash: 0, lines: [] };
  const cash = Math.round((240 + rng() * 300) / 10) * 10;
  if (typeof addHotMoney === 'function') {
    addHotMoney(player, cash, 1.55);
  } else {
    player.hotMoney = (Number(player.hotMoney) || 0) + cash;
  }

  const lines = [`💰 Zufallsbeute: +${cash} € Heißes Geld 🔥`];

  // 1) Battle-dropped weapons OR 32% random weapon drop from street stash
  const gainedWeaponNames = [];
  if (Array.isArray(lootedWeaponsFromBattle) && lootedWeaponsFromBattle.length > 0 && weaponsCatalog) {
    for (const wid of lootedWeaponsFromBattle) {
      if (weaponsCatalog[wid]) gainedWeaponNames.push(`${weaponsCatalog[wid].emoji || '🔫'} ${weaponsCatalog[wid].name}`);
    }
  } else if (weaponsCatalog && rng() < 0.32) {
    const owned = new Set(Array.isArray(player.weapons) ? player.weapons : []);
    const candidates = Object.values(weaponsCatalog).filter(
      (w) => w && w.id !== 'faust' && !owned.has(w.id) && (w.price || 0) <= 2400
    );
    if (candidates.length > 0) {
      const pick = candidates[Math.floor(rng() * candidates.length)];
      player.weapons = Array.isArray(player.weapons) ? player.weapons : ['faust'];
      player.weapons.push(pick.id);
      gainedWeaponNames.push(`${pick.emoji || '🔫'} ${pick.name}`);
    }
  }
  if (gainedWeaponNames.length > 0) {
    lines.push(`🔫 Beutewaffe: ${gainedWeaponNames.join(', ')}`);
  }

  // 2) 38% chance: Secret evidence file (`dirtItems`)
  if (typeof addDirtItem === 'function' && rng() < 0.38) {
    const doc = addDirtItem(player);
    if (doc?.title) {
      lines.push(`📂 Beweismittel sichergestellt: „${doc.title}“`);
    }
  }

  // 3) 40% chance: Contraband valuable item for Kofferraum / Pfandhaus / Geschenke
  if (Array.isArray(player.inventory) && rng() < 0.40) {
    const stashPool = [
      { id: 'gang_goldkette', name: 'Beschlagnahmte Panzerkette', emoji: '⛓️', baseLovePoints: 195 },
      { id: 'gang_champagner', name: 'Kiste Schmuggel-Champagner', emoji: '🍾', baseLovePoints: 220 },
      { id: 'gang_espresso', name: 'Italienische Chrom-Siebträgerkiste', emoji: '☕', baseLovePoints: 245 },
      { id: 'gang_vinyl', name: 'Seltene Dubplate-Plattenkiste', emoji: '💿', baseLovePoints: 210 },
    ];
    const item = stashPool[Math.floor(rng() * stashPool.length)];
    player.inventory.push({
      id: `${item.id}_${Date.now()}`,
      name: item.name,
      emoji: item.emoji,
      baseLovePoints: item.baseLovePoints,
      multiplier: Number(player.hotMultiplier) || 1.8,
      isHot: true,
      storyNote: 'Mitten im Bandenkampf aus dem Versteck der Rivalen erbeutet!',
    });
    lines.push(`🎁 Beutestück im Kofferraum: ${item.emoji} ${item.name}`);
  }

  // 4) 20% rare chance: Pokéball or Superball!
  if (rng() < 0.20) {
    player.pokeballs = player.pokeballs && typeof player.pokeballs === 'object'
      ? player.pokeballs
      : { pokeball: 0, superball: 0 };
    const isSuper = rng() < 0.35;
    const ballKey = isSuper ? 'superball' : 'pokeball';
    player.pokeballs[ballKey] = (Number(player.pokeballs[ballKey]) || 0) + 1;
    lines.push(`${isSuper ? '🔵 Seltener Superball' : '🔴 Versteckter Pokéball'} in einer Jackentasche gefunden!`);
  }

  return { cash, lines };
}
