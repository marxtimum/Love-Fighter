// Project Love Fighter v1.6 – Progressive Tip System & Hidden Solution Masking for Word/Riddle Games

export function maskWordWithTips(answer = '', tipLevel = 0) {
  const clean = String(answer || '').trim().toUpperCase();
  const chars = [...clean];
  const letterIndices = [];
  chars.forEach((ch, idx) => {
    if (ch !== ' ' && ch !== '-') letterIndices.push(idx);
  });

  const revealed = new Set();
  const lvl = Math.max(0, Math.floor(tipLevel || 0));
  if (lvl >= 1 && letterIndices.length > 0) {
    revealed.add(letterIndices[0]);
  }
  if (lvl >= 2 && letterIndices.length > 2) {
    // Reveal roughly 1/3 of letters evenly spaced
    const target = Math.max(2, Math.ceil(letterIndices.length / 3));
    const step = Math.max(1, (letterIndices.length - 1) / Math.max(1, target - 1));
    for (let i = 0; i < target; i++) {
      revealed.add(letterIndices[Math.min(letterIndices.length - 1, Math.round(i * step))]);
    }
  }
  if (lvl >= 3 && letterIndices.length > 2) {
    // Reveal roughly half of letters
    const target = Math.max(3, Math.ceil(letterIndices.length * 0.52));
    const step = Math.max(1, (letterIndices.length - 1) / Math.max(1, target - 1));
    for (let i = 0; i < target; i++) {
      revealed.add(letterIndices[Math.min(letterIndices.length - 1, Math.round(i * step))]);
    }
  }

  return chars
    .map((ch, idx) => {
      if (ch === ' ') return '  ';
      if (ch === '-') return '-';
      return revealed.has(idx) ? ch : '_';
    })
    .join(' ');
}

export function maskPhoneWordWithTips(answer = '', tipLevel = 0) {
  const clean = String(answer || '').trim().toUpperCase();
  const chars = [...clean];
  const lvl = Math.max(0, Math.floor(tipLevel || 0));
  const revealed = new Set();
  if (lvl >= 1 && chars.length > 0) {
    revealed.add(0);
    if (chars.length >= 4) revealed.add(chars.length - 1);
  }
  if (lvl >= 2 && chars.length > 1) {
    for (let i = 0; i < chars.length; i += 2) revealed.add(i);
  }
  return chars.map((ch, idx) => (ch === ' ' ? '  ' : revealed.has(idx) ? ch : '_')).join(' ');
}

export function getTipRewardFactor(tipLevel = 0, stepPenalty = 0.2, minFactor = 0.4) {
  const f = 1 - Math.max(0, tipLevel) * stepPenalty;
  return Math.max(minFactor, Number(f.toFixed(2)));
}
