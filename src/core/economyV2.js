// Project Love Fighter V2 – Economy, Underworld Payments, Turfs & Win Condition

export const ECONOMY_PRESETS = {
  short: {
    id: 'short',
    label: '⚡ Feierabend-Runde',
    targetScore: 4000,
    requireFinale: false,
    priceScale: 0.7,
  },
  standard: {
    id: 'standard',
    label: '🔥 Sendling-Standard',
    targetScore: 9000,
    requireFinale: true,
    priceScale: 1.0,
  },
  epic: {
    id: 'epic',
    label: '👑 Epische Liebes-Saga',
    targetScore: 18000,
    requireFinale: true,
    priceScale: 1.0,
  },
};

export const HOT_MULTIPLIER_MIN = 1.25;
export const HOT_MULTIPLIER_MAX = 1.5;
export const SCHEPPERLINGE_MULT = 1.20;

export const TURF_DEFS = {
  hafenpub: {
    id: 'hafenpub',
    name: 'Hafen-Kai Revier',
    emoji: '⚓',
    income: 280,
    toll: 120,
    turns: 5,
  },
  schmuggel_bucht: {
    id: 'schmuggel_bucht',
    name: 'Schmuggel-Bucht Revier',
    emoji: '🏴‍☠️',
    income: 340,
    toll: 140,
    turns: 5,
  },
  strand_waffen: {
    id: 'strand_waffen',
    name: 'Praia do Barranco Revier',
    emoji: '🏝️',
    income: 400,
    toll: 160,
    turns: 5,
  },
};

function emitLog(logFn, gameState, msg) {
  if (typeof logFn !== 'function' || !msg) return;
  if (logFn.length >= 2) logFn(gameState, msg);
  else logFn(msg);
}

export function clampHotMultiplier(m) {
  const num = Number(m);
  if (!Number.isFinite(num)) return HOT_MULTIPLIER_MIN;
  return Math.min(HOT_MULTIPLIER_MAX, Math.max(HOT_MULTIPLIER_MIN, num));
}

export function canAffordClean(player, amount) {
  const cost = Math.max(0, Number(amount) || 0);
  return (player?.cleanMoney || 0) >= cost;
}

export function payCleanOnly(player, amount) {
  if (!player) return false;
  const cost = Math.round(Math.max(0, Number(amount) || 0));
  if (cost === 0) return true;
  if (!canAffordClean(player, cost)) return false;
  player.cleanMoney = Math.round((player.cleanMoney || 0) - cost);
  return true;
}

export function canAffordUnderworld(player, amount) {
  const cost = Math.max(0, Number(amount) || 0);
  return (player?.cleanMoney || 0) + (player?.hotMoney || 0) >= cost;
}

export function payUnderworld(player, amount) {
  const cost = Math.round(Math.max(0, Number(amount) || 0));
  if (!player) {
    return { ok: false, paidWithHot: false, hotSpent: 0, cleanSpent: 0 };
  }
  if (cost === 0) {
    return { ok: true, paidWithHot: false, hotSpent: 0, cleanSpent: 0 };
  }
  if (!canAffordUnderworld(player, cost)) {
    return { ok: false, paidWithHot: false, hotSpent: 0, cleanSpent: 0 };
  }
  const availableHot = Math.max(0, Math.round(player.hotMoney || 0));
  const hotSpent = Math.min(availableHot, cost);
  const cleanSpent = cost - hotSpent;
  player.hotMoney = availableHot - hotSpent;
  player.cleanMoney = Math.max(0, Math.round((player.cleanMoney || 0) - cleanSpent));
  return {
    ok: true,
    paidWithHot: hotSpent > 0,
    hotSpent,
    cleanSpent,
  };
}

export function applyVipDiscount(player, amount, consume = false) {
  const base = Math.round(Math.max(0, Number(amount) || 0));
  if (player?.vipDiscountActive) {
    if (consume) player.vipDiscountActive = false;
    return Math.round(base * 0.6);
  }
  return base;
}

export function scaleActivityLove(baseLove, kind = 'minor') {
  const base = Number(baseLove) || 0;
  if (kind === 'minor') {
    return Math.min(60, Math.round(base * 0.25));
  }
  if (
    kind === 'major' ||
    kind === 'gift' ||
    kind === 'date' ||
    kind === 'debate' ||
    kind === 'finale'
  ) {
    return Math.round(base);
  }
  return Math.round(base);
}

export function ensureTurfs(gameState) {
  if (!gameState) return {};
  if (!gameState.turfs || typeof gameState.turfs !== 'object') {
    gameState.turfs = {};
  }
  return gameState.turfs;
}

export function claimTurf(gameState, turfId, player) {
  const def = TURF_DEFS[turfId];
  if (!def || !gameState || !player) return null;
  const turfs = ensureTurfs(gameState);
  turfs[turfId] = {
    ownerId: player.id,
    ownerName: player.nickname || player.name,
    turnsLeft: def.turns,
    income: def.income,
    toll: def.toll,
  };
  return def;
}

export function collectMonthlyTurfIncome(gameState, player, addHotFn, logFn) {
  if (!gameState || !player) {
    return { totalIncome: 0, turfsHeld: 0 };
  }
  const turfs = ensureTurfs(gameState);
  let totalIncome = 0;
  let turfsHeld = 0;

  for (const [turfId, entry] of Object.entries(turfs)) {
    if (!entry || entry.ownerId !== player.id) continue;
    if ((entry.turnsLeft || 0) <= 0) {
      delete turfs[turfId];
      continue;
    }

    const def = TURF_DEFS[turfId];
    const income = Math.round(entry.income ?? def?.income ?? 0);
    if (income > 0) {
      if (typeof addHotFn === 'function') {
        if (addHotFn.length >= 2) addHotFn(player, income);
        else addHotFn(income);
      } else {
        player.hotMoney = Math.round((player.hotMoney || 0) + income);
      }
      totalIncome += income;
    }
    turfsHeld++;
    entry.turnsLeft -= 1;

    const turfLabel = def ? `${def.emoji} ${def.name}` : turfId;
    if (entry.turnsLeft <= 0) {
      delete turfs[turfId];
      emitLog(
        logFn,
        gameState,
        `${turfLabel}: +${income} € Revier-Einnahmen kassiert (Kontrolle abgelaufen).`
      );
    } else {
      emitLog(
        logFn,
        gameState,
        `${turfLabel}: +${income} € Revier-Einnahmen kassiert (noch ${entry.turnsLeft} Rd.).`
      );
    }
  }

  return { totalIncome, turfsHeld };
}

export function checkTurfToll(gameState, buildingId, visitor, logFn) {
  if (!gameState || !visitor || !buildingId) return null;
  const turfs = ensureTurfs(gameState);
  const entry = turfs[buildingId];
  if (!entry || (entry.turnsLeft || 0) <= 0 || entry.ownerId === visitor.id) {
    return null;
  }

  const def = TURF_DEFS[buildingId];
  const toll = Math.round(entry.toll ?? def?.toll ?? 0);
  if (toll <= 0) return null;

  let paid = 0;
  const payRes = payUnderworld(visitor, toll);
  if (payRes.ok) {
    paid = toll;
  } else {
    const availHot = Math.max(0, Math.round(visitor.hotMoney || 0));
    const availClean = Math.max(0, Math.round(visitor.cleanMoney || 0));
    visitor.hotMoney = 0;
    visitor.cleanMoney = 0;
    paid = availHot + availClean;
  }

  const owner = Array.isArray(gameState.players)
    ? gameState.players.find((p) => p && p.id === entry.ownerId)
    : null;
  if (owner && paid > 0) {
    owner.hotMoney = Math.round((owner.hotMoney || 0) + paid);
  }

  const ownerName = entry.ownerName || owner?.nickname || owner?.name || 'Rivale';
  const turfName = def?.name || buildingId;
  emitLog(
    logFn,
    gameState,
    `🏴 Wegzoll im ${turfName}: ${visitor.nickname || visitor.name} zahlt ${paid} € an ${ownerName}!`
  );

  return {
    paid,
    toll,
    ownerName,
    turfName,
  };
}

export function hasCompletedFinaleOrRing(player) {
  if (!player) return false;
  const quests = Array.isArray(player.completedSpecialQuests)
    ? player.completedSpecialQuests
    : [];
  return (
    quests.includes('papa_helmut_endboss') ||
    quests.includes('werner_endboss_finale') ||
    Boolean(player.deliveredVerlobungsring)
  );
}

export function checkWinCondition(gameState, player) {
  const lovePoints = Math.round(player?.lovePoints || 0);
  const targetScore = Math.round(
    gameState?.targetScore ?? ECONOMY_PRESETS.standard.targetScore
  );
  if (lovePoints < targetScore) {
    return { won: false, needsFinale: false, targetScore, lovePoints };
  }
  if (gameState?.requireFinale && !hasCompletedFinaleOrRing(player)) {
    return { won: false, needsFinale: true, targetScore, lovePoints };
  }
  return { won: true, needsFinale: false, targetScore, lovePoints };
}
