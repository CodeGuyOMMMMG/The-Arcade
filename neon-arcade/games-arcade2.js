/* NEON ARCADE — arcade & sports, volume 2 */
(function () {
  'use strict';
  const A = window.Arcade;

  /* ============================================================
     ASTEROIDS
     ============================================================ */
  A.register({
    id: 'asteroids',
    name: 'Asteroids',
    emoji: '☄️',
    cat: 'Action',
    blurb: 'Rotate, thrust, shoot rocks. Wrap around.',
    glow: '#a78bfa',
    fmtBest: v => v + ' pts',
    mount(root, api) {
      const W = 640, H = 480;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();
      const ship = { x: W / 2, y: H / 2, angle: -Math.PI / 2, vx: 0, vy: 0, inv: 0, cool: 0 };
      let bullets, rocks, particles, lives, score, wave, state, time, newBest;

      function wrap(o, m) {
        if (o.x < -m) o.x = W + m;
        if (o.x > W + m) o.x = -m;
        if (o.y < -m) o.y = H + m;
        if (o.y > H + m) o.y = -m;
      }

      function makeRock(x, y, size) {
        const r = size === 3 ? 46 : size === 2 ? 28 : 16;
        const shape = [];
        for (let i = 0; i < 10; i++) shape.push(A.rand(0.76, 1.16));
        return {
          x, y, r, size,
          vx: A.rand(-90, 90) || 25,
          vy: A.rand(-90, 90) || 25,
          rot: A.rand(0, Math.PI * 2),
          vr: A.rand(-2, 2),
          shape
        };
      }

      function spawnWave() {
        rocks = [];
        const n = 4 + wave;
        for (let i = 0; i < n; i++) {
          let x, y;
          if (Math.random() < 0.5) { x = Math.random() < 0.5 ? 20 : W - 20; y = A.rand(0, H); }
          else { x = A.rand(0, W); y = Math.random() < 0.5 ? 20 : H - 20; }
          rocks.push(makeRock(x, y, 3));
        }
      }

      function burst(x, y, color, n) {
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = A.rand(30, 230);
          particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: A.rand(0.25, 0.8), max: 0.8, color, size: A.rand(1.5, 4) });
        }
      }

      function hud() {
        api.hud('Score <b class="hud-score">' + score + '</b> · Wave <b>' + wave + '</b> · Lives <b class="hud-lives">' + '♥'.repeat(Math.max(0, lives)) + '</b>');
      }

      function reset() {
        ship.x = W / 2; ship.y = H / 2; ship.angle = -Math.PI / 2; ship.vx = 0; ship.vy = 0; ship.inv = 0; ship.cool = 0;
        bullets = [];
        particles = [];
        lives = 3;
        score = 0;
        wave = 1;
        state = 'ready';
        time = 0;
        newBest = false;
        spawnWave();
        hud();
      }

      function die() {
        lives--;
        burst(ship.x, ship.y, '#fb7185', 30);
        api.sfx('boom');
        if (lives <= 0) {
          state = 'over';
          api.sfx('lose');
          newBest = api.submit(score);
        } else {
          ship.x = W / 2; ship.y = H / 2; ship.vx = 0; ship.vy = 0; ship.inv = 2.4;
        }
        hud();
      }

      api.controls(keys, [
        { label: '↺', code: 'ArrowLeft', aria: 'Rotate left' },
        { label: '↻', code: 'ArrowRight', aria: 'Rotate right' },
        { label: '▲', code: 'ArrowUp', aria: 'Thrust' },
        { label: '🔥', code: 'Space', aria: 'Fire' }
      ]);
      api.pointer(view, {
        down: () => {
          if (state === 'ready') state = 'playing';
          else if (state === 'over') reset();
        }
      });

      reset();

      api.loop(dt => {
        time += dt;
        ship.inv = Math.max(0, ship.inv - dt);
        ship.cool = Math.max(0, ship.cool - dt);

        if (state === 'ready' && (keys.hit('Space') || keys.hit('Enter'))) state = 'playing';
        if (state === 'over' && (keys.hit('Space') || keys.hit('Enter'))) reset();

        if (state === 'playing') {
          if (keys.down('ArrowLeft') || keys.down('KeyA')) ship.angle -= 4.2 * dt;
          if (keys.down('ArrowRight') || keys.down('KeyD')) ship.angle += 4.2 * dt;
          if (keys.down('ArrowUp') || keys.down('KeyW')) {
            ship.vx += Math.cos(ship.angle) * 280 * dt;
            ship.vy += Math.sin(ship.angle) * 280 * dt;
          }
          const sp = Math.hypot(ship.vx, ship.vy);
          if (sp > 360) { ship.vx *= 360 / sp; ship.vy *= 360 / sp; }
          ship.vx *= Math.exp(-0.35 * dt);
          ship.vy *= Math.exp(-0.35 * dt);
          ship.x += ship.vx * dt;
          ship.y += ship.vy * dt;
          wrap(ship, 12);

          if (keys.down('Space') && ship.cool <= 0) {
            bullets.push({ x: ship.x + Math.cos(ship.angle) * 16, y: ship.y + Math.sin(ship.angle) * 16, vx: Math.cos(ship.angle) * 540 + ship.vx * 0.4, vy: Math.sin(ship.angle) * 540 + ship.vy * 0.4, life: 0.9 });
            ship.cool = 0.19;
            api.sfx('pop');
          }

          for (const b of bullets) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; wrap(b, 4); }
          bullets = bullets.filter(b => b.life > 0);

          for (const r of rocks) { r.x += r.vx * dt; r.y += r.vy * dt; r.rot += r.vr * dt; wrap(r, r.r); }

          for (let i = rocks.length - 1; i >= 0; i--) {
            const rk = rocks[i];
            let hit = false;
            for (let j = bullets.length - 1; j >= 0; j--) {
              const b = bullets[j];
              if (Math.hypot(b.x - rk.x, b.y - rk.y) < rk.r) {
                bullets.splice(j, 1);
                hit = true;
                break;
              }
            }
            if (hit) {
              score += rk.size === 3 ? 20 : rk.size === 2 ? 50 : 100;
              burst(rk.x, rk.y, '#c4b5fd', rk.size * 6);
              api.sfx(rk.size === 1 ? 'coin' : 'boom');
              rocks.splice(i, 1);
              if (rk.size > 1) {
                for (let k = 0; k < 2; k++) {
                  const nr = makeRock(rk.x, rk.y, rk.size - 1);
                  nr.vx += rk.vx * 0.6;
                  nr.vy += rk.vy * 0.6;
                  rocks.push(nr);
                }
              }
              hud();
            }
          }

          if (ship.inv <= 0) {
            for (const rk of rocks) {
              if (Math.hypot(ship.x - rk.x, ship.y - rk.y) < rk.r + 10) { die(); break; }
            }
          }

          if (state === 'playing' && !rocks.length) {
            wave++;
            score += 100;
            api.sfx('win');
            spawnWave();
            hud();
          }
        }

        for (const p of particles) {
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.vx *= 0.97; p.vy *= 0.97;
          p.life -= dt;
        }
        particles = particles.filter(p => p.life > 0);

        /* ---------- draw ---------- */
        const bg = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 460);
        bg.addColorStop(0, '#0d0b1e');
        bg.addColorStop(1, '#04030a');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (const r of rocks) {
          ctx.save();
          ctx.translate(r.x, r.y);
          ctx.rotate(r.rot);
          ctx.strokeStyle = '#a78bfa';
          ctx.lineWidth = 2;
          ctx.shadowColor = 'rgba(167,139,250,0.6)';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          for (let i = 0; i < r.shape.length; i++) {
            const a = (i / r.shape.length) * Math.PI * 2;
            const rr = r.r * r.shape[i];
            const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = 'rgba(76,56,130,0.28)';
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / p.max);
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
        ctx.globalAlpha = 1;

        for (const b of bullets) {
          ctx.save();
          ctx.shadowColor = '#e0f2fe';
          ctx.shadowBlur = 10;
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath(); ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }

        if (state !== 'over' && !(ship.inv > 0 && Math.floor(time * 12) % 2 === 0)) {
          ctx.save();
          ctx.translate(ship.x, ship.y);
          ctx.rotate(ship.angle);
          if (keys.down('ArrowUp') || keys.down('KeyW')) {
            const fl = 10 + Math.sin(time * 40) * 5;
            const fg = ctx.createLinearGradient(-8, 0, -16 - fl, 0);
            fg.addColorStop(0, '#fef08a');
            fg.addColorStop(1, 'rgba(251,146,60,0)');
            ctx.fillStyle = fg;
            ctx.beginPath(); ctx.moveTo(-8, -5); ctx.lineTo(-16 - fl, 0); ctx.lineTo(-8, 5); ctx.closePath(); ctx.fill();
          }
          ctx.shadowColor = 'rgba(34,211,238,0.8)';
          ctx.shadowBlur = 16;
          ctx.strokeStyle = '#67e8f9';
          ctx.lineWidth = 2.5;
          ctx.fillStyle = 'rgba(34,211,238,0.15)';
          ctx.beginPath();
          ctx.moveTo(16, 0);
          ctx.lineTo(-10, -10);
          ctx.lineTo(-5, 0);
          ctx.lineTo(-10, 10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(4,3,10,0.66)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#c4b5fd';
          ctx.font = '900 46px "Segoe UI", sans-serif';
          ctx.fillText('ASTEROIDS', W / 2, H / 2 - 44);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Rotate, thrust, shoot. Everything wraps.', W / 2, H / 2 - 4);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('← → rotate · ↑ thrust · Space fire', W / 2, H / 2 + 36);
          ctx.fillStyle = '#94a3b8';
          ctx.font = '600 13px "Segoe UI", sans-serif';
          ctx.fillText('Press Space to launch', W / 2, H / 2 + 70);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(4,3,10,0.72)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fb7185';
          ctx.font = '900 42px "Segoe UI", sans-serif';
          ctx.fillText('SHIP DOWN', W / 2, H / 2 - 30);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 26px "Segoe UI", sans-serif';
          ctx.fillText(score + ' pts · wave ' + wave, W / 2, H / 2 + 12);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 42);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Press Space to try again', W / 2, H / 2 + 78);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     SKY SHIELD (missile command)
     ============================================================ */
  A.register({
    id: 'sky-shield',
    name: 'Sky Shield',
    emoji: '🛡️',
    cat: 'Action',
    blurb: 'Click to intercept. Defend the last three cities.',
    glow: '#fb7185',
    fmtBest: v => v + ' pts',
    mount(root, api) {
      const W = 640, H = 420;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();
      const cities = [{ x: 120 }, { x: 320 }, { x: 520 }];
      const battery = { x: W / 2, y: H - 18 };
      let missiles, interceptors, booms, particles, score, wave, state, time, spawnT, toSpawn, newBest, cool;

      function reset() {
        for (const c of cities) c.alive = true;
        missiles = [];
        interceptors = [];
        booms = [];
        particles = [];
        score = 0;
        wave = 1;
        state = 'ready';
        time = 0;
        spawnT = 0.5;
        toSpawn = 10;
        newBest = false;
        cool = 0;
        hud();
      }

      function hud() {
        const alive = cities.filter(c => c.alive).length;
        api.hud('Score <b class="hud-score">' + score + '</b> · Wave <b>' + wave + '</b> · Cities <b class="hud-lives">' + '♥'.repeat(alive) + '</b>');
      }

      function spawnMissile() {
        const targets = cities.filter(c => c.alive);
        if (!targets.length) return;
        const tx = A.pick(targets).x + A.rand(-26, 26);
        const ty = H - 56;
        const x = A.clamp(tx + A.rand(-260, 260), 30, W - 30);
        missiles.push({ x, y: -8, tx, ty, speed: 52 + wave * 7, trail: [] });
      }

      function launch(p) {
        if (state !== 'playing' || cool > 0) return;
        cool = 0.1;
        const dx = p.x - battery.x, dy = p.y - battery.y;
        const d = Math.hypot(dx, dy) || 1;
        interceptors.push({ x: battery.x, y: battery.y, tx: p.x, ty: p.y, vx: dx / d * 720, vy: dy / d * 720 });
        api.sfx('whoosh');
      }

      api.pointer(view, {
        down: p => {
          if (state === 'ready') { state = 'playing'; return; }
          if (state === 'over') { reset(); return; }
          launch(p);
        }
      });

      reset();

      api.loop(dt => {
        time += dt;
        cool = Math.max(0, cool - dt);

        if (state === 'ready' && (keys.hit('Space') || keys.hit('Enter'))) state = 'playing';
        if (state === 'over' && (keys.hit('Space') || keys.hit('Enter'))) reset();

        if (state === 'playing') {
          spawnT -= dt;
          if (toSpawn > 0 && spawnT <= 0) {
            spawnMissile();
            toSpawn--;
            spawnT = Math.max(0.18, 0.62 - wave * 0.03);
          }

          for (const m of missiles) {
            const dx = m.tx - m.x, dy = m.ty - m.y;
            const d = Math.hypot(dx, dy) || 1;
            m.x += dx / d * m.speed * dt;
            m.y += dy / d * m.speed * dt;
            m.trail.unshift({ x: m.x, y: m.y });
            if (m.trail.length > 8) m.trail.pop();
          }
          for (let i = missiles.length - 1; i >= 0; i--) {
            const m = missiles[i];
            if (m.y >= m.ty - 2) {
              missiles.splice(i, 1);
              let hit = null;
              for (const c of cities) {
                if (c.alive && Math.abs(c.x - m.x) < 44) { hit = c; break; }
              }
              if (hit) {
                hit.alive = false;
                api.sfx('boom');
                for (let k = 0; k < 24; k++) {
                  const a = Math.random() * Math.PI * 2;
                  const sp = A.rand(20, 180);
                  particles.push({ x: hit.x, y: H - 44, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: A.rand(0.3, 0.9), max: 0.9, color: k % 2 ? '#fb7185' : '#fbbf24', size: A.rand(2, 5) });
                }
                hud();
                if (!cities.some(c => c.alive)) {
                  state = 'over';
                  api.sfx('lose');
                  newBest = api.submit(score);
                }
              }
            }
          }

          for (const it of interceptors) {
            const dx = it.tx - it.x, dy = it.ty - it.y;
            const dist = Math.hypot(dx, dy) || 1;
            const step = 720 * dt;
            if (dist <= step) {
              it.x = it.tx;
              it.y = it.ty;
              it.dead = true;
              booms.push({ x: it.tx, y: it.ty, t: 0, max: 0.55, maxR: 60 });
              api.sfx('boom');
            } else {
              it.x += dx / dist * step;
              it.y += dy / dist * step;
            }
          }
          interceptors = interceptors.filter(i => !i.dead);

          for (const b of booms) {
            b.t += dt;
            b.r = b.maxR * Math.min(1, b.t / 0.18);
            if (b.t < 0.3) {
              for (let i = missiles.length - 1; i >= 0; i--) {
                const m = missiles[i];
                if (Math.hypot(m.x - b.x, m.y - b.y) < b.r) {
                  missiles.splice(i, 1);
                  score += 25;
                  api.sfx('coin');
                  for (let k = 0; k < 10; k++) {
                    const a = Math.random() * Math.PI * 2;
                    const sp = A.rand(20, 140);
                    particles.push({ x: m.x, y: m.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: A.rand(0.2, 0.6), max: 0.6, color: '#fbbf24', size: A.rand(1.5, 3.5) });
                  }
                  hud();
                }
              }
            }
          }
          booms = booms.filter(b => b.t < b.max);

          if (toSpawn <= 0 && !missiles.length) {
            wave++;
            toSpawn = 8 + wave * 3;
            spawnT = 0.8;
            api.sfx('win');
            hud();
          }
        }

        for (const p of particles) {
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.vy += 120 * dt;
          p.life -= dt;
        }
        particles = particles.filter(p => p.life > 0);

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0a0718');
        bg.addColorStop(0.65, '#150b26');
        bg.addColorStop(1, '#2a1030');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // stars
        for (let i = 0; i < 60; i++) {
          const sx = (i * 97 + 13) % W, sy = (i * 53 + 7) % (H - 90);
          ctx.fillStyle = 'rgba(255,255,255,' + (0.12 + (i % 3) * 0.08) + ')';
          ctx.fillRect(sx, sy, 1.5, 1.5);
        }

        // ground + cities
        ctx.fillStyle = '#0a1220';
        ctx.fillRect(0, H - 54, W, 54);
        ctx.fillStyle = 'rgba(56,189,248,0.18)';
        ctx.fillRect(0, H - 54, W, 2);

        for (const c of cities) {
          if (c.alive) {
            ctx.fillStyle = '#1e3a5f';
            for (let i = -2; i <= 2; i++) {
              const bh = 16 + ((i + 2) % 3) * 9;
              const bx = c.x + i * 14 - 6;
              ctx.fillRect(bx, H - 54 - bh, 12, bh);
              ctx.fillStyle = 'rgba(251,191,36,0.55)';
              ctx.fillRect(bx + 3, H - 54 - bh + 4, 2, 2);
              ctx.fillRect(bx + 7, H - 54 - bh + 8, 2, 2);
              ctx.fillStyle = '#1e3a5f';
            }
            ctx.fillStyle = 'rgba(52,211,153,0.5)';
            ctx.fillRect(c.x - 36, H - 40, 72, 2);
          } else {
            ctx.fillStyle = 'rgba(80,60,70,0.7)';
            for (let i = -2; i <= 2; i++) ctx.fillRect(c.x + i * 14 - 6, H - 60, 12, 6);
          }
        }

        // battery
        ctx.fillStyle = '#334155';
        A.roundRect(ctx, battery.x - 26, battery.y - 8, 52, 18, 5);
        ctx.fill();
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath(); ctx.moveTo(battery.x, battery.y - 18); ctx.lineTo(battery.x - 9, battery.y - 4); ctx.lineTo(battery.x + 9, battery.y - 4); ctx.closePath(); ctx.fill();

        // missiles
        for (const m of missiles) {
          ctx.strokeStyle = 'rgba(251,113,133,0.5)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          m.trail.forEach((t, i) => { if (i === 0) ctx.moveTo(t.x, t.y); else ctx.lineTo(t.x, t.y); });
          ctx.lineTo(m.x, m.y);
          ctx.stroke();
          ctx.save();
          ctx.shadowColor = '#fb7185';
          ctx.shadowBlur = 10;
          ctx.fillStyle = '#fb7185';
          ctx.beginPath(); ctx.arc(m.x, m.y, 3, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }

        // interceptors
        for (const it of interceptors) {
          ctx.strokeStyle = '#a5f3fc';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(it.x, it.y); ctx.lineTo(it.x - it.vx * 0.02, it.y - it.vy * 0.02); ctx.stroke();
          ctx.fillStyle = '#f0fdff';
          ctx.beginPath(); ctx.arc(it.x, it.y, 2.5, 0, Math.PI * 2); ctx.fill();
        }

        // booms
        for (const b of booms) {
          const f = 1 - b.t / b.max;
          ctx.save();
          ctx.shadowColor = '#fbbf24';
          ctx.shadowBlur = 24;
          ctx.strokeStyle = 'rgba(251,191,36,' + f + ')';
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = 'rgba(251,146,60,' + f * 0.3 + ')';
          ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.7, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / p.max);
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
        ctx.globalAlpha = 1;

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(4,3,10,0.66)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fda4af';
          ctx.font = '900 44px "Segoe UI", sans-serif';
          ctx.fillText('SKY SHIELD', W / 2, H / 2 - 46);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Click the sky to intercept incoming missiles.', W / 2, H / 2 - 6);
          ctx.fillStyle = '#fbbf24';
          ctx.font = '700 14px "Segoe UI", sans-serif';
          ctx.fillText('Protect the three cities. They will not respawn.', W / 2, H / 2 + 22);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Click to take command', W / 2, H / 2 + 58);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(4,3,10,0.74)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fb7185';
          ctx.font = '900 42px "Segoe UI", sans-serif';
          ctx.fillText('CITIES LOST', W / 2, H / 2 - 30);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 24px "Segoe UI", sans-serif';
          ctx.fillText(score + ' pts · wave ' + wave, W / 2, H / 2 + 12);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 42);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Click to defend again', W / 2, H / 2 + 78);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     FRUIT FRENZY (fruit ninja)
     ============================================================ */
  A.register({
    id: 'fruit-frenzy',
    name: 'Fruit Frenzy',
    emoji: '🍉',
    cat: 'Party',
    blurb: 'Swipe to slice. Do not slice the bombs.',
    glow: '#f97316',
    fmtBest: v => v + ' pts',
    mount(root, api) {
      const W = 640, H = 440;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();
      const FRUITS = [
        { e: '🍉', c: '#fb7185' }, { e: '🍊', c: '#fb923c' }, { e: '🍎', c: '#ef4444' },
        { e: '🍋', c: '#facc15' }, { e: '🍇', c: '#a78bfa' }, { e: '🍍', c: '#fbbf24' }, { e: '🍑', c: '#fdba74' }
      ];
      let fruits, particles, blade, lives, score, state, time, spawnT, lastPoint, comboPop, flash, newBest;

      function hud() {
        api.hud('Score <b class="hud-score">' + score + '</b> · Lives <b class="hud-lives">' + '♥'.repeat(Math.max(0, lives)) + '</b>');
      }

      function reset() {
        fruits = [];
        particles = [];
        blade = [];
        lives = 3;
        score = 0;
        state = 'ready';
        time = 0;
        spawnT = 0.6;
        lastPoint = null;
        comboPop = [];
        flash = 0;
        newBest = false;
        hud();
      }

      function spawnFruit() {
        if (fruits.length > 9) return;
        const bomb = Math.random() < 0.13;
        const f = bomb ? { e: '💣', c: '#475569' } : A.pick(FRUITS);
        const x = A.rand(W * 0.15, W * 0.85);
        fruits.push({
          x, y: H + 40,
          vx: (W / 2 - x) / A.rand(1.8, 2.6) + A.rand(-50, 50),
          vy: -A.rand(660, 840),
          r: bomb ? 24 : 26,
          emoji: f.e, color: f.c, bomb,
          rot: A.rand(0, 6), vr: A.rand(-3, 3)
        });
      }

      function burst(x, y, color, n) {
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = A.rand(40, 260);
          particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: A.rand(0.3, 0.8), max: 0.8, color, size: A.rand(2, 6) });
        }
      }

      function segDist(px, py, ax, ay, bx, by) {
        const dx = bx - ax, dy = by - ay;
        const len2 = dx * dx + dy * dy;
        let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
        t = A.clamp(t, 0, 1);
        return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
      }

      function sliceSegment(a, b) {
        let sliced = 0;
        const slicedPositions = [];
        for (let i = fruits.length - 1; i >= 0; i--) {
          const f = fruits[i];
          if (segDist(f.x, f.y, a.x, a.y, b.x, b.y) > f.r + 4) continue;
          fruits.splice(i, 1);
          if (f.bomb) {
            lives--;
            flash = 0.6;
            api.sfx('boom');
            burst(f.x, f.y, '#fb7185', 34);
            hud();
            continue;
          }
          score += 10;
          sliced++;
          slicedPositions.push(f);
          burst(f.x, f.y, f.color, 16);
          api.sfx('pop');
          hud();
        }
        if (sliced >= 2) {
          const cx = slicedPositions.reduce((s, f) => s + f.x, 0) / sliced;
          const cy = slicedPositions.reduce((s, f) => s + f.y, 0) / sliced;
          const bonus = (sliced - 1) * 10;
          score += bonus;
          comboPop.push({ x: cx, y: cy, text: 'COMBO x' + sliced + '  +' + bonus, life: 1 });
          api.sfx('coin');
        }
        if (lives <= 0 && state === 'playing') {
          state = 'over';
          api.sfx('lose');
          newBest = api.submit(score);
        }
      }

      api.pointer(view, {
        down: p => {
          if (state === 'ready') { state = 'playing'; }
          else if (state === 'over') { reset(); return; }
          lastPoint = p;
          blade.push({ x: p.x, y: p.y, age: 0 });
        },
        move: p => {
          if (state !== 'playing') { lastPoint = null; return; }
          if (!lastPoint) lastPoint = p;
          sliceSegment(lastPoint, p);
          lastPoint = p;
          blade.push({ x: p.x, y: p.y, age: 0 });
          if (blade.length > 40) blade.shift();
        },
        up: () => { lastPoint = null; }
      });

      reset();

      api.loop(dt => {
        time += dt;
        flash = Math.max(0, flash - dt * 1.6);

        if (state === 'ready' && keys.any()) state = 'playing';
        if (state === 'over' && (keys.hit('Space') || keys.hit('Enter'))) reset();

        if (state === 'playing') {
          spawnT -= dt;
          if (spawnT <= 0) {
            spawnT = A.rand(0.5, 0.9);
            spawnFruit();
            if (Math.random() < 0.22) spawnFruit();
          }

          for (const f of fruits) {
            f.x += f.vx * dt;
            f.y += f.vy * dt;
            f.vy += 900 * dt;
            f.rot += f.vr * dt;
          }
          for (let i = fruits.length - 1; i >= 0; i--) {
            const f = fruits[i];
            if (f.y > H + 70 && f.vy > 0) {
              fruits.splice(i, 1);
              if (!f.bomb) {
                lives--;
                api.sfx('move');
                hud();
                if (lives <= 0) {
                  state = 'over';
                  api.sfx('lose');
                  newBest = api.submit(score);
                }
              }
            }
          }
        }

        for (const p of particles) {
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.vy += 700 * dt;
          p.vx *= 0.99;
          p.life -= dt;
        }
        particles = particles.filter(p => p.life > 0);
        for (const b of blade) b.age += dt;
        blade = blade.filter(b => b.age < 0.35);
        for (const c of comboPop) { c.y -= 40 * dt; c.life -= dt; }
        comboPop = comboPop.filter(c => c.life > 0);

        /* ---------- draw ---------- */
        const bg = ctx.createRadialGradient(W / 2, H * 0.4, 60, W / 2, H / 2, 520);
        bg.addColorStop(0, '#2a1030');
        bg.addColorStop(0.6, '#150b20');
        bg.addColorStop(1, '#07040c');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        for (const f of fruits) {
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rot);
          ctx.font = '48px "Segoe UI Emoji", "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(f.emoji, 0, 0);
          ctx.restore();
        }
        ctx.textBaseline = 'alphabetic';
        ctx.textAlign = 'left';

        for (const p of particles) {
          ctx.globalAlpha = Math.max(0, p.life / p.max);
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
        ctx.globalAlpha = 1;

        if (blade.length > 1) {
          for (let i = 1; i < blade.length; i++) {
            const a = blade[i - 1], b = blade[i];
            const f = 1 - b.age / 0.35;
            ctx.strokeStyle = 'rgba(165,243,252,' + f * 0.9 + ')';
            ctx.lineWidth = Math.max(1, f * 10);
            ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
          ctx.lineCap = 'butt';
        }

        for (const c of comboPop) {
          ctx.globalAlpha = Math.max(0, c.life);
          ctx.fillStyle = '#fbbf24';
          ctx.font = '900 20px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(c.text, c.x, c.y);
        }
        ctx.globalAlpha = 1;
        ctx.textAlign = 'left';

        if (flash > 0) {
          ctx.fillStyle = 'rgba(251,113,133,' + flash + ')';
          ctx.fillRect(0, 0, W, H);
        }

        if (state === 'ready') {
          ctx.fillStyle = 'rgba(6,3,10,0.62)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fdba74';
          ctx.font = '900 44px "Segoe UI", sans-serif';
          ctx.fillText('FRUIT FRENZY', W / 2, H / 2 - 46);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '600 15px "Segoe UI", sans-serif';
          ctx.fillText('Swipe through fruit. Three lives. Bombs are mean.', W / 2, H / 2 - 6);
          ctx.fillStyle = '#fbbf24';
          ctx.font = '700 14px "Segoe UI", sans-serif';
          ctx.fillText('Missing fruit costs a life too.', W / 2, H / 2 + 24);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '800 14px "Segoe UI", sans-serif';
          ctx.fillText('Click or drag to start slicing', W / 2, H / 2 + 60);
          ctx.textAlign = 'left';
        }

        if (state === 'over') {
          ctx.fillStyle = 'rgba(6,3,10,0.72)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fb7185';
          ctx.font = '900 42px "Segoe UI", sans-serif';
          ctx.fillText('OUT OF JUICE', W / 2, H / 2 - 30);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 26px "Segoe UI", sans-serif';
          ctx.fillText(score + ' pts', W / 2, H / 2 + 12);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 42);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Click to slice again', W / 2, H / 2 + 78);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });

  /* ============================================================
     BASKETBALL
     ============================================================ */
  A.register({
    id: 'basketball',
    name: 'Basketball',
    emoji: '🏀',
    cat: 'Sports',
    blurb: 'Pull back, let go, pray to the rim.',
    glow: '#f97316',
    fmtBest: v => v + ' baskets',
    mount(root, api) {
      const W = 640, H = 420, FLOOR = 372, GRAV = 1350;
      const view = api.canvas(W, H);
      const ctx = view.ctx;
      const keys = api.keys();

      const ball = { x: 150, y: 300, r: 15, vx: 0, vy: 0, flying: false };
      let hoop, dragging, dragStart, dragNow, preview, baskets, timeLeft, state, time, newBest, pops, netT, settleT;

      function hud() {
        api.hud('Baskets <b class="hud-score">' + baskets + '</b> · Time <b>' + Math.ceil(Math.max(0, timeLeft)) + 's</b>');
      }

      function newHoop() {
        hoop = { x: A.rand(440, 570), y: A.rand(150, 250), r: 26 };
      }

      function resetBall() {
        ball.x = 150; ball.y = 300; ball.vx = 0; ball.vy = 0; ball.flying = false;
        dragging = false;
        preview = null;
        settleT = 0;
      }

      function reset() {
        newHoop();
        baskets = 0;
        timeLeft = 45;
        state = 'playing';
        time = 0;
        newBest = false;
        pops = [];
        netT = 0;
        resetBall();
        hud();
      }

      function launch() {
        if (!dragging) return;
        const dx = (dragStart.x - dragNow.x) * 4.4;
        const dy = (dragStart.y - dragNow.y) * 4.4;
        dragging = false;
        preview = null;
        if (Math.hypot(dx, dy) < 60) return;
        ball.vx = A.clamp(dx, -950, 950);
        ball.vy = A.clamp(dy, -950, 700);
        ball.flying = true;
        ball.airT = 0;
        api.sfx('whoosh');
      }

      function scoreBasket() {
        baskets++;
        netT = 0.5;
        pops.push({ x: hoop.x, y: hoop.y - 30, text: '+1', life: 1 });
        api.sfx('win');
        for (let i = 0; i < 14; i++) {
          const a = Math.random() * Math.PI * 2;
          pops.push({ x: hoop.x + Math.cos(a) * 20, y: hoop.y + Math.sin(a) * 20, text: '', life: 0.4 });
        }
        newHoop();
        api.timeout(resetBall, 700);
        hud();
      }

      api.pointer(view, {
        down: p => {
          if (state === 'over') { reset(); return; }
          if (ball.flying) return;
          dragging = true;
          dragStart = p;
          dragNow = p;
        },
        move: p => {
          if (!dragging) return;
          dragNow = p;
          const dx = (dragStart.x - p.x) * 4.4;
          const dy = (dragStart.y - p.y) * 4.4;
          const pts = [];
          let px = ball.x, py = ball.y, pvx = A.clamp(dx, -950, 950), pvy = A.clamp(dy, -950, 700);
          for (let i = 0; i < 34; i++) {
            pvx *= 0.999;
            pvy += GRAV * 0.022;
            px += pvx * 0.022;
            py += pvy * 0.022;
            if (i % 2 === 0) pts.push({ x: px, y: py });
            if (py > FLOOR || px > W) break;
          }
          preview = pts;
        },
        up: () => launch()
      });

      reset();

      api.loop(dt => {
        time += dt;

        if (state === 'playing') {
          timeLeft -= dt;
          if (timeLeft <= 0) {
            timeLeft = 0;
            state = 'over';
            newBest = api.submit(baskets);
            api.sfx('lose');
            hud();
          }

          if (ball.flying) {
            ball.airT = (ball.airT || 0) + dt;
            const prevY = ball.y;
            ball.vy += GRAV * dt;
            ball.x += ball.vx * dt;
            ball.y += ball.vy * dt;

            // backboard
            if (ball.x + ball.r > hoop.x + 32 && ball.x - ball.r < hoop.x + 40 &&
                ball.y > hoop.y - 86 && ball.y < hoop.y + 8) {
              ball.x = hoop.x + 32 - ball.r;
              ball.vx = -Math.abs(ball.vx) * 0.55;
              api.sfx('hit');
            }

            // rim ends
            for (const rx of [hoop.x - hoop.r, hoop.x + hoop.r]) {
              const d = Math.hypot(ball.x - rx, ball.y - hoop.y);
              if (d < ball.r + 5) {
                const nx = (ball.x - rx) / (d || 1), ny = (ball.y - hoop.y) / (d || 1);
                ball.x = rx + nx * (ball.r + 5);
                ball.y = hoop.y + ny * (ball.r + 5);
                const vn = ball.vx * nx + ball.vy * ny;
                if (vn < 0) { ball.vx -= 1.6 * vn * nx; ball.vy -= 1.6 * vn * ny; }
                api.sfx('hit');
              }
            }

            // score: crossing hoop plane downward
            if (ball.vy > 0 && prevY < hoop.y && ball.y >= hoop.y && Math.abs(ball.x - hoop.x) < hoop.r - 6) {
              scoreBasket();
            }

            if (ball.y + ball.r > FLOOR) {
              ball.y = FLOOR - ball.r;
              ball.vy *= -0.52;
              ball.vx *= 0.8;
              if (Math.abs(ball.vy) < 40) ball.vy = 0;
            }
            if (ball.x - ball.r < 0) { ball.x = ball.r; ball.vx = Math.abs(ball.vx) * 0.6; }
            if (ball.x + ball.r > W) { ball.x = W - ball.r; ball.vx = -Math.abs(ball.vx) * 0.6; }
            if (ball.y < 0) { ball.y = 0; ball.vy = Math.abs(ball.vy) * 0.5; }

            if (Math.abs(ball.vx) < 12 && Math.abs(ball.vy) < 12 && ball.y > FLOOR - ball.r - 2) {
              settleT += dt;
              if (settleT > 0.5) resetBall();
            } else settleT = 0;
            if (ball.x > W + 60 || ball.y > H + 80) resetBall();
            if (ball.airT > 5) resetBall();
          }

          netT = Math.max(0, netT - dt);
          for (const p of pops) { p.y -= 20 * dt; p.life -= dt; }
          pops = pops.filter(p => p.life > 0);
        }

        /* ---------- draw ---------- */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#101322');
        bg.addColorStop(1, '#07080f');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        // court floor
        const fl = ctx.createLinearGradient(0, FLOOR, 0, H);
        fl.addColorStop(0, '#3a2412');
        fl.addColorStop(1, '#1a0f08');
        ctx.fillStyle = fl;
        ctx.fillRect(0, FLOOR, W, H - FLOOR);
        ctx.strokeStyle = 'rgba(251,191,36,0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, FLOOR); ctx.lineTo(W, FLOOR); ctx.stroke();
        ctx.strokeStyle = 'rgba(251,191,36,0.10)';
        for (let x = 20; x < W; x += 42) { ctx.beginPath(); ctx.moveTo(x, FLOOR); ctx.lineTo(x - 18, H); ctx.stroke(); }

        // backboard + pole
        ctx.fillStyle = '#334155';
        ctx.fillRect(hoop.x + 32, hoop.y - 90, 8, 190);
        ctx.fillStyle = '#e2e8f0';
        A.roundRect(ctx, hoop.x + 26, hoop.y - 84, 10, 84, 3);
        ctx.fill();
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 3;
        ctx.strokeRect(hoop.x + 27, hoop.y - 52, 8, 40);

        // hoop rim
        ctx.save();
        ctx.shadowColor = 'rgba(249,115,22,0.8)';
        ctx.shadowBlur = 14;
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(hoop.x - hoop.r, hoop.y); ctx.lineTo(hoop.x + hoop.r, hoop.y); ctx.stroke();
        ctx.restore();

        // net
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.lineWidth = 1.5;
        const netDrop = 34 + (netT > 0 ? Math.sin((0.5 - netT) * 30) * 6 : 0);
        for (let i = 0; i <= 6; i++) {
          const t = i / 6;
          const topX = hoop.x - hoop.r + t * hoop.r * 2;
          const botX = hoop.x - hoop.r * 0.55 + t * hoop.r * 1.1;
          ctx.beginPath(); ctx.moveTo(topX, hoop.y); ctx.lineTo(botX, hoop.y + netDrop); ctx.stroke();
        }
        for (let k = 1; k <= 3; k++) {
          const f = k / 3;
          ctx.beginPath();
          ctx.moveTo(hoop.x - hoop.r * (1 - f * 0.45), hoop.y + netDrop * f);
          ctx.lineTo(hoop.x + hoop.r * (1 - f * 0.45), hoop.y + netDrop * f);
          ctx.stroke();
        }

        // ball
        ctx.save();
        ctx.shadowColor = 'rgba(249,115,22,0.5)';
        ctx.shadowBlur = 12;
        const bgr = ctx.createRadialGradient(ball.x - 5, ball.y - 6, 3, ball.x, ball.y, ball.r);
        bgr.addColorStop(0, '#fdba74');
        bgr.addColorStop(0.6, '#f97316');
        bgr.addColorStop(1, '#7c2d12');
        ctx.fillStyle = bgr;
        ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = 'rgba(60,20,5,0.8)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ball.x - ball.r, ball.y); ctx.lineTo(ball.x + ball.r, ball.y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ball.x, ball.y - ball.r); ctx.lineTo(ball.x, ball.y + ball.r); ctx.stroke();
        ctx.beginPath(); ctx.arc(ball.x - ball.r * 0.9, ball.y, ball.r * 1.4, -0.9, 0.9); ctx.stroke();
        ctx.beginPath(); ctx.arc(ball.x + ball.r * 0.9, ball.y, ball.r * 1.4, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke();

        if (dragging && dragNow) {
          ctx.strokeStyle = 'rgba(34,211,238,0.8)';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 6]);
          ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(ball.x + (ball.x - dragNow.x) * 0.35, ball.y + (ball.y - dragNow.y) * 0.35); ctx.stroke();
          ctx.setLineDash([]);
        }
        if (preview) {
          for (let i = 0; i < preview.length; i++) {
            ctx.fillStyle = 'rgba(165,243,252,' + (1 - i / preview.length) * 0.7 + ')';
            ctx.beginPath(); ctx.arc(preview[i].x, preview[i].y, 3, 0, Math.PI * 2); ctx.fill();
          }
        }

        for (const p of pops) {
          if (!p.text) continue;
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.fillStyle = '#fbbf24';
          ctx.font = '900 22px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(p.text, p.x, p.y);
        }
        ctx.globalAlpha = 1;
        ctx.textAlign = 'left';

        if (state === 'over') {
          ctx.fillStyle = 'rgba(4,6,10,0.74)';
          ctx.fillRect(0, 0, W, H);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#fdba74';
          ctx.font = '900 42px "Segoe UI", sans-serif';
          ctx.fillText("TIME'S UP", W / 2, H / 2 - 30);
          ctx.fillStyle = '#eef2ff';
          ctx.font = '800 26px "Segoe UI", sans-serif';
          ctx.fillText(baskets + ' baskets', W / 2, H / 2 + 12);
          if (newBest) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '800 15px "Segoe UI", sans-serif';
            ctx.fillText('★ NEW BEST ★', W / 2, H / 2 + 42);
          }
          ctx.fillStyle = '#8b93ad';
          ctx.font = '600 14px "Segoe UI", sans-serif';
          ctx.fillText('Click to shoot again', W / 2, H / 2 + 78);
          ctx.textAlign = 'left';
        }

        keys.end();
      });
    }
  });
})();
