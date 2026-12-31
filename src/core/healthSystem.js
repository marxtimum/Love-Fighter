// Project Love Fighter V2 – Health, Notaufnahme KO, Medikits, Trophies & Surrender

export const TROPHY_CATALOG = {
  police_handcuffs: {
    id: 'police_handcuffs',
    emoji: '🔒',
    name: 'Polizei-Handschellen',
    desc: 'In Sendling einlösbar für eine freche Spezial-Nacht mit Tobi/Anni (+420 ❤️ & 2 Rd. Schepperlinge)!',
  },
  police_kelle: {
    id: 'police_kelle',
    emoji: '🚔',
    name: 'Polizei-Kelle',
    desc: 'Winkt dich 1× gratis durch eine Polizeikontrolle!',
  },
  vip_discount: {
    id: 'vip_discount',
    emoji: '🎟️',
    name: 'VIP-Rabattpass (-40 %)',
    desc: '40 % Rabatt auf deinen nächsten Einkauf!',
  },
};

function emitLog(logFn, gameState, msg) {
  if (typeof logFn !== 'function' || !msg) return;
  if (logFn.length >= 2) logFn(gameState, msg);
  else logFn(msg);
}

export function ensurePlayerHealth(player) {
  if (!player) return player;
  if (!Number.isFinite(player.maxHp) || player.maxHp <= 0) {
    player.maxHp = 100;
  }
  if (!Number.isFinite(player.hp)) {
    player.hp = player.maxHp;
  } else {
    player.hp = Math.max(0, Math.min(player.maxHp, player.hp));
  }
  if (!Number.isFinite(player.medikits) || player.medikits < 0) {
    player.medikits = 1;
  }
  if (!Number.isFinite(player.nasensprayCount) || player.nasensprayCount < 0) {
    player.nasensprayCount = 0;
  }
  if (!Number.isFinite(player.hospitalTurns) || player.hospitalTurns < 0) {
    player.hospitalTurns = 0;
  }
  if (!Array.isArray(player.trophies)) {
    player.trophies = [];
  }
  if (typeof player.vipDiscountActive !== 'boolean') {
    player.vipDiscountActive = false;
  }
  if (!Number.isFinite(player.maxEnergy) || player.maxEnergy <= 0) {
    player.maxEnergy = 100;
  }
  if (!Number.isFinite(player.energy)) {
    player.energy = player.maxEnergy;
  } else {
    player.energy = Math.max(0, Math.min(player.maxEnergy, player.energy));
  }
  return player;
}

export function applyPlayerDamage(
  gameState,
  player,
  amount,
  reason = 'Gefecht',
  logFn = null,
  buddyPerks = null
) {
  if (!player) {
    return { newHp: 0, damageTaken: 0, knockedOut: false, koSummary: '', billAdded: false };
  }
  ensurePlayerHealth(player);

  let rawDmg = Math.max(0, Number(amount) || 0);
  const reduction = Number(buddyPerks?.relaxoKoReduction);
  if (Number.isFinite(reduction) && reduction > 0) {
    const factor = reduction < 1 ? 1 - reduction : Math.max(0.1, 1 - reduction / 100);
    rawDmg *= factor;
  }
  const damageTaken = Math.round(rawDmg);
  player.hp = Math.max(0, Math.round(player.hp - damageTaken));

  if (player.hp <= 0) {
    player.hp = player.maxHp || 100;
    player.hospitalTurns = Math.max(player.hospitalTurns || 0, 1);
    player.stepsLeft = 0;

    // Immediately move player coordinates to Pokécenter / Krankenhaus if gameState has buildings or window.__PLF_API__
    if (typeof window !== 'undefined' && typeof window.__PLF_ROUTE_PLAYER_TO_POKECENTER__ === 'function') {
      try {
        window.__PLF_ROUTE_PLAYER_TO_POKECENTER__(player, gameState);
      } catch {
        // Fallback handled at turn start
      }
    }

    const hotBefore = Math.max(0, Math.round(player.hotMoney || 0));
    const hotLost = Math.round(hotBefore * 0.5);
    player.hotMoney = Math.max(0, hotBefore - hotLost);

    const hospitalCost = 220;
    let billAdded = false;
    if ((player.cleanMoney || 0) >= hospitalCost) {
      player.cleanMoney = Math.round((player.cleanMoney || 0) - hospitalCost);
    } else {
      if (!Array.isArray(player.bills)) player.bills = [];
      player.bills.push({
        id: `hospital_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        title: '🏥 Notaufnahme Pokécenter / Krankenhaus',
        amount: hospitalCost,
        dueTurns: 3,
        category: 'hospital',
      });
      billAdded = true;
    }

    const billText = billAdded
      ? `${hospitalCost} € Rechnung offen`
      : `${hospitalCost} € bar bezahlt`;
    const koSummary = `🏥 Notaufnahme Pokécenter / Krankenhaus (${reason})! Komplettes Team auf 100 HP geheilt · 1 Rd. Erholungspause · −${hotLost} € heißes Geld · ${billText}.`;
    emitLog(logFn, gameState, koSummary);

    return {
      newHp: player.hp,
      damageTaken,
      knockedOut: true,
      routedToPokecenter: true,
      koSummary,
      billAdded,
    };
  }

  return {
    newHp: player.hp,
    damageTaken,
    knockedOut: false,
    koSummary: '',
    billAdded: false,
  };
}

export function healPlayer(player, amount) {
  if (!player) return 0;
  ensurePlayerHealth(player);
  const before = player.hp;
  const gain = Math.max(0, Math.round(Number(amount) || 0));
  player.hp = Math.min(player.maxHp, player.hp + gain);
  return Math.round(player.hp - before);
}

export function useMedikit(player) {
  if (!player) {
    return { ok: false, healed: 0, hp: 0, medikitsLeft: 0 };
  }
  ensurePlayerHealth(player);
  if (player.medikits <= 0 || player.hp >= player.maxHp) {
    return { ok: false, healed: 0, hp: player.hp, medikitsLeft: player.medikits };
  }
  player.medikits -= 1;
  const healed = healPlayer(player, 45);
  return {
    ok: true,
    healed,
    hp: player.hp,
    medikitsLeft: player.medikits,
  };
}

export function useNasenspray(player) {
  if (!player) {
    return { ok: false, healed: 0, hp: 0, left: 0 };
  }
  ensurePlayerHealth(player);
  if (player.nasensprayCount <= 0 || player.hp >= player.maxHp) {
    return { ok: false, healed: 0, hp: player.hp, left: player.nasensprayCount };
  }
  player.nasensprayCount -= 1;
  const healed = healPlayer(player, 40);
  return {
    ok: true,
    healed,
    hp: player.hp,
    left: player.nasensprayCount,
  };
}

export function addTrophy(player, trophyId) {
  if (!player) return null;
  ensurePlayerHealth(player);
  const meta = TROPHY_CATALOG[trophyId];
  if (!meta) return null;
  if (trophyId === 'vip_discount') {
    player.vipDiscountActive = true;
  }
  if (player.trophies.includes(trophyId)) return null;
  player.trophies.push(trophyId);
  return meta;
}

export function hasTrophy(player, trophyId) {
  if (!player || !Array.isArray(player.trophies)) return false;
  return player.trophies.includes(trophyId);
}

export function consumeTrophy(player, trophyId) {
  if (!player || !Array.isArray(player.trophies)) return false;
  const idx = player.trophies.indexOf(trophyId);
  if (idx === -1) return false;
  player.trophies.splice(idx, 1);
  if (trophyId === 'vip_discount' && !player.trophies.includes('vip_discount')) {
    player.vipDiscountActive = false;
  }
  return true;
}

export function rollCombatVictoryTrophy(faction, player, weaponsCatalog = {}) {
  const result = { trophy: null, seizedWeapon: null, summaryLine: '' };
  if (!player) return result;
  ensurePlayerHealth(player);
  if (!Array.isArray(player.weapons)) player.weapons = ['faust'];

  const f = String(faction || '').toLowerCase();

  if (f === 'police' || f === 'polizei') {
    const firstTime = !player._receivedFirstHandcuffs;
    if (firstTime || Math.random() < 0.55) {
      player._receivedFirstHandcuffs = true;
      const meta = addTrophy(player, 'police_handcuffs');
      if (meta) {
        result.trophy = meta;
        result.summaryLine = `Beute: ${meta.emoji} ${meta.name} erbeutet!`;
        return result;
      }
    }
    if (Math.random() < 0.35) {
      const meta = addTrophy(player, 'police_kelle');
      if (meta) {
        result.trophy = meta;
        result.summaryLine = `Beute: ${meta.emoji} ${meta.name} erbeutet!`;
        return result;
      }
    }
    if (!player.weapons.includes('taser')) {
      player.weapons.push('taser');
      result.seizedWeapon = weaponsCatalog?.taser || { id: 'taser', name: 'Elektro-Taser', emoji: '⚡' };
      result.summaryLine = `Waffe beschlagnahmt: ⚡ ${result.seizedWeapon.shortName || result.seizedWeapon.name || 'Elektro-Taser'}!`;
    }
    return result;
  }

  if (f === 'shop' || f === 'laden' || f === 'storefront') {
    player.vipDiscountActive = true;
    const meta = addTrophy(player, 'vip_discount') || TROPHY_CATALOG.vip_discount;
    result.trophy = meta;
    result.summaryLine = `Beute: ${meta.emoji} ${meta.name} aktiviert!`;
    return result;
  }

  const gangFactions = new Set([
    'gang',
    'gangs',
    'street_gang',
    'oma',
    'bloods_gang',
    'afd_gang',
    'nazi_gang',
    'trump_gang',
  ]);
  const isGangLike = gangFactions.has(f) || f.includes('gang') || f.includes('oma');
  if (isGangLike && Math.random() < 0.45) {
    const entries = Object.entries(weaponsCatalog || {}).filter(([id, def]) => {
      if (!id || id === 'faust' || player.weapons.includes(id)) return false;
      const tier = def?.tier;
      return tier === 'street' || tier === 'pro' || !tier;
    });
    const fallbackEntries = entries.length > 0
      ? entries
      : Object.entries(weaponsCatalog || {}).filter(([id, def]) => {
          return id && id !== 'faust' && !player.weapons.includes(id) && def?.tier !== 'absurd';
        });
    if (fallbackEntries.length > 0) {
      const [pickedId, pickedDef] =
        fallbackEntries[Math.floor(Math.random() * fallbackEntries.length)];
      player.weapons.push(pickedId);
      result.seizedWeapon = { id: pickedId, ...(pickedDef || {}) };
      result.summaryLine = `Waffe abgenommen: ${pickedDef?.emoji || '🔫'} ${pickedDef?.shortName || pickedDef?.name || pickedId}!`;
    }
  }

  return result;
}

export function redeemHandcuffsNight(gameState, player, addLoveFn, logFn, outfitMult = 1) {
  if (!player || !consumeTrophy(player, 'police_handcuffs')) {
    return {
      ok: false,
      loveAwarded: 0,
      headline: '🔒 Keine Polizei-Handschellen vorhanden',
      text: 'Besiege erst eine Polizeistreife, um die Handschellen zu erbeuten!',
    };
  }

  const mult = Number.isFinite(outfitMult) && outfitMult > 0 ? outfitMult : 1;
  const loveAwarded = Math.round(420 * mult);
  if (typeof addLoveFn === 'function') {
    if (addLoveFn.length >= 2) addLoveFn(player, loveAwarded);
    else addLoveFn(loveAwarded);
  } else {
    player.lovePoints = Math.round((player.lovePoints || 0) + loveAwarded);
  }
  player.schepperlingeTurns = Math.max(player.schepperlingeTurns || 0, 2);

  const headline = `🔒🔥 Freche Spezial-Nacht mit Handschellen (+${loveAwarded} ❤️)!`;
  const text = `In Sendling wird es richtig wild: +${loveAwarded} ❤️ Liebe & 2 Runden Schepperlinge im Bauch!`;
  emitLog(logFn, gameState, `${headline} ${text}`);

  return { ok: true, loveAwarded, headline, text };
}

export function applySurrenderOutcome(gameState, player, faction, choice, logFn) {
  if (!player) {
    return { ok: false, choice, headline: 'Abbruch', text: '', lostSummary: '' };
  }
  ensurePlayerHealth(player);

  if (choice === 'abra_teleport') {
    const headline = '✨ Abra-Teleport! Spurlos entkommen!';
    const text = 'Du verschwindest in einer lila Blitzwolke – 0 Verlust, HP unversehrt!';
    emitLog(logFn, gameState, headline);
    return { ok: true, choice, headline, text, lostSummary: 'Nichts verloren' };
  }

  const f = String(faction || '').toLowerCase();
  if (f === 'police' || f === 'polizei') {
    player.jailTurns = Math.max(player.jailTurns || 0, 1);
    player.stepsLeft = 0;
    const hotLost = Math.max(0, Math.round(player.hotMoney || 0));
    let lostSummary = '';
    if (hotLost > 0) {
      player.hotMoney = 0;
      lostSummary = `1 Rd. Haft · ${hotLost} € heißes Geld beschlagnahmt`;
    } else {
      const bail = Math.min(250, Math.max(0, Math.round(player.cleanMoney || 0)));
      player.cleanMoney = Math.max(0, Math.round((player.cleanMoney || 0) - bail));
      lostSummary = `1 Rd. Haft · ${bail} € Kaution`;
    }
    const headline = '🚓 Freiwillig gestellt – HP gerettet!';
    const text = `Keine Prügelei, deine HP bleiben unversehrt. Folge: ${lostSummary}.`;
    emitLog(logFn, gameState, `${headline} (${lostSummary})`);
    return { ok: true, choice, headline, text, lostSummary };
  }

  let lostSummary = 'Nichts verloren';
  if (choice === 'cash25') {
    const hotAvail = Math.max(0, Math.round(player.hotMoney || 0));
    const cleanAvail = Math.max(0, Math.round(player.cleanMoney || 0));
    const loss = Math.round((hotAvail + cleanAvail) * 0.25);
    const hotSpent = Math.min(hotAvail, loss);
    const cleanSpent = loss - hotSpent;
    player.hotMoney = hotAvail - hotSpent;
    player.cleanMoney = Math.max(0, cleanAvail - cleanSpent);
    lostSummary = `${loss} € Tribut gezahlt`;
  } else if (choice === 'loot_item') {
    if (Array.isArray(player.inventory) && player.inventory.length > 0) {
      const popped = player.inventory.pop();
      const itemName = popped?.name || popped?.id || '1 Gegenstand';
      lostSummary = `Beute abgegeben: ${itemName}`;
    } else {
      lostSummary = 'Taschen waren leer';
    }
  } else if (choice === 'weapon') {
    const prevWeapon = player.equippedWeapon || 'faust';
    if (prevWeapon !== 'faust') {
      if (Array.isArray(player.weapons)) {
        const idx = player.weapons.indexOf(prevWeapon);
        if (idx !== -1) player.weapons.splice(idx, 1);
      }
      player.equippedWeapon = 'faust';
      lostSummary = `Waffe abgegeben (${prevWeapon})`;
    } else {
      player.equippedWeapon = 'faust';
      lostSummary = 'Nur die Faust dabei (nichts verloren)';
    }
  }

  const headline = '🤝 Tribut geleistet – HP unversehrt!';
  const text = `Du vermeidest den Kampf und ziehst weiter. (${lostSummary})`;
  emitLog(logFn, gameState, `${headline} (${lostSummary})`);
  return { ok: true, choice, headline, text, lostSummary };
}
