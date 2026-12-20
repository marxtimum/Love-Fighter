// Project Love Fighter v1.2 – Balcony Rooftop Doodle Jump (Bleriotstraße)

const CW = 460;
const CH = 540;
const GOAL_ALTITUDE = 1500;

export function launchDoodleJumpRooftop(container, options, deps, onFinish) {
  const { showBriefing, sound } = deps;
  let destroyed = false;
  let innerCleanup = null;

  showBriefing(
    container,
    {
      title: '🪜 BALKON-SPRUNG-SPRINT (Bleriotstraße)',
      subtitle: 'Im Doodle-Jump-Stil hoch auf die Rooftop-Date-Lounge!',
      icon: '🪜',
      goal: `Hüpfe an der Münchner Fassade von Balkon zu Markise bis auf <strong>${GOAL_ALTITUDE} m Höhe</strong> zur Rooftop-Lounge! Sammle schwebende <strong>🌹 Rosen</strong> und weiche neugierigen Tauben aus (oder verscheuche sie mit einer Rose)!`,
      controls: [
        '<strong>A / D</strong> oder <strong>◀ / ▶</strong>: Links / rechts steuern (inkl. Rand-Wrap!)',
        '<strong>Maus bewegen:</strong> Optional einfach mit der Maus lenken',
        '<strong>LEERTASTE / Klick:</strong> Rose nach oben werfen (verscheucht Tauben!)',
        '<strong>ESC:</strong> Abbrechen',
      ],
      risk: 'Grüne Balkone sind fest, blaue bewegen sich, braune brechen sofort weg, rote Markisen geben Mega-Sprungfeder-Boost!',
      accentColor: '#f472b6',
    },
    () => {
      if (!destroyed) innerCleanup = startGame();
    }
  );

  function startGame() {
    let finished = false;
    let rafId = 0;
    let lastT = performance.now();
    let keys = new Set();
    let mouseTargetX = null;

    const player = { x: CW / 2, y: CH - 90, vx: 0, vy: -580, facing: 1, label: options?.playerId === 'mausi' ? 'Mausi' : 'Tobi' };
    let cameraY = 0;
    let maxHeight = 0;
    let roses = 0;
    let platforms = [];
    let collectibles = [];
    let pigeons = [];
    let shots = [];

    // Seed initial safe floor & upward platforms
    platforms.push({ x: CW / 2 - 48, y: CH - 40, w: 96, type: 'solid', broken: false, vx: 0 });
    for (let y = CH - 110; y > -2600; y -= 68) {
      const r = Math.random();
      const type = r < 0.14 ? 'spring' : r < 0.34 ? 'moving' : r < 0.48 ? 'fragile' : 'solid';
      const w = 78;
      const x = 18 + Math.random() * (CW - w - 36);
      platforms.push({ x, y, w, type, broken: false, vx: type === 'moving' ? (Math.random() < 0.5 ? 1 : -1) * (55 + Math.random() * 55) : 0 });
      if (Math.random() < 0.25 && y < CH - 200) {
        collectibles.push({ x: x + w / 2, y: y - 28, taken: false });
      }
      if (Math.random() < 0.08 && y < CH - 420) {
        pigeons.push({ x: 40 + Math.random() * (CW - 80), y: y - 24, vx: (Math.random() < 0.5 ? 1 : -1) * 70, alive: true });
      }
    }

    container.innerHTML = `
      <div class="modal-header" style="padding:8px 14px;">
        <div style="display:flex; align-items:center; gap:10px;">
          <span style="font-size:24px;">🪜</span>
          <div>
            <h2 style="font-size:20px; color:#f472b6; margin:0;">BALKON-SPRUNG-SPRINT</h2>
            <span style="font-size:12px; color:var(--text-secondary);" id="dj-hud">Höhe: 0 / ${GOAL_ALTITUDE} m · 🌹 0</span>
          </div>
        </div>
        <span class="action-tag" id="dj-goal-tag">ZIEL: ${GOAL_ALTITUDE} m</span>
      </div>
      <div class="modal-body" style="padding:10px; align-items:center; gap:6px;">
        <canvas id="dj-canvas" class="minigame-canvas" width="${CW}" height="${CH}" style="aspect-ratio:${CW} / ${CH}; max-height:60vh;"></canvas>
        <div style="font-size:12px; color:var(--text-secondary);">A / D oder ◀ / ▶ (bzw. Maus) · LEERTASTE / Klick: Rose werfen!</div>
      </div>
    `;

    const canvas = container.querySelector('#dj-canvas');
    const ctx = canvas.getContext('2d');
    const elHud = container.querySelector('#dj-hud');

    function finish(won, msg) {
      if (finished) return;
      finished = true;
      won ? sound?.loveFanfare?.() : sound?.bump?.();
      setTimeout(() => {
        if (!destroyed) {
          cleanup();
          onFinish({ won, altitude: maxHeight, roses, summary: msg });
        }
      }, 950);
    }

    function shootRose() {
      if (finished) return;
      shots.push({ x: player.x, y: player.y - 18, vy: -640, alive: true });
      sound?.tone?.(680, 0.05, 'sine', 0.06);
    }

    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      keys.add(k);
      if (k === ' ') shootRose();
    };
    const onKeyUp = (e) => keys.delete(e.key.toLowerCase());
    const onPointerMove = (e) => {
      const r = canvas.getBoundingClientRect();
      mouseTargetX = ((e.clientX - r.left) / r.width) * CW;
    };
    const onPointerDown = () => shootRose();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);

    function loop(now) {
      if (destroyed) return;
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      if (!finished) {
        const moveDir = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
        if (moveDir !== 0) {
          player.vx = moveDir * 320;
          player.facing = moveDir;
          mouseTargetX = null;
        } else if (mouseTargetX !== null) {
          const diff = mouseTargetX - player.x;
          player.vx = Math.max(-320, Math.min(320, diff * 6));
          if (Math.abs(diff) > 6) player.facing = Math.sign(diff);
        } else {
          player.vx *= Math.pow(0.04, dt);
        }

        const prevY = player.y;
        player.x += player.vx * dt;
        // Horizontal screen wrap
        if (player.x < -16) player.x = CW + 16;
        if (player.x > CW + 16) player.x = -16;

        player.vy += 1080 * dt;
        player.y += player.vy * dt;

        // Moving platforms
        for (const pl of platforms) {
          if (pl.type === 'moving') {
            pl.x += pl.vx * dt;
            if (pl.x < 10 || pl.x + pl.w > CW - 10) pl.vx *= -1;
          }
        }

        // Landing check (only when falling)
        if (player.vy > 0) {
          for (const pl of platforms) {
            if (pl.broken) continue;
            if (player.x > pl.x - 12 && player.x < pl.x + pl.w + 12 && prevY + 18 <= pl.y + 8 && player.y + 18 >= pl.y - 4) {
              if (pl.type === 'fragile') {
                pl.broken = true;
                player.vy = -510;
                sound?.tone?.(210, 0.06, 'sawtooth', 0.05);
              } else if (pl.type === 'spring') {
                player.vy = -900;
                sound?.shinySparkle?.();
              } else {
                player.vy = -610;
                sound?.tone?.(420, 0.05, 'triangle', 0.06);
              }
              break;
            }
          }
        }

        // Collectibles
        for (const col of collectibles) {
          if (!col.taken && Math.hypot(player.x - col.x, player.y - col.y) < 30) {
            col.taken = true;
            roses++;
            sound?.cashRegister?.();
          }
        }

        // Shots
        for (const s of shots) {
          s.y += s.vy * dt;
          for (const pig of pigeons) {
            if (pig.alive && Math.hypot(s.x - pig.x, s.y - pig.y) < 28) {
              pig.alive = false;
              s.alive = false;
              roses++;
              sound?.tone?.(580, 0.07, 'square', 0.06);
            }
          }
        }
        shots = shots.filter((s) => s.alive && s.y > cameraY - 40);

        // Pigeons
        for (const pig of pigeons) {
          if (!pig.alive) continue;
          pig.x += pig.vx * dt;
          if (pig.x < 24 || pig.x > CW - 24) pig.vx *= -1;
          if (Math.hypot(player.x - pig.x, player.y - pig.y) < 22 && player.vy < 0) {
            player.vy = 260;
            sound?.bump?.();
          }
        }

        // Scroll camera upward
        if (player.y < cameraY + CH * 0.42) {
          cameraY = player.y - CH * 0.42;
        }
        maxHeight = Math.max(maxHeight, Math.round((CH - 90 - player.y) * 0.72));
        elHud.textContent = `Höhe: ${Math.min(GOAL_ALTITUDE, maxHeight)} / ${GOAL_ALTITUDE} m · 🌹 ${roses}`;

        if (maxHeight >= GOAL_ALTITUDE) {
          finish(true, `Rooftop Bleriotstraße erreicht (${GOAL_ALTITUDE} m, ${roses} 🌹)!`);
        } else if (player.y - cameraY > CH + 60) {
          finish(false, `Bei ${maxHeight} m abgestürzt – knapp an der Dachterrasse vorbei!`);
        }
      }

      // ===== RENDER =====
      // Evening sky over Munich
      const tProg = Math.min(1, maxHeight / GOAL_ALTITUDE);
      const sky = ctx.createLinearGradient(0, 0, 0, CH);
      sky.addColorStop(0, tProg > 0.65 ? '#312e81' : '#0284c7');
      sky.addColorStop(1, tProg > 0.65 ? '#be185d' : '#fef3c7');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, CW, CH);

      // Subtle brick wall margins
      ctx.fillStyle = 'rgba(120,53,15,0.28)';
      ctx.fillRect(0, 0, 12, CH);
      ctx.fillRect(CW - 12, 0, 12, CH);

      ctx.save();
      ctx.translate(0, -cameraY);

      // Goal finish banner
      const goalY = CH - 90 - GOAL_ALTITUDE / 0.72;
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(0, goalY - 18, CW, 24);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 14px Bangers, Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🍸 ROOFTOP-LOUNGE BLERIOTSTRASSE! 🍸', CW / 2, goalY);

      // Platforms (balconies / awnings)
      for (const pl of platforms) {
        if (pl.broken) continue;
        if (pl.y < cameraY - 40 || pl.y > cameraY + CH + 40) continue;
        ctx.fillStyle = pl.type === 'spring' ? '#ef4444' : pl.type === 'moving' ? '#0ea5e9' : pl.type === 'fragile' ? '#b45309' : '#22c55e';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(pl.x, pl.y, pl.w, 14, 5);
        ctx.fill();
        ctx.stroke();
        if (pl.type === 'spring') {
          ctx.fillStyle = '#fde047';
          ctx.fillRect(pl.x + pl.w / 2 - 12, pl.y - 6, 24, 6);
        }
      }

      // Roses
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      for (const col of collectibles) {
        if (!col.taken && col.y > cameraY - 30 && col.y < cameraY + CH + 30) {
          ctx.fillText('🌹', col.x, col.y);
        }
      }

      // Pigeons
      for (const pig of pigeons) {
        if (pig.alive && pig.y > cameraY - 30 && pig.y < cameraY + CH + 30) {
          ctx.fillText('🐦', pig.x, pig.y);
        }
      }

      // Shots
      for (const s of shots) ctx.fillText('🌹', s.x, s.y);

      // Player
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.scale(player.facing, 1);
      ctx.fillStyle = options?.playerId === 'mausi' ? '#ec4899' : '#f59e0b';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.roundRect(-12, -14, 24, 28, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f5cba7';
      ctx.beginPath();
      ctx.arc(0, -18, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(3, -20, 3, 3);
      ctx.restore();

      ctx.restore();

      if (finished) {
        const won = maxHeight >= GOAL_ALTITUDE;
        ctx.fillStyle = 'rgba(15,23,42,0.9)';
        ctx.fillRect(40, CH / 2 - 55, CW - 80, 110);
        ctx.strokeStyle = won ? '#4ade80' : '#f472b6';
        ctx.lineWidth = 4;
        ctx.strokeRect(40, CH / 2 - 55, CW - 80, 110);
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 28px Bangers, Impact, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(won ? '🥂 ROOFTOP ERREICHT!' : '😅 FAST GESCHAFFT!', CW / 2, CH / 2 - 6);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 14px "Space Grotesk", sans-serif';
        ctx.fillText(`Höhe: ${maxHeight} m · 🌹 ${roses} Rosen`, CW / 2, CH / 2 + 26);
      }

      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
    };
  }

  return () => {
    destroyed = true;
    innerCleanup?.();
  };
}
