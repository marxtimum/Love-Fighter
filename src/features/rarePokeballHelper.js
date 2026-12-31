// Project Love Fighter v4.0 — Shared Rare Hidden Pokéball Easter-Egg Helper
// Allows minigames across Munich, Hunding & Barranco to hide a rare collectible
// Pokéball or Superball (with deterministic test override for Playwright verification).

import { ensurePokemonState } from '../core/pokemonSystem.js';

const INK = '#090d16';

export function shouldSpawnRarePokeball(baseChance = 0.16) {
  if (typeof window !== 'undefined') {
    if (window.__PLF_FORCE_RARE_POKEBALL__ === true) return true;
    if (window.__PLF_FORCE_RARE_POKEBALL__ === false) return false;
  }
  return Math.random() < baseChance;
}

export function pickRarePokeballKind(superChance = 0.28) {
  if (typeof window !== 'undefined' && typeof window.__PLF_FORCE_RARE_POKEBALL_KIND__ === 'string') {
    return window.__PLF_FORCE_RARE_POKEBALL_KIND__;
  }
  return Math.random() < superChance ? 'superball' : 'pokeball';
}

export function getRarePokeballLabel(kind = 'pokeball') {
  if (kind === 'hyperball') return '🟡 Hyperball';
  if (kind === 'superball') return '🔵 Superball';
  return '🔴 Pokéball';
}

export function awardRarePokeballToPlayer(player, kind = 'pokeball', sound = null, logFn = null) {
  if (!player || !kind) return null;
  ensurePokemonState(player);
  const safeKind = ['pokeball', 'superball', 'hyperball'].includes(kind) ? kind : 'pokeball';
  if (!player.pokeballs || typeof player.pokeballs !== 'object') {
    player.pokeballs = { pokeball: 0, superball: 0, hyperball: 0 };
  }
  player.pokeballs[safeKind] = (player.pokeballs[safeKind] || 0) + 1;
  try {
    sound?.shinySparkle?.();
  } catch {
    // Ignore audio lock
  }
  const label = getRarePokeballLabel(safeKind);
  if (typeof logFn === 'function') {
    logFn(`✨ Seltener Fund im Minispiel: ${player.name || 'Spieler'} entdeckt +1 ${label}!`);
  }
  return {
    kind: safeKind,
    label,
    totalNow: player.pokeballs[safeKind],
  };
}

/**
 * Crisp Neo-Retro Pop-Art vector renderer for a hidden Pokéball / Superball pickup.
 */
export function drawPopArtPokeballPickup(ctx, x, y, radius = 14, kind = 'pokeball', animTime = 0) {
  if (!ctx) return;
  const bob = Math.sin(animTime * 4.5 + x * 0.03) * 2.6;
  const pulse = 1 + Math.sin(animTime * 6.2) * 0.06;
  const topColor = kind === 'superball' ? '#2563eb' : kind === 'hyperball' ? '#1e293b' : '#ef4444';

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(pulse, pulse);

  // Golden sparkle halo
  ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.48, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([3.5, 3.5]);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.32, animTime * 1.5, animTime * 1.5 + Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Drop shadow
  ctx.fillStyle = 'rgba(9, 13, 22, 0.35)';
  ctx.beginPath();
  ctx.arc(1.8, 2.4, radius, 0, Math.PI * 2);
  ctx.fill();

  // Lower white hemisphere
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  // Upper colored hemisphere
  ctx.save();
  ctx.beginPath();
  ctx.rect(-radius - 2, -radius - 2, radius * 2 + 4, radius + 2);
  ctx.clip();
  ctx.fillStyle = topColor;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  if (kind === 'superball') {
    // Classic red accent stripes on Superball dome
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.ellipse(-radius * 0.45, -radius * 0.42, radius * 0.26, radius * 0.14, -0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(radius * 0.45, -radius * 0.42, radius * 0.26, radius * 0.14, 0.55, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'hyperball') {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(2, radius * 0.2);
    ctx.beginPath();
    ctx.arc(0, -radius * 0.15, radius * 0.62, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  ctx.restore();

  // Outer comic outline
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(2.2, radius * 0.18);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Equator band
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(2.4, radius * 0.2);
  ctx.beginPath();
  ctx.moveTo(-radius * 0.96, 0);
  ctx.lineTo(radius * 0.96, 0);
  ctx.stroke();

  // Center clasp button
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.8, radius * 0.15);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.16, 0, Math.PI * 2);
  ctx.fill();

  // Comic gloss highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.ellipse(-radius * 0.36, -radius * 0.44, radius * 0.22, radius * 0.12, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
