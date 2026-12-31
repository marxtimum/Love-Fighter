// Project Love Fighter v1.1 – Top-Down Canvas Weapon Sprites (all 24 weapons) & Gang Profile Styling

export function drawTopDownWeapon(ctx, handX, handY, weaponId, nowMs = 0) {
  if (!weaponId || weaponId === 'faust') return;
  ctx.save();
  ctx.translate(handX, handY);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const ink = '#090d16';

  switch (weaponId) {
    case 'schlagring':
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(3, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      for (const dy of [-2.4, 0, 2.4]) {
        ctx.beginPath();
        ctx.arc(6.5, dy, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;

    case 'handtasche':
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(1, -5.5, 11, 11, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(5, -2, 3, 4);
      break;

    case 'nudelholz':
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(0, -1.6, 5, 3.2);
      ctx.fillStyle = '#fde68a';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(4, -3.5, 13, 7, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(17, -1.6, 4, 3.2);
      break;

    case 'gehstock':
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(20, 0);
      ctx.stroke();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(20, 0);
      ctx.stroke();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(20, 2.5, 2.8, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      break;

    case 'klappstuhl':
      ctx.fillStyle = '#64748b';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(2, -7.5, 11, 15, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(4, -5.5, 7, 4);
      ctx.fillRect(4, 1.5, 7, 4);
      break;

    case 'holzhammer':
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(14, 0);
      ctx.stroke();
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(14, 0);
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(11, -7.5, 9, 15, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(11, -7.5, 9, 3);
      ctx.fillRect(11, 4.5, 9, 3);
      break;

    case 'paintball':
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.fillRect(0, -2.5, 13, 5);
      ctx.strokeRect(0, -2.5, 13, 5);
      ctx.fillStyle = '#a3e635';
      ctx.beginPath();
      ctx.arc(5, -3.5, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;

    case 'taser': {
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(0, -3.5, 12, 7, 1.8);
      ctx.fill();
      ctx.stroke();
      const spark = Math.floor(nowMs / 90) % 2 === 0;
      ctx.strokeStyle = spark ? '#fef08a' : '#38bdf8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(12, -2);
      ctx.lineTo(16, 0);
      ctx.lineTo(12, 2);
      ctx.stroke();
      break;
    }

    case 'verbogene_schrotflinte':
      ctx.strokeStyle = ink;
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.moveTo(-2, 0);
      ctx.quadraticCurveTo(10, -1, 18, 6.5);
      ctx.stroke();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-2, 0);
      ctx.quadraticCurveTo(10, -1, 18, 6.5);
      ctx.stroke();
      break;

    case 'pistole':
    case 'schalldaempfer_pistol':
      ctx.fillStyle = weaponId === 'schalldaempfer_pistol' ? '#1e293b' : '#475569';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.fillRect(0, -2.2, weaponId === 'schalldaempfer_pistol' ? 19 : 13, 4.4);
      ctx.strokeRect(0, -2.2, weaponId === 'schalldaempfer_pistol' ? 19 : 13, 4.4);
      if (weaponId === 'schalldaempfer_pistol') {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(18, -1.2, 2, 2.4);
      }
      break;

    case 'dual_pistols':
      for (const dy of [-8, 0]) {
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.5;
        ctx.fillRect(0, dy - 2, 13, 4);
        ctx.strokeRect(0, dy - 2, 13, 4);
      }
      break;

    case 'katana':
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      ctx.fillRect(2, -4.5, 3, 9);
      ctx.strokeRect(2, -4.5, 3, 9);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(5, -2.1);
      ctx.lineTo(27, -1);
      ctx.lineTo(24, 2);
      ctx.lineTo(5, 2.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;

    case 'uzi':
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.fillRect(0, -3.2, 14, 6.4);
      ctx.strokeRect(0, -3.2, 14, 6.4);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(14, -1.5, 5, 3);
      ctx.fillStyle = '#475569';
      ctx.fillRect(4, 2.5, 4, 4);
      break;

    case 'pump_schrotflinte':
    case 'jagd_schrotflinte':
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.fillRect(-3, -2.6, 8, 5.2);
      ctx.strokeRect(-3, -2.6, 8, 5.2);
      ctx.fillStyle = '#334155';
      ctx.fillRect(5, weaponId === 'jagd_schrotflinte' ? -3.4 : -2.2, 16, weaponId === 'jagd_schrotflinte' ? 6.8 : 4.4);
      ctx.strokeRect(5, weaponId === 'jagd_schrotflinte' ? -3.4 : -2.2, 16, weaponId === 'jagd_schrotflinte' ? 6.8 : 4.4);
      if (weaponId === 'jagd_schrotflinte') {
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(21, 0);
        ctx.stroke();
      }
      break;

    case 'tommy_gun':
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.fillRect(-4, -2.4, 9, 4.8);
      ctx.fillStyle = '#334155';
      ctx.fillRect(4, -2.6, 17, 5.2);
      ctx.strokeRect(4, -2.6, 17, 5.2);
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(11, 3.8, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;

    case 'sturmgewehr':
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.fillRect(-3, -2.8, 24, 5.6);
      ctx.strokeRect(-3, -2.8, 24, 5.6);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(5, -1.6, 7, 3.2);
      ctx.fillStyle = '#475569';
      ctx.fillRect(10, 2.5, 4, 4);
      break;

    case 'gewehr':
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.fillRect(-4, -2.2, 29, 4.4);
      ctx.strokeRect(-4, -2.2, 29, 4.4);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(4, -4.6, 10, 2.6);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(13, -4, 1.5, 1.5);
      break;

    case 'flammenwerfer': {
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-2, -4.5, 10, 9, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#475569';
      ctx.fillRect(8, -2.2, 13, 4.4);
      ctx.strokeRect(8, -2.2, 13, 4.4);
      const flick = 3 + Math.sin(nowMs / 55) * 1.6;
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(23, 0, flick, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(22.5, 0, flick * 0.52, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'minigun': {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.8;
      ctx.fillRect(-2, -5.5, 12, 11);
      ctx.strokeRect(-2, -5.5, 12, 11);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(0, 4.5, 7, 5);
      const phase = Math.floor(nowMs / 45) % 2;
      ctx.fillStyle = '#94a3b8';
      for (let i = -1; i <= 1; i++) {
        ctx.fillRect(10, i * 3 + (phase ? -0.6 : 0.6) - 1.2, 16, 2.4);
        ctx.strokeRect(10, i * 3 + (phase ? -0.6 : 0.6) - 1.2, 16, 2.4);
      }
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(20, -4.8, 3, 9.6);
      break;
    }

    case 'railgun': {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.fillRect(-2, -4.5, 12, 9);
      ctx.strokeRect(-2, -4.5, 12, 9);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(10, -4.6, 17, 2.6);
      ctx.fillRect(10, 2, 17, 2.6);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(10, -1.8, 18, 3.6);
      const pulse = 0.65 + 0.35 * Math.sin(nowMs / 80);
      ctx.fillStyle = `rgba(255,255,255,${pulse})`;
      ctx.fillRect(10, -0.8, 18, 1.6);
      break;
    }

    case 'rpg':
      ctx.fillStyle = '#4d7c0f';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.8;
      ctx.fillRect(-7, -3.5, 29, 7);
      ctx.strokeRect(-7, -3.5, 29, 7);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(21, -5);
      ctx.lineTo(29, 0);
      ctx.lineTo(21, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;

    default:
      ctx.fillStyle = '#64748b';
      ctx.fillRect(0, -2, 12, 4);
      break;
  }

  ctx.restore();
}

export function drawGangAccessory(ctx, accessory, nowMs = 0) {
  if (!accessory) return;
  const ink = '#090d16';
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;

  switch (accessory) {
    case 'harley_pigtails':
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(-4, -9.5, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(-4, 9.5, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'cena_cap':
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(4, -5.5, 6, 11);
      break;
    case 'wick_suit':
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.arc(-1, 0, 7.8, Math.PI * 0.4, Math.PI * 1.6);
      ctx.fill();
      break;
    case 'terminator_eye': {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(3.2, -5.5, 3, 11);
      const glow = 0.65 + 0.35 * Math.sin(nowMs / 160);
      ctx.fillStyle = `rgba(239,68,68,${glow})`;
      ctx.beginPath();
      ctx.arc(5.6, 2.2, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'beatrix_stripe':
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-5, -10.2, 10, 2.2);
      ctx.fillRect(-5, 8, 10, 2.2);
      break;
    case 'lara_braid':
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(-15, 2.5);
      ctx.stroke();
      break;
    case 'cowboy_hat':
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.ellipse(0, 0, 10.5, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'mohawk':
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-5, -2.4, 12, 4.8);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(5.5, -5, 1.6, 0, Math.PI * 2);
      ctx.arc(5.5, 5, 1.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'red_headband':
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-6, -7.2, 12, 14.4);
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-6, -1);
      ctx.lineTo(-13, -4);
      ctx.moveTo(-6, 2);
      ctx.lineTo(-12, 5);
      ctx.stroke();
      break;
    case 'full_beard':
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.arc(3.5, 0, 5.2, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.fill();
      break;
    case 'wednesday_braids':
      ctx.fillStyle = '#020617';
      ctx.fillRect(-8, -9.5, 10, 3.2);
      ctx.fillRect(-8, 6.3, 10, 3.2);
      break;
    case 'heisenberg_hat':
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(0, 0, 9.6, 8.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-3.5, -2, 7, 4);
      break;
    case 'wade_mask':
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(0, 0, 7.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(2.5, -5.2, 3.2, 3.5);
      ctx.fillRect(2.5, 1.7, 3.2, 3.5);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(3.2, -4.1, 1.8, 1.4);
      ctx.fillRect(3.2, 2.7, 1.8, 1.4);
      break;
    case 'war_paint':
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(1.5, -6, 4.5, 12);
      break;
    case 'headphones':
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 8.2, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      break;
    case 'shades':
    case 'sunglasses_pink':
      ctx.fillStyle = accessory === 'sunglasses_pink' ? '#f472b6' : '#0f172a';
      ctx.fillRect(3.5, -5.2, 2.8, 10.4);
      break;
    case 'bandana':
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-7, -7, 10, 14);
      break;
    case 'mage_hat':
      // Blue-pink sorceress pointed hat with golden gem
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(0, 0, 9.8, 8.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ec4899';
      ctx.beginPath();
      ctx.moveTo(4, -5.2);
      ctx.lineTo(-9.5, 0);
      ctx.lineTo(4, 5.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(4.8, 0, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'millennium_puzzle':
      // Tri-color spiky hair crown + golden pyramid pendant forward
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(3, -8.5);
      ctx.lineTo(8.5, -5.5);
      ctx.lineTo(4.5, -2.2);
      ctx.moveTo(3, 8.5);
      ctx.lineTo(8.5, 5.5);
      ctx.lineTo(4.5, 2.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(8.6, 0);
      ctx.lineTo(5.6, -2.4);
      ctx.lineTo(5.6, 2.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'raygun_goggles':
      // Red suspender straps + glowing cyan sci-fi raygun emitter
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-3.5, -6.5, 7, 2.1);
      ctx.fillRect(-3.5, 4.4, 7, 2.1);
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(8.5, 4.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    case 'round_glasses':
      // Iconic round spectacles forward
      ctx.fillStyle = 'rgba(224,242,254,0.85)';
      ctx.beginPath();
      ctx.arc(5.2, -2.8, 2.2, 0, Math.PI * 2);
      ctx.arc(5.2, 2.8, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    default:
      break;
  }

  ctx.restore();
}
